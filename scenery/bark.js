import { rings, woodlandMesh } from './grove.js';
import { Shape, vec, random, rgb, tint, TAU } from './core.js';

// Sweep irregular rings along the trunk, turning the cross section with
// each elbow. Fluting rotates as the roots gather into the bole.
function limb(s, nodes, sides, tone, phase, flare = false) {
  const start = s.p.length / 3;
  let basis = vec(Math.cos(phase), 0, Math.sin(phase));
  for (let j = 0; j < nodes.length; j++) {
    const [center, radius, tinting] = nodes[j];
    const axis = nodes[Math.min(j + 1, nodes.length - 1)][0]
      .clone()
      .sub(nodes[Math.max(0, j - 1)][0])
      .normalize();
    if (Math.abs(axis.dot(basis)) > 0.97) basis = vec(0, 1, 0);
    const second = axis.clone().cross(basis).normalize();
    basis = second.clone().cross(axis).normalize();
    const ring = s.p.length / 3;
    for (let i = 0; i < sides; i++) {
      const a = (TAU * i) / sides;
      const t = a + j * 0.064;
      const face = 0.084 * Math.sin(3 * a + phase) + 0.053 * Math.cos(4 * a - phase);
      const groove = flare ? (0.145 + 0.13 * Math.cos(5 * a)) * Math.max(0, 1 - 0.366 * j) : 0.0;
      const w = radius * (1 + face + groove);
      const p = center
        .clone()
        .addScaledVector(basis, Math.cos(t) * w)
        .addScaledVector(second, Math.sin(t) * w * 0.934);
      const light = tinting * (0.991 + 0.078 * Math.cos(4 * a + 0.18 * j) + 0.049 * Math.sin(3 * a + phase));
      s.point(
        p.x,
        p.y,
        p.z,
        tint(tone, light),
        Math.sin(a * 3.0 + phase) * 0.31 + Math.cos(4 * a) * 0.23,
        p.y,
      );
      const k = ring + i,
        next = ring + ((i + 1) % sides);
      if (j) s.quad(k - sides, next - sides, next, k);
    }
  }
  const rows = flare ? [0, 1, 3, 4, 5, 6] : sides === 8 ? [0, 1, 3, 5] : sides === 6 ? [0, 2, 3, 4] : [0, 2];
  rings(s, Math.ceil(sides / 2), rows.length, (i, j) => start + 2 * i + sides * rows[j]);
}

// A curled shoot on a few of the larger limbs. The top two leaves cup
// the stem while the outer pair unfold and tip down at their ends.
function shoot(bark, buds, origin, dir, size, wood) {
  const tip = origin.clone().addScaledVector(dir, size);
  const stem = origin.clone().lerp(tip, 0.68);
  stem.y -= 0.077;
  limb(
    bark,
    [
      [origin, 0.062, 1],
      [stem, 0.044, 0.96],
      [tip, 0.027, 0.93],
    ],
    5,
    wood,
    0.51,
  );
  const turn = Math.atan2(dir.z, dir.x);
  for (const [a, len, raise, t, hex] of [
    [1.15, 0.264, 0.617, 0.586, 0x94b434],
    [-1.557, 0.301, 0.821, 0.74, 0xa8cf49],
    [0.37, 0.345, 0.39, 0.91, 0x86c331],
    [-0.37, 0.266, 1.1, 0.95, 0xc6df43],
  ]) {
    const foot = stem.clone().lerp(tip, (t - 0.68) / 0.32);
    const dx = Math.cos(turn + a),
      dz = Math.sin(turn + a);
    for (const [q, w] of [
      [0, 0.042],
      [0.327, 0.258],
      [0.62, 0.311],
      [0.827, 0.24],
      [1, 0.015],
    ]) {
      const l = len * (0.66 + size);
      const width = w * l;
      for (let side = -1; side <= 1; side++) {
        const tone = tint(rgb(hex), (0.71 + 0.46 * q) * (side === 0 ? 1.138 : 1 + 0.066 * side));
        const k = buds.point(
          foot.x + dx * l * q + dz * width * side,
          foot.y + l * q * (raise + 0.489 - 0.726 * q) + width * (side === 0 ? 0.33 : -0.087 * side),
          foot.z + dz * l * q - dx * width * side,
          tone,
        );
        if (q && side > -1) buds.quad(k - 4, k - 3, k, k - 1);
      }
    }
  }
}

// Fork height, lean, counter-bend, girth, root count, side reach, second fork height.
// Profiles constrain the silhouette. Each crown supplies the actual limb endpoints.
const forms = [
  [1.78, 0.08, 0.04, 0.91, 3, 0.09, 0.18], // high standard
  [0.84, -0.23, 0.06, 1.12, 5, 0.26, 0.56], // low split
  [1.46, 0.44, -0.12, 0.98, 4, 0.13, -0.45], // leaning
  [1.26, -0.44, -0.07, 1.05, 3, 0.23, 0.51], // swept
  [1.03, 0.19, 0.13, 1.08, 4, 0.36, 0.32], // spreading
  [1.62, -0.12, 0.29, 1.02, 5, 0.16, -0.66], // crooked
];

