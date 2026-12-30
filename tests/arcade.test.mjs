import { test, equal, deepEqual, notEqual, ok, dispatch, shops, checkFields } from './session.mjs';
import { round, games, cluster, multiplier } from '../src/minigames/games.js';
import { controls } from '../src/minigames/input.js';
import { ROUND_LIMIT } from '../src/mechanics/rush.js';
import { random } from '../src/scenery/noise.js';

const fixed = (kind, value = 0) => round(kind, () => value);
const seeded = (kind, seed) => round(kind, random(seed));

// Run the dialog's actual controls against a focusable board and a manual clock.
function board(kind) {
  const { game, tap, update } = fixed(kind);
  const field = new EventTarget();
  const moves = [];
  let focus = 0, now = 0;
  const keys = Array.from({ length: game.cells?.length ?? game.buttons ?? 1 }, (_, i) => ({
    dataset: { tap: String(i) },
    focus() { focus = i; },
  }));
  field.querySelectorAll = () => keys;
  field.closest = () => keys[focus];
  field.classList = { add() {}, remove() {} };
  const stop = controls(field, game, (i) => {
    moves.push(i);
    tap(i, now);
  });
  const touch = { pointerType: 'touch', pointerId: 1, isPrimary: true, button: 0 };
  function send(type, t, details) {
    now = t;
    return dispatch(field, type, { ...touch, timeStamp: t, ...details }, true);
  }
  return {
    game, moves, update, send, stop, focus: () => focus,
    down: send.bind(null, 'pointerdown'), up: send.bind(null, 'pointerup'),
  };
}

test('a touch fires on contact. Compatibility clicks, modified presses and disposed listeners stay silent', () => {
  const { send, down, up, moves, stop } = board('pizza');
  ok(down(0));
  up(220);
  send('click', 225, { detail: 1 });
  send('click', 226, { detail: 0 });
  down(250, { button: 2, pointerType: 'mouse' });
  down(280, { ctrlKey: true });
  deepEqual(moves, [0]);
  send('click', 300, { pointerType: '', detail: 0 });
  down(325, { pointerId: 2, isPrimary: false });
  deepEqual(moves, [0, 0, 0]);
  stop();
  send('click', 350, { pointerType: '', detail: 0 });
  down(360);
  send('keydown', 370, { key: 'Enter' });
  equal(moves.length, 3);
});

test('fast keyboard sequences work without auto-repeat or arrow wrapping at a row edge', () => {
  for (const [kind, columns, count] of [
    ['news', 3, 6],
    ['pizza', 4, 4],
    ['press', 5, 0],
    ['tower', 4, 0],
    ['market', 4, 0],
  ]) {
    const { send, moves, focus } = board(kind);
    const press = (key, opts) => send('keydown', 15, { key, ...opts });
    for (let i = 0; i < columns; i++) press('ArrowRight');
    equal(focus(), columns - 1);
    press('ArrowDown');
    equal(focus(), (kind === 'pizza' ? columns : columns * 2) - 1);
    press('ArrowUp');
    press('ArrowLeft');
    equal(focus(), columns - 2);
    for (const key of ['Enter', ' ']) {
      ok(press(key));
      ok(press(key, { repeat: true }));
      equal(press(key, { metaKey: true }), false);
    }
    for (let i = 1; i <= 7; i++) press(String(i));
    deepEqual(moves, [columns - 2, columns - 2, ...Array(count).keys()]);
  }
});

test('short taps toggle coffee, a held press stops on its own release and another finger cannot end it', () => {
  const { game, send, down, up, moves } = board('coffee');
  down(0);
  up(130);
  equal(game.start, 0);
  down(760);
  up(1200);
  checkFields(game, { start: null, score: 140 });
  down(1300);
  down(1600, { pointerId: 2, isPrimary: false });
  up(1750, { pointerId: 2 });
  equal(game.start, 1300);
  up(2040);
  equal(game.score, 280);
  send('keydown', 2200, { key: ' ' });
  send('keydown', 2640, { key: ' ', repeat: true });
  send('keyup', 2910, { key: ' ' });
  equal(game.score, 420);
  deepEqual(moves, Array(6).fill(0));
});

