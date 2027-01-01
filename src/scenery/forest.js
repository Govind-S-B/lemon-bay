import * as T from '../../vendor/three.module.js';
import { Scatter, brightness, visibleInstances, random, rgb, blend, TAU, smooth, noise } from '../rendering/meshes.js';
import { crownSpan, drawPlants, tintCanopy } from './grove.js';
import { atlasSize, canopyModels } from './canopy.js';
import { raster } from './raster.js';
import { barkPaint, trunkSlope } from './bark.js';
import { understory } from './understory.js';

// Treat each crown as a single soft volume. Leaves borrow its lighting,
// with a small change of pigment on the fold and a thin shadow at the lip.
const canopyLighting = `
uniform vec2 valleyStart, valleyEnd;
uniform float detail;
uniform sampler2D leafAtlas;
in vec3 leafMark;
// The trees in the hollow have a cooler, shaded green.
float valley(){
  vec2 direction=valleyEnd-valleyStart;
  vec2 p=P.xz-valleyStart;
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

  // xy is the atlas UV, z the raised leaf pigment.
  float marks=(texture(leafAtlas,leafMark.xy,-.28).r-.487)*smoothstep(-.64,-.22,U.y);
  float stroke=mix(.936*marks,leafMark.z,detail);
  float focus=smoothstep(.37,.77,U.x);
  color+=stroke*vec3(.946,.961,.41)*(.321+.679*surface)*(.91+.215*focus);
  vec3 eye=vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z);
  float shoulder=smoothstep(.64,.978,dot(n,normalize(key+eye)));
  color+=vec3(.041,.039,.024)*shoulder*day;
  float rim=1.-smoothstep(.092,.723,dot(eye,n));
  color+=vec3(.034,.048,.026)*rim*(.65+.35*day)*smoothstep(-.71,.16,n.y);
  color*=vec3(1.+.015*surface,1.,1.);
  color*=mix(vec3(1.),vec3(.834,.924,1.033),valley());
  frag=vec4(color,.418);
}`;

function foliageMaterial(pal, biome, relief) {
  // Tuck blades into the shell as its painted marks take over.
  const tuck = relief
    ? `
    float inset=1.-detail;
    P-=mat3(instanceMatrix)*normal*(.19*inset*inset*inset);
  `
    : '';
  return pal.paint(
    canopyLighting,
    { ...biome, detail: relief || { value: 0 } },
    'leafMark=mark;C=brightness()*instanceColor;' + tuck,
    `
    in vec3 mark;
    out vec3 leafMark;
    uniform float detail;
  `,
    relief ? {} : { side: T.FrontSide },
  );
}

