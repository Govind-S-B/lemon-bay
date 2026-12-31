// Rebuild with node build/pack-audio.mjs after editing the score or player.
import { fitAudio } from './fit-audio.mjs';
import { tokenizer } from 'acorn';
import { build } from 'esbuild';
import { minify } from 'terser';
import { align, arrange, settings, syntax } from './compress.mjs';
import { inflateSync } from 'node:zlib';
import { writeFileSync, readFileSync } from 'node:fs';
import { zlibAsync } from '@gfx/zopfli';
import { fileURLToPath } from 'node:url';
import { strict as assert } from 'node:assert';
import {
  lines,
  voices,
  hands,
  sets,
  opening,
  quote,
  chords,
  idleAnswer,
  busyBridge,
} from '../src/audio/music.js';
import { whistle } from '../src/audio/whistle.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const dest = root + 'art/music';
const check = process.argv.includes('--check');
assert.ok(
  process.argv.slice(2).every((arg) => arg === '--check'),
  'Usage: node build/pack-audio.mjs [--check]',
);
// All score rows share a printable ASCII decoder. Reserve "t" as the separator.
function table(rows) {
  const data = rows.map((row) => {
    assert.ok(row.every((n) => Number.isInteger(n) && n >= 0 && n + 40 < 't'.charCodeAt(0)));
    return String.fromCharCode(...row.map((n) => n + 40));
  });
  return JSON.stringify(data.join('t')) + '.split("t").map(s=>[...s].map(c=>c.charCodeAt()-40))';
}
const rows = table([opening, whistle, quote, ...sets, ...hands, ...lines, ...voices, ...chords]);
const bundle = await build({
  entryPoints: [root + 'src/audio/game.js'],
  format: 'esm',
  bundle: true,
  dropLabels: ['audit'],
  write: false,
  plugins: [
    {
      name: 'score',
      setup(ctx) {
        // Omit human-readable notation and cue names from the game.
        ctx.onLoad({ filter: /\/whistle\.js$/ }, () => ({
          contents: 'export {whistle} from "./music.js"',
          resolveDir: root + 'src/audio',
        }));
        ctx.onLoad({ filter: /\/music\.js$/ }, () => ({
          contents: `export const [opening,whistle,quote,...chords]=${rows},
            sets=chords.splice(0,${sets.length}),
            hands=chords.splice(0,${hands.length}),
            lines=chords.splice(0,${lines.length}),voices=chords.splice(0,${voices.length}),
            idleAnswer=${idleAnswer},busyBridge=${busyBridge}`,
        }));
      },
    },
  ],
});
// Keep the instruments separate so shared expressions can compress together.
// A single kind of block declaration lets Terser join adjacent bindings.
// Only change keyword tokens. The score itself is a string of arbitrary text.
const source = bundle.outputFiles[0].text;
let start = 0,
  normalized = '';
for (const token of tokenizer(source, syntax)) {
  if (token.type.keyword !== 'const') continue;
  normalized += source.slice(start, token.start) + 'let';
  start = token.end;
}
const minified = await minify(normalized + source.slice(start), {
  ...settings,
  compress: { passes: 3, reduce_funcs: false },
});
const ordered = arrange(await align(minified.code));
// The native deflater can rank synonyms differently across platforms.
// A check re-parses both sides, comparing every statement, binding and
// literal after the same local-name normalization used by the optimizer.
const existing = check ? readFileSync(dest) : undefined;
const code = await align(ordered, fitAudio, existing && inflateSync(existing).toString());
const loader = await minify(readFileSync(root + 'src/runtime/sound.js', 'utf8'), { module: true });
const bank = existing ?? (await zlibAsync(Buffer.from(code), { numiterations: 70 }));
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
