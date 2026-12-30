import { knots } from '../rendering/knots.js';
import { rings } from './grove.js';
import { Shape, ridge, vec, random, rgb, tint, TAU } from '../rendering/meshes.js';

// Tilt the lower trunk to follow the ground tangent.
export function trunkSlope({ ground }, x, z, size, fir = false) {
  const d = size * (fir ? 0.54 : 0.55);
  const dx = (ground(x + d, z) - ground(x - d, z)) / (2 * d);
  const dz = (ground(x, z + d) - ground(x, z - d)) / (2 * d);
  const sink = fir ? 0.12 : Math.min(0.39, Math.hypot(dx, dz) * 0.182);
  return [dx, dz, sink * size];
}

// Sides, distant rings, then the radius and light at each elbow.
// Only the bole flares into the ground.
const sprig = [5, [0, 2], knots`.062 1, .044 .96, .027 .93`];
const root = [6, [0, 2, 3, 4], knots`.031 .57, .092 .742, .121 .938, .178 1.04, .105 .86`];
const fork = [8, [0, 1, 3, 5], knots`.78 .81, 1.104 .926, .91 1.031, .933 1.043, .77 .953, .506 .71`];
const bole = [11, [0, 1, 3, 4, 5, 6], knots`
  .42 .53, .36 .724, .305 .962, .281 1.05, .255 1.01, .212 .93, .11 .66
`, true];

export const radial = (a, y = 0, r = 1) => vec(Math.cos(a) * r, y, Math.sin(a) * r);
const between = (a, b, t) => vec().lerpVectors(a, b, t);

// Turn the fluted cross section with each elbow.
function limb(s, [sides, rows, profile, flare], nodes, tone, phase, girth = 1) {
  const start = s.p.length / 3;
  const basis = radial(phase);
  const p = vec(), axis = vec(), second = vec();
  for (let j = 0; j < nodes.length; j++) {
    const center = nodes[j], [width, tinting] = profile[j];
    const radius = width * girth;
    axis.subVectors(nodes[j + 1] || center, nodes[j - 1] || center).normalize();
    if (Math.abs(axis.dot(basis)) > 0.97) basis.set(0, 1, 0);
    second.crossVectors(axis, basis).normalize();
    basis.crossVectors(second, axis).normalize();
    for (let i = 0; i < sides; i++) {
      const a = (TAU * i) / sides;
      const t = a + j * 0.064;
      const flute = Math.sin(3 * a + phase);
      const face = 0.084 * flute + 0.053 * Math.cos(4 * a - phase);
      const groove = flare ? (0.145 + 0.13 * Math.cos(5 * a)) * Math.max(0, 1 - 0.366 * j) : 0.0;
      const w = radius * (1 + face + groove);
      p.copy(center)
        .addScaledVector(basis, Math.cos(t) * w)
        .addScaledVector(second, Math.sin(t) * w * 0.934);
      const light = tinting * (0.991 + 0.078 * Math.cos(4 * a + 0.18 * j) + 0.049 * flute);
      s.point(p.x, p.y, p.z, tint(tone, light), flute * 0.31 + Math.cos(4 * a) * 0.23, p.y);
    }
    if (j) s.joinRow(sides, true);
  }
  rings(s, Math.ceil(sides / 2), rows.length, (i, j) => start + 2 * i + sides * rows[j]);
}

// A curled shoot on a few of the larger limbs. The top two leaves cup
// the stem while the outer pair unfold and tip down at their ends.
const leafSpray = knots`
  1.15 .264 .617 .586 0x94b434, -1.557 .301 .821 .74 0xa8cf49,
  .37 .345 .39 .91 0x86c331, -.37 .266 1.1 .95 0xc6df43
`;
const bud = ridge([0.087, 0.33, -0.087], [1 - 0.066, 1.138, 1 + 0.066]);
const leafEdge = knots`0 .042, .327 .258, .62 .311, .827 .24, 1 .015`;
function shoot(bark, buds, origin, dir, size, wood) {
  const tip = origin.clone().addScaledVector(dir, size);
  const stem = between(origin, tip, 0.68);
  stem.y -= 0.077;
  limb(bark, sprig, [origin, stem, tip], wood, 0.51);
  const turn = Math.atan2(dir.z, dir.x);
  for (const [a, len, raise, t, hex] of leafSpray) {
    const foot = between(stem, tip, (t - 0.68) / 0.32);
    const dx = Math.cos(turn + a), dz = Math.sin(turn + a);
    const l = len * (0.66 + size), color = rgb(hex);
    for (const [q, w] of leafEdge) {
      bud(buds, q, foot.x + dx * l * q, foot.y + l * q * (raise + 0.489 - 0.726 * q),
        foot.z + dz * l * q, dz, -dx, w * l, color, 0.71 + 0.46 * q);
    }
  }
}

// Fork height, lean, counter-bend, girth, root count, side reach, second fork height.
// Profiles constrain the silhouette. Each crown supplies the actual limb endpoints.
// High standard, low split, leaning, swept, spreading and crooked.
const forms = knots`
  1.78 .08 .04 .91 3 .09 .18,
  .84 -.23 .06 1.12 5 .26 .56,
  1.46 .44 -.12 .98 4 .13 -.45,
  1.26 -.44 -.07 1.05 3 .23 .51,
  1.03 .19 .13 1.08 4 .36 .32,
  1.62 -.12 .29 1.02 5 .16 -.66
`;

