import { group, batch } from './kit.js';
import { copyFigure } from '../actors/pose.js';
import { employeeScale, standShift } from '../actors/work.js';
import { lemonadeShift } from '../actors/lemonade.js';
import { order } from './orders.js';
import { groundContact } from '../actors/feet.js';
import { rig } from '../actors/surface.js';
import { carveFace } from '../actors/faces.js';
import { features } from '../actors/styling.js';
import { townHair } from '../actors/townwear.js';
import * as hair from '../actors/hair.js';
import { arm, leg } from '../actors/limbs.js';
import { outfit } from '../actors/clothes.js';
import { headwear, uniform } from '../actors/uniform.js';
import { people } from '../actors/cast.js';
import { performanceFor } from '../actors/movement.js';
import { deliveryProp } from './carry.js';

import { marketShift } from '../actors/market.js';
import { newsShift } from '../actors/news.js';
import { factoryShift } from '../actors/factory.js';
import { duty } from '../actors/duty.js';
import { coffeeShift } from '../actors/coffee.js';
import { pizzaShift } from '../actors/pizza.js';
import { towerShift } from '../actors/tower.js';
import { takings } from './purse.js';

const shifts = {
  press: standShift,
  factory: factoryShift,
  news: newsShift,
  market: marketShift,
  coffee: coffeeShift,
  pizza: pizzaShift,
  tower: towerShift,
};

export { people };

export function person(parent, id, material, profile) {
  const who = { id, ...people[id], ...profile };
  const root = group(parent);
  root.name = who.name;
  root.scale.setScalar(who.scale);
  const r = rig(root, material);
  const hips = r.bone('Hips', null, 0, who.hip, 0);
  const chest = r.bone('Spine', hips, 0, who.hip, 0);
  const head = r.bone('Look', chest, 0, who.neck, who.faceZ * 0.626);
  const flap = r.bone('Hem', hips, 0, who.hip, 0);
  const drape = [-1, 1].map((s) => r.bone('Fold ' + s, flap, 0, who.hip, 0));
  const limbs = [-1, 1].map((s) => ({ ...leg(r, who, hips, s), ...arm(r, who, chest, s) }));
  const face = carveFace(r, who, head);
  if (who.role) headwear(r, who, head, face);
  else {
    if (who.dress) townHair(r, who, head, face);
    else hair[who.crown](r, who, head, face);
    features(r, head, face, who);
  }
  outfit(r, who, { hips, chest, head, flap, drape });
  const mesh = r.finish(who.name + ' • skin');
  const torso = r.bones[chest];
  if (who.role) {
    // These procedural uniforms have their own topology. Reserve a
    // character slot beyond the seven precomputed vertex studies.
    mesh.geometry.userData.skySlot = 16;
    return { root, limbs, who };
  }
  const goods = deliveryProp(torso, id);
  const delivery = torso.getObjectByName('Delivery');
  batch(delivery, material);
  groundContact(root, who, limbs);
  const pose = performanceFor(who, mesh, limbs, goods);
  pose(0);
  return { root, pose, delivery, limbs, who };
}

// Each cut has its own silhouette and fitted clothes. Build the rig once
// when a look is first hired, and share its vertex buffers on later hires.
export function wardrobe(scene, material) {
  const rack = group(scene);
  rack.visible = false;
  const looks = new Map();
  return (kind, profile) => {
    const { face, variant, portrait, name } = profile;
    if (!looks.has(portrait)) {
      const look = person(rack, face, material, uniform(kind, variant));
      let users = 0;
      look.retain = () => users++;
      look.release = () => {
        // A demolition can free the shared cut once its last wearer leaves.
        if (--users) return;
        looks.delete(portrait);
        look.root.removeFromParent();
        const mesh = look.root.children.find((o) => o.isSkinnedMesh);
        mesh.geometry.dispose();
        mesh.skeleton.dispose();
      };
      looks.set(portrait, look);
    }
    const look = looks.get(portrait);
    return { ...look, who: { ...look.who, name } };
  };
}

export function attendant(shop, source, kind, sequence) {
  const { root, mesh, nodes } = copyFigure(source.root);
  source.retain();
  shop.add(root);
  const limbs = source.limbs.map((limb) =>
    Object.fromEntries(Object.entries(limb).map(([field, value]) => [field, nodes.get(value) ?? value])),
  );
  groundContact(root, source.who, limbs, source.root.parent);
  root.scale.multiplyScalar(employeeScale / shop.scale.x);
  const options = { kind, sequence, shop, root, limbs, who: source.who, scale: root.scale.x };
  const counter = shop.userData.juiceBar;
  const job = counter ? lemonadeShift(options) : shifts[kind](options);
  const body = root.getObjectByName('Spine');
  const purse = takings(body, limbs, mesh.material);
  const goods = !counter && kind === 'press' ? order(body, mesh.material) : null;
  const pose = performanceFor(source.who, mesh, limbs, goods);
  const round = duty(options, job);
  let step;
  function move(t, active, plan) {
    step = round.sample(t, active, plan);
    root.position.set(step.x, step.y, step.z);
    root.rotation.y = step.yaw;
    return step.service;
  }
  // Posts are children of the moving shop. The follow camera and the
  // foreground roof test both operate in village coordinates.
  const target = { position: root.position.clone(), scale: root.scale.clone(), home: shop };
  function focus() {
    target.visible = shop.visible && root.visible;
    root.getWorldPosition(target.position);
    root.getWorldScale(target.scale);
    return target;
  }
  function update(t, treasury) {
    pose(t + sequence * 1.723, step);
    purse(step.deposit, treasury);
    if (!step.deposit) job.update?.(step.service);
  }
  function release() {
    round.cancel();
    job.release?.();
    root.removeFromParent();
    root.getObjectByName('Footfall').material.dispose();
    mesh.skeleton.dispose();
    source.release();
  }
  return {
    root,
    who: source.who,
    focus,
    greet: round.greet,
    move,
    update,
    release,
    get away() {
      return !!step?.deposit;
    },
    get striding() {
      return step?.walk || 0;
    },
  };
}
