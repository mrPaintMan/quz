import type { ContentOf } from "@convex/questions/questionContent";

// A map question's points per place; none for one saved with a radius before D85, until
// migrateMapPinScoring gives it its own. Delete with the migration.
export const pointsByRankOf = (content: ContentOf<"mapPin">): (number | null)[] => content.pointsByRank ?? [];
