import { meadow as silk } from './zephyr.js';
import { panicles } from './oats.js';
import { meadow as billows, drift } from './tussocks.js';

export { surface } from './zephyr.js';

// Draw the solid grain first, then soft edges over it. The fine grass
// parts beneath the taller clumps instead of poking through their ridges.
export function meadow(context) {
  const seed = panicles(context, { collar: true });
  const grass = silk(context, { drift });
  const crowns = billows(context, { accent: true });
  return {
    update(zoom, time) {
      seed.update(zoom, time);
      grass.update(zoom, time);
      crowns.update(zoom, time);
    },
  };
}
