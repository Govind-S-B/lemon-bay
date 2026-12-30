import { test, assert, mapThree } from './fixtures.mjs';

const hooks = mapThree();
const { Group, MeshBasicMaterial, Vector3 } = await import('three');
const { coffee } = await import('../game/objects/cafes.js');
const { batch } = await import('../game/objects/kit.js');
const { person } = await import('../game/objects/person.js');
const { uniform } = await import('../game/actors/uniform.js');
const { groundContact } = await import('../game/actors/feet.js');
const { coffeeShift } = await import('../game/actors/coffee.js');
const { performanceFor } = await import('../game/actors/movement.js');
const { employeeScale } = await import('../game/actors/work.js');
hooks.deregister();

test('every barista docks the same pot, reaches the steam valve and pours into the terrace cup', () => {
  const material = new MeshBasicMaterial();
  const shop = new Group();
  const serve = coffee(shop);
  batch(shop, material);
  const valve = shop.getObjectByName('Steam valve');
  const pot = shop.getObjectByName('Enamel milk pot');
  const tray = shop.getObjectByName('Milk tray');
  const stream = shop.getObjectByName('Pouring milk');
  const heart = shop.getObjectByName('Milk heart');
  const takeaway = shop.getObjectByName('Coffee to go');
  for (const [variant, face] of ['press', 'mine', 'drill', 'works'].entries()) {
    const { root, limbs, who } = person(shop, face, material, uniform('coffee', variant));
    groundContact(root, who, limbs);
    const pose = performanceFor(who, root.getObjectByProperty('isSkinnedMesh', true), limbs);
    const scale = who.scale * employeeScale;
    root.scale.setScalar(scale);
    const shift = coffeeShift({ shop, root, limbs, who, scale });
    const hand = new Vector3();
    function check(arm, object, x, y, z) {
      const palm = arm.wrist.localToWorld(hand.set(0, -0.061 * who.hand, 0));
      const gap = object.worldToLocal(palm).distanceTo(new Vector3(x, y, z));
      assert.ok(gap < 0.006, face + ' missed ' + object.name + ' by ' + gap);
    }
    const events = new Set();
    for (let i = 0; i < shift.duration * 24; i++) {
      const t = i / 24;
      const step = shift.sample(t);
      const { service } = step;
      root.position.set(step.x, step.y, step.z);
      root.rotation.y = step.yaw;
      pose(t, step);
      serve(t, { service, phase: 0 });
      shift.update(service);
      assert.equal(takeaway.visible, false);
      if (service.tap === 1) {
        check(limbs[1], valve, 0, 0.017, 0);
        events.add('press');
      }
      if (service.grip === 1) {
        for (const arm of limbs) check(arm, pot, arm.s * 0.133, -0.018, -0.108);
        events.add('carry');
      } else if (!service.grip) {
        assert.equal(pot.position.x, tray.position.x);
        if (events.has('pour')) events.add('dock');
      }
      if (stream.visible) {
        assert.equal(service.grip, 1);
        assert.ok(Math.hypot(stream.position.x - 1.183, stream.position.z - 1.218) < 0.16);
        assert.ok(stream.position.y > 0.94);
        events.add('pour');
        serve(t, { service: { ...service, working: 0 }, phase: 0 });
        assert.equal(stream.visible, false);
      }
      if (heart.scale.x === 1) events.add('heart');
    }
    assert.deepEqual([...events], ['press', 'carry', 'pour', 'heart', 'dock']);
    root.removeFromParent();
  }
  serve(0, { phase: 0.5 });
  assert.equal(takeaway.visible, true);
  assert.equal(heart.visible, true);
  assert.equal(pot.parent.visible, false);
});
