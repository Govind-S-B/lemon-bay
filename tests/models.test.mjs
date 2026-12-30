import { test, assert, mapThree } from './fixtures.mjs';
import { act, advance, capacity, catalog, ids, newCompany } from '../atelier/simulation.js';

// Resolve the browser import map without installing a different Three build.
const hooks = mapThree();
const T = await import('three');
const { buildTown } = await import('../atelier/workshops.js');
const { FACE } = await import('../game/objects/kit.js');
const { people } = await import('../game/actors/cast.js');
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
test('ray picking follows visible buildings, packed items, and the workshop marker', () => {
  const s = newCompany(0);
  town.update(0, s);
  assert.equal(town.lot.visible, true);
  assert.equal(hit(...catalog.works.plot), 'lot');
  for (const id of ids.filter((id) => s.sites[id].plot)) {
    assert.equal(hit(...s.sites[id].plot), id);
  }
  act(s, 'place', 'mine', catalog.works.plot);
  town.update(0.1, s);
  assert.equal(town.lot.visible, false);
  assert.equal(hit(...catalog.works.plot), 'mine');
  assert.equal(hit(...catalog.mine.plot), undefined);
  act(s, 'pack', 'mine');
  town.update(0.2, s);
  assert.equal(hit(...catalog.works.plot), 'lot');
  act(s, 'place', 'works', catalog.works.plot);
  town.update(0.3, s);
  assert.equal(town.lot.visible, false);
  assert.equal(hit(...catalog.works.plot), 'works');
});
test('invalid preview tint is reversible and movement cannot change saved coordinates', () => {
  const s = newCompany(0);
  const site = town.models.press;
  town.update(0, s);
  const material = site.parts[0][0].material;
  const starting = structuredClone(s);
  town.update(0.1, s, { id: 'press', plot: [-12.5, -12.5] });
  assert.equal(site.blocked, true);
  assert.notEqual(site.parts[0][0].material, material);
  town.update(0.2, s, { id: 'press', plot: [0.5, 0.5] });
  assert.equal(site.blocked, false);
  assert.equal(hit(0.5, 0.5), 'press');
  assert.equal(site.parts[0][0].material, material);
  town.update(0.3, s);
  assert.deepEqual(s, starting);
  assert.equal(hit(0.5, 0.5), undefined);
});
test('each model has operating joints and transforms stay finite across an entire cycle', () => {
  const s = newCompany(0);
  act(s, 'place', 'works', catalog.works.plot);
  const moving = new Set(),
    first = new Map();
  for (let frame = 0; frame <= 240; frame++) {
    const time = frame / 15;
    advance(s, Math.round(time * 1000));
    town.update(time, s);
    town.scene.updateMatrixWorld();
    for (const [id, { root }] of Object.entries(town.models)) {
      root.traverseVisible((node) => {
        if (!node.isMesh || node.userData.decor) return;
        assert.ok(node.matrixWorld.elements.every(Number.isFinite));
        if (frame === 0) first.set(node, node.matrixWorld.clone());
        else if (first.has(node) && !first.get(node).equals(node.matrixWorld)) moving.add(id);
      });
    }
  }
  assert.deepEqual([...moving].sort(), [...ids].sort());
});

test('each harvest adds a punnet to the cart until collection moves the proceeds to the treasury', () => {
  const s = newCompany(0);
  const pile = town.models.vault.root.getObjectByName('Treasury');
  const crop = town.models.drill.root.getObjectByName('Strawberry harvest');
  s.coins = 0;
  s.sites.mine.auto = false;
  town.update(30, s);
  const basket = town.models.drill.root.getObjectByName('Fresh pickings');
  const packed = () => crop.children.filter((item) => item.visible).length;
  assert.equal(crop.visible, false);
  assert.equal(pile.visible, false);
  advance(s, 7000);
  town.update(37, s);
  assert.equal(basket.visible, true);
  assert.equal(packed(), 0);
  for (let n = 1; n <= 4; n++) {
    const t = n * catalog.drill.cycle;
    advance(s, t * 1000);
    town.update(30 + t, s);
    assert.equal(basket.visible, false);
    assert.equal(crop.visible, true);
    assert.equal(packed(), n);
  }
  assert.equal(act(s, 'collect', 'drill'), 4 * catalog.drill.batch);
  town.update(76, s);
  assert.equal(crop.visible, false);
  assert.equal(packed(), 0);
  assert.equal(pile.visible, true);
  const partial = pile.scale.y;
  s.coins = capacity(s);
  town.update(78, s);
  const full = pile.scale.y;
  assert.ok(full > partial);
  assert.ok(act(s, 'invest', 'vault', 1));
  town.update(80, s);
  assert.ok(pile.scale.y < full);
});

