import { Bone, Group, Skeleton } from '../../vendor/three.module.js';

// Compose the three affine rows directly in world space, parent first.
// The hem and fingertips stretch only along local Z.
export function poseRig(rig, spine) {
  const { bones, boneMatrices: palette, boneInverses } = rig;
  const firstProp = spine.children.length;
  Object.freeze(spine.userData);
  Object.freeze(spine.layers);
  Object.freeze(spine.scale);
  for (const b of bones) {
    // Trim the capacity reserved by repeated add() calls on short chains.
    if (b.children.length) b.children = b.children.slice();
    b.matrix = spine.matrix;
    b.userData = spine.userData;
    b.layers = spine.layers;
    if (b.name !== 'Hem' && b.name !== 'Finger tips') b.scale = spine.scale;
  }
  // All bind poses are translations. Fill the skin palette once as the
  // joints move, then reuse it across the shadow and camera passes.
  for (let i = 15; i < palette.length; i += 16) palette[i] = 1;
  rig.update = () => {};
  bones[0].updateMatrixWorld = () => {
    for (let i = 0; i < bones.length; i++) {
      const b = bones[i], t = boneInverses[i].elements;
      const { x, y, z, w } = b.quaternion, s = b.scale.z;
      const X = x + x, Y = y + y, Z = z + z;
      const m0 = 1 - (y * Y + z * Z), m1 = x * Y + w * Z, m2 = x * Z - w * Y;
      const m4 = x * Y - w * Z, m5 = 1 - (x * X + z * Z), m6 = y * Z + w * X;
      const m8 = (x * Z + w * Y) * s, m9 = (y * Z - w * X) * s, m10 = (1 - (x * X + y * Y)) * s;
      const p = b.parent.matrixWorld.elements, a = b.matrixWorld.elements, q = b.position;
      for (let j = 0; j < 3; j++) {
        const k = i * 16 + j;
        const u = p[j], v = p[j + 4], h = p[j + 8], d = p[j + 12];
        const zero = d * 0; // Preserve signed zeros from the fourth term of the matrix product.
        const r0 = a[j] = u * m0 + v * m1 + h * m2 + zero;
        const r1 = a[j + 4] = u * m4 + v * m5 + h * m6 + zero;
        const r2 = a[j + 8] = u * m8 + v * m9 + h * m10 + zero;
        const r3 = a[j + 12] = u * q.x + v * q.y + h * q.z + d;
        palette[k] = r0;
        palette[k + 4] = r1;
        palette[k + 8] = r2;
        palette[k + 12] = r0 * t[12] + r1 * t[13] + r2 * t[14] + r3;
      }
    }
    // Keep the shared scratch matrix identical after the walk.
    const last = bones[bones.length - 1];
    last.matrix.compose(last.position, last.quaternion, last.scale);
    for (let i = firstProp; i < spine.children.length; i++) spine.children[i].updateMatrixWorld(true);
  };
}

// Share geometry and bind data. Copy only the bones, omitting the
// shadow, pouch and coins of an employee who may be on a vault run.
export function copyFigure(source) {
  const root = new Group();
  root.name = source.name;
  const body = source.children.find((o) => o.isSkinnedMesh);
  const mesh = body.clone(false);
  root.add(mesh);
  const nodes = new Map([[body, mesh]]);
  const { bones, boneInverses } = body.skeleton;
  const joints = bones.map((bone, i) => {
    const copy = source.rest ? new Bone() : bone.clone(false);
    if (source.rest) {
      copy.name = bone.name;
      copy.position = source.rest[i];
    }
    nodes.set(bone, copy);
    nodes.get(bone.parent).add(copy);
    return copy;
  });
  mesh.skeleton = new Skeleton(joints, boneInverses);
  mesh.reach = body.reach;
  return { root, mesh, nodes };
}
