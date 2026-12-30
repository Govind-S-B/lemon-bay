// node pack.mjs [source-dir] [new-output-dir] [--plain] [--fast] [--mangle] [--tuples] [--profiles | --mixed-profiles] [--shader-pool] [--separate-licenses] [--webgl-enums]
import {
  globSync,
  realpathSync,
  existsSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  readdirSync,
} from 'node:fs';
import { dirname, resolve, relative, join, sep } from 'node:path';
import { brotliCompressSync, constants as z } from 'node:zlib';
import { parse, tokenizer } from 'acorn';
import { build } from 'esbuild';
import { minify } from 'terser';

const args = process.argv.slice(2);
const plain = args.includes('--plain'),
  fast = args.includes('--fast');
const [src = '.', dst = 'dist'] = args.filter((a) => !a.startsWith('--'));
const root = realpathSync(src),
  dir = resolve(dst);
if (existsSync(dir)) throw Error('Choose a new output directory. Already exists: ' + dir);
const posix = (p) => p.split(sep).join('/');
const read = (p) => readFileSync(join(root, p));
const pages = ['index.html', 'atelier/index.html', 'atelier/wardrobe.html'];
const home = read(pages[0]).toString();
const map = home.match(/<script type="importmap">([\s\S]*?)<\/script>/);
const alias = map ? JSON.parse(map[1]).imports : {};

// Edit only standalone GLSL template spans. Non-GLSL spans and JavaScript
// string literals always retain their text, even inside a larger shader.
const words = /\b[A-Za-z_]\w*\b/g;
const shaderSpan = (s) =>
  /\b(?:[biu]?vec[234]|mat[234]|float|int|bool|void|gl_Position|gl_FragColor)\b/.test(s) &&
  /[;()]/.test(s) &&
  !/\\|\/\*/.test(s);
