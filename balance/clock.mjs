import assert from 'node:assert/strict';
import { step, seconds } from './studies/strategy/rules.mjs';
export function timer(model) {
  const cache = new Map();
  function options(n, discount, level, tier) {
    const id = [n.kind, discount, level, tier].join('/');
    if (cache.has(id)) return cache.get(id);
    const limit = model.unlocked(n.kind, discount, tier),
      points = [{ l: level, c: 0, g: 0 }];
    let c = 0;
    for (let l = level + 1; l <= limit; l++) {
      const price = model.price(n.kind, discount, l) / model.cap(tier);
      assert.ok(price <= 1 + 1e-10);
      c += price;
      const g = model.gain(l, n.kind) - model.gain(level, n.kind);
      while (points.length >= 2) {
        const x = points.at(-2),
          y = points.at(-1);
        if ((y.g - x.g) * (c - y.c) > (g - y.g) * (y.c - x.c)) break;
        points.pop();
      }
      points.push({ l, c, g });
    }
    const list = points
      .slice(1)
      .map((x, i) => ({ from: points[i].l, l: x.l, c: x.c - points[i].c, g: x.g - points[i].g }));
    cache.set(id, list);
    return list;
  }
  function purchases(board, s, fee, patience, gates = 10) {
    // One branch per tier. Plan depends only on the known village and unlocked prices.
    const levels = s.startingLevels ? Int16Array.from(s.startingLevels) : new Int16Array(board.nodes.length);
    const scale = Array.from(s.rate, (r) => (r * step) / 5500 / seconds);
    let rate = scale.reduce((a, b, i) => a + b * model.gain(levels[i], board.nodes[i].kind), 0);
    const events = [];
    for (let t = -1; t < gates - 1; t++) {
      const menu = [];
      if (t >= 0)
        for (const n of board.nodes) {
          const i = n.i;
          for (const a of options(n, s.discount[i], levels[i], t)) {
            const delta = scale[i] * a.g;
            menu.push({ i, a, delta, roi: delta / a.c });
          }
        }
      menu.sort((a, b) => b.roi - a.roi);
      for (const { i, a, delta } of menu) {
        if (levels[i] !== a.from) continue;
        // Immediate reinvestment hurdle. At patience 1 a bundle must pay for
        // itself while saving a full new Vault fee from an empty balance.
        if (a.c > (patience * fee * delta) / (rate + delta)) continue;
        events.push([rate, a.c, false, t]);
        rate += delta;
        levels[i] = a.l;
      }
      const exact = scale.reduce((r, v, i) => r + v * model.gain(levels[i], board.nodes[i].kind), 0);
      assert.ok(Math.abs(exact / rate - 1) < 1e-8);
      events.push([rate, fee, true, t]);
      rate /= step;
      for (let j = 0; j < scale.length; j++) scale[j] /= step;
    }
    return events;
  }
  return purchases;
}
export function clock(events, hours, capacity, onGate, balance = 0) {
  let time = 0,
    lost = 0,
    cash = balance,
    earned = 0;
  for (const [rate, c, gate] of events) {
    assert.ok(c <= capacity && rate > 0);
    if (cash < c) {
      const need = (c - cash) / rate;
      const wait = hours ? Math.ceil(need / (hours * 3600)) * hours * 3600 : need;
      time += wait;
      earned += wait * rate;
      lost += Math.max(0, cash + wait * rate - capacity);
      cash = Math.min(capacity, cash + wait * rate);
    }
    cash = Math.max(0, cash - c);
    if (gate) {
      if (onGate) onGate(time / 3600, cash, earned ? lost / earned : 0);
      cash /= step;
      earned /= step;
      lost /= step;
    }
  }
  return { hours: time / 3600, waste: earned ? lost / earned : 0 };
}
