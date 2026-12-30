import {
  test, equal, deepEqual, ok, T, testBlock, mockGL, rendererFor, ortho, mockRenderer,
  unculled, uniform, shader, pixel,
} from './graphics.mjs';
import { funded, build, townLot, buildTown } from './town.mjs';
import { groundContact } from '../src/characters/feet.js';
import { glow } from '../src/buildings/effects.js';

test('each paint sampler reads its own unit in every link order, across meshes and frames', () => {
  for (const order of [
    ['paletteMap', 'grain'],
    ['grain', 'paletteMap'],
  ]) {
    let active;
    const bound = [],
      read = {},
      assignments = new Map(),
      draws = [];
    const { render } = mockRenderer(4, {
      fallback: () => ({}),
      TEXTURE0: 0,
      attrs: ['position'],
      uniforms: order.map(name => uniform(name)),
      uniform1i(name, unit) {
        assignments.set(name, unit);
      },
      activeTexture(unit) {
        active = unit;
      },
      bindTexture(_, handle) {
        bound[active] = handle;
      },
      texSubImage2D(...args) {
        bound[active].red = args.at(-1)[0];
      },
      drawArraysInstanced() {
        // Successful link initializes every sampler to texture unit zero.
        for (const name of order) read[name] = bound[assignments.get(name) ?? 0].red;
        draws.push([read.grain, read.paletteMap]);
      },
    });
    const scene = new T.Scene(),
      camera = new T.OrthographicCamera();
    const mat = shader({ grain: pixel(13) }, {
      vertexShader:
        'out vec4 c; void main(){c=swatch(paintAtPoint());gl_Position=vec4(position,1.);}',
      fragmentShader:
        'uniform sampler2D grain; in vec4 c; void main(){frag=c*texture(grain,vec2(0.));}',
    });
    for (const red of [53, 97]) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), 3));
      g.setAttribute('pigment', new T.BufferAttribute(new Uint8Array(12).fill(red), 4));
      unculled(scene, mat, g);
    }
    for (let i = 0; i < 2; i++) render(scene, camera);
    const frame = [[13, 53], [13, 97]];
    deepEqual(draws, [...frame, ...frame], order.join(', '));
  }
});

test('offscreen passes retain bindings until a texture update, target allocation or raw GL work', () => {
  let bound, depth, writes = 0;
  const draws = [];
  const gl = mockGL({
    getParameter: () => 4,
    uniforms: [{ name: 'grain', type: 'SAMPLER_2D' }],
    bindTexture(_, handle) { bound = handle; writes++; },
    texSubImage2D(...args) { bound.red = args.at(-1)[0]; },
    depthMask(value) { depth = value; },
    drawElementsInstanced() { draws.push([bound.red, depth]); },
  });
  const renderer = rendererFor(gl);
  const scene = new T.Scene(), camera = new T.Camera();
  const grain = pixel(10);
  const mat = shader({ grain });
  scene.add(new T.Mesh(new T.PlaneGeometry(), mat));
  const paint = () => renderer.render(scene, camera, scene.children);
  renderer.autoClear = false;
  renderer.setRenderTarget(new T.WebGLRenderTarget(8, 8, { generateMipmaps: true }));
  paint();
  const first = writes;
  paint();
  equal(writes, first);
  grain.image.data = new Uint8Array([20, 0, 0, 255]);
  grain.needsUpdate = true;
  mat.depthWrite = false;
  paint();
  renderer.setRenderTarget(new T.WebGLRenderTarget(8, 8));
  renderer.clear();
  paint();
  renderer.getContext().bindTexture(gl.TEXTURE_2D, { red: 99 });
  gl.depthMask(true);
  paint();
  deepEqual(draws, [[10, true], [10, true], [20, false], [20, false], [20, false]]);
});

