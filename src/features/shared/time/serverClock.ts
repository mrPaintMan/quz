// How far this device's clock is off the server's, measured by ServerClockSync (D76). One per
// device, as there is one clock; kept here rather than in React state so plain functions such as
// a countdown's tick can read it. Until the first measurement it is 0: the device trusts itself.
let offsetMs = 0;
// Counts changes big enough to be seen, for screens that place something once, such as a film,
// and must place it again.
let noticeableChanges = 0;
const listeners = new Set<() => void>();

// A change smaller than this is left unannounced, so a film isn't nudged every ten minutes.
const NOTICEABLE_MS = 1_000;

// The time on the server's clock: what countdowns and films stored by the server are counted on,
// so every screen agrees whatever its own clock says.
export function serverNow(): number {
  return Date.now() + offsetMs;
}

export function setServerClockOffset(ms: number): void {
  const isNoticeable = Math.abs(ms - offsetMs) >= NOTICEABLE_MS;
  offsetMs = ms;
  if (!isNoticeable) return;
  noticeableChanges += 1;
  listeners.forEach((listener) => listener());
}

// For useSyncExternalStore: a number that changes when the clock moves noticeably.
export function subscribeToServerClock(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function serverClockChanges(): number {
  return noticeableChanges;
}
