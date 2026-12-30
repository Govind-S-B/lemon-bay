import { hash, mix, smooth, TAU } from '../../scenery/core.js';
import { holdAt } from '../objects/carry.js';
import { walkPath } from '../routes.js';
import { pulse, ramp, turn } from './steps.js';

// The baker stands alongside the peel. Walking backwards lets the blade
// ride the oven rails until its load is clear of the arch.
const door = [-0.902, 0.941],
  handle = [0.242, 1.145],
  crock = [-0.423, 1.141];
const travel = 0.717;
const toOven = walkPath([
  door,
  [-0.692, 1.19],
  [-0.493, 1.328],
  [-0.274, 1.386],
  [-0.085, 1.383],
  [0.066, 1.332],
  [0.157, 1.247],
  handle,
]);
const toCrock = walkPath([
  [handle[0], handle[1] + travel],
  [0.032, 1.78],
  [-0.182, 1.646],
  [-0.354, 1.43],
  [-0.414, 1.266],
  crock,
]);
const duration = 16.46;
const awayFromPeel = toCrock.sample(0).yaw;
const peelYaw = 1.648;
const shaking = (t) => pulse(t, 7.546, 7.821, 8.595, 8.874);

export function pizzaShift({ shop, root, limbs, who, scale, sequence = 1 }) {
  const body = root.getObjectByName('Spine');
  const head = root.getObjectByName('Look');
  const peel = shop.getObjectByName('Pizza peel');
  const spoon = shop.getObjectByName('Parmesan spoon');
  const beat = 0.27 + 0.088 * hash(sequence, 34);
  // A longer torso needs room beside the shaft. A smaller one can
  // come up to the edge of the shelf without stretching an elbow.
  const stance = 0.39 * (0.912 - scale);
  const floor = 0.116;
  const exit = [
    [door[0], floor, door[1]],
    [-0.889, 0.114, 1.253],
    [-0.855, 0.075, 1.458],
    [-0.855, 0.04, 1.722],
    [-0.855, 0.04, 1.94],
  ];

  function sample(t) {
    // Follow the same route home after sprinkling. The spoon tips and
    // releases its contents only once, at the midpoint of this trip.
    const back = t > duration / 2;
    const u = back ? duration - t : t;
    const near = ramp(u - 0.259, 1.45);
    const draw = ramp(u - 2.279, 1.134);
    const aside = ramp(u - 4.235, 1.232);
    const season = ramp(u - 6.68, 0.812);
    const grip = pulse(u, 1.743, 2.185, 3.658, 4.047);
    const twist = pulse(u, 1.681, 2.255, 3.434, 4.022);
    const scoop = smooth(5.692, 6.137, u);
    const lift = smooth(6.196, 6.638, u);
    const shake = shaking(t);
    // Each cook taps at a slightly different pace. A pinch falls
    // on every downbeat.
    const sprinkle = (t - duration * 0.5) / beat + 1.25;
    const tap = -shake * Math.cos(TAU * sprinkle);
    const cheese = pulse(t, 6.14, 6.36, 13.392, 14.22);
    const inspect = pulse(u, 3.429, 3.864, 4.002, 4.436);
    const reach = pulse(u, 5.688, 6.143, 6.337, 6.783);
    const approaching = u < 4.041;
    // Plant a boot on the first board before returning to a natural stride.
    const stride = approaching ? 0.565 : who.stride * 0.746;
    const leg = approaching ? toOven : toCrock;
    const progress = (approaching ? near : aside).distance;
    const { x, z, yaw } = leg.sample(progress * leg.length);
    const extension = travel * draw.distance;
    const walk = near.speed + draw.speed + aside.speed + 0.737 * season.speed;
    // Walk forwards on both legs. Only the pull and the step away
    // from the pie retrace a stride in reverse.
    const strides =
      ((back ? 2 - progress : progress) * leg.length) / stride +
      (approaching ? -extension / 0.536 + 0.461 * twist : (0.373 * season.distance) / stride);
    // Keep one turn direction across the bend beside the doorway.
    // The shortest direction changes sides there for the homeward leg.
    const heading =
      u < 3.724
        ? mix(mix(0.591, yaw - (back ? Math.PI : 0), smooth(0.02, 0.791, u)), peelYaw, smooth(0.967, 1.78, u))
        : turn(
            turn(peelYaw, (approaching ? awayFromPeel : yaw) + (back ? Math.PI : 0), smooth(3.724, 4.588, u)),
            1.88,
            smooth(5.113, 5.661, u),
          );
    const footTurn = (Math.PI - peelYaw) * twist;
    return {
      x: x + 0.358 * season.distance + stance * (twist + scoop),
      z: z + (approaching ? extension : 0) + 0.085 * season.distance,
      y: floor + 0.098 * smooth(-0.805, -0.691, x),
      yaw: turn(heading, 1.537, smooth(6.325, 7.486, u)) + footTurn,
      walk: walk + 0.218 * (1 - walk) * Math.sin(Math.PI * twist),
      stride: TAU * strides,
      stepLength: (mix(stride, 0.536, twist) * who.scale) / scale,
      bow: 0.166 * inspect + 0.085 * reach + 0.081 * shake,
      look: 0.123 * Math.sin((t * TAU * 5) / duration) + 0.687 * grip + 0.138 * scoop,
      carry: Math.max(grip, scoop),
      service: {
        draw: draw.distance,
        extension,
        grip,
        footTurn,
        scoop,
        lift,
        reach: season.distance,
        shake,
        tap,
        sprinkle,
        cheese,
      },
    };
  }
  function update({ grip, footTurn, scoop }) {
    // Keep the feet facing the fire when stepping back, with the
    // shoulders turned to give the long handle room beside the apron.
    body.rotation.y -= footTurn;
    head.rotation.x += 0.238 * grip + 0.257 * scoop;
    for (const arm of limbs) {
      const z = arm.s > 0 ? 0.769 : 0.959;
      holdAt(body, arm, peel, 0, (z - 0.196) * 0.0363, z, grip);
      if (arm.s < 0) holdAt(body, arm, spoon, 0, 0, 0, scoop);
    }
  }
  // Let the last pinch land before stopping for a break or greeting.
  return { duration, sample, update, exit, finishMotion: (t) => shaking(t) > 0 };
}
