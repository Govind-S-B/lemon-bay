import { test, equal, deepEqual, ok, T, catalog, hire, funded, openShop, buildTown } from './town.mjs';
import { workshop } from './workshop.mjs';
import { people } from '../src/characters/cast.js';
import { newsShift } from '../src/characters/news.js';
import { towerShift } from '../src/characters/tower.js';
import { employeeFor, faces } from '../src/interface/art.js';
import { tower } from '../src/buildings/industry.js';
import { loadingBay } from '../src/buildings/mill.js';
import { news } from '../src/buildings/news.js';

const { Group, Vector3 } = T;

test('every vendor lifts the print, calls out, and leaves that edition in the rack before walking away', () => {
  const shop = new Group();
  shop.scale.setScalar(catalog.news.size / 4);
  shop.position.set(-3.5, 0, 8.5);
  const { update: draw, worker, part } = workshop(news, newsShift, 'news', shop);
  const [paper, feed, pocket] = ['Evening edition', 'Print rollers', 'Display pocket'].map(part);
  const target = pocket.getWorldPosition(new Vector3());

  for (let sequence = 1; sequence <= 12; sequence++) {
    const { face, variant } = employeeFor('news-' + sequence);
    const { root, limbs, who, shift: job, frames, hand, touch } = worker(face, variant, sequence);
    const head = root.getObjectByName('Look');
    const events = new Set();
    const previous = new Vector3();
    for (const { t, service: s } of frames(24, sequence * 1.723, { stock: 0 })) {
      if (s.hold > 0) {
        ok(paper.visible && feed.visible);
        ok(previous.distanceTo(paper.position) < 0.15, face + ' dropped the paper at ' + t);
      }
      previous.copy(paper.position);
      if (s.hold === 1) {
        events.add('lift');
        for (const arm of limbs) {
          const palm = hand(arm);
          const free = arm.s > 0 ? s.shout : 0;
          if (free === 0) {
            touch(palm, paper, [arm.s < 0 ? s.grip : -0.202, -s.low, s.edge]);
          } else if (free === 1) {
            events.add('call');
            touch(palm, head, [0.119 * who.head, 0.033, 0.126 * who.head]);
          }
        }
      }
      if (s.seated === 1) {
        ok(paper.getWorldPosition(new Vector3()).distanceTo(target) < 0.001);
        events.add(paper.visible ? 'rack' : 'release');
      }
    }
    deepEqual([...events], ['lift', 'call', 'rack', 'release']);
    const home = new Vector3(...job.exit[0]);
    for (const t of [0, job.duration]) {
      const step = job.sample(t);
      equal(step.carry, 0);
      ok(home.distanceTo(step) < 0.001);
    }
    root.removeFromParent();
  }

  draw(0, { phase: 0.52, stock: 0.2 });
  equal(feed.visible, false);
  equal(paper.visible, true);
  draw(0, { phase: 0, stock: 1 });
  equal(paper.visible, false);
});

test('tower clerks collect one packet inside, post it, raise the flag and return empty-handed', () => {
  const shop = new Group();
  shop.scale.setScalar(catalog.tower.size / 4);
  const { update, workers, part } = workshop(tower, towerShift, 'tower', shop);
  const [slot, packet] = ['Dispatch box', 'Sealed packet'].map(part);
  const [flag, door] = ['Outgoing mail', 'Sliding oak door'].map(part);
  update(0, { phase: 0 });
  equal(slot.visible, false);

  for (const { root, limbs, shift, frames, hand, touch } of workers()) {
    const events = new Set();
    const home = new Vector3(...shift.exit[0]);
    const start = shift.sample(0);
    const end = shift.sample(shift.duration);
    for (const { x, y, z } of [start, end]) deepEqual([x, y, z], shift.exit[0]);
    ok(Math.abs(end.yaw - start.yaw) < 0.001);
    equal(start.carry + end.carry, 0);
    let previous = home;
    let previousPacket;
    for (const { t, step, service } of frames(30)) {
      equal(slot.visible, true);
      ok(root.position.distanceTo(previous) < 0.05);
      previous = root.position.clone();
      if (previousPacket && packet.position.distanceTo(previousPacket) > 0.1) {
        equal(service.lid + service.door, 0, 'new mail appeared in view');
        ok(previousPacket.y < -0.19 && packet.position.z < -1);
      }
      previousPacket = packet.position.clone();
      if (Math.abs(step.x - 1.049) < 0.15) ok(door.position.x < -0.38, 'shutter crossed the clerk');
      if (step.x < 0.67) events.add('entered');
      if (service.carry > 0.999) {
        for (const arm of limbs) touch(hand(arm), packet, [arm.s * 0.115, 0, -0.067], 0.005);
        if (step.x < 0.67) events.add('collected');
        if (service.check > 0.99) events.add('inspected');
        if (packet.position.z > -0.238) ok(packet.position.y > 0.041, 'packet passed through the rim');
      }
      if (service.lid > 0) ok(shift.finishMotion(t), 'packet can freeze in the slot');
      if (service.lid > 0.99 && packet.position.y < -0.145) events.add('posted');
      if (service.raise > 0.999) {
        equal(service.lid, 0);
        const right = limbs.find(arm => arm.s > 0);
        touch(hand(right), flag, [0.047, 0.019, -0.11], 0.005);
        if (service.flag > 0.998) events.add('raised flag');
      }
    }
    deepEqual([...events], ['entered', 'collected', 'inspected', 'posted', 'raised flag']);
    ok(home.distanceTo(root.position) < 0.001);
  }
  update(0, { phase: 0 });
  equal(slot.visible, false);
});

