/**
 * lib/draw.ts — the pot-based draw algorithm, kept pure and injectable so it
 * can be unit-tested away from Convex. convex/draw.ts calls dealDraw().
 */

export interface DealtTeam {
  teamId: string;
  playerId: string;
  pot: number;
  order: number;
}

export interface DealOptions {
  /** Source of randomness in [0,1). Defaults to Math.random; inject for tests. */
  random?: () => number;
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Deal teams (bucketed by pot) out to players.
 *
 * For each pot we shuffle the teams, then deal them round-robin to players
 * ordered by how many teams they already hold (fewest first, ties broken at
 * random). That gives two guarantees:
 *   • within a pot, any two players' shares differ by at most one; and
 *   • across pots, the leftover teams go to whoever is behind, so total counts
 *     also differ by at most one.
 *
 * With 12 players each gets exactly one team per pot. Works for any player
 * count ≥ 1 (e.g. 1 player gets all 48; 48 players get one each).
 */
export function dealDraw(
  playerIds: string[],
  teamsByPot: Record<number, string[]>,
  options: DealOptions = {},
): DealtTeam[] {
  const random = options.random ?? Math.random;
  if (playerIds.length === 0) {
    throw new Error("Need at least one player to run the draw.");
  }

  const counts = new Map<string, number>();
  for (const p of playerIds) counts.set(p, 0);

  const result: DealtTeam[] = [];
  let order = 0;

  for (const pot of [1, 2, 3, 4]) {
    const potTeams = shuffle(teamsByPot[pot] ?? [], random);
    // Stable sort (V8) keeps the shuffled order among equal counts → random tiebreak.
    const dealOrder = shuffle(playerIds, random).sort(
      (a, b) => counts.get(a)! - counts.get(b)!,
    );
    for (let i = 0; i < potTeams.length; i++) {
      const playerId = dealOrder[i % dealOrder.length];
      counts.set(playerId, counts.get(playerId)! + 1);
      result.push({ teamId: potTeams[i], playerId, pot, order: order++ });
    }
  }

  return result;
}
