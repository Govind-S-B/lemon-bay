import * as T from 'three';
import { random, Shape, rgb } from '../../scenery/core.js';
import { carve } from '../../scenery/stone.js';
import { tuft, bloom } from '../../scenery/plants.js';
import { groundDecal, joint, piece, ball, trim, GOLD, LEAF } from './kit.js';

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
  soil.userData.decor = soil.userData.fixed = true;
  root.add(soil);
  const tufts = [],
    flowers = [];
  function plant(list, x, z) {
    const s = new Shape();
    s.x = x;
    s.z = z;
    s.far = [];
    list.push(s);
    return s;
  }
  for (let i = 0; i < 133; i++) {
    const t = r(-1.946, 1.946),
      d = r(1.727, 1.976);
    const x = [t, d, t, -d][i % 4],
      z = [-d, t, d, t][i % 4];
    const worn = (x > 0 && Math.abs(z) < 0.74) || (z > 0 && Math.abs(x) < 0.614);
    if (worn && r() < 0.844) continue;
    const h = r(0.046, 0.157) * (worn ? 0.451 : 1);
    const c = rgb([0x9bbf27, 0x71a620, 0x7fad32, 0x9ebf3a][i % 4]);
    tuft(plant(tufts, x, z), r, x, 0.012, z, h, c);
    if (!worn && r() > 0.936) bloom(plant(flowers, x, z), r, x, 0.014, z, h * 1.136, rgb(0xffc736));
  }
  // The five authored plots have up to ten flowers and 115 tufts.
  // Align the boundary between the two patterns for a common near and
  // far index buffer. Only the occupied middle span is ever drawn.
  const grass = new Shape(),
    far = [],
    range = [];
  // Sort across the screen only by exchanging neighbouring, disjoint
  // patches. Blades that could touch keep the original depth tie order.
  const groups = [];
  function order(list) {
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      let r = 0,
        j = i;
      for (let k = 0; k < s.p.length; k += 3)
        r = Math.max(r, (s.p[k] - s.x) ** 2 + s.p[k + 1] ** 2 + (s.p[k + 2] - s.z) ** 2);
      s.radius = Math.sqrt(r) + 0.001;
      while (j) {
        const prev = list[j - 1],
          x = prev.x - s.x,
          z = prev.z - s.z;
        if (x <= z || x * x + z * z <= (prev.radius + s.radius) ** 2) break;
        list[j--] = prev;
      }
      list[j] = s;
    }
  }
  order(tufts);
  order(flowers);
  function append(s, used = false) {
    const base = grass.p.length / 3;
    grass.p.push(...s.p);
    grass.c.push(...s.c);
    for (const i of s.index) grass.index.push(base + i);
    for (const i of s.far) far.push(base + i);
    if (used) groups.push(s.x, 0, s.z, s.radius, grass.index.length);
  }
  for (let i = flowers.length; i && i < 10; i++) append(flowers[0]);
  range.push(grass.index.length, far.length);
  for (const s of flowers) append(s, true);
  for (const s of tufts) append(s, true);
  range.push(grass.index.length - range[0], far.length - range[1]);
  for (let i = tufts.length; i && i < 115; i++) append(tufts[0]);
  const verge = joint(root);
  verge.userData.decor = true;
  verge.userData.verge = far;
  far.range = range;
  far.groups = new Float32Array(groups);
  piece(verge, grass.geometry(), 0xffffff, 0, 0, 0, LEAF);
}

export function rivet(parent, x, y, z, r = 0.058, c = trim) {
  return ball(parent, c, x, y, z, r, r, r, GOLD, 0);
}
