import * as T from 'three';
import { Shape, random, smooth, mix, rad, clamp } from './core.js';

// The bay, river and spring share pigments and brushwork. The length of a
// stroke depends on the motion of its surface, from long swells to short
// ripples in a pool. No frame-random sparkle.
const waterPaint = `
uniform float speed;
const vec3 deep=vec3(.071,.283,.365);
const vec3 shallows=vec3(.36,.604,.696);
const vec3 sky=vec3(.557,.772,.927);
const vec3 milk=vec3(.899,.969,.978);
float band(float x,float width){
  float f=max(width,fwidth(x)*.73);
  return 1.-smoothstep(0.,f,abs(x));
}
// Tapered reflections travel in the flow's time coordinate. Each lane
// has its own spacing and stagger. Both ends fade out before the repeat.
float ribbon(vec2 p){
  vec2 cell=floor(p);
  vec2 q=fract(p)-.5;
  // Decorrelate adjacent cells in all four packed noise frequencies.
  vec2 key=mat2(83.,-176.,175.,63.)*cell+vec2(52.,185.);
  vec4 seed=texture2D(grain,(mod(key,512.)+.5)/512.,-10.);
  float t=q.y*(2.1+.92*seed.z);
  float belly=max(0.,1.-t*t);
  float drift=.11*t*(seed.x-.5)+.051*sin(t*4.+seed.z*6.2);
  float width=(.066+.17*seed.y)*belly;
  float dx=abs(q.x-(seed.x-.5)*.43-drift);
  return (1.-smoothstep(width*.095,.02+width,dx))*belly*(.46+.54*seed.w);
}

float ripples(vec2 p,float t) {
  vec2 q=p+vec2(.078*t,.055*sin(p.x*2.7+t*.84)+.032*sin(p.x*4.7+p.y*1.18-.56*t));
  vec4 breaks=noise4(q*vec2(.014,.066)+vec2(.004,.006)*t);
  vec4 brush=noise4(q*vec2(.009,.095)+vec2(-.003,.027)*t);
  float tapered=smoothstep(.24,.436,brush.b+.128*breaks.g)*smoothstep(-.28,.24,breaks.b);
  return .24*breaks.b+.14*brush.g+.58*tapered;
}
// The same soft waterline wraps around individual rocks in both settings.
vec2 bankShade(float t) {
  float rim=0., shade=0.;
  vec2 dir=vec2(1.,0.);
  for(int i=0;i<8;i++){
    rim+=smoothstep(.048,.27,h(P.xz+dir*(.084+.019*sin(1.7*t+P.x*5.)))-P.y);
    shade+=smoothstep(.08,.62,h(P.xz+dir*.39+vec2(-.029,-.121))-P.y);
    dir=mat2(.7071,.7071,-.7071,.7071)*dir;
  }
  return vec2(rim,shade)*.125;
}
`;

