import * as T from 'three';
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

// Bound all four corners of the projected ground plane. The skirt provides
// room for the crowns and for the overscan used during a moving shot.
export function constrain([x, z, top], aspect) {
  const extent = aspect * Math.SQRT1_2 + 0.5 / down;
  const size = T.MathUtils.clamp(top, 1.28, Math.min(62, 79.75 / extent));
  const limit = Math.max(0, 79.75 - size * extent);
  return [T.MathUtils.clamp(x, -limit, limit), T.MathUtils.clamp(z, -limit, limit), size];
}

export function shot(key, aspect) {
  const frame = views[key];
  if (key === 'map') {
    // Keep the lower meadow above the toolbar as the window widens.
    // Move along the view axis so the village stays centred horizontally.
    const portrait = T.MathUtils.clamp((1.1 - aspect) / 0.39, 0, 1);
    const narrow = T.MathUtils.clamp((0.71 - aspect) / 0.25, 0, 1);
    // On ultrawide screens the controls sit off to the right, freeing
    // up the full height for the top and bottom points of the village.
    const wide = T.MathUtils.clamp(Math.min((aspect - 0.84) / 0.48, (2.65 - aspect) / 0.35), 0, 1);
    const offset = 2.3 * portrait + 3.1 * wide;
    const span = frame[2] + 17.5 * portrait + 7.2 * narrow + 2 * wide;
    const limit = (79.75 - 3.1 * wide) / (aspect * Math.SQRT1_2 + 0.5 / down);
    return constrain([offset, offset, Math.min(span, limit)], aspect);
  }
  if (key === 'field') {
    const portrait = T.MathUtils.clamp((1.4 - aspect) / 0.7, 0, 1);
    return constrain([frame[0] + portrait, frame[1] + 2.3 * portrait, frame[2] + 3.4 * portrait], aspect);
  }
  if (key === 'ridge')
    return constrain([frame[0], frame[1], Math.max(frame[2], Math.min(18, 10.5 / aspect))], aspect);
  if (['trail', 'stop', 'forest', 'grove'].includes(key))
    return constrain([frame[0], frame[1], frame[2] * Math.max(1, 1 / aspect)], aspect);
  return constrain(frame, aspect);
}
