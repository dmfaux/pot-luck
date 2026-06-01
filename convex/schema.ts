import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

/**
 * Pot Luck data model. Everything the app needs lives in these tables.
 * Scores on matches are nullable so an unplayed fixture reads as "not entered".
 */
export default defineSchema({
  // The 48 World Cup teams, seeded from data/teams.ts.
  teams: defineTable({
    slug: v.string(), // stable key matching data/teams.ts
    name: v.string(),
    code: v.string(),
    flag: v.string(),
    group: v.string(), // "A".."L"
    pot: v.number(), // 1..4
    order: v.number(), // stable display order
  })
    .index("by_slug", ["slug"])
    .index("by_group", ["group"]),

  // Office members. Standings fields are denormalised and kept up to date
  // by recomputeStandings() after every result change.
  players: defineTable({
    name: v.string(),
    avatar: v.optional(v.string()), // emoji
    createdAt: v.number(),
    totalPoints: v.number(),
    rank: v.number(),
    previousRank: v.number(), // for the live movement arrows
  }).index("by_createdAt", ["createdAt"]),

  // The draw result: which player owns which team. One row per team.
  assignments: defineTable({
    teamId: v.id("teams"),
    playerId: v.id("players"),
    pot: v.number(),
    order: v.number(), // reveal order
  })
    .index("by_team", ["teamId"])
    .index("by_player", ["playerId"]),

  // Group-stage fixtures (round-robin, 6 per group), seeded once.
  groupMatches: defineTable({
    group: v.string(),
    teamAId: v.id("teams"),
    teamBId: v.id("teams"),
    scoreA: v.union(v.number(), v.null()),
    scoreB: v.union(v.number(), v.null()),
    played: v.boolean(),
    order: v.number(),
  }).index("by_group", ["group"]),

  // Knockout fixtures, created round-by-round by an admin.
  knockoutMatches: defineTable({
    round: v.string(), // "R32" | "R16" | "QF" | "SF" | "F"
    slot: v.number(), // ordering within a round
    label: v.optional(v.string()), // e.g. "Winner A vs Runner-up B"
    teamAId: v.union(v.id("teams"), v.null()),
    teamBId: v.union(v.id("teams"), v.null()),
    scoreA: v.union(v.number(), v.null()),
    scoreB: v.union(v.number(), v.null()),
    winnerId: v.union(v.id("teams"), v.null()), // set even if score is level (penalties)
    played: v.boolean(),
  }).index("by_round", ["round"]),

  // Single-row global settings.
  settings: defineTable({
    key: v.string(), // always "global"
    drawLocked: v.boolean(),
    drawCompletedAt: v.union(v.number(), v.null()),
    goldenBootTeamId: v.union(v.id("teams"), v.null()),
  }).index("by_key", ["key"]),
});
