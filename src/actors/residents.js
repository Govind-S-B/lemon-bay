import { ramp, turn, pulse } from './steps.js';
import { TAU, smooth, mix } from '../scenery/core.js';

import { person } from '../buildings/person.js';

import { locals, neighbours } from './neighbours.js';
import { guests, passengers, reed, visitor } from '../simulation/visitors.js';
import { dayCoach } from '../buildings/coach.js';
import { GONE, visitAge } from '../simulation/rush.js';
import { coachRoad } from '../scenery/road.js';
import { settings } from '../scenery/settings.js';
export const localTrips = locals;
export const isWalker = (id) => locals.includes(id) || guests.includes(id);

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
  const rest = pulse(stop, 0.186, 0.449, pause - 0.42, pause);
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
function makeRoom(a, b, angle, space, plan, others, free) {
  const side = (a.pose.goalX - b.x) * Math.cos(angle) < (a.pose.goalZ - b.z) * Math.sin(angle) ? 1 : -1;
  search: for (let i = 0; i < 25; i++) {
    const yaw = angle + (side * Math.ceil(i / 2) * (i % 2 ? 1 : -1) * Math.PI) / 12;
    const x = b.x - space * Math.sin(yaw);
    const z = b.z - space * Math.cos(yaw);
    if (!plan.safe([x, z], 0.299)) continue;
    for (let j = free; j < others.length; j++) {
      const p = others[j];
      if (p !== b && !(Math.hypot(x - p.x, z - p.z) >= p.radius + a.radius - 0.018)) continue search;
    }
    a.x = x;
    a.z = z;
    return;
  }
}
function separate(walkers, plan, dt, traffic, others) {
  let count = 0;
  // Leave space for passing traffic. This only affects the figures, never
  // the path mesh or the grid of valid construction sites.
  for (const a of walkers) {
    const { pose } = a;
    if (pose.threshold) continue;
    others[count++] = a;
    const side = pose.walk * 0.156;
    if (side) sidestep(a, side * Math.cos(pose.yaw), -side * Math.sin(pose.yaw), plan);
    // Start at the last safe footfall. If two routes cross, separating the
    // ideal points each frame can flip the passing side halfway through.
    pose.goalX = a.x;
    pose.goalZ = a.z;
    const { position: p, visible } = pose.actor.root;
    if (dt > 0 && visible) {
      const [x, z] = plan.guide([p.x, p.z], [a.x, a.z]);
      const dx = x - p.x,
        dz = z - p.z,
        d = Math.hypot(dx, dz);
      const pace = 2.322;
      const follow = Math.min(1 - Math.exp(-(5 + 14 * pose.walk) * dt), (pace * dt) / Math.max(0.001, d));
      a.x = p.x + dx * follow;
      a.z = p.z + dz * follow;
    }
  }
  // Preserve pair order. The steps and the teller window need precise
  // foot placement, so test those after the free walkers on each pass.
  const free = count;
  for (const p of traffic) others[count++] = p;
  for (const a of walkers) if (a.pose.threshold && !a.pose.inside) others[count++] = a;
  others.length = count;
  for (let pass = 0; pass < 4; pass++) {
    let overlap = false;
    for (let i = 0; i < free; i++)
      for (let j = i + 1; j < others.length; j++) {
        const a = others[i], b = others[j];
        const dx = b.x - a.x,
          dz = b.z - a.z;
        const space = a.radius + b.radius;
        if (dx * dx + dz * dz > space * space) continue;
        overlap = true;
        const gap = Math.hypot(dx, dz);
        const angle = gap < 0.001 ? a.pose.yaw + Math.PI * 0.5 : Math.atan2(dx, dz);
        if (j >= free) {
          makeRoom(a, b, angle, space, plan, others, free);
          continue;
        }
        const strength = (space - gap) * 0.985;
        const share = 0.5 + 0.235 * (a.pose.walk - b.pose.walk);
        const sin = Math.sin(angle), cos = Math.cos(angle);
        const u = strength * sin, v = strength * cos;
        sidestep(a, -u * share, -v * share, plan);
        sidestep(b, u * (1 - share), v * (1 - share), plan);
        if (!pass && dt > 0) {
          // Redirect the blocked part of the stride along the tangent.
          // This lets walkers pass a queue without pushing it backwards.
          const ix = a.pose.goalX - b.pose.goalX + dx,
            iz = a.pose.goalZ - b.pose.goalZ + dz;
          const normal = (ix * dx + iz * dz) / Math.max(0.01, gap);
          const slide = Math.min(2.42, Math.max(0, normal - 0.057) * 8) * dt * (ix * dz < iz * dx ? -1 : 1);
          const tx = slide * cos, tz = -slide * sin;
          sidestep(a, tx * (1 - share), tz * (1 - share), plan);
          sidestep(b, -tx * share, -tz * share, plan);
        }
      }
    if (!overlap) break;
  }
}

