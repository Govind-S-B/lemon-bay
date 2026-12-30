import { test, assert, mapThree } from './fixtures.mjs';
import { act, advance, newCompany, LIMIT } from '../game/economy.js';
import { BAYS, PARK, OPEN, LAST_CALL, DEPART, GONE, offer, visitWait } from '../game/rush.js';
import { streets } from '../game/routes.js';
import { coachVillage } from './villages.mjs';

const hooks = mapThree();
const T = await import('three');
const { coachRoad } = await import('../scenery/road.js');
const { landscape } = await import('../scenery/meadow/land.js');
const { meadow, sod } = await import('../scenery/plants.js');
const { trail } = await import('../scenery/stone.js');
const { settings } = await import('../scenery/settings.js');
const { coachPath, dayCoach } = await import('../game/objects/coach.js');
const { residents, isWalker } = await import('../game/residents.js');
const { looks } = await import('../game/actors/appearance.js');
const { guests, outing, passengers } = await import('../game/visitors.js');
hooks.deregister();

const road = coachRoad(settings.trail);
const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) < tol, a + ' vs ' + b);

const land = landscape();
const wall = [];
trail(
  new T.Group(),
  { solid: new T.ShaderMaterial() },
  land,
  {
    put(random, x, _y, z, rx, height, rz, angle) {
      random(); // The stone cutter draws one shape.
      if (height > 0.3) wall.push({ x, z, rx, rz, c: Math.cos(angle), s: Math.sin(angle) });
    },
  },
  settings.trail,
);

test('three stops span the meadow and the retaining wall ends before the first turn', () => {
  assert.deepEqual(
    road.bays.map((bay) => bay.name),
    BAYS,
  );
  assert.ok(wall.length > 0 && wall.every((b) => b.x + b.rx < -29));
  const stops = road.bays.map((bay) => bay.stop[1]).sort((a, b) => a - b);
  assert.ok(stops.at(-1) - stops[0] > 12);
  for (const { stop } of road.bays) assert.equal(road.meadow(...stop), 1);
});

test('the verge stays continuous across the whole meadow and shorter grass grows between the tracks', () => {
  const group = new T.Group();
  const pal = {
    plants: new T.ShaderMaterial(),
    paint: (_, uniforms) => new T.ShaderMaterial({ uniforms }),
  };
  const grass = sod(group, pal);
  const verge = new Uint16Array(16);
  const stops = road.bays.map(() => []);
  const put = grass.put;
  grass.put = (random, x, y, z, height, ...rest) => {
    put(random, x, y, z, height, ...rest);
    if (x >= -25 && x < -22 && z >= -13 && z < 3) verge[Math.floor(z) + 13]++;
    if (x >= -25) return;
    if (x < -29.25) assert.ok(Math.abs(z - road.trailZ(x)) > 0.85, 'grass through a paving stone');
    road.bays.forEach(({ stop: [a, b] }, i) => {
      if (Math.abs(x - a) < 0.4 && Math.abs(z - b) < 0.45) stops[i].push(height);
    });
  };
  meadow(group, pal, land, grass, settings.verge);
  for (const count of verge) assert.ok(count > 200, 'bare strip across the verge');
  for (const patch of stops) {
    assert.ok(patch.length > 15);
    assert.ok(patch.every((height) => height > 0 && height < 0.17));
  }
});

