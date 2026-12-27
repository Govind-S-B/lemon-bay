import * as T from 'three';
import {
  Shape,
  Scatter,
  visibleInstances,
  random,
  rgb,
  tint,
  blend,
  rad,
  TAU,
  smooth,
  noise,
  vec,
  cylinder,
} from './core.js';

// Build a seamless relief of staggered, overlapping leaf pairs. Each leaf
// carries a dusky contact edge, a raised midrib and a sun-facing shoulder.
function leafWeave() {
  const canvas = document.createElement('canvas');
  const size = 768;
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d'),
    r = random(8919);
  ctx.fillStyle = '#414141';
  ctx.fillRect(0, 0, size, size);
  const gray = (g) => 'rgb(' + [g, g, g].join(',') + ')';
  function paint(x, y, a, w, l, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.scale(w, l);
    ctx.beginPath();
    ctx.moveTo(0, -0.7);
    ctx.bezierCurveTo(-0.59, -0.56, -0.81, 0.61, -0.02, 0.61);
    ctx.bezierCurveTo(0.74, 0.61, 0.64, -0.55, 0, -0.7);
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 0.118;
    ctx.strokeStyle = 'rgba(18,18,18,.57)';
    ctx.stroke();
    const gradient = ctx.createRadialGradient(0.066, 0.07, 0.03, 0, 0.03, 0.656);
    gradient.addColorStop(0, gray(t * 1.095));
    gradient.addColorStop(0.41, gray(t * 1.039));
    gradient.addColorStop(0.74, gray(t * 0.734));
    gradient.addColorStop(1, gray(t * 0.35));
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -0.61);
    ctx.quadraticCurveTo(-0.09, 0.1, -0.02, 0.64);
    ctx.bezierCurveTo(-0.51, 0.32, -0.63, -0.27, 0, -0.61);
    ctx.fillStyle = 'rgba(15,15,15,.13)';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -0.42);
    ctx.quadraticCurveTo(-0.08, 0.1, -0.02, 0.48);
    ctx.strokeStyle = 'rgba(255,255,255,.26)';
    ctx.lineWidth = 0.026;
    ctx.stroke();
    ctx.restore();
  }
  const leaves = [];
  for (let j = 0; j < 18; j++)
    for (let i = 0; i < 16; i++) {
      const x = ((i + (j % 2) * 0.5 + r(-0.28, 0.28)) * size) / 16,
        y = ((j + r(-0.28, 0.28)) * size) / 18;
      const a = r(-0.54, 0.54) + (i % 2 ? 0.47 : -0.47),
        w = r(48, 69),
        l = r(53, 77),
        t = r(162, 220);
      for (const dx of [-size, 0, size])
        for (const dy of [-size, 0, size])
          if (x + dx > -75 && x + dx < size + 75 && y + dy > -75 && y + dy < size + 75)
            leaves.push([x + dx, y + dy, a, w, l, t]);
    }
  leaves.sort((a, b) => a[1] - b[1]).forEach((args) => paint(...args));
  const tex = new T.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  return tex;
}

