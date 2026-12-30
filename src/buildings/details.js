import * as T from '../../vendor/three.module.js';
import { random, Shape, rgb } from '../rendering/meshes.js';
import { finishGeometry, pigment, workspace } from '../rendering/pack.js';
import { tuft, bloom } from '../scenery/plants.js';
import { attach, groundDecal, joint, LEAF } from '../rendering/geometry.js';

// Plant the edge of the square in the same blades as the verge. The door
// and counter stay clear for visitors and a few worn stones.
export function plot(root, seed, { grain, blades }, later) {
  const r = random(seed);
  const soil = new T.Mesh(
    new T.PlaneGeometry(4.39, 4.39),
    new T.ShaderMaterial({
      uniforms: { grain, blades, offset: { value: r(0, 1) } },
      ...groundDecal,
      vertexShader: `uniform mat4 models[8];
      out vec2 U;
      void main(){
        U=position.xy;
        #include <decal_vertex>
      }`,
      fragmentShader: `
      uniform sampler2D grain,blades;
      uniform float offset;
      in vec2 U;
      void main(){
        vec4 f=texture(grain,U*.168+offset)-.5;
        vec4 g=texture(grain,U*.043-offset)-.5;
        vec2 uv=vec2(U.x+U.y,U.y-U.x)*.155;
        float tips=texture(blades,uv+offset,-.617).r-.44;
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
        frag=vec4(base,.955*(1.-smoothstep(1.916-aa,2.065+aa,edge)));
      }`,
    }),
  );
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = 0.006;
  soil.geometry.decal = true;
  soil.renderOrder = -6;
  soil.userData.decor = soil.userData.fixed = true;
  root.add(soil);
  const verge = joint(root);
  verge.userData.decor = true;
  const grow = material => buildVerge(verge, material, r);
  if (later) return grow;
  verge.userData.verge = grow;
}

// The horizon silhouette uses the same vertices. Keep the full folds
// close to the camera and when casting into the static light map.
function vergeView(renderer, scene, camera, g) {
  const [a, b, n, m] = g.userData.vergeRange;
  if (!scene.overrideMaterial && camera.top >= 9) g.setDrawRange(b, m);
  else g.setDrawRange(a, n);
}

function buildVerge(verge, material, r) {
  // Each spot holds a tuft (eight leaves of 6×3 vertices) and at most
  // one 110-point flower. The first of each supplies the common topology.
  const spots = 133,
    capacity = spots * (144 + 110);
  const buffer = workspace(7 * capacity);
  const points = new Float32Array(buffer, 0, 3 * capacity);
  const dye = new Uint8Array(buffer, capacity * 12, capacity * 4);
  const flowers = [],
    tufts = [];
  const skip = () => {};
  let cursor = 0;
  function point(x, y, z, c, u, v, light = 1) {
    const i = cursor++;
    points[3 * i] = x;
    points[3 * i + 1] = y;
    points[3 * i + 2] = z;
    for (let k = 0; k < 3; k++) dye[4 * i + k] = pigment(c[k] * light);
    dye[4 * i + 3] = LEAF;
    this.radius = Math.max(this.radius, (x - this.x) ** 2 + y ** 2 + (z - this.z) ** 2);
    this.p.length += 3;
    return i - this.start;
  }
  function plant(list, x, z) {
    const s = Object.assign(new Shape(), { x, z, radius: 0, point, p: { length: 0 }, start: cursor });
    if (list.length) s.tri = s.quad = s.joinRow = skip;
    else s.far = [];
    list.push(s);
    return s;
  }
  for (let i = 0; i < spots; i++) {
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
  const f = flowers[0],
    t = tufts[0];
  const nf = f ? Math.max(10, flowers.length) : 0,
    nt = t ? Math.max(115, tufts.length) : 0;
  const width = (s, key) => s?.[key].length || 0;
  const size = (key) => nf * width(f, key) + nt * width(t, key);
  const near = size('index'),
    length = near + size('far');
  const shared = material.vergeIndex?.array?.length === length ? material.vergeIndex : null;
  const indices = shared?.array ?? new Uint16Array(length);
  const words = size('p');
  const p = new Float32Array(buffer, capacity * 16, words),
    colors = new Uint8Array((p.length / 3) * 4);
  let base = 0,
    end = 0,
    far = near;
  // Sort across the screen only by exchanging neighbouring, disjoint
  // patches. Blades that could touch keep the original depth tie order.
  const groups = [];
  function order(list) {
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      let j = i;
      s.radius = Math.sqrt(s.radius) + 0.001;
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
  function append(s, shape, used = false) {
    const k = s.start,
      n = k + s.p.length / 3;
    p.set(points.subarray(k * 3, n * 3), base * 3);
    colors.set(dye.subarray(k * 4, n * 4), base * 4);
    if (shared) {
      end += shape.index.length;
      far += shape.far.length;
    } else {
      for (const i of shape.index) indices[end++] = base + i;
      for (const i of shape.far) indices[far++] = base + i;
    }
    base += s.p.length / 3;
    if (used) groups.push(s.x, 0, s.z, s.radius, end);
  }
  // Pad before flowers and after grass to align every plot's triangle spans.
  for (let i = flowers.length; i < nf; i++) append(flowers[0], f);
  const range = [end, far];
  for (const s of flowers) append(s, f, true);
  for (const s of tufts) append(s, t, true);
  range.push(end - range[0], far - range[1]);
  for (let i = tufts.length; i < nt; i++) append(tufts[0], t);
  const g = new T.BufferGeometry(), normals = points.subarray(0, words);
  g.setAttribute('position', new T.BufferAttribute(p, 3));
  g.setAttribute('normal', new T.BufferAttribute(normals, 3));
  g.setIndex(new T.BufferAttribute(indices.subarray(0, near), 1));
  g.computeVertexNormals();
  // The untransformed local grain is yzx. Use that fixed-point buffer
  // for both attributes and undo the permutation in the mesh transform.
  const xyz = new Int16Array(words), normal = new Int8Array(words);
  for (let i = 0; i < words; i++) {
    const from = i % 3 === 2 ? i - 2 : i + 1;
    xyz[i] = Math.floor(p[from] * 4096 + 0.5);
    normal[i] = Math.floor(normals[from] * 127 + 0.5);
  }
  finishGeometry(g, xyz, normal, colors, xyz, indices);
  // Later plots may need CPU indices for normals after the first
  // upload. They can still draw from the original GPU buffer.
  if (material.vergeIndex?.count === length) g.setIndex(material.vergeIndex);
  else material.vergeIndex = g.index;
  g.userData.vergeRange = range;
  g.userData.pieces = new Float32Array(groups);
  g.setDrawRange(range[0], range[2]);
  const mesh = attach(verge, material, g);
  mesh.quaternion.set(0.5, 0.5, 0.5, 0.5);
  mesh.scale.setScalar(1 / 4096);
  mesh.onBeforeRender = vergeView;
  return mesh;
}
