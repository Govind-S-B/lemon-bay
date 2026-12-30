// Execute with node balance/studies/progression/study.mjs [paired seeds] [collection seconds] [sponsor percent] [diversity multiplier] [actions per check, 0 for unlimited]
import assert from 'node:assert/strict';
import { orderField, relocate } from './ordered-fields.mjs';
const fields = process.argv[7] === 'fields';
import {
  act,
  newCompany,
  catalog,
  production,
  investment,
  obstruction,
  placementQuote,
  comboPreview,
  MAX_LEVEL,
  advance,
  businesses,
  totals,
} from '../../baseline/economy.js';
import { COMBO_RANGE } from '../../baseline/combos.js';
import { rollPerks, starterPerks, perks, legendaryTiers } from '../../baseline/perks.js';

const samples = Number(process.argv[2] || 2048);
const cadence = Number(process.argv[3] || 10);
const p = Number(process.argv[4] ?? 40) / 100;
const diversity = Number(process.argv[5] ?? 1.5);
const actionLimit = Number(process.argv[6] ?? 3);
const times = [10, 15, 20, 25, 30, 35, 40, 45, 60, 90, 120, 180, 360];
const moneyGoals = [1e5, 1e6, 1e7, 1e8, 1e9];
assert(Number.isInteger(samples) && samples > 0 && p >= 0 && p <= 1 && diversity >= 1);
assert(cadence > 0 && times.every((min) => (min * 60) % cadence === 0));
assert(Number.isInteger(actionLimit) && actionLimit >= 0);
const kindMasks = Object.fromEntries(Object.keys(catalog).map((k, i) => [k, 1 << i]));
const tierGain = legendaryTiers.reduce((s, t) => s + (t.percent * (t.multiplier - 1)) / 100, 0);

function within(a, b) {
  const side = (catalog[a.kind].size + catalog[b.kind].size) / 2;
  const d = (i) => Math.max(0, Math.abs(a.plot[i] - b.plot[i]) - side);
  return d(0) ** 2 + d(1) ** 2 <= COMBO_RANGE ** 2;
}
const point = (kind, x, z) => ({ kind, plot: [x + catalog[kind].size / 2, z + catalog[kind].size / 2] });
function supports(x, z) {
  return [
    point('press', x + 2, z - 3),
    point('news', x + 5, z - 3),
    point('pizza', x + 10, z + 1),
    point('coffee', x + 10, z + 5),
    point('market', x + 1, z + 10),
    point('factory', x + 5, z + 10),
  ];
}
function block(x, z) {
  return supports(x, z).concat([
    point('tower', x, z),
    point('tower', x + 5, z),
    point('tower', x, z + 5),
    point('tower', x + 5, z + 5),
  ]);
}
const origins = [
  [-6, -13],
  [-6, 5],
  [-20, -13],
  [8, -13],
  [-20, 5],
  [8, 5],
];
// Validate every placement and cache live prices and Legendary odds. The only
// possible move of the free press is the same for all seeds at a given destination.
function makePlan(blocks, layout = null) {
  const state = newCompany(0);
  state.coins = 1e14;
  assert(act(state, 'place', 'vault', [-20, -20]));
  let sites = [];
  const byKind = {};
  function add({ kind, plot }) {
    const info = placementQuote(state, kind, 1, comboPreview(state, kind, plot));
    const site = {
      kind,
      plot,
      idx: sites.length,
      ordinal: byKind[kind] || 0,
      price: info.price,
      chance: info.chance,
    };
    const before = state.coins;
    assert(
      act(state, 'build', kind, plot, { random: () => 0.99999 }),
      kind + ' ' + plot + ' ' + obstruction(state, kind, plot),
    );
    assert.equal(before - state.coins, site.price);
    byKind[kind] = site.ordinal + 1;
    sites.push(site);
  }
  block(...origins[0]).forEach(add);
  if (layout) {
    const { ordered, initial } = orderField(layout, within);
    sites = relocate(state, ordered.slice(0, initial), sites);
    sites.start = initial;
    ordered.slice(initial).forEach(add);
  } else {
    origins
      .slice(1, blocks)
      .flatMap(([x, z]) => block(x, z))
      .forEach(add);
    if (blocks < origins.length) {
      // Use the most varied of the remaining 5x5 slots first.
      const rank = (s) => {
        const near = sites.filter((b) => b.kind !== 'tower' && within(s, b));
        return (
          10 * new Set(near.map((b) => b.kind)).size +
          near.reduce(
            (sum, b) => sum + { pizza: 2, coffee: 1.5, market: 1, factory: 1, news: 0.5, press: 0.1 }[b.kind],
            0,
          )
        );
      };
      const rest = [];
      for (let x = -21; x < 19; x += 5)
        for (let z = -18; z < 22; z += 5) {
          const t = point('tower', x, z);
          if (!obstruction(state, t.kind, t.plot)) rest.push(t);
        }
      rest.sort((a, b) => rank(b) - rank(a)).forEach(add);
    }
  }
  for (const s of sites) {
    s.near = sites.filter((x) => x !== s && within(x, s)).map((x) => x.idx);
    s.earlier = s.near.filter((j) => j < s.idx);
    s.unique = new Set(s.earlier.map((j) => sites[j].kind).filter((k) => k !== 'tower')).size;
    if (s.kind === 'tower' && s.ordinal < 4 * blocks) assert.equal(s.unique, 6);
    if (s.kind === 'press')
      assert(s.near.filter((j) => sites[j].kind === 'press').length < 2, 'Lemonade Row needs modeling');
    s.budget = s.price + catalog[s.kind].hire + investment(s.kind, 1, 4).cost;
  }
  if (blocks === 1 || blocks === 6) assert.equal(byKind.tower, blocks === 6 ? 24 : 58);
  return sites;
}
const maxPlan = makePlan(1),
  mixPlan = makePlan(6);
