import { both, group } from './kit.js';
import { copyFigure } from '../actors/pose.js';
import { lemonadeShift } from '../actors/lemonade.js';
import { groundContact } from '../actors/feet.js';
import { rig } from '../actors/surface.js';
import { carveFace } from '../actors/faces.js';
import { features } from '../actors/styling.js';
import { townHair } from '../actors/townwear.js';
import { hair } from '../actors/hair.js';
import { arm, leg } from '../actors/limbs.js';
import { outfit } from '../actors/clothes.js';
import { headwear, uniform } from '../actors/uniform.js';
import { people } from '../actors/cast.js';
import { performanceFor } from '../actors/movement.js';

import { marketShift } from '../actors/market.js';
import { newsShift } from '../actors/news.js';
import { factoryShift } from '../actors/factory.js';
import { duty, employeeScale } from '../actors/duty.js';
import { coffeeShift } from '../actors/coffee.js';
import { pizzaShift } from '../actors/pizza.js';
import { towerShift } from '../actors/tower.js';
import { takings } from './purse.js';

const shifts = {
  press: lemonadeShift,
  factory: factoryShift,
  news: newsShift,
  market: marketShift,
  coffee: coffeeShift,
  pizza: pizzaShift,
  tower: towerShift,
};

export { people };

export function person(parent, id, material, profile, panels) {
  const who = { id, ...people[id], ...profile };
  const root = group(parent);
  root.name = who.name;
  root.scale.setScalar(who.scale);
  const r = rig(root, material, panels);
  const hips = r.bone('Hips', null, 0, who.hip, 0);
  const chest = r.bone('Spine', hips, 0, who.hip, 0);
  const head = r.bone('Look', chest, 0, who.neck, who.faceZ * 0.626);
  const flap = r.bone('Hem', hips, 0, who.hip, 0);
  const drape = both.map((s) => r.bone('Fold ' + s, flap, 0, who.hip, 0));
  const { role } = who;
  // Office sleeves and work boots each use a separate pattern.
  r.cut(role === 'tower' || role === 'factory' ? role + ' limbs' : 'limbs');
  const limbs = both.map((s) => ({ ...leg(r, who, hips, s), ...arm(r, who, chest, s) }));
  r.cut(); // Hair, hats and faces are individual.
  const face = carveFace(r, who, head);
  if (role) headwear(r, who, head, face);
  else {
    if (who.dress) townHair(r, who, head, face);
    else hair[who.crown](r, who, head, face);
    features(r, head, face, who);
  }
  outfit(r, who, { hips, chest, head, flap, drape });
  const mesh = r.finish(who.name + ' • skin', head, role);
  if (role) {
    // These procedural uniforms have their own topology. Reserve a
    // character slot beyond the seven precomputed vertex studies.
    mesh.geometry.userData.skySlot = 16;
    return { root, limbs, who };
  }
  groundContact(root, who, limbs);
  const pose = performanceFor(who, mesh, limbs);
  pose(0);
  return { root, pose, limbs, who };
}

// Each cut has its own silhouette and fitted clothes. Build the rig once
// when a look is first hired, and share its vertex buffers on later hires.
export function wardrobe(scene, material) {
  const rack = group(scene);
  rack.visible = false;
  const looks = new Map();
  return (kind, profile, batch) => {
    const { face, variant, portrait, name } = profile;
    if (!looks.has(portrait)) {
      const panels = batch && (batch[face] ??= {});
      const look = person(rack, face, material, uniform(kind, variant), panels);
      const mesh = look.root.children.find((o) => o.isSkinnedMesh);
      // Colour and hair do not affect the cut's joint positions.
      const cut = [...looks.values()].find((a) => a.who.id === face && a.who.role === kind);
      const { bones } = mesh.skeleton;
      look.root.rest = cut?.root.rest ?? bones.map((bone) => Object.freeze(bone.position));
      if (cut) {
        mesh.skeleton.boneInverses = cut.mesh.skeleton.boneInverses;
        bones.forEach((bone, i) => { bone.position = look.root.rest[i]; });
      }
      look.rack = rack;
      look.mesh = mesh;
      let users = 0;
      look.retain = () => users++;
      look.release = () => {
        // A demolition can free the shared cut once its last wearer leaves.
        if (--users) return;
        looks.delete(portrait);
        look.root.removeFromParent();
        mesh.geometry.dispose();
      };
      looks.set(portrait, look);
    }
    const look = looks.get(portrait);
    return { ...look, who: { ...look.who, name } };
  };
}

export function attendant(shop, source, kind, sequence) {
  const { root, mesh, nodes } = source.retain() ? copyFigure(source.root) : source;
  shop.add(root);
  const limbs = nodes
    ? source.limbs.map((limb) =>
        Object.fromEntries(Object.entries(limb).map(([field, value]) => [field, nodes.get(value) ?? value])),
      )
    : source.limbs;
  groundContact(root, source.who, limbs, source.rack);
  root.scale.setScalar(source.who.scale * (employeeScale / shop.scale.x));
  const options = { kind, sequence, shop, root, limbs, who: source.who, scale: root.scale.x };
  const job = shifts[kind](options);
  const body = mesh.skeleton.bones[1];
  const purse = takings(body, limbs, mesh.material);
  const pose = performanceFor(source.who, mesh, limbs);
  const round = duty(options, job);
  let step, saved, stamp;
  function mark(at) {
    root.position.set(at.x, at.y, at.z);
    root.rotation.y = at.yaw;
  }
  function move(t, active, plan, defer, visible = root.visible) {
    root.visible = visible;
    step = round.sample(t, active, plan, defer);
    if (step) mark(step);
    return step?.service;
  }
  // A visit or a pick can demand the current position before drawing.
  function resolve() {
    if (step === null) {
      step = round.finish();
      mark(step);
    }
    return step;
  }
  // Posts are children of the moving shop. The follow camera and the
  // foreground roof test both operate in village coordinates.
  const target = { position: root.position.clone(), scale: root.scale.clone(), home: shop };
  function focus() {
    resolve();
    target.visible = shop.visible && root.visible;
    root.getWorldScale(target.scale);
    target.position.setFromMatrixPosition(root.matrixWorld);
    return target;
  }
  function update(t, treasury, sleep) {
    resolve();
    // At a distant counter the pose is absolute. Keep its light tick
    // until the shadow is needed, or replace it on the next tick.
    if (sleep) {
      purse();
      saved = step;
      stamp = t;
      mesh.unposed = finish;
    } else {
      saved = mesh.unposed = null;
      pose(t + sequence * 1.723, step);
      purse(step.deposit, treasury);
      if (!step.deposit) job.update(step.service);
    }
  }
  function finish() {
    mark(saved);
    pose(stamp + sequence * 1.723, saved);
    job.update(saved.service);
    root.updateMatrixWorld();
    if (step) mark(step);
    saved = mesh.unposed = null;
  }
  function release() {
    saved = mesh.unposed = null;
    round.cancel();
    root.removeFromParent();
    mesh.skeleton.dispose();
    source.release();
  }
  return {
    mesh,
    get root() {
      resolve();
      return root;
    },
    get service() {
      return resolve()?.service;
    },
    who: source.who,
    uniform: source,
    focus,
    greet: round.greet,
    move,
    update,
    release,
    get away() {
      return !!step?.deposit;
    },
    get striding() {
      return resolve()?.walk || 0;
    },
  };
}
