import { clamp, mix, noise, smooth } from '../../scenery/core.js';
import { coachRoad } from '../../scenery/road.js';
import { settings } from '../../scenery/settings.js';

export const pitch = 48.6 * Math.PI / 180;
export const down = Math.sin(pitch) * Math.SQRT1_2;
export function world(u, v) {
  const x = u * Math.SQRT1_2, z = v / (2 * down);
  return [x + z, z - x];
}

// Lay out the lake in the game's fixed projection, v increasing down the screen.
// Keep an unbroken grassy lip at the closest point to the north-east verge.
const outline = [
  [10.5, -23.1], [15.3, -25.3], [21.4, -25.2], [28.4, -24.5], [35.3, -22.6],
  [41.6, -19.8], [44.2, -15.8], [41.7, -12.4], [35, -10.5], [29.1, -11.3],
  [24.8, -14.4], [21.6, -14.3], [18.8, -16.3], [17.4, -19.7], [13.4, -20.7],
].map(([u, v]) => world(u, v));

function coast(t) {
  const count = outline.length;
  const s = (t - Math.floor(t)) * count, i = Math.floor(s), k = s - i;
  function cubic(axis) {
    const a = outline[(i + count - 1) % count][axis], b = outline[i][axis],
      c = outline[(i + 1) % count][axis], d = outline[(i + 2) % count][axis];
    return b + 0.5 * k * (c - a + k * (2*a - 5*b + 4*c - d + k * (3*(b-c) + d-a)));
  }
  // Let two stony points push into the open bowl. The little collecting
  // bays beside them have a different scale than the bank's fine grain.
  const point = (at, w) => Math.exp(-(((s-at)/w)**2));
  const spit = 1.51*point(7.08,.321) - .49*point(7.61,.31);
  return [cubic(0)-spit, cubic(1)-.94*spit-.86*point(8.76,.42)+.56*point(9.26,.39)];
}

// A common signed distance makes the water, exposed lake bed, wet stones,
// grass roots and reflected tree line agree. Bound the table to the lake.
function basin() {
  const segments = outline.length * 12;
  const curve = Array.from({ length: segments + 1 }, (_, i) => coast(i / segments));
  const x0 = -25, z0 = -60, scale = 8, stride = 56 * scale + 1, rows = 46 * scale + 1;
  const distances = new Float32Array(stride * rows).fill(100);
  const turns = new Int8Array(stride * rows);
  for (let k = 0; k < segments; k++) {
    const [a, b] = curve[k], [c, d] = curve[k + 1], dx = c - a, dz = d - b;
    const inv = 1 / (dx*dx + dz*dz);
    const left = Math.max(0, Math.floor((Math.min(a,c) - x0 - 10) * scale));
    const right = Math.min(stride-1, Math.ceil((Math.max(a,c) - x0 + 10) * scale));
    for (let j = 0; j < rows; j++) {
      const z = z0 + j / scale, v = z - b;
      if ((z < b) !== (z < d)) turns[j * stride + Math.ceil((a + v / dz * dx - x0) * scale)] ^= 1;
      if (z < Math.min(b,d) - 10 || z > Math.max(b,d) + 10) continue;
      for (let i = left; i <= right; i++) {
        const u = x0 + i / scale - a;
        const f = clamp((u * dx + v * dz) * inv);
        const index = j * stride + i;
        distances[index] = Math.min(distances[index], (u - f*dx)**2 + (v - f*dz)**2);
      }
    }
  }
  for (let j = 0; j < rows; j++) {
    let inside = 0;
    for (let i = 0; i < stride; i++) {
      const k = j * stride + i;
      inside ^= turns[k];
      distances[k] = Math.sqrt(distances[k]) * (inside ? -1 : 1);
    }
  }
  function shore(x,z) {
    const u = (x-x0) * scale, v = (z-z0) * scale;
    if (u < 0 || v < 0 || u >= stride-1 || v >= rows-1) return 10;
    const i = Math.floor(u), j = Math.floor(v), k = i + j * stride;
    const d = mix(mix(distances[k], distances[k+1], u-i),
      mix(distances[k+stride], distances[k+stride+1], u-i), v-j);
    return d + .33*(noise(x*.71,z*.71)-.5) + .115*(noise(x*2.38,z*2.38)-.5);
  }
  function rim(t, offset=0) {
    const [x,z] = coast(t), [x1,z1] = coast(t + .0001);
    const scale = (offset - shore(x,z)) / Math.hypot(x1-x,z1-z);
    return [x + (z1-z)*scale, z - (x1-x)*scale];
  }
  return {shore, rim, level: -.18};
}

