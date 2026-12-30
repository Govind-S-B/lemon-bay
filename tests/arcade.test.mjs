import { test, assert } from './fixtures.mjs';
import { shops } from '../game/economy.js';
import { games, round, cluster, multiplier } from '../game/arcade/games.js';
import { ROUND_LIMIT } from '../game/rush.js';

function random(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

function biggest(g) {
  return g.cells
    .map((v, i) => (v === g.fruit ? cluster(g.cells, i) : []))
    .sort((a, b) => b.length - a.length)[0];
}

test('every shop has a 20-second score chase, a first-action clock and one terminal outcome', () => {
  assert.deepEqual(Object.keys(games), shops);
  assert.equal(new Set(shops.map((kind) => round(kind).game.title)).size, shops.length);
  for (const kind of shops) {
    const { game: g, update, tap } = round(kind, random(1));
    assert.equal(g.end, null);
    assert.equal(g.goal, 2000);
    assert.equal(g.seconds, 20);
    update(3500);
    for (const index of [-1, 0.5, NaN, 30]) tap(index, 3800);
    for (const time of [-50, 100, NaN, Infinity]) tap(0, time);
    assert.equal(g.end, null);
    tap(0, 4000);
    assert.equal(g.end, 24000 - (g.feedback?.points < 0 ? 1000 : 0));
    if (kind === 'coffee') tap(0, 4000 + g.line * g.rate);
    update(g.end - 1);
    assert.equal(g.result, null);
    tap(0, g.end, g.end - 16);
    assert.equal(g.result, 'time');
    const finished = JSON.stringify(g);
    for (let i = 0; i < 25; i++) tap(i % 3, g.end + i * 700);
    assert.equal(JSON.stringify(g), finished);
    const idle = round(kind);
    idle.update(ROUND_LIMIT);
    assert.equal(idle.game.result, 'time');
    assert.equal(idle.game.end, null);
  }
  const late = round('coffee');
  late.tap(0, ROUND_LIMIT - 100);
  assert.equal(late.game.end, ROUND_LIMIT);
  late.update(ROUND_LIMIT);
  assert.equal(late.game.result, 'time');
});

test('rapid clean hits earn multipliers. Waiting and mistakes break chains without blocking corrections', () => {
  const { game: g, update, tap } = round('tower', random(52));
  for (let i = 1; i <= 8; i++) {
    const before = g.score;
    const button = g.cells.indexOf(i);
    tap(button, 25 * i);
    tap(button, 25 * i);
    assert.equal(g.chain, i);
    assert.equal(g.score - before, i < 4 ? 30 : i < 8 ? 45 : 60);
  }
  assert.equal(multiplier(g.chain), 2);
  update(g.until - 1);
  assert.equal(g.chain, 8);
  update(g.until);
  assert.equal(g.chain, 0);
  const end = g.end;
  tap(g.cells.indexOf(11), 1400);
  tap(g.cells.indexOf(11), 1425);
  assert.equal(g.end, end - 1000);
  tap(g.cells.indexOf(9), 1425);
  assert.equal(g.chain, 1);
  assert.equal(g.feedback.points, 30);
  tap(g.cells.indexOf(12), 1500);
  assert.equal(g.chain, 0);
  assert.equal(g.end, end - 2000);
});

test('citrus orders use edge neighbours, always have a group and keep untouched columns stable', () => {
  const cells = Array.from({ length: 20 }, (_, i) => i + 1);
  for (const i of [4, 5, 8, 9, 12]) cells[i] = 0;
  assert.deepEqual(cluster(cells, 4), [4, 9, 8]);
  assert.deepEqual(cluster(cells, 5), [5]);
  assert.deepEqual(cluster(cells, 12), [12]);
  assert.deepEqual(cluster(cells, 20), []);
  for (let seed = 0; seed < 128; seed++) {
    const { game: g, tap } = round('press', random(seed));
    for (let k = 0; k < 40; k++) {
      const best = biggest(g);
      assert.ok(best.length >= 2);
      const before = [...g.cells],
        score = g.score;
      tap(best[0], k * 355);
      assert.ok(g.score > score);
      assert.equal(g.feedback.base, 40 + 14 * Math.min(3, best.length - 2));
      assert.equal(g.cells.length, 20);
      const columns = new Set(best.map((i) => i % 5));
      for (let j = 0; j < 20; j++) {
        assert.ok(g.cells[j] >= 0 && g.cells[j] < 4);
        if (!columns.has(j % 5)) assert.equal(g.cells[j], before[j]);
      }
      tap(best[0], k * 355 + 30);
      assert.equal(g.hits, k + 1);
    }
  }
});

test('a red flag honors the last visible frame, forgives a recent switch and accelerates with hits', () => {
  const { game: g, update, tap } = round('news', random(188));
  const first = g.target;
  update(g.change - 10);
  tap(first, g.change + 10, g.change - 10);
  assert.equal(g.hits, 1);
  const second = g.target;
  assert.notEqual(second, first);
  tap(second, g.lock - 1);
  assert.equal(g.hits, 1);
  const end = g.end;
  update(g.change);
  assert.notEqual(g.target, second);
  assert.notEqual(g.target, g.decoy);
  tap(second, g.switched + 50);
  assert.equal(g.end, end);
  tap(g.decoy, g.switched + 215);
  assert.equal(g.end, end - 1000);
  for (let i = 0; i < 26; i++) {
    const target = g.target;
    tap(target, g.switched + 345);
    assert.notEqual(g.target, target);
    assert.equal(g.feedback.base, 60);
  }
  assert.equal(g.change - g.switched, 570);
});

test('pizza accepts repeated toppings and immediate corrections. The next ticket grows and replaces the last', () => {
  const { game: g, tap, update } = round('pizza', () => 0);
  tap(1, 200);
  for (let i = 0; i < 15; i++) {
    const order = g.order;
    assert.equal(order.length, Math.min(6, i + 4));
    let t = Math.max(200, g.lock);
    for (const item of order) tap(item, (t += 35));
    assert.equal(g.index, order.length);
    assert.equal(g.served, i + 1);
    assert.equal(g.feedback.base, 54);
    tap(1, g.lock - 1);
    assert.equal(g.end, 19200);
    update(g.lock);
    assert.notEqual(g.order, order);
    assert.equal(g.index, 0);
  }
});

test('pouring scores both band edges, rewards precision, and charges only once at overflow', () => {
  for (const off of [-10, 0, 10]) {
    const { game: g, update, tap } = round('coffee', () => 0);
    tap(0, 100);
    const edge = 100 + (g.line + off) * g.rate;
    update(edge);
    tap(0, edge + 16, edge);
    assert.equal(g.feedback.points, off === 0 ? 140 : 90);
    assert.equal(g.start, null);
    assert.equal(g.fill, g.lastLine + off);
    assert.ok(g.radius < 10 && g.rate < 20);
    tap(0, edge + 55);
    tap(0, g.start + g.rate * 100);
    assert.equal(g.start, null);
    assert.equal(g.fill, 100);
    assert.equal(g.end, 19100);
    tap(0, g.feedback.t + 60);
    assert.notEqual(g.start, null);
  }
});

test('the next crate interrupts a mismatch. Only mismatches between known items cost time', () => {
  const { game: g, tap, update } = round('market', () => 0.999);
  assert.equal(new Set(g.cells).size, 6);
  assert.ok(g.cells.every((n) => g.cells.indexOf(n) !== g.cells.lastIndexOf(n)));
  tap(0, 0);
  tap(0, 35);
  assert.deepEqual(g.open, [0]);
  tap(1, 60);
  const hide = g.hide;
  assert.deepEqual(g.open, [0, 1]);
  tap(2, 200);
  assert.deepEqual(g.open, [2]);
  update(hide);
  assert.deepEqual(g.open, [2]);
  tap(8, hide);
  assert.equal(g.score, 100);
  tap(2, hide + 5);
  const expiry = g.until;
  tap(3, hide + 30);
  tap(4, hide + 55);
  assert.equal(g.chain, 1);
  assert.equal(g.until, expiry);
  assert.equal(g.end, 20000);
  tap(0, hide + 105);
  tap(1, hide + 155);
  assert.equal(g.end, 19000);
  assert.equal(g.chain, 0);
  update(g.hide);
  assert.deepEqual(g.open, []);
  const old = g.cells;
  let t = g.hide;
  for (const id of [0, 1, 3, 4, 5]) {
    tap(id, (t += 100));
    tap(id + 6, (t += 100));
  }
  assert.equal(g.feedback.base, 240);
  assert.equal(g.found.length, 12);
  update(g.lock);
  assert.notEqual(g.cells, old);
  assert.deepEqual(g.found, []);
  assert.equal(g.seen.size, 0);
});

test('the crane scores what was visible, limits stale aim and never drops twice in one flight', () => {
  const crane = round('factory', () => 0);
  crane.update(740);
  assert.equal(crane.game.aligned, true);
  const shown = crane.game.x;
  crane.tap(0, 785, 740);
  assert.equal(crane.game.drop, shown);
  assert.equal(crane.game.score, 70);
  crane.tap(0, 810);
  assert.equal(crane.game.hits, 1);
  const stalled = round('factory', () => 0);
  stalled.update(630);
  stalled.tap(0, 1150, 630);
  assert.equal(stalled.game.score, 0);
  assert.equal(stalled.game.end, 20150);
});

test('the lift alternates up and down on new panels, keeping score across shuffles', () => {
  const { game: g, tap, update } = round('tower', random(13));
  for (let pass = 0; pass < 5; pass++) {
    const panel = g.cells;
    assert.equal(new Set(panel).size, 12);
    for (let j = 0; j < 12; j++) {
      const next = pass % 2 ? 12 - j : j + 1;
      assert.equal(g.next, next);
      tap(g.cells.indexOf(next), pass * 3000 + j * 200);
    }
    assert.equal(g.index, 12);
    assert.equal(g.feedback.base, 86);
    update(g.lock);
    assert.notEqual(g.cells, panel);
    assert.equal(g.hits, (pass + 1) * 12);
  }
});

// A clean player who keeps acting after each shuffle. Use the same aim and
// choices for the slower player, giving them time to lose their streak.
function scoreRun(kind, delay, seed) {
  const { game: g, tap, update } = round(kind, random(seed));
  let t = 0,
    crossed = null;
  const oldQuota = { press: 6, news: 8, pizza: 15, coffee: 3, market: 6, factory: 5, tower: 12 };
  while (!g.result) {
    t = Math.max(t + delay, g.lock);
    update(t);
    if (g.result) break;
    const before = g.score;
    if (kind === 'press') tap(biggest(g)[0], t);
    if (kind === 'news') tap(g.target, t);
    if (kind === 'pizza') tap(g.order[g.index], t);
    if (kind === 'tower') tap(g.cells.indexOf(g.next), t);
    if (kind === 'market') {
      const i = g.cells.findIndex((_, k) => !g.found.includes(k));
      tap(i, t);
      tap(g.cells.lastIndexOf(g.cells[i]), (t += 180));
    }
    if (kind === 'coffee') {
      tap(0, t);
      tap(0, (t += g.line * g.rate));
    }
    if (kind === 'factory') {
      while (!g.result && g.error > 1.5) update((t += 16));
      tap(0, t);
    }
    if (g.result) break;
    assert.ok(g.score > before, kind);
    if (g.hits <= oldQuota[kind]) assert.ok(g.score < g.goal, kind);
    if (g.score >= g.goal) crossed ??= g.score;
  }
  assert.ok(g.end <= ROUND_LIMIT);
  assert.equal(g.result, crossed ? 'won' : 'time');
  if (crossed) assert.ok(g.score > crossed, kind + ' should keep scoring after the goal');
  const final = g.score;
  tap(0, t + 100);
  update(ROUND_LIMIT);
  assert.equal(g.score, final);
  return g.result;
}

test('every game needs sustained speed and rewards further play after reaching 2,000', () => {
  for (const kind of shops) {
    for (const seed of [1, 7, 132, 476, 939]) {
      assert.equal(scoreRun(kind, 290, seed), 'won', kind);
      assert.equal(scoreRun(kind, 2100, seed), 'time', kind);
    }
  }
});

test('a repeating drop rhythm does not track the crane, even on a long run', () => {
  let wins = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const rng = random(seed * 45145);
    const { game: g, tap } = round('factory', rng);
    for (let t = 1000 * rng(); !g.result; t += 760) {
      tap(0, t);
      assert.ok(Math.abs(g.stack.at(-1) - 50) <= g.reach);
      assert.ok(g.stack.length <= 5);
    }
    if (g.result === 'won') wins++;
  }
  assert.ok(wins < 5, wins + ' wins without aiming');
});

