// These tables are frozen at build time. Titles and notation stay in source.
import { phrases, parse } from './score.js';
export const lines = phrases.map((p) => parse(p[3]).flat());
export const routes = phrases.map((p) => p[2]);
export const quiet = phrases.flatMap((p, i) => (['Quiet', 'Rest', 'Bridge'].includes(p[1]) ? [i] : []));

// Focus favours one written continuation at eight junctions. All other
// junctions are neutral. The packer stores these IDs as a sparse array.
export const preferred = {
  3: 15,  // Out of sight → Shadow
  5: 6,   // Over the stile → In the lee
  7: 17,  // A little further → Sunlit
  14: 23, // At the gate → Lingering
  15: 16, // Shadow → Glimpse
  16: 0,  // Glimpse → Meadow
  21: 0,  // Crossing → Meadow
  23: 24, // Lingering → Once more
};
