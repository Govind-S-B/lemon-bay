import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { act, advance, comboPreview, combos, newCompany } from '../game/economy.js';
import { rushPins } from '../game/rush-ui.js';
import { OPEN, DEPART, RUSH_TIME } from '../game/rush.js';
import { perkDistrict } from './villages.mjs';
import { villageUI } from '../game/ui.js';

// The actual app, including its camera, renderer scheduling and town, runs
// against a controllable clock. Only rasterization and DOM layout are mocked.
class Element extends EventTarget {
  open = false;
  children = [];
  refs = new Map();
  dataset = {};
  style = {};
  classList = {
    names: new Set(),
    add(name) { this.names.add(name); },
    remove(name) { this.names.delete(name); },
    contains(name) { return this.names.has(name); },
    toggle(name, on = !this.contains(name)) {
      if (on) this.add(name);
      else this.remove(name);
      return on;
    },
  };
  insertAdjacentHTML(where, html) {
    const current = this.innerHTML || '';
    if (where === 'afterbegin') this.innerHTML = html + current;
    else if (where === 'beforeend') this.innerHTML = current + html;
    else assert.fail('unsupported insertion point ' + where);
  }
  querySelector(key) {
    if (!this.refs.has(key)) this.refs.set(key, new Element());
    return this.refs.get(key);
  }
  setAttribute() {}
  animate() {}
  append(child) {
    this.children.push(child);
    child.parent = this;
  }
  appendChild(child) {
    this.append(child);
  }
  remove() {
    this.parent.children.splice(this.parent.children.indexOf(this), 1);
  }
  setPointerCapture() {
    this.captured = true;
  }
  hasPointerCapture() {
    return this.captured;
  }
  releasePointerCapture() {
    this.captured = false;
  }
  getBoundingClientRect() {
    return { left: 0, top: 0, width: innerWidth, height: innerHeight };
  }
}
function setup(t, storage = { getItem: () => null }) {
  const root = new Element();
  const globals = {
    document: Object.assign(root, {
      body: new Element(),
      head: new Element(),
      createElement: () => new Element(),
    }),
    window: Object.assign(new EventTarget(), { devicePixelRatio: 1 }),
    localStorage: storage,
    innerWidth: 1440,
    innerHeight: 903,
  };
  function install(props) {
    for (const [key, value] of Object.entries(props)) {
      const old = Object.getOwnPropertyDescriptor(globalThis, key);
      Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
      t.after(() => {
        if (old) Object.defineProperty(globalThis, key, old);
        else delete globalThis[key];
      });
    }
  }
  install(globals);
  return install;
}

test('the wallet keeps signed zero readable and preserves its plain text', (t) => {
  setup(t);
  const state = newCompany(0);
  state.coins = -0;
  const hud = document.querySelector('#hud');
  const ui = villageUI({ state, canSave: () => true, onUpdate() {} }, Promise.resolve('sheet'), {});
  ui.sync(0, () => [100, 100], 8, false, 0);
  assert.equal(hud.querySelector('.wallet .money').textContent, '$-0');
  assert.equal(hud.querySelector('#crew').hidden, true);
});

test('the Rush Hour perk counts down without flashing on wallet and camera updates', (t) => {
  setup(t);
  const state = newCompany(0);
  const id = act(state, 'build', 'press', [0.5, 0.5]);
  advance(state, state.rush.first + OPEN);
  assert.ok(act(state, 'rush', id));
  assert.ok(act(state, 'rush-win', id));
  const start = state.time;
  const hud = new Element(), panel = new Element();
  hud.querySelectorAll = () => [];
  const roof = rushPins(hud, panel, state);
  const pin = hud.querySelector('#rush-pin');
  const timer = pin.querySelector('time');
  const writes = [];
  let hidden = true;
  Object.defineProperty(pin, 'hidden', {
    get: () => hidden,
    set(value) { writes.push(value); hidden = value; },
  });
  const draw = (frame) => roof.sync(() => [400, 350], false, false, frame, 10, true, 0.8);
  draw(0);
  assert.equal(timer.textContent, '10:00');
  assert.equal(pin.dataset.do, 'open');
  const transform = pin.style.transform;
  for (let i = 1; i <= 60; i++) {
    advance(state, start + 100 * i);
    draw(i);
    assert.equal(pin.style.transform, transform);
  }
  assert.equal(timer.textContent, '9:54');
  assert.deepEqual(writes, [false]);
  panel.open = true;
  draw(61);
  panel.open = false;
  draw(62);
  advance(state, start + RUSH_TIME);
  draw(63);
  assert.equal(pin.dataset.do, 'rush');
  assert.equal(timer.textContent, '1:50');
  assert.deepEqual(writes, [false, true, false, true, false]);
});

