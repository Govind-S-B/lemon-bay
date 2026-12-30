import { Matrix4, Quaternion } from '../../vendor/three.module.js';
import { vec, smooth, mix } from '../rendering/meshes.js';

// A shoulder, an elbow and a palm form a two-link chain in bodice space.
// The elbow stays to the outside of the shoulder. Solve the reach before
// blending it into a walking arm so the hand follows the prop as it swings.
const down = vec(0, -1, 0),
  axis = vec(),
  bend = vec(),
  wrist = vec(),
  fore = vec();
const shoulderQ = new Quaternion(),
  elbowQ = new Quaternion(),
  inv = new Quaternion();
const neutral = new Quaternion();
export function grip({ arm, elbow, s, wrist: handJoint, hand }, x, y, z, amount) {
  if (amount <= 0) return;
  const upper = -elbow.position.y,
    lower = -handJoint.position.y + hand;
  wrist.set(x, y, z).sub(arm.position);
  const d = Math.max(0.032, Math.min(upper + lower - 0.001, wrist.length()));
  axis.copy(wrist).normalize();
  const along = (upper * upper - lower * lower + d * d) / (2 * d);
  const altitude = Math.sqrt(Math.max(0, upper * upper - along * along));
  bend.set(0.636 * s, -0.98, -0.529);
  bend
    .addScaledVector(axis, -bend.dot(axis))
    .normalize()
    .multiplyScalar(altitude)
    .addScaledVector(axis, along);
  fore.copy(axis).multiplyScalar(d).sub(bend).normalize();
  shoulderQ.setFromUnitVectors(down, bend.normalize());
  fore.applyQuaternion(inv.copy(shoulderQ).invert());
  elbowQ.setFromUnitVectors(down, fore);
  arm.quaternion.slerp(shoulderQ, amount);
  elbow.quaternion.slerp(elbowQ, amount);
  // The solver counted the palm as part of the forearm. Cancel
  // the free wrist swing while the fingers are holding a handle.
  handJoint.quaternion.slerp(neutral, amount);
}

// Both hands share the same chest and prop transforms. A side of zero
// mirrors the horizontal grip about the prop's centre.
const toChest = new Matrix4();
export function grasp(limbs, side, target, amount, x = 0, y = 0, z = 0) {
  if (amount <= 0) return;
  const body = limbs[0].arm.parent;
  target.updateWorldMatrix(true, false);
  body.updateWorldMatrix(true, false);
  toChest.copy(body.matrixWorld).invert();
  // Raise the forearm beside the ribs before reaching over the counter.
  const reach = smooth(0.33, 1, amount);
  const lift = 0.029 * Math.sin(Math.PI * reach);
  const hold = smooth(0, 0.512, amount);
  for (const limb of limbs) {
    if (side && side !== limb.s) continue;
    wrist.set(side ? x : limb.s * x, y, z).applyMatrix4(target.matrixWorld).applyMatrix4(toChest);
    const at = limb.arm.position;
    grip(
      limb,
      mix(at.x + limb.s * 0.077, wrist.x, reach),
      mix(at.y + 0.018, wrist.y, reach) + lift,
      mix(0.051, wrist.z, reach),
      hold,
    );
  }
}
