import * as T from 'three';
import { random } from '../scenery/core.js';
import { fieldstone } from './objects/joinery.js';
import { batch, group, groundDecal } from './objects/kit.js';
import { rock } from './objects/details.js';

// One soft distance field for the trails. Keep the original 24 texels
// per tile and an empty border for bilinear sampling, even after a move.
function roadField(path, routes, trails) {
  let left = 1152,
    top = 1152,
    right = 0,
    bottom = 0;
  // Bounds are half open on the original 1152-square grid. One extra
  // texel on each side keeps clamped filtering outside the painted edge.
  const first = (v, r) => Math.max(0, Math.floor(575 + 24 * (v - r)));
  const last = (v, r) => Math.min(1152, Math.ceil(578 + 24 * (v + r)));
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
    mask.magFilter = mask.minFilter = T.LinearFilter;
  }
  // Reuse the GL texture for same-size edits. Its upload buffer is
  // temporary, including when the new route spans the whole board.
  const bytes = (mask.image.data = new Uint8Array(w * h));
  for (const { line, width } of trails) {
    const pts = line.points,
      r = width * 1.197;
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
      stroke(x0, z0, x1, z1, x, z, dx, dz, inv, r, low, high);
    }
  }
  mask.needsUpdate = true;

  function stroke(x0, z0, x1, z1, x, z, dx, dz, inv, r, low, high) {
    const invX = 24 / dx,
      origin = 575.5 + 24 * x;
    for (let i = z0; i < z1; i++) {
      const b = (i + 0.5) / 24 - 24 - z,
        q = b * dz;
      let start = x0,
        end = x1;
      if (dx) {
        start = Math.max(x0, Math.floor(origin + (low - q) * invX));
        end = Math.min(x1, Math.ceil(origin + (high - q) * invX));
      } else if (q < low || q > high) continue;
      let k = (i - top) * w + start - left;
      for (let n = start; n <= end; n++, k++) {
        const a = (n + 0.5) / 24 - 24 - x;
        const t = Math.min(1, Math.max(0, (a * dx + q) * inv));
        const c = a - t * dx,
          d = b - t * dz;
        const height = (255 * (1 - Math.sqrt(c * c + d * d) / r) + 0.5) | 0;
        if (height > bytes[k]) bytes[k] = height;
      }
    }
  }
}
const wear = `
varying vec4 X;
uniform sampler2D grain,routes;
void main(){
  float height=texture2D(routes,X.zw).r;
  if(height<.015)discard;
  vec4 macro=texture2D(grain,X.xy*.067)-.5;
  vec4 grainy=texture2D(grain,X.xy*.291)-.5;
  float d=height+dot(macro,vec4(.044,.048,.13,.159))+dot(grainy,vec4(.08,.201,.182,.121));
  float middle=smoothstep(.23,.855,d);
  vec3 earth=mix(vec3(.69,.704,.237),vec3(.809,.727,.338),middle*.86);
  float spots=dot(macro,vec4(.053,.101,.138,.087))+dot(grainy,vec4(.077,.08,.061,.14));
  vec3 base=mix(vec3(.553,.616,.179),earth,smoothstep(.1,.489,d));
  gl_FragColor=vec4(base+spots,.431*smoothstep(.169,.667,d)*smoothstep(.01,.171,height));
}`;
export function lanes(scene, light) {
  const routes = { value: null };
  const path = new T.Mesh(
    new T.PlaneGeometry(),
    new T.ShaderMaterial({
      uniforms: { grain: light.material.uniforms.grain, routes },
      ...groundDecal,
      vertexShader: `varying vec4 X;
      void main(){vec4 p=modelMatrix*vec4(position,1.);X=vec4(p.xz,position.xy*vec2(1.,-1.)+.5);gl_Position=projectionMatrix*viewMatrix*p;}`,
      fragmentShader: wear,
    }),
  );
  path.rotation.x = -Math.PI / 2;
  path.visible = false;
  path.renderOrder = -4.5;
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
        rock(
          stones,
          tones[Math.floor(r(0, 4))],
          px,
          0.016,
          pz,
          s,
          s * 0.389,
          s * 0.76,
          Math.floor(r(0, 6)),
          d * 5,
        );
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
        fieldstone(
          stones,
          tones[Math.floor(r(0, 4))],
          u,
          0.002,
          v,
          r(0.246, 0.427),
          r(0.029, 0.054),
          r(0.183, 0.309),
          Math.round(r(1, 13000)),
          r(-0.344, 0.371),
          false,
        );
        laid.push([u, v]);
      }
    }
    // Keep the draw boundaries before batching. All stones are opaque,
    // rigid pieces and retain their original order in the shared buffer.
    const blocks = new Float32Array(5 * stones.children.length);
    const ball = new T.Sphere();
    let at = 0,
      end = 0;
    for (const piece of stones.children) {
      const g = piece.userData.shape;
      if (!g.boundingSphere) g.computeBoundingSphere();
      piece.updateMatrix();
      ball.copy(g.boundingSphere).applyMatrix4(piece.matrix);
      blocks[at++] = ball.center.x;
      blocks[at++] = ball.center.y;
      blocks[at++] = ball.center.z;
      blocks[at++] = ball.radius + 0.001;
      end += g.index?.count ?? g.attributes.position.count;
      blocks[at++] = end;
    }
    batch(stones, light.material);
    if (at) stones.children[0].geometry.userData.pieces = blocks;
    return stones;
  }
  return draw;
}
