import { test, assert, mapThree } from './fixtures.mjs';
import { ids, newCompany } from '../game/economy.js';

const hooks = mapThree();
const T = await import('three');
const { buildTown } = await import('../game/town.js');
const { packRig, swatches, weldCorners } = await import('../game/pack.js');
hooks.deregister();

const town = buildTown({});
town.update(0, newCompany(0));

test('near, far and shadow plots share one triangle buffer with independent draw ranges', () => {
  const plots = [];
  town.scene.traverse((o) => {
    const a = o.geometry?.attributes;
    if (a?.fiber && a.fiber === a.position) plots.push(o);
  });
  assert.equal(plots.length, ids.length);
  const shared = plots[0].geometry.index;
  let full = 0,
    far = 0;
  for (const o of plots) {
    const g = o.geometry;
    assert.equal(g.index, shared);
    function span(top, shadow = false) {
      o.onBeforeRender(null, { overrideMaterial: shadow }, { top }, g);
      const { start, count } = g.drawRange;
      assert.ok(start >= 0 && count > 0 && count % 3 === 0 && start + count <= shared.count);
      return shared.array.subarray(start, start + count);
    }
    const close = span(1.28),
      map = span(9),
      projected = span(30, true);
    assert.deepEqual(projected, close);
    const vertices = new Set(close);
    for (const i of map) assert.ok(vertices.has(i));
    full += close.length / 3;
    far += map.length / 3;
  }
  assert.deepEqual([full, far], [148420, 22395]);
});

test('coincident corners merge only when all their shading and position words agree', () => {
  const g = new T.BufferGeometry();
  const n = 6;
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(3 * n), 3));
  g.setAttribute('normal', new T.BufferAttribute(new Int16Array(3 * n), 3, true));
  g.setAttribute('pigment', new T.BufferAttribute(new Uint8Array(4 * n), 4));
  g.setAttribute('fiber', new T.BufferAttribute(new Int16Array(3 * n), 3));
  g.attributes.position.array[8] = -0;
  g.attributes.normal.array[10] = -12;
  g.attributes.pigment.array[19] = 7;
  g.attributes.fiber.array[16] = 15;
  g.setIndex(new T.BufferAttribute(new Uint16Array([0, 2, 3, 4, 1, 5]), 1));
  weldCorners(g);
  assert.deepEqual([...g.index.array], [0, 1, 2, 3, 0, 4]);
  for (const a of Object.values(g.attributes)) assert.equal(a.count, 5);
  assert.ok(Object.is(g.attributes.position.getZ(1), -0));
  assert.equal(g.attributes.normal.array[7], -12);
  assert.equal(g.attributes.pigment.getW(3), 7);
  assert.equal(g.attributes.fiber.getY(4), 15);
});

test('RGBA8 tables recover every paint, skin weight, joint and face coordinate exactly', () => {
  let actors = 0,
    saved = 0;
  town.scene.traverse((o) => {
    const g = o.geometry;
    if (!g?.attributes.pigment) return;
    if (o.isSkinnedMesh) {
      actors++;
      packRig(g);
    }
    const { pigment, rig } = g.attributes;
    const colors = pigment.array.slice(),
      bones = rig?.array.slice();
    const { data, width, height } = swatches(g.attributes).image;
    assert.equal(width, 64);
    assert.equal(data.byteLength, 4 * width * height);
    function channel(texel, i) {
      const input = data[4 * texel + i];
      return Math.round(Math.fround(Math.fround(input / 255) * 255));
    }
    saved += colors.byteLength - pigment.array.byteLength - data.byteLength;
    if (rig) saved += bones.byteLength - rig.array.byteLength;
    for (let i = 0; i < pigment.count; i++) {
      for (let k = 0; k < 4; k++) {
        assert.equal(channel(pigment.getX(i), k), colors[4 * i + k]);
      }
      if (!rig) continue;
      for (let k = 0; k < 3; k++) {
        const at = rig.getX(i);
        assert.equal(channel(at, 2 * k) + 256 * channel(at, 2 * k + 1), bones[3 * i + k]);
      }
    }
  });
  assert.equal(actors, 7);
  assert.ok(saved > 1_000_000);
});
