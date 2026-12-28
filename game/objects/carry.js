import { Quaternion, Matrix4 } from 'three';
import { vec, smooth, mix } from '../../scenery/core.js';
import { joint, drum, band, pipe, WOOD } from './kit.js';
import { parcel } from './produce.js';
import { spline } from '../actors/surface.js';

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
const palmUp = new Quaternion().setFromRotationMatrix(
  new Matrix4().makeBasis(vec(0, 1, 0), vec(0, 0, -1), vec(-1, 0, 0)),
);
const handQ = new Quaternion(),
  offset = vec();
export function grip({ arm, elbow, s, wrist: handJoint, hand }, x, y, z, amount, orientation) {
  const upper = -elbow.position.y,
    lower = -handJoint.position.y + (orientation ? 0 : hand);
  wrist.set(x, y, z).sub(arm.position);
  if (orientation) wrist.sub(offset.set(0, -hand, 0).applyQuaternion(orientation));
  const d = Math.max(0.032, Math.min(upper + lower - 0.001, wrist.length()));
  axis.copy(wrist).normalize();
  const along = (upper * upper - lower * lower + d * d) / (2 * d);
  const altitude = Math.sqrt(Math.max(0, upper * upper - along * along));
  bend.set(0.636 * s, -0.98, -0.529);
  bend.addScaledVector(axis, -bend.dot(axis)).normalize().multiplyScalar(altitude).addScaledVector(axis, along);
  fore.copy(axis).multiplyScalar(d).sub(bend).normalize();
  shoulderQ.setFromUnitVectors(down, bend.normalize());
  fore.applyQuaternion(inv.copy(shoulderQ).invert());
  elbowQ.setFromUnitVectors(down, fore);
  arm.quaternion.slerp(shoulderQ, amount);
  elbow.quaternion.slerp(elbowQ, amount);
  if (orientation) {
    inv.multiplyQuaternions(shoulderQ, elbowQ).invert();
    handJoint.quaternion.slerp(inv.multiply(orientation), amount);
  }
}

export function deliveryProp(body, id) {
  const load = joint(body);
  load.name = 'Delivery';
  const product = parcel(load, id);
  if (!product) {
    load.visible = false;
    return null;
  }
  const scale = { mine: 0.799, press: 0.554, drill: 0.513, works: 0.502 }[id];
  product.scale.multiplyScalar(scale);
  if (id === 'press') {
    drum(load, 0x9f5526, 0, -0.017, 0, 0.146, 0.031, 0.157, WOOD, 12, 0.007);
    band(load, 0xd0994d, 0, 0, 0, 0.161, 0.032, 0.019, WOOD, 12);
  } else if (id === 'drill') {
    pipe(
      load,
      0xcd843f,
      [
        [-0.124, 0.099, 0],
        [-0.111, 0.229, 0],
        [0, 0.267, 0],
        [0.109, 0.229, 0],
        [0.124, 0.101, 0],
      ],
      0.013,
      WOOD,
      14,
    );
  } else if (id === 'mine') {
    // Face the stamped sheaf outwards, clear of the miller's cheek.
    product.rotation.y = 1.29;
  }
  const gripAt = vec(),
    gripOther = vec();
  // Path of the tied neck of the sack, in the miller's chest frame.
  // The sack swings round his cheek, rolls across the outside of his
  // shoulder and comes to rest behind the right ear.
  const shoulderLift = [
    [0.052, 0.341, 0.347, -0.037, 0.077],
    [0.128, 0.382, 0.367, 0.113, 0.019],
    [0.245, 0.469, 0.324, 0.468, -0.071],
    [0.329, 0.537, 0.274, 1.029, -0.012],
    [0.321, 0.506, 0.199, 1.565, 0.011],
    [0.273, 0.441, 0.173, 1.909, -0.031],
  ];
  return (arms, carry, lean, sway, reach, bow, settle) => {
    load.visible = carry > 0.012;
    if (!load.visible) return;
    const gripWeight = smooth(0.011, 0.724, carry);
    load.scale.setScalar(carry);
    switch (id) {
      case 'mine': {
        // First cradle the bag, then heave the heavy end onto the shoulder.
        // On putting it down the left hand comes back underneath it.
        const lift = smooth(0.097, 0.975, settle);
        const [x, y, z, theta, slant] = spline(shoulderLift, lift * 5);
        load.rotation.set(theta - lean * smooth(0.44, 1, lift), 0, slant);
        gripAt.set(0, 0.378, 0).applyQuaternion(load.quaternion);
        load.position.set(x, y, z).sub(gripAt);
        gripOther.set(-0.158, 0.097, -0.054).applyQuaternion(load.quaternion).add(load.position);
        grip(arms[1], x + 0.048, y - 0.031, z + 0.006, gripWeight);
        // Carry the lower hand out in front of the leather bib before
        // letting it drop back into the walk.
        const letGo = smooth(0.238, 0.503, lift);
        grip(
          arms[0],
          mix(gripOther.x, -0.309, letGo),
          mix(gripOther.y, 0.036, letGo),
          Math.max(gripOther.z, 0.263 - 0.076 * letGo),
          gripWeight * (1 - smooth(0.454, 0.73, lift)),
        );
        break;
      }
      case 'press': {
        const y = 0.172 + 0.016 * sway - 0.128 * bow;
        load.rotation.set(-lean - 0.047 * reach, 0.15, 0.023 * sway);
        load.position.set(-0.201, y, 0.254);
        handQ.multiplyQuaternions(load.quaternion, palmUp);
        grip(arms[0], -0.201, y - 0.066, 0.249, gripWeight, handQ);
        break;
      }
      case 'drill': {
        const angle = -0.242 * reach - 0.058 * bow - lean;
        const y = 0.106 + 0.013 * sway - 0.038 * bow;
        load.rotation.set(angle, -0.246, 0.178 * sway - 0.073);
        gripAt.set(0, 0.267, 0).applyQuaternion(load.quaternion);
        load.position.set(0.274, y, 0.174).sub(gripAt);
        grip(arms[1], 0.274, y, 0.174, gripWeight);
        break;
      }
      case 'works': {
        const y = 0.092 - 0.079 * bow;
        load.rotation.set(-lean - 0.019, 0.12 + 0.071 * reach, 0.063 * sway);
        load.position.set(0, y, 0.294);
        for (const pair of arms)
          grip(pair, pair.s * 0.14, y + 0.071 + pair.s * 0.008 * sway, 0.257, gripWeight);
        break;
      }
    }
  };
}
