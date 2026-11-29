import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "../_generated/api";
import { setupConvexTest } from "../test.setup";

describe("readServerTime", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("gives the server's clock to anyone, writing nothing", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-05T19:30:00Z"));
    const t = setupConvexTest();
    expect(await t.mutation(api.games.serverTime.readServerTime, {})).toBe(Date.parse("2026-12-05T19:30:00Z"));
  });
});