export function hardwood(caps, index, seed) {
  return forms.map(([rise, lean, bow, girth, roots, reach, offset], variant) => {
    const s = new Shape(),
      buds = new Shape();
    const r = random(seed + 137 * index + 7919 * variant);
    const phase = r(0, TAU);
    const bark = tint(rgb(variant % 2 ? 0x97562c : 0x9b5d32), r(0.94, 1.08));
    const foot = vec(r(-0.05, 0.05), 0.035, r(-0.05, 0.05));
    const elbow = vec(lean + r(-0.07, 0.07), rise + r(-0.083, 0.083), r(-0.23, 0.23));
    const mid = foot.clone().lerp(elbow, 0.48);
    mid.x += bow;
    mid.z += r(-0.094, 0.094);
    const trunk = caps[0].center;
    const main = elbow.clone().lerp(trunk, 0.485);
    main.x += lean * 0.38;
    main.z += r(-0.155, 0.155);
    const spine = [foot, mid, elbow, main, trunk];
    function joint(y) {
      const i = spine.findIndex((p) => p.y >= y);
      const a = spine[i - 1],
        b = spine[i];
      return a.clone().lerp(b, (y - a.y) / (b.y - a.y));
    }
    limb(
      s,
      [
        [vec(0, -1.22, 0), 0.42, 0.53],
        [foot, 0.36, 0.724],
        [foot.clone().lerp(mid, 0.51), 0.305, 0.962],
        [mid, 0.281, 1.05],
        [elbow, 0.255, 1.01],
        [main, 0.212, 0.93],
        [trunk, 0.11, 0.66],
      ].map(([p, w, c]) => [p, w * girth, c]),
      11,
      bark,
      phase,
      true,
    );

    // Roots fork away from the lower trunk, broad at the heel and
    // disappearing below the grass before the tip.
    for (let i = 0; i < roots; i++) {
      const a = phase + (TAU * i) / roots + r(-0.29, 0.29),
        d = r(0.491, 0.805);
      const point = (t, y, turn = 0) => vec(d * t * Math.cos(a + turn), y, d * t * Math.sin(a + turn));
      limb(
        s,
        [
          [point(0.989, -0.552, 0.174), 0.031, 0.57],
          [point(0.91, -0.081, 0.098), 0.092, 0.742],
          [point(0.686, 0.086, 0.022), 0.121, 0.938],
          [point(0.369, 0.203), 0.178, 1.04],
          [joint(0.57).addScaledVector(point(0.11, 0), 0.41), 0.105, 0.86],
        ],
        6,
        bark,
        a,
      );
    }
    const forks = caps.slice(1).map((cap) => cap.center);
    // Only spreading forms grow a second leader under a single crown.
    if (!forks.length && variant !== 0)
      forks.push(trunk.clone().add(vec(lean > 0 ? -0.81 : 0.81, -0.16, 0.27)));
    if (forks.length === 1 && (variant === 1 || variant === 4))
      forks.push(trunk.clone().add(vec(-Math.sign(forks[0].x) * 0.72, -0.16, -0.23)));
    for (const [i, tip] of forks.entries()) {
      const origin = joint(Math.min(tip.y - 0.78, elbow.y + (i ? offset : 0)));
      const outside = tip.clone().sub(origin);
      outside.y = 0;
      outside.normalize();
      const knee = origin.clone().lerp(tip, r(0.38, 0.55)).addScaledVector(outside, reach);
      knee.y += r(-0.052, 0.087);
      knee.z += r(-0.16, 0.16);
      const crook = knee.clone().lerp(tip, 0.41).addScaledVector(outside, 0.06);
      const w = (i ? 0.164 : 0.206) * girth * r(0.92, 1.08);
      limb(
        s,
        [
          [joint(origin.y - 0.155), w * 0.78, 0.81],
          [origin.clone().lerp(knee, 0.19), w * 1.104, 0.926],
          [origin.clone().lerp(knee, 0.498), w * 0.91, 1.031],
          [knee, w * 0.933, 1.043],
          [crook, w * 0.77, 0.953],
          [tip, w * 0.506, 0.71],
        ],
        8,
        bark,
        0.72 + i,
      );
    }
    if (r() < 0.34) {
      const angle = r(0, TAU);
      shoot(
        s,
        buds,
        joint(r(0.56, 1.18)),
        vec(Math.cos(angle), r(0.18, 0.48), Math.sin(angle)),
        r(0.332, 0.421),
        bark,
      );
    }
    return { wood: woodlandMesh(s), buds: buds.index.length ? buds.geometry() : null };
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
      gl_FragColor=vec4(c,.65);
    }`,
    {},
    `
    #ifdef USE_INSTANCING
      vec2 delta=P.xz-instanceMatrix[3].xz;
      P.y+=(dot(delta,instanceColor.xy)-instanceColor.z)*(1.-smoothstep(.067,.83,U.y));
      // Slightly different washes and grain on repeated instances of a profile.
      float patina=fract(dot(instanceMatrix[3].xz,vec2(.379,.621)))-.5;
      C=pigment*(1.+patina*vec3(.19,.148,.088));
      U.x+=.083*sin(6.28*patina+U.y*2.4);
    #endif
  `,
  );
}
