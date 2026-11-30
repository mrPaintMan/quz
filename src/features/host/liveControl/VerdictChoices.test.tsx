import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { VerdictChoices } from "./VerdictChoices";

const unjudged = (written: string) => ({ written, isJudged: false, target: null });
const pressed = (name: string) => screen.getByRole("button", { name }).getAttribute("aria-pressed");

describe("VerdictChoices", () => {
  it("gives a key with one answer Rätt and Fel only (D82)", async () => {
    const onChoose = vi.fn();
    render(<VerdictChoices slot={{ options: ["Saffran"], isOpen: false, names: [] }} item={unjudged("safrann")} onChoose={onChoose} />);
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Rätt" }));
    expect(onChoose).toHaveBeenCalledWith(0);
    await userEvent.click(screen.getByRole("button", { name: "Fel" }));
    expect(onChoose).toHaveBeenLastCalledWith(null);
  });

  it("lights Rätt while a text counts and Fel while it doesn't, an exact match's included", () => {
    const slot = { options: ["Saffran"], isOpen: false, names: [] };
    const { rerender } = render(<VerdictChoices slot={slot} item={{ written: "Saffran", isJudged: true, target: 0 }} onChoose={vi.fn()} />);
    expect([pressed("Rätt"), pressed("Fel")]).toEqual(["true", "false"]);
    rerender(<VerdictChoices slot={slot} item={{ written: "Saffran", isJudged: true, target: null }} onChoose={vi.fn()} />);
    expect([pressed("Rätt"), pressed("Fel")]).toEqual(["false", "true"]);
  });

  it("with several answers in the key, picks which with Samma som…, Rätt keeping the one it counts as", async () => {
    const onChoose = vi.fn();
    const slot = { options: ["Kanel", "Nejlika", "Russin"], isOpen: false, names: [] };
    const { rerender } = render(<VerdictChoices slot={slot} item={{ written: "nejlikor", isJudged: true, target: 1 }} onChoose={onChoose} />);
    expect(screen.getByLabelText("Samma som…")).toHaveValue("#1");
    await userEvent.click(screen.getByRole("button", { name: "Rätt" }));
    expect(onChoose).toHaveBeenLastCalledWith(1);
    await userEvent.selectOptions(screen.getByLabelText("Samma som…"), "Kanel");
    expect(onChoose).toHaveBeenLastCalledWith(0);
    // Judged wrong, Rätt can't tell which answer it would be: the list picks.
    rerender(<VerdictChoices slot={slot} item={{ written: "ingefära", isJudged: true, target: null }} onChoose={onChoose} />);
    expect(screen.getByRole("button", { name: "Rätt" })).toBeDisabled();
  });

  it("in a list, counts a text as its own item, or as the same as a key item or an item already named", async () => {
    const onChoose = vi.fn();
    const slot = { options: ["Göteborg"], isOpen: true, names: ["Malmö", "Gothenburg"] };
    render(<VerdictChoices slot={slot} item={unjudged("Gothenburg")} onChoose={onChoose} />);
    await userEvent.click(screen.getByRole("button", { name: "Rätt" }));
    expect(onChoose).toHaveBeenCalledWith("Gothenburg");
    // Its own name isn't offered as another item.
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual(["Samma som…", "Göteborg", "Malmö"]);
    await userEvent.selectOptions(screen.getByLabelText("Samma som…"), "Göteborg");
    expect(onChoose).toHaveBeenLastCalledWith(0);
    await userEvent.selectOptions(screen.getByLabelText("Samma som…"), "Malmö");
    expect(onChoose).toHaveBeenLastCalledWith("Malmö");
  });

  it("shows which item a list text counts as, with Rätt lit either way", () => {
    const slot = { options: [], isOpen: true, names: ["Malmö"] };
    const { rerender } = render(<VerdictChoices slot={slot} item={{ written: "malmö", isJudged: true, target: "Malmö" }} onChoose={vi.fn()} />);
    expect(pressed("Rätt")).toBe("true");
    rerender(<VerdictChoices slot={slot} item={{ written: "Malmoe", isJudged: true, target: "Malmö" }} onChoose={vi.fn()} />);
    expect(pressed("Rätt")).toBe("true");
    expect(screen.getByLabelText("Samma som…")).toHaveValue("=Malmö");
    // A name given in another case is the same item.
    rerender(<VerdictChoices slot={slot} item={{ written: "Malmoe", isJudged: true, target: "malmö" }} onChoose={vi.fn()} />);
    expect(screen.getByLabelText("Samma som…")).toHaveValue("=Malmö");
  });

  it("has no list to pick from in an open slot with nothing to be the same as", () => {
    render(<VerdictChoices slot={{ options: [], isOpen: true, names: [] }} item={unjudged("Lund")} onChoose={vi.fn()} />);
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });
});
