import type { ContentOf } from "@convex/questions/questionContent";
import type { Coordinates } from "@convex/questions/types/mapPin/mapPinContent";
import { highestPoints } from "@/domain/questionTypes/highestPoints";
import { problemIf } from "@/domain/questionTypes/problemIf";
import type { QuestionTypeRules } from "@/domain/questionTypes/questionTypeRules";
import { findRankProblems } from "@/domain/questionTypes/rankScoring";
import { DEFAULT_RANK_POINTS } from "@/domain/scoring/pointsByCloseness";
import { pointsByRankOf } from "./pointsByRankOf";

type MapPinContent = ContentOf<"mapPin">;

const SWEDEN = { lat: 62, lng: 15 };

// Past zoom 12 even the finest borders-only map (D27, D29) gets too coarse to be useful.
export const MAP_ZOOM = { min: 1, max: 12 };

function isValidZoom(zoom: number): boolean {
  return zoom >= MAP_ZOOM.min && zoom <= MAP_ZOOM.max;
}

function isOnEarth({ lat, lng }: Coordinates): boolean {
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

export const mapPinRules: QuestionTypeRules<MapPinContent> = {
  requiresTimeLimit: false,
  requiresVideo: false,
  hasAnswerScreen: true,
  answeredInApp: true,
  createEmptyContent: () => ({
    type: "mapPin",
    target: null,
    pointsByRank: DEFAULT_RANK_POINTS,
    initialView: { center: SWEDEN, zoom: 4 },
  }),
  maxPoints: (content) => highestPoints(pointsByRankOf(content)),
  findProblems: (content) => [
    ...problemIf(content.target === null || !isOnEarth(content.target), "Placera målet på kartan."),
    ...findRankProblems(pointsByRankOf(content)),
    ...problemIf(!isOnEarth(content.initialView.center), "Välj var kartan ska börja."),
    ...problemIf(!isValidZoom(content.initialView.zoom), `Välj en zoomnivå mellan ${MAP_ZOOM.min} och ${MAP_ZOOM.max}.`),
  ],
};
