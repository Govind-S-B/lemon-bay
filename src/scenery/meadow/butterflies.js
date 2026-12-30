import { knots } from '../../rendering/knots.js';
import * as T from '../../../vendor/three.module.js';
import { Shape, TAU, blend, cylinder, mix, rgb, smooth, tint, vec } from '../../rendering/meshes.js';
import { flowerWind } from './flower-wind.js';

function loop(points) {
  return new T.CatmullRomCurve3([points.at(-1), ...points, points[0], points[1]]);
}

// Dimensions in thousandths of a tile. Each forewing overlaps a shorter,
// scalloped hindwing. Both pairs flex behind the leading edge.
const fore = knots`
  6 -21, 61 -79, 132 -117, 180 -128, 199 -106,
  190 -63, 157 -9, 94 15, 8 6
`;
const hind = knots`6 -7, 81 -31, 137 -12, 147 33, 119 86, 85 101, 44 83, 9 37`;
const ink = rgb(0x462d39),
  pearl = rgb(0xfff5cc),
  bronze = tint(pearl, 0.43);
const rim = [ink, bronze, pearl, bronze];

function wing(s, side, back, species) {
  const points = (back ? hind : fore).map(([x, z]) => vec(x, 0, z));
  const curve = loop(points);
  const n = points.length * 4;
  // Veins and pigment extend from the wing root out to a pearled border.
  const cx = back ? 31 : 27,
    cz = back ? 13 : -12;
  const radii = [0, 0.43, 0.67, 0.803, 0.845, 0.918, 0.976, 1];
  for (let i = 0; i < n; i++) {
    const { x, z } = curve.getPoint((1 + i / 4) / (points.length + 2));
    const margin = smooth(42, 138, x);
    for (let j = 0; j < radii.length; j++) {
      const f = radii[j];
      const scallop = back ? 1 + 0.024 * Math.sin((7 * TAU * i) / n) * f * f : 1;
      const radius = f * scallop;
      const vein = i % 4 === 0 ? 0.93 - 0.18 * f : 1;
      const border = smooth(0.706, 0.83, f) * (0.45 + 0.55 * margin);
      for (const { pigments, colors } of species) {
        const pigment = pigments[back ? 1 : 0];
        const tone = tint(pigment, (0.69 + 0.52 * f) * vein);
        const line = j === 5 ? rim[i % 4] : j === 7 ? tint(pigment, 0.91) : ink;
        colors.push(...blend(tone, line, border));
      }
      const y = (back ? -4 : 3) + 7 * (1 - f * f) + 0.062 * x * f;
      const k = s.point(
        side * mix(cx, x, radius) * 0.001,
        y * 0.001,
        mix(cz, z, radius) * 0.001,
        ink,
        side,
        back ? 1 : 0,
      );
      if (j) {
        const a = k + (i === n - 1 ? 1 - n : 1) * radii.length;
        if (j > 1) s.quad(k - 1, k, a, a - 1);
        else s.tri(k - 1, k, a);
      }
    }
  }
}

function specimens() {
  const s = new Shape();
  const p = (x, y, z) => vec(0.001 * x, 0.001 * y, 0.001 * z);
  const node = (x, y, z, dx, dy, dz, r, t) =>
    cylinder(s, p(x, y, z), p(dx, dy, dz), 0.001 * r, 0.001 * t, ink, 6);
  node(0, 0, 93, 0, 1, 18, 4, 15);
  node(0, 1, 18, 0, 3, -32, 15, 18);
  node(0, 3, -32, 0, 3, -56, 16, 8);
  for (const side of [-1, 1]) {
    node(side * 5, 6, -44, side * 24, 31, -96, 2.4, 1.7);
    node(side * 24, 31, -96, side * 33, 34, -106, 2.1, 3.2);
    for (const z of [-24, 0, 21]) {
      node(side * 8, -4, z, side * 34, -12, z * 1.83, 2.7, 2.3);
      node(side * 34, -12, z * 1.83, side * 40, -38, z * 2.08, 2.3, 1.6);
    }
  }
  // All three species share the same veins, wingbeat and silhouette.
  const species = [
    [0xff8f28, 0xffbe47],
    [0xfffbd7, 0xffdf70],
    [0x5dc7ff, 0x617ae8],
  ].map((pair) => ({ pigments: pair.map(rgb), colors: s.c.slice() }));
  s.uv = new Array((s.p.length / 3) * 2).fill(0);
  for (const side of [-1, 1]) for (const back of [true, false]) wing(s, side, back, species);
  s.c = species[0].colors;
  const base = s.geometry();
  base.boundingSphere = new T.Sphere(vec(0, 0, 0), 0.267);
  return species.map(({ colors }, i) => {
    if (!i) return base;
    const g = new T.BufferGeometry();
    g.setIndex(base.index);
    g.attributes = { ...base.attributes, color: new T.Float32BufferAttribute(colors, 3) };
    g.boundingSphere = base.boundingSphere;
    return g;
  });
}

