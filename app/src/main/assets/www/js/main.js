'use strict';
// ===== التحكم بالشاشات، اللمس، الشبكة، الحلقة الرئيسية =====

const IN_APP = !!window.Android;
const IS_LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const WEB_GUEST = !IN_APP && location.protocol.startsWith('http') && !IS_LOCAL; // فتح اللعبة من متصفح على تلفون المضيف
const PORT = 8765;
const STEP = 1 / 60;
const $ = id => document.getElementById(id);
if (!IN_APP) document.body.classList.add('web');

const cv = $('cv');
const store = { get(k, d) { try { const v = localStorage.getItem('sira_' + k); return v == null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('sira_' + k, v); } catch (e) { } } };
// رسوم 3D، وإذا التلفون ما يدعمها نرجع للرسوم الخفيفة
let USE3D = store.get('gfx', '3d') === '3d' && !!window.View3D;
let view;
try { view = USE3D ? new View3D($('cv3'), cv) : new View(cv); } catch (e) { USE3D = false; view = new View(cv); }
if (!USE3D) $('cv3').style.display = 'none';
function preview(c, s, col) { if (USE3D && window.drawSkinPreview3D && drawSkinPreview3D(c, s, col)) return; drawSkinPreview(c, s, col); }
let ambOn = store.get('amb', '1') === '1';

let myName = store.get('name', '');
let mySkin = +store.get('skin', Math.floor(Math.random() * SKINS.length)) % SKINS.length;
let screen = 'menu';
let mode = null; // 'host' | 'solo' | 'client'
let world = null, hostNet = null, client = null;
let demo = null;

// ---------------- الشاشات ----------------
function show(name) {
  screen = name;
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === 's-' + name));
  $('pauseBtn').style.display = name === 'game' ? 'block' : 'none';
}
let toastT = 0;
function toast(msg, ms, good) { const t = $('toast'); t.textContent = msg; t.style.background = good ? '#3a9d5d' : '#ff5a4e'; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms || 2600); }

function refreshSkin() {
  $('skinName').textContent = SKINS[mySkin].n;
  preview($('skinCv'), mySkin, null);
  if (!$('nameIn').value) $('nameIn').placeholder = SKINS[mySkin].n;
}
function playerName() { const v = $('nameIn').value.trim(); return v || SKINS[mySkin].n; }

$('nameIn').value = myName;
$('nameIn').addEventListener('input', () => store.set('name', $('nameIn').value.trim()));
$('skPrev').onclick = () => { mySkin = (mySkin + SKINS.length - 1) % SKINS.length; store.set('skin', mySkin); refreshSkin(); SFX.init(); SFX.pick(); };
$('skNext').onclick = () => { mySkin = (mySkin + 1) % SKINS.length; store.set('skin', mySkin); refreshSkin(); SFX.init(); SFX.pick(); };
$('bHelp').onclick = () => show('help');
$('helpBack').onclick = () => show('menu');
$('bMute').onclick = () => { SFX.setMuted(!SFX.muted); $('bMute').textContent = SFX.muted ? '🔇' : '🔊'; store.set('mute', SFX.muted ? 1 : 0); };
if (store.get('mute', 0) == 1) { SFX.setMuted(true); $('bMute').textContent = '🔇'; }
function ambLabel() { const t = ambOn ? '🏙️ أصوات الحارة' : '🏙️ بلا أصوات الحارة'; $('bAmb').textContent = t; $('bAmb2').textContent = t; }
$('bAmb').onclick = $('bAmb2').onclick = () => { ambOn = !ambOn; store.set('amb', ambOn ? '1' : '0'); ambLabel(); };
ambLabel();
$('bGfx').textContent = USE3D ? 'رسوم 3D' : 'رسوم خفيفة';
$('bGfx').onclick = () => { store.set('gfx', USE3D ? '2d' : '3d'); location.reload(); };
document.addEventListener('pointerdown', () => SFX.init(), { capture: true });
document.addEventListener('touchstart', () => SFX.init(), { capture: true, passive: true });

