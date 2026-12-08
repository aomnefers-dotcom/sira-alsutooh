// ===== الرسم ثلاثي الأبعاد لصراع السطوح =====
// يعتمد على: View, MAP, G, SKINS, PCOL, SFX (من الملفات العادية)
import * as THREE from 'three';
import { M, CLOTH, mesh, canvasTex, makeChar, setExpr, makeItem, plasticTank, chair, pigeonMesh, catMesh, truckMesh, kiteMesh, LOOKS, CENTER, CHAR_SCALE } from './models.js';

const S = 1 / 45;
const X3 = x => (x - 800) * S;
const Y3 = y => (1180 - y) * S;
const DEPTH = 10;

// ---------- أجواء الوقت ----------
const ENVS = {
  dawn: { sky: [[0, '#2d3a66'], [0.55, '#b86f8a'], [1, '#f3b38a']], sun: '#ffb48a', sunI: 1.9, sunDir: [-1, 0.35, 0.5], hemi: ['#b9b8e6', '#6a4a50', 0.65], fog: '#c79aa0', exp: 1.0, win: 0.35, disc: [0.15, 0.78, '#ffd9b0'] },
  noon: { sky: [[0, '#3d8fd6'], [0.6, '#9fd0ee'], [1, '#ece4cc']], sun: '#fff6e6', sunI: 3.0, sunDir: [-0.5, 1.4, 0.7], hemi: ['#d6ebff', '#a8825a', 0.85], fog: '#cfe0ea', exp: 0.95, win: 0, disc: [0.25, 0.12, '#fffbe8'] },
  sunset: { sky: [[0, '#5c4a86'], [0.5, '#e88a66'], [1, '#f6cf96']], sun: '#ffaa70', sunI: 2.8, sunDir: [1, 0.45, 0.55], hemi: ['#ffd2b0', '#5a4048', 0.65], fog: '#e0a27f', exp: 1.0, win: 0.6, disc: [0.85, 0.7, '#fff0c8'] },
  night: { sky: [[0, '#070b1e'], [0.6, '#161c3c'], [1, '#2e2a4e']], sun: '#a9bcff', sunI: 1.3, sunDir: [0.6, 1, 0.6], hemi: ['#5a64a0', '#2a2034', 0.95], fog: '#161a32', exp: 1.15, win: 1.3, disc: [0.8, 0.18, '#f6efd8'], moon: true },
};

