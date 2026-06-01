/**
 * ============================================================================
 *  lib/scoring.ts — the one place where all scoring rules live
 * ============================================================================
 *
 *  Every point in Pot Luck is computed here. Change a number in the CONSTANTS
 *  block below and the whole app (leaderboard, player breakdowns, team pages)
 *  updates accordingly — there are no scoring rules hidden anywhere else.
 *
 *  These functions are PURE: they take plain arrays/objects and return numbers.
 *  They are used both by the Convex backend (to rank players) and by the UI
 *  (to show breakdowns), so the two can never disagree.
 * ============================================================================
 */

// ───────────────────────────── CONSTANTS ──────────────────────────────────
// ↓↓↓ EDIT THESE to change how the league scores. ↓↓↓

/** Group-stage result points, awarded per owned team, per match. */
export const GROUP_RESULT_POINTS = {
  win: 3,
  draw: 1,
  loss: 0,
} as const;

/** Bonus points per goal an owned team scores in the GROUP stage. */
export const GROUP_GOAL_POINTS = 1;

/**
 * Knockout progression points, awarded per owned team for the FURTHEST round
 * it reaches. These do NOT stack — a team that reaches the Quarter-finals
 * scores 8 (not 3 + 5 + 8). Winning the tournament is its own top tier.
 */
export const KNOCKOUT_POINTS = {
  R32: 3, // reached the Round of 32
  R16: 5, // reached the Round of 16
  QF: 8, // reached the Quarter-finals
  SF: 12, // reached the Semi-finals
  F: 18, // reached the Final (runner-up)
  WINNER: 30, // won the whole thing 🏆
} as const;

/**
 * Golden Boot bonus — awarded once, by an admin, to the player who owns the
 * country of the tournament's top scorer. (See the "extras" in the brief.)
 */
export const GOLDEN_BOOT_BONUS = 10;

// ↑↑↑ EDIT THESE to change how the league scores. ↑↑↑
// ───────────────────────────────────────────────────────────────────────────

/** Knockout rounds, in order from earliest to latest. */
export const KNOCKOUT_ROUNDS = ["R32", "R16", "QF", "SF", "F"] as const;
export type KnockoutRound = (typeof KNOCKOUT_ROUNDS)[number];

/** Friendly labels for each knockout round. */
export const ROUND_LABEL: Record<KnockoutRound, string> = {
  R32: "Round of 32",
  R16: "Round of 16",
  QF: "Quarter-final",
  SF: "Semi-final",
  F: "Final",
};

// ─────────────────────────────── Types ────────────────────────────────────
// Minimal, backend-agnostic shapes. Convex `Id`s are just strings here.

export interface GroupMatchInput {
  teamAId: string;
  teamBId: string;
  scoreA: number | null;
  scoreB: number | null;
  played: boolean;
}

export interface KnockoutMatchInput {
  round: KnockoutRound;
  teamAId: string | null;
  teamBId: string | null;
  scoreA: number | null;
  scoreB: number | null;
  /** The team set to advance (allows a winner even when the score is level). */
  winnerId: string | null;
  played: boolean;
}

// ─────────────────────────── Group-stage maths ────────────────────────────

export interface TeamGroupStats {
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  /** Standard football table points (3/1/0) — used to RANK the group table. */
  tablePoints: number;
}

const EMPTY_STATS: TeamGroupStats = {
  played: 0, won: 0, drawn: 0, lost: 0,
  goalsFor: 0, goalsAgainst: 0, goalDifference: 0, tablePoints: 0,
};

/** Aggregate a single team's group-stage record from its played matches. */
export function teamGroupStats(
  teamId: string,
  matches: GroupMatchInput[],
): TeamGroupStats {
  const s: TeamGroupStats = { ...EMPTY_STATS };
  for (const m of matches) {
    if (!m.played || m.scoreA === null || m.scoreB === null) continue;
    const isA = m.teamAId === teamId;
    const isB = m.teamBId === teamId;
    if (!isA && !isB) continue;
    const gf = isA ? m.scoreA : m.scoreB;
    const ga = isA ? m.scoreB : m.scoreA;
    s.played += 1;
    s.goalsFor += gf;
    s.goalsAgainst += ga;
    if (gf > ga) s.won += 1;
    else if (gf === ga) s.drawn += 1;
    else s.lost += 1;
  }
  s.goalDifference = s.goalsFor - s.goalsAgainst;
  s.tablePoints =
    s.won * GROUP_RESULT_POINTS.win + s.drawn * GROUP_RESULT_POINTS.draw;
  return s;
}

/**
 * Pot Luck group-stage points for one team:
 *   result points (3/1/0 per match) + 1 per goal scored.
 * Note this differs from `tablePoints`, which is only used to order the table.
 */
export function teamGroupPoints(
  teamId: string,
  matches: GroupMatchInput[],
): number {
  const s = teamGroupStats(teamId, matches);
  const resultPoints =
    s.won * GROUP_RESULT_POINTS.win +
    s.drawn * GROUP_RESULT_POINTS.draw +
    s.lost * GROUP_RESULT_POINTS.loss;
  return resultPoints + s.goalsFor * GROUP_GOAL_POINTS;
}

export interface GroupTableRow extends TeamGroupStats {
  teamId: string;
  rank: number;
}

/**
 * Build a ranked group table for the given team ids.
 * Tie-breakers, in order: table points → goal difference → goals for.
 * (Ties beyond that keep input order, which the caller can make deterministic.)
 */
