import { test, assert, mapThree } from './fixtures.mjs';

const hooks = mapThree();
const T = await import('three');
const { workshopLight } = await import('../game/light.js');
hooks.deregister();

test('shadow maps retain their sample grid, refresh moving details and follow a landing', () => {
  const time = { value: 0 };
  const light = workshopLight({ time, sun: { value: new T.Vector2(-0.18, -0.74) } });
  const scene = new T.Scene();
  scene.add(light.lawn);
  function actor(name, joint) {
    const parent = new T.Group();
    parent.userData.joint = joint;
    scene.add(parent);
    const mesh = new T.Mesh(new T.BoxGeometry(1, 1, 1), light.material);
    mesh.layers.enable(1);
    mesh.name = name;
    parent.add(mesh);
    parent.position.set(-14, 0.5, -11);
    return parent;
  }
  const house = actor('wall', false);
  const door = actor('door', true);
  const prev = new T.WebGLRenderTarget(32, 32);
  const tint = new T.Color(0x8a7772);
  let current = prev,
    alpha = 0.75;
  const casts = [];
  const renderer = {
    capabilities: { maxTextureSize: 8192 },
    getRenderTarget() {
      return current;
    },
    setRenderTarget(t) {
      current = t;
    },
    autoClear: false,
    getClearAlpha() {
      return alpha;
    },
    getClearColor(c) {
      return c.copy(tint);
    },
    setClearColor(c, a) {
      tint.set(c);
      alpha = a;
    },
    releaseDepth() {},
    clear() {},
    render(stage, camera, list) {
      if (!list) stage.updateMatrixWorld();
      if (!stage.overrideMaterial?.uniforms.direction) return;
      assert.equal(current.texture.format, T.RedFormat);
      assert.equal(current.depthBuffer, false);
      assert.equal(stage.overrideMaterial.blendEquation, T.MaxEquation);
      const { field, direction } = stage.overrideMaterial.uniforms;
      const scale = (direction.value.x ? 1536 : 1024) / 56;
      const { x, y, z } = field.value;
      assert(Math.abs(x * scale - Math.round(x * scale)) < 1e-8);
      assert(Math.abs(y * scale - Math.round(y * scale)) < 1e-8);
      assert(Math.abs((2 * scale) / z - current.width) < 1e-8);
      assert.equal(current.height, current.width);
      const record = (o) => {
        if (!o.isMesh || (!list && !camera.layers.test(o.layers))) return;
        const p = o.matrixWorld.elements;
        assert(Math.abs(p[12] - x) < 1 / z && Math.abs(p[14] - y) < 1 / z);
        casts.push(o.name);
      };
      if (list) list.forEach(record);
      else stage.traverseVisible(record);
    },
  };
  function step(t, dirty = false) {
    casts.length = 0;
    time.value = t;
    light.shadows(renderer, scene, dirty);
    assert.equal(current, prev);
    assert.equal(renderer.autoClear, false);
    assert.equal(scene.overrideMaterial, null);
    assert.equal(alpha, 0.75);
    const original = new T.Color(0x8a7772);
    assert.equal(tint.r, original.r);
    assert.equal(tint.g, original.g);
    assert.equal(tint.b, original.b);
    return casts.sort();
  }
  const both = ['door', 'door', 'wall', 'wall'];
  assert.deepEqual(step(0, true), both);
  assert.deepEqual(step(0.01), []);
  door.rotation.y = 0.3;
  assert.deepEqual(step(0.05), ['door', 'door']);
  house.position.y += 0.18;
  assert.deepEqual(step(0.1), both);
  house.position.y -= 0.18;
  assert.deepEqual(step(0.15), both);
  assert.deepEqual(step(0.2), ['door', 'door']);
  house.position.x = 21;
  assert.deepEqual(step(0.201, true), both);
  light.lawn.onBeforeRender(renderer, scene, { top: 1.28 });
  assert(!light.lawn.material.uniforms.baked?.value);
  light.material.uniforms.portrait.value = true;
  light.lawn.visible = false;
  assert.deepEqual(step(0.202, true), both);
  light.material.uniforms.portrait.value = false;
  light.lawn.visible = true;
  assert.deepEqual(step(0.203, true), both);
});
