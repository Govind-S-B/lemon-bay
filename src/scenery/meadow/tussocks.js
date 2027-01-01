import * as T from '../../../vendor/three.module.js';
import { windField } from './wind.js';
import { paintAwns, size, span } from './brushes.js';
import { Shape, Scatter, smooth } from '../../rendering/meshes.js';

// Expand once at first upload, visiting only set bits. The texture
// releases this closure and its packed pixels as soon as they land.
export function unfold(pixels) {
  const words = new Uint32Array(span * span);
  const groups = words.length / 32;
  let p = groups;
  for (let i = 0; i < groups; i++) {
    for (let bits = pixels[i]; bits; bits &= bits - 1)
      words[32 * i + 31 - Math.clz32(bits & -bits)] = pixels[p++];
  }
  return new Uint8Array(words.buffer);
}

export function ribbonTexture(pixels) {
  const texture = new T.DataTexture(() => unfold(pixels), span, span);
  texture.generateMipmaps = texture.needsUpdate = true;
  texture.linear = true;
  return texture;
}

// Three interlocking skirts form one plant. The back stands high, the
// middle catches the light and the near skirt curls out over the roots.
function plant() {
  const s = new Shape(),
    levels = [];
  for (const [across, up] of [
    [4, 4],
    [4, 2],
    [2, 1],
  ]) {
    const start = s.index.length;
    for (let skirt = -1; skirt <= 1; skirt++) {
      for (let y = 0; y <= up; y++) {
        for (let x = 0; x <= across; x++) {
          const u = x / across,
            t = y / up,
            side = 2 * u - 1;
          const dome = 1 - side * side;
          const w = 0.5 * (0.617 + 0.503 * t + 0.126 * t * (1 - t)) * (1 - 0.105 * skirt * skirt);
          const h = 1.105 - 0.241 * side * side - 0.031 * skirt - 0.044 * skirt * skirt;
          const curl = -0.046 * t * t;
          const f = 0.134 - 0.012 * t;
          const z = (skirt * f + curl) * (0.751 + 0.249 * dome);
          s.point(side * w, h * t - 0.078, z, [(skirt + 1) * 0.5, 1, 1], u, t);
        }
        if (y) s.joinRow(across + 1);
      }
    }
    levels.push([start, s.index.length - start]);
  }
  const g = s.geometry();
  g.userData.levels = levels;
  return g;
}

const wind = `
  float skirt=pigment.x*2.-1.;
  float side=2.*U.x-1.;
  float t=U.y;
  vec3 root=instanceMatrix[3].xyz+modelMatrix[3].xyz;
  vec2 axis=vec2(.707107,-.707107);
  float seed=fract(dot(root.xz,vec2(14.83,27.21)));
  vec4 habit;
  vec4 gust=meadowWind(root.xz,time-.146,habit);
  float strength=.56*gust.a+.30*gust.b+.132*gust.g+.27*(gust.r-.276);
  float radius=instanceMatrix[1].y;
  // Ease the quadratic crown and curl into the simplified grid before
  // the intermediate rows and columns disappear at village height.
  float linear=abs(side)-side*side;
  P.y-=radius*.241*t*linear*(1.-detail);
  P.xz+=instanceMatrix[0].xz*(1.-detail)*side*.063*t*(t-1.)*(1.-.105*skirt*skirt);
  float roll=.423+.749*habit.a+.515*habit.b+.856*strength+.161*(seed-.5);
  float bow=clamp(roll,-.62,1.07)*(.861-.216*side);
  float flutter=gust.g*.046+.029*habit.g;
  vec2 z=instanceMatrix[2].xz;
  float depth=radius/length(z);
  P.xz+=z*(position.z/4096.)*(clamp(1.73*depth,.22,.91)-1.);
  vec2 foot=root.xz+.53*(P.xz-root.xz);
  float slope=textureLod(heights,foot*vec2(1.,-1.)/168.+.5,0.).r*26.-3.-root.y;
  P.y+=slope*(1.-smoothstep(.11,.27,abs(slope)))*(.84-.32*t);
  P.xz+=axis*(radius*t*((1.-.567*(1.-t)*detail)*bow+flutter-.087*skirt))-.102*t*radius;
  P.y+=radius*t*(-.167*bow*bow+.152*habit.b*side-.184*(seed-.5)*side+.072*(seed-.5)*skirt+.025*habit.b);
  vec2 sunUV=(P.xz-P.y*sun)*vec2(1.,-1.)/168.+.5;
  vec2 delta=vec2(.31,.245)/168.;
  float shade=shelterAt(sunUV+delta,P.y)+shelterAt(sunUV-delta,P.y);
  delta=vec2(-delta.y,delta.x);
  shade+=shelterAt(sunUV+delta,P.y)+shelterAt(sunUV-delta,P.y);
  C=instanceColor*mix(vec3(1.),vec3(.607,.639,.72),shade*.25);
  float brushId=16.*fract(54.6*seed+.229*skirt);
  vec2 local=vec2(fract(brushId)>.5?U.x:1.-U.x,t);
  brush=(local+vec2(mod(floor(brushId),4.),floor(brushId*.25)))*.25;
  arch=vec3(skirt,strength,habit.a+.36*habit.b);
`;

