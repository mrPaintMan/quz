import { act, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Timer } from "@convex/games/timer";
import type { ShownMedia } from "@convex/media/linkScreenMedia";
import type { ScreenView } from "@/domain/screenSequence/describeScreen";
import type { TeamScore } from "@/features/shared/scores/useScores";
import { TvScreen } from "./TvScreen";

vi.mock("convex/react", () => ({ useMutation: () => vi.fn().mockResolvedValue(null) }));

type Extras = { media?: ShownMedia | null; timer?: Timer | null; answeredCount?: number | null; isChristmas?: boolean; scores?: TeamScore[] };

const teams = [
  { _id: "t1", name: "Röda", colour: "red" as const },
  { _id: "t2", name: "Blå", colour: "blue" as const },
];

const renderView = (view: ScreenView, { media = null, timer = null, answeredCount = null, isChristmas, scores = [] }: Extras = {}) =>
  render(
    <TvScreen
      view={view}
      quizTitle="Julquiz 2026"
      joinUrl={new URL("https://quz.nu/")}
      teams={teams}
      scores={scores}
      media={media}
      imageUrls={{}}
      answeredCount={answeredCount}
      timer={timer}
      playback={null}
      isChristmas={isChristmas}
    />,
  );

const question: ScreenView = { kind: "question", isTrip: false, roundNumber: 1, filmNumber: null, questionNumber: 1, prompt: "Vem är det?", description: "", answeredInApp: true, shown: null };
const answer: ScreenView = { kind: "answer", isTrip: false, roundNumber: 1, filmNumber: null, questionNumber: 1, prompt: "Vem är det?", description: "", revealed: null };
const image: ShownMedia = { kind: "image", url: "https://example.com/tomte.jpg" };

