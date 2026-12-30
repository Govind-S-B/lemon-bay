import { test, assert, mapThree } from './fixtures.mjs';
import { act, newCompany, townLot } from '../game/economy.js';
import { employeeFor, faces } from '../game/art.js';

const hooks = mapThree();
const { Vector3 } = await import('three');
const { buildTown } = await import('../game/town.js');
const { people } = await import('../game/actors/cast.js');
const { loadingBay } = await import('../game/objects/mill.js');
hooks.deregister();

test('the millers climb every tread, empty the same measure into the hopper and put it back', () => {
  const state = newCompany(0);
  state.coins = 1000000n;
  const town = buildTown({});
  const ids = faces.map(() => act(state, 'build', 'factory', townLot(state, 'factory')));
  town.update(0, state);
  for (const id of ids) {
    assert.equal(town.models[id].root.getObjectByName('Grain feed').visible, false);
    assert.ok(act(state, 'hire', id));
  }
  town.update(0, state);

  const mills = ids.map((id) => {
    const model = town.models[id];
    const who = people[employeeFor(id).face];
    const { root } = model.employee;
    const wrists = root
      .getObjectByName('Spine')
      .children.filter((p) => p.name === 'Shoulder')
      .map((p) => ({
        wrist: p.getObjectByName('Wrist'),
        handle: new Vector3(Math.sign(p.position.x) * 0.131, 0, 0),
      }));
    assert.equal(wrists.length, 2);
    const boots = [];
    root.traverse((part) => {
      if (part.name === 'Boot') boots.push(part);
    });
    assert.equal(boots.length, 2);
    return {
      model,
      who,
      wrists,
      boots,
      measure: model.root.getObjectByName('Grain measure'),
      steps: new Set(),
      jobs: new Set(),
    };
  });

  for (let i = 1; i <= 30 * 24; i++) {
    town.update(i / 24, state);
    for (const { model, who, wrists, boots, measure, steps, jobs } of mills) {
      const { service } = model;
      if (service.stair != null) {
        // Compare the posed soles to each physical tread.
        const { bottom, top, floor, steps: count } = loadingBay;
        const planted = boots.some((boot) => {
          const sole = (z) =>
            model.root.worldToLocal(boot.localToWorld(new Vector3(0, -who.boot * 0.001, z * who.sole)));
          const step = (point) => Math.floor(((point.z - bottom) * count) / (top - bottom));
          const heel = sole(-0.058),
            toe = sole(0.116);
          const tread = step(heel);
          if (tread < 0 || tread >= count || step(toe) !== tread) return false;
          const height = ((tread + 1) * floor) / count + 0.005;
          if (Math.abs(heel.y - height) > 0.021 || Math.abs(toe.y - height) > 0.021) return false;
          steps.add(tread);
          return true;
        });
        assert.ok(planted, who.name + ' lost footing on the stairs');
      }
      if (service.hold > 0.998) {
        for (const { wrist, handle } of wrists) {
          const hand = wrist.localToWorld(new Vector3(0, -0.061 * who.hand, 0));
          assert.ok(measure.worldToLocal(hand).distanceTo(handle) < 0.006, who.name + ' missed the measure');
        }
      }
      if (service.supply > 0.9) {
        assert.ok(measure.position.distanceTo(new Vector3(...loadingBay.shelf)) < 0.001);
        jobs.add('fill');
      }
      if (service.tip > 0.9) {
        // A greeting must let the last grain reach the millstone.
        if (!jobs.has('tip')) model.employee.greet(i / 24);
        assert.equal(service.hold, 1);
        assert.ok(Math.abs(measure.position.x - loadingBay.hopper) < 0.001);
        assert.ok(measure.rotation.x > 0.8);
        jobs.add('tip');
      }
      if (service.tip > 0 || (service.discharge >= 0 && service.discharge < 1.21))
        assert.equal(service.working, 1);
      if (service.flour > 0.9 && service.working > 0.9) {
        assert.ok(model.root.getObjectByName('Ground flour').visible);
        assert.equal(service.fill, 0);
        jobs.add('grind');
      }
      if (jobs.has('tip') && service.fill === 0 && service.hold === 0) {
        assert.ok(measure.position.distanceTo(new Vector3(...loadingBay.shelf)) < 0.001);
        jobs.add('return');
      }
    }
  }
  for (const { steps, jobs } of mills) {
    assert.equal(steps.size, loadingBay.steps);
    assert.deepEqual(jobs, new Set(['fill', 'tip', 'grind', 'return']));
  }
});
