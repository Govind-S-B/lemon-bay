// Lemon Bay's orthographic WebGL2 renderer. The modelers still use Three's
// scene nodes and math. Only the passes, inputs and formats we draw live here.
import * as T from '../../vendor/three.module.js';
import { localSphere, opaqueBlack, transparentBlack, visibleMeshes } from './meshes.js';
import { swatches, packRig, refine, packPoints, weldPicks } from './pack.js';

// Avoid reordering floating-point operations at subpixel edges.
// Fixed matrix slots keep decals and surface normals on the same
// path as a single draw. Expand only while compiling each shader.
const decal = 'gl_Position=projectionMatrix*models[@]*vec4(position,1.);';
// Painted rows expand one normal transform per slot. Keep that shader
// short. Shadow passes index the array directly and can take longer rows.
const paintBatch = 8, shadowBatch = 32;
function slots(count, code) {
  return Array.from({ length: count }, (_, i) =>
    (i + 1 === count ? '' : 'if(gl_InstanceID==' + i + ')') + '{' + code.replace('@', i) + '}',
  ).join('else ');
}
const chunks = {
  skinning_pars_vertex: `
    uniform mat4 bones[32];
    #define modelMatrix mat4(1.)
`,
  skinbase_vertex: `
    int code=paintAtPoint(),address=code&8191;
    int dye=(code>>13)*255+int(round(normal.w*127.))+127;
    vec2 ink=vec2(0.);
    mat4 skinMatrix;
    int joint=address>=4096?2:address;
    if(joint<32) skinMatrix=bones[joint];
    else {
      vec4 lo=swatch(address);
      int b=int(lo.x+256.*lo.y);
      vec2 pair=vec2(lo.z+256.*lo.w,0.);
      if(b>=32768){
        vec4 hi=swatch(address+1);
        pair.y=hi.x+256.*hi.y;
      }
      vec3 w=vec3(65535.-pair.x-pair.y,pair)/65535.;
      skinMatrix=bones[b&31]*w.x+bones[(b>>5)&31]*w.y+bones[(b>>10)&31]*w.z;
    }
    if(address>=4096){
      vec4 uv=swatch(address-4096);
      ink=(uv.xz+256.*uv.yw-32768.)/128.;
    }`,
  skinnormal_vertex: 'objectNormal=mat3(skinMatrix)*objectNormal;',
  skinning_vertex: 'transformed=(skinMatrix*vec4(transformed,1.)).xyz;',
};
const prefix = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DArray;
uniform mat4 viewMatrix;
uniform vec3 cameraPosition;
`;
const vertex = `uniform mat4 projectionMatrix,modelMatrix,modelViewMatrix;
uniform mat3 normalMatrix;
#if defined(USE_SKINNING) || defined(PAINT)
in vec4 normal;
#else
in vec3 normal;
#endif
in vec2 uv;
`;
const fragment = `out vec4 frag;
`;
const features = ['', 'USE_SKINNING', 'USE_INSTANCING', 'FIELD'];
function variant(o) {
  return (
    (o.isSkinnedMesh ? 1 : o.userData.instances ? 2 : o.geometry.attributes.anchor ? 3 : 0) +
    (o.geometry.attributes.pigment ? 4 : 0)
  );
}

function sources(mat, mode, shadow, defines) {
  // Only the painted meshes use a centre and scale. The same coordinates
  // feed the lighting study, both projections, placement and colour passes.
  const local =
    mode >= 4
      ? `in vec4 position,pointFrame;
int paintAtPoint(){return int(position.w)&65535;}
uniform sampler2D paletteMap;
vec4 swatch(int i){return round(texelFetch(paletteMap,ivec2(i&63,i>>6),0)*255.);}
vec3 unpackPoint(){return pointFrame.xyz+position.xyz*pointFrame.w;}
#define position unpackPoint()
`
      : mode === 2
        ? `in vec4 position;
