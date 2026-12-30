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
const neutral = new Quaternion(),
  handQ = new Quaternion(),
  offset = vec();
export function grip({ arm, elbow, s, wrist: handJoint, hand }, x, y, z, amount, orientation) {
  if (amount <= 0) return;
  const upper = -elbow.position.y,
    lower = -handJoint.position.y + (orientation ? 0 : hand);
  wrist.set(x, y, z).sub(arm.position);
  if (orientation) wrist.sub(offset.set(0, -hand, 0).applyQuaternion(orientation));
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
  if (orientation) {
    inv.multiplyQuaternions(shoulderQ, elbowQ).invert();
    handJoint.quaternion.slerp(inv.multiply(orientation), amount);
  } else {
    // The solver counted the palm as part of the forearm. Cancel
    // the free wrist swing while the fingers are holding a handle.
    handJoint.quaternion.slerp(neutral, amount);
  }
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

const handleHeight = 0.267;
const hookRotation = new Quaternion(),
  hook = vec(),
  scale = vec();

// After posing Viola, use her existing basket for the transfer. Transform
// the cart grip into spine space so the handle stays put as she turns.
export function liftBasket(load, gripPoint, rotation, arrival) {
  const carry = load.visible ? load.scale.x : 0;
  if (carry >= 1) return;
  const waiting = 0.895 * smooth(0.025, 0.495, arrival);
  if (waiting < 0.012 && !carry) return;
  hook.copy(gripPoint);
  hook.y -= handleHeight * waiting * load.parent.getWorldScale(scale).x;
  load.parent.worldToLocal(hook);
  load.parent.getWorldQuaternion(hookRotation).invert().multiply(rotation);
  load.visible = true;
  load.position.lerp(hook, 1 - carry);
  load.position.y += 0.046 * Math.sin(Math.PI * carry);
  load.quaternion.slerp(hookRotation, 1 - carry);
  load.scale.setScalar(mix(waiting, 1, carry));
}

export function deliveryProp(body, id) {
  const load = joint(body);
  load.name = 'Delivery';
  const product = parcel(load, id);
  if (!product) {
    load.visible = false;
    return null;
  }
  const scale = { mine: 0.703, press: 0.554, drill: 0.513, works: 0.502 }[id];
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
        [0, handleHeight, 0],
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
  // Work in the load's local frame so the hands follow the actual
  // handles through the turn, the pickup and the size fade.
  const gripAt = vec(),
    gripOther = vec();
  // Path of the tied neck of the sack, in the miller's chest frame.
  // The sack swings round his cheek, rolls across the outside of his
  // shoulder and comes to rest behind the right ear.
  const tie = 0.58 * scale * 0.813;
  const shoulderLift = [
    [0.052, 0.313, 0.322, -0.037, 0.077],
    [0.132, 0.334, 0.318, 0.071, 0.014],
    [0.222, 0.358, 0.263, 0.322, 0.083],
    [0.298, 0.385, 0.191, 0.911, 0.088],
    [0.301, 0.397, 0.155, 1.581, 0.029],
    [0.278, 0.389, 0.163, 1.871, -0.042],
  ];
  const placeGrip = (target, x, y, z) =>
    target.set(x, y, z).multiplyScalar(load.scale.x).applyQuaternion(load.quaternion).add(load.position);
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
        gripAt.set(0, tie * carry, 0).applyQuaternion(load.quaternion);
        load.position.set(x, y, z).sub(gripAt);
        placeGrip(gripAt, 0.069, tie - 0.009, -0.026);
        placeGrip(gripOther, -0.151, 0.102, -0.061);
        grip(arms[1], gripAt.x, gripAt.y, gripAt.z, gripWeight);
        // Carry the lower hand out in front of the leather bib before
        // letting it drop back into the walk.
        const letGo = smooth(0.238, 0.503, lift);
        grip(
          arms[0],
          mix(gripOther.x, -0.309, letGo),
          mix(gripOther.y, 0.036, letGo),
          Math.max(gripOther.z, 0.216 - 0.047 * letGo),
          gripWeight * (1 - smooth(0.454, 0.73, lift)),
        );
        break;
      }
      case 'press': {
        const y = 0.159 + 0.011 * sway - 0.029 * bow;
        load.rotation.set(-lean - 0.047 * reach, 0.15, 0.023 * sway);
        load.position.set(-0.203, y, 0.237 - 0.091 * bow);
        handQ.multiplyQuaternions(load.quaternion, palmUp);
        placeGrip(gripAt, 0, -0.064, 0);
        grip(arms[0], gripAt.x, gripAt.y, gripAt.z, gripWeight, handQ);
        break;
      }
      case 'drill': {
        const angle = -0.242 * reach - 0.058 * bow - lean;
        const y = 0.106 + 0.013 * sway - 0.038 * bow;
        load.rotation.set(angle, -0.246, 0.178 * sway - 0.073);
        gripAt.set(0, handleHeight * carry, 0).applyQuaternion(load.quaternion);
        load.position.set(0.274, y, 0.174).sub(gripAt);
        grip(arms[1], 0.274, y, 0.174, gripWeight);
        break;
      }
      case 'works': {
        const y = 0.089 - 0.066 * bow;
        load.rotation.set(-lean - 0.019, 0.12 + 0.071 * reach, 0.063 * sway);
        load.position.set(0, y, 0.285 - 0.048 * bow);
        for (const pair of arms) {
          placeGrip(gripAt, pair.s * 0.148, 0.062, -0.023);
          grip(pair, gripAt.x, gripAt.y, gripAt.z, gripWeight);
        }
        break;
      }
    }
  };
}
