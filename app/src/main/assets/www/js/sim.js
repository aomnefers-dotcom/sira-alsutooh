'use strict';
// ===== محاكاة اللعبة: تشتغل عند المضيف فقط (أو باللعب ويا البوتات) =====

const G = {
  GRAV: 2500, MAXFALL: 1500, RUN: 370, JUMP: -930, DJUMP: -820,
  KILL_Y: 1260, KILL_X0: -380, KILL_X1: 1980, KILL_TOP: -1150,
  PHW: 20, PHH: 92, TARGET_WINS: 3, MAX_PLAYERS: 8,
};

const MAP = {
  solids: [
    { x: 60, y: 610, w: 470, h: 900 },
    { x: 610, y: 530, w: 380, h: 900 },
    { x: 1070, y: 630, w: 470, h: 900 },
  ],
  plats: [{ x: 738, y: 410, w: 124 }], // سطح التانكي
  spawns: [[200, 610], [1400, 630], [800, 410], [430, 610], [1180, 630], [680, 530], [920, 530], [300, 610]],
};

const ITEM_KINDS = ['slip', 'pan', 'melon', 'chick'];
const GAPS = [[530, 610], [990, 1070]];
const TRUCK_Y = 1095; // سطح سيارة الغاز بالزقاق
const ITEM_WEIGHTS = [34, 20, 26, 20];
const EMPTY_IN = { mx: 0, h: 0, hp: 0, j: 0, g: 0 };

function approach(v, t, d) { return v < t ? Math.min(t, v + d) : Math.max(t, v - d); }
function rnd(a, b) { return a + Math.random() * (b - a); }
function sgn(v) { return v < 0 ? -1 : 1; }
function wrapAngle(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }

class World {
  constructor() {
    this.players = []; this.items = []; this.puddles = []; this.events = [];
    this.inp = {}; this.t = 0; this.phase = 'lobby'; this.pt = 0;
    this.nextItem = 1; this.itemTimer = 4; this.windT = 0; this.windDir = 0; this.windTimer = 20;
    this.round = 0; this.slowmo = 0; this.roundWinner = null; this.champ = null;
    this.env = { tod: 'sunset', wx: 'clear' }; this.todOff = 0;
    this.pc = 0; this.pcTimer = 1e9; this.evTimer = 15; this.lastEv = '';
    this.kite = null; this.truck = null;
  }

  emit(e) { e.st = this.t; this.events.push(e); }
  takeEvents() { const e = this.events; this.events = []; return e; }
  get(id) { return this.players.find(p => p.id === id); }

  addPlayer(id, name, skin, bot) {
    if (this.get(id)) return this.get(id);
    const used = new Set(this.players.map(p => p.col));
    let col = 0; while (used.has(col)) col++;
    const p = {
      id, name, skin, col, bot: bot ? { t: 0, inp: { mx: 0, h: 0, hp: 0, j: 0, g: 0 }, rel: 0, jcd: 0, hold: 0 } : null,
      wins: 0, alive: false, x: 0, y: 0, vx: 0, vy: 0, face: 1, rot: 0, rotV: 0, dmg: 0,
      onGround: false, jumps: 0, stun: 0, hitCd: 0, charge: -1, act: '', actT: 9, hold: null,
      holdP: null, heldBy: null, heldT: 0, invuln: 0, dizzy: 0, slip: 0, lastHit: -1, lastHitT: -9,
      pj: 0, pg: 0, php: 0, hbuf: 0, inPuddle: false,
    };
    this.players.push(p);
    return p;
  }

  removePlayer(id) {
    const p = this.get(id); if (!p) return;
    this.releaseHeld(p);
    if (p.heldBy != null) { const h = this.get(p.heldBy); if (h) h.holdP = null; }
    this.dropItem(p);
    this.players = this.players.filter(q => q.id !== id);
    delete this.inp[id];
  }

  startMatch() {
    this.players.forEach(p => p.wins = 0);
    this.round = 0; this.champ = null; this.todOff = Math.floor(Math.random() * 4);
    this.startRound();
  }

  startRound() {
    this.round++;
    this.items = []; this.puddles = []; this.roundWinner = null;
    this.windT = 0; this.windTimer = rnd(14, 22); this.itemTimer = 2.5;
    // وقت الجولة والطقس
    const tod = ['sunset', 'night', 'noon', 'dawn'][(this.round - 1 + this.todOff) % 4];
    const r = Math.random();
    const wx = tod === 'night' ? (r < 0.25 ? 'rain' : 'clear') : (r < 0.2 ? 'dust' : r < 0.36 ? 'rain' : 'clear');
    this.env = { tod, wx };
    if (wx === 'dust') this.windTimer = rnd(5, 9);
    this.pc = 0; this.pcTimer = tod === 'night' ? rnd(9, 18) : 1e9;
    this.evTimer = rnd(11, 17); this.kite = null; this.truck = null; this.playT = 0; this.sudden = false;
    const sp = MAP.spawns.slice();
    // نخلط أماكن البداية
    for (let i = sp.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [sp[i], sp[j]] = [sp[j], sp[i]]; }
    this.players.forEach((p, i) => {
      const s = sp[i % sp.length];
      Object.assign(p, {
        alive: true, x: s[0], y: s[1] - 2, vx: 0, vy: 0, rot: 0, rotV: 0, dmg: 0, onGround: false, jumps: 0,
        stun: 0, hitCd: 0, charge: -1, act: '', actT: 9, hold: null, holdP: null, heldBy: null, invuln: 3.6,
        dizzy: 0, lastHit: -1, lastHitT: -9, inPuddle: false, hbuf: 0,
      });
      p.face = p.x < 800 ? 1 : -1;
    });
    this.phase = 'count'; this.pt = 2.7;
    this.emit({ e: 'count' });
  }

