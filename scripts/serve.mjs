import http from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname, join, normalize } from 'node:path'; import { fileURLToPath } from 'node:url';
const dir = fileURLToPath(new URL('../dist/', import.meta.url)), port = Number(process.env.PORT || 4173);
const T = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8' };
http.createServer(async (q, r) => {
  let p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (p.endsWith('/')) p += 'index.html';
  try { const b = await readFile(join(dir, p)); r.writeHead(200, { 'content-type': T[extname(p)] || 'application/octet-stream' }); r.end(b); }
  catch { r.writeHead(404, { 'content-type': 'text/html; charset=utf-8' }); r.end(await readFile(join(dir, '404.html')).catch(() => '404')); }
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/`));