export function sea(scene, pal, land, o) {
  const s = new Shape();
  const columns = 1344;
  for (let j = 0; j <= 72; j++)
    for (let i = 0; i <= columns; i++) {
      const x = -84 + (168 * i) / columns,
        d = j <= 44 ? -1.6 + j * 0.075 : j <= 56 ? 1.7 + (j - 44) * 0.36 : 6.02 + (j - 56) * 3.42;
      const z = land.coast(x) + d;
      const k = s.point(x, -0.106, z, [land.ground(x, z), 0, 0], x, d);
      if (i && j) s.quad(k - columns - 2, k - 1, k, k - columns - 1);
    }
  const swell = `
    float tide(float x,float d,float t){
      return .021*sin(1.06*t+x*.54+2.04*d+.41*sin(x*.84))
          +.009*sin(1.53*t-x*.77+3.21*d)+.004*sin(.57*t+x*1.6+5.12*d)
          +.003*sin(3.8*x+.77*t+2.88*d+.56*sin(4.2*x))*(1.-smoothstep(.0,1.7,d));
    }`;
  const surf = pal.paint(
    waterPaint +
      swell +
      `
    void main(){
      float t=time*speed;
      float x=U.x,d=U.y;
      vec4 swell=noise4(vec2(x*.0037,P.z*.018+.004*t));
      vec4 scatter=noise4(vec2(x*.026,d*.123+.013*t));
      float shallow=(P.y-C.x)*12.4;
      float distance=mix(shallow,d+.12+tide(x,d,t)*12.4,smoothstep(.0,.48,d));
      distance+=.061*scatter.b+.05*swell.b;
      float wash=smoothstep(-.12,1.64,distance);
      float depth=smoothstep(.33,5.57,d+.12+.44*swell.b);
      float horizon=smoothstep(.026,.094,fwidth(x));
      vec3 deepBay=deep+vec3(.054,.039,.049);
      vec3 farSea=mix(vec3(.153,.362,.459),deepBay,smoothstep(3.,24.,d+swell.a));
      vec3 water=mix(shallows,farSea,pow(depth,.374));
      water+=vec3(.039,.054,.067)*(swell.a+.59*swell.b);
      float tideLine=2.05*P.z+.21*sin(x*.53)+1.19*t+.79*swell.a+.32*swell.b;
      float streaks=.5+.5*sin(P.z*.81-x*.109+.45*t+swell.b);
      float reach=(1.-smoothstep(1.42,16.,d))*(.54+.46*streaks);
      tideLine+=.83*sin(.175*P.z+.075*x+.15*t)+.17*cos(P.z*1.42-t*.38);
      float crest=.5+.5*cos(tideLine);
      float flecks=ripples(vec2(x,-P.z),t);
      float glimmer=pow(crest,19.)*smoothstep(-.29,.42,swell.b+.28*scatter.a)*(1.-.54*horizon);
      water+=vec3(.65,.84,1.)*(.012*crest+.048*flecks+.067*glimmer)*(.12+.88*reach);
      float foam=0.;
      float curls=distance+.074*scatter.g+.104*scatter.b+.124*swell.g;
      float fringeBand=band(curls-.146,.127), veilBand=band(curls-.201,.54);
      float fringeLine=band(curls-.395,.096);
      float sweep=ribbon(vec2(tideLine*.54+1.39,x*.296+t*.046))*(1.-.45*horizon);
      if(d<3.37){
        vec2 occlusion=bankShade(t);
        // Shallow wavelets bunch up at the rocks and dissolve into
        // separate flecks as the wave washes over uneven sand.
        float lace=smoothstep(-.28,.31,scatter.a+.24*scatter.b+.092*sin(x*4.+t));
        float fringe=fringeBand*(.34+.66*lace);
        float veil=veilBand*smoothstep(-.34,.46,scatter.b+.39*scatter.g);
        float scallop=fringeLine*smoothstep(-.13,.29,scatter.a-.52*scatter.b);
        float fade=1.-smoothstep(1.21,3.21,d);
        float comb=.54*occlusion.x*(.59+scatter.b);
        foam=.47*fringe+.24*veil+.206*scallop+comb+.094*sweep*fade;
        water=mix(water,sky,fade*(.082*flecks+.126*glimmer));
        water*=1.-.38*occlusion.y-.31*occlusion.x;
      }
      float runup=smoothstep(.0,.22,distance);
      gl_FragColor=vec4(mix(water,milk,foam),min(1.,mix(.34,.975,wash)*runup+.42*foam*runup));
    }`,
    { speed: { value: o.speed } },
    'P.y+=tide(U.x,U.y,time*speed);',
    { transparent: true, depthWrite: false },
  );
  surf.vertexShader = 'uniform float speed;\n' + swell + surf.vertexShader;
  s.add(scene, surf, 'Tide • swell, backwash and thin veils of foam');
}

// Integrate distance / speed down the actual curved surface. Water gathers
// on shelves, accelerates under gravity, and loses speed in the landing pool.
// Every stroke follows this continuous clock through bends and over lips.
function section(river, v, o) {
  const { width, steps, level } = river;
  const y = level(v);
  const nearest = steps.reduce((a, b) => (Math.abs(v - a.v) < Math.abs(v - b.v) ? a : b));
  const q = (v - nearest.v) / nearest.run;
  const foot = v - nearest.v - nearest.run;
  const descent = smooth(-1, 1, q);
  const drop = nearest.drop * o.height;
  const face = smooth(-1.12, -0.56, q) * smooth(1.03, 0.75, q);
  const lip = 1 - smooth(0.04, 0.57, Math.abs(q + 0.92) * nearest.run);
  const impact = 1 - smooth(0.032, 0.42, Math.abs(foot));
  const current = clamp((1.29 * o.width) / width(v), 0.53, 1.96);
  const velocity = mix(
    current,
    Math.sqrt(3.82 + 10.2 * descent * drop),
    smooth(-2.23, -1, q) * smooth(1.65, 0.98, q),
  );
  return { y, velocity, face, lip, impact, descent };
}

