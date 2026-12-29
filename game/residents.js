import { animateRigs } from './actors/pose.js';
import { TAU, smooth, mix } from '../scenery/core.js';
import { catalog } from './economy.js';
import { people, person } from './objects/person.js';

const localTrips = ['moss', 'june', 'kit'];
const paceByShop = { press: 1.67, mine: 1.37, drill: 1.328, works: 1.253 };
const turn = (a, b, f) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * f;
function ramp(t, duration) {
  // A brief start and stop with constant speed over the middle of each lane.
  const t0 = Math.max(0, Math.min(duration, t));
  const k = Math.min(0.31, 0.271 * duration);
  const s = Math.min(t0, duration - t0);
  const u = (s < k ? (s * s) / (2 * k) : s - 0.5 * k) / (duration - k);
  return { distance: t0 < duration * 0.5 ? u : 1 - u, speed: Math.min(1, s / k) };
}

// The production clock determines the handoff at the hall. A distant farm
// warrants a larger load every few cycles instead of an implausibly fast walk.
// The ledger still works independently when the scene is hidden or offline.
export function delivery(state, id, line, t, delay = 0) {
  const site = state.sites[id];
  const cycle = catalog[id].cycle;
  const batches = Math.max(1, Math.ceil(((line.length * 2) / 1.84 + 0.92) / cycle));
  const period = batches * cycle;
  const lap = Math.floor((state.time - site.elapsed) / (cycle * 1000)) % batches;
  const phase = (site.elapsed / 1000 + lap * cycle + period - (delay % period)) % period;
  const half = period * 0.5;
  const out = phase >= half;
  const age = phase % half;
  const length = people[id].stride * (out ? 0.938 : 1);
  const pace = paceByShop[id] * (out ? 0.9 : 1);
  const walkTime = Math.min(half - 0.61, Math.max(1.1, line.length / pace));
  const wait = half - walkTime - 0.313;
  const { distance, speed } = ramp(age - wait, walkTime);
  const at = line.length * (out ? distance : 1 - distance);
  const [x, z] = line.points[0];
  const to = Math.atan2(state.sites[id].plot[0] - x, state.sites[id].plot[1] - z);
  if (!site.auto)
    return {
      ...line.sample(0),
      yaw: turn(to, 0.785, 0.65),
      bow: 0.31 * (0.5 + 0.5 * Math.sin(2.2 * t)),
      look: 0.26 * Math.sin(1.533 * t),
    };
  const p = line.sample(at);
  const hall = Math.atan2(state.sites.vault.plot[0] - p.x, state.sites.vault.plot[1] - p.z);
  const heading = out ? p.yaw : p.yaw + Math.PI;
  const depart = out ? to : hall,
    arrive = out ? hall : to;
  const yaw = turn(
    turn(depart, heading, smooth(Math.max(0.04, wait - 0.405), wait + 0.136, age)),
    arrive,
    smooth(half - 0.407, half - 0.035, age),
  );
  const load = smooth(half - 0.198, half + 0.111, phase) * (1 - smooth(period - 0.161, period, phase));
  const settle = smooth(0.028, 0.487, phase - half) * (1 - smooth(period - 0.653, period - 0.184, phase));
  const drop = smooth(half - 0.273, half - 0.024, age) * (out ? 0.965 : 0.641);
  const pickUp = (1 - smooth(0, 0.26, age)) * (out ? 0.641 : 0.965);
  // A tap during a transfer should leave enough time to finish it.
  // In particular, the hand used for waving changes when carrying flour.
  const freeIn = age > half - 0.41 ? half - age + 0.111 : Math.max(0, 0.111 - age);
  return {
    x: p.x,
    z: p.z,
    yaw,
    walk: speed,
    carry: load,
    settle,
    freeIn,
    bow: pickUp + drop,
    look: 0.143 * Math.sin(2.141 * t),
    stride: (TAU * (out ? at : line.length - at)) / length,
    stepLength: length,
  };
}

