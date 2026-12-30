import { clamp, smooth, mix, TAU } from '../../scenery/core.js';
import { pulse, ramp, turn } from './steps.js';
import { employeeScale } from './duty.js';
import { holdAt } from '../objects/carry.js';

const landing = [1.468, 0.177, -0.418];
const desk = { x: 0.335, y: 0.556, z: landing[2] };
const east = Math.PI / 2;
const sidestep = 0.133,
  retreat = 0.132;

// Collect the day's papers from the bench inside the lobby, inspect the
// seal in daylight and walk down the flagstones to the collection box.
export function towerShift({ shop, root, limbs, who, scale }) {
  const slot = shop.getObjectByName('Dispatch box').position;
  const packet = shop.getObjectByName('Sealed packet');
  const signal = shop.getObjectByName('Outgoing mail');
  const body = root.getObjectByName('Spine'),
    head = root.getObjectByName('Look');
  // Set a longer arm a little further back, clear of the near lip.
  const setback = 2.75 * Math.max(0, 0.001 * who.arm * scale - 0.1);
  const stop = slot.z - 0.31 - setback;
  const inside = desk.x + 0.245;
  const stride = who.stride * 0.756;
  const toBox = Math.hypot(landing[0] - slot.x, stop - landing[2]);
  const toDoor = Math.hypot(landing[0] - slot.x - sidestep, stop + setback - retreat - landing[2]);

  function sample(t) {
    const enter = ramp(t - 0.68, 1.45),
      leave = ramp(t - 3.818, 1.434);
    const out = ramp(t - 6.528, 1.693),
      back = ramp(t - 11.957, 1.802);
    const office = enter.distance - leave.distance;
    const lane = out.distance - back.distance;
    const distance =
      (landing[0] - inside) * (enter.distance + leave.distance) +
      toBox * out.distance +
      toDoor * back.distance;
    // Sidestep to the right to raise the flag only after both leaves close.
    const side = smooth(9.331, 9.836, t);
    const x = mix(mix(landing[0], inside, office), slot.x, lane) + sidestep * side * (1 - back.distance);
    const y = landing[1] + 0.044 * smooth(0.24, 0.531, office);
    const pull = smooth(9.934, 10.485, t);
    const away = smooth(10.81, 11.439, t);
    const stepBack = 0.045 * pull + (retreat - 0.045) * away;
    const z = mix(landing[2], stop, lane) + (setback * side - stepBack) * (1 - back.distance);

    const arrive = smooth(0.065, 0.851, t),
      turnOut = smooth(3.021, 3.894, t);
    const towardBox = smooth(5.097, 5.884, t),
      turnBack = smooth(11.244, 12.152, t);
    const home = smooth(13.47, 14.284, t);
    let yaw = turn(0.824, -east, arrive);
    yaw = turn(yaw, east, turnOut);
    yaw = turn(yaw, -0.128, towardBox);
    yaw = turn(yaw, 0, smooth(7.82, 8.273, t));
    yaw = turn(yaw, Math.PI, turnBack);
    yaw = turn(yaw, 0.824, home);
    const turns = arrive + turnOut + towardBox + side + away + turnBack + home;
    const pivot = Math.sin(Math.PI * turns);
    const strideAngle = TAU * ((distance * shop.scale.x) / stride + turns * 0.717 - 0.862 * away);
    const pace = enter.speed + leave.speed + out.speed + back.speed;
    const walk = pace + 0.29 * Math.abs(pivot) * (1 - pace);

    const carry = pulse(t, 2.042, 2.538, 8.938, 9.23);
    const check = pulse(t, 5.59, 6.013, 6.182, 6.615);
    const pickup = smooth(2.559, 2.984, t);
    const deposit = smooth(8.255, 8.921, t);
    const fall = clamp((t - 8.995) / 0.312);
    const bow = pulse(t, 1.945, 2.458, 2.663, 3.013) + pulse(t, 8.281, 8.811, 9.092, 9.547);
    const ready = smooth(7.275, 7.76, t);
    const reach = (0.242 + 0.021 * check + 0.09 * ready) * scale;
    const high =
      y +
      scale * (who.shoulder * 0.001 - 0.121 + 0.043 * check) +
      walk * 0.015 * Math.sin(strideAngle * 2) +
      0.019 * (1 - smooth(3.62, 4.02, t));
    // Lift before walking the leading edge over the rim.
    const over = mix(high, slot.y + 0.066, ready);
    const held = (a, v, b) => mix(mix(a, v, pickup), b, deposit);
    const letter = {
      x: held(desk.x, x + reach * Math.sin(yaw), slot.x),
      y: held(desk.y, over, slot.y + 0.073) + 0.018 * Math.sin(Math.PI * deposit) - 0.312 * fall * fall,
      z: held(desk.z, z + reach * Math.cos(yaw), slot.z),
      yaw: held(-east, yaw, 0),
      tilt: -0.33 * check,
    };
    // After the doors meet the next sealed packet waits inside.
    if (t > 10.34) Object.assign(letter, desk, { yaw: -east });
    const raise = pulse(t, 9.407, 9.91, 10.508, 10.977);
    const service = {
      carry,
      check,
      letter,
      door: pulse(t, 0.147, 0.906, 5.053, 5.804),
      lid: pulse(t, 8.951, 9.212, 9.447, 9.783),
      raise,
      flag: 1 - smooth(1.173, 1.65, t) + pull,
    };
    return {
      x,
      y,
      z,
      yaw,
      walk,
      stride: strideAngle,
      stepLength: stride / employeeScale,
      carry: carry + 0.19 * raise,
      bow: 0.324 * bow + 0.18 * raise + 0.15 * pulse(t, 10.76, 10.94, 10.99, 11.266),
      look: -0.175 * check + 0.626 * pulse(t, 9.182, 9.739, 10.444, 10.931),
      service,
    };
  }

  function update({ carry, check, raise }) {
    head.rotation.x += 0.13 * carry + 0.33 * check + 0.215 * raise;
    for (const arm of limbs) {
      holdAt(body, arm, packet, arm.s * 0.115, 0, -0.067, carry);
      if (arm.s > 0) holdAt(body, arm, signal, 0.047, 0.019, -0.11, raise);
    }
  }

  return {
    duration: 14.415,
    sample,
    update,
    // Once released, let the envelope fall and the springs close the
    // slot, even if the clerk is greeted or goes off duty mid-drop.
    finishMotion: (t) => t >= 8.938 && t < 9.783,
    exit: [
      landing,
      [1.641, 0.17, landing[2]],
      [1.773, 0.117, landing[2]],
      [1.832, 0.117, landing[2]],
      [1.94, 0.04, landing[2]],
    ],
  };
}