const rand = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
// Pair common rolls by kind and purchase number. Forecasters see only odds
// and observations on plots already purchased, even though we draw ahead.
function setup(plan, seed, proposal) {
  const streams = {};
  return plan.map((s) => {
    const k = s.kind;
    const rng = (streams[k] ??= rand(
      (Math.imul(seed, 0x21f0aaad) ^ Math.imul(Object.keys(catalog).indexOf(k) + 1, 0x735a2d97)) >>> 0,
    ));
    const w = s.price ? rollPerks(k, s.chance, rng) : starterPerks(k);
    if (k === 'tower') w.sponsor = rng() < p && proposal;
    if (k === 'factory') w.industrial = rng() < 0.3 && proposal;
    if (k === 'market') w.industrial = w.sharedSpace && proposal;
    return { site: s, kind: k, w, level: 1, auto: false, elapsed: 0, speed: 1, discount: 0, batchFactor: 1 };
  });
}
function update(s) {
  const a = production(s.kind, s.level, s.w.legendary || 1);
  s.rate = (Math.round(a.batch * s.batchFactor) * s.speed * 1000) / a.period;
  s.batch = Math.round(a.batch * s.batchFactor);
  s.period = a.period;
  s.capacity = a.capacity;
  s.next = investment(s.kind, s.level, 1, s.discount).cost;
  s.payback = Infinity;
  if (s.level % 5 === 0 && s.level < MAX_LEVEL) {
    const b = production(s.kind, s.level + 5, s.w.legendary || 1);
    const gain = (Math.round(b.batch * s.batchFactor) * s.speed * 1000) / b.period - s.rate;
    s.payback = investment(s.kind, s.level, 5, s.discount).cost / gain;
  }
}
const supplier = (i, n, shops) => i < n && shops[i].w.industrial;
function refresh(s, n, shops, proposal) {
  let types = 0,
    hasLunch = false,
    hasSupply = false,
    industrial = false,
    morning = false,
    space = false;
  for (const i of s.site.near) {
    if (i >= n) break;
    const b = shops[i];
    const k = b.kind;
    if (k !== 'tower') types |= kindMasks[k];
    if (b.w.industrial) industrial = true;
    if ((s.kind === 'tower' && k === 'news') || (s.kind === 'news' && k === 'tower'))
      morning ||= s.w.morningEdition || b.w.morningEdition;
    if ((s.kind === 'market' && k === 'coffee') || (s.kind === 'coffee' && k === 'market'))
      space ||= !proposal && (s.w.sharedSpace || b.w.sharedSpace);
    if ((s.kind === 'pizza' && k === 'coffee') || (s.kind === 'coffee' && k === 'pizza'))
      hasLunch ||= s.w.lunchRush || b.w.lunchRush;
    if (proposal && (s.kind === 'factory' || s.kind === 'tower')) hasLunch ||= b.w.lunchRush;
    if ((s.kind === 'factory' && k === 'market') || (s.kind === 'market' && k === 'factory'))
      hasSupply ||= s.w.localSupply || b.w.localSupply;
  }
  let unique = 0;
  while (types) {
    unique++;
    types &= types - 1;
  }
  s.unique = unique;
  s.speed = hasLunch ? 1.25 : 1;
  s.discount = (industrial || space ? 10 : 0) + (morning ? 15 : 0);
  s.batchFactor = s.w.sponsor ? diversity ** unique : hasSupply ? 1.2 : 1;
  update(s);
}
// Predict only from current rolls and the documented odds for unbuilt shops.
function expansion(plan, n, shops, proposal, lean) {
  if (n === plan.length) return Infinity;
  let j = n,
    extra = 0;
  while (plan[j].kind !== 'tower') {
    const s = plan[j++];
    extra += lean ? s.price + catalog[s.kind].hire : s.budget;
  }
  const s = plan[j];
  let noLunch = 1;
  for (const i of s.earlier) {
    if (!proposal) break;
    if (i < n) {
      if (shops[i].w.lunchRush) noLunch = 0;
    } else noLunch *= 1 - (perks.lunchRush.odds[plan[i].kind] || 0) / 100;
  }
  const estimate =
    production('tower', 5).rate *
    (1 + tierGain * s.chance) *
    (proposal ? 1 + p * (diversity ** s.unique - 1) : 1) *
    (1 + 0.25 * (1 - noLunch));
  // The next four Towers share this support bill in the decision heuristic.
  // The cash simulation pays the full support costs before the first of them.
  return (s.budget + extra / 4) / estimate;
}

