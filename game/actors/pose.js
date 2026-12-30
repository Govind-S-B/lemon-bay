import { BufferAttribute, Skeleton } from 'three';

// Keep the authored CPU indices and draw ranges. On the GPU, repeated
// sections of the full-detail meshes share one contiguous prefix.
function shareBodies(actors) {
  const indices = actors.map(({ root }) => root.children.find((o) => o.isSkinnedMesh).geometry.index);
  const first = indices[0];
  let prefix = first.count,
    total = 0;
  for (const a of indices) {
    total += a.count;
    let i = 0;
    while (i < prefix && a.array[i] === first.array[i]) i++;
    prefix = i - (i % 3);
  }
  if (!prefix) return;
  const sheet = new BufferAttribute(new Uint16Array(total - prefix * (indices.length - 1)), 1);
  sheet.prefix = prefix;
  sheet.users = indices.length;
  sheet.array.set(first.array.subarray(0, prefix));
  let offset = 0;
  for (const a of indices) {
    a.sheet = sheet;
    a.shift = offset;
    sheet.array.set(a.array.subarray(prefix), prefix + offset);
    offset += a.count - prefix;
  }
}

// Parents precede their children in the resident rigs. The delivery prop is
// the only non-bone attachment. Leave the independent portrait clones alone.
export function animateRigs(actors) {
  shareBodies(actors);
  for (const { root, delivery } of actors) {
    const rig = root.children.find((o) => o.isSkinnedMesh).skeleton;
    const { bones, boneInverses, boneMatrices } = rig;
    let dirty = true;
    bones[0].updateMatrixWorld = () => {
      dirty = true;
      for (const b of bones) {
        b.matrix.compose(b.position, b.quaternion, b.scale);
        b.matrixWorld.multiplyMatrices(b.parent.matrixWorld, b.matrix);
        b.matrixWorldNeedsUpdate = false;
      }
      delivery.updateMatrixWorld(true);
    };
    // Bind poses contain only translations. Preserve the world basis.
    rig.update = () => {
      if (!dirty) return;
      dirty = false;
      for (let i = 0; i < bones.length; i++) {
        const m = bones[i].matrixWorld,
          a = m.elements,
          t = boneInverses[i].elements;
        m.toArray(boneMatrices, 16 * i);
        for (let j = 0; j < 3; j++)
          boneMatrices[16 * i + 12 + j] = a[j] * t[12] + a[j + 4] * t[13] + a[j + 8] * t[14] + a[j + 12];
      }
    };
  }
}

// A plain scene clone shares the original bone palette. Retarget each
// joint by tree position (left and right limbs can have the same name).
// All copies keep the original vertex buffers, lighting and cull bounds.
export function copyFigure(source) {
  const root = source.clone();
  const nodes = new Map();
  function pair(a, b) {
    nodes.set(a, b);
    a.children.forEach((child, i) => pair(child, b.children[i]));
  }
  pair(source, root);
  const body = source.children.find((o) => o.isSkinnedMesh);
  const mesh = nodes.get(body);
  const { bones, boneInverses } = body.skeleton;
  mesh.skeleton = new Skeleton(
    bones.map((bone) => nodes.get(bone)),
    boneInverses,
  );
  mesh.reach = body.reach;
  root.getObjectByName('Delivery')?.removeFromParent();
  root.getObjectByName('Footfall')?.removeFromParent();
  root.visible = true;
  return { root, mesh, nodes };
}
