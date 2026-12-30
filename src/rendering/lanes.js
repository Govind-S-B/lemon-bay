import * as T from '../../vendor/three.module.js';
import { random, localSphere } from '../scenery/core.js';
import { carve, rockShape } from '../scenery/stone.js';
import { bake, group, groundDecal, STONE } from '../buildings/kit.js';

// Bounds are half open on the original 1152-square grid. One extra
// texel on each side keeps clamped filtering outside the painted edge.
const first = (v, r) => Math.max(0, Math.floor(575 + 24 * (v - r)));
const last = (v, r) => Math.min(1152, Math.ceil(578 + 24 * (v + r)));

// One soft distance field for the trails. Keep the original 24 texels
// per tile and an empty border for bilinear sampling, even after a move.
function roadField(path, routes, trails) {
  let left = 1152,
    top = 1152,
    right = 0,
    bottom = 0;
  for (const { line, width } of trails) {
    const r = width * 1.197;
    for (const [x, z] of line.points) {
      left = Math.min(left, first(x, r));
      top = Math.min(top, first(z, r));
      right = Math.max(right, last(x, r));
      bottom = Math.max(bottom, last(z, r));
    }
  }
  const w = right - left,
    h = bottom - top;
  path.visible = w > 0 && h > 0;
  if (!path.visible) return;
  path.position.set((left + w / 2) / 24 - 24, 0.009, (top + h / 2) / 24 - 24);
  path.scale.set(w / 24, h / 24, 1);
  let mask = routes.value;
  if (mask?.image.width !== w || mask.image.height !== h) {
    mask?.dispose();
    mask = routes.value = new T.DataTexture(null, w, h, T.RedFormat);
    mask.linear = true;
  }
  // Reuse the GL texture for same-size edits. Its upload buffer is
  // temporary, including when the new route spans the whole board.
  const bytes = (mask.image.data = new Uint8Array(w * h));
  // Both axes sample the same grid. Divide once per row or column.
  const grid = new Float64Array(Math.max(right, bottom));
  for (let i = Math.min(left, top); i < grid.length; i++) grid[i] = (i + 0.5) / 24 - 24;
  const base = top * w + left;
  for (const { line, width } of trails) paintTrail(bytes, grid, w, base, line.points, width * 1.197);
  mask.needsUpdate = true;
}

// Paint a whole trail per call. The mask stores the strongest stroke
// at each texel. Uint8Array truncates the nonnegative maximum for us.
function paintTrail(bytes, grid, w, base, pts, r) {
  let back = -Infinity;
  for (let j = 1; j < pts.length; j++) {
    const [x, z] = pts[j - 1],
      [u, v] = pts[j];
    const dx = u - x,
      dz = v - z,
      len2 = dx * dx + dz * dz;
    const inv = 1 / Math.max(0.000001, len2);
    const x0 = first(Math.min(x, u), r),
      x1 = last(Math.max(x, u), r) - 1;
    const z0 = first(Math.min(z, v), r),
      z1 = last(Math.max(z, v), r);

    // The previous segment covers the start cap. At an acute turn
    // only a wedge of the end cap can beat the next segment. Its
    // furthest projection along this segment is r * |sin(turn)|.
    // Keep both caps for segments shorter than .001 tiles with a clamped length.
    const next = pts[j + 1];
    let stop = Infinity;
    if (next) {
      const sx = next[0] - u,
        sz = next[1] - v;
      if (len2 >= 0.000001 && dx * sx + dz * sz > 0)
        stop = len2 + (r * Math.abs(dx * sz - dz * sx)) / Math.sqrt(sx * sx + sz * sz);
    }
    const low = dx < 0 ? stop : back,
      high = dx < 0 ? back : stop;
    back = len2 < 0.000001 ? -Infinity : 0;

    const invX = 24 / dx,
      origin = 575.5 + 24 * x;
    for (let i = z0; i < z1; i++) {
      const b = grid[i] - z,
        q = b * dz;
      let start = x0,
        end = x1;
      if (dx) {
        start = Math.max(x0, Math.floor(origin + (low - q) * invX));
        end = Math.min(x1, Math.ceil(origin + (high - q) * invX));
      } else if (q < low || q > high) continue;
      if (start > end) continue;
      let k = i * w + start - base;
      for (let n = start; n <= end; n++, k++) {
        const a = grid[n] - x;
        const t = Math.min(1, Math.max(0, (a * dx + q) * inv));
        const c = a - t * dx,
          d = b - t * dz;
        bytes[k] = Math.max(bytes[k], 255 * (1 - Math.sqrt(c * c + d * d) / r) + 0.5);
      }
    }
  }
}

