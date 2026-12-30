import { smooth, mix, TAU, hash } from '../../scenery/core.js';
import { ramp, turn, pulse } from './steps.js';
import { walkPath } from '../routes.js';
import { holdAt } from '../objects/carry.js';

const lever = { x: -0.114, y: 0.211, z: 0.684 };
const nozzle = { x: 0.291, y: 0.849, z: -0.403, yaw: Math.PI / 2 };
const table = { x: 1.049, y: 0.619, z: -1.457, yaw: 1.89 };
const path = walkPath([
  [lever.x, nozzle.z],
  [lever.x, -0.93],
  [-0.094, -1.115],
  [-0.034, -1.233],
  [0.057, -1.293],
  [0.206, -1.323],
  [0.389, -1.322],
  [0.604, -1.317],
]);
const travel = 1.596;
const washAt = 10.08;
const ringAt = washAt + 3.182;
const callTime = 5.967;
const restock = ringAt + callTime;
const end = restock + 1.372;

// Walk the aisle, step down onto the side stones and round the end of the
// counter. When returning, turn around and take forward steps in reverse order.
function aisle(time, returning) {
  const { distance, speed } = ramp(time, travel);
  const progress = returning ? 1 - distance : distance;
  const p = path.sample(progress * path.length);
  const start = returning ? table : nozzle,
    end = returning ? nozzle : table;
  const heading = p.yaw + (returning ? Math.PI : 0);
  const depart = smooth(-0.31, 0.257, time),
    arrive = smooth(travel - 0.251, travel + 0.274, time);
  return {
    x: p.x,
    z: p.z,
    y: lever.y - 0.093 * smooth(0.362, 0.585, progress) - 0.05 * smooth(0.644, 0.852, progress),
    yaw: turn(turn(start.yaw, heading, depart), end.yaw, arrive),
    distance: distance * path.length,
    walk: speed + 0.231 * (Math.sin(Math.PI * depart) + Math.sin(Math.PI * arrive)) * (1 - speed),
    progress,
  };
}

function walkToPress(u, returning) {
  const { distance, speed } = ramp(u, 0.955);
  const turnIn = smooth(0, 0.369, u),
    turnOut = smooth(0.636, 1.007, u);
  return {
    x: lever.x,
    y: lever.y,
    z: mix(lever.z, nozzle.z, returning ? 1 - distance : distance),
    yaw: Math.PI / 2 + (((returning ? -1 : 1) * Math.PI) / 2) * turnIn * (1 - turnOut),
    walk: speed,
    distance: distance * (lever.z - nozzle.z),
  };
}

// Keep the rim upright. Lift before turning, clear the end of the counter,
// and lower onto the destination while still holding the sides.
function carryGlass(who, scale, time, job) {
  const actor = aisle(time, false);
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
    y: held(nozzle.y, level, table.y) + 0.021 * (Math.sin(Math.PI * lift) + Math.sin(Math.PI * set)),
    z: held(nozzle.z, actor.z + d * Math.cos(actor.yaw), table.z),
    yaw: turn(turn(nozzle.yaw, actor.yaw, lift), table.yaw, set),
  };
  job.carry = grip;
  return { ...actor, bow: bend * 0.435, carry: grip, look: 0.085 * grip };
}

// Signal a ready order at the other end of the counter, then return to
// the spout. Passers-by keep following their own routes.
function callOut(u, job) {
  const atBell = 1.539;
  const leave = 4.534;
  const near = pulse(u, 0.314, atBell, leave, callTime - 0.226);
  const actor = walkToPress(u - (u < leave ? 0.178 : leave), u < leave);
  actor.z += 0.315 * near;
  actor.x += 0.054 * pulse(u, 1.345, 1.962, 3.815, 4.396) - 0.104 * Math.sin(Math.PI * near);
  actor.distance += 0.315 * (u < leave ? near : 1 - near);
  job.bell = pulse(u, 1.599, 2.051, 2.685, 3.077);
  job.ring = pulse(u, 2.044, 2.183, 2.198, 2.351) + pulse(u, 2.435, 2.552, 2.568, 2.692);
  const hello = pulse(u, 2.928, 3.371, 3.87, 4.41);
  actor.bow = 0.382 * job.bell + 0.082 * job.ring;
  actor.yaw -= 0.649 * hello;
  actor.wave = hello;
  actor.look = -0.502 * job.bell - 0.215 * hello;
  return actor;
}