// Read the tree, then the spray, then the blade. A wide sky light fills the
// raised folds and a warmer direct light grazes the upper side of each fan.
// The moist ravine carries a cooler green than the sunlit forest edge.
const leafLighting = `
uniform vec2 headwater, runoff;
float valley(){
  vec2 direction=runoff-headwater;
  vec2 p=P.xz-headwater;
  float along=clamp(dot(p,direction)/dot(direction,direction),0.,1.);
  return 1.-smoothstep(4.,15.,length(p-along*direction));
}
vec3 canopy(vec3 pigment,vec3 n,vec3 axis,float relief,float edge){
  vec3 light=normalize(vec3(sun.x,1.,sun.y));
  vec3 eye=vec3(.468,.75,.468);
  float sky=smoothstep(-.86,.89,axis.y);
  float shade=shelter(), sunlit=sunlight(axis);
  float broad=smoothstep(-.75,.91,dot(light,axis));
  float turn=dot(n,light);
  float wrapped=smoothstep(-.41,.95,turn);
  float direct=mix(broad,wrapped,.52)*(.32+.68*sunlit);
  float scatter=.5+.5*dot(n,normalize(light+vec3(0.,.3,.2)));
  float value=.224+.229*sky+.442*direct*exposure+.081*scatter;
  value*=1.-.438*shade;
  value*=.38+.885*pigment.g;
  value+=relief;
  float wet=valley();
  float clump=noise4(P.xz*.019).a;
  float variation=.58*(pigment.r-.863*pigment.g)+.065*clump;
  float green=.096+.696*value+.059*smoothstep(.24,.75,value)-.027*shade;
  green+=.033* (1.-smoothstep(.33,.76,green));
  green=min(green,.714)+.415*max(0.,green-.714);
  green=clamp(green,.074,.895);
  float tip=smoothstep(.25,.83,green);
  float red=green*(mix(.762,.874,tip)+.068*tip*(1.-tip));
  float blue=green*mix(.128,.337,tip);
  vec3 c=vec3(red+variation*(.18+.79*green),green,blue);
  c=mix(c,c*vec3(.696,.931,.797)+vec3(-.051,.009,.023)*(1.-tip),wet*.82);
  float shoulder=pow(max(0.,dot(n,normalize(light+eye))),11.)*sunlit;
  c+=vec3(.023,.021,.008)*shoulder;
  c+=vec3(.044,.043,.014)*edge*(.19+.81*direct);
  return c;
}
`;
const leafy =
  leafLighting +
  `
uniform sampler2D weave;
uniform float spacing, coverage;
void main() {
  vec3 n=normalize(N);
  vec4 f=noise4(P.xz*.156+P.y*.097);
  float leaf=mix(texture2D(weave,U*.79,-.86).r,texture2D(weave,U*1.38,-1.03).r,spacing);
  vec2 cap=vec2(P.x-P.z,P.x+P.z)*.141;
  float crown=mix(texture2D(weave,cap,-.92).r,texture2D(weave,cap*1.38,-1.1).r,spacing);
  leaf=mix(leaf,crown,smoothstep(.53,.83,n.y));
  float relief=(leaf-.609)*(1.242-.827*spacing) + f.g*.017+f.b*.016;
  relief-=mix(.014,.336,spacing);
  // At distance the shell takes over from the individual blades. Carry
  // some of their scattered light down the side of each crown.
  relief+=(1.-spacing)*(.086*(1.-smoothstep(.11,.87,n.y))-.026*smoothstep(.68,.978,n.y));
  // Only cool reflected light reaches the inner leaf layer when the
  // folded sprays unfurl. Let light through as the sprays recede.
  vec3 c=canopy(C,n,n,relief,0.);
  c*=mix(vec3(1.),vec3(.443,.611,.449),coverage);
  gl_FragColor=vec4(c,.14);
}`;

