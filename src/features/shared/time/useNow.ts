"use client";

import { useEffect, useState } from "react";
import { serverNow } from "./serverClock";

// The current time on the server's clock (D76), refreshed every intervalMs, for texts like "Sparat
// för 2 min sedan" and a film's place on the hosts' and phones' screens.
export function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => serverNow());
  useEffect(() => {
    const timer = setInterval(() => setNow(serverNow()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}
