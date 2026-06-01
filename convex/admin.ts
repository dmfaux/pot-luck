import { query } from "./_generated/server";
import { v } from "convex/values";

/**
 * Check an admin password without performing any write. The browser calls this
 * to decide whether to show admin controls; every actual write re-checks the
 * password server-side, so this query is just for UX.
 */
export const verify = query({
  args: { password: v.string() },
  handler: async (_ctx, { password }) => {
    const expected = process.env.ADMIN_PASSWORD;
    return Boolean(expected) && password === expected;
  },
});

/** Whether ADMIN_PASSWORD has been configured on the deployment at all. */
export const isConfigured = query({
  args: {},
  handler: async () => Boolean(process.env.ADMIN_PASSWORD),
});
