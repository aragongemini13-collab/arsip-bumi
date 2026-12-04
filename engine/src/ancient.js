// Prehistoric animals, armies, war machines and ancient monuments (low-poly toon + ink, animated via userData.update)
import * as THREE from 'three';
import {toon, box, cyl, ink, rng} from './kit.js';
import {glowMat} from './helpers.js';

const G = () => new THREE.Group();
const mesh = (geo, color, thick = 0.03, edges = false) => ink(new THREE.Mesh(geo, toon(color)), thick, edges);
const sph = (r, color, sx = 1, sy = 1, sz = 1, thick = 0.03) => { const m = mesh(new THREE.SphereGeometry(r, 18, 12), color, thick); m.scale.set(sx, sy, sz); return m; };
const tube = (pts, r, color, thick = 0.03) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 24, r, 10, false), color, thick);
const cone = (r, h, color, seg = 10, thick = 0.03) => mesh(new THREE.ConeGeometry(r, h, seg), color, thick);
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
const eye = (r = 0.08) => new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), new THREE.MeshBasicMaterial({color: '#1c1416'}));

// leg pivoting at the hip: upper + lower + foot; returns group (rotate .rotation.z to swing)
function leg(len, r, color, foot = true) {
  const g = G();
  g.add(at(cyl(r, r * 0.75, len * 0.55, color, {seg: 10, thick: 0.02}), 0, -len * 0.27, 0));
  g.add(at(cyl(r * 0.75, r * 0.55, len * 0.5, color, {seg: 10, thick: 0.02}), 0.05 * len, -len * 0.75, 0));
  if (foot) g.add(at(box(r * 3, r * 0.6, r * 2.2, color, {thick: 0.02, edges: false}), r * 0.8 + 0.05 * len, -len + r * 0.3, 0));
  return g;
}
function walker(g, legs, {bob = 0.06, speed = 1} = {}) {
  const body = g.userData.body;
  g.userData.walk = 0;
  g.userData.update = (t, opts = {}) => {
    const w = opts.walk ?? g.userData.walk; const ph = t * 4 * speed + (g.userData.phase || 0);
    legs.forEach((l, i) => { l.rotation.z = w * Math.sin(ph + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.45; });
    if (body) body.position.y = (body.userData.y0 ?? (body.userData.y0 = body.position.y)) + Math.abs(Math.sin(ph)) * bob * w;
    if (g.userData.extra) g.userData.extra(t, opts);
  };
}

// ---------------------------------------------------------------- dinosaurs (face +x)
export function dino(kind = 'trex', {color, seed = 1} = {}) {
  const g = G(); const body = G(); g.add(body); g.userData.body = body; g.userData.phase = rng(seed)() * 6;
  const legs = [];
  if (kind === 'trex' || kind === 'raptor') {
    const c = color || (kind === 'trex' ? '#6f7f45' : '#9a7a4a'), belly = kind === 'trex' ? '#c9b98a' : '#e0cfa0';
    body.add(at(sph(1, c, 2.0, 1.15, 1.0), 0, 3.2, 0));
    body.add(at(sph(0.9, belly, 1.5, 0.8, 0.85, 0.01), 0.3, 2.85, 0));
    const tail = cone(0.85, 4.4, c); tail.rotation.z = Math.PI / 2 + 0.12; at(tail, -3.6, 3.35, 0); body.add(tail);
    const neck = at(G(), 1.7, 3.7, 0); body.add(neck);
    neck.add(at(sph(0.6, c, 1.1, 1.0, 0.9), 0.2, 0.2, 0));
    const head = at(G(), 0.7, 0.55, 0); neck.add(head);
    head.add(at(box(1.7, 0.75, 0.85, c, {thick: 0.03, edges: false}), 0.55, 0.15, 0));
    head.add(at(box(0.5, 0.25, 0.9, c, {thick: 0.02, edges: false}), 0.0, 0.55, 0));
    const jaw = at(G(), -0.2, -0.15, 0); head.add(jaw);
    jaw.add(at(box(1.5, 0.28, 0.75, c, {thick: 0.02, edges: false}), 0.7, -0.12, 0));
    jaw.add(at(box(1.3, 0.12, 0.6, '#9a2f2f', {thick: 0.0, edges: false}), 0.7, 0.03, 0));
    for (let i = 0; i < 6; i++) { const tth = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 4), toon('#f6f0e0')); tth.rotation.x = Math.PI; at(tth, 0.1 + i * 0.22, 0.0, 0.34); head.add(tth); const t2 = tth.clone(); t2.position.z = -0.34; head.add(t2); }
    for (const s of [-1, 1]) head.add(at(eye(0.08), 0.75, 0.38, s * 0.43));
    g.userData.jaw = jaw; g.userData.neck = neck;
    const armL = kind === 'raptor' ? 1.1 : 0.7;
    for (const s of [-1, 1]) { const a = tube([[0, 0, 0], [0.25, -0.3, 0], [0.45, -0.35, 0]].map(([x, y, z]) => [x * armL, y * armL, z]), 0.09, c, 0.015); at(a, 1.25, 3.0, s * 0.6); body.add(a); }
    for (const s of [-1, 1]) { const l = leg(3.0, 0.32, c); at(l, -0.1, 3.0, s * 0.6); g.add(l); legs.push(l); }
    if (kind === 'raptor') { body.add(at(sph(0.3, '#c96f3a', 1.2, 0.4, 0.2, 0.01), -0.4, 4.15, 0)); g.scale.setScalar(0.42); }
    walker(g, legs, {bob: 0.08, speed: kind === 'raptor' ? 1.8 : 1});
    g.userData.extra = (t, o) => {
      const roar = o.roar || 0; jaw.rotation.z = -0.08 - roar * (0.55 + Math.sin(t * 30) * 0.05);
      neck.rotation.z = roar * 0.25 + Math.sin(t * 1.3 + g.userData.phase) * 0.05; neck.rotation.y = Math.sin(t * 0.7 + g.userData.phase) * 0.15;
      tail.rotation.y = Math.sin(t * 1.6 + g.userData.phase) * 0.12;
    };
  } else if (kind === 'sauropod') {
    const c = color || '#7a8a6a';
    body.add(at(sph(1, c, 4.0, 2.2, 2.0), 0, 6.0, 0));
    const neckPts = [[3.4, 6.8, 0], [5.0, 9.0, 0], [5.9, 11.6, 0], [6.3, 13.6, 0]]; const neck = tube(neckPts, 0.55, c); body.add(neck);
    const head = at(G(), 6.4, 13.9, 0); body.add(head); head.add(at(box(1.3, 0.55, 0.6, c, {thick: 0.02, edges: false}), 0.45, 0, 0)); for (const s of [-1, 1]) head.add(at(eye(0.07), 0.6, 0.15, s * 0.31));
    const tail = tube([[-3.6, 6.4, 0], [-6.5, 5.6, 0], [-9.5, 4.0, 0], [-12, 2.8, 0.6]], 0.6, c); body.add(tail);
    for (const [x, z] of [[2.2, 1.1], [2.2, -1.1], [-2.2, 1.1], [-2.2, -1.1]]) { const l = leg(5.2, 0.6, c); at(l, x, 5.2, z); g.add(l); legs.push(l); }
    walker(g, [legs[0], legs[3], legs[1], legs[2]], {bob: 0.05, speed: 0.45});
    g.userData.extra = (t) => { head.position.y = 13.9 + Math.sin(t * 0.8 + g.userData.phase) * 0.3; head.rotation.z = Math.sin(t * 0.6) * 0.1; };
  } else if (kind === 'triceratops') {
    const c = color || '#a8744a';
    body.add(at(sph(1, c, 2.3, 1.25, 1.2), 0, 2.0, 0));
    const tail = cone(0.6, 2.6, c); tail.rotation.z = Math.PI / 2 + 0.2; at(tail, -2.9, 1.9, 0); body.add(tail);
    const head = at(G(), 2.3, 2.1, 0); body.add(head);
    head.add(at(box(1.3, 0.9, 1.0, c, {thick: 0.02, edges: false}), 0.5, -0.1, 0));
    const frill = mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.18, 20, 1, false, 0, Math.PI), '#c98a5a'); frill.rotation.set(0, 0, Math.PI / 2); frill.rotation.y = Math.PI / 2; at(frill, -0.05, 0.25, 0); frill.rotation.set(Math.PI / 2, 0, -0.35); head.add(frill);
    for (const s of [-1, 1]) { const h = cone(0.12, 1.1, '#f2ead6', 8); h.rotation.z = -1.05; at(h, 0.75, 0.6, s * 0.3); head.add(h); head.add(at(eye(0.07), 0.7, 0.2, s * 0.5)); }
    const nose = cone(0.1, 0.45, '#f2ead6', 8); nose.rotation.z = -0.7; at(nose, 1.2, 0.3, 0); head.add(nose);
    for (const [x, z] of [[1.3, 0.75], [1.3, -0.75], [-1.3, 0.75], [-1.3, -0.75]]) { const l = leg(1.7, 0.3, c); at(l, x, 1.6, z); g.add(l); legs.push(l); }
    walker(g, [legs[0], legs[3], legs[1], legs[2]], {bob: 0.05, speed: 0.8});
    g.userData.extra = (t) => { head.rotation.z = Math.sin(t * 1.1 + g.userData.phase) * 0.08; };
  } else if (kind === 'stego') {
    const c = color || '#6a8a7a';
    body.add(at(sph(1, c, 2.4, 1.3, 1.1), 0, 2.4, 0));
    const tail = cone(0.55, 3.2, c); tail.rotation.z = Math.PI / 2 + 0.3; at(tail, -3.1, 2.0, 0); body.add(tail);
    for (let i = 0; i < 4; i++) { const sp = cone(0.08, 0.7, '#e9dfc4', 6); sp.rotation.x = i % 2 ? 0.9 : -0.9; at(sp, -4.2 + i * 0.12, 1.75, (i % 2 ? 1 : -1) * 0.25); body.add(sp); }
    for (let i = 0; i < 8; i++) { const pl = mesh(new THREE.ConeGeometry(0.55 - Math.abs(i - 3.5) * 0.06, 1.1 - Math.abs(i - 3.5) * 0.1, 4), i % 2 ? '#c96f4a' : '#d9884a', 0.02); pl.scale.z = 0.25; at(pl, -1.9 + i * 0.5, 3.65 - Math.abs(i - 3.5) * 0.12, (i % 2 ? 0.15 : -0.15)); body.add(pl); }
    const head = at(G(), 2.4, 1.9, 0); body.add(head); head.add(at(box(0.9, 0.45, 0.5, c, {thick: 0.02, edges: false}), 0.3, 0, 0)); for (const s of [-1, 1]) head.add(at(eye(0.05), 0.5, 0.1, s * 0.26));
    for (const [x, z] of [[1.4, 0.65], [1.4, -0.65], [-1.4, 0.65], [-1.4, -0.65]]) { const l = leg(x > 0 ? 1.5 : 2.0, 0.28, c); at(l, x, x > 0 ? 1.5 : 2.0, z); g.add(l); legs.push(l); }
    walker(g, [legs[0], legs[3], legs[1], legs[2]], {bob: 0.04, speed: 0.7});
  } else if (kind === 'ptero') {
    const c = color || '#b07a5a';
    body.add(at(sph(0.35, c, 1.6, 0.8, 0.8), 0, 0, 0));
    const head = at(G(), 0.65, 0.15, 0); body.add(head); head.add(at(cone(0.12, 1.0, '#e9c48a', 6), 0.4, 0, 0)); head.children[0].rotation.z = -Math.PI / 2;
    head.add(at(cone(0.08, 0.7, c, 5), -0.25, 0.25, 0)); head.children[1].rotation.z = 1.9;
    const wings = [];
    for (const s of [-1, 1]) {
      const sh = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.6, s * 0.1), new THREE.Vector2(-0.2, s * 2.8), new THREE.Vector2(-0.7, s * 0.4)].map((v) => new THREE.Vector2(v.x, v.y)));
      const w = new THREE.Mesh(new THREE.ShapeGeometry(sh), toon('#c98f6a', null, {side: THREE.DoubleSide})); w.rotation.x = -Math.PI / 2; ink(w, 0.02, false);
      const pv = G(); pv.add(w); body.add(pv); wings.push([pv, s]);
    }
    g.userData.update = (t) => { const f = Math.sin(t * 6 + g.userData.phase); wings.forEach(([w, s]) => { w.rotation.x = s * f * 0.6; }); body.position.y = -f * 0.15; };
  }
  return g;
}