export function buildGroupTable(
  teamIds: string[],
  matches: GroupMatchInput[],
): GroupTableRow[] {
  const rows = teamIds.map((teamId) => ({
    teamId,
    ...teamGroupStats(teamId, matches),
    rank: 0,
  }));
  rows.sort(
    (a, b) =>
      b.tablePoints - a.tablePoints ||
      b.goalDifference - a.goalDifference ||
      b.goalsFor - a.goalsFor,
  );
  rows.forEach((row, i) => (row.rank = i + 1));
  return rows;
}

// ─────────────────────────── Knockout maths ───────────────────────────────

export interface TeamKnockoutResult {
  /** Deepest round the team appears in, or null if it didn't make the knockouts. */
  furthestRound: KnockoutRound | null;
  isChampion: boolean;
  points: number;
  label: string;
}

const ROUND_INDEX: Record<KnockoutRound, number> = {
  R32: 0, R16: 1, QF: 2, SF: 3, F: 4,
};

/**
 * A team's knockout outcome. A team "reaches" a round simply by being placed
 * into one of that round's fixtures — which is exactly the admin confirming it
 * advanced. The champion is whoever is set as the winner of the Final.
 */
export function teamKnockoutResult(
  teamId: string,
  matches: KnockoutMatchInput[],
): TeamKnockoutResult {
  let furthest: KnockoutRound | null = null;
  let isChampion = false;

  for (const m of matches) {
    const inMatch = m.teamAId === teamId || m.teamBId === teamId;
    if (inMatch) {
      if (furthest === null || ROUND_INDEX[m.round] > ROUND_INDEX[furthest]) {
        furthest = m.round;
      }
    }
    if (m.round === "F" && m.winnerId === teamId) isChampion = true;
  }

  if (isChampion) {
    return {
      furthestRound: "F",
      isChampion: true,
      points: KNOCKOUT_POINTS.WINNER,
      label: "Champions 🏆",
    };
  }
  if (furthest === null) {
    return { furthestRound: null, isChampion: false, points: 0, label: "—" };
  }
  return {
    furthestRound: furthest,
    isChampion: false,
    points: KNOCKOUT_POINTS[furthest],
    label: ROUND_LABEL[furthest],
  };
}

// ───────────────────────── Per-team & per-player totals ────────────────────

export interface TeamScore {
  teamId: string;
  groupPoints: number;
  knockoutPoints: number;
  goldenBootPoints: number;
  total: number;
  groupStats: TeamGroupStats;
  knockout: TeamKnockoutResult;
}

export function computeTeamScore(
  teamId: string,
  groupMatches: GroupMatchInput[],
  knockoutMatches: KnockoutMatchInput[],
  goldenBootTeamId: string | null,
): TeamScore {
  const groupStats = teamGroupStats(teamId, groupMatches);
  const groupPoints = teamGroupPoints(teamId, groupMatches);
  const knockout = teamKnockoutResult(teamId, knockoutMatches);
  const goldenBootPoints =
    goldenBootTeamId === teamId ? GOLDEN_BOOT_BONUS : 0;
  return {
    teamId,
    groupPoints,
    knockoutPoints: knockout.points,
    goldenBootPoints,
    total: groupPoints + knockout.points + goldenBootPoints,
    groupStats,
    knockout,
  };
}

export interface PlayerStanding {
  playerId: string;
  total: number;
  groupPoints: number;
  knockoutPoints: number;
  goldenBootPoints: number;
  teamIds: string[];
  rank: number;
}

export interface StandingsInput {
  /** playerId for every player, even those with no teams yet. */
  playerIds: string[];
  /** teamId → playerId who owns it (from the draw). */
  ownerByTeam: Record<string, string>;
  groupMatches: GroupMatchInput[];
  knockoutMatches: KnockoutMatchInput[];
  goldenBootTeamId: string | null;
}

/**
 * The whole league table. Sums every owned team's points per player, then
 * ranks players (ties share a rank). Used by the live leaderboard.
 */
export function computeStandings(input: StandingsInput): PlayerStanding[] {
  const byPlayer = new Map<string, PlayerStanding>();
  for (const playerId of input.playerIds) {
    byPlayer.set(playerId, {
      playerId, total: 0, groupPoints: 0, knockoutPoints: 0,
      goldenBootPoints: 0, teamIds: [], rank: 0,
    });
  }

  for (const [teamId, playerId] of Object.entries(input.ownerByTeam)) {
    const standing = byPlayer.get(playerId);
    if (!standing) continue; // owner was removed; ignore stale assignment
    const ts = computeTeamScore(
      teamId,
      input.groupMatches,
      input.knockoutMatches,
      input.goldenBootTeamId,
    );
    standing.teamIds.push(teamId);
    standing.groupPoints += ts.groupPoints;
    standing.knockoutPoints += ts.knockoutPoints;
    standing.goldenBootPoints += ts.goldenBootPoints;
    standing.total += ts.total;
  }

  const standings = [...byPlayer.values()];
  // Highest total first; break ties so the order is stable across recomputes.
  standings.sort((a, b) => b.total - a.total || a.playerId.localeCompare(b.playerId));

  // Dense-ish ranking: equal totals share a rank ("1, 1, 3, ...").
  let lastTotal: number | null = null;
  let lastRank = 0;
  standings.forEach((s, i) => {
    if (s.total !== lastTotal) {
      lastRank = i + 1;
      lastTotal = s.total;
    }
    s.rank = lastRank;
  });

  return standings;
}
