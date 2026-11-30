import { describe, expect, it } from "vitest";
import type { ContentOf } from "@convex/questions/questionContent";
import { pointsOf } from "@/domain/answering/outcome";
import { mapPinAnswering } from "./mapPinAnswering";

const stockholm = { lat: 59.3293, lng: 18.0686 };
const uppsala = { lat: 59.8586, lng: 17.6389 };
const gothenburg = { lat: 57.7089, lng: 11.9746 };
const malmo = { lat: 55.605, lng: 13.0038 };
const content: ContentOf<"mapPin"> = { type: "mapPin", target: stockholm, pointsByRank: [3, 1], initialView: { center: { lat: 62, lng: 15 }, zoom: 4 } };
const pinned = (pin: { lat: number; lng: number } | null) => ({ type: "mapPin" as const, pin });

describe("mapPinAnswering", () => {
  it("shows where the map starts, and starts the pin there", () => {
    const shown = mapPinAnswering.show(content);
    expect(shown).toEqual({ type: "mapPin", initialView: content.initialView });
    expect(mapPinAnswering.startingAnswer(shown)).toEqual(pinned({ lat: 62, lng: 15 }));
  });

  it("can be sent with a pin on the Earth", () => {
    const shown = mapPinAnswering.show(content);
    expect(mapPinAnswering.isComplete(shown, pinned(uppsala))).toBe(true);
    expect(mapPinAnswering.isComplete(shown, pinned(null))).toBe(false);
    expect(mapPinAnswering.isComplete(shown, pinned({ lat: 95, lng: 0 }))).toBe(false);
  });

  it("gives the closest pins their place's points, as Närmast vinner does (D85), and says how far off each was", () => {
    const outcomes = mapPinAnswering.outcomes(content, [pinned(gothenburg), pinned(uppsala), pinned(malmo), pinned(null)]);
    expect(pointsOf(outcomes)).toEqual([1, 3, 0, 0]);
    expect(outcomes[1].parts[0]).toEqual({ label: "", given: "64 km från rätt plats", result: "right", correct: "", points: 3 });
    expect(outcomes[2].parts[0]).toMatchObject({ result: "wrong", points: 0 });
    expect(outcomes[0].parts[0].given).toBe("397 km från rätt plats");
  });

  it("lets two pins on the same spot share a place", () => {
    expect(pointsOf(mapPinAnswering.outcomes(content, [pinned(uppsala), pinned(uppsala), pinned(gothenburg)]))).toEqual([3, 3, 0]);
  });

  it("scores a question still scored by a radius as the migration will, and nothing without a target", () => {
    const { pointsByRank: _, ...radius } = { ...content, radiusMeters: 100_000, points: 3 };
    expect(pointsOf(mapPinAnswering.outcomes(radius, [pinned(uppsala), pinned(gothenburg), pinned(malmo)]))).toEqual([3, 2, 1]);
    expect(mapPinAnswering.outcomes({ ...content, target: null }, [pinned(uppsala)])[0]).toMatchObject({ points: 0, parts: [{ given: "" }] });
  });

  it("reveals the target and every team's pin, most points first and then the closest", () => {
    const teams = [
      { _id: "t1", name: "Röda", colour: "red" as const },
      { _id: "t2", name: "Blå", colour: "blue" as const },
      { _id: "t3", name: "Gröna", colour: "green" as const },
    ];
    const revealed = mapPinAnswering.reveal(content, { answers: [pinned(gothenburg), pinned(uppsala), pinned(null)], verdicts: [], teams });
    expect(revealed).toEqual(expect.objectContaining({ target: stockholm, initialView: content.initialView }));
    expect(revealed.pins.map(({ name, points }) => [name, points])).toEqual([
      ["Blå", 3],
      ["Röda", 1],
    ]);
    expect(revealed.pins[0]).toMatchObject({ teamId: "t2", colour: "blue", pin: uppsala });
  });

  it("reveals no pins without the teams' answers or a target", () => {
    expect(mapPinAnswering.reveal(content).pins).toEqual([]);
    expect(mapPinAnswering.reveal({ ...content, target: null }, { answers: [pinned(uppsala)], verdicts: [], teams: [{ _id: "t1", name: "Röda", colour: "red" }] }).pins).toEqual([]);
  });
});
