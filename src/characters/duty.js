import { hash, mix, random, smooth, TAU, clamp } from '../rendering/meshes.js';
import { roundTrip, pulse, turn } from './steps.js';

export const employeeScale = 0.898;

// Vault trips start between orders. The ledger runs on wall time.
function visitWindow(route, plot, scale, actor, start, pace, departure, delay) {
  const { line } = route;
  const span = line.length / pace + 0.31;
  const handover = 2.322,
    prepare = 0.848 + delay;
  const duration = 2 * (span + 0.848) + handover + delay;
  const stride = actor.stride * 0.813;
  const walk = roundTrip(line, span, 0.506, 0.136, 0.146, 0.487);
  function travel(t, pointOnly) {
    const elapsed = t - prepare;
    const back = elapsed >= span + handover * 0.5;
    const leg = back ? elapsed - span - handover : elapsed;
    return walk(leg, back, start.yaw, Math.PI, pointOnly);
  }
  const location = (time) => travel(time - departure, true);
  function sample(t) {
    const p = travel(t);
    const { fraction, speed, yaw, pivot } = p;
    const age = t - prepare - span;
    const reach = pulse(age, 0.172, 0.634, 1.219, 1.57);
    const carry = pulse(t, 0.019, 0.631, prepare + span + 1.494, prepare + span + 1.838);
    return {
      x: (p.x - plot[0]) / scale,
      y: p.height / scale,
      z: (p.z - plot[1]) / scale,
      walk: speed + 0.213 * pivot * (1 - speed),
      stride: (TAU * fraction * line.length) / stride + pivot * 1.25,
      stepLength: stride / employeeScale,
      yaw,
      carry,
      bow: 0.148 * reach + 0.174 * pulse(age, 1.347, 1.597, 1.611, 1.855),
      look: 0.129 * Math.sin(t * 2.153),
      deposit: { carry, reach, slot: route.slot, age },
      service: start.service,
    };
  }
  const pouring = (t) => t - prepare - span > 0.164 && t - prepare - span < 1.625;
  return { duration, sample, line, release: route.release, pouring, location, until: departure + duration };
}

// Check for conflicts once per trip at intervals shorter than a step.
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

// Seed timing by establishment so neighbouring shifts can diverge.
export function duty({ kind, sequence, who, shop }, job) {
  const rng = random(Math.floor(hash(sequence, 231) * 4294967295));
  const baseRate = rng(0.913, 1.087);
  const id = kind + '-' + sequence;
  let speed = baseRate;
  // Stagger consecutive hires even when their random offsets are close.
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
    plan, rate, attention;
  function greet(t) {
    if (t - hello > 2.15) hello = t;
  }
  function cancel() {
    plan?.withdraw(id);
    errand?.release();
    errand = null;
    trip = 0;
  }
  function sample(t, active, streets, defer) {
    const dt = last == null ? 0 : Math.max(0, t - last);
    last = t;
    if (plan !== streets) {
      const moved = (key) => plan.plots[key].center.some((v, i) => v !== streets.plots[key].center[i]);
      if (errand && (moved(id) || moved('vault') || !streets.stillClear(id, errand.line))) cancel();
      plan = streets;
    }
    if (!active) plan.withdraw(id);
    const age = t - hello;
    if (working !== +active)
      working = working == null ? +active : working + clamp(+active - working, -dt * 4, dt * 4);
    // Vault runs and uninterruptible motions continue through pauses.
    rate = 1;
    attention = 0;
    if ((working !== 1 || age < 1.89) && !(errand ? errand.pouring(trip) : job.finishMotion?.(now))) {
      attention = pulse(age, 0, 0.487, 1.25, 1.84);
      if (!errand) rate = working * (1 - pulse(age, 0, 0.234, 1.657, 1.89));
    }
    if (errand) {
      trip += dt;
      if (trip >= errand.duration) cancel();
    }
    if (!errand) {
      since += dt * working;
      const elapsed = dt * rate, rest = Math.min(idle, elapsed);
      idle -= rest;
      now += (elapsed - rest) * speed;
    }
    const completed = now >= job.duration;
    // Workstation poses can be sampled later in the same frame. Keep
    // departures and trips eager for the vault queue and pedestrian traffic.
    if (defer && !errand && !completed) return null;
    if (completed) now = 0;
    const pose = errand ? null : job.sample(now, t, working, rate);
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
    return finish(errand ? errand.sample(trip) : pose);
  }
  function finish(pose = job.sample(now, last, working, rate)) {
    pose.walk = (pose.walk || 0) * rate;
    const { service } = pose;
    if (service) service.working = errand ? 0 : rate;
    if (attention) {
      pose.attention = attention;
      // Watch the visitor when both hands are full. A free hand can wave.
      const busy = Math.max(
        pose.carry || 0, pose.busy || 0, service?.handle || 0, service?.bell || 0, service?.wipe || 0,
      );
      const free = 1 - smooth(0, 0.149, busy);
      pose.look = mix(pose.look || 0, clamp(turn(pose.yaw, 0.785, 1) - pose.yaw, -0.763, 0.763), attention);
      pose.wave = Math.max(pose.wave || 0, free * attention);
    }
    return pose;
  }
  return { sample, finish, greet, cancel };
}