test('roof perks ignore the old on preference and appear only for inspection', (t) => {
  const key = 'lemon-bay-perk-icons';
  const saved = new Map([[key, 'on']]);
  setup(t, { getItem: (k) => saved.get(k), setItem: (k, value) => saved.set(k, value) });
  const state = newCompany(0);
  const id = act(state, 'build', 'press', [0.5, 0.5]);
  const before = structuredClone(state);
  const ui = villageUI({ state, canSave: () => true, onUpdate() {} }, Promise.resolve('sheet'), {});
  const hud = document.querySelector('#hud');
  const layer = hud.querySelector('#combo-pins');
  const sync = (placing = false) => ui.sync(0, () => [200, 300], 8, placing, 0);
  sync();
  assert.equal(layer.hidden, true);
  assert.equal(layer.children.length, 0);
  assert.deepEqual([...saved], [[key, 'on']]);

  const plot = [4.5, 0.5];
  const offer = { kind: 'press', id: 'press', plot, combo: comboPreview(state, 'press', plot) };
  ui.placement(offer);
  sync(true);
  assert.equal(layer.hidden, true);
  const combo = combos(state).get(id);
  hud.querySelector('#combo-inspection').querySelector('[aria-pressed=true]').focus = () => {};
  ui.placement({ id, inspect: true, combo, group: combo.groups[0] });
  sync(true);
  assert.equal(layer.hidden, false);
  assert.equal(layer.children[0].className, 'inspected');
  ui.placement(null);
  sync();
  assert.equal(layer.hidden, true);
  assert.deepEqual(state, before);
});

test('roof perks stay hidden without storage and full collection coins remain visible', (t) => {
  const blocked = () => { throw Error('Storage unavailable'); };
  setup(t, { getItem: blocked, setItem: blocked });
  const state = newCompany(0);
  act(state, 'build', 'press', [0.5, 0.5]);
  const ui = villageUI({ state, canSave: () => true, onUpdate() {} }, Promise.resolve('sheet'), {});
  const hud = document.querySelector('#hud');
  advance(state, 15000);
  ui.sync(15, () => [200, 300], 8, false, 0);
  assert.equal(hud.querySelector('#combo-pins').hidden, true);
  assert.equal(hud.querySelector('#bubbles').children[0].hidden, false);
  assert.equal(ui.overCoin(200, 290), true);
});

test('drag income follows the proposed roof even with a stationary camera and hides on blocked plots', (t) => {
  setup(t);
  const state = newCompany(0);
  const id = act(state, 'build', 'press', [0.5, 0.5]);
  const ui = villageUI({ state, canSave: () => true, onUpdate() {} }, Promise.resolve('sheet'), {});
  const layer = document.querySelector('#hud').querySelector('#income-changes');
  const ghost = { id, kind: 'press', direct: true };
  const project = (key, proposal) => proposal ? [200 + proposal.plot[0] * 10, 300] : [100, 100];
  const positions = new Set();
  for (const x of [4.5, 6.5]) {
    ghost.plot = [x, 0.5];
    ghost.combo = comboPreview(state, id, ghost.plot);
    ui.placement(ghost, '', true);
    ui.sync(0, project, 8, true, 0);
    assert.equal(layer.children.length, 0);
    assert.equal(document.querySelector('#hud').querySelector('#placement').hidden, true);
    ghost.combo.siteDeltas.set(id, -1.5);
    ui.placement(ghost, '', true);
    ui.sync(0, project, 8, true, 0);
    const tag = layer.children[0];
    assert.equal(tag.textContent, '−$1.5/s');
    positions.add(tag.style.transform);
  }
  assert.equal(positions.size, 2);
  ui.placement(ghost, 'Blocked', true);
  assert.equal(layer.children.length, 0);
  ui.placement(null);
  assert.equal(layer.children.length, 0);
});