// Put the grass and its underlying soil on the same pair of ridges.
// Each catches light on one side and dips into greener shade on the other.
function folds(u, v) {
  const east = u > 0;
  const k = east ? u - 31 : u + 22;
  const cross = east ? (u - 36) / 13.3 : (u + 27) / 19.8;
  if (Math.abs(cross) >= 1.25 || v < 8 || v > 47) return [0, 0];
  const bend = east ? 25.76 - .125*k - .019*k*k : 23.67 + .163*k + .013*k*k;
  const s = v - bend + 1.38*(noise(u*.18, v*.194)-.5) + .49*Math.sin(u*.7);
  const lee = smooth(1, 0, cross*cross + (s / (east ? 2.65 : 1.96))**2);
  const crest = smooth(1, 0, (cross+.23)**2 + ((s+2.5)/3.31)**2);
  const shoulder = smooth(1, 0, (cross-.13)**2 + ((s-3.1)/4.83)**2);
  const scale = east ? 1 : .63;
  return [scale*(crest+.82*shoulder),scale*lee];
}

// The light falls from the upper right. Long, offset folds give the turf
// a sunny shoulder and a cooler hollow behind it, even at the map camera.
function rolls(x,z) {
  const u = (x-z)*Math.SQRT1_2, v = (x+z)*down;
  const bend = 2.92 * Math.sin(.122*u+.044*v) + 2.8 * (noise(x*.085,z*.085)-.5);
  const rise = .5 + .5*Math.cos(.48*(v+bend) + 1.76*Math.sin(.091*u));
  const [crest, lee] = folds(u, v);
  return .17 + 2.44*noise(x*.057-2.77,z*.062+5.74) + .94*rise + .85*crest - .56*lee
    + .57*noise(u*.092, (v+bend)*.185) + .11*noise(x*.41,z*.41) + .032*noise(x*1.47,z*1.47);
}

export function woodland(x,z) {
  // Set the forest back on the left and let two fingers of woodland reach
  // out, one to the lake and the other into the former foreshore.
  const fringe = -37.7 - .135*z + 3.9*Math.sin(.212*z-.26) + 5*(noise(z*.32,4.7)-.5);
  const back = -36 - .22*(z+24) + 2*Math.sin(z*.31);
  return smooth(-6.8,5.9,Math.max(fringe-x, back-x)) * smooth(56,25,z);
}