  // ---------------- خطوة المحاكاة ----------------
  step(dt) {
    let sdt = dt;
    if (this.slowmo > 0) { this.slowmo -= dt; sdt = dt * 0.33; }
    this.t += sdt;

    if (this.phase === 'count') { this.pt -= dt; if (this.pt <= 0) { this.phase = 'play'; this.emit({ e: 'go' }); } }
    else if (this.phase === 'roundEnd') {
      this.pt -= dt;
      if (this.pt <= 0) {
        const champ = this.players.find(p => p.wins >= G.TARGET_WINS);
        if (champ) { this.phase = 'matchEnd'; this.pt = 8; this.champ = champ.id; this.emit({ e: 'champ', id: champ.id }); }
        else this.startRound();
      }
    } else if (this.phase === 'matchEnd') {
      this.pt -= dt; if (this.pt <= 0) { this.phase = 'lobby'; this.emit({ e: 'lobby' }); }
    }
    if (this.phase === 'lobby') return;

    for (const p of this.players) if (p.bot && p.alive) this.botThink(p, sdt);
    for (const p of this.players) this.updatePlayer(p, sdt);
    for (const p of this.players) this.updateHolding(p, sdt);
    this.updateItems(sdt);

    for (const pu of this.puddles) pu.t -= sdt;
    this.puddles = this.puddles.filter(pu => pu.t > 0);

    if (this.phase === 'play') {
      this.windTimer -= sdt;
      if (this.windTimer <= 0) {
        const dust = this.env.wx === 'dust';
        this.windDir = Math.random() < 0.5 ? -1 : 1; this.windT = dust ? 5 : 4.2; this.windTimer = dust ? rnd(8, 13) : rnd(17, 28);
        this.emit({ e: 'wind', d: this.windDir });
      }
      this.playT += sdt;
      if (!this.sudden && this.playT > 50) { this.sudden = true; this.itemTimer = 1; this.emit({ e: 'sudden' }); }
      // انقطاع الكهرباء (بالليل)
      this.pcTimer -= sdt;
      if (this.pcTimer <= 0 && this.pc <= 0) { this.pc = 6.5; this.pcTimer = rnd(20, 32); this.emit({ e: 'pc' }); }
      // أحداث بنص المعركة
      this.evTimer -= sdt;
      if (this.evTimer <= 0) { this.evTimer = rnd(14, 22); this.startEvent(); }
      this.itemTimer -= sdt;
      if (this.itemTimer <= 0) {
        this.itemTimer = rnd(4.5, 8);
        if (this.items.length < 4) this.spawnItem();
      }
      const alive = this.players.filter(p => p.alive);
      if (this.players.length >= 2 && alive.length <= 1) {
        const w = alive[0];
        if (w) w.wins++;
        this.roundWinner = w ? w.id : -1;
        this.phase = 'roundEnd'; this.pt = 5.6;
        this.emit({ e: 'round', id: this.roundWinner });
      }
    }
    if (this.windT > 0) this.windT -= sdt;
    if (this.pc > 0) { this.pc -= sdt; if (this.pc <= 0) this.emit({ e: 'gen' }); }
    if (this.kite) {
      this.kite.t -= sdt;
      const p = this.get(this.kite.id);
      if (!p || !p.alive || this.kite.t <= 0 || this.phase !== 'play') { this.kite = null; this.emit({ e: 'kiteoff' }); }
      else if (p.heldBy == null) { p.vx += this.kite.dir * 1150 * sdt; p.vy = Math.max(-420, p.vy - 3300 * sdt); p.onGround = false; }
    }
    if (this.truck) { this.truck.t -= sdt; if (this.truck.t <= 0 || this.phase !== 'play') { this.truck = null; this.emit({ e: 'truckoff' }); } }
  }

  startEvent() {
    const opts = ['tank', 'kite', 'truck'].filter(e => e !== this.lastEv);
    const ev = opts[Math.floor(Math.random() * opts.length)];
    this.lastEv = ev;
    if (ev === 'tank') {
      this.puddles = this.puddles.filter(u => u.k !== 'water');
      this.puddles.push({ x: 800, y: 530, w: 372, t: 8, k: 'water' });
      this.emit({ e: 'tank' });
    } else if (ev === 'kite') {
      const c = this.players.filter(p => p.alive && p.heldBy == null && p.invuln <= 0);
      if (!c.length) return;
      const p = c[Math.floor(Math.random() * c.length)];
      this.kite = { id: p.id, t: 1.7, dir: p.x < 800 ? 1 : -1 };
      this.emit({ e: 'kite', id: p.id, d: this.kite.dir, x: p.x, y: p.y - 100 });
    } else {
      this.truck = { g: Math.random() < 0.5 ? 0 : 1, t: 9 };
      this.emit({ e: 'truck', g: this.truck.g });
    }
  }

