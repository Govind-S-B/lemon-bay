import { test, assert, mapThree, mockGL, canvasFor } from './fixtures.mjs';

const hooks = mapThree();
const T = await import('three');
const { WebGLRenderer } = await import('../engine.js');
const { sceneRenderer } = await import('../scenery/render.js');
const { buildGlade } = await import('../scenery/glade.js');
const { lens, shot } = await import('../atelier/meadow/camera.js');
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
  const { water, road } = environment;
  const plants = water.children[0].children.filter((m) => m.userData.instances);
  const count = () => plants.reduce((sum, m) => sum + m.count, 0);
  const all = count();
  assert.ok(road.grade(-40) > road.grade(-26));
  assert.equal(water.children.length, 1);
  assert.ok(plants.some((m) => m.name === 'Meadow • wildflowers'));
  assert.ok(plants.some((m) => m.name === 'Oats • hanging sprays'));
  assert.ok(water.userData.motion.patches.length);
  renderer.seal(scene, water);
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
    const flowers = shot('flowers', 803 / 530, 'glade');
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
