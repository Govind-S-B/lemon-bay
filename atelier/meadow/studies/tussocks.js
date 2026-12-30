import * as T from 'three';
import { windField } from './wind.js';
import { Shape, Scatter, random, noise, smooth, clamp, mix } from '../../../scenery/core.js';

export const surface = `{
  vec4 hollow=noise4(q*vec2(.026,.051));
  vec2 comb=vec2(q.x-.7*q.y+.25*hollow.g, q.y)*vec2(.143,.038);
  vec4 fibre=noise4(comb);
  float silk=.148*fibre.g+.052*fibre.r+.079*fibre.b+.079*hollow.a;
  meadow+=growth*(vec3(1.,.91,.71)*silk-meadow*.084);
}`;

// Paint long bundles of awns. The lighter face of a folded blade follows
// its curve all the way into the tiny bright point. Store the ink with
// coverage so each bundle also has an unbroken silhouette at map scale.
const size = 192;
function awns() {
  const r = random(63154);
  const span = size * 4;
  const pixels = new Uint8Array(4 * span * span);
  for (let i = 0; i < 16; i++) {
    const base = size * ((i % 4) + (i >> 2) * span);
    const crown = r(0.27, 0.73);
    for (let j = 0; j < 32; j++) {
      const x = r(0.093, 0.907),
        diff = x - crown;
      const loose = j > 28;
      const shoulder = loose ? r(0.687, 0.98) : r(0.682, 0.909) - 0.135 * diff * diff - 0.259 * (j / 32) ** 3;
      const slant = r(-0.044, 0.044) + 0.061 * diff;
      const curl = r(-0.054, 0.054);
      const paint = r(0.412, 0.596);
      for (let i = 0; i < 6; i++) {
        if (loose && i > 1) break;
        const fine = i === 5 || loose;
        const x0 = x + r(-0.047, 0.047);
        const drift = slant + r(-0.077, 0.077);
        const tip = Math.min(0.984, shoulder + (fine ? r(0.053, 0.181) : r(-0.083, 0.041)));
        const width = size * (fine ? r(0.005, 0.012) : r(0.008, 0.026));
        const tint = paint + r(-0.145, 0.133);
        const flip = r() < 0.5 ? -1 : 1;
        for (let y = 0; y < tip * size; y++) {
          const t = y / (size * tip);
          const centre = size * (x0 + t * t * drift + 4 * curl * t * (1 - t));
          const half = width * Math.sqrt(1 - t) * (0.71 + 0.67 * t);
          const high = smooth(0.54, 0.98, t);
          for (
            let a = Math.max(0, Math.floor(centre - half));
            a <= Math.min(size - 1, Math.ceil(centre + half));
            a++
          ) {
            const edge = Math.abs(a - centre);
            const f = (flip * (a - centre)) / (half + 0.45);
            const value = clamp(
              tint + 0.072 * f + 0.061 * (1 - 2 * Math.abs(f)) + high * 0.071 + (loose ? 0.144 * t : 0),
            );
            const alpha = 0.87 * clamp(half + 0.69 - edge);
            const k = 4 * (base + span * y + a),
              old = 1 - alpha;
            pixels[k] = pixels[k] * old + 255 * value * alpha;
            pixels[k + 1] = pixels[k + 1] * old + 255 * t * alpha;
            pixels[k + 2] = pixels[k + 2] * old + 255 * high * alpha * (fine ? 1 : 0.27);
            pixels[k + 3] = pixels[k + 3] * old + 255 * alpha;
          }
        }
      }
    }
  }
  const texture = new T.DataTexture(pixels, span, span);
  texture.generateMipmaps = texture.needsUpdate = true;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.magFilter = T.LinearFilter;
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
          const k = s.point(side * w, h * t - 0.078, z, [(skirt + 1) * 0.5, 1, 1], u, t);
          if (x && y) s.quad(k - across - 2, k - across - 1, k, k - 1);
        }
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
  varying vec2 brush;
  varying vec3 arch;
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
    gl_FragColor=vec4(light,.81*a);
  }`;

// Along the warmer hillside, scalloped lanes of taller plants alternate
// with finer undergrowth. The fine coat can sample this same field to
// part below a crest and grow back to full height between the ribbons.
export function drift(x, z, gold) {
  if (gold <= 0.28) return 0;
  const u = (x - z) * Math.SQRT1_2,
    v = (x + z) * Math.SQRT1_2;
  const fold = noise(0.149 * u - 3.27, 0.197 * v);
  const lane = v - 0.157 * u + 2.62 * fold + 1.39 * Math.sin(0.418 * u + 0.132 * v);
  const pocket = noise(0.207 * u + 2.28, 0.452 * lane);
  const feather = noise(0.682 * u + 0.32 * v, 0.96 * lane - 3.13);
  const wash = 0.647 * pocket + 0.212 * feather + 0.141 * fold;
  return smooth(0.28, 0.883, gold) * (0.098 + 0.902 * smooth(0.23, 0.698, wash));
}

export function meadow({ air, pal, land }, { accent = false } = {}) {
  const detail = { value: 1 };
  const material = pal.paint(silk, { awns: { value: awns() }, detail }, wind, {
    blending: T.CustomBlending,
    blendAlpha: 0.366,
  });
  material.vertexShader =
    `
    varying vec2 brush;
    varying vec3 arch;
    ${windField}
    uniform sampler2D heights,sunMap;
    uniform vec2 sun;
    uniform float detail;
    float shelterAt(vec2 uv,float y){
      float d=textureLod(sunMap,uv,1.94).r*26.-3.-y;
      return smoothstep(.16,1.33,d);
    }
  ` + material.vertexShader;
  const tussocks = new Scatter(air, material, 'Tussocks • arching plumes', true);
  const g = plant(),
    r = random(13949),
    select = random(6278);
  const bound = 83.6 * Math.SQRT2;
  for (let j = -267; j <= 267; j++) {
    const d = 0.443 * j,
      side = bound - Math.abs(d);
    for (let i = -Math.floor(side / 0.492); i <= side / 0.492; i++) {
      const u = (i + r(-0.52, 0.52) + ((j * 0.618034) % 1)) * 0.492;
      const swirl = noise(0.316 * u, 0.271 * d);
      const v = d + r(-0.297, 0.297) + 1.576 * (swirl - 0.5);
      const x = (v + u) * Math.SQRT1_2,
        z = (v - u) * Math.SQRT1_2;
      if (Math.max(Math.abs(x), Math.abs(z)) < 23) continue;
      const tuftData = land.planting(x, z);
      if (!tuftData) continue;
      const { height, growth, tone, gold, lean } = tuftData;
      if (growth < 0.07 || r() > 1.39 * growth) continue;
      const patch = accent ? drift(x, z, gold) : 1;
      if (accent && (patch < 0.054 || select() > 0.947 * patch)) continue;
      const band = noise(0.145 * u - 4.38, 0.291 * v + 0.1 * u + swirl);
      const shape = noise(0.586 * u + 2.78, 0.933 * v + 1.42 * band);
      const swell = smooth(0.193, 0.802, 0.52 * band + 0.48 * shape);
      const base = land.ground(x, z);
      const slope = land.ground(x - 0.188, z - 0.763) - base;
      const color =
        r(0.974, 1.04) *
        (0.849 + 0.184 * swell) *
        (1 - 0.126 * Math.tanh(slope * 3.14) - 0.151 * smooth(0.101, 0.582, slope));
      const contact = Math.min(
        land.contact(x, z),
        land.contact(x + 0.38, z - 0.34),
        land.contact(x + 0.05, z - 0.35),
      );
      const h =
        height *
        (0.831 + 0.486 * swell + 0.223 * gold) *
        mix(0.637, 1, smooth(0.84, 0.99, contact)) *
        r(0.864, 1.14) *
        (accent ? 0.81 + 0.31 * patch : 1);
      const width = (0.584 + 0.46 * height + 0.198 * swell) * r(0.834, 1.176) * (0.6 + 0.4 * growth);
      const turn = 0.785 + 0.21 * (lean - 1.1) + 0.29 * (swirl - 0.5) + r(-0.36, 0.36);
      const tile = Math.floor(u / 8) * 128 + Math.floor(v / 8);
      const tint = [
        clamp(tone[0] * color * (0.936 + 0.085 * gold)),
        clamp(tone[1] * color * (1 - 0.062 * gold)),
        clamp((tone[2] + 0.035 - 0.056 * gold) * color),
      ];
      tussocks.put(g, x, base - 0.027, z, width, h, width, turn, tint, tile);
    }
  }
  for (const m of tussocks.build()) {
    m.userData.sway = 1.23;
    m.boundingSphere.radius += m.userData.sway;
  }
  return {
    update(zoom) {
      detail.value = smooth(21, 14, zoom);
      g.setDrawRange(...g.userData.levels[zoom < 7.4 ? 0 : detail.value ? 1 : 2]);
    },
  };
}
