// The studio is isolated from the company and its clock. A uniform replaces
// only the clothes, never the wearer's proportions or facial features.
import { employeeFor } from '../game/art.js';
import { looks } from '../game/actors/appearance.js';
import { locals, neighbours } from '../game/actors/neighbours.js';
import { uniform } from '../game/actors/uniform.js';
import { person, people } from '../game/objects/person.js';
import { groundContact } from '../game/actors/feet.js';
import { performanceFor } from '../game/actors/movement.js';

export const residents = locals.map((id, i) => {
  const home = neighbours[i - 3];
  const face = home?.id ?? id;
  const {
    name,
    skin,
    hair,
    jaw,
    eyeSpan,
    eyeHeight,
    width,
    beard,
    freckles,
    brows,
    studs,
    glasses,
    style,
    part,
    lean,
    scale,
    motion,
    stride,
  } = { ...people[face], ...home };
  return {
    id,
    name,
    face,
    home,
    identity: {
      name,
      skin,
      hair,
      jaw,
      eyeSpan,
      eyeHeight,
      width,
      beard,
      freckles,
      brows,
      studs,
      glasses,
      scale,
      motion,
      stride,
      style: style ?? ['crop', 'ponytail', 'pixie'][i],
      part: part ?? 1,
      lean: lean ?? 0,
    },
    variant: i,
  };
});
export const employees = Array.from({ length: looks }, (_, i) => {
  const id = 'press-' + (i + 1);
  return { id, ...employeeFor(id) };
});

export function fitting(scene, material, actor, role) {
  const outfit = role ? uniform(role, actor.variant, actor.identity) : actor.home;
  const model = person(scene, actor.face, material, { ...outfit, name: actor.name });
  const { root, who, limbs } = model;
  const mesh = root.children.find((o) => o.isSkinnedMesh);
  // The studio uses the live shader's uncached lighting slot for every cut.
  mesh.geometry.userData.skySlot = 16;
  if (role) {
    groundContact(root, who, limbs);
    model.pose = performanceFor(who, mesh, limbs, null);
  }
  const dispose = () => {
    root.removeFromParent();
    mesh.geometry.dispose();
    mesh.skeleton.dispose();
    root.getObjectByName('Footfall').material.dispose();
  };
  return { ...model, dispose };
}
