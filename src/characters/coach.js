import * as T from '../../vendor/three.module.js';
import { horse, collar, girth } from './horse.js';
import { knots, vec, mix, slab, part, carry, fromPart } from '../buildings/cladding.js';
import { walkPath } from './routes.js';
import { ramp, turn } from './steps.js';
import { PARK, DEPART, GONE } from '../mechanics/rush.js';
import {
  both,
  joint,
  group,
  batch,
  relief,
  band,
  box,
  beam,
  rod,
  pipe,
  WOOD,
  GOLD,
  LEATHER,
  METAL,
  iron,
  trim,
  brass,
  oak,
  pine,
} from '../rendering/geometry.js';

const green = 0x13645c,
  teal = 0x2e9983,
  red = 0xc34332,
  leather = 0x51292a;
const gap = 2.08;

// A broad rim and eight spokes keep their shape from the high village camera.
function wheel(root, side, radius, z) {
  const hub = joint(root, side * 0.709, radius, z);
  const rim = group(hub);
  rim.rotation.z = -Math.PI / 2;
  band(rim, 0x382734, 0, 0, 0, radius, 0.132, 0.052, METAL);
  band(rim, 0xc47731, 0, 0, 0, radius - 0.038, 0.128, 0.053, WOOD);
  for (let k = 0; k < 4; k++) {
    box(rim, 0xf2af57, 0, 0, 0, (radius - 0.065) * 2, 0.067, 0.065, 0.013, WOOD).rotation.y = (k * Math.PI) / 4;
  }
  rod(rim, green, [0, -0.089, 0], [0, 0.089, 0], 0.11, WOOD, 12);
  rod(rim, brass, [0, side * 0.076, 0], [0, side * 0.124, 0], 0.084, GOLD, 12, 0.073);
  box(rim, trim, 0, side * 0.123, 0, 0.081, 0.031, 0.081, 0.014, GOLD);
  return hub;
}

