// ===== موديلات 3D: الشخصيات، الأغراض، أغراض السطوح =====
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// يدمج القطع الثابتة اللي بنفس المادة حتى نقلل عدد الرسمات
function matKey(m) { return [m.type, m.color && m.color.getHexString(), m.roughness, m.metalness, m.map ? m.map.uuid : '', m.side, m.transparent, m.opacity].join('|'); }
export function mergeStatic(group) {
  const buckets = new Map(), remove = [];
  for (const o of group.children) {
    if (!o.isMesh || o.userData.keep || Array.isArray(o.material)) continue;
    o.updateMatrix();
    const k = matKey(o.material);
    if (!buckets.has(k)) buckets.set(k, { mat: o.material, geos: [], cast: false });
    const b = buckets.get(k);
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrix);
    for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    b.geos.push(g); b.cast = b.cast || o.castShadow; remove.push(o);
  }
  for (const o of remove) group.remove(o);
  for (const b of buckets.values()) {
    const g = mergeGeometries(b.geos, false);
    if (!g) continue;
    const m = new THREE.Mesh(g, b.mat); m.castShadow = b.cast; group.add(m);
  }
}

export const M = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.62, metalness: 0 }, o || {}));
export const CLOTH = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.86 }, o || {}));
export const SKIN = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 });

export function mesh(geo, mat, x, y, z, parent) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x || 0, y || 0, z || 0);
  m.castShadow = true; m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}
export function canvasTex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  return t;
}

// ---------- الشخصيات (كرتون بنِسَب أطول) ----------
export const LOOKS = [
  { robe: '#efe9da', skin: '#c48a5c', head: 'shmagh', mus: '#1e1612', belly: 1.1, brow: '#1e1612' },
  { robe: '#7f858e', skin: '#b97f55', head: 'taqiya', hc: '#f3f0e8', mus: '#efece6', beard: '#efece6', belly: 1.0, brow: '#d9d4c8' },
  { shirt: '#86a9cb', pants: '#3a3f4b', skin: '#d29b70', head: 'bald', mus: '#2b2018', glasses: true, belly: 1.05, brow: '#2b2018', belt: true },
  { shirt: '#f4f2ec', pants: '#6b5a45', skin: '#c08257', head: 'hair', mus: '#1c1410', belly: 1.5, vest: true, brow: '#1c1410', belt: true },
  { shirt: '#2f6f55', pants: '#2b5f49', skin: '#c99368', head: 'spiky', stripe: true, mus: null, stubble: true, belly: 0.95, brow: '#140f0c' },
  { robe: '#6e5745', skin: '#b47a4e', head: 'yashmagh', hc: '#f4f2ec', mus: '#1b1310', beard: '#1b1310', belly: 1.15, brow: '#1b1310' },
  // للجيران والمتفرجين
  { robe: '#f4f2ec', skin: '#a9714c', head: 'taqiya', hc: '#ffffff', mus: '#d9d4c8', beard: '#e6e2da', belly: 1.0, brow: '#d9d4c8' },
  { shirt: '#c7543f', pants: '#2c2f38', skin: '#c08a62', head: 'hair', mus: null, stubble: true, belly: 1.0, brow: '#1a120d' },
  { shirt: '#3d5a8a', pants: '#2c2f38', skin: '#b97f55', head: 'spiky', mus: '#1a120d', belly: 1.0, brow: '#1a120d' },
];

const checkTex = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#b3262e'; g.fillRect(0, 0, w, h); g.fillStyle = '#f3efe6';
  for (let y = 0; y < h; y += 11) for (let x = (y / 11) % 2 ? 5.5 : 0; x < w; x += 11) g.fillRect(x + 1, y + 1, 4.5, 4.5);
}, [3, 3]);

export const CENTER = 1.45; // مركز الدوران (وحدات الشخصية)
export const CHAR_SCALE = 0.66;

