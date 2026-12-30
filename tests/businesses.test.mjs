import { test, assert, mapThree } from './fixtures.mjs';
import { act, businesses, catalog, newCompany, shops, tillFull, townLot } from '../game/economy.js';
import { panelMarkup } from '../game/panels.js';
import { employeeFor } from '../game/art.js';
import { showcase } from '../atelier/showcase.js';

const hooks = mapThree();
const { Raycaster, Vector3 } = await import('three');
const { buildTown, designs } = await import('../game/town.js');
const { village } = await import('../atelier/workshops.js');
const { roofAnchor, roofHeight } = await import('../game/sight.js');
hooks.deregister();

const down = (x, z) => new Raycaster(new Vector3(x, 12, z), new Vector3(0, -1, 0));
// Use the same sight line as the game. A vertical ray hits the awning
// through which the player looks diagonally at a serving employee.
const fromCamera = (position) => {
  const direction = new Vector3(-0.468, -0.75, -0.468).normalize();
  const face = position.clone().add(new Vector3(0, 0.726, 0));
  return new Raycaster(face.addScaledVector(direction, -10), direction);
};
const skin = (root) => root.children.find((c) => c.isSkinnedMesh);

test('the starting village has three visitors who each go into Town Hall and come back out', () => {
  const town = buildTown({});
  const state = newCompany(0);
  const visited = new Set(),
    inside = new Set(),
    returned = new Set();
  for (let i = 0; i <= 480; i++) {
    town.update(i / 10, state, null, true);
    for (const [id, { root }] of Object.entries(town.residents)) {
      if (root.visible) {
        visited.add(id);
        if (inside.has(id)) returned.add(id);
      } else if (visited.has(id)) inside.add(id);
    }
  }
  assert.deepEqual([...visited].sort(), ['june', 'kit', 'moss']);
  assert.deepEqual(visited, returned);
  assert.deepEqual(Object.keys(town.models), ['vault']);
  assert.equal(town.lot.visible, true);
  assert.doesNotMatch(panelMarkup(state, 'crew'), /visit-employee|class="employee /);
});

test('all seven working designs use the village kit, have a pickable roof and a stable marker anchor', () => {
  assert.equal(designs.press, village.press);
  assert.equal(designs.vault, village.vault);
  assert.equal(designs.factory, village.mine);
  const town = buildTown({});
  const { state } = showcase('full');
  town.update(0, state);
  town.scene.updateMatrixWorld(true);
  assert.equal(town.lot.visible, false);
  assert.deepEqual([...new Set(businesses(state).map((id) => state.sites[id].kind))], shops);
  for (const [id, { root, employee }] of Object.entries(town.models)) {
    const site = state.sites[id];
    assert.equal(tillFull(site), id !== 'vault');
    assert.equal(employee, undefined);
    assert.equal(town.hit(down(...site.plot)), id);
    const { top, offset } = roofAnchor(root);
    assert.ok(top > 0 && top <= roofHeight(root), id);
    assert.ok(Math.abs(offset) < catalog[site.kind].size / 2, id);
    assert.deepEqual(roofAnchor(town.templates[site.kind].root), { top, offset });
  }
  const roster = panelMarkup(state, 'crew');
  assert.doesNotMatch(roster, /visit-employee|sprite person/);
  assert.equal(roster.match(/data-do="hire"/g).length, 8);
});

test('all seven trades have assigned uniforms and move their own tools without changing the ledger', () => {
  const town = buildTown({});
  const { state } = showcase('crew');
  const snapshot = structuredClone(state);
  const ids = businesses(state);
  const roster = panelMarkup(state, 'crew');
  assert.equal(roster.match(/data-do="visit-employee"/g).length, ids.length);
  assert.doesNotMatch(roster, /data-do="hire"/);
  town.update(0, state);
  const samples = ids.map((id) => {
    const { root, employee } = town.models[id];
    const worker = employee.root;
    assert.equal(worker.name, employeeFor(id).name);
    assert.ok(roster.includes('Visit ' + worker.name + ' at ' + state.sites[id].name));
    assert.equal(worker.parent, root);
    assert.equal(employee.focus().home, root);
    assert.equal(employee.who.role, state.sites[id].kind);
    assert.equal(employee.portrait, employeeFor(id).portrait);
    assert.ok(roster.includes('data-employee="' + id + '"'));
    if (employee.who.role === 'press') assert.ok(root.getObjectByName('Hand press').visible);
    return { id, employee, last: worker.position.clone(), distance: 0, poses: new Set() };
  });
  // Each trade's interaction and hand contacts have separate tests.
  // Here we exercise them all together using real instantiated shops.
  for (let i = 1; i <= 18 * 24; i++) {
    town.update(i / 24, state);
    for (const s of samples) {
      const p = s.employee.root.position;
      assert.ok(Math.abs(p.x) < 2.01 && Math.abs(p.z) < 2.01, s.id);
      const step = p.distanceTo(s.last);
      assert.ok(step < 0.14, s.id + ' jumped ' + step);
      s.distance += step;
      s.last.copy(p);
      const service = town.models[s.id].service;
      assert.ok(service && service.working === 1, s.id);
      s.poses.add(
        Object.values(service)
          .filter((v) => typeof v === 'number')
          .join('/'),
      );
    }
  }
  for (const s of samples) {
    assert.ok(s.distance > 0.65, s.id + ' covered ' + s.distance);
    assert.ok(s.poses.size > 30, s.id + ' poses: ' + s.poses.size);
    assert.deepEqual(s.employee.focus().position, s.employee.root.getWorldPosition(new Vector3()));
  }
  assert.deepEqual(state, snapshot);
});

test('duplicate stands share the building and give each employee an independent look, shift and pause', () => {
  const town = buildTown({});
  const s = newCompany(0);
  s.coins = 1000n;
  const ids = Array.from({ length: 5 }, () => act(s, 'build', 'press', townLot(s, 'press')));
  const a = ids[0],
    b = ids[4];
  for (const id of [a, b]) assert.ok(act(s, 'hire', id));
  town.update(0, s);
  const first = town.models[a],
    other = town.models[b];
  const worker = first.employee.root,
    peer = other.employee.root;
  assert.ok(skin(worker).geometry !== skin(peer).geometry);
  assert.notEqual(first.employee.portrait, other.employee.portrait);
  assert.ok(first.parts.some(([mesh]) => other.parts.some(([part]) => part.geometry === mesh.geometry)));
  assert.notEqual(skin(worker).skeleton, skin(peer).skeleton);
  assert.notEqual(worker.getObjectByName('Look'), peer.getObjectByName('Look'));
  assert.notDeepEqual(worker.position, peer.position);
  assert.ok(act(s, 'toggle', a));
  town.update(0.5, s);
  const stopped = worker.position.clone();
  town.update(3, s);
  assert.deepEqual(worker.position, stopped);
  assert.equal(first.root.getObjectByName('Juice stream').visible, false);
  assert.ok(act(s, 'toggle', a));
  town.update(4, s);
  town.scene.updateMatrixWorld(true);
  const { position } = first.employee.focus();
  assert.equal(town.personAt(fromCamera(position)), 'crew/' + a);
  town.update(4, s, { id: a, kind: 'press', plot: [-18.5, -18.5] });
  assert.ok(first.blocked);
  assert.equal(other.employee.focus().visible, false);
  assert.equal(town.personAt(fromCamera(position)), undefined);
  const oldPlot = s.sites[a].plot;
  assert.ok(act(s, 'place', a, [10.5, 10.5]));
  town.update(4, s);
  town.scene.updateMatrixWorld(true);
  assert.equal(first.blocked, false);
  assert.equal(first.employee.root, worker);
  assert.equal(town.hit(down(...oldPlot)), undefined);
  assert.equal(town.hit(down(10.5, 10.5)), a);
  const moved = first.employee.focus().position;
  assert.equal(town.personAt(fromCamera(moved)), 'crew/' + a);
  assert.ok(act(s, 'demolish', a));
  town.update(4.1, s);
  assert.equal(worker.parent, null);
  assert.equal(first.root.parent, null);
  assert.equal(town.hit(down(10.5, 10.5)), undefined);
  assert.equal(town.personAt(fromCamera(moved)), undefined);
  assert.equal(town.models[b].employee.root, peer);
  assert.doesNotMatch(panelMarkup(s, 'crew'), /Visit Pip/);
});

test('greetings interrupt real shifts without a sudden half-turn or a change of workplace', () => {
  const { state } = showcase('crew');
  const town = buildTown({});
  const ids = businesses(state);
  town.update(0, state);
  const last = {},
    acknowledged = new Set();
  for (let i = 0; i < 18 * 30; i++) {
    const t = i / 30;
    if (i % 83 === 12) for (const id of ids) town.models[id].employee.greet(t);
    town.update(t, state);
    for (const id of ids) {
      const { employee, service } = town.models[id];
      const bearing = employee.root.rotation.y;
      const d = bearing - (last[id] ?? bearing);
      assert.ok(Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < 0.42, id + ' turned ' + d + ' at ' + t);
      if (i % 83 === 42 && !service.working) acknowledged.add(id);
      last[id] = bearing;
    }
  }
  assert.deepEqual(acknowledged, new Set(ids));
});
