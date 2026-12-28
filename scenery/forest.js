import * as T from 'three';
import { Scatter, visibleInstances, random, rgb, blend, rad, TAU, smooth, noise } from './core.js';
import { canopyModels } from './canopy.js';
import { barkPaint } from './bark.js';
import { understory } from './understory.js';
import { woodland } from './grove.js';

// Treat each crown as a single soft volume. Leaves borrow its lighting,
// with a small change of pigment on the fold and a thin shadow at the lip.
const canopyLighting = `
uniform vec2 headwater, runoff;
uniform float detail;
uniform sampler2D leafAtlas;
varying vec3 leafMark;
// The wet banks have a cooler, shaded green.
float valley(){
  vec2 direction=runoff-headwater;
  vec2 p=P.xz-headwater;
  float along=clamp(dot(p,direction)/dot(direction,direction),0.,1.);
  return 1.-smoothstep(3.,22.,length(p-along*direction));
}
void main(){
  vec3 n=normalize(N);
  vec3 key=normalize(vec3(sun.x,1.,sun.y));
  // U.x stores the local patch colour and U.y the height on the cap.
  float day=sunlight(n);
  float sky=clamp((.51*n.y+.49*U.y+.565)/1.68,0.,1.);
  float wrap=clamp(.42+.57*dot(n,key),0.,1.);
  float shadow=smoothstep(.028,.948,shelter());
  float lamp=wrap*(.31+.69*day)*exposure;
  float value=.077+.448*sky+.433*lamp+.116*day;

  // Taller adjacent groups block the sky even above the short crowns.
  float cover=0.;
  vec2 ray=vec2(.845,.535);
  for(int i=0; i<5; ++i){
    cover+=smoothstep(-.19,1.83,h(P.xz+ray*2.24)-P.y);
    ray=mat2(.309,.951,-.951,.309)*ray;
  }
  value-=.342*shadow+.06*cover;
  value+=.122*noise4((P.xz-P.y*sun)*.0033).b;
  value+=1.31*(C.g-.793)+.181*(U.x-.507);
  value=max(.008,min(.928,value)+.48*max(0.,value-.928));

  float surface=smoothstep(.142,.92,value);
  vec4 f=noise4((P.xz+P.y*vec2(.62,.41))*.032);
  float dapple=dot(f,vec4(.014,.031,.059,.057));
  vec4 wash=noise4((P.xz+P.y*vec2(.43,-.64))*.183);
  dapple+=dot(wash,vec4(.021,.017,.026,.016));
  float warmth=(C.r-.845*C.g)*1.06+.106*noise4(P.xz*.0063).b;
  float green=.244+.534*value;
  vec3 color=green*vec3(.545+.198*surface,1.,.266-.08*sin(3.18*value));
  color+=vec3(warmth,.145*warmth,.014)*(.53+.47*surface);
  color+=vec3(.98,1.,.41)*dapple*(.48+.52*surface);

  // xy maps the whole crown to its tile. z carries the pigment at
  // the fold and rolled lip of a raised leaf.
  float marks=(texture2D(leafAtlas,leafMark.xy,-.28).r-.487)*smoothstep(-.64,-.22,U.y);
  float stroke=mix(.936*marks,leafMark.z,detail);
  // Group the small contrasts on the sunny side of each bough.
  float focus=smoothstep(.37,.77,U.x);
  color+=stroke*vec3(.946,.961,.41)*(.321+.679*surface)*(.91+.215*focus);
  // View direction is constant across the orthographic frame.
  vec3 eye=vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z);
  float shoulder=smoothstep(.64,.978,dot(n,normalize(key+eye)));
  color+=vec3(.041,.039,.024)*shoulder*day;
  // A narrow, soft return of skylight separates the darker shoulders.
  float rim=1.-smoothstep(.092,.723,dot(eye,n));
  color+=vec3(.034,.048,.026)*rim*(.65+.35*day)*smoothstep(-.71,.16,n.y);
  color*=vec3(1.+.015*surface,1.,1.);
  color*=mix(vec3(1.),vec3(.834,.924,1.033),valley());
  gl_FragColor=vec4(color,.418);
}`;

function foliageMaterial(pal, biome, relief) {
  // The painted shell is stationary. Ease the leaves into it only after
  // the matching marks have taken over most of their colour.
  const tuck = relief
    ? `
    float inset=1.-detail;
    P-=mat3(instanceMatrix)*normal*(.19*inset*inset*inset);
  `
    : '';
  const material = pal.paint(
    canopyLighting,
    { ...biome, detail: relief || { value: 0 } },
    'leafMark=mark;' + tuck,
  );
  material.vertexShader =
    `
    attribute vec3 mark;
    varying vec3 leafMark;
    uniform float detail;
  ` + material.vertexShader;
  return material;
}

