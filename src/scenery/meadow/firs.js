import { knots } from '../../rendering/knots.js';
import { BufferAttribute, FrontSide } from '../../../vendor/three.module.js';
import { crownSpan, drawDetail, foliage, ringFaces, tintCanopy } from '../grove.js';
import { Scatter, TAU, blend, mix, noise, random, smooth, tint, vec, visibleInstances } from '../../rendering/meshes.js';
import { barkPaint, hardwood, trunkSlope } from '../bark.js';

// Vary reach and droop along the outer ring of each whorl.
function whorl(r, y, radius, count, lean, leader) {
  const turn = r(0, TAU),
    curl = r(0.29),
    off = r(0.07);
  const reach = Array.from({ length: count }, () => r(0.89, 1.11));
  const droop = Array.from({ length: count }, () => r(0.33, 0.57));
  const rise = leader ? 1.11 : 0.94;
  function point(p, u, t, under = 0) {
    const rib = 0.5 + 0.5 * Math.cos(TAU * u),
      a = turn + (TAU * u) / count;
    const i = Math.floor(u),
      f = smooth(0.07, 0.93, u - i);
    const j = (i + count) % count, k = (j + 1) % count;
    const ridge = Math.sin(Math.PI * t * 0.5);
    const w = radius * ridge * (0.81 + 0.19 * rib) * mix(reach[j], reach[k], f);
    const bearing = a + curl * t + 0.066 * Math.sin(3 * a + t);
    const stroke = 0.122 * Math.sin(2 * a + turn) + 0.084 * Math.sin(3 * a - 1.25 * t);
    const lip = 0.23 + rib * mix(droop[j], droop[k], f);
    const crest = leader ? 0.086 * smooth(0.51, 0, t) : 0;
    const lift = crest + 0.88 * (1 - t * t) - t * t * (1.56 - 1.21 * t) * lip + Math.min(1, 2 * t) * stroke;
    const v = y + rise * (lift - under);
    return p.set(lean * v + off + w * Math.cos(bearing), v, 0.047 * Math.sin(v * 1.37) + w * Math.sin(bearing));
  }
  const radial = vec(), tangential = vec(), scratch = vec();
  function normal(u, t) {
    point(radial, u, t + 0.01).sub(point(scratch, u, t - 0.01));
    point(tangential, u + 0.007, t).sub(point(scratch, u - 0.007, t));
    const n = tangential.cross(radial).normalize();
    const angle = turn + (TAU * u) / count + curl * t;
    const broad = scratch.set(Math.cos(angle) * t, 1.23 - t * t, Math.sin(angle) * t).normalize();
    return n.lerp(broad, leader ? 0.47 : 0.43).normalize();
  }
  return { point, normal, count, radius, leader };
}

const profile = knots` .29 0, .48 0, .68 0, .82 0, .941 0, 1 0, .96 .21, .47 .7 `;

