import { formatDecimal } from "@/domain/text/formatDecimal";
import { isPositive } from "./isPositive";
import { problemIf } from "./problemIf";
import type { Problem } from "./questionTypeRules";

// What is wrong with the points per place of a Närmast vinner, Gissa siffran's or Kartnål's (D85).
export function findRankProblems(pointsByRank: (number | null)[]): Problem[] {
  return [
    ...problemIf(pointsByRank.length === 0, "Ange poäng för minst en placering."),
    ...problemIf(!pointsByRank.every(isPositive), "Poängen för varje placering måste vara större än 0."),
    ...problemIf(
      pointsByRank.some((points, index) => {
        const previous = pointsByRank[index - 1] ?? null;
        return points !== null && previous !== null && points > previous;
      }),
      "En lägre placering kan inte ge fler poäng än den före.",
    ),
  ];
}

// How a Närmast vinner scores, for the hosts to read out while it is asked (D54), worded as in the
// editor: each place, and that equally close share a place.
export function describeRankScoring(pointsByRank: (number | null)[]): { kind: string; rules: string[] } {
  return {
    kind: "Närmast vinner",
    rules: [...pointsByRank.map((value, index) => `Plats ${index + 1}: ${formatDecimal(value ?? 0)} p`), "Lika nära delar plats."],
  };
}
