// The current 1–40 economy. No reset, borrowed capital or post-40 earnings.
// For an independent check, seed 1 replays every action and sale using the
// live game clock with proposed perks layered on isolated in-memory objects.
import assert from 'node:assert/strict';
import {
  catalog,
  shops as kinds,
  production,
  investment,
  MAX_LEVEL,
  act,
  newCompany,
  combos,
  advance,
  totals,
  siteProduction,
} from '../../baseline/economy.js';
import { rollPerks, starterPerks } from '../../baseline/perks.js';
import { randomStream } from '../../rolls.mjs';
import { near } from '../../layouts.mjs';
import { shared } from '../share/bonus.mjs';
import { cap } from '../strategy/rules.mjs';
import { relocate } from '../progression/ordered-fields.mjs';

export const fee = Math.ceil(64 * cap(-1));
export const minutes = [10, 15, 20, 30, 45, 60, 90, 120, 180, 360, 720, 1440];
const primary = {
  press: 'lemonadeRow',
  news: 'morningEdition',
  coffee: 'lunchRush',
  pizza: 'lunchRush',
  market: 'localSupply',
  factory: 'localSupply',
  tower: 'morningEdition',
};
const levelFees = Object.fromEntries(
  kinds.map((k) => [
    k,
    [0, 10, 15, 25].reduce((a, d) => {
      a[d] = Array.from(
        { length: 41 },
        (_, l) => l && { one: investment(k, l, 1, d).cost, five: investment(k, l, 5, d).cost },
      );
      return a;
    }, {}),
  ]),
);
const gift = (i, seed) => randomStream((Math.imul(seed + 41000, 0x21f0aaad) ^ Math.imul(i + 1, 0x735a2d97)) >>> 0);
function draw(board, seed) {
  const streams = Object.fromEntries(kinds.map((k, i) => [k, gift(i, seed)]));
  return board.nodes.map((n) => {
    const k = n.kind,
      random = streams[k];
    const rolls = n.price ? [random(), random(), random()] : [];
    let index = 0;
    const w = n.price ? rollPerks(k, n.chance, () => rolls[index++]) : starterPerks(k);
    return {
      kind: k,
      rolls,
      w,
      legendary: w.legendary || 1,
      level: 1,
      progress: 0,
      auto: false,
      owner: !!w[primary[k]],
      industrial: k === 'factory' ? rolls[2] < 0.3 : k === 'market' && !!w.sharedSpace,
    };
  });
}
const owners = (a, v) => a.some((i) => v[i].owner);
const industrial = (a, v) => a.some((i) => v[i].industrial);
function area(x, shops, base, share) {
  const s = shops[x.i];
  s.speed = owners(x.speed, shops) ? (s.kind === 'press' ? 1.5 : 1.25) : 1;
  s.discount = (owners(x.morning, shops) ? 15 : 0) + (industrial(x.industrial, shops) ? 10 : 0);
  s.sale = 100 * (owners(x.sale, shops) ? 1.2 : 1) * (share || s.kind === 'tower' ? base ** x.distinct : 1) - 100;
  refresh(s);
}
function refresh(s) {
  const a = production(s.kind, s.level, s.legendary);
  s.batch = Math.round((a.batch * (100 + s.sale)) / 100);
  s.period = a.period;
  s.capacity = a.capacity;
  s.rate = (s.batch * s.speed * 1000) / s.period;
  const quote = levelFees[s.kind][s.discount][s.level];
  s.one = quote.one;
  s.five = quote.five;
  s.roi = 0;
  s.gain = 0;
  if (s.level < MAX_LEVEL) {
    const b = production(s.kind, Math.min(MAX_LEVEL, s.level + 5), s.legendary);
    s.gain = (Math.round((b.batch * (100 + s.sale)) / 100) * s.speed * 1000) / b.period - s.rate;
    s.roi = s.gain / s.five;
  }
}