test('the income rate follows the village total and crowded roof labels stay apart', (t) => {
  setup(t)({ innerWidth: 390, innerHeight: 844 });
  const state = perkDistrict();
  const ui = villageUI({ state, canSave: () => true, onUpdate() {} }, Promise.resolve('sheet'), {});
  const hud = document.querySelector('#hud');
  const rate = hud.querySelector('#rate');
  const move = (id, plot) => {
    const combo = comboPreview(state, id, plot);
    ui.placement({ id, kind: state.sites[id].kind, plot, combo, direct: true }, '', true);
    ui.sync(0, () => [195, 455], 8, true, 0);
  };
  move('press-2', [-5.5, -7.5]);
  assert.equal(rate.textContent, '$8,800.7/s');
  move('press-1', [-19.5, -9.5]);
  assert.equal(rate.textContent, '$11,035.2/s');
  const tags = hud.querySelector('#income-changes').children;
  assert.equal(tags.length, 5);
  const boxes = tags.map(tag => {
    const y = Number(tag.style.transform.match(/, (\d+)px/)[1]);
    return [y, y + tag.lines * 15 + 4];
  }).sort(([a], [b]) => a - b);
  for (let i = 1; i < boxes.length; i++) assert.ok(boxes[i][0] > boxes[i - 1][1]);
  move('news-7', [-15.5, -13.5]);
  assert.equal(rate.textContent, '$8,801.2/s');
  assert.equal(tags.length, 1);
  ui.placement(null);
  assert.equal(tags.length, 0);
});

test('a move without side effects names the building and offers Undo', (t) => {
  setup(t)({ setTimeout: () => 0 });
  const state = newCompany(0);
  const id = act(state, 'build', 'press', [0.5, 0.5]);
  const ui = villageUI({ state, canSave: () => true, onUpdate() {} }, Promise.resolve('sheet'), {});
  const toast = document.querySelector('#notice');
  for (const key of [id, 'vault']) {
    const link = comboPreview(state, key, [4.5, 0.5]);
    ui.moveNotice(key, link, () => {});
    assert.equal(toast.textContent, 'Moved ' + state.sites[key].name);
    assert.equal(toast.children.at(-1).dataset.do, 'undo');
    assert.equal(toast.classList.contains('move-summary'), false);
  }
});

