// Ancient monuments: piramida, candi (Borobudur), candi_hindu, kuil (Greek), stonehenge, colosseum, kota_kuno (Pompeii-like town)
// states: utuh / reruntuhan / dibangun. optional volcano backdrop (gunung: ya) with eruption + ash fall
import * as THREE from 'three';
import {toon, ground, rng, box} from '../kit.js';
import {volcano, ashColumn, palm} from '../helpers.js';
import {pyramid, borobudur, hinduTemple, greekTemple, stonehenge, colosseum, mudHouse, scaffold, rock, conifer} from '../ancient.js';
import * as P from '../props.js';
import {nightSky, clouds, weatherFx, skyLight, fire} from './common.js';

const GROUND = {piramida: '#d9b77a', candi: '#6f9a52', candi_hindu: '#7a9a55', kuil: '#b8a878', stonehenge: '#7fa05a', colosseum: '#c9b08a', kota_kuno: '#b8a07a'};

export function build(ctx) {
  const {ox, params, G, since, ease} = ctx;
  const b = params.bangunan, state = params.state, night = params.time === 'malam';
  const ruin = state === 'reruntuhan', build_ = state === 'dibangun';
  G.add(ground(400, 320, GROUND[b] || '#a89a6a', {x: ox, z: -60, seed: 2501, repeat: 16}));
  const r = rng(2502); let mon; let topY = 10; let objDist = 40;
  if (b === 'piramida') { mon = new THREE.Group(); mon.add(pyramid(1.3, build_ ? 0.55 : 1)); const p2 = pyramid(1.0); p2.position.set(-34, 0, -26); mon.add(p2); const p3 = pyramid(0.6); p3.position.set(-56, 0, -40); mon.add(p3); topY = build_ ? 10 : 18; objDist = 48; if (build_) { const ramp = box(6, 0.6, 30, '#c9a46a', {x: 20, y: 5, z: 6, thick: 0.02}); ramp.rotation.x = -0.32; ramp.rotation.y = -0.6; mon.add(ramp); } }
  else if (b === 'candi') { mon = borobudur(state); topY = 14; objDist = 46; }
  else if (b === 'candi_hindu') { mon = hinduTemple(); topY = 18; objDist = 44; }
  else if (b === 'kuil') { mon = greekTemple(state); topY = 9; objDist = 30; }
  else if (b === 'stonehenge') { mon = stonehenge(); topY = 6; objDist = 28; }
  else if (b === 'colosseum') { mon = colosseum(); topY = 13; objDist = 50; }
  else { mon = new THREE.Group(); for (let i = 0; i < 26; i++) { const h = mudHouse(i, true); h.position.set((i % 7) * 7 - 21 + (r() - 0.5), 0, -Math.floor(i / 7) * 8 + (r() - 0.5)); h.rotation.y = (r() - 0.5) * 0.1; mon.add(h); } const forum = greekTemple('utuh'); forum.scale.setScalar(0.5); forum.position.set(0, 0, -36); mon.add(forum); topY = 4; objDist = 26; }
  mon.position.set(ox, 0, -30); G.add(mon);
  if (b === 'candi' || b === 'candi_hindu') for (let i = 0; i < 30; i++) { const t = r() < 0.5 ? palm(6 + r() * 3, i) : P.tree(1.4 + r(), i); t.position.set(ox + (r() - 0.5) * 160, 0, -70 - r() * 60); G.add(t); }
  if (b === 'stonehenge' || b === 'kuil') for (let i = 0; i < 14; i++) { const t = conifer(6 + r() * 5, i); t.position.set(ox + (r() - 0.5) * 180, 0, -80 - r() * 60); G.add(t); }
  if (ruin) for (let i = 0; i < 18; i++) { const k = rock(0.6 + r() * 1.4, i, '#8a8478'); k.position.set(ox + (r() - 0.5) * 40, 0.3, -12 - r() * 30); G.add(k); }
  if (build_) { const sc = scaffold(10, b === 'piramida' ? 10 : 12); sc.position.set(ox + 14, 0, -16); G.add(sc); for (let i = 0; i < 10; i++) G.add(box(1.6, 1, 1.2, '#c9a46a', {x: ox - 8 + (r() - 0.5) * 20, y: 0.5, z: -6 - r() * 8, ry: r(), thick: 0.02})); }
  // optional volcano backdrop (Pompeii / Merapi)
  const hasVol = params.gunung === 'ya'; let plume = null, ash = null;
  if (hasVol) { const v = volcano(50, 44, 25, '#6a7a52'); v.position.set(ox + 26, 0, -150); G.add(v); plume = ashColumn(120, 46, 26, '#6b6460', 1.8); plume.position.set(ox + 26, v.userData.top, -150); G.add(plume); }
  ash = weatherFx(G, ox, -20, 'abu', {w: 80, d: 60, h: 28}); ash.set(false);
  // falling blocks for 'runtuh'
  const falls = Array.from({length: 8}, (_, i) => { const bl = box(1.4 + r(), 0.9, 1.2, b === 'kuil' ? '#e9e2cf' : '#8d877b', {thick: 0.02}); bl.userData.from = new THREE.Vector3(ox + (r() - 0.5) * 16, topY * (0.5 + r() * 0.5), -30 + 8 + r() * 4); bl.userData.to = new THREE.Vector3(bl.userData.from.x + (r() - 0.5) * 6, 0.45, -14 - r() * 6); bl.visible = false; G.add(bl); return bl; });
  const cols = (mon.userData && mon.userData.cols) || [];
  const fires = []; for (let i = 0; i < 6; i++) { const f = fire(1 + r()); f.position.set(ox + (r() - 0.5) * 30, 0, -14 - r() * 20); f.visible = false; G.add(f); fires.push(f); }
  clouds(G, ox, 6, 2503, {y: 46, z: -180, spread: 120, size: 9, color: night ? '#3d4c6e' : undefined});
  const ns = nightSky(G, ox, 2504); ns.set(night);
  const update = (t) => {
    const tr = since('runtuh', t), ta = since('abu_turun', t), tv = since('letusan', t), tf = since('api', t);
    falls.forEach((bl, i) => { const q = tr === null ? -1 : (t - tr - i * 0.15) / 1.1; bl.visible = q > 0; if (q > 0) { const k = Math.min(1, q); bl.position.lerpVectors(bl.userData.from, bl.userData.to, k); bl.position.y = bl.userData.from.y * (1 - k * k) + 0.45 * k; bl.rotation.set(k * 2 + i, k * 1.3, k); } });
    if (tr !== null) cols.forEach((c, i) => { if (i % 3 === 0) { const k = ease(t, tr + i * 0.05, tr + 1.6 + i * 0.05); c.rotation.z = k * 1.45 * (i % 2 ? 1 : -1); } });
    if (plume) plume.userData.set(tv !== null ? Math.min(1, ease(t, tv, tv + 5)) : ta !== null ? 0.9 : 0.1, t);
    const ashOn = ta !== null || (tv !== null && t - tv > 2.5); ash.set(ashOn); if (ashOn) ash.update(t);
    const fOn = tf !== null; fires.forEach((f) => { f.visible = fOn; if (fOn) f.userData.update(t); });
  };
  const focus = {
    luas: {p: [ox + objDist * 0.45, topY * 0.8 + 4, objDist], l: [ox, topY * 0.45, -30]},
    objek: {p: [ox + objDist * 0.25, topY * 0.45 + 2, -30 + objDist * 0.85], l: [ox, topY * 0.5, -30]},
    puncak: {p: [ox + 12, topY + 6, -14], l: [ox, topY, -30]},
    warga: {p: [ox + 3, 2.2, 4], l: [ox - 1, 1.8, -6]},
    gunung: {p: [ox - 6, 5, 16], l: [ox + 22, 40, -150]},
  };
  const light = () => { if (ta0 !== null) return {preset: 'kiamat', pt: {c: '#ff8a4a', i: 12, pos: [ox, 10, -30], d: 120}}; return night ? 'malam' : skyLight(params.time); };
  const ta0 = ctx.first('abu_turun');
  return {focus, update, light, spots: {default: {x: ox, z: -3, y: 0.02, w: 4.5, run: [0.5, 0, 1]}, warga: {x: ox - 1, z: -3.5, y: 0.02, w: 4.5, run: [0.5, 0, 1]}}};
}
