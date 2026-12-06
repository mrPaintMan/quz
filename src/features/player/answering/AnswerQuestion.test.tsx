import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConvexError } from "convex/values";
import { getFunctionName, type FunctionReference } from "convex/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Id } from "@convex/_generated/dataModel";
import { AnswerQuestion } from "./AnswerQuestion";
import { DRAFT_SAVE_DELAY_MS } from "./useDraftSaver";

const saved = vi.fn();
const mutations = { saveAnswerDraft: vi.fn(), sendAnswer: vi.fn() };
vi.mock("convex/react", () => ({
  useQuery: () => saved(),
  // The generated api hands out a new reference on each access, so pick by name.
  useMutation: (mutation: FunctionReference<"mutation">) => mutations[getFunctionName(mutation).split(":")[1] as keyof typeof mutations],
}));

const teamId = "t1" as Id<"teams">;
const questionId = "q1" as Id<"questions">;
const shown = {
  type: "multipleChoice" as const,
  options: [
    { text: "Sverige", imageId: null },
    { text: "Norge", imageId: null },
  ],
};
const norway = { type: "multipleChoice", optionIndex: 1 };

const renderAnswer = (secondsLeft: number | null = null) =>
  render(<AnswerQuestion teamId={teamId} questionId={questionId} shown={shown} imageUrls={{}} secondsLeft={secondsLeft} />);
// Clicks with simulated time, so the draft's second can be stepped over without waiting.
const user = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
const waitForDraftSave = () => act(() => vi.advanceTimersByTime(DRAFT_SAVE_DELAY_MS));

