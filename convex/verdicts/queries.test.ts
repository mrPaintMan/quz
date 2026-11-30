import { describe, expect, it } from "vitest";
import { api } from "../_generated/api";
import { atDrawing, redDrawing } from "../adjustments/handPoints.setup";
import { host, setupConvexTest } from "../test.setup";
import { reviewIn, setup, setupList } from "./reviewGame.setup";

describe("getReview", () => {
  it("lists the sent texts without an exact match once per field, with how many teams wrote them", async () => {
    const review = await reviewIn(await setup());
    expect(review?.slots).toEqual([
      { title: "a) Artist", answer: "ABBA", options: ["ABBA"], isOpen: false, names: [] },
      { title: "b) Låt", answer: "Waterloo", options: ["Waterloo"], isOpen: false, names: [] },
    ]);
    expect(review?.aiStatus).toBeNull();
    // The red team's "Abba" matched exactly.
    expect(review?.hasExact).toBe(true);
    expect(review?.items).toEqual([
      { slot: 0, text: "abbba", written: "Abbba", teamCount: 1, isJudged: false, target: null, byAi: false },
      { slot: 1, text: "waterlo", written: "Waterlo", teamCount: 2, isJudged: false, target: null, byAi: false },
    ]);
  });

  it("marks a list's slot open, with the names already given to items outside its key", async () => {
    const game = await setupList();
    await game.t.run((ctx) => ctx.db.insert("verdicts", { gameId: game.gameId, questionId: game.questionId, slot: 0, text: "lund", target: "Lund" }));
    const review = await reviewIn(game);
    expect(review?.slots).toEqual([{ title: "", answer: null, options: ["Göteborg"], isOpen: true, names: ["Lund"] }]);
    expect(review?.items.map(({ text, target }) => [text, target])).toEqual([
      ["gothenburg", null],
      ["lund", "Lund"],
      ["lunds stad", null],
    ]);
  });

  it("says how the AI judge is getting on", async () => {
    const game = await setup();
    await game.t.run((ctx) => ctx.db.insert("aiJudgings", { gameId: game.gameId, questionId: game.questionId, status: "failed" }));
    expect((await reviewIn(game))?.aiStatus).toBe("failed");
  });

  it("is null while the question is open, and for a question without typed answers", async () => {
    const open = await setup({ closed: false });
    await expect(reviewIn(open)).resolves.toBeNull();
    const number = await setup({ content: { type: "number", answer: 3, scoring: { mode: "closest", pointsByRank: [1] } } });
    await expect(reviewIn(number)).resolves.toBeNull();
  });

  it("refuses anyone without the passphrase", async () => {
    const { t, gameId, questionId } = await setup();
    await expect(t.query(api.verdicts.queries.getReview, { hostPassphrase: "fel", gameId, questionId })).rejects.toThrow();
  });
});

describe("getAllAnswers", () => {
  it("gives every team its texts in the order written, with what each counts as and the team's points", async () => {
    const { t, gameId, questionId } = await setup();
    await t.run((ctx) => ctx.db.insert("verdicts", { gameId, questionId, slot: 0, text: "abbba", target: 0, byAi: true }));
    const all = await t.query(api.verdicts.queries.getAllAnswers, { ...host, gameId, questionId });
    expect(all?.slots.map((slot) => slot.title)).toEqual(["a) Artist", "b) Låt"]);
    expect(all?.teams.map(({ name, hasAnswered, points, texts }) => ({ name, hasAnswered, points, texts: texts.map((text: { written: string; isJudged: boolean; target: unknown; byAi: boolean; result: string }) => [text.written, text.isJudged, text.target, text.byAi, text.result]) }))).toEqual([
      {
        name: "Röda",
        hasAnswered: true,
        points: 1,
        texts: [
          ["Abba", true, 0, false, "right"],
          ["Waterlo", false, null, false, "pending"],
        ],
      },
      {
        name: "Blå",
        hasAnswered: true,
        points: 1,
        texts: [
          ["Abbba", true, 0, true, "right"],
          ["waterlo.", false, null, false, "pending"],
        ],
      },
      // The green team's answer is only a draft.
      { name: "Gröna", hasAnswered: false, points: 0, texts: [] },
    ]);
  });

  it("is null while the question is open, and for anyone without the passphrase it refuses", async () => {
    const open = await setup({ closed: false });
    await expect(open.t.query(api.verdicts.queries.getAllAnswers, { ...host, gameId: open.gameId, questionId: open.questionId })).resolves.toBeNull();
    await expect(open.t.query(api.verdicts.queries.getAllAnswers, { hostPassphrase: "fel", gameId: open.gameId, questionId: open.questionId })).rejects.toThrow();
  });
});

