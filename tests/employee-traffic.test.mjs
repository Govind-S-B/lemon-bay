import { test, assert, mapThree } from './fixtures.mjs';
import { act, businesses, newCompany, townLot, shops, advance } from '../game/economy.js';
import { looks as wardrobeSize } from '../game/actors/appearance.js';
import { employeeFor } from '../game/art.js';
import { villageWith } from './villages.mjs';
import { streets } from '../game/routes.js';
import { population, locals } from '../game/actors/neighbours.js';

const hooks = mapThree();
const { Raycaster, Vector3 } = await import('three');
const { buildTown } = await import('../game/town.js');
const { duty } = await import('../game/actors/duty.js');
const { uniform } = await import('../game/actors/uniform.js');
hooks.deregister();

test('a growing village adds neighbours gradually and retires the extra routes when shops close', () => {
  assert.deepEqual([0, 1, 2, 3, 8, 16, 100].map(population), [3, 3, 4, 5, 7, 9, 9]);
  assert.equal(locals.length, population(100));
  const town = buildTown({}),
    state = newCompany(0);
  state.coins = 1000000n;
  town.update(0, state);
  assert.equal(town.residents.fern, undefined);
  for (let n = 0; n < 16; n++) assert.ok(act(state, 'build', 'press', townLot(state, 'press')));
  town.update(1, state);
  assert.equal(streets(state).visits.length, 9);
  town.scene.updateMatrixWorld(true);
  for (const id of locals.slice(3)) {
    const { root } = town.residents[id];
    assert.equal(root.name.toLowerCase(), id);
    assert.ok(root.visible && town.residents[id].onRoute);
    const eye = root.position.clone();
    eye.y += 5;
    const hit = town.personAt(new Raycaster(eye, new Vector3(0, -1, 0)));
    assert.equal(hit, id);
  }
  for (const id of businesses(state).slice(1)) act(state, 'demolish', id);
  town.update(2, state);
  for (const id of locals.slice(3))
    assert.ok(!town.residents[id].root.visible && !town.residents[id].onRoute);
  assert.equal(streets(state).visits.length, 3);
});

test('a hire retains a trade and a seeded look and has a different start from either neighbour', () => {
  const job = { duration: 12, sample: (t) => ({ x: t, walk: 1, yaw: 0 }) };
  const phase = (sequence) => duty({ kind: 'pizza', sequence }, job).sample(0, true, {}).x;
  for (let i = 1; i <= 80; i++) {
    assert.equal(phase(i), phase(i));
    const diff = Math.abs(phase(i) - phase(i + 1));
    assert.ok(Math.min(diff, 12 - diff) > 2.6);
  }
  for (const kind of shops) {
    const looks = new Set();
    for (let i = 1; i <= wardrobeSize; i++) {
      const { variant, portrait } = employeeFor(kind + '-' + i);
      const who = uniform(kind, variant);
      assert.equal(who.role, kind);
      assert.equal(portrait, kind + '-' + variant);
      looks.add([who.style, who.skin, who.hair, who.scarf].join());
    }
    assert.equal(looks.size, wardrobeSize);
  }
  const state = villageWith([
    ['press', -15.5, -6.5],
    ['press', -11.5, -10.5],
    ['press', -7.5, -14.5],
  ], { vault: [-16, -16], sample: 0.12 });
  const town = buildTown({});
  for (const walk of streets(state).visits)
    assert.ok(walk.every((leg) => leg.gesture !== 'drink' && !leg.order));
  town.update(0, state);
  const stations = businesses(state).map((id) => town.models[id]);
  assert.equal(new Set(stations.map((m) => m.employee.root.position.toArray().join())).size, 3);
  const skin = (root) => root.children.find((o) => o.isSkinnedMesh);
  state.nextId = wardrobeSize + 1;
  const id = act(state, 'build', 'press', [10.5, 10.5]);
  act(state, 'hire', id);
  town.update(0.5, state);
  const first = skin(stations[0].employee.root),
    repeat = skin(town.models[id].employee.root);
  assert.ok(first.geometry === repeat.geometry && first.skeleton !== repeat.skeleton);
  const before = stations[0].employee.root;
  act(state, 'invest', 'press-1', 1);
  town.update(0.6, state);
  assert.ok(stations[0].employee.root === before);
  assert.equal(town.models[id].employee.who.name, employeeFor(id).name);
  let releases = 0;
  first.geometry.addEventListener('dispose', () => releases++);
  assert.ok(act(state, 'demolish', 'press-1'));
  town.update(0.7, state);
  assert.equal(releases, 0);
  assert.ok(act(state, 'demolish', id));
  town.update(0.8, state);
  assert.equal(releases, 1);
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
      if (visit.last) assert.ok(p.distanceTo(visit.last) < 0.18, id + ' jumped at ' + t);
      visit.last = p.clone();
      if (employee.away) {
        away++;
        employee.update(t, town.models.vault.root.getObjectByName('Treasury'));
        const bag = employee.root.getObjectByName('Vault pouch');
        if (bag?.visible) visit.carry = true;
        if (inside(p, plots.vault)) {
          assert.ok(visit.carry);
          if (bag?.visible && bag.position.y > 0.31) {
            visit.offered = true;
            // Track the actual pouch contents above the till. All three
            // must leave the bag before the employee turns back.
            const coins = bag.parent.children.filter((c) => c.name === 'Deposit coin');
            assert.equal(coins.length, 3);
            visit.tipped ??= new Set();
            for (const coin of coins)
              if (coin.visible && coin.getWorldPosition(new Vector3()).y > 1.03) visit.tipped.add(coin);
          }
          if (visit.offered && !bag?.visible) visit.leftBag = true;
        }
        for (const other of ids)
          if (other !== id) assert.ok(!inside(p, plots[other], 0.27), id + ' crossed ' + other);
        for (const other of walkers)
          assert.ok(p.distanceTo(other) > 0.435, id + ' overlapped a walker at ' + t);
        walkers.push(p);
      } else if (visit.away) {
        assert.ok(visit.leftBag && inside(p, plots[id]), id);
        assert.equal(visit.tipped?.size, 3, id);
        visit.tipped.clear();
        visit.visits++;
        visit.carry = visit.offered = visit.leftBag = false;
      }
      visit.away = employee.away;
    }
    assert.ok(away <= 2);
  }
  for (const { id, visits } of workers) assert.ok(visits >= 1, id + ' did not bank a batch');
  assert.deepEqual(state, saved);
});

