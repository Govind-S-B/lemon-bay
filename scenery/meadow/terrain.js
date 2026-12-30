import * as T from 'three';
import { clamp, random } from '../core.js';
import { raster } from '../raster.js';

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
    gl_FragColor=vec4(color*foot,mix(.57,.207,border));
  }`,
    { blades: pal.blades },
    'U*=1./1024.; habitat=growthMask; foot=contact;',
    { defines: { SOFT_GROUND: 1 } },
  );
  material.vertexShader =
    'attribute vec4 growthMask; attribute float contact; varying vec4 habitat; varying float foot;\n' +
    material.vertexShader;
  // Outside the trail use a constant distance instead of a vertex buffer.
  material.defaultAttributeValues.uv = [10240, 0];
  return material;
}

// The 12 × 12 patches share their index buffer and sample the same
// quarter-cell height grid so their edge normals coincide.
export function terrain(group, pal, land, surface) {
  const material = paint(pal, surface);
  const w = 56, h = 56, stride = 673;
  const axis = Array.from({ length: stride }, (_, i) => i / 4 - 84);
  const relief = new Float32Array(stride * stride);
  for (let j = 0; j < stride; j++)
    for (let i = 0; i < stride; i++) relief[j * stride + i] = land.ground(axis[i], axis[j]);

  const indices = new Uint16Array(6 * w * h);
  for (let j = 0, k = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const a = j * (w + 1) + i,
        b = a + w + 1;
      indices[k++] = a;
      indices[k++] = b;
      indices[k++] = a + 1;
      indices[k++] = b;
      indices[k++] = b + 1;
      indices[k++] = a + 1;
    }
  const grid = new T.BufferAttribute(indices, 1);
  function patch(i0, j0) {
    const count = (w + 1) * (h + 1);
    const x0 = axis[i0],
      z0 = axis[j0];
    const pos = new Int16Array(count * 3),
      normals = new Int8Array(count * 3),
      colors = new Uint8Array(count * 3),
      habitat = new Uint8Array(count * 4),
      contacts = new Uint8Array(count);
    let paths;
    for (let j = j0, k = 0; j <= j0 + h; j++) {
      const a = Math.max(j - 1, 0),
        b = Math.min(j + 1, stride - 1),
        z = axis[j];
      for (let i = i0; i <= i0 + w; i++, k++) {
        const x = axis[i],
          y = relief[j * stride + i],
          l = Math.max(i - 1, 0),
          r = Math.min(i + 1, stride - 1);
        const dx = (relief[j * stride + l] - relief[j * stride + r]) / (axis[r] - axis[l]);
        const dz = (relief[a * stride + i] - relief[b * stride + i]) / (axis[b] - axis[a]);
        const unit = 127 / Math.sqrt(1 + dx * dx + dz * dz);
        const track = land.path(x, z);
        const f = land.field(x, z, track);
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
        if (track < 10) {
          paths ??= new Int16Array(count).fill(10240);
          paths[k] = Math.round(track * 1024);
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
    if (paths) g.setAttribute('uv', new T.BufferAttribute(paths, 1));
    g.setIndex(grid);
    const mesh = new T.Mesh(g, material);
    mesh.position.set(x0, 0, z0);
    mesh.scale.setScalar(1 / 2048);
    mesh.name = 'Pasture • turf and folded hills';
    group.add(mesh);
  }
  for (let i = 0; i < stride - 1; i += w)
    for (let j = 0; j < stride - 1; j += h) patch(i, j);
}
