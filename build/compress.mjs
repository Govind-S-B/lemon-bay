import { parse } from 'acorn';
import { deepStrictEqual } from 'node:assert';
import { minify } from 'terser';

const syntax = { ecmaVersion: 'latest', sourceType: 'module' };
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
async function align(code, optimize, existing) {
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
    const result = rename && renameLocals(input, ast, scopes, vars, keys, optimize);
    vars.forEach((v, i) => { v.mangled_name = prefix + i; });
    return { result, normalized: ast.print_to_string(format) };
  }
  // Compare bindings after reparsing. Only the strings need to survive.
  const { result: optimized, normalized } = await inspect(code, existing === undefined);
  const result = existing ?? optimized;
  deepStrictEqual((await inspect(result)).normalized, normalized, 'Changed bindings');
  return result;
}

function renameLocals(code, ast, scopes, vars, keys, optimize) {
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
  optimize?.({ chars, letters, rows, assign });
  for (const row of rows) row.v.mangled_name = String.fromCharCode(row.c);
  return ast.print_to_string(format);
}

export { align, arrange, scopeTree, syntax, settings, format };
