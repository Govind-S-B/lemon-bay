import { mix, smooth, TAU } from '../rendering/meshes.js';
import { PARK, DEPART } from '../mechanics/rush.js';
import { ramp, turn } from './steps.js';
import { names } from '../interface/art.js';
import { rollStream } from '../mechanics/perks.js';
import { appearance, looks } from './appearance.js';
import { neighbours } from './neighbours.js';

// Stable camera keys for the three seats and the driver.
export const guests = ['iris', 'sol', 'puck', 'reed'];
const driver = 9;
export const reed = { ...neighbours[2], ...appearance(driver), name: 'Reed', coat: 0x25706a, scarf: 0xff9142, scale: 0.983 };
const colours = [
  [0x4753ac, 0xffbe35], [0x9a4134, 0x38b5bc], [0x279491, 0xff9b32],
  [0xb63d59, 0xffc541], [0xf7ab29, 0x285872], [0x754487, 0xf8c998],
];

// Deal three looks per trip from a shuffled roster. The saved timetable
// identifies the same group after a reload, replay seek or offline jump.
export function passengers({ first, at, next }) {
  const random = rollStream(first, 'visitors', 0);
  const roster = Array.from({ length: looks }, (_, i) => i).filter(i => i !== driver);
  for (let i = roster.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [roster[i], roster[j]] = [roster[j], roster[i]];
  }
  const trip = (at - first) / (next - at);
  return [0, 1, 2].map(slot => {
    const variant = roster[(trip * 3 + slot) % roster.length];
    const [coat, scarf] = colours[(trip + slot * 2) % colours.length];
    return {
      ...neighbours[3 + slot], glasses: null, beard: null, brows: false, studs: false, freckles: false,
      ...appearance(variant), variant, name: names[variant], coat, scarf,
      ...(slot === 2 && { scale: 0.893 }),
    };
  });
}

const stepTime = 3.12;
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// Plan once per layout. Keep enough walking time to return to the coach
// after every stop, even on a map that spans the full building field.
export function outing(plan, gate, shop, slot, seconds) {
  const stops = plan.stops.slice();
  const target = stops.find((s) => s.shop === shop);
  const sights = [-1, 1].map((side) => ({
    position: [gate[0], gate[1] + side * (4 + slot)],
    look: Math.PI / 2,
    gesture: 'wave',
  }));
  const itinerary = [];
  let from = gate,
    home,
    elapsed = 0;
  const pace = [1.15, 1.04, 1.29][slot];
  const duration = (line) => line.length / pace + 0.31;
  const recent = new Set();
  for (let k = 0; k < 18; k++) {
    if (recent.size >= stops.length) recent.clear();
    const rest = 2.28 + 1.3 * (0.5 + 0.5 * Math.cos(slot + k * 1.79));
    const options = stops.filter((s) => from !== s.position && !recent.has(s));
    options.sort((a, b) => distance(a.position, from) - distance(b.position, from));
    if ((!slot || k === slot) && !recent.has(target) && target) options.unshift(target);
    else if (options.length > 1)
      options.unshift(...options.splice((slot + k) % Math.min(4, options.length), 1));
    if (!k || !stops.length) options.push(sights[(k + slot) % 2]);
    let chosen;
    for (const stop of options) {
      if (distance(stop.position, from) + distance(stop.position, gate) > (seconds - elapsed - rest) * pace)
        continue;
      const line = plan.route(from, stop.position, 0.48 - slot * 0.38);
      const back = plan.route(stop.position, gate, -0.31);
      if (!line || line.length < 0.25 || !back || elapsed + duration(line) + rest + duration(back) > seconds)
        continue;
      chosen = stop;
      recent.add(stop);
      from = stop.position;
      home = back;
      itinerary.push({ line, look: stop.look, gesture: stop.gesture, start: elapsed, span: duration(line) });
      elapsed += duration(line) + rest;
      break;
    }
    if (!chosen) break;
  }
  itinerary.push({ line: home, look: -Math.PI / 2, start: elapsed, span: duration(home) });
  const stretch = seconds / (elapsed + duration(home));
  for (const leg of itinerary) {
    leg.start *= stretch;
    leg.span *= stretch;
  }
  return itinerary;
}

