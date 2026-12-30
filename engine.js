// Lemon Bay's orthographic WebGL2 renderer. The modelers still use Three's
// scene nodes and math. Only the passes, inputs and formats we draw live here.
import * as T from 'three';
import { visibleMeshes } from './scenery/core.js';
import { swatches, packRig, packPoints, weldPicks } from './game/pack.js';

const chunks = {
  skinning_pars_vertex: `
    in float rig;
    uniform mat4 bones[32];
    #define modelMatrix mat4(1.)
`,
  skinbase_vertex: `
    vec4 lo=swatch(int(rig)),hi=swatch(int(rig)+1);
    int b=int(lo.x+256.*lo.y);
    vec2 pair=vec2(lo.z,hi.x)+256.*vec2(lo.w,hi.y);
    mat4 skinMatrix=bones[b&31];
    vec2 ink=(pair-32768.)/128.;
    if(b<32768){
      ink=vec2(0.);
      vec3 w=vec3(65535.-pair.x-pair.y,pair)/65535.;
      skinMatrix=skinMatrix*w.x+bones[(b>>5)&31]*w.y+bones[b>>10]*w.z;
    }`,
  skinnormal_vertex: 'objectNormal=mat3(skinMatrix)*objectNormal;',
  skinning_vertex: 'transformed=(skinMatrix*vec4(transformed,1.)).xyz;',
};
const basicVertex = 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const basicFragment = 'uniform vec4 brush;void main(){gl_FragColor=brush;}';
const prefix = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DArray;
#define texture2D texture
uniform mat4 viewMatrix;
uniform vec3 cameraPosition;
`;
const vertex = `#define attribute in
#define varying out
uniform mat4 projectionMatrix,modelMatrix,modelViewMatrix;
uniform mat3 normalMatrix;
in vec3 position,normal;
in vec2 uv;
`;
const fragment = `#define varying in
out vec4 resultColor;
#define gl_FragColor resultColor
`;
function sources(mat, mode) {
  // Only the painted meshes use a centre and scale. The same coordinates
  // feed the lighting study, both projections, placement and colour passes.
  const local =
    mode >= 4
      ? `in vec4 pointFrame;
uniform sampler2D paletteMap;
vec4 swatch(int i){return round(texelFetch(paletteMap,ivec2(i&63,i>>6),0)*255.);}
vec3 unpackPoint(){return pointFrame.xyz+position*pointFrame.w;}
#define position unpackPoint()
`
      : '';
  mode &= 3;
  let header = prefix;
  if (mode === 1) header += '#define USE_SKINNING\n';
  if (mode >= 2) header += '#define USE_INSTANCING\n#define USE_INSTANCING_COLOR\n';
  for (const key in mat.defines) header += `#define ${key} ${mat.defines[key]}\n`;
  const instanced = mode === 2 ? 'in mat4 instanceMatrix; in vec3 instanceColor;\n' : '';
  return [
    header +
      vertex +
      local +
      instanced +
      (mat.vertexShader || basicVertex).replace(/#include <(\w+)>/g, (_, s) => (mode === 1 ? chunks[s] : '')),
    header + fragment + (mat.fragmentShader || basicFragment),
  ];
}

export { prefix, pipeline };
function pipeline(gl, vs, fs) {
  return reflect(gl, link(gl, vs, fs));
}

