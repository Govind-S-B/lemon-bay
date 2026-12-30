import { assert, mapThree, mockGL, test } from '../../tests/fixtures.mjs';

const hooks = mapThree();
const T = await import('three');
const { down, landscape, pitch, world } = await import('./land.js');
const { parseView, constrain, reframe, shot, views } = await import('./camera.js');
const { builder, initialStyle, village } = await import('./studio.js');
const { surface } = await import('./waters/loch.js');
const summer = await builder('summer', new URLSearchParams());
const glade = await builder('glade', new URLSearchParams('first&water=mirror&headlands=1&fish=1'));
const hills = await import('./downs.js');
const land = landscape(hills);
const clearing = landscape({ ...hills, woods: await import('./woods.js') });
hooks.deregister();

test('Glade opens by default and explicit lake studies still open in Summer', () => {
  const style = (query, key = 'map') => initialStyle(new URLSearchParams(query), key);
  assert.equal(style(''), 'glade');
  assert.equal(style('empty&clean&still', 'ridge'), 'glade');
  assert.equal(style('first'), 'summer');
  assert.equal(style('water=loch'), 'summer');
  assert.equal(style('clean&still', 'lake'), 'summer');
  assert.equal(style('style=glade&water=loch', 'lake'), 'glade');
  assert.equal(style('style=summer'), 'summer');
});

test('Glade wraps three sides in woodland and carries the meadow around the lower point', () => {
  const cover = [0, 0, 0, 0];
  for (let i = -22; i <= 22; i++) {
    cover[0] += clearing.cover(-37, i);
    cover[1] += clearing.cover(i, -37);
    cover[2] += clearing.cover(37, i);
    cover[3] += clearing.cover(i, 37);
    assert.equal(clearing.cover(i, 64), 1);
  }
  for (const wooded of cover.slice(0, 3)) assert.ok(wooded / 45 > 0.7);
  assert.ok(cover[3] / 45 < 0.1);
  for (const [x, z] of [
    [-2, 34],
    [2, 31],
    [-18, 46],
    [10, 56],
    [28, 36],
    [33, 35],
  ]) {
    assert.ok(clearing.field(x, z).growth > 0.9);
    assert.ok(clearing.ground(x, z) > 0);
  }
  assert.ok(clearing.field(31, 32).gold > 0.5);
  assert.equal(clearing.rim, undefined);
  for (let z = -84; z <= 84; z++) {
    for (let x = -84; x <= 84; x++) {
      const y = clearing.ground(x, z);
      assert.ok(Number.isFinite(y) && y < 16 && y > -16);
      assert.ok(clearing.shore(x, z) > 6);
      const edge = Math.max(Math.abs(x), Math.abs(z));
      if (edge <= 26.5) assert.equal(clearing.cover(x, z), 0);
      if (edge <= 24) assert.equal(y, 0);
      if (edge <= 22) assert.equal(clearing.field(x, z).growth, 0);
    }
  }
  for (let x = -70; x <= -26; x++)
    assert.ok(Math.abs(clearing.ground(x, clearing.trailZ(x)) - clearing.ramp(x)) < 1e-6);
});

test('Glade keeps the trees and ground cover together as the foreground recedes', () => {
  const { setback, stands } = clearing.woods;
  for (let x = -84; x <= 84; x++) {
    for (let z = -84; z <= 84; z++) {
      const d = setback(x, z);
      if (z <= 17 || x <= -25 || x - z >= 25) assert.equal(d, 0);
      assert.ok(d >= 0 && x + d <= 84 && z + d <= 84);
      assert.ok(Math.abs(setback(x + d, z + d, true) - d) < 1e-9);
      assert.ok(Math.abs(clearing.cover(x + d, z + d) - stands(x, z)) < 1e-9);
    }
  }
});

test('the two sunlit slopes are visible above the Glade overview controls', () => {
  for (const [width, height] of [
    [390, 844],
    [514, 722],
    [1280, 1024],
    [1366, 768],
    [1440, 900],
    [1920, 1080],
  ]) {
    const [cx, cz, span] = shot('map', width / height, 'glade');
    for (const [x, z] of [
      [7, 42],
      [31, 32],
    ]) {
      const u = (x - cx - z + cz) * Math.SQRT1_2;
      const v = (x - cx + z - cz) * down - Math.cos(pitch) * clearing.ground(x, z);
      assert.ok(Math.abs(u) < (span * width) / height);
      assert.ok(((1 - v / span) * height) / 2 > 75);
    }
  }
});

test('the build area stays clear and level as the meadow rises beyond the verge', () => {
  let high = 0;
  for (let z = -84; z <= 84; z += 0.5) {
    for (let x = -84; x <= 84; x += 0.5) {
      const y = land.ground(x, z);
      assert.ok(y >= -3 && y < 16, 'height must fit both the atlas and the signed 16-bit terrain');
      const edge = Math.max(Math.abs(x), Math.abs(z));
      if (edge <= 24.5) assert.equal(y, 0);
      if (edge <= 22) assert.equal(land.field(x, z).growth, 0);
      if (z > 25 && z < 45 && x > -15 && x < 20) high = Math.max(high, y);
    }
  }
  assert.ok(high > 4);
  for (let x = -70; x <= -26; x += 0.25) {
    const z = land.trailZ(x);
    assert.ok(Math.abs(land.ground(x, z) - land.ramp(x)) < 1e-6);
    // The centreline continues past the fork into the grassy pull-off.
    if (land.path(x, z) <= 1) assert.equal(land.field(x, z).growth, 0);
  }
});