const silk = `
  uniform sampler2D awns;
  in vec2 brush;
  in vec3 arch;
  void main() {
    vec2 pitch=fwidth(U);
    float lod=clamp(log2(${size}.*max(pitch.x,pitch.y))-.76,0.,5.);
    vec4 ink=textureLod(awns,brush,lod);
    vec2 edge=min(U,1.-U);
    float a=ink.a*smoothstep(0.,.226,edge.x)*smoothstep(.051,.491,U.y)*smoothstep(.0,.096,edge.y);
    if(a<.066)discard;
    vec3 fibres=ink.rgb/max(.003,ink.a);
    float side=2.*U.x-1.;
    float t=fibres.g;
    float shoulder=1.-side*side;
    float crest=smoothstep(.12,.928,t);
    float gold=smoothstep(-.131,.16,C.r-C.g);
    float direction=.036*side-.023*arch.x+.085*arch.z+.174*arch.y;
    float body=.788+.061*shoulder+.134*crest+direction;
    float fold=(fibres.r-.519)*mix(.993,.574,smoothstep(2.2,4.4,lod));
    vec3 light=C*(body+fold);
    light*=mix(vec3(.938,.87,.822),vec3(1.),crest*.91+.09*shoulder);
    vec3 glow=mix(vec3(.594,.762,.286),vec3(1.,.962,.717),gold);
    light+=glow*(.058*crest+.189*fibres.b)*smoothstep(.214,.642,C.g);
    light-=.62*max(light-.913,vec3(0.));
    frag=vec4(light,.81*a);
  }`;

export function tussocks({ air, pal, plants }) {
  const detail = { value: 1 };
  const awns = { value: null };
  const material = pal.paint(silk, { awns, detail }, wind, `
    out vec2 brush;
    out vec3 arch;
    ${windField}
    uniform sampler2D heights,sunMap;
    uniform vec2 sun;
    uniform float detail;
    float shelterAt(vec2 uv,float y){
      float d=textureLod(sunMap,uv,1.94).r*26.-3.-y;
      return smoothstep(.16,1.33,d);
    }
  `, { blending: T.CustomBlending, blendAlpha: 0.366 });
  const tussocks = new Scatter(air, material, 'Tussocks • arching plumes');
  const g = plant();
  // With flutter and all three skirts, bow spans [-.793, 1.277]
  // heights. The vertical projection includes up to .27 slope correction.
  g.userData.fieldBound = {
    x: 0.171, y: 0.665, w: 0.582, h: 1.036, u: 0.438, v: 0.494, pad: 0.152,
  };
  tussocks.build(1.23, plants[2], [g]);
  return {
    paint(pixels = paintAwns()) {
      awns.value = ribbonTexture(pixels);
    },
    update(zoom) {
      detail.value = smooth(21, 14, zoom);
      g.setDrawRange(...g.userData.levels[zoom < 7.4 ? 0 : detail.value ? 1 : 2]);
    },
  };
}
