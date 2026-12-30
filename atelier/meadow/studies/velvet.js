import * as T from 'three';
import {
  Shape,
  Scatter,
  visibleInstances,
  random,
  noise,
  clamp,
  smooth,
  pack,
} from '../../../scenery/core.js';

// Sixteen brushes. Rasterize from the back of each lock towards the viewer
// so the hairs crossing its shoulder run almost the full length of the stem.
// Weighted colour and coverage share the same mip chain, right down to a
// three-pixel silhouette in the village overview.
function fibres() {
  const r = random(71932);
  const side = 128,
    size = 4 * side,
    rgba = new Uint8Array(size * size * 4);
  for (let i = 0; i < 16; i++) {
    const base = ((i % 4) + (i >> 2) * size) * side;
    const crest = r(-0.2, 0.2);
    for (let j = 0; j < 13; j++) {
      const root = r(-0.38, 0.38);
      const curl = r(-0.175, 0.175);
      const top = 0.845 + r(-0.16, 0.138) - root * (root - crest) * 1.15;
      const tint = r(-0.083, 0.072);
      for (let b = 0; b < 4; b++) {
        const foot = root + r(-0.053, 0.053);
        const w = r(3.7, 6.9);
        const bias = r(-0.06, 0.059);
        const lift = Math.min(0.98, top + r(-0.082, 0.108));
        const ink = 0.455 + tint + r(-0.094, 0.13);
        for (let row = 0; row < side * lift; row++) {
          const t = row / (side * lift);
          const x = side * (0.5 + foot * (0.78 + 0.255 * t) + t * (bias + curl * t));
          const width = w * (1 - 0.68 * t * t) * smooth(1.01, 0.73, t);
          const glint = smooth(0.49, 1, t);
          for (let k = Math.max(0, Math.floor(x - width)); k < Math.min(side, x + width + 1); k++) {
            const u = (k - x) / width;
            const a = 0.84 * clamp(width + 0.43 - Math.abs(k - x));
            const index = (base + row * size + k) * 4;
            const value = 255 * clamp(ink + 0.151 * glint - 0.063 * u);
            rgba[index] = value * a + rgba[index] * (1 - a);
            rgba[index + 1] = 255 * glint * a + rgba[index + 1] * (1 - a);
            rgba[index + 2] = 255 * t * a + rgba[index + 2] * (1 - a);
            rgba[index + 3] = 255 * a + rgba[index + 3] * (1 - a);
          }
        }
      }
    }
  }
  const texture = new T.DataTexture(rgba, size, size);
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  return texture;
}

// A double-curved fin carries the nap. The fronts overlap, but the roots
// converge into a much narrower footprint. Keep the high and low silhouettes
// on the same vertices to avoid a pop on the way into a stand.
function lock() {
  const s = new Shape();
  for (const t of [0, 0.36, 0.7, 1]) {
    for (let j = -2; j <= 2; j++) {
      const u = j * 0.25;
      const x = u * (0.49 + 0.74 * t);
      const y = t * (1.12 - t * 0.09 - u * u * 0.62);
      const z = (0.035 - u * u * 0.23) * t - 0.286 * t * t;
      const k = s.point(x, y, z, [1, 1, 1], u + 0.5, t);
      if (t > 0 && j > -2) s.quad(k - 6, k - 5, k, k - 1);
    }
  }
  const g = s.geometry();
  const near = s.index.length;
  for (const k of [0, 2, 10, 12]) {
    const d = k < 10 ? 10 : 5;
    s.quad(k, k + 2, k + 2 + d, k + d);
  }
  g.setIndex(s.index);
  pack(g);
  // Include even the leeward tips displaced in the vertex shader.
  g.boundingSphere.radius += 0.86;
  g.userData.near = near;
  return g;
}

const bend = `
  vec2 pivot=instanceMatrix[3].xz+modelMatrix[3].xz;
  float seed=fract(dot(pivot,vec2(12.52,-7.883)));
  vec2 direction=normalize(instanceMatrix[0].xz);
  float roll=clamp(.49-.79*(direction.x+direction.y)+.34*(seed-.5),-.42,.86);
  float y=P.y-instanceMatrix[3].y;
  P.xz+=vec2(.7071,-.7071)*y*roll*(.6+.4*U.y);
  vec2 slotXY=vec2(floor(seed*4.),floor(fract(seed*4.)*4.));
  if(fract(seed*16.)>.5) U.x=1.-U.x;
  brush=(U+slotXY)*.25;
  C*=.976+.076*roll;
`;

// The highest tufts catch a travelling pulse of wind. Bend the tips away
// from the sun and let them recover in little eddies after it passes.
const breeze = `
  float phase=dot(pivot,vec2(-.84,.46))+1.57*time;
  phase+=.71*sin(dot(pivot,vec2(.22,.79))-.41*time);
  float gust=sin(phase)+.43*sin(phase*1.81+seed*.86+pivot.x*.65);
  float fall=.131*gust*U.y;
  P+=vec3(.707,-.31,-.707)*fall*y;
  C*=1.018+.113*gust*U.y;
`;

