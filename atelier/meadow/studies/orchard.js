import {
  Shape,
  Scatter,
  visibleInstances,
  clamp,
  smooth,
  noise,
  random,
  TAU,
} from '../../../scenery/core.js';
import { plantGeometry } from '../../../scenery/plants.js';

// A blade stands up first, then opens into a shallow arch and curls down
// at the end. The outside of a tuft has the longest, lowest arches.
const profile = [
  [0, 0.38, 0.65],
  [0.28, 0.73, 0.8],
  [0.56, 1, 0.95],
  [0.77, 0.87, 1.045],
  [0.922, 0.45, 1.105],
  [1, 0.045, 1.03],
];

function tuft(seed, tips = false) {
  const s = new Shape();
  const r = random(seed),
    phase = r(0, TAU);
  s.medium = [];
  s.far = [];
  for (let i = 0; i < (tips ? 4 : 12); i++) {
    const outside = Math.sqrt((i + 0.08) / 12);
    const a = phase + i * 2.4 + r(-0.17, 0.17);
    const dx = Math.cos(a),
      dz = Math.sin(a);
    const height = (1.02 - 0.34 * outside ** 2) * r(0.91, 1.08);
    const reach = r(0.43, 0.71) * outside;
    const curl = (0.05 + 0.25 * outside) * r(0.78, 1.15);
    const lean = r(0.48, 0.86),
      width = tips ? r(0.041, 0.078) : r(0.083, 0.161);
    const hue = r(0.94, 1.05),
      twist = r(-0.51, 0.51);
    const b = s.p.length / 3;
    for (let j = 0; j < profile.length; ++j) {
      const [t, w, tone] = profile[j];
      const d = 0.225 * outside + reach * t * (0.29 + 0.71 * t);
      const lift = height * (t * (1.42 - 0.42 * t) + curl * t * (0.81 - t * t));
      const turn = a + twist * t + 0.51 * Math.cos(a) * t;
      const lip = w * width;
      for (let side = -1; side <= 1; side++) {
        const fold = side ? -0.063 * side : 0.36;
        const light = tone * hue * (side ? 0.959 + 0.052 * side : 1.067);
        const k = s.point(
          dx * d + lean * t * (0.27 + 0.73 * t) - Math.sin(turn) * lip * side,
          lift + lip * (fold - 0.35 * side * Math.cos(turn)),
          dz * d + Math.cos(turn) * lip * side,
          [light, light, light * (0.87 + 0.15 * t)],
          side,
          t,
        );
        if (j && side > -1) s.quad(k - 4, k - 3, k, k - 1);
      }
    }
    // At arm's length keep the same edge and tip without drawing the
    // centre fold. The thin moving blades simplify to a diamond on the map.
    s.medium.push(b, b + 2, b + 6, b + 2, b + 8, b + 6);
    s.medium.push(b + 6, b + 8, b + 12, b + 8, b + 14, b + 12, b + 12, b + 14, b + 16);
    if (tips) s.far.push(b + 1, b + 8, b + 6, b + 6, b + 8, b + 16);
  }
  if (tips) return plantGeometry(s);

  // The distant silhouette gathers three fine folds into each large
  // curved brush stroke. Keep their roots staggered around the same fan.
  const near = s.index.length;
  for (let i = 0; i < 4; i++) {
    const a = phase + i * 2.4;
    const len = r(0.89, 1.08) * (1 - 0.056 * i);
    const reach = r(0.55, 0.83);
    const side = Math.sin(a);
    const lay = Math.cos(a);
    const width = r(0.209, 0.304);
    const hue = r(0.926, 1.044);
    const stroke = (t, spread, shade) => {
      const point = (j) => {
        const wrap = spread * j * width;
        const c = shade * hue * (1 + 0.05 * j);
        return s.point(
          lay * (0.134 + 0.29 * t) + reach * t * (0.27 + 0.73 * t) - wrap * (0.57 * side + 0.19),
          t * len * (1.43 - 0.43 * t) - wrap * 0.26,
          side * (0.23 + 0.3 * t) + 0.94 * wrap,
          [c, c, c * (0.89 + 0.13 * t)],
          j,
          t,
        );
      };
      if (!spread) {
        const b = point(0);
        s.tri(b - 2, b - 1, b);
      } else {
        const b = point(-1);
        point(1);
        if (t) s.quad(b - 2, b - 1, b + 1, b);
      }
    };
    stroke(0, 0.44, 0.69);
    stroke(0.55, 1, 0.909);
    stroke(0.847, 0.61, 1.054);
    stroke(1, 0, 1.082);
  }
  const geometry = s.geometry();
  s.far = s.index.splice(near);
  return plantGeometry(s, geometry);
}

