import { smooth, mix, TAU } from '../../scenery/core.js';
import { walkPath } from '../routes.js';
import { ramp, turn } from './steps.js';

export const employeeScale = 0.898;

// The alternate stand designs in the workshop have an outdoor tray
// instead of the hand press and service counter in Lemon Bay.
const a = [1.636, 0.038, -0.91, -2.12],
  b = [1.582, 0.038, 1.188, 0.37];
const line = walkPath([
  [a[0], a[2]],
  [1.623, -0.124],
  [b[0], b[2]],
]);
export function standShift({ sequence, shop, who }) {
  const length = line.length * shop.scale.x;
  const speed = 1.015 + 0.082 * Math.sin(sequence * 2.279);
  const hold = 2.038;
  const trip = length / speed + 0.31;
  const span = hold + trip;
  const stride = who.stride * 0.756;
  function sample(time) {
    const outward = time < span;
    const at = outward ? a : b;
    const u = time % span;
    const { distance, speed } = ramp(u - hold, trip);
    const progress = outward ? distance : 1 - distance;
    const { x, z, yaw } = line.sample(progress * line.length);
    const heading = yaw + (outward ? 0 : Math.PI);
    const arrive = smooth(0, 0.583, u),
      leave = smooth(hold - 0.604, hold, u);
    const facing = turn(turn(heading + Math.PI, at[3], arrive), heading, leave);
    const pivot = Math.sin(Math.PI * arrive) + Math.sin(Math.PI * leave);
    const transfer = smooth(0.724, 1.204, u);
    const carry = outward ? transfer : 1 - transfer;
    const reach = smooth(0.5, 0.847, u) * (1 - smooth(0.939, 1.409, u));
    const strideAngle = ((distance * length) / stride) * TAU;
    const floor = smooth(0.14, 0.81, progress);
    return {
      x,
      z,
      y: mix(a[1], b[1], floor),
      yaw: facing,
      stride: strideAngle + pivot * 1.47,
      stepLength: stride / employeeScale,
      walk: speed + 0.266 * pivot,
      carry,
      bow: 0.321 * reach,
      look: 0.119 * Math.sin(1.87 * time + sequence),
    };
  }
  return { sample, duration: span * 2, exit: [a.slice(0, 3), [1.94, 0.04, -0.91]] };
}
