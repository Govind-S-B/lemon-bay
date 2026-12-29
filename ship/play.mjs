// Loopback preview. A missing Brotli decoder in the client is fine.
import { hash } from 'node:crypto';
import { createServer } from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { brotliDecompressSync } from 'node:zlib';
import { extname, join, relative, sep } from 'node:path';

const types = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.html': 'text/html',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain',
  '.LICENSE': 'text/plain',
};
const root = import.meta.dirname,
  files = new Map();
for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue;
  const file = join(entry.parentPath, entry.name);
  const route = '/' + relative(root, file).split(sep).join('/').replace(/\.br$/, '');
  const mime = types[extname(route)];
  // Each release directory has fixed contents. A weak validator lets both
  // encodings reuse their cached body until the next build changes the file.
  if (mime) files.set(route, { mime, file, br: file.endsWith('.br'),
    tag: 'W/"' + hash('sha256', readFileSync(file), 'base64') + '"' });
}

const port = Number(process.argv[2] ?? 4175);
createServer((req, res) => {
  let path = req.url.split('?', 1)[0];
  if (path === '/atelier') return res.writeHead(302, { Location: '/atelier/' + req.url.slice(8) }).end();
  if (path.endsWith('/')) path += 'index.html';
  const item = files.get(path);
  if (!item) return res.writeHead(404).end();
  res.setHeader('Vary', 'Accept-Encoding');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('ETag', item.tag);
  if (req.headers['if-none-match'] === item.tag) return res.writeHead(304).end();
  const accepts = (req.headers['accept-encoding'] || '').split(',');
  const br = item.br && accepts.some((s) => /^\s*br\s*(?:;\s*q=(?!0(?:\.0*)?\s*$)[\d.]+)?\s*$/i.test(s));
  let data = readFileSync(item.file);
  if (item.br && !br) data = brotliDecompressSync(data);
  if (br) res.setHeader('Content-Encoding', 'br');
  res.writeHead(200, {
    'Content-Type': item.mime,
    'Content-Length': data.length,
  });
  res.end(data);
}).listen(port, '127.0.0.1', function () {
  console.log('http://127.0.0.1:' + this.address().port + '/');
});
