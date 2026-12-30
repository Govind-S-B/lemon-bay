import { mix, smooth, TAU } from '../../scenery/core.js';
import { holdAt } from '../objects/carry.js';
import { pulse, ramp } from './steps.js';

// On the way out, draw steamed milk from the boiler and take a measured
// step back before turning. On the way in, dock the empty pot on its tray.
const deck = 0.263;
const home = [1.065, deck, -0.349];
const tray = { x: 0.516, y: 0.938, z: -0.477, travel: 0.335 };
const lane = 1.389;
const table = { x: 1.183, z: 0.465 };
const walkLength = Math.hypot(lane - table.x, tray.z - table.z);
const heading = Math.atan2(table.x - lane, table.z - tray.z);
const duration = 15.172;

export function coffeeShift({ shop, root, limbs, who, scale }) {
  const vessel = shop.getObjectByName('Enamel milk pot');
  const valve = shop.getObjectByName('Steam valve');
  const torso = root.getObjectByName('Spine');
  const head = root.getObjectByName('Look');
  const stride = who.stride * 0.74;
  const handSpace = 0.303 * scale + 0.032;
  const pickup = tray.x + tray.travel + handSpace;
  const shoulder = deck + who.shoulder * 0.001 * scale;
  function sample(t) {
    const tap = pulse(t, 0.253, 0.801, 1.886, 2.321);
    const press = pulse(t, 0.876, 1.213, 1.693, 1.894);
    const brew = pulse(t, 1.006, 1.33, 2.276, 2.535);
    const extend = pulse(t, 2.597, 3.288, 4.192, 4.988) + pulse(t, 11.468, 12.15, 13.869, 14.586);
    const wand = pulse(t, 2.474, 2.868, 14.258, 14.839);
    const trayX = tray.x + tray.travel * extend;
    const grip = pulse(t, 2.793, 3.269, 13.135, 13.756);
    const lift = pulse(t, 3.317, 3.886, 12.644, 13.072);
    const sidestep = pulse(t, 2.131, 2.888, 13.795, 14.562);
    const retreat = ramp(t - 3.601, 0.746),
      approach = ramp(t - 12.079, 0.754);
    const alongside = ramp(t - 4.603, 1.435),
      back = ramp(t - 10.312, 1.45);
    const away = retreat.distance - approach.distance;
    const travel = alongside.distance - back.distance;
    const turn = smooth(4.114, 4.78, t),
      present = smooth(9.007, 9.418, t);
    const reverse = smooth(9.943, 10.742, t),
      atTray = smooth(11.546, 12.25, t);
    const yaw =
      ((turn - 1 + 0.5 * present + 1.5 * reverse + atTray) * Math.PI) / 2 +
      heading * (pulse(t, 4.383, 4.897, 5.671, 6.202) + pulse(t, 10.234, 10.739, 11.347, 11.826));
    const x = mix(mix(mix(home[0], pickup, sidestep), lane, away), table.x, travel);
    const z = mix(mix(home[2], tray.z, sidestep), table.z, travel);
    const distance =
      (lane - pickup) * (approach.distance - retreat.distance) +
      walkLength * (alongside.distance + back.distance);
    const angle = (distance * TAU * shop.scale.x) / stride;
    const pivot = Math.sin(Math.PI * (turn + present + reverse + atTray + sidestep));
    const walk = Math.max(
      retreat.speed * 0.598,
      approach.speed * 0.598,
      alongside.speed,
      back.speed,
      Math.abs(pivot) * 0.377,
    );
    // Raise the pot at the table and trace two lobes with a small wrist
    // turn before presenting the finished heart to the street.
    const strideCarry = pulse(t, 4.134, 4.946, 11.172, 12.05);
    const raise = pulse(t, 5.537, 6.481, 8.731, 9.284);
    const tilt = pulse(t, 6.139, 6.767, 8.215, 8.771);
    const pour = pulse(t, 6.658, 6.843, 8.158, 8.374);
    const draw = smooth(6.604, 8.41, t);
    const milk = smooth(1.103, 2.517, t) * (1 - draw);
    const heart = smooth(6.673, 8.322, t) * (1 - smooth(12.452, 14.978, t));
    const smile = pulse(t, 9.021, 9.399, 9.761, 10.221);
    const bearing = yaw + 0.102 * Math.sin(2 * TAU * draw) * smooth(0, 0.538, draw);
    const reach = mix(handSpace, 0.327 * scale + 0.02, strideCarry) - 0.033 * raise;
    const level = mix(0.949, shoulder - 0.076 + 0.012 * Math.sin(2 * angle) * walk, strideCarry);
    const pot = {
      x: mix(trayX, x + reach * Math.sin(bearing), lift),
      y: mix(tray.y, mix(level, Math.min(0.933, shoulder + 0.119), raise), lift),
      z: mix(tray.z, z + reach * Math.cos(bearing), lift),
      yaw: bearing,
      pitch: 0.476 * tilt,
    };
    return {
      x,
      y: deck,
      z,
      yaw,
      walk,
      stride: angle + 1.705 * (turn + present + reverse + atTray + sidestep),
      stepLength: (stride * who.scale) / scale,
      carry: grip,
      busy: tap,
      bow:
        0.105 * tap +
        mix(0.039, -0.119, smooth(0.931, 1, scale)) * raise +
        0.107 * pulse(t, 9.307, 9.495, 9.634, 9.82),
      cheer: 0.906 * pulse(t, 9.335, 9.464, 9.669, 9.789),
      look: 0.349 * tap + 0.221 * raise + 0.158 * Math.sin((5 * TAU * t) / duration) * (1 - tilt),
      service: { pot, trayX, grip, tap, press, brew, pour, heart, raise, milk, smile, wand },
    };
  }
  function update({ grip, tap, raise, smile }) {
    head.rotation.x += -0.151 * grip + 0.027 * tap + 0.067 * raise - 0.182 * smile;
    for (const arm of limbs) {
      if (arm.s > 0) holdAt(torso, arm, valve, 0, 0.017, 0, tap);
      holdAt(torso, arm, vessel, 0.133 * arm.s, -0.018, -0.108, grip);
    }
  }
  return {
    duration,
    sample,
    update,
    exit: [home, [1.454, deck, -0.349], [1.67, 0.104, -0.349], [1.94, 0.04, -0.349]],
  };
}
