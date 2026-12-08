'use strict';
// ===== أصوات طبيعية مصنوعة بالكود (بلا موسيقى) =====
const SFX = (() => {
  let ac = null, master = null, noise = null, muted = false;
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 6;
      master = ac.createGain(); master.gain.value = 0.8;
      master.connect(comp); comp.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ac = null; }
  }
  const ok = () => ac && !muted && ac.state === 'running';
  function env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
  function nz(type, f0, f1, dur, vol, q, delay) {
    if (!ok()) return;
    const t = ac.currentTime + (delay || 0);
    const s = ac.createBufferSource(); s.buffer = noise; s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q || 1;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ac.createGain(); env(g, t, 0.006, vol, dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  function tone(type, f0, f1, dur, vol, delay) {
    if (!ok()) return;
    const t = ac.currentTime + (delay || 0);
    const o = ac.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ac.createGain(); env(g, t, 0.004, vol, dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  const thump = (p, d) => { tone('sine', 150 + p * 40, 42, 0.16 + p * 0.1, 0.5 + p * 0.35, d); nz('lowpass', 1600, 300, 0.09 + p * 0.06, 0.35 + p * 0.3, 0.7, d); };
  const api = {
    init, setMuted(m) { muted = m; }, get muted() { return muted; },
    hit(k, p) {
      const pw = Math.min(1, (p || 300) / 900);
      if (k === 'pan') {
        thump(0.4);
        if (!ok()) return;
        const t = ac.currentTime;
        for (const [f, v] of [[430, 0.22], [1010, 0.14], [1630, 0.09], [2390, 0.06]]) {
          const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f * (0.97 + Math.random() * 0.06);
          const g = ac.createGain(); env(g, t, 0.002, v, 0.75); o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.85);
        }
        return;
      }
      if (k === 'melon') { this.splat(); return; }
      if (k === 'chick') { this.cluck(); thump(0.2); return; }
      if (k === 'slip') { nz('bandpass', 2600, 1200, 0.07, 0.7, 2); thump(0.35 + pw * 0.3); return; }
      thump(0.3 + pw * 0.7);
      if (pw > 0.6) nz('lowpass', 900, 120, 0.35, 0.35, 0.5, 0.02);
    },
    whoosh(s) { nz('bandpass', s ? 300 : 500, s ? 1700 : 1400, s ? 0.2 : 0.12, s ? 0.22 : 0.12, 1.4); },
    jump(d) { nz('lowpass', d ? 900 : 600, 200, 0.08, 0.12, 0.6); },
    flap() { for (let i = 0; i < 3; i++) nz('lowpass', 1100, 400, 0.05, 0.18, 0.6, i * 0.06); },
    cluck() { for (let i = 0; i < 2; i++) { tone('square', 820, 520, 0.06, 0.06, i * 0.11); nz('bandpass', 1500, 900, 0.06, 0.2, 3, i * 0.11); } },
    thud(p) { thump(Math.min(1, (p || 800) / 1400)); },
    ko() { thump(1); nz('lowpass', 700, 80, 0.7, 0.5, 0.5, 0.05); nz('highpass', 3000, 1500, 0.25, 0.08, 0.5, 0.1); },
    splat() { nz('lowpass', 1800, 200, 0.28, 0.75, 0.8); thump(0.45); for (let i = 0; i < 4; i++) nz('bandpass', 900, 500, 0.05, 0.15, 2, 0.1 + i * 0.07); },
    slip() { nz('bandpass', 1800, 3400, 0.18, 0.18, 6); },
    wind() { nz('bandpass', 300, 900, 1.2, 0.25, 0.8); nz('bandpass', 900, 350, 1.6, 0.18, 0.8, 0.8); },
    pick() { nz('lowpass', 1800, 600, 0.05, 0.18, 0.7); },
    clink() { tone('sine', 900, 860, 0.18, 0.08); },
    drop() { nz('bandpass', 1400, 500, 0.35, 0.07, 2); },
    tick() { tone('sine', 900, 700, 0.05, 0.25); nz('highpass', 3000, 3000, 0.03, 0.2, 0.7); for (const d of [0.9, 1.8]) { tone('sine', 900, 700, 0.05, 0.25, d); nz('highpass', 3000, 3000, 0.03, 0.2, 0.7, d); } },
    go() { for (let i = 0; i < 3; i++) nz('bandpass', 1500, 1300, 0.05, 0.55, 1.2, i * 0.09); },
    round() { for (let i = 0; i < 6; i++) nz('bandpass', 1300 + Math.random() * 600, 1100, 0.05, 0.35, 1.2, i * 0.13 + Math.random() * 0.04); },
    powerOff() { tone('sine', 120, 40, 0.5, 0.25); nz('lowpass', 600, 80, 0.4, 0.2, 0.7); genOn = false; },
    genStart() { for (let i = 0; i < 5; i++) { nz('lowpass', 300, 90, 0.09, 0.3, 0.8, i * 0.16 + (i < 2 ? i * 0.12 : 0)); } setTimeout(() => { genOn = true; }, 900); },
    splash() { nz('lowpass', 2600, 500, 0.6, 0.4, 0.6); nz('bandpass', 1200, 400, 0.9, 0.2, 1, 0.2); },
    gas() { gasClinks(0.32); },
    boing() { tone('sine', 180, 520, 0.18, 0.25); tone('sine', 520, 260, 0.25, 0.15, 0.17); nz('lowpass', 900, 200, 0.1, 0.3, 0.7); },
    // أصوات الحارة بالخلفية
    ambient(env, on, dt) {
      if (!ac || ac.state !== 'running') return;
      const active = on && env && !muted;
      ensureBeds();
      const night = env && env.tod === 'night';
      setLevel(beds.gen, active && genOn && (!env.pc) ? (night ? 0.05 : 0.03) : 0);
      setLevel(beds.rain, active && env.wx === 'rain' ? 0.12 : 0);
      setLevel(beds.wind, active && env.wx === 'dust' ? 0.08 : 0);
      if (!active) return;
      amb.pigeon -= dt; amb.horn -= dt; amb.gas -= dt;
      if (amb.pigeon <= 0) { amb.pigeon = 9 + Math.random() * 12; if (env.tod !== 'night') coo(); }
      if (amb.horn <= 0) { amb.horn = 14 + Math.random() * 20; horn(); }
      if (amb.gas <= 0) { amb.gas = 30 + Math.random() * 30; gasClinks(0.08); }
    },
  };
  // ---- أصوات خلفية متواصلة ----
  let genOn = true;
  const beds = {}, amb = { pigeon: 6, horn: 10, gas: 20 };
  function ensureBeds() {
    if (beds.gen) return;
    // مولدة: ضجيج واطي ينبض
    const mk = (type, f, q) => { const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = ac.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(master); s.start(); return { g, fl, s }; };
    beds.gen = mk('lowpass', 160, 0.8);
    const lfo = ac.createOscillator(); lfo.frequency.value = 8.5; const lg = ac.createGain(); lg.gain.value = 0.5; lfo.connect(lg); const am = ac.createGain(); am.gain.value = 0.6; lg.connect(am.gain);
    beds.gen.fl.disconnect(); beds.gen.fl.connect(am); am.connect(beds.gen.g); lfo.start();
    beds.rain = mk('highpass', 1800, 0.4);
    beds.wind = mk('bandpass', 380, 0.7);
    const wl = ac.createOscillator(); wl.frequency.value = 0.15; const wg = ac.createGain(); wg.gain.value = 180; wl.connect(wg); wg.connect(beds.wind.fl.frequency); wl.start();
  }
  function setLevel(b, v) { if (b) b.g.gain.setTargetAtTime(v, ac.currentTime, 0.6); }
  function coo() { const t0 = ac.currentTime; [[0, 0.22, 420, 380], [0.28, 0.35, 390, 340], [0.7, 0.2, 400, 370]].forEach(([d, l, f0, f1]) => { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(f0, t0 + d); o.frequency.exponentialRampToValueAtTime(f1, t0 + d + l); const g = ac.createGain(); env(g, t0 + d, 0.04, 0.035, l); const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; o.connect(f); f.connect(g); g.connect(master); o.start(t0 + d); o.stop(t0 + d + l + 0.1); }); }
  function horn() { const t0 = ac.currentTime; for (const [d, l] of [[0, 0.18], [0.25, 0.32]]) { for (const fr of [392, 494]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700; const g = ac.createGain(); env(g, t0 + d, 0.02, 0.012, l); o.connect(f); f.connect(g); g.connect(master); o.start(t0 + d); o.stop(t0 + d + l + 0.1); } } }
  function gasClinks(vol) { const t0 = ac.currentTime; for (let i = 0; i < 6; i++) { const d = i * 0.22 + (i % 2 ? 0.05 : 0); for (const [f, v] of [[1180, 1], [2730, 0.5], [4100, 0.3]]) { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f * (0.98 + Math.random() * 0.04); const g = ac.createGain(); env(g, t0 + d, 0.002, vol * v, 0.35); o.connect(g); g.connect(master); o.start(t0 + d); o.stop(t0 + d + 0.4); } } }
  return api;
})();

function vibrate(ms) {
  try { if (window.Android && Android.vibrate) Android.vibrate(ms); else if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { }
}
