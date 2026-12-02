import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { outcomeOf, part } from "@/features/player/results/resultTestParts.setup";
import { MatchResult } from "./MatchResult";

const shown = { type: "match" as const, left: ["Dancing Queen", "The Look", "Waterloo"], right: ["Roxette", "ABBA", "Kent"] };

describe("MatchResult", () => {
  it("lists each left item with the partner the team gave it, lighting the pairs that scored", () => {
    const answer = { type: "match" as const, rightByLeft: ["ABBA", "Kent", null] };
    render(<MatchResult shown={shown} answer={answer} outcome={outcomeOf(part("right"), part("wrong"), part("wrong"))} imageUrls={{}} revealed={null} teamId="t1" />);
    expect(screen.getByText("2 av 3 par")).toBeInTheDocument();
    const rows = screen.getAllByRole("listitem");
    expect(rows.map((row) => row.textContent)).toEqual(["Dancing Queen→ ABBA+1 p", "The Look→ Kent✕", "WaterlooInget par✕"]);
    expect(rows[0]).toHaveClass("result-lit");
    expect(rows[1]).not.toHaveClass("result-lit");
  });

  it("gives a wrong pair a ✕ and its right partner", () => {
    const wrong = { ...part("wrong"), correct: "Roxette" };
    render(<MatchResult shown={shown} answer={{ type: "match", rightByLeft: [null, "Kent", null] }} outcome={outcomeOf(part("wrong"), wrong, part("wrong"))} imageUrls={{}} revealed={null} teamId="t1" />);
    expect(screen.getAllByRole("img", { name: "Fel" })).toHaveLength(3);
    expect(screen.getByText("rätt: Roxette")).toBeInTheDocument();
  });
});
