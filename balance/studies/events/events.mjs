// Rush Hour and the proposed Overtime. Run node balance/studies/events/events.mjs
// Current shop values are held fixed to isolate coach timing and staffing.
import assert from 'node:assert/strict';
import { act, advance, catalog, newCompany, production } from '../../baseline/economy.js';
import { COMBO_RANGE } from '../../baseline/combos.js';
import { OPEN, ROUND_LIMIT, RUSH_FACTOR, RUSH_TIME, offer, schedule, visitClock } from '../../baseline/rush.js';

const minute = 60_000,
  day = 1440 * minute,
  hour = 60 * minute;
const trialCount = 12_000,
  pCoffee = 0.3,
  extension = 0.2 * RUSH_TIME,
  play = 30_000;
assert(play < ROUND_LIMIT);
assert.equal(RUSH_TIME, 10 * minute);
assert.equal(RUSH_FACTOR, 10);
const rounded = (n) => Number(n.toFixed(5));
const site = (kind, x, y) => ({ kind, plot: [x, y] });
const block = [
  site('pizza', 0, -4),
  site('news', -3.5, 0.5),
  site('coffee', 0, 0),
  site('factory', 4.5, 0.5),
  site('market', 0, 5),
  ...[-4.5, 4.5].flatMap((x) => [-4.5, 5.5].map((y) => site('tower', x, y))),
];
function grid(n) {
  if (n === 3) return [-4.5, 0.5, 5.5].flatMap((x) => [-4.5, 0.5, 5.5].map((y) => site('tower', x, y)));
  return Array.from({ length: 64 }, (_, i) =>
    site('tower', -15.5 + 5 * (i % 8), -19.5 + 5 * (i >> 3) + (i >= 32 ? 4 : 0)),
  );
}
const lanes = Array.from({ length: 10 }, (_, i) => [
  site('coffee', -20, -16 + 4 * i),
  site('coffee', -16 + 4 * i, 0),
]).flat();
const fields = {
  nine: grid(3),
  block,
  packed: grid(8),
  lanes: [...lanes, ...grid(8)],
  interleaved: grid(8).flatMap((s, i) => (i % 3 === 0 && lanes[i / 3] ? [lanes[i / 3], s] : [s])),
};

