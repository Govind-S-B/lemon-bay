import { test, assert, mapThree } from './fixtures.mjs';
import { act, advance, ids, newCompany, starterLot } from '../game/economy.js';
import { villageWith } from './villages.mjs';

// Resolve the browser import map without installing a different Three build.
const hooks = mapThree();
const T = await import('three');
const { buildTown, designs, workshopState } = await import('../game/town.js');
const { FACE, piece, batch } = await import('../game/objects/kit.js');
const { ROOF, roofColors } = await import('../game/objects/timberline.js');
hooks.deregister();
const town = buildTown({});

function hit(x, z) {
  const direction = new T.Vector3(-0.4676, -0.7501, -0.4676).normalize();
  const origin = new T.Vector3(x, 1, z).addScaledVector(direction, -100);
  town.scene.updateMatrixWorld();
  return town.hit(new T.Raycaster(origin, direction));
}

test('generated geometry has finite positions, valid indices and no empty assemblies', () => {
  const geometries = new Set();
  town.scene.traverse((node) => {
    if (!node.geometry || geometries.has(node.geometry)) return;
    const g = node.geometry;
    geometries.add(g);
    assert.ok(g.attributes.position.count > 0);
    for (const attr of Object.values(g.attributes)) {
      assert.equal(attr.count, g.attributes.position.count);
      assert.ok(attr.array.every(Number.isFinite));
    }
    if (g.index) assert.ok(g.index.array.every((i) => i < g.attributes.position.count));
  });
  assert.ok(geometries.size > ids.length);
});
test('ray picking follows the first stand from the sign through a move and demolition', () => {
  const s = newCompany(0);
  const plot = starterLot(s);
  town.update(0, s);
  assert.equal(hit(...plot), 'lot');
  assert.equal(hit(...s.sites.vault.plot), 'vault');
  const id = act(s, 'build', 'press', plot);
  town.update(0.1, s);
  assert.equal(town.lot.visible, false);
  assert.equal(hit(...plot), id);
  assert.ok(act(s, 'place', id, [0.5, 0.5]));
  town.update(0.2, s);
  assert.equal(hit(...plot), undefined);
  assert.equal(hit(0.5, 0.5), id);
  assert.ok(act(s, 'demolish', id));
  town.update(0.3, s);
  assert.equal(hit(...plot), 'lot');
  assert.equal(hit(0.5, 0.5), undefined);
});
test('invalid preview tint is reversible and movement cannot change saved coordinates', () => {
  const s = newCompany(0);
  const id = act(s, 'build', 'press', starterLot(s));
  town.update(0, s);
  const site = town.models[id];
  const material = site.parts[0][0].material;
  const starting = structuredClone(s);
  town.update(0.1, s, { id, kind: 'press', plot: [-18.5, -18.5] });
  assert.equal(site.blocked, true);
  assert.notEqual(site.parts[0][0].material, material);
  town.update(0.2, s, { id, kind: 'press', plot: [0.5, 0.5] });
  assert.equal(site.blocked, false);
  assert.equal(hit(0.5, 0.5), id);
  assert.equal(site.parts[0][0].material, material);
  town.update(0.3, s);
  assert.deepEqual(s, starting);
  assert.equal(hit(0.5, 0.5), undefined);
});
test('each model has operating joints and transforms stay finite across an entire cycle', () => {
  const town = buildTown({});
  const s = villageWith();
  const moving = new Set(),
    first = new Map();
  for (let frame = 0; frame <= 240; frame++) {
    const time = frame / 6;
    advance(s, Math.round(time * 1000));
    town.update(time, s);
    town.scene.updateMatrixWorld();
    for (const [id, { root }] of Object.entries(town.models)) {
      root.traverseVisible((node) => {
        if (!node.isMesh || node.userData.decor) return;
        assert.ok(node.matrixWorld.elements.every(Number.isFinite));
        if (frame === 0) first.set(node, node.matrixWorld.clone());
        else if (first.has(node) && !first.get(node).equals(node.matrixWorld)) moving.add(s.sites[id].kind);
      });
    }
  }
  assert.deepEqual([...moving].sort(), [...ids].sort());
});