function butterfly(pal, geometry) {
  const material = pal.paint(
    `
    void main(){
      float sky=sunlight(vec3(0.,1.,0.));
      float facing=abs(dot(normalize(N),normalize(vec3(sun.x,1.,sun.y))));
      vec3 lit=C*(vec3(.68,.68,.73)+vec3(.41,.39,.31)*sky*(.52+.48*facing));
      frag=vec4(lit,.46);
    }`,
    { beat: { value: new T.Vector2() } },
    `
      if(U.x!=0.){
        float angle=U.x*(beat.x+beat.y*(abs(position.x)*3.+.42*U.y));
        mat2 bend=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
        vec3 pt=position,dir=normal;
        pt.xy=bend*pt.xy;
        dir.xy=bend*dir.xy;
        P=(modelMatrix*vec4(pt,1.)).xyz;
        N=normalize(mat3(modelMatrix)*dir);
      }
      P+=nod(modelMatrix[3].xz,time);`,
    flowerWind + 'uniform vec2 beat;\n',
  );
  const mesh = new T.Mesh(geometry, material);
  mesh.name = 'Meadow • butterfly';
  return mesh;
}

// Pick three real daisy centres in a patch. Sample a closed flight through
// them so the arrival and next departure have precisely the same heading.
const steps = 48, last = 3 * steps;
// One row contains the insect and shadow centres plus the heading and
// its shortest turn to the next sample, in full JS precision.
function between(position, a, i, t) {
  position.set(mix(a[i], a[i + 8], t), mix(a[i + 1], a[i + 9], t), mix(a[i + 2], a[i + 10], t));
}
function route(land, pollen, x, z, seed, sun) {
  const perch = [];
  for (let i = 0; i < 3; i++) {
    const a = seed + (i * TAU) / 3,
      u = x + 1.49 * Math.cos(a),
      v = z + 1.24 * Math.sin(a);
    let best = 2.49 ** 2,
      pick;
    for (const p of pollen) {
      const d = (p[0] - u) ** 2 + (p[2] - v) ** 2;
      if (d < best && perch.every((t) => (t.x - p[0]) ** 2 + (t.z - p[2]) ** 2 > 0.78 ** 2)) {
        pick = p;
        best = d;
      }
    }
    if (!pick) return;
    perch.push(vec(...pick));
  }
  const curve = loop(perch);
  const topAt = ({ x, z }) => land.ground(x, z) + land.field(x, z).height;
  const arc = new Float64Array(8 * (last + 1));
  for (let i = 0; i <= last; i++) {
    const t = (i % steps) / steps,
      f = (1 + i / steps) / 5;
    const p = curve.getPoint(f);
    const tangent = curve.getPoint(f + 0.001).sub(curve.getPoint(f - 0.001));
    const yaw = Math.atan2(-tangent.x, -tangent.z);
    const lift = Math.sin(Math.PI * t) ** 0.78;
    const drift = lift * (0.17 * Math.sin(seed + 4 * Math.PI * t));
    p.x += drift * Math.cos(yaw);
    p.z -= drift * Math.sin(yaw);
    const top = topAt(p);
    const h = lift * (0.87 + 0.146 * Math.sin(11 * t + seed));
    p.y = Math.max(p.y, top + 0.06) + h;
    const shade = vec(p.x - sun.x * (p.y - top), 0, p.z - sun.y * (p.y - top));
    shade.y = topAt(shade);
    const j = 8 * i;
    p.toArray(arc, j);
    shade.toArray(arc, j + 3);
    arc[j + 6] = yaw;
    if (i) {
      const delta = yaw - arc[j - 2];
      arc[j - 1] = Math.atan2(Math.sin(delta), Math.cos(delta));
    }
  }
  return arc;
}

