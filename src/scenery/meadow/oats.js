import { knots } from '../../rendering/knots.js';
import { Shape, Scatter, random } from '../../rendering/meshes.js';
import { windField } from './wind.js';

// Rewind each level to the same curves and ears, simplifying only the cross sections.
function model(seed) {
  const s = new Shape();
  const ranges = [];
  for (let level = 0; level < 3; level++) {
    const start = s.index.length;
    const r = random(seed);
    spray(s, r, level);
    if (level < 2) fan(s, r, level);
    ranges.push([start, s.index.length - start]);
  }
  const g = s.geometry();
  g.userData.oats = ranges;
  return g;
}

const sections = [
  knots`0 .59, .33 .96, .64 1, .84 .72, .96 .38, 1 .036`,
  knots`0 .68, .45 1, .8 .83, 1 .059`,
];

// Front blades fold away from the ear. U.y = 2 selects the fan tint.
function fan(s, r, level) {
  const stride = level ? 2 : 3;
  const lean = r(0.251, 0.505);
  for (let i = 0; i < 4; i++) {
    const angle = i * 2.4;
    const x = Math.cos(angle) * r(0.19, 0.46) * 0.56;
    const z = Math.sin(angle) * r(0.21, 0.41) * 0.79;
    const height = r(0.72, 0.97) - 0.36 * z + 0.052;
    const spread = lean + 0.52 * x + r(-0.11, 0.115);
    const roll = r(0.39, 0.81) + 0.92 * Math.max(z, 0);
    const twist = r(-0.74, 0.58);
    const w = r(0.071, 0.125) * (level ? 1.11 : 1) * 0.79;
    const tint = r(0.954, 1.045);
    for (const [t, width] of sections[level]) {
      const d = t * (0.26 + 0.74 * t);
      const u = x + spread * d + t * 0.091;
      const v = height * t * (1 + roll * (1 - t)) - 0.061;
      const q = z * (1 + 0.61 * d) - 0.068 * t;
      if (level && t === 1) {
        const k = s.point(u, v, q, [1.07 * tint, 1.026 * tint, 1.062 * tint], t, 2);
        s.tri(k - 2, k - 1, k);
        continue;
      }
      for (let edge = -1; edge <= 1; edge += level ? 2 : 1) {
        const side = edge * w * width;
        const bend = twist * (0.28 + 0.72 * t);
        const ridge = edge === 0 ? 0.04 * width : 0;
        const light = tint * (0.769 + 0.257 * t + ridge * 2.39 + edge * 0.069);
        s.point(
          u + side,
          v - side * 0.29 + ridge,
          q + side * bend + ridge,
          [light * (0.969 + 0.079 * t), light, light * (0.969 + 0.093 * t)],
          t,
          2,
        );
      }
      if (t) s.joinRow(stride);
    }
  }
}

// A tapering stalk or pedicel, lightly arched between its two ends.
function stalk(s, path, nodes, width, tip) {
  for (const t of nodes) {
    const [x, y, z] = path(t);
    const w = width * (1 - 0.38 * t);
    const l = tip ? 0.702 : 0.548 + 0.214 * t;
    const c = [l * (tip ? 1.04 : 0.94 + 0.172 * t), l, l * (tip ? 0.71 : 0.619)];
    const flex = tip ? 1 : Math.min(1, t / 0.69);
    s.point(x - w, y + w * 0.32, z, c, flex, 0);
    s.point(x + w, y - w * 0.32, z, c, flex, 0);
    if (t) s.joinRow(2);
  }
}

// Only the nearest husks need a central ridge.
function husk(s, [x, y, z], dx, dy, dz, width, level, tint) {
  const inv = 1 / Math.hypot(dx, dy);
  const steps = level ? 2 : 6, n = level ? 2 : 3;
  for (let j = 0; j <= steps; j++) {
    const t = j / steps;
    const w = width * (0.022 + Math.pow(Math.sin(Math.PI * t), 0.72) * (1.33 - 0.68 * t));
    for (let e = -1; e <= 1; e += level ? 2 : 1) {
      const lit = (0.847 + 0.176 * t + (e === 0 ? 0.139 : 0.104 * e)) * tint;
      s.point(
        x + t * dx - e * w * dy * inv,
        y + t * dy + e * w * dx * inv + 0.48 * w,
        z + t * dz + (e === 0 ? 0.49 : e * 0.19) * w,
        [lit, lit * (0.86 + 0.145 * t), lit * (0.55 + 0.476 * t)],
        1,
        1,
      );
    }
    if (j) s.joinRow(n);
  }
}

function spray(s, r, level) {
  const count = Math.floor(r(4, 7));
  const rise = r(1.313, 1.677);
  const bend = r(0.391, 0.783);
  const stages = Array.from({ length: count }, (_, i) => 0.69 + 0.31 * (i / (count - 1)) ** r(0.86, 1.25));
  const path = (t) => [bend * t * (0.17 + 0.83 * t), rise * t * (1.56 - 0.56 * t) - 0.064, -0.116 * t];
  // Use the same flex at each hook and its grain.
  const nodes = level === 2 ? [0, 0.44, 0.69, 0.844, 1] : [0, 0.26, 0.51, ...stages];
  stalk(s, path, nodes, 0.024, false);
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
    husk(s, start, tilt + (level ? arc : 0), -drop, depth * 0.34, [0.058, 0.068, 0.076][level], level, pigment);
  }
}

const silk = `
  void main(){
    vec3 normalUp=normalize(N);
    normalUp*=sign(normalUp.y);
    vec3 sn=normalize(mix(vec3(0.,1.,0.),normalUp,.17));
    float gloss=dot(sn,normalize(vec3(sun.x,1.,sun.y)));
    vec2 sunUV=(P.xz-P.y*sun)*vec2(1.,-1.)/168.+.5;
    float d=sunHeight(sunUV,4.56)-P.y;
    float canopy=smoothstep(.21,2.74,d);
    float light=mix(sunlight(vec3(0.,1.,0.)),1.-canopy,.74);
    vec3 key=vec3(.659,.673,.704)+vec3(.382,.367,.32)*light*exposure*(.42+.68*gloss);
    vec3 spun=C*key+vec3(.043,.045,.023)*U.x*U.x*(.42+.58*light);
    frag=vec4(mix(spun,vec3(1.,.961,.723),.17*light*U.y),.091+.64*U.y);
  }`;

const breeze = `
  // Recover fan colour from the shared grain tint.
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

export function panicles({ air, pal, plants }) {
  const earsMaterial = pal.paint(silk, {}, breeze, windField);
  const tassels = new Scatter(air, earsMaterial, 'Oats • hanging sprays');
  const ears = Array.from({ length: 3 }, (_, i) => model(8287 + 1607 * i));
  tassels.build(0.18, plants[0], ears);
  return {
    update(zoom) {
      const level = zoom < 6.75 ? 0 : zoom < 14.5 ? 1 : 2;
      for (const g of ears) g.setDrawRange(...g.userData.oats[level]);
    },
  };
}