function fir(seed, form) {
  const r = random(seed), layers = [], lean = r(0.036);
  let rings = 0, sprays = 0, outer = 0;
  for (const [j, width] of [0.98, 1, 0.87, 0.735, 0.574, 0.39].entries()) {
    const h = 1.84 + j * 0.691 + r(0.07);
    const taper = 1 + (0.11 * (1 - form) * (j - 1)) / 4;
    const radius = (1.36 - 0.125 * form) * width * taper * r(0.932, 1.073);
    const count = 7 - Math.floor(0.64 * j) + (form % 2), leader = j === 5;
    layers.push(whorl(r, h, radius, count, lean, leader));
    rings += count * 5;
    sprays += count * (leader ? 18 : radius < 0.71 ? 15 : 17);
    outer += count * (leader ? 18 : 10);
  }
  // Per ring sample, 16 full and 8 distant triangles. A spray
  // contributes 18 full triangles, with two for its outer diamond.
  const blades = foliage(8 * rings + 2 * layers.length + 21 * sprays);
  const index = new Uint16Array(72 * (rings + sprays));
  const body = 48 * rings, full = body + 54 * sprays, silhouette = 24 * rings + 6 * outer;
  const writer = (i) => (a, b, c) => {
    index[i++] = a;
    index[i++] = b;
    index[i++] = c;
  };
  const triangle = writer(0), far = writer(full), extra = writer(full + silhouette);
  function quad(a, b, c, d) {
    triangle(a, b, d);
    triangle(b, c, d);
  }
  // The height coordinate also identifies which sprays need tucking
  // when the camera pulls back. Centre blades stay on the silhouette.
  function put(p, n, light, mark, spray = 0) {
    return blades.put(p, n, light, mark, p.y / 6.25 + spray);
  }
  const p = vec(), norm = vec();
  for (const { count, point, normal } of layers) {
    const n = count * 5;
    const pole = put(point(p, 0, 0), norm.set(0, 1, 0), 1, 0.58);
    // Rounded shoulders turn down into a narrow hem and a dark underside.
    for (const [t, under] of profile) {
      for (let i = 0; i < n; i++) {
        const u = i / 5;
        point(p, u, t, under);
        const face = normal(u, t);
        if (under) face.set(face.x, -0.44 - under, face.z).normalize();
        const light = 0.94 + 0.113 * noise(p.x * 2.96, p.z * 2.96 + p.y);
        put(p, face, light, under ? 0.18 : 0.24 + 0.61 * t + 0.11 * Math.cos(TAU * u));
      }
    }
    const base = point(p, 0, 0);
    base.y -= 1.17;
    const bottom = put(base, norm.set(0, -1, 0), 0.74, 0.01);
    function connect(rows, out) {
      ringFaces(n, rows.length, (i, j) => {
        const row = rows[j];
        return row < 0 ? pole : row === profile.length ? bottom : pole + 1 + row * n + i;
      }, out);
    }
    connect([-1, 0, 1, 2, 3, 4, 5, 6, 7, 8], triangle);
    connect([-1, 1, 3, 5, 6, 8], far);
  }
  const accents = random(seed + 302);
  const foot = vec(), tangent = vec(), across = vec(), along = vec(), side = vec();
  // Extend the lower sprays over the rolled rim.
  function spray({ point, normal, radius, leader }, i, u, t, roll, outer, extended = false) {
    const n = normal(u, t);
    point(foot, u, t).addScaledVector(n, -0.017);
    point(tangent, u, t + 0.05).sub(point(p, u, t - 0.05)).normalize();
    across.copy(tangent).cross(n).normalize();
    const direction = (u - i) * 1.1 + roll(0.24);
    const size =
      roll(extended ? 0.311 : 0.23, 0.366) * (0.44 + 0.5 * radius) * (leader && t < 0.32 ? 0.73 : 1);
    for (let j = -1; j <= 1; j++) {
      const length = size * (j === 0 ? 1 : roll(0.64, 0.89));
      const turn = direction + 0.406 * j;
      along.copy(tangent).multiplyScalar(Math.cos(turn)).addScaledVector(across, Math.sin(turn));
      side.copy(along).cross(n).normalize();
      const tone = roll(0.912, 1.071);
      const visibleAtDistance = j === 0 && outer;
      function needle(q, width, edge) {
        const lift =
          (extended ? 0.367 : 0.295) * q + 0.229 * q * (1 - q) + width * (edge === 0 ? 0.198 : -0.143);
        p.copy(foot)
          .addScaledVector(along, q * length)
          .addScaledVector(side, edge * width * length)
          .addScaledVector(n, lift * length);
        norm.copy(n)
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
      quad(root, right, fold, left);
      quad(fold, right, b, tip);
      quad(fold, tip, a, left);
      // Flatten each needle into a diamond in the middle distance.
      const draw = visibleAtDistance ? far : extra;
      draw(root, right, tip);
      draw(root, tip, left);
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
          const u = i + (j + r(0.64)) * 0.175;
          spray(layer, i, u, r(lo, hi), r, leader || lo > 0.5);
        }
      // Short shoots at the peak and an extra pair on large, hanging tips.
      if (!leader && radius < 0.71) continue;
      for (let j = -1; j <= (leader ? 1 : 0); j++) {
        const u = i + (leader ? 0.29 : 0.134) * j + accents(0.048);
        const t = leader ? accents(0.135, 0.31) : accents(0.671, 0.905);
        spray(layer, i, u, t, accents, leader, !leader);
      }
    }
  }
  const g = blades.finish();
  g.setIndex(new BufferAttribute(index, 1));
  g.setDrawRange(0, body); // The light maps see just the volume.
  g.userData.limbs = [full, silhouette];
  return g;
}

function needles(pal, detail) {
  return pal.paint(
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
      frag=vec4(color*C,.36);
    }
  `,
    { detail },
    `
    #ifdef USE_INSTANCING
      C=brightness()*instanceColor;
      if(U.y>3.5){
        U.y-=4.;
      }else if(U.y>1.5){
        float close=1.-detail;
        P-=mat3(instanceMatrix)*normal*(.21*close*close*close);
        U.y-=2.;
      }
    #endif
  `,
    'uniform float detail;\n',
    { side: FrontSide },
  );
}

// Build the three evergreen silhouettes while terrain heights arrive.
export function firShapes() {
  const forms = [2783, 9281, 3854].map(fir);
  const bark = hardwood([{ center: vec(0.04, 4.81, 0) }], 0, 42853, 1)[0].wood;
  return { forms, bark };
}

export function firs(model, pal, land, positions, { forms, bark }) {
  const detail = { value: 0 };
  const wood = new Scatter(model, barkPaint(pal), 'Firs • russet bark');
  const limbs = new Scatter(model, needles(pal, detail), 'Firs • layered sprays');
  for (const { x, y, z, w, h, a, kind } of positions) {
    const hue = noise(x * 0.14 + 7.8, z * 0.17);
    const light = 0.887 + 0.187 * noise(x * 0.54, z * 0.61);
    const color = tint(blend([0.803, 0.924, 1.156], [1.19, 1.02, 0.813], hue), light);
    limbs.put(forms[kind % forms.length], x, y, z, w, h, w, a, color);
    wood.put(bark, x, y, z, 0.72 * w, h, 0.72 * w, a, trunkSlope(land, x, z, w, true));
  }
  const crowns = limbs.build();
  tintCanopy(crowns, true);
  for (const crown of crowns) crownSpan(crown);
  const cull = visibleInstances([...wood.build(), ...crowns]);
  // Bind only the finished meshes. A closure inlined into groves()
  // also retained the tree placement grid for the life of the game.
  return { cull, update: drawFirs.bind(null, detail, forms, bark) };
}

function drawFirs(detail, forms, bark, zoom) {
  detail.value = smooth(13.25, 6.25, zoom);
  for (const g of forms) {
    const [full, far] = g.userData.limbs;
    if (zoom <= 9.75) g.setDrawRange(0, full);
    else g.setDrawRange(full, zoom >= 11.65 ? far : g.index.count - full);
  }
  drawDetail(bark, zoom);
}