function stroll(trips, t, index) {
  const pace = [0.979, 1.125, 1.342][index];
  const stride = people[localTrips[index]].stride;
  const pause = [2.116, 2.739, 1.762][index];
  const length = (trip) => trip.line.length / pace + 0.39 + pause;
  const duration = trips.reduce((d, v) => d + length(v), 0);
  let age = ((t % duration) + duration * (1 + [0.25, 0.153, 0.86][index])) % duration,
    i = 0;
  while (age >= length(trips[i]) && i < trips.length - 1) age -= length(trips[i++]);
  const { line, look, gesture } = trips[i];
  const prev = trips[(i + trips.length - 1) % trips.length];
  const span = length(trips[i]) - pause;
  const { distance, speed } = ramp(age, span);
  const at = distance * line.length;
  const p = line.sample(at);
  const stop = age - span;
  const yaw = turn(turn(prev.look, p.yaw, smooth(0, 0.362, age)), look, smooth(-0.229, 0.316, stop));
  const rest = smooth(0.186, 0.449, stop) * (1 - smooth(pause - 0.42, pause, stop));
  const nod = gesture === 'nod' ? 0.216 * (0.5 - 0.5 * Math.cos(7.67 * stop)) * rest : 0;
  return {
    x: p.x,
    z: p.z,
    yaw,
    walk: speed,
    bow: nod,
    clap: gesture === 'clap' ? rest : 0,
    wave: gesture === 'wave' ? rest : 0,
    look: (0.128 + 0.312 * rest) * Math.sin(1.706 * t + index),
    stride: (TAU * at) / stride,
    stepLength: stride,
  };
}

function sidestep(a, dx, dz, plan) {
  for (let j = 0; j < 3; j++) {
    if (plan.safe([a.x + dx, a.z + dz], 0.299)) {
      a.x += dx;
      a.z += dz;
      return;
    }
    dx *= 0.5;
    dz *= 0.5;
  }
}
function separate(walkers, plan, dt) {
  // Leave space for passing traffic. This only affects the figures, never
  // the path mesh or the grid of valid construction sites.
  for (const a of walkers) {
    const side = (a.walk || 0) * 0.156;
    if (side) sidestep(a, side * Math.cos(a.yaw), -side * Math.sin(a.yaw), plan);
    // Start at the last safe footfall. If two routes cross, separating the
    // ideal points each frame can flip the passing side halfway through.
    a.goalX = a.x;
    a.goalZ = a.z;
    const p = a.actor.root.position;
    if (dt > 0 && a.actor.root.visible) {
      const [x, z] = plan.guide([p.x, p.z], [a.x, a.z]);
      const dx = x - p.x,
        dz = z - p.z,
        d = Math.hypot(dx, dz);
      const pace = a.rejoinSpeed ?? 2.322;
      const follow = Math.min(1 - Math.exp(-(5 + 14 * (a.walk || 0)) * dt), (pace * dt) / Math.max(0.001, d));
      a.x = p.x + dx * follow;
      a.z = p.z + dz * follow;
    }
  }
  for (let pass = 0; pass < 3; pass++) {
    let overlap = false;
    for (let i = 0; i < walkers.length; i++)
      for (let j = i + 1; j < walkers.length; j++) {
        const a = walkers[i],
          b = walkers[j];
        const dx = b.x - a.x,
          dz = b.z - a.z;
        const space = a.radius + b.radius;
        if (dx * dx + dz * dz > space * space) continue;
        overlap = true;
        const gap = Math.hypot(dx, dz);
        const strength = (space - gap) * 0.985;
        const share = 0.5 + 0.235 * ((a.walk || 0) - (b.walk || 0));
        const angle = gap < 0.001 ? a.yaw + Math.PI * 0.5 : Math.atan2(dx, dz);
        const u = strength * Math.sin(angle),
          v = strength * Math.cos(angle);
        sidestep(a, -u * share, -v * share, plan);
        sidestep(b, u * (1 - share), v * (1 - share), plan);
        if (!pass && dt > 0) {
          // Redirect the blocked part of the stride along the tangent.
          // This lets walkers pass a queue without pushing it backwards.
          const ix = a.goalX - b.goalX + dx,
            iz = a.goalZ - b.goalZ + dz;
          const normal = (ix * dx + iz * dz) / Math.max(0.01, gap);
          const slide = Math.min(2.42, Math.max(0, normal - 0.057) * 8) * dt * (ix * dz < iz * dx ? -1 : 1);
          const tx = slide * Math.cos(angle),
            tz = -slide * Math.sin(angle);
          sidestep(a, tx * (1 - share), tz * (1 - share), plan);
          sidestep(b, -tx * share, -tz * share, plan);
        }
      }
    if (!overlap) break;
  }
}