  wind() { return this.windT > 0 ? this.windDir : 0; }

  // ---------------- اللاعب ----------------
  updatePlayer(p, dt) {
    if (!p.alive) return;
    const inp = this.inp[p.id] || (p.bot ? p.bot.inp : EMPTY_IN);
    const jP = inp.j !== p.pj; p.pj = inp.j;
    const gP = inp.g !== p.pg; p.pg = inp.g;
    const hP = inp.hp !== p.php; p.php = inp.hp;
    const hHeld = !!inp.h;

    p.hitCd -= dt; p.actT += dt; p.invuln -= dt; p.stun -= dt; p.dizzy -= dt;

    if (p.heldBy != null) {
      // ممسوك: يحاول يفلت
      p.heldT += dt + ((jP || hP || gP) ? 0.22 : 0);
      if (p.heldT > 1.7) {
        const h = this.get(p.heldBy);
        if (h) h.holdP = null;
        p.heldBy = null; p.vy = -650; p.vx = -p.face * 200; p.stun = 0.15; p.rot = 0; p.rotV = 0;
        this.emit({ e: 'escape', x: p.x, y: p.y - 60 });
      }
      return;
    }

    const canAct = this.phase === 'play' && p.stun <= 0;
    const canMove = this.phase !== 'count' && p.stun <= 0;
    const holdingP = p.holdP != null;

    // ---- الضرب ----
    if (canAct) {
      if (hP) {
        if (holdingP) this.throwPlayer(p);
        else if (p.hold != null) this.useHeld(p);
        else p.hbuf = 0.3; // نخزن الضغطة إذا جات وقت الانتظار
      }
      if (p.hbuf > 0) {
        p.hbuf -= dt;
        if (p.hitCd <= 0 && p.charge < 0 && p.hold == null && p.holdP == null) {
          p.hbuf = 0;
          if (hHeld) { p.charge = 0; p.act = 'w'; p.actT = 0; }
          else this.shove(p);
        }
      }
      if (p.charge >= 0) {
        p.charge += dt;
        if (!hHeld || p.charge >= 1.15) {
          if (p.charge < 0.2) this.shove(p); else this.kick(p, Math.min(1, p.charge / 1.0));
          p.charge = -1;
        }
      }
      if (gP) {
        if (holdingP) this.throwPlayer(p);
        else if (p.hold != null) this.useHeld(p, true);
        else this.tryGrab(p);
      }
    } else p.charge = -1;

    // ---- الحركة ----
    if (canMove) {
      let mx = inp.mx || 0;
      if (p.dizzy > 0) mx = -mx; // دايخ من الطاوة: الاتجاهات تنعكس
      let speed = G.RUN * (holdingP ? 0.62 : 1) * (p.charge >= 0 ? 0.35 : 1);
      const wet = this.env.wx === 'rain';
      let acc = p.onGround ? (p.inPuddle ? 420 : wet ? 1500 : 3200) : 1700;
      p.vx = approach(p.vx, mx * speed, acc * dt);
      if (Math.abs(mx) > 0.25 && p.charge < 0) p.face = mx > 0 ? 1 : -1;
      if (jP && this.phase === 'play') {
        if (p.onGround) { p.vy = G.JUMP; p.jumps = 1; p.onGround = false; this.emit({ e: 'jump', id: p.id }); }
        else if (p.jumps < 2) { p.vy = G.DJUMP; p.jumps = 2; p.act = 'f'; p.actT = 0; this.emit({ e: 'jump', id: p.id, d: 1 }); }
        else if (this.holdKind(p) === 'chick') { p.vy = Math.min(p.vy, -520); this.emit({ e: 'flap', x: p.x, y: p.y - 80 }); }
      }
      // تزحلگ بالبطيخ
      if (((p.inPuddle && Math.abs(p.vx) > 240 && Math.random() < dt * 1.6) || (wet && p.onGround && Math.abs(p.vx) > 330 && Math.random() < dt * 0.3))) {
        p.stun = 0.75; p.rotV = -p.face * 9; p.vy = -380; p.onGround = false;
        this.emit({ e: 'slipfall', x: p.x, y: p.y - 50 });
      }
    } else {
      const drag = p.onGround ? 5 : 0.5;
      p.vx *= Math.max(0, 1 - drag * dt);
    }

    const w = this.wind();
    if (w) p.vx += w * (p.onGround ? 520 : 950) * dt;

    p.vy = Math.min(G.MAXFALL, p.vy + G.GRAV * dt);
    if (this.holdKind(p) === 'chick' && p.vy > 160 && p.stun <= 0) p.vy = 160; // الدجاجة تخليه يطوف

    if (p.rotV) p.rot += p.rotV * dt;
    if (p.act === 'f' && p.actT < 0.45 && p.stun <= 0) p.rot = p.face * (p.actT / 0.45) * Math.PI * 2;
    else if (p.stun <= 0 && (p.onGround || Math.abs(p.rot) > 0)) {
      p.rotV = 0;
      p.rot = wrapAngle(p.rot);
      p.rot = approach(p.rot, 0, 14 * dt);
    }

    const landedFast = this.moveBody(p, dt, G.PHW, G.PHH, true);
    if (landedFast && p.stun > 0) this.emit({ e: 'thud', x: p.x, y: p.y, p: landedFast });
    if (this.truck && p.vy > 0 && p.y > TRUCK_Y && p.y < TRUCK_Y + 120) {
      const gp = GAPS[this.truck.g];
      if (p.x > gp[0] - 10 && p.x < gp[1] + 10) {
        p.y = TRUCK_Y; p.vy = -1780; p.stun = 0.35; p.rotV = (Math.random() < 0.5 ? -1 : 1) * 9;
        this.emit({ e: 'boing', x: (gp[0] + gp[1]) / 2, y: TRUCK_Y - 40, id: p.id });
      }
    }

    // بالبركة؟
    p.inPuddle = false;
    if (p.onGround) for (const pu of this.puddles) if (Math.abs(p.x - pu.x) < pu.w / 2 && Math.abs(p.y - pu.y) < 6) p.inPuddle = true;

    // طلع برّه الساحة
    if (p.y > G.KILL_Y || p.x < G.KILL_X0 || p.x > G.KILL_X1 || p.y < G.KILL_TOP) this.ko(p);
  }

