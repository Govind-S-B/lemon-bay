import * as T from 'three';
import { Shape, random, smooth, mix, clamp } from './core.js';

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
  // Keep the exact same sample positions on both sides of a tile.
  // Bound deep water separately so that a view up the hill can skip
  // even the high-resolution strip where the waves run onto the sand.
  const columns = 112;
  for (let x0 = -84; x0 < 84; x0 += 14) {
    for (const [first, last] of [
      [0, 56],
      [56, 72],
    ]) {
      const s = new Shape();
      for (let j = first; j <= last; j++) {
        const d = j <= 44 ? -1.6 + j * 0.075 : j <= 56 ? 1.7 + (j - 44) * 0.36 : 6.02 + (j - 56) * 3.42;
        for (let i = 0; i <= columns; i++) {
          const x = x0 + i * 0.125,
            z = land.coast(x) + d;
          const k = s.point(x, -0.106, z, [land.ground(x, z), 0, 0], x, d);
          if (i && j > first) s.quad(k - columns - 2, k - 1, k, k - columns - 1);
        }
      }
      const ocean = s.add(scene, surf, 'Tide • swell, backwash and thin veils of foam');
      ocean.geometry.computeBoundingSphere();
      ocean.geometry.boundingSphere.radius += 0.04;
    }
  }
}

// World units per second squared, shared by the sheet and the spray.
const gravity = 6.9;

// Sample each shelf and each fall separately. A row sits exactly on the
// lip and at the landing. Use closer rows on the steep part of the curve
// so its silhouette and the light on the crest hold up at maximum zoom.
function rows(steps, height) {
  const result = [-24];
  function span(end, count) {
    const start = result[result.length - 1];
    for (let i = 1; i <= count; i++) result.push(mix(start, end, i / count));
  }
  function shelf(end) {
    span(end, Math.ceil((end - result[result.length - 1]) / 0.044));
  }
  for (const { v, run, drop } of steps) {
    shelf(v - run);
    span(v + run, Math.ceil(2 * Math.max(run / 0.022, (drop * height) / 0.059)));
  }
  shelf(2.3);
  return result;
}

// Integrate travel time down the changing cross section. The flow gathers
// at the throat, accelerates during the free fall, then slows on each shelf.
function section(river, v, o) {
  const { steps, level, center, width } = river;
  const step = steps.reduce((a, b) => (Math.abs(v - a.v) < Math.abs(v - b.v) ? a : b));
  const q = (v - step.v) / step.run;
  const foot = v - step.v - step.run;
  const fromLip = v - step.v + step.run;
  const descent = river.descent(step, v);
  const drop = step.drop * o.height;
  const rise = (1 - descent) * drop;
  const face = smooth(-1.06, -0.43, q) * smooth(0.018, -0.052, foot);
  const lip = smooth(-0.549, -0.051, fromLip) * smooth(0.227, 0.019, descent);
  const plunge = smooth(-1.27, -0.02, fromLip) * smooth(0.57, 0.014, foot);
  const radius = width(v);
  const current = clamp((1.22 * o.width) / radius, 0.47, 1.65);
  const headspring = step.v === river.source;
  const initial = headspring ? 1.5 : 1.88;
  const speed = Math.sqrt(initial * initial + 2 * gravity * drop * descent);
  const velocity = mix(current, speed, plunge);
  const y = level(v);
  return {
    v,
    y,
    mid: center(v),
    radius,
    velocity,
    face,
    lip,
    rise,
    descent,
    foot,
    fromLip,
    turn: step.v,
    scale: headspring ? 0.72 : 1,
  };
}

// Round the lip and bow the centre of the water out from the cliff.
// The strands on the two sides break away from the rock at different points.
function fold(t, row) {
  const { descent: d, turn, scale, foot, fromLip } = row;
  const bow = 0.5 + 0.5 * Math.cos(t * 2.76);
  const edge = t * t;
  const drift =
    0.085 * Math.sin(t * 4.7 + turn) + 0.148 * t * Math.cos(turn * 2.77) + 0.029 * Math.sin(12.1 * t - turn);
  const reach = smooth(-0.73, 0.15, fromLip) * smooth(0.76, -0.04, foot);
  const arc = (0.098 + 0.143 * bow + drift) * reach;
  const fluted = Math.sin(Math.PI * d);
  const front = arc + (0.057 + 0.087 * bow) * fluted;
  const spread =
    1 +
    (0.102 - 0.087 * fluted) * reach +
    0.063 * t * Math.sin(3.31 * d + turn * 1.5) * reach +
    (0.082 * edge + 0.027 * t) * Math.sin(3.8 * d + turn) * reach;
  const y = 0.087 * reach * Math.cos(2.08 * t + turn) * fluted;
  return [scale * front, spread, scale * y];
}