function nearby(a, b) {
  const reach = (catalog[a.kind].size + catalog[b.kind].size) / 2;
  return a.plot.reduce((d, v, i) => d + Math.max(0, Math.abs(v - b.plot[i]) - reach) ** 2, 0) <= COMBO_RANGE ** 2;
}
for (const t of block.slice(5)) assert(block.slice(0, 5).every((s) => nearby(t, s)));
function build(sites, time, staffed) {
  const s = newCompany(time);
  s.coins = 1e12;
  assert(act(s, 'place', 'vault', [-20, -20]));
  for (const { kind, plot } of sites) {
    const id = act(s, 'build', kind, plot, { random: () => 0.999 });
    assert(id);
    if (staffed) assert(act(s, 'hire', id));
  }
  s.coins = 0;
  return s;
}
function bonus(share, n, wins) {
  const excess = (wins * (RUSH_FACTOR - 1)) / (22 * minute * n);
  return {
    rushPercent: rounded(100 * RUSH_TIME * excess),
    extraOvertimePoints: rounded(100 * extension * share * excess),
  };
}
function rng(seed) {
  return () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
}
function metric(xs, runs) {
  const total = xs.reduce((sum, x) => sum + x, 0);
  xs.sort((a, b) => a - b);
  return {
    mean: rounded(total / runs),
    p10: rounded(xs[Math.floor(0.1 * runs)]),
    median: rounded(xs[runs >> 1]),
    p90: rounded(xs[Math.floor(0.9 * runs)]),
  };
}
function benchmark(sites) {
  const clock = build(sites, 1, true),
    ids = Object.keys(clock.sites).slice(1);
  const stats = Object.fromEntries(ids.map((id) => [id, production(clock.sites[id].kind)]));
  const cafes = ids.filter((id) => clock.sites[id].kind === 'coffee');
  const near = Object.fromEntries(
    ids.map((id) => [
      id,
      clock.sites[id].kind === 'tower' ? cafes.filter((other) => nearby(clock.sites[id], clock.sites[other])) : [],
    ]),
  );
  const sum = (f) => ids.reduce((s, id) => s + f(id), 0);
  const coverage =
    sum((id) => stats[id].rate * (1 - (1 - pCoffee) ** near[id].length)) / sum((id) => stats[id].rate);
  const results = {
    shops: sites.length,
    coveredIncomePercent: rounded(coverage * 100),
    longRun: { half: bonus(coverage, sites.length, 0.5), all: bonus(coverage, sites.length, 1) },
    fresh: {},
  };
  const randClock = rng(4050301),
    randWin = rng(20261229),
    randDrop = rng(98765);
  const overtime = new Set();
  const make = (duration) => ({
    duration,
    baseline: sum((id) => Math.floor(duration / stats[id].period) * stats[id].batch),
    all: [],
    half: [],
    halfOvertime: [],
    missedOvertime: 0,
    missedTower: 0,
  });
  const h = make(hour),
    d = make(day);
  for (let i = 0; i < trialCount; i++) {
    const start = 1800000000000 + Math.floor(randClock() * 4e9);
    clock.time = start;
    schedule(clock);
    overtime.clear();
    for (const other of cafes) if (randDrop() < pCoffee) overtime.add(other);
    for (const m of [h, d]) Object.assign(m, { pay: 0, partial: 0, extra: 0, towers: 0, visits: 0 });
    while (clock.rush.next + OPEN + play <= start + day) {
      clock.time = clock.rush.next + OPEN;
      visitClock(clock);
      const id = offer(clock);
      assert(id);
      const win = clock.time + play - start;
      const { period, batch } = stats[id];
      const extend = near[id].some((other) => overtime.has(other));
      const success = randWin() < 0.5;
      for (const m of [h, d]) {
        if (win > m.duration) continue;
        m.visits++;
        const cycle = (until) => Math.floor(Math.min(until, m.duration) / period);
        const normal = (RUSH_FACTOR - 1) * batch * (cycle(win + RUSH_TIME) - cycle(win));
        const extra = extend
          ? (RUSH_FACTOR - 1) * batch * (cycle(win + RUSH_TIME + extension) - cycle(win + RUSH_TIME))
          : 0;
        m.pay += normal + extra;
        if (success) {
          m.partial += normal + extra;
          m.extra += extra;
          if (clock.sites[id].kind === 'tower') m.towers++;
        }
      }
    }
    assert.equal(h.visits, 3);
    for (const m of [h, d]) {
      m.all.push((100 * m.pay) / m.baseline);
      m.half.push((100 * m.partial) / m.baseline);
      m.halfOvertime.push((100 * m.extra) / m.baseline);
      if (!m.extra) m.missedOvertime++;
      if (!m.towers) m.missedTower++;
    }
    if (i === 0) {
      // Independently check the first trajectory against game.advance().
      const real = build(sites, start, true);
      for (const m of [h, d]) {
        while (real.rush.next + OPEN + play <= start + m.duration) {
          advance(real, real.rush.next + OPEN);
          const id = offer(real);
          assert(act(real, 'rush', id));
          advance(real, real.time + play);
          assert(act(real, 'rush-win', id));
          if (near[id].some((other) => overtime.has(other))) real.sites[id].perks.rushHour.until += extension;
        }
        advance(real, start + m.duration);
        assert.equal(real.coins, m.baseline + m.pay);
      }
    }
  }
  for (const m of [h, d])
    results.fresh[m === h ? 'hour' : 'day'] = {
      allPercent: metric(m.all, trialCount),
      halfPercent: metric(m.half, trialCount),
      halfOvertimePoints: metric(m.halfOvertime, trialCount),
      halfNoTowerWin: rounded((100 * m.missedTower) / trialCount),
      halfNoOvertimeDollar: rounded((100 * m.missedOvertime) / trialCount),
    };
  return results;
}

// One level 1 Tower, empty till at the instant of victory, no other perks.
// Each replay stops before the next visit can be won. Any remaining till counts.
function capture(collectEvery, version) {
  const state = build([site('tower', 0.5, 0.5)], 1, false),
    id = 'tower-1';
  advance(state, state.rush.first + OPEN);
  assert(act(state, 'rush', id));
  advance(state, state.time + play);
  if (version !== 'none') {
    assert(act(state, 'rush-win', id));
    if (version === 'long') state.sites[id].perks.rushHour.until += extension;
  }
  assert(act(state, 'collect', id));
  if (!collectEvery) {
    state.coins = 1e9;
    assert(act(state, 'hire', id));
  }
  state.coins = 0;
  assert.equal(state.sites[id].elapsed, 0);
  const target = state.time + 18 * minute;
  if (collectEvery)
    while (state.time + collectEvery * minute < target) {
      advance(state, state.time + collectEvery * minute);
      act(state, 'collect', id);
    }
  advance(state, target);
  return state.coins + state.sites[id].till;
}
const staffing = {};
for (const every of [0, 2, 5, 6, 10, Infinity]) {
  const key = !every ? 'staffed' : isFinite(every) ? 'every' + every + 'min' : 'noTaps';
  const none = capture(every, 'none'),
    rush = capture(every, 'normal'),
    extended = capture(every, 'long');
  staffing[key] = { none, rush, extended, extra: extended - rush };
}
assert.equal(staffing.staffed.extra, 3 * 9 * 220000);
assert.equal(staffing.noTaps.extra, 0);
const report = { trialCount, staffing };
for (const [name, sites] of Object.entries(fields)) report[name] = benchmark(sites);
console.log(JSON.stringify(report, null, 2));
