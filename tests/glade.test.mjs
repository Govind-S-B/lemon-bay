import { test, assert, mapThree, mockGL, canvasFor } from './fixtures.mjs';

const hooks = mapThree();
const T = await import('three');
const { WebGLRenderer } = await import('../engine.js');
const { sceneRenderer } = await import('../scenery/render.js');
const { buildGlade } = await import('../scenery/glade.js');
const { shot, views, constrain } = await import('../scenery/meadow/camera.js');
const { down, landscape } = await import('../scenery/meadow/land.js');
const { woodland, setback, stands } = await import('../scenery/meadow/woods.js');
hooks.deregister();

test('the playable Glade sleeps over the empty board and wakes on the meadow', () => {
  const gl = mockGL({
    getParameter: () => 4096,
    getProgramParameter: (_, key) => key === 'LINK_STATUS',
  });
  const renderer = new WebGLRenderer({ canvas: canvasFor(gl) });
  renderer.info.autoReset = false;
  renderer.setSize(803, 530, false);
  let uploads = 0;
  const stream = renderer.stream;
  renderer.stream = (slot, n) => {
    uploads++;
    stream(slot, n);
  };
  const scene = new T.Scene();
  const environment = buildGlade(scene, renderer);
  const { camera, set } = lens();
  const { air, road, motion } = environment;
  const names = new Set();
  scene.traverse((obj) => { if (obj.isMesh) names.add(obj.name); });
  assert.ok(names.has('Grove • broad crowns'));
  assert.ok(names.has('Firs • layered sprays'));
  const plants = air.children.filter((m) => m.userData.instances);
  const count = () => plants.reduce((sum, m) => sum + m.count, 0);
  const all = count();
  assert.ok(road.grade(-40) > road.grade(-26));
  assert.ok(plants.some((m) => m.name === 'Meadow • wildflowers'));
  assert.ok(plants.some((m) => m.name === 'Oats • hanging sprays'));
  assert.ok(motion.patches.length);
  renderer.seal(scene, air);
  for (const bands of [3, 1]) {
    renderer.sceneBands = bands;
    const draw = sceneRenderer(renderer, scene, camera, environment, new T.Group());
    const frame = (view, time) => {
      set(view, 803 / 530);
      environment.update(time, camera.top);
      renderer.info.reset();
      draw();
      return renderer.info.render.calls;
    };
    const centre = [0, 0, 3];
    assert.ok(frame(centre, 0));
    assert.equal(frame(centre, 1), 0);
    const flowers = shot('flowers', 803 / 530);
    uploads = 0;
    assert.ok(frame(flowers, 2));
    assert.ok(uploads > 0);
    uploads = 0;
    assert.ok(frame(flowers, 3));
    assert.equal(uploads, 0);
    assert.ok(count() > 0 && count() < all);
    assert.equal(environment.light.time.value, 3);
    assert.ok(frame(centre, 4));
    assert.equal(frame(centre, 5), 0);
  }
});

const pitch = (48.6 * Math.PI) / 180;
const land = landscape();

function lens() {
  const camera = new T.OrthographicCamera(-32, 32, 24, -24, 0.1, 260);
  const aim = new T.Vector3();
  const flank = Math.cos(pitch) * Math.SQRT1_2;
  const offset = new T.Vector3(flank, Math.sin(pitch), flank).multiplyScalar(130);
  function set(frame, aspect) {
    const [x, z, size] = constrain(frame, aspect);
    aim.set(x, 0, z);
    camera.top = size;
    camera.bottom = -size;
    camera.right = size * aspect;
    camera.left = -camera.right;
    camera.position.copy(aim).add(offset);
    camera.lookAt(aim);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  return { camera, set };
}

test('Glade wraps three sides in woodland and carries the meadow around the lower point', () => {
  const cover = [0, 0, 0, 0];
  for (let i = -22; i <= 22; i++) {
    cover[0] += woodland(-37, i);
    cover[1] += woodland(i, -37);
    cover[2] += woodland(37, i);
    cover[3] += woodland(i, 37);
    assert.equal(woodland(i, 64), 1);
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
    assert.ok(land.field(x, z).growth > 0.9);
    assert.ok(land.ground(x, z) > 0);
  }
  assert.ok(land.field(31, 32).gold > 0.5);
  for (let z = -84; z <= 84; z++) {
    for (let x = -84; x <= 84; x++) {
      const y = land.ground(x, z);
      assert.ok(Number.isFinite(y) && y < 16 && y > -16);
      const edge = Math.max(Math.abs(x), Math.abs(z));
      if (edge <= 26.5) assert.equal(woodland(x, z), 0);
      if (edge <= 24) assert.equal(y, 0);
      if (edge <= 22) assert.equal(land.field(x, z).growth, 0);
    }
  }
  for (let x = -70; x <= -26; x++)
    assert.ok(Math.abs(land.ground(x, land.trailZ(x)) - land.ramp(x)) < 1e-6);
});

test('Glade keeps the trees and ground cover together as the foreground recedes', () => {
  for (let x = -84; x <= 84; x++) {
    for (let z = -84; z <= 84; z++) {
      const d = setback(x, z);
      if (z <= 17 || x <= -25 || x - z >= 25) assert.equal(d, 0);
      assert.ok(d >= 0 && x + d <= 84 && z + d <= 84);
      assert.ok(Math.abs(setback(x + d, z + d, true) - d) < 1e-9);
      assert.ok(Math.abs(woodland(x + d, z + d) - stands(x, z)) < 1e-9);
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
    const [cx, cz, span] = shot('map', width / height);
    for (const [x, z] of [
      [7, 42],
      [31, 32],
    ]) {
      const u = (x - cx - z + cz) * Math.SQRT1_2;
      const v = (x - cx + z - cz) * down - Math.cos(pitch) * land.ground(x, z);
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

test('camera stops and high zoom-out bounds keep all four corners on ground', () => {
  for (const aspect of [0.46, 0.71, 1, 1.61, 2.4, 3.3]) {
    for (const [x, z, span] of [
      ...Object.keys(views).map((name) => shot(name, aspect)),
      constrain([110, -210, 200], aspect),
    ]) {
      for (const sx of [1, -1])
        for (const sz of [1, -1]) {
          const u = sx * span * aspect * Math.SQRT1_2, v = sz * span / (2 * down);
          const a = u + v, b = v - u;
          assert.ok(Math.abs(x + a) < 80 && Math.abs(z + b) < 80);
        }
    }
  }
});