  ko(p) {
    p.alive = false;
    this.releaseHeld(p);
    this.dropItem(p);
    const by = (this.t - p.lastHitT < 5) ? p.lastHit : -1;
    this.emit({ e: 'ko', id: p.id, x: Math.max(40, Math.min(1560, p.x)), y: Math.max(-200, Math.min(1150, p.y)), by, top: p.y < 0 ? 1 : 0 });
    const alive = this.players.filter(q => q.alive);
    if (this.phase === 'play' && alive.length === 1 && this.players.length >= 2) this.slowmo = 0.9;
  }

  // يرجّع سرعة الارتطام إذا نزل بقوة
  moveBody(b, dt, hw, hh, isPlayer) {
    b.x += b.vx * dt;
    for (const s of MAP.solids) {
      if (b.x + hw > s.x && b.x - hw < s.x + s.w && b.y > s.y && b.y - hh < s.y + s.h) {
        const fromLeft = (b.x - (s.x + s.w / 2)) < 0;
        b.x = fromLeft ? s.x - hw : s.x + s.w + hw;
        b.vx = (isPlayer && b.stun > 0) ? -b.vx * 0.35 : 0;
      }
    }
    const prevY = b.y;
    b.y += b.vy * dt;
    const wasGround = b.onGround;
    b.onGround = false;
    let impact = 0;
    const land = (top) => {
      b.y = top;
      if (isPlayer && b.stun > 0 && b.vy > 700) { impact = b.vy; b.vy = -b.vy * 0.33; return; }
      if (!wasGround && b.vy > 500) impact = isPlayer ? 0 : b.vy;
      b.vy = 0; b.onGround = true; if (isPlayer) b.jumps = 0;
    };
    for (const s of MAP.solids) {
      if (b.x + hw > s.x && b.x - hw < s.x + s.w && b.y > s.y && b.y - hh < s.y + s.h) {
        if (b.vy >= 0 && prevY <= s.y + 2) land(s.y);
        else if (b.vy < 0) { b.y = s.y + s.h + hh; b.vy = 0; }
      }
    }
    for (const pl of MAP.plats) {
      if (b.vy >= 0 && prevY <= pl.y + 2 && b.y >= pl.y && b.x + hw * 0.6 > pl.x && b.x - hw * 0.6 < pl.x + pl.w) land(pl.y);
    }
    return impact;
  }

  // ---------------- الهجمات ----------------
  victimsInBox(p, x0, x1, y0, y1) {
    const out = [];
    for (const v of this.players) {
      if (v === p || !v.alive || v.heldBy === p.id) continue;
      if (v.x + G.PHW > x0 && v.x - G.PHW < x1 && v.y > y0 && v.y - G.PHH < y1) out.push(v);
    }
    return out;
  }

  frontBox(p, reach) {
    const a = p.x + p.face * 4, b = p.x + p.face * reach;
    return [Math.min(a, b), Math.max(a, b)];
  }

  shove(p) {
    p.act = 'p'; p.actT = 0; p.hitCd = 0.27;
    this.emit({ e: 'swing', id: p.id, s: 0 });
    const [x0, x1] = this.frontBox(p, 88);
    for (const v of this.victimsInBox(p, x0, x1, p.y - 100, p.y + 6)) this.applyHit(v, p, 7, 250, 6.5, p.face, -0.45, 'shove');
  }

