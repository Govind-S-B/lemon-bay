import { raster } from './raster.js';
import * as T from 'three';
import { uplands } from './uplands.js';
import { cascade } from './ravine.js';
import { coachRoad } from './road.js';
import { smooth, mix, noise, random } from './core.js';

export function landscape({ trail, shore, falls }, river = cascade(falls)) {
  const hills = uplands(river, falls);
  const road = coachRoad(trail);
  const { trailZ, grade: ramp } = road;
  const lane = (z) =>
    -25.28 -
    0.22 * Math.sin(z * 1.3) -
    0.16 * Math.sin(z * 2.3) -
    1.3 * smooth(10, 13, z) * smooth(16, 13, z);
  const branch = (x) => 13.05 + 1.9 * Math.sin((x + 26) * 0.62);
  const path = (x, z, column, side = lane(z)) =>
    Math.min(
      road.distance(x, z),
      Math.abs(z - (column ? column.trail : trailZ(x))) + 0.9 * Math.max(0, x + 29.75),
      Math.abs(x - side) * 2.5 + 0.65 * Math.max(0, Math.abs(z) - 24),
      trail.width * (Math.abs(z - (column ? column.branch : branch(x))) + 0.9 * Math.max(0, x + 26.5)),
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
  const column = (x) => ({ trail: trailZ(x), ramp: ramp(x), coast: coast(x), branch: branch(x) });
  const ground = (x, z, column) => {
    const edge = Math.max(Math.abs(x), Math.abs(z));
    if (edge <= 25) return 0;
    const f = edge >= 26 ? 1 : smooth(25, 26, edge);
    // Most samples are wholly on land or under water. Keep the full
    // beach blend in the transition and around the roots by the strand.
    const dry = z <= 24.8 && shore.width >= 0.17;
    const tide = dry ? 0 : column ? column.coast : coast(x);
    const sand = dry ? 0 : smooth(24.8, tide - 0.8, z);
    const bumps = (noise(x * 1.24, z * 1.24) - 0.5) * 0.075 + (noise(x * 0.38, z * 0.38) - 0.5) * 0.19;
    let y = 0;
    if (sand < 1) {
      const shelf = x >= -26 ? 0 : smooth(5.6, 2, Math.abs(z - (column ? column.trail : trailZ(x))));
      const ledge = shelf && (column ? column.ramp : ramp(x)) * shelf;
      const floor = bumps + 0.5 * (edge >= 32 ? 1 : smooth(26, 32, edge)) * noise(x * 0.22, z * 0.22);
      y = floor + ledge + hills.relief(x, z);
      if (x < -25 && Math.abs(z - trail.z) < 14) {
        const shoulder = Math.min(road.distance(x, z), Math.abs(z - (column ? column.trail : trailZ(x))));
        y = mix(y, column ? column.ramp : ramp(x), Math.max(road.meadow(x, z), smooth(2.6, 1.22, shoulder)));
      }
    }
    if (sand > 0) {
      const distance = z - tide;
      y = mix(y, -0.115 - 0.064 * distance - 0.18 * Math.max(0, distance) + bumps * 0.4, sand);
    }
    y *= f;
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
  function contact(x, z, byte) {
    if (byte) return 255 - ao[4 * (x + 84) + 2692 * (z + 84)];
    const dark = ao[Math.round(4 * (x + 84)) + 673 * Math.round(4 * (z + 84))];
    const t = 1 - dark / 255;
    return [t, t, t];
  }
  return { road, trailZ, ramp, path, lane, coast, ground, hills, shade, contact, terrace, column };
}

// Small painted tufts between the geometry blades. Shadows and the bright
// tapered stroke are separate so the edge still reads at map scale.
export function undergrowth(renderer) {
  const dots = [],
    r = random(2194);
  for (let i = 0; i < 2600; i++) {
    const x = r(0, 512),
      y = r(0, 512);
    for (let j = -1; j <= 1; j++) {
      const dx = j * r(4, 11) + r(-3, 3),
        dy = -r(4, 16),
        w = r(1.4, 3.3),
        tone = Math.round(r(121, 251));
      for (let u = x - 512; u <= 527; u += 512)
        if (u >= -15) for (let v = y; v <= 532; v += 512) dots.push([u, v, dx, dy, w, tone]);
    }
  }
  dots.sort((a, b) => a[1] - b[1]);
  const { mark, texture } = raster(renderer, 512, dots.length);
  for (const [x, y, dx, dy, w, tone] of dots) mark(x, y, dx, dy, w, 0, tone, 1);
  return texture();
}

const earth = `
uniform sampler2D blades;
uniform float pathWidth;
uniform float meadowZ;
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
  // Sample the texture derivatives before choosing a turf pigment.
  float nap=noise4(grassUV*vec2(.41,.15)).r;
  float far=smoothstep(.024,.077,fwidth(p.x));
  float border=smoothstep(21.79,22.15,d);
  vec3 color=vec3(0.);
  if(border<1.){
    float check=mod(floor(p.x)+floor(p.y),2.);
    vec3 lawn=mix(vec3(.707,.781,.314),vec3(.668,.753,.296),check);
    lawn+=grainy*.378+mottling*.27+g.a*.026+nap*.049+vec3(.055,.032,-.018)*b.b;
    color=lawn-vec3(.067,.05,.014)*smoothstep(17.,22.,edge);
    if(edge<=15.) {
      gl_FragColor=vec4(color,.57);
      return;
    }
  }
  vec3 dust=vec3(.865,.685,.372)+grainy*.55+mottling;
  if(border>0. && d<25.1){
    vec3 rough=mix(vec3(.522,.681,.196),vec3(.443,.604,.162),smoothstep(22.,25.,edge));
    float depth=smoothstep(22.,22.44,d)*(1.-smoothstep(24.41,25.,d));
    rough+=grainy*.439+mottling*.563+leaves*.427;
    rough+=far*(vec3(.041,.019,.071)+fine*.063+leaves*.306);
    rough+=vec3(.036,.039,.009)*(depth-.79);
    rough-=vec3(.025,.024,.008)*smoothstep(24.18,24.99,d);
    rough+=smoothstep(.29,.45,f.r)*vec3(.065,.055,.028);
    color=mix(color,rough,border);
    color=mix(color,dust*.88,(1.-smoothstep(.015,.12,abs(d-22.04)))*smoothstep(-.2,.45,g.a+f.b));
  }
  vec3 n=normalize(N);
  if(d>24.86){
    float beach=smoothstep(24.76,25.44,p.y+jitter*2.);
    vec3 meadow=vec3(.51,.60,.22)+grainy*.449+mottling+leaves*.239;
    if(beach<1.){
      float hill=smoothstep(.54,3.41,P.y)*smoothstep(24.92,28.,edge);
      vec3 moss=mix(vec3(.409,.573,.144),vec3(.548,.681,.213),.47+.77*b.b)+leaves*.435+grainy*.45+mottling;
      vec3 bank=mix(vec3(.509,.451,.391),moss,smoothstep(.44,.83,n.y+.08*g.a));
      meadow=mix(meadow,bank,hill);
      float dist=(1.-C.g)/pathWidth;
      float track=1.-smoothstep(.42,.83,dist+jitter*1.03);
      float rut=1.-smoothstep(.035,.109,abs(dist-.362+jitter*.274));
      float yard=(1.-smoothstep(7.9,9.5,abs(p.y-meadowZ))) * (1.-smoothstep(29.3,32.3,-p.x));
      meadow=mix(meadow,vec3(.541,.649,.216)+grainy*.48+leaves*.37+mottling, yard*.78);
      track*=mix(.64,1.,smoothstep(25.15,26.53,-p.x));
      track=max(track,(1.-smoothstep(.04,.23,abs(edge-25.09+jitter)))*.62);
      track*=1.-yard*(.78-.24*rut);
      meadow=mix(meadow,dust*(1.-.086*rut),track);
    }
    if(beach>0.){
      float shore=C.b*4.-4.;
      vec3 sand=mix(vec3(.697,.472,.26),vec3(.805,.594,.32),(1.-smoothstep(-2.8,-.8,shore+g.b*.35)));
      sand+=grainy*.25+mottling*.57;
      sand*=1.-.085*smoothstep(-.91,-.27,shore+g.b*.21);
      meadow=mix(meadow,sand,beach);
    }
    color=mix(color,meadow,smoothstep(24.86,25.1,d));
  }
  color=mix(color,shade(color,n,.3),smoothstep(15.,20.,edge));
  gl_FragColor=vec4(color*C.r,mix(.57,.19,border*(1.-smoothstep(24.9,25.5,d))));
}`;

function tileView(material, full, coarse) {
  return (renderer, scene, camera, g, m) => {
    if (m === material && coarse && camera.top >= 20) g.setDrawRange(full, coarse);
    else g.setDrawRange(0, full);
  };
}

export function terrain(group, pal, land, options, share = false) {
  const track = 1.5 * options.trail.width + 1;
  const west = -25 + 1.25 * track,
    north = Math.min(-24 - track / 0.65, options.trail.z - 1.15 - track);
  const material = pal.paint(
    earth,
    { blades: pal.blades, pathWidth: { value: options.trail.width / track }, meadowZ: { value: land.road.center } },
    // Beyond the last meadow tile the contact multiplier is one.
    // The shoreline distance takes its place in the red channel.
    `if(modelMatrix[3].z>25.) C=vec3(1.,C.g,C.r);
    if(normal.x>1.) {
      vec2 q=mod(normal.xy,128.)-64.;
      float d=dot(floor(normal.xy/128.),vec2(1.,2.))-1.;
      float y=floor(sqrt(16129.-dot(q,q))+.5)+d;
      N=normalize(mat3(modelMatrix)*(vec3(q.x,y,q.y)/127.));
    }`,
    { defines: { SOFT_GROUND: 1 } },
  );
  // Share topology by resolution. One contiguous second range lets the
  // distant map skip alternate samples, keeping the light bakes full.
  const grids = new Map();
  function grid(cols, rows, bank) {
    const id = cols * 256 + rows;
    if (grids.has(id)) return grids.get(id);
    const width = cols + 1;
    // Match the beach seam to the quarter-cell grid. A pair of edge
    // quads becomes three triangles; map detail halves the first row
    // once more, but the deep bed keeps its original horizontal pitch.
    const full = cols * rows * 6 - (bank ? 3 * cols : 0);
    // Keep quarter-cell samples across the narrow side strips. The
    // western footpath otherwise disappears at the fork. Match both
    // ends to their half-cell map neighbours using the same edge fans.
    const strip = cols === 16;
    const coarse = cols % 2 || rows % 2 ? 0 : strip ? full / 2 - 3 * cols : full / 4;
    const indices = new Uint16Array(full + coarse);
    let n = 0;
    for (let step = 1; step <= (coarse ? 2 : 1); step++) {
      const dx = strip ? 1 : step;
      const narrow = strip && step === 2;
      for (let j = 0; j < rows; j += step)
        for (let i = 0; i < cols; i += dx) {
          const a = j * width + i,
            b = a + step * width,
            d = a + dx;
          const first = (bank || narrow) && j === 0,
            last = ((bank && step === 1) || narrow) && j === rows - step;
          const odd = i % (2 * dx) !== 0;
          if (!first || odd) {
            indices[n++] = first ? a - dx : a;
            indices[n++] = last && odd ? b - dx : b;
            indices[n++] = d;
          }
          if (!last || odd) {
            indices[n++] = last ? b - dx : b;
            indices[n++] = b + dx;
            indices[n++] = first && !odd ? a : d;
          }
        }
    }
    const index = new T.BufferAttribute(indices, 1);
    const result = { index, full, draw: tileView(material, full, coarse) };
    grids.set(id, result);
    return result;
  }
  // Each tile is fully packed before the next one is sampled.
  // Reuse one pair of float buffers for all 3D positions and normals.
  let scratch;
  function patch(x0, x1, z0, z1, cols, rows, name, bank = false) {
    const count = (cols + 1) * (rows + 1);
    let min = Infinity,
      max = -Infinity;
    // Terrain only samples one contact channel. The western tiles add
    // a track mask, and the shoreline adds signed distance to the surf.
    const beach = z0 >= 25;
    const channels = !beach && z1 >= 24 ? 3 : x0 < west && z1 >= north && z0 <= 26.25 ? 2 : 1;
    if (!scratch || scratch.length < 6 * count) scratch = new Float32Array(6 * count);
    const p = scratch.subarray(0, 3 * count),
      c = new Uint8Array(channels * count);
    const rowsZ = new Float64Array(rows + 1);
    const lanes = channels > 1 && x0 < west ? new Float64Array(rows + 1) : null;
    for (let j = 0; j <= rows; j++) {
      const z = bank && rows === 72 ? z0 + 0.09375 * (j <= 64 ? j : 64 + 4 * (j - 64)) : mix(z0, z1, j / rows);
      rowsZ[j] = z;
      if (lanes) lanes[j] = land.lane(z);
    }
    for (let i = 0; i <= cols; i++) {
      const x = mix(x0, x1, i / cols);
      const column = land.column(x);
      for (let j = 0; j <= rows; j++) {
        const z = rowsZ[j];
        let y = land.ground(x, z, column);
        if (z === 34) y = Math.floor(y * 1024 + 0.5) / 1024;
        const v = j * (cols + 1) + i,
          k = 3 * v,
          h = channels * v;
        min = Math.min(min, y);
        max = Math.max(max, y);
        p[k] = x;
        p[k + 1] = y;
        p[k + 2] = z;
        if (!beach) c[h] = z < 25 ? land.contact(x, z, true) : 255;
        if (channels > 1 && x < west && z >= north && z <= 26.25)
          c[h + 1] = Math.max(0, 255 - Math.floor((land.path(x, z, column, lanes[j]) * 255) / track + 0.5));
        if (beach || channels > 2)
          c[beach ? h : h + 2] = Math.max(0, Math.min(255, Math.floor((z - column.coast + 4) * 63.75 + 0.5)));
      }
    }
    finish(x0, x1, z0, z1, cols, rows, name, bank, count, channels, p, c, min, max);
  }
  function finish(x0, x1, z0, z1, cols, rows, name, bank, count, channels, p, c, min, max) {
    const xmid = (x0 + x1) / 2,
      zmid = (z0 + z1) / 2;
    const layout = grid(cols, rows, bank);
    const { index, full, draw } = layout;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(p, 3));
    g.setAttribute('color', new T.BufferAttribute(c, channels, true));
    g.setAttribute('normal', new T.BufferAttribute(scratch.subarray(3 * count, 6 * count), 3));
    g.setIndex(new T.BufferAttribute(index.array.subarray(0, full), 1));
    g.computeVertexNormals();
    // Quantize in tile coordinates only after evaluating the smooth
    // normals. Power-of-two scales preserve every horizontal grid step.
    const scale = 2 ** Math.floor(Math.log2(65534 / Math.max(x1 - x0, z1 - z0, max - min + 0.01)));
    const ymid = Math.round((min + max) * 0.5 * scale) / scale;
    const norm = g.attributes.normal.array;
    const normals = new Int8Array(norm.length);
    for (let k = 0; k < norm.length; k++) normals[k] = Math.floor(norm[k] * 127 + 0.5);
    g.setAttribute('normal', new T.BufferAttribute(normals, 3, true));
    // The horizontal grid is centred in the tile even on the narrow
    // beach strips. Only the vertical midpoint varies between instances.
    if (share && cols > 1) {
      if (!layout[scale]) {
        const plane = new Int16Array(2 * count);
        for (let i = 0; i < count; i++) {
          plane[2 * i] = (p[3 * i] - xmid) * scale;
          plane[2 * i + 1] = (p[3 * i + 2] - zmid) * scale;
        }
        layout[scale] = new T.BufferAttribute(plane, 2);
      }
      const plane = layout[scale].array;
      const heights = new Uint16Array(count);
      let low = 65535, high = 0;
      for (let i = 0; i < count; i++) {
        const y = Math.floor((p[3 * i + 1] - ymid) * scale + 0.5) + 32768;
        heights[i] = y;
        low = Math.min(low, y);
        high = Math.max(high, y);
      }
      const middle = (low + high) * 0.5;
      let radius = 0;
      for (let i = 0; i < count; i++) {
        const x = plane[i * 2], y = heights[i] - middle, z = plane[i * 2 + 1];
        radius = Math.max(radius, x * x + y * y + z * z);
      }
      g.boundingSphere = new T.Sphere(new T.Vector3(0, middle - 32768, 0), Math.sqrt(radius));
      g.setAttribute('position', layout[scale]);
      g.setAttribute('elevation', new T.BufferAttribute(heights, 1));
    } else {
      const q = new Int16Array(p.length);
      for (let i = 0; i < q.length; i += 3) {
        q[i] = (p[i] - xmid) * scale;
        q[i + 1] = Math.floor((p[i + 1] - ymid) * scale + 0.5);
        q[i + 2] = (p[i + 2] - zmid) * scale;
      }
      g.setAttribute('position', new T.BufferAttribute(q, 3));
    }
    g.setIndex(index);
    g.setDrawRange(0, full);
    const m = new T.Mesh(g, material);
    m.scale.setScalar(1 / scale);
    m.position.set(xmid, ymid, zmid);
    m.onBeforeRender = draw;
    m.name = name;
    group.add(m);
  }
  const meadow = 'Meadow • 44 cells and grass verge';
  // Keep original fine-grid cuts through the hills and beach, with a
  // handful of flat quads replacing the middle of the board.
  for (let x = -84; x < 84; x += 14) {
    for (let z = -84; z < 25; z += 14) {
      let l = x,
        r = x + 14,
        t = z,
        b = Math.min(z + 14, 25);
      if (l >= -28 && r <= 28) {
        if (t >= -14 && b <= 14) {
          if (l === 14) l = 24;
          else if (r === -14) r = -24;
          else continue;
          // Split the run into 12-cell pieces to retain 1/4096 elevation precision.
          t = t < 0 ? -24 : 0;
          patch(l, r, t, t + 12, 16, 48, meadow);
          t += 12;
          b = t + 12;
        } else {
          if (t === 14) t = 24;
          if (b === -14) b = -24;
        }
      }
      patch(l, r, t, b, (r - l) * 4, (b - t) * 4, meadow);
    }
    // The fine beach rows are unchanged through z=31. Below the surf
    // the bed is seen only through the deep water tint.
    patch(x, x + 14, 25, 34, 112, options.shore.width > 1.02 ? 96 : 72, 'Foreshore • tidal sand', true);
    patch(x, x + 14, 34, 84, 56, 5, 'Offshore • seabed');
  }
  patch(-24, 24, -24, 24, 1, 1, meadow);
}