function skyTexture(env, wx) {
  return canvasTex(512, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    env.sky.forEach(([p, c]) => gr.addColorStop(p, c)); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    if (env.moon) { for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,255,255,${0.2 + Math.random() * 0.7})`; g.fillRect(Math.random() * w, Math.random() * h * 0.7, 1, 1); } }
    const [sx, sy, col] = env.disc;
    if (wx !== 'rain') {
      const rg = g.createRadialGradient(sx * w, sy * h, 1, sx * w, sy * h, 70); rg.addColorStop(0, col); rg.addColorStop(0.1, col); rg.addColorStop(0.14, 'rgba(255,240,210,0.35)'); rg.addColorStop(1, 'rgba(255,240,210,0)');
      g.fillStyle = rg; g.fillRect(0, 0, w, h);
      if (env.moon) { g.fillStyle = env.sky[1][1]; g.beginPath(); g.arc(sx * w + 4, sy * h - 2, 6, 0, 7); g.fill(); }
    }
    // غيوم
    const cl = env.moon ? 'rgba(70,80,120,0.35)' : wx === 'rain' ? 'rgba(90,95,110,0.8)' : 'rgba(255,255,255,0.55)';
    const n = wx === 'rain' ? 26 : 8;
    for (let i = 0; i < n; i++) {
      const cx = Math.random() * w, cy = h * (0.05 + Math.random() * 0.35), sc = 0.5 + Math.random();
      for (let k = 0; k < 8; k++) { const x = cx + (Math.random() - 0.5) * 80 * sc, y = cy + (Math.random() - 0.5) * 14 * sc, r = (12 + Math.random() * 16) * sc; const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, cl); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2); }
    }
    if (wx === 'rain') { g.fillStyle = 'rgba(60,65,80,0.45)'; g.fillRect(0, 0, w, h); }
    if (wx === 'dust') { g.fillStyle = 'rgba(200,150,90,0.55)'; g.fillRect(0, 0, w, h); }
  });
}

// ---------- الواجهات ----------
function facadeMaps(stone, w, hgt, seed) {
  let sd = seed; const r = () => { sd = (sd * 9301 + 49297) % 233280; return sd / 233280; };
  const cols = Math.max(2, Math.round(w / 3.3)), rows = Math.max(2, Math.floor((hgt - 1.5) / 3.3));
  const W = 512, H = Math.round(512 * hgt / w);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const e = document.createElement('canvas'); e.width = W; e.height = H;
  const g = c.getContext('2d'), ge = e.getContext('2d');
  g.fillStyle = stone; g.fillRect(0, 0, W, H); ge.fillStyle = '#000'; ge.fillRect(0, 0, W, H);
  const bh = 512 / w * 0.33, bw = bh * 2.5;
  for (let y = 0; y < H; y += bh) for (let x = (Math.round(y / bh)) % 2 ? -bw / 2 : 0; x < W; x += bw) {
    g.fillStyle = `rgba(${r() < 0.5 ? '255,250,240' : '90,60,40'},${0.03 + r() * 0.07})`; g.fillRect(x + 1, y + 1, bw - 2, bh - 2);
    g.strokeStyle = 'rgba(90,70,50,0.25)'; g.lineWidth = 1; g.strokeRect(x, y, bw, bh);
  }
  for (let i = 0; i < 12; i++) { const x = r() * W, len = 40 + r() * 160; const gr = g.createLinearGradient(0, 0, 0, len); gr.addColorStop(0, 'rgba(70,50,35,0.16)'); gr.addColorStop(1, 'rgba(70,50,35,0)'); g.fillStyle = gr; g.save(); g.translate(x, r() * 100); g.fillRect(0, 0, 4 + r() * 10, len); g.restore(); }
  const px = 512 / w; // بكسل لكل وحدة
  const cw = W / cols;
  for (let row = 0; row < rows; row++) for (let i = 0; i < cols; i++) {
    const ww = 1.15 * px, wh = 1.9 * px;
    const x = i * cw + cw / 2 - ww / 2, y = (1.2 + row * 3.3) * px;
    g.fillStyle = '#efe3c6'; g.beginPath(); g.moveTo(x - 6, y + wh + 6); g.lineTo(x - 6, y + ww / 2); g.arc(x + ww / 2, y + ww / 2, ww / 2 + 6, Math.PI, 0); g.lineTo(x + ww + 6, y + wh + 6); g.fill();
    const lit = r() < 0.55;
    g.fillStyle = lit ? '#f6b45e' : '#2a2433'; g.beginPath(); g.moveTo(x, y + wh); g.lineTo(x, y + ww / 2); g.arc(x + ww / 2, y + ww / 2, ww / 2, Math.PI, 0); g.lineTo(x + ww, y + wh); g.fill();
    if (lit) { ge.fillStyle = '#ffb860'; ge.beginPath(); ge.moveTo(x, y + wh); ge.lineTo(x, y + ww / 2); ge.arc(x + ww / 2, y + ww / 2, ww / 2, Math.PI, 0); ge.lineTo(x + ww, y + wh); ge.fill(); }
    else if (r() < 0.6) { g.fillStyle = '#3f6b78'; g.fillRect(x, y + ww * 0.6, ww, wh - ww * 0.6); }
    g.strokeStyle = '#4a3a2c'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + ww / 2, y); g.lineTo(x + ww / 2, y + wh); g.moveTo(x, y + wh * 0.45); g.lineTo(x + ww, y + wh * 0.45); g.stroke();
    ge.strokeStyle = '#000'; ge.lineWidth = 3; ge.beginPath(); ge.moveTo(x + ww / 2, y); ge.lineTo(x + ww / 2, y + wh); ge.moveTo(x, y + wh * 0.45); ge.lineTo(x + ww, y + wh * 0.45); ge.stroke();
  }
  const bg = g.createLinearGradient(0, H * 0.75, 0, H); bg.addColorStop(0, 'rgba(50,40,35,0)'); bg.addColorStop(1, 'rgba(50,40,35,0.4)'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const te = new THREE.CanvasTexture(e); te.colorSpace = THREE.SRGBColorSpace;
  return { map: t, emissiveMap: te };
}

function wire(parent, a, b, sag, rad, col) {
  const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t)); }
  const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, rad || 0.035, 4), M(col || '#1e1a24')); parent.add(m); return { m, pts };
}

// ---------- الكلاس الرئيسي ----------
class View3D extends View {
  constructor(canvas3d, overlay) {
    super(overlay);
    this.c3 = canvas3d;
    const renderer = new THREE.WebGLRenderer({ canvas: canvas3d, antialias: true, powerPreference: 'high-performance' });
    this.mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = this.mobile ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 2, 0.5, 400);
    this.c3d = { x: 0, y: 14, d: 26 };
    this.chars = {}; this.items = {}; this.pudPool = [];
    this.hist = []; this.replay = null; this.lastKO = null;
    this.envKey = ''; this.flash = {};
    this.bubbles = [];
    this.build();
    this.resize();
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.dpr = dpr;
    this.cw = window.innerWidth; this.ch = window.innerHeight;
    this.cv.width = Math.round(this.cw * dpr); this.cv.height = Math.round(this.ch * dpr);
    this.cv.style.width = this.cw + 'px'; this.cv.style.height = this.ch + 'px';
    if (!this.renderer) return;
    this.renderer.setPixelRatio(Math.min(dpr, this.mobile ? 1.25 : 1.5));
    this.renderer.setSize(this.cw, this.ch, false);
    this.c3.style.width = this.cw + 'px'; this.c3.style.height = this.ch + 'px';
    this.camera.aspect = this.cw / this.ch;
  }

  // ---------- بناء الحارة ----------
  build() {
    const sc = this.scene;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.6); sc.add(this.hemi);
    const sun = new THREE.DirectionalLight(0xffffff, 2); sun.castShadow = true;
    sun.shadow.mapSize.set(this.mobile ? 1024 : 2048, this.mobile ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 20, bottom: -6, near: 1, far: 120 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.target.position.set(0, 10, 0);
    sc.add(sun); sc.add(sun.target); this.sun = sun;
    sc.fog = new THREE.Fog(0xcccccc, 45, 140);

    this.facades = []; this.roofMats = [];
    const stones = ['#d9c6a2', '#cfba94', '#e0cfad'];
    MAP.solids.forEach((s, i) => {
      const x0 = X3(s.x), x1 = X3(s.x + s.w), top = Y3(s.y), w = x1 - x0, cx = (x0 + x1) / 2;
      const fm = facadeMaps(stones[i % 3], w, top, 3 + i * 4);
      const facade = new THREE.MeshStandardMaterial({ map: fm.map, emissiveMap: fm.emissiveMap, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.92 });
      const side = M(stones[i % 3], { roughness: 0.92 });
      const roof = new THREE.MeshStandardMaterial({ color: '#e6d9bd', roughness: 0.95 });
      this.facades.push(facade); this.roofMats.push(roof);
      mesh(new THREE.BoxGeometry(w, top, DEPTH), [side, side, roof, side, facade, side], cx, top / 2, 0, sc);
      const lip = M('#efe3c6', { roughness: 0.85 });
      mesh(new THREE.BoxGeometry(w + 0.3, 0.55, 0.35), lip, cx, top + 0.27, -DEPTH / 2 + 0.17, sc);
      mesh(new THREE.BoxGeometry(0.3, 0.45, DEPTH), lip, x0 + 0.15, top + 0.22, 0, sc);
      mesh(new THREE.BoxGeometry(0.3, 0.45, DEPTH), lip, x1 - 0.15, top + 0.22, 0, sc);
      mesh(new THREE.BoxGeometry(w + 0.4, 0.24, 0.5), lip, cx, top - 0.05, DEPTH / 2, sc);
      // شناشيل
      if (i !== 1) {
        const g = new THREE.Group(); g.position.set(cx + (i === 0 ? 1.5 : -1.5), top * 0.5, DEPTH / 2 + 0.6); sc.add(g);
        mesh(new THREE.BoxGeometry(3.2, 2.4, 1.2), M('#7a5232', { roughness: 0.7 }), 0, 0, 0, g);
        mesh(new THREE.BoxGeometry(3.5, 0.25, 1.4), M('#5e3d24'), 0, 1.3, 0, g); mesh(new THREE.BoxGeometry(3.5, 0.3, 1.4), M('#5e3d24'), 0, -1.3, 0, g);
        const lat = canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#f0b465'; c.fillRect(0, 0, w, h); c.strokeStyle = '#4a2f1b'; c.lineWidth = 4; for (let k = 0; k < w; k += 11) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k, h); c.stroke(); c.beginPath(); c.moveTo(0, k); c.lineTo(w, k); c.stroke(); } });
        const lm = new THREE.MeshStandardMaterial({ map: lat, emissive: '#553311', emissiveIntensity: 0.1 }); this.facades.push(lm); lm.userData.lattice = true;
        mesh(new THREE.PlaneGeometry(2.9, 2.0), lm, 0, 0, 0.61, g);
      }
      // مكيف على الواجهة
      mesh(new THREE.BoxGeometry(1.3, 0.9, 0.7), M('#e9ebee', { roughness: 0.4 }), cx - w * 0.3, top - 3.2, DEPTH / 2 + 0.35, sc);
    });
    // الزقاق
    mesh(new THREE.BoxGeometry(120, 0.2, 60), M('#5b4c42', { roughness: 1 }), 0, -0.1, 0, sc);

    // التانكي المعدني (المنصة)
    const pl = MAP.plats[0];
    const tx = X3(pl.x + pl.w / 2), ttop = Y3(pl.y), rB = Y3(MAP.solids[1].y);
    const tank = new THREE.Group(); tank.position.set(tx, rB, 0); sc.add(tank);
    const steel = M('#7d8a96', { metalness: 0.5, roughness: 0.45 });
    for (const [x, z] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) mesh(new THREE.CylinderGeometry(0.07, 0.07, ttop - rB - 1.6, 6), steel, x, (ttop - rB - 1.6) / 2, z, tank);
    const th = 1.6;
    mesh(new THREE.CylinderGeometry(pl.w * S / 2, pl.w * S / 2, th, 24), M('#dfe6ec', { roughness: 0.35, metalness: 0.2 }), 0, ttop - rB - th / 2, 0, tank);
    this.tankTop = new THREE.Vector3(tx, ttop, 0);

    // أغراض السطوح (ورا اللاعبين)
    const A = MAP.solids[0], B = MAP.solids[1], C = MAP.solids[2];
    const tA = Y3(A.y), tB = Y3(B.y), tC = Y3(C.y);
    const put = (o, x, y, z, ry) => { o.position.set(x, y, z); o.rotation.y = ry || 0; sc.add(o); return o; };
    put(plasticTank('#1c1c1f'), X3(A.x) + 1.2, tA, -3.6); put(plasticTank('#2a6fb3', 0.9), X3(B.x + B.w) - 1.4, tB, -3.4);
    put(plasticTank('#1c1c1f', 0.95), X3(C.x + C.w) - 1.2, tC, -3.5); put(plasticTank('#e9e7df', 0.85), X3(C.x + C.w) - 3.0, tC, -3.6);
    put(chair(), X3(A.x + A.w) - 2.2, tA, -2.8, 0.5); put(chair(), X3(C.x) + 2.4, tC, -3.0, -0.4);
    // حبل غسيل يتحرك
    this.cloths = [];
    const lx0 = X3(A.x) + 3, lx1 = X3(A.x) + 8.5, ly = tA + 2.4, lz = -2.2;
    for (const x of [lx0, lx1]) mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.5, 5), M('#4a4550'), x, tA + 1.25, lz, sc);
    wire(sc, [lx0, ly, lz], [lx1, ly, lz], 0.3, 0.02, '#4a4550');
    [['#e9e5da', 0.9, 1.5], ['#7b8592', 0.8, 1.4], ['#c9b18a', 0.7, 1.0], ['#e9e5da', 0.6, 0.8]].forEach(([c, w, h], i) => {
      const piv = new THREE.Group(); piv.position.set(lx0 + 0.9 + i * 1.25, ly - 0.25, lz); sc.add(piv);
      const p = mesh(new THREE.PlaneGeometry(w, h), CLOTH(c, { side: THREE.DoubleSide }), 0, -h / 2, 0, piv); this.cloths.push(piv);
    });
    // ستلايت
    const dish = new THREE.Group(); dish.position.set(X3(C.x + C.w) - 4.4, tC, -3.2); sc.add(dish);
    mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.4, 5), steel, 0, 0.7, 0, dish);
    const d = mesh(new THREE.SphereGeometry(0.9, 16, 8, 0, Math.PI * 2, 0, 0.9), M('#e8eaec', { side: THREE.DoubleSide, roughness: 0.35 }), 0, 1.5, 0, dish); d.rotation.set(-0.9, -0.5, 0);
    // أعمدة وأسلاك المولدة
    for (const g of [[A.x + A.w, B.x], [B.x + B.w, C.x]]) {
      const x = X3((g[0] + g[1]) / 2);
      mesh(new THREE.CylinderGeometry(0.13, 0.17, 20, 6), M('#3a3340'), x, 10, DEPTH / 2 + 1.0, sc);
      mesh(new THREE.BoxGeometry(2.2, 0.15, 0.15), M('#3a3340'), x, 19.6, DEPTH / 2 + 1.0, sc);
    }
    const p1 = X3((A.x + A.w + B.x) / 2), p2 = X3((B.x + B.w + C.x) / 2);
    wire(sc, [p1, 19.6, DEPTH / 2 + 1], [p2, 19.6, DEPTH / 2 + 1], 1.2);
    wire(sc, [p1 - 12, 16, -5], [p1, 19.4, DEPTH / 2 + 1], 1.4);
    wire(sc, [p2, 19.4, DEPTH / 2 + 1], [p2 + 12, 15.5, -5], 1.5);
    // فوانيس (بالليل)
    this.lanterns = []; this.lanternLights = [];
    const lw = wire(sc, [X3(A.x) + 0.5, tA + 3.6, -4.6], [X3(C.x + C.w) - 0.5, tC + 3.6, -4.6], 1.2, 0.02);
    const lc = ['#ffc46b', '#ff9a52', '#ffe1a0'];
    for (let i = 2; i < lw.pts.length - 1; i += 1) {
      const p = lw.pts[i];
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ color: lc[i % 3] })); l.scale.y = 1.3; l.position.set(p.x, p.y - 0.4, p.z); sc.add(l); this.lanterns.push(l);
    }
    // أضواء التلفون (مخاريط ضوء خفيفة بدون حساب إضاءة ثقيل)
    this.flashPool = [];
    for (let i = 0; i < 8; i++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.9, 5, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#fff6d0', transparent: true, opacity: 0.06, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
      cone.geometry.translate(0, -2.5, 0); cone.visible = false; sc.add(cone);
      const spot = new THREE.Mesh(new THREE.CircleGeometry(1.4, 20), new THREE.MeshBasicMaterial({ color: '#fff2c8', transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      spot.rotation.x = -Math.PI / 2; spot.visible = false; sc.add(spot);
      this.flashPool.push({ cone, spot });
    }

    // الحارة البعيدة
    const far = M('#b8c0c8', { roughness: 1 }); this.farMat = far;
    let sd = 5; const r = () => { sd = (sd * 9301 + 49297) % 233280; return sd / 233280; };
    for (let i = 0; i < 40; i++) { const w = 4 + r() * 7, h = 8 + r() * 14; mesh(new THREE.BoxGeometry(w, h, 5), far, -80 + i * 4.2, h / 2, -42 - r() * 10, sc).castShadow = false; }
    const domeM = M('#9fb3b0'); this.domeMat = domeM;
    for (const [x, z, rr] of [[-26, -46, 4.5], [22, -50, 3.6]]) { mesh(new THREE.SphereGeometry(rr, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), domeM, x, 18, z, sc); mesh(new THREE.CylinderGeometry(rr, rr, 18, 16), far, x, 9, z, sc); }
    const hadba = new THREE.Group(); hadba.position.set(-8, 0, -60); hadba.rotation.z = -0.08; sc.add(hadba);
    mesh(new THREE.CylinderGeometry(1.4, 1.7, 32, 12), far, 0, 16, 0, hadba); mesh(new THREE.CylinderGeometry(2, 2, 1.2, 12), far, 0, 32, 0, hadba);
    mesh(new THREE.CylinderGeometry(0.8, 0.9, 6, 10), far, 0, 35.5, 0, hadba); mesh(new THREE.SphereGeometry(0.85, 10, 6), far, 0, 38.6, 0, hadba);

    // سطوح الجيران (ورا)
    this.nbRoof = { x: -11, top: 16.2, z: -17 }; this.spRoof = { x: 12, top: 15.4, z: -16 };
    for (const R of [this.nbRoof, this.spRoof]) {
      mesh(new THREE.BoxGeometry(9, R.top, 7), M('#cdb896', { roughness: 0.95 }), R.x, R.top / 2, R.z, sc);
      mesh(new THREE.BoxGeometry(9.2, 0.5, 0.3), M('#e6d8b8'), R.x, R.top + 0.25, R.z + 3.5, sc);
    }
    // بيتونة الدرج للجار
    mesh(new THREE.BoxGeometry(2.4, 2.6, 2.4), M('#d8c6a4'), this.nbRoof.x - 2.6, this.nbRoof.top + 1.3, this.nbRoof.z - 1, sc);
    mesh(new THREE.BoxGeometry(1.0, 1.9, 0.1), M('#4a3526'), this.nbRoof.x - 2.6, this.nbRoof.top + 0.95, this.nbRoof.z + 0.25, sc);
    // الجار العجوز
    this.neighbor = makeChar(6); this.neighbor.root.scale.setScalar(1.15);
    this.neighbor.root.position.set(this.nbRoof.x, this.nbRoof.top - 3, this.nbRoof.z + 2.2); sc.add(this.neighbor.root);
    this.neighbor.ring.visible = false; this.neighbor.shadow.visible = false;
    const cane = mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 5), M('#6b4a2a'), 0, -1.4, 0.2); this.neighbor.arms[1].add(cane);
    this.nbState = { t: 0, up: 0 };
    // المتفرجين
    this.specs = [];
    [7, 8, 4].forEach((look, i) => {
      const c = makeChar(look); c.root.scale.setScalar(1.1);
      c.root.position.set(this.spRoof.x - 2.6 + i * 2.6, this.spRoof.top, this.spRoof.z + 2.4); c.turn.rotation.y = -0.4 + i * 0.1;
      c.ring.visible = false; c.shadow.visible = false; sc.add(c.root); this.specs.push({ c, cheer: 0, ph: Math.random() * 6 });
    });
    // الحمام
    this.pigeons = [];
    const homes = [[A, 0.25], [A, 0.6], [B, 0.3], [B, 0.75], [C, 0.4], [C, 0.85]];
    for (const [s, f] of homes) {
      const m = pigeonMesh(); const h = new THREE.Vector3(X3(s.x + s.w * f), Y3(s.y) + 0.55, -DEPTH / 2 + 0.17);
      m.position.copy(h); m.rotation.y = Math.random() * 6; sc.add(m);
      this.pigeons.push({ m, home: h.clone(), st: 'sit', t: 0, v: new THREE.Vector3() });
    }
    // البزونة
    this.cat = catMesh(); this.cat.scale.setScalar(0.85); sc.add(this.cat);
    this.catSt = { x: X3(C.x) + 2, dir: 1, y: tC + 0.55, jump: 0 };
    // سيارة الغاز والطيارة الورقية
    this.truck = truckMesh(); this.truck.visible = false; sc.add(this.truck); this.truckSt = { g: -1, z: 30, show: false };
    this.kiteM = kiteMesh(); this.kiteM.visible = false; sc.add(this.kiteM);
    this.kiteLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: '#f5f5f5' }));
    this.kiteLine.visible = false; sc.add(this.kiteLine);
    // كراسي الحفل والنعال الذهبي
    this.cerChairs = []; for (let i = 0; i < 8; i++) { const c = chair(i % 2 ? '#f2f2ef' : '#e8e4d8'); c.visible = false; sc.add(c); this.cerChairs.push(c); }
    this.gold = makeItem('gold'); this.gold.visible = false; this.gold.scale.setScalar(1.3); sc.add(this.gold);
    // ماي التانكي
    this.waterSheet = new THREE.Mesh(new THREE.PlaneGeometry(1, DEPTH - 0.6), new THREE.MeshStandardMaterial({ color: '#7cc4ff', transparent: true, opacity: 0.45, roughness: 0.05, metalness: 0.1 }));
    this.waterSheet.rotation.x = -Math.PI / 2; this.waterSheet.visible = false; sc.add(this.waterSheet);
  }

  // ---------- الأجواء ----------
  applyEnv(env) {
    const key = env.tod + '/' + env.wx + '/' + (env.pc ? 1 : 0);
    if (key === this.envKey) return;
    const prevSky = this.envKey.split('/').slice(0, 2).join('/');
    this.envKey = key;
    const E = ENVS[env.tod] || ENVS.sunset;
    if (prevSky !== env.tod + '/' + env.wx) { if (this.scene.background) this.scene.background.dispose(); this.scene.background = skyTexture(E, env.wx); }
    const rain = env.wx === 'rain', dust = env.wx === 'dust', pc = env.pc;
    const dim = rain ? 0.45 : dust ? 0.6 : 1;
    this.sun.color.set(E.sun); this.sun.intensity = E.sunI * dim * (pc ? 0.25 : 1);
    this.sun.position.set(E.sunDir[0] * 40, E.sunDir[1] * 40 + 10, E.sunDir[2] * 40);
    this.hemi.color.set(E.hemi[0]); this.hemi.groundColor.set(E.hemi[1]); this.hemi.intensity = E.hemi[2] * (pc ? 0.32 : 1) * (rain ? 0.85 : 1);
    const fog = new THREE.Color(dust ? '#b8956a' : rain ? '#6d7282' : E.fog);
    this.scene.fog.color.copy(fog); this.scene.fog.near = dust ? 12 : rain ? 25 : 45; this.scene.fog.far = dust ? 70 : rain ? 100 : 150;
    this.renderer.toneMappingExposure = E.exp;
    const winI = pc ? 0 : E.win;
    for (const f of this.facades) f.emissiveIntensity = f.userData.lattice ? (pc ? 0 : 0.15 + E.win * 0.8) : winI;
    for (const r of this.roofMats) { r.roughness = rain ? 0.25 : 0.95; r.color.set(rain ? '#b8ad96' : '#e6d9bd'); }
    const night = env.tod === 'night' || env.tod === 'dawn';
    this.lanterns.forEach(l => l.visible = night && !pc);
    this.farMat.color.set(env.tod === 'night' ? '#2c2a48' : env.tod === 'sunset' ? '#c9a89a' : env.tod === 'dawn' ? '#9a8aa8' : '#b8c0c8');
    this.domeMat.color.set(env.tod === 'night' ? '#2c2a48' : '#9fb3b0');
    this.isNight = env.tod === 'night';
  }

  // ---------- الكاميرا (عدسة مزاحة حتى الأرضية z=0 تبقى مستوية) ----------
  updateCam3(rs, dt, focus) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, n = 0;
    const list = focus ? [focus] : rs.p;
    for (const p of list) {
      if (!(p.fl & 1) && !focus) continue;
      if (p.y > 1150 || p.x < -250 || p.x > 1850) continue;
      const X = X3(p.x), Y = Y3(p.y);
      x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y + 2.2); n++;
    }
    const tanv = Math.tan(this.camera.fov * Math.PI / 360), asp = this.cw / this.ch;
    let tx = 0, ty = 14, td = 26;
    if (n) {
      tx = (x0 + x1) / 2; ty = (y0 + y1) / 2;
      const wv = focus ? (focus.cer ? 15 : 10) : Math.max(13, x1 - x0 + 10), hv = focus ? 7 : y1 - y0 + 8;
      td = Math.max(wv / (2 * tanv * asp), hv / (2 * tanv));
      td = Math.max(focus ? 9 : 12.5, Math.min(29, td));
    }
    const hw = td * tanv * asp;
    if (hw > 18) tx = 0; else tx = Math.max(-18 + hw, Math.min(18 - hw, tx));
    const hh = td * tanv;
    ty = Math.max(hh * 0.65 + 4, Math.min(24, ty));
    const k = Math.min(1, dt * (focus ? 5 : 3));
    const c = this.c3d;
    c.x += (tx - c.x) * k; c.y += (ty - c.y) * k; c.d += (td - c.d) * k;
    let sx = 0, sy = 0;
    if (this.shake > 0.2) { sx = (Math.random() - 0.5) * this.shake * 0.02; sy = (Math.random() - 0.5) * this.shake * 0.02; this.shake *= Math.pow(0.002, dt); } else this.shake = 0;
    const lift = c.d * 0.24, near = this.camera.near;
    this.camera.position.set(c.x + sx, c.y + lift + sy, c.d);
    this.camera.rotation.set(0, 0, 0);
    const t = near * tanv, sh = near * lift / c.d;
    this.camera.projectionMatrix.makePerspective(-t * asp, t * asp, t - sh, -t - sh, near, this.camera.far);
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
    // تحويل الطبقة العلوية (عالم 2D → شاشة)
    const kpx = this.ch / (2 * c.d * tanv);
    const m = S * kpx;
    this.ov = { m, tx: this.cw / 2 - (800 + (c.x + sx) / S) * m, ty: this.ch / 2 - (1180 - (c.y + sy) / S) * m };
    this.cam = { x: 800 + c.x / S, y: 1180 - c.y / S, z: m };
    this.base = m * 0.9;
  }

  w2s(x, y) { const o = this.ov || { m: 1, tx: 0, ty: 0 }; return [x * o.m + o.tx, y * o.m + o.ty]; }
  p2s(v) { const p = v.clone().project(this.camera); return [(p.x + 1) / 2 * this.cw, (1 - p.y) / 2 * this.ch, p.z]; }

  // ---------- الأحداث ----------
  onEvent(e) {
    super.onEvent(e);
    const t = this.time;
    if (e.e === 'ko') { this.lastKO = { id: e.id, wall: performance.now() / 1000 }; this.neighborShout(); this.cheer(0.7); this.scarePigeons(X3(e.x), 99); this.catSt.jump = 0.6; }
    if (e.e === 'hit' && e.p > 700) this.cheer(0.35);
    if (e.e === 'thud' || e.e === 'splat') this.scarePigeons(X3(e.x), 4);
    if (e.e === 'round') { this.cheer(1); if (this.lastKO && performance.now() / 1000 - this.lastKO.wall < 1.5 && !this.drawDemo) this.startReplay(); }
    if (e.e === 'tank') this.waterT = 1.5;
  }

  lastPos(id) { const p = this.lastRs && this.lastRs.p.find(q => q.id === id); return p ? { x: p.x, y: p.y } : { x: 800, y: 500 }; }

  startReplay() {
    const k = this.lastKO.wall;
    this.replay = { t0: k - 1.4, t1: k + 0.45, start: performance.now() / 1000, speed: 0.42, id: this.lastKO.id };
  }

  neighborShout() {
    if (this.nbState.t > 0) return;
    this.nbState.t = 4.5;
    const lines = ['انزلوا يا معوّدين!', 'يا ولد! شنو هالسوالف؟', 'راح تكسرون السطح!', 'والله لأگول لأهلكم!', 'هسه أنزل وأعلمكم!'];
    this.bubbles.push({ who: 'nb', text: lines[Math.floor(Math.random() * lines.length)], life: 3.2 });
  }
  cheer(f) {
    const lines = ['ههههههه', 'عاشت إيدك!', 'الله الله!', 'طار طار!', 'يابه شلون!'];
    this.specs.forEach((s, i) => { if (Math.random() < 0.4 + f * 0.6) s.cheer = 1.2 + f; });
    if (Math.random() < f) this.bubbles.push({ who: 'sp' + Math.floor(Math.random() * 3), text: lines[Math.floor(Math.random() * lines.length)], life: 1.8 });
  }
  scarePigeons(x, r) {
    for (const p of this.pigeons) if (p.st === 'sit' && (Math.abs(p.home.x - x) < r || r > 50)) {
      p.st = 'fly'; p.t = 3; p.v.set((Math.random() - 0.5) * 6, 4 + Math.random() * 3, -2 - Math.random() * 3);
    }
  }

  // ---------- الرسم ----------
  draw(rsLive, dt) {
    this.time += dt;
    const now = performance.now() / 1000;
    if (!this.drawDemo) { this.hist.push({ w: now, rs: rsLive }); while (this.hist.length && now - this.hist[0].w > 3.2) this.hist.shift(); }
    let rs = rsLive, focus = null;
    if (this.replay) {
      const R = this.replay, ft = R.t0 + (now - R.start) * R.speed;
      if (ft > R.t1 || rsLive.ph === 'count' || rsLive.ph === 'play') this.replay = null;
      else {
        let best = null; for (const h of this.hist) { if (h.w <= ft) best = h; else break; }
        if (best) { rs = best.rs; const v = rs.p.find(p => p.id === R.id); if (v) focus = v; }
      }
    }
    this.windNow = rs.w || 0;
    const env = rs.env || { tod: 'sunset', wx: 'clear', pc: false };
    this.applyEnv(env);
    const cer = rs.ph === 'matchEnd' && rs.ch != null;
    if (cer) focus = { x: 800, y: 560, fl: 1, cer: true };
    this.updateCam3(rs, dt, focus);

    this.lastRs = rs;
    this.syncPlayers(rs, dt, cer);
    this.updateFlash(rs);
    this.syncItems(rs, dt);
    this.syncPuddles(rs);
    this.updateWorldBits(rs, dt, env);

    this.renderer.render(this.scene, this.camera);
    this.calls = this.renderer.info.render.calls;

    // ---- الطبقة العلوية ----
    const g = this.ctx, dpr = this.dpr, o = this.ov;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.cv.width, this.cv.height);
    g.setTransform(dpr * o.m, 0, 0, dpr * o.m, dpr * o.tx, dpr * o.ty);
    if (!this.drawDemo && !cer) {
      for (const p of rs.p) {
        if (!(p.fl & 1) || !this.meta[p.id]) continue;
        if (p.charge >= 0) { const f = Math.min(1, p.charge); g.strokeStyle = `rgba(255,${Math.round(200 - f * 160)},60,${0.5 + f * 0.4})`; g.lineWidth = 4 + f * 4; g.beginPath(); g.arc(p.x, p.y - 46, 50 + Math.sin(this.time * 30) * 3, 0, 7); g.stroke(); }
        this.drawName(g, p, this.meta[p.id]);
      }
    }
    this.drawParticles(g, dt);
    if (rs.w) this.drawWind(g, rs.w, dt);
    this.drawPops(g, dt);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.drawWeather(g, env, dt);
    this.drawBubbles(g, dt);
    if (this.drawDemo) return;
    if (this.replay) this.drawReplayBars(g);
    else if (!cer) { this.drawOffscreenArrows(g, rs); this.drawHud(g, rs); }
    if (!this.replay) this.drawBanners(g, rs, dt);
  }

  syncPlayers(rs, dt, cer) {
    const seen = new Set();
    let seat = 0;
    const others = rs.p.filter(p => p.id !== rs.ch);
    for (const p of rs.p) {
      const meta = this.meta[p.id]; if (!meta) continue;
      seen.add(p.id);
      let c = this.chars[p.id];
      if (!c || c.look !== meta.skin) {
        if (c) this.scene.remove(c.root);
        c = this.chars[p.id] = makeChar(meta.skin); c.a = { walk: 0, lean: 0 };
        c.ring.material.color.set(PCOL[meta.col % 8]);
        this.scene.add(c.root);
      }
      if (cer) { this.poseCeremony(c, p, rs, others.indexOf(p)); continue; }
      const alive = !!(p.fl & 1);
      c.root.visible = alive && !((p.fl & 4) && rs.ph === 'play' && Math.floor(this.time * 12) % 2);
      if (!alive) continue;
      c.root.position.set(X3(p.x), Y3(p.y), (p.fl & 8) ? 0.15 : 0);
      this.animChar(c, p, dt);
    }
    for (const id in this.chars) if (!seen.has(+id)) { this.scene.remove(this.chars[id].root); delete this.chars[id]; }
    this.gold.visible = cer;
    this.cerChairs.forEach((ch, i) => ch.visible = cer && i < others.length);
  }

  animChar(c, p, dt) {
    const a = c.a, t = this.time;
    const onG = !!(p.fl & 2), stun = !!(p.fl & 32), held = !!(p.fl & 8), holdingP = !!(p.fl & 64), dizzy = !!(p.fl & 16);
    const face = p.face;
    c.turn.rotation.y = face * (Math.PI / 2 - 0.5);
    c.spin.rotation.z = -p.rot;
    const walkAmt = onG ? Math.min(1, Math.abs(p.vx) / 200) : 0;
    a.walk += dt * (onG ? Math.abs(p.vx) / 22 : 3);
    a.lean += ((Math.max(-1, Math.min(1, p.vx / G.RUN)) * 0.12 * face) - a.lean) * Math.min(1, dt * 10);
    const near = face > 0 ? 0 : 1, far = 1 - near;
    const A = c.arms, L = c.legs;
    const w = a.walk, flail = held || (stun && !onG), fl = Math.sin(t * 22);
    // افتراضي
    A[0].rotation.set(Math.sin(w) * 0.7 * walkAmt, 0, -0.15); A[1].rotation.set(-Math.sin(w) * 0.7 * walkAmt, 0, 0.15);
    L[0].rotation.set(-Math.sin(w) * 0.65 * walkAmt, 0, 0); L[1].rotation.set(Math.sin(w) * 0.65 * walkAmt, 0, 0);
    c.body.rotation.set(onG && !stun ? Math.abs(a.lean) : 0, 0, 0);
    c.body.position.y = onG ? Math.abs(Math.sin(w)) * 0.06 * walkAmt : 0;
    c.head.rotation.set(0, 0, 0);
    if (!onG && !flail) { L[near].rotation.x = -0.7; L[far].rotation.x = 0.35; A[0].rotation.z = -1.2; A[1].rotation.z = 1.2; }
    if (flail) { A[0].rotation.set(fl * 0.6, 0, -1.6 - fl * 0.5); A[1].rotation.set(-fl * 0.6, 0, 1.6 + fl * 0.5); L[0].rotation.x = fl * 0.8; L[1].rotation.x = -fl * 0.8; }
    const act = p.act, at = p.actT;
    if (act === 'p' && at < 0.2) { A[near].rotation.set(-1.55, 0, near ? 0.1 : -0.1); c.body.rotation.y = 0.25 * (near ? -1 : 1); }
    if (act === 'w') { c.body.rotation.x = -0.25; A[near].rotation.set(0.9, 0, 0); A[far].rotation.set(0.7, 0, 0); L[near].rotation.x = -0.6; }
    if (act === 'k' && at < 0.28) { L[near].rotation.x = -1.55; L[far].rotation.x = 0.25; c.body.rotation.x = -0.3; A[near].rotation.set(0.8, 0, 0); A[far].rotation.set(-0.6, 0, 0); }
    if (act === 's' && at < 0.22) A[near].rotation.set(-3.0 + (at / 0.22) * 2.6, 0, 0);
    if (act === 't' && at < 0.25) A[near].rotation.set(-2.3, 0, 0);
    if ((act === 'u' || act === 'g') && at < 0.25) { A[0].rotation.set(-1.4, 0, 0.2); A[1].rotation.set(-1.4, 0, -0.2); }
    if (p.hk && !(act === 's' && at < 0.22) && !(act === 't' && at < 0.25)) A[near].rotation.set(-1.0, 0, 0);
    if (holdingP) { A[0].rotation.set(0, 0, -2.85); A[1].rotation.set(0, 0, 2.85); }
    if (act === 'f' && at < 0.45) { L[0].rotation.x = -1.2; L[1].rotation.x = -1.2; }
    if (dizzy) c.head.rotation.z = Math.sin(t * 8) * 0.3;
    // تعابير الوجه
    setExpr(c.face, held || stun ? (onG && !held ? 'ouch' : 'scream') : dizzy ? 'dizzy' : p.charge >= 0 || act === 'k' || act === 's' ? 'angry' : act === 'p' || p.hk ? 'grin' : 'smile');
    c.ring.visible = onG && !this.drawDemo; c.shadow.visible = onG;
  }

  updateFlash(rs) {
    const pc = this.envKey.endsWith('/1');
    let i = 0;
    for (const p of rs.p) {
      const f = this.flashPool[i]; if (!f) break;
      const c = this.chars[p.id];
      const on = pc && c && c.root.visible && (p.fl & 1);
      f.cone.visible = !!on; f.spot.visible = !!on;
      if (on) {
        const face = p.face, hx = c.root.position.x + face * 0.4, hy = c.root.position.y + 1.4;
        const tgt = new THREE.Vector3(hx + face * 6, hy - 2.0, 0.3);
        f.cone.position.set(hx, hy, 0.6); f.cone.lookAt(tgt); f.cone.rotateX(-Math.PI / 2);
        // دائرة الضو على أرض السطح
        let top = null; for (const s of MAP.solids) { const X0 = X3(s.x), X1 = X3(s.x + s.w); const gx = hx + face * 3; if (gx > X0 && gx < X1) top = Y3(s.y); }
        f.spot.visible = top !== null; if (top !== null) f.spot.position.set(hx + face * 3, top + 0.05, 0.3);
      }
      i++;
    }
    for (; i < this.flashPool.length; i++) { this.flashPool[i].cone.visible = false; this.flashPool[i].spot.visible = false; }
  }

  poseCeremony(c, p, rs, idx) {
    c.root.visible = true;
    const rB = Y3(MAP.solids[1].y), t = this.time;
    c.spin.rotation.z = 0; c.ring.visible = false; c.shadow.visible = true;
    const A = c.arms, L = c.legs;
    if (idx < 0) { // البطل
      c.root.position.set(0, rB + Math.abs(Math.sin(t * 6)) * 0.25, 1.2);
      c.turn.rotation.y = Math.sin(t * 3) * 0.3;
      A[0].rotation.set(0, 0, -2.6 - Math.sin(t * 6) * 0.3); A[1].rotation.set(0, 0, 2.9);
      L[0].rotation.set(Math.sin(t * 6) * 0.3, 0, 0); L[1].rotation.set(-Math.sin(t * 6) * 0.3, 0, 0);
      c.body.rotation.set(0, 0, Math.sin(t * 6) * 0.08); c.body.position.y = 0;
      setExpr(c.face, 'grin');
      const hand = new THREE.Vector3(0, -0.95, 0); A[1].localToWorld(hand);
      this.gold.position.copy(hand).add(new THREE.Vector3(0, 0.45, 0.2)); this.gold.rotation.set(0, t * 2, 0.3);
    } else { // الخسرانين على كراسي البلاستك
      const n = rs.p.length - 1, x = (idx - (n - 1) / 2) * 1.7;
      const ch = this.cerChairs[idx]; if (ch) ch.position.set(x, rB, -2.2);
      c.root.position.set(x, rB + 0.28, -2.05); c.turn.rotation.y = 0;
      L[0].rotation.set(-1.45, 0, 0); L[1].rotation.set(-1.45, 0, 0);
      A[0].rotation.set(-0.6, 0, -0.15); A[1].rotation.set(-0.6, 0, 0.15);
      c.body.rotation.set(0.15, 0, 0); c.body.position.y = 0; c.head.rotation.set(0.25, 0, Math.sin(t + idx) * 0.1);
      setExpr(c.face, idx % 2 ? 'ouch' : 'scream');
    }
  }

  syncItems(rs, dt) {
    const seen = new Set();
    for (const it of rs.it) {
      seen.add(it.id);
      let m = this.items[it.id];
      if (!m) { m = this.items[it.id] = makeItem(it.k); this.scene.add(m); }
      m.position.set(X3(it.x), Y3(it.y) + 0.25, it.held ? 0.45 : 0.1);
      m.rotation.set(0, 0, -it.rot);
      m.scale.x = it.held && it.face < 0 ? -1 : 1;
      m.visible = !(it.blink && Math.floor(this.time * 8) % 2);
      if (m.userData.wings) for (const [wg, sd] of m.userData.wings) wg.rotation.x = sd * (0.3 + Math.sin(this.time * 30) * 0.6);
    }
    for (const id in this.items) if (!seen.has(+id)) { this.scene.remove(this.items[id]); delete this.items[id]; }
  }

  syncPuddles(rs) {
    let i = 0, water = null;
    for (const u of rs.pu) {
      if (u.k === 'water') { water = u; continue; }
      let m = this.pudPool[i];
      if (!m) { m = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshStandardMaterial({ color: '#a8303c', roughness: 0.1, transparent: true })); m.rotation.x = -Math.PI / 2; this.scene.add(m); this.pudPool[i] = m; }
      m.visible = true; m.position.set(X3(u.x), Y3(u.y) + 0.03, 0.2); m.scale.set(u.w * S / 2, 1.2, 1); m.material.opacity = Math.min(1, u.t / 1.5) * 0.9;
      i++;
    }
    for (; i < this.pudPool.length; i++) this.pudPool[i].visible = false;
    this.waterSheet.visible = !!water;
    if (water) { this.waterSheet.position.set(X3(water.x), Y3(water.y) + 0.04, 0); this.waterSheet.scale.set(water.w * S, 1, 1); this.waterSheet.material.opacity = Math.min(1, water.t / 1.5) * 0.45; }
  }

  updateWorldBits(rs, dt, env) {
    const t = this.time, wind = rs.w || 0;
    // الغسيل
    this.cloths.forEach((c, i) => { c.rotation.x = Math.sin(t * 2.2 + i) * 0.12 - (wind ? 0.5 : 0); c.rotation.z = wind * 0.5 + Math.sin(t * 3 + i * 2) * 0.05; });
    // الحمام
    for (const p of this.pigeons) {
      if (p.st === 'sit') {
        p.m.position.copy(p.home); p.m.position.y += Math.abs(Math.sin(t * 1.5 + p.home.x)) * 0.03;
        for (const q of rs.p) if ((q.fl & 1) && Math.abs(X3(q.x) - p.home.x) < 1.8 && Math.abs(Y3(q.y) - p.home.y) < 3) { p.st = 'fly'; p.t = 3; p.v.set((Math.random() - 0.5) * 5, 4 + Math.random() * 3, -2 - Math.random() * 3); SFX.flap(); }
        p.m.userData.wings.forEach(([wg, sd]) => wg.rotation.x = 0);
      } else if (p.st === 'fly') {
        p.t -= dt; p.m.position.addScaledVector(p.v, dt); p.v.y += 0.6 * dt;
        p.m.userData.wings.forEach(([wg, sd]) => wg.rotation.x = sd * Math.sin(t * 40) * 0.9);
        if (p.t <= 0) { p.st = 'gone'; p.t = 8 + Math.random() * 6; p.m.visible = false; }
      } else { p.t -= dt; if (p.t <= 0) { p.st = 'sit'; p.m.visible = true; } }
    }
    // البزونة على الستارة
    const C = MAP.solids[2], cs = this.catSt;
    cs.x += cs.dir * dt * 0.7;
    if (cs.x > X3(C.x + C.w) - 1.2) cs.dir = -1; if (cs.x < X3(C.x) + 1.2) cs.dir = 1;
    if (cs.jump > 0) cs.jump -= dt;
    this.cat.position.set(cs.x, cs.y + Math.max(0, Math.sin(Math.max(0, cs.jump) / 0.6 * Math.PI)) * 0.8, -DEPTH / 2 + 0.17);
    this.cat.rotation.y = cs.dir > 0 ? 0 : Math.PI;
    this.cat.userData.legs.forEach((l, i) => l.rotation.z = Math.sin(t * 8 + i * 1.6) * 0.4);
    this.cat.userData.tail.rotation.x = Math.sin(t * 2) * 0.4;
    // الجار العجوز
    const nb = this.nbState;
    if (nb.t > 0) nb.t -= dt;
    nb.up += ((nb.t > 0 ? 1 : 0) - nb.up) * Math.min(1, dt * 3);
    this.neighbor.root.position.y = this.nbRoof.top - 3.2 * (1 - nb.up);
    this.neighbor.turn.rotation.y = 0.3;
    this.neighbor.arms[1].rotation.set(0, 0, 2.4 + Math.sin(t * 9) * 0.4 * nb.up);
    this.neighbor.arms[0].rotation.set(-0.6, 0, -0.3);
    setExpr(this.neighbor.face, nb.t > 0 ? 'angry' : 'smile');
    // المتفرجين
    for (const s of this.specs) {
      s.cheer -= dt; const c = s.c, on = s.cheer > 0;
      c.root.position.y = this.spRoof.top + (on ? Math.abs(Math.sin(t * 9 + s.ph)) * 0.5 : 0);
      c.arms[0].rotation.set(0, 0, on ? -2.6 + Math.sin(t * 9 + s.ph) * 0.3 : -0.15);
      c.arms[1].rotation.set(0, 0, on ? 2.6 - Math.sin(t * 9 + s.ph) * 0.3 : 0.15);
      setExpr(c.face, on ? 'grin' : 'smile');
    }
    // سيارة الغاز
    const ts = this.truckSt;
    if (rs.truck != null && rs.truck >= 0) { ts.g = rs.truck; ts.show = true; } else ts.show = false;
    if (ts.g >= 0) {
      const target = ts.show ? 0 : -30;
      if (ts.show && !this.truck.visible) { ts.z = 28; this.truck.visible = true; }
      ts.z += (target - ts.z) * Math.min(1, dt * 2.2);
      const gp = [[530, 610], [990, 1070]][ts.g];
      this.truck.position.set(X3((gp[0] + gp[1]) / 2), 0, ts.z);
      this.truck.rotation.y = Math.PI;
      if (!ts.show && ts.z < -25) { this.truck.visible = false; ts.g = -1; }
    }
    // الطيارة الورقية
    const k = rs.kite;
    if (k) {
      const p = rs.p.find(q => q.id === k.id);
      if (p) {
        const hx = X3(p.x), hy = Y3(p.y) + 1.6;
        this.kiteM.visible = true; this.kiteLine.visible = true;
        this.kiteM.position.set(hx + k.d * 5 + Math.sin(t * 3) * 0.4, hy + 5.5 + Math.sin(t * 2.3) * 0.4, -1);
        this.kiteM.rotation.z = Math.sin(t * 4) * 0.3 - k.d * 0.4;
        this.kiteLine.geometry.setFromPoints([new THREE.Vector3(hx, hy, 0.2), this.kiteM.position.clone().add(new THREE.Vector3(0, -1, 0))]);
      }
    } else { this.kiteM.visible = false; this.kiteLine.visible = false; }
    // رشة ماي من التانكي
    if (this.waterT > 0) {
      this.waterT -= dt;
      for (let i = 0; i < 3; i++) this.parts.push({ x: 800 + (Math.random() - 0.5) * 120, y: 405, vx: (Math.random() - 0.5) * 500, vy: -200 - Math.random() * 300, life: 0.8, type: 'chunk', color: '#8fd0ff', rot: 0, vr: 6, size: 5 });
    }
    // نزول المطر على الطبقة العلوية يصير بـ drawWeather
  }

  drawWeather(g, env, dt) {
    if (env.wx === 'rain') {
      if (!this.rain) this.rain = Array.from({ length: 140 }, () => ({ x: Math.random(), y: Math.random(), s: 0.8 + Math.random() * 0.6 }));
      g.strokeStyle = 'rgba(200,215,235,0.45)'; g.lineWidth = 1.3; g.beginPath();
      for (const r of this.rain) { r.y += dt * 1.6 * r.s; r.x -= dt * 0.12; if (r.y > 1) { r.y = 0; r.x = Math.random() * 1.1; } const x = r.x * this.cw, y = r.y * this.ch; g.moveTo(x, y); g.lineTo(x - 4, y + 18 * r.s); }
      g.stroke();
    }
    if (env.wx === 'dust') { g.fillStyle = 'rgba(190,150,95,0.16)'; g.fillRect(0, 0, this.cw, this.ch); }
    if (env.pc) { const gr = g.createRadialGradient(this.cw / 2, this.ch / 2, this.ch * 0.2, this.cw / 2, this.ch / 2, this.cw * 0.7); gr.addColorStop(0, 'rgba(0,0,10,0)'); gr.addColorStop(1, 'rgba(0,0,10,0.5)'); g.fillStyle = gr; g.fillRect(0, 0, this.cw, this.ch); }
  }

  drawBubbles(g, dt) {
    const keep = [];
    for (const b of this.bubbles) {
      b.life -= dt; if (b.life <= 0) continue;
      let pos;
      if (b.who === 'nb') pos = this.neighbor.root.position.clone().add(new THREE.Vector3(0, 3.0, 0));
      else { const s = this.specs[+b.who.slice(2)]; pos = s.c.root.position.clone().add(new THREE.Vector3(0, 3.4, 0)); }
      const [sx, sy, sz] = this.p2s(pos);
      if (sz > 1) continue;
      g.font = `20px ${FONT_FUN}`; g.textAlign = 'center';
      const w = g.measureText(b.text).width + 26, h = 36;
      const al = Math.min(1, b.life * 3); g.globalAlpha = al;
      g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 2.5;
      this.rrect(g, sx - w / 2, sy - h - 10, w, h, 14); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(sx - 6, sy - 11); g.lineTo(sx, sy); g.lineTo(sx + 7, sy - 11); g.fill();
      g.fillStyle = '#111'; g.fillText(b.text, sx, sy - 20);
      g.globalAlpha = 1;
      keep.push(b);
    }
    this.bubbles = keep;
  }

  drawReplayBars(g) {
    const h = this.ch * 0.1;
    g.fillStyle = '#000'; g.fillRect(0, 0, this.cw, h); g.fillRect(0, this.ch - h, this.cw, h);
    g.font = `26px ${FONT_FUN}`; g.textAlign = 'right'; g.fillStyle = '#ffd23f';
    g.fillText('🎬 إعادة بالتصوير البطيء', this.cw - 20, h * 0.68);
    if (Math.floor(this.time * 2) % 2) { g.fillStyle = '#ff3b3b'; g.beginPath(); g.arc(30, h / 2, 8, 0, 7); g.fill(); }
  }

  // صورة الشخصية لشاشة الاختيار
  static portraits() {
    if (View3D._p) return View3D._p;
    const out = [];
    try {
      const c = document.createElement('canvas'); c.width = 240; c.height = 300;
      const r = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true });
      r.toneMapping = THREE.ACESFilmicToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
      const sc = new THREE.Scene();
      sc.add(new THREE.HemisphereLight(0xfff2e0, 0x6a5040, 1.3));
      const d = new THREE.DirectionalLight(0xffe2c0, 2.2); d.position.set(-3, 5, 6); sc.add(d);
      const cam = new THREE.PerspectiveCamera(28, 0.8, 0.1, 50); cam.position.set(0, 1.25, 6); cam.lookAt(0, 1.05, 0);
      for (let i = 0; i < 6; i++) {
        const ch = makeChar(i); ch.ring.visible = false; ch.turn.rotation.y = 0.35; ch.arms[1].rotation.z = 0.25; ch.arms[0].rotation.z = -0.25; setExpr(ch.face, i % 2 ? 'grin' : 'smile');
        sc.add(ch.root); r.render(sc, cam);
        const img = document.createElement('canvas'); img.width = 240; img.height = 300; img.getContext('2d').drawImage(c, 0, 0);
        out.push(img); sc.remove(ch.root);
      }
      r.dispose(); r.forceContextLoss && r.forceContextLoss();
    } catch (e) { }
    View3D._p = out;
    return out;
  }
}

window.View3D = View3D;
window.drawSkinPreview3D = function (canvas, skin, col) {
  const P = View3D.portraits();
  const img = P[skin % 6]; if (!img) return false;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvas.clientWidth || 120, h = canvas.clientHeight || 150;
  canvas.width = w * dpr; canvas.height = h * dpr;
  const g = canvas.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  if (col != null) { g.strokeStyle = PCOL[col % 8]; g.lineWidth = 3; g.beginPath(); g.ellipse(w / 2, h - 10, w * 0.28, 7, 0, 0, 7); g.stroke(); }
  const s = Math.min(w / 240, h / 300);
  g.drawImage(img, (w - 240 * s) / 2, h - 300 * s, 240 * s, 300 * s);
  return true;
};
