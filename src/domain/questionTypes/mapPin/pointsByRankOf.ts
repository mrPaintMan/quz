import type { ContentOf } from "@convex/questions/questionContent";
import { defaultRankPoints } from "@/domain/scoring/pointsByCloseness";

// A map question's points per place; for one saved with a radius before D85, the 3, 2 and 1 that
// migrateMapPinScoring will give it, so it scores the same before and after. Delete with the
// migration.
export const pointsByRankOf = (content: ContentOf<"mapPin">): (number | null)[] => content.pointsByRank ?? defaultRankPoints();
