/**
 * ============================================================================
 *  lib/insights.ts — fun derived analytics that sit ON TOP of the scoring rules
 * ============================================================================
 *
 *  These power the "Buzz" page. Nothing here changes how the league scores —
 *  that all lives in lib/scoring.ts. This module only re-uses those rules to
 *  answer two engagement questions:
 *
 *    1. "Who got the best DRAW?"  → computePowerRankings()
 *         Rates each player's hand purely by the seeding pots of their teams,
 *         so the office can argue about the draw before a ball is kicked.
 *
 *    2. "What's at STAKE in this match?"  → applyAndDiff() / rankByTotal()
 *         Takes the current table and a hypothetical result, then reports who
 *         climbs and who falls — turning every fixture into a reason to watch.
 *
 *  Like lib/scoring.ts these are PURE functions over plain shapes, shared by
 *  the Convex backend and the UI so the two can never disagree.
 * ============================================================================
 */

import {
  GROUP_GOAL_POINTS,
  GROUP_RESULT_POINTS,
  KNOCKOUT_POINTS,
} from "./scoring.ts";

// ───────────────────────────── Power rankings ─────────────────────────────

/**
 * How much a team from each pot is "worth" when rating a hand. Pot 1 holds the
 * hosts and top seeds, Pot 4 the longest shots, so strength = 5 − pot
 * (Pot 1 → 4, Pot 4 → 1). Linear on purpose: it's easy to explain at the desk.
 */
export const POT_STRENGTH: Record<number, number> = { 1: 4, 2: 3, 3: 2, 4: 1 };

export function potStrength(pot: number): number {
  return POT_STRENGTH[pot] ?? 0;
}

/** One player's drawn hand: just the pots of the teams they own. */
export interface Hand {
  playerId: string;
  pots: number[];
}

export interface PowerRow {
  playerId: string;
  /** Total hand strength — the headline "Power Index". Higher = stronger draw. */
  index: number;
  teamCount: number;
  /** How many teams from each pot, e.g. { 1: 2, 2: 1, 3: 1, 4: 2 }. */
  potCounts: Record<number, number>;
  /** index / teamCount — "quality per team", for fairer bragging across hand sizes. */
  avgStrength: number;
  rank: number;
}

/**
 * Rank every hand by total Power Index (desc), tie-broken by per-team quality
 * then playerId for stability. Equal indexes share a rank, like the leaderboard.
 */
export function computePowerRankings(hands: Hand[]): PowerRow[] {
  const rows: PowerRow[] = hands.map((h) => {
    const potCounts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
    let index = 0;
    for (const pot of h.pots) {
      potCounts[pot] = (potCounts[pot] ?? 0) + 1;
      index += potStrength(pot);
    }
    const teamCount = h.pots.length;
    return {
      playerId: h.playerId,
      index,
      teamCount,
      potCounts,
      avgStrength: teamCount ? index / teamCount : 0,
      rank: 0,
    };
  });

  rows.sort(
    (a, b) =>
      b.index - a.index ||
      b.avgStrength - a.avgStrength ||
      a.playerId.localeCompare(b.playerId),
  );

  let lastIndex: number | null = null;
  let lastRank = 0;
  rows.forEach((r, i) => {
    if (r.index !== lastIndex) {
      lastRank = i + 1;
      lastIndex = r.index;
    }
    r.rank = lastRank;
  });

  return rows;
}

// ──────────────────────────── What-if stakes ──────────────────────────────

/**
 * Marginal points a single match can swing a team's owner, using a canonical
 * scoreline so the projection is concrete (a 1–0 win, a 0–0 draw). Real
 * scorelines pile extra goal bonuses on top — these are the floor.
 */
export const GROUP_WIN_GAIN = GROUP_RESULT_POINTS.win + GROUP_GOAL_POINTS; // 1–0
export const GROUP_DRAW_GAIN = GROUP_RESULT_POINTS.draw; // 0–0
export const GROUP_LOSS_GAIN = GROUP_RESULT_POINTS.loss; // 0
/** Lifting a finalist from runner-up to champion is worth this much. */
export const FINAL_WIN_GAIN = KNOCKOUT_POINTS.WINNER - KNOCKOUT_POINTS.F;

export interface RankedPlayer {
  playerId: string;
  total: number;
  rank: number;
}

/**
 * Rank players by total (desc), ties broken by playerId and shared like the
 * live leaderboard does — so a what-if table and the real one stay consistent.
 */
export function rankByTotal(
  rows: { playerId: string; total: number }[],
): RankedPlayer[] {
  const sorted: RankedPlayer[] = rows
    .map((r) => ({ ...r, rank: 0 }))
    .sort((a, b) => b.total - a.total || a.playerId.localeCompare(b.playerId));

  let lastTotal: number | null = null;
  let lastRank = 0;
  sorted.forEach((s, i) => {
    if (s.total !== lastTotal) {
      lastRank = i + 1;
      lastTotal = s.total;
    }
    s.rank = lastRank;
  });
  return sorted;
}

export interface Mover {
  playerId: string;
  fromRank: number;
  toRank: number;
  fromTotal: number;
  toTotal: number;
  /** Change in points (always ≥ 0 here, since a result only ever adds points). */
  delta: number;
}

export interface StakeOutcome {
  ranked: RankedPlayer[];
  /** Players whose points OR rank changed, ordered by their new rank. */
  movers: Mover[];
  leader: string | null;
  /** Total rank churn (sum of |rank change|) — how much the table is shaken. */
  drama: number;
}

/**
 * Apply per-player point deltas to a ranked base table, re-rank, and report the
 * difference. Because group points are additive per match and knockout points
 * depend only on the furthest round reached, a single result's effect is just
 * its marginal points — so this delta-and-re-rank is exact, not an estimate.
 */
export function applyAndDiff(
  base: RankedPlayer[],
  deltas: Record<string, number>,
): StakeOutcome {
  const fromById = new Map(base.map((b) => [b.playerId, b]));
  const ranked = rankByTotal(
    base.map((b) => ({
      playerId: b.playerId,
      total: b.total + (deltas[b.playerId] ?? 0),
    })),
  );

  const movers: Mover[] = [];
  let drama = 0;
  for (const n of ranked) {
    const f = fromById.get(n.playerId);
    if (!f) continue;
    if (f.rank !== n.rank || f.total !== n.total) {
      movers.push({
        playerId: n.playerId,
        fromRank: f.rank,
        toRank: n.rank,
        fromTotal: f.total,
        toTotal: n.total,
        delta: n.total - f.total,
      });
      drama += Math.abs(n.rank - f.rank);
    }
  }
  movers.sort((a, b) => a.toRank - b.toRank);

  return { ranked, movers, leader: ranked[0]?.playerId ?? null, drama };
}

/** Add two owners' gains into a deltas map, skipping unowned (null) teams. */
export function accrue(
  deltas: Record<string, number>,
  ownerA: string | null,
  gainA: number,
  ownerB: string | null,
  gainB: number,
): Record<string, number> {
  if (ownerA) deltas[ownerA] = (deltas[ownerA] ?? 0) + gainA;
  if (ownerB) deltas[ownerB] = (deltas[ownerB] ?? 0) + gainB;
  return deltas;
}