// Queue each distinct program while the CPU is still building the world.
// Reflection waits for the driver, so leave it until a mesh is drawn.
function link(gl, vs, fs) {
  const program = gl.createProgram();
  function attach(type, text) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
    return shader;
  }
  const v = attach(gl.VERTEX_SHADER, vs),
    f = attach(gl.FRAGMENT_SHADER, fs);
  gl.linkProgram(program);
  return { program, v, f };
}
function reflect(gl, p) {
  const { program, v, f } = p;
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error([gl.getShaderInfoLog(v), gl.getShaderInfoLog(f), gl.getProgramInfoLog(program)].join('\n'));
  const inputs = [],
    uniforms = [],
    perDraw = [],
    camera = [];
  for (let i = 0, n = gl.getProgramParameter(program, gl.ACTIVE_ATTRIBUTES); i < n; i++) {
    const { name, type } = gl.getActiveAttrib(program, i);
    if (!name.startsWith('gl_'))
      inputs.push({ name, loc: gl.getAttribLocation(program, name), cols: type === gl.FLOAT_MAT4 ? 4 : 1 });
  }
  let unit = 0;
  for (let i = 0, n = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i < n; i++) {
    const { name: raw, type: rawType, size } = gl.getActiveUniform(program, i);
    const type = rawType === gl.INT_SAMPLER_2D ? gl.SAMPLER_2D : rawType;
    const name = raw.split('[')[0],
      loc = gl.getUniformLocation(program, raw);
    const list = ['projectionMatrix', 'viewMatrix', 'cameraPosition'].includes(name)
      ? camera
      : [
            'modelMatrix',
            'normalMatrix',
            'modelViewMatrix',
            'bones',
            'bindMatrix',
            'bindMatrixInverse',
            'skySlot',
            'paletteMap',
            'brush',
            'expression',
          ].includes(name)
        ? perDraw
        : uniforms;
    list.push({
      name,
      loc,
      type,
      size,
      unit: type === gl.SAMPLER_2D || type === gl.SAMPLER_2D_ARRAY ? unit++ : -1,
      x: NaN,
      y: NaN,
      z: NaN,
      w: NaN,
      matrix: null,
    });
  }
  p.v = p.f = null;
  return Object.assign(p, { inputs, uniforms, perDraw, camera });
}

