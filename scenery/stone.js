import {
  TAU,
  Shape,
  Scatter,
  brightness,
  visibleInstances,
  tint,
  rgb,
  blend,
  random,
  smooth,
  cylinder,
  vec,
} from './core.js';

// Intersect a set of hand-positioned cutting planes. Each surviving patch is
// one authored face with a consistent normal, even across its fan triangles.
export function carve(seed, block = false, small = false, distant = false) {
  const r = random(seed),
    planes = [];
  function plane(x, y, z, d, tone = 1) {
    const n = vec(x, y, z);
    planes.push({ d: d / n.length(), n: n.normalize(), tone });
  }
  const leanX = r(-0.15, 0.15),
    leanZ = r(-0.14, 0.14);
  const slope = block ? 0.043 : small ? 0.225 : r(0.21, 0.38);
  plane(leanX * 0.56, 1, leanZ * 0.66, 1, 1.045);
  plane(0, -1, 0, 0.28, 0.74);
  for (const [x, z] of [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ]) {
    const lean = x * leanX + z * leanZ,
      tilt = slope + lean + r(-0.06, 0.055);
    const w = r(0.9, 1.035);
    // Main battered side, lower foot, second shallow plane and lit arris.
    plane(x, tilt, z, w, r(0.945, 1.02));
    plane(x, -0.53, z, w + 0.02, 0.85);
    const lip = block ? r(0.035, 0.12) : r(0.086, 0.228);
    plane(x, tilt + lip * 2.85, z, w + lip * 1.99, r(0.988, 1.042));
    plane(x, tilt + 0.97, z, w + 0.97 - lip - 0.071, 1.03);
    if (!small) plane(x * 0.96 + z * 0.18, tilt - 0.038, z * 0.96 - x * 0.18, w + 0.029, r(0.91, 1.036));
    // Unequal clipped corners and slanting chips break up the square footprint.
    const u = x + z,
      v = z - x;
    const c = block ? r(1.36, 1.71) : r(1.28, 1.77);
    const t = tilt + leanX * z - leanZ * x + slope + r(-0.17, 0.16);
    plane(u, t, v, c, r(0.91, 1.06));
    plane(u, t + 0.81, v, c + r(0.42, 0.83), r(0.95, 1.07));
    if (!small) plane(u + 0.23 * v, t + 0.6, v - 0.23 * u, c + r(0.435, 0.78), r(0.9, 1.065));
  }
  const rotation = r(0, TAU),
    shift = r(-0.17, 0.17),
    seam = small || r() < 0.39 ? 2 : 0;
  // A prop needs only one finish. Share it across repeated instances.
  let sharp, round;
  return {
    get geometry() {
      return (sharp ??= chipped(planes, block, rotation, shift, seam, distant));
    },
    get rounded() {
      return (round ??= weathered(planes, block ? 0.037 : 0.046, rotation, shift + seam, distant));
    },
  };
}

// Nearby and distant indices share positions, tones and normals. Keep
// the full cut while baking shadows and inspecting a stone up close.
function finishCut(s, far, normals) {
  const g = s.geometry(false, normals);
  if (far) {
    g.userData.near = s.index.length;
    g.setIndex(s.index.concat(far));
    g.setDrawRange(0, s.index.length);
  }
  return g;
}
function stoneView(renderer, scene, camera, g) {
  const near = g.userData.near;
  if (!scene.overrideMaterial && camera.top >= 12) g.setDrawRange(near, g.index.count - near);
  else g.setDrawRange(0, near);
}

