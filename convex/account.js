import { action, internalQuery, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import { ITERATIONS, TOKEN_DAYS, MAX_FAILS, LOCK_MS, hashPassword, sha256Hex, randomHex, safeEqual, usernameKey, checkCredentials } from "./authUtil";

const profileArgs = { consent: v.boolean(), answers: v.any(), plan: v.any(), shift: v.any(), extra: v.optional(v.any()) };
const sessionArgs = { date: v.string(), day: v.number(), sets: v.array(v.object({ id: v.string(), reps: v.number(), kg: v.number() })), feel: v.union(v.string(), v.null()) };
const BAD_LOGIN = "Profilname oder Passwort stimmt nicht.";

/* ---------- interne Helfer (nicht vom Browser aufrufbar) ---------- */

export async function userIdOf(ctx, tokenHash) {
  const t = await ctx.db.query("tokens").withIndex("by_hash", (q) => q.eq("tokenHash", tokenHash)).unique();
  return t && t.expires > Date.now() ? t.userId : null;
}

async function dataOf(ctx, userId) {
  const p = await ctx.db.query("profiles").withIndex("by_user", (q) => q.eq("userId", userId)).unique();
  const rows = await ctx.db.query("sessions").withIndex("by_user", (q) => q.eq("userId", userId)).collect();
  return {
    profile: p ? { consent: p.consent, answers: p.answers, plan: p.plan, shift: p.shift, extra: p.extra } : null,
    sessions: rows.map(({ date, day, sets, feel }) => ({ date, day, sets, feel })),
  };
}

async function putProfile(ctx, userId, p) {
  const existing = await ctx.db.query("profiles").withIndex("by_user", (q) => q.eq("userId", userId)).unique();
  const doc = { userId, ...p, updatedAt: Date.now() };
  if (existing) await ctx.db.replace(existing._id, doc);
  else await ctx.db.insert("profiles", doc);
}

async function newToken(ctx, userId, tokenHash) {
  const old = await ctx.db.query("tokens").withIndex("by_user", (q) => q.eq("userId", userId)).collect();
  for (const t of old) if (t.expires <= Date.now()) await ctx.db.delete(t._id);
  await ctx.db.insert("tokens", { userId, tokenHash, expires: Date.now() + TOKEN_DAYS * 864e5 });
}

export const findUser = internalQuery({
  args: { key: v.string() },
  handler: (ctx, { key }) => ctx.db.query("users").withIndex("by_key", (q) => q.eq("usernameKey", key)).unique(),
});

export const createUser = internalMutation({
  args: { username: v.string(), key: v.string(), salt: v.string(), hash: v.string(), tokenHash: v.string(), profile: v.optional(v.object(profileArgs)), sessions: v.optional(v.array(v.object(sessionArgs))) },
  handler: async (ctx, a) => {
    const taken = await ctx.db.query("users").withIndex("by_key", (q) => q.eq("usernameKey", a.key)).unique();
    if (taken) return { ok: false, error: "Dieser Profilname ist schon vergeben." };
    const userId = await ctx.db.insert("users", { username: a.username, usernameKey: a.key, salt: a.salt, hash: a.hash, iterations: ITERATIONS, created: Date.now() });
    if (a.profile) await putProfile(ctx, userId, a.profile);
    for (const s of a.sessions || []) await ctx.db.insert("sessions", { userId, ...s });
    await newToken(ctx, userId, a.tokenHash);
    return { ok: true };
  },
});

export const failLogin = internalMutation({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    const u = await ctx.db.get(userId);
    const fails = (u.fails || 0) + 1;
    await ctx.db.patch(userId, fails >= MAX_FAILS ? { fails: 0, lockUntil: Date.now() + LOCK_MS } : { fails });
  },
});

export const startSession = internalMutation({
  args: { userId: v.id("users"), tokenHash: v.string() },
  handler: async (ctx, { userId, tokenHash }) => {
    await ctx.db.patch(userId, { fails: 0, lockUntil: undefined });
    await newToken(ctx, userId, tokenHash);
    return await dataOf(ctx, userId);
  },
});

export const loadData = internalQuery({
  args: { tokenHash: v.string() },
  handler: async (ctx, { tokenHash }) => {
    const userId = await userIdOf(ctx, tokenHash);
    if (!userId) return null;
    const user = await ctx.db.get(userId);
    return { username: user.username, ...(await dataOf(ctx, userId)) };
  },
});

export const saveData = internalMutation({
  args: { tokenHash: v.string(), ...profileArgs },
  handler: async (ctx, { tokenHash, ...p }) => {
    const userId = await userIdOf(ctx, tokenHash);
    if (!userId) return false;
    await putProfile(ctx, userId, p);
    return true;
  },
});