for (const bay of road.bays)
  test(bay.name + ' stop keeps the horse and both wheels clear of the wall and plots', () => {
    const sample = coachPath(road, bay);
    const parked = sample(PARK);
    near(parked.distance, sample(DEPART).distance);
    assert.equal(parked.speed, 0);
    near(parked.lead.x, bay.stop[0]);
    near(parked.lead.z, bay.stop[1]);
    near(parked.cart.pitch, 0);
    near(Math.cos(parked.cart.yaw), bay.side);
    assert.ok(bay.gate[0] > parked.cart.x + 1 && bay.gate[0] < -LIMIT);
    assert.ok(sample(0).cart.x < -47 && sample(GONE).lead.x < -47);
    let previous;
    for (let ms = 0; ms <= GONE; ms += 40) {
      if (ms > PARK && ms < DEPART) continue;
      const { cart, lead, distance } = sample(ms);
      for (const p of [cart, lead]) {
        assert.ok(p.x < -LIMIT - 2);
        assert.ok(Math.min(road.distance(p.x, p.z), Math.abs(road.trailZ(p.x) - p.z)) < 0.1);
        near(p.y - road.grade(p.x), 0.016);
        assert.ok(Number.isFinite(p.pitch));
      }
      near(Math.hypot(cart.x - lead.x, cart.z - lead.z), 2.08);
      assert.ok(Math.cos(cart.yaw - lead.yaw) > 0.8);
      // Test the wheelbase against oriented retaining blocks, including
      // the far turn back past the fence and the swing of the rear wheels.
      for (const block of wall) {
        if (Math.abs(cart.x - block.x) > 4 || Math.abs(cart.z - block.z) > 4) continue;
        for (const offset of [-0.46, 0, 0.46]) {
          const dx = cart.x + offset * Math.sin(cart.yaw) - block.x;
          const dz = cart.z + offset * Math.cos(cart.yaw) - block.z;
          const u = Math.max(0, Math.abs(dx * block.c - dz * block.s) - block.rx);
          const v = Math.max(0, Math.abs(dx * block.s + dz * block.c) - block.rz);
          assert.ok(Math.hypot(u, v) > 0.95, 'wheel at ' + ms);
        }
      }
      if (previous) {
        assert.ok(distance >= previous.distance);
        assert.ok(Math.hypot(cart.x - previous.cart.x, cart.z - previous.cart.z) < 0.12);
        assert.ok(Math.cos(cart.yaw - previous.cart.yaw) > 0.998);
      }
      previous = { cart, distance };
    }
  });

test('Chestnut uses a lighter mesh for shadows and restores detail when the camera follows', () => {
  const coach = dayCoach(new T.Group(), { material: new T.ShaderMaterial() }, road);
  const skin = coach.front.getObjectByName('Chestnut');
  const geometry = skin.geometry;
  const { skyRange, villageRange, mapRange } = geometry.userData;
  assert.ok(skyRange.count > villageRange.count && villageRange.count > mapRange.count && mapRange.count > 0);
  function detail(top, uniforms = { expression: {} }) {
    const camera = { top, bottom: -top };
    skin.onBeforeRender(null, coach.root, camera, geometry, { uniforms });
    return geometry.drawRange;
  }
  assert.deepEqual(detail(24), mapRange);
  assert.deepEqual(detail(10), villageRange);
  assert.deepEqual(detail(3, {}), mapRange);
  assert.deepEqual(detail(3), skyRange);
});

test('Chestnut plants opposite pairs at a trot and keeps four flat hooves down while waiting', () => {
  const coach = dayCoach(new T.Group(), { material: new T.ShaderMaterial() }, road);
  const skin = coach.front.getObjectByName('Chestnut');
  assert.ok(skin.isSkinnedMesh && skin.skeleton.bones.length <= 32);
  const feet = skin.skeleton.bones.filter((bone) => bone.name === 'Hoof');
  assert.equal(feet.length, 4);
  const sample = coachPath(road);
  const last = new Map();
  const lifted = new Set();
  for (let ms = 400; ms <= PARK + 5000; ms += 37) {
    const { distance, speed } = sample(ms);
    coach.move(ms / 1000, ms);
    coach.root.updateMatrixWorld(true);
    const planted = [];
    for (const foot of feet) {
      // The ground plane tilts with the road. Check both ends of the
      // hoof in that frame, including the pitch during recovery.
      const sole = (z) => coach.front.worldToLocal(foot.localToWorld(new T.Vector3(0, -0.12, z)));
      const heel = sole(-0.08);
      const toe = sole(0.12);
      assert.ok(Math.min(heel.y, toe.y) > -1e-6);
      if (Math.max(heel.y, toe.y) < 1e-6) {
        planted.push(heel);
        if (speed === 1 && last.has(foot)) near(distance + heel.z, last.get(foot));
        if (speed === 1) last.set(foot, distance + heel.z);
      } else {
        last.delete(foot);
        if (toe.y > 0.08) lifted.add(foot);
      }
    }
    if (ms >= PARK) assert.equal(planted.length, 4);
    else if (speed === 1 && planted.length !== 4) {
      assert.equal(planted.length, 2);
      assert.ok(planted[0].x * planted[1].x < 0 && planted[0].z * planted[1].z < 0);
    }
  }
  assert.equal(lifted.size, 4);
});

