import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { compile, near } from '../../layouts.mjs';
import { catalog } from '../../baseline/economy.js';
const read = (name) => JSON.parse(readFileSync(new URL(name + '.json', import.meta.url)));
const blocks = read('blocks'),
  layouts = read('layouts'),
  results = read('results');
const svgIds = new Set(['district-14-repeat-6-2', 'district-22-repeat-4-3', 'district-22-repeat-1-6']);
for (const { id, width, mode, block } of blocks) {
  const source = layouts.find((x) => x.id === id),
    row = results.holdout.find((p) => p.id === id);
  const n = Math.floor(44 / width),
    offset = 44 - n * width;
  const cells = new Set(),
    sites = [];
  for (const [kind, x, y, w] of block) {
    assert.equal(w, catalog[kind].size);
    for (let i = x; i < x + w; i++)
      for (let j = y; j < y + w; j++) {
        assert(i >= 0 && j >= 0 && i < width && j < width);
        const k = i + width * j;
        assert(!cells.has(k));
        cells.add(k);
      }
  }
  // Every straight internal cut must cross a building.
  for (let d = 1; d < width; d++)
    for (const axis of [1, 2]) assert(block.some((a) => a[axis] < d && d < a[axis] + a[3]));
  for (let col = 0; col < n; col++)
    for (let r = 0; r < n; r++)
      for (const [kind, x, y, w] of block) {
        let dx = x + w / 2 - width / 2,
          dy = y + w / 2 - width / 2;
        if (mode === 'mirror') {
          dx *= (-1) ** col;
          dy *= (-1) ** r;
        }
        if (mode === 'spin') {
          const angle = ((col + r) * Math.PI) / 2;
          const c = Math.round(Math.cos(angle)),
            s = Math.round(Math.sin(angle));
          [dx, dy] = [dx * c - dy * s, dx * s + dy * c];
        }
        const plot = [offset + (col + 0.5) * width + dx - 22, offset + (r + 0.5) * width + dy - 22];
        if (plot.every((z) => Math.abs(z + 20) < (4 + w) / 2)) continue;
        sites.push({ kind, plot });
      }
  assert.deepEqual(sites, source.sites);
  const b = compile(source);
  assert.deepEqual(b.hist, row.hist);
  assert.deepEqual(b.counts, row.counts);
  if (!svgIds.has(id)) continue;
  const six = b.nodes.filter((n) => n.kind === 'tower' && n.types.length === 6);
  assert(b.nodes.filter((n) => n.kind !== 'tower').every((n) => six.some((t) => near(n, t))));
  if (id === 'district-14-repeat-6-2') {
    const alone = compile({
      id,
      sites: block.map(([kind, x, y, w]) => ({ kind, plot: [x + w / 2, y + w / 2] })),
    });
    const pair = alone.nodes.filter((n) => n.kind === 'tower' && n.types.length === 6);
    assert.equal(pair.length, 2);
    assert(alone.nodes.every((n) => n.kind === 'tower' || pair.some((t) => near(n, t))));
  }
  const size = 24;
  const colors = {
    tower: '#b9d4f2',
    press: '#ffe990',
    factory: '#e1cef1',
    coffee: '#f6cfab',
    market: '#b4e3cc',
    pizza: '#f5bebe',
    news: '#cddadd',
  };
  const labels = {
    tower: 'Tower',
    press: 'Lemonade',
    factory: 'Factory',
    coffee: 'Coffee',
    market: 'Market',
    pizza: 'Pizza',
    news: 'News',
  };
  const shapes = block
    .map(([k, x, y, w]) => {
      const cx = (x + w / 2) * size,
        cy = (y + w / 2) * size;
      return (
        '<rect x="' +
        (x * size + 1) +
        '" y="' +
        (y * size + 1) +
        '" rx="5" width="' +
        (w * size - 2) +
        '" height="' +
        (w * size - 2) +
        '" fill="' +
        colors[k] +
        '"/><text x="' +
        cx +
        '" y="' +
        (cy - 3) +
        '" font-size="' +
        (w === 3 ? 12 : 15) +
        '">' +
        labels[k] +
        '</text><text x="' +
        cx +
        '" y="' +
        (cy + 13) +
        '" font-size="11">' +
        x +
        ', ' +
        y +
        '</text>'
      );
    })
    .join('\n');
  const side = size * width;
  const text =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
    side +
    ' ' +
    side +
    '" width="' +
    side +
    '" height="' +
    side +
    '">\n<title>' +
    width +
    ' by ' +
    width +
    ' repeating district. Each shop shows its left and top offsets in tiles.</title>\n<rect width="100%" height="100%" fill="#f7fafb"/>\n<g text-anchor="middle" font-family="Arial,sans-serif" fill="#142f40">' +
    shapes +
    '</g>\n</svg>\n';
  const url = new URL(id + '.svg', import.meta.url);
  if (process.env.CHECK === '1') assert.equal(readFileSync(url, 'utf8'), text);
  else writeFileSync(url, text);
}
console.log(
  'All',
  blocks.length,
  'block recipes reproduce their complete fields exactly. All',
  svgIds.size,
  'illustrated plans cover every non-Tower with a six-kind sponsor.',
);