function gameAudit(board, shops, base, share) {
  const g = newCompany(0);
  assert(act(g, 'place', 'vault', [-20, -20]));
  // Reconstruct all links independently using current game sites. Only
  // the proposed effects are injected, never the simulated cash or clocks.
  function links(n) {
    const existing = shops.slice(0, n),
      sites = existing.map((s) => g.sites[s.id]);
    const nodes = sites.map((s, i) => ({
      ...s,
      i,
      types: [...new Set(sites.filter((t) => t.kind !== 'tower' && near(s, t)).map((t) => t.kind))],
    }));
    const sponsors = nodes.map((t) => t.kind === 'tower');
    const rate = nodes.map((t) => (t.kind === 'tower' ? base ** t.types.length : 1));
    const mult = share ? shared({ nodes }, { rate, sponsors }, undefined, base).rate : rate;
    const links = combos(g);
    for (let i = 0; i < n; i++) {
      const s = shops[i],
        k = s.kind,
        link = links.get(s.id);
      const nearBy = existing.filter((x, j) => i !== j && near(sites[i], sites[j]));
      if ((k === 'factory' || k === 'tower') && nearBy.some((x) => x.w.lunchRush)) link.speed += 0.25;
      if (link.groups.some((x) => x.active && x.recipe.key === 'sharedSpace')) link.upgrade -= 10;
      if (nearBy.some((x) => x.industrial)) link.upgrade += 10;
      link.sale = (100 + link.sale) * mult[i] - 100;
      assert.equal(s.speed, link.speed);
      assert.equal(s.discount, link.upgrade);
      assert.equal(s.sale, link.sale);
    }
  }
  return {
    build(i, cost) {
      const s = shops[i],
        a = board.nodes[i];
      const nearBy = shops.slice(0, i).filter((x) => near(g.sites[x.id], a));
      assert.equal(cost, nearBy.some((x) => x.industrial) ? Math.ceil(a.price * 0.9) : a.price);
      g.coins += a.price - cost;
      let j = 0;
      s.id = act(g, 'build', s.kind, a.plot, { random: () => s.rolls[j++] });
      assert(s.id);
      assert.deepEqual(g.sites[s.id].perks, s.w);
      links(i + 1);
    },
    move(b, v, n) {
      relocate(g, b.nodes.slice(0, n), board.nodes);
      board = b;
      shops = v;
      links(n);
    },
    buy(s, levels) {
      assert(levels ? act(g, 'invest', s.id, levels) : act(g, 'hire', s.id));
    },
    advance(now, count) {
      advance(g, now * 1000);
      for (let j = 0; j < count; j++) if (!shops[j].auto) act(g, 'collect', shops[j].id);
    },
    cash(v) {
      assert.equal(g.coins, v);
    },
    check(v, r, n) {
      assert.equal(g.coins, v);
      assert(Math.abs(totals(g).rate - r) < 0.01);
      for (let j = 0; j < n; j++) {
        const s = shops[j],
          live = g.sites[s.id];
        assert.equal(live.level, s.level);
        assert.equal(live.elapsed, s.progress);
        assert.equal(siteProduction(live).period, s.period);
      }
    },
  };
}

