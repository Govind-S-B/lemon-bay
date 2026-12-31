import { whistle } from './whistle.js';
const S = Math.sin,
  E = Math.exp,
  M = Math.min,
  R = 12000;
// Unchanged Rush Hour performance. Pitch and amplitude are stored in separate byte planes.
export function dash(ctx) {
  const r = 12000,
    N = r * 24,
    rushBuffer = ctx.createBuffer(1, N, r),
    y = rushBuffer.getChannelData(0);
  // Within this arrangement each pitch/gain pair identifies one articulation.
  // Retain double precision until mixing, then release the cache after the first render.
  const memo = {};
  function note(t, p, l, v, decay) {
    const key = p * 1000 + v,
      data = (memo[key] ||= []);
    const f = (6.283 * 440 * 2 ** ((p - 69) / 12)) / R;
    if (!data.length)
      for (let i = 0; i < R * l; i++) {
        const a = i / R,
          x = i * f + 0.12 * S(a * 35) + 1.5 * (1 - E(-77 * a)),
          s = S(x);
        data[i] =
          v *
          M(1, a / 0.005, (l - a) / 0.06) *
          E(-decay * a) *
          (s + 0.23 * S(2 * x) + E(-31 * a) * (0.54 * S(3 * x) + 0.45 * S(5.04 * x)));
      }
    for (let i = 0; i < data.length; i++) y[(t + i) % N] += data[i];
  }
  for (let i = 0; i < 12; i++) {
    const j = i % 4,
      t = 12 * i,
      b = [50, 55, 47, 45][j];
    for (let k = 0; k < 12; k += 3) {
      note((t + k) * 2000, 42, 0.26, k % 6 ? 0.038 : 0.061, 11);
      note((t + k) * 2000, b + (k % 6 ? 7 : 0), 0.5, k % 6 ? 0.039 : 0.064, 5);
      let d = 0;
      for (let p of [
        [62, 66, 69],
        [62, 67, 71],
        [62, 66, 71],
        [61, 64, 69],
      ][j])
        note((t + k) * 2000 + 3440 + (d += 104), p, 0.25, 0.026, 7);
      note((t + k) * 2000 + 3300, 84, 0.06, 0.019, 60);
      if (k % 6) note((t + k + 1) * 2000, 55, 0.11, 0.044, 23);
    }
  }
  let phase = 0,
    f = 0,
    v = 0,
    p;
  for (let i = 0; i < N; i++) {
    const a = Math.floor(i / 600);
    if (i % 600 === 0) p = 0.23038 * 2 ** (whistle[a] / 12 + 1);
    f += (p - f) * (v < 0.002 ? 0.09 : 0.023);
    v += (whistle[a + 480] * 0.004 - v) * 0.006;
    phase += f * (1 + 0.005 * S(i * 0.003));
    const s = v * (S(phase) + 0.056 * S(phase * 2));
    y[i] += s;
    y[(i + 1613) % N] += 0.22 * s;
  }
  return rushBuffer;
}