test('the millers climb every tread, empty the same measure into the hopper and put it back', () => {
  const state = funded({ level: 1, coins: 1000000n });
  const town = buildTown({});
  const ids = faces.map(() => openShop(state, 'factory'));
  town.update(0, state);
  for (const id of ids) {
    equal(town.models[id].root.getObjectByName('Grain feed').visible, false);
    hire(state, id);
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
    equal(wrists.length, 2);
    const boots = [];
    root.traverse((part) => {
      if (part.name === 'Boot') boots.push(part);
    });
    equal(boots.length, 2);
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

  const { bottom, top, floor, steps: count, hopper } = loadingBay;
  const shelf = new Vector3(...loadingBay.shelf);
  const step = point => Math.floor(((point.z - bottom) * count) / (top - bottom));
  for (let i = 1; i <= 30 * 24; i++) {
    town.update(i / 24, state);
    for (const { model, who, wrists, boots, measure, steps, jobs } of mills) {
      const { service } = model;
      if (service.stair != null) {
        // Compare the posed soles to each physical tread.
        const planted = boots.some((boot) => {
          const sole = (z) =>
            model.root.worldToLocal(boot.localToWorld(new Vector3(0, -who.boot * 0.001, z * who.sole)));
          const heel = sole(-0.058),
            toe = sole(0.116);
          const tread = step(heel);
          if (tread < 0 || tread >= count || step(toe) !== tread) return false;
          const height = ((tread + 1) * floor) / count + 0.005;
          if (Math.abs(heel.y - height) > 0.021 || Math.abs(toe.y - height) > 0.021) return false;
          steps.add(tread);
          return true;
        });
        ok(planted, who.name + ' lost footing on the stairs');
      }
      if (service.hold > 0.998) {
        for (const { wrist, handle } of wrists) {
          const hand = wrist.localToWorld(new Vector3(0, -0.061 * who.hand, 0));
          ok(measure.worldToLocal(hand).distanceTo(handle) < 0.006, who.name + ' missed the measure');
        }
      }
      if (service.supply > 0.9) {
        ok(measure.position.distanceTo(shelf) < 0.001);
        jobs.add('fill');
      }
      if (service.tip > 0.9) {
        // A greeting must let the last grain reach the millstone.
        if (!jobs.has('tip')) model.employee.greet(i / 24);
        equal(service.hold, 1);
        ok(Math.abs(measure.position.x - hopper) < 0.001);
        ok(measure.rotation.x > 0.8);
        jobs.add('tip');
      }
      const { tip, discharge, working, flour, fill, hold } = service;
      if (tip > 0 || (discharge >= 0 && discharge < 1.21))
        equal(working, 1);
      if (flour > 0.9 && working > 0.9) {
        ok(model.root.getObjectByName('Ground flour').visible);
        equal(fill, 0);
        jobs.add('grind');
      }
      if (jobs.has('tip') && fill === 0 && hold === 0) {
        ok(measure.position.distanceTo(shelf) < 0.001);
        jobs.add('return');
      }
    }
  }
  for (const { steps, jobs } of mills) {
    equal(steps.size, count);
    deepEqual(jobs, new Set(['fill', 'tip', 'grind', 'return']));
  }
});
