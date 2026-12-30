import {
  test, equal, deepEqual, ok, T, ortho, aimCamera, mockRenderer, uniform, shader, pixel,
  viewFrustum, passRenderer, villageLight, skinOf, viewRay,
} from './graphics.mjs';
import { villageWith, act, advance, buildTown } from './town.mjs';

test('samplers, winding and face marks track each draw across shared uniforms and a second pass', () => {
  let activeUnit = 0,
    id = 0,
    face,
    expression,
    current;
  const bound = [],
    frames = [];
  const { render } = mockRenderer(4, {
    fallback: () => {},
    createTexture: () => ++id,
    createProgram: () => ({}),
    uniforms: [uniform('paper'), uniform('ink'), uniform('expression', 'FLOAT_VEC4')],
    useProgram: (p) => {
      current = p;
    },
    uniform1i(key, unit) {
      current[key] = unit;
    },
    uniform4f(key, x) {
      expression = x;
    },
    TEXTURE0: 10,
    activeTexture(i) {
      activeUnit = i - 10;
    },
    bindTexture(type, tex) {
      bound[activeUnit] = tex;
    },
    frontFace(f) {
      face = f;
    },
    drawElementsInstanced() {
      frames.push([bound[current.paper], bound[current.ink], face, expression]);
    },
  });
  const a = pixel(), b = pixel(), c = pixel();
  const mat = (paper, ink) => shader({ paper, ink, expression: new T.Vector4() });
  const same = mat(a, b),
    other = mat(c, b);
  const geo = new T.PlaneGeometry();
  const scene = new T.Scene(),
    camera = new T.Camera();
  const list = [same, same, other, same].map((m, i) => {
    const mesh = new T.Mesh(geo, m);
    mesh.scale.x = i === 1 ? -1 : 1;
    mesh.onBeforeRender = () => {
      m.uniforms.expression.value.x = i;
    };
    scene.add(mesh);
    return mesh;
  });
  scene.updateMatrixWorld();
  render(scene, camera, list);
  // Simulate another pass taking over the texture units and winding.
  bound.length = 0;
  face = null;
  same.uniforms.ink.value = c;
  render(scene, camera, list);
  const pass = ink => [[1, ink, 'CCW', 0], [1, ink, 'CW', 1], [3, 2, 'CCW', 2], [1, ink, 'CCW', 3]];
  deepEqual(frames, [...pass(2), ...pass(3)]);
});

function townRenderer(methods) {
  return passRenderer({ autoClear: true, ...methods }, null);
}

test('visible world transforms agree with a full refresh after a hire, move preview and landing', () => {
  const time = { value: 0 };
  const town = buildTown(villageLight(time));
  const state = villageWith(undefined, { staffed: false });
  const renderer = townRenderer();
  const frustum = { intersectsSphere: () => true };
  for (const i of [0, 1, 3, 4, 5, 6, 10, 13, 71, 241, 612, 786]) {
    time.value = i / 60;
    advance(state, Math.round(time.value * 1000));
    if (i === 3) {
      for (const name of ['pizza-3', 'press-1', 'market-5']) ok(act(state, 'hire', name));
    }
    const preview = i === 4 ? { id: 'factory-6', kind: 'factory', plot: [0.5, 0.5] } : null;
    if (i === 5) {
      ok(act(state, 'place', 'factory-6', [0.5, 0.5]));
      town.land('factory-6', time.value);
    }
    town.update(time.value, state, preview, true);
    ok(town.prepare(renderer, frustum));
    const visible = new Map(),
      palettes = new Map();
    town.scene.traverseVisible((o) => {
      visible.set(o, o.matrixWorld.elements.slice());
      if (o.skeleton) {
        o.skeleton.update();
        palettes.set(o.skeleton, o.skeleton.boneMatrices.slice());
      }
    });
    town.scene.updateMatrixWorld(true);
    for (const [o, matrix] of visible) deepEqual(o.matrixWorld.elements, matrix, o.name);
    for (const [rig, bones] of palettes) {
      rig.update();
      deepEqual(rig.boneMatrices, bones);
    }
  }
});

test('a pan between shadow ticks immediately poses the new view and keeps remote buildings selectable', () => {
  const time = { value: 0 };
  const town = buildTown(villageLight(time));
  const state = villageWith();
  const renderer = townRenderer();
  const camera = ortho(1, 1, 50);
  function frame(t, id, follow) {
    const [x, z] = state.sites[id].plot;
    aimCamera(camera, x, z, 8, 12);
    time.value = t;
    town.update(t, state, null, true);
    const focus = follow && town.models[id].employee.focus();
    ok(town.prepare(renderer, viewFrustum(camera), camera, focus));
    return town.scene.drawn.some((mesh) => mesh.userData.site === 'tower-7');
  }
  ok(frame(1, 'market-5'));
  ok(!frame(1.01, 'market-5'));
  const [x, z] = state.sites['tower-7'].plot;
  const ray = new T.Raycaster(new T.Vector3(x, 12, z), new T.Vector3(0, -1, 0));
  equal(town.hit(ray), 'tower-7');
  ok(frame(1.02, 'tower-7'));
  ok(frame(1.05, 'market-5'));
  // A pick can jump from the follow camera to a distant, bouncing roof.
  town.land('tower-7', 2);
  frame(2, 'market-5', true);
  frame(2.01, 'market-5', true);
  equal(town.hit(ray), 'tower-7');
  const { root, parts } = town.models['tower-7'];
  const height = () => ray.intersectObjects(parts, false)[0].point.y;
  const picked = height();
  root.updateMatrixWorld();
  equal(picked, height());
});

