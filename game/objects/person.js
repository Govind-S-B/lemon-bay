import { group, batch } from './kit.js';
import { groundContact } from '../actors/feet.js';
import { rig } from '../actors/surface.js';
import { carveFace } from '../actors/faces.js';
import * as hair from '../actors/hair.js';
import { arm, leg } from '../actors/limbs.js';
import { millerShirt, keeperShirt, runnerShirt, dress, breeches } from '../actors/clothes.js';
import { people } from '../actors/cast.js';
import { performanceFor } from '../actors/movement.js';
import { deliveryProp } from './carry.js';

export { people };

export function person(parent, id, material) {
  const who = { id, ...people[id] };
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
  if (who.trouser) breeches(r, who, hips);
  const face = carveFace(r, who, head);
  hair[who.crown](r, who, head, face);
  const style = who.skirt ? dress : { mine: millerShirt, press: runnerShirt, moss: keeperShirt }[id];
  style(r, who, { hips, chest, head, flap, drape });
  const mesh = r.finish(who.name + ' • skin');
  const torso = r.bones[chest];
  const goods = deliveryProp(torso, id);
  batch(torso.getObjectByName('Delivery'), material);
  groundContact(root, who, limbs);
  const pose = performanceFor(who, mesh, limbs, goods);
  pose(0);
  return { root, pose };
}