test('Viola lifts the delivery basket from the cart as the barn doors open', () => {
  const scene = buildTown({});
  const s = newCompany(0);
  assert.ok(act(s, 'hire', 'drill'));
  const shed = scene.models.drill.root;
  const door = shed.getObjectByName('Right barn door');
  const delivery = scene.residents.drill.delivery;
  const basketPoint = () => shed.worldToLocal(delivery.getWorldPosition(new T.Vector3()));
  let resting, closed;
  for (let frame = 0; frame <= 112; frame++) {
    advance(s, frame * 50);
    scene.update(frame / 20, s);
    if (frame === 0) closed = door.position.x;
    if (frame === 96) {
      assert.ok(door.position.x > closed + 0.2);
      assert.equal(delivery.visible, true);
      resting = basketPoint();
    }
    if (frame === 104)
      assert.ok(resting.distanceTo(basketPoint()) < 0.001, 'stays on the grip during the turn');
  }
  assert.equal(delivery.visible, true);
  assert.ok(basketPoint().z > resting.z + 0.4, 'basket has left the cart');
  scene.update(5.7, s, { id: 'drill', plot: [12, 12] });
  assert.equal(door.position.x, closed, 'no visitor while placing the farm');
  assert.equal(s.sites.drill.till, 0);
});

test('the runner turns along its track while a sack fills and is exchanged', () => {
  const s = newCompany(0);
  const mill = town.models.mine.root;
  const runner = mill.getObjectByName('Runner stone');
  const stone = mill.getObjectByName('Grinding wheel');
  const sack = mill.getObjectByName('Flour bag');
  const start = 90;
  town.update(start, s);
  const first = runner.rotation.y,
    angle = stone.rotation.y,
    height = sack.scale.y;
  const t = 6;
  advance(s, t * 1000);
  town.update(start + t, s);
  assert.ok(runner.rotation.y > first + 3);
  assert.ok(stone.rotation.y < angle - 3);
  assert.ok(sack.scale.y > height + 0.2);
  advance(s, catalog.mine.cycle * 1000);
  town.update(start + catalog.mine.cycle, s);
  assert.equal(sack.scale.y, height);
});

test('the peel brings a risen loaf out of the oven and returns empty', () => {
  const s = newCompany(0);
  assert.ok(act(s, 'place', 'works', catalog.works.plot));
  const peel = town.models.works.root.getObjectByName('Bread peel');
  const loaf = peel.getObjectByName('Baking loaf');
  const sample = (q) => {
    const t = q * catalog.works.cycle;
    advance(s, Math.round(t * 1000));
    town.update(100 + t, s);
    return [peel.position.z, loaf.scale.x];
  };
  const [home, unloaded] = sample(0);
  sample(0.12);
  const starter = loaf.scale.y;
  const [inside] = sample(0.51);
  assert.equal(inside, home);
  assert.ok(loaf.scale.y > starter * 1.8, 'the loaf rises inside the oven');
  const [out, baked] = sample(0.758);
  assert.ok(out - home > 0.85);
  assert.ok(baked > 0.98 && unloaded < 0.01);
  assert.deepEqual(sample(1), [home, unloaded]);
});