test('the bank, lake bed and grass agree on both sides of the whole shoreline', () => {
  for (let i = 0; i < 1024; i++) {
    const t = i / 1024;
    const edge = land.rim(t),
      wet = land.rim(t, -0.36),
      dry = land.rim(t, 0.36);
    assert.ok(Math.abs(land.shore(...edge)) < 0.05);
    assert.ok(land.ground(...wet) < land.level);
    assert.ok(land.ground(...dry) > land.level);
    assert.equal(land.field(...wet).growth, 0);
    assert.ok(Math.max(...edge.map(Math.abs)) > 25);
  }
});

test('the lake fits the map and dedicated view across the review sizes', () => {
  for (const ratio of [390 / 844, 320 / 635, 514 / 722, 1600 / 980, 16 / 9, 4 / 3]) {
    for (const view of ['map', 'lake']) {
      const [cx, cz, span] = shot(view, ratio);
      for (let i = 0; i < 512; i++) {
        const [x, z] = land.rim(i / 512);
        const u = (x - cx - z + cz) * Math.SQRT1_2,
          v = (x - cx + z - cz) * down;
        if (view === 'map') assert.ok(x > z && x + z < 0 && v < 0);
        assert.ok(Math.abs(u) < span * ratio && Math.abs(v) < span);
      }
    }
  }
});

test('camera stops and high zoom-out bounds keep all four corners on ground', () => {
  for (const aspect of [0.46, 0.71, 1, 1.61, 2.4, 3.3]) {
    for (const [x, z, span] of [
      ...Object.keys(views).map((name) => shot(name, aspect)),
      ...['map', 'ridge', 'field'].map((name) => shot(name, aspect, 'glade')),
      constrain([110, -210, 200], aspect),
    ]) {
      for (const sx of [1, -1])
        for (const sz of [1, -1]) {
          const [a, b] = world(sx * span * aspect, sz * span);
          assert.ok(Math.abs(x + a) < 80 && Math.abs(z + b) < 80);
        }
    }
  }
  for (const key of ['NaN,0,3', '-2,1,-1', '1,,1', 'constructor', '']) assert.equal(parseView(key), 'map');
  const key = '3.7557,-43.9688,12.2905';
  assert.deepEqual(shot(parseView(key), 514 / 722), [3.7557, -43.9688, 12.2905]);
});

test('Glade has living grass, flowers and both tree species without lake geometry', () => {
  const gl = mockGL({ getProgramParameter: (_, key) => key === 'LINK_STATUS', viewport() {} });
  const scene = new T.Scene();
  const environment = glade(scene, { getContext: () => gl, clear() {}, render() {}, setRenderTarget() {} });
  const names = new Set();
  scene.traverse((obj) => {
    if (!obj.isMesh) return;
    names.add(obj.name);
    assert.ok(!obj.material.uniforms?.bedDepth);
  });
  assert.ok(names.has('Grove • broad crowns'));
  assert.ok(names.has('Firs • layered sprays'));
  assert.ok(names.has('Meadow • wildflowers'));
  assert.ok(names.has('Oats • hanging sprays'));
  assert.ok(![...names].some((name) => /lake|shore|lotus|lilies|reeds|minnow|headland/i.test(name)));
  assert.ok(environment.water.children.some((group) => group.name === 'Meadow • breeze'));
  environment.update(1.7, 36.5);
  assert.equal(environment.light.time.value, 1.7);
});

test('pinching and dragging together preserve the ground anchor at the zoom stop', () => {
  const frame = [-2, 5, 9],
    a = { x: 142, y: 316 },
    b = { x: 211, y: 327 };
  const point = ([cx, cz, span], p) => {
    const [x, z] = world(((p.x - 257) * span) / 361, ((p.y - 361) * span) / 361);
    return [x + cx, z + cz];
  };
  for (const scale of [0.001, 0.67, 1, 2]) {
    const moved = reframe(frame, 514, 722, a, b, scale);
    const [x, z] = point(frame, a),
      [u, v] = point(moved, b);
    assert.ok(Math.hypot(x - u, z - v) < 1e-9);
  }
});

test('Summer assembles with open water, moving grass, wildflowers and the matte surface', () => {
  const gl = mockGL({ getProgramParameter: (_, key) => key === 'LINK_STATUS', viewport() {} });
  const scene = new T.Scene();
  const environment = summer(scene, { getContext: () => gl, clear() {}, render() {}, setRenderTarget() {} });
  const names = new Set();
  scene.traverse((obj) => {
    if (obj.isMesh) names.add(obj.name);
  });
  assert.ok(names.has('Meadow • wildflowers'));
  assert.ok(names.has('Firs • layered sprays'));
  assert.ok(names.has('Zephyr • sunlit bent grass'));
  assert.ok(![...names].some((name) => /rushes|lotus|water lilies|reeds/i.test(name)));
  const lake = environment.water.children.find((m) => m.isMesh && m.material.uniforms.bedDepth);
  assert.ok(lake.material.fragmentShader.includes(surface));
  assert.ok(!lake.material.fragmentShader.includes('glint('));
  environment.update(3.7, 13);
  assert.equal(environment.light.time.value, 3.7);
  const a = village(),
    b = village();
  a.sites.vault.plot[0]++;
  assert.notDeepEqual(a.sites.vault.plot, b.sites.vault.plot);
});
