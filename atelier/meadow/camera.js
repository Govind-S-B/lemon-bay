import * as T from 'three';
import { down, pitch, world } from './land.js';

export const views = {
  map: [1.4, -1, 32], lake: [2.9, -36.4, 13], lilies: [-.85, -30.5, 2.84],
  edge: [-32, 8, 10.4], firs: [-37, 13, 6.75], woods: [-39, 4, 15.5],
  forest: [-34, 13, 6.5], track: [-31.5, -2, 7.5],
  shore: [-6.4, -32.4, 5.6], bank: [8.5, -48.8, 5.25],
  field: [-2, 34, 12.1], flowers: [2, 31, 3.5], bloom: [1.25, 30.5, 1.6],
  gold: [-20.4, 46.6, 3.5], east: [32, -4, 9], hill: [31.5, -3.75, 3.5],
  town: [.4, .4, 11.5], verge: [-7.5, 23.5, 3.5], wide: [0, 0, 37],
};

export function parseView(key) {
  if (Object.hasOwn(views, key)) return key;
  const parts = key.split(',');
  if (parts.length === 3 && parts.every(v => v.trim() && Number.isFinite(+v)) && +parts[2] > 0) return key;
  return 'map';
}

// Bound all four corners of the projected ground plane. The skirt provides
// room for the crowns and for the overscan used during a moving shot.
export function constrain([x, z, top], aspect) {
  const extent = aspect * Math.SQRT1_2 + .5 / down;
  const size = T.MathUtils.clamp(top, 1.28, Math.min(50, 79.75 / extent));
  const limit = Math.max(0, 79.75 - size * extent);
  return [T.MathUtils.clamp(x, -limit, limit), T.MathUtils.clamp(z, -limit, limit), size];
}

export function shot(key, aspect) {
  const frame = views[key] || key.split(',').map(Number);
  if (key !== 'map') return constrain(frame, aspect);
  // In portrait leave the town near the middle with water visible above
  // its right shoulder. A change of aspect never changes the viewing angle.
  const narrow = T.MathUtils.clamp((1.12 - aspect) * 1.45, 0, 1);
  return constrain([frame[0] + narrow * 2.65, frame[1] - narrow * 2.65,
    Math.max(frame[2], Math.min(43, 46.8 / aspect))], aspect);
}

export function lens() {
  const camera = new T.OrthographicCamera(-32, 32, 24, -24, .1, 260);
  const aim = new T.Vector3();
  const flank = Math.cos(pitch) * Math.SQRT1_2;
  const offset = new T.Vector3(flank, Math.sin(pitch), flank).multiplyScalar(130);
  function set(frame, aspect) {
    const [x, z, size] = constrain(frame, aspect);
    aim.set(x, 0, z);
    camera.top = size;
    camera.bottom = -size;
    camera.right = size * aspect;
    camera.left = -camera.right;
    camera.position.copy(aim).add(offset);
    camera.lookAt(aim);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  return { camera, set };
}

// Hold the ground point beneath the old cursor (or pinch centre) under the
// new one. Using the clamped span prevents drift when the zoom hits a stop.
export function reframe(frame, width, height, before, after, scale) {
  const aspect = width / height;
  const [x, z, top] = frame, size = constrain([x, z, top * scale], aspect)[2];
  const shift = (a, b, mid) => 2 * ((a - mid) * top - (b - mid) * size) / height;
  const [dx, dz] = world(shift(before.x, after.x, width / 2), shift(before.y, after.y, height / 2));
  return constrain([x + dx, z + dz, size], aspect);
}

export function travel(a,b,t) {
  if (t >= 1) return b;
  // Rise out of a detail shot before travelling the length of the meadow.
  // A straight zoom towards a nearby subject keeps the point of interest still.
  const distance = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const f = t*t*(3 - 2*t);
  const arc = Math.max(0, .41 * distance - .8 * Math.max(a[2], b[2]));
  return [a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1]),
    a[2] + f * (b[2] - a[2]) + arc * 4 * f * (1-f)];
}
