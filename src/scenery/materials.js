import * as T from '../../vendor/three.module.js';
import { grainBytes } from './raster.js';

// Four tileable noise bands packed into a single lookup.
function grain() {
  const n = 512,
    bytes = grainBytes();
  const t = new T.DataTexture(bytes, n, n);
  t.tileable = true;
  t.generateMipmaps = true;
  t.linear = true;
  t.needsUpdate = true;
  return t;
}

const vertex = `
out vec3 P,N,C;
out vec2 U;
in vec3 color;
#ifdef FIELD
  uniform highp isampler2D relief;
  in vec2 anchor;
#endif
uniform float time;
#ifdef USE_INSTANCING
  uniform highp isampler2D records;
  in float slot;
  in vec3 sheetStart;
  ivec4 recordAt(int i){
    return texelFetch(records,ivec2(i&1023,i>>10),0);
  }
#endif
void main(){
  vec4 p=vec4(position,1.);
  #ifdef FIELD
    ivec2 at=clamp(ivec2(anchor+position.xy),ivec2(0),ivec2(672));
    ivec2 height=texelFetch(relief,at,0).rg;
    p.xz=vec2(at)*.25-84.;
    p.y=float(height.x&32767)*(1./2048.);
  #endif
  N=normal; C=color; U=uv;
  #if defined(PACKED) || defined(USE_INSTANCING)
    C*=1./204.;
    U*=1./1024.;
  #endif
  #ifdef USE_INSTANCING
    bool small=sheetStart.x>0.;
    int i=sheetStart.y>0.?int(slot):gl_InstanceID;
    int stride=int(sheetStart.z);
    int id=int(abs(sheetStart.x))-1+(small?i:stride>0?stride*i:(5*i)>>1);
    ivec4 row=recordAt(id);
    vec4 rootPos;
    vec3 turn,hue;
    if(small){
      rootPos=vec4((row.xy<<16)>>16,row.xy>>16);
      turn=vec3((row.z<<16)>>16,row.z>>16,0);
      hue=vec3((ivec3(row.w)>>ivec3(0,8,16))&255)/255.;
    }else if(stride==2){
      ivec4 light=recordAt(id+1);
      rootPos=intBitsToFloat(row);
      turn=intBitsToFloat(light.xyz);
      hue=vec3(intBitsToFloat(light.w));
    }else{
      // Attached pieces store a float offset into their crown's transform.
      bool odd=(i&1)!=0;
      ivec4 ink=row;
      if(stride==1){
        odd=(ink.x&2)!=0;
        id=ink.x>>2;
        row=recordAt(id);
      }
      ivec4 mid=recordAt(id+1), tail=recordAt(id+2);
      rootPos=intBitsToFloat(odd?ivec4(row.zw,mid.xy):row);
      turn=intBitsToFloat(odd?ivec3(mid.zw,tail.x):mid.xyz);
      hue=stride<0?vec3(0.):intBitsToFloat(stride==1?ink.yzw:odd?tail.yzw:ivec3(mid.w,tail.xy));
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
in vec3 P,N,C;
in vec2 U;
uniform sampler2D grain, heights, sunMap;
uniform float time, exposure;
uniform vec2 sun;
vec4 noise4(vec2 p){return texture(grain,p)-.5;}
float h(vec2 p){
  return texture(heights,vec2(p.x,-p.y)/168.+.5).r*26.-3.;
}
float occlude(vec2 dir,float d,float bias){
  return smoothstep(.015,.15+.36*d,h(P.xz+dir*d)-P.y-bias);
}
// Project along the sun. A coarse lookup estimates distance to the blocker.
// Filter height comparisons, including a slope correction on tilted receivers.
// The footprint widens away from the blocker, from creases to tree shadows.
float sunHeight(vec2 uv,float lod){
  return textureLod(sunMap,uv,lod+log2(1536./3072.)).r*26.-3.;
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
  const atlas = new T.WebGLRenderTarget(1536, 1536);
  const lightAtlas = new T.WebGLRenderTarget(1536, 1536, { generateMipmaps: true });
  const uniforms = {
    records: { value: null },
    grain: { value: grain() },
    heights: { value: atlas.texture },
    sunMap: { value: lightAtlas.texture },
    time: { value: 0 },
    sun: { value: new T.Vector2(options.x, options.z) },
    exposure: { value: options.strength },
  };
  function paint(fragment, extra = {}, deform = '', declarations = '', params = {}) {
    return new T.ShaderMaterial({
      uniforms: { ...uniforms, ...extra },
      vertexShader: declarations + vertex.replace('// deform', deform),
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
    // The nearest surface has the highest encoded height. MAX on
    // a single R8 channel avoids allocating a temporary depth plane.
    // Reuse the same shader and vertex layouts for the two projections.
    const shear = { value: new T.Vector2() };
    const depth = new T.ShaderMaterial({
      uniforms: { records: uniforms.records, relief: uniforms.relief, sun: shear },
      vertexShader: 'uniform vec2 sun;\n' + vertex.replace('// deform', 'P.xz-=P.y*sun;'),
      depthTest: false,
      depthWrite: false,
      blending: T.CustomBlending,
      blendEquation: T.MaxEquation,
      side: T.DoubleSide,
      fragmentShader: `
        in vec3 P;
        void main(){frag=vec4((P.y+3.)/26.,0.,0.,1.);}`,
    });
    depth.transient = true;
    atlas.texture.format = lightAtlas.texture.format = T.RedFormat;
    atlas.depthBuffer = lightAtlas.depthBuffer = false;
    const background = scene.background;
    scene.background = new T.Color(0);
    scene.overrideMaterial = depth;
    function project(target) {
      renderer.setRenderTarget(target);
      renderer.getContext().viewport(0, 0, 1536, 1536);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
    }
    project(atlas);
    // Shear horizontal coordinates before the orthographic projection so
    // the same world-space lookup works for all of Glade.
    shear.value = uniforms.sun.value;
    project(lightAtlas);
    scene.overrideMaterial = null;
    scene.background = background;
    depth.dispose();
  }
  const solid = paint(`void main(){
    vec3 n=normalize(N);
    vec4 f=noise4((P.xz+P.y*vec2(.49,-.71))*.16);
    frag=vec4(shade(C*(1.+dot(f,vec4(.15,.12,.08,.05))),n,.23),1.);
  }`);
  return { paint, bake, solid, uniforms };
}
