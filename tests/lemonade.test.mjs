import {
  test, equal, deepEqual, ok, T, act, hire, demolish, newCompany, openShop, advance, buildTown,
} from './town.mjs';
import { streets, layoutKey } from '../src/characters/routes.js';

function handContact({ root, who }, goal, side, expected) {
  const arm = root
    .getObjectByName('Spine')
    .children.find((b) => b.name === 'Shoulder' && Math.sign(b.position.x) === side);
  const wrist = arm.getObjectByName('Wrist');
  const point = wrist.localToWorld(new T.Vector3(0, -0.061 * who.hand, 0));
  const gap = goal.worldToLocal(point).distanceTo(new T.Vector3(...expected));
  ok(gap < 0.007, who.name + ' missed ' + goal.name + ' by ' + gap);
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
  equal(bar.visible, false);
  const layout = layoutKey(state);
  state.coins = 36n;
  hire(state, id);
  equal(layoutKey(state), layout);
  const ledger = structuredClone(state);
  const [glass, liquid, stream] = ['Served glass', 'Lemonade level', 'Juice stream'].map(find);
  const [plunger, handle, cloth, bell] = ['Plunger', 'Press grip', 'Polishing cloth', 'Bell button'].map(find);
  const events = new Set();
  let previous,
    last,
    flow = false,
    pulses = 0,
    buttonUp = true;
  for (let i = 0; i <= 103 * 24; i++) {
    const age = i / 24;
    town.update(84 + age, state);
    const { employee: server, service } = model;
    ok(!service.customer && !service.taste);
    equal(bar.visible, true);
    equal(glass.parent, bar);
    equal(find('Counter drink').parent.visible, false);
    if (previous) ok(previous.distanceTo(glass.position) < 0.177, 'glass teleported');
    previous = glass.visible ? glass.position.clone() : null;
    // Include the vertical step up onto the curb in world units.
    const feet = server.focus().position;
    if (last)
      ok(last.distanceTo(feet) < 0.083, 'server moved ' + last.distanceTo(feet) + ' at ' + age);
    last = feet.clone();
    if (age < 3) {
      if (stream.visible && !flow) pulses++;
      flow = stream.visible;
      if (service.push > 0.96) ok(plunger.position.y < 0.57);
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
  deepEqual([...events], ['carry full', 'display', 'wipe', 'ring', 'restock']);
  equal(pulses, 2);
  deepEqual(state, ledger);
});

test('staffed stands leave ordinary walks, greetings and Town Hall visits alone', () => {
  const state = newCompany(0);
  const id = openShop(state);
  state.coins = 10000n;
  const paths = () =>
    streets(state).visits.map((walk) => walk.map(({ line, gesture, look }) => [line.points, gesture, look]));
  const before = paths();
  const town = buildTown({});
  town.update(0, state);
  const kit = town.residents.kit;
  kit.greet();
  hire(state, id);
  deepEqual(paths(), before);
  equal(kit.hello, 0);
  const [x, z] = state.sites[id].plot;
  let greeted = false,
    entered = false,
    returned = false;
  for (let i = 1; i <= 82 * 12; i++) {
    town.update(i / 12, state);
    if (i < 24 && kit.delay > 0.38) greeted = true;
    if (!kit.root.visible) entered = true;
    if (entered && kit.root.visible) returned = true;
    for (const { root, who } of Object.values(town.residents)) {
      if (!root.visible) continue;
      const p = root.position;
      ok(Math.max(Math.abs(p.x - x), Math.abs(p.z - z)) > 1.5, who.name + ' entered the stand');
    }
  }
  ok(greeted && returned);
  const neighbour = act(state, 'build', 'news', [x + 3, z]);
  ok(neighbour);
  const blocked = paths();
  ok(act(state, 'toggle', id));
  deepEqual(paths(), blocked);
  ok(act(state, 'toggle', id));
  const cash = state.coins;
  advance(state, 27000);
  equal(state.coins - cash, 9n);
  demolish(state, neighbour);
  deepEqual(paths(), before);
});

test('pausing cuts the flow and resuming keeps the half-filled glass', () => {
  const state = newCompany(0);
  const town = buildTown({});
  const id = openShop(state);
  state.coins = 36n;
  act(state, 'hire', id);
  const frame = t => town.update(t, state);
  frame(0);
  frame(0.9);
  const model = town.models[id];
  const find = name => model.root.getObjectByName(name);
  const stream = find('Juice stream');
  const glass = find('Served glass');
  const fill = model.service.fill;
  ok(stream.visible && fill > 0 && fill < 0.5);
  act(state, 'toggle', id);
  frame(1.3);
  frame(5);
  equal(model.service.fill, fill);
  equal(stream.visible, false);
  act(state, 'toggle', id);
  frame(6.6);
  equal(model.service.fill, 1);
  equal(find('Served glass'), glass);
});
