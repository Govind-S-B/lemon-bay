import { hash, mix, random, smooth, TAU, clamp } from '../../scenery/core.js';
import { pulse, ramp, turn } from './steps.js';
import { employeeScale } from './work.js';

// Wait for a free-handed boundary between orders. The real ledger uses
// wall-clock time, regardless of the length or availability of a footpath.
function visitWindow(route, plot, scale, actor, start, pace, departure, delay = 0) {
  const { line } = route;
  const span = line.length / pace + 0.31;
  const handover = 2.322,
    prepare = 0.848 + delay;
  const duration = 2 * (span + 0.848) + handover + delay;
  const stride = actor.stride * 0.813;
  function travel(t) {
    const elapsed = t - prepare;
    const returning = elapsed >= span + handover * 0.5;
    const leg = returning ? elapsed - span - handover : elapsed;
    const { distance, speed } = ramp(leg, span);
    const progress = returning ? 1 - distance : distance;
    return { elapsed, returning, leg, distance, speed, at: line.length * progress };
  }
  function location(time) {
    return line.pointAt(travel(time - departure).at);
  }
  function sample(t) {
    const { elapsed, returning, leg, distance, speed, at } = travel(t);
    const p = line.sample(at);
    const toward = returning ? start.yaw : Math.PI;
    const from = returning ? Math.PI : start.yaw;
    const depart = smooth(-0.506, 0.136, leg),
      arrive = smooth(span - 0.146, span + 0.487, leg);
    const moving = turn(from, p.yaw + (returning ? Math.PI : 0), depart);
    const yaw = turn(moving, toward, arrive);
    const pivot = Math.sin(Math.PI * depart) + Math.sin(Math.PI * arrive);
    const reach = pulse(elapsed - span, 0.172, 0.634, 1.219, 1.57);
    const carry = pulse(t, 0.019, 0.631, prepare + span + 1.494, prepare + span + 1.838);
    return {
      x: (p.x - plot[0]) / scale,
      y: p.height / scale,
      z: (p.z - plot[1]) / scale,
      walk: speed + 0.213 * pivot * (1 - speed),
      stride: (TAU * distance * line.length) / stride + pivot * 1.25,
      stepLength: stride / employeeScale,
      yaw,
      carry,
      bow: 0.148 * reach + 0.174 * pulse(elapsed - span, 1.347, 1.597, 1.611, 1.855),
      look: 0.129 * Math.sin(t * 2.153),
      deposit: { carry, reach, slot: route.slot, age: elapsed - span },
      service: start.service,
    };
  }
  const pouring = (t) => t - prepare - span > 0.164 && t - prepare - span < 1.625;
  return { duration, sample, line, release: route.release, pouring, location, until: departure + duration };
}

// Compare the routes and timing once, between orders. Two
// employees can use the same street or teller a few seconds apart.
// Compare positions at intervals shorter than one walking step.
function compatible(trip, others, t) {
  for (const other of others.values()) {
    const until = Math.min(trip.until, other.until);
    for (let at = t; at < until; at += 0.12) {
      const [x, z] = trip.location(at),
        [u, v] = other.location(at);
      if ((x - u) ** 2 + (z - v) ** 2 < 0.715 ** 2) return false;
    }
  }
  return true;
}

// One stable seed per establishment. Phase, pace, rest between tasks
// and the next banking break are independent, even for adjoining copies.
export function duty({ kind, sequence, who, shop }, job) {
  const rng = random(Math.floor(hash(sequence, 231) * 4294967295));
  const baseRate = rng(0.913, 1.087);
  const id = kind + '-' + sequence;
  let speed = baseRate;
  // A golden-ratio offset keeps consecutive hires apart
  // even when two seeded random numbers happen to be nearly equal.
  const phase = (sequence * 0.618034 + rng(-0.073, 0.073)) % 1;
  let now = job.start ?? phase * job.duration;
  let working,
    last,
    since = 0,
    due = sequence === 1 ? 17 : rng(18, 45);
  let errand,
    trip = 0,
    idle = 0,
    hello = -Infinity,
    plan;
  function greet(t) {
    if (t - hello > 2.15) hello = t;
  }
  function cancel() {
    plan?.withdraw(id);
    errand?.release();
    errand = null;
    trip = 0;
  }
  function sample(t, active, streets) {
    const dt = last == null ? 0 : Math.max(0, t - last);
    last = t;
    if (plan !== streets) {
      const moved = (key) => plan.plots[key].center.some((v, i) => v !== streets.plots[key].center[i]);
      if (errand && (moved(id) || moved('vault') || !streets.stillClear(id, errand.line))) cancel();
      plan = streets;
    }
    if (!active) plan.withdraw(id);
    const age = t - hello;
    const attention = pulse(age, 0, 0.487, 1.25, 1.84);
    working = working == null ? +active : working + clamp(+active - working, -dt * 4, dt * 4);
    // Finish a vault run when automation is paused. Nobody waits
    // indefinitely halfway up the lane or occupies the teller's window.
    const finish = errand ? errand.pouring(trip) : job.finishMotion?.(now);
    const rate = errand || finish ? 1 : working * (1 - pulse(age, 0, 0.234, 1.657, 1.89));
    if (errand) {
      trip += dt;
      if (trip >= errand.duration) cancel();
    }
    if (!errand) since += dt * working;
    const elapsed = errand ? 0 : dt * rate;
    const delta = Math.max(0, elapsed - idle) * speed;
    idle = Math.max(0, idle - elapsed);
    now += delta;
    const completed = now >= job.duration;
    if (completed) now = 0;
    let pose = job.sample(now, t, working, rate);
    if (completed && !errand) {
      speed = baseRate * rng(0.94, 1.061);
      idle = rng(0.092, 1.16);
      if (since >= due && active) {
        const pace = rng(1.286, 1.591);
        errand = plan.bankRoute(id, job.exit, sequence % 2 ? 1 : -1, (route, others) => {
          for (const delay of [0, 0.96]) {
            const run = visitWindow(route, plan.plots[id].center, shop.scale.x, who, pose, pace, t, delay);
            if (compatible(run, others, t)) return run;
          }
        });
        if (errand) {
          since = 0;
          due = rng(37, 68);
        }
      }
    }
    if (errand) pose = errand.sample(trip);
    pose.walk = (pose.walk || 0) * rate;
    if (pose.service) pose.service.working = errand ? 0 : rate;
    if (attention && !finish) {
      pose.attention = attention;
      // Watch the visitor when both hands are full. A free hand can wave.
      const free =
        1 -
        smooth(
          0,
          0.149,
          Math.max(
            pose.carry || 0,
            pose.busy || 0,
            pose.service?.handle || 0,
            pose.service?.bell || 0,
            pose.service?.wipe || 0,
          ),
        );
      pose.look = mix(pose.look || 0, clamp(turn(pose.yaw, 0.785, 1) - pose.yaw, -0.763, 0.763), attention);
      pose.wave = Math.max(pose.wave || 0, free * attention);
    }
    return pose;
  }
  return { sample, greet, cancel };
}
