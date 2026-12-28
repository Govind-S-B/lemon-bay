import * as T from 'three';
import { hash, smooth, mix } from './core.js';

// Four tileable noise bands packed into a single lookup. Independent of viewport.
function grain() {
  const n = 512,
    bytes = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++)
      for (let k = 0; k < 4; k++) {
        const period = 1 << (2 * k),
          mask = n / period - 1,
          i = Math.floor(x / period),
          j = Math.floor(y / period);
        const u = smooth(0, period, x % period),
          v = smooth(0, period, y % period);
        const sample = (a, b) => hash((a & mask) + k * 533, b & mask);
        bytes[(x + n * y) * 4 + k] =
          255 *
          mix(mix(sample(i, j), sample(i + 1, j), u), mix(sample(i, j + 1), sample(i + 1, j + 1), u), v);
      }
  const t = new T.DataTexture(bytes, n, n);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.generateMipmaps = true;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}

const vertex = `
varying vec3 P,N,C;
varying vec2 U;
attribute vec3 color;
uniform float time;
void main(){
  vec4 p=vec4(position,1.);
  N=normal; C=color; U=uv;
  #ifdef USE_INSTANCING
    p=instanceMatrix*p;
    mat3 im=mat3(instanceMatrix);
    N=im*(normal/vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2])));
    C*=instanceColor;
  #endif
  P=(modelMatrix*p).xyz;
  N=normalize(mat3(modelMatrix)*N);
  // deform
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`;

