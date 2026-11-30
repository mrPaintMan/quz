import type { ContentOf } from "@convex/questions/questionContent";
import { describe, expect, it } from "vitest";
import { mapPinRules } from "./mapPinRules";

const kiruna = { lat: 67.85, lng: 20.23 };

const validContent: ContentOf<"mapPin"> = {
  type: "mapPin",
  target: kiruna,
  pointsByRank: [3, 2, 1],
  initialView: { center: { lat: 62, lng: 15 }, zoom: 4 },
};

const messagesFor = (content: ContentOf<"mapPin">) =>
  mapPinRules.findProblems(content).map((problem) => problem.message);

describe("mapPinRules", () => {
  it("starts a new question as Närmast vinner with 3, 2 and 1 points (D85)", () => {
    expect(mapPinRules.createEmptyContent()).toMatchObject({ target: null, pointsByRank: [3, 2, 1] });
  });

  it("gives the first place's points as max points", () => {
    expect(mapPinRules.maxPoints(validContent)).toBe(3);
  });

  it("finds no problems in a complete question", () => {
    expect(messagesFor(validContent)).toEqual([]);
  });

  it.each([
    { lat: 91, lng: 0 },
    { lat: 0, lng: -181 },
  ])("flags a target off the map at %o", (target) => {
    expect(messagesFor({ ...validContent, target })).toEqual(["Placera målet på kartan."]);
  });

  it("checks the points per place as Gissa siffran's Närmast vinner does", () => {
    expect(messagesFor({ ...validContent, pointsByRank: [1, 2] })).toEqual(["En lägre placering kan inte ge fler poäng än den före."]);
  });

  it("asks a question still scored by a radius for points per place", () => {
    const { pointsByRank: _, ...radius } = { ...validContent, radiusMeters: 50_000, points: 3 };
    expect(messagesFor(radius)).toEqual(["Ange poäng för minst en placering."]);
  });

  it("flags a starting view off the map", () => {
    const initialView = { center: { lat: 100, lng: 0 }, zoom: 4 };
    expect(messagesFor({ ...validContent, initialView })).toEqual(["Välj var kartan ska börja."]);
  });

  it.each([0, 13, Number.NaN])("flags a starting zoom of %s", (zoom) => {
    const initialView = { ...validContent.initialView, zoom };
    expect(messagesFor({ ...validContent, initialView })).toEqual(["Välj en zoomnivå mellan 1 och 12."]);
  });

  it("asks for the target until it is placed", () => {
    expect(messagesFor({ ...validContent, target: null })).toEqual(["Placera målet på kartan."]);
  });
});
