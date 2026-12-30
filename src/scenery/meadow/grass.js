import * as T from '../../../vendor/three.module.js';
import { ribbonTexture } from './tussocks.js';
import { paintGrass, size } from './brushes.js';
import { windField } from './wind.js';
import { Shape, Scatter, smooth } from '../../rendering/meshes.js';

// The small gaps between clumps follow the direction of the longer grass.
export const surface = `
  {
    vec4 turn=noise4(q*vec2(.009,.014));
    vec2 fibres=vec2(q.x-.48*q.y+.26*turn.b+.91*turn.a,q.y);
    vec4 floss=noise4(fibres*vec2(.098,.024));
    float silk=.049*floss.r+.107*floss.g+.055*floss.b+.058*turn.b;
    meadow+=growth*(vec3(1.,.93,.47)*silk-.062*meadow);
  }`;

// Follow the pitch of the ground under each end of the root. Moving noise
// crosses the field at two different scales: the front of each gust presses
// a strip into the sun and a smaller ripple follows behind it.
const bend = `
  vec3 base=instanceMatrix[3].xyz+modelMatrix[3].xyz;
  vec2 across=vec2(.707107,-.707107);
  vec4 tuft;
  vec4 wind=meadowWind(base.xz,time,tuft);
  float gust=wind.r;
  float seed=fract(dot(base.xz,vec2(39.291,18.405)));
  float curl=clamp(.334+.53*tuft.b+.83*tuft.a+.373*gust+.115*wind.b+.132*(seed-.5),-.41,.95);
  float t=U.y;
  float tall=instanceMatrix[1].y;
  vec2 axis=instanceMatrix[0].xz;
  float yaw=.28*tuft.a+.34*tuft.b+.68*(fract(seed*9.42)-.5);
  vec2 side=(across+yaw)*(U.x-.5)*length(axis);
  vec2 lean=mix(across,normalize(axis),.21)-.127;
  vec2 at=(base.xz+side)*vec2(1.,-1.)/168.+.5;
  float slope=textureLod(heights,at,0.).r*26.-3.-base.y;
  float canopy=smoothstep(.33,1.63,slope);
  slope*=.34*(1.-smoothstep(.115,.25,abs(slope)));
  float tip=1.-4.*(U.x-.5)*(U.x-.5);
  float roundness=arch*(tip-.61);
  P.xz=base.xz+side+lean*(curl*tall*t*(1.-.52*bow*(1.-t)))-roundness*t*.058;
  P.y=base.y+slope*(1.-.52*t)+tall*((1.265-.41*curl*curl+.245*roundness)*t-.112);
  C*=mix(vec3(.934,.968,1.05),vec3(1.051,1.,.972),smoothstep(-.116,.16,C.r-C.g));
  C*=.936+.177*tuft.a+.149*tuft.b+.115*(seed-.5);
  vec2 slopeUV=(base.xz+sun*.82)*vec2(1.,-1.)/168.+.5;
  float rise=textureLod(heights,slopeUV,0.).r*26.-3.021-base.y;
  float fold=smoothstep(.047,.484,rise)*(1.-.43*smoothstep(.76,1.57,rise));
  C*=1.+.043*smoothstep(.085,.28,-rise)-.242*fold-.241*canopy;
  wave=gust+.21*wind.b;
  vec2 sunUV=(P.xz-P.y*sun)*vec2(1.,-1.)/168.+.5;
  vec2 spread=vec2(.234,.159)/168.;
  float cover=shadow(sunUV+spread,P.y);
  cover+=shadow(sunUV-spread,P.y);
  cover+=shadow(sunUV+vec2(spread.y,-spread.x),P.y);
  cover+=shadow(sunUV+vec2(-spread.y,spread.x),P.y);
  C*=mix(vec3(1.),vec3(.69,.71,.784),cover*.25);
  float cell=floor(seed*16.);
  brush=(vec2(mod(cell,4.),floor(cell*.25))+U)*.25;
`;

const silk = `
  uniform sampler2D grass;
  in vec2 brush;
  in float wave;
  void main(){
    vec2 pitch=fwidth(U);
    float lod=clamp(log2(${size}.*max(pitch.x,pitch.y))-.68,0.,5.);
    vec4 ink=textureLod(grass,brush,lod);
    vec2 edge=min(U,1.-U);
    vec3 stroke=ink.rgb/max(ink.a,.0039);
    float a=ink.a*smoothstep(0.,.182,edge.x)*smoothstep(.045,.485,stroke.g)*smoothstep(0.,.06,edge.y);
    // Dissolve subpixel tips into the turf at the cut edge of the field.
    a*=1.-.87*smoothstep(.37,.89,pitch.y);
    if(a<.048) discard;
    float light=sunHeight((P.xz-P.y*sun)*vec2(1.,-1.)/168.+.5,2.53)-P.y;
    float day=1.-smoothstep(.116,.792,light);
    float detail=1.-smoothstep(2.6,4.8,lod);
    float fold=(stroke.r-.5)*(.47+.52*detail);
    float crest=smoothstep(.03,.26,edge.x);
    float warm=smoothstep(.386,.98,stroke.g);
    vec3 color=C*(.91+.092*U.y+fold);
    float lightness=.41+.59*smoothstep(.22,.535,C.g);
    color+=vec3(1.,.96,.61)*(.082*warm+.255*stroke.b)*lightness;
    color+=vec3(1.,.971,.696)*(.036+.113*warm)*wave*lightness;
    color*=.922+.078*crest;
    color*=mix(vec3(.862,.886,.932),vec3(1.),day);
    frag=vec4(color,a*.941);
  }`;

export function blades({ air, pal, plants }) {
  const bow = { value: 1 },
    arch = { value: 1 };
  const grass = { value: null };
  const material = pal.paint(silk, { grass, bow, arch }, bend, `
    ${windField}
    uniform sampler2D heights,sunMap;
    uniform vec2 sun;
    uniform float bow,arch;
    float shadow(vec2 at,float y){
      float d=textureLod(sunMap,at,1.219).r*26.-3.-y;
      return smoothstep(.135,1.24,d);
    }
    out vec2 brush;
    out float wave;
  `, { blending: T.CustomBlending, blendAlpha: 0.397 });
  const strip = new Shape();
  for (const t of [0, 0.56, 1]) {
    for (const u of [0, 0.5, 1]) strip.point(u - 0.5, t, 0, undefined, u, t);
    if (t) strip.joinRow();
  }
  const full = strip.index.length;
  strip.quad(0, 2, 5, 3);
  strip.quad(3, 5, 8, 6);
  const flat = strip.index.length;
  strip.quad(0, 2, 8, 6);
  const g = strip.geometry();
  // Curl spans [-.41, .95] heights along the camera's horizontal axis.
  // The vertical envelope also includes yaw (+/-.65), arch and slope.
  g.userData.fieldBound = {
    x: 0.191, y: 0.78, w: 0.501, h: 0.681, u: 0.346, v: 0.594, pad: 0.083,
  };
  new Scatter(air, material, 'Zephyr • sunlit bent grass').build(0.81, plants[1], [g]);
  g.setDrawRange(0, full);
  return {
    paint(pixels = paintGrass()) {
      grass.value = ribbonTexture(pixels);
    },
    update(zoom) {
      // Flatten the crown and then straighten the bend before dropping
      // the middle column and row. At map scale each tuft costs one quad.
      arch.value = smooth(12, 7, zoom);
      bow.value = smooth(23, 15, zoom);
      if (arch.value) g.setDrawRange(0, full);
      else if (bow.value) g.setDrawRange(full, flat - full);
      else g.setDrawRange(flat, 6);
    },
  };
}
