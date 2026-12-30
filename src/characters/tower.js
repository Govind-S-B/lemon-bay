import { clamp, smooth, mix, TAU } from '../rendering/meshes.js';
import { pulse, arc, ramp, station, grasp } from './steps.js';
import { employeeScale } from './duty.js';

const door = 1.468, floor = 0.177, row = -0.418;
const east = Math.PI / 2;
const desk = { x: 0.335, y: 0.556, z: row, yaw: -east, tilt: -0 };
const sidestep = 0.133,
  retreat = 0.132;

const exit = [
  [door, floor, row],
  [1.641, 0.17, row],
  [1.773, 0.117, row],
  [1.832, 0.117, row],
  [1.94, 0.04, row],
];
// Let the envelope drop and the slot close before pausing.
const finishMotion = (t) => t >= 8.938 && t < 9.783;

// Collect the packet inside and inspect its seal on the way to the box.
export function towerShift({ shop, root, limbs, who, scale }) {
  const [head, box, packet, signal] = station(
    root, shop, 'Dispatch box', 'Sealed packet', 'Outgoing mail',
  );
  const slot = box.position;
  // Allow room for long arms over the rim.
  const setback = 2.75 * Math.max(0, 0.001 * who.arm * scale - 0.1);
  const stop = slot.z - 0.31 - setback;
  const inside = desk.x + 0.245;
  const stride = who.stride * 0.756;
  const toBox = Math.hypot(door - slot.x, stop - row);
  const toDoor = Math.hypot(door - slot.x - sidestep, stop + setback - retreat - row);

  function sample(t) {
    const enter = ramp(t - 0.68, 1.45),
      leave = ramp(t - 3.818, 1.434);
    const out = ramp(t - 6.528, 1.693),
      back = ramp(t - 11.957, 1.802);
    const office = enter.distance - leave.distance;
    const lane = out.distance - back.distance;
    const distance =
      (door - inside) * (enter.distance + leave.distance) +
      toBox * out.distance +
      toDoor * back.distance;
    // Sidestep to the flag after both leaves close.
    const side = smooth(9.331, 9.836, t);
    const x = mix(mix(door, inside, office), slot.x, lane) + sidestep * side * (1 - back.distance);
    const y = floor + 0.044 * smooth(0.24, 0.531, office);
    const pull = smooth(9.934, 10.485, t);
    const away = smooth(10.81, 11.439, t);
    const stepBack = 0.045 * pull + (retreat - 0.045) * away;
    const z = mix(row, stop, lane) + (setback * side - stepBack) * (1 - back.distance);

    const arrive = smooth(0.065, 0.851, t),
      turnOut = smooth(3.021, 3.894, t);
    const towardBox = smooth(5.097, 5.884, t),
      turnBack = smooth(11.244, 12.152, t);
    const home = smooth(13.47, 14.284, t);
    // Each turn is at most half a circle.
    let yaw = mix(0.824, -east, arrive);
    yaw = mix(yaw, east, turnOut);
    yaw = mix(yaw, -0.128, towardBox);
    yaw = mix(yaw, 0, smooth(7.82, 8.273, t));
    yaw = mix(yaw, Math.PI, turnBack);
    yaw = mix(yaw, 0.824, home);
    const turns = arrive + turnOut + towardBox + side + away + turnBack + home;
    const pivot = arc(turns);
    const strideAngle = TAU * ((distance * shop.scale.x) / stride + turns * 0.717 - 0.862 * away);
    const pace = enter.speed + leave.speed + out.speed + back.speed;
    const walk = pace + 0.29 * Math.abs(pivot) * (1 - pace);

    const carry = pulse(t, 2.042, 2.538, 8.938, 9.23);
    const check = pulse(t, 5.59, 6.013, 6.182, 6.615);
    const bow = pulse(t, 1.945, 2.458, 2.663, 3.013) + pulse(t, 8.281, 8.811, 9.092, 9.547);
    // Reset the packet behind closed doors.
    const pickup = smooth(2.559, 2.984, t);
    let letter = desk;
    if (pickup && t <= 10.34) {
      const deposit = smooth(8.255, 8.921, t);
      const fall = clamp((t - 8.995) / 0.312);
      const ready = smooth(7.275, 7.76, t);
      const reach = (0.242 + 0.021 * check + 0.09 * ready) * scale;
      const high =
        y + scale * (who.shoulder * 0.001 - 0.121 + 0.043 * check) +
        walk * 0.015 * Math.sin(strideAngle * 2) +
        0.019 * (1 - smooth(3.62, 4.02, t));
      // Lift before walking the leading edge over the rim.
      const over = mix(high, slot.y + 0.066, ready);
      const held = (a, v, b) => mix(mix(a, v, pickup), b, deposit);
      letter = {
        x: held(desk.x, x + reach * Math.sin(yaw), slot.x),
        y: held(desk.y, over, slot.y + 0.073) + 0.018 * arc(deposit) - 0.312 * fall * fall,
        z: held(desk.z, z + reach * Math.cos(yaw), slot.z),
        yaw: held(desk.yaw, yaw, 0),
        tilt: -0.33 * check,
      };
    }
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
    grasp(limbs, 0, packet, carry, 0.115, 0, -0.067);
    grasp(limbs, 1, signal, raise, 0.047, 0.019, -0.11);
  }

  return { duration: 14.415, sample, update, exit, finishMotion };
}