// Only the animation pauses for a greeting. Keep it on its route and
// gradually make up the time afterwards. Production never pauses.
function attention(actor, t, dt) {
  const age = t - actor.hello;
  if (age >= 2.41 && !actor.delay) return 0;
  const stop = pulse(age, 0, 0.26, 2.02, 2.41);
  actor.delay = Math.max(0, actor.delay + dt * (stop - 0.117 * (1 - stop)));
  return pulse(age, 0.081, 0.527, 1.977, 2.351);
}
function greet(pose, id, t, amount, age) {
  pose.walk = (pose.walk || 0) * (1 - amount);
  pose.yaw = turn(pose.yaw, Math.PI / 4 + 0.099, amount);
  pose.bow = mix(pose.bow || 0, 0.019, amount);
  pose.clap = (pose.clap || 0) * (1 - amount);
  pose.look = mix(pose.look, 0.089 * Math.sin(t * 4.293), amount);
  pose.wave = mix(pose.wave || 0, 1, amount);
  if (id === 'kit') {
    // A short, smiling squint as Kit waves.
    pose.cheer = pulse(age, 0.854, 0.95, 1.077, 1.212);
    pose.bow += 0.11 * pose.cheer;
  }
  pose.attention = amount;
}

// A brief glance when two neighbours pass. Keep the gaze within the
// forward arc. Shoulders, feet and the hand holding a load stay on course.
function glance(a, walkers, ease) {
  const { pose, x, z } = a, { actor, yaw } = pose;
  let angle = 0,
    best = 0;
  if (!pose.attention && !pose.wave)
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
  actor.glance = mix(actor.glance, angle, ease);
  pose.look += actor.glance;
}