test('two pans before the next light tick reveal a worker with the saved shadow and current pose', () => {
  const time = { value: 0 }, camera = ortho(2, 1.5);
  const town = buildTown(villageLight(time)), eager = buildTown(villageLight(time));
  const state = villageWith([['press', -15.5, -6.5], ['press', -15.5, 10.5], ['press', 18.5, -17.5]]);
  const rig = t => skinOf(t.models['press-3'].employee.root).skeleton;
  const casts = [];
  const renderer = townRenderer({
    render(scene, camera, list) {
      const held = scene.overrideMaterial?.deferred;
      if (held) for (const mesh of list) if (mesh.skeleton === rig(town)) casts.push(held.get(mesh.skeleton).slice());
    },
  });
  function frame(t, id) {
    time.value = t;
    town.update(t, state, null, true);
    aimCamera(camera, ...state.sites[id].plot);
    ok(town.prepare(renderer, viewFrustum(camera), camera, town.models[id].employee.focus()));
    eager.update(t, state);
    eager.scene.updateMatrixWorld();
    return rig(eager).boneMatrices.slice();
  }
  const original = frame(1, 'press-1');
  frame(1.01, 'press-2');
  equal(casts.length, 0);
  const current = frame(1.02, 'press-3');
  deepEqual(casts, [original, original]);
  deepEqual(rig(town).boneMatrices, current);
  ok(current.some((v, i) => v !== original[i]));
});

test('landing dust is shared across plots and concurrent landings get independent particles', () => {
  const town = buildTown({});
  const state = villageWith(undefined, { staffed: false });
  function particles(t) {
    town.update(t, state);
    const all = new Set();
    town.scene.traverse((o) => {
      if (o.material?.uniforms?.opacity) all.add(o);
    });
    return all;
  }
  const idle = particles(0);
  town.land('press-1', 1);
  town.land('news-2', 1);
  const both = particles(1.2);
  equal(both.size, idle.size + 20);
  equal(particles(2).size, idle.size);
  town.land('tower-7', 2);
  const again = particles(2.2);
  equal(again.size, idle.size + 10);
  for (const particle of again) ok(both.has(particle));
});

test('a hidden town retains routes and resumes current poses before its first shadow pass', () => {
  const time = { value: 0 },
    sun = { value: new T.Vector2(0.43, 0.39) };
  const live = buildTown({ time, sun }),
    deferred = buildTown({ time, sun });
  const state = villageWith();
  const visible = { intersectsSphere: () => true },
    hidden = { intersectsSphere: () => false };
  let casts = [];
  const renderer = townRenderer({
    render(scene, camera, list) {
      if (list) for (const mesh of list) casts.push(...mesh.matrixWorld.elements);
    },
  });
  const snapshot = (town) => {
    town.scene.updateMatrixWorld();
    const result = [];
    town.scene.traverseVisible((o) => result.push(o.name, ...o.matrixWorld.elements));
    return result;
  };
  function prepare(town, shown) {
    casts = [];
    equal(town.prepare(renderer, shown ? visible : hidden), shown);
    return casts;
  }
  let poses = 0;
  const actor = deferred.residents.moss,
    pose = actor.pose;
  actor.pose = (...args) => {
    poses++;
    pose(...args);
  };
  for (let i = 0; i <= 730; i++) {
    const t = (time.value = i / 60);
    advance(state, Math.round(t * 1000));
    if (i === 86 || i === 271) ok(act(state, 'toggle', 'press-1'));
    if (i === 238) for (const town of [live, deferred]) {
      town.residents.moss.greet();
      town.models['press-1'].employee.greet(t);
    }
    const shown = [0, 291, 337, 516, 679, 730].includes(i);
    const before = poses;
    live.update(t, state, null);
    deferred.update(t, state, null, true);
    equal(poses, before);
    for (const id in live.residents) {
      const a = live.residents[id],
        b = deferred.residents[id];
      deepEqual(a.root.position, b.root.position);
      equal(a.root.rotation.y, b.root.rotation.y);
      equal(a.delay, b.delay);
      equal(a.glance, b.glance);
    }
    if (i % 57 === 21) {
      const a = live.models['press-1'], b = deferred.models['press-1'];
      const point = a.employee.focus().position.clone();
      point.y += 0.63;
      const ray = viewRay(point);
      equal(deferred.personAt(ray), live.personAt(ray));
      deepEqual(b.employee.focus().position, a.employee.focus().position);
      deepEqual(b.service, a.service);
    }
    const expected = prepare(live, shown);
    const actual = prepare(deferred, shown);
    equal(poses, before + Number(shown));
    deepEqual(actual, expected);
    if (shown) deepEqual(snapshot(deferred), snapshot(live));
  }
});

test('a villager finishes greeting before a quiet view goes to sleep', () => {
  const town = buildTown({});
  const state = villageWith();
  town.update(0, state, null, true);
  town.residents.moss.greet();
  town.update(0.2, state, null, true);
  equal(town.sleep(), false);
  town.update(3, state, null, true);
  equal(town.sleep(), true);
});
