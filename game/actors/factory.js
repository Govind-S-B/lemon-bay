import { TAU, clamp, mix, smooth } from '../../scenery/core.js';
import { loadingBay } from '../objects/mill.js';
import { walkPath } from '../routes.js';
import { holdAt } from '../objects/carry.js';
import { pulse, ramp, turn } from './steps.js';

const { bottom, top, floor, steps, shelf, hopper } = loadingBay;
const rise = floor / steps,
  tread = (top - bottom) / steps;
const low = bottom + tread / 2,
  high = top - tread / 2;
const x = 1.478,
  rest = 0.355,
  ground = [0.824, 0.04, -1.799];
const entry = walkPath([
  [ground[0], ground[2]],
  [x, low],
]);
const landing = walkPath([
  [x, high],
  [x, -0.337],
  [1.403, -0.239],
  [1.25, -0.209],
  [1.074, -0.22],
  [0.953, -0.271],
  [0.844, -0.389],
  [0.788, shelf[2]],
]);
const toHopper = walkPath([
  [0.788, shelf[2]],
  [0.851, -0.314],
  [0.968, -0.217],
  [1.061, -0.206],
  [1.229, -0.25],
  [hopper, -0.26],
]);
const quarter = Math.PI / 2;

// Traverse the landing in both directions. Finish each turn before handling
// the scoop so that a load stays clear of the loft post and the guard rail.
function walk(line, t, duration, back, heading, facing) {
  const { distance, speed } = ramp(t, duration);
  const p = line.sample((back ? 1 - distance : distance) * line.length);
  const angle = p.yaw + (back ? Math.PI : 0);
  const pivot = Math.min(0.546, duration * 0.5);
  const start = smooth(0, pivot, t),
    stop = smooth(duration - pivot, duration, t);
  return {
    x: p.x,
    y: floor,
    z: p.z,
    yaw: turn(turn(heading, angle, start), facing, stop),
    walk: speed,
    distance: distance * line.length,
  };
}

function stairFlight(t, duration, descending) {
  const { distance, speed } = ramp(t, duration);
  const stair = (descending ? 1 - distance : distance) * (steps - 1);
  const support = Math.floor(stair);
  const h = support + smooth(0.236, 1, stair - support);
  return {
    x,
    y: (h + 1) * rise + 0.005,
    z: low + stair * tread,
    yaw: descending ? Math.PI : 0,
    walk: speed * 0.749,
    distance: distance * tread * (steps - 1),
    stair,
    direction: descending ? -1 : 1,
  };
}

// Each planted boot belongs to one tread. During recovery it clears both
// nosings before the knee straightens. Play the same contacts backwards
// on descent, with the toes pointing the other way.
function climb(leg, height, stair, dir, scale, who, weight) {
  const { thigh, shin, foot, s, sole } = leg;
  const side = s < 0 ? 1 : 0;
  // Each leg releases a little after the weight transfers to the other.
  const release = 0.396;
  const last = 2 * Math.floor((stair + 1 - release - side) / 2) + side;
  const a = Math.max(0, last),
    b = Math.min(steps - 1, last + 2);
  const start = Math.max(0, last + release),
    end = Math.min(steps - 1, last + 1 + release);
  const stride = b - a;
  const u = stride ? clamp((stair - start) / (end - start)) : 0;
  const along = stride === 1 ? smooth(0.403, 1, u) : smooth(0.193, 0.596, u) + smooth(0.773, 1, u);
  const up = stride === 1 ? smooth(0, 0.54, u) : smooth(0, 0.249, u) + smooth(0.36, 0.846, u);
  const z = ((a + along - stair) * tread * dir) / scale - 0.032 * who.sole;
  const lift = (a + up + 1) * rise + 0.005 - height;
  const h = Math.max(0.025, thigh.parent.position.y - who.boot * 0.001 - lift / scale);
  const angle = -Math.atan2(z, h);
  const bend = Math.acos(clamp(Math.hypot(z, h) / ((who.hip - who.boot) * 0.001), 0.137, 0.99999));
  thigh.rotation.x = mix(thigh.rotation.x, angle - bend, weight);
  shin.rotation.x = mix(shin.rotation.x, 2 * bend, weight);
  foot.rotation.x = mix(foot.rotation.x, -angle - bend, weight);
  sole.y = mix(sole.y, z + 0.029, weight);
  sole.z = mix(sole.z, Math.abs(lift / scale), weight);
}

const approach = 0.942,
  flight = 2.692,
  crossing = 1.302,
  transfer = 1.494;
const deck = approach + flight,
  collect = deck + crossing,
  depart = collect + 1.189;
const serve = depart + transfer,
  leave = serve + 1.847,
  replace = leave + transfer;
const returnTrip = replace + 1.119,
  descend = returnTrip + crossing,
  foot = descend + flight;
const duration = foot + approach;

