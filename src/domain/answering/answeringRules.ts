import type { Id } from "@convex/_generated/dataModel";
import type { AnsweredType, AnswerOf } from "@convex/answers/answerContent";
import type { ContentOf } from "@convex/questions/questionContent";
import type { TypedReview, Verdict } from "@/domain/review/typedReview";
import type { TeamColour } from "@/domain/teams/teamColours";
import type { Outcome } from "./outcome";

// Where the question's film is, in seconds, and its length; 0 when unknown.
export type FilmPosition = { positionSeconds: number; durationSeconds: number };

// A team as a reveal shows it, such as by its pin on the map (D60).
export type GradedTeam = { _id: string; name: string; colour: TeamColour };

// A closed question's sent answers that fit it, with the verdicts on their texts and, in the same
// order as the answers, the teams that sent them; teams are read only for a type that reveals them
// (revealsTeams) and are empty otherwise.
export type Graded<Answer> = { answers: Answer[]; verdicts: Verdict[]; teams: GradedTeam[] };

// How one question type is answered in the app (D14). `Shown` is what the TV and the phones may
// know while the question is asked, never its answer key; `Revealed` is what the answer screen
// shows.
export type AnsweringRules<T extends AnsweredType, Shown, Revealed> = {
  show: (content: ContentOf<T>) => Shown;
  // graded holds the question's sent answers and verdicts, for a type that reveals what the teams
  // got right (revealsAnswers); the others reveal from the question alone.
  reveal: (content: ContentOf<T>, graded?: Graded<AnswerOf<T>>) => Revealed;
  revealsAnswers?: boolean;
  // Whether the reveal shows which team sent each answer, such as the teams' pins (D60).
  revealsTeams?: boolean;
  // Whether the phone's result needs the answer screen's reveal, such as Flerval's right option or
  // Kartnål's right place; the others show the right answer from their outcome parts (D67).
  resultUsesReveal?: boolean;
  // Pictures the question shows, such as image options, so the server can link them.
  imageIds: (content: ContentOf<T>) => Id<"_storage">[];
  // What the team's answer is before it changes anything; null for most types, where nothing is
  // picked yet. Not saved as a draft until the team changes it.
  startingAnswer: (shown: Shown) => AnswerOf<T> | null;
  // Whether an answer is filled in enough to be sent, judged against what the question shows, so
  // the phone and the server agree.
  isComplete: (shown: Shown, answer: AnswerOf<T>) => boolean;
  // What each of the question's locked answers counted as, part by part, and its points, in the
  // order given (D58). All answers come together, as some types rank the teams against each other.
  // Types with typed answers also count the verdicts on their texts (D51); the others ignore them.
  outcomes: (content: ContentOf<T>, answers: AnswerOf<T>[], verdicts?: Verdict[]) => Outcome[];
  // For typed answers only: the slots and texts the hosts' review list judges (D51).
  review?: TypedReview<ContentOf<T>, AnswerOf<T>>;
  // Whether the hosts give each answer its points by hand once it is shown, as for a drawing (D62);
  // the points are adjustments, so outcomes score nothing and the phones read the points.
  scoredByHand?: boolean;
  // Whether the team sends its answer by pulling the emergency brake, a trip's guess (D63).
  sendsWithBrake?: boolean;
  // Whether the answer is never sent, only locked as it stands when the time is out or the hosts
  // move on, such as a list the team adds to until then (D80).
  lockedByTime?: boolean;
  // Whether the answer is made by moving things, such as the map under the pin or items in an
  // order: each move is saved at once, and moves count until the server locks the answers, through
  // the grace after the time is out, so a last move isn't lost (D81).
  answeredByMoving?: boolean;
  // What the server sets on an answer from where the question's film is, as a trip's brake; a
  // draft is stamped too, so a phone can't set it (D63).
  stamp?: (answer: AnswerOf<T>, film: FilmPosition, isSending: boolean) => AnswerOf<T>;
  // How big an answer may be, for a type whose answers can grow without typed texts (D62).
  fitsLimits?: (answer: AnswerOf<T>) => boolean;
};
