import { smooth, mix, TAU, hash } from '../rendering/meshes.js';
import { ramp, turn, pulse, arc, roundTrip, station, grasp } from './steps.js';

const lever = { x: -0.114, y: 0.211, z: 0.684 };
const nozzle = { x: 0.291, y: 0.849, z: -0.403, yaw: Math.PI / 2 };
const table = { x: 1.049, y: 0.619, z: -1.457, yaw: 1.89 };
const travel = 1.596;
const path = roundTrip([
  [lever.x, nozzle.z],
  [lever.x, -0.93],
  [-0.094, -1.115],
  [-0.034, -1.233],
  [0.057, -1.293],
  [0.206, -1.323],
  [0.389, -1.322],
  [0.604, -1.317],
], travel, 0.31, 0.257, 0.251, 0.274);
const washAt = 10.08;
const ringAt = washAt + 3.182;
const callTime = 5.967;
const restock = ringAt + callTime;
const end = restock + 1.372;

// Step down onto the stones when rounding the counter.
function aisle(actor, time, returning) {
  const { x, z, yaw, distance, speed, progress, pivot } = path(time, returning, nozzle.yaw, table.yaw);
  actor.x = x;
  actor.y = lever.y - 0.093 * smooth(0.362, 0.585, progress) - 0.05 * smooth(0.644, 0.852, progress);
  actor.z = z;
  actor.yaw = yaw;
  actor.distance = distance;
  actor.progress = progress;
  actor.walk = speed + 0.231 * pivot * (1 - speed);
}

// Washing and restocking use the same return pose by the nozzle.
const counter = {};
aisle(counter, travel + 0.4, true);

function walkToPress(actor, u, returning) {
  const { distance, speed } = ramp(u, 0.955);
  const turnIn = smooth(0, 0.369, u),
    turnOut = smooth(0.636, 1.007, u);
  actor.x = lever.x;
  actor.y = lever.y;
  actor.z = mix(lever.z, nozzle.z, returning ? 1 - distance : distance);
  actor.yaw = Math.PI / 2 + (((returning ? -1 : 1) * Math.PI) / 2) * turnIn * (1 - turnOut);
  actor.walk = speed;
  actor.distance = distance * (lever.z - nozzle.z);
}

// Lift the glass before turning and keep the rim upright.
function carryGlass(actor, who, scale, time, job) {
  aisle(actor, time, false);
  const lift = smooth(-0.686, -0.288, time);
  const set = smooth(travel + 0.279, travel + 0.688, time);
  const grip = pulse(time, -1.079, -0.704, travel + 0.707, travel + 1.061);
  const bend =
    pulse(time, -1.133, -0.741, -0.644, -0.229) +
    pulse(time, travel + 0.22, travel + 0.619, travel + 0.783, travel + 1.126);
  const held = (a, v, b) => mix(mix(a, v, lift), b, set);
  const high = actor.y + (who.shoulder * 0.001 - 0.093) * scale + 0.011 * Math.sin(actor.distance * 16);
  const level = Math.max(high, 0.891 - 0.222 * smooth(0.26, 0.58, actor.progress));
  const d = 0.284 * scale;
  job.drink = {
    x: held(nozzle.x, actor.x + d * Math.sin(actor.yaw), table.x),
    y: held(nozzle.y, level, table.y) + 0.021 * (arc(lift) + arc(set)),
    z: held(nozzle.z, actor.z + d * Math.cos(actor.yaw), table.z),
    yaw: turn(turn(nozzle.yaw, actor.yaw, lift), table.yaw, set),
  };
  job.carry = grip;
  actor.bow = bend * 0.435;
  actor.carry = grip;
  actor.look = 0.085 * grip;
}

function callOut(actor, u, job) {
  const atBell = 1.539;
  const leave = 4.534;
  const near = pulse(u, 0.314, atBell, leave, callTime - 0.226);
  walkToPress(actor, u - (u < leave ? 0.178 : leave), u < leave);
  actor.z += 0.315 * near;
  actor.x += 0.054 * pulse(u, 1.345, 1.962, 3.815, 4.396) - 0.104 * arc(near);
  actor.distance += 0.315 * (u < leave ? near : 1 - near);
  job.bell = pulse(u, 1.599, 2.051, 2.685, 3.077);
  job.ring = pulse(u, 2.044, 2.183, 2.198, 2.351) + pulse(u, 2.435, 2.552, 2.568, 2.692);
  const hello = pulse(u, 2.928, 3.371, 3.87, 4.41);
  actor.bow = 0.382 * job.bell + 0.082 * job.ring;
  actor.yaw -= 0.649 * hello;
  actor.wave = hello;
  actor.look = -0.502 * job.bell - 0.215 * hello;
}