function wagon(root) {
  const wheels = [];
  const deck = part(root, 'Day coach');
  slab(deck, green, 0, 0.452, 0, 1.214, 0.145, 1.842, 0.115, WOOD);
  slab(deck, 0xfdb34b, 0, 0.536, 0, 1.255, 0.065, 1.883, 0.12, 0);
  box(deck, 0xba753b, 0, 0.592, 0, 1.162, 0.034, 1.779, 0.019);
  for (const front of both) {
    const radius = front > 0 ? 0.327 : 0.393;
    const z = front * 0.593;
    rod(root, iron, [-0.772, radius, z], [0.772, radius, z], 0.059);
    for (const s of both) wheels.push({ radius, wheel: wheel(root, s, radius, z) });

    // Leave the aisle and both steps open. The riders' hips meet the
    // cushion at the same height on both benches.
    const seat = front > 0 ? 0.39 : -0.406;
    box(deck, green, 0, 0.653, seat - 0.078, 1.13, 0.116, 0.285, 0.029);
    slab(deck, red, 0, 0.687, seat - 0.064, 1.094, 0.11, 0.287, 0.066, LEATHER, 0.03);
    box(deck, teal, 0, 0.873, seat - 0.245, 1.164, 0.478, 0.093, 0.023);
    slab(deck, pine, 0, 1.068, seat - 0.245, 1.197, 0.078, 0.133, 0.056, 0);
  }
  box(deck, green, 0, 0.755, 0.859, 1.173, 0.32, 0.111, 0.029);
  slab(deck, pine, 0, 0.881, 0.861, 1.193, 0.076, 0.144, 0.05, 0);
  for (const s of both) {
    beam(root, oak, [s * 0.492, 0.428, -0.84], [s * 0.492, 0.428, 0.89], 0.12, 0.128);
    const rail = group(deck, s * 0.563, 0, 0);
    for (const [z, depth] of knots`-.564 .68, .751 .319`) {
      slab(rail, teal, 0, 0.59, z, 0.118, 0.423, depth, 0.055, 0);
      box(rail, green, 0, 0.663, z, 0.125, 0.139, depth + 0.001, 0.027);
      slab(rail, pine, 0, 0.996, z, 0.147, 0.072, depth + 0.042, 0.056, 0);
    }
    for (const z of [-0.841, 0.839]) {
      box(rail, trim, 0, 1.085, z, 0.151, 0.089, 0.151, 0.035, GOLD);
    }
    // A flat gilt lemon faces out from each side panel.
    const crest = group(rail, s * 0.066, 0.875, -0.566, (s * Math.PI) / 2);
    relief(
      crest,
      trim,
      0,
      -0.012,
      0,
      knots`
        -.121 -.013, -.093 -.037, -.04 -.063,
        .024 -.062, .074 -.04, .101 .014,
        .117 .032, .076 .063, .016 .068,
        -.057 .051
      `,
      0.021,
      0.01,
      GOLD,
    ).rotation.z = 0.29;
    relief(
      crest,
      0xf9d566,
      -0.02,
      0.067,
      0,
      knots`-.07 .033, -.019 .031, .012 0, -.035 .001`,
      0.022,
      0.008,
      GOLD,
    );
    box(deck, oak, s * 0.69, 0.276, 0.037, 0.373, 0.083, 0.367, 0.038);
    for (const end of both)
      beam(
        deck,
        iron,
        [s * 0.569, 0.541, 0.037 + end * 0.113],
        [s * 0.656, 0.28, 0.037 + end * 0.113],
        0.051,
        0.05,
        METAL,
        0.009,
      );
  }

  // Strapped luggage behind the rear seat.
  box(deck, 0x8d4530, 0, 0.771, -0.835, 0.988, 0.35, 0.361, 0.052, LEATHER);
  slab(deck, 0xb56137, 0, 0.888, -0.835, 1.009, 0.113, 0.374, 0.073, LEATHER);
  for (const s of both) {
    box(deck, leather, s * 0.292, 0.808, -0.846, 0.074, 0.412, 0.377, 0.035, LEATHER);
    box(deck, trim, s * 0.292, 0.85, -1.034, 0.096, 0.087, 0.028, 0.013, GOLD);
  }
  return (distance, moving) => {
    for (const { wheel, radius } of wheels) wheel.rotation.x = distance / radius;
    deck.position.y = moving * Math.sin(distance * 6.5) * 0.014;
    deck.rotation.z = moving * 0.014 * Math.sin(distance * 4.31);
  };
}

// Beyond the flat meadow, carry a small contact shadow up the grade. The
// town's dynamic light maps take over at the bottom of the hill.
function contact(node, wheels = false) {
  const shade = new T.Mesh(
    new T.PlaneGeometry(2.43, 2.81),
    new T.ShaderMaterial({
      uniforms: { wheels: { value: wheels } },
      transparent: true,
      depthWrite: false,
      vertexShader: `
      out vec2 d;
      out float west;
      void main(){
        d=position.xy;
        west=-(modelMatrix*vec4(position,1.)).x;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_Position.z+=projectionMatrix[2][2]*.18;
      }`,
      fragmentShader: `
      in vec2 d;
      in float west;
      uniform bool wheels;
      void main(){
        vec2 p=d*vec2(1.14,.87);
        float alpha=.47*(1.-smoothstep(.1,1.18,dot(p,p)));
        if(wheels){
          vec2 wheel=(abs(d)-vec2(.709,.593))*vec2(4.,2.85);
          alpha+=.55*exp(-1.7*dot(wheel,wheel));
        }
        frag=vec4(.074,.031,.057,alpha*smoothstep(26.75,28.,west));
      }`,
    }),
  );
  shade.name = 'Road shadow';
  shade.rotation.x = -Math.PI / 2;
  shade.position.y = 0.039;
  shade.userData.decor = true;
  node.add(shade);
}

