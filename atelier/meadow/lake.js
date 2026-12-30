import * as T from 'three';
import { sampling } from '../../scenery/render.js';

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

// A ripple can lift the edge of the pool a little, but never over a lily pad.
const swell = `
  C=reflection(P);
  vec2 q=vec2(P.x-P.z,P.x+P.z)*.70710678;
  P.y+=.0028*sin(1.31*q.y+.42*q.x+.81*time)+.0016*sin(2.77*q.y-.56*q.x-1.18*time);
`;

const lakePaint = sampling + `
uniform sampler2DArray bedDepth;
uniform vec4 crop;
uniform mat4 projectionMatrix;

// The cached landscape includes the submerged portions of stones and reeds.
// In an orthographic view undoing the depth projection gives the optical path.
float sounding(vec2 st){
  float floorZ=texture2D(bedDepth,tile(st)).x+crop.w;
  return (floorZ-gl_FragCoord.z)*(-2./projectionMatrix[2][2]);
}

// Small contacts need the actual leaf silhouettes. The overhead map is
// several pixels per texel here and includes the high crowns as well.
float shadeUnderLeaf(vec2 st,float px){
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

// Short, tapered sky glints with varying lengths and uncorrelated lifetimes.
float glint(vec2 p,float px){
  vec2 cell=vec2(2.63,.57);
  vec2 id=floor(p/cell);
  vec2 q=p-(id+.5)*cell;
  vec2 key=mat2(73.,147.,-19.,88.)*id;
  vec4 seed=texelFetch(grain,ivec2(mod(key,512.)),0);
  float phase=6.28*seed.x+time*(.94+.92*seed.w);
  float pulse=smoothstep(.44,1.,cos(phase));
  q-=vec2(.81,.32)*(seed.yz-.5)+vec2(.087,.023)*sin(phase);
  float u=q.x/(.16+.62*seed.w);
  float taper=max(0.,1.-u*u);
  float d=q.y+.022*u*(seed.z-.5)+.019*u*u;
  float ray=(.54*stroke(d,.018+.061*taper,px)+.30*stroke(d,.123,px))*taper;
  float echo=stroke(d+.102*sign(seed.z-.5),.041,px)*max(0.,1.-3.*(u+.29)*(u+.29));
  ray+=.49*echo*smoothstep(.54,.86,seed.y);
  return ray*pulse*(.4+.6*seed.z);
}

void main(){
  // The broad blue pool is sheltered on the left. Warm shallows catch
  // light around the meadow side. Keep these pigments anchored to the bed.
  vec2 q=vec2(P.x-P.z,P.x+P.z)*.70710678;
  float px=fwidth(q.y);
  vec2 st=gl_FragCoord.xy/vec2(page.x,textureSize(bedDepth,0).y)*crop.z+crop.xy;
  float depth=max(0.,sounding(st));
  vec4 bed=noise4(P.xz*.0087);
  float basin=U.x*(1.+.52*bed.a+.27*bed.b)+.37*bed.g;
  vec3 rim=vec3(.539,.828,.695);
  vec3 jade=vec3(.175,.685,.664);
  vec3 blue=mix(vec3(.083,.332,.49),vec3(.121,.446,.604),smoothstep(13.,39.,q.x));
  vec3 water=mix(rim,jade,smoothstep(-.42,1.83,basin));
  water=mix(water,blue,smoothstep(.8,6.6,basin));
  water+=vec3(.075,.064,.048)*(bed.a+.45*bed.b);

  vec2 p=q;
  p.y+=.081*sin(.73*q.x+.38*time)+.036*sin(2.13*q.x-.74*time+.81*q.y);
  vec4 broad=noise4(p*vec2(.009,.043)+vec2(.0014,-.0048)*time);
  vec4 fine=noise4(p*vec2(.024,.146)+vec2(-.003,.014)*time);
  float fold=.073*broad.b+.031*fine.b+.024*broad.g+.019*fine.g;
  water+=vec3(.71,.935,1.)*fold;

  // Warm underwater glazes follow the moving light rather than the shelf.
  vec2 shoal=P.xz*.029+.0047*broad.gb;
  vec4 sift=noise4(shoal+.0014*time);
  vec4 pool=noise4(shoal.yx*1.31-.0012*time+.009*sift.bg);
  float caustic=1.-smoothstep(.012,.115,abs(sift.b-.72*pool.b+.14*sift.g));
  float shoals=smoothstep(.09,.51,depth)*(1.-smoothstep(.51,2.63,depth));
  caustic*=smoothstep(-.29,.33,pool.a+.41*bed.a);
  water+=vec3(.116,.115,.069)*shoals*(.53*sift.b+.31*pool.b+.34*caustic);

  // Thin undulations cross both the shadow on the bed and the reflected
  // canopy. On the bright face of each wave the lake shows through.
  vec4 curl=noise4((p+.125*fine.ab)*vec2(.017,.096)+vec2(.19,.74)+vec2(-.001,.0098)*time);
  float reach=smoothstep(.03,1.12,depth);
  float drift=.69*curl.b+.35*fine.b+.18*broad.g;
  vec2 bend=vec2(.7071,-.7071)*drift+.14*curl.g+.18*broad.b;
  float day=transmittedLight(reach*bend);
  float slope=clamp(.5+1.46*drift+.22*fine.a,.03,.97);
  float mirror=mix(mix(C.x,C.y,slope),mix(C.y,C.z,slope),slope);
  float flash=smoothstep(.074,.47,curl.b+.25*curl.g-.41*fine.b);
  float breaks=reach*(.52*flash+.29*smoothstep(.17,.49,fine.b+.43*broad.g));
  vec3 under=mix(water,vec3(.078,.269,.271),.65*mirror);
  under*=mix(vec3(.62,.765,.81),vec3(1.),day);
  water=mix(under,water,breaks);
  water+=vec3(.045,.08,.091)*breaks*(1.-day*(1.-mirror));

  // Cool contact shade around floating leaves, reed stems and granite.
  water*=1.-.54*shadeUnderLeaf(st,px);
  float thread=stroke(depth-.095+.068*fine.b,.036,px);
  water+=vec3(.137,.142,.117)*thread*smoothstep(-.25,.37,broad.b);

  // A loose lane of sunlight crosses the bowl. Leave quiet water between
  // the glints, especially by the beds of rushes.
  float lane=(q.x+.47*(q.y+23.)-31.)*.143;
  float sun=exp(-lane*lane)*smoothstep(-.51,.25,broad.a+.7*bed.b);
  float sky=day*(1.-.75*mirror)*smoothstep(.24,2.6,U.x);
  float ripple=smoothstep(.25,.47,fine.b+.23*broad.g);
  float gleam=glint(p,px);
  water+=vec3(.92,.98,1.)*sky*(.061*sun+.073*ripple*(.14+sun)+gleam*(.07+.46*sun));
  float rings=rise(q-vec2(20.8,-27.5),time+1.,12.7,px)
             +rise(q-vec2(31.2,-24.1),time+6.3,15.1,px)
             +rise(q-vec2(37.3,-20.2),time+9.1,13.8,px);
  water+=vec3(.213,.263,.281)*rings*sky;
  gl_FragColor=vec4(water,.994-.824*exp(-2.39*depth));
}`;