export class WebGLRenderer {
  constructor({
    canvas = document.createElement('canvas'),
    alpha = false,
    depth = true,
    antialias = false,
    powerPreference = 'default',
  } = {}) {
    const gl = canvas.getContext('webgl2', { alpha, depth, antialias, powerPreference });
    if (!gl) throw Error('WebGL2 required');
    this.domElement = canvas;
    // Static arrays are discarded after upload. The village can regenerate
    // those buffers on the same canvas. The separate gallery uses its URL.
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
    this.getContext = () => gl;
    this.capabilities = { isWebGL2: true, maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE) };
    // The single-layer colour target still covers the entire viewport.
    const limit = Math.min(this.capabilities.maxTextureSize, gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
    let ratio = 1,
      target = null,
      width = canvas.width,
      height = canvas.height;
    this.setPixelRatio = (n) => (ratio = n);
    this.setSize = (w, h, style = true) => {
      const scale = Math.min(ratio, limit / Math.max(w, h));
      const x = Math.max(1, Math.floor(w * scale)),
        y = Math.max(1, Math.floor(h * scale));
      this.canvasCleared ||= canvas.width !== x || canvas.height !== y;
      if (canvas.width !== x) canvas.width = x;
      if (canvas.height !== y) canvas.height = y;
      if (style) {
        canvas.style.width = w + 'px';
        canvas.style.height = h + 'px';
      }
      // A browser can supply a smaller drawing buffer even below its limits.
      width = +gl.drawingBufferWidth || x;
      height = +gl.drawingBufferHeight || y;
      gl.viewport(0, 0, width, height);
    };
    this.getDrawingBufferSize = (v) => v.set(width, height);
    const clear = new T.Color(0);
    let opacity = alpha ? 0 : 1;
    this.getClearColor = (c) => c.copy(clear);
    this.getClearAlpha = () => opacity;
    this.setClearColor = (c, a = 1) => {
      clear.set(c);
      opacity = a;
    };
    this.autoClear = true;
    this.clear = (c = clear, a = opacity) => {
      if (target) targets.get(target).dirty = true;
      gl.clearColor(c.r, c.g, c.b, a);
      gl.depthMask(true);
      gl.colorMask(true, true, true, true);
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
      if (t.type === T.FloatType) return [gl.RGBA32F, gl.RGBA, gl.FLOAT];
      if (t.format === T.RedFormat) return [gl.R8, gl.RED, gl.UNSIGNED_BYTE];
      if (t.format === T.RGFormat) return [gl.RG8, gl.RG, gl.UNSIGNED_BYTE];
      return [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE];
    }
    const tex = gl.TEXTURE_2D,
      fb = gl.FRAMEBUFFER,
      rb = gl.RENDERBUFFER;
    function texture(t, w, h) {
      const tex = t.sheets ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D;
      let info = textures.get(t);
      if (info && info.version === t.version) {
        gl.bindTexture(tex, info.id);
        return info.id;
      }
      const image = t.image;
      const [internal, layout, type] = format(t);
      if (!info) {
        const width = w || image.width,
          height = h || image.height;
        info = { id: gl.createTexture() };
        textures.set(t, info);
        gl.bindTexture(tex, info.id);
        if (t.sheets) gl.texStorage3D(tex, 1, internal, width, height, t.sheets);
        else
          gl.texStorage2D(
            tex,
            t.generateMipmaps ? 1 + Math.floor(Math.log2(Math.max(width, height))) : 1,
            internal,
            width,
            height,
          );
        const filter = t.magFilter === T.LinearFilter ? gl.LINEAR : gl.NEAREST;
        gl.texParameteri(tex, gl.TEXTURE_MAG_FILTER, filter);
        gl.texParameteri(tex, gl.TEXTURE_MIN_FILTER, t.generateMipmaps ? gl.LINEAR_MIPMAP_LINEAR : filter);
        gl.texParameteri(tex, gl.TEXTURE_WRAP_S, t.wrapS === T.RepeatWrapping ? gl.REPEAT : gl.CLAMP_TO_EDGE);
        gl.texParameteri(tex, gl.TEXTURE_WRAP_T, t.wrapT === T.RepeatWrapping ? gl.REPEAT : gl.CLAMP_TO_EDGE);
        if (!w) t.addEventListener('dispose', () => drop(t));
      } else gl.bindTexture(tex, info.id);
      if (!w) {
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, t.flipY);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        if (t.isDataTexture)
          gl.texSubImage2D(tex, 0, 0, 0, image.width, image.height, layout, type, image.data);
        else gl.texSubImage2D(tex, 0, 0, 0, layout, type, image);
        if (t.generateMipmaps) gl.generateMipmap(tex);
        // Road edits regenerate the entire mask. No source pixels
        // are needed again after their upload.
        if (t.isDataTexture) image.data = null;
      }
      info.version = t.version;
      return info.id;
    }
    function drop(t) {
      if (t && textures.has(t)) {
        gl.deleteTexture(textures.get(t).id);
        textures.delete(t);
      }
    }
    let commonSamples;
    function allocate(rt) {
      const { width: w, height: h, depthTexture: depth, texture: color } = rt;
      // Colour and depth may round a request to different sample counts.
      // Keep the common choices. Disjoint lists use single-sample storage.
      let samples = Math.min(maxSamples, rt.samples || 0);
      if (samples) {
        if (!commonSamples) {
          const counts = (fmt) => gl.getInternalformatParameter(rb, fmt, gl.SAMPLES);
          const colors = counts(gl.RGBA8),
            depths = counts(gl.DEPTH_COMPONENT24);
          commonSamples =
            colors?.length && depths?.length
              ? colors.filter((n) => depths.includes(n)).sort((a, b) => a - b)
              : [];
        }
        samples = commonSamples.find((n) => n >= samples) || commonSamples[commonSamples.length - 1] || 0;
      }
      const band = (rt.band = color.sheets > 1 ? 2 * Math.ceil(w / (2 * color.sheets)) + 2 : 0);
      function resolved(layer) {
        const id = gl.createFramebuffer();
        gl.bindFramebuffer(fb, id);
        function attach(t, at) {
          const handle = texture(t, band || w, h);
          if (t.sheets) gl.framebufferTextureLayer(fb, at, handle, 0, layer);
          else gl.framebufferTexture2D(fb, at, tex, handle, 0);
        }
        attach(color, gl.COLOR_ATTACHMENT0);
        if (depth) attach(depth, gl.DEPTH_ATTACHMENT);
        return id;
      }
      // The color/depth array layers share one multisample allocation.
      // Attach each layer once so a camera pan only has to select it.
      const id = rt.resolveToCanvas ? null : resolved(0),
        pages = band && [id];
      if (band) for (let i = 1; i < color.sheets; i++) pages.push(resolved(i));
      const multisample = samples || !id || band ? gl.createFramebuffer() : null;
      if (multisample) gl.bindFramebuffer(fb, multisample);
      function storage(attachment, fmt) {
        const buffer = gl.createRenderbuffer();
        gl.bindRenderbuffer(rb, buffer);
        if (samples) gl.renderbufferStorageMultisample(rb, samples, fmt, band || w, h);
        else gl.renderbufferStorage(rb, fmt, band || w, h);
        gl.framebufferRenderbuffer(fb, attachment, rb, buffer);
        return buffer;
      }
      const colorStore = multisample ? storage(gl.COLOR_ATTACHMENT0, format(color)[0]) : null;
      const depthStore =
        rt.depthBuffer && (multisample || !depth) ? storage(gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24) : null;
      const entry = { id, multisample, depthStore, pages };
      targets.set(rt, entry);
      function dispose() {
        if (id) gl.deleteFramebuffer(id);
        if (pages) for (let i = 1; i < pages.length; i++) gl.deleteFramebuffer(pages[i]);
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
    // Resolve once at a pass boundary. Camera overlays and individual
    // villagers share the same multisampled depth until the last layer.
    function finish(rt) {
      const entry = targets.get(rt);
      if (!entry.dirty) return;
      entry.dirty = false;
      const { id, multisample } = entry;
      if (multisample) {
        // A multisample blit must have identical source and destination
        // bounds. The chosen array layer supplies the horizontal offset.
        const w = rt.band || rt.width,
          h = rt.height;
        const saveDepth = rt.depthTexture && rt.resolveDepthBuffer !== false;
        // This framebuffer is still bound for drawing. A colour-only
        // resolve no longer needs the multisample depth on a tile GPU.
        if (!saveDepth && entry.depthStore) gl.invalidateFramebuffer(fb, [gl.DEPTH_ATTACHMENT]);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, rt.origin ? entry.pages[rt.origin / (rt.band - 2)] : id);
        gl.blitFramebuffer(
          0,
          0,
          w,
          h,
          0,
          0,
          w,
          h,
          gl.COLOR_BUFFER_BIT | (saveDepth ? gl.DEPTH_BUFFER_BIT : 0),
          gl.NEAREST,
        );
        gl.invalidateFramebuffer(
          gl.READ_FRAMEBUFFER,
          saveDepth ? [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT] : [gl.COLOR_ATTACHMENT0],
        );
      }
      if (rt.texture.generateMipmaps) {
        gl.bindTexture(tex, textures.get(rt.texture).id);
        gl.generateMipmap(tex);
      }
    }
    this.getRenderTarget = () => target;
    this.setRenderTarget = (next) => {
      if (target === next) return;
      if (target) finish(target);
      target = next;
      const entry = next && (targets.get(next) || allocate(next));
      gl.bindFramebuffer(fb, entry ? entry.multisample || entry.id : null);
      if (next) next.origin = 0;
      gl.viewport(0, 0, next ? next.width : width, next ? next.height : height);
    };
    this.nextBand = (origin) => {
      if (origin === target.origin) return;
      finish(target);
      target.origin = origin;
      gl.bindFramebuffer(fb, targets.get(target).multisample);
      gl.viewport(-origin, 0, target.width, target.height);
    };
    // Leave the actual projection untouched so that an integer viewport
    // translation preserves all four sample locations, even at odd widths.
    this.clipBand = (f) => {
      if (target?.band) {
        const [right, left] = f.planes;
        const { band, width, origin } = target;
        const scale = (right.constant + left.constant) / width;
        left.constant -= origin * scale;
        right.constant -= Math.max(0, width - origin - band) * scale;
      }
      return f;
    };
    this.releaseDepth = (rt) => {
      const entry = targets.get(rt);
      if (!entry?.depthStore || entry.multisample) return;
      const prev = target && targets.get(target);
      gl.bindFramebuffer(fb, entry.id);
      gl.framebufferRenderbuffer(fb, gl.DEPTH_ATTACHMENT, rb, null);
      gl.deleteRenderbuffer(entry.depthStore);
      entry.depthStore = null;
      gl.bindFramebuffer(fb, prev ? prev.multisample || prev.id : null);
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
      if (g.pickOwner && buffers.has(g.index) && buffers.has(g.attributes.position)) {
        weldPicks(g.pickOwner);
        g.pickOwner = null;
      }
    }
    this.seal = (...scenes) => {
      for (const scene of scenes)
        scene.traverse((o) => {
          const g = o.geometry;
          if (!g) return;
          if (!g.boundingSphere) g.computeBoundingSphere();
          if (o.userData.site && g.index && g.pickOwner === undefined) {
            g.pickOwner = o;
            finishPicks(g);
          }
          for (const a of [
            ...Object.values(g.attributes),
            g.index,
            ...Object.values(o.userData.instances || {}),
          ]) {
            if (!a || a.usage === T.DynamicDrawUsage) continue;
            if (o.userData.site && (a === g.attributes.position || a === g.index)) continue;
            immutable.add(a);
            if (buffers.has(a.sheet || a)) a.array = null;
          }
        });
    };
    const scalar = new Map([
      [Float32Array, gl.FLOAT],
      [Uint16Array, gl.UNSIGNED_SHORT],
      [Int16Array, gl.SHORT],
      [Uint8Array, gl.UNSIGNED_BYTE],
      [Int8Array, gl.BYTE],
      [Uint32Array, gl.UNSIGNED_INT],
    ]);
    function upload(a, kind, count) {
      let entry = buffers.get(a);
      if (!entry) {
        const data = a.pointFrame ? packPoints(a) : a.array;
        entry = { id: gl.createBuffer(), version: a.version, type: scalar.get(data.constructor) };
        buffers.set(a, entry);
        gl.bindBuffer(kind, entry.id);
        gl.bufferData(kind, data, a.usage);
      } else {
        gl.bindBuffer(kind, entry.id);
        if (entry.version !== a.version) {
          gl.bufferSubData(kind, 0, a.array, 0, Math.min(a.count, count ?? a.count) * a.itemSize);
          entry.version = a.version;
        }
      }
      return entry;
    }
    this.stream = (a, n) => upload(a, gl.ARRAY_BUFFER, n);
    // Generic attribute values live on the context, outside the VAO.
    // Keep equal default inputs across meshes only within one pass.
    const attributes = [];
    function layout(o, g, p, m) {
      const instances = o.userData.instances;
      // The meadow reuses a different visible instance list per viewport
      // strip. Its vertex binding follows that list between frames.
      const slot = instances?.slot;
      const owner = slot?.strip ? slot : slot || o.isInstancedMesh ? o : g;
      let layoutsForMesh = layouts.get(owner);
      if (!layoutsForMesh) {
        if (g.attributes.skinIndex) {
          packRig(g);
          immutable.add(g.attributes.rig);
        }
        const { position, pigment, fiber } = g.attributes;
        if (pigment && position !== fiber) {
          if (!g.boundingSphere) g.computeBoundingSphere();
          const { center: c, radius: r } = g.boundingSphere;
          if (r > 0 && r < 4) position.pointFrame = [c.x, c.y, c.z, r / 32767];
        }
        layoutsForMesh = new Map();
        layouts.set(owner, layoutsForMesh);
        const onDispose = () => {
          g.paletteMap?.dispose();
          for (const v of layoutsForMesh.values()) gl.deleteVertexArray(v.vao);
          layouts.delete(owner);
          const sheet = g.index?.sheet;
          const element = sheet ? (--sheet.users ? null : sheet) : g.index;
          for (const a of [...Object.values(g.attributes), element, ...Object.values(instances || {})]) {
            if (!a || !buffers.has(a)) continue;
            gl.deleteBuffer(buffers.get(a).id);
            buffers.delete(a);
          }
          g.removeEventListener('dispose', onDispose);
        };
        g.addEventListener('dispose', onDispose);
      }
      let binding = layoutsForMesh.get(p);
      if (!binding) {
        const vao = gl.createVertexArray();
        const defaults = [],
          dynamic = [];
        gl.bindVertexArray(vao);
        for (const { name, loc, cols } of p.inputs) {
          const instance =
            instances?.[name] ||
            (name === 'instanceMatrix'
              ? o.instanceMatrix
              : name === 'instanceColor'
                ? o.instanceColor
                : null);
          // Light projections and fixed lists draw the source order directly.
          if (name === 'slot' && !instance?.version) continue;
          const a = instance || g.attributes[name];
          if (!a) {
            const v = (name === 'sheetStart' && [
              instances?.slot?.sheetStart || 0,
              instances?.slot?.version,
            ]) ||
              (name === 'pointFrame' && g.attributes.position.pointFrame) ||
              m.defaultAttributeValues?.[name] || [0, 0, 0, 1];
            defaults.push([loc, v[0], v[1] || 0, v[2] || 0, v[3] ?? 1]);
            continue;
          }
          if ((name === 'rig' || name === 'pigment') && !g.paletteMap) g.paletteMap = swatches(g.attributes);
          const b = upload(a, gl.ARRAY_BUFFER);
          if (immutable.has(a)) a.array = null;
          if (a.usage === T.DynamicDrawUsage) dynamic.push(a);
          const n = a.itemSize / cols;
          for (let i = 0; i < cols; i++) {
            gl.enableVertexAttribArray(loc + i);
            gl.vertexAttribPointer(loc + i, n, b.type, a.normalized, cols === 1 ? 0 : 64, i * 16);
            if (instance) gl.vertexAttribDivisor(loc + i, 1);
          }
        }
        const sheet = g.index?.sheet;
        const index = g.index && upload(sheet || g.index, gl.ELEMENT_ARRAY_BUFFER);
        if (sheet) sheet.array = null;
        if (index && immutable.has(g.index)) g.index.array = null;
        finishPicks(g);
        binding = { vao, defaults, dynamic, index };
        layoutsForMesh.set(p, binding);
        // Lighting maps only need these bindings during construction.
        if (m.transient)
          m.addEventListener('dispose', () => {
            gl.deleteVertexArray(vao);
            layoutsForMesh.delete(p);
          });
      } else {
        gl.bindVertexArray(binding.vao);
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
    const programs = new Map(),
      variants = new WeakMap();
    function compile(m, mode) {
      let modes = variants.get(m);
      if (!modes) {
        modes = [];
        variants.set(m, modes);
      }
      if (!modes[mode]) {
        const [vs, fs] = sources(m, mode),
          key = vs + '\n' + fs;
        if (!programs.has(key)) programs.set(key, link(gl, vs, fs));
        modes[mode] = programs.get(key);
      }
      return modes[mode];
    }
    function variant(o) {
      return (
        (o.isSkinnedMesh ? 1 : o.userData.instances ? 3 : o.isInstancedMesh ? 2 : 0) +
        (o.geometry.attributes.pigment ? 4 : 0)
      );
    }
    this.warm = (root) => {
      root.traverse((o) => {
        if (o.isMesh) compile(o.material, variant(o));
      });
      gl.flush();
    };
    this.warmPaint = (m) => {
      compile(m, 4);
      compile(m, 5);
      gl.flush();
    };
    const units = [];
    let selected;
    function uniform(entry, v) {
      const { loc, type, size, unit } = entry;
      // Program uniforms survive a shader switch. Cache the components,
      // since most of the scene's vector objects are mutated in place.
      switch (type) {
        case gl.FLOAT:
          if (size > 1) gl.uniform1fv(loc, v);
          else if (entry.x !== v) gl.uniform1f(loc, (entry.x = v));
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
          gl.uniformMatrix3fv(loc, false, v.elements || v);
          break;
        case gl.FLOAT_MAT4:
          if (v.elements) {
            if (entry.matrix?.equals(v)) break;
            (entry.matrix ??= new T.Matrix4()).copy(v);
          } else entry.matrix = null;
          gl.uniformMatrix4fv(loc, false, v.elements || v);
          break;
        case gl.SAMPLER_2D_ARRAY:
        case gl.SAMPLER_2D:
          if (units[unit] !== v) {
            if (unit !== selected) gl.activeTexture(gl.TEXTURE0 + (selected = unit));
            texture(v);
            units[unit] = v;
          }
          break;
        default:
          throw Error('Unsupported shader uniform ' + type);
      }
    }
    const renderer = this,
      initial = {};
    let lastShader, lastMaterial, face;
    function state(m) {
      const old = lastMaterial,
        custom = m.blending === T.CustomBlending;
      if (custom || old.transparent !== m.transparent || old.blending !== m.blending) {
        if (m.transparent || custom) {
          gl.enable(gl.BLEND);
          if (custom && m.blendEquation === T.MaxEquation) {
            gl.blendEquation(gl.MAX);
            gl.blendFunc(gl.ONE, gl.ONE);
          } else {
            gl.blendEquation(gl.FUNC_ADD);
            if (custom) gl.blendColor(0, 0, 0, m.blendAlpha);
            gl.blendFuncSeparate(
              gl.SRC_ALPHA,
              m.blending === T.AdditiveBlending ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA,
              custom ? gl.CONSTANT_ALPHA : gl.ONE,
              m.blending === T.AdditiveBlending ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA,
            );
          }
        } else gl.disable(gl.BLEND);
      }
      if (old.depthTest !== m.depthTest) {
        if (m.depthTest) gl.enable(gl.DEPTH_TEST);
        else gl.disable(gl.DEPTH_TEST);
      }
      if (old.depthFunc !== m.depthFunc)
        gl.depthFunc(
          m.depthFunc === T.AlwaysDepth ? gl.ALWAYS : m.depthFunc === T.EqualDepth ? gl.EQUAL : gl.LEQUAL,
        );
      if (old.depthWrite !== m.depthWrite) gl.depthMask(m.depthWrite);
      if (old.colorWrite !== m.colorWrite)
        gl.colorMask(m.colorWrite, m.colorWrite, m.colorWrite, m.colorWrite);
      if (old.polygonOffset !== m.polygonOffset) {
        if (m.polygonOffset) gl.enable(gl.POLYGON_OFFSET_FILL);
        else gl.disable(gl.POLYGON_OFFSET_FILL);
      }
      if (
        m.polygonOffset &&
        (old.polygonOffset !== m.polygonOffset ||
          old.polygonOffsetFactor !== m.polygonOffsetFactor ||
          old.polygonOffsetUnits !== m.polygonOffsetUnits)
      )
        gl.polygonOffset(m.polygonOffsetFactor, m.polygonOffsetUnits);
      if (old.side !== m.side) {
        if (m.side === T.DoubleSide) gl.disable(gl.CULL_FACE);
        else gl.enable(gl.CULL_FACE);
      }
    }
    const view = new T.Matrix4(),
      frustum = new T.Frustum(),
      center = new T.Vector3();
    // Stones and plants are measured before batching, in parent space.
    // Keep small gaps in place to avoid many tiny draws on the driver.
    function drawPieces(o, a, type, start) {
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
        gl.drawElementsInstanced(gl.TRIANGLES, n, type, begin * (type === gl.UNSIGNED_INT ? 4 : 2), 1);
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
    const opaque = [],
      translucent = [];
    function draw(o, scene, camera, baseOnly) {
      const g = o.geometry,
        m = scene.overrideMaterial || o.material;
      o.onBeforeRender(renderer, scene, camera, g, m, null);
      if (g.drawRange.count === 0 && g.userData.slabs) return;
      const p = compile(m, variant(o));
      if (!p.inputs) reflect(gl, p);
      if (p !== lastShader || lastMaterial !== m) {
        if (p !== lastShader) {
          gl.useProgram(p.program);
          if (!p.ready) {
            for (const x of [...p.uniforms, ...p.perDraw]) if (x.unit >= 0) gl.uniform1i(x.loc, x.unit);
            p.ready = true;
          }
          for (let i = 0; i < p.camera.length; i++) {
            const x = p.camera[i];
            uniform(
              x,
              x.name === 'viewMatrix'
                ? camera.matrixWorldInverse
                : x.name === 'cameraPosition'
                  ? camera.position
                  : camera.projectionMatrix,
            );
          }
          lastShader = p;
        }
        if (lastMaterial !== m) state(m);
        for (let i = 0; i < p.uniforms.length; i++) {
          const x = p.uniforms[i];
          uniform(x, m.uniforms[x.name].value);
        }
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
      for (let i = 0; i < p.perDraw.length; i++) {
        const x = p.perDraw[i],
          a = x.loc;
        switch (x.name) {
          case 'modelMatrix':
            uniform(x, m.deferred?.get(o) || o.matrixWorld);
            break;
          case 'modelViewMatrix':
            uniform(x, modelView.multiplyMatrices(camera.matrixWorldInverse, o.matrixWorld));
            break;
          case 'normalMatrix':
            uniform(
              x,
              normal.getNormalMatrix(modelView.multiplyMatrices(camera.matrixWorldInverse, o.matrixWorld)),
            );
            break;
          case 'bones':
            uniform(x, o.skeleton.boneMatrices);
            break;
          case 'paletteMap':
            uniform(x, g.paletteMap);
            break;
          case 'skySlot':
            uniform(x, g.userData.skySlot || 0);
            break;
          case 'expression':
            uniform(x, m.uniforms.expression.value);
            break;
          case 'brush':
            gl.uniform4f(a, m.color.r, m.color.g, m.color.b, m.opacity);
            break;
          default:
            uniform(x, o[x.name]);
        }
      }
      let { start, count } = g.drawRange;
      if (baseOnly != null && o.userData.liveStart) {
        if (baseOnly) count = o.userData.liveStart;
        else start = o.userData.liveStart;
      }
      const total = (g.index || g.attributes.position).count;
      const n = Math.min(total - start, count),
        copies = o.userData.instances || o.isInstancedMesh ? o.count : 1;
      if (m.points) gl.drawArrays(gl.POINTS, 0, g.attributes.position.count);
      else if (index) {
        const pieces = g.userData.pieces;
        // The shorter far range of a plot has its own unmodified indices.
        if (pieces && target?.band && camera.isOrthographicCamera && start + n === pieces[pieces.length - 1])
          return drawPieces(o, pieces, index.type, start);
        let size = n;
        if (g.index.shift) {
          // The first actor's ranges are contiguous, as are the lower
          // detail levels and shadow draws for every other actor.
          const head = Math.min(size, Math.max(0, g.index.sheet.prefix - start));
          if (head) {
            gl.drawElementsInstanced(gl.TRIANGLES, head, index.type, start * 2, copies);
            render.calls++;
            size -= head;
          }
          start += head + g.index.shift;
        }
        if (size)
          gl.drawElementsInstanced(
            gl.TRIANGLES,
            size,
            index.type,
            start * (index.type === gl.UNSIGNED_INT ? 4 : 2),
            copies,
          );
      } else gl.drawArraysInstanced(gl.TRIANGLES, start, n, copies);
      render.calls++;
      if (!m.points) render.triangles += (n * copies) / 3;
    }
    // An actor's full movement sphere is much wider than their current
    // pose. Cull only if every bone sphere lies outside the same plane.
    function inBand(o, clip) {
      const [right, left] = clip.planes,
        n = left.normal;
      let a = false,
        b = false;
      for (let i = 0; i < o.reach.length; i++) {
        const m = o.skeleton.bones[i].matrixWorld.elements;
        const c = m[12] * n.x + m[13] * n.y + m[14] * n.z;
        const x = m[0] * n.x + m[1] * n.y + m[2] * n.z;
        const y = m[4] * n.x + m[5] * n.y + m[6] * n.z;
        const z = m[8] * n.x + m[9] * n.y + m[10] * n.z;
        const r = o.reach[i] * Math.sqrt(x * x + y * y + z * z);
        a ||= c + r >= -left.constant;
        b ||= c - r <= right.constant;
        if (a && b) return true;
      }
      return false;
    }
    const order = (a, b) => a.renderOrder - b.renderOrder || a.material.id - b.material.id || a.id - b.id;
    const backToFront = (a, b) => a.renderOrder - b.renderOrder || b._depth - a._depth || a.id - b.id;
    // Terrain remains opaque, in the same material and draw order.
    // Visibility and detail can change independently on every band.
    this.orderTerrain = (scene) => {
      const sorted = [];
      scene.traverse((o) => {
        if (o.isMesh) sorted.push(o);
      });
      if (!sorted.some((o) => o.material.transparent)) scene.terrain = sorted.sort(order);
    };
    this.render = (scene, camera, casters, clip, baseOnly) => {
      if (target) targets.get(target).dirty = true;
      if (this.info.autoReset) this.info.reset();
      if (!casters) {
        if (scene.matrixWorldAutoUpdate) scene.updateMatrixWorld();
        if (!camera.parent) camera.updateMatrixWorld();
        view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        clip ??= this.clipBand(frustum.setFromProjectionMatrix(view));
      }
      if (this.autoClear || scene.background) {
        if (scene.background) this.clear(scene.background, 1);
        else this.clear();
      }
      lastShader = face = null;
      selected = -1;
      lastMaterial = initial;
      attributes.fill(null);
      units.fill(undefined);
      if (casters) {
        for (const o of casters) draw(o, scene, camera);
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
      let solid = 0,
        clear = 0;
      function visit(o) {
        if (!o.isMesh || !o.layers.test(camera.layers) || !o.material.visible) return;
        // Split assemblies contribute to both passes. Picking, portraits
        // and shadow maps always use the complete geometry.
        if (baseOnly != null && !o.userData.liveStart && baseOnly !== !!o.userData.fixed) return;
        if (o.frustumCulled && !clip.intersectsObject(o)) return;
        if (target?.band && o.reach && !inBand(o, clip)) return;
        if (o.material.transparent) {
          const g = o.geometry;
          if (!g.boundingSphere) g.computeBoundingSphere();
          o._depth = center.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld).applyMatrix4(view).z;
          translucent[clear++] = o;
        } else opaque[solid++] = o;
      }
      visibleMeshes(scene, visit);
      opaque.length = solid;
      translucent.length = clear;
      if (solid > 1) opaque.sort(order);
      if (clear > 1) translucent.sort(backToFront);
      // Bound geometry queued by each full-map lighting pass. Keep the
      // same target, draw order, MAX blend and final mip generation.
      if (scene.overrideMaterial?.transient) {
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
        lastMaterial = initial;
      } else for (let i = 0; i < solid; i++) draw(opaque[i], scene, camera, baseOnly);
      for (let i = 0; i < clear; i++) draw(translucent[i], scene, camera);
    };
  }
}
