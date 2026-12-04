// Cave interior: rock dome, stalactites, fire with flicker light, painted wall (animals / hand stencils), entrance glow
import * as THREE from 'three';
import {toon, rng, box} from '../kit.js';
import {mkCanvas, texOf} from '../helpers.js';
import {rock} from '../ancient.js';
import {fire} from './common.js';

function paintWall(kind, seed = 1) {
  const [c, g] = mkCanvas(1024, 512); const r = rng(seed);
  g.fillStyle = '#9a7a5a'; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${60 + r() * 60},${40 + r() * 40},${30 + r() * 30},${0.08 + r() * 0.12})`; g.beginPath(); g.arc(r() * 1024, r() * 512, 6 + r() * 40, 0, 7); g.fill(); }
  const layers = [];
  const animal = (x, y, s, col, horns = false, trunk = false) => (gg) => { gg.fillStyle = col; gg.strokeStyle = col; gg.lineWidth = 6 * s; gg.beginPath(); gg.ellipse(x, y, 70 * s, 36 * s, 0, 0, 7); gg.fill(); gg.beginPath(); gg.ellipse(x + 78 * s, y - 12 * s, 24 * s, 18 * s, 0, 0, 7); gg.fill();
    for (const lx of [-45, -20, 25, 50]) { gg.beginPath(); gg.moveTo(x + lx * s, y + 25 * s); gg.lineTo(x + lx * s, y + 70 * s); gg.stroke(); }
    if (horns) { gg.beginPath(); gg.arc(x + 88 * s, y - 34 * s, 16 * s, Math.PI, 2 * Math.PI); gg.stroke(); }
    if (trunk) { gg.beginPath(); gg.moveTo(x + 98 * s, y - 6 * s); gg.quadraticCurveTo(x + 112 * s, y + 40 * s, x + 100 * s, y + 66 * s); gg.stroke(); gg.beginPath(); gg.arc(x + 20 * s, y - 40 * s, 30 * s, Math.PI * 1.1, Math.PI * 1.9); gg.fill(); } };
  const hand = (x, y, s) => (gg) => { gg.fillStyle = 'rgba(160,50,30,0.55)'; gg.beginPath(); gg.arc(x, y, 60 * s, 0, 7); gg.fill(); gg.fillStyle = '#9a7a5a'; gg.beginPath(); gg.ellipse(x, y + 10 * s, 22 * s, 28 * s, 0, 0, 7); gg.fill(); for (const [dx, dy, a] of [[-24, -30, -0.4], [-9, -40, -0.1], [7, -42, 0.1], [21, -36, 0.35], [32, 0, 1.1]]) { gg.save(); gg.translate(x + dx * s, y + dy * s); gg.rotate(a); gg.beginPath(); gg.ellipse(0, 0, 7 * s, 20 * s, 0, 0, 7); gg.fill(); gg.restore(); } };
  if (kind !== 'tangan') layers.push(animal(200, 230, 1.1, '#7a2a1a', true), animal(520, 180, 0.9, '#2a1a14', false, true), animal(800, 260, 1.0, '#8a3a1a', true), animal(420, 380, 0.7, '#5a2a1a'));
  if (kind !== 'hewan') layers.push(hand(110, 110, 1), hand(930, 120, 0.9), hand(680, 410, 0.8));
  return {canvas: c, ctx2d: g, layers};
}

export function build(ctx) {
  const {ox, params, G, since, ease} = ctx;
  const r = rng(2301);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(16, 28, 18), toon('#7a6250', null, {side: THREE.BackSide, flatShading: true}));
  const pos = dome.geometry.attributes.position; for (let i = 0; i < pos.count; i++) { const k = 1 + (r() - 0.5) * 0.12; pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k * 0.6, pos.getZ(i) * k); } dome.geometry.computeVertexNormals();
  dome.position.set(ox, 0, -4); G.add(dome);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(16, 28), toon('#4a3a2c')); floor.rotation.x = -Math.PI / 2; floor.position.set(ox, 0.01, -4); G.add(floor);
  for (let i = 0; i < 26; i++) { const a = r() * Math.PI * 2, d = 3 + r() * 10; const s = new THREE.Mesh(new THREE.ConeGeometry(0.2 + r() * 0.35, 1 + r() * 2.5, 6), toon('#6a5644')); s.rotation.x = Math.PI; s.position.set(ox + Math.cos(a) * d, 8.6 - r() * 1.2, -4 + Math.sin(a) * d); G.add(s); }
  for (let i = 0; i < 12; i++) { const k = rock(0.5 + r() * 1.0, i, '#5f4c3c'); const a = r() * Math.PI * 2; k.position.set(ox + Math.cos(a) * (8 + r() * 4), 0.2, -4 + Math.sin(a) * (7 + r() * 3)); G.add(k); }
  // painted wall (back, -z)
  const W = paintWall(params.lukisan, 2302); const tex = texOf(W.canvas);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(18, 9), new THREE.MeshBasicMaterial({map: tex, color: '#e6cdb0'})); wall.position.set(ox, 4.2, -15.2); G.add(wall);
  // entrance glow (right side)
  const night = params.time === 'malam';
  const ent = new THREE.Mesh(new THREE.CircleGeometry(3.6, 20), new THREE.MeshBasicMaterial({color: night ? '#2a3a6a' : '#f6efe0'})); ent.position.set(ox + 13.5, 3, -2); ent.rotation.y = -Math.PI / 2; G.add(ent);
  const fireG = fire(1.0); fireG.position.set(ox + 2.4, 0, -5.5); G.add(fireG);
  const logs = [0, 1, 2].map((i) => { const l = box(1.6, 0.25, 0.25, '#5a3a26', {y: 0.15, ry: i * 1.05, thick: 0.01}); l.position.set(ox + 2.4, 0.15, -5.5); G.add(l); return l; });
  let drawn = -1;
  const base = paintWall(params.lukisan, 2302).canvas;
  const draw = (n) => { if (n === drawn) return; drawn = n; const g = W.ctx2d; g.drawImage(base, 0, 0); for (let i = 0; i < n; i++) W.layers[i](g); tex.needsUpdate = true; };
  const update = (t) => {
    const ta = since('api', t), tl = since('lukisan', t);
    fireG.userData.update(t, ta !== null ? 1.5 : 1.1);
    const total = W.layers.length; const n = tl === null ? total : Math.min(total, Math.floor((t - tl) / 0.6) + 1); draw(n);
  };
  const focus = {
    luas: {p: [ox - 2, 3.2, 8], l: [ox, 3, -10]},
    dinding: {p: [ox + 1.5, 4, -6.5], l: [ox, 4.2, -15]},
    api: {p: [ox + 0.6, 2.3, 3.6], l: [ox + 0.4, 1.5, -4.6]},
    mulut: {p: [ox - 4, 2.6, -2], l: [ox + 13, 3, -2]},
  };
  return {focus, update, light: () => ({preset: 'gua', pt: {c: '#ffae6a', i: 22, pos: [ox + 2.4, 3.0, -4.5], d: 34}}),
    spots: {default: {x: ox - 1.5, z: -3.2, y: 0.02, w: 4}, api: {x: ox - 1.4, z: -4.4, y: 0.02, w: 3.2}, dinding: {x: ox + 0.5, z: -12.6, y: 0.02, w: 4, back: true}, mulut: {x: ox + 8, z: -2, y: 0.02, w: 3, run: [1, 0, 0]}}};
}
