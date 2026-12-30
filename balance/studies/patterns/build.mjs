// Corner coordinates count tiles right/down from the field's upper-left edge.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { act, catalog, LIMIT, newCompany, shops } from '../../baseline/economy.js';
import { COMBO_RANGE } from '../../baseline/combos.js';

const names = { L: 'press', N: 'news', P: 'pizza', C: 'coffee', M: 'market', F: 'factory', T: 'tower' };
const side = LIMIT * 2;
const index = (s) => shops.indexOf(s.kind);
const layouts = [];

function shop(token, x, z) {
  const kind = names[token];
  const h = catalog[kind].size / 2;
  return { kind, plot: [x + h - LIMIT, z + h - LIMIT] };
}

function near(a, b) {
  const h = (catalog[a.kind].size + catalog[b.kind].size) / 2;
  return a.plot.reduce((d, v, i) => d + Math.max(0, Math.abs(v - b.plot[i]) - h) ** 2, 0) <= COMBO_RANGE ** 2;
}

function register(id, title, sites) {
  sites.sort((a, b) => index(a) - index(b));
  const state = newCompany(0);
  state.coins = 1e12;
  assert.ok(act(state, 'place', 'vault', [-20, -20]));
  for (const { kind, plot } of sites)
    assert.ok(act(state, 'build', kind, plot, { random: () => 0.99 }), id + ' ' + kind + ' ' + plot);
  const towers = sites.filter((s) => s.kind === 'tower');
  const histogram = Array(7).fill(0);
  let equivalent = 0;
  for (const t of towers) {
    const helpers = sites.filter((s) => s.kind !== 'tower' && near(t, s));
    const types = new Set(helpers.map((s) => s.kind)).size;
    histogram[types]++;
    const count = (kind) => helpers.filter((s) => s.kind === kind).length;
    equivalent += (0.6 + 0.4 * 1.5 ** types) * (1 + 0.25 * (1 - 0.65 ** count('pizza') * 0.75 ** count('coffee')));
  }
  console.log(id, {
    shops: sites.length,
    towers: towers.length,
    typesPerTower: histogram.join('/'),
    towerEquivalent: +equivalent.toFixed(3),
  });
  layouts.push({ id: 'pattern-' + id, title, sites });
  return histogram;
}

// Two compact strips for the first tower, compared on the same 14 x 9 plot.
// prettier-ignore
const first = [
  ['F',0,0],['T',5,0],['C',10,1],
  ['L',0,5],['N',3,5],['M',6,5],['P',10,5],
];
assert.equal(
  register(
    'first',
    'First tower and six neighbours',
    first.map(([s, x, z]) => shop(s, 6 + x, 6 + z)),
  )[6],
  1,
);
register('two', 'Two towers', [shop('T', 6, 6), shop('T', 11, 6)]);

// The 3 x 3 example uses 5/4/5 tile columns, 5/5/5 tile rows.
// prettier-ignore
const court = [
  ['T',0,0], ['P',5,1], ['T',9,0],
  ['N',2,6], ['C',5,5], ['F',9,5],
  ['T',0,10],['M',5,10],['T',9,10],
];

function square(n) {
  return Array.from({ length: n * n }, (_, i) => shop('T', 6 + (i % n) * 5, 6 + Math.floor(i / n) * 5));
}
assert.equal(
  register(
    'court',
    'Four-tower courtyard',
    court.map(([s, x, z]) => shop(s, 6 + x, 6 + z)),
  )[5],
  4,
);
register('nine', 'Nine towers', square(3));

// Four touching towers share three pairs of small businesses at the seams.
// prettier-ignore
const hub = [
  ['L',0,2], ['N',0,5], ['T',3,0], ['T',8,0], ['T',3,5], ['T',8,5],
  ['P',13,1], ['M',13,5], ['F',3,10], ['C',8,10],
];
assert.equal(
  register(
    'hub',
    'Four towers, six neighbours',
    hub.map(([s, x, z]) => shop(s, 6 + x, 6 + z)),
  )[6],
  4,
);

