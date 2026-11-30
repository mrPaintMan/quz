import { paginationOptsValidator } from "convex/server";
import { internalMutation } from "../_generated/server";
import { pointsByRankOf } from "@/domain/questionTypes/mapPin/pointsByRankOf";

// One-off for D85, run once per deployment from the command line; see docs/deploy.md. Map
// questions saved with a radius start over as Närmast vinner with 3, 2 and 1 points, the radius
// and its points dropped, as the user chose; one given places in the editor before this ran keeps
// them. Safe to run again, such as after an editor left open saved a question's old shape back.
// Delete it, pointsByRankOf and the leftover fields once dev and production have both run it, and
// make pointsByRank required.
export const migrateMapPinScoring = internalMutation({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, { paginationOpts }) => {
    const { page, isDone, continueCursor } = await ctx.db.query("questions").paginate(paginationOpts);
    let fixed = 0;
    for (const { _id, content } of page) {
      if (content.type !== "mapPin") continue;
      const { type, target, initialView, pointsByRank, radiusMeters, points } = content;
      if (pointsByRank !== undefined && radiusMeters === undefined && points === undefined) continue;
      await ctx.db.patch("questions", _id, { content: { type, target, initialView, pointsByRank: pointsByRankOf(content) } });
      fixed += 1;
    }
    return { fixed, isDone, continueCursor };
  },
});
