import { afterEach, describe, expect, it, vi } from "vitest";
import { offsetFromSamples, serverNow, setServerClockOffset } from "./serverClock";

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

describe("offsetFromSamples", () => {
  it("takes the server's reading as the middle of the round trip", () => {
    // Asked at 1 000 and answered at 1 200 on this device, the server read 31 100: 30 s ahead.
    expect(offsetFromSamples([{ sentAt: 1_000, serverTime: 31_100, receivedAt: 1_200 }])).toBe(30_000);
  });

  it("trusts the quickest round trip, the one least held up on the way", () => {
    const slow = { sentAt: 0, serverTime: 5_000, receivedAt: 4_000 };
    const quick = { sentAt: 10_000, serverTime: 10_050, receivedAt: 10_100 };
    expect(offsetFromSamples([slow, quick])).toBe(0);
  });

  it("has nothing to say without a reading", () => {
    expect(offsetFromSamples([])).toBeNull();
  });
});
