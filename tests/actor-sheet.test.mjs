import { test, equal, deepEqual, ok, T, shader, ortho, mockRenderer, skinOf } from './graphics.mjs';
import { villageWith, newCompany, advance, buildTown } from './town.mjs';
import { actorDetail } from '../src/characters/movement.js';
import { copyFigure } from '../src/characters/pose.js';
import { employeeFor } from '../src/interface/art.js';
import { person, wardrobe } from '../src/characters/person.js';
import { finishGeometry, packPoints, packRig, refine, workspace } from '../src/rendering/pack.js';
import { shops } from '../src/mechanics/economy.js';

test('aligned uploads preserve signs, byte offsets and all sixteen paint bits', () => {
  for (const Type of [Uint8Array, Int8Array, Int16Array]) {
    const a = new Type([99, -127, 0, 127, 3, 4, -5]).subarray(1);
    const ink = Type === Int16Array ? new Uint16Array([32768, 65535]) : null;
    const b = packPoints({ array: a, ink });
    ok(b instanceof Type);
    deepEqual([...b], [a[0], a[1], a[2], ink ? -32768 : 0, a[3], a[4], a[5], ink ? -1 : 0]);
  }
  const array = new Float32Array([-13, 1, 0, 0, 2, 3, -8, 5, 74, -1, -1, -1]);
  const ink = new Uint16Array([0, 32767, 32768, 65535]);
  for (const pointFrame of [[0, 0, 0, 1], null]) {
    const packed = packPoints({ array, pointFrame, ink });
    for (let i = 0; i < ink.length; i++) {
      deepEqual([...packed.subarray(4 * i, 4 * i + 3)], [...array.subarray(3 * i, 3 * i + 3)]);
      equal(packed[4 * i + 3] & 65535, ink[i]);
    }
  }
});

test('actor normals survive workspace reuse and disposal of a second mesh', () => {
  const make = (index) => {
    const g = new T.BufferGeometry();
    const p = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
    finishGeometry(g, p, null, new Uint8Array(12), new Float32Array(6), new Uint16Array(index));
    return g;
  };
  new Float32Array(workspace(9), 0, 9).fill(NaN);
  const a = make([0, 1, 2]), b = make([0, 2, 1]);
  new Uint8Array(workspace(9), 0, 36).fill(0);
  equal(b.attributes.normal.getZ(0), -1);
  b.dispose();
  equal(a.attributes.normal.getZ(0), 1);
});