// The blades borrow a shared rounded normal, as on the broad crowns of
// the woodland. A little light through each folded edge softens the fan.
const volume = `
  #ifdef USE_INSTANCING
    vec3 local=position/4096.;
    local.x-=.61*local.y;
    local.y=.51+.47*local.y;
    vec3 cap=normalize(mat3(instanceMatrix)*local);
    N=normalize(cap+.14*N*sign(dot(N,cap)));
  #endif`;
// A few long upper leaves trail the wind. They pivot from the same base
// as the resting fan, so a gust passes visibly across an entire swath.
const ripple = `
  #ifdef USE_INSTANCING
    vec3 anchor=(modelMatrix*instanceMatrix[3]).xyz;
    float wave=dot(anchor.xz,vec2(-.725,.517))+1.85*time;
    float gust=.125*sin(wave+.95*sin(anchor.x*.48+time*.69))
              +.037*sin(1.64*wave+1.6*anchor.x);
    float arc=U.y*U.y*im[1].y;
    P+=gust*arc*vec3(.72,-.27,-.65);
    C+=U.y*U.y*vec3(.059,.041,.062)*(.77+gust*2.);
  #endif`;
const paint = `
  uniform float foldLight, distanceFade;
  void main(){
    vec3 n=normalize(N);
    vec2 at=(P.xz-P.y*sun)*vec2(1.,-1.)/168.+.5;
    float day=sunHeight(at,2.26) > P.y-.08 ? sunlight(n) : 1.;
    vec3 key=normalize(vec3(sun.x,1.,sun.y));
    float rise=clamp((h(P.xz+.74*sun)-h(P.xz-.74*sun))*.676,-.39,.39);
    float sunlit=(.5+.5*dot(n,key))*(1.-.81*rise);
    float warmth=day*(.6+.4*sunlit)*smoothstep(.33,1.,U.y);
    float edge=smoothstep(.41,1.,abs(U.x));
    vec3 leaf=C*(vec3(.566,.615,.75)+day*sunlit*exposure*vec3(.467,.412,.29));
    float vein=(1.-smoothstep(.08,.55,abs(U.x)))*(1.-smoothstep(.26,.8,fwidth(U.x)));
    leaf+=warmth*vec3(.075,.071,.086)*(.62+.34*edge+.296*vein)+vec3(.005,.011,.029)*(1.-day);
    // The bright lips narrow to subpixel points on the map. Pool their
    // light down the arch so that a broad swath still reads at that size.
    float roll=1.+distanceFade*(.63-U.y)*.357;
    gl_FragColor=vec4(leaf*foldLight*roll,.356);
  }`;

// Ribbons of light across the old strand, down the slopes on the right
// and through the grass behind the water. Coordinates are in camera space
// [centre, half-length, half-width, slope, bow] at ground level.
const swaths = [
  [-37, 6, 22, 4.8, 0.36, -4],
  [-27, 17, 18, 3.4, 0.12, -3],
  [-19, 25, 23, 5.1, 0.34, 4],
  [6, 30, 19, 3.8, -0.18, -3],
  [28, 20, 22, 4.1, -0.52, -5],
  [37, 6, 19, 3.6, -0.25, 4],
  [41, -4, 15, 3.1, 0.24, -3],
  [17, -29, 18, 3.9, 0.23, 4],
];
function crest(x, z) {
  const u = (x - z) * Math.SQRT1_2;
  const v = (x + z) * 0.5304 + 1.62 * (noise(x * 0.23, z * 0.23) - 0.5);
  let light = 0;
  for (const [cx, cy, len, width, m, bow] of swaths) {
    const dx = (u - cx) / len;
    if (Math.abs(dx) >= 1) continue;
    const dy = (v - cy - m * (u - cx) - bow * dx * dx) / width;
    light = Math.max(light, 1 - dx * dx - dy * dy);
  }
  return light * light;
}

