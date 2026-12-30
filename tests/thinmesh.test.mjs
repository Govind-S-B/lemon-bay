import { test, assert, mapThree } from './fixtures.mjs';
import { newCompany } from '../atelier/simulation.js';

const hooks = mapThree();
const T = await import('three');
const { buildTown } = await import('../atelier/workshops.js');
const { packPoints, packRig, packRows } = await import('../game/pack.js');
hooks.deregister();

const town = buildTown({});
town.update(0, newCompany(0));
const skins = Object.values(town.residents).map(({ root }) =>
  root.getObjectByProperty('isSkinnedMesh', true),
);

test('rig uploads preserve every active joint, its exact weight and both eye coordinates', () => {
  for (const skin of skins) {
    const g = skin.geometry;
    const { skinIndex, skinWeight, fiber } = g.attributes;
    assert.ok(skin.skeleton.bones.length <= 32);
    packRig(g);
    const { rig } = g.attributes;
    assert.equal(rig.array.byteLength, skinIndex.count * 6);
    for (let i = 0; i < skinIndex.count; i++) {
      const b = rig.getX(i),
        y = rig.getY(i),
        z = rig.getZ(i);
      const rigid = b >= 32768;
      const j = i * 4,
        w = skinWeight.array;
      if (rigid) {
        const k = w[j] === 65535 ? 0 : w[j + 1] === 65535 ? 1 : 2;
        assert.equal(w[j + k], 65535);
        assert.equal(b & 31, skinIndex.array[j + k]);
      } else {
        assert.equal(b & 31, skinIndex.array[j]);
        assert.equal((b >> 5) & 31, skinIndex.array[j + 1]);
        assert.equal(b >> 10, skinIndex.array[j + 2]);
        assert.equal(65535 - y - z, w[j]);
        assert.equal(y, w[j + 1]);
        assert.equal(z, w[j + 2]);
      }
      assert.equal(w[j + 3], 0);
      assert.ok(Math.abs((rigid ? (y - 32768) / 128 : 0) - fiber.getX(i)) <= 1 / 256);
      assert.ok(Math.abs((rigid ? (z - 32768) / 128 : 0) - fiber.getY(i)) <= 1 / 256);
    }
  }
});

test('short vertex uploads bound errors independently of full precision picks', () => {
  town.scene.traverse(({ geometry: g }) => {
    if (!g?.attributes.pigment || g.attributes.position === g.attributes.fiber) return;
    if (!g.boundingSphere) g.computeBoundingSphere();
    const { center: c, radius: r } = g.boundingSphere;
    if (r <= 0 || r >= 4) return;
    const a = g.attributes.position;
    const original = a.array.slice();
    const pointFrame = [c.x, c.y, c.z, r / 32767];
    const q = packPoints({ array: a.array, pointFrame });
    assert.deepEqual(a.array, original);
    assert.equal(q.byteLength * 2, original.byteLength);
    for (let i = 0; i < original.length; i++) {
      const decoded = pointFrame[i % 3] + q[i] * pointFrame[3];
      assert.ok(Math.abs(decoded - original[i]) <= pointFrame[3] / 2 + 1e-10);
    }
  });
});

if (packRows)
  test('triangle strips preserve every face in order and with the same winding', () => {
    for (const skin of skins) {
      const { index, userData } = skin.geometry;
      const a = index.array;
      if (!index.grids) packRig(skin.geometry);
      assert.deepEqual(index.grids, [userData.skyRange, userData.villageRange, userData.mapRange]);
      const packed = packRows(index);
      assert.ok(packed.byteLength < a.byteLength);
      for (const { start, count } of index.grids) {
        const strip = index.strips[start];
        const first = strip.offset / 2;
        let original = start,
          n = 0;
        for (let i = first; i < first + strip.count; i++) {
          const z = packed[i];
          if (z === 65535) {
            n = 0;
            continue;
          }
          if (n++ < 2) continue;
          const x = packed[i - (n % 2 ? 2 : 1)],
            y = packed[i - (n % 2 ? 1 : 2)];
          if (x === y || x === z || y === z) continue;
          const u = a[original++],
            v = a[original++],
            w = a[original++];
          assert.ok(
            (x === u && y === v && z === w) ||
              (y === u && z === v && x === w) ||
              (z === u && x === v && y === w),
            skin.name,
          );
        }
        assert.equal(original, start + count);
      }
    }
  });
