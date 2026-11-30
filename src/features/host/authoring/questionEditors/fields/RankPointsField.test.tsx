import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { RankPointsField } from "./RankPointsField";

describe("RankPointsField", () => {
  it("edits, adds and removes placings", async () => {
    const onChange = vi.fn();
    render(<RankPointsField pointsByRank={[3, 2]} onChange={onChange} />);
    await userEvent.type(screen.getByLabelText("Plats 2: poäng"), "0");
    expect(onChange).toHaveBeenLastCalledWith([3, 20]);
    await userEvent.click(screen.getByRole("button", { name: "Lägg till placering" }));
    expect(onChange).toHaveBeenLastCalledWith([3, 2, null]);
    await userEvent.click(screen.getByRole("button", { name: "Ta bort plats 1" }));
    expect(onChange).toHaveBeenLastCalledWith([2]);
  });
});
