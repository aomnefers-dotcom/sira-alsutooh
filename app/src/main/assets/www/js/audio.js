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
  return {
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
  };
})();

function vibrate(ms) {
  try { if (window.Android && Android.vibrate) Android.vibrate(ms); else if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { }
}
