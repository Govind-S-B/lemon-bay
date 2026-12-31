// node build/pack.mjs [source-dir] [new-output-dir]
import { cpSync, globSync, realpathSync, existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve, relative, join, sep } from 'node:path';
import { gzipSync, brotliCompressSync, constants as z } from 'node:zlib';
import { parse } from 'acorn';
import { hash } from 'node:crypto';
import { deepStrictEqual } from 'node:assert';
import { build, transform } from 'esbuild';
import { knots } from '../src/rendering/knots.js';
import { minify } from 'terser';

const [src = '.', dst = 'dist'] = process.argv.slice(2);
const root = realpathSync(src), dir = resolve(dst);
if (existsSync(dir)) throw Error('Choose a new output directory. Already exists: ' + dir);
const posix = (p) => p.replaceAll(sep, '/');
const read = (p) => readFileSync(join(root, p));
const source = (p) => read(p).toString();
const home = source('index.html');

const syntax = { ecmaVersion: 'latest', sourceType: 'module' };
const words = /\b[A-Za-z_]\w*\b/g;
const shaderSpan = (s) =>
  /\b(?:[biu]?vec[234]|mat[234]|float|int|bool|void|gl_Position|frag)\b/.test(s) &&
  /[;()]/.test(s) && !/\\|\/\*/.test(s);

// Only visit syntax nodes. An accepted rewrite owns its entire subtree.
function walk(code, visit, onToken) {
  function descend(node, key, parent) {
    if (!node?.type || visit(node, key, parent) === false) return;
    for (const field in node) {
      const child = node[field];
      if (Array.isArray(child)) for (const n of child) descend(n, field, node);
      else if (child?.type) descend(child, field, node);
    }
  }
  descend(parse(code, { ...syntax, onToken }));
}
function rewrite(code, edits) {
  let text = '', end = 0;
  for (const [node, value] of edits.sort(([a], [b]) => a.start - b.start)) {
    if (node.start < end) throw Error('Overlapping edits');
    text += code.slice(end, node.start) + value;
    end = node.end;
  }
  return text + code.slice(end);
}

// WebGL 2 constants have fixed values independent of the GPU. Apply them
// only to direct reads from the renderer's gl binding.
const glEnums = {
  ACTIVE_ATTRIBUTES:35721,ACTIVE_UNIFORMS:35718,ALWAYS:519,ARRAY_BUFFER:34962,BLEND:3042,
  BOOL:35670,BYTE:5120,CCW:2305,CLAMP_TO_EDGE:33071,COLOR_ATTACHMENT0:36064,COLOR_BUFFER_BIT:16384,
  CONSTANT_ALPHA:32771,CULL_FACE:2884,CW:2304,DEPTH_ATTACHMENT:36096,DEPTH_BUFFER_BIT:256,
  DEPTH_COMPONENT:6402,DEPTH_COMPONENT24:33190,DEPTH_TEST:2929,DRAW_FRAMEBUFFER:36009,
  ELEMENT_ARRAY_BUFFER:34963,EQUAL:514,FLOAT:5126,FLOAT_MAT3:35675,FLOAT_MAT4:35676,
  FLOAT_VEC2:35664,FLOAT_VEC3:35665,FLOAT_VEC4:35666,FRAGMENT_SHADER:35632,FRAMEBUFFER:36160,
  FUNC_ADD:32774,INT:5124,INT_SAMPLER_2D:36298,LEQUAL:515,LINEAR:9729,LINEAR_MIPMAP_LINEAR:9987,
  LINK_STATUS:35714,MAX:32776,MAX_RENDERBUFFER_SIZE:34024,MAX_SAMPLES:36183,MAX_TEXTURE_SIZE:3379,
  NEAREST:9728,ONE:1,ONE_MINUS_SRC_ALPHA:771,POINTS:0,POLYGON_OFFSET_FILL:32823,R8:33321,
  RGBA8_SNORM:36759,R16I:33331,RED_INTEGER:36244,RG16I:33337,RG_INTEGER:33320,
  READ_FRAMEBUFFER:36008,RED:6403,RENDERBUFFER:36161,REPEAT:10497,RG:33319,RG8:33323,RGBA:6408,
  RGBA32I:36226,RGBA8:32856,RGBA_INTEGER:36249,SAMPLER_2D:35678,SAMPLER_2D_ARRAY:36289,
  SAMPLES:32937,SHORT:5122,SRC_ALPHA:770,TEXTURE0:33984,TEXTURE_2D:3553,TEXTURE_2D_ARRAY:35866,
  TEXTURE_MAG_FILTER:10240,TEXTURE_MIN_FILTER:10241,TEXTURE_WRAP_S:10242,TEXTURE_WRAP_T:10243,
  TRIANGLES:4,UNPACK_ALIGNMENT:3317,UNSIGNED_BYTE:5121,UNSIGNED_INT:5125,UNSIGNED_SHORT:5123,
  VERTEX_SHADER:35633,SCISSOR_TEST:3089,STREAM_DRAW:35040,TRIANGLE_STRIP:5,
};