export function stream(scene, pal, river, o) {
  const { world, steps } = river;
  const s = new Shape(),
    stations = [];
  // Color carries lip, fraction fallen and vertical sheet weight.
  // UV carries lateral position and seconds since leaving the spring.
  // The extra channel attribute gives signed distance across the water,
  // station along the river and height above the next pool.
  const columns = 60;
  let travel = 0,
    prev;
  for (const v of rows(steps, o.height)) {
    const row = section(river, v, o);
    if (prev)
      travel +=
        (2 * Math.hypot(v - prev.v, row.mid - prev.mid, row.y - prev.y)) / (row.velocity + prev.velocity);
    for (let i = 0; i <= columns; i++) {
      const t = (2 * i) / columns - 1;
      const [advance, spread, lift] = fold(t, row);
      const u = t * row.radius * spread;
      const [x, z] = world(row.mid + u, v + advance);
      const y = row.y + lift - (0.072 - 0.046 * row.face) * Math.abs(t) ** 8 + 0.028 * (1 - t * t) * row.lip;
      const k = s.point(x, y, z, [row.lip, row.descent, row.face], t, travel);
      stations.push(u, v, row.rise);
      if (i && prev) s.quad(k - columns - 2, k - 1, k, k - columns - 1);
    }
    prev = row;
  }
  const origin = new T.Vector2(...world(0, 0));
  const across = new T.Vector2(...world(1, 0)).sub(origin);
  // Blend visible colour with the submerged geometry. As in the
  // static pass, alpha controls the radius of the finishing filter.
  const flow = pal.paint(
    waterPaint + riverPaint,
    {
      speed: { value: o.speed },
      bedDepth: { value: null },
      transverse: { value: across },
      landings: { value: steps.map((s) => s.v + s.run) },
    },
    `
      station=channel;
      float t=time*speed;
      float phase=U.y-t;
      float crossStream=U.x+.14*sin(1.3*phase+channel.y);
      float wave=.014*sin(crossStream*7.7+phase*3.4)+.008*sin(U.x*16.1+phase*5.73);
      float pulse=.023*sin(3.38*phase+U.x*4.2)+.008*cos(phase*5.17-U.x*15.);
      float motion=sin(phase*2.81+7.28*U.x)+.54*sin(2.3*phase+16.12*U.x);
      P.y+=wave*(1.-C.z)+.023*C.x*motion;
      P.xz+=transverse*U.x*U.x*C.z*pulse*1.21;
      P.xz+=vec2(-transverse.y,transverse.x)*C.z*.038*motion;
    `,
    {
      blending: T.CustomBlending,
      blendSrc: T.SrcAlphaFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      blendSrcAlpha: T.ConstantAlphaFactor,
      blendDstAlpha: T.OneMinusSrcAlphaFactor,
      blendAlpha: 0.43,
    },
  );
  flow.defines = { SOFT_GROUND: 1, LANDINGS: steps.length };
  flow.vertexShader =
    'attribute vec3 channel; varying vec3 station; uniform float speed; uniform vec2 transverse;\n' +
    flow.vertexShader;
  const sheet = s.add(scene, flow, 'Cascade • spring, running shelves and three drops');
  sheet.geometry.setAttribute('channel', new T.Float32BufferAttribute(stations, 3));
  spray(scene, pal, river, o, across);
  return flow.uniforms.bedDepth;
}

