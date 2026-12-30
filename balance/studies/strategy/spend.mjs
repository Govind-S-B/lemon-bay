// Upgrade bundles along a shop's upper concave envelope. Every full prefix
// is legal. Allowing a fraction of the next bundle bounds the best possible
// allocation from above. Group identical shops to make the sweep cheap.
import { investment, production } from '../../baseline/economy.js';
import assert from 'node:assert/strict';

export function allocator({ gain, unlocked, price, cap, factor }, limits) {
  const cache = new Map();
  function plan(k, d, r, t, first = 1) {
    const key = [k, d, r, t, first].join('/');
    if (cache.has(key)) return cache.get(key);
    const end = 40 + unlocked(k, d, t);
    const value = (level) =>
      r * (level <= 40 ? production(k, level).rate / production(k).rate : factor * gain(level - 40, k));
    const points = [{ cost: 0, rate: value(first), level: first }];
    for (let level = first + 1; level <= end; level++) {
      const cost =
        points.at(-1).cost + (level <= 40 ? investment(k, level - 1, 1, d).cost : price(k, d, level - 40));
      const rate = value(level);
      while (points.length >= 2) {
        const b = points.at(-1),
          a = points.at(-2);
        if ((b.rate - a.rate) * (cost - b.cost) > (rate - b.rate) * (b.cost - a.cost)) break;
        points.pop();
      }
      points.push({ cost, rate, level });
    }
    const plan = points.slice(1).map(({ cost, rate, level }, i) => {
      const c = cost - points[i].cost,
        v = rate - points[i].rate;
      return { c, v, roi: v / c, from: points[i].level, level };
    });
    cache.set(key, plan);
    return plan;
  }
  function allocate(board, roll, t) {
    const groups = new Map();
    for (const { kind, i } of board.nodes) {
      const p = plan(kind, roll.discount[i], roll.rate[i], t);
      groups.set(p, (groups.get(p) || 0) + 1);
    }
    const flat = [];
    for (const [p, n] of groups) for (const { c, v, roi } of p) flat.push({ c, v, roi, n });
    flat.sort((a, b) => b.roi - a.roi);
    let rate = roll.total,
      cost = roll.construction,
      step = 0;
    return limits.map((limit) => {
      const budget = cap(t) * limit;
      assert.ok(cost <= budget);
      while (step < flat.length) {
        const { c, v, roi, n } = flat[step];
        if (c * n > budget - cost) {
          const spent = budget - cost;
          return [rate + v * Math.floor(spent / c), rate + roi * spent];
        }
        rate += v * n;
        cost += c * n;
        step++;
      }
      return [rate, rate];
    });
  }

  // Follow the same rolled shops through successive tiers. Earlier investment is sunk.
  // A purchase in this menu is a bundle of consecutive, individually affordable levels.
  function advance(board, roll, t, limit, state) {
    const { nodes } = board;
    const groups = new Map();
    for (const { kind, i } of nodes) {
      const p = plan(kind, roll.discount[i], roll.rate[i], t, state.level[i]);
      if (!groups.has(p)) groups.set(p, []);
      groups.get(p).push(i);
    }
    const flat = [];
    for (const [p, ids] of groups) for (const v of p) flat.push({ ...v, ids });
    flat.sort((a, b) => b.roi - a.roi);
    const budget = limit * cap(t);
    const spending = {};
    let first;
    for (const { c, v, ids, from, level } of flat) {
      if (state.cost + c > budget) continue;
      const kind = nodes[ids[0]].kind;
      // Prefix is identical across copies until the budget runs short.
      for (const i of ids) {
        if (state.level[i] !== from || state.cost + c > budget) break;
        state.cost += c;
        state.level[i] = level;
        state.rates[i] += v;
        state.total += v;
        spending[kind] = (spending[kind] || 0) + c;
        first ??= kind;
      }
    }
    return { spending, first };
  }
  allocate.advance = advance;
  return allocate;
}
