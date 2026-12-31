// Rebuild: python3 -m pip install zopfli==0.4.3, then node audio/pack.mjs.
// CI can check the compiled module against the committed bank with Node alone.
import { build } from 'esbuild';
import { minify } from 'terser';
import { inflateSync } from 'node:zlib';
import { writeFileSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { strict as assert } from 'node:assert';
import { lines, routes, quiet } from './music.js';
import { whistle } from './whistle.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const dest = root + 'art/music';
const encode = (a) => String.fromCharCode(...a.map((n) => n + 65));
function table(rows) {
  return JSON.stringify(rows.map(encode)) + '.map(s=>Array.from(s,c=>c.charCodeAt(0)-65))';
}
const bundle = await build({
  entryPoints: [root + 'audio/game.js'],
  format: 'esm',
  bundle: true,
  write: false,
  plugins: [
    {
      name: 'score',
      setup(ctx) {
        // Keep the human-readable notation, graph labels and lab metadata out of the game.
        ctx.onLoad({ filter: /\/music\.js$/ }, () => ({
          contents: `export const [lines,routes,quiet]=[${table(lines)},${table(routes)},${JSON.stringify(quiet)}]`,
        }));
        ctx.onLoad({ filter: /\/whistle\.js$/ }, () => ({
          contents: `export const whistle=Array.from("${encode(whistle)}",c=>c.charCodeAt(0)-65)`,
        }));
      },
    },
  ],
});
const { code } = await minify(bundle.outputFiles[0].text, { module: true, compress: { passes: 3 }, mangle: true });
const loader = await minify(readFileSync(root + 'src/runtime/sound.js', 'utf8'), { module: true });
let bank;
if (process.argv.includes('--check')) {
  bank = readFileSync(dest);
} else {
  const result = spawnSync(
    'python3',
    [
      '-c',
      'import sys,zopfli.zlib as z;sys.stdout.buffer.write(z.compress(sys.stdin.buffer.read(),numiterations=70))',
    ],
    { input: code },
  );
  if (result.status !== 0) throw Error('Install Python zopfli==0.4.3 to rebuild');
  bank = result.stdout;
}
assert.equal(inflateSync(bank).toString() === code, true, 'Run node audio/pack.mjs to regenerate art/music');
const cost = bank.length + Buffer.byteLength(loader.code);
console.log(
  'Packed synthesis, scores, director and game adapter',
  bank.length,
  'bytes. With standalone loader',
  cost,
);
assert.ok(cost < 5000, 'Audio must remain below 5,000 bytes');
if (!process.argv.includes('--check')) writeFileSync(dest, bank);