test('late actors share exact body triangles, release uploaded arrays and retain their own LOD ranges', () => {
  const stream = new Map(),
    attrs = ['position'],
    batch = [];
  let vao, uploads = 0;
  const renderer = mockRenderer(4096, {
    size: { height: 1080 },
    attrs,
    bindVertexArray(v) { vao = v; },
    bindBuffer(target, id) {
      if (target === 'ELEMENT_ARRAY_BUFFER') vao.indices = id;
    },
    bufferData(target, data) {
      ok(ArrayBuffer.isView(data));
      if (target !== 'ELEMENT_ARRAY_BUFFER') return;
      ok(data instanceof Uint16Array);
      uploads++;
      stream.set(vao.indices, data);
    },
    drawElementsInstanced(primitive, count, type, offset, instances) {
      equal(primitive, 'TRIANGLE_STRIP');
      equal(offset % 4, 0);
      equal(type, 'UNSIGNED_SHORT');
      equal(instances, 1);
      const indices = stream.get(vao.indices);
      ok(indices && count > 0 && offset >= 0 && offset + 2 * count <= indices.byteLength);
      batch.push(indices.subarray(offset / 2, offset / 2 + count));
    },
    deleteBuffer(id) { stream.delete(id); },
  });
  const scene = new T.Scene(),
    camera = ortho(40, 40, 100),
    shade = shader(),
    paint = shader({ expression: new T.Vector4() }, {
      vertexShader: 'void main(){gl_Position=vec4(position,1.);}',
    });
  renderer.seal(scene);
  function actor(id) {
    const { root } = person(scene, id, paint);
    const mesh = skinOf(root);
    return { root, mesh, original: mesh.geometry.index.array.slice() };
  }
  function check({ mesh, original }, top, shadow = false) {
    batch.length = 0;
    camera.top = top;
    camera.bottom = -top;
    scene.overrideMaterial = shadow ? shade : null;
    renderer.render(scene, camera, [mesh]);
    const g = mesh.geometry;
    const { start, count } = g.drawRange;
    equal(g.index.array, null);
    ok(g.boundingSphere);
    for (const attr of ['position', 'pigment']) equal(g.attributes[attr].array, null);
    equal(batch.length, shadow || top > 4 ? 1 : 2);
    deepEqual(renderer.info.render, { calls: batch.length, triangles: count / 3 });
    let cursor = start;
    for (const a of batch) {
      let first = 0;
      for (let i = 0; i < a.length; i++) {
        if (a[i] === 65535) first = i + 1;
        if (i < first + 2 || a[i - 2] === a[i - 1]) continue;
        // A cyclic rotation of a triangle has the same winding.
        const odd = (i - first) & 1;
        const x = a[i - 2 + odd], y = a[i - 1 - odd], z = a[i];
        const j = original[cursor] === x ? 0 : original[cursor + 1] === x ? 1 : 2;
        if (original[cursor + j] !== x || original[cursor + (j + 1) % 3] !== y ||
            original[cursor + (j + 2) % 3] !== z) throw Error('Incorrect strip triangle');
        cursor += 3;
      }
    }
    equal(cursor, start + count);
  }
  const actors = ['moss', 'kit', 'june'].map(actor);
  for (const a of actors) {
    check(a, 30, true);
    ok(a.mesh.geometry.attributes.normal.array); // Waiting for the colour pass.
  }
  const before = actors.reduce((sum, a) => sum + a.original.byteLength, 0);
  const after = [...stream.values()].reduce((sum, a) => sum + a.byteLength, 0);
  ok(after < before / 2);
  attrs.push('normal');
  for (const a of actors) {
    for (const top of [1.28, 9, 30, 1.28]) check(a, top);
    const { mesh } = copyFigure(a.root);
    mesh.onBeforeRender = a.mesh.onBeforeRender;
    check({ ...a, mesh }, 1.28);
    mesh.skeleton.dispose();
    equal(uploads, actors.length + 1);
    a.mesh.geometry.dispose();
  }
  equal(stream.size, 0);
  const late = actor('kit');
  check(late, 1.28);
  equal(stream.size, 2);
  late.mesh.geometry.dispose();
  equal(stream.size, 0);

  const actorAtWork = wardrobe(scene, paint)('press', employeeFor('press-1'));
  const { mesh } = actorAtWork;
  const original = mesh.geometry.index.array.slice();
  actorAtWork.retain();
  mesh.onBeforeRender = actorDetail;
  check({ mesh, original }, 30);
  equal(stream.size, 1); // Neither grid is needed on the map.
  check({ mesh, original }, 1.28);
  equal(stream.size, 3);
  for (const top of [9, 1.28, 30]) check({ mesh, original }, top);
  actorAtWork.release();
  equal(stream.size, 0);

  // A hire outside the camera can stay unuploaded for an entire session.
  // Sealing its costume must preserve all three levels and the shared body.
  const factory = employeeFor('factory-1');
  const reference = wardrobe(new T.Scene(), {})('factory', factory).mesh.geometry;
  paint.compactGrid = true;
  const distant = wardrobe(scene, paint)('factory', factory);
  distant.retain();
  const g = distant.mesh.geometry;
  const cold = { mesh: distant.mesh, original: reference.index.array };
  equal(g.index.count, cold.original.length);
  const full = reference.userData.skyRange.count;
  ok(full > cold.original.length / 2);
  equal(g.index.array, undefined);
  new Uint8Array(workspace(100)).fill(0);
  deepEqual(g.attributes.normal.array, reference.attributes.normal.array);
  distant.mesh.onBeforeRender = actorDetail;
  renderer.seal(distant.mesh);
  renderer.seal(distant.mesh);
  equal(stream.size, 0);
  equal(g.index.array, undefined);
  ok(g.index.rows.byteLength < cold.original.byteLength / 30);
  equal(g.attributes.position.itemSize, 4);
  equal(g.attributes.position.array.byteLength, g.attributes.position.count * 8);
  check(cold, 30);
  equal(g.index.rows, null); // Reduced strips are already on the driver.
  ok(g.index.detail.rows.length);
  equal(stream.size, 1);
  for (const top of [9, 1.28, 30]) check(cold, top);
  equal(g.index.detail.rows, null);
  distant.release();
  equal(stream.size, 0);
});

