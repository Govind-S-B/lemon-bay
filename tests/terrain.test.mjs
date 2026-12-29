import { test, assert, mapThree } from './fixtures.mjs';

const hooks = mapThree();
const T = await import('three');
const { terrain, landscape } = await import('../scenery/ground.js');
const { settings } = await import('../scenery/settings.js');
hooks.deregister();

function build(options) {
  const land = landscape(options);
  land.shade(-26, 6, 0.8, 0.5);
  const paint = () => new T.ShaderMaterial();
  const group = new T.Group();
  terrain(group, { paint }, land, options);
  return { land, group };
}

function audit(group, top, bake = false) {
  const land = new Map(),
    bank = new Map();
  let area = 0,
    count = 0;
  for (const mesh of group.children) {
    const g = mesh.geometry;
    mesh.onBeforeRender(null, group, { top }, g, bake ? {} : mesh.material);
    const { start, count: length } = g.drawRange;
    const index = g.index.array;
    const p = g.attributes.position;
    assert.ok(start >= 0 && length > 0 && length % 3 === 0 && start + length <= index.length);
    for (let i = start; i < start + length; i += 3) {
      const a = index[i],
        b = index[i + 1],
        c = index[i + 2];
      const dx = p.getX(c) - p.getX(a),
        dz = p.getZ(c) - p.getZ(a);
      const ex = p.getX(b) - p.getX(a),
        ez = p.getZ(b) - p.getZ(a);
      const twice = dx * ez - dz * ex;
      assert.ok(twice > 0);
      area += twice * 0.5 * mesh.scale.x * mesh.scale.z;
      count++;
    }
    if (mesh.position.z < 14) continue;
    for (const id of new Set(index.subarray(start, start + length))) {
      const z = mesh.position.z + p.getZ(id) * mesh.scale.z;
      if (z !== 25 && z !== 34) continue;
      const x = mesh.position.x + p.getX(id) * mesh.scale.x;
      const y = mesh.position.y + p.getY(id) * mesh.scale.y;
      const points = mesh.position.z > 25 && mesh.position.z < 34 ? bank : land;
      const key = z * 256 + x;
      if (points.has(key)) assert.equal(points.get(key), y);
      points.set(key, y);
    }
  }
  assert.equal(area, 168 * 168);
  assert.ok(bank.size > 1000);
  assert.deepEqual(bank, land);
  return count;
}

test('terrain covers the world and the tidal strip meets both banks at each detail level', () => {
  const { group, land } = build(settings);
  for (const mesh of group.children) {
    const p = mesh.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = mesh.position.x + p.getX(i) * mesh.scale.x;
      const y = mesh.position.y + p.getY(i) * mesh.scale.y;
      const z = mesh.position.z + p.getZ(i) * mesh.scale.z;
      assert.ok(Math.abs(y - land.ground(x, z)) < (z >= 34 ? 0.00049 : 0.000124));
    }
  }
  const near = audit(group, 1.28);
  const far = audit(group, 31.35);
  assert.ok(near > far);
  assert.equal(audit(group, 84, true), near);
  assert.equal(audit(group, 20), far);
  assert.equal(audit(group, 19.99), near);
});

test('a wider beach keeps fine rows through the full tidal strip', () => {
  const { group } = build({ ...settings, shore: { ...settings.shore, width: 1.38 } });
  assert.ok(audit(group, 1.28) > audit(group, 31.35));
});

test('the western path remains open at map zoom with matched half-cell edges', () => {
  const { group, land } = build(settings);
  const tile = group.children.find((m) => m.position.x === -26 && m.position.z === 18);
  const g = tile.geometry,
    { position: p, color: c } = g.attributes;
  for (const top of [20, 31.35, 48]) {
    tile.onBeforeRender(null, group, { top }, g, tile.material);
    const { start, count } = g.drawRange;
    const ids = new Set(g.index.array.subarray(start, start + count));
    let path = 0,
      edge = 0;
    for (const i of ids) {
      const x = tile.position.x + p.getX(i) * tile.scale.x;
      const z = tile.position.z + p.getZ(i) * tile.scale.z;
      if (x === -26.25 && z === 13.5) {
        const distance = (1 - c.getY(i)) * (1.5 * settings.trail.width + 1);
        assert.ok(Math.abs(distance - land.path(x, z)) < 0.005);
        assert.ok(distance < 0.1);
        path++;
      }
      if (x === -28 || x === -24 || z === 12 || z === 24) {
        assert.equal(2 * x, Math.round(2 * x));
        assert.equal(2 * z, Math.round(2 * z));
        edge++;
      }
    }
    assert.equal(path, 1);
    assert.equal(edge, 64);
  }
});