export function makeChar(look) {
  const s = LOOKS[look % LOOKS.length];
  const root = new THREE.Group();
  const spin = new THREE.Group(); spin.position.y = CENTER * CHAR_SCALE; root.add(spin);
  const turn = new THREE.Group(); turn.position.y = -CENTER * CHAR_SCALE; spin.add(turn);
  turn.scale.setScalar(CHAR_SCALE);
  const body = new THREE.Group(); turn.add(body);
  const robe = !!s.robe;
  const topM = robe ? CLOTH(s.robe) : CLOTH(s.shirt, { roughness: 0.75 });
  const dark = M('#2a201c', { roughness: 0.55 });
  const skin = SKIN(s.skin);
  const legs = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(side * 0.22, 1.08, 0); body.add(hip);
    mesh(new THREE.CapsuleGeometry(0.16, 0.66, 4, 10), robe ? skin : CLOTH(s.pants, { roughness: 0.85 }), 0, -0.5, 0, hip);
    const foot = mesh(new THREE.SphereGeometry(0.19, 12, 8), robe ? skin : dark, 0, -0.96, 0.1, hip); foot.scale.set(1, 0.5, 1.6);
    mesh(new THREE.BoxGeometry(0.36, 0.06, 0.7), M(robe ? '#3d2a20' : '#1a1a1a'), 0, -1.05, 0.1, hip);
    legs.push(hip);
  }
  const pts = robe
    ? [[0, 0.36], [0.6, 0.36], [0.64 * s.belly, 1.1], [0.6 * s.belly, 1.65], [0.46, 2.1], [0.22, 2.22], [0, 2.24]]
    : [[0, 0.95], [0.5, 0.95], [0.58 * s.belly, 1.4], [0.55 * s.belly, 1.8], [0.43, 2.12], [0.22, 2.22], [0, 2.24]];
  mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 24), topM, 0, 0, 0, body);
  if (robe) {
    const col = mesh(new THREE.TorusGeometry(0.2, 0.045, 6, 16), topM, 0, 2.23, 0.02, body); col.rotation.x = Math.PI / 2;
    for (let i = 0; i < 3; i++) mesh(new THREE.SphereGeometry(0.035, 6, 4), M('#c9c2b0'), 0, 2.05 - i * 0.14, 0.45 + i * 0.012, body);
  } else {
    mesh(new THREE.CylinderGeometry(0.49, 0.49, 0.3, 20), CLOTH(s.pants, { roughness: 0.85 }), 0, 1.05, 0, body);
    if (s.belt) { mesh(new THREE.CylinderGeometry(0.525, 0.525, 0.1, 20), M('#2a1e16', { roughness: 0.4 }), 0, 1.16, 0, body); mesh(new THREE.BoxGeometry(0.14, 0.1, 0.05), M('#c9a23a', { metalness: 0.7, roughness: 0.3 }), 0, 1.16, 0.52, body); }
    if (s.stripe) for (const sd of [-1, 1]) mesh(new THREE.BoxGeometry(0.05, 1.05, 0.05), M('#f1f1f1'), sd * 0.58, 1.6, 0, body);
  }
  const arms = [];
  for (const side of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(side * 0.54, 2.05, 0); body.add(sh);
    mesh(new THREE.CapsuleGeometry(0.145, 0.66, 4, 10), s.vest ? skin : topM, 0, -0.47, 0, sh);
    if (!s.vest) mesh(new THREE.CylinderGeometry(0.18, 0.19, 0.12, 12), topM, 0, -0.79, 0, sh);
    const hand = mesh(new THREE.SphereGeometry(0.16, 12, 8), skin, 0, -0.95, 0, sh); hand.scale.set(1, 1.1, 0.9);
    arms.push(sh);
  }
  if (s.vest) for (const sd of [-1, 1]) { const sl = mesh(new THREE.TorusGeometry(0.15, 0.04, 6, 12), topM, sd * 0.54, 2.0, 0, body); sl.rotation.y = Math.PI / 2; }
  mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.3, 12), skin, 0, 2.3, 0, body);
  const head = new THREE.Group(); head.position.set(0, 2.7, 0); head.scale.setScalar(0.88); body.add(head);
  const hs = mesh(new THREE.SphereGeometry(0.5, 24, 18), skin, 0, 0, 0, head); hs.scale.set(1, 1.06, 0.98);
  const face = buildFace(head, s, skin);
  buildHeadwear(head, s);
  // حلقة لون اللاعب تحت رجليه
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 6, 32), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.03; root.add(ring);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.55, 20), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.25, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02; root.add(shadow);
  // الظل بس للقطع الكبيرة (أخف على التلفون)
  root.traverse(o => { if (o.isMesh && o !== ring && o !== shadow) { o.geometry.computeBoundingSphere(); o.castShadow = o.geometry.boundingSphere.radius > 0.3; o.receiveShadow = false; } });
  for (const g of [body, head, ...arms, ...legs]) mergeStatic(g);
  return { root, spin, turn, body, head, arms, legs, face, ring, shadow, look: look };
}

