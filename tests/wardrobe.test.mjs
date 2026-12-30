import { test, assert, mapThree } from './fixtures.mjs';
import { shops } from '../game/economy.js';
import { employeeFor } from '../game/art.js';
import { appearance, looks } from '../game/actors/appearance.js';
const hooks = mapThree();
const T = await import('three');
const { FACE } = await import('../game/objects/kit.js');
const { locals, neighbours } = await import('../game/actors/neighbours.js');
const { wardrobe, person, people } = await import('../game/objects/person.js');
const { groundContact } = await import('../game/actors/feet.js');
const { performanceFor } = await import('../game/actors/movement.js');
const { uniform } = await import('../game/actors/uniform.js');
hooks.deregister();

const residents = locals.map((id, i) => neighbours[i - 3] ?? { id, ...people[id] });
const employees = Array.from({ length: looks }, (_, i) => employeeFor('press-' + (i + 1)));

test('each face has a distinct first name and returning names use varied surnames', () => {
  const names = [...residents, ...employees].map((actor) => actor.name.split(' ')[0]);
  assert.equal(new Set(names).size, names.length);
  const later = Array.from({ length: looks }, (_, i) => employeeFor('press-' + (looks + i + 1)).name);
  assert.ok(new Set(later.map((name) => name.split(' ')[1])).size > 1);
  assert.equal(new Set([...names, ...later]).size, names.length + looks);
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
      assert.equal(name, employees[n].name);
      assert.equal(face, employees[n].face);
      assert.equal(variant, n);
      const outfit = uniform(role, n);
      for (const [key, value] of Object.entries(identity)) assert.equal(outfit[key], value);
      assert.equal(outfit.bare, role !== 'factory');
    }
  }
  assert.equal(signatures.size, looks);
  assert.equal(shapes.size, looks);
  assert.ok(styles.size >= 16);
});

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
  const ray = new T.Raycaster().ray;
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
  assert.equal(eyes.size, 2, label);
  for (const { at } of eyes.values())
    for (const dx of [-0.37, 0.37]) {
      ray.direction.set(dx, 0.554, 0.748).normalize();
      ray.origin.copy(at).addScaledVector(ray.direction, 0.001);
      for (let i = 0; i < drawRange.count; i += 3) {
        const k = indices[i];
        if (position.getY(k) < at.y - 0.065 || position.getZ(k) < at.z - 0.08) continue;
        a.fromBufferAttribute(position, k);
        b.fromBufferAttribute(position, indices[i + 1]);
        c.fromBufferAttribute(position, indices[i + 2]);
        if (ray.intersectTriangle(a, b, c, false, hit)) assert.fail(label + ' has an obscured eye');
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
      const mesh = root.getObjectByProperty('isSkinnedMesh', true);
      const { position, fiber } = mesh.geometry.attributes;
      const label = actor.name + ' ' + (role || 'everyday');
      assert.equal(who.name, actor.name);
      if (role) {
        const identity = { ...people[actor.face], ...appearance(actor.variant) };
        for (const key of ['skin', 'hair', 'scale', 'eyeHeight', 'eyeSpan', 'stride'])
          assert.equal(who[key], identity[key], label);
      }
      assert.ok(position.count < 65536, label);
      assert.ok(position.array.every(Number.isFinite) && fiber.array.every(Number.isFinite), label);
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
          assert.ok(bone.matrixWorld.elements.every(Number.isFinite), label + ' ' + bone.name);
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
  assert.equal(scene.children.length, 1);
  assert.equal(scene.children[0].children.length, 0);
});
