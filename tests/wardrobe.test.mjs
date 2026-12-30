import { test, equal, deepEqual, notEqual, ok, fail, T, skinOf, finite } from './scene.mjs';
import { shops } from '../src/mechanics/economy.js';
import { employeeFor } from '../src/interface/art.js';
import { appearance, looks } from '../src/characters/appearance.js';
import { FACE } from '../src/rendering/geometry.js';
import { locals, neighbours } from '../src/characters/neighbours.js';
import { attendant, wardrobe, person, people } from '../src/characters/person.js';
import { groundContact } from '../src/characters/feet.js';
import { performanceFor } from '../src/characters/movement.js';
import { uniform } from '../src/characters/uniform.js';

const residents = locals.map((id, i) => neighbours[i - 3] ?? { id, ...people[id] });
const employees = Array.from({ length: looks }, (_, i) => employeeFor('press-' + (i + 1)));

test('each face has a distinct first name and returning names use varied surnames', () => {
  const names = [...residents, ...employees].map((actor) => actor.name.split(' ')[0]);
  equal(new Set(names).size, names.length);
  const later = Array.from({ length: looks }, (_, i) => employeeFor('press-' + (looks + i + 1)).name);
  ok(new Set(later.map((name) => name.split(' ')[1])).size > 1);
  equal(new Set([...names, ...later]).size, names.length + looks);
});

test("a trade changes clothing without reassigning the wearer's features", () => {
  const signatures = new Set(),
    shapes = new Set(),
    styles = new Set();
  for (let n = 0; n < looks; n++) {
    const identity = appearance(n);
    styles.add(identity.style);
    signatures.add([identity.style, identity.skin, identity.hair].join());
    shapes.add([identity.style, identity.jaw, identity.eyeSpan].join());
    for (const role of shops) {
      const { name, face, variant } = employeeFor(role + '-' + (n + 1));
      equal(name, employees[n].name);
      equal(face, employees[n].face);
      equal(variant, n);
      const outfit = uniform(role, n);
      for (const [key, value] of Object.entries(identity)) equal(outfit[key], value);
      equal(outfit.bare, role !== 'factory');
    }
  }
  equal(signatures.size, looks);
  equal(shapes.size, looks);
  ok(styles.size >= 16);
});

const eyeRays = [-0.37, 0.37].map(dx =>
  new T.Raycaster(new T.Vector3(), new T.Vector3(dx, 0.554, 0.748).normalize()).ray,
);

// The two ink marks and everything that could cover them are rigid in
// head space. Cast out from a triangle inside each eye, from both sides
// of the village view, so a fringe, brim or thick frame can't hide it.
function checkEyes(mesh, label) {
  const { index, attributes, drawRange } = mesh.geometry;
  const { position, pigment, normal, fiber } = attributes;
  const indices = index.array;
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3(),
    hit = new T.Vector3();
  const eyes = new Map();
  for (let i = 0; i < drawRange.count; i += 3) {
    const k = indices[i];
    if (pigment.getW(k) !== FACE || normal.getZ(k) < 0.72) continue;
    const x = (fiber.getX(k) + fiber.getX(indices[i + 1]) + fiber.getX(indices[i + 2])) / 3;
    const y = (fiber.getY(k) + fiber.getY(indices[i + 1]) + fiber.getY(indices[i + 2])) / 3;
    const diff = Math.hypot(Math.abs(x) - 50, y + 14);
    const side = Math.sign(x);
    if (diff > 11 || diff >= (eyes.get(side)?.diff ?? Infinity)) continue;
    const at = new T.Vector3();
    for (let j = i; j < i + 3; j++) at.add(a.fromBufferAttribute(position, indices[j]));
    eyes.set(side, { diff, at: at.divideScalar(3) });
  }
  equal(eyes.size, 2, label);
  for (const { at } of eyes.values()) {
    for (const ray of eyeRays) ray.origin.copy(at).addScaledVector(ray.direction, 0.001);
    for (let i = 0; i < drawRange.count; i += 3) {
      const k = indices[i];
      if (position.getY(k) < at.y - 0.065 || position.getZ(k) < at.z - 0.08) continue;
      a.fromBufferAttribute(position, k);
      b.fromBufferAttribute(position, indices[i + 1]);
      c.fromBufferAttribute(position, indices[i + 2]);
      for (const ray of eyeRays)
        if (ray.intersectTriangle(a, b, c, false, hit)) fail(label + ' has an obscured eye');
    }
  }
}

