import * as T from 'three';
import { grainBytes as fallback } from './fallback.js';
import { pipeline, prefix } from '../engine.js';

// The 16-row grain kernel is generated from kernels/grain.wat.
// Keep a JS generator for clients with restricted WebAssembly.
function compile(s) {
  return new WebAssembly.Module(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)));
}
let noise,
  grainBytes = makeGrain;
try {
  noise = compile(
    'AGFzbQEAAAABCwJgAn9/AXxgAX8AAwMCAAEFBAEBAQEHCQIBbQIAAWYAAQrtAgI9AQF/IABBsc/ZsgFsIAFBr9bTvgJsaiECIAIgAkENdnNB4b7G3wRsIQIgAiACQRB2c7hEAAAAAADgbz6iC6wCAgh/BHwDQCACIAJBAnZB/wNxIAAgAkELdmoQAPwCOgAAIAJBBGoiAkGAgAJJDQALA0AgByAHIAdsQYAGIAdrbLhEAAAAAAAAUD6iOQOAgAIgB0EIaiIHQYAESQ0ACwNAIAFBAWoiASECQYAEIAFBAmx2IgZBAWshAwNAIAAgAkELdmogBmwiB0EJdiEFIAdB/wNxKwOAgAIhDEEAIQQDQCAKIQlBlQQgAWwgBCADcWoiCCAFEAAhCiAKIAwgCCAFQQFqIANxEAAgCqGioCEKIAQEQCAKIAmhIQtBACEHA0AgAiAJIAsgBysDgIACoqD8AjoAACAHIAZqIQcgAkEEaiECIAdBgARJDQALCyAEQQFqIgQgBk0NAAsgAkGAgAJJDQALIAFBA0kNAAsL',
  );
} catch {
  grainBytes = fallback;
}

export { grainBytes };

function makeGrain(bytes = new Uint8Array(1 << 20)) {
  const { f, m } = new WebAssembly.Instance(noise).exports;
  const strip = new Uint8Array(m.buffer, 0, 32768);
  for (let y = 0; y < 512; y += 16) {
    f(y);
    bytes.set(strip, y * 2048);
  }
  return bytes;
}

// Draw directly into the final texture. The only temporary GL allocation
// besides the program and framebuffer is one packed record per mark.
function cook(renderer, size, ink, vertex, fragment, data) {
  const gl = renderer.getContext();
  const target = new T.WebGLRenderTarget(size, size, {
    depthBuffer: false,
    generateMipmaps: true,
    format: T.RedFormat,
    minFilter: T.LinearMipmapLinearFilter,
  });
  const t = target.texture;
  if (size === 512) t.wrapS = t.wrapT = T.RepeatWrapping;
  renderer.setRenderTarget(target);
  renderer.clear({ r: ink / 255, g: 0, b: 0 });
  const { program } = pipeline(gl, prefix + vertex, prefix + fragment);
  gl.useProgram(program);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.enable(gl.BLEND);
  gl.blendEquation(gl.FUNC_ADD);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  if (size > 512) {
    gl.vertexAttrib4f(1, 0, 0, 0, 0);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 25 * 338 * 6);
  }
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);
  for (let i = 0; i < 2; ++i) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 4, gl.SHORT, false, 16, i * 8);
    gl.vertexAttribDivisor(i, 1);
  }
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, data.length / 8);
  gl.disable(gl.BLEND);
  gl.deleteVertexArray(vao);
  gl.deleteBuffer(buf);
  gl.useProgram(null);
  gl.deleteProgram(program);
  renderer.setRenderTarget(null);
  return t;
}

const corner = 'vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.';

