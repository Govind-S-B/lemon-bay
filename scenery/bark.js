import { vec, random, rgb, tint, TAU } from './core.js';

// Sweep irregular rings along the trunk, turning the cross section with
// each elbow. Fluting rotates as the roots gather into the bole.
function limb(s, nodes, sides, tone, phase, flare = false) {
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
      s.point(p.x, p.y, p.z, tint(tone, light), Math.sin(a * 3.0 + phase) * 0.31 + Math.cos(4 * a) * 0.23, p.y);
      const k = ring + i,
        next = ring + ((i + 1) % sides);
      if (j) s.quad(k - sides, next - sides, next, k);
    }
  }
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

export function hardwood(s, caps, index, buds) {
  const r = random(8367 + 137 * index);
  const bark = tint(rgb(0x9b5b2d), r(0.936, 1.089));
  const bend = r(-0.193, 0.203);
  const dx = r(-0.2, 0.25);
  const elbow = vec(dx, 1.16 + r(-0.14, 0.32), bend);
  const foot = vec(0.038, 0.035, -0.062);
  const mid = vec(0.108 + dx * 0.578, 0.655, bend * 0.42);
  if (index === 6) mid.x -= 0.133;
  if (index === 1) mid.z += 0.15;
  if (index === 7) elbow.x += 0.175;
  const trunk = caps[0].center;
  const main = elbow.clone().lerp(trunk, 0.46);
  main.z += 0.184;
  limb(
    s,
    [
      [vec(0, -1.22, 0), 0.42, 0.53],
      [foot, 0.353, 0.724],
      [foot.clone().lerp(mid, 0.494), 0.291, 0.962],
      [mid, 0.274, 1.05],
      [elbow, 0.269, 1.01],
      [main, 0.243, 0.93],
      [trunk, 0.113, 0.66],
    ],
    11,
    bark,
    0.354,
    true,
  );

  // Roots fork away from the lower trunk, broad at the heel and
  // disappearing below the grass before the tip.
  for (let i = 0; i < 5; i++) {
    const a = (TAU * i) / 5 + r(-0.29, 0.29),
      d = r(0.522, 0.835);
    const point = (t, y, turn = 0) => vec(d * t * Math.cos(a + turn), y, d * t * Math.sin(a + turn));
    limb(
      s,
      [
        [point(0.989, -0.552, 0.174), 0.031, 0.57],
        [point(0.91, -0.081, 0.098), 0.092, 0.742],
        [point(0.686, 0.086, 0.022), 0.121, 0.938],
        [point(0.369, 0.203), 0.178, 1.04],
        [mid.clone().addScaledVector(point(0.18, 0), 0.56), 0.133, 0.86],
      ],
      6,
      bark,
      a,
    );
  }
  const forks = caps.slice(1).map((cap) => cap.center);
  if (forks.length === 0) forks.push(trunk.clone().add(vec(-0.73, -0.121, 0.31)));
  if (forks.length === 1) forks.push(trunk.clone().add(vec(-Math.sign(forks[0].x) * 0.749, -0.236, -0.18)));
  for (const [i, tip] of forks.entries()) {
    const origin = elbow.clone().lerp(mid, i === 0 ? 0.257 : 0.042);
    const outside = tip.clone().sub(origin);
    outside.y = 0;
    outside.normalize();
    const knee = origin.clone().lerp(tip, 0.478).addScaledVector(outside, 0.226);
    knee.y -= i === 0 ? 0.116 : 0.209;
    knee.z += Math.cos(index * 2.163 + i * 4.1) * 0.155;
    knee.x += Math.sin(index * 4.2 + i * 3.68) * 0.087;
    const crook = knee.clone().lerp(tip, 0.317);
    crook.addScaledVector(outside, 0.087);
    const w = i === 0 ? 0.229 : 0.201;
    limb(
      s,
      [
        [origin.clone().add(vec(0, -0.064, 0)), w * 1.177, 0.81],
        [origin.clone().lerp(knee, 0.498), w * 0.91, 1.031],
        [knee, w * 0.933, 1.043],
        [crook, w * 0.77, 0.953],
        [tip, w * 0.506, 0.71],
      ],
      8,
      bark,
      0.72 + i,
    );
    if (i === 0 && index === 6)
      shoot(s, buds, origin.clone().lerp(knee, 0.526), vec(-0.66, 0.13, 0.988), 0.362, bark);
    if (i === 1 && index === 1)
      shoot(s, buds, knee.clone().lerp(origin, 0.395), vec(-0.477, 0.18, -1.05), 0.323, bark);
  }
  if (index === 3) shoot(s, buds, elbow.clone().lerp(mid, 0.371), vec(0.69, 0.235, 0.948), 0.358, bark);
  if (index === 7) shoot(s, buds, elbow.clone().lerp(mid, 0.459), vec(0.31, 0.368, -1.18), 0.334, bark);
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
      C=color;
    #endif
  `,
  );
}