const keep = m => { m.userData.keep = true; return m; };
function buildFace(head, s, skin) {
  const F = { eyes: [], pupils: [], xs: [], lids: [], brows: [], mouth: {} };
  mesh(new THREE.SphereGeometry(0.13, 10, 8), skin, -0.5, 0.02, -0.02, head).scale.set(0.5, 1, 0.8);
  mesh(new THREE.SphereGeometry(0.13, 10, 8), skin, 0.5, 0.02, -0.02, head).scale.set(0.5, 1, 0.8);
  const nose = mesh(new THREE.SphereGeometry(0.16, 12, 10), SKIN(s.skin), 0, -0.02, 0.51, head); nose.scale.set(1, 1.18, 1.12);
  const white = M('#ffffff', { roughness: 0.2 }), black = M('#1a1210', { roughness: 0.2 });
  for (const sd of [-1, 1]) {
    F.eyes.push(keep(mesh(new THREE.SphereGeometry(0.115, 12, 10), white, sd * 0.18, 0.14, 0.41, head)));
    F.pupils.push(keep(mesh(new THREE.SphereGeometry(0.058, 10, 8), black, sd * 0.18, 0.14, 0.52, head)));
    const xg = new THREE.Group(); xg.position.set(sd * 0.18, 0.14, 0.5); head.add(xg);
    for (const r of [0.8, -0.8]) { const b = mesh(new THREE.BoxGeometry(0.17, 0.035, 0.03), black, 0, 0, 0, xg); b.rotation.z = r; }
    xg.visible = false; F.xs.push(xg);
    const lid = mesh(new THREE.SphereGeometry(0.125, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), skin, sd * 0.18, 0.14, 0.41, head); lid.rotation.x = 0.5; lid.visible = false; F.lids.push(keep(lid));
    const br = mesh(new THREE.CapsuleGeometry(0.04, 0.18, 4, 6), M(s.brow, { roughness: 0.9 }), sd * 0.18, 0.31, 0.46, head); br.rotation.z = Math.PI / 2; F.brows.push(keep(br));
  }
  const sm = mesh(new THREE.TorusGeometry(0.08, 0.022, 6, 12, Math.PI), M('#5a2020'), 0, -0.27, 0.47, head); sm.rotation.z = Math.PI; F.mouth.smile = keep(sm);
  const gr = mesh(new THREE.BoxGeometry(0.26, 0.09, 0.06), M('#ffffff', { roughness: 0.3 }), 0, -0.3, 0.46, head); gr.rotation.x = -0.25; gr.visible = false; F.mouth.grin = keep(gr);
  const op = mesh(new THREE.SphereGeometry(0.13, 12, 10), M('#3a1414'), 0, -0.3, 0.43, head); op.scale.set(1, 1.2, 0.4); op.visible = false; F.mouth.open = keep(op);
  if (s.mus) for (const sd of [-1, 1]) { const m = mesh(new THREE.SphereGeometry(0.15, 12, 8), M(s.mus, { roughness: 0.95 }), sd * 0.12, -0.19, 0.47, head); m.scale.set(1.35, 0.6, 0.7); m.rotation.z = sd * 0.35; }
  if (s.beard) { const b = mesh(new THREE.SphereGeometry(0.42, 14, 10), M(s.beard, { roughness: 0.97 }), 0, -0.36, 0.17, head); b.scale.set(1, 0.85, 0.85); }
  if (s.stubble) mesh(new THREE.SphereGeometry(0.47, 14, 10, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.4), M('#5a4636', { roughness: 1, transparent: true, opacity: 0.5 }), 0, -0.02, 0.03, head);
  if (s.glasses) { for (const sd of [-1, 1]) mesh(new THREE.TorusGeometry(0.13, 0.025, 6, 16), M('#1a1a1a', { roughness: 0.3 }), sd * 0.18, 0.14, 0.56, head); mesh(new THREE.BoxGeometry(0.12, 0.025, 0.025), M('#1a1a1a'), 0, 0.15, 0.58, head); }
  F.expr = 'smile';
  return F;
}

export function setExpr(F, e) {
  if (F.expr === e) return; F.expr = e;
  const hurt = e === 'scream' || e === 'ouch';
  F.pupils.forEach(p => p.visible = e !== 'ouch');
  F.eyes.forEach(p => p.visible = e !== 'ouch');
  F.xs.forEach(x => x.visible = e === 'ouch');
  F.lids.forEach(l => l.visible = e === 'dizzy');
  F.brows.forEach((b, i) => { const sd = i ? 1 : -1; b.rotation.z = Math.PI / 2 + (e === 'angry' ? sd * 0.4 : hurt ? -sd * 0.3 : -sd * 0.08); b.position.y = e === 'scream' ? 0.36 : 0.31; });
  F.mouth.smile.visible = e === 'smile';
  F.mouth.grin.visible = e === 'grin' || e === 'angry';
  F.mouth.open.visible = hurt || e === 'dizzy';
  F.mouth.open.scale.y = e === 'scream' ? 1.3 : 0.7;
}