export const addSessionData = internalMutation({
  args: { tokenHash: v.string(), ...sessionArgs },
  handler: async (ctx, { tokenHash, ...s }) => {
    const userId = await userIdOf(ctx, tokenHash);
    if (!userId) return false;
    await ctx.db.insert("sessions", { userId, ...s });
    return true;
  },
});

export const dropToken = internalMutation({
  args: { tokenHash: v.string() },
  handler: async (ctx, { tokenHash }) => {
    const t = await ctx.db.query("tokens").withIndex("by_hash", (q) => q.eq("tokenHash", tokenHash)).unique();
    if (t) await ctx.db.delete(t._id);
  },
});

export const dropAccount = internalMutation({
  args: { tokenHash: v.string() },
  handler: async (ctx, { tokenHash }) => {
    const userId = await userIdOf(ctx, tokenHash);
    if (!userId) return false;
    for (const t of ["profiles", "sessions", "tokens"]) {
      const rows = await ctx.db.query(t).withIndex("by_user", (q) => q.eq("userId", userId)).collect();
      for (const r of rows) await ctx.db.delete(r._id);
    }
    const links = [
      ...(await ctx.db.query("friendships").withIndex("by_from", (q) => q.eq("from", userId)).collect()),
      ...(await ctx.db.query("friendships").withIndex("by_to", (q) => q.eq("to", userId)).collect()),
    ];
    for (const l of links) await ctx.db.delete(l._id);
    await ctx.db.delete(userId);
    return true;
  },
});

/* ---------- öffentliche Funktionen (Actions, weil sie hashen) ---------- */

// Konto anlegen. Optional werden vorhandene Gast-Daten ins neue Konto übernommen.
export const signUp = action({
  args: { username: v.string(), password: v.string(), profile: v.optional(v.object(profileArgs)), sessions: v.optional(v.array(v.object(sessionArgs))) },
  handler: async (ctx, { username, password, profile, sessions }) => {
    const bad = checkCredentials(username, password);
    if (bad) return { ok: false, error: bad };
    const name = username.trim(), salt = randomHex(16), token = randomHex(32);
    const r = await ctx.runMutation(internal.account.createUser, { username: name, key: usernameKey(name), salt, hash: await hashPassword(password, salt), tokenHash: await sha256Hex(token), profile, sessions });
    return r.ok ? { ok: true, token, username: name } : r;
  },
});

// Anmelden und gleich alle Daten des Kontos zurückgeben.
export const logIn = action({
  args: { username: v.string(), password: v.string() },
  handler: async (ctx, { username, password }) => {
    const user = await ctx.runQuery(internal.account.findUser, { key: usernameKey(username) });
    if (user?.lockUntil && user.lockUntil > Date.now()) return { ok: false, error: `Zu viele Fehlversuche. Bitte versuche es in ${Math.ceil((user.lockUntil - Date.now()) / 60000)} Min. erneut.` };
    // Auch bei unbekanntem Namen hashen, damit die Antwortzeit nichts verrät.
    const hash = await hashPassword(String(password).slice(0, 128), user?.salt ?? "00".repeat(16), user?.iterations ?? ITERATIONS);
    if (!user || !safeEqual(hash, user.hash)) {
      if (user) await ctx.runMutation(internal.account.failLogin, { userId: user._id });
      return { ok: false, error: BAD_LOGIN };
    }
    const token = randomHex(32);
    const data = await ctx.runMutation(internal.account.startSession, { userId: user._id, tokenHash: await sha256Hex(token) });
    return { ok: true, token, username: user.username, data };
  },
});

export const load = action({
  args: { token: v.string() },
  handler: async (ctx, { token }) => await ctx.runQuery(internal.account.loadData, { tokenHash: await sha256Hex(token) }),
});

export const save = action({
  args: { token: v.string(), ...profileArgs },
  handler: async (ctx, { token, ...p }) => await ctx.runMutation(internal.account.saveData, { tokenHash: await sha256Hex(token), ...p }),
});

export const addSession = action({
  args: { token: v.string(), ...sessionArgs },
  handler: async (ctx, { token, ...s }) => await ctx.runMutation(internal.account.addSessionData, { tokenHash: await sha256Hex(token), ...s }),
});

export const logOut = action({
  args: { token: v.string() },
  handler: async (ctx, { token }) => { await ctx.runMutation(internal.account.dropToken, { tokenHash: await sha256Hex(token) }); },
});

// DSGVO: Konto samt Profil, Trainings und Sitzungen löschen.
export const deleteAccount = action({
  args: { token: v.string() },
  handler: async (ctx, { token }) => await ctx.runMutation(internal.account.dropAccount, { tokenHash: await sha256Hex(token) }),
});
