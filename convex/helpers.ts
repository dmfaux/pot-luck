/**
 * Shared backend helpers. Nothing here is a Convex function — these are plain
 * utilities imported by the query/mutation files.
 */
import type { MutationCtx, QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import {
  computeStandings,
  type GroupMatchInput,
  type KnockoutMatchInput,
  type KnockoutRound,
} from "../lib/scoring";

/**
 * Admin gate. The password is checked here, SERVER-SIDE, against the
 * ADMIN_PASSWORD environment variable on the Convex deployment. Throwing
 * rejects the mutation, so non-admins simply cannot write.
 */
export function assertAdmin(password: string): void {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) {
    throw new Error(
      "Admin is not configured. Set ADMIN_PASSWORD on the Convex deployment: " +
        'npx convex env set ADMIN_PASSWORD "your-password"',
    );
  }
  if (password !== expected) {
    throw new Error("Incorrect admin password.");
  }
}

/** Read the global settings row (may be null before seeding). */
export async function getSettings(
  ctx: QueryCtx,
): Promise<Doc<"settings"> | null> {
  return await ctx.db
    .query("settings")
    .withIndex("by_key", (q) => q.eq("key", "global"))
    .unique();
}

/** Load everything the scoring engine needs, in scoring-friendly shapes. */
export async function loadScoringData(ctx: QueryCtx) {
  const [teams, players, assignments, groupMatches, knockoutMatches, settings] =
    await Promise.all([
      ctx.db.query("teams").collect(),
      ctx.db.query("players").collect(),
      ctx.db.query("assignments").collect(),
      ctx.db.query("groupMatches").collect(),
      ctx.db.query("knockoutMatches").collect(),
      getSettings(ctx),
    ]);

  const ownerByTeam: Record<string, string> = {};
  for (const a of assignments) ownerByTeam[a.teamId] = a.playerId;

  const groupInputs: GroupMatchInput[] = groupMatches.map((m) => ({
    teamAId: m.teamAId,
    teamBId: m.teamBId,
    scoreA: m.scoreA,
    scoreB: m.scoreB,
    played: m.played,
  }));

  const knockoutInputs: KnockoutMatchInput[] = knockoutMatches.map((m) => ({
    round: m.round as KnockoutRound,
    teamAId: m.teamAId,
    teamBId: m.teamBId,
    scoreA: m.scoreA,
    scoreB: m.scoreB,
    winnerId: m.winnerId,
    played: m.played,
  }));

  return {
    teams,
    players,
    assignments,
    groupMatches,
    knockoutMatches,
    settings,
    ownerByTeam,
    groupInputs,
    knockoutInputs,
    goldenBootTeamId: (settings?.goldenBootTeamId ?? null) as Id<"teams"> | null,
  };
}

/**
 * Recompute every player's total and rank and persist them. Call this at the
 * end of any mutation that can change scores (results, draw, golden boot,
 * adding/removing players). `previousRank` is set to the rank from before this
 * recompute, which powers the leaderboard's movement arrows.
 */
export async function recomputeStandings(ctx: MutationCtx): Promise<void> {
  const data = await loadScoringData(ctx);

  const standings = computeStandings({
    playerIds: data.players.map((p) => p._id),
    ownerByTeam: data.ownerByTeam,
    groupMatches: data.groupInputs,
    knockoutMatches: data.knockoutInputs,
    goldenBootTeamId: data.goldenBootTeamId,
  });

  const byId = new Map(standings.map((s) => [s.playerId, s]));
  for (const p of data.players) {
    const s = byId.get(p._id);
    if (!s) continue;
    await ctx.db.patch(p._id, {
      // `p.rank || s.rank` → first-ever recompute shows no movement.
      previousRank: p.rank || s.rank,
      rank: s.rank,
      totalPoints: s.total,
    });
  }
}