const exit = [
  [lever.x, lever.y, lever.z],
  [lever.x, lever.y, -0.718],
  [lever.x, 0.115, -1.08],
  [lever.x, 0.044, -1.495],
  [lever.x, 0.044, -1.94],
];

// The first server starts at the press. Stagger subsequent hires.
export function lemonadeShift({ shop, root, limbs, sequence, who, scale }) {
  const stride = who.stride * 0.728;
  const phase = ((sequence - 1) * 0.618034) % 1;
  function sample(u, t, working, flow) {
    const job = {
      push: 0,
      pour: 0,
      handle: 0,
      carry: 0,
      wipe: 0,
      bell: 0,
      ring: 0,
      drink: table,
      size: 1,
    };
    // Start each frame with the same pose fields. A shadow can retain it.
    const { x, y, z, yaw, walk, distance } = counter;
    const actor = {
      x, y, z, yaw, walk, distance, stride: 0, stepLength: (stride * who.scale) / scale,
      wave: 0, look: 0, service: job,
    };
    if (u < 3.451) {
      job.push = pulse(u, 0.38, 0.88, 1.012, 1.376) + pulse(u, 1.468, 1.878, 2.008, 2.364);
      job.pour = pulse(u, 0.66, 0.79, 1.06, 1.21) + pulse(u, 1.669, 1.792, 2.081, 2.281);
      job.handle = pulse(u, 0.04, 0.376, 2.364, 2.578);
      walkToPress(actor, u - 2.441, false);
      actor.bow = 0.268 * job.push * working;
      actor.look = 0.29 * job.handle - 0.232 * job.pour;
      job.drink = nozzle;
    } else if (u < 7.35) {
      carryGlass(actor, who, scale, u - 4.546, job);
    } else if (u < washAt) {
      aisle(actor, u - 7.886, true);
      actor.bow = 0.144 * pulse(u, 7.35, 7.489, 7.51, 7.718);
    } else if (u < ringAt) {
      const age = u - washAt;
      const reach = pulse(age, 0.061, 0.51, 2.526, 2.969);
      const w = reach * (0.5 - 0.5 * Math.cos((age - 0.5) * TAU));
      job.wipe = reach;
      job.cloth = w;
      actor.progress = counter.progress;
      actor.z = nozzle.z + 0.152 * w;
      actor.bow = 0.407 * reach;
      actor.look = 0.159 - 0.38 * w;
    } else if (u < restock) {
      callOut(actor, u - ringAt, job);
      // Switch the glass back to the counter only while hidden.
      const sold = smooth(ringAt + 2.279, ringAt + 2.775, u);
      job.drink = { ...table, x: table.x + 0.208 * sold };
      job.size = 1 - sold;
    } else if (u < end) {
      // Set down the new glass before extending the spout.
      const age = u - restock;
      const lift = smooth(0.069, 0.584, age);
      const place = smooth(0.539, 1.037, age);
      job.size = smooth(0, 0.227, age);
      job.carry = pulse(age, 0, 0.256, 1.01, 1.327);
      job.drink = {
        ...nozzle,
        x: mix(0.014, nozzle.x, place),
        y: mix(0.591, 0.889, lift) - 0.04 * place,
      };
      actor.progress = counter.progress;
      actor.bow = 0.266 * pulse(age, 0, 0.18, 0.317, 0.528) + 0.231 * pulse(age, 0.646, 0.943, 1.067, 1.332);
      actor.carry = job.carry;
      actor.look = 0.083 * job.carry;
    } else {
      walkToPress(actor, u - end, true);
      job.drink = nozzle;
    }
    job.retract = smooth(2.32, 2.94, u) * (1 - smooth(end + 0.54, end + 1.168, u));
    job.fill = u < restock ? 0.49 * smooth(0.7, 1.21, u) + 0.51 * smooth(1.715, 2.293, u) : 0;
    job.pour *= flow;
    job.push *= working;
    job.ring *= working;
    actor.stride = (actor.distance * shop.scale.x * TAU) / stride;
    actor.wave *= working;
    actor.look = (actor.look || 0) + 0.078 * Math.sin(1.72 * t + sequence);
    return actor;
  }
  const [head, knob, button, glass, cloth] = station(
    root, shop, 'Press grip', 'Bell button', 'Served glass', 'Polishing cloth',
  );
  function update(job) {
    const { handle, carry, wipe } = job;
    head.rotation.x += 0.141 * handle + 0.079 * carry + 0.253 * wipe;
    grasp(limbs, -1, knob, handle);
    grasp(limbs, -1, button, job.bell, 0, 0.035);
    grasp(limbs, 1, cloth, wipe, 0, 0.032);
    grasp(limbs, 0, glass, carry, 0.127, 0.091, -0.041);
  }
  return {
    sample,
    update,
    duration: end + 1.202,
    start: sequence === 1 ? 0 : phase * 12.632 + 0.511 * hash(sequence, 71),
    exit,
  };
}
