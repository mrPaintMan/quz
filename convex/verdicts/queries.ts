import { v } from "convex/values";
import type { AnswerContent } from "../answers/answerContent";
import type { QuestionContent } from "../questions/questionContent";
import { answeringOf, reviewOf } from "@/domain/answering/registry";
import { isAnswerFor } from "@/domain/answers/isAnswerFor";
import { isGivenAnswer } from "@/domain/answers/isGivenAnswer";
import { isQuestionLocked } from "@/domain/answers/isQuestionLocked";
import { givenNames, textOutcomes, type TypedReview, type Verdict } from "@/domain/review/typedReview";
import { outcomesOfAnswers } from "@/domain/scoring/gradeAnswers";
import type { Id } from "../_generated/dataModel";
import { handPointsOf } from "../adjustments/handPointsOf";
import { lockedAnswersOfQuestion } from "../answers/lockedAnswersOfQuestion";
import { hostQuery } from "../auth/hostFunctions";
import { teamsOfGame } from "../teams/teamsOfGame";
import { judgingOfQuestion } from "./judgingOfQuestion";
import { verdictsOfQuestion } from "./verdictsOfQuestion";

// A question's slots as the hosts judge them: each sub-question's title and answer, its accepted
// answers by label, whether it is open, and the names already given to right items outside an open
// slot's key (D53).
function slotsForHosts(review: TypedReview<QuestionContent, AnswerContent>, content: QuestionContent, verdicts: Verdict[]) {
  const names = givenNames(verdicts);
  return review.slots(content).map(({ title, options, isOpen, answer }, slot) => ({
    title,
    answer: answer ?? null,
    options: options.map((option) => option.label),
    isOpen: isOpen === true,
    names: names.filter((given) => given.slot === slot).map((given) => given.name),
  }));
}

// Host-only, as it shows what the teams wrote: the typed texts of a locked question, each once with
// how many teams wrote it: those no accepted spelling matched with the verdict so far (D51), and
// whether any matched exactly, as those are shown only in the window of every answer (D65). Also how the AI judge is getting on (D52) and the question's
// judging phase, which Nästa waits on (D55). null for a question without typed answers, one still
// open, or one that is gone.
export const getReview = hostQuery({
  args: { gameId: v.id("games"), questionId: v.id("questions") },
  handler: async (ctx, { gameId, questionId }) => {
    const game = await ctx.db.get("games", gameId);
    const question = await ctx.db.get("questions", questionId);
    if (game === null || question === null) return null;
    const { isLocked, review, verdicts, items, exact, unjudged, aiStatus, phase } = await judgingOfQuestion(ctx, game, question);
    if (!isLocked || review === null) return null;
    return {
      slots: slotsForHosts(review, question.content, verdicts),
      items,
      hasExact: exact.length > 0,
      unjudged,
      aiStatus,
      phase,
    };
  },
});

// Host-only, for the window of every answer (D65): once a typed question's answers are locked, each
// team of the game with its texts in the order written, what each counts as now (judged or not, by
// the AI or not) and its result, and the team's points for the question; a team that sent nothing
// is there too. null for a question without typed answers, one still open, or one that is gone.
export const getAllAnswers = hostQuery({
  args: { gameId: v.id("games"), questionId: v.id("questions") },
  handler: async (ctx, { gameId, questionId }) => {
    const game = await ctx.db.get("games", gameId);
    const question = await ctx.db.get("questions", questionId);
    const answering = question && answeringOf(question.content);
    if (game === null || !question || !answering || !isQuestionLocked(game, questionId)) return null;
    const review = reviewOf(question.content);
    const [teams, locked, verdicts] = await Promise.all([
      teamsOfGame(ctx, gameId),
      lockedAnswersOfQuestion(ctx, gameId, questionId),
      review ? verdictsOfQuestion(ctx, gameId, questionId) : Promise.resolve([]),
    ]);
    const fitting = locked.filter((answer) => isAnswerFor(question.content, answer.content));
    const answerOf = (teamId: Id<"teams">) => fitting.find((answer) => answer.teamId === teamId);
    if (review) {
      const outcomes = textOutcomes(
        review,
        question.content,
        fitting.map((answer) => answer.content),
        verdicts,
      );
      return {
        slots: slotsForHosts(review, question.content, verdicts),
        teams: teams.map(({ _id, name, colour }) => {
          const index = fitting.findIndex((answer) => answer.teamId === _id);
          const outcome = index === -1 ? null : outcomes[index];
          const texts = (outcome?.texts ?? []).map(({ slot, text, written, result, target, byAi }) => ({
            slot,
            text,
            written,
            result,
            byAi,
            isJudged: target !== undefined,
            target: target ?? null,
          }));
          // A team whose answer holds nothing that can count, such as only blank fields, didn't answer.
          return { teamId: _id, name, colour, hasAnswered: texts.length > 0, points: outcome?.points ?? 0, texts, parts: [], strokes: null };
        }),
      };
    }
    // Every other type, to see who answered what (D82): each team's answer part by part, as its
    // phone shows it, with its points; a drawing with the points the hosts gave it.
    const outcomes = outcomesOfAnswers(question.content, fitting.map((answer) => answer.content), []);
    const handPoints = answering.scoredByHand ? await handPointsOf(ctx, gameId, questionId) : [];
    return {
      slots: [],
      teams: teams.map(({ _id, name, colour }) => {
        const answer = answerOf(_id);
        const hasAnswered = answer !== undefined && isGivenAnswer(question.content, answer.content);
        const outcome = answer ? outcomes[fitting.indexOf(answer)] : null;
        const strokes = hasAnswered && answer.content.type === "drawing" ? answer.content.strokes : null;
        // A drawing the hosts haven't given points yet has none, rather than 0.
        const points = answering.scoredByHand
          ? (handPoints.find((adjustment) => adjustment.teamId === _id)?.points ?? (hasAnswered ? null : 0))
          : (outcome?.points ?? 0);
        return { teamId: _id, name, colour, hasAnswered, points, texts: [], parts: hasAnswered && !answering.scoredByHand ? (outcome?.parts ?? []) : [], strokes };
      }),
    };
  },
});
