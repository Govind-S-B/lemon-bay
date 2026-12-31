import { createServer } from 'node:http';
import { readFile, realpath, stat } from 'node:fs/promises';
import { extname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const preview = process.argv.includes('--preview');
const root = await realpath(fileURLToPath(new URL(preview ? '../dist/' : '../', import.meta.url)));
const port = preview ? 4197 : 4175;
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.avif': 'image/avif', '.png': 'image/png', '.wasm': 'application/wasm',
};

createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end();
  try {
    const url = new URL(req.url, 'http://127.0.0.1');
    const path = decodeURIComponent(url.pathname);
    if (path.split('/').some(part => part.startsWith('.'))) return res.writeHead(404).end();
    let file = join(root, path);
    if ((await stat(file)).isDirectory()) {
      if (!path.endsWith('/')) {
        res.setHeader('Location', url.pathname.replace(/^\/+/, '/') + '/' + url.search);
        return res.writeHead(301).end();
      }
      file = join(file, 'index.html');
    }
    file = await realpath(file);
    if (!file.startsWith(root + sep)) return res.writeHead(404).end();
    const data = await readFile(file);
    res.writeHead(200, {
      'Content-Type': types[extname(file)] || 'application/octet-stream',
      'Content-Length': data.length,
    }).end(req.method === 'HEAD' ? undefined : data);
  } catch {
    res.writeHead(404).end();
  }
}).listen(port, '127.0.0.1', () => console.log('Open http://127.0.0.1:' + port + '/'));