test('lost contact, focus loss and overflow never turn a late release into a second move', () => {
  for (const event of ['lostpointercapture', 'pointercancel', 'focusout', 'overflow']) {
    const { game, down, up, send, update, moves } = board('coffee');
    down(0);
    if (event === 'overflow') update(2000);
    else send(event, 460);
    up(2100);
    deepEqual(moves, [0]);
    update(2150);
    checkFields(game, { start: null, end: 19000, score: 0 });
  }
});

function biggest(g) {
  return g.cells
    .map((v, i) => (v === g.fruit ? cluster(g.cells, i) : []))
    .sort((a, b) => b.length - a.length)[0];
}

test('every shop has a 20-second score chase, a first-action clock and one terminal outcome', () => {
  deepEqual(Object.keys(games), shops);
  equal(new Set(shops.map((kind) => round(kind).game.title)).size, shops.length);
  for (const kind of shops) {
    const { game: g, update, tap } = seeded(kind, 1);
    checkFields(g, { end: null, goal: 2000, seconds: 20 });
    update(3500);
    for (const index of [-1, 0.5, NaN, 30]) tap(index, 3800);
    for (const time of [-50, 100, NaN, Infinity]) tap(0, time);
    equal(g.end, null);
    tap(0, 4000);
    equal(g.end, 24000 - (g.feedback?.points < 0 ? 1000 : 0));
    if (kind === 'coffee') tap(0, 4000 + g.line * g.rate);
    update(g.end - 1);
    equal(g.result, null);
    tap(0, g.end, g.end - 16);
    equal(g.result, 'time');
    const finished = JSON.stringify(g);
    for (let i = 0; i < 25; i++) tap(i % 3, g.end + i * 700);
    equal(JSON.stringify(g), finished);
    const idle = round(kind);
    idle.update(ROUND_LIMIT);
    checkFields(idle.game, { result: 'time', end: null });
  }
  const late = round('coffee');
  late.tap(0, ROUND_LIMIT - 100);
  equal(late.game.end, ROUND_LIMIT);
  late.update(ROUND_LIMIT);
  equal(late.game.result, 'time');
});

test('rapid clean hits earn multipliers. Waiting and mistakes break chains without blocking corrections', () => {
  const { game: g, update, tap } = seeded('tower', 52);
  const floor = (n, t) => tap(g.cells.indexOf(n), t);
  for (let i = 1; i <= 8; i++) {
    const before = g.score;
    const button = g.cells.indexOf(i);
    tap(button, 25 * i);
    tap(button, 25 * i);
    equal(g.chain, i);
    equal(g.score - before, i < 4 ? 30 : i < 8 ? 45 : 60);
  }
  equal(multiplier(g.chain), 2);
  update(g.until - 1);
  equal(g.chain, 8);
  update(g.until);
  equal(g.chain, 0);
  const { end } = g;
  floor(11, 1400);
  floor(11, 1425);
  equal(g.end, end - 1000);
  floor(9, 1425);
  equal(g.chain, 1);
  equal(g.feedback.points, 30);
  floor(12, 1500);
  checkFields(g, { chain: 0, end: end - 2000 });
});

test('citrus orders use edge neighbours, always have a group and keep untouched columns stable', () => {
  const cells = Array.from({ length: 20 }, (_, i) => i + 1);
  for (const i of [4, 5, 8, 9, 12]) cells[i] = 0;
  for (const [index, group] of [[4, [4, 9, 8]], [5, [5]], [12, [12]], [20, []]])
    deepEqual(cluster(cells, index), group);
  for (let seed = 0; seed < 128; seed++) {
    const { game: g, tap } = seeded('press', seed);
    for (let k = 0; k < 40; k++) {
      const best = biggest(g);
      ok(best.length >= 2);
      const before = [...g.cells], score = g.score;
      tap(best[0], k * 355);
      ok(g.score > score);
      equal(g.feedback.base, 40 + 14 * Math.min(3, best.length - 2));
      equal(g.cells.length, 20);
      const columns = new Set(best.map((i) => i % 5));
      for (let j = 0; j < 20; j++) {
        ok(g.cells[j] >= 0 && g.cells[j] < 4);
        if (!columns.has(j % 5)) equal(g.cells[j], before[j]);
      }
      tap(best[0], k * 355 + 30);
      equal(g.hits, k + 1);
    }
  }
});

