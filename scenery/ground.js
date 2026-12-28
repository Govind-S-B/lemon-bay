import * as T from 'three';
import { uplands } from './uplands.js';
import { cascade } from './ravine.js';
import { Shape, smooth, mix, noise, random } from './core.js';

export function landscape({ trail, shore, falls }, river = cascade(falls)) {
  const hills = uplands(river, falls);
  const trailZ = (x) => trail.z + 0.4 * Math.sin((x + 26) * 0.49) + 0.75 * Math.sin((x + 26) * 0.19);
  const ramp = (x) =>
    trail.rise * (1.5 * smooth(26, 37, -x) + 1.6 * smooth(38, 48, -x) + 1.25 * smooth(47, 60, -x));
  const lane = (z) =>
    -25.28 - 0.22 * Math.sin(z * 1.3) - 0.16 * Math.sin(z * 2.3) - 1.3 * smooth(10, 13, z) * smooth(16, 13, z);
  const branch = (x) => 13.05 + 1.9 * Math.sin((x + 26) * 0.62);
  const path = (x, z) =>
    Math.min(
      Math.abs(z - trailZ(x)) + 0.9 * Math.max(0, x + 25.5),
      Math.abs(x - lane(z)) * 2.5 + 0.65 * Math.max(0, Math.abs(z) - 24),
      Math.abs(z - branch(x)) + 0.9 * Math.max(0, x + 26.5),
    );
  const coast = (x) =>
    25 +
    shore.width *
      (4.26 + 0.42 * (noise(0.38 * x, 34) - 0.5) + 0.31 * Math.sin(x * 0.24) + 0.16 * Math.sin(x * 0.96));
  // On steep slopes, grade a small shoulder under the roots. Keep its
  // centre unchanged, then feather it back into the surrounding ground.
  const pockets = new Map();
  const cell = (x, z) => Math.floor(x / 4) * 64 + Math.floor(z / 4);
  function terrace(t) {
    const { x, z, y, scale } = t;
    if (y < 0.621 || z > 23) return;
    const r = scale * 0.552;
    const dx = (ground(x - r, z) - ground(x + r, z)) / (2 * r);
    const dz = (ground(x, z - r) - ground(x, z + r)) / (2 * r);
    const slope = Math.hypot(dx, dz);
    if (slope < 0.599) return;
    t.downhill = Math.atan2(dz, dx);
    t.grade = slope;
    const distance = scale * 1.462;
    for (let i = Math.floor((x - distance) / 4); i <= Math.floor((x + distance) / 4); i++) {
      for (let j = Math.floor((z - distance) / 4); j <= Math.floor((z + distance) / 4); j++) {
        const key = i * 64 + j;
        if (!pockets.has(key)) pockets.set(key, []);
        pockets.get(key).push(t);
      }
    }
  }
  const ground = (x, z) => {
    const edge = Math.max(Math.abs(x), Math.abs(z));
    if (edge <= 25) return 0;
    const f = smooth(25, 26, edge);
    const distance = z - coast(x);
    const bumps = (noise(x * 1.24, z * 1.24) - 0.5) * 0.075 + (noise(x * 0.38, z * 0.38) - 0.5) * 0.19;
    const shelf = smooth(5.6, 2, Math.abs(z - trailZ(x)));
    const ledge = ramp(x) * shelf;
    const floor = bumps + 0.5 * smooth(26, 32, edge) * noise(x * 0.22, z * 0.22);
    let y =
      f *
      mix(
        floor + ledge + hills.relief(x, z),
        -0.115 - 0.064 * distance - 0.18 * Math.max(0, distance) + bumps * 0.4,
        smooth(24.8, coast(x) - 0.8, z),
      );
    const group = pockets.get(cell(x, z));
    if (group)
      for (const t of group) {
        const d = Math.hypot(x - t.x, z - t.z) / t.scale;
        y = mix(y, t.y, 0.924 * smooth(1.462, 0.664, d));
      }
    return y;
  };
  // Ground vertices are a quarter cell apart under the forest. Paint contact
  // shadows there while placing the trees. This field stays off the beach.
  const ao = new Uint8Array(673 * 437);
  function shade(x, z, r, strength) {
    x = 4 * (x + 84);
    z = 4 * (z + 84);
    r *= 4;
    for (let i = Math.max(0, Math.floor(x - r)); i <= Math.min(672, x + r); i++)
      for (let j = Math.max(0, Math.floor(z - r)); j <= Math.min(436, z + r); j++) {
        const d = ((i - x) ** 2 + (j - z) ** 2) / (r * r);
        if (d >= 1) continue;
        const k = 673 * j + i;
        ao[k] = Math.max(ao[k], 255 * strength * (1 - d) * (1 - d));
      }
  }
  function contact(x, z) {
    const t = 1 - ao[Math.round(4 * (x + 84)) + 673 * Math.round(4 * (z + 84))] / 255;
    return [t, t, t];
  }
  return { trailZ, ramp, path, coast, ground, hills, shade, contact, terrace };
}

