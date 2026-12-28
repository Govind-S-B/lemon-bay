import * as T from 'three';
import { random, Shape, rgb, TAU } from '../../scenery/core.js';
import { carve } from '../../scenery/stone.js';
import { tuft, bloom } from '../../scenery/plants.js';
import {
  group,
  groundDecal,
  joint,
  piece,
  box,
  ball,
  rod,
  timber,
  lathe,
  drum,
  band,
  circle,
  iron,
  ink,
  steel,
  trim,
  brass,
  oak,
  bark,
  dark,
  pine,
  WOOD,
  METAL,
  GOLD,
  LEAF,
  LAMP,
} from './kit.js';

const rockLibrary = [];
export function rock(parent, c, x, y, z, w, h, d, i = 0, turn = 0) {
  const shape = (rockLibrary[i] ??= carve(316 + i * 667, false, true).geometry);
  const node = piece(parent, shape, c, x, y, z);
  node.scale.set(w, h, d);
  node.rotation.y = turn;
  return node;
}

// Plant the edge of the square in the same blades as the verge. The door
// and counter stay clear for visitors and a few worn stones.
export function plot(root, seed, { grain, blades }) {
  const r = random(seed);
  const soil = new T.Mesh(
    new T.PlaneGeometry(4.39, 4.39),
    new T.ShaderMaterial({
      uniforms: { grain, blades, offset: { value: r(0, 1) } },
      ...groundDecal,
      vertexShader: `varying vec2 U;
      void main(){U=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `
      uniform sampler2D grain,blades;
      uniform float offset;
      varying vec2 U;
      void main(){
        vec4 f=texture2D(grain,U*.168+offset)-.5;
        vec4 g=texture2D(grain,U*.043-offset)-.5;
        vec2 uv=vec2(U.x+U.y,U.y-U.x)*.155;
        float tips=texture2D(blades,uv+offset,-.617).r-.44;
        float noise=dot(f,vec4(.073,.076,.098,.099))+dot(g,vec4(.046,.055,.113,.099));
        // The two-unit half-width coincides with the snap grid. Feather the
        // grass tips around it and keep the corners legible at village zoom.
        vec2 corner=max(vec2(0.),abs(U)-1.884);
        float d=length(corner)+min(0.,max(abs(U.x),abs(U.y))-1.884)+1.884;
        float skirt=smoothstep(1.04,1.86,d+noise*.193);
        float edge=d+tips*.103+noise*.466;
        float aa=.46*fwidth(d);
        vec3 verge=vec3(.496,.636,.153)+.495*tips+.81*noise;
        vec3 base=mix(vec3(.363,.441,.107)+.66*noise,verge,skirt);
        gl_FragColor=vec4(base,.955*(1.-smoothstep(1.916-aa,2.065+aa,edge)));
      }`,
    }),
  );
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = 0.006;
  soil.renderOrder = -5;
  soil.userData.decor = true;
  root.add(soil);
  const grass = new Shape();
  for (let i = 0; i < 133; i++) {
    const t = r(-1.946, 1.946),
      d = r(1.727, 1.976);
    const x = [t, d, t, -d][i % 4],
      z = [-d, t, d, t][i % 4];
    const worn = (x > 0 && Math.abs(z) < 0.74) || (z > 0 && Math.abs(x) < 0.614);
    if (worn && r() < 0.844) continue;
    const h = r(0.046, 0.157) * (worn ? 0.451 : 1);
    const c = rgb([0x9bbf27, 0x71a620, 0x7fad32, 0x9ebf3a][i % 4]);
    tuft(grass, r, x, 0.012, z, h, c);
    if (!worn && r() > 0.936) bloom(grass, r, x, 0.014, z, h * 1.136, rgb(0xffc736));
  }
  const verge = joint(root);
  verge.userData.decor = true;
  piece(verge, grass.geometry(), 0xffffff, 0, 0, 0, LEAF);
}

export function keg(parent, x, y, z, s = 1) {
  const p = group(parent, x, y, z);
  p.scale.setScalar(s);
  lathe(
    p,
    oak,
    0,
    0,
    0,
    [
      [0, 0],
      [0.265, 0],
      [0.305, 0.14],
      [0.335, 0.42],
      [0.313, 0.62],
      [0.272, 0.78],
      [0, 0.78],
    ],
    WOOD,
    12,
  );
  for (const y of [0.14, 0.63]) drum(p, iron, 0, y, 0, 0.326, 0.085, 0.326, METAL, 12, 0.015);
  drum(p, bark, 0, 0.78, 0, 0.252, 0.027, 0.252, WOOD, 12);
  band(p, pine, 0, 0.79, 0, 0.285, 0.066, 0.053, WOOD, 12);
  drum(p, dark, 0.105, 0.812, 0.054, 0.046, 0.04, 0.046, WOOD, 8);
}
export function crate(parent, x, y, z, s, turn = 0) {
  const p = group(parent, x, y, z, turn);
  p.scale.setScalar(s);
  box(p, dark, 0, 0.475, 0, 0.91, 0.92, 0.91, 0.048, WOOD);
  for (let j = 0; j < 4; j++) {
    const side = group(p, 0, 0, 0, (j * TAU) / 4);
    for (let i = 0; i < 3; i++)
      timber(side, i % 2 ? oak : pine, 0, 0.2 + 0.283 * i, 0.454, 0.921, 0.269, 0.068, 0.018);
    for (const u of [-0.419, 0.419]) timber(side, bark, u, 0.5, 0.474, 0.145, 0.98, 0.092, 0.02);
    timber(side, oak, 0, 0.5, 0.508, 0.161, 1.134, 0.106, 0.029).rotation.z = 0.71;
  }
  for (let j = 0; j < 4; j++)
    timber(p, j % 2 ? oak : pine, j * 0.241 - 0.36, 0.946, 0, 0.234, 0.116, 0.95, 0.02);
}
export function rivet(parent, x, y, z, r = 0.058, c = trim) {
  return ball(parent, c, x, y, z, r, r, r, GOLD, 0);
}
export function wheel(parent, x, y, z, r, finish = GOLD) {
  const hub = joint(parent, x, y, z);
  hub.scale.setScalar(r);
  const c = finish === GOLD ? trim : steel;
  band(hub, ink, 0, 0, 0, 0.923, 0.26, 0.22, METAL, 24);
  band(hub, c, 0, 0.144, 0, 0.838, 0.119, 0.137, finish, 24);
  circle(12, (dx, dz, a, i) => {
    box(
      hub,
      finish === GOLD ? brass : iron,
      dx * 0.93,
      0,
      dz * 0.93,
      0.244,
      0.265,
      0.227,
      0.04,
      finish,
    ).rotation.y = a;
    if (i % 2 === 0)
      box(hub, c, dx * 0.45, 0.051, dz * 0.45, 0.162, 0.183, 0.663, 0.033, finish).rotation.y = a;
  });
  drum(hub, ink, 0, 0.024, 0, 0.348, 0.358, 0.333, METAL, 12);
  drum(hub, c, 0, 0.232, 0, 0.245, 0.173, 0.203, finish, 8);
  return hub;
}

export function furnace(parent, x, y, z, h, r) {
  const node = group(parent, x, y, z);
  drum(node, ink, 0, h * 0.5, 0, r * 1.29, h, r, METAL, 10);
  for (const k of [0.09, 0.825, 1])
    band(
      node,
      k === 1 ? brass : iron,
      0,
      h * k,
      0,
      r * (k === 0.09 ? 1.48 : 1.27),
      r * 0.53,
      r * 0.44,
      METAL,
      10,
    );
  drum(node, 0x261f2d, 0, h + 0.017, 0, 0.94 * r, 0.032, 0.94 * r, 0, 10);
  return node;
}

export function lamp(parent, x, y, z, r) {
  const p = group(parent, x, y, z);
  p.scale.setScalar(r);
  drum(p, 0xffcc49, 0, 0, 0, 1, 1.86, 0.87, LAMP, 8);
  for (const side of [-1, 1]) {
    drum(p, brass, 0, side * 0.92, 0, 1.18, 0.32, 1.18, GOLD, 8);
    rod(p, dark, [0.82 * side, -1, 0.36], [0.82 * side, 1, 0.36], 0.099);
  }
  drum(p, ink, 0, 1.28, 0, 1.42, 0.52, 0.432, METAL, 8);
}

// Cloth sweep along a pair of hand-positioned arched ribs. Each stripe has
// a rounded, overhanging lip built into the mesh.
export function canopy(parent, x, y, z, w, number, colors, profile, hem = 0.2) {
  const s = w / number;
  for (let j = 0; j < number; j++) {
    const cloth = new Shape();
    const n = 7;
    const rows = profile.concat([[profile.at(-1)[0] + 0.013, profile.at(-1)[1] - hem]]);
    for (let i = 0; i < rows.length; i++) {
      const [d, rise] = rows[i];
      for (let k = 0; k <= n; k++) {
        const u = k / n,
          t = Math.sin(Math.PI * u);
        const drop = i === rows.length - 1 ? hem * 0.72 * t : 0;
        const shade = 0.94 + 0.06 * t - 0.11 * Number(i >= rows.length - 2);
        const v = cloth.point((u + j) * s - w / 2, rise + 0.02 * t - drop, d, [shade, shade, shade]);
        if (i && k) cloth.quad(v - n - 2, v - 1, v, v - n - 1);
      }
    }
    piece(parent, cloth.geometry(), colors[j % colors.length], x, y, z);
  }
}