if (WEB_GUEST) {
  $('bHost').style.display = 'none'; $('bSolo').style.display = 'none';
  $('bJoin').textContent = 'ادخل للمعركة';
}

// ---------------- التحكم (لمس + كيبورد) ----------------
const input = { mx: 0, h: 0, hp: 0, j: 0, g: 0 };
const keys = {};
const touch = { joy: null, jx: 0, jy: 0, kx: 0, ky: 0, jumped: false, btn: {} };

function ctrlLayout() {
  const W = view.cw, H = view.ch;
  const R = Math.max(32, Math.min(60, Math.min(W, H) * 0.1));
  return {
    R,
    jump: { x: W - R * 1.55, y: H - R * 1.45, r: R * 1.12, label: 'قفز', key: 'jump' },
    hit: { x: W - R * 4.0, y: H - R * 1.2, r: R, label: 'ضرب', key: 'hit' },
    grab: { x: W - R * 2.45, y: H - R * 3.55, r: R * 0.86, label: 'مسك', key: 'grab' },
  };
}

function pressBtn(k) {
  if (k === 'jump') input.j++;
  else if (k === 'hit') { input.hp++; input.h = 1; }
  else if (k === 'grab') input.g++;
  sendInputNow();
}
function releaseBtn(k) { if (k === 'hit') { input.h = 0; sendInputNow(); } }

function btnAt(x, y) {
  const L = ctrlLayout();
  for (const b of [L.jump, L.hit, L.grab]) if (Math.hypot(x - b.x, y - b.y) < b.r * 1.3) return b.key;
  return null;
}

cv.addEventListener('touchstart', e => {
  if (screen !== 'game') return;
  e.preventDefault();
  for (const t of e.changedTouches) {
    const x = t.clientX, y = t.clientY;
    const b = btnAt(x, y);
    if (b) { touch.btn[t.identifier] = b; pressBtn(b); continue; }
    if (x < view.cw * 0.5 && touch.joy == null) { touch.joy = t.identifier; touch.jx = x; touch.jy = y; touch.kx = x; touch.ky = y; touch.jumped = false; }
  }
}, { passive: false });
cv.addEventListener('touchmove', e => {
  if (screen !== 'game') return;
  e.preventDefault();
  const R = ctrlLayout().R;
  for (const t of e.changedTouches) {
    if (t.identifier === touch.joy) {
      let dx = t.clientX - touch.jx, dy = t.clientY - touch.jy;
      const d = Math.hypot(dx, dy), max = R * 1.1;
      if (d > max) { touch.jx += dx * (1 - max / d); touch.jy += dy * (1 - max / d); dx = t.clientX - touch.jx; dy = t.clientY - touch.jy; }
      touch.kx = t.clientX; touch.ky = t.clientY;
      const mx = Math.abs(dx) < R * 0.18 ? 0 : Math.max(-1, Math.min(1, dx / (R * 0.75)));
      if (mx !== input.mx) { input.mx = mx; sendInputSoon(); }
      if (dy < -R * 0.75 && !touch.jumped) { touch.jumped = true; pressBtn('jump'); }
      if (dy > -R * 0.4) touch.jumped = false;
    } else if (touch.btn[t.identifier] !== undefined) {
      const b = btnAt(t.clientX, t.clientY), old = touch.btn[t.identifier];
      if (b && b !== old) { releaseBtn(old); touch.btn[t.identifier] = b; pressBtn(b); }
    }
  }
}, { passive: false });
const touchEnd = e => {
  if (screen !== 'game') return;
  e.preventDefault();
  for (const t of e.changedTouches) {
    if (t.identifier === touch.joy) { touch.joy = null; input.mx = 0; sendInputNow(); }
    if (touch.btn[t.identifier] !== undefined) {
      const k = touch.btn[t.identifier]; delete touch.btn[t.identifier];
      if (!Object.values(touch.btn).includes(k)) releaseBtn(k);
    }
  }
};
cv.addEventListener('touchend', touchEnd, { passive: false });
cv.addEventListener('touchcancel', touchEnd, { passive: false });

