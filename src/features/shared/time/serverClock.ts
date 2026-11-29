// The server's time on this device (D76). Countdowns and film positions are stored as moments on
// the server's clock, and a device's own clock can be far off (a laptop was half a minute fast on
// the family's test night), so every screen counts on the server's time: this device's clock plus
// how far it is off, measured by ServerClockSync. Until the first measurement it trusts its own.
let offsetMs = 0;

export function serverNow(): number {
  return Date.now() + offsetMs;
}

export function setServerClockOffset(ms: number): void {
  offsetMs = ms;
}

// One reading of the server's clock, with this device's clock when it was asked and answered.
export type ClockSample = { sentAt: number; serverTime: number; receivedAt: number };

// How far the server's clock is ahead of this device's, from the reading with the shortest round
// trip: the server read its clock somewhere in that trip, taken as its middle. null without any.
export function offsetFromSamples(samples: ClockSample[]): number | null {
  if (samples.length === 0) return null;
  const quickest = samples.reduce((best, sample) => (sample.receivedAt - sample.sentAt < best.receivedAt - best.sentAt ? sample : best));
  return Math.round(quickest.serverTime - (quickest.sentAt + quickest.receivedAt) / 2);
}
