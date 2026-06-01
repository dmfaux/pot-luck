import { query } from "./_generated/server";
import { getSettings } from "./helpers";

/** Global state used across the app: draw status, golden boot, counts. */
export const get = query({
  args: {},
  handler: async (ctx) => {
    const settings = await getSettings(ctx);
    const [players, teams, assignments] = await Promise.all([
      ctx.db.query("players").collect(),
      ctx.db.query("teams").collect(),
      ctx.db.query("assignments").collect(),
    ]);
    return {
      drawLocked: settings?.drawLocked ?? false,
      drawCompletedAt: settings?.drawCompletedAt ?? null,
      goldenBootTeamId: settings?.goldenBootTeamId ?? null,
      playerCount: players.length,
      teamCount: teams.length,
      assignmentCount: assignments.length,
      seeded: teams.length > 0,
      adminConfigured: Boolean(process.env.ADMIN_PASSWORD),
    };
  },
});