const silk = `
  uniform sampler2D threads;
  varying vec2 brush;
  void main(){
    vec4 f=texture2D(threads,brush,-.77);
    float far=smoothstep(.077,.193,fwidth(U.y));
    float edge=min(min(U.x,1.-U.x),min(U.y,1.-U.y));
    if(f.a*smoothstep(.002,.098,edge)<.284) discard;
    vec3 fibre=f.rgb/max(.1,f.a);
    float crown=1.-4.*(U.x-.5)*(U.x-.5);
    vec2 uv=(P.xz-P.y*sun)*vec2(1.,-1.)/168.+.5;
    float shadow=0.;
    vec2 d=vec2(.00168,.00082);
    for (int i=0;i<4;i++) {
      shadow+=.25*smoothstep(.09,1.82,sunHeight(uv+d,2.49)-P.y);
      d=vec2(-d.y,d.x);
    }
    float level=.46*fibre.b+.54*U.y;
    float value=.864+.136*smoothstep(.015,.87,level)+.037*crown+.445*(fibre.r-.55);
    vec3 tint=C*mix(vec3(.889,.947,.768),vec3(1.026,1.,1.07),smoothstep(.05,.71,level));
    vec3 glint=vec3(.076,.071,.107)*fibre.g*(.65+.35*crown);
    float honey=smoothstep(-.14,.16,C.r-C.g);
    vec3 shade=mix(vec3(.589,.635,.726),vec3(.582,.564,.591),honey);
    vec3 colour=mix(tint*value+glint,C*1.043+vec3(.026,.023,.032),.34*far);
    colour*=mix(vec3(1.),shade,shadow);
    gl_FragColor=vec4(colour,.13);
  }
`;

export const surface = `{
  vec2 flow=q*vec2(.77,.47);
  flow.x-=.69*flow.y;
  meadow*=1.-growth*(.128-.087*noise4(flow*.048).b);
}`;

export function meadow({ late, air, pal, land }) {
  const threads = { value: fibres() };
  function layer(group, deform, name) {
    const paint = pal.paint(silk, { threads }, deform);
    paint.vertexShader = 'varying vec2 brush;\n' + paint.vertexShader;
    return new Scatter(group, paint, name, true);
  }
  const fins = layer(late, bend, 'Velvet • combed oat grass');
  const tips = layer(air, bend + breeze, 'Velvet • drifting tassels');
  const model = lock();
  const r = random(97938);
  const step = 0.208;
  for (let i = -84; i < 84; i += step) {
    for (let j = -84; j < 84; j += step) {
      const x = i + step * r(-0.15, 1.15),
        z = j + step * r(-0.15, 1.15);
      if (Math.max(Math.abs(x), Math.abs(z)) < 23) continue;
      const { growth, lean, tone, gold, height } = land.field(x, z);
      if (growth < 0.04 || r() > 1.23 * growth) continue;
      const u = (x - z) * Math.SQRT1_2,
        v = (x + z) * Math.SQRT1_2;
      const roll = noise(u * 0.226 + 0.127 * v, v * 0.418 + 0.272 * Math.sin(u * 0.715));
      const rise = noise(0.73 * u + roll, 1.39 * v - roll);
      const ridge = smooth(0.08, 0.89, roll * 0.64 + 0.36 * rise);
      const reach = r(0.79, 1.25);
      const sways = reach > 1.15 && growth > 0.52;
      const tall = height * (0.89 + 0.28 * ridge) * reach * (0.963 + 0.093 * gold);
      const width = (0.218 + 0.5 * tall) * r(0.7, 1.34) * (0.57 + 0.43 * growth) * (sways ? 0.77 : 1);
      const turn = 0.29 * (lean - 1.08) + 0.76 * (roll - 0.5) + r(-0.24, 0.24);
      const angle = Math.PI / 4 + clamp(turn, -0.42, 0.42);
      const sun = (0.838 + 0.18 * ridge) * r(0.961, 1.042);
      const colour = [
        clamp((tone[0] + 0.092 * gold - 0.033) * sun),
        clamp(tone[1] * sun),
        clamp(tone[2] * sun * 0.94),
      ];
      // The wind pass keeps a whole tile alive until it leaves the view.
      // Static locks have finer per-instance culling, so tiles can be larger.
      const span = sways ? 7 : 12;
      const tile = Math.floor(x / span) * 256 + Math.floor(z / span);
      const batch = sways ? tips : fins;
      batch.put(model, x, land.ground(x, z) - 0.043, z, width, tall, width, angle, colour, tile);
    }
  }
  const cull = visibleInstances(fins.build());
  tips.build();
  return {
    cull,
    update(zoom) {
      const near = model.userData.near;
      if (zoom > 13) model.setDrawRange(near, model.index.count - near);
      else model.setDrawRange(0, near);
    },
  };
}