// Match the turf and the folded tips on each sunny arc, so a bare spot
// in a golden patch shows shorter straw in a related hue.
export const surface = `
  {
    vec2 comb=vec2(q.x-.63*q.y,q.y);
    comb.x+=noise4(q*.008).b*.43;
    float shortGrass=texture2D(blades,comb*vec2(.093,.058),-.55).r-.44;
    float arc=0.;
    vec2 uv=vec2(q.x,-.75*q.y);
    ${swaths
      .map(
        ([cx, cy, len, width, m, bow]) => `{
      vec2 d=uv-vec2(${cx},${cy});
      float t=d.x/float(${len});
      float k=(d.y-float(${m})*d.x-float(${bow})*t*t)/float(${width});
      arc=max(arc,1.-t*t-k*k);
    }`,
      )
      .join('\n')}
    float light=.69*gold+.48*arc*arc;
    vec3 turf=mix(vec3(.326,.549,.215),vec3(.643,.677,.227),smoothstep(.02,.61,light));
    turf=mix(turf,vec3(.88,.679,.303),smoothstep(.38,.9,light));
    meadow+=growth*((turf-meadow)*.67+shortGrass*vec3(.179,.154,.08));
  }
`;

export function meadow({ late, air, pal, land }) {
  const clumps = Array.from({ length: 3 }, (_, i) => tuft(7290 + 139 * i));
  const tops = [tuft(15313, true), tuft(73134, true)];
  const uniforms = { foldLight: { value: 1 }, distanceFade: { value: 0 } };
  const sprays = new Scatter(late, pal.paint(paint, uniforms, volume), 'Orchard • meadow fans', true);
  const breaths = new Scatter(
    air,
    pal.paint(paint, uniforms, volume + ripple),
    'Orchard • wind ripples',
    true,
  );
  const r = random(521644);
  const breeze = random(37109);
  const step = 0.274;
  for (let i = -84; i < 84; i += step)
    for (let j = -84; j < 84; j += step) {
      const x = i + step * r(-0.56, 0.56),
        z = j + step * r(-0.56, 0.56);
      if (Math.max(Math.abs(x), Math.abs(z)) < 23) continue;
      const { growth, gold, height, tone, lean } = land.field(x, z);
      if (growth < 0.04 || r() > growth) continue;
      const drift = noise((x - z) * 0.178, (x + z) * 0.397);
      if (r() > 0.78 + 0.46 * drift) continue;
      const arc = crest(x, z);
      const flicker = noise(x * 1.25 + 4, z * 1.09 - 6);
      const light = 0.887 + 0.135 * drift + 0.088 * (flicker - 0.5) + 0.051 * arc + 0.33 * (tone[1] - 0.68);
      const ripe = 0.694 * gold + 0.407 * arc + 0.187 * (drift - 0.42);
      const lime = smooth(0.02, 0.61, ripe);
      const honey = smooth(0.38, 0.9, ripe);
      const color = [
        clamp((0.329 + 0.223 * lime + 0.226 * honey + 0.16 * tone[0]) * light),
        clamp((0.5 + 0.093 * lime + 0.023 * honey + 0.174 * tone[1]) * light),
        clamp((0.176 + 0.023 * lime + 0.077 * honey + 0.155 * tone[2]) * light),
      ];
      const w = (0.204 + 0.578 * height) * r(0.84, 1.17) * (0.93 + 0.12 * drift);
      const h = height * r(0.89, 1.052) * (0.64 + 0.52 * drift + 0.094 * arc);
      const a = lean + 1.23 * (drift - 0.5) + r(-0.23, 0.23);
      const chunk = Math.floor(x / 12) * 512 + Math.floor(z / 12);
      const shape = clumps[Math.floor(r(0, clumps.length))];
      const y = land.ground(x, z) - 0.035;
      sprays.put(shape, x, y, z, w, h, w, a, color, chunk);
      if (breeze() < growth * (0.042 + 0.16 * honey + 0.16 * arc)) {
        breaths.put(
          tops[breeze() < 0.5 ? 0 : 1],
          x,
          y,
          z,
          w,
          h * breeze(1.13, 1.34),
          w,
          a + breeze(-0.12, 0.12),
          color,
          chunk,
        );
      }
    }
  const meshes = sprays.build();
  for (const mesh of breaths.build()) mesh.boundingSphere.radius += 0.2;
  const models = clumps.concat(tops);
  const cull = visibleInstances(meshes);
  return {
    cull,
    update(zoom) {
      // Redistribute the highlights from the rolled edges at a distance.
      const distant = zoom > 14,
        folded = zoom <= 6.2;
      const fade = distant ? smooth(14, 28, zoom) : 0.43 * smooth(7.5, 14, zoom);
      uniforms.foldLight.value = (distant ? 1.039 : folded ? 0.976 : 1.046) + 0.046 * fade;
      uniforms.distanceFade.value = fade;
      for (const g of models) {
        const [near, mid, far] = g.userData.plant;
        if (distant) g.setDrawRange(near + mid, far);
        else if (folded) g.setDrawRange(0, near);
        else g.setDrawRange(near, mid);
      }
    },
  };
}
