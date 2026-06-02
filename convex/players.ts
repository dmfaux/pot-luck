import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import {
  assertAdmin,
  getSettings,
  loadScoringData,
  recomputeStandings,
} from "./helpers";
import { computeTeamScore } from "../lib/scoring";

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

/**
 * The leaderboard. Players come back already ranked (ranks are kept up to date
 * by recomputeStandings), with their team count, movement, and golden-boot flag.
 */
export const list = query({
  args: {},
  handler: async (ctx) => {
    const [players, assignments, settings] = await Promise.all([
      ctx.db.query("players").collect(),
      ctx.db.query("assignments").collect(),
      getSettings(ctx),
    ]);

    const countByPlayer = new Map<string, number>();
    for (const a of assignments) {
      countByPlayer.set(a.playerId, (countByPlayer.get(a.playerId) ?? 0) + 1);
    }

    let goldenBootPlayerId: string | null = null;
    if (settings?.goldenBootTeamId) {
      const owner = assignments.find(
        (a) => a.teamId === settings.goldenBootTeamId,
      );
      goldenBootPlayerId = owner?.playerId ?? null;
    }

    const rows = players.map((p) => ({
      _id: p._id,
      name: p.name,
      avatar: p.avatar ?? null,
      rank: p.rank,
      previousRank: p.previousRank,
      totalPoints: p.totalPoints,
      teamCount: countByPlayer.get(p._id) ?? 0,
      hasGoldenBoot: p._id === goldenBootPlayerId,
    }));

    rows.sort(
      (a, b) =>
        a.rank - b.rank ||
        b.totalPoints - a.totalPoints ||
        a.name.localeCompare(b.name),
    );
    return rows;
  },
});

/**
 * Self-serve signup — no password, no account. Anyone can join until the draw
 * is made, after which the roster is sealed. The name is the player's identity
 * here, so it has to be unique (case-insensitive).
 */
export const signUp = mutation({
  args: { name: v.string(), avatar: v.optional(v.string()) },
  handler: async (ctx, { name, avatar }) => {
    const settings = await getSettings(ctx);
    if (settings?.drawLocked) {
      throw new Error("The draw has been made — sign-ups are closed.");
    }
    const clean = name.trim();
    if (!clean) throw new Error("Enter your name to join.");
    if (clean.length > 24) {
      throw new Error("That name is a bit long — keep it under 24 characters.");
    }
    const existing = await ctx.db.query("players").collect();
    if (existing.some((p) => p.name.toLowerCase() === clean.toLowerCase())) {
      throw new Error("That name's already taken — add a surname or initial.");
    }
    const id = await ctx.db.insert("players", {
      name: clean,
      avatar: avatar?.trim() || undefined,
      createdAt: Date.now(),
      totalPoints: 0,
      rank: 0,
      previousRank: 0,
    });
    await recomputeStandings(ctx);
    return id;
  },
});

/** Add an office member (admin only, before the draw is locked). */
export const add = mutation({
  args: { name: v.string(), avatar: v.optional(v.string()), password: v.string() },
  handler: async (ctx, { name, avatar, password }) => {
    assertAdmin(password);
    const settings = await getSettings(ctx);
    if (settings?.drawLocked) {
      throw new Error("The draw is locked — reset it before changing players.");
    }
    const clean = name.trim();
    if (!clean) throw new Error("Player name is required.");
    const id = await ctx.db.insert("players", {
      name: clean,
      avatar: avatar?.trim() || undefined,
      createdAt: Date.now(),
      totalPoints: 0,
      rank: 0,
      previousRank: 0,
    });
    await recomputeStandings(ctx);
    return id;
  },
});

/** Remove an office member (admin only, before the draw is locked). */
export const remove = mutation({
  args: { playerId: v.id("players"), password: v.string() },
  handler: async (ctx, { playerId, password }) => {
    assertAdmin(password);
    const settings = await getSettings(ctx);
    if (settings?.drawLocked) {
      throw new Error("The draw is locked — reset it before removing players.");
    }
    // Clean up any assignments just in case, then delete the player.
    const owned = await ctx.db
      .query("assignments")
      .withIndex("by_player", (q) => q.eq("playerId", playerId))
      .collect();
    for (const a of owned) await ctx.db.delete(a._id);
    await ctx.db.delete(playerId);
    await recomputeStandings(ctx);
  },
});

/** A single player: their teams and exactly where each point came from. */
export const detail = query({
  args: { playerId: v.id("players") },
  handler: async (ctx, { playerId }) => {
    const data = await loadScoringData(ctx);
    const player = data.players.find((p) => p._id === playerId);
    if (!player) return null;

    const teamById = new Map(data.teams.map((t) => [t._id as string, t]));
    const ownedTeamIds = Object.entries(data.ownerByTeam)
      .filter(([, pid]) => pid === playerId)
      .map(([tid]) => tid);

    const teams = ownedTeamIds
      .map((tid) => ({
        team: minimalTeam(teamById.get(tid)!),
        score: computeTeamScore(
          tid,
          data.groupInputs,
          data.knockoutInputs,
          data.goldenBootTeamId,
        ),
      }))
      .sort(
        (a, b) =>
          b.score.total - a.score.total ||
          a.team.group.localeCompare(b.team.group),
      );

    const totals = teams.reduce(
      (acc, x) => ({
        groupPoints: acc.groupPoints + x.score.groupPoints,
        knockoutPoints: acc.knockoutPoints + x.score.knockoutPoints,
        goldenBootPoints: acc.goldenBootPoints + x.score.goldenBootPoints,
        total: acc.total + x.score.total,
      }),
      { groupPoints: 0, knockoutPoints: 0, goldenBootPoints: 0, total: 0 },
    );

    return {
      player: {
        _id: player._id,
        name: player.name,
        avatar: player.avatar ?? null,
        rank: player.rank,
        previousRank: player.previousRank,
        totalPoints: player.totalPoints,
      },
      teams,
      totals,
      playerCount: data.players.length,
    };
  },
});