// ---------------------------------------------------------------- ice-age animals
export function mammoth({seed = 1, color = '#6b4a32'} = {}) {
  const g = G(); const body = G(); g.add(body); g.userData.body = body; g.userData.phase = rng(seed)() * 6;
  body.add(at(sph(1, color, 2.4, 1.9, 1.6), 0, 3.4, 0));
  body.add(at(sph(1, color, 1.2, 1.0, 1.1), 0.9, 4.6, 0));
  const head = at(G(), 2.4, 4.0, 0); body.add(head);
  head.add(sph(1.05, color, 1, 1.1, 0.95));
  for (const s of [-1, 1]) { head.add(at(eye(0.07), 0.75, 0.25, s * 0.6)); const ear = sph(0.4, '#5a3a26', 0.4, 1, 1, 0.01); at(ear, -0.3, 0.2, s * 0.85); head.add(ear); }
  const trunk = tube([[0.8, -0.3, 0], [1.3, -1.2, 0], [1.25, -2.4, 0], [1.6, -3.1, 0]], 0.24, color); head.add(trunk);
  for (const s of [-1, 1]) head.add(tube([[0.7, -0.6, s * 0.4], [1.5, -1.6, s * 0.6], [2.4, -1.2, s * 0.4], [2.6, -0.4, s * 0.15]], 0.11, '#efe6cf', 0.015));
  const legs = [];
  for (const [x, z] of [[1.3, 0.8], [1.3, -0.8], [-1.3, 0.8], [-1.3, -0.8]]) { const l = leg(2.6, 0.45, color, false); at(l, x, 2.3, z); g.add(l); legs.push(l); }
  walker(g, [legs[0], legs[3], legs[1], legs[2]], {bob: 0.04, speed: 0.5});
  g.userData.extra = (t) => { trunk.rotation.z = Math.sin(t * 1.2 + g.userData.phase) * 0.12; };
  return g;
}

