import { Shape, Scatter, noise, random, smooth, mix, visibleInstances } from '../../../scenery/core.js';
import { windField } from './wind.js';

// The exposed ground continues the shape of the wind-combed leaves. Warp the
// crosswind coordinate before sampling the small strokes to keep them in drifts.
export const surface = `
  vec2 furrow=vec2(q.x-.61*q.y,q.y);
  furrow.x+=.53*noise4(q*.019).a+.083*noise4(q*.04).b;
  float beard=texture2D(blades,furrow*vec2(.124,.064),-.8).r-.45;
  float napOats=noise4(furrow*vec2(.108,.024)).b;
  meadow+=growth*vec3(1.,.92,.48)*(.174*beard+.076*napOats-.026+.018*gold);
`;

// All three distances use the same blade curves and the same ears. Draw
// simpler cross sections once the rolled lip becomes smaller than a pixel.
function model(seed, sculpt) {
  const s = new Shape();
  const ranges = [];
  for (let level = 0; level < 3; level++) {
    const start = s.index.length;
    sculpt(s, random(seed), level);
    ranges.push([start, s.index.length - start]);
  }
  const g = s.geometry();
  g.userData.oats = ranges;
  return g;
}

const sections = [
  [
    [0, 0.59],
    [0.33, 0.96],
    [0.64, 1],
    [0.84, 0.72],
    [0.96, 0.38],
    [1, 0.036],
  ],
  [
    [0, 0.68],
    [0.45, 1],
    [0.8, 0.83],
    [1, 0.059],
  ],
  [
    [0, 0.78],
    [0.57, 1],
    [1, 0.092],
  ],
];

// Vary the arc and twist from leaf to leaf. The furthest blades stand
// upright while those in front fold away to reveal the crown behind them.
function fan(s, r, level, collar = false) {
  const stride = level === 0 ? 3 : 2;
  const lean = r(0.251, 0.505);
  const tag = collar ? 2 : 0;
  const count = collar ? 4 : level === 2 ? 5 : 9;
  for (let i = 0; i < count; i++) {
    const angle = i * 2.4;
    const x = Math.cos(angle) * r(0.19, 0.46) * (collar ? 0.56 : 1);
    const z = Math.sin(angle) * r(0.21, 0.41) * (collar ? 0.79 : 1);
    const height = r(0.72, 0.97) - 0.36 * z + (collar ? 0.052 : 0);
    const spread = lean + 0.52 * x + r(-0.11, 0.115);
    const roll = r(0.39, 0.81) + 0.92 * Math.max(z, 0);
    const twist = r(-0.74, 0.58);
    const w = r(0.071, 0.125) * [1, 1.11, 1.59][level] * (collar ? 0.79 : 1);
    const tint = r(0.954, 1.045);
    for (const [t, width] of sections[level]) {
      const d = t * (0.26 + 0.74 * t);
      const u = x + spread * d + t * 0.091;
      const v = height * t * (1 + roll * (1 - t)) - 0.061;
      const q = z * (1 + 0.61 * d) - 0.068 * t;
      if (level && t === 1) {
        const k = s.point(u, v, q, [1.07 * tint, 1.026 * tint, 1.062 * tint], t, tag);
        s.tri(k - 2, k - 1, k);
        continue;
      }
      for (let edge = -1; edge <= 1; edge += stride === 3 ? 1 : 2) {
        const side = edge * w * width;
        const bend = twist * (0.28 + 0.72 * t);
        const ridge = edge === 0 ? 0.04 * width : 0;
        const light =
          tint *
          (collar
            ? 0.769 + 0.257 * t + ridge * 2.39 + edge * 0.069
            : 0.917 + 0.125 * t + ridge * 0.99 + edge * 0.019 + level * 0.006);
        const k = s.point(
          u + side,
          v - side * 0.29 + ridge,
          q + side * bend + ridge,
          [light * (0.969 + 0.079 * t), light, light * (0.969 + 0.093 * t)],
          t,
          tag,
        );
        if (edge > -1 && t > 0) s.quad(k - stride - 1, k - stride, k, k - 1);
      }
    }
  }
}

// A tapering stalk or pedicel, lightly arched between its two ends.
function stalk(s, path, nodes, width, tip, straw = false) {
  for (const t of nodes) {
    const [x, y, z] = path(t);
    const w = width * (1 - 0.38 * t);
    const l = tip ? 0.702 : straw ? 0.548 + 0.214 * t : 0.49 + 0.167 * t;
    const c = [l * (tip ? 1.04 : straw ? 0.94 + 0.172 * t : 0.78 + 0.22 * t), l, l * (straw ? 0.619 : 0.71)];
    const flex = tip ? 1 : Math.min(1, t / 0.69);
    const k = s.point(x - w, y + w * 0.32, z, c, flex, 0);
    s.point(x + w, y - w * 0.32, z, c, flex, 0);
    if (t) s.quad(k - 2, k - 1, k + 1, k);
  }
}

