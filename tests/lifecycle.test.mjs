import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { act, advance, newCompany } from '../game/economy.js';
import { villageUI } from '../game/ui.js';

// The actual app, including its camera, renderer scheduling and town, runs
// against a controllable clock. Only rasterization and DOM layout are mocked.
class Element extends EventTarget {
  children = [];
  refs = new Map();
  dataset = {};
  style = {};
  classList = { add() {}, toggle() {} };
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
function setup(t) {
  const root = new Element();
  const globals = {
    document: Object.assign(root, {
      body: new Element(),
      head: new Element(),
      createElement: () => new Element(),
    }),
    window: Object.assign(new EventTarget(), { devicePixelRatio: 1 }),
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
  let compact;
  hud.querySelector('.money').classList.toggle = (_, on) => { compact = on; };
  const ui = villageUI({ state, canSave: () => true, onUpdate() {} }, Promise.resolve('sheet'), {});
  ui.sync(0, () => [100, 100], 8, false, 0);
  assert.equal(hud.querySelector('.wallet .money span').textContent, '-0');
  assert.equal(compact, false);
});

for (const previous of [7800, 17])
  test('an offscreen receipt can reappear after a gap of ' + (8030 - previous) + 'ms', (t) => {
    setup(t);
    const state = newCompany(0);
    const ui = villageUI({ state, canSave: () => true, onUpdate() {} }, Promise.resolve('sheet'), {});
    const tick = (at, x) => {
      advance(state, at);
      ui.sync(at / 1000, () => [x, 377], 8, false, x);
    };
    tick(previous, -130);
    tick(8030, -130);
    assert.equal(ui.quiet(), true);
    tick(8363, 245);
    const list = document.querySelector('#hud').children;
    const active = () => list.filter((e) => e.dataset.live != null);
    const receipt = list[0];
    assert.deepEqual(active(), [receipt]);
    assert.equal(receipt.parent, document.querySelector('#hud'));
    assert.match(receipt.innerHTML, /^\+40 /);
    assert.equal(list[0].style.transform, 'translate(245px,370px)');
    assert.equal(ui.quiet(), false);
    tick(9271, 245);
    assert.equal(active().length, 0);
    assert.equal(list[0], receipt);
    assert.equal(ui.quiet(), true);
    const other = newCompany(8100);
    other.coins = 1450;
    Object.assign(state, other);
    tick(9580, 245);
    assert.equal(active().length, 0, 'a newer save with a higher balance is not a payout');
    document.dispatchEvent(new Event('visibilitychange'));
    tick(17590, 245);
    assert.equal(state.coins, 1490);
    assert.equal(active().length, 0, 'a background cycle without a visible phase wrap keeps its old behavior');
    tick(24180, 245);
    assert.equal(active()[0], receipt, 'a new cycle reuses the previously typeset receipt');
  });

test('a sleeping dry view resumes quickly on a flick, hidden tab recovery and a resident link', async (t) => {
  const install = setup(t);
  let now = 0,
    initial = 2,
    stored;
  const frames = [],
    timers = new Map();
  t.mock.method(Date, 'now', () => now);
  t.mock.method(performance, 'now', () => now);
  install({
    location: { hash: '#forest', search: '' },
    localStorage: {
      getItem: () => stored,
      setItem: (_, s) => {
        stored = s;
      },
    },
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
        'scenery/index.js',
        `import * as T from 'three';
      export const buildScenery = () => ({
        light:{time:{value:0},sun:{value:new T.Vector2(.43,.39)}},
        water:new T.Group(), cull(){}, bedDepth:{crop:{},page:{}}, update(){}
      });`,
      ],
      [
        'game/portraits.js',
        `export const portraitCanvas = () => document.createElement('canvas');
      export const portraits = () => Promise.resolve('sheet');`,
      ],
    ].map(([path, source]) => [new URL(path, dir).href, source]),
  );
  const hooks = registerHooks({
    resolve(spec, context, next) {
      if (spec === 'three') return { url: new URL('vendor/three.module.js', dir).href, shortCircuit: true };
      return next(spec, context);
    },
    load(url, context, next) {
      if (stubs.has(url)) return { source: stubs.get(url), format: 'module', shortCircuit: true };
      const data = next(url, context);
      if (url === new URL('main.js', dir).href)
        return {
          ...data,
          source: data.source + '\nexport {camera, target, canvas, state, town, clock, renderer, panVelocity, applyPanMomentum};',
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
  const replay = JSON.parse(stored);
  advance(replay, now);
  assert.deepEqual(state, replay);
  fire('keydown', { key: '5' });
  run(1301918);
  run(1301935);
  assert.equal(frames.length, 0);

  now = 1305937;
  location.hash = '#flint';
  fire('hashchange');
  run(1305947);
  const actor = town.residents.mine,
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

  // A worker partway through a shift change must finish walking home
  // before a scene with no movement can go to sleep.
  const company = newCompany(0);
  actor.delay = 0;
  actor.hello = -Infinity;
  town.update(0, company, null, true);
  assert.ok(act(company, 'toggle', 'mine'));
  advance(company, 17);
  town.update(0.017, company, null, true);
  assert.ok(actor.rejoining);
  assert.equal(town.sleep(), false);
  for (let i = 2; i <= 480 && actor.rejoining; ++i) {
    advance(company, i * 17);
    town.update(i * 0.017, company, null, true);
  }
  assert.equal(town.sleep(), true);

  // Context restoration recreates meshes without navigating away from an
  // unsaved company or doubling the animation loop.
  state.sites.press.name = 'In memory';
  const home = target.clone();
  for (const immediate of [false, true]) {
    const previous = app.town;
    app.renderer.lost = true;
    if (!immediate) run(now + 17);
    app.renderer.recover();
    assert.notEqual(app.town, previous);
    assert.equal(app.renderer.domElement, canvas);
    assert.equal(app.state.sites.press.name, 'In memory');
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
  for (const [w, h] of [[390, 844], [2560, 1080]]) {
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
