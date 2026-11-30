import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ANSWER_GRACE_MS } from "@/domain/answers/isTimeOut";
import { setServerClockOffset } from "@/features/shared/time/serverClock";
import { useIsTimeOut } from "./useIsTimeOut";

describe("useIsTimeOut", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(100_000);
  });

  afterEach(() => {
    vi.useRealTimers();
    setServerClockOffset(0);
  });

  it("turns true once the zero and the grace after it have passed", () => {
    const { result } = renderHook(() => useIsTimeOut({ kind: "running", endsAt: 101_000 }));
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(1_000 + ANSWER_GRACE_MS - 200));
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(400));
    expect(result.current).toBe(true);
  });

  it("is true for a timer paused with nothing left, which no lock follows", () => {
    const { result } = renderHook(() => useIsTimeOut({ kind: "paused", remainingMs: 0 }));
    expect(result.current).toBe(true);
  });

  it("counts on the server's time, not this phone's clock (D76)", () => {
    // This phone's clock is 10 s fast: the server is still well before its zero.
    setServerClockOffset(-10_000);
    const { result } = renderHook(() => useIsTimeOut({ kind: "running", endsAt: 95_000 }));
    expect(result.current).toBe(false);
  });

  it("is false without a timer", () => {
    const { result } = renderHook(() => useIsTimeOut(null));
    expect(result.current).toBe(false);
  });
});