// Each scaffold branch carries an asymmetric fluted crown. The secondary
// sprays are actual folded leaves, concentrated at the exposed silhouette.
function crown(s, tips, r, x, y, z, rx, ry, rz, tone, lean) {
  tips.volumes.push({ x, y, z, rx, ry, rz });
  const m = 13,
    n = 8;
  const wobble = r(0, TAU),
    a0 = r(0, TAU),
    u0 = r(),
    v0 = r();
  const turns = Math.max(1, Math.round(1.62 * rx));
  const form = (a, b) => {
    const q = Math.sin(b),
      cy = Math.cos(b);
    const l =
      1 +
      0.065 * Math.sin(4 * a + wobble + cy) * q +
      0.08 * Math.sin(3 * a + cy * 4) * q +
      0.042 * Math.sin(8 * a + wobble) * q +
      0.05 * Math.sin(7 * b + q * Math.sin(5 * a));
    return [x + rx * (q * Math.cos(a) * l + cy * lean), y + ry * cy * l, z + rz * q * Math.sin(a) * l];
  };
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= m; i++) {
      const a = a0 + (i / m) * TAU,
        b = (j / n) * Math.PI,
        cy = Math.cos(b);
      const c = tint(tone, (0.86 + 0.16 * cy) * (0.97 + 0.04 * Math.sin(a * 4 + cy * 3)));
      const k = s.point(...form(a, b), c, u0 + (i / m) * turns, v0 - (j / n) * ry * 0.79);
      s.axis.push(Math.sin(b) * Math.cos(a), cy, Math.sin(b) * Math.sin(a));
      if (i && j) s.quad(k - m - 2, k - m - 1, k, k - 1);
    }
  // Alternate pairs and trefoils on the branch shell. The leaves share a
  // petiole and fan out in a shallow cup rather than following a single axis.
  const clusters = Math.round(87 * rx * ry);
  for (let i = 0; i < clusters; i++) {
    const a = i * 2.39996323 + r(-0.135, 0.135),
      cy = 0.998 - (1.57 * (i + r(0.04, 0.96))) / clusters;
    const b = Math.acos(cy),
      q = Math.sin(b),
      ca = Math.cos(a),
      sa = Math.sin(a);
    const [px, py, pz] = form(a, b);
    const radial = vec(ca * q, cy, sa * q);
    const down = vec(ca * cy, -q, sa * cy),
      across = vec(-sa, 0, ca);
    // Fold some sprays back across the summit. Otherwise their tips
    // all run downhill, leaving a bald spot at the crown of each lobe.
    const turnBack = smooth(0.57, 0.975, cy) * (i % 2 ? 1 : -1) * (2.03 + 0.654 * Math.cos(i * 3.54));
    const fan = r(-0.96, 0.96) + turnBack,
      scale = r(0.843, 1.144);
    const pair = r() < 0.49,
      flush = r(0.88, 1.11);
    for (let blade = 0; blade < (pair ? 2 : 3); blade++) {
      const turn = fan + (pair ? blade * 1.48 - 0.74 : (blade - 1) * 1.2) + r(-0.23, 0.23);
      const forward = down.clone().multiplyScalar(Math.cos(turn)).addScaledVector(across, Math.sin(turn));
      const side = across.clone().multiplyScalar(Math.cos(turn)).addScaledVector(down, -Math.sin(turn));
      // Six cross sections wrap over a thick lenticular blade. The outer
      // edge turns under, with a soft central ridge and a blunt pendant tip.
      const len = r(0.319, 0.442) * scale,
        wid = len * r(0.338, 0.445);
      const lift = r(0.027, 0.147),
        twist = r(-0.31, 0.31);
      const base = tint(tone, flush * r(0.893, 1.079) * (0.93 + 0.084 * cy));
      base[0] *= 1 + 0.102 * Math.sin(a * 1.51 + wobble + 0.42 * blade);
      for (let j = 0; j <= 5; j++) {
        const t = [0, 0.225, 0.482, 0.733, 0.903, 1][j];
        const w = [0, 0.664, 1, 0.97, 0.603, 0][j] * wid;
        const rise = -0.108 * (1 - t) + Math.sin(t * 2.53) * 0.124 + lift * t;
        const slope = 1.2 * (t - 0.568) - 1.05 * (lift - 0.08);
        for (let k = 0; k < 6; k++) {
          const h = [-1, -0.663, 0, 0.663, 1, 0][k];
          const bell = [-0.118, 0.196, 0.372, 0.196, -0.118, -0.33][k];
          const v = vec(px, py, pz)
            .addScaledVector(forward, (t - 0.112) * len)
            .addScaledVector(side, w * h + twist * len * (t * t - 0.24))
            .addScaledVector(radial, rise + w * (bell + twist * h));
          const light = [0.69, 0.827, 0.94, 1.023, 1.032, 1.012][j] * (k === 5 ? 0.69 : 1);
          tips.point(v.x, v.y, v.z, tint(base, light), h, t);
          tips.axes.push(radial.x, radial.y, radial.z);
          const rim = [-1.46, -0.49, 0, 0.49, 1.46, 0][k];
          const n = radial
            .clone()
            .multiplyScalar(k === 5 ? -0.67 : 0.91)
            .addScaledVector(side, rim - twist * 0.96)
            .addScaledVector(forward, slope)
            .normalize();
          tips.normals.push(n.x, n.y, n.z);
        }
      }
    }
  }
}
// Bake soft contact shade into the nine reusable branch arrangements. Each
// blade is a small disc at its shoulder. Only discs above the local tangent
// can hide the sky. The same openness stays on the leaf across both LODs.
function leafOpenness(tips, bases) {
  const { p, axes } = tips;
  const buckets = new Map(),
    cell = 0.54;
  const bucket = (x, y, z) => Math.floor(x / cell) + 64 * Math.floor(y / cell) + 4096 * Math.floor(z / cell);
  for (const i of bases) {
    const at = 3 * (i + 20);
    const x = p[at],
      y = p[at + 1],
      z = p[at + 2];
    const key = bucket(x, y, z);
    const a = 3 * (i + 18),
      b = 3 * (i + 22);
    const area = 0.23 * ((p[a] - p[b]) ** 2 + (p[a + 1] - p[b + 1]) ** 2 + (p[a + 2] - p[b + 2]) ** 2);
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push({ x, y, z, i, area });
  }
  const openness = new Float32Array(p.length / 3);
  const nearby = [];
  for (const i of bases) {
    const at = 3 * (i + 20);
    const nx = axes[at],
      ny = axes[at + 1],
      nz = axes[at + 2];
    const key = bucket(p[at], p[at + 1], p[at + 2]);
    nearby.length = 0;
    for (let k = -1; k <= 1; k++)
      for (let j = -1; j <= 1; j++)
        for (let m = -1; m <= 1; m++) {
          const bin = buckets.get(key + m + 64 * j + 4096 * k);
          if (!bin) continue;
          for (const b of bin) {
            if (b.i === i) continue;
            const dx = b.x - p[at],
              dy = b.y - p[at + 1],
              dz = b.z - p[at + 2];
            if (dx * dx + dy * dy + dz * dz < cell * cell && dx * nx + dy * ny + dz * nz > -0.17)
              nearby.push(b);
          }
        }
    // On each cross-section resolve the two edges and the ridge. The
    // shoulder interpolates them, avoiding a row of tiny dark spots.
    for (let row = 0; row < 6; row++) {
      const a = i + row * 6;
      for (let col = 0; col <= 4; col += 2) {
        const q = 3 * (a + col);
        let hidden = 0;
        for (const b of nearby) {
          const dx = b.x - p[q],
            dy = b.y - p[q + 1],
            dz = b.z - p[q + 2];
          const d = dx * dx + dy * dy + dz * dz;
          if (d > 0.1664) continue;
          const height = dx * nx + dy * ny + dz * nz;
          if (height < -0.021) continue;
          const horizon = smooth(-0.021, 0.096, height);
          hidden += (horizon * (1 - 6 * d) * b.area) / (b.area + d);
        }
        openness[a + col] = 1 / (1 + hidden * 1.86);
      }
      openness[a + 1] = 0.46 * openness[a] + 0.54 * openness[a + 2];
      openness[a + 3] = 0.46 * openness[a + 4] + 0.54 * openness[a + 2];
      openness[a + 5] = openness[a + 2];
    }
  }
  return openness;
}

