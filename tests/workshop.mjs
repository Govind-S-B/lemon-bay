import { ok, shader, skinOf } from './scene.mjs';
import { Group, Vector3 } from '../vendor/three.module.js';
import { batch } from '../src/rendering/geometry.js';
import { person } from '../src/characters/person.js';
import { uniform } from '../src/characters/uniform.js';
import { groundContact } from '../src/characters/feet.js';
import { performanceFor } from '../src/characters/movement.js';
import { employeeScale } from '../src/characters/duty.js';

const staff = ['press', 'mine', 'drill', 'works'];

export function workshop(design, makeShift, role, shop = new Group()) {
  const material = shader();
  const update = design(shop);
  batch(shop, material);

  function worker(face, variant, sequence) {
    const { root, limbs, who } = person(shop, face, material, uniform(role, variant));
    groundContact(root, who, limbs);
    const pose = performanceFor(who, skinOf(root), limbs);
    const scale = (who.scale * employeeScale) / shop.scale.x;
    root.scale.setScalar(scale);
    const shift = makeShift({ shop, root, limbs, who, scale, sequence });
    let time;

    // Tests control the order of the employee pose and shop animations.
    function sample(t) {
      time = t;
      const step = shift.sample(t);
      root.position.set(step.x, step.y, step.z);
      root.rotation.y = step.yaw;
      return step;
    }

    function* frames(hz = 24, offset = 0, options) {
      for (let i = 0; i < shift.duration * hz; i++) {
        const t = i / hz;
        const step = sample(t);
        const { service } = step;
        pose(t + offset, step);
        update(t, { service, phase: 0, ...options });
        shift.update(service);
        yield { t, step, service };
      }
    }

    const point = new Vector3(), target = new Vector3();
    const hand = (arm, length = arm.hand) => arm.wrist.localToWorld(point.set(0, -length, 0));
    function touch(palm, object, goal, limit = 0.006) {
      const gap = object.worldToLocal(palm).distanceTo(target.set(...goal));
      ok(gap < limit, face + ' missed ' + object.name + ' by ' + gap + ' at ' + time);
    }
    return { root, limbs, who, pose, shift, sample, frames, hand, touch };
  }

  function* workers() {
    for (const [variant, face] of staff.entries()) {
      const actor = worker(face, variant);
      try {
        yield actor;
      } finally {
        actor.root.removeFromParent();
      }
    }
  }
  return { update, worker, workers, part: name => shop.getObjectByName(name) };
}