// ---------------------------------------------------------------- vegetation & terrain bits
export function fern(s = 1, seed = 1) {
  const g = G(); const r = rng(seed); const c = ['#3f7a3a', '#5a9a45', '#2f6a3a'][Math.floor(r() * 3)];
  for (let i = 0; i < 7; i++) { const f = mesh(new THREE.ConeGeometry(0.25, 2.2, 4), c, 0.015); f.scale.z = 0.25; f.rotation.set(0, i / 7 * Math.PI * 2, 0.9); f.position.y = 0.6; const pv = G(); pv.add(f); pv.rotation.y = i / 7 * Math.PI * 2; g.add(pv); f.position.x = 0.8; }
  g.scale.setScalar(s); return g;
}
export function cycad(h = 4, seed = 1) {
  const g = G(); g.add(at(cyl(0.35, 0.5, h, '#7a5a3a', {seg: 8}), 0, h / 2, 0));
  for (let i = 0; i < 9; i++) { const f = mesh(new THREE.ConeGeometry(0.35, 3, 4), '#4f8a3a', 0.015); f.scale.z = 0.2; f.rotation.z = -1.0; f.position.x = 1.3; const pv = G(); pv.add(f); pv.rotation.y = i / 9 * Math.PI * 2; pv.position.y = h; g.add(pv); }
  return g;
}
export function conifer(h = 9, seed = 1, snow = false) {
  const g = G(); g.add(at(cyl(0.3, 0.45, h * 0.3, '#6b4a32', {seg: 8}), 0, h * 0.15, 0));
  for (let i = 0; i < 3; i++) g.add(at(cone(h * 0.3 - i * h * 0.07, h * 0.4, snow && i === 2 ? '#e9eef2' : ['#2f5a3a', '#3a6a42', '#2a5034'][i], 9), 0, h * 0.35 + i * h * 0.2, 0));
  return g;
}
export function rock(s = 1, seed = 1, c = '#7d7a72') { const m = mesh(new THREE.DodecahedronGeometry(s, 0), c, 0.025, true); const r = rng(seed); m.scale.set(1 + r() * 0.5, 0.6 + r() * 0.4, 1 + r() * 0.4); m.rotation.y = r() * 6; return m; }

