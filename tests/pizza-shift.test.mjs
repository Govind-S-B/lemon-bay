import { test, assert, mapThree } from './fixtures.mjs';
import { faces } from '../game/art.js';

const hooks = mapThree();
const { Group, MeshBasicMaterial, Vector3 } = await import('three');
const { pizza } = await import('../game/objects/cafes.js');
const { batch } = await import('../game/objects/kit.js');
const { person } = await import('../game/objects/person.js');
const { groundContact } = await import('../game/actors/feet.js');
const { uniform } = await import('../game/actors/uniform.js');
const { employeeScale } = await import('../game/actors/duty.js');
const { performanceFor } = await import('../game/actors/movement.js');
const { pizzaShift } = await import('../game/actors/pizza.js');
hooks.deregister();

test('each cook draws and returns one pizza, keeping the peel and spoon in hand', () => {
  const shop = new Group();
  const bake = pizza(shop);
  const material = new MeshBasicMaterial();
  batch(shop, material);
  const peel = shop.getObjectByName('Pizza peel');
  const pie = shop.getObjectByName('Baking pizza');
  const spoon = shop.getObjectByName('Parmesan spoon');
  const cheese = spoon.parent.children.filter((p) => p.name === 'Grated parmesan');
  assert.equal(cheese.length, 3);
  for (const [variant, face] of faces.entries()) {
    const { root, limbs, who } = person(shop, face, material, uniform('pizza', variant));
    groundContact(root, who, limbs);
    const pose = performanceFor(who, root.getObjectByProperty('isSkinnedMesh', true), limbs);
    const scale = who.scale * employeeScale;
    root.scale.setScalar(scale);
    const shift = pizzaShift({ shop, root, limbs, who, scale, sequence: variant + 1 });
    const start = shift.sample(0);
    assert.deepEqual([start.x, start.y, start.z], shift.exit[0]);
    assert.equal(shift.exit.at(-1)[2], 1.94);
    assert.equal(shift.finishMotion(0), false);
    const events = new Set();
    let previous = start;
    for (let frame = 0; frame <= Math.ceil(shift.duration * 24); frame++) {
      const t = (frame / 24) % shift.duration;
      const step = shift.sample(t);
      const { service } = step;
      const delta = step.yaw - previous.yaw;
      assert.ok(Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))) < 0.32, 'cook spun around');
      assert.ok(Math.hypot(step.x - previous.x, step.z - previous.z) < 0.07, 'cook jumped');
      root.position.set(step.x, step.y, step.z);
      root.rotation.y = step.yaw;
      bake(t, { phase: (t % 8) / 8, service });
      pose(t, step);
      shift.update(service);
      assert.equal(pie.parent, peel);
      assert.equal(pie.scale.x, 1);
      for (const arm of limbs) {
        const palm = arm.wrist.localToWorld(new Vector3(0, -arm.hand, 0));
        if (service.grip === 1) {
          const z = arm.s > 0 ? 0.769 : 0.959;
          const handle = new Vector3(0, (z - 0.196) * 0.0363, z);
          assert.ok(peel.worldToLocal(palm).distanceTo(handle) < 0.006, face + ' missed the peel');
        } else if (service.scoop === 1 && arm.s < 0) {
          assert.ok(spoon.worldToLocal(palm).length() < 0.006, face + ' missed the spoon');
        }
      }
      if (service.draw > 0 && service.draw < 1) {
        assert.equal(service.grip, 1);
        events.add(service.draw > previous.service.draw ? 'pull' : 'push');
      }
      if (service.lift > 0) {
        assert.equal(service.scoop, 1);
        assert.equal(service.draw, 1);
        events.add('scoop');
      }
      if (service.sprinkle >= 0 && service.sprinkle < 2.62) {
        assert.ok(shift.finishMotion(t), 'cheese could pause in midair');
      }
      if (service.sprinkle >= 3 && service.draw > 0.4) {
        for (const pinch of cheese) {
          const onPie = pie.worldToLocal(pinch.getWorldPosition(new Vector3()));
          assert.ok(
            pinch.visible && Math.hypot(onPie.x, onPie.z) < 0.24 && onPie.y > 0.032 && onPie.y < 0.08,
            'topping left the crust',
          );
        }
        events.add('season');
      }
      if (service.sprinkle >= 3 && service.draw === 0 && service.grip === 0) {
        assert.ok(cheese.every((pinch) => !pinch.visible));
        events.add('bake');
      }
      previous = step;
    }
    assert.deepEqual([...events], ['pull', 'scoop', 'season', 'push', 'bake']);
    root.removeFromParent();
  }
  bake(0, { phase: 0 });
  assert.equal(spoon.parent.visible, false);
  assert.equal(pie.scale.x, 0.001);
});