test('each mesh uploads its own normal and view matrices when the camera changes', () => {
  const uploads = [];
  function matrix(name, transpose, values) {
    ok(values instanceof Float32Array);
    uploads.push([name, transpose, [...values]]);
  }
  const { render } = mockRenderer(4, {
    fallback: () => ({}),
    uniforms: [
      uniform('normalMatrix', 'FLOAT_MAT3'),
      uniform('modelViewMatrix', 'FLOAT_MAT4'),
    ],
    uniformMatrix4fv: matrix,
    uniformMatrix3fv: matrix,
  });
  const camera = ortho(6, 4, 80);
  const scene = new T.Scene();
  const mat = shader();
  for (const x of [-1, 1]) {
    const m = unculled(scene, mat, testBlock());
    m.position.set(x, 0.1, 0.2);
    m.rotation.y = x * 0.37;
    m.scale.set(1 + x * 0.4, 0.6, 1.8);
  }
  const expected = [];
  for (const x of [2, -4]) {
    camera.position.set(x, 3, 4);
    camera.lookAt(0, 0, 0);
    render(scene, camera);
    for (const mesh of scene.children) {
      const mv = new T.Matrix4().multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld);
      expected.push(['normalMatrix', false, new T.Matrix3().getNormalMatrix(mv).elements.map(Math.fround)]);
      expected.push(['modelViewMatrix', false, mv.elements.map(Math.fround)]);
    }
  }
  deepEqual(uploads, expected);
});

test('MAX shadows batch identical parts and keep the held transforms across chunk boundaries', () => {
  const { renderer, draws } = captureInstances({ limit: 4, models: 32 });
  const positions = group => group.map(({ matrix }) => matrix[12]);
  const scene = new T.Scene(), camera = new T.Camera();
  const part = () => new T.PlaneGeometry().setAttribute('pigment', new T.BufferAttribute(new Uint8Array(16), 4));
  const a = part(), b = part();
  const casters = Array.from({ length: 35 }, (_, i) => {
    const o = new T.Mesh(i === 5 ? b : a, shader());
    o.matrixWorld.makeTranslation(i, 0, 0);
    return o;
  });
  const cast = scene.overrideMaterial = shader({}, {
    blending: T.CustomBlending, blendEquation: T.MaxEquation, side: T.DoubleSide,
  });
  const held = new T.Matrix4().makeTranslation(100, 0, 0).elements;
  cast.deferred = new WeakMap([[casters[33], held], [casters[5], held]]);
  renderer.render(scene, camera, casters);
  deepEqual(draws.map(group => group.length), [32, 2, 1]);
  deepEqual(positions(draws[0]), Array.from({ length: 32 }, (_, i) => i + (i >= 5)));
  deepEqual(draws.splice(1).map(positions), [[100, 34], [100]]);
  deepEqual(renderer.info.render, { calls: 3, triangles: 70 });
  cast.deferred = null;
  renderer.render(scene, camera, [casters[5], casters[33]]);
  deepEqual(draws.slice(1).map(positions), [[5], [33]]);
});

// Record what each instance actually receives. The scratch buffers are
// shared by all the batches, so copy the values at upload time.
function captureInstances({ feet, models, limit = 4096 } = {}) {
  let matrices, soles;
  const draws = [];
  // A held pose may be a plain Mat4 array instead of a typed upload buffer.
  const slices = (data, start, n, width) => Array.from({ length: n / width }, (_, i) =>
    Array.prototype.slice.call(data, start + width * i, start + width * (i + 1)));
  const uniforms = [{ name: 'models[0]', type: 'FLOAT_MAT4' }];
  if (models) uniforms[0].size = models;
  if (feet) uniforms.push({ name: 'soles[0]', type: 'FLOAT_VEC4' });
  const renderer = mockRenderer(limit, {
    uniforms,
    uniformMatrix4fv(_, __, data, start = 0, n = data.length) {
      matrices = slices(data, start, n, 16);
    },
    uniform4fv(_, data, start, n) {
      soles = slices(data, start, n, 8);
    },
    drawElementsInstanced(_, n, __, offset, count) {
      equal(matrices.length, count);
      if (feet) equal(soles.length, count);
      draws.push(matrices.map((matrix, i) => ({ matrix, soles: soles?.[i], n, offset })));
    },
  });
  return { renderer, draws };
}