function play(seed, plan, proposal, move = false, lean = true, destination = null) {
  let shops = setup(plan, seed, proposal);
  // Replay each live plan with the same drops through unmodified game actions for seed 1.
  const audit = !proposal && seed === 1 ? newCompany(0) : null;
  if (audit) assert(act(audit, 'place', 'vault', [-20, -20]));
  const result = { times: [], goals: [], first: Infinity, sponsor: Infinity, fifth: Infinity };
  let n = 0,
    cash = 0,
    action,
    towers = 0,
    sponsors = 0,
    rate = 0,
    now = 0;
  const price = () =>
    Math.ceil((plan[n].price * (plan[n].earlier.some((i) => supplier(i, n, shops)) ? 90 : 100)) / 100);
  function decide() {
    const next = shops[n - 1];
    if (!next || (next.auto && next.kind !== 'tower')) return { build: true, cost: price() };
    // Complete each purchase through staffing before comparing the next build
    // with five-level bundles. Spare support shops are typically held at L1.
    const targetLevel = lean && next.kind !== 'tower' && next.site.ordinal > 0 ? 1 : 5;
    if (!next.auto)
      return next.level < targetLevel
        ? { upgrade: next, cost: next.next, target: 5 }
        : { hire: next, cost: catalog[next.kind].hire };
    let best = expansion(plan, n, shops, proposal, lean),
      chosen;
    for (let i = 0; i < n; i++)
      if (shops[i].payback < best) {
        best = shops[i].payback;
        chosen = shops[i];
      }
    if (chosen) return { upgrade: chosen, cost: chosen.next, target: chosen.level + 5 };
    if (n < plan.length) return { build: true, cost: price() };
    return { cost: Infinity };
  }
  function build() {
    const s = shops[n++];
    if (s.kind === 'tower') {
      if (++towers === 1) result.first = now;
      if (towers === 5) result.fifth = now;
      if (s.w.sponsor && ++sponsors === 1) result.sponsor = now;
    }
    refresh(s, n, shops, proposal);
    for (const i of s.site.earlier) refresh(shops[i], n, shops, proposal);
  }
  // The final tower plot stays free until the last purchase, leaving a legal buffer.
  // Swap only after hiring so all Towers are leveled to five under the same rule.
  function rearrange() {
    const s = shops[n - 1];
    if (!move || !s.w.sponsor || n === plan.length || s.unique === 6) return;
    let t = -1,
      best = s.unique;
    for (let i = 0; i < n - 1; i++) {
      const target = shops[i];
      if (target.kind === 'tower' && !target.w.sponsor && !target.w.legendary && target.unique > best) {
        t = i;
        best = target.unique;
      }
    }
    if (t === -1) return;
    const b = shops[t];
    shops[t] = s;
    shops[n - 1] = b;
    [s.site, b.site] = [b.site, s.site];
    for (const v of [b, s]) {
      refresh(v, n, shops, proposal);
      for (const i of v.site.near) if (i < n) refresh(shops[i], n, shops, proposal);
    }
  }
  function spend() {
    if (!action) action = decide();
    let left = actionLimit || Infinity;
    while (cash >= action.cost && left > 0) {
      left--;
      let levels = 1;
      if (action.upgrade && action.target - action.upgrade.level === 5) {
        const s = action.upgrade;
        const total = investment(s.kind, s.level, 5, s.discount).cost;
        if (cash >= total) {
          levels = 5;
          action.cost = total;
        }
      }
      cash -= action.cost;
      if (audit) {
        if (action.build) {
          const s = shops[n];
          s.id = act(audit, 'build', s.kind, s.site.plot, { random: () => 0.9999 });
          assert(s.id);
          audit.sites[s.id].perks = { ...s.w };
        } else if (action.hire) assert(act(audit, 'hire', action.hire.id));
        else assert(act(audit, 'invest', action.upgrade.id, levels));
        assert.equal(audit.coins, cash);
      }
      if (action.build) build();
      else if (action.hire) {
        action.hire.auto = true;
        rearrange();
        if (destination && towers === 4 && action.hire.kind === 'tower') {
          const old = shops;
          if (audit) relocate(audit, destination.slice(0, destination.start), plan);
          plan = destination;
          destination = null;
          shops = setup(plan, seed, proposal);
          n = plan.start;
          for (let i = 0; i < n; i++) {
            if (seed === 1) assert.deepEqual(shops[i].w, old[plan[i].from].w);
            shops[i] = old[plan[i].from];
            shops[i].site = plan[i];
          }
          for (let i = 0; i < n; i++) refresh(shops[i], n, shops, proposal);
        }
      } else {
        const s = action.upgrade;
        const old = s.period;
        s.level += levels;
        update(s);
        s.elapsed = Math.floor((4 * s.elapsed * s.period) / old) / 4;
        if (s.level < action.target) {
          action.cost = s.next;
          continue;
        }
      }
      action = decide();
    }
    rate = 0;
    for (let i = 0; i < n; i++) rate += shops[i].rate;
    if (audit) assert(Math.abs(totals(audit).rate - rate) < 0.005);
    while (rate >= moneyGoals[result.goals.length]) result.goals.push(now);
  }
  spend();
  for (now = cadence; now <= times.at(-1) * 60; now += cadence) {
    for (let i = 0; i < n; i++) {
      const s = shops[i];
      s.elapsed += cadence * 1000 * s.speed;
      if (s.elapsed < s.period) continue;
      const count = Math.floor(s.elapsed / s.period);
      s.elapsed -= count * s.period;
      let money = count * s.batch;
      if (!s.auto && money >= s.capacity) {
        money = s.capacity;
        s.elapsed = 0;
      }
      cash += money;
    }
    if (audit) {
      advance(audit, now * 1000);
      for (const key of businesses(audit)) if (!audit.sites[key].auto) act(audit, 'collect', key);
      assert.equal(audit.coins, cash);
    }
    if (cash >= action.cost) spend();
    if (now === times[result.times.length] * 60) result.times.push({ rate, towers, sponsors, cash });
  }
  return result;
}

