import { query } from "./_generated/server";
import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { loadScoringData } from "./helpers";
import {
  buildGroupTable,
  computeTeamScore,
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

/** All teams in display order, each with its owner (if the draw has run). */
export const list = query({
  args: {},
  handler: async (ctx) => {
    const [teams, assignments, players] = await Promise.all([
      ctx.db.query("teams").collect(),
      ctx.db.query("assignments").collect(),
      ctx.db.query("players").collect(),
    ]);
    const playerById = new Map(players.map((p) => [p._id as string, p]));
    const ownerByTeam = new Map<string, Doc<"players">>();
    for (const a of assignments) {
      const pl = playerById.get(a.playerId);
      if (pl) ownerByTeam.set(a.teamId, pl);
    }
    return [...teams]
      .sort((a, b) => a.group.localeCompare(b.group) || a.order - b.order)
      .map((t) => {
        const owner = ownerByTeam.get(t._id);
        return {
          ...minimalTeam(t),
          owner: owner
            ? { _id: owner._id, name: owner.name, avatar: owner.avatar ?? null }
            : null,
        };
      });
  },
});

/** A single team: owner, group table, its fixtures, and its points breakdown. */
export const detail = query({
  args: { teamId: v.id("teams") },
  handler: async (ctx, { teamId }) => {
    const data = await loadScoringData(ctx);
    const team = data.teams.find((t) => t._id === teamId);
    if (!team) return null;

    const teamById = new Map(data.teams.map((t) => [t._id as string, t]));
    const playerById = new Map(data.players.map((p) => [p._id as string, p]));

    const ownerId = data.ownerByTeam[teamId];
    const owner = ownerId ? playerById.get(ownerId) : null;

    const groupTeams = data.teams.filter((t) => t.group === team.group);
    const table = buildGroupTable(
      groupTeams.map((t) => t._id),
      data.groupInputs,
    ).map((row) => ({ ...row, team: minimalTeam(teamById.get(row.teamId)!) }));

    const groupMatches = data.groupMatches
      .filter((m) => m.teamAId === teamId || m.teamBId === teamId)
      .sort((a, b) => a.order - b.order)
      .map((m) => {
        const isA = m.teamAId === teamId;
        const opponent = teamById.get(isA ? m.teamBId : m.teamAId)!;
        return {
          _id: m._id,
          opponent: minimalTeam(opponent),
          goalsFor: isA ? m.scoreA : m.scoreB,
          goalsAgainst: isA ? m.scoreB : m.scoreA,
          played: m.played,
        };
      });

    const knockoutMatches = data.knockoutMatches
      .filter((m) => m.teamAId === teamId || m.teamBId === teamId)
      .map((m) => {
        const isA = m.teamAId === teamId;
        const oppId = isA ? m.teamBId : m.teamAId;
        const opponent = oppId ? teamById.get(oppId) : null;
        return {
          _id: m._id,
          round: m.round,
          roundLabel: ROUND_LABEL[m.round as KnockoutRound] ?? m.round,
          opponent: opponent ? minimalTeam(opponent) : null,
          goalsFor: isA ? m.scoreA : m.scoreB,
          goalsAgainst: isA ? m.scoreB : m.scoreA,
          won: m.winnerId === teamId,
          played: m.played,
        };
      })
      .sort(
        (a, b) =>
          KNOCKOUT_ROUNDS.indexOf(a.round as KnockoutRound) -
          KNOCKOUT_ROUNDS.indexOf(b.round as KnockoutRound),
      );

    const score = computeTeamScore(
      teamId,
      data.groupInputs,
      data.knockoutInputs,
      data.goldenBootTeamId,
    );

    return {
      team: minimalTeam(team),
      owner: owner
        ? { _id: owner._id, name: owner.name, avatar: owner.avatar ?? null, rank: owner.rank }
        : null,
      table,
      groupMatches,
      knockoutMatches,
      score,
      isGoldenBoot: data.goldenBootTeamId === teamId,
    };
  },
});
