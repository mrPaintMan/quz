import type { Id } from "@convex/_generated/dataModel";
import type { Screen } from "@convex/games/screen";
import type { QuestionContent } from "@convex/questions/questionContent";
import { pointsByRankOf } from "@/domain/questionTypes/mapPin/pointsByRankOf";
import { describeNumberScoring } from "@/domain/questionTypes/number/describeNumberScoring";
import { describeRankScoring } from "@/domain/questionTypes/rankScoring";

type NotedRound = { questions: { _id: Id<"questions">; hostNotes: string; content: QuestionContent }[] }[];

function scoringOf(content: QuestionContent) {
  if (content.type === "number") return describeNumberScoring(content);
  if (content.type === "mapPin") return describeRankScoring(pointsByRankOf(content));
  return null;
}

// For the hosts during the night: the notes ("manus") of the question a screen shows, its question
// or its answer screen, and for Gissa siffran and Kartnål how it scores, to read out (D54, D85). null for screens
// without a question, past the last screen, or for a question that is gone.
export function screenNotes(screen: Screen | undefined, rounds: NotedRound) {
  if (screen?.kind !== "question" && screen?.kind !== "answer") return null;
  const question = rounds.flatMap((round) => round.questions).find((candidate) => candidate._id === screen.questionId);
  if (!question) return null;
  return {
    questionId: question._id,
    notes: question.hostNotes.trim(),
    scoring: scoringOf(question.content),
  };
}