export function butterflies(air, pal, land, pollen) {
  const shapes = specimens();
  const halo = new T.PlaneGeometry(1, 1);
  const shade = pal.paint(
    `
    void main(){
      vec2 v=U-.5;
      frag=vec4(.129,.118,.073,C.x*(1.-smoothstep(0.,.249,dot(v,v))));
    }`,
    {},
    `
      C.x=mix(.31,.15,smoothstep(.36,.61,length(modelMatrix[0].xyz)));
      P.xz+=nod(modelMatrix[3].xz,time).xz;`,
    flowerWind,
    { transparent: true, depthWrite: false },
  );
  const visits = [];
  for (const [x, z, kind, seed] of knots`
    2.8 32.3 0 .34, -18 28.5 0 2.13, 10.6 41.7 2 4.8,
    31.2 -4.3 2 3.19, 22.6 -28.7 1 2.67, -28.4 13.8 1 5.76
  `) {
    const arc = route(land, pollen, x, z, seed, pal.uniforms.sun.value);
    if (!arc) continue;
    const insect = butterfly(pal, shapes[kind]);
    const spot = new T.Mesh(halo, shade);
    spot.name = 'Meadow • wing shadow';
    spot.rotation.x = -Math.PI / 2;
    insect.scale.setScalar(kind === 1 ? 0.81 : 0.95);
    air.add(insect, spot);
    visits.push({ insect, spot, arc, seed, period: 4.8 + 0.54 * Math.sin(seed) });
  }
  return {
    bounds(include) {
      // Between these samples the centres interpolate linearly. Include
      // wingbeats, flower sway, the small vertical bob and the moving shadow.
      const centre = vec();
      for (const { arc } of visits)
        for (let j = 0; j < arc.length; j += 8) {
          include(centre.fromArray(arc, j), 1);
          include(centre.fromArray(arc, j + 3), 1);
        }
    },
    update(time) {
      for (const { insect, spot, arc, seed, period } of visits) {
        const age = (time / period + seed) % 3,
          t = age % 1;
        const flight = smooth(0.168, 0.816, t);
        const index = steps * (Math.floor(age) + flight);
        const i = Math.min(last - 1, Math.floor(index)), f = index - i, j = i * 8;
        const yaw = arc[j + 6] + f * arc[j + 7];
        const airborne = smooth(0.095, 0.28, t) * smooth(0.9, 0.728, t);
        const phase = time * (31 + seed) + 2.1 * Math.sin(3 * time + seed) - 1.66;
        // Short strokes while perched keep the wingtips clear of the petals.
        const clearance = Math.sin(Math.PI * flight);
        const stroke = (0.25 + 0.5 * smooth(0, 0.23, clearance)) * Math.sin(phase);
        const angle = mix(0.74 + 0.46 * Math.sin(time * 2.61 + seed), 0.413 + stroke, airborne);
        insect.material.uniforms.beat.value.set(angle, -0.17 * airborne * Math.cos(phase));
        between(insect.position, arc, j, f);
        insect.position.y += 0.038 * insect.scale.x + 0.023 * clearance * Math.cos(phase);
        insect.rotation.set(
          0.18 * Math.sin(TAU * flight),
          yaw,
          clearance * 0.33 * Math.sin(seed + 8 * flight),
          'YXZ',
        );
        insect.updateMatrixWorld();
        between(spot.position, arc, j + 3, f);
        const radius = 0.343 + 0.22 * (insect.position.y - spot.position.y);
        spot.scale.set(radius, radius * 0.8, 1);
        spot.updateMatrixWorld();
      }
    },
  };
}