// ---------------------------------------------------------------- armies: cheap 3D troopers in ranks
const ERA = {
  kuno: {body: '#b3392f', helm: '#c9a046', skin: '#e2b98f', weapon: 'tombak', shield: '#c43d32', tall: false},
  abad_tengah: {body: '#8d949b', helm: '#a8aeb4', skin: '#e2b98f', weapon: 'tombak', shield: '#2f5d9e', tall: false},
  mesiu: {body: '#2f4a8a', helm: '#1f1d22', skin: '#e2b98f', weapon: 'senapan', shield: null, tall: true},
  perang_dunia: {body: '#6b6f3f', helm: '#5a5e35', skin: '#d9ad85', weapon: 'senapan', shield: null, tall: false},
  nusantara: {body: '#4a3b2e', helm: '#7a2f2a', skin: '#c99068', weapon: 'tombak', shield: '#8a5a3b', tall: false},
};
export function army(era = 'kuno', {rows = 4, cols = 10, gap = 1.1, color, seed = 1, banner = '#c43d32'} = {}) {
  const E = {...ERA[era] || ERA.kuno, ...(color ? {body: color} : {})}; const g = G(); const r = rng(seed); const men = [];
  const bodyM = toon(E.body), helmM = toon(E.helm), skinM = toon(E.skin), woodM = toon('#6b4a32'), metM = toon('#c9ccd2');
  const bodyG = new THREE.CylinderGeometry(0.22, 0.28, 1.1, 8), headG = new THREE.SphereGeometry(0.17, 10, 8), helmG = E.tall ? new THREE.CylinderGeometry(0.15, 0.17, 0.4, 10) : new THREE.SphereGeometry(0.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), legG = new THREE.CylinderGeometry(0.08, 0.08, 0.7, 6);
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const m = G();
    const b = new THREE.Mesh(bodyG, bodyM); b.position.y = 1.25; ink(b, 0.025, false); m.add(b);
    const h = new THREE.Mesh(headG, skinM); h.position.y = 1.97; m.add(h);
    const hm = new THREE.Mesh(helmG, helmM); hm.position.y = E.tall ? 2.25 : 2.03; ink(hm, 0.02, false); m.add(hm);
    for (const s of [-1, 1]) { const l = new THREE.Mesh(legG, woodM); l.material = toon('#3a3030'); l.position.set(0, 0.35, s * 0.1); m.add(l); }
    if (E.weapon === 'tombak') { const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 3, 5), woodM); sp.position.set(0.3, 1.6, 0.2); m.add(sp); const tip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.3, 5), metM); tip.position.set(0.3, 3.2, 0.2); m.add(tip); m.userData.spear = [sp, tip]; }
    else { const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.3, 5), toon('#3a2a22')); gun.position.set(0.25, 1.6, 0.2); gun.rotation.z = -0.25; m.add(gun); }
    if (E.shield) { const sh = new THREE.Mesh(era === 'kuno' ? new THREE.BoxGeometry(0.08, 0.9, 0.6) : new THREE.CylinderGeometry(0.4, 0.4, 0.06, 14), toon(E.shield)); if (era !== 'kuno') sh.rotation.z = Math.PI / 2; sh.position.set(0.28, 1.25, -0.15); ink(sh, 0.02, false); m.add(sh); }
    m.position.set(-i * gap * 1.1 + (r() - 0.5) * 0.15, 0, (j - (cols - 1) / 2) * gap + (r() - 0.5) * 0.15);
    m.userData.ph = r() * 6; g.add(m); men.push(m);
  }
  // banners
  for (const z of [-(cols - 1) / 2 * gap - 0.4, (cols - 1) / 2 * gap + 0.4]) { const pole = cyl(0.05, 0.05, 4.2, '#6b4a32', {y: 2.1, x: -0.6, z, seg: 6, thick: 0.01}); g.add(pole); const fl = box(0.04, 0.9, 1.3, banner, {x: -0.6, y: 3.6, z: z + 0.7, thick: 0.01, edges: false}); g.add(fl); g.userData.flags = (g.userData.flags || []).concat(fl); }
  g.userData.men = men;
  g.userData.update = (t, {advance = 0, charge = 0, fallen = 0} = {}) => {
    men.forEach((m, k) => {
      const run = charge > 0; const ph = t * (run ? 11 : 4) + m.userData.ph;
      m.position.y = Math.abs(Math.sin(ph)) * (run ? 0.14 : 0.03);
      m.rotation.x = 0; m.rotation.z = run ? -0.18 : 0;
      if (m.userData.spear && run) { m.userData.spear.forEach((p) => { p.rotation.z = -1.2; }); m.userData.spear[0].position.set(0.9, 1.5, 0.2); m.userData.spear[1].position.set(2.35, 1.95, 0.2); }
      const down = k / men.length < fallen && ((k * 7) % 5 === 0); if (down) { m.rotation.x = Math.PI / 2 * 0.95; m.position.y = 0.2; }
    });
    g.userData.offset = advance;
    (g.userData.flags || []).forEach((f, i) => { f.rotation.y = Math.sin(t * 3 + i) * 0.15; });
  };
  return g;
}
export function cannon({seed = 1, color = '#3a3a3e'} = {}) {
  const g = G();
  const brl = cyl(0.22, 0.3, 2.4, color, {seg: 12}); brl.rotation.z = Math.PI / 2 - 0.12; at(brl, 0.4, 1.05, 0); g.add(brl);
  g.add(box(1.8, 0.3, 0.7, '#6b4a32', {y: 0.7, thick: 0.02}));
  for (const s of [-1, 1]) { const w = cyl(0.55, 0.55, 0.12, '#5a3a26', {seg: 14}); w.rotation.x = Math.PI / 2; at(w, 0.2, 0.55, s * 0.45); g.add(w); }
  const flash = new THREE.Mesh(new THREE.SphereGeometry(0.7, 10, 8), glowMat('#ffd27a', 0)); flash.position.set(1.9, 1.25, 0); g.add(flash);
  const puffs = Array.from({length: 6}, (_, i) => { const p = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 8), new THREE.MeshLambertMaterial({color: '#d9d4cc', transparent: true, opacity: 0})); g.add(p); return p; });
  g.userData.update = (t, fireT = null) => {
    const d = fireT === null ? 99 : (t - fireT) % 2.4; const on = fireT !== null && t >= fireT;
    flash.material.opacity = on && d < 0.15 ? 1 - d / 0.15 : 0;
    brl.position.x = 0.4 - (on && d < 0.3 ? (0.3 - d) * 0.8 : 0);
    puffs.forEach((p, i) => { const q = d - i * 0.04; const vis = on && q > 0 && q < 2.2; p.material.opacity = vis ? 0.75 * (1 - q / 2.2) : 0; p.position.set(2.0 + q * (1.5 + i * 0.2), 1.3 + q * 0.6 + i * 0.1, (i - 2.5) * 0.15 * q); p.scale.setScalar(0.4 + q * 1.2); });
  };
  return g;
}
export function tank({color = '#6b6f3f'} = {}) {
  const g = G();
  g.add(box(4.2, 0.9, 2.4, color, {y: 0.95, thick: 0.03}));
  for (const s of [-1, 1]) g.add(box(4.6, 0.8, 0.55, '#3a3a34', {y: 0.45, z: s * 1.3, thick: 0.02}));
  const tur = at(G(), 0.2, 1.75, 0); g.add(tur); tur.add(box(1.8, 0.7, 1.6, color, {thick: 0.03}));
  const brl = cyl(0.1, 0.12, 2.6, color, {seg: 8}); brl.rotation.z = Math.PI / 2; at(brl, 2.1, 0.05, 0); tur.add(brl);
  const flash = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), glowMat('#ffd27a', 0)); flash.position.set(3.5, 0.05, 0); tur.add(flash);
  g.userData.update = (t, fireT = null) => { tur.rotation.y = Math.sin(t * 0.4) * 0.12; const d = fireT === null ? 99 : (t - fireT) % 2.8; flash.material.opacity = fireT !== null && t >= fireT && d < 0.15 ? 1 - d / 0.15 : 0; };
  return g;
}
// trench line along x with sandbags + barbed wire in front (+z)
export function trench(len = 40, seed = 1) {
  const g = G(); const r = rng(seed);
  g.add(box(len, 0.3, 2.2, '#4a3a2a', {y: -0.1, thick: 0.0, edges: false}));
  for (let x = -len / 2; x < len / 2; x += 0.7) { g.add(box(0.65, 0.35, 0.5, '#a89a72', {x: x + r() * 0.1, y: 0.2, z: 1.3, thick: 0.01, edges: false})); if (r() > 0.4) g.add(box(0.65, 0.35, 0.5, '#9a8c66', {x: x + 0.3, y: 0.52, z: 1.3, thick: 0.01, edges: false})); }
  for (let x = -len / 2; x < len / 2; x += 2.2) { g.add(cyl(0.04, 0.04, 1.1, '#5a4a3a', {x, y: 0.55, z: 4, seg: 5, thick: 0.004})); const w = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.015, 4, 16), new THREE.MeshBasicMaterial({color: '#3a3a3a'})); w.position.set(x + 1.1, 0.6, 4); w.rotation.y = Math.PI / 2; g.add(w); }
  return g;
}
export function explosion() {
  const g = G();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), glowMat('#ffb050', 0)); g.add(ball);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 8), glowMat('#fff2b0', 0)); g.add(core);
  const smoke = Array.from({length: 7}, () => { const s = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshLambertMaterial({color: '#5a524c', transparent: true, opacity: 0})); g.add(s); return s; });
  const dirt = Array.from({length: 10}, () => { const d = box(0.3, 0.3, 0.3, '#5a4632', {thick: 0.0, edges: false}); g.add(d); return d; });
  const r = rng(7);
  const dirs = dirt.map(() => [r() - 0.5, 0.7 + r(), r() - 0.5]);
  g.userData.update = (t, t0, s = 1) => {
    const d = t0 === null || t < t0 ? -1 : t - t0;
    const on = d >= 0 && d < 3;
    ball.material.opacity = on && d < 0.6 ? 0.9 * (1 - d / 0.6) : 0; ball.scale.setScalar((0.5 + Math.min(1, d * 3) * 2.5) * s); ball.position.y = 1.5 * s;
    core.material.opacity = on && d < 0.3 ? 1 - d / 0.3 : 0; core.scale.setScalar(s * (1 + d * 3)); core.position.y = 1.2 * s;
    smoke.forEach((m, i) => { m.material.opacity = on ? Math.max(0, 0.7 - d * 0.22) : 0; m.position.set(Math.sin(i * 2.1) * d * 1.2 * s, (1.5 + d * (2 + i * 0.4)) * s, Math.cos(i * 2.1) * d * 1.2 * s); m.scale.setScalar(s * (0.8 + d * 0.9)); });
    dirt.forEach((m, i) => { const [x, y, z] = dirs[i]; m.visible = on && d < 1.6; m.position.set(x * d * 9 * s, Math.max(0, (y * d * 9 - 9.8 * d * d) * s), z * d * 9 * s); });
  };
  return g;
}
// volley of arrows flying from x0 to x1 along +x
export function arrowVolley(n = 40, seed = 1) {
  const g = G(); const r = rng(seed); const list = [];
  const mat = new THREE.MeshBasicMaterial({color: '#2b1d17'});
  for (let i = 0; i < n; i++) { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.0, 4), mat); a.rotation.z = -Math.PI / 2; const w = G(); w.add(a); g.add(w); list.push({w, dz: (r() - 0.5) * 14, dx: (r() - 0.5) * 3, dl: r() * 0.4}); }
  g.userData.update = (t, t0, dist = 26, h = 10) => { list.forEach((o) => { const q = t0 === null ? -1 : (t - t0 - o.dl) / 1.6; o.w.visible = q > 0 && q < 1; if (!o.w.visible) return; o.w.position.set(o.dx + q * dist, 2 + Math.sin(q * Math.PI) * h, o.dz); o.w.rotation.z = Math.atan2(Math.cos(q * Math.PI) * h * Math.PI, dist); }); };
  return g;
}