export function landscape() {
  const { shore, rim, level } = basin();
  const road = coachRoad(settings.trail), { grade: ramp, trailZ } = road;
  function path(x,z) {
    if (x > -24 || Math.abs(z - road.center) > 20) return 10;
    const track = Math.abs(z - trailZ(x)) + .86*Math.max(0,x+29.4);
    return Math.min(track,road.distance(x,z));
  }
  function ground(x,z) {
    const edge = Math.max(Math.abs(x),Math.abs(z));
    if (edge <= 24.6) return 0;
    const d = shore(x,z);
    if (d <= 0) return level + .51*d / (1-.105*d);
    const grove = woodland(x,z);
    let y = (rolls(x,z) + 3.35*grove*noise(x*.051,z*.049)) *
      smooth(24.6, 34.9 + 3.6*noise(.16*x,.16*z), edge);
    if (x < -24 && Math.abs(z - road.center)<20) {
      const approach = smooth(5.3,1.66,Math.abs(z-trailZ(x)));
      const hollow = Math.hypot(Math.max(0,Math.abs(z-road.center)-8.05),Math.max(0,-x-29.96));
      const cut = Math.max(smooth(7.66,1.47,hollow), approach*smooth(-24,-30,x));
      y = mix(y,ramp(x),cut);
    }
    if (d < 6) {
      const bank = level + .49*d/(1+.51*d) + .16*(noise(x*.41,z*.41)-.5)*smooth(0,1,d);
      y = mix(bank, y, smooth(.78,6,d));
    }
    return y;
  }

  // Contact shading and footprint rejection share the same quarter-cell grid.
  const side = 673, shadow = new Uint8Array(side*side), blocked = new Uint8Array(side*side);
  function dab(a,x,z,r,strength) {
    x = 4*(x+84); z = 4*(z+84); r *= 4;
    const inv = 1/(r*r);
    for (let j=Math.max(0,Math.ceil(z-r)); j<=Math.min(side-1,z+r); j++)
      for (let i=Math.max(0,Math.ceil(x-r)); i<=Math.min(side-1,x+r); i++) {
        const t = 1 - ((i-x)**2+(j-z)**2)*inv;
        if (t > 0) a[j*side+i] = Math.max(a[j*side+i],Math.min(255,255*strength*t*t));
      }
  }
  const shade = (x,z,r,s) => dab(shadow,x,z,r,s);
  const exclude = (x,z,r) => dab(blocked,x,z,r*1.47+.13,3.2);
  const cell = (x,z) => Math.round((x+84)*4) + side*Math.round((z+84)*4);
  function field(x,z, bank=shore(x,z), track=path(x,z)) {
    const wood = woodland(x,z), edge = Math.max(Math.abs(x),Math.abs(z));
    const u = (x-z)*Math.SQRT1_2, v = (x+z)*down;
    const drift = 2.22*Math.sin(u*.152+v*.07) + 3.65*(noise(x*.088,z*.088)-.5);
    const coarse = noise(.053*u-4.21,.119*(v+drift));
    const ripple = noise(.149*u+1.47,.324*(v+drift)-2.42);
    const roll = .5+.5*Math.sin((v+drift)*.709-.135*u+coarse*3.2+2.02*ripple);
    const tuft = noise(u*.52-2.4, (v+.21*drift)*.78);
    const step = smooth(23.46,27.19,edge + .98*(tuft-.5));
    const clear = step * smooth(.255,1.25+.38*(coarse-.51),bank) * smooth(1.04,2.16,track) *
      (1-.89*road.meadow(x,z)) * (1-smooth(.15,.83,wood));
    const growth = clear * (1 - (blocked[cell(x,z)] || 0)/255);
    // Large patches of seed-bearing grass bend around the green hollows.
    // Clusters continue across the slopes rather than tracing the square.
    const arm = (u+22)/20, lift = (v-24+arm*3.5-4.8*arm*arm+drift*.46)/5.9;
    const straw = smooth(1,0,arm*arm+lift*lift);
    const flank = (u-33)/13.1, run = (v-22.8-3.81*flank+drift*.53)/8.8;
    const harvest = smooth(1,0,flank*flank+run*run);
    const hollow = smooth(1,0,((u-41)/10.5)**2+((v-15.1+.52*drift)/5.9)**2);
    const [crest, lee] = folds(u,v);
    const summer = .385*noise(.064*x+3.1,.058*z) + .395*coarse + .132*roll + .088*ripple
      +.31*straw +.107*harvest -.23*hollow + .172*crest - .312*lee;
    const gold = smooth(.333,.782,summer + .117*(tuft-.5)) * (1-smooth(.013,.39,wood)) *
      smooth(.5,5.6,bank) * smooth(23.8,29.7,edge) * smooth(1.1,3.5,track);
    const h = .20 + .148*roll + .201*tuft + .104*gold + .114*ripple + .154*crest - .062*lee;
    const height = mix(.12,h,smooth(0,.63,growth));
    const lean = 1.083 + .38*Math.cos(.147*u+.13*v+coarse*2.8) +
      .65*(coarse-.5) + .85*(tuft-.5) + .78*(ripple-.5);
    const light = (1+.083*(roll-.5)+.115*(tuft-.5)+.162*(coarse-.5)+.071*(ripple-.5)+.037*crest-.147*lee) *
      (1-.40*(shadow[cell(x,z)] || 0)/255*growth);
    const tone = [
      (.497 + .389*gold - .179*wood - .041*hollow)*light,
      (.667 + .055*gold - .187*wood)*light,
      (.231 + .054*gold - .048*wood + .037*hollow)*light
    ];
    return {height,gold,growth,wood,tone,lean};
  }
  return {shore, rim, level, road, trailZ, ramp, path, ground, shade, exclude, field,
    contact: (x,z) => 1 - (shadow[cell(x,z)] || 0)/255};
}
