import { test, equal, deepEqual, ok, T, finite } from './scene.mjs';
import { act, advance, funded, LIMIT, coachVillage, stand } from './session.mjs';
import { BAYS, PARK, OPEN, LAST_CALL, DEPART, GONE, offer, visitWait } from '../src/mechanics/rush.js';
import { streets } from '../src/characters/routes.js';
import { coachRoad } from '../src/scenery/road.js';
import { landscape } from '../src/scenery/meadow/land.js';
import { meadow, sod } from '../src/scenery/plants.js';
import { trail } from '../src/scenery/stone.js';
import { settings } from '../src/scenery/settings.js';
import { coachPath, dayCoach } from '../src/characters/coach.js';
import { residents, isWalker } from '../src/characters/residents.js';
import { looks } from '../src/characters/appearance.js';
import { guests, outing, passengers } from '../src/characters/visitors.js';

const road = coachRoad(settings.trail);
const { bays } = road;
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const near = (a, b, tol = 1e-6) => ok(Math.abs(a - b) < tol, a + ' vs ' + b);

function nearPoint([x, z], [a, b]) {
  near(x, a);
  near(z, b);
}

function eachBay(name, check) {
  for (const [i, bay] of bays.entries()) test(bay.name + ' ' + name, () => check(bay, i));
}

function* travelTimes(step, last = GONE - 1) {
  for (let ms = 0; ms <= last; ms += step) {
    if (ms <= PARK || ms >= DEPART) yield ms;
  }
}

function onRoad(create, parent = new T.Group()) {
  return create(parent, { material: new T.ShaderMaterial() }, road);
}

function horse() {
  const coach = onRoad(dayCoach);
  return { coach, skin: coach.front.getObjectByName('Chestnut') };
}

function move(coach, ms, bay) {
  coach.move(ms / 1000, ms, bay);
  coach.root.updateMatrixWorld(true);
}

function pointIn(frame, child, y = 0, z = 0) {
  return frame.worldToLocal(child.localToWorld(new T.Vector3(0, y, z)));
}

function checkMatrices(root, when) {
  root.traverseVisible(n => ok(finite(n.matrixWorld.elements), when));
}

function visit(state, start) {
  const village = new T.Group();
  const people = onRoad(residents, village), plan = streets(state);
  function frame(age, defer) {
    advance(state, start + age);
    people.update(age / 1000, state, plan, defer);
    if (!defer) village.updateMatrixWorld(true);
  }
  return { village, people, plan, frame };
}

const land = landscape(), wall = [];
const cutter = {
  put(random, x, _y, z, rx, height, rz, angle) {
    random(); // The stone cutter draws one shape.
    if (height > 0.3) wall.push({ x, z, rx, rz, c: Math.cos(angle), s: Math.sin(angle) });
  },
};
trail(new T.Group(), { solid: new T.ShaderMaterial() }, land, cutter, settings.trail);

test('three stops span the meadow and the retaining wall ends before the first turn', () => {
  deepEqual(bays.map(bay => bay.name), BAYS);
  ok(wall.length > 0 && wall.every((b) => b.x + b.rx < -29));
  const stops = bays.map((bay) => bay.stop[1]).sort((a, b) => a - b);
  ok(stops.at(-1) - stops[0] > 12);
  for (const { stop } of bays) equal(road.meadow(...stop), 1);
});

test('the verge stays continuous across the whole meadow and shorter grass grows between the tracks', () => {
  const group = new T.Group();
  const pal = {
    plants: new T.ShaderMaterial(),
    paint: (_, uniforms) => new T.ShaderMaterial({ uniforms }),
  };
  const grass = sod(group, pal);
  const verge = new Uint16Array(16);
  const stops = bays.map(() => []);
  const put = grass.put;
  grass.put = (random, x, y, z, height, ...rest) => {
    put(random, x, y, z, height, ...rest);
    if (x >= -25 && x < -22 && z >= -13 && z < 3) verge[Math.floor(z) + 13]++;
    if (x >= -25) return;
    if (x < -29.25) ok(Math.abs(z - road.trailZ(x)) > 0.85, 'grass through a paving stone');
    bays.forEach(({ stop: [a, b] }, i) => {
      if (Math.abs(x - a) < 0.4 && Math.abs(z - b) < 0.45) stops[i].push(height);
    });
  };
  meadow(group, pal, land, grass, settings.verge);
  for (const count of verge) ok(count > 200, 'bare strip across the verge');
  for (const patch of stops) {
    ok(patch.length > 15);
    ok(patch.every((height) => height > 0 && height < 0.17));
  }
});

