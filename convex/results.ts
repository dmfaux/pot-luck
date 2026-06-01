import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import {
  assertAdmin,
  getSettings,
  loadScoringData,
  recomputeStandings,
} from "./helpers";
import { GROUPS } from "../data/teams";
import {
  buildGroupTable,
  KNOCKOUT_ROUNDS,
  ROUND_LABEL,
  type KnockoutRound,
} from "../lib/scoring";

function minimalTeam(t: Doc<"teams">) {
  return {
    _id: t._id,
    name: t.name,
    code: t.code,
    flag: t.flag,
    group: t.group,
    pot: t.pot,
  };
}

function assertNonNegativeInt(n: number, label: string) {
  if (!Number.isInteger(n) || n < 0) {
    throw new Error(`${label} must be a whole number of 0 or more.`);
  }
}

// ─────────────────────────────── Queries ──────────────────────────────────

/** All 12 groups, each with a ranked table and its fixtures. */
export const groups = query({
  args: {},
  handler: async (ctx) => {
    const data = await loadScoringData(ctx);
    const teamById = new Map(data.teams.map((t) => [t._id as string, t]));
    const playerById = new Map(data.players.map((p) => [p._id as string, p]));

    return GROUPS.map((g) => {
      const groupTeams = data.teams
        .filter((t) => t.group === g)
        .sort((a, b) => a.order - b.order);

      const table = buildGroupTable(
        groupTeams.map((t) => t._id),
        data.groupInputs,
      ).map((row) => {
        const team = teamById.get(row.teamId)!;
        const ownerId = data.ownerByTeam[row.teamId];
        const owner = ownerId ? playerById.get(ownerId) : undefined;
        return {
          ...row,
          team: minimalTeam(team),
          owner: owner
            ? { _id: owner._id, name: owner.name, avatar: owner.avatar ?? null }
            : null,
        };
      });

      const matches = data.groupMatches
        .filter((m) => m.group === g)
        .sort((a, b) => a.order - b.order)
        .map((m) => ({
          _id: m._id,
          teamA: minimalTeam(teamById.get(m.teamAId)!),
          teamB: minimalTeam(teamById.get(m.teamBId)!),
          scoreA: m.scoreA,
          scoreB: m.scoreB,
          played: m.played,
        }));

      return { group: g, table, matches };
    });
  },
});

/** Knockout fixtures grouped by round, plus the list of teams for pickers. */
export const knockout = query({
  args: {},
  handler: async (ctx) => {
    const [matches, teams] = await Promise.all([
      ctx.db.query("knockoutMatches").collect(),
      ctx.db.query("teams").collect(),
    ]);
    const teamById = new Map(teams.map((t) => [t._id as string, t]));

    const pickerTeams = [...teams]
      .sort((a, b) => a.group.localeCompare(b.group) || a.order - b.order)
      .map(minimalTeam);

    const rounds = KNOCKOUT_ROUNDS.map((r) => ({
      round: r,
      label: ROUND_LABEL[r],
      matches: matches
        .filter((m) => m.round === r)
        .sort((a, b) => a.slot - b.slot)
        .map((m) => ({
          _id: m._id,
          slot: m.slot,
          label: m.label ?? null,
          teamA: m.teamAId ? minimalTeam(teamById.get(m.teamAId)!) : null,
          teamB: m.teamBId ? minimalTeam(teamById.get(m.teamBId)!) : null,
          scoreA: m.scoreA,
          scoreB: m.scoreB,
          winnerId: m.winnerId,
          played: m.played,
        })),
    }));

    return { rounds, teams: pickerTeams };
  },
});

// ────────────────────────── Group result mutations ────────────────────────

/** Enter (or correct) a group-stage score line. Admin only. */
export const setGroupScore = mutation({
  args: {
    matchId: v.id("groupMatches"),
    scoreA: v.number(),
    scoreB: v.number(),
    password: v.string(),
  },
  handler: async (ctx, { matchId, scoreA, scoreB, password }) => {
    assertAdmin(password);
    assertNonNegativeInt(scoreA, "Score");
    assertNonNegativeInt(scoreB, "Score");
    await ctx.db.patch(matchId, { scoreA, scoreB, played: true });
    await recomputeStandings(ctx);
  },
});

