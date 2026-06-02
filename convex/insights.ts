import { query } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { getSettings, loadScoringData } from "./helpers";
import { computeStandings } from "../lib/scoring";
import {
  accrue,
  applyAndDiff,
  computePowerRankings,
  FINAL_WIN_GAIN,
  GROUP_DRAW_GAIN,
  GROUP_LOSS_GAIN,
  GROUP_WIN_GAIN,
  type Mover,
  type RankedPlayer,
} from "../lib/insights";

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

// ─────────────────────────── Power rankings ───────────────────────────────

/**
 * Rates every player's HAND by the seeding pots of their drawn teams — the
 * "who got the best draw?" verdict. Null until the draw is locked, so the page
 * can show a pre-draw placeholder instead.
 */
export const powerRankings = query({
  args: {},
  handler: async (ctx) => {
    const [settings, teams, players, assignments] = await Promise.all([
      getSettings(ctx),
      ctx.db.query("teams").collect(),
      ctx.db.query("players").collect(),
      ctx.db.query("assignments").collect(),
    ]);

    if (!settings?.drawLocked || assignments.length === 0) return null;

    const potByTeam = new Map(teams.map((t) => [t._id as string, t.pot]));
    const potsByPlayer = new Map<string, number[]>();
    for (const a of assignments) {
      const pot = potByTeam.get(a.teamId);
      if (pot == null) continue;
      const list = potsByPlayer.get(a.playerId) ?? [];
      list.push(pot);
      potsByPlayer.set(a.playerId, list);
    }

    const playerById = new Map(players.map((p) => [p._id as string, p]));
    const ranked = computePowerRankings(
      players.map((p) => ({
        playerId: p._id,
        pots: potsByPlayer.get(p._id) ?? [],
      })),
    );

    const rows = ranked.map((r) => {
      const p = playerById.get(r.playerId)!;
      return { ...r, name: p.name, avatar: p.avatar ?? null };
    });

    // Two playful superlatives for the header — but only when the field
    // actually differs. If every hand holds the same pot mix (e.g. an even
    // split), there's no standout: we show neither, and a single hand is never
    // branded as both heavyweight AND underdog.
    const pot1 = rows.map((r) => r.potCounts[1] ?? 0);
    const pot4 = rows.map((r) => r.potCounts[4] ?? 0);
    const pot1Varies = Math.max(...pot1) > Math.min(...pot1);
    const pot4Varies = Math.max(...pot4) > Math.min(...pot4);

    const heavyweight = pot1Varies
      ? [...rows].sort((a, b) => b.potCounts[1] - a.potCounts[1] || b.index - a.index)[0]
      : null;
    const underdog = pot4Varies
      ? [...rows].sort((a, b) => b.potCounts[4] - a.potCounts[4] || a.index - b.index)[0]
      : null;

    const heavyweightId = heavyweight?.potCounts[1] ? heavyweight.playerId : null;
    let underdogId = underdog?.potCounts[4] ? underdog.playerId : null;
    // One big hand can top both pot extremes; if so, keep just the headline.
    if (underdogId && underdogId === heavyweightId) underdogId = null;

    return { rows, highlights: { heavyweightId, underdogId } };
  },
});

// ───────────────────────────── What-if stakes ─────────────────────────────

type PlayerLite = { playerId: string; name: string; avatar: string | null };

/**
 * For every still-to-play fixture that could move the table, the three results
 * (or two, for a final) and exactly who climbs or falls under each. Sorted by
 * how much drama each match carries, so "the games that matter" rise to the top.
 */