export function stream(scene, pal, river, o) {
  const { world, center, width, steps } = river;
  const s = new Shape(),
    stations = [];
  const columns = 42,
    count = 1052;
  let travel = 0,
    prev;
  for (let j = 0; j <= count; j++) {
    const v = -24 + (26.3 * j) / count,
      current = section(river, v, o);
    if (prev)
      travel +=
        (2 * Math.hypot(v - prev.v, center(v) - center(prev.v), current.y - prev.y)) /
        (current.velocity + prev.velocity);
    prev = { ...current, v };
    for (let i = 0; i <= columns; i++) {
      const t = (2 * i) / columns - 1;
      const flare = 0.029 * Math.sin(4.17 * v) * current.face + 0.013 * Math.cos(v * 7.54) * current.impact;
      const u =
        t * width(v) * (1 + flare * t * t + current.face * (0.014 - 0.059 * Math.sin(2.9 * current.descent)));
      // A convex curtain bows out under its own momentum. Vary the
      // leading edge so the crests do not make straight crossbars.
      const arc =
        0.112 + 0.074 * Math.cos(t * 2.68) + 0.027 * Math.sin(t * 6.3 + v) + 0.011 * Math.sin(14 * t);
      const [x, z] = world(
        center(v) + u,
        v + arc * current.face + 0.049 * current.lip * Math.sin(4.3 * t + v * 0.69),
      );
      const y =
        current.y - (0.104 - 0.072 * current.face) * Math.abs(t) ** 10 + 0.016 * (1 - t * t) * current.lip;
      const k = s.point(x, y, z, [current.impact, current.lip, current.face], t, travel);
      stations.push(u, v, current.descent);
      if (i && j) s.quad(k - columns - 2, k - 1, k, k - columns - 1);
    }
  }
  const flow = pal.paint(
    waterPaint + riverPaint,
    { speed: { value: o.speed }, landings: { value: steps.map((s) => s.v + s.run) } },
    `
    station=channel;
    float phase=U.y-time*speed;
    float movement=.009*sin(U.x*8.7+phase*3.17)+.005*sin(U.x*19.34-phase*4.3);
    P.y+=movement*(1.-C.z);
    float curl=C.z*U.x*U.x*.012*sin(3.*phase+U.x*2.3);
    P.xz+=curl*vec2(${Math.cos(rad(o.rotation)).toFixed(5)},${(-Math.sin(rad(o.rotation))).toFixed(5)});
    P.xz+=movement*C.z*vec2(${Math.sin(rad(o.rotation)).toFixed(5)},${Math.cos(rad(o.rotation)).toFixed(5)});
  `,
    {
      // Feather only the outside of the falling sheet over the darker
      // bedrock. Keep its edge softness in the compositing buffer alpha.
      blending: T.CustomBlending,
      blendSrc: T.SrcAlphaFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      blendSrcAlpha: T.ConstantAlphaFactor,
      blendDstAlpha: T.OneMinusSrcAlphaFactor,
      blendAlpha: 0.267,
    },
  );
  flow.defines = { SOFT_GROUND: 1 };
  flow.vertexShader =
    'attribute vec3 channel; varying vec3 station; uniform float speed;\n' + flow.vertexShader;
  const sheet = s.add(scene, flow, 'Cascade • spring, running shelves and three drops');
  sheet.geometry.setAttribute('channel', new T.Float32BufferAttribute(stations, 3));
  spray(scene, pal, river, o);
}