function chipped(planes, block, rotation, shift, seam, distant) {
  const far = distant ? [] : null;
  const cr = Math.cos(rotation),
    sr = Math.sin(rotation),
    s = new Shape();
  for (const face of planes) {
    const { tone } = face;
    const points = facet(face, planes);
    if (points.length < 3) continue;
    // A shallow bevel along each seam picks up a narrow painted highlight.
    const center = points.reduce((v, p) => v.add(p), vec(0, 0, 0)).divideScalar(points.length);
    const start = s.p.length / 3;
    for (const p of points) {
      const reach = p.distanceTo(center);
      const q = p.clone().lerp(center, Math.min(0.34, 0.035 / Math.max(0.04, reach)));
      for (const [pt, edge] of [
        [p, 1.025],
        [q, 1],
      ]) {
        const value = tone * (0.78 + 0.22 * pt.y) * edge;
        s.point(
          pt.x,
          pt.y,
          pt.z,
          [value, value, value],
          pt.x * cr + pt.z * sr + shift + seam,
          pt.z * cr - pt.x * sr,
        );
      }
    }
    for (let i = 0; i < points.length; i++) {
      const k = start + 2 * i,
        j = start + 2 * ((i + 1) % points.length);
      s.quad(k, j, j + 1, k + 1);
      if (i > 0 && i < points.length - 1) {
        s.tri(start + 1, k + 1, j + 1);
        far?.push(start, k, j);
      }
    }
  }
  const g = finishCut(s, far);
  const nn = g.attributes.normal,
    p = g.attributes.position;
  // A touch of roundness on the lower faces keeps the cut planes readable.
  const mass = vec(),
    n = vec();
  for (let i = 0; i < p.count; i++) {
    mass.set(p.getX(i), p.getY(i) - 0.37, p.getZ(i)).normalize();
    n.fromBufferAttribute(nn, i)
      .lerp(mass, block ? 0.088 : 0.171)
      .normalize();
    nn.setXYZ(i, n.x, n.y, n.z);
  }
  return g;
}

function facet(face, planes) {
  const { n, d } = face;
  const a = vec(0, Math.abs(n.y) < 0.9 ? 1 : 0, Math.abs(n.y) < 0.9 ? 0 : 1)
    .cross(n)
    .normalize();
  const b = n.clone().cross(a);
  let points = [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ].map(([u, v]) =>
    n
      .clone()
      .multiplyScalar(d)
      .addScaledVector(a, 3 * u)
      .addScaledVector(b, 3 * v),
  );
  let trimmed = [];
  for (const other of planes) {
    if (face === other) continue;
    let p = points[0], count = 0;
    let dp = p.dot(other.n) - other.d;
    for (let i = 1; i <= points.length; i++) {
      const q = points[i === points.length ? 0 : i];
      const dq = q.dot(other.n) - other.d;
      if (dp <= 0) trimmed[count++] = p;
      if (dp <= 0 !== dq <= 0) trimmed[count++] = p.clone().lerp(q, dp / (dp - dq));
      p = q;
      dp = dq;
    }
    trimmed.length = count;
    const old = points;
    points = trimmed;
    trimmed = old;
    if (!points.length) break;
  }
  return points;
}