function stroll(legs, time, stride) {
  let k = 0;
  while (k + 1 < legs.length && time >= legs[k + 1].start) k++;
  const { line, look, gesture, start, span } = legs[k];
  const elapsed = time - start;
  const { distance, speed } = ramp(elapsed, span);
  const at = line.length * distance;
  const p = line.sample(at);
  const waiting = smooth(span - 0.22, span + 0.24, elapsed);
  const yaw = turn(legs[k - 1]?.look ?? Math.PI / 2, p.yaw, smooth(0, 0.34, elapsed));
  return {
    x: p.x,
    z: p.z,
    yaw: turn(yaw, look, waiting),
    walk: speed,
    stepLength: stride,
    stride: (TAU * at) / stride,
    look: 0.18 * Math.sin(time * 1.6),
    wave: gesture === 'wave' ? waiting : 0,
    bow: waiting * 0.108 * (1 - Math.cos(5 * elapsed)),
  };
}

export function visitor(actor, slot, { age, cart, gate, shop, side }, plan) {
  const { who } = actor;
  const out = (age - PARK) / 1000 - 0.26 - 1.26 * slot;
  const back = (DEPART - age) / 1000 - 0.29 - 1.26 * slot;
  const a = slot === 3 ? 0 : Math.min(out, back);
  if (a >= stepTime) {
    if (actor.tour?.plan !== plan || actor.tour.shop !== shop || actor.tour.gate !== gate) {
      actor.tour = { plan, shop, gate, legs: outing(plan, gate, shop, slot, out + back - 2 * stepTime) };
    }
    // A wave may pause a walk. Recover the last small delay before boarding.
    const delay = actor.delay * smooth(0, 7, back - stepTime);
    return stroll(actor.tour.legs, out - stepTime - delay, who.stride);
  }
  const x = slot === 0 || slot === 1 ? 0.302 : -0.302;
  const z = slot === 0 || slot === 3 ? 0.39 : -0.406;
  const c = Math.cos(cart.yaw),
    s = Math.sin(cart.yaw);
  // The rear passengers enter the aisle before turning. The front
  // passenger slides past the end of the seat back to reach the step.
  const front = z > 0;
  const across = front ? smooth(0.1, 0.63, a) : smooth(0.29, 0.96, a);
  const aisle = front ? smooth(0.44, 0.87, a) : smooth(0.04, 0.48, a);
  const localX = side * mix(x, 0.796, across);
  const localZ = mix(z, front ? 0.052 : 0.009, aisle);
  const off = ramp(a - 0.93, stepTime - 0.93).distance;
  const rise = smooth(0.02, 0.35, a);
  const seat = 0.869 - (who.hip * who.scale) / 1000 - z * Math.sin(cart.pitch);
  const deck = mix(seat, front ? 0.875 : 0.603, rise) + 0.047 * Math.sin(Math.PI * across);
  const step = mix(deck, 0.32, smooth(front ? 0.57 : 0.73, 1, a));
  return {
    x: mix(cart.x + localX * c + localZ * s, gate[0], off),
    z: mix(cart.z + localZ * c - localX * s, gate[1], off),
    height: mix(cart.y + step, 0.034, smooth(1.01, 1.32, a)),
    seated: 1 - rise,
    threshold: true,
    walk: rise,
    yaw: turn(cart.yaw, ((out < back ? 1 : -1) * Math.PI) / 2, front ? rise : aisle),
    stride: (TAU * a * (out < back ? 1 : -1)) / who.stride,
    stepLength: who.stride,
    look: 0.214 * Math.sin(0.002 * age + slot),
  };
}