const wear = `
in vec4 X;
uniform sampler2D grain,routes;
void main(){
  float height=texture(routes,X.zw).r;
  if(height<.015)discard;
  vec4 macro=texture(grain,X.xy*.067)-.5;
  vec4 grainy=texture(grain,X.xy*.291)-.5;
  float d=height+dot(macro,vec4(.044,.048,.13,.159))+dot(grainy,vec4(.08,.201,.182,.121));
  float middle=smoothstep(.23,.855,d);
  vec3 earth=mix(vec3(.69,.704,.237),vec3(.809,.727,.338),middle*.86);
  float spots=dot(macro,vec4(.053,.101,.138,.087))+dot(grainy,vec4(.077,.08,.061,.14));
  vec3 base=mix(vec3(.553,.616,.179),earth,smoothstep(.1,.489,d));
  frag=vec4(base+spots,.431*smoothstep(.169,.667,d)*smoothstep(.01,.171,height));
}`;
export function lanes(scene, light) {
  const routes = { value: null };
  const path = new T.Mesh(
    new T.PlaneGeometry(),
    new T.ShaderMaterial({
      uniforms: { grain: light.material.uniforms.grain, routes },
      ...groundDecal,
      vertexShader: `out vec4 X;
      void main(){vec4 p=modelMatrix*vec4(position,1.);X=vec4(p.xz,position.xy*vec2(1.,-1.)+.5);gl_Position=projectionMatrix*viewMatrix*p;}`,
      fragmentShader: wear,
    }),
  );
  path.rotation.x = -Math.PI / 2;
  path.visible = false;
  path.renderOrder = -5;
  path.userData.decor = path.userData.fixed = true;
  scene.add(path);
  let stones;
  function draw(plan) {
    roadField(path, routes, plan.trails);
    if (stones) {
      stones.traverse((o) => o.geometry?.dispose());
      stones.removeFromParent();
    }
    stones = group(scene);
    // The trail is one rigid batch. Reuse the placement transform and
    // keep one ordered span per stone for band culling.
    const frame = new T.Object3D(),
      ball = new T.Sphere();
    const parts = [],
      blocks = [];
    let count = 0,
      size = 0;
    function place(shape, color, x, y, z, w, h, d, angle, finish = 0) {
      frame.position.set(x, y, z);
      frame.scale.set(w, h, d);
      frame.rotation.y = angle;
      frame.updateMatrix();
      ball.copy(localSphere(shape)).applyMatrix4(frame.matrix);
      count += shape.attributes.position.count;
      size += shape.index.count;
      blocks.push(ball.center.x, ball.center.y, ball.center.z, ball.radius + 0.001, size);
      parts.push({ userData: { shape, color, axis: 1, finish }, matrixWorld: frame.matrix.clone() });
    }
    const r = random(916);
    const tones = [0xc5ad85, 0xe3c997, 0xc8ac7f, 0xcfb183];
    for (const { line, width } of plan.trails) {
      for (let d = 0.43; d < line.length; d += r(0.624, 1.423)) {
        const { x, z, yaw } = line.sample(d);
        const side = r(0, 1) < 0.5 ? 1 : -1;
        const delta = side * r(0.23, 0.49) * width;
        const px = x + delta * Math.cos(yaw),
          pz = z - delta * Math.sin(yaw);
        const s = r(0.019, 0.063);
        const color = tones[Math.floor(r(0, 4))];
        place(rockShape(Math.floor(r(0, 6))), color, px, 0.016, pz, s, s * 0.389, s * 0.76, d * 5);
      }
    }
    const laid = [];
    for (let j = 0; j < plan.halls.length; j++) {
      if (!plan.halls[j]) continue;
      const [x, z] = plan.halls[j];
      for (let k = 0; k < 9; k++) {
        const u = x + ((k % 3) - 1) * 0.448 + r(-0.073, 0.073),
          v = z + (Math.floor(k / 3) - 1) * 0.331 + r(-0.043, 0.043);
        if (
          r() > 0.421 ||
          !plan.safe([u, v]) ||
          laid.some(([a, b]) => Math.abs(u - a) < 0.396 && Math.abs(v - b) < 0.271)
        )
          continue;
        const color = tones[Math.floor(r(0, 4))];
        const w = r(0.246, 0.427),
          h = r(0.029, 0.054),
          d = r(0.183, 0.309);
        const cut = carve(Math.round(r(1, 13000)), false, false);
        place(cut, color, u, 0.002 + h * 0.196, v, w * 0.532, h * 0.813, d * 0.534, r(-0.344, 0.371), STONE);
        laid.push([u, v]);
      }
    }
    if (size) {
      bake(stones, light.material, parts, count, size, size, true);
      stones.children[0].geometry.userData.pieces = new Float32Array(blocks);
    }
    return stones;
  }
  return draw;
}