addEventListener('keydown', e => {
  if (screen !== 'game' || e.repeat || document.activeElement.tagName === 'INPUT') return;
  const k = e.key.toLowerCase(); keys[k] = 1;
  if (['arrowup', 'w', ' '].includes(k)) pressBtn('jump');
  if (['j', 'z'].includes(k)) pressBtn('hit');
  if (['k', 'x'].includes(k)) pressBtn('grab');
  if (k === 'escape') pauseGame();
  keyMove();
});
addEventListener('keyup', e => {
  const k = e.key.toLowerCase(); keys[k] = 0;
  if (['j', 'z'].includes(k)) releaseBtn('hit');
  keyMove();
});
function keyMove() {
  if (touch.joy != null) return;
  const mx = ((keys['arrowright'] || keys['d']) ? 1 : 0) - ((keys['arrowleft'] || keys['a']) ? 1 : 0);
  if (mx !== input.mx) { input.mx = mx; sendInputNow(); }
}

function drawControls() {
  const g = view.ctx, L = ctrlLayout();
  g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  g.textAlign = 'center';
  const held = new Set(Object.values(touch.btn));
  for (const b of [L.jump, L.hit, L.grab]) {
    const on = held.has(b.key) || (b.key === 'hit' && input.h);
    g.fillStyle = on ? 'rgba(255,210,63,0.55)' : 'rgba(20,14,34,0.38)';
    g.strokeStyle = on ? '#ffd23f' : 'rgba(255,255,255,0.45)'; g.lineWidth = 2.5;
    g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.font = `${Math.round(b.r * 0.52)}px ${FONT_FUN}`;
    g.fillText(b.label, b.x, b.y + b.r * 0.2);
  }
  // عصا الحركة
  const R = L.R;
  const jx = touch.joy != null ? touch.jx : R * 2, jy = touch.joy != null ? touch.jy : view.ch - R * 1.8;
  g.globalAlpha = touch.joy != null ? 0.9 : 0.4;
  g.fillStyle = 'rgba(20,14,34,0.35)'; g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 2.5;
  g.beginPath(); g.arc(jx, jy, R * 1.1, 0, 7); g.fill(); g.stroke();
  const kx = touch.joy != null ? touch.kx : jx, ky = touch.joy != null ? touch.ky : jy;
  const dx = kx - jx, dy = ky - jy, d = Math.hypot(dx, dy), m = Math.min(1, R * 1.1 / (d || 1));
  g.fillStyle = 'rgba(255,255,255,0.75)'; g.beginPath(); g.arc(jx + dx * m, jy + dy * m, R * 0.48, 0, 7); g.fill();
  g.globalAlpha = 1;
  // شحن الشلوت
  if (world || client) {
    const me = currentRender && currentRender.p.find(p => p.id === view.me);
    if (me && me.charge >= 0) {
      const f = Math.min(1, me.charge / 1.0);
      g.strokeStyle = f >= 1 ? '#ff4b4b' : '#ffd23f'; g.lineWidth = 6;
      g.beginPath(); g.arc(L.hit.x, L.hit.y, L.hit.r + 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f); g.stroke();
    }
  }
}

// ---------------- إرسال الإدخال (للضيف) ----------------
let lastSent = 0, sendPending = false;
function sendInputNow() { if (mode === 'client' && client && client.ready) { client.send({ t: 'in', mx: +input.mx.toFixed(2), h: input.h, hp: input.hp, j: input.j, g: input.g }); lastSent = performance.now(); sendPending = false; } }
function sendInputSoon() { sendPending = true; }

// ---------------- الشبكة: المضيف ----------------
class HostNet {
  constructor(url, h) {
    this.h = h; this.ws = new WebSocket(url);
    this.ws.onopen = () => { this.ws.send('@host'); h.open && h.open(); };
    this.ws.onmessage = ev => {
      const s = ev.data, c = s[0];
      if (c === 'c') { const i = s.indexOf('|', 2); const id = +s.slice(2, i); let m; try { m = JSON.parse(s.slice(i + 1)); } catch (e) { return; } h.msg(id, m); }
      else if (c === 'j') h.join && h.join(+s.slice(2));
      else if (c === 'l') h.leave(+s.slice(2));
    };
    this.ws.onclose = () => h.close && h.close();
    this.ws.onerror = () => { };
  }
  all(o) { if (this.ws.readyState === 1) this.ws.send('a|' + JSON.stringify(o)); }
  to(id, o) { if (this.ws.readyState === 1) this.ws.send('o|' + id + '|' + JSON.stringify(o)); }
  close() { try { this.ws.onclose = null; this.ws.close(); } catch (e) { } }
}