function buildHeadwear(head, s) {
  if (s.head === 'shmagh' || s.head === 'yashmagh') {
    const cloth = s.head === 'shmagh' ? new THREE.MeshStandardMaterial({ map: checkTex, roughness: 0.85, side: THREE.DoubleSide }) : CLOTH(s.hc, { side: THREE.DoubleSide });
    mesh(new THREE.SphereGeometry(0.565, 20, 12, Math.PI * 0.82, Math.PI * 1.36, 0, Math.PI * 0.62), cloth, 0, 0.04, -0.02, head);
    mesh(new THREE.SphereGeometry(0.57, 20, 6, 0, Math.PI * 2, 0, Math.PI * 0.2), cloth, 0, 0.04, -0.02, head);
    mesh(new THREE.CylinderGeometry(0.57, 0.8, 1.05, 20, 2, true, Math.PI * 0.3, Math.PI * 1.4), cloth, 0, -0.4, -0.05, head);
    const tail = mesh(new THREE.BoxGeometry(0.35, 0.8, 0.05), cloth, 0.52, -0.65, 0.18, head); tail.rotation.set(0.2, -0.5, 0.15);
    for (const [y, r, t] of [[0.33, 0.48, 0.06], [0.43, 0.43, 0.05]]) { const tor = mesh(new THREE.TorusGeometry(r, t, 8, 24), M('#111', { roughness: 0.35 }), 0, y, -0.03, head); tor.rotation.x = Math.PI / 2; }
  } else if (s.head === 'taqiya') {
    mesh(new THREE.SphereGeometry(0.525, 20, 8, 0, Math.PI * 2, 0, Math.PI * 0.38), CLOTH(s.hc), 0, 0.06, 0, head);
  } else if (s.head === 'hair') {
    mesh(new THREE.SphereGeometry(0.525, 20, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), M('#1c1410', { roughness: 0.95 }), 0, 0.04, -0.03, head);
  } else if (s.head === 'spiky') {
    const hm = M('#140f0c', { roughness: 0.9 });
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; const c = mesh(new THREE.ConeGeometry(0.13, 0.42, 6), hm, Math.cos(a) * 0.26, 0.47, Math.sin(a) * 0.26 - 0.06, head); c.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6); }
    mesh(new THREE.SphereGeometry(0.515, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.36), hm, 0, 0.03, -0.02, head);
  } else if (s.head === 'bald') {
    for (const sd of [-1, 1]) mesh(new THREE.SphereGeometry(0.18, 8, 6), M('#2b2018', { roughness: 1 }), sd * 0.43, 0.02, -0.14, head).scale.set(0.6, 1, 1.2);
  }
}