// Delay edits until every shader name and optional stylesheet is known.
const scripts = new Map(), lazy = new Map();
const blocks = [], fixed = ['main distance noise gl_Position frag'];
for (const name of globSync('src/**/*.js', { cwd: root }).sort()) {
  const file = posix(name), text = source(file), edits = [];
  scripts.set(file, () => ({ contents: (lazy.get(file) || '') + rewrite(text, edits) }));
  const panel = /^src\/(interface\/(combo-ui|panels|rush-ui|ui)|devtools\/(library|management)|minigames\/(art|boards|play))\.js$/.test(file);
  const engine = file === 'src/rendering/engine.js';
  const renderer = engine || /^src\/scenery\/(render|raster)\.js$/.test(file);
  const geometry = /^src\/(characters|buildings|scenery)\//.test(file)
    ? !/^src\/(characters\/(residents|routes|visitors)|scenery\/field)\.js$/.test(file)
    : /^src\/rendering\/(geometry|meshes)\.js$/.test(file);
  walk(text, (node, key, parent) => {
    if (!renderer && !geometry) return false;
    if (renderer && node.type === 'MemberExpression' && !node.computed && !node.optional &&
        node.object.name === 'gl' && Object.hasOwn(glEnums, node.property.name))
      edits.push([node, glEnums[node.property.name]]);
    if (!geometry) return;
    // Fold control points before collecting ordinary coordinate tables.
    if (node.type === 'TaggedTemplateExpression' && node.tag.name === 'knots') {
      const rows = knots(node.quasi.quasis.map((q) => q.value.cooked));
      edits.push([node, JSON.stringify(rows)]);
      return false;
    }
    // Geometry builders use fixed arrays for coordinate tuples. Access
    // their slots directly without creating an iterator per vertex.
    if (parent?.type === 'AssignmentExpression' && key === 'left' && node.type.endsWith('Pattern')) return false;
    if (node.type === 'ArrayPattern' && node.elements.every((e) => e?.type === 'Identifier'))
      edits.push([node, '{' + node.elements.map((e, i) => i + ':' + e.name).join(',') + '}']);
  }, t => {
    if (t.type.label === 'string' && /[;{}#]/.test(t.value)) fixed.push(t.value);
    if (t.type.label !== 'template') return;
    const span = text.slice(t.start, t.end);
    if (!panel && !engine && shaderSpan(span)) {
      const block = [t, span.replace(/\/\/(?!\s*deform\b).*/g, '')];
      edits.push(block);
      blocks.push(block);
    } else {
      fixed.push(t.value);
      if (panel) edits.push([t, span.replace(/(^|>)\n[ \t]+(?=<|$)/g, '$1')]);
    }
  });
}
{
  // Shorten private declarations after all interfaces are known.
  const names = new Map(), glsl = blocks.map(([, s]) => s).join('\n');
  const reserved = glsl.match(/#.*|\b(?:uniform|in|out)\s+[^;]*;|\.\w+/g) || [];
  const avoid = new Set(fixed.concat(reserved).join(' ').match(words));
  const uses = Map.groupBy(glsl.match(words) || [], word => word);
  const declarations = /\b(?:[ibu]?vec[234]|mat[234]|float|uint|bool|int|void)\s+([a-zA-Z_]\w{2,})\b/g;
  for (const [, word] of glsl.matchAll(declarations)) if (!avoid.has(word)) names.set(word, null);
  const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
  const free = ['', ...letters].flatMap((a) => letters.map((b) => a + b))
    .filter((id) => !uses.has(id) && !avoid.has(id));
  if (free.length < names.size) throw Error('Shader symbol table exhausted');
  [...names.keys()].sort((a, b) => uses.get(b).length - uses.get(a).length)
    .forEach((w, i) => names.set(w, free[i]));
  for (const block of blocks) {
    block[1] = block[1]
      .replace(words, (word) => names.get(word) || word)
      .replace(/[ \t]*\n[ \t]*/g, '\n')
      .replace(/\n+/g, '\n')
      .replace(/^[^#\n].*$/gm, (line) => line.replace(/[ \t]*([(){};,])[ \t]*/g, '$1'))
      .replace(/([;{}])\n(?=[a-zA-Z_.(){}])/g, '$1');
  }
}

// esbuild resolves lexical scope. Save each common intrinsic once per module.
const shared = [
  ...'sin cos min max abs floor round ceil sqrt hypot atan2 pow fround exp sign PI SQRT1_2 SQRT2'
    .split(' ').map((k) => 'Math.' + k),
  ...('Object.keys Object.values Object.assign Number.isSafeInteger Uint8Array Uint16Array ' +
    'Uint32Array Float32Array Int16Array WeakMap Error Number BigInt Array').split(' '),
];
const define = Object.fromEntries(shared.map((name, i) => [name, '__alias' + i + '_']));
function intrinsics(text) {
  const bindings = shared.filter(k => text.includes(define[k])).map(k => define[k] + '=' + k);
  return bindings.length ? `const ${bindings.join(',')};${text}` : text;
}

// Each equal-width profile starts with its width. Similar high digits
// compress together down columns. Keep low digits and arguments in
// row order. A quote means argument, codes 35..38 mean integers 0..3.
function profileReader(high, low) {
  const heads = high.split('!');
  const tails = low.split('!');
  return (index, ...inputs) => {
    const head = heads[index], tail = tails[index];
    const width = head.charCodeAt(0) - 35;
    const height = (head.length - 1) / width;
    const rows = new Array(height);
    let at = 0, slot = 0;
    for (let y = 0; y < height; y++) {
      const row = rows[y] = new Array(width);
      for (let x = 0, i = y + 1; i < head.length; x++, i += height) {
        const c = head.charCodeAt(i);
        if (c >= 39) {
          const n = (c - 39) * 92 + tail.charCodeAt(at++) - 35;
          row[x] = n < 5970 ? (n - 1760) / 1000 : n - 6620;
        } else row[x] = c === 34 ? inputs[slot++] : c - 35;
      }
    }
    return rows;
  };
}

// Escape original punctuation before substituting words. Verify exact
// recovery of every shader, including preprocessor directives.
function shaderReader(text, keys, entries) {
  const words = entries.split('~');
  return text.replace(/@([A-Z])|@(.)|[$^'`%!|:?#]/g,
    (token, letter, literal) => literal || words[keys.indexOf(letter || token)]).split('~');
}

function shaderData(strings) {
  // A punctuation mark or @ plus a letter. Escape original punctuation.
  const short = "$^'`%!|:?#", keys = short + 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const dictionary =
    'float ~vec3~vec2~vec4~smoothstep(~uniform ~in ~frag~position~Matrix~void main(){~' +
    'normalize(~texture~return ~gl_Position=projection~color~sampler2D~instance~dot(~max(~mix(~radius~' +
    'clamp(~length(~out ~abs(~USE_INSTANCING~type~grain~model~groundField~shadeMap~direction~' +
    'pigment~surface~bool ';
  let text = strings.join('~').replace(/[@$^'`%!|:?#]/g, '@$&');
  dictionary.split('~').forEach((word, i) => {
    text = text.replaceAll(word, i < short.length ? keys[i] : '@' + keys[i]);
  });
  const data = [text, keys, dictionary];
  deepStrictEqual(shaderReader(...data), strings, 'Shader pool round-trip mismatch');
  return data;
}

// Scan the release once. Both tables use the same readers in the build
// checks and in the game. Each accepted table owns its whole subtree.
async function tables(code) {
  const changes = [], refs = [], strings = [];
  function digit(n) {
    if (typeof n !== 'number' || Object.is(n, -0)) return;
    if (Number.isInteger(n) && n >= -650 && n < 1476) return n + 6620;
    const mm = Math.round(n * 1000);
    if (mm >= -1760 && mm < 4210 && n === mm / 1000) return mm + 1760;
  }
  const fields = /^(value|init|consequent|alternate|left|right|arguments)$/;
  walk(code, (node, key, parent) => {
    const { type, value, elements } = node;
    if (type === 'Literal' && fields.test(key) && typeof value === 'string' &&
        value.length >= 100 && !/[~\x80-\uffff]/.test(value) && shaderSpan(value)) {
      let index = strings.indexOf(value);
      if (index < 0) index = strings.push(value) - 1;
      refs.push([node, '[' + index + ']']);
    }
    if (key === 'callee' && parent.type === 'NewExpression') return false;
    if (type !== 'ArrayExpression' || elements.length < 2) return;
    const width = elements[0]?.elements?.length;
    if (!(width >= 2 && width <= 91) || !elements.every((e) =>
      e?.type === 'ArrayExpression' && e.elements.length === width &&
      e.elements.every((v) => v && v.type !== 'SpreadElement'))) return;
    const inputs = [], columns = Array(width).fill('');
    let tails = '', args = '';
    const rows = elements.map(row => row.elements.map((v, i) => {
      const x = v.type === 'UnaryExpression' && v.operator === '-' && typeof v.argument.value === 'number'
        ? -v.argument.value : v.value;
      const n = digit(x);
      if (n === undefined) {
        const arg = code.slice(v.start, v.end);
        args += v.type === 'SequenceExpression' ? ',(' + arg + ')' : ',' + arg;
        inputs.push(v);
        columns[i] += '"';
        return v;
      }
      if (n >= 6620 && n < 6624) columns[i] += String.fromCharCode(35 + n - 6620);
      else {
        columns[i] += String.fromCharCode(39 + Math.floor(n / 92));
        tails += String.fromCharCode(35 + n % 92);
      }
      return x;
    }));
    if (inputs.length > 256 || width * rows.length <= 2 * inputs.length) return;
    const heads = String.fromCharCode(35 + width) + columns.join('');
    if (heads.length + tails.length + args.length + 10 >= node.end - node.start) return;
    changes.push({ node, heads, tails, args, inputs, rows });
    return false;
  });
  let prefix = '';
  const patches = [];
  async function add(id, reader, args, edits) {
    while (code.includes(id) || prefix.includes(id)) id += '$';
    const init = `const ${id}=(${reader})(${args.map(v => JSON.stringify(v)).join(',')});`;
    prefix = (await minify(init, { ecma: 2022 })).code + prefix;
    for (const [node, suffix] of edits)
      patches.push([node, (/[\w$]/.test(code[node.start - 1]) ? ' ' : '') + id + suffix]);
  }
  if (changes.length >= 8) {
    const streams = ['heads', 'tails'].map((k) => changes.map((c) => c[k]).join('!'));
    const read = profileReader(...streams);
    const edits = changes.map(({ node, args, inputs, rows }, i) => {
      deepStrictEqual(read(i, ...inputs), rows, 'Profile round-trip mismatch');
      return [node, '(' + i + args + ')'];
    });
    await add('$$', profileReader, streams, edits);
  }
  if (strings.length >= 8) await add('$G', shaderReader, shaderData(strings), refs);
  return prefix + rewrite(code, patches);
}

const settings = { module: true, ecma: 2022 }, format = { ecma: 2022, ascii_only: true };
async function scopeTree(input, compress = false) {
  const { ast } = await minify(input, {
    ...settings, format: { ast: true, code: false }, mangle: false, compress,
  });
  ast.figure_out_scope(settings);
  return ast;
}

// Only top-level function declarations are hoisted. Group all other
// statements in their original order, including every eager initializer.
function arrange(code) {
  const read = text => parse(text, syntax).body.map(n => ({
    fn: n.type === 'FunctionDeclaration', text: text.slice(n.start, n.end)
  }));
  const blocks = [], grams = new Map(), edges = [];
  const input = read(code);
  if (input.map(n => n.text).join('') !== code) return code;
  for (const node of input) {
    if (!node.fn && blocks.at(-1)?.fn === false) blocks.at(-1).nodes.push(node);
    else blocks.push({ fn: node.fn, nodes: [node], id: blocks.length });
  }
  // Count four-byte phrases once per block. Common syntax is less useful.
  const n = blocks.length;
  for (const block of blocks) {
    const bytes = Buffer.from(block.nodes.map(v => v.text).join(''), 'ascii');
    block.size = bytes.length;
    block.weight = new Float64Array(n);
    for (let i = 0; i + 4 <= bytes.length; i++) {
      const key = bytes.readUInt32LE(i);
      if (!grams.has(key)) grams.set(key, []);
      const group = grams.get(key);
      if (group.at(-1) !== block) group.push(block);
    }
  }
  for (const g of grams.values()) if (g.length <= 12)
    for (const a of g) for (const b of g) if (a !== b) a.weight[b.id] += 1 / (g.length - 1);
  for (const a of blocks) for (const b of blocks)
    if (a.id > b.id && a.weight[b.id]) edges.push({ a, b, w: a.weight[b.id] });

  // A match loses value near the limit of the 32 KiB gzip window.
  const score = new Float64Array(code.length + 1);
  for (let d = 1; d < Math.min(score.length, 40960); d++)
    score[d] = (20 + Math.max(0, 15 - Math.log2(d))) * Math.min(1, (40960 - d) / 16384);
  const center = new Float64Array(n), gain = new Float64Array(n);
  const moves = blocks.slice(1, -1).filter(v => v.fn).sort((a, b) => b.size - a.size);
  for (let pass = 0; pass < 4; pass++) for (const x of moves) {
    const prior = blocks.indexOf(x);
    blocks.splice(prior, 1);
    let p = 0;
    for (let j = 0; j < blocks.length; j++) {
      const a = blocks[j];
      a.rank = j;
      a.pos = p + (a.size >> 1);
      center[j] = p + (x.size >> 1);
      p += a.size;
    }
    // Inserting between similar blocks spreads their phrases apart.
    gain.fill(0);
    for (const { a, b, w } of edges) if (a !== x && b !== x) {
      const d = Math.abs(a.pos - b.pos);
      if (d >= 40960) continue;
      const loss = w * (score[d] - score[d + x.size]);
      gain[Math.min(a.rank, b.rank) + 1] -= loss;
      gain[Math.max(a.rank, b.rank) + 1] += loss;
    }
    for (let j = 1; j < n; j++) gain[j] += gain[j - 1];
    for (const a of blocks) if (a.weight[x.id]) {
      for (let j = a.rank; j >= 0 && a.pos + x.size - center[j] < 40960; j--)
        gain[j] += a.weight[x.id] * score[a.pos + x.size - center[j]];
      for (let j = a.rank + 1; j < n - 1 && center[j] - a.pos < 40960; j++)
        gain[j] += a.weight[x.id] * score[center[j] - a.pos];
    }
    let best = prior;
    for (let j = 1; j < n - 1; j++) if (gain[j] > gain[best] + 1e-6) best = j;
    blocks.splice(best, 0, x);
  }
  const order = blocks.flatMap(v => v.nodes);
  const text = order.map(v => v.text).join('');
  deepStrictEqual(read(text), order, 'Changed top-level statements');
  return text;
}

// Reuse local names in similar expressions to help transfer compression.
async function align(code) {
  let prefix = '__local_';
  while (code.includes(prefix)) prefix += '$';
  async function inspect(input, rename) {
    const ast = await scopeTree(input);
    const scopes = new Set(), fixed = new Set(), keys = new Map();
    ast.walk({ _visit(n, next) {
      // Anonymous functions and classes can take their name from a binding.
      if (/^(VarDef|Assign|DefaultAssign)$/.test(n.TYPE) &&
          /^(Arrow|Function|ClassExpression)$/.test((n.value || n.right)?.TYPE))
        fixed.add((n.name || n.left).definition?.());
      if (n.TYPE === 'ObjectKeyVal' && n.key.length === 1)
        keys.set(n.value.definition?.(), n.key.charCodeAt(0));
      const s = n.block_scope || n;
      if (s.variables && s !== ast) scopes.add(s);
      next?.call(n);
    } });
    const vars = [...scopes].flatMap(s => [...s.variables.values()]).filter(v => v.name.length === 1 &&
      !fixed.has(v) && !v.unmangleable() && v.orig.every(d => /^Symbol(Funarg|Let|Const)$/.test(d.TYPE)));
    const result = rename && renameLocals(input, ast, scopes, vars, keys);
    vars.forEach((v, i) => { v.mangled_name = prefix + i; });
    return { result, normalized: ast.print_to_string(format) };
  }
  // Compare bindings after reparsing. Only the strings need to survive.
  const { result, normalized } = await inspect(code, true);
  deepStrictEqual((await inspect(result)).normalized, normalized, 'Changed bindings');
  return result;
}

function renameLocals(code, ast, scopes, vars, keys) {
  const chosen = new Map();
  for (const v of vars) {
    const at = [...v.orig, ...v.references].map(s => s.start.pos);
    if (at.every(p => code[p] === v.name))
      chosen.set(v, { v, at, count: 0, c: v.name.charCodeAt(0), avoid: new Set(), score: new Uint32Array(128) });
  }
  // Protect local peers and outer references in both directions.
  for (const { variables, enclosed } of scopes) {
    const local = [...variables.values()], visible = local.concat(enclosed);
    for (const v of local) for (const u of visible) if (v !== u) {
      chosen.get(v)?.avoid.add(u);
      chosen.get(u)?.avoid.add(v);
    }
  }
  for (const [v, row] of chosen) {
    const used = row.used = new Uint32Array(128);
    for (const u of row.avoid) if (u.name.length === 1) used[u.name.charCodeAt(0)]++;
    if (used[row.c]) chosen.delete(v);
  }
  const rows = [...chosen.values()].sort((a, b) => b.at.length - a.at.length);
  for (const row of rows) row.peers = [...row.avoid].map(u => chosen.get(u)).filter(Boolean);
  const chars = Buffer.from(code, 'ascii');
  function assign(row, c) {
    for (const peer of row.peers) {
      peer.used[row.c]--;
      peer.used[c]++;
    }
    row.c = c;
    for (const p of row.at) chars[p] = c;
  }
  const points = rows.flatMap(row => row.at.map(p => ({ p, row, next: null })));
  const hits = new Uint32Array(128), present = [];
  const letters = [...new Set(rows.map(row => row.c))];
  // Shift overlapping bands across the gzip window. Give the first
  // repeated phrase more weight than the next match of the same type.
  for (let turn = 0; turn < 160; turn++) {
    for (const { v, score } of rows) {
      for (let i = 36; i < 123; i++) score[i] = score[i] * 3 >>> 2;
      if (keys.has(v)) score[keys.get(v)] = 65536; // Prefer object shorthand.
    }
    const gap = turn % 5;
    const bins = new Map();
    for (const point of points) {
      const p = point.p;
      let k = Math.floor(p / (76 * 1024) + turn % 7 / 7);
      for (let i = p - gap; i < p - gap + 5; i++) if (i !== p) k = k * 128 + (chars[i] ?? 0);
      point.next = bins.get(k);
      bins.set(k, point);
    }
    for (const head of bins.values()) if (head.next) {
      for (let t = head; t; t = t.next) {
        const c = chars[t.p];
        if (!hits[c]++) present.push(c);
        t.row.count++;
      }
      for (let t = head; t; t = t.next) if (t.row.count) {
        const row = t.row, n = row.count;
        row.count = 0;
        for (const c of present)
          row.score[c] += Math.round(1024 * n * Math.sqrt(Math.log2(1 + hits[c] - (row.c === c ? n : 0))));
      }
      for (const c of present) hits[c] = 0;
      present.length = 0;
    }
    for (const row of rows) {
      const own = row.c;
      let high = row.score[own], choice, swap;
      for (const c of letters) if (row.score[c] > high && !row.used[c]) {
        high = row.score[c];
        choice = c;
      }
      for (const peer of row.peers) {
        const c = peer.c, value = row.score[c] + peer.score[own] - peer.score[c];
        if (value > high && row.used[c] === 1 && peer.used[own] === 1) {
          high = value;
          choice = c;
          swap = peer;
        }
      }
      if (swap) assign(swap, own);
      if (choice) assign(row, choice);
    }
  }
  for (const row of rows) row.v.mangled_name = String.fromCharCode(row.c);
  return ast.print_to_string(format);
}

// Eager and optional sheets share private variables, and must keep the
// original import order. Fill the two placeholders as their modules run.
const aliases = new Map();
async function style(text) {
  const { code } = await transform(text, { loader: 'css', minify: true, charset: 'utf8' });
  if (/<\/style|@import/i.test(code)) throw Error('Unexpected CSS import or closing tag');
  return code.trim().replace(/--[\w-]+/g, (key) => {
    if (!aliases.has(key)) aliases.set(key, '--' + aliases.size.toString(36));
    return aliases.get(key);
  });
}
const deferred = {
  'src/minigames/minigames.css': 'src/minigames/play.js',
  'src/devtools/library.css': 'src/devtools/management.js',
};
let styles = '';
const sheetPath = 'src/interface/styles.css';
const sheet = source(sheetPath);
const imports = /@import ['"]([^'"]+)['"];/g;
for (const [, url] of sheet.matchAll(imports)) {
  const file = posix(join(dirname(sheetPath), url));
  const css = await style(source(file));
  if (/url\(/.test(css)) throw Error('Put asset links in styles.css: ' + file);
  const module = deferred[file];
  if (module) {
    const id = 'sheet' + lazy.size;
    styles += `<style id="${id}"></style>`;
    lazy.set(module, `document.getElementById("${id}").textContent=${JSON.stringify(css)};`);
  } else styles += '<style>' + css + '</style>';
}
// The base sheet is inlined into the root document.
const base = await style(sheet.replace(imports, '').replace(
  /url\((['"]?)(\.{1,2}\/[^'")]+)\1\)/g,
  (_, quote, url) => `url("${posix(join(dirname(sheetPath), url))}")`,
));
styles += '<style>' + base + '</style>';

// Mangle only reviewed members. One pass keeps them consistent across all
// modules. Browser APIs, DOM selectors and persisted fields stay public.
const props = readFileSync(new URL('three-properties.txt', import.meta.url), 'utf8');
const options = {
  entryPoints: ['./main.js', './field.js'], outdir: dir,
  bundle: true, minify: true, write: false, format: 'esm', target: 'es2022',
  logOverride: { 'import-is-undefined': 'error' }, charset: 'utf8', legalComments: 'inline',
};
const { outputFiles, metafile } = await build({
  ...options,
  entryPoints: ['src/runtime/main.js', 'src/scenery/field.js'], entryNames: '[name]',
  absWorkingDir: root, define, splitting: true, metafile: true,
  mangleProps: new RegExp('^(?:' + props.trim().replace(/\s+/g, '|') + ')$'),
  plugins: [{ name: 'village', setup(ctx) {
    ctx.onLoad({ filter: /\.js$/ }, ({ path }) => scripts.get(posix(relative(root, path)))?.());
  } }],
});
scripts.clear();

// Merge shared chunks into main.js. Optional modules import their bindings
// from that single entry, avoiding extra startup requests.
const pathOf = (file) => './' + posix(relative(dir, file));
const chunks = new Map(outputFiles.map((f) => [pathOf(f.path), f.text]));
const bindings = new Map(), modules = new Map();
let main = chunks.get('./main.js');
for (const [output, { entryPoint }] of Object.entries(metafile.outputs)) {
  const file = pathOf(resolve(root, output));
  if (!entryPoint || options.entryPoints.includes(file)) continue;
  const code = chunks.get(file);
  const imports = [];
  let end = 0;
  for (const node of parse(code, syntax).body) {
    if (node.type !== 'ImportDeclaration') continue;
    if (code.slice(end, node.start).trim()) throw Error('Expected leading imports in ' + file);
    for (const { imported, local } of node.specifiers) {
      const key = imported.name + ':' + node.source.value;
      if (!bindings.has(key)) {
        const id = 'e' + bindings.size;
        bindings.set(key, id);
        main += `export{${imported.name} as ${id}}from"${node.source.value}";`;
      }
      imports.push(bindings.get(key) + ' as ' + local.name);
    }
    end = node.end;
  }
  const deps = imports.length ? `import{${imports.join(',')}}from"./main.js";` : '';
  modules.set(file, deps + code.slice(end));
}
chunks.set('./main.js', main);

// The worker shares its implementation with the page. Ignore empty
// imports left by folding the control point tables.
const [link, expose, extra] = parse(chunks.get('./field.js'), syntax).body
  .filter((node) => node.type !== 'ImportDeclaration' || chunks.get(node.source.value) !== '');
if (extra || link?.type !== 'ImportDeclaration' || expose?.type !== 'ExportNamedDeclaration')
  throw Error('Expected one shared terrain module');
const terrain = link.source.value;
chunks.set('./field.js', chunks.get(terrain));
const app = await build({
  ...options,
  plugins: [{ name: 'join', setup(ctx) {
    ctx.onResolve({ filter: /.*/ }, ({ path, kind }) => path === terrain
      ? { path: './field.js', external: true }
      : { path, external: kind === 'dynamic-import', namespace: 'chunk' });
    ctx.onLoad({ filter: /.*/ }, ({ path }) => ({ contents: chunks.get(path) }));
  } }],
});
for (const f of app.outputFiles) modules.set(pathOf(f.path), f.text);

async function compact(text) {
  // Reserve short bindings for frequent globals, leaving common local names free.
  const ast = await scopeTree(intrinsics(text), { passes: 2 });
  const rename = (v) => !v?.unmangleable({ toplevel: true });
  const vars = [...ast.variables.values()].filter(rename)
    .sort((a, b) => b.references.length - a.references.length);
  const letters = [...'$_ZYXWVUTSRQPONMLKJIHGFEDCBAzyxwvutsrqponmlkjihgfedcba']
    .filter((c) => !ast.globals.has(c) && rename(ast.variables.get(c)));
  const props = Object.fromEntries(vars.slice(0, letters.length).map((v, i) => ['$' + v.name, letters[i]]));
  return minify(ast, { ...settings, nameCache: { vars: { props } }, format, compress: false });
}
for (const [file, text] of modules) {
  const { code } = await compact(text);
  modules.set(file, await align(file === './main.js' ? arrange(await tables(code)) : code));
}

// Version the graph together and keep links relative for GitHub Pages.
const folder = hash('sha256', [...modules.values()].join('\0')).slice(0, 12);
const files = new Map();
for (const [file, text] of modules) files.set(posix(join(folder, file)), Buffer.from(text));
const preload = `<link rel="modulepreload" href="./${folder}/main.js">` +
  `<script type="module" async src="./${folder}/field.js"></script>`;
const html = home
  .replace(/>\s*\n\s*</g, '><').trim()
  .replace(/<link rel="stylesheet"[^>]+>/, () => preload + styles)
  .replace(/\.\/src\/runtime\/main\.js[^"]*/, `./${folder}/main.js`);
files.set('index.html', Buffer.from(html));

const startup = new Set(['index.html']);
function asset(url) {
  if (/^(?:data:|#)/.test(url)) return;
  if (/^(?:\/|\w+:)/.test(url)) throw Error('Non-local asset ' + url);
  const file = posix(relative(root, resolve(root, url.split(/[?#]/)[0])));
  if (file.startsWith('../')) throw Error('Non-local asset ' + url);
  if (!files.has(file)) files.set(file, read(file));
  return file;
}
for (const [, path] of html.matchAll(/<[^>]*?\s(?:href|src)="([^"]+)"/g)) startup.add(asset(path));
for (const [, path] of base.matchAll(/url\(["']?([^'")]+)["']?\)/g)) asset(path);
asset('art/music');
asset('vendor/three.LICENSE');
for (const path of globSync('vendor/fonts/*OFL.txt', { cwd: root }).sort()) asset(path);

// Emit ordinary files. Actual transfer compression is up to the static host.
mkdirSync(dirname(dir), { recursive: true });
mkdirSync(dir);
const sizes = {};
for (const [file, data] of files) {
  const dest = join(dir, file);
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, data);
  const raw = data.length;
  sizes[file] = file.endsWith('.woff2') ? { raw, gzip6: raw, br11: raw } : {
    raw,
    gzip6: gzipSync(data).length,
    br11: brotliCompressSync(data, { params: { [z.BROTLI_PARAM_MODE]: z.BROTLI_MODE_TEXT } }).length,
  };
}
console.table(sizes);
for (const [label, paths] of [['Initial', startup], ['Complete game', files.keys()]]) {
  const names = [...paths].filter(Boolean);
  const sum = (key) => names.reduce((n, path) => n + sizes[path][key], 0);
  console.log(label, names.length + ' files,', sum('raw') + ' raw,',
    sum('gzip6') + ' gzip6,', sum('br11') + ' br11 bytes');
}

// The wiki is a separate static site. Keep it out of the game graph and size totals.
cpSync(join(root, 'wiki'), join(dir, 'wiki'), { recursive: true });

// Keep editable scripts and styles in source, ship compact static files.
for (const name of ['wiki.css', 'wiki.js', 'search-index.js']) {
  const path = 'wiki/assets/' + name;
  const { code } = await transform(source(path), {
    loader: name.endsWith('.css') ? 'css' : 'js', minify: true, charset: 'utf8',
  });
  writeFileSync(join(dir, path), code);
}
