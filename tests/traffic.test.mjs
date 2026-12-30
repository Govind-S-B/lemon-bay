import {
  test, equal, deepEqual, ok, villageWith, funded, act, businesses, openShop, shops, advance,
  buildTown, demolish, hire,
} from './town.mjs';
import { looks as wardrobeSize } from '../src/characters/appearance.js';
import { duty } from '../src/characters/duty.js';
import { population, locals } from '../src/characters/neighbours.js';
import { uniform } from '../src/characters/uniform.js';
import { employeeFor } from '../src/interface/art.js';
import { streets } from '../src/characters/routes.js';
import { Raycaster, Vector3 } from '../vendor/three.module.js';

const trafficVillage = () => funded({ coins: 1_000_000n, level: 1 });

function addStands(state, count, staffed = true) {
  for (let i = 0; i < count; i++) {
    const id = openShop(state);
    ok(id, 'stand ' + (i + 1));
    if (staffed) ok(act(state, 'hire', id), id);
  }
}

test('a growing village adds neighbours gradually and retires the extra routes when shops close', () => {
  deepEqual([0, 1, 2, 3, 8, 16, 100].map(population), [3, 3, 4, 5, 7, 9, 9]);
  equal(locals.length, population(100));
  const town = buildTown({}),
    state = trafficVillage();
  town.update(0, state);
  equal(town.residents.fern, undefined);
  addStands(state, 16, false);
  town.update(1, state);
  equal(streets(state).visits.length, 9);
  town.scene.updateMatrixWorld(true);
  for (const id of locals.slice(3)) {
    const { root, onRoute } = town.residents[id];
    equal(root.name.toLowerCase(), id);
    ok(root.visible && onRoute);
    const eye = root.position.clone();
    eye.y += 5;
    const hit = town.personAt(new Raycaster(eye, new Vector3(0, -1, 0)));
    equal(hit, id);
  }
  for (const id of businesses(state).slice(1)) act(state, 'demolish', id);
  town.update(2, state);
  for (const id of locals.slice(3))
    ok(!town.residents[id].root.visible && !town.residents[id].onRoute);
  equal(streets(state).visits.length, 3);
});

test('a hire retains a trade and a seeded look and has a different start from either neighbour', () => {
  const job = { duration: 12, sample: (t) => ({ x: t, walk: 1, yaw: 0 }) };
  const phase = (sequence) => duty({ kind: 'pizza', sequence }, job).sample(0, true, {}).x;
  for (let i = 1; i <= 80; i++) {
    equal(phase(i), phase(i));
    const diff = Math.abs(phase(i) - phase(i + 1));
    ok(Math.min(diff, 12 - diff) > 2.6);
  }
  for (const kind of shops) {
    const looks = new Set();
    for (let i = 1; i <= wardrobeSize; i++) {
      const { variant, portrait } = employeeFor(kind + '-' + i);
      const who = uniform(kind, variant);
      equal(who.role, kind);
      equal(portrait, kind + '-' + variant);
      looks.add([who.style, who.skin, who.hair, who.scarf].join());
    }
    equal(looks.size, wardrobeSize);
  }
  const state = villageWith([
    ['press', -15.5, -6.5],
    ['press', -11.5, -10.5],
    ['press', -7.5, -14.5],
  ], { vault: [-16, -16], sample: 0.12 });
  const town = buildTown({});
  for (const walk of streets(state).visits)
    ok(walk.every((leg) => leg.gesture !== 'drink' && !leg.order));
  town.update(0, state);
  const stations = businesses(state).map((id) => town.models[id]);
  equal(new Set(stations.map((m) => m.employee.root.position.toArray().join())).size, 3);
  const skin = (root) => root.children.find((o) => o.isSkinnedMesh);
  state.nextId = wardrobeSize + 1;
  const id = act(state, 'build', 'press', [10.5, 10.5]);
  act(state, 'hire', id);
  town.update(0.5, state);
  const first = skin(stations[0].employee.root),
    repeat = skin(town.models[id].employee.root);
  ok(first.geometry === repeat.geometry && first.skeleton !== repeat.skeleton);
  const before = stations[0].employee.root;
  act(state, 'invest', 'press-1', 1);
  town.update(0.6, state);
  ok(stations[0].employee.root === before);
  equal(town.models[id].employee.who.name, employeeFor(id).name);
  let releases = 0;
  first.geometry.addEventListener('dispose', () => releases++);
  demolish(state, 'press-1');
  town.update(0.7, state);
  equal(releases, 0);
  demolish(state, id);
  town.update(0.8, state);
  equal(releases, 1);
});

