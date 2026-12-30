import { test, assert } from './fixtures.mjs';
import { act, newCompany, townLot } from '../game/economy.js';
import { streets } from '../game/routes.js';
import { showcase } from '../atelier/showcase.js';

function outings(plan) {
  return plan.visits.map((walk) => {
    const groups = [];
    let stops = [];
    let previous = walk.at(-1).line.points.at(-1);
    for (const { line, shop, gesture } of walk) {
      assert.ok(
        line.points[0].every((value, axis) => Math.abs(value - previous[axis]) < 1e-8),
        'a gap in the walking route',
      );
      for (let i = 1; i < line.points.length; i++) {
        assert.ok(plan.clear(line.points[i - 1], line.points[i], 0.274), 'cut through a plot');
      }
      if (shop) {
        assert.ok(!stops.includes(shop), 'doubled back to the same shop');
        assert.equal(gesture, 'look');
        const [x, z] = line.points.at(-1);
        const [a, b] = plan.entrances[shop];
        assert.ok(Math.hypot(x - a, z - b) > 0.85, 'blocked an entrance');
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
  const state = newCompany(0);
  state.coins = 1000000n;
  for (let count = 1; count <= 3; count++) {
    const id = act(state, 'build', 'press', townLot(state, 'press'));
    const before = outings(streets(state));
    for (const groups of before) {
      const sizes = groups.map((g) => g.length);
      assert.deepEqual([...new Set(sizes)].sort(), [1, 2, 3].slice(0, count));
      if (count === 1) assert.deepEqual(groups, [[id]]);
    }
    assert.ok(act(state, 'hire', id));
    assert.deepEqual(outings(streets(state)), before);
  }
});

test('neighbours take different streets between businesses before repeating a stop', () => {
  const { state } = showcase('crew');
  const walks = outings(streets(state));
  for (const groups of walks) {
    assert.deepEqual(groups.map((g) => g.length).sort(), [1, 2, 3]);
    assert.equal(new Set(groups.flat()).size, 6);
  }
  assert.equal(new Set(walks.map((groups) => groups.flat().join(','))).size, walks.length);
  assert.equal(new Set(walks.flat(2)).size, 8);
});

test('a blocked Town Hall entrance still allows walks from one business to the next', () => {
  const state = newCompany(0);
  state.coins = 1000000n;
  state.sites.vault.plot = [0, 0];
  const blocker = act(state, 'build', 'pizza', [4, 0]);
  for (const p of [
    [7.5, 0.5],
    [7.5, 7.5],
  ])
    assert.ok(act(state, 'build', 'press', p));
  const plan = streets(state);
  assert.ok(plan.visits.every((walk) => !walk.some((leg) => leg.gesture === 'door')));
  for (const groups of outings(plan)) assert.ok(groups.some((group) => group.length === 3));
  assert.ok(act(state, 'demolish', blocker));
  assert.ok(streets(state).visits.every((walk) => walk.some((leg) => leg.gesture === 'door')));
});