function specimen(seed, shrub) {
  const r = random(seed),
    s = new Shape(),
    tips = new Shape(),
    wood = new Shape();
  s.axis = [];
  tips.axes = [];
  tips.normals = [];
  tips.volumes = [];
  const count = shrub ? 4 : Math.floor(r(6, 9)),
    twist = r(0, TAU);
  const bark = rgb(0x6c4926);
  cylinder(wood, vec(0, -0.15, 0), vec(0.05, 1.8, 0), 0.23, 0.115, bark);
  for (let i = 0; i < count; i++) {
    const a = twist + (TAU * (i + r(-0.22, 0.22))) / count,
      d = r(0.61, 1.13);
    const x = Math.cos(a) * d,
      z = Math.sin(a) * d;
    const h = r(1.15, 1.95),
      w = r(0.71, 1.13);
    crown(
      s,
      tips,
      r,
      x,
      h,
      z,
      w,
      w * r(0.89, 1.27),
      w * r(0.82, 1.12),
      tint([1, 1, 1], r(0.86, 1.04)),
      r(-0.26, 0.26),
    );
    cylinder(wood, vec(0, 0.48, 0), vec(x, h, z), 0.11, 0.044, bark, 5);
  }
  for (let i = 0; i < (shrub ? 1 : 3); i++) {
    const a = twist + 2.094 * i;
    crown(
      s,
      tips,
      r,
      0.52 * Math.cos(a),
      r(2.04, 2.55),
      0.52 * Math.sin(a),
      r(0.89, 1.19),
      r(0.92, 1.29),
      r(0.82, 1.18),
      tint([1, 1, 1], r(0.98, 1.07)),
      r(-0.24, 0.24),
    );
  }
  // A whole spray can grow inside a neighbouring crown. Only skip a
  // leaf if its shoulders and tip all fit inside the same inner volume.
  const inside = (i, b) =>
    ((tips.p[3 * i] - b.x) / b.rx) ** 2 +
      ((tips.p[3 * i + 1] - b.y) / b.ry) ** 2 +
      ((tips.p[3 * i + 2] - b.z) / b.rz) ** 2 <
    0.79;
  // Both ends taper to a point. Use a triangle at each end and quads
  // between the rings. Build only the indices of exposed blades.
  const bases = [];
  for (let a = 0; a < tips.p.length / 3; a += 36) {
    if (
      tips.volumes.some(
        (b) => inside(a + 32, b) && inside(a + 12, b) && inside(a + 16, b) && inside(a + 2, b),
      )
    )
      continue;
    bases.push(a);
  }
  const order = random(seed + 1857);
  for (let i = bases.length - 1; i > 0; i--) {
    const j = Math.floor(order(0, i + 1));
    [bases[i], bases[j]] = [bases[j], bases[i]];
  }
  // Folded, simplified and distant versions share tip vertices, local
  // orientation, occlusion and UVs. All three traverse branches in the
  // same shuffled order, so the canopy fills in evenly on zoom.
  function folded(ring) {
    const index = [];
    for (let k = 0; k < ring.length; k++) {
      const a = ring[k],
        b = ring[(k + 1) % ring.length];
      index.push(b, b + 6, a + 6);
      for (let j = 6; j < 24; j += 6) index.push(a + j, b + j, a + j + 6, b + j, b + j + 6, a + j + 6);
      index.push(a + 24, b + 24, a + 30);
    }
    return index;
  }
  const contour = [2, 6, 12, 24, 32, 28, 16, 10];
  const fan = contour.flatMap((a, i) => [20, a, contour[(i + 1) % contour.length]]);
  const layers = [folded([0, 1, 2, 3, 4, 5]), folded([0, 2, 4, 5]), fan].map((pattern) => {
    const index = new Uint32Array(pattern.length * bases.length);
    let i = 0;
    for (const base of bases) for (const k of pattern) index[i++] = base + k;
    return { index: new T.BufferAttribute(index, 1), stride: pattern.length };
  });
  const leaves = new T.BufferGeometry();
  leaves.setIndex(layers[0].index);
  for (const [name, values, size] of [
    ['position', tips.p, 3],
    ['color', tips.c, 3],
    ['normal', tips.normals, 3],
    ['uv', tips.uv, 2],
    ['axis', tips.axes, 3],
    ['openSky', leafOpenness(tips, bases), 1],
  ])
    leaves.setAttribute(name, new T.Float32BufferAttribute(values, size));
  const body = s.geometry();
  body.setAttribute('outward', new T.Float32BufferAttribute(s.axis, 3));
  return { body, tips: leaves, layers, wood: wood.geometry(true) };
}

