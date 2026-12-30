import * as T from 'three';
import { clamp } from '../../scenery/core.js';

// The turf inside the original board keeps the village's tile scale,
// grain and edge shading. The wild grass takes over in a broken fringe.
function paint(pal, surface) {
  const material = pal.paint(
    `
  uniform sampler2D blades;
  varying vec4 habitat;
  varying float foot;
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
    float fine=texture2D(grain,p*.12,-2.1).r-.5;
    vec2 grassUV=q*.213546;
    float leaves=texture2D(blades,grassUV,-.761).r-.44;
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
      if(edge<=15.){gl_FragColor=vec4(color,.57);return;}
    }
    vec3 dust=vec3(.87,.698,.393)+grainy*.49+mottling*.78;
    float gold=habitat.x, growth=habitat.y, wood=habitat.z, height=habitat.w;
    vec3 meadow=C+grainy*.325+mottling*.622+leaves*.229;
    {
      ${surface}
    }
    float bank=U.x;
    float stretch=noise4(p*.0046).b;
    float exposed=.06+.86*smoothstep(-.19,.32,stretch+.7*b.b)+.18*g.b;
    exposed=max(.06,exposed);
    float gravel=1.-smoothstep(exposed*.45,exposed+.14,bank+jitter*.92);
    vec3 shingle=mix(vec3(.571,.506,.319),vec3(.854,.764,.506),
        smoothstep(.02,.41,bank+.13*f.a));
    shingle+=grainy*.39+mottling*.82+.113*fine;
    shingle=mix(shingle,vec3(.384,.549,.386),1.-smoothstep(-1.4,.09,bank));
    meadow=mix(meadow,shingle,gravel);
    float dist=U.y+.59*jitter;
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
    gl_FragColor=vec4(color*foot,mix(.57,.207,border));
  }`,
    { blades: pal.blades },
    'U*=1./1024.; habitat=growthMask; foot=contact;',
    { defines: { SOFT_GROUND: 1 } },
  );
  material.vertexShader =
    'attribute vec4 growthMask; attribute float contact; varying vec4 habitat; varying float foot;\n' +
    material.vertexShader;
  // Most patches are beyond both the trail and the water. A constant
  // vertex input avoids storing the same two distances at every point.
  material.defaultAttributeValues.uv = [10240, 10240];
  return material;
}

// Every tile reads its neighbours' heights for identical seam normals. Double
// the sampling through the lake on both axes without introducing T-junctions.
function axis(from = 0, to = 0) {
  const a = [];
  for (let i = -84; i < 84; i += i >= from && i < to ? 0.125 : 0.25) a.push(i);
  a.push(84);
  return a;
}
export function terrain(group, pal, land, surface = '') {
  const material = paint(pal, surface);
  const xs = land.rim ? axis(-16, 20) : axis(),
    zs = land.rim ? axis(-50, -26) : xs,
    stride = xs.length;
  const relief = new Float32Array(stride * zs.length);
  for (let j = 0; j < zs.length; j++)
    for (let i = 0; i < xs.length; i++) relief[j * stride + i] = land.ground(xs[i], zs[j]);

  const grids = new Map();
  function grid(w, h) {
    const key = w * 128 + h;
    if (!grids.has(key)) {
      const index = new Uint16Array(6 * w * h);
      let k = 0;
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
          const a = j * (w + 1) + i,
            b = a + w + 1;
          index[k++] = a;
          index[k++] = b;
          index[k++] = a + 1;
          index[k++] = b;
          index[k++] = b + 1;
          index[k++] = a + 1;
        }
      grids.set(key, new T.BufferAttribute(index, 1));
    }
    return grids.get(key);
  }
  function patch(i0, j0, w, h) {
    const count = (w + 1) * (h + 1);
    const x0 = xs[i0],
      z0 = zs[j0];
    const pos = new Int16Array(count * 3),
      normals = new Int8Array(count * 3),
      colors = new Uint8Array(count * 3),
      habitat = new Uint8Array(count * 4),
      contacts = new Uint8Array(count);
    let paths;
    for (let j = j0, k = 0; j <= j0 + h; j++) {
      const a = Math.max(j - 1, 0),
        b = Math.min(j + 1, zs.length - 1),
        z = zs[j];
      for (let i = i0; i <= i0 + w; i++, k++) {
        const x = xs[i],
          y = relief[j * stride + i],
          l = Math.max(i - 1, 0),
          r = Math.min(i + 1, stride - 1);
        const dx = (relief[j * stride + l] - relief[j * stride + r]) / (xs[r] - xs[l]);
        const dz = (relief[a * stride + i] - relief[b * stride + i]) / (zs[b] - zs[a]);
        const unit = 127 / Math.sqrt(1 + dx * dx + dz * dz);
        const bank = land.shore(x, z),
          track = land.path(x, z);
        const f = land.field(x, z, bank, track);
        pos[3 * k] = (x - x0) * 2048;
        pos[3 * k + 1] = Math.round(y * 2048);
        pos[3 * k + 2] = (z - z0) * 2048;
        normals[3 * k] = Math.round(dx * unit);
        normals[3 * k + 1] = Math.round(unit);
        normals[3 * k + 2] = Math.round(dz * unit);
        for (let c = 0; c < 3; c++) colors[3 * k + c] = Math.round(255 * clamp(f.tone[c]));
        habitat[4 * k] = Math.round(255 * f.gold);
        habitat[4 * k + 1] = Math.round(255 * f.growth);
        habitat[4 * k + 2] = Math.round(255 * f.wood);
        habitat[4 * k + 3] = Math.round(255 * f.height);
        if (bank !== 10 || track < 10) {
          paths ??= new Int16Array(count * 2).fill(10240);
          paths[2 * k] = Math.round(bank * 1024);
          paths[2 * k + 1] = Math.round(Math.min(10, track) * 1024);
        }
        contacts[k] = Math.round(land.contact(x, z) * 255);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.BufferAttribute(normals, 3, true));
    g.setAttribute('color', new T.BufferAttribute(colors, 3, true));
    g.setAttribute('growthMask', new T.BufferAttribute(habitat, 4, true));
    g.setAttribute('contact', new T.BufferAttribute(contacts, 1, true));
    if (paths) g.setAttribute('uv', new T.BufferAttribute(paths, 2));
    g.setIndex(grid(w, h));
    const mesh = new T.Mesh(g, material);
    mesh.position.set(x0, 0, z0);
    mesh.scale.setScalar(1 / 2048);
    mesh.name = 'Pasture • turf and folded hills';
    group.add(mesh);
  }
  for (let i = 0; i < xs.length - 1; i += 56)
    for (let j = 0; j < zs.length - 1; j += 56)
      patch(i, j, Math.min(56, xs.length - i - 1), Math.min(56, zs.length - j - 1));
}