// Check the wheelbase against oriented blocks, even on tight turns.
function checkWheels({ x, z, yaw }, ms) {
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  for (const { x: bx, z: bz, c, s, rx, rz } of wall) {
    if (Math.abs(x - bx) > 4 || Math.abs(z - bz) > 4) continue;
    for (const offset of [-0.46, 0, 0.46]) {
      const dx = x + offset * sin - bx, dz = z + offset * cos - bz;
      const u = Math.max(0, Math.abs(dx * c - dz * s) - rx);
      const v = Math.max(0, Math.abs(dx * s + dz * c) - rz);
      ok(Math.hypot(u, v) > 0.95, 'wheel at ' + ms);
    }
  }
}

eachBay('stop keeps the horse and both wheels clear of the wall and plots', bay => {
  const sample = coachPath(road, bay);
  const { lead, cart, distance, speed } = sample(PARK);
  near(distance, sample(DEPART).distance);
  equal(speed, 0);
  nearPoint([lead.x, lead.z], bay.stop);
  near(cart.pitch, 0);
  near(Math.cos(cart.yaw), bay.side);
  ok(bay.gate[0] > cart.x + 1 && bay.gate[0] < -LIMIT);
  ok(sample(0).cart.x < -47 && sample(GONE).lead.x < -47);
  let previous;
  for (const ms of travelTimes(40, GONE)) {
    const pose = sample(ms);
    const { cart, lead } = pose;
    for (const { x, y, z, pitch } of [cart, lead]) {
      ok(x < -LIMIT - 2);
      ok(Math.min(road.distance(x, z), Math.abs(road.trailZ(x) - z)) < 0.1);
      near(y - road.grade(x), 0.016);
      ok(Number.isFinite(pitch));
    }
    near(gap(cart, lead), 2.08);
    ok(Math.cos(cart.yaw - lead.yaw) > 0.8);
    checkWheels(cart, ms);
    if (previous) {
      ok(pose.distance >= previous.distance);
      ok(gap(cart, previous.cart) < 0.12);
      ok(Math.cos(cart.yaw - previous.cart.yaw) > 0.998);
    }
    previous = pose;
  }
});

test('Chestnut uses a lighter mesh for shadows and restores detail when the camera follows', () => {
  const { coach, skin } = horse();
  const geometry = skin.geometry;
  const { skyRange: sky, villageRange: town, mapRange: map } = geometry.userData;
  ok(sky.count > town.count && town.count > map.count && map.count > 0);
  function detail(top, uniforms = { expression: {} }) {
    const camera = { top, bottom: -top };
    skin.onBeforeRender(null, coach.root, camera, geometry, { uniforms });
    return geometry.drawRange;
  }
  deepEqual(detail(24), map);
  deepEqual(detail(10), town);
  deepEqual(detail(3, {}), map);
  deepEqual(detail(3), sky);
});