const fourPlan = makePlan(4);
let cases = {
  liveFour: [fourPlan, false],
  five: [makePlan(5), true, true],
  two: [makePlan(2), true, true],
  three: [makePlan(3), true, true],
  four: [fourPlan, true, true],
  liveMax: [maxPlan, false],
  liveMixed: [mixPlan, false],
  max: [maxPlan, true],
  mixed: [mixPlan, true],
  swap: [maxPlan, true, true],
  upgradeAll: [mixPlan, true, false, false],
};
if (fields) {
  const { readLayouts } = await import('../../layouts.mjs');
  const layouts = readLayouts();
  cases = {};
  for (const id of [
    'pure-64',
    'max-64',
    'frontier-64',
    'adaptive-max-64',
    'max-60',
    'frontier-47',
    'frontier-48',
    'frontier-52',
    'frontier-56',
    'adaptive-57',
    'adaptive-59',
    'pattern-blocks',
  ]) {
    const layout = layouts.find((l) => l.id === id);
    assert(layout, id);
    const destination = makePlan(0, layout);
    cases[id] = [maxPlan, true, true, true, destination];
    if (['frontier-47', 'frontier-64', 'adaptive-59', 'adaptive-max-64'].includes(id)) {
      cases['fixed-' + id] = [maxPlan, true, false, true, destination];
      cases['live-' + id] = [maxPlan, false, false, true, destination];
    }
  }
}
const all = Object.fromEntries(Object.keys(cases).map((k) => [k, []]));
for (let seed = 1; seed <= samples; seed++) {
  for (const [name, args] of Object.entries(cases)) all[name].push(play(seed, ...args));
  if (fields) {
    for (const [name, args] of Object.entries(cases))
      assert.equal(all[name].at(-1).first, all[args[1] ? 'pure-64' : 'live-frontier-64'].at(-1).first);
    continue;
  }
  const latest = ['liveMax', 'liveMixed', 'max', 'mixed', 'swap'].map((name) => all[name].at(-1));
  assert.equal(latest[0].first, latest[1].first);
  assert.equal(latest[2].first, latest[3].first);
  assert.equal(latest[2].first, latest[4].first);
  assert.equal(latest[2].sponsor, latest[4].sponsor); // orders identical through first Sponsor
}
function quant(arr) {
  arr.sort((a, b) => a - b);
  return [0.1, 0.5, 0.9].map((f) => +arr[Math.floor((arr.length - 1) * f)].toFixed(4));
}
function prob(arr) {
  return +((100 * arr.filter(Boolean).length) / arr.length).toFixed(2);
}
const mins = (t) => (t === undefined ? Infinity : t / 60);
const out = { samples, cadence, p, diversity, actionLimit, times, moneyGoals, summary: {}, comparisons: {} };
for (const [name, runs] of Object.entries(all)) {
  out.summary[name] = {
    availableTowers: (cases[name][4] ?? cases[name][0]).filter((s) => s.kind === 'tower').length,
    minutesToTower: quant(runs.map((r) => mins(r.first))),
    minutesToSponsor: quant(runs.map((r) => mins(r.sponsor))),
    minutesToFifthTower: quant(runs.map((r) => mins(r.fifth))),
    minutesToIncomeGoals: moneyGoals.map((_, j) => quant(runs.map((r) => mins(r.goals[j])))),
    at: times.map((_, j) => ({
      rate: quant(runs.map((r) => r.times[j].rate)),
      bank: quant(runs.map((r) => r.times[j].cash)),
      towers: quant(runs.map((r) => r.times[j].towers)),
      sponsors: quant(runs.map((r) => r.times[j].sponsors)),
      anySponsor: prob(runs.map((r) => r.times[j].sponsors > 0)),
    })),
  };
}
const pairs = fields
  ? [
      ...[
        'frontier-47',
        'frontier-48',
        'frontier-52',
        'frontier-56',
        'adaptive-57',
        'adaptive-59',
        'pattern-blocks',
        'max-60',
        'max-64',
        'frontier-64',
        'adaptive-max-64',
      ].flatMap((a) =>
        ['pure-64', 'max-64', 'frontier-64', 'adaptive-max-64'].filter((b) => b !== a).map((b) => [a, b]),
      ),
      ['adaptive-59', 'frontier-47'],
      ['adaptive-59', 'adaptive-57'],
      ['adaptive-57', 'frontier-47'],
      ['live-frontier-47', 'live-frontier-64'],
      ['live-adaptive-59', 'live-adaptive-max-64'],
      ['fixed-frontier-47', 'fixed-frontier-64'],
      ['fixed-adaptive-59', 'fixed-adaptive-max-64'],
      ['frontier-47', 'live-frontier-47'],
      ['adaptive-59', 'live-adaptive-59'],
    ]
  : [
      ['liveMixed', 'liveMax'],
      ['mixed', 'max'],
      ['mixed', 'swap'],
      ['mixed', 'liveMixed'],
      ['max', 'liveMax'],
      ['upgradeAll', 'swap'],
      ['mixed', 'two'],
      ['mixed', 'three'],
      ['mixed', 'four'],
      ['mixed', 'five'],
      ['four', 'swap'],
      ['four', 'max'],
      ['four', 'liveFour'],
      ['four', 'three'],
      ['four', 'five'],
      ['liveFour', 'liveMax'],
    ];
for (const [a, b] of pairs) {
  out.comparisons[a + '/' + b] = times.map((_, j) => {
    const arr = all[a].map((r, i) => r.times[j].rate / all[b][i].times[j].rate);
    return {
      ratio: quant(arr),
      wins: prob(arr.map((x) => x > 1 + 1e-8)),
      ties: prob(arr.map((x) => Math.abs(1 - x) < 1e-8)),
    };
  });
}
console.log(JSON.stringify(out));