test('compact uniforms reconstruct the same strips for every job and both reduced views', () => {
  const full = wardrobe(new T.Scene(), {}), compact = wardrobe(new T.Scene(), { compactGrid: true });
  for (const [i, job] of shops.entries()) {
    const profile = employeeFor(job + '-' + (i + 1));
    const reference = full(job, profile).mesh.geometry, packed = compact(job, profile).mesh.geometry;
    packRig(reference);
    packRig(packed);
    const strips = refine(packed.index);
    deepEqual(strips, reference.index.array);
    for (const scale of ['villageRange', 'mapRange']) deepEqual(packed.userData[scale], reference.userData[scale]);
  }
});

const town = buildTown({});
town.update(0, newCompany(0));
const skins = Object.values(town.residents).map(({ root }) => skinOf(root));

// Read the same four channel values the modeller sees before the
// upload reuses the compact bind data.
function channels(attr, scale = 1) {
  const values = new Uint16Array(4 * attr.count);
  for (let i = 0; i < values.length; i++)
    values[i] = Math.round(attr.getComponent(i >> 2, i & 3) * scale);
  return values;
}

test('rig uploads preserve every active joint, its exact weight and both eye coordinates', () => {
  for (const skin of skins) {
    const g = skin.geometry;
    const { skinIndex, skinWeight, fiber } = g.attributes;
    ok(skin.skeleton.bones.length <= 32);
    equal(fiber.count, skinIndex.count);
    ok(fiber.array.length < fiber.count);
    equal(skinWeight.array, skinIndex.array);
    equal(skinWeight.array.byteLength, 6 * skinWeight.count);
    const w = channels(skinWeight, 65535), joints = channels(skinIndex);
    packRig(g);
    const { rig } = g.attributes;
    equal(rig.array.buffer, skinWeight.array.buffer);
    equal(rig.array.byteLength, skinIndex.count * 6);
    for (let i = 0; i < skinIndex.count; i++) {
      const b = rig.getX(i),
        y = rig.getY(i),
        z = rig.getZ(i);
      const rigid = b >= 32768;
      const j = i * 4;
      if (rigid) {
        const k = w[j] === 65535 ? 0 : w[j + 1] === 65535 ? 1 : 2;
        equal(w[j + k], 65535);
        equal(b & 31, joints[j + k]);
      } else {
        equal(b & 31, joints[j]);
        equal((b >> 5) & 31, joints[j + 1]);
        equal(b >> 10, joints[j + 2]);
        equal(65535 - y - z, w[j]);
        equal(y, w[j + 1]);
        equal(z, w[j + 2]);
      }
      equal(w[j + 3], 0);
      ok(Math.abs((rigid ? (y - 32768) / 128 : 0) - fiber.getX(i)) <= 1 / 256);
      ok(Math.abs((rigid ? (z - 32768) / 128 : 0) - fiber.getY(i)) <= 1 / 256);
    }
  }
});

test('short vertex uploads bound errors independently of full precision picks', () => {
  town.scene.traverse(({ geometry: g }) => {
    if (!g?.attributes.pigment || g.attributes.position === g.attributes.fiber) return;
    if (!g.boundingSphere) g.computeBoundingSphere();
    const { center: c, radius: r } = g.boundingSphere;
    if (r <= 0 || r >= 4) return;
    const a = g.attributes.position;
    const original = a.array.slice();
    const pointFrame = [c.x, c.y, c.z, r / 32767];
    const q = packPoints({ array: a.array, pointFrame, ink: new Uint16Array(a.count) });
    deepEqual(a.array, original);
    equal(q.byteLength, a.count * 8);
    for (let i = 0; i < original.length; i++) {
      const decoded = pointFrame[i % 3] + q[i + Math.floor(i / 3)] * pointFrame[3];
      ok(Math.abs(decoded - original[i]) <= pointFrame[3] / 2 + 1e-10);
    }
  });
});

