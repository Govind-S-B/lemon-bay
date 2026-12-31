// [elapsed seconds, cue, paid win]. Rush starts at 7 and ends at 8.
const hits = Array.from({ length: 31 }, (_, i) => [+(i * 0.602 + 0.28).toFixed(3), i === 8 ? 6 : 5]);
export const round = [[0, 7], ...hits, [19.3, 8, 1]];
const rushAt = (t) => round.map(([at, ...args]) => [at + t, ...args]);
export const scenes = [
  ['Village walk', 'An occasional flute passage, then time to look around.', 'forest', []],
  [
    'First stand',
    'Build the stand, bank its first coins and invest.',
    'first-stand',
    [
      [1, 1],
      [4.7, 0],
      [7.1, 0],
      [11.3, 2],
      [16.4, 0],
    ],
  ],
  [
    'Busy town',
    'A row of tills, a new stand and a Legendary landing.',
    'plaza',
    [
      [0.8, 0],
      [1, 0],
      [1.17, 0],
      [1.36, 0],
      [1.54, 0],
      [6, 1],
      [8.2, 3],
      [8.24, 0],
      [11, 0],
      [11.15, 0],
      [11.29, 0],
      [15, 4],
    ],
  ],
  ['Rush Hour', 'Hear the coach park, play a round and return to the grass.', 'coach', [[1.4, 4], ...rushAt(5.3)]],
  [
    'Practice',
    'A missed goal, then another try. Practice pays no coins.',
    'game-press',
    [[1, 7], [2, 5], [2.7, 6], [3.4, 5], [5, 8], [10, 7], ...hits.map(([at, ...a]) => [at + 10, ...a]), [29.3, 8]],
  ],
  [
    'Long walk',
    'A walk through the village with a visit from the coach.',
    'lane',
    [
      [3, 1],
      [10, 0],
      [15, 0],
      [21, 2],
      [27, 0],
      [27.2, 0],
      [43, 4],
      ...rushAt(49),
      [86, 0],
      [117, 1],
      [133, 2],
      [159, 0],
    ],
  ],
];
export function seeded(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
export const names = ['Collect', 'Build', 'Upgrade', 'Legendary', 'Coach', 'Match', 'Miss'];

// Fixed listening walks cover the graph without the village's long quiet intervals.
export const walks = [
  [1, 2, 7, 8, 18, 19, 20, 21, 22],
  [9, 10, 11, 12, 16, 17, 23, 24, 5, 6],
  [13, 14, 15, 24, 25, 26, 16, 17, 1, 2, 3, 4],
].map((ids) => ids.map((id) => id - 1));
