import type { ComponentType } from "react";
import type { AnsweredType } from "@convex/answers/answerContent";
import { FreeTextAnswer, FreeTextQuestion } from "./freeText/FreeTextDisplay";
import { IngredientsAnswer, IngredientsQuestion } from "./ingredients/IngredientsDisplay";
import { ListAnswer, ListQuestion } from "./list/ListDisplay";
import { MapPinAnswer, MapPinQuestion } from "./mapPin/MapPinDisplay";
import { MatchAnswer, MatchQuestion } from "./match/MatchDisplay";
import { MultipleChoiceAnswer, MultipleChoiceQuestion } from "./multipleChoice/MultipleChoiceDisplay";
import { NumberAnswer, NumberQuestion } from "./number/NumberDisplay";
import { SortAnswer, SortQuestion } from "./sort/SortDisplay";
import type { RevealedDisplayProps, ShownDisplayProps } from "./QuestionDisplayProps";
import { DrawingAnswer, DrawingQuestion } from "./drawing/DrawingDisplay";
import { PaSparetAnswer, PaSparetQuestion } from "./paSparet/PaSparetDisplay";

type DisplayRegistration<T extends AnsweredType> = {
  Question: ComponentType<ShownDisplayProps<T>>;
  Answer: ComponentType<RevealedDisplayProps<T>>;
  // Whether the answer places the question's picture itself, such as beside a map (D66); otherwise
  // the TV shows it above the answer.
  placesMedia?: boolean;
  // Whether the question shows something of its own, such as its options, which then stands beside
  // the question's picture rather than under it (D80); a type showing nothing leaves the picture
  // the whole room.
  showsBeside?: (shown: ShownDisplayProps<T>["shown"]) => boolean;
};

const always = () => true;

// How each type shows on the TV, during its question and on its answer screen (D14). null until
// its answering is built in M3, as in the domain's answering registry.
export const questionDisplays: { [T in AnsweredType]: DisplayRegistration<T> | null } = {
  multipleChoice: { Question: MultipleChoiceQuestion, Answer: MultipleChoiceAnswer, showsBeside: always },
  // One field shows nothing on the TV; more show their titles (a, b, …).
  freeText: { Question: FreeTextQuestion, Answer: FreeTextAnswer, showsBeside: (shown) => shown.labels.length >= 2 },
  number: { Question: NumberQuestion, Answer: NumberAnswer },
  sort: { Question: SortQuestion, Answer: SortAnswer, showsBeside: always },
  match: { Question: MatchQuestion, Answer: MatchAnswer, showsBeside: always },
  list: { Question: ListQuestion, Answer: ListAnswer },
  ingredients: { Question: IngredientsQuestion, Answer: IngredientsAnswer },
  drawing: { Question: DrawingQuestion, Answer: DrawingAnswer },
  mapPin: { Question: MapPinQuestion, Answer: MapPinAnswer, placesMedia: true },
  paSparet: { Question: PaSparetQuestion, Answer: PaSparetAnswer },
};