test('crew walk, pick up goods, return, pause and follow a moved workplace without touching the economy', () => {
  const s = newCompany(0);
  const flint = town.residents.mine.root;
  const parcel = flint.getObjectByName('Delivery');
  const first = town.residents.press.root;
  const sample = (t) => {
    advance(s, Math.round(t * 1000));
    const copy = structuredClone(s);
    town.update(130 + t, s);
    assert.deepEqual(s, copy);
    return flint.position.clone();
  };
  const home = sample(0);
  assert.ok(flint.visible);
  assert.equal(parcel.visible, false);
  assert.equal(first.visible, false);
  assert.ok(act(s, 'hire', 'press'));
  const out = sample(6);
  assert.ok(out.distanceTo(home) > 0.25);
  assert.ok(first.visible && parcel.visible);
  sample(8);
  assert.equal(parcel.visible, false);
  assert.ok(act(s, 'toggle', 'mine'));
  const resting = sample(9);
  assert.ok(resting.distanceTo(sample(11)) < 0.18);
  assert.equal(parcel.visible, false);
  assert.ok(act(s, 'place', 'mine', [14, 10]));
  assert.ok(sample(12).distanceTo(resting) > 12);
  assert.ok(act(s, 'toggle', 'mine'));
  assert.ok(act(s, 'pack', 'mine'));
  sample(13);
  assert.ok(!flint.visible);
  assert.ok(act(s, 'place', 'mine', catalog.mine.plot));
  sample(14);
  assert.ok(flint.visible && s.sites.mine.auto);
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

test('the gloved palms stay on the same part of each load during pickup, walking and a greeting', () => {
  // Broad contact regions, in the local frame of the goods. A closed
  // hand has a little depth, but it should never slide along the handle.
  const holds = {
    mine: [[1, 0.07, 0.32, -0.025]],
    press: [[-1, 0, -0.064, 0]],
    drill: [[1, 0, 0.267, 0]],
    works: [
      [-1, -0.15, 0.06, -0.024],
      [1, 0.15, 0.06, -0.024],
    ],
  };
  for (const [id, targets] of Object.entries(holds)) {
    const { root, pose } = town.residents[id];
    const load = root.getObjectByName('Delivery');
    const shoulders = root.getObjectByName('Spine').children.filter((o) => o.name === 'Shoulder');
    const palms = targets.map(([side, x, y, z]) => ({
      wrist: shoulders.find((o) => Math.sign(o.position.x) === side).getObjectByName('Wrist'),
      contact: new T.Vector3(x, y, z),
    }));
    for (let i = 0; i <= 48; i++) {
      const u = i / 48;
      const options = [
        { settle: u, bow: 0.64 * Math.max(0, 1 - 3 * u) },
        { walk: 1, stride: 2 * Math.PI * u, stepLength: 0.938 * people[id].stride },
        { attention: 1, wave: id === 'works' ? 0 : 1, bow: id === 'works' ? 0.18 * u : 0 },
      ];
      for (const action of options) {
        pose(5 + u, { carry: 1, ...action });
        root.updateMatrixWorld(true);
        for (const { wrist, contact } of palms) {
          const palm = new T.Vector3(0, -0.061 * people[id].hand, 0);
          load.worldToLocal(wrist.localToWorld(palm));
          assert.ok(palm.distanceTo(contact) < 0.006, root.name + ' lost the grip at frame ' + i);
        }
      }
    }
  }
});

test('both boot soles take turns supporting each resident without sinking below the ground', () => {
  const p = new T.Vector3();
  for (const [id, { root, pose }] of Object.entries(town.residents)) {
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
          stepLength: people[id].stride * (carry ? 0.938 : 1),
        });
        root.updateMatrixWorld(true);
        const floor = soles.map((vertices) =>
          Math.min(...vertices.map((i) => mesh.getVertexPosition(i, p).y)),
        );
        const base = Math.min(...floor);
        assert.ok(base > -0.006 && base < 0.019, root.name + ' lost the ground at frame ' + i);
        // Moss shuffles under his pack. Count a step once the free boot
        // clears half its ankle height, even with that shorter gait.
        if (Math.max(...floor) > people[id].boot * 0.0005) support.add(floor.indexOf(base));
      }
      assert.equal(support.size, 2, root.name);
    }
  }
});

test('taps reach a visible resident, respect solid roofs and ignore the placement preview', () => {
  const state = newCompany(0);
  town.update(151, state);
  const flint = town.residents.mine.root;
  const hall = town.models.vault.root;
  const pick = () => {
    town.scene.updateMatrixWorld(true);
    const direction = new T.Vector3(-0.4676, -0.7501, -0.4676).normalize();
    const origin = flint.position
      .clone()
      .add(new T.Vector3(0, 0.53, 0))
      .addScaledVector(direction, -100);
    return town.personAt(new T.Raycaster(origin, direction));
  };
  flint.position.set(0, 0.034, 0);
  assert.equal(pick(), 'flint');
  flint.visible = false;
  assert.equal(pick(), undefined);
  flint.visible = true;
  flint.position.copy(hall.position).add(new T.Vector3(-2.41, 0.034, -2.41));
  assert.equal(pick(), undefined);
  const renderer = { render() {} },
    camera = { top: 1.7 };
  town.drawFollowing(renderer, camera, flint);
  assert.ok(hall.visible);
  assert.equal(pick(), 'flint');
  town.drawFollowing(renderer, camera);
  assert.equal(pick(), undefined);
  town.update(152, state, { id: 'press', plot: [0.5, 0.5] });
  flint.position.set(0, 0.034, 0);
  assert.equal(pick(), undefined);
});