  kick(p, c) {
    p.act = 'k'; p.actT = 0; p.hitCd = 0.45;
    p.vx += p.face * 220 * c;
    this.emit({ e: 'swing', id: p.id, s: 1 });
    const [x0, x1] = this.frontBox(p, 104);
    for (const v of this.victimsInBox(p, x0, x1, p.y - 90, p.y + 6))
      this.applyHit(v, p, 8 + 10 * c, 290 + 260 * c, 7 + 5.5 * c, p.face, -0.6, 'kick');
  }

  applyHit(v, a, dmg, base, growth, dx, dy, kind) {
    if (!v.alive || v.invuln > 0) return false;
    if (v.heldBy != null) { const h = this.get(v.heldBy); if (h) h.holdP = null; v.heldBy = null; }
    this.releaseHeld(v);
    this.dropItem(v);
    v.dmg = Math.min(999, v.dmg + dmg);
    const kb = (base + growth * v.dmg) * (this.sudden ? 1.5 : 1);
    const len = Math.hypot(dx, dy) || 1;
    v.vx = dx / len * kb; v.vy = dy / len * kb;
    v.onGround = false;
    v.stun = 0.14 + kb / 2300;
    v.charge = -1; v.act = '';
    v.rotV = kb > 520 ? sgn(dx) * (6 + kb / 160) : 0;
    v.lastHit = a ? a.id : -1; v.lastHitT = this.t;
    if (kind === 'pan') v.dizzy = 2.4;
    this.emit({ e: 'hit', k: kind, id: v.id, x: v.x, y: v.y - 62, p: Math.round(kb) });
    return true;
  }

  // ---------------- المسك والرمي ----------------
  tryGrab(p) {
    // أول شي: غرض قريب
    let best = null, bd = 80;
    for (const it of this.items) {
      if (it.state === 'held' || (it.state === 'thrown' && it.age < 0.6)) continue;
      const d = Math.hypot(it.x - p.x, (it.y - 15) - (p.y - 40));
      if (d < bd) { bd = d; best = it; }
    }
    if (best) {
      best.state = 'held'; best.owner = p.id; best.vx = best.vy = 0; best.onGround = false;
      p.hold = best.id; p.act = 'u'; p.actT = 0;
      this.emit({ e: 'pick', id: p.id, k: best.k });
      return;
    }
    // بعدين: لاعب جدامه
    if (p.hitCd > 0) return;
    const [x0, x1] = this.frontBox(p, 72);
    const vs = this.victimsInBox(p, x0, x1, p.y - 100, p.y + 6).filter(v => v.invuln <= 0 && v.heldBy == null && v.holdP == null);
    if (vs.length) {
      const v = vs[0];
      this.releaseHeld(v); this.dropItem(v);
      v.heldBy = p.id; v.heldT = 0; v.charge = -1; v.stun = 0;
      p.holdP = v.id; p.act = 'g'; p.actT = 0;
      this.emit({ e: 'grab', id: p.id, v: v.id, x: v.x, y: v.y - 60 });
    } else { p.act = 'u'; p.actT = 0; p.hitCd = 0.2; }
  }

  updateHolding(p) {
    if (p.holdP == null) return;
    const v = this.get(p.holdP);
    if (!v || !v.alive || v.heldBy !== p.id || !p.alive) { p.holdP = null; if (v && v.heldBy === p.id) v.heldBy = null; return; }
    v.x = p.x; v.y = p.y - 88; v.vx = p.vx; v.vy = p.vy; v.face = -p.face;
    v.rot = p.face * Math.PI / 2; v.onGround = false;
  }

  releaseHeld(p) {
    if (p.holdP == null) return;
    const v = this.get(p.holdP);
    if (v && v.heldBy === p.id) { v.heldBy = null; v.rot = 0; v.vy = -300; v.stun = 0.2; }
    p.holdP = null;
  }

  throwPlayer(p) {
    const v = this.get(p.holdP);
    p.holdP = null; p.act = 't'; p.actT = 0; p.hitCd = 0.35;
    if (!v) return;
    v.heldBy = null; v.invuln = 0;
    v.y = p.y - 70;
    this.applyHit(v, p, 10, 350, 7.2, p.face, -0.55, 'throwp');
  }

  holdKind(p) { if (p.hold == null) return null; const it = this.items.find(i => i.id === p.hold); return it ? it.k : null; }

  dropItem(p) {
    if (p.hold == null) return;
    const it = this.items.find(i => i.id === p.hold);
    p.hold = null;
    if (it) { it.state = 'fly'; it.owner = null; it.vx = rnd(-180, 180); it.vy = -350; it.rotV = rnd(-8, 8); }
  }