export const stakes = query({
  args: {},
  handler: async (ctx) => {
    const data = await loadScoringData(ctx);
    if (!data.settings?.drawLocked) {
      return { drawDone: false, started: false, matches: [], hiddenCount: 0 };
    }

    const standings = computeStandings({
      playerIds: data.players.map((p) => p._id),
      ownerByTeam: data.ownerByTeam,
      groupMatches: data.groupInputs,
      knockoutMatches: data.knockoutInputs,
      goldenBootTeamId: data.goldenBootTeamId,
    });
    const base: RankedPlayer[] = standings.map((s) => ({
      playerId: s.playerId,
      total: s.total,
      rank: s.rank,
    }));

    const started = data.groupMatches.some((m) => m.played);
    const playerById = new Map(data.players.map((p) => [p._id as string, p]));
    const teamById = new Map(data.teams.map((t) => [t._id as string, t]));

    const ownerOf = (teamId: string): string | null =>
      data.ownerByTeam[teamId] ?? null;
    const playerLite = (playerId: string | null): PlayerLite | null => {
      if (!playerId) return null;
      const p = playerById.get(playerId);
      return p ? { playerId, name: p.name, avatar: p.avatar ?? null } : null;
    };
    const moversView = (movers: Mover[]) =>
      movers
        .filter((m) => m.fromRank !== m.toRank)
        .map((m) => ({
          ...playerLite(m.playerId)!,
          fromRank: m.fromRank,
          toRank: m.toRank,
          delta: m.delta,
        }));

    const scenario = (key: string, deltas: Record<string, number>) => {
      const out = applyAndDiff(base, deltas);
      return {
        key,
        movers: moversView(out.movers),
        leaderId: out.leader,
        drama: out.drama,
      };
    };

    type Card = {
      kind: "group" | "final";
      matchId: string;
      group: string | null;
      teamA: ReturnType<typeof minimalTeam>;
      teamB: ReturnType<typeof minimalTeam>;
      ownerA: PlayerLite | null;
      ownerB: PlayerLite | null;
      scenarios: ReturnType<typeof scenario>[];
      drama: number;
    };
    const cards: Card[] = [];

    // Unplayed group fixtures: home win / draw / away win.
    for (const m of data.groupMatches) {
      if (m.played) continue;
      const teamA = teamById.get(m.teamAId);
      const teamB = teamById.get(m.teamBId);
      if (!teamA || !teamB) continue;
      const oa = ownerOf(m.teamAId);
      const ob = ownerOf(m.teamBId);

      const scenarios = [
        scenario("A", accrue({}, oa, GROUP_WIN_GAIN, ob, GROUP_LOSS_GAIN)),
        scenario("D", accrue({}, oa, GROUP_DRAW_GAIN, ob, GROUP_DRAW_GAIN)),
        scenario("B", accrue({}, oa, GROUP_LOSS_GAIN, ob, GROUP_WIN_GAIN)),
      ];
      cards.push({
        kind: "group",
        matchId: m._id,
        group: m.group,
        teamA: minimalTeam(teamA),
        teamB: minimalTeam(teamB),
        ownerA: playerLite(oa),
        ownerB: playerLite(ob),
        scenarios,
        drama: Math.max(...scenarios.map((s) => s.drama)),
      });
    }

    // The final, if set but unplayed: only the champion bonus is still at stake
    // (reaching the final is already banked the moment both teams are placed).
    for (const m of data.knockoutMatches) {
      if (m.round !== "F" || m.played || !m.teamAId || !m.teamBId) continue;
      const teamA = teamById.get(m.teamAId);
      const teamB = teamById.get(m.teamBId);
      if (!teamA || !teamB) continue;
      const oa = ownerOf(m.teamAId);
      const ob = ownerOf(m.teamBId);

      const scenarios = [
        scenario("A", accrue({}, oa, FINAL_WIN_GAIN, ob, 0)),
        scenario("B", accrue({}, oa, 0, ob, FINAL_WIN_GAIN)),
      ];
      cards.push({
        kind: "final",
        matchId: m._id,
        group: null,
        teamA: minimalTeam(teamA),
        teamB: minimalTeam(teamB),
        ownerA: playerLite(oa),
        ownerB: playerLite(ob),
        scenarios,
        drama: Math.max(...scenarios.map((s) => s.drama)),
      });
    }

    // Only matches that actually shake the table, most pivotal first. Finals
    // always make the cut (they're the climax) even if the bonus moves no one.
    const ranked = cards
      .filter((c) => c.drama > 0 || c.kind === "final")
      .sort(
        (a, b) =>
          (b.kind === "final" ? 1 : 0) - (a.kind === "final" ? 1 : 0) ||
          b.drama - a.drama,
      );

    const CAP = 12;
    return {
      drawDone: true,
      started,
      matches: ranked.slice(0, CAP),
      hiddenCount: Math.max(0, ranked.length - CAP),
    };
  },
});
