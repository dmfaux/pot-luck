import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { assertAdmin, getSettings, recomputeStandings } from "./helpers";
import { dealDraw } from "../lib/draw";
import type { Id } from "./_generated/dataModel";

/** The draw result, joined to teams + players and ordered for the reveal. */
export const get = query({
  args: {},
  handler: async (ctx) => {
    const [assignments, teams, players, settings] = await Promise.all([
      ctx.db.query("assignments").collect(),
      ctx.db.query("teams").collect(),
      ctx.db.query("players").collect(),
      getSettings(ctx),
    ]);
    const teamById = new Map(teams.map((t) => [t._id as string, t]));
    const playerById = new Map(players.map((p) => [p._id as string, p]));

    const rows = assignments
      .map((a) => {
        const team = teamById.get(a.teamId);
        const player = playerById.get(a.playerId);
        if (!team || !player) return null;
        return {
          _id: a._id,
          order: a.order,
          pot: a.pot,
          team: {
            _id: team._id,
            name: team.name,
            code: team.code,
            flag: team.flag,
            group: team.group,
            pot: team.pot,
          },
          player: { _id: player._id, name: player.name, avatar: player.avatar ?? null },
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => a.order - b.order);

    return {
      locked: settings?.drawLocked ?? false,
      completedAt: settings?.drawCompletedAt ?? null,
      playerCount: players.length,
      teamCount: teams.length,
      assignments: rows,
    };
  },
});

/**
 * Run the one-time draw (admin only). Deals all 48 teams to players so that,
 * within each pot, everyone gets as equal a share as possible; any remainder
 * goes to whoever currently has the fewest teams (broken at random), which
 * keeps both the per-pot split and the overall totals fair. Works for any
 * player count from 1 to 48. Locks the result when done.
 */
export const run = mutation({
  args: { password: v.string() },
  handler: async (ctx, { password }) => {
    assertAdmin(password);

    const settings = await getSettings(ctx);
    if (settings?.drawLocked) {
      throw new Error("Already drawn. Reset the draw before running it again.");
    }

    const players = await ctx.db.query("players").collect();
    if (players.length === 0) {
      throw new Error("Add at least one player before running the draw.");
    }
    const teams = await ctx.db.query("teams").collect();
    if (teams.length === 0) {
      throw new Error("No teams found — run the seed first (npm run seed).");
    }

    // Clear any stray assignments first.
    for (const a of await ctx.db.query("assignments").collect()) {
      await ctx.db.delete(a._id);
    }

    // Bucket team ids by pot, then deal them out fairly (see lib/draw.ts).
    const teamsByPot: Record<number, string[]> = { 1: [], 2: [], 3: [], 4: [] };
    for (const t of teams) teamsByPot[t.pot]?.push(t._id);

    const dealt = dealDraw(
      players.map((p) => p._id),
      teamsByPot,
    );
    for (const d of dealt) {
      await ctx.db.insert("assignments", {
        teamId: d.teamId as Id<"teams">,
        playerId: d.playerId as Id<"players">,
        pot: d.pot,
        order: d.order,
      });
    }
    const order = dealt.length;

    if (settings) {
      await ctx.db.patch(settings._id, {
        drawLocked: true,
        drawCompletedAt: Date.now(),
      });
    } else {
      await ctx.db.insert("settings", {
        key: "global",
        drawLocked: true,
        drawCompletedAt: Date.now(),
        goldenBootTeamId: null,
      });
    }

    await recomputeStandings(ctx);
    return { dealt: order, players: players.length };
  },
});

/** Reset the draw so it can be run again (admin only). Keeps results & players. */
export const reset = mutation({
  args: { password: v.string() },
  handler: async (ctx, { password }) => {
    assertAdmin(password);
    for (const a of await ctx.db.query("assignments").collect()) {
      await ctx.db.delete(a._id);
    }
    const settings = await getSettings(ctx);
    if (settings) {
      await ctx.db.patch(settings._id, {
        drawLocked: false,
        drawCompletedAt: null,
      });
    }
    await recomputeStandings(ctx);
  },
});
