import { test, assert, mapThree } from './fixtures.mjs';
import { act, advance, catalog, newCompany } from '../atelier/simulation.js';

const hooks = mapThree();
const T = await import('three');
const { buildTown } = await import('../atelier/workshops.js');
hooks.deregister();

test('a hidden town retains routes and resumes current poses before its first shadow pass', () => {
  const time = { value: 0 },
    sun = { value: new T.Vector2(0.43, 0.39) };
  const live = buildTown({ time, sun }),
    deferred = buildTown({ time, sun });
  const state = newCompany(0);
  state.coins = 4000;
  assert(act(state, 'place', 'works', catalog.works.plot));
  for (const id of ['press', 'drill', 'works']) assert(act(state, 'hire', id));
  const visible = { intersectsSphere: () => true },
    hidden = { intersectsSphere: () => false };
  let casts = [];
  const renderer = {
    capabilities: { maxTextureSize: 8192 },
    autoClear: true,
    getClearAlpha() {
      return 1;
    },
    getClearColor(c) {
      return c.set(0);
    },
    getRenderTarget() {
      return null;
    },
    setRenderTarget() {},
    setClearColor() {},
    releaseDepth() {},
    clear() {},
    render(scene, camera, list) {
      if (list) for (const mesh of list) casts.push(...mesh.matrixWorld.elements);
    },
  };
  const snapshot = (town) => {
    town.scene.updateMatrixWorld();
    const result = [];
    town.scene.traverseVisible((o) => result.push(o.name, ...o.matrixWorld.elements));
    return result;
  };
  let poses = 0;
  const actor = deferred.residents.mine,
    pose = actor.pose;
  actor.pose = (...args) => {
    poses++;
    pose(...args);
  };
  for (let i = 0; i <= 730; i++) {
    const t = (time.value = i / 60);
    advance(state, Math.round(t * 1000));
    if (i === 86 || i === 271) assert(act(state, 'toggle', 'press'));
    if (i === 238) for (const town of [live, deferred]) town.residents.mine.greet();
    const frame = [0, 291, 337, 516, 679, 730].includes(i) ? visible : hidden;
    const before = poses;
    live.update(t, state, null);
    deferred.update(t, state, null, true);
    assert.equal(poses, before);
    for (const id in live.residents) {
      const a = live.residents[id],
        b = deferred.residents[id];
      assert.deepEqual(a.root.position, b.root.position);
      assert.equal(a.root.rotation.y, b.root.rotation.y);
      assert.equal(a.delay, b.delay);
      assert.equal(a.glance, b.glance);
    }
    casts = [];
    assert.equal(live.prepare(renderer, frame), frame === visible);
    const expected = casts;
    casts = [];
    assert.equal(deferred.prepare(renderer, frame), frame === visible);
    assert.equal(poses, before + Number(frame === visible));
    assert.deepEqual(casts, expected);
    if (frame === visible) assert.deepEqual(snapshot(deferred), snapshot(live));
  }
});

test('the design gallery completes a shift change before sleeping', () => {
  // A worker partway through a shift change must finish walking home
  // before a scene with no movement can go to sleep.
  const town = buildTown({});
  const actor = town.residents.mine;
  const company = newCompany(0);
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
});