// ---------- الأغراض ----------
export function makeItem(k) {
  const g = new THREE.Group();
  const inner = new THREE.Group(); g.add(inner);
  if (k === 'slip' || k === 'gold') {
    const shape = new THREE.Shape(); shape.moveTo(-0.55, 0); shape.bezierCurveTo(-0.55, 0.32, 0.55, 0.36, 0.6, 0); shape.bezierCurveTo(0.55, -0.32, -0.55, -0.26, -0.55, 0);
    const mat = k === 'gold' ? M('#f2c230', { metalness: 0.9, roughness: 0.25, emissive: '#6a4a00', emissiveIntensity: 0.4 }) : M('#1f5fc4', { roughness: 0.4 });
    const sole = mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }), mat, 0, 0, 0, inner); sole.rotation.x = Math.PI / 2;
    const strap = mesh(new THREE.TorusGeometry(0.2, 0.05, 6, 12, Math.PI), k === 'gold' ? mat : M('#2f7be0', { roughness: 0.4 }), 0.12, 0, 0, inner); strap.rotation.set(0, Math.PI / 2, 0);
    inner.rotation.x = 0.5; inner.scale.setScalar(0.62);
  } else if (k === 'pan') {
    mesh(new THREE.CylinderGeometry(0.55, 0.45, 0.14, 20), M('#2a2a2e', { metalness: 0.7, roughness: 0.3 }), 0, 0, 0, inner);
    mesh(new THREE.BoxGeometry(0.95, 0.1, 0.14), M('#5b3a22'), 0.98, 0, 0, inner);
    inner.rotation.x = Math.PI / 2 - 0.3; inner.scale.setScalar(0.55);
  } else if (k === 'melon') {
    const t = canvasTex(128, 64, (c, w, h) => { c.fillStyle = '#3a8a42'; c.fillRect(0, 0, w, h); c.strokeStyle = '#1b5426'; c.lineWidth = 6; for (let i = 0; i < w; i += 16) { c.beginPath(); c.moveTo(i, 0); c.bezierCurveTo(i + 7, h * 0.3, i - 7, h * 0.7, i, h); c.stroke(); } });
    const m = mesh(new THREE.SphereGeometry(0.55, 18, 14), new THREE.MeshStandardMaterial({ map: t, roughness: 0.3 }), 0, 0, 0, inner); m.scale.set(1.2, 1, 1);
    inner.scale.setScalar(0.62);
  } else if (k === 'chick') {
    const wm = CLOTH('#f6efe2'), bm = CLOTH('#b07a43');
    const b = mesh(new THREE.SphereGeometry(0.38, 14, 10), wm, 0, 0.45, 0, inner); b.scale.set(1.25, 1, 1);
    const tail = mesh(new THREE.ConeGeometry(0.18, 0.4, 8), wm, -0.48, 0.65, 0, inner); tail.rotation.z = 0.9;
    mesh(new THREE.SphereGeometry(0.22, 12, 8), wm, 0.38, 0.85, 0, inner);
    mesh(new THREE.SphereGeometry(0.08, 8, 6), M('#d63a2e'), 0.36, 1.08, 0, inner);
    const bk = mesh(new THREE.ConeGeometry(0.07, 0.18, 6), M('#e39a2b'), 0.62, 0.84, 0, inner); bk.rotation.z = -Math.PI / 2;
    g.userData.wings = [];
    for (const sd of [-1, 1]) {
      mesh(new THREE.SphereGeometry(0.035, 6, 4), M('#111'), 0.48, 0.9, sd * 0.13, inner);
      const wg = new THREE.Group(); wg.position.set(-0.05, 0.62, sd * 0.3); inner.add(wg);
      const w = mesh(new THREE.SphereGeometry(0.24, 10, 6), bm, 0, 0, 0, wg); w.scale.set(1.3, 0.6, 0.3);
      g.userData.wings.push([wg, sd]);
    }
    for (const sd of [-1, 1]) mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.3), M('#e39a2b'), 0, 0.12, sd * 0.12, inner);
    inner.position.y = -0.3; inner.scale.setScalar(0.62);
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

