import { describe, expect, it } from "vitest";
import { api } from "../_generated/api";
import { host } from "../test.setup";
import { scoresOf, setup, setupList } from "./reviewGame.setup";

describe("judgeText", () => {
  it("counts a text for every team that wrote it, and can be changed", async () => {
    const { t, gameId, questionId } = await setup();
    expect(await scoresOf(t, gameId)).toEqual(["Röda 1", "Blå 0", "Gröna 0"]);

    await t.mutation(api.verdicts.mutations.judgeText, { ...host, gameId, questionId, slot: 1, text: "Waterlo", target: 0 });
    expect(await scoresOf(t, gameId)).toEqual(["Röda 2", "Blå 1", "Gröna 0"]);

    await t.mutation(api.verdicts.mutations.judgeText, { ...host, gameId, questionId, slot: 1, text: "waterlo", target: null });
    expect(await scoresOf(t, gameId)).toEqual(["Röda 1", "Blå 0", "Gröna 0"]);
    const review = await t.query(api.verdicts.queries.getReview, { ...host, gameId, questionId });
    expect(review?.items[1]).toMatchObject({ text: "waterlo", isJudged: true, target: null });
    expect(await t.run((ctx) => ctx.db.query("verdicts").collect())).toHaveLength(1);
  });

  it("replaces the AI judge's verdict with the hosts' own", async () => {
    const { t, gameId, questionId } = await setup();
    await t.run((ctx) => ctx.db.insert("verdicts", { gameId, questionId, slot: 0, text: "abbba", target: null, byAi: true }));
    await t.mutation(api.verdicts.mutations.judgeText, { ...host, gameId, questionId, slot: 0, text: "Abbba", target: 0 });
    const [verdict] = await t.run((ctx) => ctx.db.query("verdicts").collect());
    expect(verdict).toMatchObject({ target: 0 });
    expect(verdict.byAi).toBeUndefined();
  });

  it("counts list texts as items by name, two forms of one item once", async () => {
    const { t, gameId, questionId } = await setupList();
    const judge = (text: string, target: number | string | null) => t.mutation(api.verdicts.mutations.judgeText, { ...host, gameId, questionId, slot: 0, text, target });
    await judge("Lund", "Lund");
    await judge("Lunds stad", "Lund");
    await judge("Gothenburg", 0);
    expect(await scoresOf(t, gameId)).toEqual(["Röda 2", "Blå 1"]);
    await expect(judge("Lund", " ")).rejects.toThrow("finns inte att granska");
  });

  it("takes Rätt on a list text the key spells, after Fel, as that key item again (D82)", async () => {
    const { t, gameId, questionId } = await setupList();
    await t.run(async (ctx) => {
      const teamId = await ctx.db.insert("teams", { gameId, name: "Gröna", colour: "green" });
      await ctx.db.insert("answers", { gameId, teamId, questionId, content: { type: "list", items: ["Göteborg"] }, lockedAt: 1 });
    });
    const judge = (target: string | null) => t.mutation(api.verdicts.mutations.judgeText, { ...host, gameId, questionId, slot: 0, text: "Göteborg", target });
    await judge(null);
    expect(await scoresOf(t, gameId)).toEqual(["Röda 0", "Blå 0", "Gröna 0"]);
    // Rätt names the text as written, which is the key's own item: no verdict is kept for it.
    await judge("Göteborg");
    expect(await t.run((ctx) => ctx.db.query("verdicts").collect())).toEqual([]);
    expect(await scoresOf(t, gameId)).toContain("Gröna 1");
  });

  it("refuses a name for a text outside a list", async () => {
    const { t, gameId, questionId } = await setup();
    await expect(
      t.mutation(api.verdicts.mutations.judgeText, { ...host, gameId, questionId, slot: 0, text: "abbba", target: "ABBA" }),
    ).rejects.toThrow("finns inte att granska");
  });

  it("refuses a question that is still open", async () => {
    const { t, gameId, questionId } = await setup({ closed: false });
    await expect(
      t.mutation(api.verdicts.mutations.judgeText, { ...host, gameId, questionId, slot: 0, text: "abbba", target: 0 }),
    ).rejects.toThrow("när de är låsta");
  });

  it("refuses a text no team sent", async () => {
    const { t, gameId, questionId } = await setup();
    const judge = (text: string) => t.mutation(api.verdicts.mutations.judgeText, { ...host, gameId, questionId, slot: 0, text, target: 0 });
    await expect(judge("Agnetha")).rejects.toThrow("finns inte att granska");
    // The green team's text is only a draft.
    await expect(t.mutation(api.verdicts.mutations.judgeText, { ...host, gameId, questionId, slot: 1, text: "Mamma mia", target: 0 })).rejects.toThrow("finns inte att granska");
  });

  it("lets the hosts mark a text that matched exactly as wrong, which then counts over the match", async () => {
    const { t, gameId, questionId } = await setup();
    await t.mutation(api.verdicts.mutations.judgeText, { ...host, gameId, questionId, slot: 0, text: "Abba", target: null });
    const all = await t.query(api.verdicts.queries.getAllAnswers, { ...host, gameId, questionId });
    const abba = all?.teams.flatMap((team) => team.texts).find((text) => text.text === "abba");
    expect(abba).toMatchObject({ isJudged: true, target: null, result: "wrong" });
    expect(await scoresOf(t, gameId)).toEqual(["Röda 0", "Blå 0", "Gröna 0"]);
    // Rätt again only agrees with the match, so no verdict is kept for it.
    await t.mutation(api.verdicts.mutations.judgeText, { ...host, gameId, questionId, slot: 0, text: "Abba", target: 0 });
    expect(await scoresOf(t, gameId)).toEqual(["Röda 1", "Blå 0", "Gröna 0"]);
    expect(await t.run((ctx) => ctx.db.query("verdicts").collect())).toEqual([]);
  });

  it("refuses a slot, option or text that doesn't exist", async () => {
    const { t, gameId, questionId } = await setup();
    const judge = (slot: number, text: string, target: number | null) =>
      t.mutation(api.verdicts.mutations.judgeText, { ...host, gameId, questionId, slot, text, target });
    await expect(judge(2, "abbba", 0)).rejects.toThrow("finns inte att granska");
    await expect(judge(0.5, "abbba", 0)).rejects.toThrow("finns inte att granska");
    await expect(judge(0, "abbba", 1)).rejects.toThrow("finns inte att granska");
    await expect(judge(0, " . ", null)).rejects.toThrow("finns inte att granska");
  });

  it("refuses anyone without the passphrase", async () => {
    const { t, gameId, questionId } = await setup();
    await expect(
      t.mutation(api.verdicts.mutations.judgeText, { hostPassphrase: "fel", gameId, questionId, slot: 0, text: "abbba", target: 0 }),
    ).rejects.toThrow();
  });
});