test('Chestnut plants opposite pairs at a trot and keeps four flat hooves down while waiting', () => {
  const { coach, skin } = horse();
  ok(skin.isSkinnedMesh && skin.skeleton.bones.length <= 32);
  const feet = skin.skeleton.bones.filter((bone) => bone.name === 'Hoof');
  equal(feet.length, 4);
  const sample = coachPath(road);
  const last = new Map(), lifted = new Set();
  for (let ms = 400; ms <= PARK + 5000; ms += 37) {
    const { distance, speed } = sample(ms);
    move(coach, ms);
    const planted = [];
    for (const foot of feet) {
      // Check both ends of each hoof in the tilted road frame.
      const heel = pointIn(coach.front, foot, -0.12, -0.08);
      const toe = pointIn(coach.front, foot, -0.12, 0.12);
      ok(Math.min(heel.y, toe.y) > -1e-6);
      if (Math.max(heel.y, toe.y) < 1e-6) {
        planted.push(heel);
        if (speed === 1) {
          const z = distance + heel.z;
          if (last.has(foot)) near(z, last.get(foot));
          last.set(foot, z);
        }
      } else {
        last.delete(foot);
        if (toe.y > 0.08) lifted.add(foot);
      }
    }
    if (ms >= PARK) equal(planted.length, 4);
    else if (speed === 1 && planted.length !== 4) {
      equal(planted.length, 2);
      ok(planted[0].x * planted[1].x < 0 && planted[0].z * planted[1].z < 0);
    }
  }
  equal(lifted.size, 4);
});

test('the shafts and reins stay fastened to the bouncing harness on every route', () => {
  const coach = onRoad(dayCoach);
  const body = coach.front.getObjectByName('Barrel');
  const traces = coach.root.children.filter((n) => n.name === 'Shaft' || n.name === 'Rein');
  equal(traces.length, 4);
  const pins = new Map();
  for (const bay of bays.keys()) {
    for (const ms of travelTimes(107)) {
      move(coach, ms, bay);
      for (const trace of traces) {
        const start = pointIn(coach.back, trace);
        const end = pointIn(body, trace, 0, 1);
        ok(start.x * end.x > 0 && Math.abs(end.x) > 0.32);
        // A rein bows below its anchors even when the team faces back down the road.
        ok(new T.Vector3(0, 1, 0).applyQuaternion(trace.quaternion).y > 0.8);
        if (!pins.has(trace)) pins.set(trace, { start, end });
        const pin = pins.get(trace);
        near(pin.start.distanceTo(start), 0);
        near(pin.end.distanceTo(end), 0);
      }
    }
  }
});

test('visitors can reach a distant shop, navigate a tight western edge and still make the return journey', () => {
  const state = funded({ time: 1000, coins: 2000000n, level: 1 });
  const press = (x, z) => act(state, 'build', 'press', [x, z]);
  const id = press(19.5, 18.5);
  for (let z = -13.5; z <= 19.5; z += 3) ok(press(-20.5, z));
  const plan = streets(state);
  const target = plan.stops.find((s) => s.shop === id);
  for (const { gate } of bays)
    for (let i = 0; i < 3; i++) {
      const seconds = 133 - 3.22 * i;
      const legs = outing(plan, gate, id, i, seconds);
      ok(legs.length >= 2);
      if (!i) nearPoint(legs[0].line.points.at(-1), target.position);
      for (const { line, span } of legs) {
        ok(line.length / span < 1.35);
        for (const [j, p] of line.points.entries()) {
          ok(plan.safe(p, 0.28));
          if (j) ok(plan.clear(line.points[j - 1], p, 0.28));
        }
      }
      deepEqual(legs[0].line.points[0], gate);
      const home = legs.at(-1);
      near(home.start + home.span, seconds);
      nearPoint(home.line.points.at(-1), gate);
    }
});

test('coach visits deal the full passenger roster before repeating, including after a seek', () => {
  const { first, at, next } = coachVillage().rush;
  const period = next - at;
  const group = i => passengers({ first, at: at + i * period, next: next + i * period });
  const roster = Array.from(Array(looks).keys(), group).flat();
  const variants = roster.map(p => p.variant);
  equal(new Set(variants.slice(0, looks - 1)).size, looks - 1);
  ok(!variants.includes(9));
  for (let i = 0; i < variants.length - 5; i += 3)
    equal(new Set(variants.slice(i, i + 6)).size, 6);
  ok(roster.every(p => p.name && p.style));
  deepEqual(group(7), roster.slice(21, 24));
});