describe("TvScreen", () => {
  it.each<[ScreenView, string, string | null]>([
    [{ kind: "lobby" }, "Julquiz 2026", "Välkomna till"],
    [{ kind: "rules", roundCount: 1, questionCount: 2, activityCount: 0 }, "Så funkar kvällen", null],
    [{ kind: "roundIntro", roundNumber: 2, title: "Julmat" }, "Julmat", "Omgång 2"],
    [{ kind: "question", isTrip: false, roundNumber: 2, filmNumber: null, questionNumber: 3, prompt: "Vilken krydda?", description: "", answeredInApp: true, shown: null }, "Vilken krydda?", "Omgång 2 · Fråga 3"],
    [{ kind: "question", isTrip: false, roundNumber: 2, filmNumber: null, questionNumber: 4, prompt: "Baka ett pepparkakshus", description: "", answeredInApp: false, shown: null }, "Baka ett pepparkakshus", "Omgång 2 · Aktivitet"],
    [{ kind: "answer", isTrip: false, roundNumber: 2, filmNumber: null, questionNumber: 3, prompt: "Vilken krydda?", description: "", revealed: null }, "Vilken krydda?", "Omgång 2 · Svar på fråga 3"],
    [{ kind: "film", roundNumber: 4, filmNumber: 2 }, "Frågefilm 2", null],
    [{ kind: "question", isTrip: false, roundNumber: 4, filmNumber: 2, questionNumber: 1, prompt: "Vilken färg?", description: "", answeredInApp: true, shown: null }, "Vilken färg?", "Frågefilm 2 · Fråga 1"],
    [{ kind: "leaderboard", roundNumber: 1 }, "Topplista efter omgång 1", null],
    [{ kind: "finalLeaderboard" }, "Slutresultat", null],
  ])("shows the %o screen", (view, title, eyebrow) => {
    renderView(view);
    expect(screen.getByRole("heading", { level: 1, name: title })).toBeInTheDocument();
    if (eyebrow) expect(screen.getByText(eyebrow)).toBeInTheDocument();
  });

  it("centres an activity's title, unless it has a picture", () => {
    const activity: ScreenView = { ...question, answeredInApp: false };
    const { unmount } = renderView(activity);
    expect(screen.getByRole("heading", { level: 1 })).toHaveClass("text-[7cqw]");
    unmount();
    renderView(activity, { media: image });
    expect(screen.getByRole("heading", { level: 1 })).not.toHaveClass("text-[7cqw]");
  });

  it("shows the question's timer", () => {
    renderView(question, { timer: { kind: "paused", remainingMs: 42_000 } });
    expect(screen.getByRole("timer")).toHaveTextContent("0:42");
  });

  it("shows the picture on the question screen", () => {
    renderView(question, { media: image });
    expect(screen.getByRole("presentation")).toHaveAttribute("src", image.url);
  });

  it("leaves the picture off the answer screen, for the answer's room (D78)", () => {
    renderView(answer, { media: image });
    expect(screen.queryByRole("presentation")).not.toBeInTheDocument();
    const revealed = { type: "mapPin" as const, initialView: { center: { lat: 62, lng: 15 }, zoom: 4 }, target: null, radiusMeters: null, pins: [] };
    renderView({ ...answer, revealed } as ScreenView, { media: image });
    expect(screen.queryByRole("presentation")).not.toBeInTheDocument();
  });

  it("keeps a sound on the answer screen", () => {
    const { container } = renderView(answer, { media: { kind: "audio", url: "https://example.com/sang.mp3" } });
    expect(container.querySelector("audio")).toBeInTheDocument();
  });

  it("moves the answer count clear of the corner pine on a Julquiz (D78)", () => {
    const shown = { type: "multipleChoice" as const, options: [{ text: "Sverige", imageId: null }] };
    renderView({ ...question, shown } as ScreenView, { answeredCount: 1, isChristmas: true });
    expect(screen.getByText("1 av 2 lag har svarat")).toHaveClass("pl-[7cqw]");
  });

  it("shows no media area without media", () => {
    renderView(question);
    expect(screen.queryByRole("presentation")).not.toBeInTheDocument();
  });

  it("plays a På spåret film on its film screen", async () => {
    const film: ShownMedia = { kind: "video", screen: { kind: "rules" }, posterUrl: null, durationSeconds: null, showsCluePoints: false };
    const { container } = renderView({ kind: "film", roundNumber: 4, filmNumber: 1 }, { media: film });
    expect(container.querySelector("video")).toBeInTheDocument();
    // Only the small line over the film, no heading of its own.
    expect(screen.getAllByRole("heading").map((heading) => heading.textContent)).toEqual(["Frågefilm 1"]);
    await act(async () => {});
  });

  it("shows a built type's question and how many teams have answered", () => {
    const shown = { type: "multipleChoice" as const, options: [{ text: "Sverige", imageId: null }] };
    renderView({ ...question, shown } as ScreenView, { answeredCount: 1 });
    expect(screen.getByText("Sverige")).toBeInTheDocument();
    expect(screen.getByText("1 av 2 lag har svarat")).toBeInTheDocument();
  });

  it("counts the teams that have pulled the brake during the trip", () => {
    renderView({ ...question, shown: { type: "paSparet" } } as ScreenView, { answeredCount: 1 });
    expect(screen.getByText("1 av 2 lag har bromsat")).toBeInTheDocument();
  });

  it("doesn't count answers to a question not yet answered in the app", () => {
    renderView(question, { answeredCount: 0 });
    expect(screen.queryByText(/lag har svarat/)).not.toBeInTheDocument();
  });

  it("reveals a built type's answer", () => {
    const revealed = { type: "multipleChoice" as const, options: [{ text: "Sverige", imageId: null }], correctIndex: 0 };
    renderView({ ...answer, revealed } as ScreenView);
    expect(screen.getByText("Sverige")).toBeInTheDocument();
  });

  it("draws no Christmas decorations on a quiz that isn't a Julquiz", () => {
    const { container } = renderView(question);
    expect(screen.queryByTestId("julquiz-decor")).not.toBeInTheDocument();
    expect(container.querySelector("[data-julquiz]")).toBeNull();
  });

  it.each<[ScreenView, number, boolean]>([
    [question, 2, false],
    [answer, 2, false],
    [{ kind: "roundIntro", roundNumber: 2, title: "Julmat" }, 2, false],
    [{ kind: "film", roundNumber: 4, filmNumber: 2 }, 0, false],
    [{ kind: "lobby" }, 0, true],
    [{ kind: "leaderboard", roundNumber: 1 }, 0, true],
  ])("dresses a Julquiz's %o screen: %i pine corners, a pine bed %s (D75)", (view, cornerCount, hasBed) => {
    const scores = [{ _id: "t1", name: "Röda", colour: "red", points: 3, rank: 1 }] as TeamScore[];
    const { container } = renderView(view, { isChristmas: true, scores });
    expect(screen.getByTestId("julquiz-decor")).toBeInTheDocument();
    expect(container.querySelector("[data-julquiz]")).not.toBeNull();
    expect(container.querySelectorAll('img[src="/julquiz/pine-corner.webp"]')).toHaveLength(cornerCount);
    expect(screen.queryByTestId("julquiz-pine-bed") !== null).toBe(hasBed);
  });

  it("puts a picture beside the options, half the width at full height (D80)", () => {
    const shown = { type: "multipleChoice" as const, options: [{ text: "Sverige", imageId: null }] };
    const { container } = renderView({ ...question, shown } as ScreenView, { media: image });
    const beside = container.querySelector("[data-beside]")!;
    expect(beside).not.toBeNull();
    expect(beside.querySelector("img")).toHaveAttribute("src", image.url);
    expect(beside).toHaveTextContent("Sverige");
  });

  it("leaves a picture the whole room for a question showing nothing of its own", () => {
    const { container } = renderView({ ...question, shown: { type: "number" } } as ScreenView, { media: image });
    expect(container.querySelector("[data-beside]")).toBeNull();
    expect(screen.getByRole("presentation")).toBeInTheDocument();
  });
});