test('the treasury fills when a stand is collected and shrinks when money is spent', () => {
  const s = newCompany(0);
  const id = act(s, 'build', 'press', starterLot(s));
  const town = buildTown({});
  const pile = town.models.vault.root.getObjectByName('Treasury');
  advance(s, 15000);
  town.update(15, s);
  assert.equal(pile.visible, false);
  assert.equal(act(s, 'collect', id), 5n);
  town.update(16, s);
  assert.equal(pile.visible, true);
  const partial = pile.scale.y;
  advance(s, 30000);
  assert.equal(act(s, 'collect', id), 5n);
  town.update(30, s);
  assert.ok(pile.scale.y > partial);
  assert.ok(act(s, 'build', 'press', [0.5, 0.5]));
  town.update(31, s);
  assert.equal(pile.scale.y, partial);
});

test('all seven residents keep valid joint transforms throughout a loaded step and a greeting', () => {
  const cast = Object.values(town.residents);
  assert.equal(cast.length, 7);
  for (const { pose, root } of cast) {
    assert.ok(root.getObjectByName('Look')?.isBone, root.name);
    for (let index = 0; index < 32; index++) {
      const u = index / 31;
      const loaded = index < 16;
      pose(3 + u, {
        stride: u * 4 * Math.PI,
        walk: loaded ? 1 : 0,
        carry: loaded ? 1 : 0,
        bow: loaded ? u : 0,
        wave: loaded ? 0 : u,
      });
      root.updateMatrixWorld();
      root.traverse((part) => assert.ok(part.matrixWorld.elements.every(Number.isFinite)));
    }
  }
});

test('each resident has one weighted mesh that deforms cleanly through a loaded stride', () => {
  const v = new T.Vector3();
  for (const { root, pose } of Object.values(town.residents)) {
    const skins = [];
    root.traverse((o) => {
      if (o.isSkinnedMesh) skins.push(o);
    });
    assert.equal(skins.length, 1, root.name);
    const [skin] = skins;
    const { position, skinIndex, skinWeight } = skin.geometry.attributes;
    let blended = 0;
    for (let i = 0; i < position.count; i++) {
      let sum = 0;
      for (let j = 0; j < 4; j++) {
        const weight = skinWeight.getComponent(i, j),
          joint = skinIndex.array[4 * i + j];
        if (!skin.skeleton.bones[joint] || weight < 0)
          assert.fail(root.name + ' has a broken joint at vertex ' + i);
        if (weight > 0 && weight < 1) blended++;
        sum += weight;
      }
      if (Math.abs(sum - 1) > 0.00001) assert.fail(root.name + ' has invalid weights at vertex ' + i);
    }
    assert.ok(blended > 0, root.name);
    for (let step = 0; step < 4; step++) {
      pose(88 + step / 5, { walk: 1, carry: 1, stride: (step * Math.PI) / 2 });
      root.updateMatrixWorld(true);
      for (let i = 0; i < position.count; i += 43) {
        assert.ok(Number.isFinite(skin.getVertexPosition(i, v).lengthSq()), root.name);
      }
    }
  }
});

test('both boot soles take turns supporting each resident without sinking below the ground', () => {
  const p = new T.Vector3();
  for (const { root, pose, who } of Object.values(town.residents)) {
    const mesh = root.getObjectByProperty('isSkinnedMesh', true);
    const { position, skinIndex } = mesh.geometry.attributes;
    const soles = mesh.skeleton.bones.flatMap((joint, index) => {
      if (joint.name !== 'Boot') return [];
      const vertices = [];
      for (let i = 0; i < position.count; i++) {
        if (skinIndex.getX(i) === index && position.getY(i) < 0.022) vertices.push(i);
      }
      assert.ok(vertices.length > 0);
      return [vertices];
    });
    assert.equal(soles.length, 2);
    for (const carry of [0, 1]) {
      const support = new Set();
      for (let i = 0; i < 32; i++) {
        pose(2 + i / 32, {
          walk: 1,
          carry,
          stride: (i * Math.PI) / 16,
          stepLength: who.stride * (carry ? 0.938 : 1),
        });
        root.updateMatrixWorld(true);
        const floor = soles.map((vertices) =>
          Math.min(...vertices.map((i) => mesh.getVertexPosition(i, p).y)),
        );
        const base = Math.min(...floor);
        assert.ok(base > -0.006 && base < 0.019, root.name + ' lost the ground at frame ' + i);
        // Moss shuffles under his pack. Count a step once the free boot
        // clears half its ankle height, even with that shorter gait.
        if (Math.max(...floor) > who.boot * 0.0005) support.add(floor.indexOf(base));
      }
      assert.equal(support.size, 2, root.name);
    }
  }
});

