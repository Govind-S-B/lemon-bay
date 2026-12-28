import * as T from 'three';
import { random } from '../scenery/core.js';
import { fieldstone } from './objects/joinery.js';
import { batch, group } from './objects/kit.js';
import { rock } from './objects/details.js';

// One soft distance field for all paths. Taking the maximum keeps the
// colour at intersections identical to the middle of a lane.
const side = 1152,
  span = 48,
  ratio = side / span;
function roadField(bytes, trails) {
  bytes.fill(0);
  function stroke(a, b, r) {
    const [x, z] = a,
      dx = b[0] - x,
      dz = b[1] - z;
    const inv = 1 / Math.max(0.000001, dx * dx + dz * dz);
    const first = (v) => Math.max(0, Math.floor(side * 0.5 + ratio * (v - r)));
    const last = (v) => Math.min(side - 1, Math.ceil(side * 0.5 + ratio * (v + r)));
    const x0 = first(Math.min(x, b[0])),
      x1 = last(Math.max(x, b[0]));
    const z0 = first(Math.min(z, b[1])),
      z1 = last(Math.max(z, b[1]));
    for (let i = z0; i <= z1; i++) {
      const v = (i + 0.5) / ratio - span / 2 - z;
      for (let j = x0; j <= x1; j++) {
        const u = (j + 0.5) / ratio - span / 2 - x;
        const t = Math.min(1, Math.max(0, (u * dx + v * dz) * inv));
        const d = Math.sqrt((u - t * dx) ** 2 + (v - t * dz) ** 2);
        const k = i * side + j;
        if (d < r) bytes[k] = Math.max(bytes[k], Math.round(255 * (1 - d / r)));
      }
    }
  }
  for (const { line, width } of trails) {
    const pts = line.points;
    for (let j = 1; j < pts.length; j++) stroke(pts[j - 1], pts[j], width * 1.197);
  }
}

const wear = `
varying vec2 X;
uniform sampler2D grain,routes;
void main(){
  float height=texture2D(routes,X/48.+.5).r;
  if(height<.015)discard;
  vec4 macro=texture2D(grain,X*.067)-.5;
  vec4 grainy=texture2D(grain,X*.291)-.5;
  float d=height+dot(macro,vec4(.044,.048,.13,.159))+dot(grainy,vec4(.08,.201,.182,.121));
  float middle=smoothstep(.23,.855,d);
  vec3 earth=mix(vec3(.69,.704,.237),vec3(.809,.727,.338),middle*.86);
  float spots=dot(macro,vec4(.053,.101,.138,.087))+dot(grainy,vec4(.077,.08,.061,.14));
  vec3 base=mix(vec3(.553,.616,.179),earth,smoothstep(.1,.489,d));
  gl_FragColor=vec4(base+spots,.431*smoothstep(.169,.667,d)*smoothstep(.01,.171,height));
}`;
export function lanes(scene, light) {
  const field = new Uint8Array(side * side);
  const mask = new T.DataTexture(field, side, side, T.RedFormat);
  mask.magFilter = T.LinearFilter;
  mask.minFilter = T.LinearFilter;
  const path = new T.Mesh(
    new T.PlaneGeometry(span, span),
    new T.ShaderMaterial({
      uniforms: { grain: light.material.uniforms.grain, routes: { value: mask } },
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 X;
      void main(){vec4 p=modelMatrix*vec4(position,1.);X=p.xz;gl_Position=projectionMatrix*viewMatrix*p;}`,
      fragmentShader: wear,
    }),
  );
  path.rotation.x = -Math.PI / 2;
  path.position.y = 0.009;
  path.renderOrder = -4.5;
  path.userData.decor = true;
  scene.add(path);
  let stones;
  function draw(plan) {
    roadField(field, plan.trails);
    mask.needsUpdate = true;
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
    batch(stones, light.material);
  }
  return draw;
}
