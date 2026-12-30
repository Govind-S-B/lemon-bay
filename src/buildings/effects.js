import * as T from '../../vendor/three.module.js';
import { TAU, smooth } from '../rendering/meshes.js';
import { LAMP } from '../rendering/geometry.js';
import { sweep } from './sculpt.js';

const spriteVertex = `
  out vec2 st;
  void main(){
    st=uv*2.-1.;
    vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
    // Preserve the parent's winding when a mirrored workshop turns a
    // billboard toward the camera. Smoke and firelight stay front-facing.
    mat3 axes=mat3(modelMatrix);
    float hand=sign(dot(cross(axes[0],axes[1]),axes[2]));
    center.xy+=position.xy*vec2(hand*length(axes[0]),length(axes[1]));
    gl_Position=projectionMatrix*center;
  }`;
const spriteFragment = `
  in vec2 st;
  uniform float opacity;
  uniform bool glowing;
  void main(){
    if(glowing){
      float d=length(st);
      frag=vec4(1.,.49,.025,opacity*pow(max(0.,1.-d),2.3));
      return;
    }
    vec2 u=st;
    float d=min(length(u-vec2(-.28,.12))-.52,length(u-vec2(.26,-.06))-.58);
    d=min(d,length(u-vec2(.02,.38))-.43);
    d=min(d,length(u-vec2(-.23,-.31))-.38);
    float a=opacity*(1.-smoothstep(-.12,.145,d));
    frag=vec4(mix(vec3(.654,.612,.589),vec3(1.,.96,.843),.5+.57*st.y),a);
  }`;
function sprite(node, glowing = false) {
  const m = new T.ShaderMaterial({
    vertexShader: spriteVertex,
    fragmentShader: spriteFragment,
    uniforms: { opacity: { value: 1 }, glowing: { value: glowing } },
    blending: glowing ? T.AdditiveBlending : T.NormalBlending,
    transparent: true,
    depthWrite: false,
  });
  // A restored village owns fresh arrays after the last upload released them.
  let scene = node;
  while (scene.parent) scene = scene.parent;
  const p = new T.Mesh((scene.spritePlane ??= new T.PlaneGeometry(1, 1)), m);
  p.renderOrder = 5;
  p.userData.decor = true;
  node.add(p);
  return p;
}
export function smoke(parent, x, y, z, amount) {
  const parts = Array.from({ length: 5 }, () => sprite(parent));
  return (time) => {
    parts.forEach((p, i) => {
      const f = (time * 0.37 + i / parts.length) % 1;
      const size = amount * (0.33 + 0.83 * Math.sqrt(f));
      p.position.set(
        x - 0.79 * f * f + 0.135 * f * Math.sin(time * 2.3 + i),
        y + amount * (f * 1.85 + 0.05),
        z + 0.36 * f,
      );
      p.scale.set(size, size * (0.87 + f * 0.25), size);
      p.material.uniforms.opacity.value = 0.53 * Math.min(1, 8 * f) * (1 - f * f);
    });
  };
}

// A short, low ring of dust kicked up by a landing, in plot-local space.
export function settle(parent) {
  const cloud = new T.Group();
  parent.add(cloud);
  const parts = Array.from({ length: 10 }, () => sprite(cloud));
  cloud.play = (elapsed) => {
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i],
        u = (elapsed - 0.084 - 0.024 * (i % 4)) / 0.523;
      p.visible = u > 0 && u < 1;
      if (!p.visible) continue;
      const a = ((i + 0.39) * TAU) / parts.length,
        r = 1.4 + 1.031 * Math.sqrt(u);
      p.position.set(Math.cos(a) * r, 0.112 + 0.396 * u, Math.sin(a) * r);
      p.scale.setScalar(0.411 + 0.661 * u);
      p.material.uniforms.opacity.value = 0.51 * (1 - u) * Math.min(1, 10 * u);
    }
  };
  return cloud;
}
export function glow(parent, x, y, z, size) {
  const p = sprite(parent, true);
  p.position.set(x, y, z);
  p.scale.setScalar(size);
  return (intensity) => (p.material.uniforms.opacity.value = intensity);
}

export function flame(parent, x, z, h, side, heat) {
  const path = [
    [x, 0, z, 0.046, 0.037],
    [x - side * 0.012, h * 0.41, z, 0.038, 0.038],
    [x + side * 0.009, h * 0.793, z - 0.014, 0.017, 0.021],
    [x - side * 0.018, h, z - 0.032, 0.001, 0.001],
  ];
  const fire = sweep(parent, 0xff9224, path, LAMP, { steps: 2, sides: 6 });
  const { color, position } = fire.userData.shape.attributes;
  for (let i = 0; i < color.count; i++) {
    const hot = heat * (1 - smooth(0.31, 1, position.getY(i) / h));
    color.setXYZ(i, 0.769 + hot * 0.311, 0.237 + 1.06 * hot, 0.386 + 1.53 * hot);
  }
}
