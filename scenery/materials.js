import * as T from 'three';
import { grainBytes } from './raster.js';

// Four tileable noise bands packed into a single lookup.
function grain() {
  const n = 512,
    bytes = grainBytes();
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
attribute float elevation;
uniform float time;
#ifdef USE_INSTANCING
  uniform highp isampler2D records;
  attribute float slot;
  attribute vec2 sheetStart;
  ivec4 recordAt(int i){
    return texelFetch(records,ivec2(i&1023,i>>10),0);
  }
#endif
void main(){
  vec4 p=vec4(position,1.);
  if(elevation>0.)p.xyz=vec3(position.x,elevation-32768.,position.y);
  N=normal; C=color; U=uv;
  #if defined(PACKED) || defined(USE_INSTANCING)
    C*=1./204.;
    U*=1./1024.;
  #endif
  #ifdef USE_INSTANCING
    bool small=sheetStart.x>0.;
    int id=int(abs(sheetStart.x))-1+(sheetStart.y>0.?int(slot):gl_InstanceID)*(small?1:3);
    ivec4 row=recordAt(id);
    vec4 rootPos;
    vec3 turn,hue;
    if(small){
      rootPos=vec4((row.xy<<16)>>16,row.xy>>16);
      turn=vec3((row.z<<16)>>16,row.z>>16,0);
      hue=vec3((ivec3(row.w)>>ivec3(0,8,16))&255)/255.;
    }else{
      rootPos=intBitsToFloat(row);
      turn=intBitsToFloat(recordAt(id+1).xyz);
      hue=intBitsToFloat(recordAt(id+2).xyz);
    }
    vec2 a=turn.xy/16384.;
    mat3 im=mat3(a.x,0.,a.y,0.,rootPos.w/16384.,0.,-a.y*(1.+turn.z),0.,a.x*(1.+turn.z));
    mat4 instanceMatrix=mat4(im);
    instanceMatrix[3].xyz=rootPos.xyz/2048.;
    p.xyz/=4096.;
    p=instanceMatrix*p;
    N=im*(normal/vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2])));
    vec3 instanceColor=hue;
    vec3 pigment=C;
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
uniform vec2 offshore;
vec2 coastUV(vec2 uv){return vec2(uv.x,(uv.y-offshore.x)*offshore.y);}
float h(vec2 p){
  return texture2D(heights,coastUV(vec2(p.x,-p.y)/168.+.5)).r*26.-3.;
}
float occlude(vec2 dir,float d,float bias){
  return smoothstep(.015,.15+.36*d,h(P.xz+dir*d)-P.y-bias);
}
// Project along the sun. A coarse lookup estimates distance to the blocker.
// Filter height comparisons, including a slope correction on tilted receivers.
// The footprint widens away from the blocker, from creases to tree shadows.
float sunHeight(vec2 uv,float lod){
  return textureLod(sunMap,coastUV(uv),lod+log2(1536./3072.)).r*26.-3.;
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
  const atlas = new T.WebGLRenderTarget(1536, 1536, { minFilter: T.LinearFilter, magFilter: T.LinearFilter });
  const lightAtlas = new T.WebGLRenderTarget(1536, 1536, {
    minFilter: T.LinearMipmapLinearFilter,
    magFilter: T.LinearFilter,
    generateMipmaps: true,
  });
  const uniforms = {
    records: { value: null },
    offshore: { value: new T.Vector2(0, 1) },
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
  function bake(renderer, scene, end = 84) {
    // Preserve one full blank row in the coarsest sampled mip (LOD 3).
    // The main image keeps exactly the same 1536-square sampling grid.
    const trim = Math.max(0, 8 * Math.floor((((84 - end) * 1536) / 168 - 9) / 8));
    atlas.setSize(1536, 1536 - trim);
    lightAtlas.setSize(1536, 1536 - trim);
    uniforms.offshore.value.set(trim / 1536, 1536 / (1536 - trim));
    const camera = new T.OrthographicCamera(-84, 84, 84, -84, 1, 50);
    camera.position.set(0, 30, 0);
    camera.up.set(0, 0, -1);
    camera.lookAt(0, 0, 0);
    // The nearest surface has the highest encoded height. MAX on
    // a single R8 channel avoids allocating a temporary depth plane.
    // Reuse the same shader and vertex layouts for the two projections.
    const shear = { value: new T.Vector2() };
    const depth = new T.ShaderMaterial({
      uniforms: { records: uniforms.records, sun: shear },
      vertexShader: 'uniform vec2 sun;\n' + vertex.replace('// deform', 'P.xz-=P.y*sun;'),
      depthTest: false,
      depthWrite: false,
      blending: T.CustomBlending,
      blendEquation: T.MaxEquation,
      side: T.DoubleSide,
      fragmentShader: `
        varying vec3 P;
        void main(){gl_FragColor=vec4((P.y+3.)/26.,0.,0.,1.);}`,
    });
    depth.transient = true;
    atlas.texture.format = lightAtlas.texture.format = T.RedFormat;
    atlas.depthBuffer = lightAtlas.depthBuffer = false;
    const background = scene.background;
    scene.background = new T.Color(0);
    scene.overrideMaterial = depth;
    function project(target) {
      renderer.setRenderTarget(target);
      renderer.getContext().viewport(0, -trim, 1536, 1536);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
    }
    project(atlas);
    // Shear horizontal coordinates before the orthographic projection so
    // the same world-space lookup works for the terrain and the river.
    shear.value = uniforms.sun.value;
    project(lightAtlas);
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
