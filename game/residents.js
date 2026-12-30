import { ramp, turn } from './actors/steps.js';
import { animateRigs } from './actors/pose.js';
import { TAU, smooth, mix } from '../scenery/core.js';

import { people, person } from './objects/person.js';

import { locals, neighbours } from './actors/neighbours.js';
import { guests, passengers, visitor } from './visitors.js';
import { dayCoach } from './objects/coach.js';
import { GONE, visitAge } from './rush.js';
import { coachRoad } from '../scenery/road.js';
import { settings } from '../scenery/settings.js';
export const localTrips = locals;
export const isWalker = (id) => locals.includes(id) || guests.includes(id);
const paceByShop = { press: 1.67, mine: 1.37, drill: 1.328, works: 1.253 };
// The production clock determines the handoff at the hall. A distant farm
// warrants a larger load every few cycles instead of an implausibly fast walk.
// The ledger still works independently when the scene is hidden or offline.
export function delivery(state, id, line, t, delay = 0) {
  const site = state.sites[id];
  const cycle = state.exhibit[id].cycle;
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

// A walk can span several shopping streets. Time its legs once when the
// layout changes, then sample the same schedule through greetings and waits.
function timetable(trips, index, t) {
  const pace = [0.979, 1.125, 1.342][index] ?? 0.986 + 0.221 * Math.sin(index * 4.3);
  const pause = [2.116, 2.739, 1.762][index] ?? 1.829 + 0.402 * Math.cos(1.762 * index);
  let duration = 0;
  const legs = trips.map(({ line, look, gesture, shop }, i) => {
    const span = line.length / pace + 0.39;
    const rest = gesture === 'door' ? 4.9 : shop ? pause * (0.78 + 0.22 * Math.sin(3.81 * i + index)) : pause;
    const start = duration;
    duration += span + rest;
    return { line, look, gesture, start, span, rest };
  });
  let offset = duration * ([0.25, 0.153, 0.86][index] ?? (index * 0.618) % 1);
  // A newly added neighbour should be visible and easy to select. If their
  // first pose would be behind the porch roof, start a stride past the steps.
  const first = (t + offset) % duration;
  for (const { start, span, rest, gesture } of legs) {
    const arrival = start + span;
    if (gesture === 'door' && first >= arrival - 1 && first < arrival + rest) {
      offset += arrival + rest - first + 1.25;
      break;
    }
  }
  return { trips, pace, duration, offset, legs };
}

function stroll(trips, t, index, actor, door) {
  if (actor.schedule?.trips !== trips) {
    actor.schedule = timetable(trips, index, t);
    actor.doorDelay = 0;
  }
  const { pace, duration, offset, legs } = actor.schedule;
  const stride = actor.who.stride;
  const clock = (((t - actor.doorDelay) % duration) + duration + offset) % duration;
  let i = 0;
  while (i + 1 < legs.length && clock >= legs[i + 1].start) i++;
  const { line, look, gesture, start, span, rest: pause } = legs[i];
  const prev = legs[(i + legs.length - 1) % legs.length];
  let age = clock - start;
  // One person uses the oak doorway at a time. The next guest
  // waits on the public approach where others can still pass.
  let waiting = false;
  if (gesture === 'door') {
    const queued = door.has(actor);
    const ahead = queued ? [...door].indexOf(actor) : door.size;
    // Hold back another stride for each neighbour already waiting.
    // As the line advances, each person walks up to the vacant spot.
    const spacing = 1.16 + 0.77 * Math.max(0, ahead - 1);
    const waitAt = Math.max(0.05, span - spacing / pace);
    if (age >= waitAt) {
      door.add(actor);
      if (ahead) {
        waiting = true;
        actor.doorDelay += age - waitAt;
        age = waitAt;
      } else if (queued && !actor.onSteps && age >= span) {
        // Someone carrying a deposit may have pushed us off schedule.
        // Stay on the public path until we actually reach the doorstep.
        const [x, z] = line.points.at(-1);
        const p = actor.root.position;
        if (Math.hypot(p.x - x, p.z - z) > 0.36) {
          actor.doorDelay += age - span + 0.12;
          age = span - 0.12;
        }
      }
    }
  } else door.delete(actor);
  const { distance, speed } = ramp(age, span);
  const at = distance * line.length;
  const p = line.sample(at);
  const stop = age - span;
  const leaving = prev.gesture === 'door' ? Math.PI / 2 : prev.look;
  const yaw = turn(turn(leaving, p.yaw, smooth(0, 0.362, age)), look, smooth(-0.229, 0.316, stop));
  if (gesture === 'door' && stop >= 0) {
    // Use the wooden steps, walk through the doorway, then emerge again.
    // This private segment is the only part inside the hall footprint.
    const outside = Math.min(stop, pause - stop);
    const step = ramp(outside, 1.94);
    const walk = 2.09 * step.distance;
    const entering = stop < pause / 2;
    const heading = entering ? -Math.PI / 2 : Math.PI / 2;
    return {
      x: p.x - walk,
      z: p.z,
      height: 0.034 + 0.17 * smooth(0.45, 0.84, walk),
      yaw: turn(yaw, heading, smooth(0, 0.25, stop)),
      threshold: true,
      inside: walk > 1.94,
      walk: step.speed,
      stride: (TAU * (entering ? walk : 4.18 - walk)) / stride,
      stepLength: stride,
      look: 0,
    };
  }
  const rest = smooth(0.186, 0.449, stop) * (1 - smooth(pause - 0.42, pause, stop));
  const nod = gesture === 'nod' ? 0.216 * (0.5 - 0.5 * Math.cos(7.67 * stop)) * rest : 0;
  return {
    x: p.x,
    z: p.z,
    yaw,
    walk: waiting ? 0 : speed,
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
// At an inside corner a push straight away from the cashier can put
// the pedestrian inside the wall. Find the closest clear footfall on
// the arc instead. The final stride limiter keeps this a walking step.
function makeRoom(a, b, angle, space, plan, traffic) {
  const side = (a.goalX - b.x) * Math.cos(angle) < (a.goalZ - b.z) * Math.sin(angle) ? 1 : -1;
  for (let i = 0; i < 25; i++) {
    const yaw = angle + (side * Math.ceil(i / 2) * (i % 2 ? 1 : -1) * Math.PI) / 12;
    const x = b.x - space * Math.sin(yaw);
    const z = b.z - space * Math.cos(yaw);
    if (
      plan.safe([x, z], 0.299) &&
      traffic.every((p) => p === b || Math.hypot(x - p.x, z - p.z) >= p.radius + a.radius - 0.018)
    ) {
      a.x = x;
      a.z = z;
      return;
    }
  }
}
function separate(walkers, plan, dt, traffic) {
  // The steps and the teller window need precise foot placement.
  const lanes = walkers.filter((a) => a.threshold && !a.inside);
  const fixed = lanes.length ? traffic.concat(lanes) : traffic;
  const others = fixed.length ? walkers.concat(fixed) : walkers;
  // Leave space for passing traffic. This only affects the figures, never
  // the path mesh or the grid of valid construction sites.
  for (const a of walkers) {
    if (a.threshold) continue;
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
  for (let pass = 0; pass < 4; pass++) {
    let overlap = false;
    for (let i = 0; i < walkers.length; i++)
      for (let j = i + 1; j < others.length; j++) {
        const a = walkers[i],
          b = others[j];
        if (a.threshold || (b.threshold && j < walkers.length)) continue;
        const dx = b.x - a.x,
          dz = b.z - a.z;
        const space = a.radius + b.radius;
        if (dx * dx + dz * dz > space * space) continue;
        overlap = true;
        const gap = Math.hypot(dx, dz);
        const strength = (space - gap) * 0.985;
        const share = 0.5 + 0.235 * ((a.walk || 0) - (b.walk || 0));
        const angle = gap < 0.001 ? a.yaw + Math.PI * 0.5 : Math.atan2(dx, dz);
        if (j >= walkers.length) {
          makeRoom(a, b, angle, space, plan, fixed);
          continue;
        }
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

export function residents(parent, light, road) {
  const cast = {};
  const door = new Set();
  const crew = [],
    actors = [];
  function add(id, profile) {
    const figure = person(parent, profile?.id || id, light.material, profile);
    // Only the seven original skeletons have a baked vertex study. A
    // neighbour's hairstyle and garment change both the index and its order.
    if (profile) figure.root.children.find((c) => c.isSkinnedMesh).geometry.userData.skySlot = 16;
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
    actors.push([id, cast[id]]);
    crew.push(cast[id]);
  }
  for (const id in people) add(id);
  animateRigs(crew);
  let previous, last, sleeping, coach;
  // A greeting and a return to work need their short frame steps.
  // After that only the linear recovery of a route delay remains.
  function sleep() {
    for (const [, actor] of actors)
      if (actor.root.visible && (actor.rejoining || last - actor.hello < 2.41)) return false;
    sleeping = true;
    return true;
  }
  function update(t, state, plan, defer, traffic = []) {
    const dt = t - last;
    const cut = previous !== plan || !(dt >= 0 && dt < 0.26);
    const elapsed = !cut || (sleeping && previous === plan) ? dt : 0;
    sleeping = false;
    if (cut) door.clear();
    for (let i = 3; i < plan.visits.length; i++) {
      const id = localTrips[i];
      if (!cast[id]) add(id, neighbours[i - 3]);
    }
    const age = visitAge(state);
    let trip;
    if (age >= 0 && age < GONE && !state.exhibit) {
      if (!coach) {
        road ??= coachRoad(settings.trail);
        coach = dayCoach(parent, light, road);
        guests.forEach((id, i) => {
          add(id, passengers[i]);
          const actor = cast[id];
          actor.slot = i;
          actor.footfall = actor.root.getObjectByName('Footfall');
        });
      }
      coach.root.visible = true;
      const { bay, shop } = state.rush;
      const { gate, side } = road.bays[bay];
      trip = { age, cart: coach.move(t, age, bay), shop, gate, side };
    } else if (coach) coach.root.visible = false;
    const walkers = [];
    for (let k = 0; k < actors.length; k++) {
      const [id, actor] = actors[k];
      const site = state.sites[id],
        i = localTrips.indexOf(id);
      const line = site ? site.manager && plan.routes[id] : plan.visits[i];
      const guest = actor.slot != null;
      actor.onRoute = guest ? !!trip : !!line && line.length >= 0.03;
      if (!actor.onRoute) {
        actor.root.visible = false;
        actor.schedule = null;
        if (guest) actor.tour = null;
        continue;
      }
      const amount = attention(actor, t, elapsed);
      const pose = guest
        ? visitor(actor, actor.slot, trip, plan)
        : site
        ? delivery(state, id, line, t, actor.delay)
        : stroll(line, t - actor.delay, i, actor, door);
      if (guest) actor.footfall.visible = !pose.threshold;
      if (site) changeShift(actor, site, pose, plan, cut ? 0 : dt, id, amount);
      actor.onSteps = pose.threshold;
      actor.freeIn = pose.freeIn ?? 0;
      if (amount > 0) {
        if (site) pose.settle = mix(pose.settle || 0, 1, amount);
        greet(pose, id, t, amount, t - actor.hello);
      }
      const who = actor.who;
      const radius = who.scale * (0.212 + 0.139 * who.weight + 0.057 * (pose.carry || 0));
      pose.actor = actor;
      pose.radius = radius;
      pose.offset = k * 0.608;
      walkers.push(pose);
    }
    separate(walkers, plan, cut ? 0 : dt, traffic);
    for (const walker of walkers) glance(walker, walkers, cut ? 1 : dt);
    for (const pose of walkers) {
      const { x, z, yaw, actor } = pose;
      const { root } = actor;
      // Seats and the folding step are moving reference points. A capped
      // pedestrian stride would let the coach pull out from under a rider.
      const snapped = cut || !root.visible || (actor.slot != null && pose.threshold);
      const damp = snapped ? 1 : 1 - Math.exp(-19 * dt);
      const p = root.position;
      const distance = Math.hypot(x - p.x, z - p.z);
      const stride = snapped ? 1 : Math.min(1, (dt * 3.123) / Math.max(0.0001, distance));
      p.set(mix(p.x, x, stride), pose.height ?? 0.034, mix(p.z, z, stride));
      root.rotation.y = turn(root.rotation.y, yaw, damp);
      root.visible = !pose.inside;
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
  return { update, cast, sleep, crew, get coach() { return coach; } };
}