test('all weighted bone transforms cover each packed vertex across poses and narrow camera bands', () => {
  const town = buildTown({ time: { value: 0 }, sun: { value: new T.Vector2(0.43, 0.39) } }),
    state = villageWith();
  town.update(0, state);
  const renderer = mockRenderer(4, { fallback: () => ({}), size: { width: 1440, height: 903 } });
  const target = new T.WebGLRenderTarget(1440, 903, { samples: 4, depthTexture: new T.DepthTexture(1, 1) });
  target.texture.sheets = target.depthTexture.sheets = 5;
  renderer.setRenderTarget(target);
  renderer.autoClear = false;
  const camera = ortho(10, 10);
  const n = new T.Vector3(Math.SQRT1_2, 0, -Math.SQRT1_2),
    sentinel = {};
  let actor;
  const scene = {
    matrixWorldAutoUpdate: false,
    traverseVisible(cb) {
      cb(actor);
    },
  };
  function included(lo, hi, vertical) {
    const max = { constant: hi }, min = { normal: n, constant: -lo };
    const planes = vertical
      ? [{ constant: 1000 }, { normal: new T.Vector3(0, 1, 0), constant: 1000 }, min, max]
      : [max, min];
    const clip = { planes, intersectsObject: () => true };
    const fn = actor.onBeforeRender;
    actor.onBeforeRender = () => {
      throw sentinel;
    };
    try {
      renderer.render(scene, camera, null, clip);
      return false;
    } catch (e) {
      if (e !== sentinel) throw e;
      return true;
    } finally {
      actor.onBeforeRender = fn;
    }
  }
  const figures = [
    ...Object.values(town.residents),
    ...Object.values(town.models).map((model) => model.employee).filter(Boolean),
  ];
  const skins = figures.map(({ root }) => {
    const skin = root.children.find((m) => m.isSkinnedMesh),
      g = skin.geometry;
    g.computeBoundingSphere();
    const { position, skinIndex, skinWeight } = g.attributes;
    const { center: c, radius: r } = g.boundingSphere;
    ok(r > 0 && r < 4);
    position.pointFrame = [c.x, c.y, c.z, r / 32767];
    const p = packPoints({ ...position, ink: new Uint16Array(position.count) }),
      ids = channels(skinIndex),
      weights = channels(skinWeight, 65535);
    const points = new Float32Array(position.array.length);
    for (let i = 0; i < points.length; i++)
      points[i] = p[i + Math.floor(i / 3)] * position.pointFrame[3] + position.pointFrame[i % 3];
    for (let v = 0; v < position.count; v++) {
      let sum = 0;
      for (let i = 4 * v; i < 4 * v + 4; i++) {
        if (!weights[i]) continue;
        sum += weights[i];
        const m = skin.skeleton.boneInverses[ids[i]].elements;
        const d = Math.hypot(points[v * 3] + m[12], points[v * 3 + 1] + m[13], points[v * 3 + 2] + m[14]);
        ok(d < skin.reach[ids[i]]);
      }
      equal(sum, 65535);
    }
    return { skin, points, ids, weights };
  });
  const employees = Object.values(state.sites).filter((s) => s.auto).length;
  equal(skins.length, Object.keys(town.residents).length + employees);
  let visited = 0;
  for (let j = 0; j < 60; j++) {
    const t = j * 0.813;
    advance(state, Math.round(t * 1000));
    if (j % 10 === 0) town.residents.moss.greet();
    town.update(t, state, null);
    town.scene.updateMatrixWorld();
    for (const { skin, points: p, ids, weights } of skins) {
      actor = skin;
      if (!skin.parent.visible) continue;
      skin.skeleton.update();
      const a = skin.skeleton.boneMatrices;
      let lo = Infinity,
        hi = -Infinity;
      for (let i = 0, k = 0; i < p.length; i += 3, k += 4) {
        let x = 0;
        for (let r = k; r < k + 3; r++) {
          const w = weights[r];
          if (!w) continue;
          const q = 16 * ids[r];
          x +=
            w *
            ((a[q] - a[q + 2]) * p[i] +
              (a[q + 4] - a[q + 6]) * p[i + 1] +
              (a[q + 8] - a[q + 10]) * p[i + 2] +
              a[q + 12] -
              a[q + 14]);
        }
        x *= Math.SQRT1_2 / 65535;
        lo = Math.min(lo, x);
        hi = Math.max(hi, x);
        visited++;
      }
      // The test asks the real engine's extra clip check directly, after
      // bypassing the broader sphere test. Centroid and extreme slivers.
      for (const vertical of [false, true]) {
        for (const x of [lo, (lo + hi) / 2, hi]) ok(included(x - 0.00001, x + 0.00001, vertical));
        ok(!included(hi + 4, hi + 5, vertical) && !included(lo - 5, lo - 4, vertical));
      }
    }
  }
  ok(visited > 4_000_000);
});
