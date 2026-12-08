// سيرفر تجريبي على الكمبيوتر: نفس بروتوكول السيرفر اللي يشتغل داخل تلفون المضيف
// node tools/devserver.js  ثم افتح http://localhost:8765
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const ROOT = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'www');
const PORT = +process.env.PORT || 8765;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png' };

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  const f = path.join(ROOT, path.normalize(p));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (err, data) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
    res.end(data);
  });
});

const wss = new WebSocketServer({ server, path: '/ws' });
let host = null, nextId = 1;
const clients = new Map();

wss.on('connection', (ws, req) => {
  const loop = /^(::1|127\.0\.0\.1|::ffff:127\.0\.0\.1)$/.test(req.socket.remoteAddress);
  let id = null;
  ws.on('message', (buf) => {
    const msg = buf.toString();
    if (ws === host) {
      const c = msg[0];
      if (c === 'a') { const pl = msg.slice(2); for (const cw of clients.values()) if (cw.readyState === 1) cw.send(pl); }
      else if (c === 'o') { const i = msg.indexOf('|', 2); const to = clients.get(+msg.slice(2, i)); if (to && to.readyState === 1) to.send(msg.slice(i + 1)); }
      else if (c === 'k') { const to = clients.get(+msg.slice(2)); if (to) to.close(); }
      return;
    }
    if (id === null) {
      if (msg === '@host' && loop) {
        if (host) try { host.close(); } catch (e) { }
        host = ws; return;
      }
      id = nextId++; clients.set(id, ws);
      if (host && host.readyState === 1) host.send('j|' + id);
    }
    if (host && host.readyState === 1) host.send('c|' + id + '|' + msg);
  });
  ws.on('close', () => {
    if (ws === host) { host = null; for (const cw of clients.values()) try { cw.send('{"t":"hostgone"}'); } catch (e) { } return; }
    if (id !== null) { clients.delete(id); if (host && host.readyState === 1) host.send('l|' + id); }
  });
});

server.listen(PORT, () => console.log('dev server on http://localhost:' + PORT));
