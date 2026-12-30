import { FrontSide } from 'three';
import {
  Shape,
  Scatter,
  TAU,
  blend,
  brightness,
  mix,
  noise,
  random,
  smooth,
  vec,
  visibleInstances,
} from '../../scenery/core.js';
import { barkPaint, hardwood } from '../../scenery/bark.js';

// The outer ring of each whorl follows the tips of the boughs. Their ends
// hang below the neighbouring notches, at different distances from the stem.
function whorl(r, y, radius, rise, count, lean, leader) {
  const turn = r(0, TAU),
    curl = r(-0.29, 0.29),
    off = r(-0.07, 0.07);
  const reach = Array.from({ length: count }, () => r(0.89, 1.11));
  const droop = Array.from({ length: count }, () => r(0.33, 0.57));
  const lobe = (u) => 0.5 + 0.5 * Math.cos(TAU * u);
  function point(u, t, under = 0) {
    const rib = lobe(u),
      a = turn + (TAU * u) / count;
    const i = Math.floor(u),
      f = smooth(0.07, 0.93, u - i);
    const branch = (values) => mix(values[(i + count) % count], values[(i + 1 + count) % count], f);
    const ridge = Math.sin(Math.PI * t * 0.5);
    const w = radius * ridge * (0.81 + 0.19 * rib) * branch(reach);
    const bearing = a + curl * t + 0.066 * Math.sin(3 * a + t);
    const stroke = 0.122 * Math.sin(2 * a + turn) + 0.084 * Math.sin(3 * a - 1.25 * t);
    const lip = 0.23 + rib * branch(droop);
    const crest = leader ? 0.086 * smooth(0.51, 0, t) : 0;
    const lift = crest + 0.88 * (1 - t * t) - t * t * (1.56 - 1.21 * t) * lip + Math.min(1, 2 * t) * stroke;
    const v = y + rise * (lift - under);
    return vec(lean * v + off + w * Math.cos(bearing), v, 0.047 * Math.sin(v * 1.37) + w * Math.sin(bearing));
  }
  function normal(u, t) {
    const radial = point(u, t + 0.01).sub(point(u, t - 0.01));
    const tangential = point(u + 0.007, t).sub(point(u - 0.007, t));
    const n = tangential.cross(radial).normalize();
    const angle = turn + (TAU * u) / count + curl * t;
    const broad = vec(Math.cos(angle) * t, 1.23 - t * t, Math.sin(angle) * t).normalize();
    return n.lerp(broad, leader ? 0.47 : 0.43).normalize();
  }
  return { point, normal, count, radius, leader };
}

