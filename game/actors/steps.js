import { smooth } from '../../scenery/core.js';
export const pulse = (t, a, b, c, d) => smooth(a, b, t) * (1 - smooth(c, d, t));
export const turn = (a, b, f) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * f;
export function ramp(t, duration) {
  // A brief start and stop with constant speed over the middle of each lane.
  const t0 = Math.max(0, Math.min(duration, t));
  const k = Math.min(0.31, 0.271 * duration);
  const s = Math.min(t0, duration - t0);
  const u = (s < k ? (s * s) / (2 * k) : s - 0.5 * k) / (duration - k);
  return { distance: t0 < duration * 0.5 ? u : 1 - u, speed: Math.min(1, s / k) };
}