// All pigments below are artist-selected display RGB. The height atlas stores
// world-space occluders, including overhangs, once for the whole static grove.
const common = `
varying vec3 P,N,C;
varying vec2 U;
uniform sampler2D grain, heights, sunMap;
uniform float time, exposure;
uniform vec2 sun;
vec4 noise4(vec2 p){return texture2D(grain,p)-.5;}
float h(vec2 p){
  vec2 height=texture2D(heights,vec2(p.x,-p.y)/168.+.5).rg;
  return (height.r+height.g/255.)*26.-3.;
}
float occlude(vec2 dir,float d,float bias){
  return smoothstep(.015,.15+.36*d,h(P.xz+dir*d)-P.y-bias);
}
// Project along the sun. A coarse lookup estimates distance to the blocker.
// Filter height comparisons, including a slope correction on tilted receivers.
// The footprint widens away from the blocker, from creases to tree shadows.
float sunHeight(vec2 uv,float lod){
  #if __VERSION__ >= 300
    vec2 v=textureLod(sunMap,uv,lod).rg;
  #else
    vec2 v=texture2D(sunMap,uv,lod).rg;
  #endif
  return (v.x+v.y/255.)*26.-3.;
}
float sunlight(vec3 n) {
  vec3 p=P+n*.035;
  vec2 scale=vec2(1.,-1.)/168.;
  vec2 uv=(p.xz-p.y*sun)*scale+.5;
  float gap=max(0.,sunHeight(uv,3.25)-p.y);
  float penumbra=smoothstep(.036,2.94,gap);
  float radius=.119+.43*penumbra;
  float lod=.24+1.88*penumbra;
  float low=.035+.04*penumbra;
  float high=.156+.39*penumbra+.31*min(gap,3.16);
  vec2 tilt=-n.xz/max(.63,n.y+dot(n.xz,sun));
  vec2 dir=vec2(.917,.399);
  float shade=0.;
  #ifdef SOFT_GROUND
    const int count=16;
    // Distant crowns scatter more sunlight than low ground cover.
    float canopy=smoothstep(1.5,4.5,gap);
    radius+=.38*canopy;
    lod+=.48*canopy;
  #else
    const int count=8;
  #endif
  for(int i=0;i<count;i++){
    vec2 shift=dir*radius*sqrt((float(i)+.4)/float(count));
    float blocker=sunHeight(uv+shift*scale,lod);
    shade+=smoothstep(low,high,blocker-p.y-dot(shift,tilt));
    dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
  }
  return 1.-shade/float(count);
}
float shelter(){
  float cavity=0.;
  vec2 dir=vec2(.8,.6);
  for(int i=0;i<6;i++) {
    cavity+=occlude(dir,.34,.09)+occlude(dir,1.12,.21);
    dir=mat2(.5,.866,-.866,.5)*dir;
  }
  return cavity/12.;
}
vec3 shade(vec3 pigment,vec3 n,float wrap) {
  vec3 l=normalize(vec3(sun.x,1.,sun.y));
  float light=clamp((dot(n,l)+wrap)/(1.+wrap),0.,1.);
  float shadow=1.-sunlight(n);
  float cavity=shelter();
  vec3 ambient=vec3(.595,.608,.677)*(1.-.62*cavity)*(.88+.12*n.y);
  vec3 direct=vec3(.50,.49,.397)*exposure*light*(1.-shadow*.93);
  return pigment*(ambient+direct);
}
`;
export function palette(options) {
  const atlas = new T.WebGLRenderTarget(3072, 3072, { minFilter: T.LinearFilter, magFilter: T.LinearFilter });
  const lightAtlas = new T.WebGLRenderTarget(3072, 3072, {
    minFilter: T.LinearMipmapLinearFilter,
    magFilter: T.LinearFilter,
    generateMipmaps: true,
  });
  const uniforms = {
    grain: { value: grain() },
    heights: { value: atlas.texture },
    sunMap: { value: lightAtlas.texture },
    time: { value: 0 },
    sun: { value: new T.Vector2(options.x, options.z) },
    exposure: { value: options.strength },
  };
  function paint(fragment, extra = {}, deform = '', params = {}) {
    return new T.ShaderMaterial({
      uniforms: { ...uniforms, ...extra },
      vertexShader: vertex.replace('// deform', deform),
      fragmentShader: common + fragment,
      side: T.DoubleSide,
      ...params,
    });
  }
  function bake(renderer, scene) {
    const camera = new T.OrthographicCamera(-84, 84, 84, -84, 1, 50);
    camera.position.set(0, 30, 0);
    camera.up.set(0, 0, -1);
    camera.lookAt(0, 0, 0);
    // Both views store high and low bytes separately so that a rising
    // tide and the tiny shoots at its edge can share the same height field.
    const encodeHeight = `
      varying vec3 P;
      void main(){
        float q=clamp((P.y+3.)/26.,0.,1.)*255.;
        gl_FragColor=vec4(floor(q)/255.,fract(q),0.,1.);
      }`;
    if (renderer.capabilities.isWebGL2) atlas.texture.format = lightAtlas.texture.format = T.RGFormat;
    const depth = new T.ShaderMaterial({
      side: T.DoubleSide,
      vertexShader: vertex,
      fragmentShader: encodeHeight,
    });
    const background = scene.background;
    scene.background = new T.Color(0);
    scene.overrideMaterial = depth;
    renderer.setRenderTarget(atlas);
    renderer.render(scene, camera);
    // Shear horizontal coordinates before the orthographic projection so
    // the same world-space lookup works for the terrain and the river.
    const directional = new T.ShaderMaterial({
      uniforms: { sun: uniforms.sun },
      side: T.DoubleSide,
      vertexShader: 'uniform vec2 sun;\n' + vertex.replace('// deform', 'P.xz-=P.y*sun;'),
      fragmentShader: encodeHeight,
    });
    scene.overrideMaterial = directional;
    renderer.setRenderTarget(lightAtlas);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    directional.dispose();
    scene.overrideMaterial = null;
    scene.background = background;
    depth.dispose();
  }
  const solid = paint(`void main(){
    vec3 n=normalize(N);
    vec4 f=noise4((P.xz+P.y*vec2(.49,-.71))*.16);
    gl_FragColor=vec4(shade(C*(1.+dot(f,vec4(.15,.12,.08,.05))),n,.23),1.);
  }`);
  return { paint, bake, solid, uniforms };
}
