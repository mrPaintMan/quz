import type { AnswerOf } from "@convex/answers/answerContent";
import type { ContentOf } from "@convex/questions/questionContent";
import type { Coordinates, MapView } from "@convex/questions/types/mapPin/mapPinContent";
import type { AnsweringRules } from "@/domain/answering/answeringRules";
import { pointsByCloseness } from "@/domain/scoring/pointsByCloseness";
import type { TeamColour } from "@/domain/teams/teamColours";
import { distanceMeters, formatDistance } from "./distanceMeters";
import { pointsByRankOf } from "./pointsByRankOf";

// While asked, where the map starts; on the answer screen the target and every team's pin with
// what it scored and how far off it was (D60).
export type MapPinShown = { type: "mapPin"; initialView: MapView };
export type TeamPin = { teamId: string; name: string; colour: TeamColour; pin: Coordinates; points: number; distanceMeters: number };
export type MapPinRevealed = { type: "mapPin"; initialView: MapView; target: Coordinates | null; pins: TeamPin[] };

// Pins half a metre apart or closer are equally close, which only two pins on one spot are.
const SAME_DISTANCE_METERS = 0.5;

const distanceOf = (target: Coordinates | null, { pin }: AnswerOf<"mapPin">) => (pin === null || target === null ? null : distanceMeters(pin, target));

// Närmast vinner, as Gissa siffran's: the closest pins score their place's points (D85).
const pointsOf = (content: ContentOf<"mapPin">, answers: AnswerOf<"mapPin">[]) =>
  pointsByCloseness(answers.map((answer) => distanceOf(content.target, answer)), pointsByRankOf(content), SAME_DISTANCE_METERS);

export const mapPinAnswering: AnsweringRules<"mapPin", MapPinShown, MapPinRevealed> = {
  show: ({ initialView }) => ({ type: "mapPin", initialView }),
  // The pin is placed by moving the map (D81).
  answeredByMoving: true,
  reveal: (content, graded) => {
    const { initialView, target } = content;
    const points = graded ? pointsOf(content, graded.answers) : [];
    return {
      type: "mapPin",
      initialView,
      target,
      // Most points first, then the closest; teams without a pin have nothing to show.
      pins:
        target === null || !graded
          ? []
          : graded.answers
              .flatMap(({ pin }, index) => {
                const team = graded.teams[index];
                if (!pin || !team) return [];
                return [{ teamId: team._id, name: team.name, colour: team.colour, pin, points: points[index], distanceMeters: distanceMeters(pin, target) }];
              })
              .sort((a, b) => b.points - a.points || a.distanceMeters - b.distanceMeters),
    };
  },
  revealsAnswers: true,
  revealsTeams: true,
  resultUsesReveal: true,
  imageIds: () => [],
  // The pin starts where the map does, so a team that sends without moving answers the middle.
  startingAnswer: ({ initialView }) => ({ type: "mapPin", pin: initialView.center }),
  isComplete: (_shown, { pin }) => pin !== null && Math.abs(pin.lat) <= 90 && Math.abs(pin.lng) <= 180,
  // The pin, by how far off it was, scoring its place's points among the closest.
  outcomes: (content, answers) => {
    const points = pointsOf(content, answers);
    return answers.map((answer, index) => {
      const distance = distanceOf(content.target, answer);
      const given = distance === null ? "" : `${formatDistance(distance)} från rätt plats`;
      return { points: points[index], parts: [{ label: "", given, result: points[index] > 0 ? "right" : "wrong", correct: "", points: points[index] }] };
    });
  },
};