test('exactly 2,000 secures a win even if a later mistake ends the round', () => {
  const { game: g, tap, update } = round('news', random(31));
  for (let i = 0; i < 20; i++) {
    const reaction = [0, 17, 18].includes(i) ? 435 : 335;
    tap(g.target, g.switched + reaction);
  }
  assert.equal(g.score, g.goal);
  assert.equal(g.result, null);
  update(g.end - 400);
  tap(g.decoy, g.end - 300);
  assert.equal(g.chain, 0);
  assert.equal(g.result, 'won');
  assert.equal(g.score, g.goal);
});

test('the flag, swing and fill depend on elapsed time across fast, slow and skipped frames', () => {
  function sample(hz) {
    const crane = round('factory', random(308));
    const paper = round('news', random(92));
    const coffee = round('coffee', random(44));
    coffee.tap(0, 0);
    paper.tap(paper.game.target, 0);
    for (const game of [crane, coffee, paper]) {
      for (let t = 1000 / hz; t < 1234; t += 1000 / hz) game.update(t);
      game.update(1234);
    }
    const { x, aligned } = crane.game;
    const { fill, inBand } = coffee.game;
    for (let t = 1234 + 1000 / hz; t < 18412; t += 1000 / hz) paper.update(t);
    paper.update(18412);
    const { target, decoy, change, chain } = paper.game;
    return { x, aligned, fill, inBand, target, decoy, change, chain };
  }
  const baseline = sample(60);
  for (const hz of [1, 15, 30, 90, 120, 144]) assert.deepEqual(sample(hz), baseline);
});