const riverPaint = `
varying vec3 station;
uniform float landings[LANDINGS];
uniform sampler2D bedDepth;
uniform mat4 projectionMatrix;

// The same depth that hides the stream behind the rock also gives the
// length of water between the camera and the submerged part of the rock.
float sounding(){
#if __VERSION__ >= 300
  float bottom=texelFetch(bedDepth,ivec2(gl_FragCoord.xy),0).r;
  return max(0.,(bottom-gl_FragCoord.z)*(-2./projectionMatrix[2][2]));
#else
  return 1.;
#endif
}

// Paired, tapered strokes. Travel time stretches a short mark on a
// shelf into a long accent on a drop, without speeding up the texture
// on approach. Both tips fade before crossing the cell boundary.
float brush(vec2 p){
  vec2 id=floor(p);
  vec2 q=fract(p)-.5;
  vec2 key=mat2(67.,-184.,161.,93.)*id+vec2(83.,17.);
  vec4 seed=texture2D(grain,(mod(key,512.)+.5)/512.,-10.);
  float a=(q.y+(seed.y-.5)*.157)*(2.56+1.93*seed.z);
  float taper=max(0.,1.-a*a);
  float tail=.043*a*seed.w+.049*(seed.x-.5)*a*a;
  float delta=q.x-.386*(seed.x-.5)-tail;
  float w=(.048+.066*seed.y)*taper;
  float mainStroke=1.-smoothstep(.34*w,w+.021,abs(delta));
  float fine=1.-smoothstep(0.,.32*w+.016,abs(delta+.078+.054*seed.y+.019*a));
  return (mainStroke+.66*fine*seed.x)*taper*(.35+.65*seed.w);
}

// A few unconnected crests run out from the impact zone. Their
// spacing opens as the ripples expand and their edges soften.
float wavelet(vec2 p,float t,float phase,float scale){
  float d=length(p);
  float age=fract((t+phase)*.357);
  float crest=(.128+age*(2.94-.78*age))*scale;
  float a=atan(p.x,max(.001,p.y));
  float warp=.025*sin(5.5*a-.67*t+phase)+.013*sin(11.3*a+.77*t+phase);
  float broken=smoothstep(-.58,.43,sin(4.27*a+phase-.59*t)+.83*cos(9.53*a+.63*t));
  float u=d-crest+warp;
  float wave=.87*band(u,.047+.055*age)+.42*band(u,.164+.18*age)-.67*band(u+.13,.118+.18*age);
  return wave*(.161+.839*broken)*smoothstep(0.,.26,age)*(1.-smoothstep(.321,.964,age));
}

void main(){
  float t=time*speed;
  float x=U.x,u=station.x,v=station.y;
  float lip=C.x, descent=C.y, face=C.z;
  float foot=v-landings[0];
  for(int i=1;i<LANDINGS;i++){
    float offset=v-landings[i];
    if(abs(offset)<abs(foot))foot=offset;
  }
  // Distance to the splash follows the surface up the vertical part.
  float run=foot-smoothstep(.0,.024,-foot)*station.z;
  float lower=smoothstep(landings[LANDINGS-1]-.11,landings[LANDINGS-1]+1.52,v);
  float spring=1.-smoothstep(1.42,3.71,abs(v-landings[0]));
  float pool=max(lower,spring*smoothstep(-.1,.83,run));
  float upstream=1.-smoothstep(landings[0]-.92,landings[0]+.91,v);
  float inlet=smoothstep(-23.237,-22.038,v);
  float clock=t+.614*(v-foot); // Stagger the impacts.
  float splashScale=1.-.28*spring;

  // All fast brush marks use time of flight. A slower moving reflection
  // and a slight cross-current keep neighbouring ribbons from repeating.
  float flow=U.y-t;
  float drag=.116*sin(v*.73+3.91*x)+.053*sin(2.66*x-.86*t);
  float swirl=.048*sin(flow*2.8+5.7*x)+.026*cos(x*10.31-.67*v+.86*t);
  float w=x+swirl*(.73-.42*face);
  vec2 coord=vec2(w,flow+drag);
  vec4 broad=noise4(coord*vec2(.062,.083)+.154);
  vec4 strands=noise4(coord*vec2(.136,.115));
  vec4 light=noise4(vec2(.066*w,.051*U.y-.019*t));
  vec4 eddy=noise4(vec2(u*.073+(v-foot)*.143,run*.088-.047*t));
  vec4 spray=noise4(vec2(u*.202+v*.007,run*.116-.082*t));
  float draft=sounding();
  float limb=smoothstep(.52,1.,abs(x));
  float cool=1.-smoothstep(.014,.331,draft);
  float shelf=(1.-face)*cool;
  float bend=sin(4.5*x+v*.96+.43*t)+.59*cos(1.1*x-1.31*v);
  float drift=.031*broad.b+.012*sin(.46*v+2.67*x+t*.58);
  float fleck=brush(vec2(6.217*(w+.76*drift)+.07*v+.81,3.276*flow-.23*w+.48));
  float current=brush(vec2((w+drift)*2.34+4.47,(flow+.71*drag)*1.862+.18*w));
  float filament=brush(vec2((w-.35*drift)*4.17+8.2,2.361*flow+.37*x+.84));
  float sheen=ribbon(vec2(1.68*w+2.72,1.39*flow+.376*x+.15));
  // Overlapping, low-contrast glazes carry a sense of mass through
  // the curves. Let patches of blue rest between brighter strokes.
  float moving=.128*broad.b+.069*strands.b+.033*broad.g+.017*strands.g;
  float tide=ripples(vec2(u,v),t);
  vec2 bank=bankShade(t);

  // Blue depths, turquoise shallows, silvery white over the curved lips.
  // Calm shelves pick up the same blue-green as the sheltered beach.
  vec3 n=normalize(N);
  float day=sunlight(normalize(mix(vec3(0.,1.,0.),n,.38)));
  float glade=.54+.46*day;
  vec2 spot=vec2(.721*(u+.413+.41*light.b),.78*(foot-1.87+.39*light.g));
  float caustic=exp(-dot(spot,spot));
  vec3 quiet=mix(deep,vec3(.162,.438,.592),.672+.177*light.b-.479*limb);
  quiet+=vec3(.053,.219,.242)*caustic+.108*tide;
  quiet+=vec3(.04,.067,.104)*(light.b+.49*light.g);
  quiet=mix(quiet,sky,.105*smoothstep(.091,.46,tide)*(.68+.61*eddy.b));
  float veil=ribbon(vec2(.934*v-.295*t+.066*sin(2.*u+1.42*t),.916*u+.049*t));
  quiet=mix(quiet,sky,.168*veil*(.76+eddy.b));
  float openSky=.51+.49*sin(.72*v+1.31*x);
  float belly=.621+.272*light.b+.123*bend+.108*broad.b+.093*openSky;
  vec3 water=mix(vec3(.218,.382,.595),vec3(.591,.749,.974),belly);
  water=mix(water,quiet,pool);
  water=mix(water,deep,.23*limb+.15*upstream);
  // Flood the lip with skylight, then show the darker stone behind the
  // airborne sheet. The thicker middle folds stay lighter than the edges.
  float arch=.814+.17*openSky-.055*limb;
  float crest=clamp(lip*arch+.16*face*(1.-descent),0.,1.);
  float hollow=smoothstep(.0,.66,descent);
  float fan=.48*cos(w*11.+.68*light.b+.46*t)+.39*sin(w*6.45+1.93*flow)+.23*light.g;
  vec3 curtain=mix(vec3(.446,.62,.867),vec3(.253,.415,.657),hollow);
  curtain+=vec3(.79,.86,1.)*(.093*light.b+.061*fan+.021*bend);
  curtain=mix(curtain,deep,.21*limb);
  // Sky turns into the shaded cliff as the surface rounds the crest.
  float turn=1.-smoothstep(.37,.944,n.y);
  curtain+=vec3(.73,.93,1.)*((1.-turn)*.137-.018*turn);
  curtain+=vec3(.72,.88,1.)*(n.x-n.z)*.076;
  curtain+=vec3(.076,.134,.152)*smoothstep(.78,1.,descent);
  water=mix(water,curtain,face);
  water=mix(water,vec3(.727,.866,.987),crest*(.551+.289*light.g));
  water+=vec3(.871,.941,1.)*moving*(.776+.277*face)*(1.-pool*.827);
  float skyLight=glade+face*(.853-glade);
  water*=mix(vec3(.655,.764,.868),vec3(1.034,1.033,1.04),skyLight);
  float shelter=(1.-smoothstep(.26,.98,face));
  water*=1.-shelter*(.293*bank.x+.514*bank.y)*(.46+.54*limb);
  water=mix(water,sky,.219*bank.x*(.49+tide+.68*broad.b)*shelter);
  float shore=bank.x*shelter*smoothstep(-.11,.226,.73*tide+broad.g+.42*broad.b);
  water=mix(water,milk,.166*shore);
  water*=mix(vec3(.236,.337,.5),vec3(1.),inlet);

  float edgeLight=band(abs(w)-.954,.043)*face;
  float segments=.47+.53*smoothstep(-.16,.28,strands.b+.278*broad.b);
  float streaks=(.476*current+.328*filament+.376*sheen)*segments+.101*edgeLight;
  float skimLight=smoothstep(-.037,.315,broad.b+.389*strands.b-.568*limb);
  streaks+=.372*fleck*(.523+.573*skimLight);
  float curl=smoothstep(.22,.406,strands.b+.201*broad.g);
  float skim=streaks*(.713+.439*face+.319*lip)+(.073+.042*face)*curl;
  water=mix(water,milk,clamp(skim*(1.-.945*pool)*inlet,0.,.794));
  float pearl=(.072+.283*current+.204*light.b+.146*fan+.24*broad.b)*crest;
  float glint=band(n.y-.85,.392)*crest;
  pearl+=glint*(.216+.361*broad.b+.208*strands.b);
  float bead=band(n.y-.913+.049*strands.b,.129);
  pearl+=bead*crest*(.211+.118*fan+.143*strands.b)*smoothstep(-.268,.168,broad.b+.513*strands.b);
  pearl+=.263*skimLight*band(n.y-.765,.225)*crest;
  water=mix(water,milk,clamp(pearl,0.,.527));

  // Small scallops of foam ride up the falling sheet. Their wake trails
  // into the new current, breaking into flecks and widening crescent waves.
  float splash=run/splashScale;
  float flick=.094*sin(5.14*u+2.44*clock)+.051*cos(10.81*u-3.17*clock)+.036*sin(22.14*u+clock);
  float churn=.18*eddy.g+.57*eddy.b+.277*spray.b;
  float r=splash+.031+.87*flick+.258*churn+.081*x*x;
  float cloud=1.-smoothstep(.028,.47,abs(r));
  float scarf=1.-smoothstep(-.035,.24,abs(splash-.081+.51*flick+.243*churn));
  float surf=band(r-.26-.069*spray.b,.181+.126*eddy.b);
  // A broken edge on the downstream side of the froth. The small
  // scallops never line up across the entire width of the stream.
  float boil=noise4(vec2(u*.29+flick*.037,splash*.269-.154*clock)).b;
  float filigree=boil+.29*spray.g+.46*eddy.b;
  float fringeLine=band(r-.193+.091*filigree,.069);
  float lacy=smoothstep(-.243,.243,filigree);
  float clump=1.-smoothstep(.061,.211,abs(r-.07+.119*filigree));
  float white=.391*cloud+.177*scarf+.169*clump+.148*cloud*churn+.077*surf;
  white+=.179*cloud*lacy+.178*fringeLine*(1.-lacy);
  float falloff=(1.-smoothstep(.242,1.43,splash))*smoothstep(-.56,-.05,splash);
  float wake=smoothstep(.131,.353,eddy.b+.391*eddy.g+.286*spray.b);
  float fringe=band(r-.461-.164*flick,.093);
  white+=falloff*(.183*wake+.193*fringe*smoothstep(-.137,.11,eddy.b));
  white+=.188*falloff*smoothstep(.331,.493,filigree+.071*sin(u*9.+clock));
  white*=1.-smoothstep(.97,1.49,abs(splash));
  float rings=wavelet(vec2(.71*u+.19,foot-.04),clock,.16,1.22)
             +wavelet(vec2(.768*u-.165,foot+.07),clock,1.568,1.19);
  float damp=smoothstep(.136,.566,foot)*(1.-smoothstep(.55,1.266+pool*1.697,foot));
  white+=rings*damp*(.138+.077*pool);
  water=mix(water,milk,clamp(white,-.125,.892));
  float edge=smoothstep(1.-max(.051,1.45*fwidth(x)),1.,abs(x));
  // In the pools, a blue-green meniscus hugs the bevels. Short
  // glints break up as the water rises and recedes around each toe.
  float shallow=1.-smoothstep(.008,.278,draft+.026*broad.b);
  float lace=smoothstep(-.079,.36,.588*tide+strands.b+.424*broad.b);
  // A pixel beyond a silhouette can be many metres farther away.
  // Avoid derivatives across that depth discontinuity.
  float line=1.-smoothstep(.0,.094,abs(draft-.088-.048*broad.b));
  float froth=(.113+.293*lace)*line*shelter*inlet;
  water=mix(water,deep,.465*shelf+.157*cool);
  water=mix(water,shallows,shelf*(.28+.291*broad.b));
  water=mix(water,milk,froth);
  float opacity=(1.-(.61+.27*face)*edge)*(1.-.497*shallow*shelter+.385*froth);
  gl_FragColor=vec4(water,min(1.,opacity));
}
`;