test('all eight staff get a turn at the vault, visibly hand over the pouch and come back empty', () => {
  const state = villageWith(),
    town = buildTown({});
  const saved = structuredClone(state),
    ids = businesses(state),
    { plots } = streets(state);
  const workers = ids.map((id) => ({ id, visits: 0 }));
  const inside = (p, { center, half }, padding = 0) =>
    Math.max(Math.abs(p.x - center[0]), Math.abs(p.z - center[1])) < half + padding;
  const hz = 12;
  for (let frame = 0; frame <= 205 * hz; frame++) {
    const t = frame / hz;
    town.update(t, state, null, true);
    const walkers = Object.values(town.residents)
      .filter((a) => a.root.visible)
      .map((a) => a.root.position);
    let away = 0;
    for (const visit of workers) {
      const { id } = visit,
        { employee } = town.models[id];
      const p = employee.focus().position;
      if (visit.last) ok(p.distanceTo(visit.last) < 0.18, id + ' jumped at ' + t);
      visit.last = p.clone();
      if (employee.away) {
        away++;
        employee.update(t, town.models.vault.root.getObjectByName('Treasury'));
        const bag = employee.root.getObjectByName('Vault pouch');
        if (bag?.visible) visit.carry = true;
        if (inside(p, plots.vault)) {
          ok(visit.carry);
          if (bag?.visible && bag.position.y > 0.31) {
            visit.offered = true;
            // Track the actual pouch contents above the till. All three
            // must leave the bag before the employee turns back.
            const coins = bag.parent.children.filter((c) => c.name === 'Deposit coin');
            equal(coins.length, 3);
            ok(bag.parent.userData.joint && bag.isMesh && coins.every((coin) => coin.isMesh));
            visit.tipped ??= new Set();
            for (const coin of coins)
              if (coin.visible && coin.getWorldPosition(new Vector3()).y > 1.03) visit.tipped.add(coin);
          }
          if (visit.offered && !bag?.visible) visit.leftBag = true;
        }
        for (const other of ids)
          if (other !== id) ok(!inside(p, plots[other], 0.27), id + ' crossed ' + other);
        for (const other of walkers)
          ok(p.distanceTo(other) > 0.435, id + ' overlapped a walker at ' + t);
        walkers.push(p);
      } else if (visit.away) {
        ok(visit.leftBag && inside(p, plots[id]), id);
        equal(visit.tipped?.size, 3, id);
        visit.tipped.clear();
        visit.visits++;
        visit.carry = visit.offered = visit.leftBag = false;
      }
      visit.away = employee.away;
    }
    ok(away <= 2);
  }
  for (const { id, visits } of workers) ok(visits >= 1, id + ' did not bank a batch');
  deepEqual(state, saved);
});

test('a paused worker finishes the return journey and a new plot elsewhere cannot cancel it', () => {
  const state = villageWith([['press', -17.5, -11.5]], { coins: 100_000n });
  const town = buildTown({});
  const [id] = businesses(state);
  for (let i = 0; i <= 26 * 12; i++) town.update(i / 12, state, null, true);
  const { employee } = town.models[id];
  ok(employee.away);
  const start = employee.focus().position.clone();
  ok(act(state, 'build', 'news', [9.5, 9.5]));
  town.update(26.05, state, null, true);
  ok(employee.away && employee.focus().position.distanceTo(start) < 0.09);
  act(state, 'toggle', id);
  const cash = state.coins;
  for (let i = 1; i < 50 * 12; i++) town.update(26 + i / 12, state, null, true);
  ok(!employee.away);
  ok(employee.focus().position.distanceTo(new Vector3(-17.5, 0, -11.5)) < 1);
  advance(state, 60000);
  equal(state.coins, cash);
  equal(state.sites[id].till, 5n);
});

test('a closed window blocks a run, reopening restores it and demolition removes a travelling employee', () => {
  const town = buildTown({});
  const state = villageWith([['press', -5.5, 0.5]], { vault: [0, 0], coins: 10_000n });
  const [id] = businesses(state);
  const wall = act(state, 'build', 'pizza', [0, 4]);
  ok(wall);
  for (let i = 0; i < 750; i++) {
    town.update(i / 10, state, null, true);
    ok(!town.models[id].employee.away);
  }
  act(state, 'demolish', wall);
  const worker = town.models[id].employee;
  let i = 750;
  while (i < 1400 && !worker.away) town.update(i++ / 10, state, null, true);
  ok(worker.away);
  const t = i / 10 + 3;
  town.update(t, state);
  const bag = worker.root.getObjectByName('Vault pouch');
  ok(bag.visible);
  demolish(state, id);
  town.update(t + 0.05, state);
  equal(worker.root.parent, null);
  equal(town.models[id], undefined);
  ok(!town.scene.getObjectByName('Vault pouch'));
});

test('a long row of staffed stands can share the lanes and guests take turns using the steps', () => {
  const town = buildTown({}),
    state = trafficVillage();
  addStands(state, 16);
  const visited = new Set(),
    lobby = new Set();
  const ids = businesses(state);
  const [x, z] = state.sites.vault.plot;
  for (let i = 0; i < 405 * 10; i++) {
    town.update(i / 10, state, null, true);
    const nearDoor = Object.entries(town.residents).filter(([, { root }]) => {
      const p = root.position;
      return root.visible && p.x > x && p.x < x + 2.12 && Math.abs(p.z - z + 0.209) < 0.26;
    });
    ok(nearDoor.length <= 1, 'two people on the steps');
    for (const [id] of nearDoor) lobby.add(id);
    const lane = [];
    for (const id of ids) {
      const employee = town.models[id].employee;
      if (!employee.away) continue;
      const p = employee.focus().position;
      for (const other of lane) ok(p.distanceTo(other) > 0.64, 'two employees used the same space');
      lane.push(p);
      if (p.y > 0.15 && Math.abs(p.x - x) < 1 && Math.abs(p.z - z - 1.712) < 0.05) visited.add(id);
    }
  }
  equal(visited.size, ids.length);
  equal(lobby.size, population(ids.length));
});

