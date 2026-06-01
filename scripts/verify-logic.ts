/**
 * Standalone sanity checks for the pure logic (scoring + draw). Run with:
 *   node scripts/verify-logic.ts
 * Node ≥ 22.18 strips the TypeScript types automatically.
 */
import { TEAMS, GROUPS } from "../data/teams.ts";
import {
  teamGroupPoints,
  teamGroupStats,
  buildGroupTable,
  teamKnockoutResult,
  computeStandings,
  type GroupMatchInput,
  type KnockoutMatchInput,
} from "../lib/scoring.ts";
import { dealDraw } from "../lib/draw.ts";
import {
  computePowerRankings,
  rankByTotal,
  applyAndDiff,
  GROUP_WIN_GAIN,
  GROUP_DRAW_GAIN,
  GROUP_LOSS_GAIN,
  FINAL_WIN_GAIN,
} from "../lib/insights.ts";

let failures = 0;
function check(label: string, cond: boolean, detail?: unknown) {
  if (cond) {
    console.log(`  ✓ ${label}`);
  } else {
    failures++;
    console.error(`  ✗ ${label}`, detail ?? "");
  }
}

// Deterministic RNG (mulberry32) so draw checks are reproducible.
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

console.log("\n[1] Teams data integrity");
check("48 teams", TEAMS.length === 48, TEAMS.length);
check("unique slugs", new Set(TEAMS.map((t) => t.slug)).size === 48);
check(
  "12 groups of 4",
  GROUPS.every((g) => TEAMS.filter((t) => t.group === g).length === 4),
);
check(
  "4 pots of 12",
  [1, 2, 3, 4].every((p) => TEAMS.filter((t) => t.pot === p).length === 12),
);

console.log("\n[2] Group-stage scoring");
// Group with t1..t4: t1 beats t2 2–1; t3–t4 0–0; t1–t3 1–1.
const gm: GroupMatchInput[] = [
  { teamAId: "t1", teamBId: "t2", scoreA: 2, scoreB: 1, played: true },
  { teamAId: "t3", teamBId: "t4", scoreA: 0, scoreB: 0, played: true },
  { teamAId: "t1", teamBId: "t3", scoreA: 1, scoreB: 1, played: true },
];
check("t1 points = 7 (W+D + 3 goals)", teamGroupPoints("t1", gm) === 7, teamGroupPoints("t1", gm));
check("t2 points = 1 (L + 1 goal)", teamGroupPoints("t2", gm) === 1, teamGroupPoints("t2", gm));
check("t3 points = 3 (D+D + 1 goal)", teamGroupPoints("t3", gm) === 3, teamGroupPoints("t3", gm));
const s1 = teamGroupStats("t1", gm);
check("t1 stats P2 W1 D1 GD+1 pts4", s1.played === 2 && s1.won === 1 && s1.drawn === 1 && s1.goalDifference === 1 && s1.tablePoints === 4, s1);
const table = buildGroupTable(["t1", "t2", "t3", "t4"], gm);
check("table order t1,t3,t4,t2", table.map((r) => r.teamId).join(",") === "t1,t3,t4,t2", table.map((r) => `${r.teamId}:${r.tablePoints}`));
const unplayed = teamGroupStats("t1", [{ teamAId: "t1", teamBId: "t2", scoreA: null, scoreB: null, played: false }]);
check("unplayed match counts for nothing", unplayed.played === 0);

console.log("\n[3] Knockout scoring");
const km: KnockoutMatchInput[] = [
  { round: "R32", teamAId: "A", teamBId: "B", scoreA: 1, scoreB: 0, winnerId: "A", played: true },
  { round: "R16", teamAId: "A", teamBId: "C", scoreA: 2, scoreB: 1, winnerId: "A", played: true },
  { round: "QF", teamAId: "A", teamBId: "D", scoreA: 0, scoreB: 0, winnerId: "A", played: true },
  { round: "F", teamAId: "X", teamBId: "Y", scoreA: 1, scoreB: 1, winnerId: "X", played: true },
];
check("A reached QF → 8", teamKnockoutResult("A", km).points === 8, teamKnockoutResult("A", km));
check("B reached R32 → 3", teamKnockoutResult("B", km).points === 3);
check("C reached R16 → 5", teamKnockoutResult("C", km).points === 5);
check("X champion (level final) → 30", teamKnockoutResult("X", km).points === 30 && teamKnockoutResult("X", km).isChampion);
check("Y runner-up → 18", teamKnockoutResult("Y", km).points === 18);
check("Z not in knockouts → 0", teamKnockoutResult("Z", km).points === 0);

console.log("\n[4] Standings & ranking");
const standings = computeStandings({
  playerIds: ["p1", "p2", "p3"],
  ownerByTeam: { t1: "p1", t2: "p1", t3: "p2", t4: "p2" }, // p3 owns nothing
  groupMatches: gm,
  knockoutMatches: [],
  goldenBootTeamId: null,
});
const byId = Object.fromEntries(standings.map((s) => [s.playerId, s]));
check("p1 total 8", byId.p1.total === 8, byId.p1.total);
check("p2 total 4", byId.p2.total === 4, byId.p2.total);
check("p3 total 0", byId.p3.total === 0);
check("p1 rank 1, p2 rank 2, p3 rank 3", byId.p1.rank === 1 && byId.p2.rank === 2 && byId.p3.rank === 3, standings.map((s) => `${s.playerId}:${s.rank}`));
// Tie sharing: two zeroes should share rank 1, ranking is dense at ties.
const tie = computeStandings({ playerIds: ["a", "b", "c"], ownerByTeam: {}, groupMatches: [], knockoutMatches: [], goldenBootTeamId: null });
check("all-tie players share rank 1", tie.every((s) => s.rank === 1), tie.map((s) => s.rank));