// ---------------------------------------------------------------- fortifications
export function castle({w = 30, d = 22, h = 6, color = '#b8ab92', roof = '#7a3a2f', seed = 1, star = false} = {}) {
  const g = G();
  const wall = (len, x, z, ry) => { const s = G(); s.add(box(len, h, 1.6, color, {y: h / 2, thick: 0.04})); for (let i = -len / 2 + 0.6; i < len / 2; i += 1.4) s.add(box(0.8, 0.8, 1.7, color, {x: i, y: h + 0.4, thick: 0.02})); s.position.set(x, 0, z); s.rotation.y = ry; return s; };
  if (star) {
    g.add(box(w, h * 0.5, d, '#8a7a5a', {y: h * 0.25, thick: 0.04}));
    for (const [x, z] of [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]]) { const b = box(5, h * 0.55, 5, '#8a7a5a', {x, y: h * 0.27, z, ry: Math.PI / 4, thick: 0.04}); g.add(b); }
    g.add(box(w - 4, 0.2, d - 4, '#7a8a5a', {y: h * 0.5 + 0.1, thick: 0.0, edges: false}));
    g.add(box(6, 3, 4, '#e9e2cf', {y: h * 0.5 + 1.5, thick: 0.03}));
  } else {
    g.add(wall(w, 0, d / 2, 0), wall(w, 0, -d / 2, 0), wall(d, -w / 2, 0, Math.PI / 2), wall(d, w / 2, 0, Math.PI / 2));
    for (const [x, z] of [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]]) { g.add(cyl(2.2, 2.4, h * 1.6, color, {x, y: h * 0.8, z, seg: 14})); g.add(at(cone(2.8, 3.5, roof, 14), x, h * 1.6 + 1.75, z)); }
    g.add(box(8, h * 2.2, 7, color, {y: h * 1.1, z: -2, thick: 0.04})); g.add(at(cone(5.5, 4, roof, 4), 0, h * 2.2 + 2, -2));
    g.add(box(3, 3.4, 0.3, '#4a3020', {y: 1.7, z: d / 2 + 0.85, thick: 0.02}));
  }
  return g;
}

