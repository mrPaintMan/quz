import { describe, expect, it } from "vitest";
import { pointsByCloseness } from "./pointsByCloseness";

describe("pointsByCloseness", () => {
  it("gives the closest the points by place, and nothing past the last place", () => {
    expect(pointsByCloseness([10, 1, 50, 100], [3, 2, 1], 0)).toEqual([2, 3, 1, 0]);
  });

  it("lets equally close answers share a place and skips the place they take", () => {
    expect(pointsByCloseness([2, 2, 10], [3, 2, 1], 0)).toEqual([3, 3, 1]);
  });

  it("counts distances within the tolerance as equally close", () => {
    expect(pointsByCloseness([5, 5.4, 6], [3, 2, 1], 0.5)).toEqual([3, 3, 1]);
  });

  it("scores nothing for a missing answer, which takes no place", () => {
    expect(pointsByCloseness([null, 20], [3, 2], 0)).toEqual([0, 3]);
  });

  it("scores nothing for a place whose points aren't filled in", () => {
    expect(pointsByCloseness([1, 2], [null, 2], 0)).toEqual([0, 2]);
  });
});