test('the shafts and reins stay fastened to the bouncing harness on every route', () => {
  const coach = dayCoach(new T.Group(), { material: new T.ShaderMaterial() }, road);
  const body = coach.front.getObjectByName('Barrel');
  const traces = coach.root.children.filter((n) => n.name === 'Shaft' || n.name === 'Rein');
  assert.equal(traces.length, 4);
  const pins = new Map();
  for (const bay of road.bays.keys()) {
    for (let ms = 0; ms < GONE; ms += 107) {
      if (ms > PARK && ms < DEPART) continue;
      coach.move(ms / 1000, ms, bay);
      coach.root.updateMatrixWorld(true);
      for (const trace of traces) {
        const start = coach.back.worldToLocal(trace.localToWorld(new T.Vector3()));
        const end = body.worldToLocal(trace.localToWorld(new T.Vector3(0, 0, 1)));
        assert.ok(start.x * end.x > 0 && Math.abs(end.x) > 0.32);
        // A rein bows below its anchors even when the team faces back down the road.
        assert.ok(new T.Vector3(0, 1, 0).applyQuaternion(trace.quaternion).y > 0.8);
        if (!pins.has(trace)) pins.set(trace, { start, end });
        near(pins.get(trace).start.distanceTo(start), 0);
        near(pins.get(trace).end.distanceTo(end), 0);
      }
    }
  }
});

test('visitors can reach a distant shop, navigate a tight western edge and still make the return journey', () => {
  const state = newCompany(1000);
  state.coins = 2000000n;
  const id = act(state, 'build', 'press', [19.5, 18.5]);
  for (let j = -13.5; j <= 19.5; j += 3) assert.ok(act(state, 'build', 'press', [-20.5, j]));
  const plan = streets(state);
  const target = plan.stops.find((s) => s.shop === id);
  for (const bay of road.bays)
    for (let i = 0; i < 3; i++) {
      const seconds = 133 - 3.22 * i;
      const legs = outing(plan, bay.gate, id, i, seconds);
      assert.ok(legs.length >= 2);
      if (!i) {
        const first = legs[0].line.points.at(-1);
        near(first[0], target.position[0]);
        near(first[1], target.position[1]);
      }
      for (const { line, span } of legs) {
        assert.ok(line.length / span < 1.35);
        for (let j = 0; j < line.points.length; j++) {
          const p = line.points[j];
          assert.ok(plan.safe(p, 0.28));
          if (j) assert.ok(plan.clear(line.points[j - 1], p, 0.28));
        }
      }
      assert.deepEqual(legs[0].line.points[0], bay.gate);
      const home = legs.at(-1);
      near(home.start + home.span, seconds);
      near(home.line.points.at(-1)[0], bay.gate[0]);
      near(home.line.points.at(-1)[1], bay.gate[1]);
    }
});

test('coach visits deal the full passenger roster before repeating, including after a seek', () => {
  const { first, at, next } = coachVillage().rush;
  const group = i => passengers({ first, at: at + i * (next - at), next: next + i * (next - at) });
  const roster = Array.from({ length: looks }, (_, i) => group(i)).flat();
  const variants = roster.map(p => p.variant);
  assert.equal(new Set(variants.slice(0, looks - 1)).size, looks - 1);
  assert.ok(!variants.includes(9));
  for (let i = 0; i < variants.length - 5; i += 3)
    assert.equal(new Set(variants.slice(i, i + 6)).size, 6);
  assert.ok(roster.every(p => p.name && p.style));
  assert.deepEqual(group(7), roster.slice(21, 24));
});