let pendingEv = [], stepCount = 0, acc = 0, nextBotId = 1000;

function hostLobbyMsg() {
  return { t: 'lobby', ph: world.phase, ps: world.players.map(p => ({ id: p.id, n: p.name, s: p.skin, c: p.col, b: p.bot ? 1 : 0 })) };
}
function setMetaFrom(ps) {
  view.meta = {};
  for (const p of ps) view.meta[p.id] = { name: p.n, skin: p.s, col: p.c, bot: p.b };
}
function syncLobby() {
  const m = hostLobbyMsg();
  setMetaFrom(m.ps);
  renderPlayers($('hostPlayers'), m.ps, true);
  if (hostNet) hostNet.all(m);
  $('bStart').disabled = world.players.length < 2;
}

function renderPlayers(el, ps, canKick) {
  el.innerHTML = '';
  for (const p of ps) {
    const d = document.createElement('div'); d.className = 'pcard'; d.style.borderBottomColor = PCOL[p.c % 8];
    const c = document.createElement('canvas'); d.appendChild(c);
    const n = document.createElement('div'); n.className = 'nm'; n.textContent = (p.b ? '🤖 ' : '') + p.n; n.style.color = PCOL[p.c % 8]; d.appendChild(n);
    if (canKick && p.b) { const x = document.createElement('button'); x.className = 'x'; x.textContent = '✕'; x.onclick = () => { world.removePlayer(p.id); syncLobby(); }; d.appendChild(x); }
    el.appendChild(d);
    requestAnimationFrame(() => preview(c, p.s, p.c));
  }
}

const BOT_NAMES = ['أبو جاسم', 'حجي سعدون', 'أستاذ رعد', 'أبو كرش', 'حمّودي', 'أبو صطيف'];
function addBot() {
  if (world.players.length >= G.MAX_PLAYERS) { toast('الغرفة متروسة'); return; }
  const used = new Set(world.players.map(p => p.skin));
  let s = Math.floor(Math.random() * SKINS.length);
  for (let k = 0; k < SKINS.length && used.has(s); k++) s = (s + 1) % SKINS.length;
  world.addPlayer(nextBotId++, BOT_NAMES[s], s, true);
  syncLobby();
}
function removeBot() {
  const bots = world.players.filter(p => p.bot);
  if (bots.length) { world.removePlayer(bots[bots.length - 1].id); syncLobby(); }
}
$('bBotPlus').onclick = addBot;
$('bBotMinus').onclick = removeBot;

