import * as T from 'three';
import { sampling } from '../../scenery/render.js';
import { surface as loch } from './waters/loch.js';

// The reflected ray climbs sqrt(2)*tan(48.6°) for each step in -X and -Z.
// Integrate three slightly spread sightlines at each grid vertex. The
// fragment shader can then bend the reflection without faceting the crown.
const canopy = `
uniform sampler2D heights;
uniform vec2 offshore;
float heightAt(vec2 p) {
  vec2 uv=p*vec2(1.,-1.)/168.+.5;
  uv.y=(uv.y-offshore.x)*offshore.y;
  return textureLod(heights,uv,0.).r*26.-3.;
}
vec3 reflection(vec3 point){
  vec3 path=vec3(0.);
  for(int i=0;i<18;i++){
    float k=float(i);
    float d=.158+k*(.13+.012*k);
    vec2 ray=point.xz-d;
    vec2 spread=vec2(.7071,-.7071)*(.22+.112*d);
    vec3 gap=vec3(heightAt(ray-spread),heightAt(ray),heightAt(ray+spread))-point.y-1.604*d;
    path+=smoothstep(-.145-.33*d,.216+.265*d,gap)*(1.-.105*d);
  }
  return 1.-exp(-.281*path);
}
`;

// Let the smallest ripples shift the waterline against the stones.
const swell = `
  C=reflection(P);
  vec2 q=vec2(P.x-P.z,P.x+P.z)*.70710678;
  P.y+=.0028*sin(1.31*q.y+.42*q.x+.81*time)+.0016*sin(2.77*q.y-.56*q.x-1.18*time);
`;

const lakePaint = (school, surface) =>
  sampling +
  `
uniform sampler2DArray bedDepth;
uniform vec4 crop;
uniform mat4 projectionMatrix;

// The cached landscape includes the submerged portions of the rocks.
// In an orthographic view undoing the depth projection gives the optical path.
float sounding(vec2 st){
  float floorZ=texture2D(bedDepth,tile(st)).x+crop.w;
  return (floorZ-gl_FragCoord.z)*(-2./projectionMatrix[2][2]);
}

// Small contacts need the actual stone silhouettes. The overhead map is
// several pixels per texel here and includes the high crowns as well.
float contactShadow(vec2 st,float px){
  if(U.x>4.) return 0.;
  vec2 scale=.5*crop.z*vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
  vec2 dir=vec2(.93,.368);
  float weight=0.;
  int count=px<.012?22:12;
  for(int i=0;i<count;i++){
    float t=(float(i)+.5)/float(count);
    vec2 tap=dir*(.009+.086*t)+vec2(.014,.019);
    // Positive screen Y climbs the sloping plane of equal water depth.
    float dz=sounding(clamp(st+scale*tap,vec2(0.),vec2(1.)))-.882*tap.y;
    weight+=(1.-t*t)*(1.-smoothstep(-.05,.045,dz));
    dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
  }
  return 1.5*weight/float(count);
}

float stroke(float d,float width,float px){
  float r=max(width,.76*px);
  return (1.-smoothstep(.06*r,r,abs(d)))*width/r;
}

// Soft penumbra on the bed. Reflected foliage remains on the surface.
float transmittedLight(vec2 bend){
  vec2 uv=(P.xz+bend-P.y*sun)*vec2(1.,-1.)/168.+.5;
  float close=smoothstep(.09,1.6,sunHeight(uv,3.35)-P.y);
  vec2 d=vec2(.24,.07)/168.;
  float boughs=sunHeight(uv+d,3.82)+sunHeight(uv-d,3.82);
  d=vec2(-d.y,d.x);
  boughs+=sunHeight(uv+d,3.82)+sunHeight(uv-d,3.82);
  float crown=smoothstep(.04,3.69,.25*boughs-P.y);
  return 1.-.24*close-.76*crown;
}

// A fish breaks the surface. Two fading crescents spread from a new
// point on each visit. Coordinates are on the lake plane, before projection.
float rise(vec2 p,float tick,float period,float px){
  float age=mod(tick,period);
  if(age>3.4) return 0.;
  p-=vec2(.87,.55)*sin(floor(tick/period)*vec2(2.43,3.89));
  float r=length(p);
  if(r>2.35) return 0.;
  float drift=.023*sin(p.x*4.8+age)+.017*sin(5.4*p.y-.65*age);
  float wave=r-age*(.94-.092*age)+drift*smoothstep(.18,1.2,r);
  float width=.023+.013*age;
  float arc=.14+.86*abs(dot(p,vec2(.39,.92)))/max(.01,r);
  arc*=.81+.19*sin(p.y*6.3+2.7*p.x+age);
  float light=stroke(wave,width,px)-.54*stroke(wave+.052,width+.008,px);
  light+=.58*stroke(wave+.154,width,px)*smoothstep(.18,.57,age);
  return arc*light*smoothstep(.0,.22,age)*(1.-smoothstep(.6,3.4,age));
}

${school}
${surface}`;

const clear = 'vec3 shoalOfFish(vec3 water, vec2 q, float depth, float px, vec2 distortion){return water;}';

export function lake(water, pal, land, school = clear, style = {}, extra) {
  const bedDepth = { value: null, crop: { value: null }, page: { value: null } };
  const material = pal.paint(
    lakePaint(school, style.surface || loch),
    { bedDepth, crop: bedDepth.crop, page: bedDepth.page, ...extra },
    swell + (style.deform || ''),
    {
      transparent: true,
      depthWrite: false,
      blending: T.CustomBlending,
      blendAlpha: 0.46,
    },
  );
  material.vertexShader = canopy + (style.vertex || '') + material.vertexShader;

  // Align the quarter-cell grid to the camera to bound the animated area
  // tightly. The spare half-cell is buried beneath the sloping bank.
  const step = 0.25,
    u0 = 5,
    v0 = -41,
    cols = 164,
    rows = 118;
  const stride = cols + 1,
    count = stride * (rows + 1);
  const positions = new Float32Array(3 * count);
  const distance = new Float32Array(count);
  const indices = [];
  const channel = [];
  for (let j = 0; j <= rows; j++) {
    const v = v0 + j * step;
    let left = Infinity,
      right = -Infinity;
    for (let i = 0; i <= cols; i++) {
      const a = j * stride + i,
        u = u0 + i * step;
      const x = (u + v) * Math.SQRT1_2,
        z = (v - u) * Math.SQRT1_2;
      positions[3 * a] = x;
      positions[3 * a + 1] = land.level;
      positions[3 * a + 2] = z;
      distance[a] = -land.shore(x, z);
      if (!j || !i) continue;
      const b = a - stride;
      if (Math.max(distance[a], distance[a - 1], distance[b], distance[b - 1]) < -0.5) continue;
      indices.push(b - 1, a - 1, b, b, a - 1, a);
      left = Math.min(left, u - step);
      right = u;
    }
    if (left < right)
      channel.push([
        left * Math.SQRT2,
        right * Math.SQRT2,
        (v - step) * Math.SQRT2,
        v * Math.SQRT2,
        land.level - 0.005,
        land.level + 0.005,
      ]);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new T.BufferAttribute(distance, 1));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  geometry.boundingSphere.radius += 0.005;
  const mesh = new T.Mesh(geometry, material);
  mesh.name = 'Tarn • reflected banks and rising fish';
  water.add(mesh);
  Object.assign(water.userData, { waterline: 0, littoral: [], channel });
  return bedDepth;
}