test('a red flag honors the last visible frame, forgives a recent switch and accelerates with hits', () => {
  const { game: g, update, tap } = seeded('news', 188);
  const first = g.target;
  update(g.change - 10);
  tap(first, g.change + 10, g.change - 10);
  equal(g.hits, 1);
  const second = g.target;
  notEqual(second, first);
  tap(second, g.lock - 1);
  equal(g.hits, 1);
  const { end } = g;
  update(g.change);
  notEqual(g.target, second);
  notEqual(g.target, g.decoy);
  tap(second, g.switched + 50);
  equal(g.end, end);
  tap(g.decoy, g.switched + 215);
  equal(g.end, end - 1000);
  for (let i = 0; i < 26; i++) {
    const target = g.target;
    tap(target, g.switched + 345);
    notEqual(g.target, target);
    equal(g.feedback.base, 60);
  }
  equal(g.change - g.switched, 570);
});

test('pizza accepts repeated toppings and immediate corrections. The next ticket grows and replaces the last', () => {
  const { game: g, tap, update } = fixed('pizza');
  tap(1, 200);
  for (let i = 0; i < 15; i++) {
    const { order } = g;
    equal(order.length, Math.min(6, i + 4));
    let t = Math.max(200, g.lock);
    for (const item of order) tap(item, (t += 35));
    checkFields(g, { index: order.length, served: i + 1 });
    equal(g.feedback.base, 54);
    tap(1, g.lock - 1);
    equal(g.end, 19200);
    update(g.lock);
    notEqual(g.order, order);
    equal(g.index, 0);
  }
});

test('pouring scores both band edges, rewards precision, and charges only once at overflow', () => {
  for (const off of [-10, 0, 10]) {
    const { game: g, update, tap } = fixed('coffee');
    tap(0, 100);
    const edge = 100 + (g.line + off) * g.rate;
    update(edge);
    tap(0, edge + 16, edge);
    equal(g.feedback.points, off === 0 ? 140 : 90);
    checkFields(g, { start: null, fill: g.lastLine + off });
    ok(g.radius < 10 && g.rate < 20);
    tap(0, edge + 55);
    tap(0, g.start + g.rate * 100);
    checkFields(g, { start: null, fill: 100, end: 19100 });
    tap(0, g.feedback.t + 60);
    notEqual(g.start, null);
  }
});

test('the next crate interrupts a mismatch. Only mismatches between known items cost time', () => {
  const { game: g, tap, update } = fixed('market', 0.999);
  equal(new Set(g.cells).size, 6);
  ok(g.cells.every((n) => g.cells.indexOf(n) !== g.cells.lastIndexOf(n)));
  tap(0, 0);
  tap(0, 35);
  deepEqual(g.open, [0]);
  tap(1, 60);
  const { hide } = g;
  deepEqual(g.open, [0, 1]);
  tap(2, 200);
  deepEqual(g.open, [2]);
  update(hide);
  deepEqual(g.open, [2]);
  tap(8, hide);
  equal(g.score, 100);
  tap(2, hide + 5);
  const expiry = g.until;
  tap(3, hide + 30);
  tap(4, hide + 55);
  checkFields(g, { chain: 1, until: expiry, end: 20000 });
  tap(0, hide + 105);
  tap(1, hide + 155);
  checkFields(g, { end: 19000, chain: 0 });
  update(g.hide);
  deepEqual(g.open, []);
  const old = g.cells;
  let t = g.hide;
  for (const id of [0, 1, 3, 4, 5]) {
    tap(id, (t += 100));
    tap(id + 6, (t += 100));
  }
  equal(g.feedback.base, 240);
  equal(g.found.length, 12);
  update(g.lock);
  notEqual(g.cells, old);
  deepEqual(g.found, []);
  equal(g.seen.size, 0);
});

test('the crane scores what was visible, limits stale aim and never drops twice in one flight', () => {
  const { game, update, tap } = fixed('factory');
  update(740);
  equal(game.aligned, true);
  const shown = game.x;
  tap(0, 785, 740);
  checkFields(game, { drop: shown, score: 70 });
  tap(0, 810);
  equal(game.hits, 1);
  const stalled = fixed('factory');
  stalled.update(630);
  stalled.tap(0, 1150, 630);
  checkFields(stalled.game, { score: 0, end: 20150 });
});

