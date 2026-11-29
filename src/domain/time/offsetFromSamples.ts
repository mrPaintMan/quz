// One reading of the server's clock, with this device's clock when it was asked and answered.
export type ClockSample = { sentAt: number; serverTime: number; receivedAt: number };

// How far the server's clock is ahead of this device's, from the reading with the shortest round
// trip: the server read its clock somewhere in that trip, taken as its middle (D76). null without
// any.
export function offsetFromSamples(samples: ClockSample[]): number | null {
  if (samples.length === 0) return null;
  const quickest = samples.reduce((best, sample) => (sample.receivedAt - sample.sentAt < best.receivedAt - best.sentAt ? sample : best));
  return Math.round(quickest.serverTime - (quickest.sentAt + quickest.receivedAt) / 2);
}