// Round the edges of a convex cut without smoothing away any of the broad
// facets. Inset the intersecting planes and sweep a radius around each edge.
// Shared corner rings close the gaps where three or more cuts meet.
function weathered(planes, radius, bearing, shift, distant) {
  const far = distant ? [] : null;
  const hull = planes.map(({ n, d, tone }) => ({ n, d: d - radius, tone }));
  const s = new Shape(),
    normals = [];
  const corners = new Map(),
    edges = new Map();
  const p = vec(),
    normal = vec(),
    mass = vec(),
    cr = Math.cos(bearing),
    sr = Math.sin(bearing);
  const vertex = (corner, n, tone, boundary) => {
    p.copy(corner.p).addScaledVector(n, radius);
    const fade = (0.78 + 0.22 * p.y) * tone;
    const k = s.point(p.x, p.y, p.z, [fade, fade, fade], p.x * cr + p.z * sr + shift, p.z * cr - p.x * sr);
    normal
      .copy(n)
      .lerp(mass.set(p.x, p.y - 0.36, p.z).normalize(), 0.156)
      .normalize();
    normals.push(normal.x, normal.y, normal.z);
    if (boundary !== undefined) corner.arc.push({ n, k, tone, boundary });
    return k;
  };
  for (const face of hull) {
    const polygon = facet(face, hull);
    if (polygon.length < 3) continue;
    const cornersOnFace = polygon.map((p) => {
      const key = Math.round(p.x * 1e6) + '/' + Math.round(p.y * 1e6) + '/' + Math.round(p.z * 1e6);
      if (!corners.has(key)) corners.set(key, { p, id: corners.size, arc: [] });
      return corners.get(key);
    });
    const idx = cornersOnFace.map((c) => vertex(c, face.n, face.tone, true));
    for (let i = 0; i < idx.length; i++) {
      if (i > 0 && i < idx.length - 1) {
        s.tri(idx[0], idx[i], idx[i + 1]);
        far?.push(idx[0], idx[i], idx[i + 1]);
      }
      const a = cornersOnFace[i],
        b = cornersOnFace[(i + 1) % idx.length];
      if (a === b) continue;
      // Adjacent convex faces traverse the same edge in opposite
      // directions. Only the three interior slices need new vertices.
      const key = Math.min(a.id, b.id) * 1024 + Math.max(a.id, b.id);
      const other = edges.get(key);
      let left = idx[i],
        right = idx[(i + 1) % idx.length];
      if (!other) {
        edges.set(key, { n: face.n, tone: face.tone, left: right, right: left });
        continue;
      }
      far?.push(left, other.left, right, right, other.left, other.right);
      for (let j = 1; j < 4; j++) {
        const t = j / 4,
          n = face.n.clone().lerp(other.n, t).normalize();
        const c = (face.tone * (1 - t) + other.tone * t) * (1 + 0.024 * Math.sin(Math.PI * t));
        const nextLeft = vertex(a, n, c, false),
          nextRight = vertex(b, n, c, false);
        s.quad(left, right, nextRight, nextLeft);
        left = nextLeft;
        right = nextRight;
      }
      s.quad(left, right, other.right, other.left);
    }
  }
  for (const corner of corners.values()) {
    const { arc } = corner;
    if (arc.length < 3) continue;
    const axis = arc.reduce((v, row) => v.add(row.n), vec(0, 0, 0)).normalize();
    const u = vec(0, Math.abs(axis.y) > 0.9 ? 0 : 1, Math.abs(axis.y) > 0.9 ? 1 : 0)
      .cross(axis)
      .normalize();
    const v = axis.clone().cross(u);
    for (const row of arc) row.angle = Math.atan2(row.n.dot(v), row.n.dot(u));
    arc.sort((a, b) => a.angle - b.angle);
    const k = vertex(corner, axis, arc.reduce((sum, a) => sum + a.tone, 0) / arc.length);
    for (let i = 0; i < arc.length; i++) s.tri(k, arc[i].k, arc[(i + 1) % arc.length].k);
    if (far) {
      const ring = arc.filter((r) => r.boundary);
      for (let j = 2; j < ring.length; j++) far.push(ring[0].k, ring[j - 1].k, ring[j].k);
    }
  }
  return finishCut(s, far, normals);
}

const veins = `
float cut(vec2 p,vec2 a,vec2 b,float w){
  vec2 ab=b-a;
  float t=clamp(dot(p-a,ab)/dot(ab,ab),0.,1.);
  float d=length(p-a-ab*t);
  return 1.-smoothstep(.002,w*(1.-.48*t)+.003,d);
}
float fracture(vec2 p){
  float a=cut(p,vec2(-.58,.44),vec2(-.26,.19),.019);
  a=max(a,cut(p,vec2(-.26,.19),vec2(-.23,.053),.017));
  a=max(a,cut(p,vec2(-.23,.053),vec2(.04,-.04),.016));
  a=max(a,cut(p,vec2(.04,-.04),vec2(.12,-.23),.013));
  a=max(a,cut(p,vec2(.12,-.23),vec2(.273,-.251),.01));
  a=max(a,cut(p,vec2(-.23,.053),vec2(-.303,-.114),.014));
  return max(a,cut(p,vec2(-.303,-.114),vec2(-.495,-.15),.009));
}
`;
export const graniteTone = (t) => blend(rgb(0x766f79), rgb(0xb7a7a2), t);
const granitePaint =
  veins +
  `vec3 graniteColor(){
  vec3 n=normalize(N);
  vec2 p=P.xz+vec2(.32,-.66)*P.y;
  vec4 f=noise4(p*.092),g=noise4(p*.017);
  float mottled=.038*f.g+.055*f.b+.061*g.b+.064*g.a;
  float chip=smoothstep(.14,.18,g.g+.16*f.b)-.19;
  vec3 color=C*(1.+mottled+chip*.056);
  if(n.y>.53) {
    vec2 u=U+vec2(f.b,g.g)*.095;
    float intensity=smoothstep(.53,.875,n.y)*(1.-smoothstep(.008,.071,fwidth(U.x)));
    if(intensity>0.)color*=1.+intensity*(fracture(u+.014)*.121-fracture(u)*.205);
  }
  float top=smoothstep(.37,.96,n.y);
  float warm=smoothstep(-.81,.66,dot(n,vec3(.92,0.,-.67)));
  vec3 light=mix(vec3(.77,.801,.921),vec3(1.096,1.01,.945),warm);
  light=mix(light,vec3(1.149,1.103,1.074),top);
  vec3 lit=shade(color,n,.25);
  color=mix(lit,color*light,.61);
  return color;
}`;
const stone =
  granitePaint +
  `
void main(){
  vec3 color=graniteColor();
  if(P.z>24.7)color*=mix(.72,1.,smoothstep(-.18,.12,P.y));
  gl_FragColor=vec4(color,1.);
}`;

