import { entries, exits, returns } from './score.js';
import { routes, quiet } from './music.js';

// Pick whole gestures. Recency applies to choices, never to a mandatory answer.
// Negative IDs identify silence (-1) and a return from the arcade (-2).
export function director(random) {
  const recent = [];
  let remaining = 7;
  return (from, busy = false) => {
    if (from >= 0) {
      recent.unshift(from);
      recent.length = 6;
      if (--remaining <= 0 && exits.includes(from)) return -1;
    } else remaining = 4 + Math.floor(10 * random());
    const options = from === -2 ? returns : from < 0 ? entries : routes[from];
    // Give quieter continuations priority when effects are busy.
    let high = -1,
      best;
    for (const i of options) {
      const age = recent.indexOf(i);
      const weight = random() + (age < 0 ? 8 : age) + (busy && quiet.includes(i) ? 1 : 0);
      if (weight > high) {
        high = weight;
        best = i;
      }
    }
    return best;
  };
}
