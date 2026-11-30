"use client";

import { Button } from "@/components/ui/button";
import { removeAt } from "@/domain/ordering/removeAt";
import { replaceAt } from "@/domain/ordering/replaceAt";
import { DEFAULT_RANK_POINTS } from "@/domain/scoring/pointsByCloseness";
import { NumberField } from "@/features/host/authoring/questionEditors/fields/NumberField";
import { RankPointsField } from "@/features/host/authoring/questionEditors/fields/RankPointsField";
import { RemoveRowButton } from "@/features/host/authoring/shared/RemoveRowButton";
import type { QuestionEditorProps } from "@/features/host/authoring/questionEditors/QuestionEditorProps";

export function NumberEditor({ content, onChange }: QuestionEditorProps<"number">) {
  const { scoring } = content;

  return (
    <div className="flex flex-col gap-4">
      <NumberField
        label="Rätt svar"
        value={content.answer}
        onChange={(answer) => onChange({ ...content, answer })}
        className="max-w-60"
      />
      <fieldset className="flex flex-wrap gap-2" aria-label="Poängsättning">
        <Button
          variant={scoring.mode === "tiers" ? "default" : "outline"}
          aria-pressed={scoring.mode === "tiers"}
          onClick={() => onChange({ ...content, scoring: { mode: "tiers", tiers: [{ within: 0, points: 1 }] } })}
        >
          Poängnivåer (±)
        </Button>
        <Button
          variant={scoring.mode === "closest" ? "default" : "outline"}
          aria-pressed={scoring.mode === "closest"}
          onClick={() => onChange({ ...content, scoring: { mode: "closest", pointsByRank: DEFAULT_RANK_POINTS } })}
        >
          Närmast vinner
        </Button>
      </fieldset>

      {scoring.mode === "tiers" && (
        <div className="flex flex-col gap-3">
          {scoring.tiers.map((tier, index) => (
            <div key={index} className="flex flex-wrap items-end gap-3">
              <NumberField
                label={`Nivå ${index + 1}: inom ±`}
                value={tier.within}
                onChange={(within) => onChange({ ...content, scoring: { ...scoring, tiers: replaceAt(scoring.tiers, index, { ...tier, within }) } })}
                className="w-40"
              />
              <NumberField
                label={`Nivå ${index + 1}: poäng`}
                value={tier.points}
                onChange={(points) => onChange({ ...content, scoring: { ...scoring, tiers: replaceAt(scoring.tiers, index, { ...tier, points }) } })}
                className="w-32"
              />
              <RemoveRowButton
                name={`nivå ${index + 1}`}
                onRemove={() => onChange({ ...content, scoring: { ...scoring, tiers: removeAt(scoring.tiers, index) } })}
              />
            </div>
          ))}
          <Button
            variant="outline"
            className="self-start"
            onClick={() => onChange({ ...content, scoring: { ...scoring, tiers: [...scoring.tiers, { within: null, points: null }] } })}
          >
            Lägg till nivå
          </Button>
        </div>
      )}

      {scoring.mode === "closest" && (
        <RankPointsField pointsByRank={scoring.pointsByRank} onChange={(pointsByRank) => onChange({ ...content, scoring: { ...scoring, pointsByRank } })} />
      )}
    </div>
  );
}