export function hardwood(caps, index, seed, count = forms.length) {
  return forms.slice(0, count).map(([rise, lean, bow, girth, roots, reach, offset], variant) => {
    const s = new Shape();
    const r = random(seed + 137 * index + 7919 * variant);
    const phase = r(0, TAU);
    const bark = tint(rgb(variant % 2 ? 0x97562c : 0x9b5d32), r(0.94, 1.08));
    const foot = vec(r(0.05), 0.035, r(0.05));
    const elbow = vec(lean + r(0.07), rise + r(0.083), r(0.23));
    const mid = between(foot, elbow, 0.48);
    mid.x += bow;
    mid.z += r(0.094);
    const trunk = caps[0].center;
    const main = between(elbow, trunk, 0.485);
    main.x += lean * 0.38;
    main.z += r(0.155);
    const spine = [foot, mid, elbow, main, trunk];
    function joint(y) {
      const i = spine.findIndex((p) => p.y >= y);
      const a = spine[i - 1],
        b = spine[i];
      return between(a, b, (y - a.y) / (b.y - a.y));
    }
    limb(s, bole, [vec(0, -1.22, 0), foot, between(foot, mid, 0.51), mid, elbow, main, trunk], bark, phase, girth);

    // Bury the root tips below the grass.
    for (let i = 0; i < roots; i++) {
      const a = phase + (TAU * i) / roots + r(0.29),
        d = r(0.491, 0.805);
      const point = (t, y, turn = 0) => radial(a + turn, y, d * t);
      limb(s, root, [
        point(0.989, -0.552, 0.174),
        point(0.91, -0.081, 0.098),
        point(0.686, 0.086, 0.022),
        point(0.369, 0.203),
        joint(0.57).addScaledVector(point(0.11, 0), 0.41),
      ], bark, a);
    }
    const forks = caps.slice(1).map((cap) => cap.center);
    // Every form except the high standard forks under a single crown.
    if (!forks.length && variant !== 0)
      forks.push(trunk.clone().add(vec(lean > 0 ? -0.81 : 0.81, -0.16, 0.27)));
    if (forks.length === 1 && (variant === 1 || variant === 4))
      forks.push(trunk.clone().add(vec(-Math.sign(forks[0].x) * 0.72, -0.16, -0.23)));
    for (const [i, tip] of forks.entries()) {
      const origin = joint(Math.min(tip.y - 0.78, elbow.y + (i ? offset : 0)));
      const outside = vec(tip.x - origin.x, 0, tip.z - origin.z).normalize();
      const knee = between(origin, tip, r(0.38, 0.55)).addScaledVector(outside, reach);
      knee.y += r(-0.052, 0.087);
      knee.z += r(0.16);
      const crook = between(knee, tip, 0.41).addScaledVector(outside, 0.06);
      const w = (i ? 0.164 : 0.206) * girth * r(0.92, 1.08);
      limb(s, fork, [
        joint(origin.y - 0.155),
        between(origin, knee, 0.19),
        between(origin, knee, 0.498),
        knee, crook, tip,
      ], bark, 0.72 + i, w);
    }
    const buds = r() < 0.34 ? new Shape() : null;
    if (buds) {
      const angle = r(0, TAU);
      shoot(
        s,
        buds,
        joint(r(0.56, 1.18)),
        radial(angle, r(0.18, 0.48)),
        r(0.332, 0.421),
        bark,
      );
    }
    return { wood: s.geometry(), buds: buds && buds.geometry() };
  });
}

export function barkPaint(pal) {
  return pal.paint(
    `
    void main(){
      vec3 n=normalize(N);
      float shadow=shelter();
      float day=sunlight(n);
      vec4 f=noise4((P.xz+P.y*vec2(.11,-.07))*.14);
      float grain=.032*f.b+.039*f.g+.013*f.r+.04*U.x;
      float turn=dot(n,normalize(vec3(.87,.72,-.11)));
      float value=.445+.219*turn+.297*day-.096*shadow;
      value*=.69+.31*smoothstep(-.13,.601,U.y);
      value*=1.-.26*smoothstep(1.39,2.65,U.y);
      float flute=U.x+.061*f.b+.073*sin(3.56*U.y+U.x);
      float ridge=.76*smoothstep(.16,.49,flute)-.84*(1.-smoothstep(-.513,-.228,flute));
      float fine=1.-smoothstep(.005,.064,abs(flute+.24-.097*f.a));
      float light=smoothstep(.38,.96,turn);
      float band=smoothstep(.386,.673,flute+.094*sin(5.1*U.y+4.*U.x));
      float stroke=(.118*ridge-.117*fine+.052*band)*(.731+.27*light);
      vec3 c=C*(value+grain+stroke);
      c+=vec3(.087,.062,.031)*light*smoothstep(.236,.681,U.y);
      c+=vec3(.048,.032,.046)*(.9-turn);
      float moss=1.-smoothstep(-.064,.268,U.y+f.b*.11);
      c=mix(c,c*vec3(.773,1.13,.84),moss);
      frag=vec4(c,.65);
    }`,
    {},
    `
    #ifdef USE_INSTANCING
      vec2 delta=P.xz-instanceMatrix[3].xz;
      P.y+=(dot(delta,instanceColor.xy)-instanceColor.z)*(1.-smoothstep(.067,.83,U.y));
      // Vary grain across repeated trunks.
      float patina=fract(dot(instanceMatrix[3].xz,vec2(.379,.621)))-.5;
      C=pigment*(1.+patina*vec3(.19,.148,.088));
      U.x+=.083*sin(6.28*patina+U.y*2.4);
    #endif
  `,
  );
}
