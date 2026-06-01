import { mutation } from "./_generated/server";
import { TEAMS, GROUPS } from "../data/teams";

/**
 * Seed (and re-seed) the 48 teams from data/teams.ts and create the group-stage
 * fixtures. Safe to run repeatedly:
 *   - Teams are matched by `slug`: existing rows are updated in place (so edits
 *     to names/flags/groups propagate) and their _id is preserved (so a draw
 *     made earlier still points at the right team).
 *   - Group fixtures are only created for groups that don't have any yet, so
 *     re-seeding never wipes scores you've already entered.
 *
 * Run with:  npm run seed     (alias for `npx convex run seed:seedTeams`)
 */
export const seedTeams = mutation({
  args: {},
  handler: async (ctx) => {
    // 1. Upsert every team by slug.
    for (let i = 0; i < TEAMS.length; i++) {
      const t = TEAMS[i];
      const fields = {
        slug: t.slug,
        name: t.name,
        code: t.code,
        flag: t.flag,
        group: t.group,
        pot: t.pot,
        order: i,
      };
      const existing = await ctx.db
        .query("teams")
        .withIndex("by_slug", (q) => q.eq("slug", t.slug))
        .unique();
      if (existing) await ctx.db.patch(existing._id, fields);
      else await ctx.db.insert("teams", fields);
    }

    // 2. Ensure the global settings row exists.
    const settings = await ctx.db
      .query("settings")
      .withIndex("by_key", (q) => q.eq("key", "global"))
      .unique();
    if (!settings) {
      await ctx.db.insert("settings", {
        key: "global",
        drawLocked: false,
        drawCompletedAt: null,
        goldenBootTeamId: null,
      });
    }

    // 3. Create round-robin group fixtures (6 per group) where missing.
    // The 6 pairings of 4 teams [0,1,2,3]:
    const ROBIN: [number, number][] = [
      [0, 1], [2, 3], [0, 2], [1, 3], [0, 3], [1, 2],
    ];
    let fixturesCreated = 0;
    for (const g of GROUPS) {
      const existingMatches = await ctx.db
        .query("groupMatches")
        .withIndex("by_group", (q) => q.eq("group", g))
        .collect();
      if (existingMatches.length > 0) continue;

      const groupTeams = (
        await ctx.db
          .query("teams")
          .withIndex("by_group", (q) => q.eq("group", g))
          .collect()
      ).sort((a, b) => a.order - b.order);
      if (groupTeams.length < 4) continue;

      for (let idx = 0; idx < ROBIN.length; idx++) {
        const [x, y] = ROBIN[idx];
        await ctx.db.insert("groupMatches", {
          group: g,
          teamAId: groupTeams[x]._id,
          teamBId: groupTeams[y]._id,
          scoreA: null,
          scoreB: null,
          played: false,
          order: idx,
        });
        fixturesCreated++;
      }
    }

    return { teams: TEAMS.length, fixturesCreated };
  },
});
