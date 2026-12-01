import { describe, expect, it } from "vitest";
import { describeRankScoring, findRankProblems } from "./rankScoring";

const messages = (pointsByRank: (number | null)[]) => findRankProblems(pointsByRank).map((problem) => problem.message);

describe("findRankProblems", () => {
  it("accepts points that fall or stay level place by place", () => {
    expect(messages([3, 2, 2, 1])).toEqual([]);
  });

  it("needs at least one place, each worth more than 0, none worth more than the one before", () => {
    expect(messages([])).toEqual(["Ange poäng för minst en placering."]);
    expect(messages([3, null])).toEqual(["Poängen för varje placering måste vara större än 0."]);
    expect(messages([1, 2])).toEqual(["En lägre placering kan inte ge fler poäng än den före."]);
  });
});

describe("describeRankScoring", () => {
  it("reads each place's points, and that equally close share a place", () => {
    expect(describeRankScoring([3, 1.5, null])).toEqual({ kind: "Närmast vinner", rules: ["Plats 1: 3 p", "Plats 2: 1,5 p", "Plats 3: 0 p", "Lika nära delar plats."] });
  });
});