const riverPaint = `
varying vec3 station;
uniform float landings[4];
void main(){
  float t=time*speed;
  float x=U.x, u=station.x, v=station.y;
  // Pick a landing per fragment. Interpolating a sign change between
  // different drops would draw a false line of foam halfway along a bend.
  float foot=v-landings[0], descent=station.z;
  for(int i=1;i<4;i++){
    float dist=v-landings[i];
    if(abs(dist)<abs(foot))foot=dist;
  }
  float impact=C.x, lip=C.y, face=C.z;
  float pool=max(smoothstep(-1.84,-.53,v),1.-smoothstep(.62,1.92,abs(v+20.14)));
  float channel=U.y-t;
  float bend=.025*sin(x*7.7+v*1.53-.96*t)+.023*sin(6.1*x+channel*3.29);
  float w=x+bend*(1.-face*.59);
  vec4 longWave=noise4(vec2(w*.091,channel*.038));
  vec4 fine=noise4(vec2(w*.21,channel*.024+.1));
  vec4 broad=noise4(vec2(x*.053+.0017*t,U.y*.031-.008*t));
  vec4 eddy=noise4(vec2(u*.128,v*.169-.065*t));
  // Continuous sky reflection. The shaded sheet reveals the slate behind
  // it, and opens to brighter sky again on the next shelf.
  float rim=smoothstep(.51,1.,abs(x));
  vec3 normal=normalize(N);
  float day=sunlight(normalize(mix(vec3(0.,1.,0.),normal,.5)));
  float aerated=pow(1.-descent,2.)*face;
  float run=.126*longWave.b+.058*longWave.g+.048*fine.g+.112*fine.b;
  float drift=.076*longWave.b+.03*sin(.583*v+.56*t);
  float glint=ribbon(vec2((w+drift)*3.17+4.1,channel*1.67+x*.217));
  float hairline=ribbon(vec2((w-.43*drift)*6.05+9.2,channel*2.35-.23*x+.72));
  float fold=sin(23.3*w+2.13*channel+1.17*longWave.b);
  float poolsOfLight=.071*sin(.416*v-1.742*w)+.085*sin(.729*v+.39*w);
  float shift=.539+.265*broad.b+.096*sin(v*1.73+w*2.4)+poolsOfLight;
  vec3 water=mix(vec3(.243,.458,.703),vec3(.617,.813,.979),shift);
  vec3 sheet=mix(vec3(.336,.522,.771),vec3(.251,.411,.639),smoothstep(.108,.81,descent+.129*longWave.b));
  sheet+=.024*fold+.057*longWave.b+.049*aerated+.27*poolsOfLight;
  water=mix(water,sheet,face);
  water+=vec3(.87,.94,1.)*(.82*run+.069*broad.a);
  float waves=ripples(vec2(u,v),t);
  float bankDepth=1.-smoothstep(.56,1.,abs(x));
  vec3 still=mix(vec3(.129,.326,.462),vec3(.156,.499,.67),bankDepth);
  // The basin has slowly changing patches of reflected light under the rings.
  vec4 patches=noise4(vec2(u*.017-.003*t,v*.038+.006*t));
  still=mix(still,shallows,.193+.227*patches.a+.093*patches.b);
  vec2 hole=vec2(.701*(u+.42+.57*patches.b),.574*(foot-1.55+.43*patches.a));
  float window=exp(-dot(hole,hole));
  still+=vec3(.012,.118,.124)*window;
  still+=.178*waves+.052*broad.a+.065*patches.b;
  water=mix(water,still,pool*.978);
  water*=mix(vec3(.746,.81,.905),vec3(1.059,1.054,1.06),.137+.83*day);
  water=mix(water,deep,rim*(.209+.185*pool));
  vec2 bank=bankShade(t);
  float bankWeight=(1.-face*.85)*(.52+.48*max(pool,rim));
  float corner=smoothstep(.774,1.,abs(x));
  water*=1.-(.358*bank.x+.328*bank.y+corner*.13)*bankWeight;
  water=mix(water,sky,.29*bank.x*(.66+waves)*bankWeight);
  float edgeSparkle=band(abs(w)-.942,.052)*face;
  float openingSky=.862+.247*face+.287*fine.b+.126*sin(u*4.2+v*.726);
  float streak=(.46*glint+.299*hairline+.14*edgeSparkle)*(1.-pool*.91)*openingSky;
  water=mix(water,milk,streak*(.65+.31*day+.23*face));
  float opening=smoothstep(-22.11,-21.26,v);
  water*=mix(vec3(.283,.314,.391),vec3(1.),opening);
  // The catchlight bends over the lip. Peaks and little hollows shimmer
  // independently instead of one white line extending across every drop.
  float crest=clamp(1.08*lip+.25*aerated-.266*descent,0.,1.);
  float fleck=.36*longWave.b+.29*fine.b+.138*fine.g+.34*glint;
  float sheen=.69+.47*day+.21*fold+.22*fine.b;
  float silky=opening*crest*max(.046,.213*sheen+.74*fleck);
  float turbulence=.63*eddy.b+.24*eddy.g+.13*longWave.g;
  float froth=foot+.108*turbulence+.067*sin(6.1*u+1.7*t+v*.81)+.028*fold+.079*u*u;
  float splash=impact*(.243+.502*turbulence)+(.239+.17*fine.b)*band(froth,.204);
  float mist=(1.-smoothstep(.01,.59,abs(froth)))*(.165+.113*eddy.a);
  // Rings emerge at the actual impact point, spreading over the surface.
  float d=length(vec2(u*.71,foot))+.039*eddy.b;
  float arc=.5+.5*cos(d*9.2-t*4.31+.49*broad.b+.17*sin(6.*u+1.8*t));
  float dissipate=1.-smoothstep(.28,1.31+pool*1.93,d);
  float phase=sin(u*3.42+t*.67+1.09*broad.b);
  float rings=(pow(arc,29.)*.214+.034*arc)*dissipate*smoothstep(.036,.31,foot)*(.76+.53*patches.b+.365*phase);
  float lace=band(froth-.218,.126)*smoothstep(-.16,.374,eddy.b+.3*eddy.g);
  float foam=clamp(silky+splash+mist+rings+.142*lace,0.,.915);
  float selvage=smoothstep(1.-max(.052,1.46*fwidth(x)),1.,abs(x));
  gl_FragColor=vec4(mix(water,milk,foam),1.-(.68+.26*face)*selvage);
}`;