test('the lift alternates up and down on new panels, keeping score across shuffles', () => {
  const { game: g, tap, update } = seeded('tower', 13);
  for (let pass = 0; pass < 5; pass++) {
    const panel = g.cells;
    equal(new Set(panel).size, 12);
    for (let j = 0; j < 12; j++) {
      const next = pass % 2 ? 12 - j : j + 1;
      equal(g.next, next);
      tap(g.cells.indexOf(next), pass * 3000 + j * 200);
    }
    equal(g.index, 12);
    equal(g.feedback.base, 86);
    update(g.lock);
    notEqual(g.cells, panel);
    equal(g.hits, (pass + 1) * 12);
  }
});

// Original quotas and clean moves. Both speeds aim alike, even after a shuffle.
const players = {
  press: [6, g => biggest(g)[0]],
  news: [8, g => g.target],
  pizza: [15, g => g.order[g.index]],
  tower: [12, g => g.cells.indexOf(g.next)],
  market: [6], coffee: [3], factory: [5],
};

function scoreRun(kind, delay, seed) {
  const { game: g, tap, update } = seeded(kind, seed);
  let t = 0, crossed = null;
  const [quota, aim] = players[kind];
  while (!g.result) {
    t = Math.max(t + delay, g.lock);
    update(t);
    if (g.result) break;
    const before = g.score;
    if (aim) tap(aim(g), t);
    else if (kind === 'market') {
      const i = g.cells.findIndex((_, k) => !g.found.includes(k));
      tap(i, t);
      tap(g.cells.lastIndexOf(g.cells[i]), (t += 180));
    } else if (kind === 'coffee') {
      tap(0, t);
      tap(0, (t += g.line * g.rate));
    } else if (kind === 'factory') {
      while (!g.result && g.error > 1.5) update((t += 16));
      tap(0, t);
    }
    if (g.result) break;
    ok(g.score > before, kind);
    if (g.hits <= quota) ok(g.score < g.goal, kind);
    if (g.score >= g.goal) crossed ??= g.score;
  }
  ok(g.end <= ROUND_LIMIT);
  equal(g.result, crossed ? 'won' : 'time');
  if (crossed) ok(g.score > crossed, kind + ' should keep scoring after the goal');
  const final = g.score;
  tap(0, t + 100);
  update(ROUND_LIMIT);
  equal(g.score, final);
  return g.result;
}

test('every game needs sustained speed and rewards further play after reaching 2,000', () => {
  for (const kind of shops) {
    for (const seed of [1, 7, 132, 476, 939]) {
      equal(scoreRun(kind, 290, seed), 'won', kind);
      equal(scoreRun(kind, 2100, seed), 'time', kind);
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
      ok(Math.abs(g.stack.at(-1) - 50) <= g.reach);
      ok(g.stack.length <= 5);
    }
    if (g.result === 'won') wins++;
  }
  ok(wins < 5, wins + ' wins without aiming');
});

test('exactly 2,000 secures a win even if a later mistake ends the round', () => {
  const { game: g, tap, update } = seeded('news', 31);
  for (let i = 0; i < 20; i++) {
    const reaction = [0, 17, 18].includes(i) ? 435 : 335;
    tap(g.target, g.switched + reaction);
  }
  checkFields(g, { score: g.goal, result: null });
  update(g.end - 400);
  tap(g.decoy, g.end - 300);
  checkFields(g, { chain: 0, result: 'won', score: g.goal });
});

test('the flag, swing and fill depend on elapsed time across fast, slow and skipped frames', () => {
  function sample(hz) {
    const dt = 1000 / hz;
    function play(game, from, to) {
      for (let t = from + dt; t < to; t += dt) game.update(t);
      game.update(to);
    }
    const crane = seeded('factory', 308);
    const paper = seeded('news', 92);
    const coffee = seeded('coffee', 44);
    coffee.tap(0, 0);
    paper.tap(paper.game.target, 0);
    for (const game of [crane, coffee, paper]) play(game, 0, 1234);
    const { x, aligned } = crane.game;
    const { fill, inBand } = coffee.game;
    play(paper, 1234, 18412);
    const { target, decoy, change, chain } = paper.game;
    return { x, aligned, fill, inBand, target, decoy, change, chain };
  }
  const baseline = sample(60);
  for (const hz of [1, 15, 30, 90, 120, 144]) deepEqual(sample(hz), baseline);
});
