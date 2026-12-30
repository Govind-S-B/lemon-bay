import * as T from '../../../vendor/three.module.js';
import { random, strokes } from '../../rendering/meshes.js';
import { fieldData, finishField, span, side } from './field.js';
import { raster } from '../raster.js';

// Small painted tufts between the geometry blades. Shadows and the bright
// tapered stroke are separate so the edge still reads at map scale.
export function undergrowth(renderer) {
  const dots = [],
    r = random(2194);
  let count = 0;
  for (let i = 0; i < 2600; i++) {
    const x = r(0, 512), y = r(0, 512);
    const tuft = [x, y];
    for (let j = -1; j <= 1; j++) {
      tuft.push(j * r(4, 11) + r(3), -r(4, 16), r(1.4, 3.3), Math.round(r(121, 251)));
    }
    dots.push(tuft);
    count += 3 * (x <= 15 || x >= 497 ? 2 : 1) * (y <= 20 ? 2 : 1);
  }
  // All three strokes share the same depth. Sort the tuft only once,
  // then duplicate the wrapped strokes at the far edges of the tile.
  dots.sort((a, b) => a[1] - b[1]);
  const { mark, data } = strokes(count);
  for (const dy of [0, 512])
    for (const t of dots) {
      const y = t[1] + dy;
      if (y > 532) break;
      for (let j = 2; j < t.length; j += 4)
        for (let x = t[0] - 512; x <= 527; x += 512)
          if (x >= -15) mark(x, y, t[j], t[j + 1], t[j + 2], 0, t[j + 3], 1);
    }
  return raster(renderer, 512, data);
}

// The turf inside the original board keeps the village's tile scale,
// grain and edge shading. The wild grass takes over in a broken fringe.
function paint(pal, surface, tiles) {
  function sheet(data, w = 256, h = data.length / 1024, format) {
    const value = new T.DataTexture(data, w, h, format);
    value.needsUpdate = true;
    return { value };
  }
  pal.uniforms.relief = sheet(tiles.elevations, 673, 673, T.RGFormat);
  const material = pal.paint(
    `
  uniform sampler2D blades;
  in float growth;
  in float foot;
  void main(){
    vec2 p=P.xz;
    vec2 q=.70710678*vec2(p.x-p.y,-p.x-p.y);
    vec3 n=normalize(N);
    vec4 f=noise4(p*.171);
    vec4 g=noise4(p*.032);
    vec4 b=noise4(p*.0073);
    float edge=max(abs(p.x),abs(p.y));
    float jitter=dot(f,vec4(.07,.091,.093,.12))+g.b*.19;
    float d=edge+jitter;
    float fine=texture(grain,p*.12,-2.1).r-.5;
    vec2 grassUV=q*.213546;
    float leaves=texture(blades,grassUV,-.761).r-.44;
    float grainy=fine*.179+dot(f,vec4(.26,.19,.11,.065))+dot(g,vec4(.086,.052,.087,.064));
    float mottling=dot(b,vec4(.041,.06,.115,.106));
    float nap=noise4(grassUV*vec2(.41,.15)).r;
    float border=smoothstep(21.79,22.15,d);
    vec3 color=vec3(0.);
    if(border<1.){
      float check=mod(floor(p.x)+floor(p.y),2.);
      vec3 lawn=mix(vec3(.707,.781,.314),vec3(.668,.753,.296),check);
      lawn+=grainy*.378+mottling*.27+g.a*.026+nap*.049+vec3(.055,.032,-.018)*b.b;
      color=lawn-vec3(.067,.05,.014)*smoothstep(17.,22.,edge);
      if(edge<=15.){frag=vec4(color,.57);return;}
    }
    vec3 dust=vec3(.87,.698,.393)+grainy*.49+mottling*.78;
    vec3 meadow=C+grainy*.325+mottling*.622+leaves*.229;
    {
      ${surface}
    }
    float dist=U.x+.59*jitter;
    float rut=1.-smoothstep(.035,.248,abs(dist-.68+.084*g.g));
    float lane=1.-smoothstep(.73,1.52,dist);
    float pullOff=smoothstep(-34.5,-28.,p.x+1.24*b.b);
    float worn=smoothstep(-.24,.373,.65*b.a+.78*g.b+1.1*b.b+.414*g.a);
    float bare=mix(1.,.056+.30*worn+rut*(.229*worn+.022),pullOff);
    meadow=mix(meadow,dust*(1.-(.067+.041*pullOff)*rut),lane*bare);
    meadow+=vec3(.044,.029,.022)*(1.-pullOff)*lane;

    vec3 rough=mix(vec3(.522,.681,.196),vec3(.454,.622,.191),smoothstep(22.,25.,d));
    rough+=grainy*.415+mottling*.55+leaves*.42;
    rough+=smoothstep(.024,.077,fwidth(p.x))*(vec3(.041,.019,.071)+fine*.063+leaves*.234);
    float fade=smoothstep(23.55,26.05,d+.86*b.b+g.b*.32);
    color=mix(color,mix(rough,meadow,fade),border);
    color=mix(color,dust*.88,(1.-smoothstep(.015,.12,abs(d-22.04)))*smoothstep(-.2,.45,g.a+f.b));
    vec3 lit=shade(color,n,.3);
    color=mix(color,lit,smoothstep(15.,20.,edge));
    frag=vec4(color*foot,mix(.57,.207,border));
  }`,
    {
      blades: pal.blades,
      pigments: sheet(tiles.palette),
      slopes: sheet(tiles.slopes),
      lookup: sheet(tiles.lookup, 673, 673),
      track: sheet(tiles.paths, 256, 192),
      stains: sheet(tiles.contacts, 256, tiles.contacts.length / 256, T.RedFormat),
    },
    `int n=height.y&65535, id=(texelFetch(lookup,at,0).r&65535)|((height.x&32768)<<1);
     ivec2 q=ivec2(id&255,id>>8);
     vec4 tone=texelFetch(pigments,q,0);
     U.x=at.x<256 && at.y>=224 && at.y<416
       ? float(texelFetch(track,at-ivec2(0,224),0).r)*(1./1024.) : 10.;
     C=tone.rgb; growth=tone.a; foot=texelFetch(stains,q,0).r;
     N=normalize(texelFetch(slopes,ivec2(n&255,n>>8),0).rgb*(1./2048.));`,
    'uniform sampler2D pigments,slopes,stains; uniform highp isampler2D lookup,track; out float growth; out float foot;\n',
    { defines: { SOFT_GROUND: 1 } },
  );
  return material;
}