// Small painted tufts between the geometry blades. Shadows and the bright
// tapered stroke are separate so the edge still reads at map scale.
export function undergrowth() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d'),
    r = random(2194);
  ctx.fillStyle = '#757575';
  ctx.fillRect(0, 0, 512, 512);
  const dots = [];
  for (let i = 0; i < 2600; i++) {
    const x = r(0, 512),
      y = r(0, 512);
    for (let j = 0; j < 3; j++) {
      const dx = (j - 1) * r(4, 11) + r(-3, 3),
        dy = -r(4, 16);
      const w = r(1.4, 3.3),
        shade = r(121, 251);
      for (const u of [x, x - 512, x + 512])
        for (const v of [y, y + 512]) {
          if (u < -15 || u > 527 || v > 532) continue;
          dots.push([u, v, dx, dy, w, shade]);
        }
    }
  }
  dots.sort((a, b) => a[1] - b[1]);
  for (const [x, y, dx, dy, w, shade] of dots) {
    ctx.beginPath();
    ctx.moveTo(x - w, y);
    ctx.quadraticCurveTo(x + dx * 0.33 - w, y + dy * 0.65, x + dx, y + dy);
    ctx.lineTo(x + w, y);
    ctx.closePath();
    ctx.strokeStyle = 'rgba(25,25,25,.55)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    const grad = ctx.createLinearGradient(x, y, x + dx, y + dy);
    grad.addColorStop(0, '#414141');
    grad.addColorStop(0.92, `rgb(${shade},${shade},${shade})`);
    ctx.fillStyle = grad;
    ctx.fill();
  }
  const t = new T.CanvasTexture(canvas);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}