export function simulate(
  plans,
  seed,
  {
    mode = 'essential',
    limit = 3,
    seconds = 10,
    base = 1.31,
    share = true,
    capital = false,
    growth = false,
    later = null,
    onForty = null,
    onSaving = null,
    check = seed === 1,
  } = {},
) {
  const block = mode === 'common';
  let board = plans[mode],
    shops = draw(board, seed);
  const audit = check ? gameAudit(board, shops, base, share) : null;
  let n = 0,
    cash = 0,
    time = 0,
    rate = 0,
    extra = false,
    action = null,
    actions = 0;
  const r = {
    firstTower: null,
    firstBillion: null,
    staffed: null,
    first40: null,
    all40: null,
    save: null,
    feeAfter40: null,
    savingRate: null,
    maxedWhenSaving: null,
    firstFee: null,
    snap: [],
    actions: null,
  };
  function best(maxCost = Infinity, byGain = false) {
    let top = null,
      roi = 0;
    for (let i = 0; i < n; i++) {
      const s = shops[i];
      const value = byGain ? s.gain : s.roi;
      if (value > roi && s.five <= maxCost) {
        top = s;
        roi = value;
      }
    }
    return top;
  }
  function total() {
    let sum = 0,
      other = 0;
    for (let i = 0; i < n; i++) {
      const s = shops[i];
      sum += s.rate;
      if (s.kind !== 'tower') other += s.rate;
    }
    return { sum, share: (100 * other) / sum };
  }
  function income(dt) {
    let gain = 0;
    for (let i = 0; i < n; i++) {
      const s = shops[i];
      gain += Math.floor((s.progress + dt * 1000 * s.speed) / s.period) * s.batch;
    }
    return gain;
  }
  // The discrete clock can skip idle checks only when every shop is staffed.
  // Check income at both sides of the first affordable interval.
  function wait(cost, minimum = 0) {
    if (cash >= cost) return minimum;
    if (!shops[n - 1].auto) return seconds;
    let dt = Math.max(minimum, Math.ceil((cost - cash) / rate / seconds) * seconds);
    while (dt > minimum && cash + income(dt - seconds) >= cost) dt -= seconds;
    while (cash + income(dt) < cost) dt += seconds;
    return dt;
  }
  function gain(dt) {
    for (let i = 0; i < n; i++) {
      const s = shops[i];
      s.progress += dt * 1000 * s.speed;
      if (s.progress < s.period) continue;
      const count = Math.floor(s.progress / s.period);
      s.progress -= count * s.period;
      let money = count * s.batch;
      if (!s.auto && money >= s.capacity) {
        money = s.capacity;
        s.progress = 0;
      }
      cash = Math.min(Number.MAX_SAFE_INTEGER, cash + money);
    }
    time += dt;
    if (audit) {
      audit.advance(time, n);
      audit.cash(cash);
    }
    if (cash >= fee) r.firstFee ??= time;
  }
  function decide() {
    if (n && !shops[n - 1].auto) {
      const s = shops[n - 1];
      if (n <= board.opening && s.level < 5) return { cost: s.one, s, levels: 1 };
      return { cost: catalog[s.kind].hire, s, levels: 0 };
    }
    if (n < board.nodes.length) {
      if (extra) {
        extra = false;
        const s = best(cash, growth);
        if (s) {
          extra = capital && s.roi >= 1 / 120;
          return { cost: s.five, s, levels: 5 };
        }
      }
      const a = board.nodes[n];
      return {
        build: true,
        cost: Math.ceil((a.price * (a.supply.some((i) => i < n && shops[i].industrial) ? 90 : 100)) / 100),
      };
    }
    r.staffed ??= time;
    const s = best();
    // Once all are staffed, compare waiting for the Vault with buying the
    // best next +5 upgrade. Branch a copy of the current sales clocks only
    // for the fee deadline, then continue the main path to all level 40.
    if (r.save === null && (!s || Math.max(cash, s.five) + rate / s.roi >= fee)) {
      const dt = wait(fee);
      if (audit) {
        assert(cash + income(dt) >= fee);
        assert(dt === 0 || cash + income(dt - seconds) < fee);
      }
      r.save = time + dt;
      if (later && time < 3600 && r.save > 3600)
        r.save = 3600 + Math.ceil((r.save - 3600) / later.seconds) * later.seconds;
      r.savingRate = rate;
      if (onSaving)
        onSaving({
          board,
          shops: shops.map((s) => ({ ...s, w: { ...s.w }, rolls: [...s.rolls] })),
          rate: total().sum,
          time: r.save,
          cash: cash + income(r.save - time),
        });
      r.maxedWhenSaving = shops.filter((x) => x.level === MAX_LEVEL).length;
      r.bankAtSave = cash;
    }
    if (!s) return null;
    // If actions are scarce, an affordable, large absolute gain may be
    // preferable to a small purchase with a better return per dollar.
    const chosen = (growth && best(cash, true)) || s;
    return { cost: chosen.five, s: chosen, levels: 5 };
  }
  function doAction(a) {
    actions++;
    cash -= a.cost;
    assert(cash >= 0 && Number.isSafeInteger(cash));
    if (a.build) {
      const s = shops[n++];
      if (s.kind === 'tower') r.firstTower ??= time;
      for (const x of board.stages[n]) area(x, shops, base, share);
      rate = total().sum;
      if (audit) audit.build(n - 1, a.cost);
    } else {
      const s = a.s;
      if (audit) audit.buy(s, a.levels);
      if (a.levels === 0) {
        s.auto = true;
        if (block && board === plans.common && n === board.opening) {
          const old = shops;
          board = plans.essential;
          shops = draw(board, seed);
          n = board.opening;
          for (let i = 0; i < n; i++) shops[i] = old[plans.mapping[i]];
          for (let j = 1; j <= n; j++) for (const x of board.stages[j]) area(x, shops, base, share);
          rate = total().sum;
          if (audit) audit.move(board, shops, n);
        }
        extra = n >= board.opening;
      } else {
        const old = s.period;
        rate -= s.rate;
        s.level = Math.min(MAX_LEVEL, s.level + a.levels);
        refresh(s);
        rate += s.rate;
        s.progress = Math.floor((4 * s.progress * s.period) / old) / 4;
        if (s.level === MAX_LEVEL) r.first40 ??= time;
      }
    }
    if (audit) audit.check(cash, rate, n);
  }
  function snapUntil(t) {
    while (r.snap.length < minutes.length && minutes[r.snap.length] * 60 < t) {
      const x = total();
      r.snap.push({
        rate: x.sum,
        share: x.share,
        sites: n,
        towers: shops.slice(0, n).filter((s) => s.kind === 'tower').length,
      });
    }
  }
  action = decide();
  while (action) {
    let left = limit || Infinity;
    if (later && time === 3600) {
      assert.equal(r.staffed !== null, true);
      seconds = later.seconds;
      limit = later.limit;
    }
    while (action && action.cost <= cash && left-- > 0) {
      doAction(action);
      action = decide();
    }
    if (later && time === 3600) r.actionsBeforeVisits = actions;
    if (rate >= 1e9) r.firstBillion ??= time;
    if (!action) break;
    let dt = wait(action.cost, seconds);
    if (later && time < 3600 && time + dt > 3600) dt = 3600 - time;
    snapUntil(time + dt);
    gain(dt);
  }
  snapUntil(Infinity);
  assert.equal(shops.length, n);
  assert(shops.every((s) => s.level === MAX_LEVEL && s.auto));
  r.finalRate = total().sum;
  r.finalShare = total().share;
  r.actions = actions;
  r.all40 = time;
  // Keep the geometry read-only. Copy each shop before the audit advances
  // the original clocks to the first affordable fee. Times are in seconds.
  if (onForty)
    onForty({
      board,
      shops: shops.map((s) => ({ ...s, w: { ...s.w }, rolls: [...s.rolls] })),
      rate: r.finalRate,
      time,
      cash,
    });
  const dt = wait(fee);
  r.feeAfter40 = time + dt;
  if (audit) {
    assert(dt === 0 || cash + income(dt - seconds) < fee);
    gain(dt);
    audit.check(cash, rate, n);
    assert(cash >= fee);
  }
  r.firstFee ??= r.feeAfter40;
  assert(r.firstFee <= r.feeAfter40);
  return r;
}
