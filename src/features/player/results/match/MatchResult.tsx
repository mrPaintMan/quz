import type { ResultViewProps } from "@/features/player/results/ResultViewProps";
import { glowDelay, litOrders, PartEnd, resultClass } from "@/features/player/results/resultLook";

// The team's pairs as a list, one full-width row per left-hand item in the question's order with
// the partner the team gave it under it, so nothing crosses or is cut off on a narrow phone (D86);
// a pair that scored lights up with its points, a wrong one gets a red ✕ and its right partner (D67).
export function MatchResult({ shown, answer, outcome }: ResultViewProps<"match">) {
  const orders = litOrders(shown.left.map((_text, left) => outcome.parts[left]));
  const pairCount = answer.rightByLeft.filter((right) => right !== null).length;

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-muted-foreground">{`${pairCount} av ${shown.left.length} par`}</p>
      <ul className="flex flex-col gap-2">
        {shown.left.map((text, left) => {
          const part = outcome.parts[left];
          const partner = answer.rightByLeft[left] ?? null;
          return (
            <li
              key={`${left}-${part?.result}`}
              style={glowDelay(orders[left])}
              className={`flex min-h-14 items-center gap-3 rounded-2xl border bg-card px-3.5 py-2 text-lg leading-snug wrap-anywhere ${resultClass(part?.result)}`}
            >
              <span className="flex min-w-0 flex-1 flex-col">
                {text}
                {partner === null ? (
                  <span className="text-base text-muted-foreground">Inget par</span>
                ) : (
                  <span className="text-base">
                    <span aria-hidden="true">→ </span>
                    {partner}
                  </span>
                )}
                {part?.result === "wrong" && part.correct !== "" && <span className="text-sm text-primary">rätt: {part.correct}</span>}
              </span>
              <PartEnd part={part} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