export function coachPath(road, bay = road.bays[0]) {
  const path = walkPath(bay.incoming.concat(bay.outgoing.slice(1)));
  const stop = walkPath(bay.incoming).length;
  return (age) => {
    const leaving = age >= DEPART;
    const { distance, speed } = leaving
      ? ramp((age - DEPART) / 1000, (GONE - DEPART) / 1000)
      : ramp(age / 1000, PARK / 1000);
    const at = leaving ? mix(stop, path.length, distance) : mix(gap, stop, distance);
    const lead = path.sample(at);
    const [x, z] = path.pointAt(at - gap);
    const yaw = Math.atan2(lead.x - x, lead.z - z);
    // Length along a bend exceeds the straight-line distance. Keep both
    // traces attached to the collar even at the tightest turn.
    const cart = { x: lead.x - gap * Math.sin(yaw), z: lead.z - gap * Math.cos(yaw), yaw };
    for (const p of [cart, lead]) {
      p.y = road.grade(p.x) + 0.016;
      const dx = Math.sin(p.yaw) * 0.51;
      p.pitch = Math.atan2(road.grade(p.x - dx) - road.grade(p.x + dx), 1.02);
    }
    return { cart, lead, distance: at, speed };
  };
}

export function dayCoach(parent, light, road) {
  const root = group(parent);
  root.name = 'West road coach';
  const front = joint(root),
    back = joint(root);
  const step = horse(front, light.material);
  const roll = wagon(back);
  const delta = vec();
  const traces = both.map((s) => {
    const strap = part(root, 'Rein'),
      shaft = part(root, 'Shaft');
    box(shaft, oak, 0, 0, 0.486, 0.076, 0.09, 1.01, 0.019, WOOD);
    box(shaft, brass, 0, 0, 0.965, 0.093, 0.107, 0.082, 0.019, GOLD);
    rod(shaft, trim, [-0.058, 0, 1], [0.058, 0, 1], 0.044, GOLD, 10);
    pipe(
      strap,
      leather,
      knots`0 0 0, 0 -.086 .47, 0 0 1`,
      0.015,
      LEATHER,
      12,
    );
    // Both ends follow their own pitch on the hill. The brass pins
    // move with the harness as each pair of hooves takes the weight.
    function span(node, x, y, z, [px, py, pz], outset, lift) {
      fromPart(back, node.position.set(s * x, y, z));
      delta.set(s * (px / 1000 + outset), py / 1000 + lift, pz / 1000);
      fromPart(front, delta).sub(node.position);
      node.scale.z = delta.length();
      // Keep the rein's sag vertical when the road turns through -Z.
      const pitch = -Math.atan2(delta.y, Math.hypot(delta.x, delta.z));
      node.rotation.set(pitch, Math.atan2(delta.x, delta.z), 0, 'YXZ');
    }
    return (lift) => {
      span(shaft, 0.508, 0.428, 0.789, collar, 0.036, lift);
      span(strap, 0.563, 1.085, 0.839, girth, 0.007, lift);
    };
  });
  batch(root, light.material);
  contact(front);
  contact(back, true);
  const routes = road.bays.map((bay) => coachPath(road, bay));
  function move(t, age, bay = 0) {
    const { lead, cart, distance, speed } = routes[bay](age);
    carry(back, cart);
    // The body stays between the shafts. Turn the head into the bend.
    const bend = turn(cart.yaw, lead.yaw, 1) - cart.yaw;
    carry(front, lead, cart.yaw + 0.24 * bend);
    const lift = step(t, distance, speed, 0.76 * bend);
    roll(distance, speed);
    for (const tighten of traces) tighten(lift);
    return cart;
  }
  const target = { position: vec(), scale: vec(1.5, 1.5, 1.5), home: root };
  function focus() {
    target.visible = root.visible;
    target.position.copy(back.position).lerp(front.position, 0.53);
    return target;
  }
  return { root, front, back, move, focus };
}