export function lake(water, pal, land) {
  const bedDepth = { value: null, crop: { value: null }, page: { value: null } };
  const material = pal.paint(lakePaint, { bedDepth, crop: bedDepth.crop, page: bedDepth.page }, swell, {
    transparent: true,
    depthWrite: false,
    blending: T.CustomBlending,
    blendAlpha: .46,
  });
  material.vertexShader = canopy + material.vertexShader;

  // Align the quarter-cell grid to the camera to bound the animated area
  // tightly. The spare half-cell is buried beneath the sloping bank.
  const step = .25, u0 = 9, v0 = -36, cols = 148, rows = 96;
  const stride = cols + 1, count = stride * (rows + 1);
  const positions = new Float32Array(3 * count);
  const distance = new Float32Array(count);
  const indices = [];
  const channel = [];
  for (let j = 0; j <= rows; j++) {
    const v = v0 + j * step;
    let left = Infinity, right = -Infinity;
    for (let i = 0; i <= cols; i++) {
      const a = j * stride + i, u = u0 + i * step;
      const x = (u + v) * Math.SQRT1_2, z = (v - u) * Math.SQRT1_2;
      positions[3 * a] = x;
      positions[3 * a + 1] = land.level;
      positions[3 * a + 2] = z;
      distance[a] = -land.shore(x, z);
      if (!j || !i) continue;
      const b = a - stride;
      if (Math.max(distance[a], distance[a - 1], distance[b], distance[b - 1]) < -.5) continue;
      indices.push(b - 1, a - 1, b, b, a - 1, a);
      left = Math.min(left, u - step);
      right = u;
    }
    if (left < right) channel.push([
      left * Math.SQRT2, right * Math.SQRT2, (v - step) * Math.SQRT2, v * Math.SQRT2,
      land.level - .005, land.level + .005,
    ]);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new T.BufferAttribute(distance, 1));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  geometry.boundingSphere.radius += .005;
  const mesh = new T.Mesh(geometry, material);
  mesh.name = 'Tarn • reflected banks and rising fish';
  water.add(mesh);
  Object.assign(water.userData, { waterline: 0, littoral: [], channel });
  return bedDepth;
}
