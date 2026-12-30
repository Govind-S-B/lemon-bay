import { shared } from '../studies/share/bonus.mjs';
// Match the original four effects or either Sponsorship revision.
export function run(board, s, donors, m) {
  if (m.literal) {
    s.draw(m.q, 1, false, false);
    s.total = 0;
    for (const n of board.nodes) {
      const i = n.i;
      const hot =
        (n.kind === 'tower' || n.kind === 'factory') &&
        n.food.some((j) => s.primary[j] && board.nodes[j].kind === 'pizza');
      if (hot) s.base[i] *= 1.15;
      s.active[i] = Number(hot);
      const eligible = n.kind !== 'tower' && (m.factories || n.kind !== 'factory');
      s.rate[i] = s.base[i] * (eligible && donors[i].some((t) => s.sponsors[t.i]) ? m.b : 1);
      s.discount[i] = s.discount[i] >= 15 ? 15 : 0;
      s.total += s.rate[i];
    }
    return s;
  }
  s.draw(m.q, m.b, m.live);
  return m.share ? shared(board, s, donors, m.b) : s;
}
