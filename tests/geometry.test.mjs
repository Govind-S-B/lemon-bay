import { test, assert, mapThree } from './fixtures.mjs';

const hooks = mapThree();
const { Shape } = await import('../scenery/core.js');
const T = await import('three');
const { landscape } = await import('../scenery/meadow/land.js');
const { surface } = await import('../scenery/meadow/grass.js');
const { terrain } = await import('../scenery/meadow/terrain.js');
const { palette } = await import('../scenery/materials.js');
const { settings } = await import('../scenery/settings.js');
hooks.deregister();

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
      assert.deepEqual(staged.attributes[key].array, plain.attributes[key].array);
    }
    assert.deepEqual(staged.index.array, plain.index.array);
    assert.equal(staged.index.array.constructor, last === 65535 ? Uint32Array : Uint16Array);
  }
});

test('Glade terrain shares one index buffer and matches height, normal and path across seams', () => {
  const land = landscape();
  const world = new T.Group();
  terrain(world, palette(settings.light), land, surface);
  const grid = world.children[0].geometry.index;
  const seams = new Map();
  const tiles = new Set();
  for (const { geometry, material, position, scale } of world.children) {
    assert.equal(geometry.index, grid);
    const { position: p, normal, uv } = geometry.attributes;
    const width = Math.sqrt(p.count);
    const span = p.getX(width - 1) * scale.x;
    assert.equal(grid.count, 6 * (width - 1) ** 2);
    assert.equal(span, 14);
    assert.ok(position.x >= -84 && position.x + span <= 84);
    assert.ok(position.z >= -84 && position.z + span <= 84);
    tiles.add([position.x, position.z].join());
    for (let i = 0; i < p.count; i++) {
      if (i >= width && i < p.count - width && i % width && (i + 1) % width) continue;
      const x = position.x + p.getX(i) * scale.x;
      const z = position.z + p.getZ(i) * scale.z;
      const y = p.getY(i) * scale.y;
      const path = (uv?.getX(i) ?? material.defaultAttributeValues.uv[0]) / 1024;
      assert.ok(Math.abs(y - land.ground(x, z)) <= 1 / 4096 + 0.000001);
      assert.ok(Math.abs(path - Math.min(10, land.path(x, z))) <= 1 / 2048);
      const key = [x, z].join();
      const edge = [y, normal.getX(i), normal.getY(i), normal.getZ(i), path];
      if (seams.has(key)) assert.deepEqual(edge, seams.get(key));
      else seams.set(key, edge);
    }
  }
  assert.equal(tiles.size, 12 * 12);
  assert.equal(tiles.size, world.children.length);
});
