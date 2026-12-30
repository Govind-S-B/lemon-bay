import { Shape, Scatter, noise, random, smooth, visibleInstances } from '../../../scenery/core.js';

// Follow a sweeping contour in camera space. The wash on the ground and
// the pigment on the upright blades share the same long strokes of light.
const wash = `
  vec4 drift = noise4(q * vec2(.0091, .0147));
  vec2 flow = q + vec2(.91*drift.b, 2.12*drift.a + .43*drift.b);
  flow.y += .98*sin(q.x*.238 - q.y*.096 + drift.a) + .14*q.x;
  vec4 paint = noise4(flow * vec2(.0083, .044));
  float roll = paint.a + .38*paint.b + .11*paint.g;
  float crest = smoothstep(.07, .36, roll) - .21;
  float fold = 1. - smoothstep(-.38, -.078, roll);
  vec3 glaze = vec3(.154, .103, .036)*roll + vec3(.073, .061, .034)*crest
             - vec3(.049, .026, -.011)*fold;
`;

export const surface = `{
  ${wash}
  // Break the edge of each broad mark with smaller marks that run up
  // the hill. The brush picks up more light on the crest of each fold.
  vec2 comb = vec2(q.x - .54*flow.y + .28*drift.b, flow.y);
  vec4 patina = noise4(comb * vec2(.081, .016));
  float tips = texture2D(blades, comb*vec2(.122, .058), -.52).r - .435;
  float dry = .073*patina.b + .082*patina.g + .032*patina.r + .058*paint.r;
  vec3 fibre = vec3(1.,.904,.52)*(dry + (.285+.11*crest)*tips);
  meadow = mix(meadow, mix(meadow,C,.48) + glaze + fibre - vec3(.033,.027,.009), growth);
}`;

// Each stroke has a light ridge and one darker lip. Twist the cross section
// into the direction of the arch so the tips appear round in projection.
const profile = [
  [0, 0.47, 0.715],
  [0.32, 0.88, 0.864],
  [0.62, 1, 0.972],
  [0.84, 0.72, 1.044],
  [0.95, 0.37, 1.076],
  [1, 0.086, 1.085],
];

function tuft(seed) {
  const r = random(seed);
  const s = new Shape(),
    middle = [],
    far = [];
  for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 1 : -1;
    const spread = (side * (i + r(0.2, 1.7))) / 9;
    const x = r(-0.26, 0.21),
      z = spread * 0.29;
    const length = r(0.78, 1.08) - 0.21 * Math.abs(spread);
    const bend = r(0.28, 0.71) + 0.48 * x + 0.13 * spread;
    const curl = r(0.26, 0.82);
    const half = r(0.055, 0.116);
    const twist = r(-0.49, 0.36);
    const tone = r(0.923, 1.042);
    const a = s.p.length / 3;
    for (const [t, width, value] of profile) {
      const u = t * (0.18 + 0.82 * t);
      const dx = x + bend * u - 0.17 * t * (1 - t);
      const dy = t ? length * t * (1 + curl * (1 - t) - 0.147 * curl * t * t * t) : -0.13;
      const dz = z + spread * (0.16 * t + 0.372 * u) + twist * t * (1 - t);
      const angle = 0.29 + twist + 0.87 * t;
      for (let lip = -1; lip <= 1; lip++) {
        const w = width * half;
        const v = tone * value * (lip ? 0.95 + 0.046 * lip : 1.035);
        const k = s.point(
          dx + Math.cos(angle) * w * lip,
          dy + w * (lip ? -0.26 * lip : 0.234),
          dz + Math.sin(angle) * w * lip,
          [v * (0.935 + 0.078 * t), v, v * (0.961 + 0.045 * t)],
          t,
          lip,
        );
        if (t && lip > -1) s.quad(k - 4, k - 3, k, k - 1);
      }
    }
    middle.push(
      a,
      a + 2,
      a + 6,
      a + 2,
      a + 8,
      a + 6,
      a + 6,
      a + 8,
      a + 9,
      a + 8,
      a + 11,
      a + 9,
      a + 9,
      a + 11,
      a + 16,
    );
    if (i < 5) far.push(a, a + 8, a + 6, a + 6, a + 8, a + 16);

    // Fine hairs project just past the wider arch. Only keep them when
    // the whole tuft is large enough to see individual brush strokes.
    if (i < 3) continue;
    for (const t of [0, 0.54, 0.84, 1]) {
      const x1 = x + 0.092 * side + (bend + 0.069) * t * t;
      const y1 = t ? (length + 0.09) * t * (1.39 - 0.39 * t) : -0.14;
      const z1 = z + 0.07 + spread * t * (0.41 + 0.12 * t);
      const w = 0.029 * (1.28 - 0.92 * t * t * t);
      const v = tone * (0.733 + 0.408 * t);
      const k = s.point(x1 - w, y1, z1 - w, [v * 0.963, v * 0.985, v * 0.925], t, -1);
      s.point(x1 + w, y1, z1 + w, [v, v, v * 1.03], t, 1);
      if (t) s.quad(k - 2, k - 1, k + 1, k);
    }
  }
  const g = s.geometry();
  g.setIndex(s.index.concat(middle, far));
  g.userData.ranges = [
    [0, s.index.length],
    [s.index.length, middle.length],
    [s.index.length + middle.length, far.length],
  ];
  return g;
}

