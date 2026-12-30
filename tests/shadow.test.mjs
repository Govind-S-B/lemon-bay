import {
  test, equal, deepEqual, notEqual, ok, T, shader, testBlock, ortho, aimCamera, passRenderer, villageLight,
} from './scene.mjs';
import { workshopLight } from '../src/rendering/light.js';
import { roofAnchor } from '../src/rendering/sight.js';
import { skylight } from '../src/rendering/skylight.js';

function shadowTarget(renderer) {
  const target = renderer.getRenderTarget();
  equal(target.texture.format, T.RedFormat);
  equal(target.depthBuffer, false);
  return target;
}

function litScene(value = 0) {
  const palette = villageLight({ value });
  const light = workshopLight(palette);
  const scene = new T.Scene();
  scene.add(light.lawn);
  function group(joint = true) {
    const parent = new T.Group();
    parent.userData.joint = joint;
    scene.add(parent);
    return parent;
  }
  function box(parent, width = 1, depth = width) {
    const mesh = new T.Mesh(testBlock(width, 1, depth), light.material);
    mesh.layers.enable(1);
    parent.add(mesh);
    return mesh;
  }
  return { ...palette, light, scene, group, box };
}

test('shadow maps retain their sample grid, refresh moving details and follow a landing', () => {
  const { time, light, scene, group, box } = litScene();
  function actor(name, joint) {
    const parent = group(joint);
    box(parent).name = name;
    parent.position.set(-14, 0.5, -11);
    return parent;
  }
  const house = actor('wall', false);
  const door = actor('door', true);
  const prev = new T.WebGLRenderTarget(32, 32);
  const tint = { ...new T.Color(0x8a7772), a: 0.75 };
  const casts = [];
  const renderer = passRenderer({
    autoClear: false,
    clearRGBA: { ...tint },
    render(stage, camera, list) {
      if (!list) stage.updateMatrixWorld();
      const cast = stage.overrideMaterial;
      if (!cast?.uniforms.direction) return;
      deepEqual(renderer.clearRGBA, { r: 0, g: 0, b: 0, a: 1 });
      const current = shadowTarget(renderer);
      equal(cast.blendEquation, T.MaxEquation);
      const { field, direction } = cast.uniforms;
      const scale = (direction.value.x ? 1536 : 1024) / 56;
      const { x, y, z } = field.value;
      for (const cell of [x * scale, y * scale]) ok(Math.abs(cell - Math.round(cell)) < 1e-8);
      ok(Math.abs((2 * scale) / z - current.width) < 1e-8);
      equal(current.height, current.width);
      const record = (o) => {
        if (!o.isMesh || (!list && !camera.layers.test(o.layers))) return;
        const p = o.matrixWorld.elements;
        ok(Math.abs(p[12] - x) < 1 / z && Math.abs(p[14] - y) < 1 / z);
        casts.push(o.name);
      };
      if (list) list.forEach(record);
      else stage.traverseVisible(record);
    },
  }, prev);
  function step(t, expected, dirty = false) {
    casts.length = 0;
    time.value = t;
    light.shadows(renderer, scene, dirty);
    equal(renderer.getRenderTarget(), prev);
    equal(renderer.autoClear, false);
    equal(scene.overrideMaterial, null);
    deepEqual(renderer.clearRGBA, tint);
    deepEqual(casts.sort(), expected);
  }
  const both = ['door', 'door', 'wall', 'wall'];
  step(0, both, true);
  step(0.01, []);
  door.rotation.y = 0.3;
  step(0.05, ['door', 'door']);
  house.position.y += 0.18;
  step(0.1, both);
  house.position.y -= 0.18;
  step(0.15, both);
  step(0.2, ['door', 'door']);
  house.position.x = 21;
  step(0.201, both, true);
  light.lawn.onBeforeRender(renderer, scene, { top: 1.28 });
  ok(!light.lawn.material.uniforms.baked?.value);
  light.material.uniforms.portrait.value = true;
  light.lawn.visible = false;
  step(0.202, both, true);
  light.material.uniforms.portrait.value = false;
  light.lawn.visible = true;
  step(0.203, both, true);
});

test('a jump between light ticks adds only missing shadows at the original pose', () => {
  const { time, light, scene, group, box } = litScene(1);
  const look = ortho(2, 1.4, 120);
  const props = group();
  function lamp(x) {
    const mesh = box(props, 0.5);
    mesh.position.set(x, 0.5, 0);
    return mesh;
  }
  const near = lamp(0), far = lamp(17), walker = lamp(18);
  walker.skeleton = { update() {}, boneMatrices: new Float32Array(16) };
  walker.skeleton.boneMatrices[12] = 18;
  const casts = [];
  const renderer = passRenderer({
    render(stage, camera, list) {
      const cast = stage.overrideMaterial;
      if (!cast) return;
      for (const mesh of list) {
        const pose = cast.deferred?.get(mesh.skeleton || mesh);
        casts.push(pose ? pose[12] : mesh.position.x);
      }
    },
  });
  function step(t, x, expected) {
    time.value = t;
    aimCamera(look, x, 0, 10, 16);
    light.shadows(renderer, scene, false, look);
    deepEqual(casts.splice(0), expected);
  }
  equal(light.needsShadowCasters(false), true);
  step(1, 0, [0, 0]);
  equal(light.needsShadowCasters(false), false);
  equal(light.needsShadowCasters(true), true);
  far.position.x = 19;
  walker.skeleton.boneMatrices[12] = walker.position.x = 20;
  step(1.01, 0.01, []);
  step(1.02, 17, [17, 18, 17, 18]);
  step(1.03, 0, []);
  step(1.05, 17, [19, 20, 19, 20]);
  equal(near.visible, true);
});