float brightness(){return position.w*(1./204.);}
vec3 unpackPoint(){return position.xyz;}
#define position unpackPoint()
`
        : 'in vec3 position;\n';
  const rows = mode === 12;
  mode &= 3;
  if (mode) defines = '#define ' + features[mode] + '\n' + defines;
  // Vertex packing, patches and instance selection often share one fragment.
  const color = mat.fragmentShader;
  const flags = defines.replace(/#define (\w+).*\n/g, (line, name) => color.includes(name) ? line : '');
  const instanced = rows || shadow
    ? 'uniform mat4 models[' + (rows ? paintBatch : shadowBatch) + '];\n' +
      (rows ? '#define PAINTED_ROWS\n' : '#define modelMatrix models[gl_InstanceID]\n')
    : '';
  return [
    prefix + defines +
      vertex +
      local +
      instanced +
      mat.vertexShader.replace(/#include <(\w+)>/g, (_, s) => {
        if (s === 'decal_vertex') return slots(8, decal);
        if (s === 'row_vertex' && rows) return slots(paintBatch, 'N=normalAt(mat3(models[@]),objectNormal);');
        return mode === 1 ? chunks[s] || '' : '';
      }),
    prefix + flags + fragment + color,
  ];
}

export { prefix, pipeline };
function pipeline(gl, vs, fs) {
  return linked(gl, link(gl, vs, fs));
}

// Queue each distinct program while the CPU is still building the world.
// Reflection waits for the driver, so leave it until a mesh is drawn.
function link(gl, vs, fs, stages) {
  const program = gl.createProgram();
  function attach(type, text) {
    let shader = stages?.get(text);
    if (!shader) {
      shader = gl.createShader(type);
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      stages?.set(text, shader);
    }
    gl.attachShader(program, shader);
    if (!stages) gl.deleteShader(shader);
    return shader;
  }
  const v = attach(gl.VERTEX_SHADER, vs),
    f = attach(gl.FRAGMENT_SHADER, fs);
  gl.linkProgram(program);
  return { program, v, f };
}
function linked(gl, p) {
  const { program, v, f } = p;
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error([gl.getShaderInfoLog(v), gl.getShaderInfoLog(f), gl.getProgramInfoLog(program)].join('\n'));
  gl.detachShader(program, v);
  gl.detachShader(program, f);
  p.v = p.f = null;
  return p;
}

// Keep common textures on the same units across different shader link orders.
const samplers = ['paletteMap', 'records', 'grain', 'skyMap', 'shadeMap', 'heights', 'sunMap'];
function activate(gl, p, stages, byView, byMesh) {
  if (p.inputs) return gl.useProgram(p.program);
  // Share each stage across the queued programs. Once drawing begins
  // only its attachments keep it alive, including pending link checks.
  for (const shader of stages.values()) gl.deleteShader(shader);
  stages.clear();
  const { program } = linked(gl, p);
  gl.useProgram(program);
  const inputs = [], uniforms = [], perDraw = [], camera = [];
  for (let i = 0, n = gl.getProgramParameter(program, gl.ACTIVE_ATTRIBUTES); i < n; i++) {
    const { name } = gl.getActiveAttrib(program, i);
    if (!name.startsWith('gl_')) inputs.push({ name, loc: gl.getAttribLocation(program, name) });
  }
  let unit = samplers.length;
  for (let i = 0, n = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i < n; i++) {
    const { name: raw, type } = gl.getActiveUniform(program, i);
    const name = raw.split('[')[0], loc = gl.getUniformLocation(program, raw);
    const view = byView[name], write = view || byMesh[name];
    const list = view ? camera : write ? perDraw : uniforms;
    let slot = -1;
    if (type === gl.SAMPLER_2D || type === gl.INT_SAMPLER_2D || type === gl.SAMPLER_2D_ARRAY) {
      slot = samplers.indexOf(name);
      if (slot < 0) slot = unit++;
      gl.uniform1i(loc, slot);
    }
    list.push({ name, loc, type, write, unit: slot, x: NaN, y: NaN, z: NaN, w: NaN, matrix: null });
  }
  Object.assign(p, { inputs, uniforms, perDraw, camera });
}

export class WebGLRenderer {
  constructor({ canvas = document.createElement('canvas'), alpha = false, ...options } = {}) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha, ...options });
    if (!gl) throw Error('WebGL2 required');
    this.domElement = canvas;
    // Static arrays are discarded after upload. The village can regenerate
    // those buffers on the same canvas when the context returns.
    canvas.addEventListener(
      'webglcontextlost',
      (e) => {
        e.preventDefault();
        this.lost = true;
      },
      { once: true },
    );
    canvas.addEventListener(
      'webglcontextrestored',
      () => {
        if (this.recover) this.recover();
        else location.reload();
      },
      { once: true },
    );
    this.getContext = () => {
      resetBindings();
      return gl;
    };
    // The single-layer colour target still covers the entire viewport.
    const limit = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
    const size = this.bufferSize = { x: canvas.width, y: canvas.height };
    let target = null, frame = null;
    this.setSize = (w, h, ratio = 1) => {
      const scale = Math.min(ratio, limit / Math.max(w, h));
      const x = Math.max(1, Math.floor(w * scale)),
        y = Math.max(1, Math.floor(h * scale));
      this.canvasCleared ||= canvas.width !== x || canvas.height !== y;
      if (canvas.width !== x) canvas.width = x;
      if (canvas.height !== y) canvas.height = y;
      if (canvas.style) {
        canvas.style.width = w + 'px';
        canvas.style.height = h + 'px';
      }
      // A browser can supply a smaller drawing buffer even below its limits.
      size.x = +gl.drawingBufferWidth || x;
      size.y = +gl.drawingBufferHeight || y;
      gl.viewport(0, 0, size.x, size.y);
    };
    this.clearRGBA = alpha ? transparentBlack : opaqueBlack;
    this.autoClear = true;
    this.clear = (c = this.clearRGBA, a = this.clearRGBA.a) => {
      if (frame) frame.dirty = true;
      gl.clearColor(c.r, c.g, c.b, target?.display ? 1 : a);
      masks(true, true);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    };
    const render = { calls: 0, triangles: 0 };
    this.info = {
      render,
      reset() {
        render.calls = render.triangles = 0;
      },
      autoReset: true,
    };
    const textures = new WeakMap(),
      targets = new WeakMap();
    const maxSamples = gl.getParameter(gl.MAX_SAMPLES);
    function format(t) {
      if (t.isDepthTexture) return [gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT];
      if (t.records) return [gl.RGBA32I, gl.RGBA_INTEGER, gl.INT];
      if (t.image.data instanceof Int16Array)
        return t.format === T.RGFormat ? [gl.RG16I, gl.RG_INTEGER, gl.SHORT] : [gl.R16I, gl.RED_INTEGER, gl.SHORT];
      if (t.image.data instanceof Int8Array) return [gl.RGBA8_SNORM, gl.RGBA, gl.BYTE];
      if (t.format === T.RedFormat) return [gl.R8, gl.RED, gl.UNSIGNED_BYTE];
      if (t.format === T.RGFormat) return [gl.RG8, gl.RG, gl.UNSIGNED_BYTE];
      return [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE];
    }
    const tex = gl.TEXTURE_2D,
      fb = gl.FRAMEBUFFER,
      rb = gl.RENDERBUFFER;
    function texture(t, w, h, layers = t.sheets) {
      // Target storage and mipmaps only overwrite the active texture unit.
      if (w && selected >= 0) units[selected] = undefined;
      const tex = t.sheets ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D;
      let info = textures.get(t);
      const fresh = !info;
      if (fresh) textures.set(t, (info = { id: gl.createTexture() }));
      gl.bindTexture(tex, info.id);
      if (!fresh && info.version === t.version) return info.id;
      const image = t.image;
      const [internal, layout, type] = format(t);
      if (fresh) {
        const width = w || image.width,
          height = h || image.height;
        if (t.sheets) gl.texStorage3D(tex, 1, internal, width, height, layers);
        else {
          const levels = t.generateMipmaps ? 1 + Math.floor(Math.log2(Math.max(width, height))) : 1;
          gl.texStorage2D(tex, levels, internal, width, height);
        }
        const filter = t.linear ? gl.LINEAR : gl.NEAREST;
        const wrap = t.tileable ? gl.REPEAT : gl.CLAMP_TO_EDGE;
        gl.texParameteri(tex, gl.TEXTURE_MAG_FILTER, filter);
        gl.texParameteri(tex, gl.TEXTURE_MIN_FILTER, t.generateMipmaps ? gl.LINEAR_MIPMAP_LINEAR : filter);
        gl.texParameteri(tex, gl.TEXTURE_WRAP_S, wrap);
        gl.texParameteri(tex, gl.TEXTURE_WRAP_T, wrap);
        if (!w) t.addEventListener('dispose', () => drop(t));
      }
      if (!w) {
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        const data = typeof image.data === 'function' ? image.data() : image.data;
        gl.texSubImage2D(tex, 0, 0, 0, image.width, image.height, layout, type, data);
        if (t.generateMipmaps) gl.generateMipmap(tex);
        // Road edits regenerate the entire mask. No source pixels
        // are needed again after their upload.
        image.data = null;
      }
      info.version = t.version;
      return info.id;
    }
    function drop(t) {
      const info = textures.get(t);
      if (info) {
        units.fill(undefined);
        gl.deleteTexture(info.id);
        textures.delete(t);
      }
    }
    let commonSamples;
    function storage(attachment, fmt, width, height, samples) {
      const buffer = gl.createRenderbuffer();
      gl.bindRenderbuffer(rb, buffer);
      if (samples) gl.renderbufferStorageMultisample(rb, samples, fmt, width, height);
      else gl.renderbufferStorage(rb, fmt, width, height);
      gl.framebufferRenderbuffer(fb, attachment, rb, buffer);
      return buffer;
    }
    function framebuffer() {
      const id = gl.createFramebuffer();
      gl.bindFramebuffer(fb, id);
      return id;
    }
    function allocate(rt) {
      const { width: w, height: h, depthTexture: depth, texture: color } = rt;
      // Colour and depth may round a request to different sample counts.
      // Keep the common choices. Disjoint lists use single-sample storage.
      let samples = Math.min(maxSamples, rt.samples || 0);
      if (samples) {
        if (!commonSamples) {
          const counts = (fmt) => Array.from(gl.getInternalformatParameter(rb, fmt, gl.SAMPLES) || []);
          const colors = counts(gl.RGBA8), depths = counts(gl.DEPTH_COMPONENT24);
          commonSamples = colors.filter((n) => depths.includes(n)).sort((a, b) => a - b);
        }
        samples = commonSamples.find((n) => n >= samples) || commonSamples.at(-1) || 0;
      }
      const band = rt.stripHeight ? rt.band : (rt.band = color.sheets > 1 ? 2 * Math.ceil(w / (2 * color.sheets)) + 2 : 0);
      // A scrolling strip consumes the raw colour before the contact
      // pass resolves from the separate renderbuffer. Both logical bands
      // can reuse layer zero. Array sampling clamps to that one layer.
      const layers = rt.stripHeight ? 1 : color.sheets;
      function resolved(layer) {
        const id = framebuffer();
        function attach(t, at) {
          const handle = layer ? textures.get(t).id : texture(t, band || w, h, layers);
          if (t.sheets) gl.framebufferTextureLayer(fb, at, handle, 0, layer);
          else gl.framebufferTexture2D(fb, at, tex, handle, 0);
        }
        attach(color, gl.COLOR_ATTACHMENT0);
        if (depth) attach(depth, gl.DEPTH_ATTACHMENT);
        return id;
      }
      // The color/depth array layers share one multisample allocation.
      // Attach each layer once so a camera pan only has to select it.
      const pages = [rt.resolveToCanvas ? null : resolved(0)];
      if (band) for (let i = 1; i < layers; i++) pages.push(resolved(i));
      const multisample = samples || !pages[0] || band ? framebuffer() : null;
      const width = rt.stripWidth || band || w, height = rt.stripHeight || h;
      const colorStore = multisample ? storage(gl.COLOR_ATTACHMENT0, format(color)[0], width, height, samples) : null;
      const depthStore =
        rt.depthBuffer && (multisample || !depth) ? storage(gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24, width, height, samples) : null;
      const entry = { draw: multisample || pages[0], multisample, depthStore, pages, width, height };
      targets.set(rt, entry);
      function dispose() {
        for (const page of pages) if (page) gl.deleteFramebuffer(page);
        if (entry.scratch) {
          gl.deleteFramebuffer(entry.scratch);
          for (const b of entry.temporary) gl.deleteRenderbuffer(b);
        }
        if (multisample) gl.deleteFramebuffer(multisample);
        if (colorStore) gl.deleteRenderbuffer(colorStore);
        if (entry.depthStore) gl.deleteRenderbuffer(entry.depthStore);
        drop(color);
        drop(depth);
        targets.delete(rt);
        rt.removeEventListener('dispose', dispose);
      }
      rt.addEventListener('dispose', dispose);
      return entry;
    }
    // A multisample blit needs identical source and destination bounds.
    // A single-sample shift can instead put its short rows at any y.
    const colorOnly = [gl.COLOR_ATTACHMENT0], depthOnly = [gl.DEPTH_ATTACHMENT];
    const withDepth = [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT];
    function resolve(y, h, depth) {
      const w = frame.width, page = target.origin && !target.stripHeight ? target.origin / (target.band - 2) : 0;
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, frame.pages[page]);
      const bits = gl.COLOR_BUFFER_BIT | (depth ? gl.DEPTH_BUFFER_BIT : 0);
      gl.blitFramebuffer(0, 0, w, h, 0, y, w, y + h, bits, gl.NEAREST);
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, depth ? withDepth : colorOnly);
    }
    // Resolve once at a pass boundary. Camera overlays and individual
    // villagers share the same multisampled depth until the last layer.
    function finish() {
      if (!frame?.dirty) return;
      frame.dirty = false;
      if (frame.multisample) {
        const saveDepth = target.depthTexture && target.resolveDepthBuffer !== false;
        // This framebuffer is still bound for drawing. A colour-only
        // resolve no longer needs the multisample depth on a tile GPU.
        if (!saveDepth && frame.depthStore) gl.invalidateFramebuffer(fb, depthOnly);
        resolve(0, frame.height, saveDepth);
      }
      if (target.texture.generateMipmaps) {
        if (selected >= 0) units[selected] = undefined;
        gl.bindTexture(tex, textures.get(target.texture).id);
        gl.generateMipmap(tex);
      }
    }
    // Both the underpainting and the final display use tile()'s
    // ownership rule for the two overlapping columns.
    this.displayBands = (rt) => {
      const { pages } = targets.get(rt);
      const { width, height, band } = rt;
      for (let x = 0, i = 0; x < width; x += band - 2, i++) {
        const l = i ? 1 : 0, r = Math.min(band - 1, width - x);
        if (l >= r) break;
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, pages[i]);
        gl.blitFramebuffer(l, 0, r, height, x + l, 0, x + r, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      }
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, frame?.draw ?? null);
    };
    this.commitStrip = () => {
      finish();
      gl.bindFramebuffer(fb, frame.multisample);
    };
    // Whole-texel shifts write one colour and depth per destination.
    // Leave multisampling to the newly exposed edges. On small viewports
    // the extra pass transitions cost more than the samples saved.
    this.projectShift = (paint, quad, reverse) => {
      const entry = frame;
      const { width: w, height: h, multisample } = entry;
      if (!multisample || target.width * h < 4.5e6) return false;
      const rows = Math.ceil(h / 8);
      if (!entry.scratch) {
        const page = framebuffer();
        entry.temporary = [
          storage(gl.COLOR_ATTACHMENT0, gl.RGBA8, w, rows),
          storage(gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24, w, rows),
        ];
        entry.scratch = page;
      }
      // Depth comes from the same array we are updating. Traverse rows
      // in source-safe order, as with the left/right order of the bands.
      for (let start = 0; start < h; start += rows) {
        const b = Math.min(h - start, rows);
        const y = reverse ? h - start - b : start;
        gl.bindFramebuffer(fb, entry.scratch);
        gl.viewport(-target.origin, -y, target.width, h);
        paint(quad);
        entry.dirty = false;
        resolve(y, b, true);
      }
      gl.bindFramebuffer(fb, multisample);
      return true;
    };
    function viewport(x) {
      gl.bindFramebuffer(fb, frame?.draw ?? null);
      gl.viewport(x, 0, target ? target.width : size.x, target ? target.height : size.y);
    }
    this.getRenderTarget = () => target;
    this.setRenderTarget = (next) => {
      if (target === next) return;
      finish();
      target = next;
      frame = next && (targets.get(next) || allocate(next));
      if (next) next.origin = 0;
      viewport(0);
    };
    this.nextBand = (origin) => {
      if (origin === target.origin) return;
      finish();
      target.origin = origin;
      viewport(-origin);
    };
    // Leave the actual projection untouched so that an integer viewport
    // translation preserves all four sample locations, even at odd widths.
    this.clipBand = (f, origin = target?.origin, rt = target) => {
      if (rt?.band) {
        const [right, left] = f.planes;
        const { band, width } = rt;
        const scale = (right.constant + left.constant) / width;
        left.constant -= origin * scale;
        right.constant -= Math.max(0, width - origin - band) * scale;
      }
      return f;
    };
    this.releaseDepth = (rt) => {
      const entry = targets.get(rt);
      if (!entry?.depthStore || entry.multisample) return;
      gl.bindFramebuffer(fb, entry.draw);
      gl.framebufferRenderbuffer(fb, gl.DEPTH_ATTACHMENT, rb, null);
      gl.deleteRenderbuffer(entry.depthStore);
      entry.depthStore = null;
      gl.bindFramebuffer(fb, frame?.draw ?? null);
    };
    const buffers = new WeakMap(),
      layouts = new WeakMap();
    // Keep only what the CPU consults after construction. Building picks
    // use Three's triangle tests. Residents use capsules. Visibility
    // updates share a single staging buffer.
    const immutable = new WeakSet();
    // A lighting proxy may have uploaded a workshop before seal(). For
    // late arrivals, wait for both static buffers on their first layout.
    function finishPicks(g) {
      if (g.pendingPick && buffers.has(g.index) && buffers.has(g.attributes.position)) {
        weldPicks(g);
        g.pendingPick = false;
      }
    }
    function visitBuffers(g, instances, visit) {
      for (const name in g.attributes) visit(g.attributes[name]);
      if (g.index) visit(g.index);
      for (const name in instances) visit(instances[name]);
    }
    function preparePaint(g) {
      const { position, pigment, fiber } = g.attributes;
      if (pigment && position !== fiber && !g.userData.wide) {
        const { center: c, radius: r } = localSphere(g);
        if (r > 0 && r < 4) position.pointFrame = [c.x, c.y, c.z, r / 32767];
      }
    }
    function palette(g) {
      const { position, pigment } = g.attributes;
      g.paletteMap = swatches(g.attributes);
      position.ink = pigment.array;
      pigment.array = null;
    }
    this.seal = (...scenes) => {
      for (const scene of scenes)
        scene.traverse((o) => {
          const g = o.geometry;
          if (!g) return;
          localSphere(g);
          // A hire outside the camera may wait indefinitely for a first
          // draw. Keep just the final GPU payload, without uploading it.
          if (g.index?.detail && g.attributes.skinIndex) {
            packRig(g);
            preparePaint(g);
            palette(g);
            const a = g.attributes.position;
            a.array = packPoints(a).slice();
            a.ink = null;
            a.itemSize = 4;
          }
          if (o.userData.site && g.index && g.pendingPick === undefined) {
            g.pendingPick = true;
            finishPicks(g);
          }
          visitBuffers(g, o.userData.instances, (a) => {
            if (!a || a.usage === T.DynamicDrawUsage) return;
            if (o.userData.site && (a === g.attributes.position || a === g.index)) return;
            immutable.add(a);
            if (buffers.has(a)) a.array = null;
          });
        });
    };
    const scalar = new Map([
      [Float32Array, gl.FLOAT], [Uint32Array, gl.UNSIGNED_INT],
      [Int16Array, gl.SHORT], [Uint16Array, gl.UNSIGNED_SHORT],
      [Int8Array, gl.BYTE], [Uint8Array, gl.UNSIGNED_BYTE],
    ]);
    function release(a) {
      const entry = buffers.get(a);
      if (!entry) return;
      gl.deleteBuffer(entry.id);
      buffers.delete(a);
    }
    // Visibility lists share a large staging array. Reserve only the
    // visible prefix on the GPU with room for a pan, keeping the VAO.
    function grow(entry, slot, n) {
      entry.limit = Math.min(slot.count, n + (n >> 2) + 32);
      gl.bufferData(gl.ARRAY_BUFFER, slot.array, slot.usage, 0, entry.limit);
    }
    function upload(a, kind, count) {
      let entry = buffers.get(a);
      if (!entry) {
        // Build a grid once, the first time a view asks for its detail level.
        let data = a.array ?? refine(a), size = a.itemSize;
        if (a.ink || (size === 3 && data.BYTES_PER_ELEMENT < 4 && a.usage !== T.DynamicDrawUsage)) {
          data = packPoints(a);
          size = 4;
          a.ink = null;
        }
        if (a.header) a.header.users = (a.header.users || 0) + 1;
        entry = { id: gl.createBuffer(), version: a.version, size, type: scalar.get(data.constructor) };
        buffers.set(a, entry);
        gl.bindBuffer(kind, entry.id);
        if (a.stream && count) grow(entry, a, count);
        else gl.bufferData(kind, data, a.usage);
        if (a.header) a.rows = null;
      } else {
        gl.bindBuffer(kind, entry.id);
        if (entry.version !== a.version) {
          if (entry.limit && count > entry.limit) grow(entry, a, count);
          else gl.bufferSubData(kind, 0, a.array, 0, Math.min(a.count, count ?? a.count) * a.itemSize);
          entry.version = a.version;
        }
      }
      return entry;
    }
    this.stream = (a, n) => upload(a, gl.ARRAY_BUFFER, n);
    // Generic attribute values live on the context, outside the VAO.
    // Keep equal default inputs across meshes only within one pass.
    const attributes = [];
    let bound;
    function layout(o, g, p, m) {
      const instances = o.userData.instances;
      // The meadow reuses a different visible instance list per viewport
      // strip. Its vertex binding follows that list between frames.
      const slot = instances?.slot;
      const owner = slot?.strip ? slot : slot ? o : g;
      let layoutsForMesh = layouts.get(owner);
      if (!layoutsForMesh) {
        if (g.attributes.skinIndex) packRig(g);
        const { position, color } = g.attributes;
        if (!g.paletteMap) preparePaint(g);
        // Tint for stone, crowns and foliage fits beside the coordinates.
        if (instances && color?.itemSize === 1) {
          position.ink = color.array;
          g.deleteAttribute('color');
        }
        layoutsForMesh = new Map();
        layouts.set(owner, layoutsForMesh);
        const onDispose = () => {
          g.paletteMap?.dispose();
          for (const v of layoutsForMesh.values()) gl.deleteVertexArray(v.vao);
          layoutsForMesh.clear();
          layouts.delete(owner);
          const header = g.index?.header;
          // Release the captured slot even if the meadow has switched strips.
          visitBuffers(g, slot?.strip ? { slot } : instances, release);
          if (header && !--header.users) release(header);
          release(g.index?.detail);
          release(g.index?.projection);
          g.removeEventListener('dispose', onDispose);
        };
        g.addEventListener('dispose', onDispose);
      }
      let binding = layoutsForMesh.get(p);
      if (!binding) {
        const attrs = g.attributes, { position, pigment } = attrs;
        const vao = gl.createVertexArray();
        const defaults = [],
          dynamic = [];
        gl.bindVertexArray((bound = vao));
        for (const { name, loc } of p.inputs) {
          const instance = instances?.[name];
          // Light projections and fixed lists draw the source order directly.
          if (name === 'slot' && !instance?.version) continue;
          const a = instance || attrs[name];
          if (!a) {
            const v = (name === 'sheetStart' && [slot?.sheetStart || 0, slot?.version, slot?.recordStride]) ||
              (name === 'pointFrame' && position.pointFrame) ||
              m.defaultAttributeValues?.[name] || [0];
            defaults.push([loc, v[0], v[1] || 0, v[2] || 0, v[3] ?? 1]);
            continue;
          }
          // Pack before the first upload of either position or normal.
          if (pigment && !g.paletteMap) palette(g);
          const b = upload(a, gl.ARRAY_BUFFER);
          // New hires arrive after seal(). Their poses change only in the
          // bone uniforms, so drop each static array after its first upload.
          if (a.usage === T.DynamicDrawUsage) dynamic.push(a);
          else if (o.isSkinnedMesh || immutable.has(a)) a.array = null;
          gl.enableVertexAttribArray(loc);
          gl.vertexAttribPointer(loc, b.size, b.type, a.normalized, 0, 0);
          if (instance || name === 'anchor') gl.vertexAttribDivisor(loc, 1);
        }
        const order = g.index?.projection && m.blendEquation === T.MaxEquation ? g.index.projection : g.index;
        const index = order && upload(order, gl.ELEMENT_ARRAY_BUFFER);
        if (index && (order === g.index.projection || o.isSkinnedMesh || immutable.has(order))) order.array = null;
        finishPicks(g);
        binding = { vao, defaults, dynamic, index };
        layoutsForMesh.set(p, binding);
        // One release per projection program. The geometry's long-lived
        // disposal closure never needs to retain a temporary material.
        p.temporary?.push(layoutsForMesh);
      } else {
        if (binding.vao !== bound) gl.bindVertexArray((bound = binding.vao));
        for (let i = 0; i < binding.dynamic.length; i++) {
          const a = binding.dynamic[i];
          if (buffers.get(a).version !== a.version) upload(a, gl.ARRAY_BUFFER, o.count);
        }
      }
      for (let i = 0; i < binding.defaults.length; i++) {
        const v = binding.defaults[i];
        const old = attributes[v[0]];
        if (old && v[1] === old[1] && v[2] === old[2] && v[3] === old[3] && v[4] === old[4]) continue;
        attributes[v[0]] = v;
        gl.vertexAttrib4f(v[0], v[1], v[2], v[3], v[4]);
      }
      return binding.index;
    }
    const stages = new Map(), programs = new Map(), variants = new WeakMap();
    // Cache the original source strings already owned by the materials.
    // Expanded vertex and fragment text only has to live through linking.
    const scripts = [];
    function script(text) {
      const index = scripts.indexOf(text);
      return index < 0 ? scripts.push(text) - 1 : index;
    }
    function ownBake(m, p) {
      p.temporary = [];
      m.addEventListener('dispose', function release() {
        m.removeEventListener('dispose', release);
        for (const bindings of p.temporary) {
          const layout = bindings.get(p);
          if (layout) gl.deleteVertexArray(layout.vao);
          bindings.delete(p);
        }
        if (active === p) gl.useProgram((active = null));
        if (lastShader === p) lastShader = lastMaterial = null;
        gl.deleteProgram(p.program);
        variants.delete(m);
      });
    }
    function programFor(m, mode) {
      const shadow = mode === 4 && m.blendEquation === T.MaxEquation;
      let defines = '';
      for (const name in m.defines) defines += `#define ${name} ${m.defines[name]}\n`;
      const key = !m.transient && [script(m.vertexShader), script(m.fragmentShader), mode, shadow, defines].join();
      const cached = key && programs.get(key);
      if (cached) return cached;
      const [vs, fs] = sources(m, mode, shadow, defines);
      const p = link(gl, vs, fs, stages);
      if (key) programs.set(key, p);
      else ownBake(m, p);
      return p;
    }
    function compile(m, mode) {
      let modes = variants.get(m);
      if (!modes) variants.set(m, (modes = []));
      return modes[mode] ??= programFor(m, mode);
    }
    this.warm = (...roots) => {
      for (const root of roots) root.traverse((o) => {
        if (o.isMesh) compile(o.material, variant(o));
      });
      gl.flush();
    };
    this.warmPaint = (m) => {
      compile(m, 4);
      compile(m, 5);
      gl.flush();
    };
    // WebGL accepts a JS sequence too, but converts it on each call.
    // A shared float buffer gives the driver its native format directly.
    const matrix = new Float32Array(16), mat3 = matrix.subarray(0, 9), units = [];
    let selected;
    function uniform(entry, v) {
      const { loc, type, unit } = entry;
      // Program uniforms survive a shader switch. Cache the components,
      // since most of the scene's vector objects are mutated in place.
      switch (type) {
        case gl.FLOAT:
          if (entry.x !== v) gl.uniform1f(loc, (entry.x = v));
          break;
        case gl.INT:
        case gl.BOOL:
          if (entry.x !== v) gl.uniform1i(loc, (entry.x = v));
          break;
        case gl.FLOAT_VEC2:
          if (entry.x === v.x && entry.y === v.y) break;
          gl.uniform2f(loc, (entry.x = v.x), (entry.y = v.y));
          break;
        case gl.FLOAT_VEC3:
          if (entry.x === v.x && entry.y === v.y && entry.z === v.z) break;
          gl.uniform3f(loc, (entry.x = v.x), (entry.y = v.y), (entry.z = v.z));
          break;
        case gl.FLOAT_VEC4:
          if (entry.x === v.x && entry.y === v.y && entry.z === v.z && entry.w === v.w) break;
          gl.uniform4f(loc, (entry.x = v.x), (entry.y = v.y), (entry.z = v.z), (entry.w = v.w));
          break;
        case gl.FLOAT_MAT3:
          if (v.elements) mat3.set(v.elements);
          gl.uniformMatrix3fv(loc, false, v.elements ? mat3 : v);
          break;
        case gl.FLOAT_MAT4:
          if (v.elements) {
            if (entry.matrix?.equals(v)) break;
            (entry.matrix ??= new T.Matrix4()).copy(v);
          } else entry.matrix = null;
          gl.uniformMatrix4fv(loc, false, v.elements ? v.toArray(matrix) : v);
          break;
        default:
          if (unit < 0) throw Error('Unsupported shader uniform ' + type);
          if (!v) units[unit] = undefined;
          else if (units[unit] !== v || textures.get(v)?.version !== v.version) {
            if (unit !== selected) gl.activeTexture(gl.TEXTURE0 + (selected = unit));
            texture(v);
            units[unit] = v;
          }
      }
    }
    const renderer = this;
    let lastShader, lastMaterial, face, active, blend, depthTest, compare, side;
    let offset, factor, bias, depthWrite, colorWrite;
    // The camera strips own the context between passes. Forget the driver
    // state whenever control leaves the renderer or returns to the canvas.
    function resetBindings() {
      selected = -1;
      units.fill(undefined);
      face = bound = active = blend = depthTest = compare = side = null;
      offset = factor = bias = depthWrite = colorWrite = null;
    }
    function toggle(flag, enabled) {
      if (enabled) gl.enable(flag);
      else gl.disable(flag);
    }
    function masks(depth, color, lock) {
      if (depthWrite !== depth) gl.depthMask((depthWrite = depth));
      const mask = color ? (lock ? 1 : 2) : 0;
      if (colorWrite !== mask) gl.colorMask(color, color, color, (colorWrite = mask) === 2);
    }
    function state(m) {
      const custom = m.blending === T.CustomBlending,
        mode = custom || m.transparent ? m.blending : 0;
      if (custom || blend !== mode) {
        toggle(gl.BLEND, (blend = mode));
        if (custom && m.blendEquation === T.MaxEquation) {
          gl.blendEquation(gl.MAX);
          gl.blendFunc(gl.ONE, gl.ONE);
        } else if (mode) {
          gl.blendEquation(gl.FUNC_ADD);
          if (custom) gl.blendColor(0, 0, 0, m.blendAlpha);
          const dest = mode === T.AdditiveBlending ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA;
          gl.blendFuncSeparate(gl.SRC_ALPHA, dest, custom ? gl.CONSTANT_ALPHA : gl.ONE, dest);
        }
      }
      if (depthTest !== m.depthTest) toggle(gl.DEPTH_TEST, (depthTest = m.depthTest));
      if (compare !== m.depthFunc) {
        compare = m.depthFunc;
        gl.depthFunc(compare === T.AlwaysDepth ? gl.ALWAYS : compare === T.EqualDepth ? gl.EQUAL : gl.LEQUAL);
      }
      masks(m.depthWrite, m.colorWrite, target?.display);
      if (offset !== m.polygonOffset) toggle(gl.POLYGON_OFFSET_FILL, (offset = m.polygonOffset));
      if (offset && (factor !== m.polygonOffsetFactor || bias !== m.polygonOffsetUnits))
        gl.polygonOffset((factor = m.polygonOffsetFactor), (bias = m.polygonOffsetUnits));
      if (side !== m.side) toggle(gl.CULL_FACE, (side = m.side) !== T.DoubleSide);
    }
    const view = new T.Matrix4(),
      frustum = new T.Frustum(),
      center = new T.Vector3();
    // Stones and plants are measured before batching, in parent space.
    // Keep small gaps in place to avoid many tiny draws on the driver.
    function drawPieces(o, a, type, start, stride) {
      const m = modelView.multiplyMatrices(view, o.parent.matrixWorld).elements;
      const sx = Math.sqrt(m[0] ** 2 + m[4] ** 2 + m[8] ** 2),
        sy = Math.sqrt(m[1] ** 2 + m[5] ** 2 + m[9] ** 2);
      const left = (2 * (target.origin - 2)) / target.width - 1,
        right = (2 * (target.origin + target.band + 2)) / target.width - 1;
      // Two extra pixels protect the edges of narrow and odd bands.
      const top = 1 + 4 / target.height;
      let begin = -1,
        last;
      function issue() {
        const n = last - begin;
        gl.drawElementsInstanced(gl.TRIANGLES, n, type, begin * stride, 1);
        render.calls++;
        render.triangles += n / 3;
      }
      for (let b = 0; b < a.length; b += 5) {
        const x = a[b],
          y = a[b + 1],
          z = a[b + 2],
          r = a[b + 3];
        const u = m[0] * x + m[4] * y + m[8] * z + m[12];
        if (
          u + r * sx < left ||
          u - r * sx > right ||
          Math.abs(m[1] * x + m[5] * y + m[9] * z + m[13]) > top + r * sy
        )
          continue;
        const i = b ? a[b - 1] : start;
        if (begin < 0) begin = i;
        else if (i - last >= 2880) {
          issue();
          begin = i;
        }
        last = a[b + 4];
      }
      if (begin >= 0) issue();
    }
    // The uniform upload consumes these scratch matrices synchronously.
    // No mesh needs to retain a per-camera copy between draws.
    const modelView = new T.Matrix4(),
      normal = new T.Matrix3();
    function toView(o, camera) {
      return modelView.multiplyMatrices(camera.matrixWorldInverse, o.matrixWorld);
    }
    // Reflection records each built-in's upload once. Keep the names
    // here in GLSL spelling so the release can still rename JS members.
    const byView = {
      __proto__: null,
      'viewMatrix': (x, c) => uniform(x, c.matrixWorldInverse),
      'cameraPosition': (x, c) => uniform(x, c.position),
      'projectionMatrix': (x, c) => uniform(x, c.projectionMatrix),
    };
    const byMesh = {
      __proto__: null,
      'soles': (x, o, m, g, c, batch) => gl.uniform4fv(x.loc, soles, 0, 8 * batch),
      'models'(x, o, m, g, c, batch) {
        if (batch) gl.uniformMatrix4fv(x.loc, false, models, 0, 16 * batch);
        else gl.uniformMatrix4fv(x.loc, false, m.deferred?.get(o) || o.matrixWorld.toArray(matrix));
      },
      'modelMatrix': (x, o, m) => uniform(x, m.deferred?.get(o) || o.matrixWorld),
      'modelViewMatrix': (x, o, m, g, c) => uniform(x, toView(o, c)),
      'normalMatrix': (x, o, m, g, c) => uniform(x, normal.getNormalMatrix(toView(o, c))),
      'bones': (x, o, m) => uniform(x, m.deferred?.get(o.skeleton) || o.skeleton.boneMatrices),
      'paletteMap': (x, o, m, g) => uniform(x, g.paletteMap),
      'skySlot': (x, o, m, g) => uniform(x, g.userData.skySlot || 0),
      'expression': (x, o, m) => uniform(x, m.uniforms.expression.value),
    };
    const opaque = [], others = [], translucent = [];
    function draw(o, scene, camera, baseOnly, batch = 0) {
      const g = o.geometry,
        m = scene.overrideMaterial || o.material;
      o.onBeforeRender(renderer, scene, camera, g, m, null);
      if (!g.drawRange.count) return;
      const p = compile(m, batch && !scene.overrideMaterial && g.design ? 12 : variant(o));
      if (p !== lastShader || lastMaterial !== m) {
        if (p !== lastShader) {
          if (active !== p) {
            activate(gl, p, stages, byView, byMesh);
            active = p;
          }
          for (const x of p.camera) x.write(x, camera);
          lastShader = p;
        }
        if (lastMaterial !== m) state(m);
        for (const x of p.uniforms) uniform(x, m.uniforms[x.name].value);
        lastMaterial = m;
      }
      if (m.side !== T.DoubleSide) {
        const direction = o.matrixWorld.determinant() < 0 ? gl.CW : gl.CCW;
        if (direction !== face) gl.frontFace((face = direction));
      }
      if (o.isSkinnedMesh) {
        if (o.skeleton.bones.length > 32) throw Error('Bone limit');
        if (!m.deferred) o.skeleton.update();
      }
      const index = layout(o, g, p, m);
      for (const x of p.perDraw) x.write(x, o, m, g, camera, batch);
      let { start, count } = g.drawRange;
      const split = baseOnly != null && o.userData.liveStart;
      if (split) {
        if (baseOnly) count = split;
        else start = split;
      }
      const total = (g.index || g.attributes.position).count;
      const n = Math.min(total - start, count),
        copies = o.userData.instances || g.attributes.anchor ? o.count : batch || 1;
      if (m.points) gl.drawArrays(gl.POINTS, 0, g.attributes.position.count);
      else if (index) {
        const pieces = g.userData.pieces, stride = index.type === gl.UNSIGNED_INT ? 4 : 2;
        // The shorter far range of a plot has its own unmodified indices.
        if (!batch && pieces && target?.band && camera.isOrthographicCamera && start + n === pieces[pieces.length - 1])
          return drawPieces(o, pieces, index.type, start, stride);
        const { skyRange, villageRange, mapRange } = g.userData;
        let size = n, mode = gl.TRIANGLES;
        if (skyRange) {
          const { header, detail } = g.index;
          const range = !start ? skyRange : start === villageRange.start ? villageRange : mapRange;
          mode = gl.TRIANGLE_STRIP;
          size = range.length;
          start = range.first;
          if (header && range === skyRange) {
            upload(header, gl.ELEMENT_ARRAY_BUFFER);
            gl.drawElementsInstanced(mode, header.length, index.type, 0, copies);
            if (size) render.calls++;
            if (detail) {
              upload(detail, gl.ELEMENT_ARRAY_BUFFER);
              detail.rows = null;
              gl.drawElementsInstanced(mode, size, index.type, 0, copies);
              size = 0;
            }
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index.id);
          }
        }
        if (size) gl.drawElementsInstanced(mode, size, index.type, start * stride, copies);
      } else gl.drawArraysInstanced(gl.TRIANGLES, start, n, copies);
      render.calls++;
      if (!m.points) render.triangles += (n * copies) / 3;
    }
    const models = new Float32Array(shadowBatch * 16),
      soles = new Float32Array(8 * 8),
      grouped = new WeakMap(),
      batches = [];
    function gather(o) {
      const g = o.geometry;
      let group = grouped.get(g);
      if (!group) grouped.set(g, (group = []));
      if (!group.length) batches.push(group);
      group.push(o);
    }
    function renderGroups(scene, camera, baseOnly) {
      const held = scene.overrideMaterial?.deferred;
      const limit = scene.overrideMaterial ? shadowBatch : paintBatch;
      for (const group of batches) {
        for (let i = 0; i < group.length; i += limit) {
          const n = Math.min(limit, group.length - i);
          if (n === 1) draw(group[i], scene, camera, baseOnly);
          else {
            for (let j = 0; j < n; j++) {
              const o = group[i + j], prior = held?.get(o);
              if (prior) models.set(prior, 16 * j);
              else {
                const a = o.matrixWorld.elements;
                for (let k = 0; k < 16; k++) models[16 * j + k] = a[k];
              }
            }
            draw(group[i], scene, camera, baseOnly, n);
          }
        }
        group.length = 0;
      }
      batches.length = 0;
    }
    function rows(scene, camera, baseOnly) {
      let design, start;
      const live = baseOnly === false;
      // Keep each lot's order. Bordering verges also stay in order by
      // grouping one design at a time until their image has been baked.
      for (let i = 0; i <= opaque.length; i++) {
        const o = opaque[i];
        const plan = o?.lot && o.geometry.design;
        // Four model units span a lot. The live pass has no verges.
        // Leave .005 units at each edge for packed positions and rasterization.
        const next = plan && inside(o, live ? 1.995 : plan.inside) && (live || plan);
        if (design !== next) {
          if (design) {
            if (opaque[start].lot === opaque[i - 1].lot) {
              for (let j = start; j < i; j++) draw(opaque[j], scene, camera, baseOnly);
            } else {
              for (let j = start; j < i; j++) gather(opaque[j]);
              batches.sort(byPart);
              renderGroups(scene, camera, baseOnly);
            }
          }
          design = next;
          start = i;
        }
        if (o && !design) draw(o, scene, camera, baseOnly);
      }
    }
    // Terrain remains opaque, in the same material and draw order.
    // Visibility and detail can change independently on every band.
    this.orderTerrain = (scene) => {
      const sorted = [];
      scene.traverse((o) => {
        if (o.isMesh) sorted.push(o);
      });
      if (!sorted.some((o) => o.material.transparent)) scene.terrain = sorted.sort(order);
    };
    this.render = (scene, camera, casters, clip, baseOnly, list) => {
      if (frame) frame.dirty = true;
      if (this.info.autoReset) this.info.reset();
      if (!casters) {
        if (scene.matrixWorldAutoUpdate) scene.updateMatrixWorld();
        if (!camera.parent) camera.updateMatrixWorld();
        view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        clip ??= this.clipBand(frustum.setFromProjectionMatrix(view));
      }
      if (!target) resetBindings();
      if (this.autoClear || scene.background) {
        if (scene.background) this.clear(scene.background, 1);
        else this.clear();
      }
      lastShader = lastMaterial = null;
      attributes.fill(null);
      if (casters) {
        // MAX keeps only the greatest height at each texel, so copies
        // of each rigid part can share the same shadow draw.
        const project = scene.overrideMaterial?.blendEquation === T.MaxEquation;
        for (const o of casters) {
          if (project && variant(o) === 4) gather(o);
          else draw(o, scene, camera);
        }
        if (project) renderGroups(scene, camera);
        return;
      }
      const sorted = scene.terrain;
      if (sorted) {
        next: for (let i = 0; i < sorted.length; i++) {
          const o = sorted[i];
          if (!o.visible || !o.layers.test(camera.layers) || !o.material.visible) continue;
          for (let p = o.parent; p; p = p.parent) if (!p.visible) continue next;
          if (!o.frustumCulled || clip.intersectsObject(o)) draw(o, scene, camera);
        }
        return;
      }
      let solid = 0, clear = 0, ordered = true, last;
      function visit(o) {
        if (!o.isMesh || !o.layers.test(camera.layers) || !o.material.visible) return;
        // Split assemblies contribute to both passes. Picking, portraits
        // and shadow maps always use the complete geometry.
        if (baseOnly != null && !o.userData.liveStart && baseOnly !== !!o.userData.fixed) return;
        if (!list && o.frustumCulled && !clip.intersectsObject(o)) return;
        if (o.reach && camera.isOrthographicCamera && clip.planes) {
          const p = clip.planes;
          if (!inBand(o, p[1], p[0]) || (p[2] && !inBand(o, p[2], p[3]))) return;
        }
        if (o.material.transparent) {
          o._depth = center.copy(localSphere(o.geometry).center).applyMatrix4(o.matrixWorld).applyMatrix4(view).z;
          translucent[clear++] = o;
        } else if (list && !o.lot) others.push(o);
        else {
          if (ordered && last && order(last, o) > 0) ordered = false;
          opaque[solid++] = last = o;
        }
      }
      if (list) for (let i = 0; i < list.length; i++) visit(scene.drawn[list[i]]);
      else visibleMeshes(scene, visit);
      opaque.length = solid;
      translucent.length = clear;
      // Cloned shops follow their creation order, with later hires
      // interspersed in the visible tree. Sort and merge the visitors.
      if (!ordered) opaque.sort(order);
      if (others.length) {
        others.sort(order);
        let j = solid;
        solid += others.length;
        for (let end = solid; others.length;) {
          const o = others.pop();
          while (j && order(o, opaque[j - 1]) < 0) opaque[--end] = opaque[--j];
          opaque[--end] = o;
        }
      }
      if (clear > 1) translucent.sort(backToFront);
      // Bound geometry queued by each full-map lighting pass. Keep the
      // same target, draw order, MAX blend and final mip generation.
      if (scene.overrideMaterial?.transient) {
        // Queue every visible projection before checking the first link.
        for (const o of opaque) compile(scene.overrideMaterial, variant(o));
        let mark = render.triangles;
        for (const o of opaque) {
          draw(o, scene, camera, baseOnly);
          if (render.triangles - mark > 500000) {
            gl.flush();
            mark = render.triangles;
          }
        }
        // Release the light pass before the next scene is assembled.
        opaque.length = 0;
        lastMaterial = null;
      } else if (list && scene.drawn.length > 320 && solid > 90 &&
          !scene.overrideMaterial && !scene.userData.moving && camera.top >= 9)
        rows(scene, camera, baseOnly);
      else for (let i = 0; i < solid; i++) draw(opaque[i], scene, camera, baseOnly);
      // Keep every overlapping decal in depth order. Consecutive copies
      // of one plane can share the draw, including independent footprints.
      for (let i = 0; i < clear;) {
        const first = translucent[i], g = first.geometry;
        if (!g.decal) {
          draw(first, scene, camera);
          i++;
          continue;
        }
        let n = 0;
        do {
          const o = translucent[i++];
          toView(o, camera).toArray(models, 16 * n);
          const marks = o.soles;
          if (marks) {
            marks[0].toArray(soles, 8 * n);
            marks[1].toArray(soles, 8 * n + 4);
            soles[8 * n + 3] = marks[2];
          }
        } while (++n < 8 && i < clear && translucent[i].geometry === g);
        draw(first, scene, camera, null, n);
      }
    };
  }
}

