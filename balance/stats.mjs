export function stats(a) {
  const b = Float64Array.from(a).sort(),
    n = b.length;
  const mean = b.reduce((s, v) => s + v, 0) / n,
    se = Math.sqrt(b.reduce((s, v) => s + (v - mean) ** 2, 0) / (n * (n - 1)));
  const p = (f) => b[Math.ceil(n * f) - 1];
  return { n, mean, se, p05: p(0.05), p10: p(0.1), median: p(0.5), p90: p(0.9), p95: p(0.95) };
}
export function compare(a, b) {
  const ratios = Float64Array.from(a, (v, i) => v / b[i]);
  const tol = 1e-10;
  const over = (x) => ratios.reduce((s, v) => s + (v > x + tol), 0) / a.length;
  const { p10, median, p90 } = stats(ratios);
  return {
    p10,
    median,
    p90,
    win: over(1),
    tie: ratios.reduce((s, v) => s + (Math.abs(v - 1) <= tol), 0) / a.length,
    over2: over(2),
    over3: over(3),
    over4: over(4),
  };
}
export function hash(s) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}