test('visits reuse the coach and driver, replacing only the three passengers', () => {
  const { state, id } = stand({ time: 3000 });
  const first = state.rush.next;
  const { village, people, plan, frame } = visit(state, first);
  frame(-100);
  equal(visitWait(state), 100);
  equal(people.coach, undefined);
  equal(people.cast.iris, undefined);
  frame(0);
  const coach = people.coach;
  const loaded = people.crew.length;
  const seats = guests.map(name => people.cast[name]);
  const riders = seats.slice(0, 3), driver = seats[3];
  ok(coach.root.visible);
  ok(guests.every(isWalker));
  const roots = seats.map(a => a.root);
  const names = seats.map(a => a.who.name);
  const childCount = village.children.length;
  let disposed = 0;
  for (const root of roots)
    root.children.find(c => c.isSkinnedMesh).geometry.addEventListener('dispose', () => disposed++);
  equal(visitWait(state), 1000);
  // Cover the full trot, including leg extensions.
  const body = coach.root.getObjectByName('Chestnut');
  for (const ms of travelTimes(17)) {
    move(coach, ms);
    checkMatrices(body, 'horse at ' + ms);
  }
  for (const ms of [1300, 6100, 9840, PARK, DEPART, DEPART + 5933, GONE - 1]) {
    if (ms === DEPART) {
      frame(OPEN);
      equal(offer(state), id);
      for (const { root, onRoute, tour, footfall } of riders) {
        ok(root.visible && onRoute && tour);
        ok(footfall.visible);
        ok(plan.safe([root.position.x, root.position.z], 0.24));
      }
      equal(driver.tour, undefined);
      equal(driver.footfall.visible, false);
      seats[0].greet();
      frame(LAST_CALL);
      equal(offer(state), null);
      ok(coach.root.visible);
    }
    frame(ms);
    checkMatrices(village, 'village at ' + ms);
    const wagon = coach.back.position;
    for (const { root, onRoute, footfall } of seats) {
      ok(root.visible && onRoute);
      near(gap(root.position, wagon), 0.5, 0.022);
      ok(root.position.y - wagon.y > 0.18);
      equal(footfall.visible, false);
    }
  }
  frame(GONE);
  equal(visitWait(state), state.rush.next - state.time);
  equal(people.coach.root.visible, false);
  ok(seats.every((a) => !a.onRoute && !a.root.visible && !a.tour));
  equal(disposed, 0);
  frame(state.rush.next - first + OPEN);
  equal(disposed, 3);
  equal(village.children.length, childCount);
  equal(driver.root, roots[3]);
  for (const actor of riders) {
    ok(!names.includes(actor.who.name));
    equal(actor.root.parent, village);
    equal(people.cast[actor.key], actor);
  }
  equal(people.coach, coach);
  equal(people.crew.length, loaded);
  ok(seats.every((a) => a.onRoute && a.root.visible));
});

eachBay('arrival keeps people clear of the seven shops', (bay, index) => {
  const state = coachVillage(index);
  equal(state.rush.bay, index);
  const { plan, people, frame } = visit(state, state.time);
  const last = new Map();
  for (let age = 0; age <= GONE; age += 100) {
    frame(age, true);
    if (age === OPEN) equal(state.sites[offer(state)].kind, 'coffee');
    if (age === OPEN + 3500) people.cast.iris.greet();
    if (age === GONE) break;
    for (const id of guests) {
      const actor = people.cast[id];
      const p = actor.root.position;
      if (!actor.onSteps) ok(plan.safe([p.x, p.z], 0.23), id + ' at ' + age);
      // Bends add up to 0.5 × angular speed at the outer seat. Apply the stride cap on foot.
      const limit = age <= PARK || age > DEPART ? 0.38 : 0.325;
      if (last.has(id)) ok(p.distanceTo(last.get(id)) < limit, id + ' skipped a stride at ' + age);
      last.set(id, p.clone());
    }
  }
  equal(people.coach.root.visible, false);
});