test('taps reach a visible resident, respect solid roofs and ignore the placement preview', () => {
  const state = newCompany(0);
  town.update(151, state);
  const moss = town.residents.moss.root;
  const hall = town.models.vault.root;
  const pick = () => {
    town.scene.updateMatrixWorld(true);
    const direction = new T.Vector3(-0.4676, -0.7501, -0.4676).normalize();
    const origin = moss.position
      .clone()
      .add(new T.Vector3(0, 0.53, 0))
      .addScaledVector(direction, -100);
    return town.personAt(new T.Raycaster(origin, direction));
  };
  moss.visible = true;
  moss.position.set(0, 0.034, 0);
  assert.equal(pick(), 'moss');
  moss.visible = false;
  assert.equal(pick(), undefined);
  moss.visible = true;
  moss.position.copy(hall.position).add(new T.Vector3(-2.41, 0.034, -2.41));
  assert.equal(pick(), undefined);
  const renderer = { render() {} },
    camera = { top: 1.7 };
  town.drawFollowing(renderer, camera, moss);
  assert.ok(hall.visible);
  assert.equal(pick(), 'moss');
  town.drawFollowing(renderer, camera);
  assert.equal(pick(), undefined);
  town.update(152, state, { id: 'press', kind: 'press', plot: [0.5, 0.5] });
  moss.position.set(0, 0.034, 0);
  assert.equal(pick(), undefined);
});

test('a close follow keeps the stand solid beside a walker and fades it only behind the awning', () => {
  const state = newCompany(0);
  const id = act(state, 'build', 'press', [0.5, 0.5]);
  town.update(153, state);
  const root = town.models[id].root;
  const focus = town.residents.june.root;
  const sample = (x, z, top) => {
    focus.position.copy(root.position).add(new T.Vector3(x, 0.034, z));
    const hidden = [];
    town.drawFollowing(
      {
        render(scene) {
          if (scene === town.scene && !root.visible) hidden.push(true);
        },
      },
      { top },
      focus,
    );
    assert.equal(root.visible, true);
    return hidden.length > 0;
  };
  assert.ok(!sample(-3, -2, 1.5));
  assert.ok(!sample(2, 2, 1.5));
  assert.ok(!sample(-2, -2, 7.6));
  assert.ok(sample(-2, -2, 1.5));
  town.drawFollowing({ render() {} }, { top: 1.5 });
});

test('both eye marks lie on the front of the skinned head and turn with it', () => {
  for (const { root, pose } of Object.values(town.residents)) {
    pose(2, { walk: 1, stride: 1.8 });
    const skin = root.getObjectByProperty('isSkinnedMesh', true);
    const { pigment, fiber, skinIndex, skinWeight, normal } = skin.geometry.attributes;
    const joint = skin.skeleton.bones.indexOf(root.getObjectByName('Look'));
    // Sample inside a front-facing triangle at the centre of each ink
    // mark. A ray aimed at a shared vertex can miss both adjacent faces.
    const indices = skin.geometry.index.array;
    const marks = new Map();
    const offset = expression({ root });
    for (let i = 0; i < indices.length; i += 3) {
      const k = indices[i];
      if (pigment.getW(k) !== FACE) continue;
      assert.equal(skinIndex.getX(k), joint, root.name);
      assert.equal(skinWeight.getX(k), 1);
      if (normal.getZ(k) < 0.8) continue;
      const tri = [k, indices[i + 1], indices[i + 2]];
      const x = tri.reduce((sum, j) => sum + fiber.getX(j), 0) / 3 - offset.x;
      const y = tri.reduce((sum, j) => sum + fiber.getY(j), 0) / 3 - offset.y;
      const side = Math.sign(x);
      const distance = Math.hypot(Math.abs(x) - 50, y + 14);
      if (distance < 10 && distance < (marks.get(side)?.distance ?? Infinity))
        marks.set(side, { tri, distance });
    }
    assert.equal(marks.size, 2, root.name);
    const yaw = root.rotation.y;
    const view = new T.Vector3(0.4676, 0.7501, 0.4676).normalize();
    const ray = new T.Raycaster(new T.Vector3(), view.clone().negate());
    try {
      for (const angle of [-0.55, 0.55]) {
        root.rotation.y = Math.PI / 4 + angle;
        root.updateMatrixWorld(true);
        for (const { tri } of marks.values()) {
          const target = new T.Vector3();
          for (const j of tri) target.add(skin.getVertexPosition(j, new T.Vector3()));
          target.divideScalar(3).applyMatrix4(skin.matrixWorld);
          ray.ray.origin.copy(target).addScaledVector(view, 10);
          const [hit] = ray.intersectObject(skin, false);
          assert.ok(hit && hit.point.distanceTo(target) < 0.001, root.name + ' has an obscured eye');
        }
      }
    } finally {
      root.rotation.y = yaw;
      root.updateMatrixWorld(true);
    }
  }
});