test('drag hints only show changes to Lemonade Row, even with full tills', (t) => {
  setup(t)({ setTimeout: () => 0 });
  const state = newCompany(0);
  state.coins = 1000n;
  const build = x => act(state, 'build', 'press', [x, 0.5], { random: () => 0.12 });
  build(-7.5);
  const id = build(0.5);
  build(8.5);
  advance(state, 15000);
  const ui = villageUI({ state, canSave: () => true, onUpdate() {} }, Promise.resolve('sheet'), {});
  const tag = document.querySelector('#hud').querySelector('#row-hint');
  for (const [plot, text] of [[[0.5, 0.5], ''], [[-5.5, 5.5], 'Lemonade Row lost'], [[0.5, 15.5], 'Lemonade Row lost']]) {
    const combo = comboPreview(state, id, plot);
    ui.placement({ id, kind: 'press', plot, combo }, '', true);
    assert.equal(tag.hidden, !text);
    assert.equal(tag.textContent, text);
    assert.equal(combo.rateDelta, 0);
  }
  ui.placement(null);
  assert.equal(tag.hidden, true);
  const combo = comboPreview(state, id, [0.5, 15.5]);
  act(state, 'place', id, [0.5, 15.5]);
  ui.moveNotice(id, combo, () => {});
  const html = document.querySelector('#notice').innerHTML;
  assert.match(html, /Moved Lemonade Stand 2.*Lost Lemonade Row.*Show more.*Time per sale.*2s → 3s.*Till full/s);
  assert.equal(html.match(/Time per sale/g).length, 3);
  for (const [plot, text] of [[[-5.5, 5.5], ''], [[0.5, 0.5], 'Lemonade Row · 50% faster']]) {
    ui.placement({ id, kind: 'press', plot, combo: comboPreview(state, id, plot) }, '', true);
    assert.equal(tag.hidden, !text);
    assert.equal(tag.textContent, text);
  }
});

test('move notifications distinguish lost discounts from income changes and respect price rounding', (t) => {
  setup(t)({ setTimeout: () => 0 });
  const state = perkDistrict();
  const ui = villageUI({ state, canSave: () => true, onUpdate() {} }, Promise.resolve('sheet'), {});
  const toast = document.querySelector('#notice');
  const preview = (id, plot) => {
    ui.moveNotice(id, comboPreview(state, id, plot), () => {});
    return toast.innerHTML;
  };
  const costOnly = preview('news-7', [-15.5, -13.5]);
  assert.match(costOnly, /Moved Newspaper Stall.*Higher upgrade cost.*Show more.*Industrial Supply.*25% → 15%.*\$29 → \$33/s);
  assert.match(preview('market-9', [-6, -13]), /10% → 0%.*\$8 \(unchanged\)/s);
  assert.match(preview('news-7', [-1.5, -17.5]), /Morning Edition.*\$242,250 → \$285,000.*\$29 → \$35/s);
});

test('the Lucky Lemon sparkle follows the ghost and a temporary-save warning leaves the legendary prize visible', (t) => {
  const install = setup(t);
  install({ setTimeout: () => 0 });
  const state = newCompany(0);
  state.coins = 100n;
  act(state, 'build', 'press', [0.5, 0.5]);
  let available = true;
  const ui = villageUI({ state, canSave: () => available, onUpdate() {} }, Promise.resolve('sheet'), {});
  const hud = document.querySelector('#hud');
  const preview = { id: 'press', kind: 'press' };
  for (const [x, expected] of [
    [12.5, false],
    [4.5, true],
  ]) {
    preview.plot = [x, 0.5];
    preview.combo = comboPreview(state, preview.id, preview.plot);
    ui.placement(preview, '', false);
    assert.equal(hud.querySelector('#income-changes').children[0].textContent, '+$0.33/s');
    assert.equal(hud.querySelector('#rate').textContent, '$0.67/s');
    const labels = hud.querySelector('#income-changes');
    assert.equal(labels.hidden, false);
    assert.equal(!!labels.children[0].innerHTML?.includes('icon sparkle'), expected);
    assert.equal(labels.children[0].children.length, 0);
  }
  ui.placement(null);
  assert.equal(hud.querySelector('#rate').textContent, '$0.33/s');
  const plot = [12.5, 0.5];
  const rules = { rollSeed: 'test-2120' };
  const link = comboPreview(state, 'press', plot, rules);
  assert.equal(link.luck, 0);
  assert.equal(link.changes.length, 0);
  const id = act(state, 'build', 'press', plot, rules);
  available = false;
  ui.buildNotice(id, link);
  ui.checkSave();
  const notice = document.querySelector('#notice');
  assert.match(notice.innerHTML, /Legendary 100×.*Show more.*Lemonade Stand 2.*\$100 every 3s/s);
  assert.doesNotMatch(notice.innerHTML, /undo|Lucky Lemon/i);
  assert.match(notice.children.at(-1).textContent, /temporary/);
});