/** Clear a group result back to "not played". Admin only. */
export const clearGroupScore = mutation({
  args: { matchId: v.id("groupMatches"), password: v.string() },
  handler: async (ctx, { matchId, password }) => {
    assertAdmin(password);
    await ctx.db.patch(matchId, { scoreA: null, scoreB: null, played: false });
    await recomputeStandings(ctx);
  },
});

// ──────────────────────── Knockout result mutations ───────────────────────

/** Add an empty fixture to a knockout round. Admin only. */
export const addKnockoutMatch = mutation({
  args: { round: v.string(), password: v.string() },
  handler: async (ctx, { round, password }) => {
    assertAdmin(password);
    if (!KNOCKOUT_ROUNDS.includes(round as KnockoutRound)) {
      throw new Error(`Unknown round "${round}".`);
    }
    const existing = await ctx.db
      .query("knockoutMatches")
      .withIndex("by_round", (q) => q.eq("round", round))
      .collect();
    const slot =
      existing.reduce((max, m) => Math.max(max, m.slot), -1) + 1;
    return await ctx.db.insert("knockoutMatches", {
      round,
      slot,
      teamAId: null,
      teamBId: null,
      scoreA: null,
      scoreB: null,
      winnerId: null,
      played: false,
    });
  },
});

/** Set the full state of a knockout fixture. Admin only. */
export const updateKnockoutMatch = mutation({
  args: {
    matchId: v.id("knockoutMatches"),
    teamAId: v.union(v.id("teams"), v.null()),
    teamBId: v.union(v.id("teams"), v.null()),
    scoreA: v.union(v.number(), v.null()),
    scoreB: v.union(v.number(), v.null()),
    winnerId: v.union(v.id("teams"), v.null()),
    played: v.boolean(),
    label: v.optional(v.string()),
    password: v.string(),
  },
  handler: async (ctx, args) => {
    assertAdmin(args.password);
    if (args.scoreA !== null) assertNonNegativeInt(args.scoreA, "Score");
    if (args.scoreB !== null) assertNonNegativeInt(args.scoreB, "Score");
    if (
      args.winnerId !== null &&
      args.winnerId !== args.teamAId &&
      args.winnerId !== args.teamBId
    ) {
      throw new Error("The winner must be one of the two teams in the fixture.");
    }
    await ctx.db.patch(args.matchId, {
      teamAId: args.teamAId,
      teamBId: args.teamBId,
      scoreA: args.scoreA,
      scoreB: args.scoreB,
      winnerId: args.winnerId,
      played: args.played,
      label: args.label?.trim() || undefined,
    });
    await recomputeStandings(ctx);
  },
});

/** Delete a knockout fixture. Admin only. */
export const deleteKnockoutMatch = mutation({
  args: { matchId: v.id("knockoutMatches"), password: v.string() },
  handler: async (ctx, { matchId, password }) => {
    assertAdmin(password);
    await ctx.db.delete(matchId);
    await recomputeStandings(ctx);
  },
});

// ──────────────────────────── Golden Boot (extra) ─────────────────────────

/** Award (or clear) the Golden Boot bonus to the owner of a team. Admin only. */
export const awardGoldenBoot = mutation({
  args: { teamId: v.union(v.id("teams"), v.null()), password: v.string() },
  handler: async (ctx, { teamId, password }) => {
    assertAdmin(password);
    const settings = await getSettings(ctx);
    if (settings) {
      await ctx.db.patch(settings._id, { goldenBootTeamId: teamId });
    } else {
      await ctx.db.insert("settings", {
        key: "global",
        drawLocked: false,
        drawCompletedAt: null,
        goldenBootTeamId: teamId,
      });
    }
    await recomputeStandings(ctx);
  },
});