export function forest(group, pal, land, falls, o) {
  const r = random(o.seed);
  const types = Array.from({ length: 9 }, (_, i) => specimen(1469 + i * 745, i > 5));
  const biome = {
    headwater: { value: new T.Vector2(...falls.world(0, falls.source)) },
    runoff: { value: new T.Vector2(...falls.world(0, 0)) },
  };
  const foliage = pal.paint(
    leafy,
    { ...biome, weave: { value: leafWeave() }, spacing: { value: 1 }, coverage: { value: 1 } },
    `
      #ifdef USE_INSTANCING
        vec3 axis=mat3(instanceMatrix)*outward;
        P-=.116*spacing*axis;
        N=normalize(mix(N,normalize(axis),.32));
      #endif
    `,
  );
  foliage.vertexShader = 'attribute vec3 outward; uniform float spacing;\n' + foliage.vertexShader;
  const crowns = new Scatter(group, foliage, 'Grove • layered crowns');
  const wood = new Scatter(group, pal.solid, 'Grove • branching trunks');
  const tipGroup = new T.Group();
  tipGroup.name = 'Close foliage';
  group.add(tipGroup);
  const sprayMaterial = pal.paint(
    leafLighting +
      `
    varying vec4 branch;
    void main(){
      vec3 n=normalize(N);
      vec3 axis=normalize(branch.xyz);
      float mid=abs(U.x);
      float fold=.079*U.x-.146*mid*mid;
      float roll=.042*sin(U.y*3.14159)*(1.-smoothstep(.1,.92,mid));
      float rib=.079*(1.-smoothstep(.02,.152,mid))*sin(U.y*3.14159);
      float relief=fold+rib+roll-.182*(1.-smoothstep(.0,.712,U.y));
      float rim=smoothstep(.72,1.,mid)+.38*smoothstep(.78,1.,U.y);
      vec3 leaf=canopy(C,n,axis,relief,rim);
      // Cool reflected sky is strongest at the petiole and in folded edges.
      float bounce=1.-smoothstep(.16,.94,U.y);
      leaf*=vec3(.958-.117*bounce,1.-.029*bounce,.938+.069*bounce);
      leaf*=mix(vec3(.464,.555,.424),vec3(1.),branch.w);
      leaf*=mix(vec3(.59,.704,.717),vec3(1.),smoothstep(-.18,.56,dot(axis,n)));
      // Veins are a soft difference in pigment, fading into the shoulder.
      // Taper out the detail once the rib is narrower than a screen pixel.
      float detail=1.-smoothstep(.076,.257,fwidth(U.x));
      float v=U.y-.214*mid+.037*mid*mid-.018*U.x;
      float veins=min(abs(v-.328),min(abs(v-.517),abs(v-.677)));
      float vein=(1.-smoothstep(.003,.058,veins))*(1.-smoothstep(.29,.842,mid));
      float fleck=noise4((P.xz+P.y*vec2(.521,-.647))*.25).g;
      leaf+=detail*leaf*(vec3(.079,.062,.021)*vein+.034*fleck);
      gl_FragColor=vec4(leaf,.388);
    }`,
    { ...biome, growth: { value: 1 } },
    `
    #ifdef USE_INSTANCING
      branch=vec4(normalize(mat3(instanceMatrix)*axis),openSky);
      P-=branch.xyz*(1.-growth)*.246;
    #endif
  `,
  );
  sprayMaterial.vertexShader =
    'attribute vec3 axis; attribute float openSky; varying vec4 branch; uniform float growth;\n' +
    sprayMaterial.vertexShader;
  const sprays = new Scatter(tipGroup, sprayMaterial, 'Grove • curved leaves');
  function tree(x, y, z, size, height, shrub = false) {
    const type = types[Math.floor(shrub ? r(6, 9) : r(0, 6))],
      angle = r(0, TAU) + rad(o.rotation);
    const t = noise(x * 0.16, z * 0.16);
    const tone = blend(rgb(0x95b121), rgb(0xb5cc2e), t * 0.81 + r(-0.19, 0.36));
    tone[0] += o.hue * 0.01;
    // Keep the pool visible between the low shrubs on the near bank.
    const [u, v] = falls.local(x, z);
    if (v > 0 && v < 4.6 && Math.abs(u) < 3.15 && y < 1) {
      const f = 0.32 + 0.68 * smooth(1.75, 4.6, v);
      size *= f;
      height *= f;
    }
    const args = [x, y, z, size * r(0.85, 1.15), height, size * r(0.86, 1.14), angle];
    crowns.put(type.body, ...args, tone);
    wood.put(type.wood, ...args);
    sprays.put(type.tips, ...args, tone);
  }
  // Leave an irregular clearing at the trailhead and the spur toward the beach.
  const opening = (z) =>
    Math.max(
      0,
      3.12 +
        1.4 * Math.cos((z + 2) * 0.36) +
        1.25 * Math.sin(z * 0.52) +
        2.71 * Math.exp(-0.26 * (z - 6) ** 2) +
        2.73 * Math.exp(-0.088 * (z + 10) ** 2),
    );
  const step = 2.64 / Math.sqrt(o.density);
  for (let j = 0; j < 132 / step; j++)
    for (let i = 0; i < 177 / step; i++) {
      const x = -88 + (i + (j % 2) * 0.5 + r(-0.34, 0.34)) * step,
        z = -88 + (j + r(-0.34, 0.34)) * step * 0.91;
      const edge = Math.max(Math.abs(x), -z);
      if (z > 24.5 || edge < 26.28) continue;
      const d = Math.abs(z - land.trailZ(x));
      const gap = x < 0 ? opening(z) : 0;
      if (x < -24 && z > -20 && (-x < 25.65 + gap || d < 1.84 || (Math.abs(z - 12) < 1.6 && x > -32)))
        continue;
      const [u, v] = falls.local(x, z);
      if (v > -24.3 && v < 1.55 && Math.abs(u - falls.center(v)) < falls.extent(v) + 0.54) continue;
      const size = r(0.74, 1.12) * o.size;
      const scale = Math.min(size, (edge - 24.93) / 2.18, (27.3 - z) / 2.1);
      tree(x, land.ground(x, z) - 0.19, z, scale, scale * r(0.9, 1.12) * o.height);
    }
  // Scalloped sapling fringe. Small groups give way to individual tall trees.
  for (let i = 0; i < 275; i++) {
    const side = i % 3,
      along = r(-25.7, 25.7);
    let x = side === 0 ? along : side === 1 ? 1 : -1,
      z = side === 0 ? -1 : along;
    const offset = 26.12 + noise(along * 0.46, side * 3) * 1.18;
    if (!side) z *= offset + 0.05;
    else x *= offset + (side === 2 ? opening(z) : 0);
    if (z > 25 || (x < 0 && Math.abs(z - land.trailZ(x)) < 1.37)) continue;
    const size = r(0.29, 0.66) * o.size;
    tree(x, land.ground(x, z) - 0.1, z, size, size * r(0.66, 0.96) * o.height, true);
  }
  for (let i = 0; i < 43; i++) {
    const x = -29.72 - i * 0.99;
    for (const side of [-1, 1]) {
      const z = land.trailZ(x) + side * r(2.43, 3.21);
      const w = r(0.55, 0.99);
      tree(x, land.ground(x, z) + 0.12, z, w, w * r(0.92, 1.31), i % 3 !== 0);
    }
  }
  for (const [x, z, size] of [
    [-26.6, -23, 1.07],
    [-27.5, -20.3, 0.92],
    [-26, -21, 1.1],
    [-26.5, -17, 0.79],
    [-26.5, -15, 0.58],
    [-26.7, 17.7, 0.98],
    [-26.6, 14.7, 0.63],
    [-28.3, 21.6, 0.96],
    [-29.7, 7.8, 0.56],
    [-29.4, 3.8, 0.83],
  ]) {
    tree(x, land.ground(x, z), z, size, size * 0.89, true);
  }
  for (const [x, y, z, w] of falls.trees) tree(x, y, z, w, w * r(0.76, 1.09), true);
  const treesInView = visibleInstances([...wood.build(), ...crowns.build()]);
  const tipsInView = visibleInstances(sprays.build());
  tipGroup.visible = false;
  let lastZoom;
  function update(zoom) {
    if (lastZoom === zoom) return;
    lastZoom = zoom;
    const growth = smooth(24.5, 12, zoom) ** 0.63;
    const fraction = smooth(23.7, 9.2, zoom) ** 1.13;
    const layer = zoom < 5.22 ? 0 : zoom < 7.8 ? 1 : 2;
    for (const { tips, layers } of types) {
      const { index, stride } = layers[layer];
      tips.setIndex(index);
      tips.setDrawRange(0, stride * Math.floor((index.count * fraction) / stride));
    }
    foliage.uniforms.spacing.value = smooth(24.5, 12.5, zoom);
    foliage.uniforms.coverage.value = smooth(0.36, 0.944, fraction);
    tipGroup.visible = growth > 0;
    sprayMaterial.uniforms.growth.value = growth;
  }
  return {
    update,
    cull(frustum) {
      treesInView(frustum);
      if (tipGroup.visible) tipsInView(frustum);
    },
  };
}
