/* Local dev server: static files + /api/* routed to the same handlers Vercel runs.  node dev-server.js  (reads .env if present) */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
try { fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split('\n').forEach(l => { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && !process.env[m[1]] && m[2]) process.env[m[1]] = m[2]; }); } catch (e) { /* no .env */ }
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.onnx': 'application/octet-stream' };
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x'), p = decodeURIComponent(url.pathname);
  if (p.startsWith('/api/')) {
    const name = p.slice(5).replace(/[^a-z]/g, '');
    const file = path.join(__dirname, 'api', name + '.js');
    if (name && fs.existsSync(file)) return require(file)(req, res);
    res.statusCode = 404; return res.end('{"error":"not_found"}');
  }
  let f = path.normalize(path.join(__dirname, p === '/' ? 'index.html' : p));
  if (!f.startsWith(__dirname) || /[\\/]\.env|[\\/]api[\\/]/.test(f)) { res.statusCode = 403; return res.end(); }
  fs.readFile(f, (e, d) => { if (e) { res.statusCode = 404; return res.end('not found'); } res.setHeader('Content-Type', TYPES[path.extname(f)] || 'application/octet-stream'); res.end(d); });
}).listen(process.env.PORT || 8000, () => console.log('BASIRA dev server on http://localhost:' + (process.env.PORT || 8000)));