const earth = `
uniform sampler2D blades;
uniform float pathWidth;
void main() {
  vec2 p=P.xz;
  vec4 f=noise4(p*.171);
  vec4 g=noise4(p*.032);
  vec4 b=noise4(p*.0073);
  float edge=max(abs(p.x),abs(p.y));
  float jitter=dot(f,vec4(.07,.091,.093,.12))+g.b*.19;
  float d=edge+jitter;
  float fine=texture2D(grain,p*.12,-2.1).r-.5;
  vec2 grassUV=vec2(p.x-p.y,-p.x-p.y)*.151;
  float leaves=texture2D(blades,grassUV,-.761).r-.44;
  float grainy=fine*.179+dot(f,vec4(.26,.19,.11,.065))+dot(g,vec4(.086,.052,.087,.064));
  float mottling=dot(b,vec4(.041,.06,.115,.106));
  float check=mod(floor(p.x)+floor(p.y),2.);
  float rim=smoothstep(17.,22.,edge);
  vec3 lawn=mix(vec3(.707,.781,.314),vec3(.668,.753,.296),check);
  float nap=noise4(grassUV*vec2(.41,.15)).r;
  lawn+=grainy*.378+mottling*.27+g.a*.026+nap*.049+vec3(.055,.032,-.018)*b.b;
  lawn-=vec3(.067,.05,.014)*rim;
  float border=smoothstep(21.79,22.15,d);
  float far=smoothstep(.024,.077,fwidth(p.x));
  vec3 rough=mix(vec3(.522,.681,.196),vec3(.443,.604,.162),smoothstep(22.,25.,edge));
  // Retain large patches of colour in the turf. Let the fine flecks
  // fade with the blade meshes, so the verge stays quiet at a distance.
  float depth=smoothstep(22.,22.44,d)*(1.-smoothstep(24.41,25.,d));
  rough+=grainy*.439+mottling*.563+leaves*.427;
  rough+=far*(vec3(.041,.019,.071)+fine*.063+leaves*.306);
  rough+=vec3(.036,.039,.009)*(depth-.79);
  rough-=vec3(.025,.024,.008)*smoothstep(24.18,24.99,d);
  rough+=smoothstep(.29,.45,f.r)*vec3(.065,.055,.028);
  vec3 color=mix(lawn,rough,border);
  vec3 meadow=vec3(.51,.60,.22)+grainy*.449+mottling+leaves*.239;
  float hill=smoothstep(.54,3.41,P.y)*smoothstep(24.92,28.,edge);
  vec3 moss=mix(vec3(.409,.573,.144),vec3(.548,.681,.213),.47+.77*b.b)+leaves*.435+grainy*.45+mottling;
  vec3 bank=mix(vec3(.509,.451,.391),moss,smoothstep(.44,.83,normalize(N).y+.08*g.a));
  meadow=mix(meadow,bank,hill);
  float track=1.-smoothstep(.38,.8,U.x/pathWidth+jitter*1.8);
  track*=mix(.48,1.,smoothstep(25.45,26.53,-p.x));
  track=max(track,(1.-smoothstep(.04,.23,abs(edge-25.09+jitter)))*.62);
  vec3 dust=vec3(.865,.685,.372)+grainy*.55+mottling;
  meadow=mix(meadow,dust,track);
  float beach=smoothstep(24.76,25.44,p.y+jitter*2.);
  vec3 sand=mix(vec3(.697,.472,.26),vec3(.805,.594,.32),(1.-smoothstep(-2.8,-.8,U.y+g.b*.35)));
  sand+=grainy*.25+mottling*.57;
  sand*=1.-.085*smoothstep(-.91,-.27,U.y+g.b*.21);
  meadow=mix(meadow,sand,beach);
  color=mix(color,meadow,smoothstep(24.86,25.1,d));
  color=mix(color,dust*.88,(1.-smoothstep(.015,.12,abs(d-22.04)))*smoothstep(-.2,.45,g.a+f.b));
  // A canopy may cast across the entire verge and into the first few
  // planting rows. Apply its projected shadow independently of turf type.
  if(edge>15.) color=mix(color,shade(color,normalize(N),.3),smoothstep(15.,20.,edge));
  color*=C.r;
  gl_FragColor=vec4(color,mix(.57,.19,border*(1.-smoothstep(24.9,25.5,d))));
}`;

export function terrain(group, pal, land, options) {
  const material = pal.paint(earth, { blades: pal.blades, pathWidth: { value: options.trail.width } }, '', {
    defines: { SOFT_GROUND: 1 },
  });
  // The narrow tidal strip needs far more samples than the level board.
  // Match both boundary rows to the coarser ground. Split into tiles so
  // inspecting a leaf does not also submit every grain of sand on the coast.
  function patch(x0, x1, z0, z1, dx, dz, name, bank = false) {
    const soil = new Shape();
    const cols = Math.round((x1 - x0) / dx),
      rows = Math.round((z1 - z0) / dz);
    for (let j = 0; j <= rows; j++) {
      const z = mix(z0, z1, j / rows);
      for (let i = 0; i <= cols; i++) {
        const x = mix(x0, x1, i / cols);
        let y = land.ground(x, z);
        if (bank && (j === 0 || j === rows)) {
          const a = Math.floor(x * 4) / 4;
          y = mix(land.ground(a, z), land.ground(a + 0.25, z), 4 * (x - a));
        }
        const k = soil.point(
          x,
          y,
          z,
          z < 25 ? land.contact(x, z) : undefined,
          land.path(x, z),
          z - land.coast(x),
        );
        if (i && j) soil.quad(k - cols - 2, k - 1, k, k - cols - 1);
      }
    }
    soil.add(group, material, name);
  }
  for (let x = -84; x < 84; x += 14) {
    const end = x + 14;
    for (let z = -84; z < 25; z += 14) {
      const dz = Math.min(z + 14, 25);
      const board = x >= -14 && end <= 14 && z >= -14 && dz <= 14;
      const step = board ? 1 : 0.25;
      patch(x, end, z, dz, step, step, 'Meadow • 44 cells and grass verge');
    }
    patch(x, end, 25, 34, 0.125, 0.09375, 'Foreshore • tidal sand', true);
    patch(x, end, 34, 84, 0.25, 2, 'Offshore • seabed');
  }
}