function position(t) {
  if (t < approach || t >= foot) {
    const back = t >= foot;
    const p = walk(entry, t - (back ? foot : 0), approach, back, back ? Math.PI : rest, back ? rest : 0);
    p.y = mix(ground[1], rise + 0.005, smooth(0.98, 1.224, p.x));
    return p;
  }
  if (t < deck || t >= descend) {
    const back = t >= descend;
    return stairFlight(t - (back ? descend : approach), flight, back);
  }
  if (t < collect || t >= returnTrip) {
    const back = t >= returnTrip;
    return walk(
      landing,
      t - (back ? returnTrip : deck),
      crossing,
      back,
      back ? -quarter : 0,
      back ? Math.PI : -quarter,
    );
  }
  const back = t >= leave;
  return walk(
    toHopper,
    t - (back ? leave : depart),
    transfer,
    back,
    back ? 0 : -quarter,
    back ? -quarter : 0,
  );
}

export function factoryShift({ shop, root, limbs, who, scale }) {
  const body = root.getObjectByName('Spine');
  const head = root.getObjectByName('Look');
  const measure = shop.getObjectByName('Grain measure');
  const stride = (who.stride * 0.722) / who.scale;

  function sample(t) {
    const p = position(t);
    const hold = pulse(t, collect + 0.103, collect + 0.492, replace + 0.558, replace + 0.989);
    const lift = pulse(t, collect + 0.497, depart - 0.081, replace + 0.077, replace + 0.552);
    const tilt = pulse(t, serve + 0.099, serve + 0.666, serve + 1.103, serve + 1.671);
    const reach =
      pulse(t, collect, collect + 0.481, collect + 0.548, depart) +
      pulse(t, replace, replace + 0.427, replace + 0.552, replace + 0.998);
    const liftClear = smooth(0.785, 0.994, p.x + 0.175 * Math.sin(p.yaw));
    const y = p.y + scale * (who.shoulder * 0.001 - 0.129) + 0.007 * Math.sin(p.distance * 18);
    const d = 0.235 * scale;
    const cup = {
      x: mix(shelf[0], p.x + d * Math.sin(p.yaw), lift),
      z: mix(shelf[2], p.z + d * Math.cos(p.yaw), lift),
      y: mix(shelf[1], mix(shelf[1] + 0.032, y, liftClear), lift),
      yaw: turn(-quarter, p.yaw, lift),
      tilt: 1.684 * tilt,
    };
    p.z += 0.072 * tilt;
    cup.y = mix(cup.y, Math.min(1.972, floor + 0.498 * scale), tilt);
    cup.z = mix(cup.z, 0.003, tilt);
    const pouring = t - serve;
    const service = {
      t,
      cup,
      hold,
      stair: p.stair,
      direction: p.direction,
      rail: p.stair == null ? 0 : pulse(p.stair, 0.148, 1.285, steps - 2.232, steps - 1.186),
      // Draw both feet together as the worker turns onto a narrow tread.
      align:
        pulse(t, approach - 0.208, approach, deck, deck + 0.208) +
        pulse(t, descend - 0.208, descend, foot, foot + 0.208),
      supply: pulse(t, deck + 0.27, deck + 0.44, collect - 0.284, collect - 0.16),
      fill: pulse(t, deck + 0.337, collect - 0.143, serve + 0.414, serve + 1.15),
      tip: pulse(pouring, 0.396, 0.5, 1.08, 1.204),
      bin: pulse(pouring, 0.489, 0.735, 1.112, 1.478),
      discharge: pouring - 0.531,
      flour: pulse(pouring, 1.224, 1.612, 5.066, 5.53),
    };
    const onSteps = p.stair != null;
    return {
      x: p.x,
      y: p.y,
      z: p.z,
      yaw: p.yaw,
      walk: p.walk,
      stride: onSteps ? p.stair * Math.PI : (p.distance * TAU) / (stride * scale),
      stepLength: onSteps ? (2 * tread * who.scale) / scale : stride * who.scale,
      carry: hold,
      busy: p.direction === 1 ? service.rail : 0,
      bow: 0.131 * reach + 0.069 * tilt,
      look: 0.081 * Math.sin(3.9 * t) * p.walk - 0.092 * tilt,
      service,
    };
  }

  function update({ hold, stair, direction, cup, align, rail }) {
    head.rotation.x += 0.068 * hold + 0.058 * cup.tilt;
    if (direction < 0) head.rotation.x += 0.323 * pulse(stair, 0, 1, steps - 2, steps - 1);
    for (const limb of limbs) {
      if (align > 0) {
        const level = stair ?? (root.position.y > floor / 2 ? steps - 1 : 0);
        climb(limb, root.position.y, level, direction ?? 1, scale, who, align);
        if (limb.s === direction) {
          const z = root.position.z - 0.026;
          // The palm rests a glove thickness above the rail's centerline.
          holdAt(body, limb, shop, 1.724, 0.777 + (z + 1.775) * 1.025 - loadingBay.lower, z, rail);
        }
      }
      holdAt(body, limb, measure, limb.s * 0.131, 0, 0, hold);
    }
  }

  // Finish a stair flight or a pour before stopping for a greeting.
  function finishMotion(t) {
    return (
      (t >= approach && t < deck) ||
      (t >= descend && t < foot) ||
      (t >= deck + 0.27 && t < collect - 0.143) ||
      (t >= serve + 0.099 && t < leave)
    );
  }

  return { duration, sample, update, finishMotion, exit: [ground, [ground[0], 0.04, -1.94]] };
}
