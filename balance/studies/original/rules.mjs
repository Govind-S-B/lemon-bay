// Four original effects. The static model excludes timed events.
import { readFileSync } from 'node:fs';
import { compile, expectedExtra } from '../../layouts.mjs';
import { candidates } from '../../budget.mjs';
import { finalists } from '../../league.mjs';
import { prepare } from '../share/bonus.mjs';
import { sampler } from '../../rolls.mjs';
import { hash } from '../../stats.mjs';
export const cases = ['small', 'all'].flatMap((scope) =>
  [1.5, 5, 10, 'variety'].map((boost) => ({ scope, boost, id: scope + '-' + boost })),
);
const factor = (c, d) => (c.boost === 'variety' ? 1.5 ** d : c.boost);
const key = (s) => s.id;
function cross(t, ratio, side = 'market') {
  // A four-tile street through the middle, with the hall at the intersection.
  const sites = [],
    centers = Array.from({ length: 8 }, (_, i) => -19.5 + i * 5 + (i >= 4 ? 4 : 0));
  const big = [].concat(...centers.map((x) => centers.map((z) => [x, z])));
  // Fill 5x5 slots with a repeating, dispersed sequence.
  let j = 0;
  for (const [x, z] of big) {
    const isTower = (j * 23) % 64 < t;
    j++;
    sites.push({ kind: isTower ? 'tower' : 'factory', plot: [x, z] });
  }
  for (const i of [-20, -16, -12, -8, -4, 4, 8, 12, 16, 20]) {
    for (const [x, z] of [
      [i, 0],
      [0, i],
    ]) {
      const isPizza =
        ratio !== 0 &&
        Math.floor(((sites.length - 64) * ratio) / 20) !== Math.floor(((sites.length - 63) * ratio) / 20);
      sites.push({ kind: isPizza ? 'pizza' : side, plot: [x, z] });
    }
  }
  return { sites, id: 'cross-' + t + '-' + ratio, hall: [0, 0] };
}
function marketRows(rows, step) {
  const sites = [];
  const towers = [-19.5, -14.5, -9.5, -4.5, 0.5, 5.5, 10.5, 15.5];
  const row = (x, z, kind) => sites.push({ kind, plot: [x, z] });
  let low = -22,
    j = 0;
  const markets = Math.floor((44 - rows * 5) / 4);
  const total = markets + rows;
  for (let n = 0; n < total; n++) {
    const isTower = Math.floor(((n + 1) * rows) / total) !== Math.floor((n * rows) / total);
    if (isTower) {
      towers.forEach((x) => row(x, low + 2.5, 'tower'));
      low += 5;
    } else {
      for (let col = 0; col < 11; col++)
        if (col || n) row(-20 + col * 4, low + 2, step > 0 && j++ % step === 0 ? 'pizza' : 'market');
      low += 4;
    }
  }
  return { id: 'grocer-' + rows + '-' + step, sites };
}
export function inventory() {
  const extra = JSON.parse(readFileSync(new URL('../share/layouts.json', import.meta.url)));
  const custom = [];
  for (const t of [8, 12, 16, 20, 23, 24, 28, 32, 36, 40, 44, 48, 52, 56, 60, 62, 63, 64])
    for (const p of [0, 5, 10, 15, 20]) custom.push(cross(t, p));
  for (const n of [1, 2, 3, 4, 5, 6, 7]) for (const k of [0, 3]) custom.push(marketRows(n, k));
  const out = [...new Map([...candidates(), ...finalists, ...extra, ...custom].map((s) => [key(s), s])).values()];
  return out;
}
export function board(layout) {
  const b = compile(layout);
  const tiers = prepare(b);
  for (const n of b.nodes) {
    n.pizzas = n.food.filter((i) => b.nodes[i].kind === 'pizza');
    n.built = n.supply.filter((i) => i < n.i && b.nodes[i].kind === 'factory');
    n.offers = tiers[n.i].sort((x, y) => y.types.length - x.types.length).map((t) => t.i);
  }
  return b;
}
export function exact(b, c) {
  const any = (ids) => 1 - ids.reduce((p, i) => p * (1 - b.nodes[i].primary), 1);
  let tower = 0,
    other = 0,
    cost = 0,
    covered = 0;
  for (const n of b.nodes) {
    const k = n.kind;
    const pair = n.pair.length ? 1 - (1 - n.primary) * (1 - any(n.pair)) : 0;
    let r = n.rate * (1 + expectedExtra * n.chance);
    if (k === 'press') r *= 1 + 0.5 * any(n.rows);
    if (k === 'pizza' || k === 'coffee') r *= 1 + 0.25 * pair;
    if (k === 'factory' || k === 'market') r *= 1 + 0.2 * pair;
    if (k === 'factory' || k === 'tower') r *= 1 + 0.15 * any(n.pizzas);
    if (k === 'tower') {
      tower += r;
      covered += r * (1 - 0.7 ** n.cafe.length);
    } else {
      let m = 1;
      if (k !== 'factory' || c.scope === 'all') {
        for (let j = 0; j < n.offers.length; j++)
          m += (factor(c, b.nodes[n.offers[j]].types.length) - 1) * 0.4 * 0.6 ** j;
      }
      other += r * m;
    }
    cost += n.price + n.hire - (n.price - Math.ceil(n.price * 0.9)) * (1 - 0.7 ** n.built.length);
  }
  const total = tower + other;
  return {
    total,
    tower,
    other,
    cost,
    halfVisits: total + (0.5 * 9 * (10 * total + 2 * covered)) / (22 * b.nodes.length),
  };
}
export function roller(b, phase) {
  const s = sampler(b, hash('original-v1:' + phase + ':' + b.id));
  const rate = s.rate.slice(),
    discount = s.discount.slice(),
    build = s.build.slice(),
    best = s.rate.slice();
  const state = { rate, discount, build, total: 0, construction: 0, draw, apply };
  function draw() {
    s.draw(0.4, 1, false, false);
    state.construction = 0;
    for (const n of b.nodes) {
      const { i, kind } = n;
      const morning =
        (kind === 'news' || kind === 'tower') &&
        n.pair.length &&
        (s.primary[i] || n.pair.some((j) => s.primary[j]));
      discount[i] = morning ? 15 : 0;
      build[i] = n.built.some((j) => s.extra[j]) ? Math.ceil((n.price * 90) / 100) : n.price;
      state.construction += build[i] + n.hire;
      if ((kind === 'tower' || kind === 'factory') && n.pizzas.some((j) => s.primary[j])) s.base[i] *= 1.15;
      const j = n.offers.find((j) => s.sponsors[j]);
      best[i] = j === undefined ? 0 : b.nodes[j].types.length;
    }
  }
  function apply(c) {
    let sum = 0;
    for (const n of b.nodes) {
      const i = n.i;
      const hit = best[i] && (n.kind !== 'factory' || c.scope === 'all');
      rate[i] = s.base[i] * (hit ? factor(c, best[i]) : 1);
      sum += rate[i];
    }
    state.total = sum;
    return state;
  }
  return state;
}