  useHeld(p, forceThrow) {
    const it = this.items.find(i => i.id === p.hold);
    if (!it) { p.hold = null; return; }
    if (it.k === 'pan' && !forceThrow) {
      if (p.hitCd > 0) return;
      p.act = 's'; p.actT = 0; p.hitCd = 0.42;
      this.emit({ e: 'swing', id: p.id, s: 1 });
      const [x0, x1] = this.frontBox(p, 112);
      let any = false;
      for (const v of this.victimsInBox(p, x0, x1, p.y - 120, p.y + 6))
        if (this.applyHit(v, p, 13, 330, 8.5, p.face, -0.5, 'pan')) any = true;
      if (any) {
        it.uses--;
        if (it.uses <= 0) { p.hold = null; this.items = this.items.filter(i => i !== it); this.emit({ e: 'break', x: p.x + p.face * 40, y: p.y - 70 }); }
      }
      return;
    }
    // رمي
    p.hold = null; p.act = 't'; p.actT = 0; p.hitCd = 0.3;
    it.state = 'thrown'; it.by = p.id; it.owner = null; it.age = 0;
    it.x = p.x + p.face * 26; it.y = p.y - 62;
    const sp = { slip: 1300, pan: 1050, melon: 820, chick: 950 }[it.k];
    it.vx = p.face * sp + p.vx * 0.3;
    it.vy = it.k === 'melon' ? -460 : (it.k === 'chick' ? -300 : -180);
    it.rotV = p.face * (it.k === 'melon' ? 6 : 20);
    this.emit({ e: 'throw', id: p.id, k: it.k });
  }

  // ---------------- الأغراض ----------------
  spawnItem() {
    const r = Math.random() * ITEM_WEIGHTS.reduce((a, b) => a + b, 0);
    let acc = 0, k = 'slip';
    for (let i = 0; i < ITEM_KINDS.length; i++) { acc += ITEM_WEIGHTS[i]; if (r < acc) { k = ITEM_KINDS[i]; break; } }
    const s = MAP.solids[Math.floor(Math.random() * MAP.solids.length)];
    const it = {
      id: this.nextItem++, k, x: rnd(s.x + 50, s.x + s.w - 50), y: -120, vx: 0, vy: 0, rot: rnd(0, 6), rotV: rnd(-4, 4),
      state: 'fly', owner: null, by: null, age: 0, life: 22, uses: 5, onGround: false, wt: 0,
    };
    this.items.push(it);
    this.emit({ e: 'drop', k, x: it.x });
  }

  updateItems(dt) {
    const keep = [];
    for (const it of this.items) {
      it.age += dt;
      if (it.state === 'held') {
        const o = this.get(it.owner);
        if (!o || !o.alive || o.hold !== it.id) { it.state = 'fly'; it.owner = null; }
        else { it.x = o.x + o.face * 30; it.y = o.y - 58; it.rot = 0; it.face = o.face; keep.push(it); continue; }
      }
      if (it.state !== 'thrown') it.life -= dt;
      if (it.life <= 0) continue;

      const chickAir = it.k === 'chick' && !it.onGround && it.state !== 'thrown';
      it.vy = Math.min(chickAir ? 260 : G.MAXFALL, it.vy + G.GRAV * dt * (chickAir ? 0.4 : 1));
      const w = this.wind(); if (w) it.vx += w * 700 * dt;

      // ضربة الغرض المرمي
      let gone = false;
      if (it.state === 'thrown') {
        for (const v of this.players) {
          if (!v.alive || (v.id === it.by && it.age < 0.5) || v.invuln > 0) continue;
          if (Math.abs(it.x - v.x) < 32 && it.y > v.y - G.PHH - 12 && it.y < v.y + 8) {
            const by = this.get(it.by);
            const d = sgn(it.vx);
            if (it.k === 'melon') { this.explodeMelon(it, by); gone = true; break; }
            if (it.k === 'slip') this.applyHit(v, by, 9, 310, 7.5, d, -0.5, 'slip');
            else if (it.k === 'pan') this.applyHit(v, by, 11, 330, 8, d, -0.5, 'pan');
            else if (it.k === 'chick') this.applyHit(v, by, 4, 230, 4.5, d, -0.6, 'chick');
            it.state = 'fly'; it.vx = -it.vx * 0.22; it.vy = -380; it.rotV = -it.rotV * 0.5;
            break;
          }
        }
      }
      if (gone) continue;

      const wasThrown = it.state === 'thrown';
      const impact = this.moveBody(it, dt, 14, 22, false);
      if (it.onGround) {
        if (wasThrown && it.k === 'melon' && (impact > 200 || Math.abs(it.vx) > 300)) { this.explodeMelon(it, this.get(it.by)); continue; }
        if (wasThrown || it.state === 'fly') {
          if (impact > 350 && it.k !== 'chick') { it.vy = -impact * 0.3; it.onGround = false; this.emit({ e: 'clink', k: it.k, x: it.x, y: it.y }); }
          it.state = 'ground';
        }
        it.vx *= Math.max(0, 1 - 7 * dt);
        it.rot = approach(wrapAngle(it.rot), 0, 10 * dt);
        it.rotV = 0;
      } else it.rot += it.rotV * dt;

      // الدجاجة تتمشّى
      if (it.k === 'chick' && it.state === 'ground' && it.onGround) {
        it.wt -= dt;
        if (it.wt <= 0) { it.wt = rnd(0.6, 1.8); it.vx = (Math.random() < 0.5 ? -1 : 1) * rnd(70, 170); if (Math.random() < 0.3) it.vy = -380; }
        it.face = sgn(it.vx);
      }
      if (it.y > G.KILL_Y || it.x < G.KILL_X0 || it.x > G.KILL_X1) continue;
      keep.push(it);
    }
    this.items = keep;
  }