test('a paused worker finishes the return journey and a new plot elsewhere cannot cancel it', () => {
  const state = newCompany(0),
    town = buildTown({});
  state.coins = 100000n;
  state.sites.vault.plot = [-12, -12];
  const id = act(state, 'build', 'press', [-17.5, -11.5]);
  act(state, 'hire', id);
  for (let i = 0; i <= 26 * 12; i++) town.update(i / 12, state, null, true);
  const { employee } = town.models[id];
  assert.ok(employee.away);
  const start = employee.focus().position.clone();
  assert.ok(act(state, 'build', 'news', [9.5, 9.5]));
  town.update(26.05, state, null, true);
  assert.ok(employee.away && employee.focus().position.distanceTo(start) < 0.09);
  act(state, 'toggle', id);
  const cash = state.coins;
  for (let i = 1; i < 50 * 12; i++) town.update(26 + i / 12, state, null, true);
  assert.ok(!employee.away);
  assert.ok(employee.focus().position.distanceTo(new Vector3(-17.5, 0, -11.5)) < 1);
  advance(state, 60000);
  assert.equal(state.coins, cash);
  assert.equal(state.sites[id].till, 5n);
});

test('a closed window blocks a run, reopening restores it and demolition removes a travelling employee', () => {
  const town = buildTown({}),
    state = newCompany(0);
  state.coins = 10000n;
  state.sites.vault.plot = [0, 0];
  const id = act(state, 'build', 'press', [-5.5, 0.5]);
  assert.ok(id && act(state, 'hire', id));
  const wall = act(state, 'build', 'pizza', [0, 4]);
  assert.ok(wall);
  for (let i = 0; i < 750; i++) {
    town.update(i / 10, state, null, true);
    assert.ok(!town.models[id].employee.away);
  }
  act(state, 'demolish', wall);
  const worker = town.models[id].employee;
  let i = 750;
  while (i < 1400 && !worker.away) town.update(i++ / 10, state, null, true);
  assert.ok(worker.away);
  const t = i / 10 + 3;
  town.update(t, state);
  const bag = worker.root.getObjectByName('Vault pouch');
  assert.ok(bag.visible);
  assert.ok(act(state, 'demolish', id));
  town.update(t + 0.05, state);
  assert.equal(worker.root.parent, null);
  assert.equal(town.models[id], undefined);
  assert.ok(!town.scene.getObjectByName('Vault pouch'));
});

test('a long row of staffed stands can share the lanes and guests take turns using the steps', () => {
  const town = buildTown({}),
    state = newCompany(0);
  state.coins = 1000000n;
  for (let i = 0; i < 16; i++) {
    const id = act(state, 'build', 'press', townLot(state, 'press'));
    assert.ok(id && act(state, 'hire', id));
  }
  const visited = new Set(),
    lobby = new Set();
  const ids = businesses(state);
  const [x, z] = state.sites.vault.plot;
  for (let i = 0; i < 405 * 10; i++) {
    town.update(i / 10, state, null, true);
    const nearDoor = Object.entries(town.residents).filter(
      ([, a]) =>
        a.root.visible &&
        a.root.position.x > x &&
        a.root.position.x < x + 2.12 &&
        Math.abs(a.root.position.z - z + 0.209) < 0.26,
    );
    assert.ok(nearDoor.length <= 1, 'two people on the steps');
    for (const [id] of nearDoor) lobby.add(id);
    const lane = [];
    for (const id of ids) {
      const employee = town.models[id].employee;
      if (!employee.away) continue;
      const p = employee.focus().position;
      for (const other of lane) assert.ok(p.distanceTo(other) > 0.64, 'two employees used the same space');
      lane.push(p);
      if (p.y > 0.15 && Math.abs(p.x - x) < 1 && Math.abs(p.z - z - 1.712) < 0.05) visited.add(id);
    }
  }
  assert.equal(visited.size, ids.length);
  assert.equal(lobby.size, population(ids.length));
});

test('a pedestrian delayed by a deposit walks round the corner before starting up the steps', () => {
  const state = newCompany(0);
  const town = buildTown({});
  state.coins = 1000000n;
  for (let i = 0; i < 2; i++) {
    const id = act(state, 'build', 'press', townLot(state, 'press'));
    act(state, 'hire', id);
  }
  const plan = streets(state);
  const [x, z] = state.sites.vault.plot;
  const entered = new Set();
  for (let frame = 0; frame < 155 * 24; frame++) {
    town.update(frame / 24, state, null, true);
    for (const [id, walker] of Object.entries(town.residents)) {
      const p = walker.root.position;
      if (!walker.root.visible) continue;
      if (walker.onSteps) {
        assert.ok(Math.abs(p.z - z + 0.209) < 0.39 && p.x >= x, id + ' missed the porch');
        entered.add(id);
      } else {
        assert.ok(plan.safe([p.x, p.z], 0.25), id + ' cut through a wall at frame ' + frame);
      }
    }
  }
  assert.equal(entered.size, population(2));
});
