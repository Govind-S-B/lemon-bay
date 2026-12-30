import * as T from 'three';
import { windField } from './wind.js';
import { Shape, Scatter, clamp, noise, random, smooth } from '../../../scenery/core.js';

// The small gaps between clumps follow the direction of the longer grass.
export const surface = `
  {
    vec4 turn=noise4(q*vec2(.009,.014));
    vec2 fibres=vec2(q.x-.48*q.y+.26*turn.b+.91*turn.a,q.y);
    vec4 floss=noise4(fibres*vec2(.098,.024));
    float silk=.049*floss.r+.107*floss.g+.055*floss.b+.058*turn.b;
    meadow+=growth*(vec3(1.,.93,.47)*silk-.062*meadow);
  }`;

const tileSize = 192;

// Each ribbon carries an independent brushful of grasses. Draw the curled
// blades from back to front, encoding fold, height and bloom in RGB.
// Premultiplication preserves their fine pale edges in the distant mips.
function paintGrass() {
  const r = random(64137),
    n = tileSize,
    width = 4 * n;
  const bytes = new Uint8Array(4 * width * width);
  for (let i = 0; i < 16; i++) {
    const ox = (i % 4) * n,
      oy = (i >> 2) * n;
    const part = r(0.32, 0.68);
    for (let b = 0; b < 47; b++) {
      const behind = b < 24;
      const tall = b >= 45;
      const x = r(0.21, 0.79),
        y = r(0.02, 0.13);
      const extent = x - part;
      const end = clamp(x + r(-0.092, 0.11) + extent * 0.26, 0.074, 0.926);
      const curl = r(-0.055, 0.047);
      const tip = tall
        ? r(0.866, 0.996)
        : r(0.703, 0.968) - Math.abs(extent) * 0.17 - (behind ? 0 : r(0.025, 0.18));
      const half = n * (tall ? r(0.0135, 0.022) : behind ? r(0.009, 0.025) : r(0.021, 0.047));
      const ivory = r() < 0.16;
      const tone = r(0.328, 0.61) + (ivory ? 0.084 : 0);
      const face = r() < 0.5 ? -1 : 1;
      for (let j = Math.ceil(n * y); j < n * tip; j++) {
        const t = (j / n - y) / (tip - y);
        const center = n * (x + (end - x) * t * (0.44 + 0.56 * t) + 4 * curl * t * (1 - t));
        const w = half * Math.sqrt(1 - t) * (0.89 + 0.49 * smooth(0.08, 0.71, t));
        const glow = smooth(0.48, 0.976, t);
        for (let k = Math.ceil(center - w - 1); k <= center + w + 1; k++) {
          const edge = k - center,
            u = (face * edge) / (w + 0.4);
          const fold = 0.088 * (1 - Math.abs(u)) + 0.032 * u - 0.103 * u * u;
          const a = smooth(-1, 1, w - Math.abs(edge)) * smooth(0, 0.21, t);
          const p = ((j + oy) * width + k + ox) * 4;
          bytes[p] = 255 * (tone + fold) * a + bytes[p] * (1 - a);
          bytes[p + 1] = 255 * t * a + bytes[p + 1] * (1 - a);
          bytes[p + 2] = 255 * (tall ? glow : ivory ? 0.44 * glow : 0) * a + bytes[p + 2] * (1 - a);
          bytes[p + 3] = 255 * a + bytes[p + 3] * (1 - a);
        }
      }
    }
  }
  const t = new T.DataTexture(bytes, width, width);
  t.generateMipmaps = true;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}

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
  varying vec2 brush;
  varying float wave;
  void main(){
    vec2 pitch=fwidth(U);
    float lod=clamp(log2(${tileSize}.*max(pitch.x,pitch.y))-.68,0.,5.);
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
    gl_FragColor=vec4(color,a*.941);
  }`;

export function meadow({ air, pal, land }, { drift } = {}) {
  const bow = { value: 1 },
    arch = { value: 1 };
  const material = pal.paint(silk, { grass: { value: paintGrass() }, bow, arch }, bend, {
    blending: T.CustomBlending,
    blendAlpha: 0.397,
  });
  material.vertexShader =
    `
    ${windField}
    uniform sampler2D heights,sunMap;
    uniform vec2 sun;
    uniform float bow,arch;
    float shadow(vec2 at,float y){
      float d=textureLod(sunMap,at,1.219).r*26.-3.-y;
      return smoothstep(.135,1.24,d);
    }
    varying vec2 brush;
    varying float wave;
  ` + material.vertexShader;
  const strip = new Shape();
  for (const t of [0, 0.56, 1])
    for (const u of [0, 0.5, 1]) {
      const j = strip.point(u - 0.5, t, 0, undefined, u, t);
      if (t && u) strip.quad(j - 4, j - 3, j, j - 1);
    }
  const full = strip.index.length;
  strip.quad(0, 2, 5, 3);
  strip.quad(3, 5, 8, 6);
  const flat = strip.index.length;
  strip.quad(0, 2, 8, 6);
  const g = strip.geometry();
  const r = random(31316);
  const field = new Scatter(air, material, 'Zephyr • sunlit bent grass', true);
  // The diagonal bins remain compact in the world frame, but sort along
  // the camera axis. An irrational row offset breaks up recurrent gaps.
  const limit = 83.7 * Math.SQRT2;
  for (let j = -590; j <= 590; j++) {
    const v = j * 0.201;
    const side = limit - Math.abs(v);
    const offset = (j * 0.618034) % 1;
    for (let i = -Math.floor(side / 0.357); i <= side / 0.357; i++) {
      const u = (i + offset + r(-0.59, 0.59)) * 0.357;
      const roll = noise(u * 0.52 + 8.32, v * 0.87) - 0.5;
      const d = v + r(-0.189, 0.189) + 0.31 * roll;
      const x = clamp((u + d) * Math.SQRT1_2, -83.99, 83.99);
      const z = clamp((d - u) * Math.SQRT1_2, -83.99, 83.99);
      if (Math.max(Math.abs(x), Math.abs(z)) < 23) continue;
      const tuftData = land.planting(x, z);
      if (!tuftData) continue;
      const { height, growth, tone, lean, gold } = tuftData;
      if (growth < 0.06 || r() > growth * 1.17) continue;
      const w = (0.361 + 0.425 * height) * r(0.87, 1.21);
      const h = height * r(0.854, 1.18) * (1 + 0.406 * roll) * (drift ? 1 - 0.35 * drift(x, z, gold) : 1);
      const tile = Math.floor(d / 10) * 128 + Math.floor(u / 10);
      const contact = 0.63 + 0.37 * land.contact(x, z);
      tone[0] = Math.min(1, tone[0] * contact);
      tone[1] *= contact;
      tone[2] *= contact;
      field.put(g, x, land.ground(x, z) - 0.021, z, w, h, w, lean, tone, tile);
    }
  }
  for (const m of field.build()) {
    m.userData.sway = 0.81;
    m.boundingSphere.radius += m.userData.sway;
  }
  g.setDrawRange(0, full);
  return {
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