// The same shift clock as the other shops controls the whole routine.
// The first server starts at the press. Later hires join at different stages.
export function lemonadeShift({ sequence, shop, who, scale, root, limbs }) {
  const stride = who.stride * 0.728;
  const phase = ((sequence - 1) * 0.618034) % 1;
  function sample(u, t, working, flow) {
    const job = {
      push: 0,
      pour: 0,
      fill: 0,
      handle: 0,
      carry: 0,
      wipe: 0,
      bell: 0,
      ring: 0,
      retract: 1,
      drink: table,
      size: 1,
    };
    let actor;
    if (u < 3.451) {
      job.push = pulse(u, 0.38, 0.88, 1.012, 1.376) + pulse(u, 1.468, 1.878, 2.008, 2.364);
      job.pour = pulse(u, 0.66, 0.79, 1.06, 1.21) + pulse(u, 1.669, 1.792, 2.081, 2.281);
      job.handle = pulse(u, 0.04, 0.376, 2.364, 2.578);
      actor = walkToPress(u - 2.441, false);
      actor.bow = 0.268 * job.push * working;
      actor.look = 0.29 * job.handle - 0.232 * job.pour;
      job.drink = nozzle;
    } else if (u < 7.35) {
      actor = carryGlass(who, scale, u - 4.546, job);
    } else if (u < washAt) {
      actor = aisle(u - 7.886, true);
      actor.bow = 0.144 * pulse(u, 7.35, 7.489, 7.51, 7.718);
    } else if (u < ringAt) {
      const age = u - washAt;
      const reach = pulse(age, 0.061, 0.51, 2.526, 2.969);
      const w = reach * (0.5 - 0.5 * Math.cos((age - 0.5) * TAU));
      job.wipe = reach;
      job.cloth = w;
      actor = {
        ...aisle(travel + 0.4, true),
        z: nozzle.z + 0.152 * w,
        bow: 0.407 * reach,
        look: 0.159 - 0.38 * w,
      };
    } else if (u < restock) {
      actor = callOut(u - ringAt, job);
      // The same little slide off the serving surface as the unstaffed
      // stand. Only switch the glass back to the counter while hidden.
      const sold = smooth(ringAt + 2.279, ringAt + 2.775, u);
      job.drink = { ...table, x: table.x + 0.208 * sold };
      job.size = 1 - sold;
    } else if (u < end) {
      // Draw the next glass up from behind the counter and set it down
      // before extending the spout. No pedestrian is part of this action.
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
      actor = {
        ...aisle(travel + 0.4, true),
        carry: job.carry,
        bow: 0.266 * pulse(age, 0, 0.18, 0.317, 0.528) + 0.231 * pulse(age, 0.646, 0.943, 1.067, 1.332),
        look: 0.083 * job.carry,
      };
    } else {
      actor = walkToPress(u - end, true);
      job.drink = nozzle;
    }
    job.retract = smooth(2.32, 2.94, u) * (1 - smooth(end + 0.54, end + 1.168, u));
    job.fill = u < restock ? 0.49 * smooth(0.7, 1.21, u) + 0.51 * smooth(1.715, 2.293, u) : 0;
    job.pour *= flow;
    job.push *= working;
    job.ring *= working;
    actor.stride = (actor.distance * shop.scale.x * TAU) / stride;
    actor.stepLength = (stride * who.scale) / scale;
    actor.wave = (actor.wave || 0) * working;
    actor.look = (actor.look || 0) + 0.078 * Math.sin(1.72 * t + sequence);
    actor.service = job;
    return actor;
  }
  const body = root.getObjectByName('Spine');
  const head = root.getObjectByName('Look');
  const knob = shop.getObjectByName('Press grip');
  const button = shop.getObjectByName('Bell button');
  const glass = shop.getObjectByName('Served glass');
  const cloth = shop.getObjectByName('Polishing cloth');
  function update(job) {
    const { handle, carry, wipe } = job;
    head.rotation.x += 0.141 * handle + 0.079 * carry + 0.253 * wipe;
    for (const arm of limbs) {
      if (arm.s < 0) {
        holdAt(body, arm, knob, 0, 0, 0, handle);
        holdAt(body, arm, button, 0, 0.035, 0, job.bell);
      }
      if (arm.s > 0) holdAt(body, arm, cloth, 0, 0.032, 0, wipe);
      holdAt(body, arm, glass, arm.s * 0.127, 0.091, -0.041, carry);
    }
  }
  return {
    sample,
    update,
    duration: end + 1.202,
    start: sequence === 1 ? 0 : phase * 12.632 + 0.511 * hash(sequence, 71),
    exit: [
      [lever.x, lever.y, lever.z],
      [lever.x, lever.y, -0.718],
      [lever.x, 0.115, -1.08],
      [lever.x, 0.044, -1.495],
      [lever.x, 0.044, -1.94],
    ],
  };
}
