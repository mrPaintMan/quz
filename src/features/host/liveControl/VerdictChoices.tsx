import { Button } from "@/components/ui/button";
import { normalizeForComparison } from "@/domain/questionTypes/normalizeForComparison";
import type { Target } from "@/domain/review/typedReview";

type Slot = { options: string[]; isOpen: boolean; names: string[] };
type Item = { written: string; isJudged: boolean; target: Target };

const isSameName = (a: string, b: string) => normalizeForComparison(a) === normalizeForComparison(b);

// How the hosts judge one text: Rätt and Fel, and where a text could count as more than one item,
// a list ingredients' and lists' "Samma som …" to pick which (D82). Rätt is lit while the text
// counts, whatever as; pressing it counts it as it stands: as the item it already counts as, a
// key's one answer, or, in a list, an item of its own named as written. In a list, "Samma som …"
// also offers the items already named, so two forms of one answer score once (D53).
export function VerdictChoices({ slot, item, onChoose }: { slot: Slot; item: Item; onChoose: (target: Target) => void }) {
  const isRight = item.isJudged && item.target !== null;
  const isWrong = item.isJudged && item.target === null;
  const rightTarget: Target | undefined = isRight ? item.target : slot.isOpen ? item.written : slot.options.length === 1 ? 0 : undefined;

  const choices = [
    ...slot.options.map((label, index) => ({ value: `#${index}`, label, target: index as Target })),
    ...(slot.isOpen ? slot.names.filter((name) => !isSameName(name, item.written)).map((name) => ({ value: `=${name}`, label: name, target: name as Target })) : []),
  ];
  const offersChoices = (slot.isOpen || slot.options.length > 1) && choices.length > 0;
  const isTarget = (target: Target) => (typeof target === "string" && typeof item.target === "string" ? isSameName(target, item.target) : target === item.target);
  // The item it counts as, unless that is itself in a list.
  const isOwn = typeof item.target === "string" && isSameName(item.target, item.written);
  const chosen = isRight && !isOwn ? choices.find((choice) => isTarget(choice.target))?.value : undefined;

  return (
    <div className="flex flex-wrap gap-1.5">
      <Button size="sm" variant={isRight ? "default" : "outline"} aria-pressed={isRight} disabled={rightTarget === undefined} onClick={() => rightTarget !== undefined && onChoose(rightTarget)}>
        Rätt
      </Button>
      {offersChoices && (
        <select
          aria-label="Samma som…"
          value={chosen ?? ""}
          onChange={(event) => {
            const choice = choices.find((candidate) => candidate.value === event.target.value);
            if (choice) onChoose(choice.target);
          }}
          className={`h-8 max-w-44 rounded-lg border pl-2.5 pr-8 text-sm ${chosen ? "border-primary bg-primary text-primary-foreground" : "bg-background"}`}
        >
          <option value="" disabled>
            Samma som…
          </option>
          {choices.map((choice) => (
            <option key={choice.value} value={choice.value}>
              {choice.label}
            </option>
          ))}
        </select>
      )}
      <Button size="sm" variant={isWrong ? "default" : "outline"} aria-pressed={isWrong} onClick={() => onChoose(null)}>
        Fel
      </Button>
    </div>
  );
}
