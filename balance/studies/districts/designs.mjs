import { readFileSync, writeFileSync } from 'node:fs';
import { near } from '../../layouts.mjs';
import { randomStream } from '../../rolls.mjs';
import { shops } from '../../baseline/economy.js';
const scratch = process.argv[2] || process.cwd();
const rng = randomStream(1296701),
  pick = (n) => Math.floor(rng() * n);
const byWidth = { 3: [0, 1], 4: [2, 3, 4], 5: [5, 6] };
const modes = ['repeat', 'mirror', 'spin'];
function tile(shape, width, mode) {
  const n = (44 / width) | 0,
    offs = 44 - n * width;
  const slots = [];
  for (let tx = 0; tx < n; tx++)
    for (let ty = 0; ty < n; ty++) {
      const orientation = mode === 'spin' ? (tx + ty) % 4 : 0;
      for (let [idx, [u, v, w]] of shape.entries()) {
        let x = u,
          y = v;
        for (let j = 0; j < orientation; j++) [x, y] = [width - y - w, x];
        if (mode === 'mirror') {
          if (tx % 2 === 1) x = width - w - x;
          if (ty % 2 === 1) y = width - w - y;
        }
        x += tx * width + offs;
        y += ty * width + offs;
        if (x < 4 && y < 4) continue;
        const plot = [x + w / 2 - 22, y + w / 2 - 22];
        slots.push({ plot, w, idx, kind: shops[byWidth[w][0]], region: tx + n * ty });
      }
    }
  return slots;
}
const mult = Float64Array.from({ length: 64 }, (_, mask) => 1.31 ** (mask.toString(2).split('1').length - 1));
const old = new Float64Array(300);
function plan(shape, width, mode, iterations) {
  const slots = tile(shape, width, mode);
  const neighbors = slots.map((s, i) =>
    slots.flatMap((other, j) => (i !== j && near(s, other) ? [other.idx] : [])),
  );
  const large = slots.map((a, i) => (a.w === 5 ? i : -1)).filter((i) => i >= 0);
  const contact = slots.map((a, i) => large.filter((j) => near(a, slots[j]) && i !== j));
  const n = slots.length;
  const total = shape.length,
    colors = shape.map(([, , w]) => (w === 3 ? (pick(3) ? 0 : 1) : w === 4 ? 2 + pick(3) : pick(3) ? 6 : 5));
  const kin = shape.map(([, , w]) => shape.flatMap((s, i) => (s[2] === w ? [i] : [])));
  function score() {
    let p0 = 0,
      p1 = 0,
      p2 = 0,
      p3 = 0,
      p4 = 0;
    for (const i of large) {
      if (colors[slots[i].idx] !== 6) {
        old[i] = 0;
        continue;
      }
      let m = 0;
      for (const j of neighbors[i]) m |= 1 << colors[j];
      old[i] = mult[m & 63];
    }
    for (let i = 0; i < n; i++) {
      const k = colors[slots[i].idx];
      let a = 1;
      if (k === 6) a = old[i];
      else for (const j of contact[i]) if (old[j] > a) a = old[j];
      if (k === 0) {
        p0 += a * 0.04;
        p1 += a * 0.29;
        p2 += a * 0.31;
        p3 += a * 0.32;
        p4 += a * 0.33;
      }
      if (k === 1) {
        p0 += a * 0.16;
        p1 += a * 0.14;
        p2 += a * 0.12;
        p3 += a * 0.11;
        p4 += a * 0.11;
      }
      if (k === 2) {
        p0 += a * 0.1;
        p1 += a * 0.09;
        p2 += a * 0.08;
        p3 += a * 0.08;
        p4 += a * 0.7;
      }
      if (k === 3) {
        p0 += a * 0.07;
        p1 += a * 0.065;
        p2 += a * 0.18;
        p3 += a * 0.43;
        p4 += a * 0.46;
      }
      if (k === 4) {
        p0 += a * 0.045;
        p1 += a * 0.04;
        p2 += a * 0.25;
        p3 += a * 0.26;
        p4 += a * 0.26;
      }
      if (k === 5) {
        p0 += a * 0.05;
        p1 += a * 0.25;
        p2 += a * 0.22;
        p3 += a * 0.22;
        p4 += a * 0.22;
      }
      if (k === 6) {
        p0 += a * 0.135;
        p1 += a * 0.14;
        p2 += a * 0.13;
        p3 += a * 0.12;
        p4 += a * 1.02;
      }
    }
    return Math.log(p0 * p1 * p2 * p3 * p4);
  }
  let value = score(),
    best = value,
    winning = colors.slice();
  for (let t = 0; t < iterations; t++) {
    const i = pick(total),
      choice = byWidth[shape[i][2]],
      j = pick(2) ? i : kin[i][pick(kin[i].length)];
    const a = colors[i],
      b = colors[j];
    if (i === j) colors[i] = choice[pick(choice.length)];
    else [colors[i], colors[j]] = [b, a];
    if (colors[i] === a) continue;
    const next = score();
    if (next >= value || rng() < Math.exp((next - value) / (0.18 * Math.exp((-6 * t) / iterations)))) {
      value = next;
      if (value > best) {
        best = next;
        winning = colors.slice();
      }
    } else {
      colors[i] = a;
      colors[j] = b;
    }
  }
  const sites = slots.map((s) => ({ kind: shops[winning[s.idx]], plot: s.plot }));
  const block = shape.map(([x, y, w], i) => [shops[winning[i]], x, y, w]);
  return { best, sites, block };
}
const selected = [];
for (const w of [14, 22, 23]) {
  const width = w === 23 ? 22 : w;
  const shapes = readFileSync(scratch + '/shapes' + w + '.txt', 'utf8')
    .trim()
    .split('\n')
    .map((x) =>
      x
        .trim()
        .split(' ')
        .map((t) => t.split(',').map(Number)),
    );
  const indices = Array.from({ length: w === 14 ? shapes.length : 90 }, (_, i) =>
    w === 14 ? i : pick(shapes.length),
  );
  for (const mode of modes) {
    const pool = indices
      .map((idx) => ({ idx, ...plan(shapes[idx], width, mode, w === 14 ? 3000 : 1300) }))
      .sort((x, y) => y.best - x.best);
    console.log(
      w,
      mode,
      pool.slice(0, 3).map((p) => p.best.toFixed(3)),
    );
    for (const [i, p] of pool.slice(0, 6).entries()) {
      const id = 'district-' + w + '-' + mode + '-' + (i + 1);
      selected.push({
        id,
        title: width + '×' + width + ' ' + mode + ' ' + (i + 1),
        width,
        mode,
        sites: p.sites,
        block: p.block,
      });
    }
  }
}
writeFileSync(scratch + '/screen.json', JSON.stringify(selected));