// A short pair stores the origin in sixteenths of a texel. The two local
// axes use 1/256 texel steps. Opacity sign selects the canopy pigment wash.
export function raster(renderer, size, count) {
  const data = new Int16Array(count * 8);
  let n = 0;
  function mark(x, y, dx, dy, u, v, tone, opacity) {
    data[n++] = Math.round(x * 16);
    data[n++] = Math.round(y * 16);
    data[n++] = Math.round(dx * 256);
    data[n++] = Math.round(dy * 256);
    data[n++] = Math.round(u * 256);
    data[n++] = Math.round(v * 256);
    data[n++] = tone;
    data[n++] = Math.round(opacity * 8192);
  }
  function texture() {
    const grass = size === 512;
    return cook(
      renderer,
      size,
      grass ? 117 : 120,
      `
      layout(location=0) in vec4 A;
      layout(location=1) in vec4 B;
      flat out vec4 a,b;
      out vec2 p;
      ${grass ? '' : scatter}
      void main(){
        a=A/vec4(16,16,256,256);
        b=B/vec4(256,256,1,8192);
        ${
          grass
            ? ''
            : `if(B.z==0.) {
          stamp();
          a*=${size / 1920};
          b.xy*=${size / 1920};
        }`
        }
        vec2 c=${corner};
        p=${grass ? 'a.zw*.5+c*(abs(a.zw)*.5+vec2(b.x,0.)+8.)' : 'c*(.56*abs(a.zw)+abs(b.xy)+1.)'};
        gl_Position=vec4(((p+a.xy)*${2 / size}-1.)*vec2(1.,${grass ? '-1.' : '1.'}),0.,1.);
      }`,
      `
      flat in vec4 a,b;
      in vec2 p;
      out vec4 color;
      float sat(float d){return clamp(d,0.,1.);}
      void main(){
        vec2 d=a.zw;
        ${grass ? blade : leaf}
        color=vec4(ink/255.,0.,0.,alpha);
      }`,
      data,
    );
  }
  return { mark, texture };
}

// Each cluster consumes 39 LCG samples, three shared and six per dab.
// Compose the affine step by squaring so every GPU instance can seek
// directly to its position in the deterministic JS random stream.
// The leaf artwork uses a 384 px coordinate system. Project both
// axes and origins to the selected atlas resolution together.
const scatter = `
  uint s;
  void jump(int n){
    uint k=1664525u,j=1013904223u;
    for(;n>0;n>>=1){
      if((n&1)!=0)s=k*s+j;
      j*=k+1u;
      k*=k;
    }
  }
  float r(){
    s=1664525u*s+1013904223u;
    return float(s)/4294967296.;
  }
  void stamp(){
    int i=gl_InstanceID,m=i/2028;
    s=uint(6103+431*m);
    jump(i%2028/6*39);
    float h=6.2831853*r();
    float l=sqrt(r())*171.648;
    float tone=100.+44.*r();
    jump(i%6*6);
    a.xy=vec2(m%5,m/5)*384.+192.+vec2(cos(h),sin(h))*l;
    a.x+=36.*r()-18.;
    a.y+=36.*r()-18.;
    h+=3.*r()-1.5;
    float w=1.7+2.73*r();
    a.zw=vec2(cos(h),sin(h))*(5.+10.*r());
    b=vec4(vec2(sin(h),-cos(h))*w,round(tone+28.*r()-14.),1.);

  }`;

// The left quadratic of a blade can be inverted at its scanline. Extend
// each end along its tangent so the shadow has a sharp mitered tip.
const blade = `
    float t=sat(dot(p,d)/dot(d,d));
    float y=p.y/d.y;
    float q=2.*sat(y)/(1.3+sqrt(1.69-1.2*sat(y)));
    float w=b.x,r=(d.x-w)/d.y,l=(.66*d.x+2.*q*(.34*d.x+w))/(d.y*(1.3-.6*q));
    float x=-w+q*(.66*d.x+q*(.34*d.x+w))+l*d.y*(y-sat(y));
    float e=min(-p.y,min((p.x-x)*inversesqrt(1.+l*l),(w+p.y*r-p.x)*inversesqrt(1.+r*r)));
    float h=.55*sat(e+1.3),k=sat(e+.5);
    float ink=mix(25.*h,mix(65.,b.z,sat(t/.92)),k);
    float alpha=mix(h,1.,k);`;

// Implicit approximation of the shared shield outline. Derivatives keep
// its painted edge one texel wide independent of scale or orientation.
const leaf = `
    vec2 uv=inverse(mat2(b.xy,d))*p;
    float u=uv.x,v=uv.y;
    float e=min(.53-abs(v-.02),.966-u*u+v*(-.1+v*(-5.27-.24*u+v*(.74+6.07*v))));
    float alpha=abs(b.w)*sat(.5+e/max(.001,length(vec2(dFdx(e),dFdy(e)))));
    float t=sat(dot(p+.51*d,1.062*d+.064*b.xy)/dot(1.062*d+.064*b.xy,1.062*d+.064*b.xy));
    float light=t<.54?-27.+72.222*t:t<.884?12.+(t-.54)/.344:13.-232.759*(t-.884);
    float ink=alpha*(b.z+(b.w<0.?light:0.));`;
