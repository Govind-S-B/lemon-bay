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
  answers,
  lines,
  voices,
  hands,
  sets,
  slots,
  entries,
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
// Encode the numeric tables together. Each group is a set of rows.
function table(groups) {
  const chars = groups
    .map((rows) =>
      rows
        .map((row) => {
          assert.ok(row.every((n) => Number.isInteger(n) && n >= 0 && n + 40 < 116));
          return String.fromCharCode(...row.map((n) => n + 40));
        })
        .join('t'),
    )
    .join('u');
  return (
    JSON.stringify(chars) +
    '.split("u").map(group=>group.split("t").map(s=>[...s].map(c=>c.charCodeAt()-40)))'
  );
}
// Drop every quoted duplicate while preserving the identity of its
// slot and every reference to it, including alternate replies.
const used = [...new Set(slots)];
const index = (n) => used.indexOf(slots[n]);
const rows = table([
  [whistle, slots.map(index), answers.map(index), entries],
  hands,
  used.map((i) => lines[i]),
  sets,
  voices,
  chords,
]);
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
          contents: `export const [[whistle,slots,answers,entries],hands,lines,sets,voices,chords]=${rows},quoteFrom=${quote[0]},quoteTo=${index(quote[1])},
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
  compress: { passes: 3, reduce_funcs: false, keep_fargs: false },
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
// Count the bank and the whole standalone loader. Keep another 64 bytes
// in reserve for passing the town reading and save identifier from the UI.
const cost = bank.length + Buffer.byteLength(loader.code);
console.log(
  'Packed synthesis, scores, director and game adapter',
  bank.length,
  'bytes. With standalone loader',
  cost,
  'bytes. With 64-byte integration reserve',
  cost + 64,
);
assert.ok(cost + 64 < 5000, 'Audio must remain below 5,000 bytes');
if (!check) writeFileSync(dest, bank);