export function forest(group, pal, land, deciduous, bushes, stone, grass, renderer, prepared) {
  const seed = 7291, trunkSeed = 8367;
  const { trees, shrubs, atlas } = canopyModels(1, trunkSeed, prepared);
  const relief = { value: 1 };
  const biome = {
    valleyStart: { value: new T.Vector2(-39, -9.73) },
    valleyEnd: { value: new T.Vector2(-39, 12) },
    leafAtlas: { value: raster(renderer, atlasSize, atlas) },
  };
  const crowns = new Scatter(group, foliageMaterial(pal, biome), 'Grove • broad crowns');
  const wood = new Scatter(group, barkPaint(pal), 'Grove • branching trunks');
  const shoots = new Scatter(group, pal.plants, 'Grove • opening buds');
  const leafMaterial = foliageMaterial(pal, biome, relief);

  // Penalize neighbouring stem repeats without shifting the crown seed.
  const choose = random(trunkSeed);
  const nearby = new Array(32 * 32), score = [], empty = [];
  function stemFor(stems, x, z) {
    const key = (Math.floor(x / 6) + 16) * 32 + Math.floor(z / 6) + 16;
    for (let i = 0; i < stems.length; i++) score[i] = choose(0, 0.25);
    for (let i = key - 32; i <= key + 32; i += 32)
      for (let j = i - 1; j <= i + 1; j++)
        for (const other of nearby[j] || empty) {
          const d = (x - other.x) ** 2 + (z - other.z) ** 2;
          if (d < 36) score[other.id] += (36 - d) / 36;
        }
    let id = 0;
    for (let i = 1; i < stems.length; i++) if (score[i] < score[id]) id = i;
    (nearby[key] ??= []).push({ x, z, id });
    return stems[id];
  }

  const cool = rgb(0x90ac21),
    warm = rgb(0xb6cf2e);
  function tree({ x, y, z, w: size, h: height, kind, a: angle }, rng) {
    const shrub = kind === undefined;
    if (shrub) height = size * rng(0.76, 1.09);
    const { body, stems } = shrub ? shrubs[Math.floor(rng(0, shrubs.length))] : trees[kind];
    if (shrub) angle = rng(0, TAU);
    const t = noise(x * 0.16, z * 0.16);
    const tone = blend(cool, warm, t * 0.92 + rng(-0.206, 0.35));
    tone[0] -= 0.015;
    // Shorter trees leave an opening at the foot of the hollow.
    const u = x + 39, v = z - 12;
    if (v > 0 && v < 4.6 && Math.abs(u) < 3.15 && y < 1) {
      const f = 0.32 + 0.68 * smooth(1.75, 4.6, v);
      size *= f;
      height *= f;
    }
    const stand = noise(x * 0.114 + 32.74, z * 0.114 - 1.34) - 0.5;
    height *= 1 + 0.285 * stand;
    tone[1] += 0.076 * stand;
    const localHue = noise(x * 0.087 - 0.28, z * 0.087 + 1.24) - 0.5;
    tone[0] += 0.088 * stand + 0.112 * localHue;
    if (!shrub) {
      const sunlit = noise(x * 0.38 + 19.2, z * 0.32) - 0.5;
      tone[1] += 0.105 * sunlit;
      tone[0] += 0.161 * sunlit;
    }
    size *= shrub ? 0.944 : 0.955;
    const sx = size * rng(0.85, 1.15),
      sz = size * rng(0.86, 1.14);
    const stem = stems.length === 1 ? stems[0] : stemFor(stems, x, z);
    const crown = crowns.put(body, x, y, z, sx, height, sz, angle, tone);
    wood.follow(stem.wood, crown, shrub ? [0, 0, 0] : trunkSlope(land, x, z, size));
    if (stem.buds) shoots.follow(stem.buds, crown, [1.16, 1.204, 1.077]);
  }

  const herbs = understory(group, pal, land, stone, grass, seed);
  // Independent seeds keep the shrubs and trees stable across edits.
  const shrub = random(seed + 313997763);
  for (const bush of bushes) tree(bush, shrub);
  const oak = random(seed + 9479);
  for (const treeData of deciduous) tree(treeData, oak);

  // Cull a crown and its projecting leaves together.
  const models = trees.concat(shrubs),
    tops = crowns.build(),
    leaves = [];
  tintCanopy(tops);
  for (const top of tops) {
    brightness(top.geometry);
    const { tips } = models.find((model) => model.body === top.geometry);
    if (!tips) continue;
    top.geometry.boundingSphere.union(tips.boundingSphere);
    crownSpan(top, tips);
    const mesh = new T.Mesh(tips, leafMaterial);
    mesh.name = 'Grove • folded leaves';
    mesh.userData.instances = top.userData.instances;
    mesh.count = top.count;
    mesh.frustumCulled = false;
    mesh.visible = false; // Bake only the shell into the light maps.
    top.add(mesh);
    leaves.push(mesh);
  }
  // Keep the terrain and nursery out of both callbacks even when
  // the release minifier inlines this construction pass.
  const layered = [...wood.build(), ...shoots.build(), ...tops, ...herbs];
  return {
    update: drawTrees.bind(null, layered, leaves, relief),
    cull: cullTrees.bind(null, visibleInstances(layered), leaves),
  };
}

function cullTrees(treesInView, leaves, frustum) {
  treesInView(frustum);
  for (const tip of leaves) tip.count = tip.parent.count;
}

function drawTrees(layered, leaves, relief, zoom) {
  relief.value = smooth(13.25, 6.25, zoom);
  // The painted marks take over as the folded leaves sink into the shell.
  const flat = zoom > 9.75;
  for (const tip of leaves) {
    tip.visible = zoom < 11.65;
    const g = tip.geometry;
    g.setDrawRange(flat ? g.userData.flat : 0, (g.attributes.position.count / 25) * (flat ? 30 : 96));
  }
  drawPlants(layered, zoom);
}