// Folded husks with a rounded shoulder and a long translucent point. A short
// central ridge catches the light even when the whole ear turns downwards.
function husk(s, base, dx, dy, dz, width, level, tint) {
  const [x, y, z] = base;
  const inv = 1 / Math.hypot(dx, dy);
  const steps = level === 0 ? 6 : 2;
  const n = level === 0 ? 3 : 2;
  for (let j = 0; j <= steps; j++) {
    const t = j / steps;
    const w = width * (0.022 + Math.pow(Math.sin(Math.PI * t), 0.72) * (1.33 - 0.68 * t));
    for (let e = -1; e <= 1; e += n === 3 ? 1 : 2) {
      const lit = (0.847 + 0.176 * t + (e === 0 ? 0.139 : 0.104 * e)) * tint;
      const k = s.point(
        x + t * dx - e * w * dy * inv,
        y + t * dy + e * w * dx * inv + 0.48 * w,
        z + t * dz + (e === 0 ? 0.49 : e * 0.19) * w,
        [lit, lit * (0.86 + 0.145 * t), lit * (0.55 + 0.476 * t)],
        1,
        1,
      );
      if (j && e > -1) s.quad(k - n - 1, k - n, k, k - 1);
    }
  }
}

function spray(s, r, level, collar) {
  const count = Math.floor(r(4, 7));
  const rise = r(1.313, 1.677);
  const bend = r(0.391, 0.783);
  const stages = Array.from({ length: count }, (_, i) => 0.69 + 0.31 * (i / (count - 1)) ** r(0.86, 1.25));
  const path = (t) => [bend * t * (0.17 + 0.83 * t), rise * t * (1.56 - 0.56 * t) - 0.064, -0.116 * t];
  // Share each bend with its hanging grain. The upper part sways as one
  // spray, keeping the hooks attached even at the peak of the breeze.
  const nodes = level === 2 ? [0, 0.44, 0.69, 0.844, 1] : [0, 0.26, 0.51, ...stages];
  stalk(s, path, nodes, collar ? 0.024 : 0.028, false, collar);
  for (let i = 0; i < count; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const [x, y, z] = path(stages[i]);
    const arc = side * r(0.11, 0.24) + 0.062;
    const depth = r(-0.127, 0.151);
    const hook = (t) => [x + arc * t, y + 0.25 * t * (0.83 - t), z + t * depth];
    const tilt = r(0.035, 0.211) + 0.047 * side;
    const drop = r(0.184, 0.331);
    const pigment = r(0.912, 1.015);
    if (level === 2 && i % 2) continue;
    if (level === 0) stalk(s, hook, [0, 0.33, 0.67, 1], 0.023, true);
    const start = level ? [x, y, z] : hook(1);
    husk(
      s,
      start,
      tilt + (level ? arc : 0),
      -drop,
      depth * 0.34,
      [0.058, 0.068, 0.076][level],
      level,
      pigment,
    );
  }
}

const silk = `
  void main(){
    vec3 normalUp=normalize(N);
    normalUp*=sign(normalUp.y);
    vec3 sn=normalize(mix(vec3(0.,1.,0.),normalUp,.17));
    float gloss=dot(sn,normalize(vec3(sun.x,1.,sun.y)));
    // A large penumbra reaches beyond the projected edge of a tree crown.
    vec2 sunUV=(P.xz-P.y*sun)*vec2(1.,-1.)/168.+.5;
    float d=sunHeight(sunUV,4.56)-P.y;
    float canopy=smoothstep(.21,2.74,d);
    float light=mix(sunlight(vec3(0.,1.,0.)),1.-canopy,.74);
    vec3 key=vec3(.659,.673,.704)+vec3(.382,.367,.32)*light*exposure*(.42+.68*gloss);
    // The blade ends transmit a little of the warm sky.
    vec3 spun=C*key+vec3(.043,.045,.023)*U.x*U.x*(.42+.58*light);
    gl_FragColor=vec4(mix(spun,vec3(1.,.961,.723),.17*light*U.y),.091+.64*U.y);
  }`;

const breeze = `
  // A fan at the base of a spray shares the grain tint in the instance
  // record. Recover the underlying green-to-honey gradient on its leaves.
  #ifdef USE_INSTANCING
    if(U.y>1.5){
      float ripe=smoothstep(.973,1.108,instanceColor.r/instanceColor.g);
      C*=mix(vec3(.59,.768,.519),vec3(.917,.841,.512),ripe);
      U*=vec2(.86,0.);
    }
    vec3 root=(modelMatrix*instanceMatrix[3]).xyz;
    vec4 habit;
    vec4 gust=meadowWind(root.xz,time-.235,habit);
    float phase=dot(root.xz,vec2(-.81,.54))+time*1.51;
    float pulse=.18*(gust.r-.26)+.043*gust.b+.056*sin(phase+.63*sin(root.x+time*.34));
    float bow=pulse*U.x*U.x*im[1].y;
    P+=vec3(.707,-.32,-.707)*bow;
  #endif`;

// A companion study can use just the moving seed heads over its own grass.
export function panicles({ air, pal, land }, { collar = false } = {}) {
  return meadow({ air, pal, land, collar });
}