function expression({ root }) {
  const skin = root.getObjectByProperty('isSkinnedMesh', true);
  skin.onBeforeRender(null, null, null, null, skin.material);
  return skin.material.uniforms.expression.value.clone();
}

test('each resident glances, blinks, then opens their eyes for a greeting', () => {
  for (const actor of Object.values(town.residents)) {
    actor.pose(1, { bow: 1, look: -0.4 });
    const low = expression(actor);
    actor.pose(1, { look: 0.4 });
    assert.ok(expression(actor).x > low.x);
    let blink = false;
    for (let i = 0; i < 300; i++) {
      actor.pose(i / 60);
      const marks = expression(actor);
      assert.ok(marks.z >= 0 && marks.z <= 1);
      assert.equal(marks.w, 0);
      if (marks.z > 0.94) {
        blink = true;
        break;
      }
    }
    assert.ok(blink, actor.root.name);
    actor.pose(1, { cheer: 1, attention: 1 });
    assert.equal(expression(actor).z, 1);
    assert.equal(expression(actor).w, 1);
    actor.pose(1, { attention: 1 });
    const open = expression(actor);
    assert.ok(open.y > low.y);
    assert.equal(open.z, 0);
    assert.equal(open.w, 0);
  }
});

test('a happy squint stays with its wearer across successive draws and shadow passes', () => {
  const { kit, mine } = town.residents;
  kit.pose(3, { attention: 1, cheer: 1 });
  mine.pose(3, { attention: 1 });
  const smile = expression(kit);
  assert.equal(smile.w, 1);
  const skin = kit.root.getObjectByProperty('isSkinnedMesh', true);
  const shadow = { uniforms: {} };
  skin.onBeforeRender(null, null, null, null, shadow);
  assert.deepEqual(shadow, { uniforms: {} });
  assert.equal(expression(mine).w, 0);
  assert.deepEqual(expression(kit), smile);
});

test('resident detail switches reuse the same pose, faces and index buffer', () => {
  const renderer = { domElement: { height: 1080 } };
  for (const { root } of Object.values(town.residents)) {
    const skin = root.getObjectByProperty('isSkinnedMesh', true);
    const { geometry, skeleton } = skin;
    const { index, attributes } = geometry;
    const draw = (top, pass = skin.material) => {
      skin.onBeforeRender(renderer, null, { top, bottom: -top }, geometry, pass);
      const { start, count } = geometry.drawRange;
      assert.equal(skin.skeleton, skeleton);
      assert.equal(geometry.index, index);
      assert.equal(count % 3, 0);
      assert.ok(count && start + count <= index.count);
      let face = false;
      for (let j = start; j < start + count; j += 3)
        if (attributes.pigment.getW(index.getX(j)) === FACE) face = true;
      assert.ok(face, root.name);
      return { start, count };
    };
    const close = draw(1.28);
    const village = draw(9);
    const map = draw(30);
    assert.equal(close.start, 0);
    assert.ok(close.count > village.count && village.count > map.count);
    assert.deepEqual(draw(1.28, { uniforms: {} }), map);
    assert.deepEqual(draw(1.28), close);
    renderer.domElement.height = 2160;
    assert.deepEqual(draw(9), close);
    renderer.domElement.height = 1080;
  }
});

