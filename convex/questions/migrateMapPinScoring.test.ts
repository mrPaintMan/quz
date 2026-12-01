import { describe, expect, it } from "vitest";
import { internal } from "../_generated/api";
import type { QuestionContent } from "./questionContent";
import { setupConvexTest } from "../test.setup";

describe("migrateMapPinScoring", () => {
  it("starts map questions scored by a radius over as Närmast vinner, page by page, leaving the rest alone", async () => {
    const t = setupConvexTest();
    const view = { center: { lat: 62, lng: 15 }, zoom: 4 };
    const kiruna = { lat: 67.85, lng: 20.23 };
    const ids = await t.run(async (ctx) => {
      const quizId = await ctx.db.insert("quizzes", { title: "Julquiz", year: 2026, updatedAt: 0 });
      const roundId = await ctx.db.insert("rounds", { quizId, position: 0, title: "Geografi", kind: "questions" });
      const question = (position: number, content: QuestionContent) =>
        ctx.db.insert("questions", { quizId, roundId, position, prompt: "", timeLimitSeconds: null, media: null, hostNotes: "", content });
      return [
        await question(0, { type: "mapPin", target: kiruna, radiusMeters: 50_000, points: 2, initialView: view }),
        await question(1, { type: "mapPin", target: null, pointsByRank: [5], initialView: view }),
        await question(2, { type: "activity", maxPoints: 3 }),
        // Given places in the editor before the migration ran, still carrying the radius.
        await question(3, { type: "mapPin", target: kiruna, pointsByRank: [4, 2], radiusMeters: 50_000, points: 2, initialView: view }),
      ];
    });

    const migrate = (cursor: string | null) =>
      t.mutation(internal.questions.migrateMapPinScoring.migrateMapPinScoring, { paginationOpts: { numItems: 2, cursor } });
    const first = await migrate(null);
    const second = await migrate(first.continueCursor);

    expect([first.fixed, second.fixed, second.isDone]).toEqual([1, 1, true]);
    const contents = await t.run(async (ctx) => Promise.all(ids.map(async (id) => (await ctx.db.get("questions", id))?.content)));
    expect(contents).toEqual([
      { type: "mapPin", target: kiruna, pointsByRank: [3, 2, 1], initialView: view },
      { type: "mapPin", target: null, pointsByRank: [5], initialView: view },
      { type: "activity", maxPoints: 3 },
      { type: "mapPin", target: kiruna, pointsByRank: [4, 2], initialView: view },
    ]);
    // Run again, it finds nothing left to do.
    const again = await migrate(null);
    expect([again.fixed, (await migrate(again.continueCursor)).fixed]).toEqual([0, 0]);
  });
});
