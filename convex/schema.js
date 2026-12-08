import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

const session = { date: v.string(), day: v.number(), sets: v.array(v.object({ id: v.string(), reps: v.number(), kg: v.number() })), feel: v.union(v.string(), v.null()) };

export default defineSchema({
  // Konten: nur Name und gesalzener Passwort-Hash (PBKDF2), nie das Passwort selbst.
  users: defineTable({
    username: v.string(),
    usernameKey: v.string(),
    salt: v.string(),
    hash: v.string(),
    iterations: v.number(),
    created: v.number(),
    fails: v.optional(v.number()),
    lockUntil: v.optional(v.number()),
    friendCode: v.optional(v.string()), // UserID zum direkten Finden
    isPublic: v.optional(v.boolean()), // in der Gym-Buddy-Suche sichtbar (Standard: nein)
  }).index("by_key", ["usernameKey"]).index("by_code", ["friendCode"]).index("by_public", ["isPublic"]),
  // Freundschaften: from hat angefragt, to entscheidet.
  friendships: defineTable({
    from: v.id("users"),
    to: v.id("users"),
    accepted: v.boolean(),
    created: v.number(),
  }).index("by_from", ["from", "to"]).index("by_to", ["to"]),
  // Angemeldete Sitzungen: gespeichert wird nur der SHA-256 des Tokens.
  tokens: defineTable({
    userId: v.id("users"),
    tokenHash: v.string(),
    expires: v.number(),
  }).index("by_hash", ["tokenHash"]).index("by_user", ["userId"]),
  // Daten gehören entweder zu einem Konto (userId) oder zu einem Gast-Gerät (deviceId).
  profiles: defineTable({
    deviceId: v.optional(v.string()),
    userId: v.optional(v.id("users")),
    consent: v.boolean(),
    answers: v.any(),
    plan: v.any(),
    shift: v.any(),
    extra: v.optional(v.any()),
    updatedAt: v.number(),
  }).index("by_device", ["deviceId"]).index("by_user", ["userId"]),
  sessions: defineTable({
    deviceId: v.optional(v.string()),
    userId: v.optional(v.id("users")),
    ...session,
  }).index("by_device", ["deviceId"]).index("by_user", ["userId"]),
});
