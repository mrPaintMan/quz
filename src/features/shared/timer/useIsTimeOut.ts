"use client";

import { useSyncExternalStore } from "react";
import type { Timer } from "@convex/games/timer";
import { isTimeOut } from "@/domain/answers/isTimeOut";
import { serverNow } from "@/features/shared/time/serverClock";

const TICK_MS = 200;

function subscribeToTicks(onTick: () => void) {
  const interval = setInterval(onTick, TICK_MS);
  return () => clearInterval(interval);
}

const noSubscription = () => () => {};

// Whether the server takes answers no more for the time: past its zero and the grace after it, or
// paused with nothing left. Counted on the server's time (D76), so the phone closes when the
// server would refuse, also when the lock that follows comes late or, for a paused timer, not at
// all (D81). False without a timer and while rendering on the server.
export function useIsTimeOut(timer: Timer | null): boolean {
  return useSyncExternalStore(
    timer?.kind === "running" ? subscribeToTicks : noSubscription,
    () => timer !== null && isTimeOut(timer, serverNow()),
    () => false,
  );
}
