import * as T from 'three';
import { vec, TAU } from '../../scenery/core.js';

const spriteVertex = `
  varying vec2 st;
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
const puff = `
  varying vec2 st;
  uniform float opacity;
  void main(){
    vec2 u=st;
    float d=min(length(u-vec2(-.28,.12))-.52,length(u-vec2(.26,-.06))-.58);
    d=min(d,length(u-vec2(.02,.38))-.43);
    d=min(d,length(u-vec2(-.23,-.31))-.38);
    float a=opacity*(1.-smoothstep(-.12,.145,d));
    gl_FragColor=vec4(mix(vec3(.654,.612,.589),vec3(1.,.96,.843),.5+.57*st.y),a);
  }`;
const glint = `
  varying vec2 st;
  uniform float opacity;
  uniform vec3 tint;
  void main(){
    float d=length(st);
    float halo=1.-smoothstep(.0,1.,d);
    float star=pow(abs(st.x),.47)+pow(abs(st.y),.47);
    gl_FragColor=vec4(tint,(halo*halo*.31+1.-smoothstep(.8,1.,star))*opacity);
  }`;
const light = `
  varying vec2 st;
  uniform float opacity;
  uniform vec3 tint;
  void main(){
    float d=length(st);
    gl_FragColor=vec4(tint,opacity*pow(max(0.,1.-d),2.3));
  }`;
function sprite(node, frag, color) {
  const m = new T.ShaderMaterial({
    vertexShader: spriteVertex,
    fragmentShader: frag,
    uniforms: { opacity: { value: 1 }, tint: { value: color } },
    blending: frag === puff ? T.NormalBlending : T.AdditiveBlending,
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
export function smoke(parent, x, y, z, amount = 1) {
  const parts = Array.from({ length: 5 }, () => sprite(parent, puff));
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
  const parts = Array.from({ length: 10 }, () => {
    const p = sprite(parent, puff);
    p.visible = false;
    return p;
  });
  let running = false;
  return (elapsed) => {
    if ((elapsed > 0.69 || elapsed < 0) && !running) return;
    running = elapsed < 0.69;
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
}
export function glow(parent, x, y, z, size, color = vec(1, 0.49, 0.025)) {
  const p = sprite(parent, light, color);
  p.position.set(x, y, z);
  p.scale.setScalar(size);
  return (intensity) => (p.material.uniforms.opacity.value = intensity);
}
export function gleam(parent, x, y, z, size, offset = 0, color = vec(1, 0.904, 0.534)) {
  const p = sprite(parent, glint, color);
  p.position.set(x, y, z);
  return (t) => {
    const h = Math.max(0, Math.sin(TAU * ((0.276 * t + offset) % 1))) ** 8;
    p.visible = h > 0.004;
    p.scale.setScalar(size * (0.27 + 0.73 * h));
    p.material.uniforms.opacity.value = h * 0.94;
  };
}
