"use client";
import { ConvexHttpClient } from "convex/browser";
import { anyApi } from "convex/server";

/* Speichert immer im Browser. Ist NEXT_PUBLIC_CONVEX_URL gesetzt, zusätzlich in Convex. */
const KEY = "startfit-v1";
const url = process.env.NEXT_PUBLIC_CONVEX_URL;
const client = url ? new ConvexHttpClient(url) : null;
const api = anyApi;

const freshSocial = () => ({ friends: [], requests: {}, chats: {}, visible: true, typing: null });
export const fresh = () => ({ consent: false, answers: {}, plan: null, sessions: [], shift: {}, failSim: false, sample: false, simPause: 0, buddy: null, social: freshSocial(), bonus: [], events: [], body: { consent: false, entries: [] }, split: "ganz" });
const merge = (s) => ({ ...fresh(), ...s, social: { ...freshSocial(), ...(s.social || {}), typing: null } });

export function deviceId() {
  try {
    let id = localStorage.getItem(KEY + "-device");
    if (!id) { id = crypto.randomUUID(); localStorage.setItem(KEY + "-device", id); }
    return id;
  } catch { return "anon"; }
}

export function loadLocal() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && typeof s === "object") return merge(s); } catch {}
  return fresh();
}

export function cacheLocal(S) { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }

/* Server-Daten (Profil + Trainings) in den App-Zustand übersetzen. */
export function toState(r) {
  const { consent, answers, plan, shift, extra } = r.profile;
  return merge({ consent, answers, plan, shift: shift || {}, sessions: r.sessions || [], buddy: extra?.buddy || null, social: extra?.social, bonus: extra?.bonus || [], events: extra?.events || [], split: extra?.split || "ganz", pause: extra?.pause || null, pauseEnded: extra?.pauseEnded || null, body: extra?.body || { consent: false, entries: [] } });
}

const payload = (S) => ({ consent: S.consent, answers: S.answers, plan: S.plan, shift: S.shift, extra: { buddy: S.buddy, social: { ...S.social, typing: null }, bonus: S.bonus, events: S.events, split: S.split, pause: S.pause || null, pauseEnded: S.pauseEnded || null, body: S.body } });

/* ---------- Konto ---------- */
export const accountsAvailable = !!client;
const AUTH = KEY + "-auth";

export function getAuth() {
  try { const a = JSON.parse(localStorage.getItem(AUTH)); if (a?.token && a?.username) return a; } catch {}
  return null;
}
const setAuth = (a) => { try { localStorage.setItem(AUTH, JSON.stringify(a)); } catch {} };
export const clearAuth = () => { try { localStorage.removeItem(AUTH); } catch {} };

/* Gibt { ok:true, state|null } oder { ok:false, error } zurück. state = null: Konto hat noch keinen Plan. */
export async function logIn(username, password) {
  if (!client) return { ok: false, error: "Konten brauchen die Online-Datenbank (Convex), die hier nicht eingerichtet ist." };
  try {
    const r = await client.action(api.account.logIn, { username, password });
    if (!r.ok) return r;
    setAuth({ token: r.token, username: r.username });
    return { ok: true, username: r.username, state: r.data?.profile ? toState(r.data) : null };
  } catch (e) { console.warn(e); return { ok: false, error: "Der Server ist gerade nicht erreichbar. Bitte versuche es gleich noch einmal." }; }
}

/* Legt das Konto an. Hat der Gast schon einen Plan, wandern seine Daten mit ins Konto. */
export async function signUp(username, password, S) {
  if (!client) return { ok: false, error: "Konten brauchen die Online-Datenbank (Convex), die hier nicht eingerichtet ist." };
  try {
    const keep = S?.plan && !S.sample;
    const r = await client.action(api.account.signUp, { username, password, ...(keep ? { profile: payload(S), sessions: S.sessions.map(({ date, day, sets, feel }) => ({ date, day, sets, feel })) } : {}) });
    if (!r.ok) return r;
    setAuth({ token: r.token, username: r.username });
    return { ok: true, username: r.username, kept: !!keep };
  } catch (e) { console.warn(e); return { ok: false, error: "Der Server ist gerade nicht erreichbar. Bitte versuche es gleich noch einmal." }; }
}

export function logOut() {
  const a = getAuth();
  clearAuth();
  try { localStorage.removeItem(KEY); } catch {}
  if (client && a) client.action(api.account.logOut, { token: a.token }).catch((e) => console.warn(e));
}

/* Daten laden: mit Konto vom Konto, sonst vom Gerät. { expired:true } = Sitzung abgelaufen. */
export async function loadRemote() {
  if (!client) return null;
  try {
    const a = getAuth();
    if (a) {
      const r = await client.action(api.account.load, { token: a.token });
      if (!r) { clearAuth(); return { expired: true }; }
      return r.profile ? toState(r) : null;
    }
    const r = await client.query(api.profiles.get, { deviceId: deviceId() });
    return r?.profile ? toState(r) : null;
  } catch (e) { console.warn("Convex nicht erreichbar", e); return null; }
}

export function saveAll(S) {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {}
  if (!client || S.sample) return;
  const a = getAuth();
  const p = a ? client.action(api.account.save, { token: a.token, ...payload(S) }) : client.mutation(api.profiles.save, { deviceId: deviceId(), ...payload(S) });
  p.catch((e) => console.warn("Speichern in Convex fehlgeschlagen", e));
}

export function pushSession(session, sample) {
  if (!client || sample) return;
  const a = getAuth();
  (a ? client.action(api.account.addSession, { token: a.token, ...session }) : client.mutation(api.profiles.addSession, { deviceId: deviceId(), ...session })).catch((e) => console.warn(e));
}

/* Löscht alle Daten; bei einem Konto auch das Konto selbst. */
export function wipeAll() {
  try { localStorage.removeItem(KEY); } catch {}
  const a = getAuth();
  if (a) clearAuth();
  if (client) (a ? client.action(api.account.deleteAccount, { token: a.token }) : client.mutation(api.profiles.wipe, { deviceId: deviceId() })).catch((e) => console.warn(e));
}

/* ---------- Freunde (nur mit Konto) ---------- */
// Gibt das Ergebnis der Convex-Funktion zurück; wirft, wenn man nicht angemeldet oder der Server weg ist.
export function friendsCall(name, args = {}) {
  const a = getAuth();
  if (!client || !a) return Promise.reject(new Error("nicht angemeldet"));
  return client.action(api.friends[name], { token: a.token, ...args });
}
