import { entries, exits, returns } from './score.js';
import { routes, quiet, preferred } from './music.js';

// -1 opens a new passage at a written cadence. -2 is the softer return after Rush Hour.
// Written successors always win. The history only decides between alternatives.
export function director(random) {
  const recent = [],
    lastTurn = [];
  let remaining = 18;
  return (from, busy) => {
    if (from >= 0) {
      recent.unshift(from);
      recent.length = 32;
      if (--remaining <= 0 && exits.includes(from)) return -1;
    } else remaining = (16 + 7 * random()) | 0;
    const options = from === -2 ? returns : from < 0 ? recent.length ? entries : [0] : routes[from];
    let high = -1,
      best;
    for (const i of options) {
      const age = recent.indexOf(i);
      // The same theme can return with a new answer. Demote its previous
      // turn, then favour older material and contrast with two cues back.
      // A small preference can tip a close choice while keeping every
      // written path available and giving unfamiliar material priority.
      const weight =
        random() + (preferred[from] === i ? 0.32 : 0) +
        (lastTurn[from] === i ? 0 : age < 0 ? 33 : age) +
        (quiet.includes(i) ? (busy ? 3 : quiet.includes(recent[2]) ? -0.7 : 0.42) : 0);
      if (weight > high) {
        high = weight;
        best = i;
      }
    }
    lastTurn[from] = best;
    return best;
  };
}
