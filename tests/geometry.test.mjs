import { test, equal, deepEqual, ok, throws, T, mockGL } from './scene.mjs';
import { knots } from '../src/rendering/knots.js';
import { canopyModels, canopyTransfer, atlasSize } from '../src/scenery/canopy.js';
import { hash, mix, noise, random, smooth, Shape } from '../src/rendering/meshes.js';
import { palette } from '../src/scenery/materials.js';
import { fieldData, finishField } from '../src/scenery/meadow/field.js';
import { surface } from '../src/scenery/meadow/grass.js';
import { landscape } from '../src/scenery/meadow/land.js';
import { terrain } from '../src/scenery/meadow/terrain.js';
import { raster } from '../src/scenery/raster.js';
import { settings, pitch } from '../src/scenery/settings.js';

test('neighboring lattice samples and seeded colors retain unsigned arithmetic across wraparound', () => {
  function direct(x, z) {
    let h = Math.imul(x, 374761393) + Math.imul(z, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  const seed = 4294967295;
  const draw = random(seed);
  let state = seed;
  for (let k = 0; k < 4000; k++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    equal(draw(), state / 4294967296);
    const x = state + 0.371,
      z = -state - 0.509,
      i = Math.floor(x),
      j = Math.floor(z),
      u = smooth(0, 1, x - i),
      v = smooth(0, 1, z - j);
    equal(hash(i, j), direct(i, j));
    const a = mix(direct(i, j), direct(i + 1, j), u);
    const b = mix(direct(i, j + 1), direct(i + 1, j + 1), u);
    equal(noise(x, z), mix(a, b, v));
  }
});

test('control points have a fixed width and can be mirrored independently', () => {
  const trace = () => knots`-2 .5, 3 4`;
  trace()[0][0] = 2;
  deepEqual(trace(), [[-2, 0.5], [3, 4]]);
  for (const invalid of ['1 2, 3', '0 n', '1,', '-0 1']) throws(() => knots([invalid]));
});

test('terrain staging preserves vertex data and index width across growth', () => {
  function grid(capacity, count, last) {
    const s = new Shape(capacity);
    for (let i = 0; i < count; i++) {
      s.point(i % 256, Math.sin(i / 7), Math.floor(i / 256), [i / count, 1, 0.2], i / 7, 0.44);
      if (i > 256 && i % 256 && i <= last) s.quad(i - 257, i - 256, i, i - 1);
    }
    return s.geometry();
  }
  for (const last of [65534, 65535]) {
    const plain = grid(undefined, 65536, last),
      staged = grid(1, 65536, last);
    for (const key of Object.keys(plain.attributes)) {
      deepEqual(staged.attributes[key].array, plain.attributes[key].array);
    }
    deepEqual(staged.index.array, plain.index.array);
    equal(staged.index.array.constructor, last === 65535 ? Uint32Array : Uint16Array);
  }
});

test('Glade diamonds keep the original ordered faces, heights, normals and trail across seams', () => {
  const land = landscape();
  const world = new T.Group();
  // The worker sees bare land. Shadows and blocked patches can arrive
  // later, including on tile seams and beneath the dense canopy.
  const worker = landscape(structuredClone(land.grid), true);
  const prepared = fieldData(worker);
  land.shade(0, 42, 3, 0.9);
  land.exclude(0, 42, 0.5);
  land.shade(-42, -42, 2, 0.6);
  worker.shadow = land.shadow;
  worker.blocked = land.blocked;
  finishField(prepared, worker);
  const crop = terrain(world, palette(settings.light), land, surface, prepared);
  const mesh = world.children[0];
  const table = mesh.material.uniforms;
  const colours = table.pigments.value.image.data;
  const lookup = table.lookup.value.image.data, slopes = table.slopes.value.image.data;
  const contacts = table.stains.value.image.data, heights = table.relief.value.image.data;
  const road = table.track.value.image.data;
  const heightAt = (k) => (heights[2 * k] & 32767) / 2048;
  equal(world.children.length, 1);
  for (const a of Object.values(mesh.geometry.attributes)) equal((a.array.BYTES_PER_ELEMENT * a.itemSize) % 4, 0);
  const { position, anchor } = mesh.geometry.attributes;
  // Each original ordered triple must still occur exactly once,
  // including diamonds clamped to the edges of the square world.
  const faces = new Uint8Array(673 * 673);
  const vertices = new Uint32Array(position.count);
  const data = mesh.geometry.index.array;
  const clamp = (x) => Math.max(0, Math.min(x, 672));
  let triangles = 0;
  for (let t = 0; t < mesh.count; t++) {
    for (let i = 0; i < vertices.length; i++) {
      const x = clamp(anchor.getX(t) + position.getX(i));
      const z = clamp(anchor.getY(t) + position.getY(i));
      vertices[i] = x + 673 * z;
    }
    for (let i = 0; i < data.length; i += 3) {
      const a = vertices[data[i]], b = vertices[data[i + 1]], c = vertices[data[i + 2]];
      if (a === b || a === c || b === c) continue;
      const up = b === a + 673;
      if (up ? c !== a + 1 : b !== a + 1 || c !== a - 672) throw Error('Terrain winding');
      const start = up ? a : a - 673, flag = up ? 1 : 2;
      if (start % 673 >= 672 || start >= 672 * 673 || faces[start] & flag) throw Error('Terrain seam');
      faces[start] |= flag;
      triangles++;
    }
  }
  equal(triangles, 2 * 672 * 672);
  // A narrow, off-centre strip must include every intersecting diamond.
  const all = anchor.array.slice(0, 2 * mesh.count);
  const camera = new T.OrthographicCamera(-1, 0.5, 3, -2, 0.1, 260);
  const centre = new T.Vector3(27, 0, -34);
  const w = Math.SQRT1_2 * Math.cos(pitch);
  camera.position.set(w, Math.sin(pitch), w).multiplyScalar(130).add(centre);
  camera.lookAt(centre);
  camera.updateMatrixWorld();
  const vp = new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const view = new T.Frustum().setFromProjectionMatrix(vp);
  crop(view);
  const owners = new Set(), point = new T.Vector3();
  for (let i = 0; i < mesh.count; i++) owners.add(anchor.getX(i) * 1000 + anchor.getY(i));
  ok(owners.size > 1 && owners.size < 50);
  for (let j = 0; j < all.length; j += 2) {
    if (owners.has(all[j] * 1000 + all[j + 1])) continue;
    for (let i = 0; i < position.count; i++) {
      const x = clamp(all[j] + position.getX(i)), z = clamp(all[j + 1] + position.getY(i));
      point.set(x / 4 - 84, heightAt(x + 673 * z), z / 4 - 84);
      if (view.planes.every((p) => p.normal.dot(point) + p.constant >= 0)) throw Error('Visible terrain omitted');
    }
  }
  // Check both axes at all former seams. Each location has one sample.
  for (let j = 0; j <= 672; j++) {
    for (let i = 0; i <= 672; i++) {
      if (i % 56 && j % 56) continue;
      const x = i / 4 - 84, z = j / 4 - 84;
      const k = j * 673 + i;
      const y = heightAt(k);
      const path = i < 256 && j >= 224 && j < 416 ? road[(j - 224) * 256 + i] / 1024 : 10;
      ok(Math.abs(y - land.ground(x, z)) <= 1 / 4096 + 0.000001);
      ok(Math.abs(path - Math.min(10, land.path(x, z))) <= 1 / 2048);
      const { tone, growth } = land.field(x, z);
      const id = (lookup[k] & 65535) | ((heights[2 * k] & 32768) << 1);
      for (let c = 0; c < 3; c++) equal(colours[4 * id + c], Math.min(255, Math.round(tone[c] * 255)));
      equal(colours[4 * id + 3], Math.round(255 * growth));
      equal(contacts[id], Math.round(land.contact(x, z) * 255));
      const l = i === 0 ? x : x - 0.25, r = i === 672 ? x : x + 0.25;
      const a = j === 0 ? z : z - 0.25, b = j === 672 ? z : z + 0.25;
      const ground = (x, z) => Math.fround(land.ground(x, z));
      const dx = (ground(l, z) - ground(r, z)) / (r - l);
      const dz = (ground(x, a) - ground(x, b)) / (b - a);
      const unit = 127 / Math.sqrt(1 + dx * dx + dz * dz);
      const n = 4 * (heights[2 * k + 1] & 65535);
      equal(slopes[n], Math.round(dx * unit) || 0);
      equal(slopes[n + 1], Math.round(unit));
      equal(slopes[n + 2], Math.round(dz * unit) || 0);
    }
  }
});

function crowns(density) {
  let marks;
  const gl = mockGL({
    bufferData(target, data) {
      marks = data.length / 8;
    },
  }, () => {});
  const renderer = { getContext: () => gl, setRenderTarget() {}, clear() {} };
  let prepared;
  if (density === 1) {
    const [data, transfer] = canopyTransfer();
    prepared = structuredClone(data, { transfer });
    ok(transfer.every((buffer) => !buffer.byteLength));
  }
  const { trees, shrubs, atlas } = canopyModels(density, 8367, prepared);
  raster(renderer, atlasSize, atlas);
  return { crowns: trees.concat(shrubs), marks };
}

test('each folded leaf keeps one tint, three atlas marks and both draw ranges', () => {
  const { crowns: models, marks } = crowns(1);
  const arrays = new Set();
  let vertices = 0;
  for (const { tips } of models) {
    const { position, color } = tips.attributes;
    const leaves = position.count / 25;
    ok(Number.isInteger(leaves) && leaves > 0);
    ok(color.array instanceof Uint8Array);
    equal(color.itemSize, 1);
    equal(tips.index, models[0].tips.index);
    equal(tips.drawRange.count, 96 * leaves);
    for (const [start, n] of [
      [0, tips.drawRange.count],
      [tips.userData.flat, 30 * leaves],
    ]) {
      const indices = tips.index.array.subarray(start, start + n);
      equal(indices.length, n);
      ok(indices.every((i) => i < position.count));
    }
    for (const attr of Object.values(tips.attributes)) {
      equal(attr.count, position.count);
      equal(attr.array.byteLength, attr.array.buffer.byteLength);
      ok(!arrays.has(attr.array.buffer));
      arrays.add(attr.array.buffer);
    }
    vertices += position.count;
  }
  equal(vertices, 75425);
  equal(marks, (vertices / 25) * 3);
});

test('leaf density zero leaves all shells and omits every raised blade and mark', () => {
  const { crowns: models, marks } = crowns(0);
  ok(models.length > 0 && models.every((m) => m.body && !m.tips));
  equal(marks, 0);
});

test('the seventeenth pigment bit preserves the height and the adjacent normal', () => {
  const size = 673 * 673, period = 65539;
  const elevations = new Int16Array(2 * size), lookup = new Int16Array(size);
  const colours = new Uint32Array(size), shadow = new Uint8Array(size);
  for (let i = 0; i < size; i++) {
    colours[i] = i % period;
    shadow[i] = colours[i] & 255;
    elevations[2 * i] = i & 32767;
    elevations[2 * i + 1] = -1;
  }
  const field = finishField({ colors: new Uint8Array(colours.buffer), shadow, elevations, lookup });
  const palette = new Uint32Array(field.palette.buffer);
  for (const i of [0, 32767, 65534, 65535, 65536, 65538, 65539, 131074, size - 1]) {
    const id = (lookup[i] & 65535) | ((elevations[2 * i] & 32768) << 1);
    equal(id, 1 + colours[i]);
    equal(palette[id], colours[i]);
    equal(field.contacts[id], 255 - shadow[i]);
    equal(elevations[2 * i] & 32767, i & 32767);
    equal(elevations[2 * i + 1], -1);
  }
});