export function forest(group, pal, land, falls, o, stone, grass, buried) {
  const { trees, shrubs, atlas } = canopyModels(o.leaves, o.trunkSeed);
  const relief = { value: 1 };
  const biome = {
    headwater: { value: new T.Vector2(...falls.world(0, falls.source)) },
    runoff: { value: new T.Vector2(...falls.world(0, 0)) },
    leafAtlas: { value: atlas },
  };
  const tipGroup = new T.Group();
  tipGroup.name = 'Grove • leaf relief';
  group.add(tipGroup);
  const crowns = new Scatter(group, foliageMaterial(pal, biome), 'Grove • broad crowns');
  const wood = new Scatter(group, barkPaint(pal), 'Grove • branching trunks');
  const shoots = new Scatter(group, pal.plants, 'Grove • opening buds');
  const sprays = new Scatter(tipGroup, foliageMaterial(pal, biome, relief), 'Grove • folded leaves');

  // Separate the stem sequence from canopy placement. Avoid repeating a
  // silhouette in the same patch, including across different crown models.
  const choose = random(o.trunkSeed ?? 8367);
  const nearby = new Map();
  function stemFor(type, x, z) {
    const stems = type.stems;
    if (stems.length === 1) return stems[0];
    const a = Math.floor(x / 6),
      b = Math.floor(z / 6);
    const score = stems.map(() => choose(0, 0.25));
    for (let i = a - 1; i <= a + 1; i++)
      for (let j = b - 1; j <= b + 1; j++) {
        for (const other of nearby.get(i * 512 + j) ?? []) {
          const d = (x - other.x) ** 2 + (z - other.z) ** 2;
          if (d < 36) score[other.id] += (36 - d) / 36;
        }
      }
    const id = score.indexOf(Math.min(...score));
    const key = a * 512 + b;
    if (!nearby.has(key)) nearby.set(key, []);
    nearby.get(key).push({ x, z, id });
    return stems[id];
  }

  function tree(
    x,
    y,
    z,
    size,
    height,
    { rng, shrub = false, bank = false, kind, turn, warmth = 0, shade = 0 },
  ) {
    const types = shrub ? shrubs : trees;
    const type = types[kind ?? Math.floor(rng(0, types.length))],
      angle = (turn ?? rng(0, TAU)) + rad(o.rotation);
    const t = noise(x * 0.16, z * 0.16);
    const tone = blend(rgb(0x90ac21), rgb(0xb6cf2e), t * 0.92 + rng(-0.206, 0.35));
    tone[0] += o.hue * 0.01 + warmth;
    tone[1] -= shade;
    if (shrub && !bank) {
      tone[1] -= 0.068;
      tone[0] -= 0.083;
    }
    // Keep the pool visible between the low shrubs on the near bank.
    const [u, v] = falls.local(x, z);
    if (v > 0 && v < 4.6 && Math.abs(u) < 3.15 && y < 1) {
      const f = 0.32 + 0.68 * smooth(1.75, 4.6, v);
      size *= f;
      height *= f;
    }
    // Successive stands catch the sun at slightly different heights.
    const stand = noise(x * 0.114 + 32.74, z * 0.114 - 1.34) - 0.5;
    height *= 1 + 0.285 * stand;
    tone[1] += 0.076 * stand;
    // A grove of younger, warmer leaves can sit in front of a cooler stand.
    const localHue = noise(x * 0.087 - 0.28, z * 0.087 + 1.24) - 0.5;
    tone[0] += 0.088 * stand + 0.112 * localHue;
    if (!shrub) {
      const sunlit = noise(x * 0.38 + 19.2, z * 0.32) - 0.5;
      tone[1] += 0.105 * sunlit;
      tone[0] += 0.161 * sunlit;
    }
    size *= shrub ? 0.944 : 0.955;
    const args = [x, y, z, size * rng(0.85, 1.15), height, size * rng(0.86, 1.14), angle];
    if (shrub && y + height * 3.123 < land.ground(x, z)) return;
    crowns.put(type.body, ...args, tone);
    // The lower rings of the trunk follow the ground tangent. They
    // share the meadow height function even on the steeper shoulders.
    let slope = [0, 0, 0];
    if (!shrub && Math.abs(land.ground(x, z) - y) < 0.159) {
      const d = size * 0.55;
      const dx = (land.ground(x + d, z) - land.ground(x - d, z)) / (2 * d);
      const dz = (land.ground(x, z + d) - land.ground(x, z - d)) / (2 * d);
      const sink = Math.min(0.39, Math.hypot(dx, dz) * 0.182) * size;
      slope = [dx, dz, sink];
    }
    const stem = stemFor(type, x, z);
    wood.put(stem.wood, ...args, slope);
    if (stem.buds) shoots.put(stem.buds, ...args, [1.16, 1.204, 1.077]);
    if (type.tips) sprays.put(type.tips, ...args, tone);
  }

  const { stems, thickets } = woodland(o, land, falls, tree, buried, trees.length);
  const herbs = understory(group, pal, land, falls, stems, stone, grass, o.seed);
  // Keep the riverbank on a separate seed so edits to the forest
  // cannot change the placement or lighting of its individual shrubs.
  const bank = random(o.seed + 313997763);
  for (const [x, y, z, w] of falls.trees)
    tree(x, y, z, w, w * bank(0.76, 1.09), { rng: bank, shrub: true, bank: true });

  const wet = random(o.seed + 9479);
  for (const { x, y, z, w, h, kind, a } of falls.saplings) tree(x, y, z, w, h, { rng: wet, kind, turn: a });

  // Add the young stands last so they can't reshuffle the mature trees,
  // the ferns under them or the trunks along the riverbank.
  const young = random(o.seed + 26741);
  for (const { x, y, z, scale, height, kind, bearing } of thickets) {
    // Shorter crowns sit in cooler light below the surrounding treetops.
    const shade = 0.032 + 0.076 * smooth(1.24, 0.629, height / o.height);
    tree(x, y - 0.057, z, scale, height, { rng: young, kind, turn: bearing, warmth: -1.36 * shade, shade });
    land.shade(x, z, 1.09 * scale, 0.49);
  }
  const treesInView = visibleInstances([...wood.build(), ...shoots.build(), ...crowns.build(), ...herbs]);
  const tipsInView = visibleInstances(sprays.build());
  // Bake only broad crowns into the overhead and directional shadows.
  tipGroup.visible = false;
  function update(zoom) {
    relief.value = smooth(13.25, 6.25, zoom);
    tipGroup.visible = relief.value > 0;
  }
  return {
    update,
    cull(frustum) {
      treesInView(frustum);
      if (tipGroup.visible) tipsInView(frustum);
    },
  };
}