test('footfalls keep each pair of feet with its shadow and draw in depth order', () => {
  const { renderer, draws } = captureInstances({ feet: true });
  const scene = new T.Scene(), camera = ortho(50, 50, 220);
  camera.position.z = 80;
  for (let i = 18; i >= 0; i--) {
    const root = new T.Group(), limbs = [{}, {}];
    root.position.set(i, 0, i);
    scene.add(root);
    groundContact(root, { weight: i }, limbs, scene);
    limbs[0].sole.set(i, 1, 2);
    limbs[1].sole.set(4, 5, i);
  }
  renderer.render(scene, camera);
  deepEqual(draws.map(a => a.length), [8, 8, 3]);
  draws.flat().forEach(({ matrix, soles }, i) => {
    equal(matrix[12], i);
    deepEqual(soles.slice(0, 7), [i, 1, 2, Math.fround(0.187 + 0.044 * i), 4, 5, i]);
  });
});

test('grouped workshops keep every draw range and do not reorder an overhanging part', () => {
  const { renderer, draws } = captureInstances();
  const town = buildTown({}), state = funded({ level: 12, coins: 10n ** 12n });
  for (let i = 0; i < 136; i++) build(state, 'press', townLot(state, 'press'));
  town.update(0, state);
  const { scene } = town, camera = ortho(52, 32, 200);
  scene.drawn = [];
  scene.traverseVisible(o => { if (o.lot) scene.drawn.push(o) });
  const list = scene.drawn.map((_, i) => i);
  function run(moving) {
    scene.userData.moving = moving;
    renderer.render(scene, camera, null, null, false, list);
    return draws.splice(0);
  }
  const sorted = groups => groups.flat().map(x => JSON.stringify(x)).sort();
  const before = run(true), grouped = run(false);
  ok(grouped.length < before.length / 5);
  deepEqual(sorted(before), sorted(grouped));
  scene.drawn.find(o => !o.userData.fixed).parent.position.x += 4;
  const shifted = run(true), next = run(false);
  ok(before[0][0].matrix.some((v, i) => v !== shifted[0][0].matrix[i]));
  deepEqual(next[0], shifted[0]);
  deepEqual(sorted(shifted), sorted(next));
});

test('villages share their own sprite and contact planes across concurrent builds and restoration', () => {
  function village() {
    const scene = new T.Scene(),
      residents = new T.Group();
    scene.add(residents);
    const lights = [],
      shadows = [];
    for (let i = 0; i < 7; i++) {
      const workshop = new T.Group(),
        roof = new T.Group(),
        actor = new T.Group();
      scene.add(workshop);
      workshop.add(roof);
      glow(roof, 0, 0, 0, 1);
      lights.push(roof.children[0]);
      residents.add(actor);
      groundContact(actor, { weight: 1 }, [{}, {}]);
      shadows.push(actor.children[0]);
    }
    for (const list of [lights, shadows]) {
      equal(new Set(list.map((m) => m.geometry)).size, 1);
    }
    return { scene, list: [...lights, ...shadows] };
  }
  function draw({ scene, list }) {
    let uploads = 0,
      draws = 0;
    const gl = mockGL({
      getParameter: (k) => (k === 'MAX_SAMPLES' ? 4 : 4096),
      attrs: ['position'],
      bufferData(_, data) {
        ok(data.byteLength);
        uploads++;
      },
      drawElementsInstanced() {
        draws++;
      },
    }, () => ({}));
    const renderer = rendererFor(gl);
    renderer.seal(scene);
    renderer.render(scene, new T.Camera(), list);
    equal(uploads, 4, 'one position and index upload for each shared plane');
    equal(draws, 14);
    for (const mesh of list) {
      equal(mesh.geometry.attributes.position.array, null);
      equal(mesh.geometry.index.array, null);
    }
  }
  const a = village(),
    b = village();
  draw(a);
  draw(b);
  draw(village());
});