// A group of overlapping lobes, mist and small paired droplets at each
// impact. Their launch points sit just in front of the actual folded edge.
// All three share a ballistic arc and inherit the speed of the current.
function spray(scene, pal, river, o, across) {
  const s = new Shape(),
    flights = [],
    r = random(o.seed + 334);
  const { world, steps } = river;
  for (const drop of steps) {
    const v = drop.v + drop.run,
      row = section(river, v, o);
    const scale = row.scale * Math.sqrt(o.height);
    const n = Math.max(5, Math.round(17 * row.radius));
    for (let i = 0; i < n; i++) {
      const f = (i + r(0.18, 0.82)) / n - 0.5;
      const u = drop.v === river.source ? 1.045 * f - 0.129 : 1.472 * f;
      const [advance, spread] = fold(u, row);
      const launch = row.mid + row.radius * u * spread;
      const phase = r(),
        lift = scale * r(0.209, 0.416);
      const drift = r(-0.203, 0.203) * scale;
      // Each puff comes from the same place as its droplets. Offset
      // their phases a little so the silhouettes change as they rise.
      const mist = i % 3 === 1;
      const count = i % 4 === 2 ? 3 : i % 2 === 0 ? 2 : 1;
      for (let j = 0; j < count; j++) {
        const bead = j > 0;
        const rise = lift * (bead ? r(1.04, 1.774) : mist ? 1.02 : r(0.62, 0.9));
        const size = scale * (bead ? r(0.017, 0.031) : mist ? r(0.236, 0.341) : r(0.109, 0.194));
        const distance = scale * (bead ? r(0.217, 0.466) : r(0.164, 0.37));
        const rate = Math.sqrt(gravity / (8 * rise)) * r(0.86, 1.064);
        const strength = bead ? r(0.467, 0.867) : mist ? 0.217 : r(0.373, 0.64);
        const skew = bead ? drift + r(-0.137, 0.16) : drift;
        const offset = advance + (bead ? 0.048 : 0.087) + r(0.011, 0.063);
        const a = phase + j * 0.077;
        const k = s.p.length / 3;
        for (const [x, y] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ]) {
          const [xx, zz] = world(launch + x * size, v + offset);
          s.point(xx, row.y + size * y * (bead ? 1.27 : 1.21), zz, [x, y, strength], a, rise);
          flights.push(rate, skew, distance, bead ? 2 : mist ? 0 : 1);
        }
        s.quad(k, k + 1, k + 2, k + 3);
      }
    }
  }
  const material = pal.paint(
    `
    varying vec3 plume;
    void main(){
      float age=plume.x,energy=plume.y,bead=step(1.5,plume.z);
      vec2 p=C.xy;
      p.y*=1.+.5*(1.-energy);
      p.x*=1.+.3*p.y*(1.-bead);
      float y=p.y+.25;
      float radius=length(p);
      float shape=smoothstep(0.,1.,1.-radius);
      float foam=1.-smoothstep(.237,.881,radius);
      float opacity=mix(shape,foam,step(.5,plume.z));
      opacity*=smoothstep(.016,.323,age)*(1.-smoothstep(.514,.978,age));
      vec3 tone=mix(vec3(.638,.831,.953),vec3(.976,.996,1.),clamp(y+bead,0.,1.));
      gl_FragColor=vec4(tone,opacity*C.z);
    }`,
    { speed: { value: o.speed }, across: { value: across } },
    `
      float age=fract(U.x+time*speed*flight.x);
      float drift=.082*sin(4.01*U.x+flight.x*4.82+time*speed*1.95);
      float lift=4.*age*(1.-age);
      plume=vec3(age,lift,flight.w);
      P.y+=lift*U.y-.054;
      P.xz+=across*drift+age*(across*flight.y+vec2(-across.y,across.x)*flight.z);
    `,
    { transparent: true, depthWrite: false },
  );
  material.vertexShader =
    'varying vec3 plume; attribute vec4 flight; uniform float speed; uniform vec2 across;\n' +
    material.vertexShader;
  const cloud = s.add(scene, material, 'Cascade • foam, mist and droplets');
  cloud.geometry.setAttribute('flight', new T.Float32BufferAttribute(flights, 4));
}