// Three touching pairs of tower columns share neighbouring support pairs.
// Reverse the support lanes in the central band to give the seam towers
// all six kinds too.
function blocks(extra = false) {
  const out = [];
  const put = (s, x, z) => out.push(shop(s, x, z));
  for (const [band, z] of [4, 19, 34].entries()) {
    const middle = band === 1;
    for (const x of middle ? [4, 17, 31] : [3, 17, 30]) {
      for (const i of [0, 5]) for (const j of [0, 5]) put('T', x + i, z + j);
      if (band === 0) put('C', x + 1, 0);
    }
    for (const x of middle ? [14, 41] : [0, 27]) {
      put('L', x, z + 2);
      put('N', x, z + 5);
    }
    for (const x of middle ? [0, 27] : [13, 40]) {
      put('P', x, z + 1);
      put('M', x, z + 5);
    }
  }
  if (extra) {
    for (const [z, signature] of [
      [14, 'PFCTCF.FCT'],
      [29, '.FCTFCTCFP'],
    ]) {
      let x = 0;
      for (const token of signature) {
        if (token === '.') {
          x += 3;
          continue;
        }
        const width = catalog[names[token]].size;
        put(token, x, z + 5 - width);
        x += width;
      }
      assert.equal(x, 44);
    }
    for (const x of [8, 12, 22, 26, 35, 39]) put('P', x, 0);
    return out;
  }
  for (const z of [14, 29]) {
    const top = z === 14;
    for (const x of [4, 31]) {
      put('F', x + (top ? 0 : 4), z);
      put('C', x + (top ? 5 : 0), z + 1);
    }
    put('T', 13, z);
    put('C', 18, z + 1);
    put('F', 22, z);
  }
  return out;
}
assert.equal(register('blocks', 'Nine four-tower blocks', blocks())[6], 38);

assert.equal(register('plus', 'Nine blocks and four infill towers', blocks(true))[6], 40);

// A row pattern with six shops near most towers. Reflect top to bottom.
function rows() {
  const order = ['HTTTTTTTT', 'NTCLNPMCNLPM', 'TMFTTTFTT', 'LTTTTTTTT', 'PPPCNLPMPLCN'];
  const out = [];
  for (const [j, row] of order.entries()) {
    let x = 0;
    for (const token of row) {
      if (token === 'H') {
        out.push(shop('P', 0, 40));
        x += 4;
        continue;
      }
      const width = catalog[names[token]].size;
      const z = 5 * j + ([0, 1, 3].includes(j) ? 5 - width : 0);
      out.push(shop(token, x, z));
      if (j < 4) out.push(shop(token, x, side - z - width));
      x += width;
    }
  }
  return out;
}
assert.equal(register('rows', 'Mirrored high streets', rows())[6], 39);

// Reflect a single 20 x 20 neighbourhood and fill the 4-tile-wide cross.
function mirror(points, horizontal, vertical) {
  const out = [];
  for (const [token, x, z] of points) {
    const w = catalog[names[token]].size;
    for (const i of horizontal ? [x, side - x - w] : [x])
      for (const j of vertical ? [z, side - z - w] : [z]) if (i || j) out.push(shop(token, i, j)); // Hall in the NW corner.
  }
  return out;
}
// prettier-ignore
const quarter = [
  ['T',0,0], ['M',6,1], ['T',10,0], ['T',15,0],
  ['C',1,6], ['L',5,7], ['N',10,7], ['T',15,5],
  ['T',0,10],['T',5,10],['F',10,10],['T',15,10],
  ['T',0,15],['T',5,15],['T',10,15],['T',15,15],
];
// prettier-ignore
const vertical = [['P',20,0],['C',20,4],['L',21,9],['P',20,12],['P',20,16]];
// prettier-ignore
const horizontal = [['M',0,20],['P',4,20],['N',8,21],['L',12,21],['M',16,20]];
assert.equal(
  register('mirror', 'Four mirrored districts', [
    ...mirror(quarter, true, true),
    ...mirror(vertical, false, true),
    ...mirror(horizontal, true, false),
    shop('C', 20, 20),
  ])[6],
  40,
);

writeFileSync(new URL('layouts.json', import.meta.url), JSON.stringify(layouts, null, 2) + '\n');