function startHosting(offline) {
  myName = playerName(); store.set('name', $('nameIn').value.trim());
  mode = offline ? 'solo' : 'host';
  world = new World();
  world.addPlayer(0, myName, mySkin, false);
  view.me = 0;
  $('hostTitle').textContent = offline ? 'تدريب ويا البوتات' : 'الغرفة مفتوحة';
  if (offline) {
    $('hostHint').innerHTML = 'ضيف بوتات وابدأ. البوتات تتعارك مثل الشلة بالضبط 😄';
    addBot(); addBot(); addBot();
  } else {
    let ips = '';
    if (IN_APP) {
      ips = Android.startHost(myName) || '';
      if (ips.startsWith('ERR')) { toast('ما گدرت أفتح الغرفة: ' + ips.slice(4)); mode = null; world = null; return; }
    } else ips = location.hostname;
    const list = ips.split(',').filter(Boolean);
    $('hostHint').innerHTML =
      'خلّي الشلة يتصلون بنقطة الاتصال (الهوتسبوت) مالتك أو بنفس الواي فاي، ويفتحون اللعبة ويدوسون «انضم لغرفة».' +
      '<br>اللي ما عنده اللعبة يكتب هذا بالمتصفح:' +
      list.map(ip => `<div class="ipbox">http://${ip}:${PORT}</div>`).join('');
    const url = IN_APP ? `ws://127.0.0.1:${PORT}/ws` : `ws://${location.host}/ws`;
    hostNet = new HostNet(url, {
      open() { },
      msg(id, m) {
        if (!world) return;
        if (m.t === 'hello') {
          if (world.players.length >= G.MAX_PLAYERS) { hostNet.to(id, { t: 'full' }); return; }
          world.addPlayer(id, String(m.name || 'لاعب').slice(0, 12), (m.skin | 0) % SKINS.length, false);
          hostNet.to(id, { t: 'welcome', id });
          syncLobby();
          if (world.phase !== 'lobby') hostNet.to(id, { t: 'start' });
          toast('دخل ' + String(m.name || 'لاعب').slice(0, 12) + ' 👋', 1600, true);
        } else if (m.t === 'in') {
          world.inp[id] = { mx: Math.max(-1, Math.min(1, +m.mx || 0)), h: m.h ? 1 : 0, hp: m.hp | 0, j: m.j | 0, g: m.g | 0 };
        }
      },
      leave(id) {
        if (!world) return;
        const p = world.get(id);
        if (p) { toast('طلع ' + p.name, 1600); world.removePlayer(id); syncLobby(); }
      },
      close() { if (mode === 'host') { toast('انقطع سيرفر الغرفة'); } },
    });
  }
  syncLobby();
  show('host');
}

function stopHosting() {
  if (hostNet) { hostNet.all({ t: 'hostgone' }); const h = hostNet; setTimeout(() => h.close(), 150); hostNet = null; }
  if (IN_APP && mode === 'host') { try { Android.stopHost(); } catch (e) { } }
  world = null; mode = null;
}

$('bHost').onclick = () => startHosting(false);
$('bSolo').onclick = () => startHosting(true);
$('hostBack').onclick = () => { stopHosting(); show('menu'); };
$('bStart').onclick = () => {
  if (world.players.length < 2) { toast('تحتاج اثنين على الأقل، ضيف بوت'); return; }
  world.startMatch();
  pendingEv = []; acc = 0;
  if (hostNet) hostNet.all({ t: 'start' });
  show('game');
};

// ---------------- الشبكة: الضيف ----------------
class ClientNet {
  constructor(url, h) {
    this.h = h; this.ready = false;
    this.ws = new WebSocket(url);
    this.timer = setTimeout(() => { if (!this.ready) { this.fail = true; try { this.ws.close(); } catch (e) { } h.fail(); } }, 4500);
    this.ws.onopen = () => { this.ready = true; clearTimeout(this.timer); h.open(); };
    this.ws.onmessage = ev => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } h.msg(m); };
    this.ws.onclose = () => { clearTimeout(this.timer); if (this.ready && !this.closing) h.lost(); else if (!this.ready && !this.fail) h.fail(); };
    this.ws.onerror = () => { };
  }
  send(o) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify(o)); }
  close() { this.closing = true; try { this.ws.close(); } catch (e) { } }
}

let snaps = [], evq = [], clockOff = null, connecting = false;

function connectTo(host) {
  if (connecting) return;
  host = host.trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (!host) { toast('اكتب رقم المضيف'); return; }
  if (!host.includes(':')) host += ':' + PORT;
  myName = playerName(); store.set('name', $('nameIn').value.trim());
  store.set('lastip', host.split(':')[0]);
  connecting = true;
  toast('جاري الاتصال…', 4000, true);
  mode = 'client'; snaps = []; evq = []; clockOff = null; view.me = null;
  client = new ClientNet(`ws://${host}/ws`, {
    open() { connecting = false; client.send({ t: 'hello', name: myName, skin: mySkin }); },
    fail() { connecting = false; mode = null; client = null; toast('ما لگيت الغرفة، تأكد إنك على نفس الشبكة'); },
    lost() { connecting = false; mode = null; client = null; show('menu'); toast('انقطع الاتصال بالمضيف'); },
    msg(m) {
      if (m.t === 'welcome') { view.me = m.id; $('toast').classList.remove('on'); show('wait'); }
      else if (m.t === 'full') { toast('الغرفة متروسة'); client.close(); client = null; mode = null; }
      else if (m.t === 'lobby') {
        setMetaFrom(m.ps); renderPlayers($('waitPlayers'), m.ps, false);
        if (m.ph === 'lobby' && screen === 'game') show('wait');
      }
      else if (m.t === 'start') { snaps = []; evq = []; clockOff = null; show('game'); }
      else if (m.t === 's') onSnap(m);
      else if (m.t === 'hostgone') { client.close(); client = null; mode = null; show('menu'); toast('المضيف سكّر الغرفة'); }
    },
  });
}

