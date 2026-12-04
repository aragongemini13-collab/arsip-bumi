// Battlefield across eras: two armies facing each other along x; cannons/tanks/trenches by era; fort or sea backdrop
import * as THREE from 'three';
import {toon, ground, rng, box} from '../kit.js';
import {sailShip} from '../vessels.js';
import {army, cannon, tank, trench, explosion, arrowVolley, castle, rock, conifer} from '../ancient.js';
import * as P from '../props.js';
import {nightSky, clouds, weatherFx, skyLight, fire, waterPlane} from './common.js';

const COLORS = {kuno: ['#b3392f', '#2f5d9e'], abad_tengah: ['#8d949b', '#7a5a3a'], mesiu: ['#2f4a8a', '#b3392f'], perang_dunia: ['#6b6f3f', '#5a6a7a'], nusantara: ['#4a3b2e', '#e9e2cf']};
const BANNERS = {kuno: ['#c43d32', '#2f5d9e'], abad_tengah: ['#c43d32', '#e0b04a'], mesiu: ['#e9e2cf', '#c43d32'], perang_dunia: ['#c43d32', '#2f5d9e'], nusantara: ['#c43d32', '#f07a2b']};

export function build(ctx) {
  const {ox, params, G, since, ease} = ctx;
  const era = params.era, latar = params.latar, night = params.time === 'malam';
  const ww1 = era === 'perang_dunia';
  G.add(ground(400, 320, ww1 ? '#6a5a42' : params.weather === 'salju' ? '#e6ecf2' : era === 'kuno' ? '#a89a6a' : '#6f8a4a', {x: ox, z: -60, seed: 2401, repeat: 16}));
  const r = rng(2402);
  // backdrop
  if (latar === 'pantai') { const sea = waterPlane(400, 160, '#3f7fa8', 0.95); sea.position.set(ox, 0.02, -110); G.add(sea); for (let i = 0; i < 4; i++) { const s = sailShip(); s.scale.setScalar(1.6); s.position.set(ox - 50 + i * 34, 0, -70 - (i % 2) * 20); s.rotation.y = Math.PI / 2; G.add(s); } }
  else if (latar === 'benteng') { const c = castle({star: era === 'mesiu' || era === 'nusantara', color: era === 'nusantara' ? '#c9a07a' : '#b8ab92'}); c.position.set(ox + 22, 0, -52); c.rotation.y = 0; G.add(c); }
  for (let i = 0; i < 26; i++) { const t = ww1 ? P.tree(0.8 + r() * 0.5, i) : conifer(6 + r() * 6, i); t.position.set(ox + (r() - 0.5) * 220, 0, -60 - r() * 60); if (ww1) t.scale.y = 0.4 + r() * 0.3; if (latar !== 'pantai' || r() > 0.7) G.add(t); }
  for (let i = 0; i < 12; i++) { const k = rock(0.5 + r() * 0.9, i); k.position.set(ox + (r() - 0.5) * 60, 0.15, 8 - r() * 30); G.add(k); }
  const craters = []; if (ww1) for (let i = 0; i < 14; i++) { const c = new THREE.Mesh(new THREE.CircleGeometry(1.2 + r() * 1.5, 14), new THREE.MeshBasicMaterial({color: '#3f3226'})); c.rotation.x = -Math.PI / 2; c.position.set(ox + (r() - 0.5) * 40, 0.02, -2 - r() * 30); G.add(c); craters.push(c); }
  // armies
  const [ca, cb] = COLORS[era] || COLORS.kuno; const [ba, bb] = BANNERS[era] || BANNERS.kuno;
  const eraA = era, eraB = era === 'nusantara' ? 'mesiu' : era;
  const A = army(eraA, {rows: 4, cols: 11, color: ca, banner: ba, seed: 3}); A.position.set(ox - 16, 0, -14); G.add(A);
  const B = army(eraB, {rows: 4, cols: 11, color: era === 'nusantara' ? '#2f4a8a' : cb, banner: bb, seed: 5}); B.position.set(ox + 16, 0, -14); B.rotation.y = Math.PI; G.add(B);
  // war machines
  const guns = [];
  if (era === 'mesiu' || era === 'nusantara') for (const [x, ry] of [[-11, 0], [-11, 0], [11, Math.PI], [11, Math.PI]]) { const c = cannon(); c.position.set(ox + x, 0, -6 - guns.length * 5); c.rotation.y = ry; G.add(c); guns.push(c); }
  if (ww1) { const tr = trench(46, 2403); tr.position.set(ox - 12, 0, -14); tr.rotation.y = Math.PI / 2; G.add(tr); for (let i = 0; i < 2; i++) { const tk = tank(); tk.position.set(ox + 14 + i * 3, 0, -6 - i * 12); tk.rotation.y = Math.PI; G.add(tk); guns.push(tk); } }
  if (era === 'abad_tengah' || era === 'kuno') { for (let i = 0; i < 2; i++) { const cat = new THREE.Group(); cat.add(box(3, 0.6, 2, '#6b4a32', {y: 0.6, thick: 0.02})); const arm = box(0.3, 5, 0.3, '#7a5a3a', {y: 3, thick: 0.01}); arm.rotation.z = -0.6; cat.add(arm); cat.position.set(ox - 26, 0, -4 - i * 18); G.add(cat); } }
  const volleyA = arrowVolley(50, 1); volleyA.position.set(ox - 18, 0, -14); G.add(volleyA);
  const volleyB = arrowVolley(50, 2); volleyB.position.set(ox + 18, 0, -14); volleyB.rotation.y = Math.PI; G.add(volleyB);
  const booms = [[-6, -8], [4, -18], [-2, -26], [9, -6], [-12, -20]].map(([x, z]) => { const e = explosion(); e.position.set(ox + x, 0, z); G.add(e); return e; });
  const fires = []; for (let i = 0; i < 8; i++) { const f = fire(1 + r()); f.position.set(ox + (r() - 0.5) * 50, 0, -4 - r() * 34); f.visible = false; G.add(f); fires.push(f); }
  clouds(G, ox, 6, 2404, {y: 40, z: -170, spread: 110, size: 9, color: night ? '#3d4c6e' : ww1 ? '#8a8680' : undefined});
  const ns = nightSky(G, ox, 2405); ns.set(night);
  const smoke = weatherFx(G, ox, -14, 'asap', {w: 70, d: 40, h: 16}); smoke.set(false);
  const wx = ['hujan', 'salju'].includes(params.weather) ? weatherFx(G, ox, -10, params.weather, {w: 70, d: 50, h: 24}) : null;
  const update = (t) => {
    const ts = since('serbu', t), tt = since('tembakan', t), tl = since('ledakan', t), tp = since('panah', t), ta = since('api', t);
    const adv = ts === null ? 0 : Math.min(9, (t - ts) * 3.2);
    A.userData.update(t, {charge: ts !== null ? 1 : 0, fallen: tl !== null ? 0.15 : 0}); A.position.x = ox - 16 + adv;
    B.userData.update(t, {charge: ts !== null ? 1 : 0, fallen: tl !== null ? 0.25 : 0}); B.position.x = ox + 16 - adv * 0.8;
    guns.forEach((g, i) => g.userData.update(t, tt !== null ? tt + i * 0.35 : null));
    volleyA.userData.update(t, tp); volleyB.userData.update(t, tp !== null ? tp + 0.8 : null);
    booms.forEach((b, i) => b.userData.update(t, tl !== null ? tl + i * 0.45 : null, 1.2));
    const fOn = ta !== null || (tl !== null && t - tl > 1); fires.forEach((f) => { f.visible = fOn; if (fOn) f.userData.update(t); });
    smoke.set(tt !== null || tl !== null || ww1); if (smoke.obj.visible) smoke.update(t);
    if (wx) wx.update(t);
  };
  const focus = {
    luas: {p: [ox + 2, 10, 24], l: [ox + 4, 3, -22]},
    pasukan: {p: [ox - 6, 3, -2], l: [ox - 16, 2, -14]},
    musuh: {p: [ox + 6, 3, -2], l: [ox + 16, 2, -14]},
    garis_depan: {p: [ox + 1, 2.2, 4], l: [ox, 2, -14]},
    benteng: {p: [ox + 10, 8, 4], l: [ox + 22, 6, -52]},
    meriam: guns.length ? {p: [guns[0].position.x - 4, 2.4, guns[0].position.z + 7], l: [guns[0].position.x + 2, 1.2, guns[0].position.z]} : {p: [ox - 6, 3, -2], l: [ox - 16, 2, -14]},
  };
  return {focus, update, light: () => (night ? {preset: 'malam', pt: {c: '#ff9a4a', i: 18, pos: [ox, 6, -14], d: 80}} : ww1 && params.weather === 'cerah' ? 'mendung' : skyLight(params.time, params.weather)),
    spots: {default: {x: ox - 4, z: -2, y: 0.02, w: 4.5, run: [1, 0, 0]}, pasukan: {x: ox - 9, z: -5, y: 0.02, w: 4.5, run: [1, 0, 0]}, musuh: {x: ox + 9, z: -5, y: 0.02, w: 4.5, run: [-1, 0, 0]}, garis_depan: {x: ox, z: -3, y: 0.02, w: 5, run: [1, 0, 0]}}};
}