export function masonry(group, pal) {
  const family = (length, small) =>
    Array.from({ length }, (_, i) => carve(1781 + i * 3157, i >= 10, small, true));
  const assets = family(14, false),
    chips = family(10, true);
  const stones = new Scatter(
    group,
    pal.paint(stone, {}, 'C=pigment.rrr*instanceColor;'),
    'Stone • split granite',
  );
  function put(r, x, y, z, rx, h, rz, a, c, block = false) {
    const shapes = !block && rx < 0.45 ? chips : assets;
    const shape = shapes[Math.floor(block ? r(10, 14) : r(0, 10))];
    const stretch = z > 24 ? Math.floor(x / 21) : '';
    stones.put(shape.geometry, x, y, z, rx, h, rz, a, c, stretch);
  }
  return {
    put,
    finish() {
      const meshes = stones.build();
      for (const m of meshes) {
        brightness(m.geometry);
        m.onBeforeRender = stoneView;
      }
      return visibleInstances(meshes);
    },
  };
}

export function trail(group, pal, land, stone, o) {
  const r = random(o.seed),
    s = new Shape();
  const bark = rgb(0x865333);
  let prev;
  // End the split rails at the retaining wall. The lower end of the
  // trail opens across the full width of the carriage meadow.
  for (let i = 3; i < 29; i++) {
    const x = -25.46 - i * 1.32,
      z = land.trailZ(x) - 0.94 * o.width - 0.96 * smooth(-30, -25, x),
      y = land.ground(x, z);
    const p = vec(x, y, z);
    cylinder(s, p.clone().add(vec(0, -0.13, 0)), p.clone().add(vec(0.042, 0.77, 0.02)), 0.11, 0.09, bark);
    if (prev)
      for (const dy of [0.22, 0.56]) {
        cylinder(
          s,
          p.clone().add(vec(0, dy, 0.05)),
          prev.clone().add(vec(0, dy, 0.05)),
          0.073,
          0.066,
          tint(bark, 0.83),
          6,
        );
      }
    prev = p;
  }
  r(); // Keep the cuts of the remaining stones after removing the end post.
  for (let i = 0; i < 37; i++) {
    const x = -27 - i * 1.03;
    const z = land.trailZ(x);
    for (const side of [-1, 1]) {
      const pz = z + side * (r(1.47, 2.1) + 0.82 * (o.width - 1));
      const top = land.ground(x, pz);
      if (i < 3 || (side > 0 && i < 9)) continue;
      const height = (0.55 + land.ramp(x) * 0.47) * r(0.7, 1.24);
      stone.put(
        r,
        x,
        top - height * 0.66,
        pz,
        r(0.68, 1.18),
        height,
        r(0.54, 0.91),
        r(-0.3, 0.3),
        rgb(0x786568),
        true,
      );
      // Keep the stepping stones in place when removing
      // the ten random draws that planted a tuft on each retaining block.
      for (let j = 0; j < 10; j++) r();
    }
    if (i > 2 && r() > 0.2) {
      const pz = z + r(-0.19, 0.19);
      stone.put(
        r,
        x,
        land.ground(x, pz) - 0.273,
        pz,
        r(0.35, 0.53),
        0.29,
        r(0.44, 0.8) * 1.22,
        r(-0.26, 0.26),
        rgb(0xc39863),
        true,
      );
    }
    // Skip the former 13 pebbles (position, size, rotation and cut)
    // so the next row keeps its original paving and retaining blocks.
    for (let j = 0; j < 13 * 5; j++) r();
  }
  s.add(group, pal.solid, 'Hill trail • split-rail fence');
}
