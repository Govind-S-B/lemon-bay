import { test, assert, mapThree } from './fixtures.mjs';

const hooks = mapThree();
const T = await import('three');
const { workshopLight } = await import('../game/light.js');
hooks.deregister();

test('ground refresh covers old and new silhouettes, hidden casters, grid changes and the last column', () => {
  const time = { value: 0 },
    sun = { value: new T.Vector2(-0.18, -0.74) };
  const light = workshopLight({ time, sun });
  const scene = new T.Scene();
  scene.add(light.lawn);
  const wall = new T.Mesh(new T.BoxGeometry(23, 1, 19), light.material);
  const prop = new T.Group();
  prop.userData.joint = true;
  const lamp = new T.Mesh(new T.BoxGeometry(0.75, 1, 0.5), light.material);
  prop.add(lamp);
  scene.add(wall, prop);
  wall.layers.enable(1);
  lamp.layers.enable(1);
  let shade,
    mask,
    ground,
    updates = 0,
    target;
  const renderer = {
    autoClear: true,
    getRenderTarget: () => target,
    setRenderTarget: (t) => {
      target = t;
    },
    getClearColor: (c) => c.set(0),
    getClearAlpha: () => 1,
    setClearColor() {},
    releaseDepth() {},
    render(stage) {
      const attr = stage.userData.instances?.strip;
      if (!attr) return;
      assert.equal(renderer.autoClear, false);
      assert.equal(target.texture.format, T.RedFormat);
      assert.equal(target.depthBuffer, false);
      assert.equal(attr.usage, T.DynamicDrawUsage);
      assert.equal(attr.version, ++updates);
      assert(stage.count <= attr.count);
      shade = stage.material.uniforms.field.value;
      ground = stage.material.uniforms.groundField.value;
      mask = new Uint8Array(32 * 32);
      for (let k = 0; k < stage.count; k++) {
        const [x, y, w, h] = attr.array.subarray(k * 4, k * 4 + 4);
        assert(w > 0 && h > 0 && x + w <= 32 && y + h <= 32);
        for (let j = y; j < y + h; j++)
          for (let i = x; i < x + w; i++) {
            const cell = j * 32 + i;
            assert.equal(mask[cell], 0);
            mask[cell] = 1;
          }
      }
    },
  };
  const look = new T.OrthographicCamera(-2, 2, 1.28, -1.28, 0.1, 260);
  look.position.set(10, 16, 10);
  look.lookAt(0, 0, 0);
  look.updateMatrixWorld();
  function step(x, y, z, lens) {
    mask = null;
    prop.position.set(x, y, z);
    time.value += 0.05;
    light.shadows(renderer, scene, false, lens);
    assert(mask);
    assert.equal(target, undefined);
    assert.equal(renderer.autoClear, true);
    return mask.reduce((s, n) => s + n, 0);
  }
  function covered(x, y, z) {
    for (const d of [sun.value, { x: 0, y: 0 }]) {
      const r = Math.hypot(0.375, 0.5, 0.25);
      const width = r * Math.hypot(1, d.x) + 0.48;
      const height = r * Math.hypot(1, d.y) + 0.48;
      const u = x - d.x * y,
        v = z - d.y * y;
      for (let i = 0; i < 32; i++)
        for (let j = 0; j < 32; j++) {
          const dx = (i + 0.5 - 16) / (16 * ground.z) + ground.x;
          const dz = ground.y - (j + 0.5 - 16) / (16 * ground.z);
          if (Math.abs(dx - u) < width && Math.abs(dz - v) < height) assert.equal(mask[32 * j + i], 1);
        }
    }
  }
  assert.equal(step(-11, 1, -8), 1024);
  step(-11, 1, -8);
  assert(step(10, 2, 7) < 128);
  covered(-11, 1, -8);
  covered(10, 2, 7);
  lamp.visible = false;
  assert(step(0, 1, 0) < 64);
  covered(10, 2, 7);
  assert.equal(step(0, 1, 0), 0);
  lamp.visible = true;
  assert.equal(step(0, 1, 0, look), 1024);
  assert(ground.z > shade.z);
  step(0, 1, 0, look);
  const edge = ground.x + 1 / ground.z - 0.05;
  assert(step(edge, 1, 0, look) < 1024);
  assert(mask.some((x, k) => x && k % 32 === 31));
  covered(edge, 1, 0);
  look.position.z += 2.5;
  look.updateMatrixWorld();
  assert.equal(step(1, 1, 1, look), 1024);
  assert.equal(step(1, 1, 1), 1024);
  wall.position.x = 0.2;
  assert.equal(step(1, 1, 1), 1024);
});
