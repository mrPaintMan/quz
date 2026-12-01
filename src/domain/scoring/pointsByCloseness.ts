// The points for the closest places, as a new Närmast vinner starts them; a new array each time,
// so no question shares it with another.
export const defaultRankPoints = () => [3, 2, 1];

// Places by closeness, shared by equally close answers like the leaderboard (1, 1, 3), each place
// scoring its points; an answer past the last place scoring, or without a distance, scores nothing
// and takes no place. Distances within `tolerance` of each other count as equally close, each
// pair on its own (so 0, 0.4 and 0.8 with 0.5 place 1, 1, 2), which the tolerances in use, a
// billionth of a number's size and half a metre on a map, make no team ever meet. Gissa
// siffran's Närmast vinner and Kartnål score this way (D85).
export function pointsByCloseness(distances: (number | null)[], pointsByRank: (number | null)[], tolerance: number): number[] {
  return distances.map((distance) => {
    if (distance === null) return 0;
    const closer = distances.filter((other) => other !== null && other < distance - tolerance).length;
    return pointsByRank[closer] ?? 0;
  });
}
