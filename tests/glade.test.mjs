import { test, equal, ok, T, ortho, mockRenderer, pitch, aimCamera, resizeView, mapView } from './graphics.mjs';
import { buildGlade } from '../src/scenery/glade.js';
import { shot, views, constrain } from '../src/scenery/meadow/camera.js';
import { down, landscape } from '../src/scenery/meadow/land.js';
import { woodland, setback, stands } from '../src/scenery/meadow/woods.js';

test('the playable Glade sleeps over the empty board and wakes on the meadow', async () => {
  const renderer = mockRenderer(4096);
  renderer.info.autoReset = false;
  renderer.setSize(803, 530);
  let uploads = 0;
  const stream = renderer.stream;
  renderer.stream = (slot, n) => {
    uploads++;
    stream(slot, n);
  };
  const scene = new T.Scene();
  const environment = await buildGlade(scene, renderer);
  const camera = ortho(32, 24);
  const aspect = 803 / 530;
  const { air, road, motion } = environment;
  const names = new Set();
  scene.traverse((obj) => { if (obj.isMesh) names.add(obj.name); });
  for (const name of ['Grove • broad crowns', 'Firs • layered sprays']) ok(names.has(name));
  const plants = air.children.filter((m) => m.userData.instances);
  const count = () => plants.reduce((sum, m) => sum + m.count, 0);
  const all = count();
  ok(road.grade(-40) > road.grade(-26));
  for (const name of ['Meadow • wildflowers', 'Oats • hanging sprays']) ok(plants.some(m => m.name === name));
  ok(motion.patches.length);
  renderer.seal(scene, air);
  for (const bands of [3, 1]) {
    renderer.sceneBands = bands;
    const draw = mapView(renderer, camera, { scene, meadow: environment });
    const frame = (view, time) => {
      const [x, z, size] = constrain(view, aspect);
      resizeView(camera, size, aspect);
      aimCamera(camera, x, z);
      environment.update(time, camera.top);
      renderer.info.reset();
      draw();
      return renderer.info.render.calls;
    };
    const centre = [0, 0, 3];
    ok(frame(centre, 0));
    equal(frame(centre, 1), 0);
    const flowers = shot('flowers', aspect);
    uploads = 0;
    ok(frame(flowers, 2));
    ok(uploads > 0);
    uploads = 0;
    ok(frame(flowers, 3));
    equal(uploads, 0);
    ok(count() > 0 && count() < all);
    equal(environment.light.time.value, 3);
    ok(frame(centre, 4));
    equal(frame(centre, 5), 0);
  }
});

const land = landscape();

function scanGround(step, level, inspect) {
  for (let z = -84; z <= 84; z += step) {
    for (let x = -84; x <= 84; x += step) {
      const y = land.ground(x, z);
      const edge = Math.max(Math.abs(x), Math.abs(z));
      inspect(x, y, z, edge);
      if (edge <= level) equal(y, 0);
      if (edge <= 22) equal(land.field(x, z).growth, 0);
    }
  }
}

function scanTrail(step, inspect) {
  for (let x = -70; x <= -26; x += step) {
    const z = land.trailZ(x);
    ok(Math.abs(land.ground(x, z) - land.ramp(x)) < 1e-6);
    inspect?.(x, z);
  }
}

test('Glade wraps three sides in woodland and carries the meadow around the lower point', () => {
  const cover = [0, 0, 0, 0];
  for (let i = -22; i <= 22; i++) {
    cover[0] += woodland(-37, i);
    cover[1] += woodland(i, -37);
    cover[2] += woodland(37, i);
    cover[3] += woodland(i, 37);
    equal(woodland(i, 64), 1);
  }
  for (const wooded of cover.slice(0, 3)) ok(wooded / 45 > 0.7);
  ok(cover[3] / 45 < 0.1);
  for (const [x, z] of [
    [-2, 34],
    [2, 31],
    [-18, 46],
    [10, 56],
    [28, 36],
    [33, 35],
  ]) {
    ok(land.field(x, z).growth > 0.9);
    ok(land.ground(x, z) > 0);
  }
  ok(land.field(31, 32).gold > 0.5);
  scanGround(1, 24, (x, y, z, edge) => {
    ok(Number.isFinite(y) && y < 16 && y > -16);
    if (edge <= 26.5) equal(woodland(x, z), 0);
  });
  scanTrail(1);
});

test('Glade keeps the trees and ground cover together as the foreground recedes', () => {
  for (let x = -84; x <= 84; x++) {
    for (let z = -84; z <= 84; z++) {
      const d = setback(x, z);
      if (z <= 17 || x <= -25 || x - z >= 25) equal(d, 0);
      ok(d >= 0 && x + d <= 84 && z + d <= 84);
      ok(Math.abs(setback(x + d, z + d, true) - d) < 1e-9);
      ok(Math.abs(woodland(x + d, z + d) - stands(x, z)) < 1e-9);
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
      ok(Math.abs(u) < (span * width) / height);
      ok(((1 - v / span) * height) / 2 > 75);
    }
  }
});

test('the build area stays clear and level as the meadow rises beyond the verge', () => {
  let high = 0;
  scanGround(0.5, 24.5, (x, y, z) => {
    ok(y >= -3 && y < 16, 'height must fit both the atlas and the signed 16-bit terrain');
    if (z > 25 && z < 45 && x > -15 && x < 20) high = Math.max(high, y);
  });
  ok(high > 4);
  scanTrail(0.25, (x, z) => {
    // The centreline continues past the fork into the grassy pull-off.
    if (land.path(x, z) <= 1) equal(land.field(x, z).growth, 0);
  });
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
          ok(Math.abs(x + a) < 80 && Math.abs(z + b) < 80);
        }
    }
  }
});
