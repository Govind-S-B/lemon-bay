// Rebuild with WABT 1.0.39 after editing the sources. No build needed to play.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
const path = new URL('../scenery/raster.js', import.meta.url);
const previous = readFileSync(path, 'utf8');
const tmp = mkdtempSync(join(tmpdir(), 'kernels-'));
try {
  const out = join(tmp, 'unit.wasm');
  let i = 0;
  const next = previous.replace(/'AGFzbQ[\w+/=]+'/g, () => {
    const name = 'grain';
    i++;
    execFileSync(process.env.WAT2WASM || 'wat2wasm', [name + '.wat', '-o', out], {
      cwd: import.meta.dirname,
    });
    const data = readFileSync(out);
    if (!WebAssembly.validate(data)) throw Error('Invalid module ' + name);
    console.log(name, data.length);
    return "'" + data.toString('base64') + "'";
  });
  if (i !== 1) throw Error('Missing kernel');
  if (previous !== next) {
    if (process.argv.includes('--check')) throw Error('Run rebuild.mjs');
    writeFileSync(path, next);
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