// Low translucent spray, confined to the landing zone. Each small wisp
// rises and fades before the current carries it into open water.
function spray(scene, pal, river, o) {
  const s = new Shape(),
    r = random(334),
    angle = rad(o.rotation);
  const { world, center, level, width, steps } = river;
  for (const drop of steps) {
    const v = drop.v + drop.run,
      y = level(v);
    const scale = drop.v === river.source ? 0.61 : 1;
    for (let i = 0; i < 47; i++) {
      const u = r(-0.91, 0.91) * width(v),
        offset = r(0.019, 0.246);
      const [x, z] = world(center(v) + u, v + offset);
      const wisp = i < 21;
      const size = (wisp ? r(0.137, 0.362) : r(0.015, 0.038)) * scale;
      const rise = (wisp ? r(0.094, 0.29) : r(0.127, 0.441)) * scale;
      const phase = r(),
        strength = wisp ? r(0.119, 0.321) : r(0.56, 0.845);
      const dx = size * Math.cos(angle),
        dz = size * Math.sin(angle);
      const k = s.point(x - dx, y - size, z + dz, [0, 0, strength], phase, rise);
      s.point(x + dx, y - size, z - dz, [1, 0, strength], phase, rise);
      s.point(x + dx, y + size, z - dz, [1, 1, strength], phase, rise);
      s.point(x - dx, y + size, z + dz, [0, 1, strength], phase, rise);
      s.quad(k, k + 1, k + 2, k + 3);
    }
  }
  const material = pal.paint(
    `
    varying float air;
    void main(){
      float opacity=1.-smoothstep(.0,.5,length(C.xy-.5));
      gl_FragColor=vec4(.897,.976,1.,opacity*air*C.z);
    }`,
    { speed: { value: o.speed } },
    `
      float age=fract(U.x+time*speed*(1.08+C.z));
      air=4.*age*(1.-age);
      P.y+=air*U.y-.039; P.xz+=age*.28*vec2(${Math.sin(angle).toFixed(5)},${Math.cos(angle).toFixed(5)});
    `,
    { transparent: true, depthWrite: false },
  );
  material.vertexShader = 'varying float air; uniform float speed;\n' + material.vertexShader;
  s.add(scene, material, 'Cascade • drifting spray');
}
