import { Quaternion } from 'three';
import { vec, smooth, mix } from '../../scenery/core.js';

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

export function holdAt(body, arm, target, x, y, z, amount) {
  if (amount <= 0) return;
  const point = target.localToWorld(vec(x, y, z));
  body.worldToLocal(point);
  // Lift next to the ribs first, then reach over the lip of the worktop.
  // A single blend from a hanging arm cuts straight through the table.
  const reach = smooth(0.33, 1, amount);
  const at = arm.arm.position;
  point.x = mix(at.x + arm.s * 0.077, point.x, reach);
  point.y = mix(at.y + 0.018, point.y, reach) + 0.029 * Math.sin(Math.PI * reach);
  point.z = mix(0.051, point.z, reach);
  grip(arm, point.x, point.y, point.z, smooth(0, 0.512, amount));
}