function fir(seed, form) {
  const r = random(seed),
    s = new Shape(),
    normals = [],
    far = [],
    extraTips = [];
  const layers = [],
    lean = r(-0.036, 0.036);
  for (const [j, width] of [0.98, 1, 0.87, 0.735, 0.574, 0.39].entries()) {
    const h = 1.84 + j * 0.691 + r(-0.07, 0.07);
    const taper = 1 + (0.11 * (1 - form) * (j - 1)) / 4;
    const radius = (1.36 - 0.125 * form) * width * taper * r(0.932, 1.073);
    const branches = 7 - Math.floor(0.64 * j) + (form % 2);
    layers.push(whorl(r, h, radius, j === 5 ? 1.11 : 0.94, branches, lean, j === 5));
  }
  // The height coordinate also identifies which sprays need tucking
  // when the camera pulls back. Centre blades stay on the silhouette.
  function put(p, n, light, mark, spray = 0) {
    normals.push(n.x, n.y, n.z);
    return s.point(p.x, p.y, p.z, [light, light, light], mark, p.y / 6.25 + spray);
  }
  for (const { count, point, normal } of layers) {
    const n = count * 5;
    const pole = put(point(0, 0), vec(0, 1, 0), 1, 0.58);
    // Rounded shoulders turn down into a narrow hem and a dark underside.
    const profile = [
      [0.29, 0],
      [0.48, 0],
      [0.68, 0],
      [0.82, 0],
      [0.941, 0],
      [1, 0],
      [0.96, 0.21],
      [0.47, 0.7],
    ];
    for (const [t, under] of profile) {
      for (let i = 0; i < n; i++) {
        const u = i / 5,
          p = point(u, t, under);
        const norm = normal(u, t);
        if (under) norm.set(norm.x, -0.44 - under, norm.z).normalize();
        const light = 0.94 + 0.113 * noise(p.x * 2.96, p.z * 2.96 + p.y);
        put(p, norm, light, under ? 0.18 : 0.24 + 0.61 * t + 0.11 * Math.cos(TAU * u));
      }
    }
    const base = point(0, 0);
    base.y -= 1.17;
    const bottom = put(base, vec(0, -1, 0), 0.74, 0.01);
    function connect(rows, out) {
      const ix = (i, j) => (j < 0 ? pole : j === profile.length ? bottom : pole + 1 + j * n + (i % n));
      for (let i = 0; i < n; i++)
        for (let j = 1; j < rows.length; j++) {
          const a = ix(i, rows[j - 1]),
            b = ix(i + 1, rows[j - 1]),
            c = ix(i + 1, rows[j]),
            d = ix(i, rows[j]);
          if (a !== b) out.push(a, b, d);
          if (c !== d) out.push(b, c, d);
        }
    }
    connect([-1, 0, 1, 2, 3, 4, 5, 6, 7, 8], s.index);
    connect([-1, 1, 3, 5, 6, 8], far);
  }
  const body = s.index.length;
  const accents = random(seed + 302);
  // The small folded sprays grow from the shoulder in pairs oblique to
  // each rib. On the lowest boughs they cascade over the dark rolled rim.
  function spray({ point, normal, radius, leader }, i, u, t, roll, outer, extended = false) {
    const n = normal(u, t),
      foot = point(u, t).addScaledVector(n, -0.017);
    const tangent = point(u, t + 0.05)
      .sub(point(u, t - 0.05))
      .normalize();
    const across = tangent.clone().cross(n).normalize();
    const direction = (u - i) * 1.1 + roll(-0.24, 0.24);
    const size =
      roll(extended ? 0.311 : 0.23, 0.366) * (0.44 + 0.5 * radius) * (leader && t < 0.32 ? 0.73 : 1);
    for (let j = -1; j <= 1; j++) {
      const length = size * (j === 0 ? 1 : roll(0.64, 0.89));
      const turn = direction + 0.406 * j;
      const along = tangent.clone().multiplyScalar(Math.cos(turn)).addScaledVector(across, Math.sin(turn));
      const side = along.clone().cross(n).normalize();
      const p = foot.clone();
      const tone = roll(0.912, 1.071);
      const visibleAtDistance = j === 0 && outer;
      function needle(q, width, edge) {
        const lift =
          (extended ? 0.367 : 0.295) * q + 0.229 * q * (1 - q) + width * (edge === 0 ? 0.198 : -0.143);
        p.copy(foot)
          .addScaledVector(along, q * length)
          .addScaledVector(side, edge * width * length)
          .addScaledVector(n, lift * length);
        const norm = n
          .clone()
          .addScaledVector(side, edge * 0.229)
          .addScaledVector(along, 0.14 * q)
          .normalize();
        const bright = tone * (0.748 + 0.348 * q + (edge === 0 ? 0.068 : 0.021 * edge));
        return put(p, norm, bright, 0.29 + 0.41 * t + 0.29 * q, visibleAtDistance ? 4 : 2);
      }
      const root = needle(0, 0, 0);
      const left = needle(0.45, 0.197, -1),
        fold = needle(0.5, 0.196, 0),
        right = needle(0.45, 0.197, 1);
      const a = needle(0.8, 0.143, -1),
        b = needle(0.8, 0.143, 1),
        tip = needle(1, 0, 0);
      s.quad(root, right, fold, left);
      s.quad(fold, right, b, tip);
      s.quad(fold, tip, a, left);
      // Flatten each needle into a diamond in the middle distance.
      (visibleAtDistance ? far : extraTips).push(root, right, tip, root, tip, left);
    }
  }
  for (const layer of layers) {
    const { count, radius, leader } = layer;
    const rows = [
      [leader ? 0.19 : 0.28, 0.58],
      [0.55, 0.789],
      [0.723, 0.963],
    ];
    for (let i = 0; i < count; i++) {
      for (const [lo, hi] of rows)
        for (let j = -2; j <= 2; j++) {
          const u = i + (j + r(-0.64, 0.64)) * 0.175;
          spray(layer, i, u, r(lo, hi), r, leader || lo > 0.5);
        }
      // Short shoots at the peak and an extra pair on large, hanging tips.
      if (!leader && radius < 0.71) continue;
      for (let j = -1; j <= (leader ? 1 : 0); j++) {
        const u = i + (leader ? 0.29 : 0.134) * j + accents(-0.048, 0.048);
        const t = leader ? accents(0.135, 0.31) : accents(0.671, 0.905);
        spray(layer, i, u, t, accents, leader, !leader);
      }
    }
  }
  // All three levels reference the same vertices. The middle distance
  // extends the distant draw range with just the secondary sprays.
  const full = s.index.length;
  s.index = s.index.concat(far, extraTips);
  const g = s.geometry(false, normals);
  g.setDrawRange(0, body); // The light maps see just the volume.
  g.userData.limbs = [full, far.length];
  return g;
}