// Rotated grid in quarter cells. A projected row alternates the two
// original face windings, with one shared vertex at the diamond boundary.
export function terrain(group, pal, land, surface, prepared = finishField(fieldData(land))) {
  const material = paint(pal, surface, prepared);
  const g = new T.BufferGeometry();
  const n = span / 2 + 1;
  const points = new Int16Array(2 * n * (span + 1));
  const indices = new Uint16Array(3 * span * span);
  const at = (u, v) => v * n + ((u + (v & 1)) >> 1);
  for (let v = 0, k = 0; v <= span; v++) {
    for (let u = -(v & 1); u <= span; u += 2) {
      const i = 2 * at(u, v);
      points[i] = (v + u) / 2;
      points[i + 1] = (v - u) / 2;
    }
    if (v === span) break;
    for (let u = 0; u < span; u++) {
      if ((u + v) & 1) {
        indices[k++] = at(u - 1, v);
        indices[k++] = at(u, v + 1);
        indices[k++] = at(u + 1, v);
      } else {
        indices[k++] = at(u, v);
        indices[k++] = at(u - 1, v + 1);
        indices[k++] = at(u + 1, v + 1);
      }
    }
  }
  g.setAttribute('position', new T.BufferAttribute(points, 2));
  g.setIndex(new T.BufferAttribute(indices, 1));
  g.boundingSphere = new T.Sphere(new T.Vector3(0, 6, 0), 120);
  // The square field covers half the rotated grid plus its boundary.
  const offsets = new Int16Array(side * (side + 2));
  const anchor = new T.BufferAttribute(offsets, 2).setUsage(T.DynamicDrawUsage);
  g.setAttribute('anchor', anchor);
  const mesh = new T.Mesh(g, material);
  mesh.name = 'Pasture • turf and folded hills';
  mesh.frustumCulled = false;
  group.add(mesh);

  // The static height maps see all diamonds. Subsequent camera strips
  // need only those crossing the x-z and projected x+z intervals.
  const limits = prepared.limits;
  function crop(l, r, bottom, top) {
    const start = Math.max(0, Math.floor((l + 672) / span));
    const end = Math.min(side, Math.ceil((r + 673) / span));
    let k = 0;
    for (let j = 0; j < side; j++) {
      const v = j * span;
      // Even a full signed-short height projects less than 80 steps.
      if (v + span + 80 < bottom || v > top + 80) continue;
      for (let i = start; i < end; i++) {
        const u = i * span - 672, p = (j * side + i) * 2;
        const low = limits[p], high = limits[p + 1];
        if (low > high || v + high / 16 < bottom || v + low / 16 > top) continue;
        offsets[k++] = (v + u) / 2;
        offsets[k++] = (v - u) / 2;
      }
    }
    mesh.count = k / 2;
    mesh.visible = k > 0;
    if (k) anchor.needsUpdate = true;
  }
  crop(-672, 672, -80, 1424);
  return ({ planes: [right, left, bottom, top] }) =>
    crop(
      -4 * left.constant / left.normal.x - 0.01,
      -4 * right.constant / right.normal.x + 0.01,
      672 - 4 * top.constant / top.normal.x - 0.01,
      672 - 4 * bottom.constant / bottom.normal.x + 0.01,
    );
}
