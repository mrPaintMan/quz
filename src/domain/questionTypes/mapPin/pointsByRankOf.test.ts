import { describe, expect, it } from "vitest";
import { pointsByRankOf } from "./pointsByRankOf";

const view = { center: { lat: 62, lng: 15 }, zoom: 4 };

describe("pointsByRankOf", () => {
  it("gives a map question's points per place, and the migration's 3, 2, 1 for one still scored by a radius", () => {
    expect(pointsByRankOf({ type: "mapPin", target: null, pointsByRank: [3, 2], initialView: view })).toEqual([3, 2]);
    expect(pointsByRankOf({ type: "mapPin", target: null, radiusMeters: 50_000, points: 1, initialView: view })).toEqual([3, 2, 1]);
  });
});
