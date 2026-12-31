// Rebuild with Python zopfli 0.4.3 installed, then run node build/pack-audio.mjs.
// CI can check the compiled module against the committed bank with Node alone.
import { build } from 'esbuild';
import { minify } from 'terser';
import { inflateSync } from 'node:zlib';
import { writeFileSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { strict as assert } from 'node:assert';
import { lines, routes, quiet, preferred } from '../src/audio/music.js';
import { entries, exits, returns } from '../src/audio/score.js';
import { whistle } from '../src/audio/whistle.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const dest = root + 'art/music';
const check = process.argv.includes('--check');
assert.ok(process.argv.slice(2).every((arg) => arg === '--check'), 'Usage: node build/pack-audio.mjs [--check]');
// All score rows share a printable ASCII decoder. Reserve "t" as the separator.
function table(rows) {
  const data = rows.map((row) => {
    assert.ok(row.every((n) => Number.isInteger(n) && n >= 0 && n + 40 < 't'.charCodeAt(0)));
    return String.fromCharCode(...row.map((n) => n + 40));
  });
  return JSON.stringify(data.join('t')) + '.split("t").map(s=>[...s].map(c=>c.charCodeAt()-40))';
}
assert.equal(routes.length, lines.length);
for (const [from, to] of Object.entries(preferred)) assert.ok(routes[from].includes(to));
const choices = Object.assign([], preferred).join(',');
const rows = table([entries, returns, exits, quiet, whistle, ...lines, ...routes]);
const bundle = await build({
  entryPoints: [root + 'src/audio/game.js'],
  format: 'esm',
  bundle: true,
  write: false,
  plugins: [
    {
      name: 'score',
      setup(ctx) {
        // Omit human-readable notation and cue names from the game.
        ctx.onLoad({ filter: /\/score\.js$/ }, () => ({
          contents: 'export {entries,exits,returns} from "./music.js"',
          resolveDir: root + 'src/audio',
        }));
        ctx.onLoad({ filter: /\/whistle\.js$/ }, () => ({
          contents: 'export {whistle} from "./music.js"',
          resolveDir: root + 'src/audio',
        }));
        ctx.onLoad({ filter: /\/music\.js$/ }, () => ({
          contents: `export const preferred=[${choices}], [entries,returns,exits,quiet,whistle,...routes]=${rows}, lines=routes.splice(0,${lines.length})`,
        }));
      },
    },
  ],
});
const { code } = await minify(bundle.outputFiles[0].text, { module: true, compress: { passes: 3 }, mangle: true });
const loader = await minify(readFileSync(root + 'src/runtime/sound.js', 'utf8'), { module: true });
let bank;
if (check) {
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
assert.equal(inflateSync(bank).toString(), code, 'Run node build/pack-audio.mjs to regenerate art/music');
const cost = bank.length + Buffer.byteLength(loader.code);
console.log(
  'Packed synthesis, scores, director and game adapter',
  bank.length,
  'bytes. With standalone loader',
  cost,
);
assert.ok(
  bank.length + Math.max(660, Buffer.byteLength(loader.code)) < 5000,
  'Audio must remain below 5,000 bytes',
);
if (!check) writeFileSync(dest, bank);
