import { smooth } from '../rendering/meshes.js';
import { walkPath } from './routes.js';
export { grasp } from '../buildings/carry.js';

export const arc = (t) => Math.sin(Math.PI * t);
export const pulse = (t, a, b, c, d) => (t <= a || t >= d ? 0 : smooth(a, b, t) * (1 - smooth(c, d, t)));
export const turn = (a, b, f) => (f === 0 ? a : a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * f);
const before = { distance: 0, speed: 0 },
  after = { distance: 1, speed: 0 };
export function ramp(t, duration) {
  // A brief start and stop with constant speed over the middle of each lane.
  if (t <= 0) return before;
  if (t >= duration) return after;
  const k = Math.min(0.31, 0.271 * duration);
  const s = Math.min(t, duration - t);
  const u = (s < k ? (s * s) / (2 * k) : s - 0.5 * k) / (duration - k);
  return { distance: t < duration * 0.5 ? u : 1 - u, speed: Math.min(1, s / k) };
}

// Both ends are stationary for most of a shift. Cache their poses
// without changing the mutable samples used by street walkers.
export function workPath(points) {
  const { length, sample } = walkPath(points);
  const start = sample(0), end = sample(length);
  return { length, sample: (at) => at === 0 ? start : at === length ? end : sample(at) };
}

// Face the two stations as each leg begins and ends. The turn windows
// are measured from departure and arrival, in seconds.
export function roundTrip(path, duration, lead, leave, enter, settle) {
  const line = Array.isArray(path) ? workPath(path) : path;
  return (t, back, start, end, pointOnly) => {
    const { distance: fraction, speed } = ramp(t, duration);
    const progress = back ? 1 - fraction : fraction;
    const at = progress * line.length;
    if (pointOnly) return line.pointAt(at);
    const p = line.sample(at);
    const depart = smooth(-lead, leave, t);
    const arrive = smooth(duration - enter, duration + settle, t);
    const heading = turn(back ? end : start, p.yaw + (back ? Math.PI : 0), depart);
    return {
      x: p.x, z: p.z, height: p.height, speed, progress, fraction, distance: fraction * line.length,
      yaw: turn(heading, back ? start : end, arrive),
      pivot: arc(depart) + arc(arrive),
    };
  };
}

// Resolve the worker's joints and the shop's props once per hire.
export function station(root, shop, ...props) {
  return [root.getObjectByName('Look'), ...props.map((name) => shop.getObjectByName(name))];
}
