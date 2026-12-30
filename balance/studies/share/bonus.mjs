import { near } from '../../layouts.mjs';
export function prepare(b) {
  const towers = b.nodes.filter((t) => t.kind === 'tower');
  return b.nodes.map((n) => (n.kind === 'tower' ? [] : towers.filter((t) => near(t, n))));
}
export function shared(b, s, offers = prepare(b), base = 1.5) {
  const rate = s.rate.slice();
  let total = 0;
  for (const n of b.nodes) {
    let d = 0;
    for (const t of offers[n.i]) if (s.sponsors[t.i]) d = Math.max(d, t.types.length);
    rate[n.i] *= base ** d;
    total += rate[n.i];
  }
  return { ...s, rate, total };
}
