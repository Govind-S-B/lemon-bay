import { test, assert, mapThree } from './fixtures.mjs';
import { catalog } from '../game/economy.js';

const hooks = mapThree();
const { Group, MeshBasicMaterial, Vector3 } = await import('three');
const { tower } = await import('../game/objects/industry.js');
const { batch } = await import('../game/objects/kit.js');
const { person } = await import('../game/objects/person.js');
const { uniform } = await import('../game/actors/uniform.js');
const { groundContact } = await import('../game/actors/feet.js');
const { performanceFor } = await import('../game/actors/movement.js');
const { employeeScale } = await import('../game/actors/work.js');
const { towerShift } = await import('../game/actors/tower.js');
hooks.deregister();

test('tower clerks collect one packet inside, post it, raise the flag and return empty-handed', () => {
  const shop = new Group();
  const material = new MeshBasicMaterial();
  shop.scale.setScalar(catalog.tower.size / 4);
  const update = tower(shop);
  batch(shop, material);
  const slot = shop.getObjectByName('Dispatch box');
  const packet = shop.getObjectByName('Sealed packet');
  const flag = shop.getObjectByName('Outgoing mail');
  const door = shop.getObjectByName('Sliding oak door');
  update(0, { phase: 0 });
  assert.equal(slot.visible, false);

  for (const [variant, face] of ['press', 'mine', 'drill', 'works'].entries()) {
    const { root, limbs, who } = person(shop, face, material, uniform('tower', variant));
    groundContact(root, who, limbs);
    const pose = performanceFor(who, root.getObjectByProperty('isSkinnedMesh', true), limbs);
    const scale = (who.scale * employeeScale) / shop.scale.x;
    root.scale.setScalar(scale);
    const shift = towerShift({ root, shop, who, limbs, scale });
    const hand = new Vector3();
    function touches(arm, object, point) {
      const palm = arm.wrist.localToWorld(hand.set(0, -arm.hand, 0));
      const gap = object.worldToLocal(palm).distanceTo(point);
      assert.ok(gap < 0.005, face + ' missed ' + object.name + ' by ' + gap);
    }
    const events = new Set();
    const home = new Vector3(...shift.exit[0]);
    const start = shift.sample(0);
    const end = shift.sample(shift.duration);
    assert.deepEqual([start.x, start.y, start.z], shift.exit[0]);
    assert.deepEqual([end.x, end.y, end.z], shift.exit[0]);
    assert.ok(Math.abs(end.yaw - start.yaw) < 0.001);
    assert.equal(start.carry + end.carry, 0);
    let previous = home;
    let previousPacket;
    for (let i = 0; i < shift.duration * 30; i++) {
      const t = i / 30;
      const step = shift.sample(t);
      const { service } = step;
      root.position.set(step.x, step.y, step.z);
      root.rotation.y = step.yaw;
      pose(t, step);
      update(t, { service, phase: 0 });
      shift.update(service);
      assert.equal(slot.visible, true);
      assert.ok(root.position.distanceTo(previous) < 0.05);
      previous = root.position.clone();
      if (previousPacket && packet.position.distanceTo(previousPacket) > 0.1) {
        assert.equal(service.lid + service.door, 0, 'new mail appeared in view');
        assert.ok(previousPacket.y < -0.19 && packet.position.z < -1);
      }
      previousPacket = packet.position.clone();
      if (Math.abs(step.x - 1.049) < 0.15) assert.ok(door.position.x < -0.38, 'shutter crossed the clerk');
      if (step.x < 0.67) events.add('entered');
      if (service.carry > 0.999) {
        for (const arm of limbs) touches(arm, packet, new Vector3(arm.s * 0.115, 0, -0.067));
        if (step.x < 0.67) events.add('collected');
        if (service.check > 0.99) events.add('inspected');
        if (packet.position.z > -0.238) assert.ok(packet.position.y > 0.041, 'packet passed through the rim');
      }
      if (service.lid > 0) assert.ok(shift.finishMotion(t), 'packet can freeze in the slot');
      if (service.lid > 0.99 && packet.position.y < -0.145) events.add('posted');
      if (service.raise > 0.999) {
        assert.equal(service.lid, 0);
        touches(
          limbs.find((arm) => arm.s > 0),
          flag,
          new Vector3(0.047, 0.019, -0.11),
        );
        if (service.flag > 0.998) events.add('raised flag');
      }
    }
    assert.deepEqual([...events], ['entered', 'collected', 'inspected', 'posted', 'raised flag']);
    assert.ok(home.distanceTo(root.position) < 0.001);
    root.removeFromParent();
  }
  update(0, { phase: 0 });
  assert.equal(slot.visible, false);
});
