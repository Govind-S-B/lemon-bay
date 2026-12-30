import * as T from 'three';
import { down, pitch, world } from './land.js';

export const views = {
  map: [0.5, -0.5, 36.5],
  lake: [-3.67, -37.93, 13],
  ridge: [-2.2, -34.6, 10.2],
  cove: [0, -33.74, 3.25],
  edge: [-32, 8, 10.4],
  firs: [-37, 13, 6.75],
  woods: [-39, 4, 15.5],
  forest: [-34, 13, 6.5],
  track: [-31.5, -2, 7.5],
  shore: [-6.4, -32.4, 5.6],
  bank: [2.4, -44.4, 5.25],
  field: [-2, 34, 12.1],
  flowers: [2, 31, 3.5],
  bloom: [1.25, 30.5, 1.6],
  gold: [-20.4, 46.6, 3.5],
  east: [32, -4, 9],
  hill: [31.5, -3.75, 3.5],
  town: [0.4, 0.4, 11.5],
  verge: [-7.5, 23.5, 3.5],
  wide: [0, 0, 42],
};

export function parseView(key) {
  if (Object.hasOwn(views, key)) return key;
  const parts = key.split(',');
  if (parts.length === 3 && parts.every((v) => v.trim() && Number.isFinite(+v)) && +parts[2] > 0) return key;
  return 'map';
}

// Bound all four corners of the projected ground plane. The skirt provides
// room for the crowns and for the overscan used during a moving shot.
export function constrain([x, z, top], aspect) {
  const extent = aspect * Math.SQRT1_2 + 0.5 / down;
  const size = T.MathUtils.clamp(top, 1.28, Math.min(62, 79.75 / extent));
  const limit = Math.max(0, 79.75 - size * extent);
  return [T.MathUtils.clamp(x, -limit, limit), T.MathUtils.clamp(z, -limit, limit), size];
}

export function shot(key, aspect, style) {
  const frame = views[key] || key.split(',').map(Number);
  if (key === 'map' && style === 'glade') {
    // Keep the lower meadow above the toolbar as the window widens.
    // Move along the view axis so the village stays centred horizontally.
    const portrait = T.MathUtils.clamp((1.1 - aspect) / 0.39, 0, 1);
    const narrow = T.MathUtils.clamp((0.71 - aspect) / 0.25, 0, 1);
    // On ultrawide screens the controls sit off to the right, freeing
    // up the full height for the top and bottom points of the village.
    const wide = T.MathUtils.clamp(Math.min((aspect - 0.84) / 0.48, (2.65 - aspect) / 0.35), 0, 1);
    const offset = 2.3 * portrait + 3.1 * wide;
    const span = 36.5 + 17.5 * portrait + 7.2 * narrow + 2 * wide;
    const limit = (79.75 - 3.1 * wide) / (aspect * Math.SQRT1_2 + 0.5 / down);
    return constrain([offset, offset, Math.min(span, limit)], aspect);
  }
  if (key === 'field' && style === 'glade') {
    const portrait = T.MathUtils.clamp((1.4 - aspect) / 0.7, 0, 1);
    return constrain([-1.2 + portrait, 35.2 + 2.3 * portrait, 12.1 + 3.4 * portrait], aspect);
  }
  if (key === 'ridge')
    return constrain([frame[0], frame[1], Math.max(frame[2], Math.min(18, 10.5 / aspect))], aspect);
  if (key === 'lake') {
    const portrait = T.MathUtils.clamp((0.9 - aspect) / 0.44, 0, 1);
    const size = T.MathUtils.clamp((21.25 - 4.34 * portrait) / aspect, 12.35, 41);
    // At the back of the map, slide forward along the camera axis so
    // both ends of the lake still fit between the sides of a tall screen.
    const [x, z] = [frame[0] - 1.35 * portrait, frame[1] + 1.35 * portrait];
    const slide = constrain([x, z, size], aspect)[1] - z;
    return constrain([x + slide, z + slide, size], aspect);
  }
  if (key === 'cove')
    return constrain([frame[0], frame[1], Math.max(frame[2], Math.min(5.5, 2.88 / aspect))], aspect);
  if (key !== 'map') return constrain(frame, aspect);
  // In portrait leave the town near the middle with water visible above
  // its right shoulder. A change of aspect never changes the viewing angle.
  const narrow = T.MathUtils.clamp((0.96 - aspect) * 4, 0, 1);
  if (aspect < 0.7) {
    const span = Math.min(55.7, 51.9 + 20 * (0.7 - aspect));
    const u = T.MathUtils.clamp(38.32 - span * aspect, 3.63, 12.6);
    const [x, z] = world(u, Math.min(1.68, 14 * (aspect - 0.46)));
    return constrain([x, z, span], aspect);
  }
  return constrain(
    [frame[0] + narrow * 3.65, frame[1] - narrow * 0.48, Math.max(frame[2], Math.min(51.9, 41.5 / aspect))],
    aspect,
  );
}

export function lens() {
  const camera = new T.OrthographicCamera(-32, 32, 24, -24, 0.1, 260);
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
  const [x, z, top] = frame,
    size = constrain([x, z, top * scale], aspect)[2];
  const shift = (a, b, mid) => (2 * ((a - mid) * top - (b - mid) * size)) / height;
  const [dx, dz] = world(shift(before.x, after.x, width / 2), shift(before.y, after.y, height / 2));
  return constrain([x + dx, z + dz, size], aspect);
}

export function travel(a, b, t) {
  if (t >= 1) return b;
  // Rise out of a detail shot before travelling the length of the meadow.
  // A straight zoom towards a nearby subject keeps the point of interest still.
  const distance = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const f = t * t * (3 - 2 * t);
  const arc = Math.max(0, 0.41 * distance - 0.8 * Math.max(a[2], b[2]));
  return [
    a[0] + f * (b[0] - a[0]),
    a[1] + f * (b[1] - a[1]),
    a[2] + f * (b[2] - a[2]) + arc * 4 * f * (1 - f),
  ];
}