console.log("\n[5] Draw fairness (real 48 teams, several player counts)");
const teamsByPot: Record<number, string[]> = { 1: [], 2: [], 3: [], 4: [] };
for (const t of TEAMS) teamsByPot[t.pot].push(t.slug);

for (const [count, seed] of [[1, 1], [3, 2], [5, 3], [7, 4], [12, 5], [13, 6], [48, 7]] as const) {
  const players = Array.from({ length: count }, (_, i) => `pl${i}`);
  const dealt = dealDraw(players, teamsByPot, { random: rng(seed) });

  // Every team dealt exactly once.
  const dealtTeams = dealt.map((d) => d.teamId);
  const allOnce = dealtTeams.length === 48 && new Set(dealtTeams).size === 48;

  // Per-pot counts per player differ by ≤ 1.
  let perPotOk = true;
  for (const pot of [1, 2, 3, 4]) {
    const c = new Map<string, number>(players.map((p) => [p, 0]));
    for (const d of dealt) if (d.pot === pot) c.set(d.playerId, (c.get(d.playerId) ?? 0) + 1);
    const vals = [...c.values()];
    if (Math.max(...vals) - Math.min(...vals) > 1) perPotOk = false;
  }

  // Overall counts differ by ≤ 1.
  const tot = new Map<string, number>(players.map((p) => [p, 0]));
  for (const d of dealt) tot.set(d.playerId, (tot.get(d.playerId) ?? 0) + 1);
  const totVals = [...tot.values()];
  const totalOk = Math.max(...totVals) - Math.min(...totVals) <= 1;

  const exact12 = count !== 12 || totVals.every((v) => v === 4);

  check(
    `count=${count}: all 48 dealt once, per-pot ≤1 spread, total ≤1 spread${count === 12 ? ", exactly 4 each" : ""}`,
    allOnce && perPotOk && totalOk && exact12,
    { allOnce, perPotOk, totalOk, exact12, totals: totVals },
  );
}

console.log("\n[6] Insights — power rankings");
const power = computePowerRankings([
  { playerId: "p1", pots: [1, 1] },       // 4 + 4 = 8
  { playerId: "p2", pots: [4, 3] },       // 1 + 2 = 3
  { playerId: "p3", pots: [2, 2, 4] },    // 3 + 3 + 1 = 7
]);
const pwr = Object.fromEntries(power.map((r) => [r.playerId, r]));
check("p1 index 8 (two Pot 1s)", pwr.p1.index === 8, pwr.p1.index);
check("p2 index 3 (Pot 4 + Pot 3)", pwr.p2.index === 3, pwr.p2.index);
check("p3 index 7 (Pot 2,2,4)", pwr.p3.index === 7, pwr.p3.index);
check("rank order p1, p3, p2", power.map((r) => r.playerId).join(",") === "p1,p3,p2", power.map((r) => `${r.playerId}:${r.rank}`));
check("p1 avg strength 4", pwr.p1.avgStrength === 4, pwr.p1.avgStrength);
check("p3 pot breakdown 2×Pot2 1×Pot4", pwr.p3.potCounts[2] === 2 && pwr.p3.potCounts[4] === 1 && pwr.p3.potCounts[1] === 0, pwr.p3.potCounts);

console.log("\n[7] Insights — what-if stakes");
check("group win gain 4 (3 + 1 goal)", GROUP_WIN_GAIN === 4, GROUP_WIN_GAIN);
check("group draw gain 1", GROUP_DRAW_GAIN === 1, GROUP_DRAW_GAIN);
check("group loss gain 0", GROUP_LOSS_GAIN === 0, GROUP_LOSS_GAIN);
check("final win gain 12 (champion over runner-up)", FINAL_WIN_GAIN === 12, FINAL_WIN_GAIN);

const base = rankByTotal([
  { playerId: "a", total: 10 },
  { playerId: "b", total: 8 },
  { playerId: "c", total: 8 },
]);
const baseRank = Object.fromEntries(base.map((r) => [r.playerId, r.rank]));
check("base ranks a1, b2, c2 (tie shares)", baseRank.a === 1 && baseRank.b === 2 && baseRank.c === 2, base.map((r) => `${r.playerId}:${r.rank}`));

const swing = applyAndDiff(base, { c: 5 }); // c 8 → 13, vaults the field
check("c becomes leader", swing.leader === "c", swing.leader);
check("drama = 3 (three one-place moves)", swing.drama === 3, swing.drama);
const cMove = swing.movers.find((m) => m.playerId === "c");
check("c climbs 2nd → 1st (+5)", !!cMove && cMove.fromRank === 2 && cMove.toRank === 1 && cMove.delta === 5, cMove);

const flat = applyAndDiff(base, { a: 1 }); // a 10 → 11, nobody changes place
check("points-only change ⇒ drama 0", flat.drama === 0, flat.drama);
check("a still reported as a non-moving delta", flat.movers.some((m) => m.playerId === "a" && m.fromRank === m.toRank && m.delta === 1), flat.movers);

console.log(`\n${failures === 0 ? "✅ ALL CHECKS PASSED" : `❌ ${failures} CHECK(S) FAILED`}\n`);
process.exit(failures === 0 ? 0 : 1);
