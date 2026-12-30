import { test, assert, mapThree } from './fixtures.mjs';
import { act, newCompany, townLot, advance } from '../game/economy.js';
import { streets, layoutKey } from '../game/routes.js';

const hooks = mapThree();
const { Vector3 } = await import('three');
const { buildTown } = await import('../game/town.js');
hooks.deregister();

function handContact(actor, goal, side, expected) {
  const arm = actor.root
    .getObjectByName('Spine')
    .children.find((b) => b.name === 'Shoulder' && Math.sign(b.position.x) === side);
  const wrist = arm.getObjectByName('Wrist');
  const point = wrist.localToWorld(new Vector3(0, -0.061 * actor.who.hand, 0));
  const gap = goal.worldToLocal(point).distanceTo(new Vector3(...expected));
  assert.ok(gap < 0.007, actor.who.name + ' missed ' + goal.name + ' by ' + gap);
}

test('the server works the press, serves, cleans and restocks independently of the villagers', () => {
  const town = buildTown({});
  const state = newCompany(0);
  state.sites.vault.plot = [-12, -12];
  const id = act(state, 'build', 'press', [-17.5, -11.5]);
  town.update(0, state);
  const model = town.models[id];
  const find = (name) => model.root.getObjectByName(name);
  const bar = find('Hand press');
  assert.equal(bar.visible, false);
  const layout = layoutKey(state);
  state.coins = 36n;
  assert.ok(act(state, 'hire', id));
  assert.equal(layoutKey(state), layout);
  const ledger = structuredClone(state);
  const glass = find('Served glass');
  const liquid = find('Lemonade level');
  const stream = find('Juice stream');
  const plunger = find('Plunger');
  const handle = find('Press grip');
  const cloth = find('Polishing cloth');
  const bell = find('Bell button');
  const events = new Set();
  let previous,
    last,
    flow = false,
    pulses = 0,
    buttonUp = true;
  for (let i = 0; i <= 103 * 24; i++) {
    const age = i / 24;
    town.update(84 + age, state);
    const { employee, service } = model;
    const server = employee;
    assert.ok(!service.customer && !service.taste);
    assert.equal(bar.visible, true);
    assert.equal(glass.parent, bar);
    assert.equal(find('Counter drink').parent.visible, false);
    if (previous) assert.ok(previous.distanceTo(glass.position) < 0.177, 'glass teleported');
    previous = glass.visible ? glass.position.clone() : null;
    // Include the vertical step up onto the curb in world units.
    const feet = employee.focus().position;
    if (last)
      assert.ok(last.distanceTo(feet) < 0.083, 'server moved ' + last.distanceTo(feet) + ' at ' + age);
    last = feet.clone();
    if (age < 3) {
      if (stream.visible && !flow) pulses++;
      flow = stream.visible;
      if (service.push > 0.96) assert.ok(plunger.position.y < 0.57);
    }
    if (service.handle > 0.999) handContact(server, handle, -1, [0, 0, 0]);
    if (service.carry > 0.999) {
      for (const side of [-1, 1]) handContact(server, glass, side, [side * 0.127, 0.091, -0.041]);
      if (service.fill > 0.99 && liquid.scale.y > 0.99) events.add('carry full');
      if (service.fill < 0.01 && liquid.scale.y < 0.16) events.add('restock');
    }
    if (glass.visible && service.fill === 1 && !service.carry && glass.position.x > 1) events.add('display');
    if (service.wipe > 0.999) {
      handContact(server, cloth, 1, [0, 0.032, 0]);
      events.add('wipe');
    }
    if (service.bell > 0.999) {
      handContact(server, bell, -1, [0, 0.035, 0]);
      if (buttonUp && service.ring > 0.9) events.add('ring');
      buttonUp = service.ring < 0.9;
    }
  }
  assert.deepEqual([...events], ['carry full', 'display', 'wipe', 'ring', 'restock']);
  assert.equal(pulses, 2);
  assert.deepEqual(state, ledger);
});

test('staffed stands leave ordinary walks, greetings and Town Hall visits alone', () => {
  const state = newCompany(0);
  const id = act(state, 'build', 'press', townLot(state, 'press'));
  state.coins = 10000n;
  const paths = () =>
    streets(state).visits.map((walk) => walk.map(({ line, gesture, look }) => [line.points, gesture, look]));
  const before = paths();
  const town = buildTown({});
  town.update(0, state);
  const kit = town.residents.kit;
  kit.greet();
  assert.ok(act(state, 'hire', id));
  assert.deepEqual(paths(), before);
  assert.equal(kit.hello, 0);
  const [x, z] = state.sites[id].plot;
  let greeted = false,
    entered = false,
    returned = false;
  for (let i = 1; i <= 82 * 12; i++) {
    town.update(i / 12, state);
    if (i < 24 && kit.delay > 0.38) greeted = true;
    if (!kit.root.visible) entered = true;
    if (entered && kit.root.visible) returned = true;
    for (const actor of Object.values(town.residents)) {
      if (!actor.root.visible) continue;
      const p = actor.root.position;
      assert.ok(Math.max(Math.abs(p.x - x), Math.abs(p.z - z)) > 1.5, actor.who.name + ' entered the stand');
    }
  }
  assert.ok(greeted && returned);
  const neighbour = act(state, 'build', 'news', [x + 3, z]);
  assert.ok(neighbour);
  const blocked = paths();
  assert.ok(act(state, 'toggle', id));
  assert.deepEqual(paths(), blocked);
  assert.ok(act(state, 'toggle', id));
  const cash = state.coins;
  advance(state, 27000);
  assert.equal(state.coins - cash, 9n);
  assert.ok(act(state, 'demolish', neighbour));
  assert.deepEqual(paths(), before);
});

test('pausing cuts the flow and resuming keeps the half-filled glass', () => {
  const state = newCompany(0);
  const town = buildTown({});
  const id = act(state, 'build', 'press', townLot(state, 'press'));
  state.coins = 36n;
  act(state, 'hire', id);
  town.update(0, state);
  town.update(0.9, state);
  const model = town.models[id];
  const stream = model.root.getObjectByName('Juice stream');
  const glass = model.root.getObjectByName('Served glass');
  const fill = model.service.fill;
  assert.ok(stream.visible && fill > 0 && fill < 0.5);
  act(state, 'toggle', id);
  town.update(1.3, state);
  town.update(5, state);
  assert.equal(model.service.fill, fill);
  assert.equal(stream.visible, false);
  act(state, 'toggle', id);
  town.update(6.6, state);
  assert.equal(model.service.fill, 1);
  assert.equal(model.root.getObjectByName('Served glass'), glass);
});