function onSnap(m) {
  const now = performance.now() / 1000;
  const off = now - m.rt;
  if (clockOff === null || off < clockOff) clockOff = off; else clockOff += (off - clockOff) * 0.02;
  const rs = snapToRender(m);
  rs.rt = m.rt;
  snaps.push(rs);
  if (snaps.length > 40) snaps.shift();
  if (m.ev) for (const e of m.ev) evq.push({ rt: m.rt, e });
}

const lerp = (a, b, f) => a + (b - a) * f;
function lerpAng(a, b, f) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * f; }

function clientRender() {
  if (!snaps.length) return null;
  const rt = performance.now() / 1000 - clockOff - 0.1;
  while (evq.length && evq[0].rt <= rt) view.onEvent(evq.shift().e);
  let a = snaps[0], b = null;
  for (let i = 0; i < snaps.length; i++) { if (snaps[i].rt <= rt) a = snaps[i]; else { b = snaps[i]; break; } }
  if (!b || a === b) return a;
  const f = Math.max(0, Math.min(1, (rt - a.rt) / (b.rt - a.rt || 1)));
  const out = Object.assign({}, b);
  out.p = b.p.map(pb => {
    const pa = a.p.find(q => q.id === pb.id);
    if (!pa || Math.abs(pa.x - pb.x) > 300 || Math.abs(pa.y - pb.y) > 300) return pb;
    return Object.assign({}, pb, { x: lerp(pa.x, pb.x, f), y: lerp(pa.y, pb.y, f), rot: lerpAng(pa.rot, pb.rot, f), vx: lerp(pa.vx, pb.vx, f) });
  });
  out.it = b.it.map(ib => {
    const ia = a.it.find(q => q.id === ib.id);
    if (!ia) return ib;
    return Object.assign({}, ib, { x: lerp(ia.x, ib.x, f), y: lerp(ia.y, ib.y, f), rot: lerpAng(ia.rot, ib.rot, f) });
  });
  return out;
}

// ---------------- شاشة الانضمام ----------------
let scanTimer = 0;
$('bJoin').onclick = () => {
  if (WEB_GUEST) { connectTo(location.host); return; }
  show('join');
  $('ipIn').value = IN_APP ? '' : (IS_LOCAL ? location.host : store.get('lastip', ''));
  scanRooms();
};
$('joinBack').onclick = () => { clearTimeout(scanTimer); show('menu'); };
$('bConnect').onclick = () => connectTo($('ipIn').value);
$('waitBack').onclick = () => { if (client) client.close(); client = null; mode = null; show('menu'); };

function scanRooms() {
  clearTimeout(scanTimer);
  if (screen !== 'join') return;
  const el = $('rooms');
  let data = { hosts: [], gw: '' };
  if (IN_APP) { try { data = JSON.parse(Android.scan()); } catch (e) { } }
  el.innerHTML = '';
  for (const h of data.hosts) {
    const r = document.createElement('div'); r.className = 'room';
    r.innerHTML = `<b></b><span>${h.ip}</span>`; r.querySelector('b').textContent = 'غرفة ' + h.name;
    r.onclick = () => connectTo(h.ip + ':' + (h.port || PORT));
    el.appendChild(r);
  }
  if (!data.hosts.length) {
    const d = document.createElement('div'); d.className = 'hint'; d.style.textAlign = 'center';
    d.textContent = IN_APP ? 'ندوّر على غرف… 🔎' : 'اكتب رقم المضيف وادخل';
    el.appendChild(d);
    if (data.gw && !$('ipIn').value) $('ipIn').value = data.gw;
  }
  if (IN_APP) scanTimer = setTimeout(scanRooms, 1000);
}

