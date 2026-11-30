import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DrawingAnswer, DrawingQuestion } from "./DrawingDisplay";

const drawing = (name: string) => ({ teamId: name, name, colour: "red" as const, strokes: [{ colour: "black" as const, points: [0.1, 0.2] }] });

describe("DrawingQuestion", () => {
  it("adds nothing to the prompt", () => {
    const { container } = render(<DrawingQuestion />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("DrawingAnswer", () => {
  it("shows every team's drawing with its name", () => {
    render(<DrawingAnswer revealed={{ type: "drawing", drawings: [drawing("Tomtarna"), drawing("Renarna")] }} imageUrls={{}} />);
    expect(screen.getByRole("img", { name: "Tomtarnas teckning" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual(["Tomtarna", "Renarna"]);
  });

  it.each([
    [3, 3, 1],
    [4, 4, 1],
    [5, 3, 2],
    [8, 4, 2],
    [12, 6, 2],
  ])("lays %i drawings out in %i columns and %i rows, as large as the short height allows (D77)", (count, columns, rows) => {
    const drawings = Array.from({ length: count }, (_, index) => drawing(`Lag ${index + 1}`));
    render(<DrawingAnswer revealed={{ type: "drawing", drawings }} imageUrls={{}} />);
    expect(screen.getByRole("list")).toHaveStyle({ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` });
  });

  it("says when no team drew anything", () => {
    render(<DrawingAnswer revealed={{ type: "drawing", drawings: [] }} imageUrls={{}} />);
    expect(screen.getByText("Inga teckningar.")).toBeInTheDocument();
  });
});
