import { mutation } from "../_generated/server";

// Public: the server's clock, so the TV, the phones and the admin can count down on the server's
// time rather than their own, which can be far off (D76). A mutation, as a query's result would be
// cached; it writes nothing.
export const readServerTime = mutation({
  args: {},
  handler: async () => Date.now(),
});