// Pausing automation can leave a courier several shops from home.
// Let them walk back, and rejoin their run on foot when it resumes.
function changeShift(actor, site, pose, plan, dt, id, attention) {
  if (!actor.root.visible || !dt) actor.rejoining = false;
  else if (actor.working !== site.auto) actor.rejoining = true;
  actor.working = site.auto;
  if (!actor.rejoining) return;
  const p = actor.root.position;
  const d = Math.hypot(pose.x - p.x, pose.z - p.z);
  if (d < 0.262) {
    actor.rejoining = false;
    return;
  }
  const [x, z] = plan.guide([p.x, p.z], [pose.x, pose.z]);
  const walk = smooth(0.229, 0.518, d);
  const pace = site.auto ? 2.05 : paceByShop[id];
  pose.rejoinSpeed = pace * (1 - attention);
  pose.yaw = turn(pose.yaw, Math.atan2(x - p.x, z - p.z), walk);
  pose.walk = mix(pose.walk || 0, 1, walk);
  pose.bow *= 1 - walk;
  pose.carry = (pose.carry || 0) * (1 - walk);
  actor.step += (dt * TAU * pose.rejoinSpeed) / people[id].stride;
  pose.stride = actor.step;
}

// Only the animation pauses for a greeting. Keep it on its route and
// gradually make up the time afterwards. Production never pauses.
function attention(actor, t, dt) {
  const age = t - actor.hello;
  const stop = smooth(0, 0.26, age) * (1 - smooth(2.02, 2.41, age));
  actor.delay = Math.max(0, actor.delay + dt * (stop - 0.117 * (1 - stop)));
  return smooth(0.081, 0.527, age) * (1 - smooth(1.977, 2.351, age));
}
function greet(pose, id, t, amount, age) {
  const full = (pose.carry || 0) > 0.5;
  const offer = full && id === 'works';
  const nod = 0.158 * (0.5 + 0.5 * Math.cos(t * 7.51));
  pose.walk = (pose.walk || 0) * (1 - amount);
  pose.yaw = turn(pose.yaw, Math.PI / 4 + (id === 'mine' ? -0.113 : 0.099), amount);
  pose.bow = mix(pose.bow || 0, offer ? nod : 0.019, amount);
  pose.clap = (pose.clap || 0) * (1 - amount);
  pose.look = mix(pose.look, 0.089 * Math.sin(t * 4.293), amount);
  pose.wave = mix(pose.wave || 0, offer ? 0 : 1, amount);
  if (offer || id === 'kit') {
    // A short, smiling squint as Kit waves or Poppy offers the bread.
    const beat = age - (offer ? 0.157 : 0);
    pose.cheer = smooth(0.854, 0.95, beat) * (1 - smooth(1.077, 1.212, beat));
    pose.bow += 0.11 * pose.cheer;
  }
  pose.attention = amount;
}