test('ambient light packs the registered rigs once and drops the temporary bindings', () => {
  const sky = skylight();
  let vertices = 0, passes = 0;
  const renderer = passRenderer({
    render(scene, camera, [mesh]) {
      passes++;
      ok(mesh.material.transient);
      if (mesh.material.points) {
        const target = renderer.getRenderTarget();
        equal(target.depthBuffer, false);
        equal(target.height, Math.ceil(vertices / target.width));
      }
    },
  });
  for (const n of [42, 45, 17]) {
    const mesh = new T.Mesh(new T.PlaneGeometry(1, 1, n, 1), shader());
    mesh.layers.enable(1);
    sky.remember(mesh, true);
    vertices += mesh.geometry.attributes.position.count;
  }
  sky.bake(renderer);
  sky.bake(renderer);
  equal(passes, 6);
  ok(sky.uniforms.actorCuts.value);
});

test('matching roofs share their shape until their vertex data changes', () => {
  const root = new T.Group();
  const mesh = new T.Mesh(testBlock(), shader());
  mesh.userData.site = 'press';
  root.add(mesh);
  const anchor = roofAnchor(root);
  equal(roofAnchor(root.clone()), anchor);
  const position = mesh.geometry.attributes.position;
  position.array = position.array.slice();
  notEqual(roofAnchor(root), anchor);
});

test('ground refresh covers old and new silhouettes, hidden casters, grid changes and the last column', () => {
  const { time, sun, light, scene, group, box } = litScene();
  const wall = box(scene, 23, 19);
  const prop = group();
  const lamp = box(prop, 0.75, 0.5);
  let shade,
    mask,
    ground,
    updates = 0,
    prior;
  const copies = [];
  const renderer = passRenderer({
    autoClear: true,
    render(stage) {
      const { tile, strip: attr } = stage.userData.instances ?? {};
      if (tile) {
        let area = 0;
        for (let k = 0; k < stage.count; k++) area += tile.array[k * 4 + 2] * tile.array[k * 4 + 3];
        copies.push(area);
      }
      if (!attr) return;
      equal(renderer.autoClear, false);
      shadowTarget(renderer);
      equal(attr.usage, T.DynamicDrawUsage);
      const spans = attr.array.slice(0, stage.count * 4);
      if (!prior || prior.length !== spans.length || spans.some((v, i) => v !== prior[i])) updates++;
      equal(attr.version, updates);
      prior = spans;
      ok(stage.count <= attr.count);
      shade = stage.material.uniforms.field.value;
      ground = stage.material.uniforms.groundField.value;
      mask = new Uint8Array(32 * 32);
      for (let k = 0; k < stage.count; k++) {
        const [x, y, w, h] = attr.array.subarray(k * 4, k * 4 + 4);
        ok(w > 0 && h > 0 && x + w <= 32 && y + h <= 32);
        for (let j = y; j < y + h; j++)
          for (let i = x; i < x + w; i++) {
            const cell = j * 32 + i;
            equal(mask[cell], 0);
            mask[cell] = 1;
          }
      }
    },
  });
  const look = aimCamera(ortho(2, 1.28), 0, 0, 10, 16);
  function step(x, y, z, lens) {
    copies.length = 0;
    mask = null;
    prop.position.set(x, y, z);
    time.value += 0.05;
    light.shadows(renderer, scene, false, lens);
    ok(mask);
    equal(renderer.getRenderTarget(), undefined);
    equal(renderer.autoClear, true);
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
          if (Math.abs(dx - u) < width && Math.abs(dz - v) < height) equal(mask[32 * j + i], 1);
        }
    }
  }
  equal(step(-11, 1, -8), 1024);
  deepEqual(copies, [1024, 1024]);
  step(-11, 1, -8);
  ok(step(10, 2, 7) < 128);
  equal(copies.length, 2);
  ok(copies.every((n) => n > 0 && n < 64));
  covered(-11, 1, -8);
  covered(10, 2, 7);
  lamp.visible = false;
  ok(step(0, 1, 0) < 64);
  covered(10, 2, 7);
  equal(step(0, 1, 0), 0);
  deepEqual(copies, []);
  lamp.visible = true;
  equal(step(0, 1, 0, look), 1024);
  ok(ground.z > shade.z);
  step(0, 1, 0, look);
  const edge = ground.x + 1 / ground.z - 0.05;
  ok(step(edge, 1, 0, look) < 1024);
  ok(mask.some((x, k) => x && k % 32 === 31));
  covered(edge, 1, 0);
  look.position.z += 2.5;
  look.updateMatrixWorld();
  equal(step(1, 1, 1, look), 1024);
  equal(step(1, 1, 1), 1024);
  wall.position.x = 0.2;
  equal(step(1, 1, 1), 1024);
});
