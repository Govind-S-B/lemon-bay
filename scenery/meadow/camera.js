import { clamp } from '../noise.js';
import { down } from './land.js';

export const views = {
  map: [0, 0, 36.5],
  ridge: [-2.2, -34.6, 10.2],
  edge: [-32, 8, 10.4],
  firs: [-37, 13, 6.75],
  field: [-1.2, 35.2, 12.1],
  flowers: [2, 31, 3.5],
  bloom: [1.25, 30.5, 1.6],
  gold: [-20.4, 46.6, 3.5],
  hill: [31.5, -3.75, 3.5],
  trail: [-31.5, -2, 7.5],
  stop: [-27.9, -4.7, 7.35],
  forest: [-34, 13, 5.75],
  grove: [35, 3, 11.8],
  thicket: [38.61, -8.89, 3.5],
  verge: [-23.7, 6.3, 3.5],
  leaves: [29, 5, 3.5],
  path: [-27.55, -1.5, 3.5],
  trailhead: [-32.33, -2.75, 3.5],
  treeline: [26.63, 4.75, 3.5],
};

// Leave room at the projected corners for crowns and moving-camera overscan.
const extent = (aspect) => aspect * Math.SQRT1_2 + 0.5 / down;
export function constrain([x, z, top], aspect) {
  const span = extent(aspect);
  const size = Math.max(1.28, Math.min(top, 62, 79.75 / span));
  const limit = Math.max(0, 79.75 - size * span);
  return [clamp(x, -limit, limit), clamp(z, -limit, limit), size];
}

export function shot(key, aspect) {
  let [x, z, span] = views[key];
  if (key === 'map') {
    // Shift along the view axis to clear the toolbar, except on ultrawide screens.
    const portrait = clamp((1.1 - aspect) / 0.39);
    const narrow = clamp((0.71 - aspect) / 0.25);
    const wide = clamp(Math.min((aspect - 0.84) / 0.48, (2.65 - aspect) / 0.35));
    x = z = 2.3 * portrait + 3.1 * wide;
    span = Math.min(span + 17.5 * portrait + 7.2 * narrow + 2 * wide, (79.75 - 3.1 * wide) / extent(aspect));
  } else if (key === 'field') {
    const portrait = clamp((1.4 - aspect) / 0.7);
    x += portrait;
    z += 2.3 * portrait;
    span += 3.4 * portrait;
  } else if (key === 'ridge') span = Math.max(span, Math.min(18, 10.5 / aspect));
  else if (['trail', 'stop', 'forest', 'grove'].includes(key)) span *= Math.max(1, 1 / aspect);
  return constrain([x, z, span], aspect);
}
