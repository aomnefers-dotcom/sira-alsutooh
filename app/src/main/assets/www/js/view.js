'use strict';
// ===== الرسم: السطوح، الشخصيات، الأغراض، المؤثرات =====

const SKINS = [
  { n: 'أبو جاسم', type: 'robe', robe: '#ece6d6', shade: '#cdc4ae', head: 'shmagh', hc: '#b3262e', hc2: '#f3efe6', skin: '#c48a5c', mus: 'big', beard: null, hair: '#231915', belly: 0.5 },
  { n: 'حجي سعدون', type: 'robe', robe: '#7f858e', shade: '#666b73', head: 'taqiya', hc: '#f3f0e8', skin: '#b97f55', mus: 'white', beard: 'white', hair: '#e8e4dc', belly: 0.25 },
  { n: 'أستاذ رعد', type: 'suit', shirt: '#86a9cb', pants: '#3a3f4b', head: 'bald', skin: '#d29b70', mus: 'thin', glasses: true, hair: '#2b2018', belly: 0.15 },
  { n: 'أبو كرش', type: 'vest', shirt: '#f4f2ec', pants: '#6b5a45', head: 'hair', skin: '#c08257', mus: 'big', hair: '#1c1410', belly: 1.4 },
  { n: 'حمّودي', type: 'track', shirt: '#2f6f55', pants: '#2b5f49', stripe: '#f1f1f1', head: 'spiky', skin: '#c99368', mus: null, beard: 'stubble', hair: '#140f0c', belly: 0 },
  { n: 'أبو صطيف', type: 'robe', robe: '#6e5745', shade: '#58432f', head: 'yashmagh', hc: '#f4f2ec', hc2: '#d9d5cc', skin: '#b47a4e', mus: 'big', beard: 'black', hair: '#1b1310', belly: 0.6 },
];
const PCOL = ['#ff5a4e', '#3fa7ff', '#46d17a', '#ffc93c', '#b77bff', '#ff9a3a', '#2fe0d2', '#f0f0f0'];
const FONT_FUN = "'Lalezar', 'Cairo', sans-serif";
const FONT_UI = "'Cairo', 'Lalezar', sans-serif";

const HIT_WORDS = {
  shove: ['طاخ!', 'دفرة!', 'بوف!', 'خذ!'],
  kick: ['شلوت!', 'بووم!', 'شلوووت!'],
  pan: ['طنننن!', 'طاااخ!'],
  slip: ['نعال!', 'طرااخ!', 'بالنعال!'],
  melon: ['چلبخ!', 'بطيخ!'],
  chick: ['قاق!', 'قاقاق!'],
  throwp: ['طيرااان!', 'روح!'],
};
const KO_WORDS = ['يابه!', 'راح للزقاق!', 'الله وياك!', 'طار!', 'وداعاً يا سطح!', 'مع السلامة!', 'وين رحت؟!'];
const pick = a => a[Math.floor(Math.random() * a.length)];

class View {
  constructor(canvas) {
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.cam = { x: 800, y: 600, z: 1 };
    this.parts = []; this.pops = []; this.banners = [];
    this.anim = {}; this.shake = 0; this.time = 0;
    this.meta = {}; this.me = null;
    this.resize();
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.dpr = dpr;
    this.cw = window.innerWidth; this.ch = window.innerHeight;
    this.cv.width = Math.round(this.cw * dpr); this.cv.height = Math.round(this.ch * dpr);
    this.cv.style.width = this.cw + 'px'; this.cv.style.height = this.ch + 'px';
    this.base = Math.min(this.cw / 1640, this.ch / 860);
    this.buildSky();
    if (!this.city) this.buildCity();
  }

