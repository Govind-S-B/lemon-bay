import { TAU, smooth, mix } from '../../scenery/core.js';
import { walkPath } from '../routes.js';
import { pulse, ramp, turn } from './steps.js';
import { holdAt } from '../objects/carry.js';
import { employeeScale } from './duty.js';
import { scoopRest, shelfX } from '../objects/market.js';

// Wrap around the corner post and step off the apron. Keep the handle
// below the first sloping tray, clear of the bread beside the hamper.
const cart = { x: -0.152, y: 0.106, z: 0.978, yaw: scoopRest.yaw };
const hamper = { x: 0.786, y: 0.037, z: 1.617, yaw: 2.052 };
const lane = walkPath([
  [cart.x, cart.z],
  [-0.131, 1.164],
  [-0.096, 1.347],
  [-0.061, 1.493],
  [0.022, 1.59],
  [0.173, 1.645],
  [0.372, 1.663],
  [0.591, 1.653],
  [hamper.x, hamper.z],
]);
const fillAt = 0.888,
  pourAt = 5.118;
const departure = 2.633,
  trip = 1.629,
  returning = 6.574;
const ready = { x: -0.091, y: cart.y, z: 1.597, yaw: 0.666 };
const approach = 1.578,
  work = 9.934,
  duration = work + 2 * approach;

// Leave the path free for the takings pouch. Wait facing the street
// between loads, then turn and take two steps up to the handcart.
function toCurb(t, service, shopScale) {
  const leaving = t > work;
  const u = leaving ? t - work : -t;
  if (u >= 1.529) return { ...ready, walk: 0, stride: 0, look: 0, service };
  const { distance, speed } = ramp(u - 0.329, 0.867);
  const onLane = leaving ? 0.093 : -3.048;
  const start = smooth(0.007, 0.547, u),
    finish = smooth(0.943, 1.529, u);
  const yaw = turn(turn(cart.yaw, onLane, start), ready.yaw, finish);
  const turnStep = Math.sin(Math.PI * start) + Math.sin(Math.PI * finish);
  return {
    x: mix(cart.x, ready.x, distance) + 0.063 * Math.sin(Math.PI * distance),
    y: cart.y,
    z: mix(cart.z, ready.z, distance),
    yaw,
    walk: speed + 0.209 * turnStep * (1 - speed),
    stride: TAU * (leaving ? distance : 1 - distance) + 0.983 * turnStep,
    stepLength: (0.647 * shopScale) / employeeScale,
    look: 0.292 * Math.sin(Math.PI * finish),
    service,
  };
}

export function marketShift({ shop, root, limbs, who, scale }) {
  const basket = shop.getObjectByName('Market scoop');
  const torso = root.getObjectByName('Spine');
  const head = root.getObjectByName('Look');
  const stride = who.stride * 0.747;
  const exit = [
    [ready.x, ready.y, ready.z],
    [-0.099, 0.104, 1.703],
    [-0.099, 0.04, 1.94],
  ];
  function sample(time) {
    const t = time - approach;
    // Slide out the shelf while the aisle is clear, retract it again as
    // soon as the load is lifted, and park the empty scoop between jobs.
    const present = pulse(t, -0.492, 0.133, 9.781, 10.223);
    const vacant = pulse(t, 1.966, 2.35, 8.563, 9.133);
    const rail = present * (1 - vacant);
    const fill = t - fillAt,
      pour = t - pourAt;
    const restX = shelfX(present);
    if (t < 0 || t > work) {
      const scoop = { ...scoopRest, x: restX };
      return toCurb(t, { rail, fill, pour, scoop, hands: 0, tip: 0, stock: 0 }, shop.scale.x);
    }
    const home = t > returning - 0.439;
    const age = t - (home ? returning : departure);
    const { distance, speed } = ramp(age, trip);
    const progress = home ? 1 - distance : distance;
    const p = lane.sample(progress * lane.length);
    const start = home ? hamper : cart,
      end = home ? cart : hamper;
    const depart = smooth(-0.384, 0.22, age);
    const arrive = smooth(trip - 0.238, trip + 0.372, age);
    const heading = p.yaw + (home ? Math.PI : 0);
    const facing = turn(turn(start.yaw, heading, depart), end.yaw, arrive);
    const step = (distance * lane.length * shop.scale.x * TAU) / stride;
    const ground = mix(cart.y, hamper.y, smooth(0.334, 0.449, progress));
    const hands = pulse(t, 0.228, 0.832, 9.316, 9.837);
    const lift = pulse(t, 1.767, 2.266, 8.738, 9.291);
    const tip = pulse(t, 4.746, 5.332, 5.802, 6.26);
    const atCart = pulse(t, 0.167, 0.753, 1.599, 2.276) + pulse(t, 8.784, 9.26, 9.432, 9.864);
    const stock = pulse(t, 0.756, 1.139, 1.568, 1.923);
    const inspect = pulse(t, 5.603, 5.937, 6.172, 6.488);
    // Tilt around the line joining the two hands. Pull in before turning
    // past the display, then hold the scoop over the open hamper.
    const reach = mix(0.269 * scale, 0.294, tip);
    const high =
      ground + scale * (who.shoulder * 0.001 - mix(0.125, 0.076, tip)) + 0.009 * Math.sin(step * 2) * speed;
    const clear = 0.674 - 0.333 * smooth(0.072, 0.286, progress);
    const scoop = {
      x: mix(restX, p.x + Math.sin(facing) * reach, lift),
      z: mix(scoopRest.z, p.z + Math.cos(facing) * reach, lift),
      y: mix(scoopRest.y, Math.max(high, clear), lift) + 0.021 * Math.sin(Math.PI * lift) + 0.082 * tip,
      yaw: facing,
      tilt: 1.439 * tip + 0.049 * tip * Math.sin(19 * (t - 5.43)),
    };
    return {
      x: p.x,
      y: ground,
      z: p.z,
      yaw: facing,
      carry: hands,
      walk: speed + 0.212 * (Math.sin(Math.PI * arrive) + Math.sin(Math.PI * depart)) * (1 - speed),
      stride: step,
      stepLength: stride / employeeScale,
      bow: 0.203 * atCart + 0.304 * tip + 0.118 * inspect,
      look: 0.22 * stock + 0.154 * tip,
      service: { rail, fill, pour, scoop, hands, tip, stock },
    };
  }
  function update({ hands, tip, stock }) {
    head.rotation.x += 0.086 * hands + 0.174 * tip + 0.086 * stock;
    for (const arm of limbs) holdAt(torso, arm, basket, arm.s * 0.144, 0, 0, hands);
  }
  // Gravity continues if the player greets the employee or pauses the
  // till in the middle of a toss. Finish landing before coming to rest.
  function finishMotion(time) {
    const t = time - approach;
    return (
      (t >= fillAt && t < fillAt + 0.804) ||
      (t >= pourAt - 0.213 && t < pourAt + 1.044) ||
      (t >= pourAt + 1.262 && t < pourAt + 2.654)
    );
  }
  return { duration, sample, update, exit, finishMotion };
}