export function meadow({ late, air, pal, land, collar = false }) {
  const blades = late && new Scatter(late, pal.paint(silk), 'Oats • rolled blades', true);
  const earsMaterial = pal.paint(silk, {}, breeze);
  earsMaterial.vertexShader = windField + earsMaterial.vertexShader;
  const tassels = new Scatter(air, earsMaterial, 'Oats • hanging sprays', true);
  const leaves = Array.from({ length: blades ? 4 : 0 }, (_, i) => model(1684 + 4579 * i, fan));
  function ear(s, r, level) {
    spray(s, r, level, collar);
    if (collar && level < 2) fan(s, r, level, true);
  }
  const ears = Array.from({ length: 3 }, (_, i) => model(8287 + 1607 * i, ear));
  const r = random(77211),
    opening = random(2822);
  // Standalone panicles need fewer samples. Scale their chance of ripening
  // with the sampled area to keep each drift the same apparent density.
  const step = blades ? 0.318 : 0.546;
  const area = (step / 0.318) ** 2;
  for (let i = -84; i < 84; i += step) {
    for (let j = -84; j < 84; j += step) {
      const x = i + r(-0.55, 0.55) * step,
        z = j + r(-0.55, 0.55) * step;
      if (Math.max(Math.abs(x), Math.abs(z)) < 22.85) continue;
      const tuftData = land.planting(x, z);
      if (!tuftData) continue;
      const { growth, height, gold, tone, lean, wood } = tuftData;
      if (growth < 0.065 || r() > growth) continue;
      const u = (x - z) * Math.SQRT1_2,
        v = (x + z) * Math.SQRT1_2;
      const wave = v + 2.63 * noise(u * 0.126, v * 0.137) - 0.23 * u;
      const drift = noise(u * 0.278 + 7.1, wave * 0.871);
      const tuft = noise(x * 1.572, z * 1.572);
      const band = smooth(0.21, 0.81, noise(u * 0.119 + 2.3, wave * 0.282 - 0.48));
      const vigor = 0.717 + 0.236 * drift + 0.162 * tuft + 0.18 * band;
      const y = land.ground(x, z) - 0.014;
      const h = height * vigor * r(0.88, 1.08) * (1 - 0.249 * wood);
      const w = (height * 0.58 + 0.173) * r(0.92, 1.09);
      const angle = lean + 0.384 * (drift - 0.5) + 1.171 * (band - 0.5) + r(-0.143, 0.143);
      const tile = Math.floor(x / 14) * 64 + Math.floor(z / 14);
      if (blades) {
        const bank = y - land.ground(x - 0.139, z - 0.584);
        const light =
          0.84 +
          0.103 * drift +
          0.051 * tuft +
          0.16 * band +
          r(-0.024, 0.024) +
          0.168 * Math.tanh(2.55 * bank);
        const color = [
          Math.min(0.949, tone[0] * light * (1 - 0.038 * gold)),
          Math.min(0.832, tone[1] * light * (1 - 0.047 * gold)),
          tone[2] * light + 0.026,
        ];
        blades.put(leaves[Math.floor(r(0, 4))], x, y, z, w, h * (0.799 + 0.11 * gold), w, angle, color, tile);
      }
      const patch = smooth(0.421, 0.81, drift * 0.61 + gold * 0.39);
      if (r() < area * (0.003 + 0.291 * patch * patch)) {
        const tint = r(0.904, 1);
        const seed = [
          mix(0.889, 1, gold) * tint,
          mix(0.914, 0.902, gold) * tint,
          mix(0.473, 0.593, gold) * tint,
        ];
        const spray = ears[Math.floor(r(0, 3))];
        // Enough openings for the softer coat to show through the tallest drifts.
        if (collar && opening() < 0.25 * smooth(0.55, 0.956, gold)) continue;
        const turn = 0.73 + 0.75 * (angle - 0.94) + 0.51 * (tuft - 0.5) + (collar ? opening(-0.43, 0.43) : 0);
        const rise = collar ? opening(0.802, 1.137) : 1;
        // The broad heads lean over the next tuft. Leave openings where
        // that would plant a spray across a flower or a tree root.
        const dx = 0.57 * w * Math.cos(turn + 0.15);
        const dz = -0.57 * w * Math.sin(turn + 0.15);
        if (land.contact(x + dx + 0.03, z + dz + 0.08) < 0.936 || land.contact(x, z) < 0.894) continue;
        tassels.put(spray, x, y, z, w, h * rise, w, turn, seed, tile);
      }
    }
  }
  const cull = blades && visibleInstances(blades.build());
  const moving = tassels.build();
  for (const m of moving) {
    m.userData.sway = 0.18;
    m.boundingSphere.radius += m.userData.sway;
  }
  const models = [...leaves, ...ears];
  return {
    cull,
    update(zoom) {
      const level = zoom < 6.75 ? 0 : zoom < 14.5 ? 1 : 2;
      for (const g of models) g.setDrawRange(...g.userData.oats[level]);
    },
  };
}