const grass = `
  void main(){
    vec2 q = .707107*vec2(P.x-P.z,-P.x-P.z);
    ${wash}
    float tip = smoothstep(.43, 1., U.x);
    vec3 key = normalize(vec3(sun.x, 1., sun.y));
    vec3 n = normalize(vec3(0., 1., 0.) + .174*sign(N.y)*normalize(N));
    float lit = sunlight(n);
    float vein = .054*noise4(vec2(.057*U.y,.005*U.x)).g;
    vec3 high = vec3(.04,.032,.022)*tip*(.72+.87*crest) + vec3(1.,.96,.69)*vein;
    vec3 colour = C + glaze + high;
    // Let reflected light under the trees cool the grass in their shade.
    float diffuse = .47 + .53*dot(key,n);
    vec2 ray = .48*normalize(sun);
    float rise = h(P.xz+ray) - h(P.xz-ray);
    float bank = smoothstep(-.15,1.,rise);
    colour *= vec3(.605,.622,.69) + lit*diffuse*vec3(.487,.465,.37)*exposure;
    colour *= 1.025 - .34*bank;
    colour -= max(colour-.91,0.)*.72;
    gl_FragColor=vec4(colour,.18);
  }
`;

export function meadow({ late, pal, land }) {
  const r = random(78842);
  const forms = [291, 541, 1771, 8945].map(tuft);
  const batches = new Scatter(late, pal.paint(grass), 'Meadow • brushwork', true);
  const step = 0.314;
  for (let i = -83; i < 83; i += step) {
    for (let j = -83; j < 83; j += step) {
      const x = i + r(-0.19, 0.19),
        z = j + r(-0.19, 0.19);
      const edge = Math.max(Math.abs(x), Math.abs(z));
      if (edge < 23) continue;
      const { height, growth, lean, tone } = land.field(x, z);
      if (growth < 0.085) continue;
      const full = noise(x * 0.48 + 41, z * 0.66);
      const density = (0.49 + 0.77 * full) * (1 - 0.53 * smooth(51, 81, edge));
      if (r() > density * growth) continue;
      const h = (0.038 + height) * (0.835 + 0.31 * full) * r(0.72, 1.19);
      const size = (0.16 + 0.72 * h) * r(0.73, 1.21);
      const sweep = noise(x * 0.187 - 15.31, z * 0.252 + 2.65);
      const turn = lean + 0.14 + 2.47 * (sweep - 0.5) + 1.31 * (full - 0.5) + r(-0.46, 0.46);
      const patch = Math.floor(x / 14) * 64 + Math.floor(z / 14);
      const colour = [Math.min(1, tone[0]), Math.min(1, tone[1]), Math.min(1, tone[2])];
      batches.put(
        forms[Math.floor(r(0, 4))],
        x,
        land.ground(x, z) - 0.042,
        z,
        size,
        h,
        size,
        turn,
        colour,
        patch,
      );
    }
  }
  return {
    cull: visibleInstances(batches.build()),
    update(zoom) {
      const detail = zoom < 6.9 ? 0 : zoom < 15 ? 1 : 2;
      for (const g of forms) g.setDrawRange(...g.userData.ranges[detail]);
    },
  };
}