// A brief glance when two neighbours pass. Keep the gaze within the
// forward arc. Shoulders, feet and the hand holding a load stay on course.
function glance(a, walkers, dt) {
  const { actor, yaw, x, z } = a;
  let angle = 0,
    best = 0;
  if (!a.attention && !a.wave)
    for (const b of walkers) {
      if (b === a) continue;
      const dx = b.x - x,
        dz = b.z - z;
      if (dx * dx + dz * dz > 1.925 * 1.925) continue;
      const d = Math.hypot(dx, dz);
      const toward = Math.atan2(dx, dz) - yaw;
      const strength = smooth(1.925, 0.56, d) * smooth(-0.25, 0.45, Math.cos(toward));
      if (strength > best) {
        angle = 0.464 * Math.sin(toward) * strength;
        best = strength;
      }
    }
  actor.glance = mix(actor.glance, angle, 1 - Math.exp(-7.8 * dt));
  a.look += actor.glance;
}

export function residents(parent, light) {
  const cast = {};
  for (const id in people) {
    const figure = person(parent, id, light.material);
    figure.root.visible = false;
    cast[id] = {
      ...figure,
      delay: 0,
      glance: 0,
      step: 0,
      freeIn: 0,
      hello: -Infinity,
      greet() {
        if ((last ?? 0) - this.hello > 2.3) this.hello = (last ?? 0) + this.freeIn;
      },
    };
  }
  const actors = Object.entries(cast);
  animateRigs(Object.values(cast));
  let previous, last, sleeping;
  // A greeting and a return to work need their short frame steps.
  // After that only the linear recovery of a route delay remains.
  function sleep() {
    for (const [, actor] of actors)
      if (actor.root.visible && (actor.rejoining || last - actor.hello < 2.41)) return false;
    sleeping = true;
    return true;
  }
  function update(t, state, plan, defer) {
    const dt = t - last;
    const cut = previous !== plan || !(dt >= 0 && dt < 0.26);
    const elapsed = !cut || (sleeping && previous === plan) ? dt : 0;
    sleeping = false;
    const walkers = [];
    for (let k = 0; k < actors.length; k++) {
      const [id, actor] = actors[k];
      const site = state.sites[id],
        i = localTrips.indexOf(id);
      const line = site ? site.manager && plan.routes[id] : plan.visits[i];
      if (!line || line.length < 0.03) {
        actor.root.visible = false;
        continue;
      }
      const amount = attention(actor, t, elapsed);
      const pose = site ? delivery(state, id, line, t, actor.delay) : stroll(line, t - actor.delay, i);
      if (site) changeShift(actor, site, pose, plan, cut ? 0 : dt, id, amount);
      actor.freeIn = pose.freeIn ?? 0;
      if (amount > 0) {
        if (site) pose.settle = mix(pose.settle || 0, 1, amount);
        greet(pose, id, t, amount, t - actor.hello);
      }
      const who = people[id];
      const radius = who.scale * (0.212 + 0.139 * who.weight + 0.057 * (pose.carry || 0));
      pose.actor = actor;
      pose.radius = radius;
      pose.offset = k * 0.608;
      walkers.push(pose);
    }
    separate(walkers, plan, cut ? 0 : dt);
    for (const walker of walkers) glance(walker, walkers, cut ? 1 : dt);
    for (const pose of walkers) {
      const { x, z, yaw, actor } = pose;
      const { root } = actor;
      const snapped = cut || !root.visible;
      const damp = snapped ? 1 : 1 - Math.exp(-19 * dt);
      const p = root.position;
      const distance = Math.hypot(x - p.x, z - p.z);
      const stride = snapped ? 1 : Math.min(1, (dt * 3.123) / Math.max(0.0001, distance));
      p.set(mix(p.x, x, stride), 0.034, mix(p.z, z, stride));
      root.rotation.y = turn(root.rotation.y, yaw, damp);
      root.visible = true;
    }
    previous = plan;
    last = t;
    // Navigation, collisions and attention advance even out of view.
    // Each pose is absolute, so only the current frame ever needs a rig.
    function poseAll() {
      for (const pose of walkers) pose.actor.pose(t + pose.offset, pose);
    }
    if (defer) return poseAll;
    poseAll();
  }
  return { update, cast, sleep };
}