test('each enclosed building has one roof with continuous seams and outward normals', () => {
  for (const [id, build] of Object.entries(designs)) {
    const root = new T.Group();
    build(root);
    const roofs = [];
    root.traverse(({ userData }) => {
      if (userData.finish !== ROOF) return;
      assert.ok(Object.values(roofColors).includes(userData.color), id + ' uses the village roof palette');
      roofs.push(userData.shape);
    });
    if (id === 'press') {
      assert.equal(roofs.length, 0, 'the open stand keeps its fabric canopy');
      continue;
    }
    assert.equal(roofs.length, 1, id);
    const {
      index,
      attributes: { position, normal },
    } = roofs[0];
    const triangle = new T.Triangle();
    const face = new T.Vector3(),
      n = new T.Vector3();
    const edges = new Set();
    for (let i = 0; i < index.count; i += 3) {
      const [j, k, l] = index.array.subarray(i, i + 3);
      triangle.setFromAttributeAndIndices(position, j, k, l).getNormal(face);
      triangle.setFromAttributeAndIndices(normal, j, k, l).getMidpoint(n);
      assert.ok(face.dot(n) > 0, id + ' inverted or degenerate face');
      // Each edge must occur exactly twice, once in each direction.
      for (const [u, v] of [
        [j, k],
        [k, l],
        [l, j],
      ])
        edges.add(u * position.count + v);
    }
    assert.equal(edges.size, index.count, id + ' repeated edge');
    for (const edge of edges) {
      const u = Math.floor(edge / position.count),
        v = edge % position.count;
      assert.ok(edges.has(v * position.count + u), id + ' open seam');
    }
  }
});

test('mirrored walls still face outwards after batching with ordinary ones', () => {
  const wall = new T.PlaneGeometry();
  const material = new T.MeshBasicMaterial();
  for (const geometry of [wall, wall.toNonIndexed()]) {
    const root = new T.Group();
    for (const x of [-1, 1]) {
      const part = piece(root, geometry, 0xffffff, x, 0, 0);
      part.scale.x = x;
    }
    batch(root, material);
    for (const x of [-1, 1]) {
      const ray = new T.Raycaster(new T.Vector3(x, 0.15, 1), new T.Vector3(0, 0, -1));
      assert.equal(ray.intersectObject(root).length, 1);
    }
  }
});

test('the oak door follows visible visitors at the current entrance, even after moving Town Hall', () => {
  const company = newCompany(0);
  const hall = new T.Group();
  const update = designs.vault(hall);
  const door = hall.getObjectByName('Sliding oak door');
  const root = new T.Group();
  const cast = { visitor: { root } };
  const [x, z] = company.sites.vault.plot;
  root.position.set(x + 2.26, 0, z - 0.17);
  const before = structuredClone(company);
  const open = workshopState(company, 'vault', cast);
  assert.equal(open.arrival, 1);
  assert.equal(workshopState(company, 'vault').arrival, 0);
  update(1, open);
  const position = door.position.x;
  root.visible = false;
  const hidden = workshopState(company, 'vault', cast);
  assert.equal(hidden.arrival, 0);
  update(2, hidden);
  assert.ok(door.position.x > position + 0.25);
  assert.deepEqual(company, before);
  root.visible = true;
  assert.ok(act(company, 'place', 'vault', [x + 6, z]));
  assert.equal(workshopState(company, 'vault', cast).arrival, 0);
  root.position.x += 6;
  assert.equal(workshopState(company, 'vault', cast).arrival, 1);
});

test('the town bell responds to a deposit, ignores portraits and spending, then settles', () => {
  const hall = new T.Group();
  const update = designs.vault(hall);
  const bell = hall.getObjectByName('Town bell');
  const tilt = (t, stock, portrait = false) => {
    update(t, { stock, portrait });
    return Math.abs(bell.rotation.z);
  };
  tilt(0, 0.32);
  tilt(0.1, 0.99, true);
  assert.ok(tilt(0.3, 0.32) < 0.03);
  tilt(1, 0.12);
  assert.ok(tilt(1.2, 0.12) < 0.03);
  tilt(2, 0.32);
  assert.ok(tilt(2.2, 0.32) > 0.1);
  assert.ok(tilt(6, 0.32) < 0.03);
});