test('the construction receipt reveals the real Legendary rate without exposing odds', t => {
  setup(t)({ setTimeout: () => 0 });
  const state = newCompany(0);
  const rules = { rollSeed: 'test-33' };
  state.coins = 100n;
  act(state, 'build', 'press', [0.5, 0.5], rules);
  const plot = [5.5, 0.5];
  const link = comboPreview(state, 'press', plot, rules);
  const ui = villageUI({ state, canSave: () => true, onUpdate() {} }, Promise.resolve('sheet'), {});
  const id = act(state, 'build', 'press', plot, rules);
  ui.buildNotice(id, link);
  const receipt = document.querySelector('#notice').innerHTML;
  assert.match(receipt, /Legendary 10×.*Village .*\+\$3\.33\/s.*Lucky Lemon.*\$10 every 3s/s);
  assert.match(receipt, /Show more/);
  assert.doesNotMatch(receipt, /undo|odds|%|\+\$0\.33/i);
});

function staffed(at) {
  const s = newCompany(at);
  s.coins = 5000n;
  const id = act(s, 'build', 'pizza', [0, 0], { random: () => 0.99 });
  assert.ok(act(s, 'hire', id));
  return s;
}

test('automatic payouts update only the balance without bouncing the vault or showing roof markers', (t) => {
  setup(t);
  const state = staffed(0);
  const ui = villageUI({ state, canSave: () => true, onUpdate() {} }, Promise.resolve('sheet'), {});
  const hud = document.querySelector('#hud');
  const start = state.coins;
  const wallet = hud.querySelector('.wallet');
  wallet.animate = wallet.querySelector('.model').animate = () => assert.fail('unexpected vault animation');
  for (const at of [17, 7800, 8030, 8363, 9271, 17590, 24180]) {
    advance(state, at);
    ui.sync(at / 1000, () => [at < 8100 ? -130 : 245, 377], 8, false);
    assert.equal(hud.children.length, 0);
    assert.ok(hud.querySelector('#bubbles').children[0].hidden);
    assert.equal(ui.quiet(), true);
  }
  assert.equal(state.coins, start + 3n * 64n);
  assert.equal(hud.querySelector('.wallet .money').textContent, '$4,252');
});