test('villagers and every employee uniform have visible eyes and a working rig', () => {
  const scene = new T.Scene();
  const cut = wardrobe(scene, {});
  for (const actor of [...residents, ...employees]) {
    for (const role of actor.variant == null ? [''] : shops) {
      const model = role
        ? cut(role, employeeFor(role + '-' + (actor.variant + 1)))
        : person(scene, actor.id, {}, actor);
      model.retain?.();
      const { root, who } = model;
      const mesh = skinOf(root);
      const { position, fiber } = mesh.geometry.attributes;
      const label = actor.name + ' ' + (role || 'everyday');
      equal(who.name, actor.name);
      if (role) {
        const identity = { ...people[actor.face], ...appearance(actor.variant) };
        for (const key of ['skin', 'hair', 'scale', 'eyeHeight', 'eyeSpan', 'stride'])
          equal(who[key], identity[key], label);
      }
      ok(position.count < 65536, label);
      ok(finite(position.array) && finite(fiber.array), label);
      checkEyes(mesh, label);
      if (role) groundContact(root, who, model.limbs);
      const animate = model.pose ?? performanceFor(who, mesh, model.limbs);
      for (const pose of [
        { walk: 1, stride: 1.3 },
        { wave: 1, attention: 1 },
      ]) {
        animate(1.31, pose);
        root.updateMatrixWorld(true);
        for (const bone of mesh.skeleton.bones)
          ok(finite(bone.matrixWorld.elements), label + ' ' + bone.name);
      }
      root.getObjectByName('Footfall').material.dispose();
      if (role) model.release();
      else {
        root.removeFromParent();
        mesh.geometry.dispose();
        mesh.skeleton.dispose();
      }
    }
  }
  equal(scene.children.length, 1);
  equal(scene.children[0].children.length, 0);
});

test('repeated uniforms share geometry, never the pose or a vault pouch', () => {
  const cut = wardrobe(new T.Scene(), new T.ShaderMaterial());
  const hire = (n) => attendant(new T.Group(), cut('press', employeeFor('press-' + n)), 'press', n);
  const first = hire(1);
  const skin = (actor) => skinOf(actor.root);
  const { geometry, skeleton } = skin(first);
  let released = 0;
  geometry.addEventListener('dispose', () => released++);
  const head = first.root.getObjectByName('Look');
  const height = head.position.y;
  head.position.y += 0.2;
  head.rotation.x = 0.4;
  const bag = new T.Group();
  bag.name = 'Vault pouch';
  first.root.getObjectByName('Spine').add(bag);

  const second = hire(1 + looks);
  equal(skin(second).geometry, geometry);
  notEqual(skin(second).skeleton, skeleton);
  const shoulder = skeleton.getBoneByName('Shoulder').position;
  ok(Object.isFrozen(shoulder));
  equal(skin(second).skeleton.getBoneByName('Shoulder').position, shoulder);
  equal(second.root.getObjectByName('Look').position.y, height);
  equal(second.root.getObjectByName('Look').rotation.x, 0);
  ok(!second.root.getObjectByName('Vault pouch'));
  first.release();
  equal(released, 0);
  second.release();
  equal(released, 1);
});

test('mixed hires preserve individual faces, dyes, collars and bone bindings', () => {
  const batch = {};
  for (const role of shops) {
    const group = wardrobe(new T.Scene(), {}), single = wardrobe(new T.Scene(), {});
    for (const n of [1, 5, 9, 13, 17, 21, 29, 41]) {
      const profile = employeeFor(role + '-' + n);
      const a = group(role, profile, batch).mesh.geometry;
      const b = single(role, profile).mesh.geometry;
      for (const key in b.attributes) deepEqual(a.attributes[key].array, b.attributes[key].array);
      deepEqual(a.index.array, b.index.array);
    }
  }
});
