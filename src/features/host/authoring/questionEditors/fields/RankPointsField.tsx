"use client";

import { Button } from "@/components/ui/button";
import { removeAt } from "@/domain/ordering/removeAt";
import { replaceAt } from "@/domain/ordering/replaceAt";
import { NumberField } from "@/features/host/authoring/questionEditors/fields/NumberField";
import { RemoveRowButton } from "@/features/host/authoring/shared/RemoveRowButton";

// Närmast vinner's points, place by place, for Gissa siffran and Kartnål alike (D85).
export function RankPointsField({ pointsByRank, onChange }: { pointsByRank: (number | null)[]; onChange: (pointsByRank: (number | null)[]) => void }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">Poäng delas ut till de som kom närmast.</p>
      {pointsByRank.map((points, index) => (
        <div key={index} className="flex items-end gap-3">
          <NumberField label={`Plats ${index + 1}: poäng`} value={points} onChange={(value) => onChange(replaceAt(pointsByRank, index, value))} className="w-40" />
          <RemoveRowButton name={`plats ${index + 1}`} onRemove={() => onChange(removeAt(pointsByRank, index))} />
        </div>
      ))}
      <Button variant="outline" className="self-start" onClick={() => onChange([...pointsByRank, null])}>
        Lägg till placering
      </Button>
    </div>
  );
}