describe("getAllAnswers on a question with nothing to judge (D82)", () => {
  it("gives each team's answer part by part, with its points, and who didn't answer", async () => {
    const t = setupConvexTest();
    const { gameId, questionId } = await t.run(async (ctx) => {
      const quizId = await ctx.db.insert("quizzes", { title: "Julquiz", year: 2026, updatedAt: 0 });
      const roundId = await ctx.db.insert("rounds", { quizId, position: 0, title: "Jul", kind: "questions" });
      const content = { type: "multipleChoice" as const, options: ["Kanel", "Saffran"].map((text) => ({ text, imageId: null })), correctIndex: 1, points: 2 };
      const questionId = await ctx.db.insert("questions", { quizId, roundId, position: 0, prompt: "Vilken krydda?", timeLimitSeconds: null, media: null, hostNotes: "", content });
      const gameId = await ctx.db.insert("games", { quizId, endedAt: null, screen: { kind: "answer", questionId }, screenIndex: 2, closedQuestionIds: [questionId] });
      const team = (name: string, colour: "red" | "blue" | "green") => ctx.db.insert("teams", { gameId, name, colour });
      const [red, blue] = [await team("Röda", "red"), await team("Blå", "blue")];
      await team("Gröna", "green");
      await ctx.db.insert("answers", { gameId, teamId: red, questionId, content: { type: "multipleChoice", optionIndex: 1 }, lockedAt: 1 });
      await ctx.db.insert("answers", { gameId, teamId: blue, questionId, content: { type: "multipleChoice", optionIndex: 0 }, lockedAt: 1 });
      return { gameId, questionId };
    });
    const all = await t.query(api.verdicts.queries.getAllAnswers, { ...host, gameId, questionId });
    expect(all?.slots).toEqual([]);
    const [red, blue, green] = all?.teams ?? [];
    expect(red).toMatchObject({ name: "Röda", hasAnswered: true, points: 2, texts: [], strokes: null });
    expect(red.parts[0]).toMatchObject({ given: "B · Saffran", result: "right" });
    expect(blue).toMatchObject({ hasAnswered: true, points: 0 });
    expect(blue.parts[0]).toMatchObject({ given: "A · Kanel", result: "wrong", correct: "B · Saffran" });
    expect(green).toMatchObject({ hasAnswered: false, points: 0, parts: [] });
  });

  it("gives a drawing with the points the hosts gave it", async () => {
    const { t, gameId, drawingId, red, blue } = await atDrawing();
    await t.run((ctx) => ctx.db.insert("adjustments", { gameId, teamId: red, questionId: drawingId, points: 3 }));
    const all = await t.query(api.verdicts.queries.getAllAnswers, { ...host, gameId, questionId: drawingId });
    expect(all?.teams.find((team) => team.teamId === red)).toMatchObject({ hasAnswered: true, points: 3, strokes: redDrawing.strokes, parts: [] });
    expect(all?.teams.find((team) => team.teamId === blue)).toMatchObject({ hasAnswered: false, points: 0, strokes: null });
  });

  it("gives a drawing the hosts haven't given points yet none, rather than 0", async () => {
    const { t, gameId, drawingId, red } = await atDrawing();
    const all = await t.query(api.verdicts.queries.getAllAnswers, { ...host, gameId, questionId: drawingId });
    expect(all?.teams.find((team) => team.teamId === red)).toMatchObject({ hasAnswered: true, points: null });
  });
});
