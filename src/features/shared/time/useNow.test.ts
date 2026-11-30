import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setServerClockOffset } from "./serverClock";
import { useNow } from "./useNow";

describe("useNow", () => {
  afterEach(() => {
    vi.useRealTimers();
    setServerClockOffset(0);
  });

  it("is the time on the server's clock, whatever this device's says (D76)", () => {
    vi.useFakeTimers({ now: 100_000 });
    setServerClockOffset(-30_000);
    const { result } = renderHook(() => useNow(10_000));
    expect(result.current).toBe(70_000);
  });

  it("refreshes the time on each interval", () => {
    vi.useFakeTimers({ now: 1_000 });
    const { result } = renderHook(() => useNow(10_000));
    expect(result.current).toBe(1_000);
    act(() => vi.advanceTimersByTime(10_000));
    expect(result.current).toBe(11_000);
  });
});