test('only a full till shows a passive coin, positioned at its own roof at any zoom', (t) => {
  const install = setup(t);
  install({ matchMedia: () => ({ matches: true }) });
  const state = newCompany(0);
  state.coins = 5n;
  const a = act(state, 'build', 'press', [0.5, 0.5]);
  const b = act(state, 'build', 'press', [3.5, 0.5], { random: () => 0.99 });
  let now = 0;
  const ui = villageUI(
    {
      state,
      canSave: () => true,
      onUpdate() {},
      tick: () => advance(state, now),
      purchase: (op, id) => act(state, op, id),
    },
    Promise.resolve('sheet'),
    {},
  );
  function tick(at, zoom = 4) {
    now = at;
    advance(state, at);
    ui.sync(at / 1000, (id) => (id === a ? [320, 310] : [325, 314]), zoom, false, zoom);
  }
  const pins = document.querySelector('#hud').querySelector('#bubbles').children;
  for (const at of [0, 3000, 6000, 9000, 12000, 14999]) {
    tick(at);
    assert.equal(state.sites[a].till, BigInt(Math.floor(at / 3000)));
    assert.equal(pins.length, 2);
    assert.ok(pins.every((pin) => pin.hidden));
  }
  tick(15000);
  for (const pin of pins) {
    assert.equal(pin.hidden, false);
    assert.equal(pin.dataset.do, undefined);
    assert.match(pin.innerHTML, /class="coin"/);
    assert.doesNotMatch(pin.innerHTML, /Full|\$/);
  }
  assert.equal(pins[0].style.transform, 'translate3d(320px,310px,0) scale(0.8)');
  assert.equal(pins[1].style.transform, 'translate3d(325px,314px,0) scale(0.8)');
  assert.equal(ui.overCoin(320, 285), true);
  assert.equal(ui.overCoin(320, 320), true);
  assert.equal(ui.overCoin(320, 345), false);
  tick(21000, 48);
  assert.match(pins[0].style.transform, /translate3d\(320px,310px,0\) scale\(0\.[12]/);
  const marker = pins[1].style.transform;
  ui.tapBuilding(a, {});
  assert.equal(state.coins, 5n);
  assert.equal(state.sites[a].till, 0n);
  assert.equal(pins[0].hidden, true);
  tick(22000, 48);
  assert.equal(pins[1].style.transform, marker);
  assert.equal(pins[1].hidden, false);
  assert.equal(state.sites[b].till, 5n);
});

test('a sleeping dry view resumes quickly on a flick, hidden tab recovery and a resident link', async (t) => {
  const loaded = newCompany(0);
  loaded.coins = 45n;
  const shop = act(loaded, 'build', 'news', [-18.5, -12.5]);
  assert.ok(shop);
  let now = 0, initial = 2;
  const install = setup(t);
  const { company } = await import('../game/company.js');
  const { memoryStorage } = await import('../game/storage.js');
  const game = await company({ store: memoryStorage(), now: () => now });
  Object.assign(game.state, structuredClone(loaded));
  install({ testVillage: { ...game, canSave: () => true } });
  const frames = [],
    timers = new Map();
  t.mock.method(Date, 'now', () => now);
  t.mock.method(performance, 'now', () => now);
  install({
    location: { hash: '#forest', search: '' },
    matchMedia: () => ({ matches: false }),
    requestAnimationFrame(fn) {
      if (initial-- > 0) fn();
      else frames.push(fn);
    },
    setTimeout(fn, ms) {
      timers.set(fn, now + ms);
      return fn;
    },
    clearTimeout(fn) {
      timers.delete(fn);
    },
  });
  const root = document.querySelector('#scene-root');
  root.clientWidth = innerWidth;
  root.clientHeight = innerHeight;
  const dir = new URL('../', import.meta.url);
  const stubs = new Map(
    [
      ['game/company.js?fixture', 'export const company = () => globalThis.testVillage;'],
      [
        'engine.js',
        `export class WebGLRenderer {
      constructor({canvas}) { this.domElement = canvas; this.capabilities = {maxTextureSize:8192}; }
      setPixelRatio(n) { this.ratio=n; }
      setSize(w,h) { this.domElement.width=w*this.ratio; this.domElement.height=h*this.ratio; }
      getDrawingBufferSize(v) { return v.set(this.domElement.width, this.domElement.height); }
      getRenderTarget() { return this.target; }
      setRenderTarget(value) { this.target=value; }
      getClearAlpha() { return 1; }
      getClearColor(c) { return c.set(0); }
      setClearColor() {} releaseDepth() {} clear() {} render() {} seal() {} warm() {} warmPaint() {}
    }`,
      ],
      [
        'scenery/glade.js',
        `import * as T from 'three';
      export const buildGlade = () => ({
        light:{time:{value:0},sun:{value:new T.Vector2(.43,.39)}},
        air:new T.Group(), motion:{patches:[],cull(){}}, cull(){}, update(){}
      });`,
      ],
      [
        'game/portraits.js',
        `export const portraitCanvas = () => document.createElement('canvas');
      export const crewCards = () => () => {};
      export const portraits = () => Promise.resolve('sheet');`,
      ],
    ].map(([path, source]) => [new URL(path, dir).href, source]),
  );
  const hooks = registerHooks({
    resolve(spec, context, next) {
      if (spec === './game/company.js') return { url: new URL('game/company.js?fixture', dir).href, shortCircuit: true };
      if (spec === 'three') return { url: new URL('vendor/three.module.js', dir).href, shortCircuit: true };
      return next(spec, context);
    },
    load(url, context, next) {
      if (stubs.has(url)) return { source: stubs.get(url), format: 'module', shortCircuit: true };
      const data = next(url, context);
      if (url === new URL('main.js', dir).href)
        return {
          ...data,
          source:
            data.source +
            '\nexport {camera, target, canvas, state, town, clock, renderer, panVelocity, applyPanMomentum};',
        };
      return data;
    },
  });
  t.after(() => hooks.deregister());
  const app = await import('../main.js');
  const { canvas, target, town, state, clock } = app;
  function run(at) {
    now = at;
    for (const [fn, due] of timers)
      if (now >= due) {
        timers.delete(fn);
        fn();
      }
    assert.equal(frames.length, 1, 'only one frame can be pending');
    frames.shift()();
  }
  function fire(type, fields = {}, dest, stamp = now) {
    window.dispatchEvent(Object.assign(new Event(type), fields));
    if (dest) {
      const event = Object.assign(new Event(type), fields);
      Object.defineProperty(event, 'timeStamp', { value: stamp });
      dest.dispatchEvent(event);
    }
  }
  run(17);
  assert.equal(frames.length, 0);
  assert.deepEqual([...timers.values()], [5000]);
  function finger(at, type, x, y, lag = 0) {
    now = at + lag;
    fire(type, { button: 0, pointerType: 'touch', pointerId: 1, clientX: x, clientY: y }, canvas, at);
  }
  finger(4000, 'pointerdown', 700, 411);
  // Delayed dispatch must not weaken or cancel this six-millisecond flick.
  finger(4006, 'pointermove', 724, 432, 20);
  finger(4009, 'pointerup', 724, 432, 120);
  const start = target.clone();
  run(4132);
  assert.ok(Math.abs(target.distanceTo(start) - 0.7783877815614971) < 1e-8);

  fire('visibilitychange');
  fire('pageshow');
  run(1301901);
  const replay = structuredClone(loaded);
  advance(replay, now);
  assert.deepEqual(state, replay);
  fire('keydown', { key: '5' });
  run(1301918);
  run(1301935);
  assert.equal(frames.length, 0);

  now = 1305937;
  location.hash = '#june';
  fire('hashchange');
  run(1305947);
  const actor = town.residents.june,
    { position, scale } = actor.root;
  const inset = 0.346 * scale.x;
  assert.ok(Math.abs(clock.elapsedTime - actor.hello) < 0.6, 'greeting starts on focus');
  assert.ok(Math.hypot(target.x + inset - position.x, target.z + inset - position.z) < 0.1);

  // Leaving partway through a wave should complete the pause. The dry
  // camera may stop stepping as soon as the remaining recovery is linear.
  for (let i = 0; i < 70; i++) run(now + 17);
  location.hash = '#forest';
  fire('hashchange');
  for (let i = 0; i < 120 && frames.length; i++) run(now + 17);
  assert.equal(frames.length, 0, 'sleep after the wave');
  assert.ok(actor.delay > 1.9 && actor.delay < 2.3, 'the wave completed offscreen');
  const before = actor.delay;
  now += 1000;
  document.hidden = true;
  fire('visibilitychange');
  assert.ok(Math.abs(actor.delay - (before - 0.117)) < 1e-8, 'linear catch-up before hiding');
  // A queued animation frame can still run while the document is hidden.
  run(now + 17);
  const suspended = actor.delay;
  now += 300000;
  document.hidden = false;
  fire('visibilitychange');
  location.hash = '#town';
  fire('hashchange');
  run(now + 17);
  assert.ok(Math.abs(actor.delay - suspended) < 1e-8, 'a hidden tab preserves its suspended delay');

  // Context restoration recreates meshes without navigating away from an
  // unsaved company or doubling the animation loop.
  state.sites[shop].name = 'In memory';
  const home = target.clone();
  for (const timing of ['before-event', 'after-event', 'immediate']) {
    const previous = app.town;
    if (timing === 'before-event') app.renderer.getContext = () => ({ isContextLost: () => true });
    else app.renderer.lost = true;
    if (timing !== 'immediate') {
      run(now + 17);
      assert.equal(frames.length, 0, 'a lost context waits for restoration');
    }
    app.renderer.recover();
    assert.notEqual(app.town, previous);
    assert.equal(app.renderer.domElement, canvas);
    assert.equal(app.state.sites[shop].name, 'In memory');
    assert.equal(home.distanceTo(target), 0);
    run(now + 80);
  }

  // A late browser callback can be followed by a nearly immediate one.
  // The distance should match three ordinary 60 Hz frames in either case.
  const simulate = (steps) => {
    target.copy(home);
    app.panVelocity.set(12, 0, -16);
    for (const dt of steps) app.applyPanMomentum(dt);
    return target.clone();
  };
  const regular = simulate([1 / 60, 1 / 60, 1 / 60]);
  const decay = Math.exp(-10.5 / 60);
  assert.ok(Math.abs(regular.distanceTo(home) - (20 / 60) * (1 + decay + decay * decay)) < 1e-8);
  for (const steps of [[0.05], [0.0393, 0.0009, 0.0098], Array(6).fill(1 / 120)])
    assert.ok(regular.distanceTo(simulate(steps)) < 1e-8);

  // Check the screen anchor and both map edges against actual ground rays.
  const ray = new (await import('three')).Raycaster();
  function ground(x, y) {
    ray.setFromCamera({ x, y }, app.camera);
    return ray.ray.at(-ray.ray.origin.y / ray.ray.direction.y, target.clone());
  }
  for (const [w, h] of [
    [390, 844],
    [2560, 1080],
  ]) {
    root.clientWidth = innerWidth = w;
    root.clientHeight = innerHeight = h;
    fire('resize');
    fire('keydown', { key: '5' });
    const wheel = (deltaY) => fire('wheel', { clientX: w / 2, clientY: h / 2, deltaY }, canvas);
    wheel(-5000);
    const tree = ground(0, 0);
    finger(now + 1, 'pointerdown', w / 2, h / 2);
    finger(now + 16, 'pointermove', w * 0.6, h * 0.6);
    assert.ok(tree.distanceTo(ground(0.2, -0.2)) < 1e-8);
    finger(now + 1, 'pointerup', w * 0.6, h * 0.6);
    wheel(5000);
    finger(now + 1, 'pointerdown', w / 2, h / 2);
    finger(now + 16, 'pointermove', w / 2, h * 0.1);
    finger(now + 1, 'pointerup', w / 2, h * 0.1);
    assert.ok(Math.abs(ground(1, -1).x - 79.75) < 1e-8);
    assert.ok(Math.abs(ground(-1, -1).z - 79.75) < 1e-8);
  }
});

test('the coach guide announces arrivals even during a boost and stays quiet on departure', (t) => {
  setup(t);
  const state = newCompany(0);
  const id = act(state, 'build', 'press', [0.5, 0.5]);
  const hud = new Element();
  hud.querySelectorAll = () => [];
  const roof = rushPins(hud, new Element(), state);
  const guide = hud.querySelector('#rush-guide');
  guide.hidden = true;
  const draw = (time) => {
    advance(state, time);
    roof.sync(() => [400, 350], false, false, time, 10, true, 0.8);
  };
  for (let i = 0; i < 2; i++) {
    draw(state.rush.next);
    assert.equal(guide.hidden, false);
    assert.equal(guide.dataset.id, 'coach');
    assert.equal(guide.querySelector('b').textContent, 'Visitors arriving');
    assert.equal(guide.querySelector('small').textContent, 'Follow the coach');
    draw(state.rush.at + OPEN);
    if (!i) {
      assert.ok(act(state, 'rush', id));
      assert.ok(act(state, 'rush-win', id, 3000));
    }
    draw(state.rush.at + DEPART);
    assert.equal(guide.hidden, true);
  }
});
