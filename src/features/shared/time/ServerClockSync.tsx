"use client";

import { useMutation } from "convex/react";
import { useEffect } from "react";
import { api } from "@convex/_generated/api";
import { type ClockSample, offsetFromSamples } from "@/domain/time/offsetFromSamples";
import { setServerClockOffset } from "./serverClock";

// A few readings each time, as the first can wait for the connection; clocks drift slowly, so a
// fresh measurement now and then is enough for a whole evening.
const READINGS = 3;
const RESYNC_MS = 10 * 60_000;

// Measures how far this device's clock is off the server's, on load and every ten minutes, so
// countdowns agree on every screen whatever their clocks say (D76). Draws nothing. A failed
// measurement keeps the last one, and a tick while one is still under way, such as on a phone that
// was offline, waits for the next.
export function ServerClockSync() {
  const readServerTime = useMutation(api.games.serverTime.readServerTime);
  useEffect(() => {
    let cancelled = false;
    let isMeasuring = false;
    const measure = async () => {
      const samples: ClockSample[] = [];
      for (let reading = 0; reading < READINGS; reading++) {
        if (cancelled) return;
        const sentAt = Date.now();
        const serverTime = await readServerTime({});
        samples.push({ sentAt, serverTime, receivedAt: Date.now() });
      }
      const offset = offsetFromSamples(samples);
      if (!cancelled && offset !== null) setServerClockOffset(offset);
    };
    const measureQuietly = () => {
      if (isMeasuring) return;
      isMeasuring = true;
      measure()
        .catch(() => undefined)
        .finally(() => (isMeasuring = false));
    };
    measureQuietly();
    const interval = setInterval(measureQuietly, RESYNC_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [readServerTime]);
  return null;
}