// ---------- أغراض السطوح ----------
export function plasticTank(col, s) {
  const g = new THREE.Group(); g.scale.setScalar(s || 1);
  const mat = M(col, { roughness: 0.45 });
  mesh(new THREE.CylinderGeometry(0.8, 0.85, 1.7, 20), mat, 0, 0.85, 0, g);
  mesh(new THREE.SphereGeometry(0.8, 20, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat, 0, 1.7, 0, g).scale.y = 0.35;
  mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.18, 12), mat, 0, 2.0, 0, g);
  return g;
}
export function chair(col) {
  const g = new THREE.Group(); const w = M(col || '#f2f2ef', { roughness: 0.35 });
  mesh(new THREE.BoxGeometry(0.9, 0.08, 0.85), w, 0, 0.8, 0, g); mesh(new THREE.BoxGeometry(0.9, 0.85, 0.08), w, 0, 1.25, -0.42, g).rotation.x = -0.12;
  for (const [a, b] of [[-0.4, -0.38], [0.4, -0.38], [-0.4, 0.38], [0.4, 0.38]]) mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.8, 6), w, a, 0.4, b, g);
  return g;
}
export function pigeonMesh() {
  const g = new THREE.Group();
  const body = mesh(new THREE.SphereGeometry(0.3, 10, 8), M('#8a8f9a'), 0, 0.3, 0, g); body.scale.set(1.4, 0.9, 0.9);
  mesh(new THREE.SphereGeometry(0.17, 8, 6), M('#7a7f8c'), 0.36, 0.55, 0, g);
  const bk = mesh(new THREE.ConeGeometry(0.05, 0.14, 5), M('#d8b07a'), 0.53, 0.53, 0, g); bk.rotation.z = -Math.PI / 2;
  g.userData.wings = [];
  for (const sd of [-1, 1]) { const wg = new THREE.Group(); wg.position.set(0, 0.42, sd * 0.18); g.add(wg); const w = mesh(new THREE.BoxGeometry(0.4, 0.04, 0.45), M('#6f7480'), 0, 0, sd * 0.2, wg); g.userData.wings.push([wg, sd]); }
  g.scale.setScalar(0.5);
  return g;
}
export function catMesh() {
  const g = new THREE.Group(); const fur = M('#c98a46', { roughness: 0.95 }), dk = M('#8a5626', { roughness: 0.95 });
  const b = mesh(new THREE.CapsuleGeometry(0.2, 0.55, 4, 8), fur, 0, 0.45, 0, g); b.rotation.z = Math.PI / 2;
  mesh(new THREE.SphereGeometry(0.2, 10, 8), fur, 0.45, 0.62, 0, g);
  for (const sd of [-1, 1]) { const e = mesh(new THREE.ConeGeometry(0.07, 0.14, 4), dk, 0.48, 0.82, sd * 0.1, g); }
  const legs = [];
  for (const [x, z] of [[-0.25, -0.1], [-0.25, 0.1], [0.25, -0.1], [0.25, 0.1]]) { const l = new THREE.Group(); l.position.set(x, 0.32, z); g.add(l); mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.32, 5), fur, 0, -0.16, 0, l); legs.push(l); }
  const tail = new THREE.Group(); tail.position.set(-0.45, 0.5, 0); g.add(tail);
  const t = mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.6, 5), dk, 0, 0.3, 0, tail); tail.rotation.z = 0.5;
  for (const sd of [-1, 1]) mesh(new THREE.SphereGeometry(0.03, 6, 4), M('#1a3a1a'), 0.62, 0.66, sd * 0.08, g);
  g.userData = { legs, tail };
  return g;
}
export function truckMesh() {
  const g = new THREE.Group();
  const white = M('#e8e2d0', { roughness: 0.35, metalness: 0.2 }), blue = M('#2b5fa8', { roughness: 0.4 });
  mesh(new THREE.BoxGeometry(1.55, 0.9, 1.4), white, 0, 1.15, 1.6, g);
  mesh(new THREE.BoxGeometry(1.5, 0.45, 1.0), M('#9fc2e0', { roughness: 0.1, metalness: 0.3 }), 0, 1.45, 2.05, g);
  mesh(new THREE.BoxGeometry(1.6, 0.25, 3.0), blue, 0, 0.75, -0.6, g);
  for (const sd of [-1, 1]) mesh(new THREE.BoxGeometry(0.06, 0.5, 3.0), blue, sd * 0.78, 1.1, -0.6, g);
  for (const [x, z] of [[-0.7, 1.5], [0.7, 1.5], [-0.7, -1.2], [0.7, -1.2]]) { const w = mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.25, 12), M('#1a1a1a'), x, 0.33, z, g); w.rotation.z = Math.PI / 2; }
  const gas = M('#c9a23a', { roughness: 0.4, metalness: 0.3 }), gas2 = M('#3c6fb0', { roughness: 0.4, metalness: 0.3 });
  let i = 0;
  for (let z = -1.8; z <= 0.6; z += 0.45) for (const x of [-0.45, 0, 0.45]) { mesh(new THREE.CapsuleGeometry(0.19, 0.45, 4, 8), i++ % 3 ? gas : gas2, x, 1.25, z, g); }
  return g;
}
export function kiteMesh() {
  const g = new THREE.Group();
  const sh = new THREE.Shape(); sh.moveTo(0, 0.9); sh.lineTo(0.6, 0); sh.lineTo(0, -1.1); sh.lineTo(-0.6, 0); sh.closePath();
  mesh(new THREE.ShapeGeometry(sh), M('#e23b3b', { side: THREE.DoubleSide }), 0, 0, 0, g);
  const s2 = new THREE.Shape(); s2.moveTo(0, 0.9); s2.lineTo(0.6, 0); s2.lineTo(0, 0); s2.closePath();
  mesh(new THREE.ShapeGeometry(s2), M('#ffd23f', { side: THREE.DoubleSide }), 0, 0, 0.01, g);
  for (let i = 0; i < 4; i++) mesh(new THREE.BoxGeometry(0.18, 0.12, 0.02), M(i % 2 ? '#3fa7ff' : '#ffd23f'), 0, -1.3 - i * 0.3, 0, g);
  return g;
}
