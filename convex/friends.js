import { action, internalQuery, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import { userIdOf } from "./account";
import { sha256Hex } from "./authUtil";
import { levelOf, xpOf, activePause } from "../lib/buddy";

// Ohne 0/O und 1/I, damit sich die UserID gut abtippen lässt. 32 Zeichen: jedes Byte verteilt sich gleichmäßig.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => ALPHABET[b % 32]).join("");
const cleanCode = (c) => c.toUpperCase().replace(/[^A-Z0-9]/g, "");
const MAX_OPEN = 30; // offene eigene Anfragen, gegen Spam

/* Das ist alles, was andere von einem Konto sehen (siehe Datenschutzerklärung). */
async function card(ctx, user) {
  const p = await ctx.db.query("profiles").withIndex("by_user", (q) => q.eq("userId", user._id)).unique();
  const sessions = await ctx.db.query("sessions").withIndex("by_user", (q) => q.eq("userId", user._id)).collect();
  const bonus = (p?.extra?.bonus || []).reduce((n, b) => n + (b.xp || 0), 0);
  return {
    id: user._id,
    name: user.username,
    goal: p?.answers?.goal ?? null,
    time: p?.answers?.time ?? null,
    loc: p?.answers?.loc ?? null,
    look: p?.extra?.buddy?.look ?? null,
    level: levelOf(xpOf(sessions) + bonus).level,
    paused: !!activePause({ pause: p?.extra?.pause }),
  };
}

/* Die Verbindung zwischen zwei Konten, egal wer angefragt hat. */
async function linkOf(ctx, a, b) {
  const find = (from, to) => ctx.db.query("friendships").withIndex("by_from", (q) => q.eq("from", from).eq("to", to)).first();
  return (await find(a, b)) || (await find(b, a));
}

export const ensureCode = internalMutation({
  args: { tokenHash: v.string(), candidate: v.string() },
  handler: async (ctx, { tokenHash, candidate }) => {
    const me = await userIdOf(ctx, tokenHash);
    if (!me) return;
    if ((await ctx.db.get(me)).friendCode) return;
    const taken = await ctx.db.query("users").withIndex("by_code", (q) => q.eq("friendCode", candidate)).first();
    if (!taken) await ctx.db.patch(me, { friendCode: candidate });
  },
});

export const read = internalQuery({
  args: { tokenHash: v.string() },
  handler: async (ctx, { tokenHash }) => {
    const me = await userIdOf(ctx, tokenHash);
    if (!me) return null;
    const user = await ctx.db.get(me);
    const sent = await ctx.db.query("friendships").withIndex("by_from", (q) => q.eq("from", me)).collect();
    const got = await ctx.db.query("friendships").withIndex("by_to", (q) => q.eq("to", me)).collect();
    const cards = (ids) => Promise.all(ids.map(async (id) => card(ctx, await ctx.db.get(id))));
    const known = new Set([me, ...sent.map((l) => l.to), ...got.map((l) => l.from)]);
    const open = await ctx.db.query("users").withIndex("by_public", (q) => q.eq("isPublic", true)).take(100);
    const discover = await Promise.all(open.filter((u) => !known.has(u._id)).slice(0, 30).map((u) => card(ctx, u)));
    return {
      code: user.friendCode ?? null,
      isPublic: !!user.isPublic,
      friends: await cards([...sent.filter((l) => l.accepted).map((l) => l.to), ...got.filter((l) => l.accepted).map((l) => l.from)]),
      incoming: await cards(got.filter((l) => !l.accepted).map((l) => l.from)),
      outgoing: await cards(sent.filter((l) => !l.accepted).map((l) => l.to)),
      discover: discover.filter((c) => c.goal), // nur Konten mit fertigem Plan vorschlagen
    };
  },
});

export const byCode = internalQuery({
  args: { tokenHash: v.string(), code: v.string() },
  handler: async (ctx, { tokenHash, code }) => {
    const me = await userIdOf(ctx, tokenHash);
    if (!me || code.length !== 8) return null;
    const user = await ctx.db.query("users").withIndex("by_code", (q) => q.eq("friendCode", code)).first();
    if (!user) return null;
    if (user._id === me) return { self: true };
    return await card(ctx, user);
  },
});

export const publish = internalMutation({
  args: { tokenHash: v.string(), isPublic: v.boolean() },
  handler: async (ctx, { tokenHash, isPublic }) => {
    const me = await userIdOf(ctx, tokenHash);
    if (!me) return false;
    await ctx.db.patch(me, { isPublic });
    return true;
  },
});

export const ask = internalMutation({
  args: { tokenHash: v.string(), userId: v.id("users"), code: v.optional(v.string()) },
  handler: async (ctx, { tokenHash, userId, code }) => {
    const me = await userIdOf(ctx, tokenHash);
    if (!me) return { ok: false, error: "Bitte melde dich neu an." };
    const target = await ctx.db.get(userId);
    if (!target || userId === me) return { ok: false, error: "Dieses Profil gibt es nicht." };
    const link = await linkOf(ctx, me, userId);
    if (link) {
      // Hat die andere Person schon angefragt, ist die eigene Anfrage die Zusage.
      if (!link.accepted && link.to === me) { await ctx.db.patch(link._id, { accepted: true }); return { ok: true, accepted: true }; }
      return { ok: true, accepted: link.accepted };
    }
    // Private Profile nur mit passender UserID anfragen.
    if (!target.isPublic && (!code || code !== target.friendCode)) return { ok: false, error: "Dieses Profil ist nicht öffentlich." };
    const open = await ctx.db.query("friendships").withIndex("by_from", (q) => q.eq("from", me)).collect();
    if (open.filter((l) => !l.accepted).length >= MAX_OPEN) return { ok: false, error: "Du hast zu viele offene Anfragen." };
    await ctx.db.insert("friendships", { from: me, to: userId, accepted: false, created: Date.now() });
    return { ok: true, accepted: false };
  },
});

export const answer = internalMutation({
  args: { tokenHash: v.string(), userId: v.id("users"), accept: v.boolean() },
  handler: async (ctx, { tokenHash, userId, accept }) => {
    const me = await userIdOf(ctx, tokenHash);
    if (!me) return false;
    const link = await linkOf(ctx, me, userId);
    if (!link || link.accepted || link.to !== me) return false; // nur der Empfänger entscheidet
    if (accept) await ctx.db.patch(link._id, { accepted: true });
    else await ctx.db.delete(link._id);
    return true;
  },
});

export const unlink = internalMutation({
  args: { tokenHash: v.string(), userId: v.id("users") },
  handler: async (ctx, { tokenHash, userId }) => {
    const me = await userIdOf(ctx, tokenHash);
    if (!me) return false;
    const link = await linkOf(ctx, me, userId);
    if (link) await ctx.db.delete(link._id);
    return true;
  },
});

/* ---------- öffentliche Funktionen: nur mit gültigem Anmelde-Token ---------- */
export const overview = action({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const tokenHash = await sha256Hex(token);
    await ctx.runMutation(internal.friends.ensureCode, { tokenHash, candidate: newCode() });
    return await ctx.runQuery(internal.friends.read, { tokenHash });
  },
});

export const find = action({
  args: { token: v.string(), code: v.string() },
  handler: async (ctx, { token, code }) => await ctx.runQuery(internal.friends.byCode, { tokenHash: await sha256Hex(token), code: cleanCode(code) }),
});

export const setPublic = action({
  args: { token: v.string(), isPublic: v.boolean() },
  handler: async (ctx, { token, isPublic }) => await ctx.runMutation(internal.friends.publish, { tokenHash: await sha256Hex(token), isPublic }),
});

export const request = action({
  args: { token: v.string(), userId: v.id("users"), code: v.optional(v.string()) },
  handler: async (ctx, { token, userId, code }) => await ctx.runMutation(internal.friends.ask, { tokenHash: await sha256Hex(token), userId, code: code && cleanCode(code) }),
});

export const respond = action({
  args: { token: v.string(), userId: v.id("users"), accept: v.boolean() },
  handler: async (ctx, { token, userId, accept }) => await ctx.runMutation(internal.friends.answer, { tokenHash: await sha256Hex(token), userId, accept }),
});

export const remove = action({
  args: { token: v.string(), userId: v.id("users") },
  handler: async (ctx, { token, userId }) => await ctx.runMutation(internal.friends.unlink, { tokenHash: await sha256Hex(token), userId }),
});
