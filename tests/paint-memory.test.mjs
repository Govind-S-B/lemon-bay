import { test, equal, deepEqual, ok, T, ids, newCompany, buildTown } from './town.mjs';
import { packPoints, packRig, swatches, weldCorners } from '../src/rendering/pack.js';

const town = buildTown({});
const state = newCompany(0);
town.update(0, state);

function verges(root) {
  const plots = [];
  root.traverse(({ geometry }) => {
    if (geometry?.userData.vergeRange) plots.push(geometry);
  });
  return plots;
}

// Only the vault needs grass until each design's first preview.
equal(verges(town.scene).length, 1);
for (const kind of ids) {
  if (kind !== 'vault') town.update(0, state, { id: 'preview-' + kind, kind, plot: [0.5, 0.5] });
}
town.update(0, state);

test('near, far and shadow plots share one triangle buffer with independent draw ranges', () => {
  const plots = [];
  town.scene.traverse((o) => {
    const a = o.geometry?.attributes;
    if (a?.fiber && a.fiber === a.position) plots.push(o);
  });
  equal(plots.length, ids.length);
  const shared = plots[0].geometry.index;
  let full = 0,
    far = 0;
  for (const o of plots) {
    const g = o.geometry;
    equal(g.index, shared);
    function span(top, shadow = false) {
      o.onBeforeRender(null, { overrideMaterial: shadow }, { top }, g);
      const { start, count } = g.drawRange;
      ok(start >= 0 && count > 0 && count % 3 === 0 && start + count <= shared.count);
      return shared.array.subarray(start, start + count);
    }
    const close = span(1.28),
      map = span(9),
      projected = span(30, true);
    deepEqual(projected, close);
    const vertices = new Set(close);
    for (const i of map) ok(vertices.has(i));
    full += close.length / 3;
    far += map.length / 3;
  }
  deepEqual([full, far], [148420, 22395]);
});

test('a later design can reuse an uploaded verge after its CPU indices are gone', () => {
  const second = buildTown({});
  const { index } = verges(second.scene).at(-1);
  index.array = null;
  second.update(0, newCompany(0), { id: 'preview', kind: 'press', plot: [0.5, 0.5] });
  const grass = verges(second.templates.press.root).at(-1);
  equal(grass.index, index);
  const [first] = verges(town.templates.press.root);
  deepEqual(grass.attributes.normal.array, first.attributes.normal.array);
});

test('coincident corners merge only when all their shading and position words agree', () => {
  const g = new T.BufferGeometry();
  for (const [name, ArrayType, size] of [
    ['position', Float32Array, 3],
    ['normal', Int16Array, 3],
    ['pigment', Uint8Array, 4],
    ['fiber', Int16Array, 3],
  ]) {
    g.setAttribute(name, new T.BufferAttribute(new ArrayType(6 * size), size, name === 'normal'));
  }
  g.attributes.position.array[8] = -0;
  g.attributes.normal.array[10] = -12;
  g.attributes.pigment.array[19] = 7;
  g.attributes.fiber.array[16] = 15;
  g.setIndex(new T.BufferAttribute(new Uint16Array([0, 2, 3, 4, 1, 5]), 1));
  weldCorners(g);
  deepEqual([...g.index.array], [0, 1, 2, 3, 0, 4]);
  deepEqual([...g.index.projection.array], [0, 1, 0, 0, 0, 0]);
  for (const a of Object.values(g.attributes)) equal(a.count, 5);
  ok(Object.is(g.attributes.position.getZ(1), -0));
  equal(g.attributes.normal.array[7], -12);
  equal(g.attributes.pigment.getW(3), 7);
  equal(g.attributes.fiber.getY(4), 15);
});

test('paint slots wrap on collisions and keep the first colour at zero', () => {
  // Both 8 and 21 hash to the last of sixteen slots.
  const words = new Uint32Array([13, 8, 21, 0, 8, 13, 13, 21, 0, 8]);
  const pigment = new T.BufferAttribute(new Uint8Array(words.buffer), 4);
  const { data } = swatches({ pigment }).image;
  deepEqual([...new Uint32Array(data.buffer, 0, 4)], [13, 8, 21, 0]);
  deepEqual([...pigment.array], [0, 1, 2, 3, 1, 0, 0, 2, 3, 1]);
});

test('RGBA8 tables recover every paint, grain coordinate, skin weight, joint and face coordinate exactly', () => {
  let actors = 0,
    saved = 0;
  town.scene.traverse((o) => {
    const g = o.geometry;
    if (!g?.attributes.pigment) return;
    if (o.isSkinnedMesh) {
      actors++;
      packRig(g);
    }
    const { pigment, rig, fiber, normal } = g.attributes;
    const grain = fiber?.array.slice();
    const colors = pigment.array.slice(),
      bones = rig?.array.slice();
    const { data, width, height } = swatches(g.attributes).image;
    equal(width, 64);
    equal(data.byteLength, 4 * width * height);
    function channel(texel, i) {
      const input = data[4 * texel + i];
      return Math.round(Math.fround(Math.fround(input / 255) * 255));
    }
    saved += colors.byteLength - pigment.array.byteLength - data.byteLength;
    if (rig) saved += bones.byteLength;
    const labels = normal.ink && packPoints(normal);
    if (labels) saved += grain.byteLength - fiber.array.byteLength;
    for (let i = 0; i < pigment.count; i++) {
      const index = pigment.getX(i);
      const address = index & 8191, at = address & 4095;
      const word = k => channel(at, 2 * k) + 256 * channel(at, 2 * k + 1);
      const low = rig && Math.round(Math.fround(Math.fround(g.attributes.normal.getW(i)) * 127)) + 127;
      let dye = rig ? (index >> 13) * 255 + low : index;
      if (labels) {
        const unit = labels.BYTES_PER_ELEMENT === 1 ? 127 : 32767;
        const label = Math.round(Math.fround(labels[4 * i + 3] / unit) * 127);
        ok(label !== 0);
        dye = label + (label < 0 ? 127 : 126);
        equal(fiber.array[2 * i], grain[3 * i]);
        equal(fiber.array[2 * i + 1], grain[3 * i + 1]);
        equal(index - 32768, grain[3 * i + 2]);
      }
      for (let k = 0; k < 4; k++) equal(channel(dye, k), colors[4 * i + k]);
      if (rig) {
        const direct = address < 32, eye = address >= 4096;
        equal(direct ? 32768 + address : eye ? 32770 : word(0) & 32767, bones[3 * i]);
        equal(direct ? 32768 : eye ? word(0) : word(1), bones[3 * i + 1]);
        equal(direct ? 32768 : eye ? word(1) : word(0) >= 32768 ? word(2) : 0, bones[3 * i + 2]);
      }
    }
  });
  equal(actors, 3);
  ok(saved > 1_000_000);
});

test('projection seams reuse only identical position words across all workshops', () => {
  let paired = 0;
  town.scene.traverse(({ geometry: g }) => {
    if (!g?.index?.projection) return;
    equal(g.index.projection.count, g.index.count);
    const bits = new Uint32Array(g.attributes.position.array.buffer);
    for (let j = 0; j < g.index.count; j++) {
      const a = 3 * g.index.array[j], b = 3 * g.index.projection.array[j];
      if (a === b) continue;
      paired++;
      for (let k = 0; k < 3; k++) equal(bits[a + k], bits[b + k]);
    }
  });
  ok(paired > 0);
});
