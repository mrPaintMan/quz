import { afterEach, describe, expect, it, vi } from "vitest";
import { serverClockChanges, serverNow, setServerClockOffset, subscribeToServerClock } from "./serverClock";

describe("serverNow", () => {
  afterEach(() => {
    vi.useRealTimers();
    setServerClockOffset(0);
  });

  it("is this device's clock until measured, then corrected by how far it is off", () => {
    vi.useFakeTimers();
    vi.setSystemTime(100_000);
    expect(serverNow()).toBe(100_000);
    setServerClockOffset(-30_000);
    expect(serverNow()).toBe(70_000);
  });
});

describe("subscribeToServerClock", () => {
  afterEach(() => setServerClockOffset(0));

  it("announces a change big enough to see, not a small adjustment", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeToServerClock(listener);
    const before = serverClockChanges();
    setServerClockOffset(400);
    expect(listener).not.toHaveBeenCalled();
    setServerClockOffset(-30_000);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(serverClockChanges()).toBe(before + 1);
    unsubscribe();
    setServerClockOffset(0);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