  explodeMelon(it, by) {
    this.emit({ e: 'splat', x: it.x, y: it.y - 10 });
    // بركة بطيخ على السطح الي تحته
    let top = null;
    for (const s of MAP.solids) if (it.x > s.x && it.x < s.x + s.w && s.y >= it.y - 30) { if (top === null || s.y < top) top = s.y; }
    if (top !== null && top - it.y < 140) this.puddles.push({ x: it.x, y: top, w: 170, t: 8, k: 'melon' });
    for (const v of this.players) {
      if (!v.alive) continue;
      const dx = v.x - it.x, dy = (v.y - 45) - it.y;
      if (Math.hypot(dx, dy) < 135) this.applyHit(v, by, 11, 290, 7, dx === 0 ? 1 : sgn(dx), -0.7, 'melon');
    }
    this.items = this.items.filter(i => i !== it);
  }

  // ---------------- البوتات ----------------
  roofUnder(x, y) {
    let best = null;
    for (const s of MAP.solids) if (x > s.x - 6 && x < s.x + s.w + 6 && s.y >= y - 4) { if (!best || s.y < best.y) best = s; }
    return best;
  }

  botThink(p, dt) {
    const b = p.bot, inp = b.inp;
    b.t -= dt; b.jcd -= dt;
    if (b.rel > 0) { b.rel -= dt; if (b.rel <= 0) inp.h = 0; }
    if (p.heldBy != null) { if (Math.random() < dt * 4) inp.j++; return; }
    if (this.phase !== 'play') { inp.mx = 0; return; }

    // يرجع للسطح إذا طاح
    const under = this.roofUnder(p.x, p.y);
    if (!under || (!p.onGround && p.y > under.y + 4)) {
      let near = null, nd = 1e9;
      for (const s of MAP.solids) { const cx = Math.max(s.x + 50, Math.min(s.x + s.w - 50, p.x)); const d = Math.abs(cx - p.x) + Math.max(0, p.y - s.y) * 0.2; if (d < nd) { nd = d; near = s; } }
      const tx = Math.max(near.x + 60, Math.min(near.x + near.w - 60, p.x));
      inp.mx = sgn(tx - p.x);
      if (p.vy > 0 && p.y > near.y - 70 && p.jumps < 2 && b.jcd <= 0) { inp.j++; b.jcd = 0.3; }
      return;
    }

    if (b.t > 0) {
      // ما يمشي للحافة بلا سبب
      if (p.onGround && under) {
        const edgeL = p.x - under.x, edgeR = under.x + under.w - p.x;
        if ((inp.mx < 0 && edgeL < 45 && !b.cross) || (inp.mx > 0 && edgeR < 45 && !b.cross)) inp.mx = 0;
        if (b.cross && ((inp.mx < 0 && edgeL < 60) || (inp.mx > 0 && edgeR < 60)) && b.jcd <= 0) { inp.j++; b.jcd = 0.5; }
      }
      return;
    }
    b.t = rnd(0.1, 0.28);
    b.cross = false;

    // الهدف: أقرب لاعب
    let tgt = null, td = 1e9;
    for (const q of this.players) {
      if (q === p || !q.alive || q.heldBy === p.id) continue;
      const d = Math.hypot(q.x - p.x, (q.y - p.y) * 1.5);
      if (d < td) { td = d; tgt = q; }
    }

    if (p.holdP != null) {
      // ماسك واحد: يلف وجهه للحافة القريبة ويرميه
      const toR = under.x + under.w - p.x, toL = p.x - under.x;
      inp.mx = toR < toL ? 1 : -1;
      if (p.actT > 0.45) inp.hp++;
      return;
    }

    const hk = this.holdKind(p);
    if (hk && tgt) {
      const dx = tgt.x - p.x, dy = tgt.y - p.y;
      if (hk === 'pan') {
        inp.mx = Math.abs(dx) > 70 ? sgn(dx) : 0;
        if (Math.abs(dx) < 100 && Math.abs(dy) < 80) { if (sgn(dx) !== p.face) inp.mx = sgn(dx) * 0.3; else inp.hp++; }
      } else if (Math.abs(dy) < 140 && Math.abs(dx) < 720) {
        if (sgn(dx) !== p.face) inp.mx = sgn(dx) * 0.4; else { inp.mx = 0; inp.hp++; }
      } else inp.mx = sgn(dx);
      return;
    }

    // يلتقط غرض قريب
    if (!hk) {
      let it = null, idd = 340;
      for (const i of this.items) { if (i.state === 'ground' || (i.state === 'fly' && i.y > 300)) { const d = Math.hypot(i.x - p.x, i.y - p.y); if (d < idd) { idd = d; it = i; } } }
      if (it && (!tgt || td > 170)) {
        inp.mx = Math.abs(it.x - p.x) > 30 ? sgn(it.x - p.x) : 0;
        if (Math.hypot(it.x - p.x, it.y - p.y) < 60) inp.g++;
        if (it.y < p.y - 60 && p.onGround) inp.j++;
        b.cross = !this.roofUnder(it.x, it.y) || this.roofUnder(it.x, it.y) !== under;
        return;
      }
    }

    if (!tgt) { inp.mx = 0; return; }
    const dx = tgt.x - p.x, dy = tgt.y - p.y;
    const tu = this.roofUnder(tgt.x, tgt.y);
    b.cross = tu && tu !== under;
    inp.mx = Math.abs(dx) > 62 ? sgn(dx) : 0;
    if (Math.abs(dx) < 95 && Math.abs(dy) < 70) {
      if (sgn(dx) !== p.face) inp.mx = sgn(dx) * 0.3;
      else {
        const r = Math.random();
        if (r < 0.22) { inp.hp++; inp.h = 1; b.rel = rnd(0.35, 0.9); }
        else if (r < 0.35) inp.g++;
        else if (r < 0.85) inp.hp++;
      }
    }
    if (dy < -90 && Math.abs(dx) < 220 && p.onGround && b.jcd <= 0) { inp.j++; b.jcd = 0.5; }
  }