// ---------------- الإيقاف والرجوع ----------------
function pauseGame() { if (screen === 'game') show('pause'); }
$('pauseBtn').onclick = pauseGame;
$('bResume').onclick = () => show('game');
$('bQuit').onclick = () => { leaveGame(); };
function leaveGame() {
  if (mode === 'client') { if (client) client.close(); client = null; mode = null; show('menu'); }
  else { stopHosting(); show('menu'); }
}
window.onBack = function () {
  if (screen === 'menu') return 'exit';
  if (screen === 'game') { pauseGame(); return 'ok'; }
  if (screen === 'pause') { show('game'); return 'ok'; }
  if (screen === 'host') { stopHosting(); show('menu'); return 'ok'; }
  if (screen === 'wait') { $('waitBack').onclick(); return 'ok'; }
  show('menu'); return 'ok';
};

// ---------------- خلفية القائمة: بوتات تتعارك ----------------
function makeDemo() {
  demo = new World();
  const skins = [0, 3, 1, 4];
  skins.forEach((s, i) => demo.addPlayer(500 + i, SKINS[s].n, s, true));
  demo.startMatch();
  demo.phase = 'play';
  demo.meta = {};
  demo.players.forEach(p => demo.meta[p.id] = { name: p.name, skin: p.skin, col: p.col });
}

// ---------------- الحلقة ----------------
let last = performance.now(), currentRender = null;
function frame(ts) {
  const dt = Math.min(0.05, Math.max(0, (ts - last) / 1000)); last = ts;
  let rs = null;
  const hosting = (mode === 'host' || mode === 'solo') && world;
  const inGame = screen === 'game' || screen === 'pause';

  if (hosting && world.phase !== 'lobby' && !(mode === 'solo' && screen === 'pause')) {
    acc += dt;
    let n = 0;
    while (acc >= STEP && n < 5) {
      world.inp[0] = input;
      world.step(STEP);
      for (const e of world.takeEvents()) { view.onEvent(e); pendingEv.push(e); }
      stepCount++; n++;
      if (hostNet && stepCount % 2 === 0) {
        const s = world.snapshot(); s.rt = performance.now() / 1000; s.ev = pendingEv; pendingEv = [];
        hostNet.all(s);
      }
      acc -= STEP;
    }
    if (n >= 5) acc = 0;
    if (!hostNet) pendingEv = [];
    if (world.phase === 'lobby') { syncLobby(); show('host'); }
  }

  if (inGame && hosting) rs = worldToRender(world);
  else if (inGame && mode === 'client') rs = clientRender();

  if (rs) {
    currentRender = rs;
    view.drawDemo = false;
    view.draw(rs, dt);
    if (screen === 'game') drawControls();
  } else {
    // القائمة: معركة بوتات بالخلفية
    if (!demo) makeDemo();
    demo.step(dt);
    demo.takeEvents();
    if (demo.phase === 'lobby' || demo.phase === 'matchEnd') makeDemo();
    const savedMeta = view.meta, savedMe = view.me;
    view.meta = demo.meta; view.me = null;
    const drs = worldToRender(demo); drs.ph = 'play';
    view.drawDemo = true;
    view.draw(drs, dt);
    view.meta = savedMeta; view.me = savedMe;
    if (screen === 'menu' && !USE3D && Math.floor(ts / 100) % 3 === 0) preview($('skinCv'), mySkin, null);
  }

  SFX.ambient(inGame && rs ? rs.env : null, ambOn, dt);
  if (mode === 'client' && client && client.ready && (sendPending || performance.now() - lastSent > 100)) sendInputNow();
  requestAnimationFrame(frame);
}

addEventListener('resize', () => { view.resize(); });
document.fonts && document.fonts.load('40px Lalezar', 'صراع').then(() => { refreshSkin(); });
refreshSkin();
requestAnimationFrame(frame);