test('a pedestrian delayed by a deposit walks round the corner before starting up the steps', () => {
  const state = trafficVillage();
  const town = buildTown({});
  addStands(state, 2);
  const plan = streets(state);
  const [x, z] = state.sites.vault.plot;
  const entered = new Set();
  for (let frame = 0; frame < 155 * 24; frame++) {
    town.update(frame / 24, state, null, true);
    for (const [id, walker] of Object.entries(town.residents)) {
      const p = walker.root.position;
      if (!walker.root.visible) continue;
      if (walker.onSteps) {
        ok(Math.abs(p.z - z + 0.209) < 0.39 && p.x >= x, id + ' missed the porch');
        entered.add(id);
      } else {
        ok(plan.safe([p.x, p.z], 0.25), id + ' cut through a wall at frame ' + frame);
      }
    }
  }
  equal(entered.size, population(2));
});

function outings(plan) {
  return plan.visits.map((walk) => {
    const groups = [];
    let stops = [];
    let previous = walk.at(-1).line.points.at(-1);
    for (const { line, shop, gesture } of walk) {
      ok(
        line.points[0].every((value, axis) => Math.abs(value - previous[axis]) < 1e-8),
        'a gap in the walking route',
      );
      for (let i = 1; i < line.points.length; i++) {
        ok(plan.clear(line.points[i - 1], line.points[i], 0.274), 'cut through a plot');
      }
      if (shop) {
        ok(!stops.includes(shop), 'doubled back to the same shop');
        equal(gesture, 'look');
        const [x, z] = line.points.at(-1);
        const [a, b] = plan.entrances[shop];
        ok(Math.hypot(x - a, z - b) > 0.85, 'blocked an entrance');
        stops.push(shop);
      } else if (stops.length) {
        groups.push(stops);
        stops = [];
      }
      previous = line.points.at(-1);
    }
    if (stops.length) groups.push(stops);
    return groups;
  });
}

test('walks link one, two or three different shops and leave room for the people working there', () => {
  const state = trafficVillage();
  for (let count = 1; count <= 3; count++) {
    const id = openShop(state);
    const before = outings(streets(state));
    for (const groups of before) {
      const sizes = groups.map((g) => g.length);
      deepEqual([...new Set(sizes)].sort(), [1, 2, 3].slice(0, count));
      if (count === 1) deepEqual(groups, [[id]]);
    }
    hire(state, id);
    deepEqual(outings(streets(state)), before);
  }
});

test('neighbours take different streets between businesses before repeating a stop', () => {
  const state = villageWith();
  const walks = outings(streets(state));
  for (const groups of walks) {
    deepEqual(groups.map((g) => g.length).sort(), [1, 2, 3]);
    equal(new Set(groups.flat()).size, 6);
  }
  equal(new Set(walks.map((groups) => groups.flat().join(','))).size, walks.length);
  equal(new Set(walks.flat(2)).size, 8);
});

test('a blocked Town Hall entrance still allows walks from one business to the next', () => {
  const state = trafficVillage();
  state.sites.vault.plot = [0, 0];
  const blocker = act(state, 'build', 'pizza', [4, 0]);
  for (const p of [
    [7.5, 0.5],
    [7.5, 7.5],
  ])
    ok(act(state, 'build', 'press', p));
  const plan = streets(state);
  const entersHall = walk => walk.some(leg => leg.gesture === 'door');
  ok(!plan.visits.some(entersHall));
  for (const groups of outings(plan)) ok(groups.some((group) => group.length === 3));
  demolish(state, blocker);
  ok(streets(state).visits.every(entersHall));
});

test('long routes cross bin boundaries and keep the first equal-cost turn', () => {
  const state = trafficVillage();
  for (let i = 1; i <= 24; i++)
    ok(act(state, 'build', 'press', [-18.5 + 5 * (i % 8), -18.5 + 5 * Math.floor(i / 8)]));
  const plan = streets(state);
  ok(plan.clear([-16.5, -23], [-16.5, 23], 0.5));
  ok(!plan.clear([-16.5, 23], [-16.5, -23], 0.501));
  ok(!plan.clear([-23, -23], [23, 23]));
  const trip = plan.route([-23, -23], [23, 23], 0.55);
  ok(Math.abs(trip.length - 68.57721997549285) < 1e-8);
  const p = plan.visits[0][1].line.sample(2.75);
  ok(Math.hypot(p.x + 14.208258925845195, p.z + 20.386) < 1e-8);
});
