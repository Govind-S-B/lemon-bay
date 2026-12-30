import { mix, smooth, TAU, vec } from '../rendering/meshes.js';
import { pulse, arc, roundTrip, station, grasp } from './steps.js';
import { employeeScale } from './duty.js';

const home = [-0.018, 0.098, 1.48];
const travel = 2.683;
const aisle = roundTrip([
  [home[0], 1.566],
  [0.576, 1.548],
  [1.017, 1.476],
  [1.257, 1.369],
  [1.403, 1.184],
  [1.528, 0.96],
  [1.607, 0.669],
  [1.657, 0.355],
  [1.668, -0.301],
], travel, 0.409, 0.211, 0.295, 0.301);
const toRack = 4.993,
  toDesk = 9.538;
const duration = toDesk + travel + 0.617;

function walk(t, build) {
  const back = t > 9.012;
  const age = t - (back ? toDesk : toRack);
  const pivot = pulse(t, 1.574, 2.073, 2.095, 2.588);
  const start = back ? Math.PI : mix(Math.PI, 0.302, smooth(1.641, 2.529, t));
  const p = aisle(age, back, start, -Math.PI / 2);
  const set = smooth(7.292, 7.806, t),
    stepIn = smooth(7.908, 8.354, t);
  const close = pulse(t, 7.91, 8.409, 9.011, 9.709);
  const backstep = pulse(t, 1.523, 2.13, 12.057, 12.658);
  const stagger = arc(stepIn) + arc(backstep);
  return {
    x: p.x - (0.1 - 0.061 * build) * close + 0.166 * (set - stepIn),
    y: home[1] - 0.013 * smooth(0.377, 1.432, p.x),
    z: p.z - 0.086 * (1 - backstep) - 0.17 * pulse(t, 1.994, 2.474, 5.05, 5.396),
    yaw: p.yaw,
    walk: p.speed + (1 - p.speed) * Math.max(0.231 * p.pivot, 0.293 * stagger, 0.434 * pivot),
    pivot,
    distance: p.distance + 0.086 * backstep + 0.212 * stepIn,
  };
}

// Slide one hand to the corner to fan out the paper and free the other to call.
function edition(t, actor, shoulder, scale, frequency, build, shelf) {
  const hold = pulse(t, 0.472, 0.982, 8.71, 9.087);
  const shout = pulse(t, 2.298, 2.88, 4.073, 4.61);
  const display = pulse(t, 2.411, 3.039, 3.893, 4.476);
  const wiggle = Math.sin(frequency * (t - 2.951)) * display;
  const lift = smooth(1.027, 1.687, t);
  const clear = pulse(t, 1.102, 1.74, 1.99, 2.406);
  const street = pulse(t, 1.389, 2.073, 4.96, 5.454);
  const bend = pulse(t, 5.473, 6.247, 7.807, 8.074);
  const raise = smooth(6.936, 7.495, t);
  const rise = smooth(7.748, 8.035, t);
  const slide = smooth(8.147, 8.479, t);
  const seated = smooth(8.381, 8.701, t);
  const fan = smooth(0.748, 1, display);
  const tilt =
    mix(mix(-Math.PI / 2, -0.52, lift) + 0.429 * street + 0.269 * bend, -0.32, rise) +
    0.458 * fan +
    0.066 * wiggle * fan;
  const bank = 0.114 * wiggle - 0.148 * display;
  // Pivot at the grip to keep the fold within reach.
  const grip = 0.202 - 0.44 * display;
  const low = 0.172 + 0.073 * display + 0.025 * raise + 0.018 * rise - 0.098 * seated;
  const edge = 0.032 - 0.065 * display + 0.017 * rise;
  const across = grip * Math.cos(bank) + low * Math.sin(bank);
  const along = grip * Math.sin(bank) - low * Math.cos(bank);
  // Tuck in to clear the counter regardless of the vendor's build.
  const tuck = (0.057 - 0.054 * build) * clear + (0.024 - 0.018 * build) * bend + 0.021 * build * street;
  const reach = 0.246 - 0.081 * fan - 0.036 * display + 0.029 * actor.pivot - 0.009 * raise - tuck;
  const out = scale * reach + edge * Math.cos(tilt) + along * Math.sin(tilt);
  const side = across - 0.202 - (0.158 + 0.081 * build) * display;
  const heading = actor.yaw;
  const swing = (a, b) => a * Math.sin(heading) + b * Math.cos(heading);
  const approach = (start, carry, high, end) => mix(mix(mix(start, carry, lift), high, rise), end, slide);
  const level =
    actor.y +
    shoulder -
    (0.117 + 0.039 * (street - display)) * scale -
    along * Math.cos(tilt) +
    edge * Math.sin(tilt);
  const feed = smooth(0.054, 0.846, t);
  const x = approach(home[0], actor.x + swing(out, side), actor.x - (0.262 + 0.02 * build) * scale, shelf.x);
  const carryHeight = mix(level + 0.162 * display + 0.039 * wiggle + 0.279 * clear, shelf.y + 0.12, raise);
  const y = mix(mix(0.864, carryHeight, lift), shelf.y, seated) + 0.137 * arc(lift);
  const z = approach(0.293 + 0.669 * feed, actor.z + swing(-side, out), shelf.z, shelf.z);
  return {
    x,
    y,
    z,
    tilt,
    bank,
    grip,
    low,
    edge,
    yaw: heading + Math.PI,
    hold,
    shout,
    display,
    seated,
    slide,
  };
}

const exit = [home, [home[0], 0.094, 1.762], [home[0], 0.04, 1.94]];

export function newsShift({ shop, root, limbs, who, scale, sequence = 0 }) {
  const stride = who.stride * 0.756;
  const [head, sheet, pocket] = station(root, shop, 'Evening edition', 'Display pocket');
  const shelf = shop.worldToLocal(pocket.getWorldPosition(vec()));
  const shoulder = who.shoulder * 0.001 * scale;
  const build = smooth(1.16, 1.34, scale);
  const frequency = 9.3 + 1.859 * Math.sin(sequence * 2.129);
  function sample(t) {
    const actor = walk(t, build);
    const service = edition(t, actor, shoulder, scale, frequency, build, shelf);
    const { hold, shout, display } = service;
    const lean =
      (0.25 - 0.028 * build) * pulse(t, 0.471, 0.942, 1.036, 1.56) +
      0.181 * pulse(t, 8.214, 8.57, 8.727, 9.094) -
      0.069 * (1 - build) * pulse(t, 6.97, 7.266, 7.418, 7.608);
    const nod = 0.139 * pulse(t, 9.012, 9.197, 9.228, 9.359);
    return {
      ...actor,
      service,
      carry: hold,
      bow: lean + nod - 0.087 * display - 0.084 * build * hold,
      stride: (actor.distance * shop.scale.x * TAU) / stride + Math.PI * actor.pivot,
      stepLength: stride / employeeScale,
      look: 0.192 * shout * Math.sin(t * 5.44) + 0.214 * pulse(t, 6.094, 6.554, 7.081, 7.578),
    };
  }
  function update({ hold, shout, display, grip, low, edge }) {
    head.rotation.x += 0.079 * hold - 0.152 * display;
    grasp(limbs, -1, sheet, hold, grip, -low, edge);
    grasp(limbs, 1, sheet, hold * (1 - shout), -0.202, -low, edge);
    grasp(limbs, 1, head, shout, 0.119 * who.head, 0.033, 0.126 * who.head);
  }
  return { duration, sample, update, exit };
}