// A moving part can join its neighbours only inside its own plot.
// Test both horizontal radii, including non-uniform scaling and shear.
function inside(o, limit) {
  const g = o.geometry, b = g.half;
  if (!b) return true;
  const p = o.lot.position, m = o.matrixWorld.elements;
  const c = g.boundingSphere.center;
  const edge = limit * o.lot.scale.x;
  for (let j = 0; j < 3; j += 2) {
    const x = m[j], y = m[j + 4], z = m[j + 8];
    const d = Math.abs(c.x * x + c.y * y + c.z * z + m[j + 12] - (j ? p.z : p.x));
    if (d + b.x * Math.abs(x) + b.y * Math.abs(y) + b.z * Math.abs(z) >= edge) return false;
  }
  return true;
}
function dotColumn(m, i, n) {
  return m[i] * n.x + m[i + 1] * n.y + m[i + 2] * n.z;
}
// An actor's full movement sphere is much wider than their current
// pose. Cull only if every bone sphere lies outside the same plane.
function inBand(o, left, right) {
  const n = left.normal, lo = -left.constant, hi = right.constant;
  let a = false,
    b = false;
  for (let i = 0; i < o.reach.length; i++) {
    const m = o.skeleton.bones[i].matrixWorld.elements;
    const c = dotColumn(m, 12, n);
    if (c >= lo && c <= hi) return true;
    const x = dotColumn(m, 0, n), y = dotColumn(m, 4, n), z = dotColumn(m, 8, n);
    const r = o.reach[i] * Math.sqrt(x * x + y * y + z * z);
    a ||= c + r >= lo;
    b ||= c - r <= hi;
    if (a && b) return true;
  }
  return false;
}
const byPart = (a, b) => a[0].geometry.rank - b[0].geometry.rank;

const order = (a, b) => a.renderOrder - b.renderOrder || a.material.id - b.material.id || a.id - b.id;
const backToFront = (a, b) => a.renderOrder - b.renderOrder || b._depth - a._depth || a.id - b.id;