function needles(pal, detail) {
  const paint = pal.paint(
    `
    void main(){
      vec3 n=normalize(N);
      vec3 eye=vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z);
      vec3 key=normalize(vec3(sun.x,1.,sun.y));
      vec3 soft=normalize(n+vec3(0.,.35+.26*U.y,0.));
      float open=sunlight(soft), sh=shelter();
      float sky=clamp(.15+.41*soft.y+.52*U.y,0.,1.);
      float lit=clamp(.41+.59*dot(soft,key),0.,1.);
      vec2 p=P.xz+vec2(.72,-.4)*P.y;
      vec4 f=noise4(p*.052),g=noise4(p*.196);
      float wash=dot(f,vec4(.027,.098,.095,.061))+dot(g,vec4(.038,.09,.078,.048));
      float value=-.02+.432*sky+.223*U.x+.51*lit*(.41+.59*open)*exposure-.31*sh+wash;
      vec3 color=mix(vec3(.047,.177,.106),vec3(.36,.668,.296),clamp(value,0.,1.));
      color+=vec3(.217,.124,.023)*smoothstep(.49,1.06,value)*U.y;
      color+=vec3(.043,.044,.016)*smoothstep(.82,.986,U.x)*sky;
      float rim=1.-smoothstep(.04,.74,dot(eye,n));
      color+=vec3(.042,.059,.049)*rim*smoothstep(-.3,.5,n.y);
      gl_FragColor=vec4(color*C,.36);
    }
  `,
    { detail },
    `
    #ifdef USE_INSTANCING
      C=pigment.rrr*instanceColor;
      if(U.y>3.5){
        U.y-=4.;
      }else if(U.y>1.5){
        float close=1.-detail;
        P-=mat3(instanceMatrix)*normal*(.21*close*close*close);
        U.y-=2.;
      }
    #endif
  `,
  );
  paint.vertexShader = 'uniform float detail;\n' + paint.vertexShader;
  paint.side = FrontSide;
  return paint;
}

export function firs(model, pal, land, positions) {
  const detail = { value: 0 };
  const forms = [fir(2783, 0), fir(9281, 1), fir(3854, 2)];
  const bark = hardwood([{ center: vec(0.04, 4.81, 0) }], 0, 42853)[0].wood;
  const wood = new Scatter(model, barkPaint(pal), 'Firs • russet bark');
  const limbs = new Scatter(model, needles(pal, detail), 'Firs • layered sprays');
  for (const { x, y, z, w, h, a, kind } of positions) {
    const d = 0.54 * w;
    const dx = (land.ground(x + d, z) - land.ground(x - d, z)) / (2 * d);
    const dz = (land.ground(x, z + d) - land.ground(x, z - d)) / (2 * d);
    const hue = noise(x * 0.14 + 7.8, z * 0.17);
    const light = 0.887 + 0.187 * noise(x * 0.54, z * 0.61);
    const color = blend([0.803, 0.924, 1.156], [1.19, 1.02, 0.813], hue).map((v) => v * light);
    limbs.put(forms[kind % forms.length], x, y, z, w, h, w, a, color);
    wood.put(bark, x, y, z, 0.72 * w, h, 0.72 * w, a, [dx, dz, 0.12 * w]);
  }
  const crowns = limbs.build();
  for (const crown of crowns) brightness(crown.geometry);
  const cull = visibleInstances([...wood.build(), ...crowns]);
  let previous;
  return {
    cull,
    update(zoom) {
      if (zoom === previous) return;
      previous = zoom;
      detail.value = smooth(13.25, 6.25, zoom);
      for (const g of forms) {
        const [full, far] = g.userData.limbs;
        if (zoom <= 9.75) g.setDrawRange(0, full);
        else g.setDrawRange(full, zoom >= 11.65 ? far : g.index.count - full);
      }
      const count = bark.userData.near;
      if (zoom >= 13.25) bark.setDrawRange(count, bark.index.count - count);
      else bark.setDrawRange(0, count);
    },
  };
}