test('a close follow keeps the stand solid beside a walker and fades it only behind the awning', () => {
  const state = newCompany(0);
  town.update(153, state);
  const root = town.models.press.root;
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

test('greeting during a lift keeps the sack in hand, looks up and resumes work without pausing sales', () => {
  const s = newCompany(0);
  const control = structuredClone(s);
  const flint = town.residents.mine;
  const goods = flint.root.getObjectByName('Delivery');
  const start = 3.91;
  const sample = (i) => {
    const seconds = start + i / 60;
    advance(s, Math.round(seconds * 1000));
    town.update(200 + seconds, s);
    return flint.root.position.clone();
  };
  sample(0);
  flint.greet();
  let paused;
  for (let i = 1; i <= 270; i++) {
    const pos = sample(i);
    if (i === 55) paused = pos;
    if (i >= 55 && i <= 108) {
      assert.ok(goods.visible && goods.scale.x > 0.98);
      assert.ok(Math.cos(flint.root.rotation.y - Math.PI / 4) > 0.97);
      assert.ok(paused.distanceTo(pos) < 0.05);
    }
  }
  assert.ok(flint.root.position.distanceTo(paused) > 0.38);
  advance(control, s.time);
  assert.deepEqual(s, control);
  assert.ok(s.coins > 1250);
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

test('crossing paths and tight queues keep couriers clear of one another and buildings', async () => {
  const { streets } = await import('../game/routes.js');
  const s = newCompany(0);
  act(s, 'place', 'works', catalog.works.plot);
  for (const id of ids) {
    if (id === 'vault' || s.sites[id].manager) continue;
    s.coins = 2000;
    assert.ok(act(s, 'hire', id));
  }
  const actors = Object.values(town.residents);
  const prior = actors.map(() => new T.Vector3());
  const passages = [
    [22, null],
    [56, { press: [16.5, -17.5], mine: [20, -12], drill: [16.5, -11.5], works: [13, -17], vault: [20, -16] }],
    [105, Object.fromEntries(ids.map((id) => [id, catalog[id].plot]))],
  ];
  for (const [start, layout] of passages) {
    if (layout) for (const id of ids) s.sites[id].plot = layout[id];
    const plan = streets(s);
    for (let i = 0; i < 150; i++) {
      const t = start + i / 30;
      advance(s, Math.round(t * 1000));
      town.update(t, s);
      for (const [k, { root }] of actors.entries()) {
        const p = root.position;
        assert.ok(root.visible, root.name);
        assert.ok(plan.safe([p.x, p.z], 0.246), root.name);
        if (i) assert.ok(p.distanceTo(prior[k]) < 0.111, root.name + ' jumped');
        for (let j = 0; j < k; j++) assert.ok(p.distanceTo(prior[j]) > 0.41, root.name + ' collided');
        prior[k].copy(p);
      }
    }
  }
});

test('pausing a delivery sends Flint back on foot and keeps his workplace at the same plot', () => {
  const state = newCompany(0);
  const { root } = town.residents.mine;
  const soles = root.getObjectByName('Footfall').material.uniforms;
  let steps = 0;
  for (let i = 0; i <= 190; i++) {
    const t = i / 30;
    advance(state, Math.round(t * 1000));
    if (i === 54) assert.ok(act(state, 'toggle', 'mine'));
    const prev = root.position.clone();
    town.update(400 + t, state);
    if (i < 54) continue;
    assert.ok(root.position.distanceTo(prev) < 0.116);
    if (Math.max(soles.lhs.value.z, soles.rhs.value.z) > 0.05) steps++;
  }
  assert.ok(steps > 8);
  assert.ok(root.position.distanceTo(town.models.mine.root.position) < 3.1);
  assert.deepEqual(state.sites.mine.plot, catalog.mine.plot);
  assert.ok(!state.sites.mine.auto);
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
