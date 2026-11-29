import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { serverNow, setServerClockOffset } from "./serverClock";
import { ServerClockSync } from "./ServerClockSync";

const readServerTime = vi.fn();
vi.mock("convex/react", () => ({ useMutation: () => readServerTime }));

// Lets the readings, each a promise, finish.
const settle = () => act(async () => {});

describe("ServerClockSync", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(100_000);
    readServerTime.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
    setServerClockOffset(0);
  });

  it("measures how far this device's clock is off the server's when it loads", async () => {
    // The server is 30 s behind this device, as on a laptop whose clock runs fast.
    readServerTime.mockImplementation(async () => Date.now() - 30_000);
    render(<ServerClockSync />);
    await settle();
    expect(readServerTime).toHaveBeenCalledTimes(3);
    expect(serverNow()).toBe(70_000);
  });

  it("measures again every ten minutes", async () => {
    readServerTime.mockImplementation(async () => Date.now());
    render(<ServerClockSync />);
    await settle();
    readServerTime.mockImplementation(async () => Date.now() + 5_000);
    await act(async () => vi.advanceTimersByTime(10 * 60_000));
    expect(readServerTime).toHaveBeenCalledTimes(6);
    expect(serverNow() - Date.now()).toBe(5_000);
  });

  it("keeps the last measurement when the server can't be reached", async () => {
    setServerClockOffset(-2_000);
    readServerTime.mockRejectedValue(new Error("offline"));
    render(<ServerClockSync />);
    await settle();
    expect(serverNow()).toBe(98_000);
  });

  it("waits for a measurement still under way, as on a phone that was offline, before the next", async () => {
    readServerTime.mockImplementation(() => new Promise<number>(() => {}));
    render(<ServerClockSync />);
    await act(async () => vi.advanceTimersByTime(30 * 60_000));
    expect(readServerTime).toHaveBeenCalledTimes(1);
  });

  it("drops a measurement that finishes after the page is gone, and stops measuring", async () => {
    let answer: (time: number) => void = () => {};
    readServerTime.mockImplementation(() => new Promise<number>((resolve) => (answer = resolve)));
    const { unmount } = render(<ServerClockSync />);
    unmount();
    answer(0);
    await settle();
    await act(async () => vi.advanceTimersByTime(10 * 60_000));
    expect(serverNow()).toBe(Date.now());
    expect(readServerTime).toHaveBeenCalledTimes(1);
  });
});