describe("AnswerQuestion", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    saved.mockReturnValue(null);
    Object.values(mutations).forEach((mutation) => mutation.mockReset().mockResolvedValue(null));
  });

  afterEach(() => vi.useRealTimers());

  it("saves a pick as a draft once the team pauses, and sends the answer", async () => {
    renderAnswer();
    expect(screen.getByRole("button", { name: "Skicka svar" })).toBeDisabled();
    await user().click(screen.getByRole("button", { name: "B Norge" }));
    expect(mutations.saveAnswerDraft).not.toHaveBeenCalled();
    await waitForDraftSave();
    expect(mutations.saveAnswerDraft).toHaveBeenCalledWith({ teamId, questionId, content: norway });
    await user().click(screen.getByRole("button", { name: "Skicka svar" }));
    expect(mutations.sendAnswer).toHaveBeenCalledWith({ teamId, questionId, content: norway });
  });

  it("saves at once when the time is nearly out, so the lock at zero finds the change", async () => {
    renderAnswer(2);
    await user().click(screen.getByRole("button", { name: "B Norge" }));
    expect(mutations.saveAnswerDraft).toHaveBeenCalledWith({ teamId, questionId, content: norway });
  });

  it("picks up a draft saved earlier, such as before a reload", () => {
    saved.mockReturnValue({ content: { type: "multipleChoice", optionIndex: 0 }, isLocked: false });
    renderAnswer();
    expect(screen.getByRole("button", { name: "A Sverige" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Skicka svar" })).toBeEnabled();
  });

  it("shows a locked answer as sent, and no longer lets it change", () => {
    saved.mockReturnValue({ content: { type: "multipleChoice", optionIndex: 0 }, isLocked: true });
    renderAnswer();
    expect(screen.getByText("Svar skickat ✓")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "A Sverige" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Skicka svar" })).not.toBeInTheDocument();
  });

  it("lets nothing change once the time is out", () => {
    saved.mockReturnValue({ content: { type: "multipleChoice", optionIndex: 0 }, isLocked: false });
    renderAnswer(0);
    expect(screen.getByRole("button", { name: "A Sverige" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Skicka svar" })).toBeDisabled();
  });

  it("says why the server refused the answer", async () => {
    mutations.sendAnswer.mockRejectedValue(new ConvexError("Tiden är ute."));
    renderAnswer();
    await user().click(screen.getByRole("button", { name: "A Sverige" }));
    await user().click(screen.getByRole("button", { name: "Skicka svar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Tiden är ute.");
  });

  it("shows nothing when a draft can't be saved, and keeps the team's pick", async () => {
    mutations.saveAnswerDraft.mockRejectedValue(new ConvexError("Tiden är ute."));
    renderAnswer();
    await user().click(screen.getByRole("button", { name: "B Norge" }));
    await waitForDraftSave();
    expect(mutations.saveAnswerDraft).toHaveBeenCalled();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "B Norge" })).toHaveAttribute("aria-pressed", "true");
  });

  it("drops the waiting draft once the answer is sent", async () => {
    renderAnswer();
    await user().click(screen.getByRole("button", { name: "B Norge" }));
    await user().click(screen.getByRole("button", { name: "Skicka svar" }));
    await waitForDraftSave();
    expect(mutations.saveAnswerDraft).not.toHaveBeenCalled();
  });

  it("keeps the waiting draft as the fallback when sending fails", async () => {
    mutations.sendAnswer.mockRejectedValue(new ConvexError("Något gick fel."));
    renderAnswer();
    await user().click(screen.getByRole("button", { name: "B Norge" }));
    await user().click(screen.getByRole("button", { name: "Skicka svar" }));
    await waitForDraftSave();
    expect(mutations.saveAnswerDraft).toHaveBeenCalledWith({ teamId, questionId, content: norway });
  });

  it("can't be sent twice while sending", async () => {
    let finish: () => void = () => {};
    mutations.sendAnswer.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    saved.mockReturnValue({ content: { type: "multipleChoice", optionIndex: 0 }, isLocked: false });
    renderAnswer();
    await user().click(screen.getByRole("button", { name: "Skicka svar" }));
    expect(screen.getByRole("button", { name: "Skicka svar" })).toBeDisabled();
    await act(async () => finish());
  });

  it("shows nothing while the team's answer loads", () => {
    saved.mockReturnValue(undefined);
    const { container } = renderAnswer();
    expect(container).toBeEmptyDOMElement();
  });

  it("says when the time ran out with nothing saved", () => {
    renderAnswer(0);
    expect(screen.getByText("Inget svar sparades.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Skicka svar" })).not.toBeInTheDocument();
  });

  it("leaves sending a trip's guess to its emergency brake", async () => {
    saved.mockReturnValue({ content: { type: "paSparet", guess: "Kiruna", brakeClueIndex: null }, isLocked: false });
    render(<AnswerQuestion teamId={teamId} questionId={questionId} shown={{ type: "paSparet" }} imageUrls={{}} secondsLeft={null} film={null} />);
    expect(screen.queryByRole("button", { name: "Skicka svar" })).not.toBeInTheDocument();
    await user().type(screen.getByRole("slider"), "{Enter}");
    expect(mutations.sendAnswer).toHaveBeenCalledWith({ teamId, questionId, content: { type: "paSparet", guess: "Kiruna", brakeClueIndex: null } });
  });

  it("shows a braked guess as its own input shows it, with no sent line", () => {
    saved.mockReturnValue({ content: { type: "paSparet", guess: "Kiruna", brakeClueIndex: 1 }, isLocked: true });
    render(<AnswerQuestion teamId={teamId} questionId={questionId} shown={{ type: "paSparet" }} imageUrls={{}} secondsLeft={null} />);
    expect(screen.getByText("på 8 poäng")).toBeInTheDocument();
    expect(screen.queryByText("Svar skickat ✓")).not.toBeInTheDocument();
  });

  it("says when a trip's time ran out with nothing saved", () => {
    render(<AnswerQuestion teamId={teamId} questionId={questionId} shown={{ type: "paSparet" }} imageUrls={{}} secondsLeft={0} />);
    expect(screen.getByText("Inget svar sparades.")).toBeInTheDocument();
  });

  it("offers nothing to send once the question is locked, as every other team has sent", () => {
    render(<AnswerQuestion teamId={teamId} questionId={questionId} shown={shown} imageUrls={{}} secondsLeft={null} isQuestionLocked />);
    expect(screen.getByText("Inget svar sparades.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Skicka svar" })).not.toBeInTheDocument();
  });

  it("shows no answer once locked with nothing saved, though the team had started typing", async () => {
    const { rerender } = render(<AnswerQuestion teamId={teamId} questionId={questionId} shown={shown} imageUrls={{}} secondsLeft={null} />);
    await user().click(screen.getByRole("button", { name: "B Norge" }));
    rerender(<AnswerQuestion teamId={teamId} questionId={questionId} shown={shown} imageUrls={{}} secondsLeft={null} isQuestionLocked />);
    expect(screen.getByText("Inget svar sparades.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "B Norge" })).not.toHaveAttribute("aria-pressed", "true");
  });

  describe("a question that starts from an answer (D88)", () => {
    const sortShown = { type: "sort" as const, items: ["Avatar", "Titanic"], firstLabel: "Äldst", lastLabel: "Nyast" };
    const startingOrder = { type: "sort", order: ["Avatar", "Titanic"] };
    const renderSort = (props: { isQuestionLocked?: boolean; isTimeOut?: boolean } = {}) => (
      <AnswerQuestion teamId={teamId} questionId={questionId} shown={sortShown} imageUrls={{}} secondsLeft={30} {...props} />
    );

    it("saves the starting answer as the draft at once, so it counts untouched when the time runs out", () => {
      const { rerender } = render(renderSort());
      expect(mutations.saveAnswerDraft).toHaveBeenCalledExactlyOnceWith({ teamId, questionId, content: startingOrder });
      rerender(renderSort());
      expect(mutations.saveAnswerDraft).toHaveBeenCalledOnce();
    });

    it("can send the starting answer as it is", async () => {
      render(renderSort());
      await user().click(screen.getByRole("button", { name: "Skicka svar" }));
      expect(mutations.sendAnswer).toHaveBeenCalledWith({ teamId, questionId, content: startingOrder });
    });

    it("never saves it over an answer already saved, such as before a reload", () => {
      saved.mockReturnValue({ content: { type: "sort", order: ["Titanic", "Avatar"] }, isLocked: false });
      render(renderSort());
      expect(mutations.saveAnswerDraft).not.toHaveBeenCalled();
    });

    it("waits for the saved answer to load before deciding", () => {
      saved.mockReturnValue(undefined);
      render(renderSort());
      expect(mutations.saveAnswerDraft).not.toHaveBeenCalled();
    });

    it("saves nothing once the server's time is out", () => {
      render(renderSort({ isTimeOut: true }));
      expect(mutations.saveAnswerDraft).not.toHaveBeenCalled();
    });

    it("saves nothing once the question is locked", () => {
      render(renderSort({ isQuestionLocked: true }));
      expect(mutations.saveAnswerDraft).not.toHaveBeenCalled();
    });

    it("saves nothing for a type that starts empty", () => {
      renderAnswer();
      expect(mutations.saveAnswerDraft).not.toHaveBeenCalled();
    });

    it("keeps quiet when the server refuses the save", async () => {
      mutations.saveAnswerDraft.mockRejectedValue(new Error("Frågan tar inte emot svar."));
      render(renderSort());
      await act(async () => {});
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });
  });

  it("offers nothing to send for a list, saying when its answers lock instead (D80)", () => {
    const list = { type: "list" as const };
    const { rerender } = render(<AnswerQuestion teamId={teamId} questionId={questionId} shown={list} imageUrls={{}} secondsLeft={30} />);
    expect(screen.queryByRole("button", { name: "Skicka svar" })).not.toBeInTheDocument();
    expect(screen.getByText("Svaren låses när tiden är ute.")).toBeInTheDocument();
    rerender(<AnswerQuestion teamId={teamId} questionId={questionId} shown={list} imageUrls={{}} secondsLeft={null} />);
    expect(screen.getByText("Svaren låses när frågan stängs.")).toBeInTheDocument();
  });

  it("saves a list's answer typed just before the time runs out, as its draft (D80)", async () => {
    const list = { type: "list" as const };
    const { rerender } = render(<AnswerQuestion teamId={teamId} questionId={questionId} shown={list} imageUrls={{}} secondsLeft={5} />);
    await user().type(screen.getByLabelText("Nytt svar"), "Rudolf");
    rerender(<AnswerQuestion teamId={teamId} questionId={questionId} shown={list} imageUrls={{}} secondsLeft={0} />);
    expect(mutations.saveAnswerDraft).toHaveBeenCalledWith({ teamId, questionId, content: { type: "list", items: ["Rudolf"] } });
  });

  it("saves each answer added to a list at once, so Nästa finds it (D80)", async () => {
    render(<AnswerQuestion teamId={teamId} questionId={questionId} shown={{ type: "list" }} imageUrls={{}} secondsLeft={null} />);
    await user().type(screen.getByLabelText("Nytt svar"), "Rudolf{Enter}");
    expect(mutations.saveAnswerDraft).toHaveBeenCalledWith({ teamId, questionId, content: { type: "list", items: ["Rudolf"] } });
  });

  describe("an answer made by moving (D81)", () => {
    const pairs = { type: "match" as const, left: ["Ensam hemma"], right: ["1990"] };
    const pair = { type: "match", rightByLeft: ["1990"] };
    const renderPairs = (props: { secondsLeft: number | null; isQuestionLocked?: boolean; isTimeOut?: boolean }) => (
      <AnswerQuestion teamId={teamId} questionId={questionId} shown={pairs} imageUrls={{}} {...props} />
    );
    const makePair = async () => {
      await user().click(screen.getByRole("button", { name: "Lista A: Ensam hemma" }));
      await user().click(screen.getByRole("button", { name: "Lista B: 1990" }));
    };

    it("saves each move at once, without waiting for a pause", async () => {
      render(renderPairs({ secondsLeft: 30 }));
      // Clicked without stepping the clock, so a save waiting for the pause wouldn't have gone yet.
      await userEvent.setup({ advanceTimers: () => {} }).click(screen.getByRole("button", { name: "Lista A: Ensam hemma" }));
      await userEvent.setup({ advanceTimers: () => {} }).click(screen.getByRole("button", { name: "Lista B: 1990" }));
      expect(mutations.saveAnswerDraft).toHaveBeenCalledWith({ teamId, questionId, content: pair });
    });

    it("still takes a move once this phone's time is out, until the server locks the answers", async () => {
      const { rerender } = render(renderPairs({ secondsLeft: 0 }));
      expect(screen.queryByText("Inget svar sparades.")).not.toBeInTheDocument();
      await makePair();
      expect(mutations.saveAnswerDraft).toHaveBeenCalledWith({ teamId, questionId, content: pair });
      rerender(renderPairs({ secondsLeft: 0, isQuestionLocked: true }));
      expect(screen.getByRole("button", { name: "Lista A: Ensam hemma" })).toBeDisabled();
    });

    it("offers no sending once the time is out, saying the answer locks as it stands", () => {
      render(renderPairs({ secondsLeft: 0 }));
      expect(screen.queryByRole("button", { name: "Skicka svar" })).not.toBeInTheDocument();
      expect(screen.getByText("Tiden är ute. Svaret låses som det ligger.")).toBeInTheDocument();
    });

    it("closes when the server takes no more answers, though its lock hasn't come", () => {
      render(renderPairs({ secondsLeft: 0, isTimeOut: true }));
      expect(screen.getByRole("button", { name: "Lista A: Ensam hemma" })).toBeDisabled();
    });

    it("says no answer was saved when the server's time ran out with nothing saved", () => {
      render(renderPairs({ secondsLeft: 0, isTimeOut: true }));
      expect(screen.getByText("Inget svar sparades.")).toBeInTheDocument();
    });
  });
});