// ---------------------------------------------------------------- ancient monuments
export function pyramid(s = 1, built = 1, color = '#d9b77a') {
  const g = G(); const m = mesh(new THREE.ConeGeometry(14 * s, 14 * s * built, 4, 1), color, 0.05, true); m.rotation.y = Math.PI / 4; m.position.y = 7 * s * built; g.add(m);
  if (built < 1) { const top = box(28 * s * (1 - built) * 0.7 + 1, 0.4, 28 * s * (1 - built) * 0.7 + 1, color, {y: 14 * s * built, thick: 0.02}); g.add(top); }
  return g;
}
export function borobudur(state = 'utuh') {
  const g = G(); const c = '#8a8478', c2 = '#7a746a';
  for (let i = 0; i < 6; i++) { const w = 40 - i * 5.2; g.add(box(w, 1.6, w, i % 2 ? c : c2, {y: 0.8 + i * 1.6, thick: 0.04})); for (const [x, z] of [[0, w / 2], [0, -w / 2], [w / 2, 0], [-w / 2, 0]]) { if (i < 5) g.add(box(x ? 0.6 : 4, 1.0, x ? 4 : 0.6, '#6f695f', {x, y: 1.6 + i * 1.6 + 0.5, z, thick: 0.01})); } }
  const top = 6 * 1.6; const stupa = (r, y, x, z) => { const s = G(); s.add(at(sph(r, '#8f897d', 1, 0.75, 1, 0.025), 0, r * 0.5, 0)); s.add(at(cone(r * 0.25, r * 1.2, '#8f897d', 8), 0, r * 1.4, 0)); s.position.set(x, y, z); return s; };
  for (let ring = 0; ring < 3; ring++) { const R = 8 - ring * 2.4, n = [16, 12, 8][ring]; g.add(at(cyl(R + 1.2, R + 1.4, 1.2, c, {seg: 24}), 0, top + 0.6 + ring * 1.2, 0)); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; g.add(stupa(0.75, top + 1.2 + ring * 1.2, Math.cos(a) * R, Math.sin(a) * R)); } }
  g.add(stupa(2.4, top + 4.8, 0, 0));
  if (state === 'reruntuhan') g.traverse((o) => { if (o.isMesh && o.material && o.material.color) { o.material = toon('#6f7a5a'); } });
  return g;
}
export function hinduTemple() {
  const g = G(); const c = '#8a8070';
  const shrine = (s, x, z) => { const t = G(); t.add(box(4 * s, 1 * s, 4 * s, c, {y: 0.5 * s, thick: 0.03})); for (let i = 0; i < 6; i++) t.add(box((3.4 - i * 0.5) * s, 1.3 * s, (3.4 - i * 0.5) * s, i % 2 ? c : '#7a7062', {y: (1.6 + i * 1.3) * s, thick: 0.02})); t.add(at(cone(0.5 * s, 2 * s, c, 8), 0, 10.4 * s, 0)); t.position.set(x, 0, z); return t; };
  g.add(box(36, 1.2, 26, '#7a7062', {y: 0.6, thick: 0.03}));
  g.add(shrine(2.2, 0, 0)); for (const [x, z] of [[-10, 0], [10, 0], [-6, 8], [6, 8], [0, -8]]) g.add(shrine(1.1, x, z));
  return g;
}
export function greekTemple(state = 'utuh') {
  const g = G(); const c = '#e9e2cf'; const ruin = state === 'reruntuhan';
  for (let i = 0; i < 3; i++) g.add(box(26 - i, 0.5, 14 - i, '#d9d0b8', {y: 0.25 + i * 0.5, thick: 0.03}));
  const r = rng(5); const cols = [];
  for (const z of [-6, 6]) for (let i = 0; i < 9; i++) { const h = ruin && r() > 0.5 ? 2 + r() * 4 : 7; const cl = cyl(0.55, 0.62, h, c, {x: -11 + i * 2.75, y: 1.5 + h / 2, z, seg: 14}); g.add(cl); cols.push(cl); }
  for (const x of [-11, 11]) for (let i = 1; i < 4; i++) { const h = ruin && r() > 0.5 ? 3 : 7; const cl = cyl(0.55, 0.62, h, c, {x, y: 1.5 + h / 2, z: -6 + i * 3, seg: 14}); g.add(cl); cols.push(cl); }
  const roof = G(); roof.add(box(25, 1.0, 14, c, {y: 9, thick: 0.04})); const ped = mesh(new THREE.CylinderGeometry(7.4, 7.4, 25, 3, 1), '#e2dac4', 0.04, true); ped.rotation.set(0, 0, Math.PI / 2); ped.scale.set(1, 1, 0.35); ped.position.y = 10.3; ped.rotation.x = Math.PI / 2 * 0; roof.add(ped);
  if (!ruin) g.add(roof); else { for (let i = 0; i < 8; i++) { const b = box(2 + r() * 2, 0.8, 1, c, {x: -12 + r() * 24, y: 0.4, z: 8 + r() * 4, ry: r() * 3, thick: 0.02}); g.add(b); } }
  g.userData.cols = cols; g.userData.roof = roof;
  return g;
}
export function stonehenge() {
  const g = G(); const c = '#8d8a80'; const r = rng(9);
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; const s = box(1.6, 5, 1, c, {x: Math.cos(a) * 12, y: 2.5, z: Math.sin(a) * 12, ry: -a, thick: 0.03}); s.rotation.z = (r() - 0.5) * 0.08; g.add(s); if (i % 2 === 0) { const l = box(4.4, 0.9, 1.0, c, {x: Math.cos(a + 0.2) * 12, y: 5.4, z: Math.sin(a + 0.2) * 12, ry: -a - Math.PI / 2 + Math.PI / 2, thick: 0.02}); l.rotation.y = -(a + 0.2) + Math.PI / 2; g.add(l); } }
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 1.6 + 0.8; g.add(box(2, 7, 1.2, c, {x: Math.cos(a) * 5.5, y: 3.5, z: Math.sin(a) * 5.5, ry: -a, thick: 0.03})); g.add(box(4.6, 1.1, 1.2, c, {x: Math.cos(a) * 5.5, y: 7.5, z: Math.sin(a) * 5.5, ry: -a + Math.PI / 2, thick: 0.02})); }
  return g;
}
export function colosseum() {
  const g = G(); const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const x = cv.getContext('2d');
  x.fillStyle = '#d9c09a'; x.fillRect(0, 0, 1024, 256);
  for (let row = 0; row < 3; row++) { x.fillStyle = '#c9ad84'; x.fillRect(0, row * 80 + 74, 1024, 6); for (let i = 0; i < 16; i++) { x.fillStyle = '#4a3a2e'; const ax = i * 64 + 14, ay = row * 80 + 18; x.beginPath(); x.moveTo(ax, ay + 56); x.lineTo(ax, ay + 16); x.arc(ax + 18, ay + 16, 18, Math.PI, 0); x.lineTo(ax + 36, ay + 56); x.fill(); } }
  x.fillStyle = '#c9ad84'; x.fillRect(0, 240, 1024, 16);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping; tex.repeat.set(4, 1);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(18, 18, 14, 64, 1, true), new THREE.MeshToonMaterial({map: tex, side: THREE.DoubleSide})); wall.scale.x = 1.3; wall.position.y = 7; ink(wall, 0.03, false); g.add(wall);
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(17, 9, 10, 48, 1, true), toon('#b89a72', null, {side: THREE.DoubleSide})); inner.scale.x = 1.3; inner.position.y = 6; g.add(inner);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 32), toon('#e2cfa0')); floor.rotation.x = -Math.PI / 2; floor.scale.x = 1.3; floor.position.y = 1.05; g.add(floor);
  return g;
}
export function mudHouse(seed = 1, roman = false) {
  const g = G(); const r = rng(seed); const w = 3 + r() * 2, d = 3 + r() * 2, h = 2.4 + r();
  g.add(box(w, h, d, roman ? ['#e6d3b0', '#d9b98f', '#efe2c6'][Math.floor(r() * 3)] : '#b8946a', {y: h / 2, thick: 0.03}));
  if (roman) { const rf = mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.75, 1.4, 4), '#b5533a', 0.03, true); rf.rotation.y = Math.PI / 4; rf.scale.z = d / w; rf.position.y = h + 0.7; g.add(rf); }
  else g.add(box(w + 0.3, 0.25, d + 0.3, '#9a7a52', {y: h + 0.12, thick: 0.02}));
  g.add(box(0.8, 1.6, 0.1, '#4a3020', {y: 0.8, z: d / 2 + 0.05, thick: 0.01}));
  return g;
}
export function scaffold(w = 8, h = 8) {
  const g = G(); for (let x = -w / 2; x <= w / 2; x += 2) for (const z of [0, 1.5]) g.add(cyl(0.07, 0.07, h, '#9a7a4a', {x, y: h / 2, z, seg: 5, thick: 0.004}));
  for (let y = 2; y < h; y += 2) { g.add(box(w, 0.08, 0.08, '#9a7a4a', {y, thick: 0.004})); g.add(box(w, 0.08, 1.5, '#b08a52', {y: y + 0.05, z: 0.75, thick: 0.004, edges: false})); }
  return g;
}

// ---------------------------------------------------------------- tornado funnel (rotating cone of dust)
export function tornado(h = 40) {
  const g = G(); const parts = [];
  for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(1.2 + i * 1.1, 0.8 + i * 1.0, h / 12, 16, 1, true), new THREE.MeshLambertMaterial({color: i % 2 ? '#6f6a64' : '#7f7a72', transparent: true, opacity: 0.75, side: THREE.DoubleSide})); m.position.y = i * h / 12 + h / 24; g.add(m); parts.push(m); }
  const debris = Array.from({length: 30}, () => { const d = box(0.4, 0.15, 0.3, '#5a4a3a', {thick: 0.0, edges: false}); g.add(d); return d; });
  g.userData.update = (t) => { parts.forEach((p, i) => { p.rotation.y = t * (3 + i * 0.2); p.position.x = Math.sin(t * 1.5 + i * 0.5) * i * 0.18; }); debris.forEach((d, i) => { const a = t * 3 + i * 1.7, rr = 3 + (i % 5) * 1.5, y = ((t * 4 + i * 1.3) % 18); d.position.set(Math.cos(a) * rr, y, Math.sin(a) * rr); d.rotation.set(t * 5 + i, t * 3, 0); }); };
  return g;
}