  // ---------------- لقطة للشبكة ----------------
  snapshot() {
    const r = v => Math.round(v);
    return {
      t: 's', st: +this.t.toFixed(3), rd: this.round, ph: this.phase, pt: +this.pt.toFixed(2), w: this.wind(), rw: this.roundWinner, ch: this.champ,
      en: [this.env.tod, this.env.wx, this.pc > 0 ? 1 : 0], kt: this.kite ? [this.kite.id, this.kite.dir] : 0, tr: this.truck ? this.truck.g : -1,
      p: this.players.map(p => [p.id, r(p.x), r(p.y), r(p.vx), r(p.vy), +p.rot.toFixed(2), p.face, Math.round(p.dmg), this.flags(p), p.act, +p.actT.toFixed(2), +p.charge.toFixed(2), p.wins, p.hold != null ? this.holdKind(p) : 0]),
      it: this.items.map(i => [i.id, i.k, r(i.x), r(i.y), +i.rot.toFixed(2), i.state === 'held' ? 1 : 0, i.face || 1, i.life < 3 ? 1 : 0]),
      pu: this.puddles.map(u => [r(u.x), r(u.y), u.w, +u.t.toFixed(1), u.k === 'water' ? 1 : 0]),
    };
  }
  flags(p) {
    return (p.alive ? 1 : 0) | (p.onGround ? 2 : 0) | (p.invuln > 0 ? 4 : 0) | (p.heldBy != null ? 8 : 0) | (p.dizzy > 0 ? 16 : 0) | (p.stun > 0 ? 32 : 0) | (p.holdP != null ? 64 : 0);
  }
}

// يحوّل العالم (عند المضيف) لنفس شكل الحالة اللي يرسمها الرسّام
function worldToRender(w) {
  return {
    st: w.t, rd: w.round, ph: w.phase, pt: w.pt, w: w.wind(), rw: w.roundWinner, ch: w.champ,
    env: { tod: w.env.tod, wx: w.env.wx, pc: w.pc > 0 }, kite: w.kite ? { id: w.kite.id, d: w.kite.dir } : null, truck: w.truck ? w.truck.g : -1,
    p: w.players.map(p => ({ id: p.id, x: p.x, y: p.y, vx: p.vx, vy: p.vy, rot: p.rot, face: p.face, dmg: Math.round(p.dmg), fl: w.flags(p), act: p.act, actT: p.actT, charge: p.charge, wins: p.wins, hk: p.hold != null ? w.holdKind(p) : 0 })),
    it: w.items.map(i => ({ id: i.id, k: i.k, x: i.x, y: i.y, rot: i.rot, held: i.state === 'held', face: i.face || 1, blink: i.life < 3 })),
    pu: w.puddles.map(u => ({ x: u.x, y: u.y, w: u.w, t: u.t, k: u.k || 'melon' })),
  };
}

function snapToRender(s) {
  return {
    st: s.st, rd: s.rd, ph: s.ph, pt: s.pt, w: s.w, rw: s.rw, ch: s.ch,
    env: s.en ? { tod: s.en[0], wx: s.en[1], pc: !!s.en[2] } : { tod: 'sunset', wx: 'clear', pc: false },
    kite: s.kt ? { id: s.kt[0], d: s.kt[1] } : null, truck: s.tr == null ? -1 : s.tr,
    p: s.p.map(a => ({ id: a[0], x: a[1], y: a[2], vx: a[3], vy: a[4], rot: a[5], face: a[6], dmg: a[7], fl: a[8], act: a[9], actT: a[10], charge: a[11], wins: a[12], hk: a[13] })),
    it: s.it.map(a => ({ id: a[0], k: a[1], x: a[2], y: a[3], rot: a[4], held: !!a[5], face: a[6], blink: !!a[7] })),
    pu: s.pu.map(a => ({ x: a[0], y: a[1], w: a[2], t: a[3], k: a[4] ? 'water' : 'melon' })),
  };
}