export function residents(parent, light, road) {
  const cast = {};
  const door = new Set();
  const crew = [], walkers = [], contacts = [];
  function makeFigure(id, profile) {
    const figure = person(parent, profile?.id || id, light.material, profile);
    // Only the original skeletons have a baked vertex study. A
    // neighbour's hairstyle and garment change both the index and its order.
    if (profile) figure.root.children.find((c) => c.isSkinnedMesh).geometry.userData.skySlot = 16;
    figure.root.visible = false;
    return figure;
  }
  function add(id, profile) {
    cast[id] = {
      key: id,
      route: localTrips.indexOf(id),
      // Preserve the original phase after skipping the four employee models.
      offset: (crew.length + 4) * 0.608,
      ...makeFigure(id, profile),
      delay: 0,
      glance: 0,
      freeIn: 0,
      hello: -Infinity,
      greet() {
        if ((last ?? 0) - this.hello > 2.3) this.hello = (last ?? 0) + this.freeIn;
      },
    };
    crew.push(cast[id]);
  }
  // The four employee body types never walk on their own. Only the
  // original three residents need persistent figures at startup.
  for (const id of locals.slice(0, 3)) add(id);
  let previous, last, sleeping, coach, arrival, firstVisit;
  function seat(slot, profile) {
    const id = guests[slot];
    const actor = cast[id];
    if (actor) {
      // Only this seat's figure and rig are private. Its contact shadow
      // shares the same plane and material as the other residents.
      actor.root.removeFromParent();
      const mesh = actor.root.children.find(child => child.isSkinnedMesh);
      mesh.geometry.dispose();
      mesh.skeleton.dispose();
      Object.assign(actor, makeFigure(id, profile));
      actor.glance = actor.freeIn = 0;
      actor.hello = -Infinity;
      actor.tour = null;
    } else add(id, profile);
    cast[id].slot = slot;
    cast[id].footfall = cast[id].root.getObjectByName('Footfall');
  }
  // A greeting needs short frame steps.
  // After that only the linear recovery of a route delay remains.
  function sleep() {
    for (const actor of crew)
      if (actor.root.visible && last - actor.hello < 2.41) return false;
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
    if (age >= 0 && age < GONE) {
      if (!coach) {
        road ??= coachRoad(settings.trail);
        coach = dayCoach(parent, light, road);
      }
      if (arrival !== state.rush.at || firstVisit !== state.rush.first) {
        passengers(state.rush).forEach((profile, slot) => seat(slot, profile));
        if (!cast.reed) seat(3, reed);
        arrival = state.rush.at;
        firstVisit = state.rush.first;
      }
      coach.root.visible = true;
      const { bay, shop } = state.rush;
      const { gate, side } = road.bays[bay];
      trip = { age, cart: coach.move(t, age, bay), shop, gate, side };
    } else if (coach) coach.root.visible = false;
    const poses = [];
    for (const actor of crew) {
      const i = actor.route;
      const line = plan.visits[i];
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
        : stroll(line, t - actor.delay, i, actor, door);
      if (guest) actor.footfall.visible = !pose.threshold;
      actor.onSteps = pose.threshold;
      actor.freeIn = pose.freeIn ?? 0;
      if (amount > 0) greet(pose, actor.key, t, amount, t - actor.hello);
      // Coach seats, door steps and greetings have different pose fields.
      // Keep a uniform record for the repeated pair tests. Deferred rig
      // work gets its own poses so a later frame can reuse these records.
      const a = walkers[poses.length] ??= {};
      a.pose = pose;
      a.x = pose.x;
      a.z = pose.z;
      pose.actor = actor;
      a.radius = pose.radius = actor.who.scale * (0.212 + 0.139 * actor.who.weight);
      poses.push(pose);
    }
    walkers.length = poses.length;
    separate(walkers, plan, cut ? 0 : dt, traffic, contacts);
    const ease = 1 - Math.exp(-7.8 * (cut ? 1 : dt));
    const turnRate = 1 - Math.exp(-19 * dt);
    for (const a of walkers) {
      glance(a, walkers, ease);
      const { x, z, pose } = a, { root, slot } = pose.actor;
      pose.x = x;
      pose.z = z;
      // Seats and the folding step are moving reference points. A capped
      // pedestrian stride would let the coach pull out from under a rider.
      const snapped = cut || !root.visible || (slot != null && pose.threshold);
      const p = root.position;
      const stride = snapped ? 1 : Math.min(1, (dt * 3.123) / Math.max(0.0001, Math.hypot(x - p.x, z - p.z)));
      p.set(mix(p.x, x, stride), pose.height ?? 0.034, mix(p.z, z, stride));
      root.rotation.y = turn(root.rotation.y, pose.yaw, snapped ? 1 : turnRate);
      root.visible = !pose.inside;
    }
    previous = plan;
    last = t;
    // Navigation, collisions and attention advance even out of view.
    // Each pose is absolute, so only the current frame ever needs a rig.
    function poseAll(onScreen) {
      for (const pose of poses) {
        const { actor } = pose;
        if (actor.root.visible && (!onScreen || onScreen(actor.root, true)))
          actor.pose(t + actor.offset, pose);
      }
    }
    if (defer) return poseAll;
    poseAll();
  }
  return { update, cast, sleep, crew, get coach() { return coach; } };
}
