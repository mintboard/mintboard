// Solo per provare la pagina in locale: node motore-web/prove/servi.mjs [porta] → http://127.0.0.1:4863/?dati=prove/giochi/maree/aspetto.json
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { rotteStanze } from '../../dashboard/stanze.mjs';
const base = path.join(import.meta.dirname, '..'), T = { '.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript', '.json': 'application/json' };
const rotte = rotteStanze(async (req) => { const p = []; for await (const c of req) p.push(c); return Buffer.concat(p); });
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'), f = path.join(base, decodeURIComponent(u.pathname) === '/' ? 'index.html' : decodeURIComponent(u.pathname)), r = rotte[`${req.method} ${u.pathname}`];
  if (r) { try { res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(await r(req, u.searchParams))); } catch (e) { res.writeHead(e.status || 500).end(JSON.stringify({ errore: e.message })); } return; }
  if (!f.startsWith(base) || !fs.existsSync(f)) return res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream', 'Content-Encoding': 'br' }).end(zlib.brotliCompressSync(fs.readFileSync(f)));
}).listen(Number(process.argv[2]) || 4863, '127.0.0.1', () => console.log('pronto'));