test('visits reuse the coach and driver, replacing only the three passengers', () => {
  const village = new T.Group();
  const people = residents(village, { material: new T.ShaderMaterial() }, road);
  const state = newCompany(3000);
  const id = act(state, 'build', 'press', [0.5, 0.5]);
  const plan = streets(state);
  const first = state.rush.next;
  function frame(age) {
    advance(state, first + age);
    people.update(age / 1000, state, plan);
    village.updateMatrixWorld(true);
  }
  frame(-100);
  assert.equal(visitWait(state), 100);
  assert.equal(people.coach, undefined);
  assert.equal(people.cast.iris, undefined);
  frame(0);
  const coach = people.coach;
  const loaded = people.crew.length;
  const seats = guests.map((name) => people.cast[name]);
  assert.ok(coach.root.visible);
  assert.ok(guests.every(isWalker));
  const roots = seats.map(a => a.root);
  const names = seats.map(a => a.who.name);
  const childCount = village.children.length;
  let disposed = 0;
  for (const root of roots)
    root.children.find(c => c.isSkinnedMesh).geometry.addEventListener('dispose', () => disposed++);
  assert.equal(visitWait(state), 1000);
  // Sample every phase of the trot, including the fully extended legs.
  const body = coach.root.getObjectByName('Chestnut');
  for (let ms = 0; ms < GONE; ms += 17) {
    if (ms > PARK && ms < DEPART) continue;
    coach.move(ms / 1000, ms);
    coach.root.updateMatrixWorld(true);
    body.traverseVisible((n) => assert.ok(n.matrixWorld.elements.every(Number.isFinite), 'horse at ' + ms));
  }
  for (const ms of [1300, 6100, 9840, PARK, DEPART, DEPART + 5933, GONE - 1]) {
    if (ms === DEPART) {
      frame(OPEN);
      assert.equal(offer(state), id);
      for (const actor of seats.slice(0, 3)) {
        assert.ok(actor.root.visible && actor.onRoute && actor.tour);
        assert.ok(actor.footfall.visible);
        assert.ok(plan.safe([actor.root.position.x, actor.root.position.z], 0.24));
      }
      assert.equal(seats[3].tour, undefined);
      assert.equal(seats[3].footfall.visible, false);
      seats[0].greet();
      frame(LAST_CALL);
      assert.equal(offer(state), null);
      assert.ok(coach.root.visible);
    }
    frame(ms);
    village.traverseVisible((n) =>
      assert.ok(n.matrixWorld.elements.every(Number.isFinite), 'village at ' + ms),
    );
    for (const actor of seats) {
      const p = actor.root.position;
      const wagon = coach.back.position;
      assert.ok(actor.root.visible && actor.onRoute);
      near(Math.hypot(p.x - wagon.x, p.z - wagon.z), 0.5, 0.022);
      assert.ok(p.y - wagon.y > 0.18);
      assert.equal(actor.footfall.visible, false);
    }
  }
  frame(GONE);
  assert.equal(visitWait(state), state.rush.next - state.time);
  assert.equal(people.coach.root.visible, false);
  assert.ok(seats.every((a) => !a.onRoute && !a.root.visible && !a.tour));
  assert.equal(disposed, 0);
  frame(state.rush.next - first + OPEN);
  assert.equal(disposed, 3);
  assert.equal(village.children.length, childCount);
  assert.equal(seats[3].root, roots[3]);
  for (const actor of seats.slice(0, 3)) {
    assert.ok(!names.includes(actor.who.name));
    assert.equal(actor.root.parent, village);
    assert.equal(people.cast[actor.key], actor);
  }
  assert.equal(people.coach, coach);
  assert.equal(people.crew.length, loaded);
  assert.ok(seats.every((a) => a.onRoute && a.root.visible));
});

for (const [index, bay] of road.bays.entries())
  test(bay.name + ' arrival keeps people clear of the seven shops', () => {
    const state = coachVillage(index);
    assert.equal(state.rush.bay, index);
    const at = state.time,
      plan = streets(state);
    const people = residents(new T.Group(), { material: new T.ShaderMaterial() }, road);
    const last = new Map();
    for (let age = 0; age <= GONE; age += 100) {
      advance(state, at + age);
      people.update(age / 1000, state, plan, true);
      if (age === OPEN) assert.equal(state.sites[offer(state)].kind, 'coffee');
      if (age === OPEN + 3500) people.cast.iris.greet();
      if (age === GONE) break;
      for (const id of guests) {
        const actor = people.cast[id];
        const p = actor.root.position;
        if (!actor.onSteps) assert.ok(plan.safe([p.x, p.z], 0.23), id + ' at ' + age);
        // The outside seat travels up to 0.5 × the angular speed farther
        // around a bend. Once parked, the pedestrian stride cap applies.
        const limit = age <= PARK || age > DEPART ? 0.38 : 0.325;
        if (last.has(id)) assert.ok(p.distanceTo(last.get(id)) < limit, id + ' skipped a stride at ' + age);
        last.set(id, p.clone());
      }
    }
    assert.equal(people.coach.root.visible, false);
  });