  // ---------- السماء والمدينة البعيدة ----------
  buildSky() {
    const c = document.createElement('canvas');
    c.width = this.cv.width; c.height = this.cv.height;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, c.height);
    gr.addColorStop(0, '#16203a'); gr.addColorStop(0.5, '#3b3358'); gr.addColorStop(0.78, '#a85f5a'); gr.addColorStop(1, '#e49a62');
    g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
    // نجوم
    let s = 7;
    const r = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    g.fillStyle = '#fff';
    for (let i = 0; i < 90; i++) { g.globalAlpha = 0.2 + r() * 0.6; g.fillRect(r() * c.width, r() * c.height * 0.5, 1.6 * this.dpr, 1.6 * this.dpr); }
    g.globalAlpha = 1;
    // القمر
    const mx = c.width * 0.8, my = c.height * 0.17, mr = c.height * 0.055;
    g.fillStyle = 'rgba(255,240,210,0.12)'; g.beginPath(); g.arc(mx, my, mr * 2.2, 0, 7); g.fill();
    g.fillStyle = '#fbefd5'; g.beginPath(); g.arc(mx, my, mr, 0, 7); g.fill();
    g.fillStyle = '#3b3358'; g.beginPath(); g.arc(mx + mr * 0.45, my - mr * 0.2, mr * 0.85, 0, 7); g.fill();
    // خط المدينة البعيد: قباب ومنارة الحدباء
    const H = c.height, W = c.width, u = H / 900;
    const base = H * 0.74;
    g.fillStyle = '#2c2a48';
    g.beginPath(); g.moveTo(0, H);
    let x = 0; s = 3;
    while (x < W) {
      const w = (60 + r() * 120) * u, h = (40 + r() * 110) * u;
      g.lineTo(x, base - h); g.lineTo(x + w, base - h); x += w;
    }
    g.lineTo(W, H); g.closePath(); g.fill();
    const dome = (cx, cy, rr) => { g.beginPath(); g.arc(cx, cy, rr, Math.PI, 0); g.fill(); g.fillRect(cx - rr, cy, rr * 2, rr * 0.8); g.fillRect(cx - 1.5 * u, cy - rr - 18 * u, 3 * u, 18 * u); };
    dome(W * 0.18, base - 120 * u, 46 * u); dome(W * 0.56, base - 110 * u, 36 * u); dome(W * 0.92, base - 95 * u, 30 * u);
    // الحدباء (منارة مائلة)
    g.save(); g.translate(W * 0.34, base - 60 * u); g.rotate(0.07);
    g.fillRect(-16 * u, -290 * u, 32 * u, 300 * u);
    g.fillRect(-21 * u, -300 * u, 42 * u, 14 * u);
    g.fillRect(-10 * u, -360 * u, 20 * u, 62 * u);
    g.beginPath(); g.arc(0, -360 * u, 11 * u, Math.PI, 0); g.fill();
    g.fillStyle = 'rgba(255,200,130,0.25)';
    for (let k = 0; k < 6; k++) g.fillRect(-16 * u, (-260 + k * 42) * u, 32 * u, 3 * u);
    g.restore();
    // شبابيك مضوية
    s = 11;
    for (let i = 0; i < 70; i++) {
      g.fillStyle = r() < 0.7 ? 'rgba(246,190,110,0.75)' : 'rgba(180,220,255,0.5)';
      g.fillRect(r() * W, base - r() * 90 * u, 4 * u, 6 * u);
    }
    this.sky = c;
  }

  // ---------- طبقة البيوت (تترسم مرة وحدة) ----------
  buildCity() {
    const S = 1.25, X0 = -500, Y0 = 300, W = 2600, H = 1100;
    const c = document.createElement('canvas'); c.width = W * S; c.height = H * S;
    const g = c.getContext('2d');
    g.scale(S, S); g.translate(-X0, -Y0);
    let sd = 5; const r = () => { sd = (sd * 9301 + 49297) % 233280; return sd / 233280; };

    // بيوت خلفية بعيدة شوية
    for (const [bx, by, bw] of [[-480, 700, 560], [520, 760, 120], [990, 790, 100], [1520, 720, 600]]) {
      g.fillStyle = '#3a3150'; g.fillRect(bx, by, bw, 900);
      g.fillStyle = 'rgba(240,180,110,0.55)';
      for (let i = 0; i < bw / 60; i++) if (r() < 0.6) g.fillRect(bx + 20 + i * 60, by + 40 + r() * 80, 14, 22);
    }
    // الزقاق
    const ag = g.createLinearGradient(0, 900, 0, 1400);
    ag.addColorStop(0, '#2a2236'); ag.addColorStop(1, '#0d0b14');
    g.fillStyle = ag; g.fillRect(X0, 1000, W, 400);

    const stone = ['#d8c5a0', '#cdb894', '#e0cfad'];
    MAP.solids.forEach((s, idx) => {
      const top = s.y, bot = s.y + 900;
      // الواجهة
      const fg = g.createLinearGradient(0, top, 0, top + 600);
      fg.addColorStop(0, stone[idx]); fg.addColorStop(1, '#6d5f52');
      g.fillStyle = fg; g.fillRect(s.x, top, s.w, bot - top);
      // خطوط الحجر
      g.strokeStyle = 'rgba(90,70,50,0.22)'; g.lineWidth = 1.5;
      for (let yy = top + 34; yy < top + 640; yy += 30) {
        g.beginPath(); g.moveTo(s.x, yy); g.lineTo(s.x + s.w, yy); g.stroke();
        const off = ((yy - top) / 30) % 2 ? 0 : 35;
        for (let xx = s.x + off; xx < s.x + s.w; xx += 70) { g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx, yy + 30); g.stroke(); }
      }
      // الحافة العلوية (الستارة)
      g.fillStyle = '#efe2c4'; g.fillRect(s.x - 6, top, s.w + 12, 12);
      g.fillStyle = 'rgba(80,60,40,0.35)'; g.fillRect(s.x - 6, top + 12, s.w + 12, 4);
      for (let xx = s.x + 14; xx < s.x + s.w - 10; xx += 28) { g.fillStyle = 'rgba(90,70,50,0.35)'; g.beginPath(); g.arc(xx, top + 30, 5, 0, 7); g.fill(); }
      // شبابيك مقوسة
      const nW = Math.floor(s.w / 120);
      for (let i = 0; i < nW; i++) {
        const wx = s.x + (s.w - nW * 120) / 2 + i * 120 + 35, wy = top + 90;
        for (let fl = 0; fl < 2; fl++) {
          const yy = wy + fl * 170;
          g.fillStyle = '#4a3a2c'; g.beginPath(); g.moveTo(wx - 4, yy + 84); g.lineTo(wx - 4, yy + 22); g.arc(wx + 25, yy + 22, 29, Math.PI, 0); g.lineTo(wx + 54, yy + 84); g.fill();
          g.fillStyle = r() < 0.6 ? '#f3b868' : '#2b2433'; g.beginPath(); g.moveTo(wx, yy + 80); g.lineTo(wx, yy + 22); g.arc(wx + 25, yy + 22, 25, Math.PI, 0); g.lineTo(wx + 50, yy + 80); g.fill();
          g.strokeStyle = '#4a3a2c'; g.lineWidth = 3; g.beginPath(); g.moveTo(wx + 25, yy); g.lineTo(wx + 25, yy + 80); g.moveTo(wx, yy + 45); g.lineTo(wx + 50, yy + 45); g.stroke();
        }
      }
      // شناشيل خشب على البيت الأول والثالث
      if (idx !== 1) {
        const sx = s.x + s.w * (idx === 0 ? 0.62 : 0.2), sy = top + 300, sw = 150;
        g.fillStyle = '#5e3d24'; g.fillRect(sx - 8, sy - 10, sw + 16, 12);
        g.fillStyle = '#7a5232'; g.fillRect(sx, sy, sw, 120);
        g.fillStyle = '#5e3d24'; g.fillRect(sx - 8, sy + 120, sw + 16, 14);
        g.strokeStyle = '#4a2f1b'; g.lineWidth = 2;
        for (let xx = sx + 8; xx < sx + sw; xx += 12) { g.beginPath(); g.moveTo(xx, sy + 6); g.lineTo(xx, sy + 114); g.stroke(); }
        for (let yy = sy + 10; yy < sy + 115; yy += 12) { g.beginPath(); g.moveTo(sx + 4, yy); g.lineTo(sx + sw - 4, yy); g.stroke(); }
        g.fillStyle = 'rgba(243,184,104,0.35)'; g.fillRect(sx + 10, sy + 10, sw - 20, 100);
      }
      // باب بالزقاق
      g.fillStyle = '#3d2c22'; g.fillRect(s.x + s.w * 0.35, top + 520, 60, 100);
    });

    // أسلاك المولدة بين السطوح
    g.strokeStyle = 'rgba(25,20,30,0.85)'; g.lineWidth = 2;
    const wire = (x1, y1, x2, y2, sag) => { g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + sag, x2, y2); g.stroke(); };
    wire(420, 560, 900, 470, 60); wire(430, 572, 910, 480, 80); wire(900, 470, 1300, 575, 70); wire(905, 482, 1310, 588, 95); wire(-200, 620, 160, 560, 50);
    // عمود كهرباء بالزقاق
    g.fillStyle = '#2a2430'; g.fillRect(565, 480, 8, 900); g.fillRect(540, 495, 58, 5); g.fillRect(1025, 500, 8, 900); g.fillRect(1000, 515, 58, 5);
    wire(569, 497, 1029, 517, 50);

    this.city = { c, S, X0, Y0 };
  }

  // ---------- أغراض السطوح (خلف اللاعبين) ----------
  drawProps(g) {
    // التانكي
    g.fillStyle = '#5b6470'; g.fillRect(752, 470, 6, 60); g.fillRect(842, 470, 6, 60); g.fillRect(752, 500, 96, 5);
    g.fillStyle = '#cfd7de'; g.beginPath(); g.ellipse(800, 412, 62, 10, 0, 0, 7); g.fill();
    g.fillRect(738, 412, 124, 60);
    g.fillStyle = '#aab5bf'; g.beginPath(); g.ellipse(800, 472, 62, 10, 0, 0, Math.PI); g.fill();
    g.fillStyle = '#e9eef2'; g.fillRect(738, 430, 124, 6); g.fillRect(738, 452, 124, 6);
    g.fillStyle = '#7d8a96'; g.fillRect(790, 400, 20, 8);
    // الستلايت على السطح الثالث
    g.save(); g.translate(1470, 630);
    g.fillStyle = '#58606a'; g.fillRect(-3, -50, 6, 50);
    g.rotate(-0.5); g.fillStyle = '#e6e8ea'; g.beginPath(); g.ellipse(0, -60, 30, 14, 0, 0, 7); g.fill();
    g.fillStyle = '#b9bec4'; g.beginPath(); g.ellipse(0, -60, 22, 9, 0, 0, 7); g.fill();
    g.restore();
    // انتين وحبل غسيل على السطح الأول
    g.strokeStyle = '#4a4550'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(100, 610); g.lineTo(100, 470); g.moveTo(82, 480); g.lineTo(118, 480); g.moveTo(86, 495); g.lineTo(114, 495); g.stroke();
    g.beginPath(); g.moveTo(250, 610); g.lineTo(250, 515); g.moveTo(500, 610); g.lineTo(500, 515); g.stroke();
    g.lineWidth = 1.5; g.beginPath(); g.moveTo(250, 520); g.quadraticCurveTo(375, 545, 500, 520); g.stroke();
    const sway = Math.sin(this.time * 2) * 3 + (this.windNow || 0) * 14;
    const cloth = (x, col, w, h) => { g.fillStyle = col; g.beginPath(); g.moveTo(x, 532); g.lineTo(x + w, 532); g.lineTo(x + w + sway, 532 + h); g.lineTo(x + sway, 532 + h); g.fill(); };
    cloth(290, '#e9e5da', 34, 70); cloth(345, '#7b8592', 30, 64); cloth(400, '#c9b18a', 26, 40); cloth(440, '#e9e5da', 22, 26);
  }

  // ---------- الكاميرا ----------
  updateCam(rs, dt) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, n = 0;
    for (const p of rs.p) {
      if (!(p.fl & 1)) continue;
      if (p.y > 1150 || p.x < -250 || p.x > 1850) continue;
      x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y - 100); y1 = Math.max(y1, p.y); n++;
    }
    let tx = 800, ty = 560, tz = this.base;
    if (n) {
      tx = (x0 + x1) / 2; ty = (y0 + y1) / 2;
      const zx = this.cw / (x1 - x0 + 700), zy = this.ch / (y1 - y0 + 520);
      tz = Math.max(this.base * 1.0, Math.min(this.base * 1.45, Math.min(zx, zy)));
    }
    // ما نطلع برّه حدود الساحة
    const hw = this.cw / 2 / tz, hh = this.ch / 2 / tz;
    tx = Math.max(-120 + hw, Math.min(1720 - hw, tx));
    ty = Math.max(180 + hh, Math.min(1000 - hh, ty));
    if (hw * 2 > 1840) tx = 800;
    const k = Math.min(1, dt * 3.2);
    this.cam.x += (tx - this.cam.x) * k; this.cam.y += (ty - this.cam.y) * k; this.cam.z += (tz - this.cam.z) * k;
  }

  w2s(x, y) { return [(x - this.cam.x) * this.cam.z + this.cw / 2, (y - this.cam.y) * this.cam.z + this.ch / 2]; }

  // ---------- المؤثرات ----------
  onEvent(e) {
    const m = this.meta;
    switch (e.e) {
      case 'hit': {
        const big = e.p > 650;
        this.pop(e.x, e.y - 30, pick(HIT_WORDS[e.k] || HIT_WORDS.shove), e.k === 'melon' ? '#ff6b6b' : e.k === 'pan' ? '#ffe066' : '#fff', big ? 64 : 46);
        this.burst(e.x, e.y, e.k === 'chick' ? 'feather' : 'star', big ? 14 : 8);
        this.shake = Math.min(18, this.shake + e.p / 70);
        SFX.hit(e.k, e.p);
        if (e.id === this.me) vibrate(big ? 60 : 30);
        break;
      }
      case 'swing': SFX.whoosh(e.s); break;
      case 'jump': SFX.jump(e.d); if (e.d) this.burst(this.lastPos(e.id).x, this.lastPos(e.id).y, 'dust', 5); break;
      case 'flap': SFX.flap(); this.burst(e.x, e.y, 'feather', 3); break;
      case 'thud': this.burst(e.x, e.y, 'dust', 8); SFX.thud(e.p); this.shake = Math.min(14, this.shake + 4); break;
      case 'ko': {
        const name = (m[e.id] && m[e.id].name) || '';
        this.pop(e.x, Math.min(e.y, 980) - 80, pick(KO_WORDS), '#ffd23f', 80, 1.8);
        this.pop(e.x, Math.min(e.y, 980) - 20, name, '#fff', 40, 1.8);
        this.burst(e.x, Math.min(e.y, 1000), e.top ? 'star' : 'dust', 26);
        this.shake = 22; SFX.ko(); if (e.id === this.me) vibrate(200);
        break;
      }
      case 'splat': this.burst(e.x, e.y, 'melon', 30); SFX.splat(); this.shake = Math.min(16, this.shake + 8); break;
      case 'slipfall': this.pop(e.x, e.y - 40, 'زلگ!', '#ff8fa3', 54); SFX.slip(); break;
      case 'wind': this.banner(e.d > 0 ? 'عجاج ←' : '→ عجاج', '#f2d6a2', 2.2); SFX.wind(); break;
      case 'pick': SFX.pick(); break;
      case 'throw': SFX.whoosh(1); break;
      case 'grab': this.pop(e.x, e.y - 40, pick(['تعال هنا!', 'مسكتك!']), '#9fe0ff', 44); SFX.pick(); break;
      case 'escape': this.pop(e.x, e.y - 40, 'فلتت!', '#b8f5b0', 40); break;
      case 'break': this.pop(e.x, e.y, 'انكسرت الطاوة!', '#ffe066', 40); this.burst(e.x, e.y, 'spark', 12); SFX.hit('pan', 900); break;
      case 'clink': if (e.k === 'pan') SFX.clink(); break;
      case 'drop': SFX.drop(); break;
      case 'count': SFX.tick(); break;
      case 'go': SFX.go(); this.banner('يلا!', '#ffd23f', 1.0, 150); break;
      case 'round': SFX.round(); break;
      case 'champ': SFX.round(); break;
      case 'pc': this.banner('انقطعت الكهرباء!', '#ffd23f', 1.8, 80); SFX.powerOff(); break;
      case 'gen': this.banner('اشتغلت المولدة', '#b8f5b0', 1.4, 64); SFX.genStart(); break;
      case 'tank': this.banner('التانكي فاض!', '#9fe0ff', 1.6, 80); SFX.splash(); break;
      case 'kite': this.pop(e.x, e.y - 30, 'طيارة ورق!', '#ffd23f', 50); SFX.whoosh(1); break;
      case 'truck': this.banner('سيارة الغاز وصلت!', '#ffe066', 1.6, 70); SFX.gas(); break;
      case 'boing': this.pop(e.x, e.y - 40, 'بوينگ!', '#9fe0ff', 60); SFX.boing(); break;
      case 'sudden': this.banner('طوّلتوا! الضربات صارت أقوى', '#ff8f6b', 2, 56); break;
    }
  }

  lastPos(id) { return (this.anim[id] && this.anim[id].pos) || { x: 800, y: 500 }; }

  pop(x, y, text, color, size, life) { this.pops.push({ x, y, text, color, size, life: life || 1.1, max: life || 1.1, rot: (Math.random() - 0.5) * 0.3 }); }
  banner(text, color, life, size) { this.banners.push({ text, color, life, max: life, size: size || 110 }); }

  burst(x, y, type, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = 120 + Math.random() * 380;
      const p = { x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 150, life: 0.5 + Math.random() * 0.6, type, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14, size: 4 + Math.random() * 6 };
      if (type === 'melon') { p.color = Math.random() < 0.65 ? '#e5404f' : (Math.random() < 0.5 ? '#2f7d3a' : '#1a1a1a'); p.size = 5 + Math.random() * 9; p.vy -= 200; }
      if (type === 'dust') { p.vy = -Math.random() * 160; p.vx *= 0.6; p.size = 10 + Math.random() * 16; p.color = 'rgba(220,205,180,'; }
      if (type === 'feather') { p.vy = -100 - Math.random() * 200; p.vx *= 0.5; p.life = 1.2 + Math.random(); }
      if (type === 'star') { p.color = Math.random() < 0.5 ? '#ffe066' : '#fff'; }
      if (type === 'spark') { p.color = '#cfd3d8'; }
      this.parts.push(p);
    }
  }

  // ---------- الرسم الرئيسي ----------
  draw(rs, dt) {
    this.time += dt;
    const g = this.ctx, dpr = this.dpr;
    this.windNow = rs.w || 0;
    this.updateCam(rs, dt);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(this.sky, 0, 0);

    const z = this.cam.z;
    let sx = 0, sy = 0;
    if (this.shake > 0.2) { sx = (Math.random() - 0.5) * this.shake; sy = (Math.random() - 0.5) * this.shake; this.shake *= Math.pow(0.002, dt); } else this.shake = 0;
    g.setTransform(dpr * z, 0, 0, dpr * z, dpr * (this.cw / 2 - this.cam.x * z + sx), dpr * (this.ch / 2 - this.cam.y * z + sy));

    const C = this.city;
    g.drawImage(C.c, C.X0, C.Y0, C.c.width / C.S, C.c.height / C.S);
    this.drawProps(g);

    // برك البطيخ
    for (const u of rs.pu) {
      g.globalAlpha = Math.min(1, u.t / 1.5) * 0.85;
      g.fillStyle = u.k === 'water' ? '#5fb0f0' : '#c93848'; g.beginPath(); g.ellipse(u.x, u.y + 2, u.w / 2, 7, 0, 0, 7); g.fill();
      g.fillStyle = '#e8606d'; g.beginPath(); g.ellipse(u.x - 10, u.y + 1, u.w / 3, 3, 0, 0, 7); g.fill();
      g.fillStyle = '#1a1a1a';
      for (let i = -3; i <= 3; i++) g.fillRect(u.x + i * 19, u.y + (i % 2 ? 0 : 3), 3, 2);
      g.globalAlpha = 1;
    }

    // الأغراض غير الممسوكة
    for (const it of rs.it) if (!it.held) this.drawItem(g, it);

    // اللاعبين
    const order = rs.p.slice().sort((a, b) => (a.fl & 8) - (b.fl & 8));
    for (const p of order) this.drawPlayer(g, p, rs, dt);

    for (const it of rs.it) if (it.held) this.drawItem(g, it);

    this.drawParticles(g, dt);
    if (rs.w) this.drawWind(g, rs.w, dt);
    this.drawPops(g, dt);

    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.drawDemo) return;
    this.drawOffscreenArrows(g, rs);
    this.drawHud(g, rs);
    this.drawBanners(g, rs, dt);
  }

  // ---------- اللاعب ----------
  drawPlayer(g, p, rs, dt) {
    const meta = this.meta[p.id]; if (!meta) return;
    let a = this.anim[p.id];
    if (!a) a = this.anim[p.id] = { walk: 0, lean: 0, hl: 0, pos: { x: p.x, y: p.y }, blink: 0 };
    a.pos = { x: p.x, y: p.y };
    if (!(p.fl & 1)) return;
    const onG = !!(p.fl & 2);
    const spd = Math.abs(p.vx);
    if (onG) a.walk += dt * spd / 26; else a.walk += dt * 3;
    a.lean += ((Math.max(-1, Math.min(1, p.vx / G.RUN)) * 0.13) - a.lean) * Math.min(1, dt * 10);
    a.hl += ((-p.vx * 0.012) - a.hl) * Math.min(1, dt * 8);
    a.blink -= dt; if (a.blink < -3) a.blink = 0.12 + Math.random() * 0.1;

    // ظل وحلقة اللون
    if (onG) {
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(p.x, p.y + 1, 26, 6, 0, 0, 7); g.fill();
      g.strokeStyle = PCOL[meta.col % 8]; g.lineWidth = 3; g.beginPath(); g.ellipse(p.x, p.y + 1, 28, 7, 0, 0, 7); g.stroke();
    }
    if ((p.fl & 4) && rs.ph === 'play' && Math.floor(this.time * 12) % 2) g.globalAlpha = 0.45;

    let shk = 0;
    if (p.charge >= 0) shk = (Math.random() - 0.5) * 4 * Math.min(1, p.charge + 0.2);
    g.save();
    g.translate(p.x + shk, p.y);
    g.translate(0, -46); g.rotate(p.rot); g.translate(0, 46);
    g.scale(p.face, 1);
    g.rotate(onG && !(p.fl & 32) ? a.lean * p.face : 0);
    this.drawMan(g, SKINS[meta.skin % SKINS.length], p, a, onG);
    g.restore();
    g.globalAlpha = 1;

    // دوخة
    if (p.fl & 16) {
      for (let i = 0; i < 3; i++) {
        const an = this.time * 5 + i * 2.1;
        this.star(g, p.x + Math.cos(an) * 22, p.y - 118 + Math.sin(an) * 6, 6, '#ffe066');
      }
    }
    if (!this.hideNames) this.drawName(g, p, meta);
  }

  drawName(g, p, meta) {
    g.font = `22px ${FONT_FUN}`; g.textAlign = 'center';
    const ny = p.y - (p.fl & 8 ? 150 : 128);
    const tw = g.measureText(meta.name).width + 18;
    g.fillStyle = 'rgba(15,12,25,0.6)'; this.rrect(g, p.x - tw / 2, ny - 22, tw, 28, 10); g.fill();
    g.fillStyle = PCOL[meta.col % 8]; g.fillText(meta.name, p.x, ny);
    if (p.id === this.me) { g.fillStyle = PCOL[meta.col % 8]; g.beginPath(); g.moveTo(p.x - 8, ny + 10); g.lineTo(p.x + 8, ny + 10); g.lineTo(p.x, ny + 18); g.fill(); }
  }

  drawMan(g, sk, p, a, onG) {
    const t = this.time;
    const stun = !!(p.fl & 32), held = !!(p.fl & 8), holdingP = !!(p.fl & 64);
    const act = p.act, at = p.actT;
    const walkAmt = onG ? Math.min(1, Math.abs(p.vx) / 200) : 0;
    const w = a.walk;
    const flail = held || (stun && !onG);
    const fl = Math.sin(t * 22);

    // وضعية الرجلين
    let fA = Math.sin(w) * 0.6 * walkAmt, bA = -fA;
    let fFoot = null;
    if (!onG && !flail) { fA = 0.5; bA = -0.25; }
    if (flail) { fA = 0.7 * fl; bA = -0.7 * fl; }
    if (act === 'k' && at < 0.28) fFoot = [60, -44];
    if (act === 'w') { fFoot = [16, -22]; }
    // وضعية اليدين
    const sh = [4, -71], shB = [-4, -71];
    let hF = [6 + Math.sin(-w) * 12 * walkAmt, -42], hB = [-2 + Math.sin(w) * 12 * walkAmt, -42];
    if (!onG && !flail) { hF = [20, -92]; hB = [-18, -88]; }
    if (flail) { hF = [22 + fl * 8, -100 - fl * 10]; hB = [-22 - fl * 8, -96 + fl * 10]; }
    if (act === 'p' && at < 0.2) { hF = [52, -66]; hB = [-12, -50]; }
    if (act === 'w') { hF = [-22, -64]; hB = [-26, -56]; }
    if (act === 'k' && at < 0.28) { hF = [-14, -82]; hB = [-20, -60]; }
    if (act === 't' && at < 0.25) { hF = [42, -84]; }
    if ((act === 'u' || act === 'g') && at < 0.25) { hF = [40, -58]; hB = [34, -54]; }
    if (p.hk) hF = [30, -60];
    if (act === 's' && at < 0.22) { const an = -2.3 + (at / 0.22) * 3.0; hF = [sh[0] + Math.cos(an) * 34, sh[1] + Math.sin(an) * 34]; }
    if (holdingP) { hF = [8, -110]; hB = [-6, -110]; }
    const lean = act === 'w' ? -0.18 : 0;
    g.rotate(lean);

    const pantsLeg = sk.type !== 'robe';
    const legCol = pantsLeg ? sk.pants : sk.skin;
    const hip = [0, -36];
    const footPos = (ang) => [hip[0] + Math.sin(ang) * 36, hip[1] + Math.cos(ang) * 36];
    const drawLeg = (ang, front, override) => {
      const f = override || footPos(ang);
      g.strokeStyle = legCol; g.lineWidth = pantsLeg ? 11 : 8; g.lineCap = 'round';
      g.beginPath(); g.moveTo(hip[0] + (front ? 3 : -3), hip[1]); g.lineTo(f[0], f[1]); g.stroke();
      if (sk.type === 'track') { g.strokeStyle = sk.stripe; g.lineWidth = 2; g.beginPath(); g.moveTo(hip[0] + (front ? 3 : -3) + 4, hip[1]); g.lineTo(f[0] + 4, f[1]); g.stroke(); }
      g.fillStyle = '#1e1a1a'; g.beginPath(); g.ellipse(f[0] + 5, f[1] + 1, 10, 4.5, 0, 0, 7); g.fill();
    };
    const sleeve = sk.type === 'robe' ? sk.robe : sk.type === 'vest' ? sk.skin : sk.shirt;
    const drawArm = (s0, h, front) => {
      const el = [(s0[0] + h[0]) / 2 - (front ? 2 : 4), (s0[1] + h[1]) / 2 + 5];
      g.strokeStyle = front ? sleeve : this.shadeCol(sleeve); g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(s0[0], s0[1]); g.quadraticCurveTo(el[0], el[1], h[0], h[1]); g.stroke();
      g.fillStyle = sk.skin; g.beginPath(); g.arc(h[0], h[1], 5.5, 0, 7); g.fill();
    };

    // خلف
    drawArm(shB, hB, false);
    drawLeg(bA, false);
    // الجسم
    const bel = sk.belly;
    if (sk.type === 'robe') {
      g.fillStyle = sk.robe;
      g.beginPath(); g.moveTo(-13, -77); g.lineTo(13, -77);
      g.quadraticCurveTo(17 + bel * 16, -48, 20 + bel * 4, -14);
      g.quadraticCurveTo(0, -10 + Math.sin(t * 6) * 1.5, -20, -14);
      g.quadraticCurveTo(-17, -48, -13, -77); g.fill();
      g.fillStyle = sk.shade; g.beginPath(); g.moveTo(-13, -77); g.lineTo(-6, -77); g.lineTo(-9, -14); g.lineTo(-20, -14); g.quadraticCurveTo(-17, -48, -13, -77); g.fill();
      g.strokeStyle = sk.shade; g.lineWidth = 1.5; g.beginPath(); g.moveTo(6, -76); g.lineTo(7, -58); g.stroke();
    } else {
      // بنطرون للورك
      g.fillStyle = sk.pants; g.beginPath(); g.moveTo(-13, -46); g.lineTo(14 + bel * 4, -46); g.lineTo(13, -32); g.lineTo(-13, -32); g.fill();
      g.fillStyle = sk.shirt;
      g.beginPath(); g.moveTo(-13, -77); g.lineTo(13, -77); g.quadraticCurveTo(17 + bel * 18, -58, 14 + bel * 6, -40); g.lineTo(-14, -40); g.quadraticCurveTo(-16, -58, -13, -77); g.fill();
      if (sk.type === 'vest') { g.fillStyle = sk.skin; g.beginPath(); g.moveTo(-7, -77); g.quadraticCurveTo(2, -66, 9, -77); g.fill(); g.fillStyle = 'rgba(0,0,0,0.08)'; g.beginPath(); g.arc(10 + bel * 8, -52, 8 + bel * 4, 0, 7); g.fill(); }
      if (sk.type === 'suit') { g.strokeStyle = '#5a6f86'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(8, -76); g.lineTo(10, -42); g.stroke(); g.fillStyle = '#7a2e2e'; g.beginPath(); g.moveTo(5, -75); g.lineTo(9, -75); g.lineTo(8, -56); g.fill(); }
      if (sk.type === 'track') { g.strokeStyle = sk.stripe; g.lineWidth = 2; g.beginPath(); g.moveTo(1, -77); g.lineTo(2, -40); g.stroke(); }
    }
    drawLeg(fA, true, fFoot);

    // الرأس
    const hx = 2 + a.hl * 0.3, hy = -91 + (onG ? Math.sin(t * 3) * 0.6 : 0);
    g.fillStyle = sk.skin; g.fillRect(-3, -80, 9, 8);
    g.beginPath(); g.arc(hx, hy, 15, 0, 7); g.fill();
    // الشعر/غطاء الرأس الخلفي
    this.drawHeadwear(g, sk, hx, hy, true);
    // الأنف
    g.fillStyle = this.shadeCol(sk.skin, 0.88); g.beginPath(); g.ellipse(hx + 14.5, hy + 1, 5.5, 6.5, 0.2, 0, 7); g.fill();
    // العين
    const hurt = stun || held;
    const charging = p.charge >= 0;
    if (hurt) {
      g.strokeStyle = '#1b1414'; g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(hx + 5, hy - 7); g.lineTo(hx + 11, hy - 1); g.moveTo(hx + 11, hy - 7); g.lineTo(hx + 5, hy - 1); g.stroke();
    } else if (a.blink > 0) {
      g.strokeStyle = '#1b1414'; g.lineWidth = 2; g.beginPath(); g.moveTo(hx + 5, hy - 4); g.lineTo(hx + 11, hy - 4); g.stroke();
    } else {
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(hx + 8, hy - 4, 4, 4.6, 0, 0, 7); g.fill();
      g.fillStyle = '#1b1414'; g.beginPath(); g.arc(hx + 9.3, hy - 3.6, 2.2, 0, 7); g.fill();
    }
    // الحاجب
    g.strokeStyle = sk.hair; g.lineWidth = 3.6; g.lineCap = 'round';
    g.beginPath();
    if (charging) { g.moveTo(hx + 2, hy - 12); g.lineTo(hx + 13, hy - 8); }
    else if (hurt) { g.moveTo(hx + 2, hy - 10); g.lineTo(hx + 13, hy - 13); }
    else { g.moveTo(hx + 2, hy - 11); g.lineTo(hx + 13, hy - 11); }
    g.stroke();
    if (sk.glasses) { g.strokeStyle = '#222'; g.lineWidth = 1.8; g.beginPath(); g.arc(hx + 8.5, hy - 4, 5.5, 0, 7); g.moveTo(hx + 3, hy - 5); g.lineTo(hx - 9, hy - 6); g.stroke(); }
    // اللحية
    if (sk.beard === 'white' || sk.beard === 'black') {
      g.fillStyle = sk.beard === 'white' ? '#efece6' : '#221a15';
      g.beginPath(); g.moveTo(hx - 8, hy + 2); g.quadraticCurveTo(hx - 4, hy + 22, hx + 8, hy + 19); g.quadraticCurveTo(hx + 15, hy + 15, hx + 14, hy + 6); g.lineTo(hx + 4, hy + 8); g.fill();
    } else if (sk.beard === 'stubble') {
      g.fillStyle = 'rgba(40,30,25,0.35)'; g.beginPath(); g.moveTo(hx - 6, hy + 3); g.quadraticCurveTo(hx, hy + 16, hx + 13, hy + 9); g.lineTo(hx + 4, hy + 6); g.fill();
    }
    // الحلگ
    g.fillStyle = '#4a1e1e';
    if (hurt || (p.fl & 16)) { g.beginPath(); g.ellipse(hx + 10, hy + 9, 3.4, 4.5, 0, 0, 7); g.fill(); }
    else if (charging) { g.fillStyle = '#fff'; g.fillRect(hx + 6, hy + 7, 8, 3); g.strokeStyle = '#4a1e1e'; g.lineWidth = 1; g.strokeRect(hx + 6, hy + 7, 8, 3); }
    else { g.strokeStyle = '#4a1e1e'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(hx + 7, hy + 9); g.lineTo(hx + 12, hy + 8.5); g.stroke(); }
    // الشارب
    if (sk.mus) {
      g.fillStyle = sk.mus === 'white' ? '#efece6' : '#1e1612';
      if (sk.mus === 'thin') { g.fillRect(hx + 7, hy + 4, 9, 2.2); }
      else { g.beginPath(); g.moveTo(hx + 3, hy + 6); g.quadraticCurveTo(hx + 10, hy + 1, hx + 18, hy + 5); g.quadraticCurveTo(hx + 19, hy + 9, hx + 15, hy + 8); g.quadraticCurveTo(hx + 10, hy + 6, hx + 5, hy + 9); g.fill(); }
    }
    this.drawHeadwear(g, sk, hx, hy, false);
    // احمرار الشحن
    if (charging) { g.fillStyle = `rgba(255,40,40,${0.12 + Math.min(1, p.charge) * 0.3})`; g.beginPath(); g.arc(hx, hy, 15, 0, 7); g.fill(); }

    drawArm(sh, hF, true);
  }

  drawHeadwear(g, sk, hx, hy, back) {
    const h = sk.head;
    if (h === 'shmagh' || h === 'yashmagh') {
      if (back) {
        g.fillStyle = sk.hc; g.beginPath(); g.moveTo(hx - 15, hy - 6); g.quadraticCurveTo(hx - 22, hy + 14, hx - 18, hy + 26); g.lineTo(hx - 4, hy + 20); g.lineTo(hx - 2, hy); g.fill();
        return;
      }
      g.fillStyle = sk.hc;
      g.beginPath(); g.moveTo(hx - 17, hy + 6); g.quadraticCurveTo(hx - 18, hy - 20, hx + 1, hy - 19); g.quadraticCurveTo(hx + 17, hy - 18, hx + 15, hy - 6); g.lineTo(hx + 12, hy - 8); g.quadraticCurveTo(hx, hy - 15, hx - 6, hy - 4); g.lineTo(hx - 8, hy + 8); g.fill();
      if (h === 'shmagh') {
        g.save(); g.clip();
        g.fillStyle = sk.hc2;
        for (let yy = -22; yy < 10; yy += 5) for (let xx = -20; xx < 20; xx += 5) if (((xx + yy) / 5) % 2 === 0) g.fillRect(hx + xx, hy + yy, 2.2, 2.2);
        g.restore();
      } else { g.strokeStyle = sk.hc2; g.lineWidth = 1; g.beginPath(); g.moveTo(hx - 12, hy - 12); g.lineTo(hx + 8, hy - 14); g.stroke(); }
      g.strokeStyle = '#111'; g.lineWidth = 3.2;
      g.beginPath(); g.ellipse(hx, hy - 15, 15, 4, -0.05, 0, 7); g.stroke();
      g.lineWidth = 2.2; g.beginPath(); g.ellipse(hx, hy - 19, 13, 3, -0.05, 0, 7); g.stroke();
    } else if (h === 'taqiya') {
      if (back) return;
      g.fillStyle = sk.hc; g.beginPath(); g.ellipse(hx, hy - 9, 15.5, 10, 0, Math.PI, 0); g.fill();
      g.strokeStyle = '#d6d0c2'; g.lineWidth = 1; g.beginPath(); g.moveTo(hx - 14, hy - 12); g.lineTo(hx + 14, hy - 12); g.stroke();
    } else if (h === 'bald') {
      if (back) { g.fillStyle = sk.hair; g.beginPath(); g.ellipse(hx - 9, hy - 1, 6, 9, 0.3, 0, 7); g.fill(); return; }
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.ellipse(hx - 2, hy - 11, 6, 2.5, -0.3, 0, 7); g.fill();
    } else if (h === 'hair') {
      if (back) return;
      g.fillStyle = sk.hair; g.beginPath(); g.moveTo(hx - 15, hy + 2); g.quadraticCurveTo(hx - 17, hy - 18, hx, hy - 16); g.quadraticCurveTo(hx + 14, hy - 16, hx + 13, hy - 9); g.quadraticCurveTo(hx, hy - 12, hx - 8, hy - 6); g.lineTo(hx - 9, hy + 4); g.fill();
    } else if (h === 'spiky') {
      if (back) return;
      g.fillStyle = sk.hair; g.beginPath(); g.moveTo(hx - 15, hy + 2);
      const pts = [[-17, -10], [-14, -24], [-7, -16], [-2, -28], [3, -17], [10, -25], [11, -14], [17, -16], [13, -9]];
      for (const [px, py] of pts) g.lineTo(hx + px, hy + py);
      g.quadraticCurveTo(hx, hy - 11, hx - 8, hy - 5); g.lineTo(hx - 9, hy + 4); g.fill();
    }
  }

  shadeCol(hex, f) {
    f = f || 0.78;
    const n = parseInt(hex.slice(1), 16);
    const r = Math.round(((n >> 16) & 255) * f), gg = Math.round(((n >> 8) & 255) * f), b = Math.round((n & 255) * f);
    return `rgb(${r},${gg},${b})`;
  }

  // ---------- الأغراض ----------
  drawItem(g, it) {
    if (it.blink && Math.floor(this.time * 8) % 2) return;
    g.save(); g.translate(it.x, it.y - 11); g.rotate(it.rot);
    if (it.held && it.face < 0) g.scale(-1, 1);
    if (it.k === 'slip') {
      g.fillStyle = '#163f80'; this.rrect(g, -18, 2, 36, 8, 4); g.fill();
      g.fillStyle = '#2f7be0'; this.rrect(g, -18, -1, 36, 6, 3); g.fill();
      g.strokeStyle = '#1b5cc4'; g.lineWidth = 3.4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-6, 1); g.lineTo(5, -7); g.lineTo(12, 1); g.moveTo(5, -7); g.lineTo(5, 1); g.stroke();
    } else if (it.k === 'pan') {
      g.fillStyle = '#5b3a22'; this.rrect(g, 10, -3, 26, 6, 3); g.fill();
      g.fillStyle = '#2a2a2e'; g.beginPath(); g.ellipse(-4, 0, 16, 14, 0, 0, 7); g.fill();
      g.fillStyle = '#45464c'; g.beginPath(); g.ellipse(-4, 0, 11, 9.5, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.25)'; g.beginPath(); g.ellipse(-9, -5, 4, 2, -0.5, 0, 7); g.fill();
    } else if (it.k === 'melon') {
      g.fillStyle = '#2f7d3a'; g.beginPath(); g.ellipse(0, 0, 20, 15, 0, 0, 7); g.fill();
      g.strokeStyle = '#1b5426'; g.lineWidth = 3;
      for (const k of [-10, 0, 10]) { g.beginPath(); g.moveTo(k - 3, -14); g.quadraticCurveTo(k + 3, 0, k - 3, 14); g.stroke(); }
      g.fillStyle = 'rgba(255,255,255,0.2)'; g.beginPath(); g.ellipse(-7, -7, 5, 3, -0.4, 0, 7); g.fill();
    } else if (it.k === 'chick') {
      const f = it.face || 1; g.scale(f, 1);
      const flap = Math.sin(this.time * 30) * 0.6;
      g.strokeStyle = '#e39a2b'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-3, 8); g.lineTo(-4, 15); g.moveTo(4, 8); g.lineTo(5, 15); g.stroke();
      g.fillStyle = '#f3ead8'; g.beginPath(); g.ellipse(0, 0, 15, 11, 0, 0, 7); g.fill();
      g.beginPath(); g.moveTo(-12, -2); g.lineTo(-20, -10); g.lineTo(-15, 3); g.fill();
      g.fillStyle = '#b07a43'; g.save(); g.translate(-2, -1); g.rotate(-0.3 + flap); g.beginPath(); g.ellipse(0, 0, 9, 5, 0, 0, 7); g.fill(); g.restore();
      g.fillStyle = '#f3ead8'; g.beginPath(); g.arc(11, -10, 7, 0, 7); g.fill();
      g.fillStyle = '#d63a2e'; g.beginPath(); g.arc(10, -17, 3, 0, 7); g.arc(13, -16, 2.6, 0, 7); g.fill();
      g.fillStyle = '#e39a2b'; g.beginPath(); g.moveTo(17, -11); g.lineTo(22, -9); g.lineTo(17, -7); g.fill();
      g.fillStyle = '#111'; g.beginPath(); g.arc(13, -11, 1.4, 0, 7); g.fill();
    }
    g.restore();
  }

  drawParticles(g, dt) {
    const keep = [];
    for (const p of this.parts) {
      p.life -= dt; if (p.life <= 0) continue;
      p.vy += (p.type === 'feather' ? 120 : p.type === 'dust' ? -40 : 900) * dt;
      if (p.type === 'feather') { p.vx *= 0.97; p.x += Math.sin(this.time * 6 + p.rot) * 40 * dt; }
      if (p.type === 'dust') { p.vx *= 0.93; p.size += 20 * dt; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      const al = Math.min(1, p.life * 2);
      if (p.type === 'dust') { g.fillStyle = p.color + (al * 0.45) + ')'; g.beginPath(); g.arc(p.x, p.y, p.size, 0, 7); g.fill(); }
      else if (p.type === 'star') { g.globalAlpha = al; this.star(g, p.x, p.y, p.size, p.color); g.globalAlpha = 1; }
      else if (p.type === 'feather') { g.globalAlpha = al; g.fillStyle = '#f6f0e4'; g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.beginPath(); g.ellipse(0, 0, 7, 2.6, 0, 0, 7); g.fill(); g.restore(); g.globalAlpha = 1; }
      else { g.globalAlpha = al; g.fillStyle = p.color; g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66); g.restore(); g.globalAlpha = 1; }
      keep.push(p);
    }
    this.parts = keep;
  }

  drawWind(g, d, dt) {
    if (!this.windLines) this.windLines = [];
    while (this.windLines.length < 40) this.windLines.push({ x: Math.random() * 2400 - 400, y: 150 + Math.random() * 900, l: 40 + Math.random() * 90, s: 900 + Math.random() * 700 });
    g.strokeStyle = 'rgba(240,220,180,0.35)'; g.lineWidth = 2; g.lineCap = 'round';
    for (const L of this.windLines) {
      L.x += d * L.s * dt;
      if (L.x > 2000) L.x = -400; if (L.x < -400) L.x = 2000;
      g.beginPath(); g.moveTo(L.x, L.y); g.lineTo(L.x - d * L.l, L.y + Math.sin(L.x / 80) * 4); g.stroke();
    }
    if (Math.random() < dt * 20) this.parts.push({ x: d > 0 ? this.cam.x - 900 : this.cam.x + 900, y: 300 + Math.random() * 700, vx: d * 700, vy: -40, life: 2.5, type: 'dust', rot: 0, vr: 0, size: 6, color: 'rgba(210,190,150,' });
  }

  drawPops(g, dt) {
    const keep = [];
    g.textAlign = 'center'; g.lineJoin = 'round';
    for (const p of this.pops) {
      p.life -= dt; if (p.life <= 0) continue;
      const age = p.max - p.life;
      const sc = age < 0.15 ? 0.4 + age / 0.15 * 0.85 : 1.25 - Math.min(0.25, (age - 0.15) * 1.2);
      const yy = p.y - age * 40;
      g.save(); g.translate(p.x, yy); g.rotate(p.rot); g.scale(sc, sc);
      g.globalAlpha = Math.min(1, p.life * 3);
      const size = Math.max(p.size, p.size * 0.9 / Math.max(0.6, this.cam.z / this.base));
      g.font = `${Math.round(size)}px ${FONT_FUN}`;
      g.strokeStyle = '#1a1022'; g.lineWidth = size * 0.16; g.strokeText(p.text, 0, 0);
      g.fillStyle = p.color; g.fillText(p.text, 0, 0);
      g.restore();
      keep.push(p);
    }
    g.globalAlpha = 1;
    this.pops = keep;
  }

  drawOffscreenArrows(g, rs) {
    for (const p of rs.p) {
      if (!(p.fl & 1)) continue;
      const [sx, sy] = this.w2s(p.x, p.y - 50);
      if (sx > -10 && sx < this.cw + 10 && sy > -10 && sy < this.ch + 10) continue;
      const cx = Math.max(24, Math.min(this.cw - 24, sx)), cy = Math.max(60, Math.min(this.ch - 24, sy));
      const meta = this.meta[p.id]; if (!meta) continue;
      g.fillStyle = PCOL[meta.col % 8]; g.beginPath(); g.arc(cx, cy, 13, 0, 7); g.fill();
      g.fillStyle = '#111'; g.font = `14px ${FONT_FUN}`; g.textAlign = 'center'; g.fillText('!', cx, cy + 5);
    }
  }

  // ---------- الواجهة ----------
  drawHud(g, rs) {
    const ps = rs.p.filter(p => this.meta[p.id]);
    const n = ps.length; if (!n) return;
    const avail = this.cw - 76 - 10; // نترك مكان زر الإيقاف
    const cw = Math.min(170, avail / n - 8), chh = 54;
    const x0 = 10 + (avail - n * (cw + 8) + 8) / 2;
    ps.forEach((p, i) => {
      const m = this.meta[p.id], col = PCOL[m.col % 8];
      const x = this.cw - (x0 + i * (cw + 8)) - cw, y = 8;
      const alive = p.fl & 1;
      g.globalAlpha = alive ? 1 : 0.45;
      g.fillStyle = 'rgba(16,12,28,0.72)'; this.rrect(g, x, y, cw, chh, 12); g.fill();
      g.fillStyle = col; this.rrect(g, x + cw - 7, y + 6, 4, chh - 12, 2); g.fill();
      const narrow = cw < 125, d = p.dmg;
      g.textAlign = 'right'; g.fillStyle = '#fff'; g.font = `${narrow ? 11 : 13}px ${FONT_UI}`;
      g.save(); g.beginPath(); g.rect(x + 4, y, cw - 14, chh); g.clip();
      g.fillText(m.name, x + cw - (narrow ? 12 : 14), y + (narrow ? 16 : 20));
      g.restore();
      // انتصارات
      for (let k = 0; k < G.TARGET_WINS; k++) { g.fillStyle = k < p.wins ? '#ffd23f' : 'rgba(255,255,255,0.18)'; g.beginPath(); if (narrow) g.arc(x + 10 + k * 9, y + 13, 3, 0, 7); else g.arc(x + cw - 18 - k * 13, y + 38, 4.5, 0, 7); g.fill(); }
      g.fillStyle = !alive ? '#888' : d < 50 ? '#fff' : d < 100 ? '#ffe066' : d < 150 ? '#ff9a3a' : '#ff4b4b';
      g.font = `${alive ? (narrow ? 22 : 26) : 20}px ${FONT_FUN}`;
      g.textAlign = narrow ? 'center' : 'left';
      g.fillText(alive ? d + '%' : '✕', narrow ? x + cw / 2 - 3 : x + 10, y + (narrow ? 44 : 38));
      g.globalAlpha = 1;
    });
  }

  drawBanners(g, rs, dt) {
    g.textAlign = 'center'; g.lineJoin = 'round';
    const big = (text, color, size, y, alpha) => {
      g.globalAlpha = alpha == null ? 1 : alpha;
      const s = Math.round(size * Math.min(1.2, this.ch / 700));
      g.font = `${s}px ${FONT_FUN}`;
      g.strokeStyle = '#140c1e'; g.lineWidth = s * 0.14; g.strokeText(text, this.cw / 2, y);
      g.fillStyle = color; g.fillText(text, this.cw / 2, y);
      g.globalAlpha = 1;
    };
    if (rs.ph === 'count') {
      const n = Math.ceil(rs.pt / 0.9);
      if (n >= 1 && n <= 3) { const f = (rs.pt / 0.9) % 1; big(String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]), '#fff', 150 * (0.8 + f * 0.4), this.ch * 0.48); }
      if (rs.pt > 1.9) big('الجولة ' + ['', 'الأولى', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة', 'السادسة', 'السابعة', 'الثامنة', 'التاسعة'][Math.min(9, rs.rd || 1)], '#ffd23f', 54, this.ch * 0.25);
    }
    if (rs.ph === 'roundEnd') {
      const m = this.meta[rs.rw];
      if (rs.rw === -1 || !m) big('تعادل!', '#fff', 90, this.ch * 0.42);
      else { big(m.name, PCOL[m.col % 8], 80, this.ch * 0.38); big('أخذها!', '#fff', 64, this.ch * 0.38 + 80); }
    }
    if (rs.ph === 'matchEnd') {
      g.fillStyle = 'rgba(10,6,18,0.55)'; g.fillRect(0, 0, this.cw, this.ch);
      const m = this.meta[rs.ch];
      if (m) {
        big('بطل السطوح', '#ffd23f', 70, this.ch * 0.3);
        big(m.name, PCOL[m.col % 8], 110, this.ch * 0.52);
        big('الباقين للزقاق 😂', '#fff', 40, this.ch * 0.68);
      }
    }
    const keep = [];
    for (const b of this.banners) {
      b.life -= dt; if (b.life <= 0) continue;
      const age = b.max - b.life;
      big(b.text, b.color, b.size * (age < 0.2 ? 0.5 + age * 2.5 : 1), this.ch * 0.36, Math.min(1, b.life * 2.5));
      keep.push(b);
    }
    this.banners = keep;
  }

  star(g, x, y, r, col) {
    g.fillStyle = col; g.beginPath();
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    g.closePath(); g.fill();
  }

  rrect(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
}

// صورة صغيرة للشخصية (لشاشة الاختيار)
function drawSkinPreview(canvas, skinIdx, col) {
  const g = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvas.clientWidth || 120, h = canvas.clientHeight || 150;
  canvas.width = w * dpr; canvas.height = h * dpr;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  const v = drawSkinPreview.v || (drawSkinPreview.v = Object.create(View.prototype));
  v.time = performance.now() / 1000;
  const s = h / 150;
  g.save(); g.translate(w / 2, h - 12 * s); g.scale(s * 1.25, s * 1.25);
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(0, 1, 26, 6, 0, 0, 7); g.fill();
  if (col != null) { g.strokeStyle = PCOL[col % 8]; g.lineWidth = 3; g.beginPath(); g.ellipse(0, 1, 28, 7, 0, 0, 7); g.stroke(); }
  v.drawMan(g, SKINS[skinIdx % SKINS.length], { fl: 3, vx: 0, act: '', actT: 9, charge: -1, hk: 0 }, { walk: 0, hl: 0, blink: 0 }, true);
  g.restore();
}