const tokens = (s) => tokenizer(s, { ecmaVersion: 'latest', sourceType: 'module' });
const strip = (s) => s.replace(/\/\/(?!\s*deform\b).*/g, '');
const names = new Map();
if (args.includes('--mangle')) {
  // Protect declarations visible at the shader interfaces, preprocessor
  // tokens, component selectors, built-ins and all untouched snippets.
  const fixed = ['main distance noise gl_Position gl_FragColor'];
  const blocks = [];
  for (const file of globSync(['game/**/*.js', 'scenery/**/*.js', 'atelier/meadow/**/*.js', 'engine.js'], {
    cwd: root,
  }).sort()) {
    const code = read(file).toString();
    for (const token of tokens(code)) {
      const kind = token.type.label;
      if (kind !== 'template' && kind !== 'string') continue;
      const s = token.value || '';
      if (
        kind === 'template' &&
        file !== 'engine.js' &&
        shaderSpan(code.slice(token.start, token.end))
      )
        blocks.push(strip(s));
      else fixed.push(s);
    }
  }
  const source = blocks.join('\n');
  for (const m of source.matchAll(/#.*|\b(?:uniform|varying|attribute|in|out)\s+[^;]*;|\.\w+/g))
    fixed.push(m[0]);
  const avoid = new Set(fixed.join(' ').match(words));
  const used = new Set(source.match(words));
  const declarations = new Set();
  for (const [, word] of source.matchAll(
    /\b(?:[ibu]?vec[234]|mat[234]|float|uint|bool|int|void)\s+([a-zA-Z_]\w{2,})\b/g,
  ))
    if (!avoid.has(word)) declarations.add(word);
  let i = 0;
  // Uppercase pairs are never GLSL keywords or reserved gl_ symbols.
  for (const word of declarations) {
    let next;
    do {
      if (i >= 676) throw Error('Shader symbol table exhausted');
      next = String.fromCharCode(65 + ((i / 26) | 0), 65 + (i++ % 26));
    } while (used.has(next) || avoid.has(next));
    names.set(word, next);
  }
}

// In this source family, placement, profile and coordinate tuples are
// ordinary arrays. Read their slots directly, avoiding iterator setup in
// the mesh builders. Leave assignments and variable-length tuples alone.
function tuples(path, source) {
  const file = posix(relative(root, path));
  if (!args.includes('--tuples') || !/^(?:game\/(?:actors|objects)\/|scenery\/)/.test(file))
    return source;
  const changes = [];
  function walk(n) {
    if (!n || typeof n !== 'object') return;
    if (n.type === 'AssignmentExpression') return walk(n.right);
    if (n.type === 'ArrayPattern' && n.elements.every((el) => el?.type === 'Identifier')) {
      const props = n.elements.map((el, i) => i + ':' + el.name);
      changes.push([n.start, n.end, '{' + props.join(',') + '}']);
      return;
    }
    // Symmetric sides and end caps always use the same small integer ranges.
    if (
      n.type === 'ForOfStatement' && !n.await && n.left.kind === 'const' &&
      n.left.declarations[0].id.type === 'Identifier' && n.right.type === 'ArrayExpression'
    ) {
      const id = n.left.declarations[0].id.name;
      const list = source.slice(n.right.start, n.right.end).replace(/\s+/g, '');
      const step = {
        '[-1,1]': `-1;${id}<2;${id}+=2`,
        '[-1,0,1]': `-1;${id}<2;${id}++`,
        '[0,1]': `0;${id}<2;${id}++`,
        '[1,-1]': `1;${id}>-2;${id}-=2`,
      }[list];
      if (step) changes.push([n.start, n.body.start, `for(let ${id}=${step})`]);
    }
    for (const v of Object.values(n)) walk(v);
  }
  walk(parse(source, { ecmaVersion: 'latest', sourceType: 'module' }));
  let out = '', end = 0;
  for (const [start, next, text] of changes.sort((a, b) => a[0] - b[0])) {
    out += source.slice(end, start) + text;
    end = next;
  }
  return out + source.slice(end);
}

// These WebGL 2 constants have fixed values independent of the GPU.
// Only replace direct reads on the renderer's gl binding. The parser
// excludes shader text, comments, object keys and other identifiers.
const glEnums = {"ACTIVE_ATTRIBUTES":35721,"ACTIVE_UNIFORMS":35718,"ALWAYS":519,"ARRAY_BUFFER":34962,"BLEND":3042,"BOOL":35670,"BYTE":5120,"CCW":2305,"CLAMP_TO_EDGE":33071,"COLOR_ATTACHMENT0":36064,"COLOR_BUFFER_BIT":16384,"CONSTANT_ALPHA":32771,"CULL_FACE":2884,"CW":2304,"DEPTH_ATTACHMENT":36096,"DEPTH_BUFFER_BIT":256,"DEPTH_COMPONENT":6402,"DEPTH_COMPONENT24":33190,"DEPTH_TEST":2929,"DRAW_FRAMEBUFFER":36009,"ELEMENT_ARRAY_BUFFER":34963,"EQUAL":514,"FLOAT":5126,"FLOAT_MAT3":35675,"FLOAT_MAT4":35676,"FLOAT_VEC2":35664,"FLOAT_VEC3":35665,"FLOAT_VEC4":35666,"FRAGMENT_SHADER":35632,"FRAMEBUFFER":36160,"FUNC_ADD":32774,"INT":5124,"INT_SAMPLER_2D":36298,"LEQUAL":515,"LINEAR":9729,"LINEAR_MIPMAP_LINEAR":9987,"LINK_STATUS":35714,"MAX":32776,"MAX_RENDERBUFFER_SIZE":34024,"MAX_SAMPLES":36183,"MAX_TEXTURE_SIZE":3379,"NEAREST":9728,"ONE":1,"ONE_MINUS_SRC_ALPHA":771,"POINTS":0,"POLYGON_OFFSET_FILL":32823,"R8":33321,"READ_FRAMEBUFFER":36008,"RED":6403,"RENDERBUFFER":36161,"REPEAT":10497,"RG":33319,"RG8":33323,"RGBA":6408,"RGBA32F":34836,"RGBA32I":36226,"RGBA8":32856,"RGBA_INTEGER":36249,"SAMPLER_2D":35678,"SAMPLER_2D_ARRAY":36289,"SAMPLES":32937,"SHORT":5122,"SRC_ALPHA":770,"TEXTURE0":33984,"TEXTURE_2D":3553,"TEXTURE_2D_ARRAY":35866,"TEXTURE_MAG_FILTER":10240,"TEXTURE_MIN_FILTER":10241,"TEXTURE_WRAP_S":10242,"TEXTURE_WRAP_T":10243,"TRIANGLES":4,"UNPACK_ALIGNMENT":3317,"UNSIGNED_BYTE":5121,"UNSIGNED_INT":5125,"UNSIGNED_SHORT":5123,"VERTEX_SHADER":35633,"SCISSOR_TEST":3089,"STREAM_DRAW":35040,"TRIANGLE_STRIP":5};
function enumReads(source) {
  if (!args.includes('--webgl-enums')) return source;
  const reads = [];
  function visit(node) {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'MemberExpression' && !node.computed && !node.optional &&
        node.object.type === 'Identifier' && node.object.name === 'gl' &&
        Object.hasOwn(glEnums, node.property.name)) {
      reads.push(node);
      return;
    }
    for (const child of Object.values(node)) visit(child);
  }
  visit(parse(source, { ecmaVersion: 'latest', sourceType: 'module' }));
  let out = '', end = 0;
  for (const node of reads.sort((a, b) => a.start - b.start)) {
    out += source.slice(end, node.start) + glEnums[node.property.name];
    end = node.end;
  }
  return out + source.slice(end);
}

function shaders(path) {
  const input = readFileSync(path, 'utf8');
  const file = posix(relative(root, path));
  const source = tuples(path, file === 'scenery/render.js' || file === 'scenery/raster.js' ? enumReads(input) : input);
  const panel = args.includes('--mangle') && posix(relative(root, path)) === 'game/panels.js';
  let out = '',
    end = 0;
  for (const t of tokens(source)) {
    if (t.type.label !== 'template') continue;
    const span = source.slice(t.start, t.end);
    // Only indentation between panel elements. Keep labels and interpolations untouched.
    if (panel) {
      out += source.slice(end, t.start) + span.replace(/(^|>)\n[ \t]+(?=<|$)/g, '$1');
      end = t.end;
      continue;
    }
    if (!shaderSpan(span)) continue;
    out +=
      source.slice(end, t.start) +
      strip(span)
        .replace(words, (word) => names.get(word) || word)
        .replace(/[ \t]*\n[ \t]*/g, '\n')
        .replace(/\n+/g, '\n')
        .replace(/^[^#\n].*$/gm, (line) => line.replace(/[ \t]*([(){};,])[ \t]*/g, '$1'));
    end = t.end;
  }
  return { contents: out + source.slice(end) };
}

// Short aliases for heavily used standard math functions. Avoid new names
// present anywhere in the emitted module (including nested scopes).
function mathAliases(code) {
  const seen = new Set(),
    hits = new Map(),
    spans = [];
  const allow = new Set(
    'sin cos tan hypot abs min max atan2 floor ceil round sqrt PI pow acos asin exp imul sign fround SQRT1_2'.split(
      ' ',
    ),
  );
  let prev, dot, before;
  for (const t of tokens(code)) {
    if (t.type.label === 'name') seen.add(t.value);
    if (prev?.type.label === 'name' && prev.value === 'Math') {
      // A local binding, assignment or property called Math invalidates
      // the assumption that all logged calls refer to the built-in.
      if (
        before?.type.label === '.' ||
        before?.type.label === '?.' ||
        dot.type.label !== '.' ||
        t.type.label !== 'name'
      )
        return code;
      if (allow.has(t.value)) {
        spans.push({ key: t.value, start: prev.start, end: t.end });
        hits.set(t.value, (hits.get(t.value) || 0) + 1);
      }
    }
    before = prev;
    prev = dot;
    dot = t;
  }
  const bindings = new Map();
  let i = 0;
  for (const [key, count] of [...hits].sort((a, b) => b[1] - a[1])) {
    if (count < 8) continue;
    let id;
    do {
      if (i >= 676) return code;
      id = String.fromCharCode(97 + Math.floor(i / 26), 65 + (i++ % 26));
    } while (seen.has(id));
    bindings.set(key, id);
  }
  if (!bindings.size) return code;
  let text = 'const ' + [...bindings].map(([key, id]) => id + '=Math.' + key).join(',') + ';',
    end = 0;
  for (const t of spans)
    if (bindings.has(t.key)) {
      text += code.slice(end, t.start) + bindings.get(t.key);
      end = t.end;
    }
  return text + code.slice(end);
}

// Geometry profiles are rows of signed thousandths or integer measurements.
// Split the two base-92 digits into separate strings so Brotli can compress
// the repeated leading digits without the more variable low digits in between.
// ASCII 32 and 33 mark row and profile ends. Digits occupy 35 through 126.
function profileReader(high, low) {
  const heads = high.split('!');
  const tails = low.split('!');
  return (index) => {
    const tail = tails[index];
    let at = 0;
    return heads[index].split(' ').map((row) => {
      const values = [];
      for (let j = 0; j < row.length; j++) {
        const n = (row.charCodeAt(j) - 35) * 92 + tail.charCodeAt(at++) - 35;
        values.push(n < 6470 ? (n - 1860) / 1000 : n - 7000);
      }
      return values;
    });
  };
}

// A quote in the high digit stream means to take the next JavaScript
// argument. Both literal and dynamic values keep their original positions.
function mixedProfileReader(high, low) {
  const heads = high.split('!');
  const tails = low.split('!');
  return (index, ...inputs) => {
    let at = 0, slot = 0;
    const tail = tails[index];
    return heads[index].split(' ').map((row) => {
      const values = [];
      for (let j = 0; j < row.length; j++) {
        const c = row.charCodeAt(j);
        if (c === 34) values.push(inputs[slot++]);
        else {
          const n = (c - 35) * 92 + tail.charCodeAt(at++) - 35;
          values.push(n < 6470 ? (n - 1860) / 1000 : n - 7000);
        }
      }
      return values;
    });
  };
}

async function profiles(code, mixed = false) {
  const changes = [];
  const ast = parse(code, { ecmaVersion: 'latest', sourceType: 'module' });
  const used = new Set();
  function number(node) {
    const neg = node?.type === 'UnaryExpression' && node.operator === '-';
    const arg = neg ? node.argument : node;
    if (arg?.type !== 'Literal' || typeof arg.value !== 'number') return;
    return neg ? -arg.value : arg.value;
  }
  function digit(node) {
    const v = number(node);
    if (v === undefined || Object.is(v, -0)) return;
    if (Number.isInteger(v) && v >= -530 && v < 1464) return v + 7000;
    const mm = Math.round(v * 1000);
    if (mm >= -1860 && mm < 4610 && Object.is(v, mm / 1000)) return mm + 1860;
  }
  function visit(node, parent, callee = false) {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'Identifier') used.add(node.name);
    if (node.type === 'ArrayExpression' && node.elements.length >= 2 &&
        !(parent?.type === 'NewExpression' && parent.callee === node) &&
        !(mixed && callee) &&
        node.elements.every((e) => e?.type === 'ArrayExpression' && e.elements.length >= 2 &&
          e.elements.every((v) => v && v.type !== 'SpreadElement'))) {
      const inputs = [];
      const rows = node.elements.map((e) => e.elements.map((v) => {
        const n = digit(v);
        if (n === undefined) inputs.push(v);
        return n;
      }));
      if (!inputs.length || (mixed && inputs.length <= 256)) {
        const heads = rows.map((r) => r.map((n) =>
          n === undefined ? '"' : String.fromCharCode(35 + Math.floor(n / 92)),
        ).join('')).join(' ');
        const tails = rows.flat().filter((n) => n !== undefined)
          .map((n) => String.fromCharCode(35 + (n % 92))).join('');
        const args = inputs.map((v) => {
          const s = code.slice(v.start, v.end);
          return ',' + (v.type === 'SequenceExpression' ? '(' + s + ')' : s);
        }).join('');
        // Keep rows driven mostly by live parameters in the original
        // builders. Some of these run once for every vertex.
        if (tails.length > 2 * inputs.length &&
            heads.length + tails.length + args.length + 10 < node.end - node.start) {
          changes.push({ node, heads, tails, args, inputs });
          return;
        }
      }
    }
    for (const child of Object.values(node)) {
      if (Array.isArray(child)) child.forEach((n) => visit(n, node, callee));
      else visit(child, node, callee || (node.type === 'NewExpression' && node.callee === child));
    }
  }
  visit(ast);
  if (changes.length < 8) return code;
  let id = '$$';
  while (used.has(id) || (mixed && code.includes(id))) id += '$';
  // Nearby equal-width rows help the compressor. Their call sites keep
  // source order, including all expressions passed as inputs.
  if (mixed) changes.sort((a, b) =>
    a.node.elements[0].elements.length - b.node.elements[0].elements.length);
  const streams = [
    changes.map((v) => v.heads).join('!'),
    changes.map((v) => v.tails).join('!'),
  ];
  const factory = mixed ? mixedProfileReader : profileReader;
  const read = factory(...streams);
  const init = 'const ' + id + '=(' + factory + ')(' + streams.map((s) => JSON.stringify(s)).join(',') + ');';
  let result = (await minify(init, { ecma: 2022, toplevel: false })).code;
  for (const [i, change] of changes.entries()) {
    change.index = i;
    const decoded = read(i, ...change.inputs);
    const rows = change.node.elements;
    if (
      rows.length !== decoded.length ||
      rows.some(({ elements }, j) =>
        elements.length !== decoded[j].length ||
        elements.some((node, k) => !Object.is(
          digit(node) === undefined ? node : number(node), decoded[j][k],
        ))
      )
    ) throw Error('Profile round-trip mismatch');
  }
  let end = 0;
  for (const { node, index, args } of changes.sort((a, b) => a.node.start - b.node.start)) {
    const space = /[\w$]/.test(code[node.start - 1]) ? ' ' : '';
    result += code.slice(end, node.start) + space + id + '(' + index + args + ')';
    end = node.end;
  }
  return result + code.slice(end);
}

// Recover exact shader strings once, before any renderer setup. The escape
// marker quotes original punctuation so shader conditionals and macros stay
// byte-for-byte unchanged. The encoder below shares this decoder in its check.
function shaderReader(text, keys, entries) {
  const words = entries.split('~');
  return text.replace(/@.|[$^'`%!|:?#]/g, (c) =>
    c[1] || words[keys.indexOf(c)]).split('~');
}

async function shaderPool(code) {
  if (!code.includes('smoothstep(')) return code;
  const keys = "$^'`%!|:?#";
  const words = [
    ';\nfloat ', ';\nvec3 ', ';\nvec2 ', ';\n', 'smoothstep(',
    'vec3(', 'vec2(', 'vec4(', 'uniform ', 'varying ',
  ];
  const edits = [], strings = [], used = new Set();
  const fields = new Set(['value', 'init', 'consequent', 'alternate', 'left', 'right', 'arguments']);
  function visit(node, field) {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'Identifier') used.add(node.name);
    const v = node.value;
    if (node.type === 'Literal' && fields.has(field) && typeof v === 'string' &&
        v.length >= 100 && v.includes('\n') && !/[~\x80-\uffff]/.test(v) && shaderSpan(v)) {
      let index = strings.indexOf(v);
      if (index < 0) index = strings.push(v) - 1;
      edits.push({ start: node.start, end: node.end, index });
    }
    for (const key of Object.keys(node)) {
      const child = node[key];
      if (Array.isArray(child)) child.forEach((v) => visit(v, key));
      else if (child && typeof child === 'object') visit(child, key);
    }
  }
  visit(parse(code, { ecmaVersion: 'latest', sourceType: 'module' }));
  if (strings.length < 8) return code;
  let id = '$G';
  while (used.has(id)) id += 'G';
  let text = strings.join('~').replace(/[@$^'`%!|:?#]/g, '@$&');
  words.forEach((word, i) => { text = text.split(word).join(keys[i]); });
  const data = [text, keys, words.join('~')];
  const check = shaderReader(...data);
  if (strings.length !== check.length || strings.some((v, i) => v !== check[i]))
    throw Error('Shader pool round-trip mismatch');
  const init = 'const ' + id + '=(' + shaderReader + ')(' + data.map((v) => JSON.stringify(v)).join(',') + ');';
  let result = (await minify(init, { ecma: 2022, toplevel: false })).code;
  let end = 0;
  for (const { start, end: next, index } of edits.sort((a, b) => a.start - b.start)) {
    result += code.slice(end, start) + (/[\w$]/.test(code[start - 1]) ? ' ' : '') + id + '[' + index + ']';
    end = next;
  }
  return result + code.slice(end);
}

// Keep generated names in the large renderer on a smaller alphabet.
// Terser still manages scope collisions and reserved identifiers.
function lowerName(index) {
  const letters = 'tenroailshfucpdvmxgywbzkqj';
  let name = '';
  do {
    name += letters[index % letters.length];
    index = Math.floor(index / letters.length) - 1;
  } while (index >= 0);
  return name;
}

const { outputFiles, metafile } = await build({
  absWorkingDir: root,
  outdir: dir,
  outbase: root,
  alias,
  entryPoints: [
    'main.js',
    'atelier/gallery.js',
    'atelier/wardrobe.js',
    'styles.css',
    'atelier/gallery.css',
    'atelier/wardrobe.css',
  ],
  // Only shorten explicitly reviewed renderer and game members. A single
  // build keeps references consistent across chunks. Browser APIs, shader
  // bindings and persisted company fields retain their names.
  mangleProps: args.includes('--mangle')
    ? new RegExp(
        '^(?:' +
          readFileSync(new URL('three-properties.txt', import.meta.url), 'utf8')
            .trim()
            .split(/\s+/)
            .join('|') +
          ')$',
      )
    : undefined,
  bundle: true,
  minify: true,
  splitting: true,
  format: 'esm',
  target: 'es2022',
  logOverride: { 'import-is-undefined': 'error' },
  write: false,
  metafile: true,
  charset: 'utf8',
  legalComments: 'inline',
  plugins: [
    {
      name: 'village',
      setup(ctx) {
        // The game and gallery need the renderer and scenery. Mark those
        // imports as shared with the lazy mix too, so esbuild can place all
        // common code in one chunk, leaving alternate models out of main.
        if (args.includes('--webgl-enums')) {
          ctx.onLoad({ filter: /[/\\]engine\.js$/ }, ({ path }) => ({
            contents: enumReads(readFileSync(path, 'utf8')),
          }));
        }
        const shared = ['scenery/render.js', 'scenery/index.js', 'engine.js']
          .filter((file) => existsSync(join(root, file)))
          .map((file) => "import '../" + file + "';")
          .join('');
        ctx.onLoad({ filter: /[/\\]atelier[/\\]sets\.js$/ }, ({ path }) => ({
          contents: readFileSync(path, 'utf8') + '\n' + shared,
        }));

        ctx.onResolve({ filter: /.*/ }, (arg) =>
          arg.kind === 'url-token' ? { path: arg.path, external: true } : null,
        );
        ctx.onLoad({ filter: /[/\\](game|scenery|meadow)[/\\].*\.js$/ }, ({ path }) => shaders(path));
      },
    },
  ],
});

const outputs = new Map(
  Object.entries(metafile.outputs).map(([file, data]) => [
    posix(relative(dir, resolve(root, file))),
    data,
  ]),
);
// Only this game's private UI variables occur in styles.css. The gallery's
// runtime CSS properties and all DOM selectors keep their original names.
function hudStyle(code) {
  const vars = [...new Set(code.match(/--[a-z-]+/g))];
  if (vars.length > 26 || vars.some((v) => v.length < 4)) return code;
  const names = new Map(vars.map((key, i) => [key, '--' + String.fromCharCode(97 + i)]));
  return code.replace(/--[a-z-]+/g, (key) => names.get(key));
}

function emblem(file, data) {
  if (!/^game\/(mint|crest)\.svg$/.test(file)) return data;
  const names = { metal: 'a', bay: 'b', peel: 'c', leaf: 'a', press: 'b', star: 'c' };
  return Buffer.from(data.toString().trim().replace(/>\s+</g, '><')
    .replace(/<\/?defs>/g, '')
    .replace(/([#"])(metal|bay|peel|leaf|press|star)(["\)])/g, (_, l, id, r) => l + names[id] + r));
}

const files = new Map();
function asset(owner, url) {
  if (/^(?:data:|#)/.test(url)) return;
  const file = posix(relative(root, resolve(root, dirname(owner), url.split(/[?#]/)[0])));
  if (/^(?:\.\.\/|\/|\w+:)/.test(file)) throw Error('Non-local asset ' + url);
  const data = read(file);
  files.set(file, args.includes('--mangle') ? emblem(file, data) : data);
  return file;
}
const links = new Map();
for (const f of outputFiles) {
  const file = posix(relative(dir, f.path));
  let code = f.text;
  if (args.includes('--mangle') && file === 'styles.css') code = hudStyle(code);
  if (!fast && file.endsWith('.js')) {
    code = (await minify(code, {
      module: true,
      ecma: 2022,
      format: { ascii_only: true },
      compress: { passes: 2 },
      mangle: args.includes('--mangle') && code.length > 250000 ? { nth_identifier: { get: lowerName } } : true,
    })).code;
    if (args.includes('--mangle') && code.length > 50000) code = mathAliases(code);
    if (code.length > 50000 && (args.includes('--profiles') || args.includes('--mixed-profiles')))
      code = await profiles(code, args.includes('--mixed-profiles'));
    if (args.includes('--shader-pool') && code.length > 50000) code = await shaderPool(code);
  }
  files.set(file, Buffer.from(code));
  const imports = outputs.get(file).imports.filter((i) => i.kind !== 'dynamic-import');
  links.set(
    file,
    imports.map((i) =>
      i.external ? asset(file, i.path) : posix(relative(dir, resolve(root, i.path))),
    ),
  );
}

// Give the browser the static shared chunks immediately. No design
// preview or alternate village is needed on the normal game path.
function closure(file, seen = new Set()) {
  if (file && !seen.has(file)) {
    seen.add(file);
    for (const dep of links.get(file) ?? []) closure(dep, seen);
  }
  return seen;
}
for (const page of pages) {
  let html = read(page)
    .toString()
    .replace(/<script type="importmap">[\s\S]*?<\/script>/, '');
  const deps = [];
  for (const [, url] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const p = posix(join(dirname(page), url.split(/[?#]/)[0]));
    deps.push(outputs.has(p) ? p : asset(page, url));
  }
  links.set(page, deps);
  const preload = [...closure(page)]
    .filter((p) => p.endsWith('.js') && !deps.includes(p))
    .map((p) => '<link rel="modulepreload" href="' + posix(relative(dirname(page), p)) + '">')
    .join('');
  html = html
    .replace('</head>', preload + '</head>')
    .replace(/>\s*\n\s*</g, '><')
    .trim();
  files.set(page, Buffer.from(html));
}
files.set('vendor/three.LICENSE', read('vendor/three.LICENSE'));
// Keep both copyright notices, including the reserved font name. Share
// only a byte-identical copy of their terms. Unknown files pass through.
const fonts = readdirSync(join(root, 'vendor/fonts'))
  .filter((f) => f.endsWith('OFL.txt'))
  .sort();
const notices = fonts.map((f) => read('vendor/fonts/' + f).toString());
const split = notices.map((s) => s.indexOf('This Font Software is licensed'));
const terms = notices.map((s, i) => s.slice(split[i]));
if (
  !args.includes('--separate-licenses') &&
  fonts.join() === 'lilitaone-OFL.txt,nunito-OFL.txt' &&
  existsSync(join(root, 'vendor/fonts/bay-display.woff2')) &&
  existsSync(join(root, 'vendor/fonts/nunito-800.woff2')) &&
  split.every((i) => i > 0) &&
  terms[0] === terms[1]
) {
  files.set(
    'vendor/fonts/OFL.txt',
    Buffer.from(
      'nunito-800.woff2 (Nunito ExtraBold)\n' +
        notices[1].slice(0, split[1]) +
        'bay-display.woff2 (Bay Display, derived from Lilita One)\n' +
        notices[0],
    ),
  );
} else {
  for (const f of fonts) files.set('vendor/fonts/' + f, read('vendor/fonts/' + f));
}

mkdirSync(dirname(dir), { recursive: true });
mkdirSync(dir);
const sizes = {};
for (const [file, data] of files) {
  const binary = /\.(woff2|webp)$/.test(file);
  const br = binary
    ? data
    : brotliCompressSync(data, {
        params: {
          [z.BROTLI_PARAM_QUALITY]: fast ? 5 : 11,
          [z.BROTLI_PARAM_MODE]: /\.ttf$/.test(file) ? z.BROTLI_MODE_FONT : z.BROTLI_MODE_TEXT,
        },
      });
  const dest = join(dir, file + (plain || binary ? '' : '.br'));
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, plain ? data : br);
  sizes[file] = { raw: data.length, wire: br.length };
}

console.table(sizes);
for (const [label, paths] of [
  ['Default village', closure(pages[0])],
  ['Gallery', closure(pages[1])],
  ['Fitting room', closure(pages[2])],
  ['Complete site', files.keys()],
]) {
  const names = [...paths];
  const sum = (key) => names.reduce((n, p) => n + sizes[p][key], 0);
  console.log(
    label,
    names.length + ' files,',
    sum('raw') + ' raw bytes,',
    sum('wire') + ' compressed bytes',
  );
}
if (!plain) {
  const source = readFileSync(new URL('play.mjs', import.meta.url));
  const play = fast
    ? source
    : Buffer.from((await minify(source.toString(), { module: true, ecma: 2022 })).code);
  writeFileSync(join(dir, 'play.mjs'), play);
  console.log(
    'Including play.mjs,',
    Object.values(sizes).reduce((n, p) => n + p.wire, play.length),
    'bytes',
  );
}
