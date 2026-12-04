// Prehistoric landscape: dinosaurs by era, lake, volcano; asteroid streak + impact + aftermath
import * as THREE from 'three';
import {toon, ground, rng} from '../kit.js';
import {volcano, ashColumn, glowMat} from '../helpers.js';
import {dino, fern, cycad, conifer, rock, explosion} from '../ancient.js';
import {nightSky, clouds, weatherFx, skyLight, waterPlane, fire} from './common.js';

export function build(ctx) {
  const {ox, params, G, since, ease} = ctx;
  const era = params.era, after = params.state === 'setelah', night = params.time === 'malam';
  G.add(ground(400, 320, after ? '#4a3a2e' : era === 'trias' ? '#9a8a5a' : '#6a8a45', {x: ox, z: -80, seed: 2101, repeat: 16}));
  const lake = waterPlane(70, 40, after ? '#4a4a48' : '#4f8fa8', 0.9); lake.position.set(ox + 34, 0.03, -46); G.add(lake);
  const vol = volcano(34, 30, 21, after ? '#3a302a' : '#5a6a45'); vol.position.set(ox - 50, 0, -170); G.add(vol);
  const plume = ashColumn(70, 40, 22, '#6b6460', 1.1); plume.position.set(ox - 50, vol.userData.top, -170); G.add(plume);
  const r = rng(2102);
  for (let i = 0; i < 46; i++) { const x = (r() - 0.5) * 160, z = -14 - r() * 110; if (Math.abs(x - 34) < 36 && z < -26 && z > -68) continue; const t = era === 'trias' ? (r() < 0.5 ? conifer(6 + r() * 6, i) : cycad(3 + r() * 2, i)) : (r() < 0.45 ? cycad(3.5 + r() * 3, i) : conifer(8 + r() * 8, i)); t.position.set(ox + x, 0, z); if (after) t.rotation.z = (r() - 0.5) * 0.6; G.add(t); }
  for (let i = 0; i < 70; i++) { const x = (r() - 0.5) * 80, z = -2 - r() * 44; if (z > -10 && x > 2 && x < 14) continue; const f = fern(0.5 + r() * 0.6, i); f.position.set(ox + x, 0, z); G.add(f); }
  for (let i = 0; i < 14; i++) { const k = rock(0.6 + r() * 1.2, i); k.position.set(ox + (r() - 0.5) * 60, 0.2, -6 - r() * 36); G.add(k); }
  clouds(G, ox, 6, 2103, {y: 48, z: -170, spread: 120, size: 9, color: after ? '#4a3a34' : night ? '#3d4c6e' : undefined});
  const ns = nightSky(G, ox, 2104); ns.set(night && !after);

  // cast by era
  const D = []; const add = (kind, x, z, ry = 0, opts = {}) => { const d = dino(kind, {seed: D.length + 3, ...opts}); d.position.set(ox + x, 0, z); d.rotation.y = ry; d.userData.home = d.position.clone(); d.userData.kind = kind; G.add(d); D.push(d); return d; };
  const star = era === 'trias' ? add('raptor', -1, -4, 0, {color: '#8a7a4a'}) : add('trex', -1.5, -5, 0, {color: era === 'jura' ? '#8a6a45' : undefined});
  if (era !== 'trias') { add('sauropod', 30, -40, Math.PI * 0.9); add('sauropod', 44, -52, Math.PI * 1.05, {color: '#6a7a62'}); }
  else { const s1 = add('sauropod', 26, -36, Math.PI); s1.scale.setScalar(0.45); }
  if (era === 'kapur') for (let i = 0; i < 4; i++) add('triceratops', -22 - i * 4.5, -18 - (i % 2) * 5, 0.2);
  if (era === 'jura') for (let i = 0; i < 3; i++) add('stego', -22 - i * 5, -18 - (i % 2) * 5, 0.2);
  const pack = params.kawanan === 'predator' ? 5 : 2; for (let i = 0; i < pack; i++) add('raptor', -8 - i * 2.2, 2 - (i % 2) * 2.5, 0.1, {color: era === 'trias' ? '#9a8a5a' : undefined});
  const pteros = Array.from({length: 5}, (_, i) => { const p = dino('ptero', {seed: 40 + i}); p.scale.setScalar(1.4); G.add(p); return p; });

  // asteroid + impact
  const rockAst = new THREE.Group(); const head = new THREE.Mesh(new THREE.SphereGeometry(3, 14, 10), new THREE.MeshBasicMaterial({color: '#ffe0a0', fog: false})); rockAst.add(head);
  rockAst.add(new THREE.Mesh(new THREE.SphereGeometry(7, 14, 10), glowMat('#ff9a3a', 0.35)));
  for (let i = 0; i < 8; i++) { const tl = new THREE.Mesh(new THREE.ConeGeometry(4.5 - i * 0.4, 70, 10, 1, true), glowMat(['#ffb45a', '#ff6a2e'][i % 2], 0.28 - i * 0.025)); tl.rotation.z = Math.PI / 2; tl.position.x = 36 + i; rockAst.add(tl); }
  rockAst.rotation.z = 0.55; rockAst.visible = false; G.add(rockAst);
  const IMP = new THREE.Vector3(ox + 70, 0, -320);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), glowMat('#ffb050', 0)); dome.position.copy(IMP); dome.material.fog = false; G.add(dome);
  const domeCore = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), glowMat('#fff2c0', 0)); domeCore.position.copy(IMP); domeCore.material.fog = false; G.add(domeCore);
  const mush = ashColumn(150, 50, 23, '#5a4a44', 3.2); mush.position.copy(IMP); G.add(mush);
  const ash = weatherFx(G, ox, -10, 'abu', {w: 90, d: 70, h: 30}); ash.set(after);
  const embers = weatherFx(G, ox, -10, 'bara', {w: 80, d: 60, h: 20}); embers.set(after);
  const fires = []; for (let i = 0; i < 12; i++) { const f = fire(1.4 + r() * 1.6); f.position.set(ox + (r() - 0.5) * 90, 0, -12 - r() * 60); f.visible = false; G.add(f); fires.push(f); }
  const boom = explosion(); boom.position.set(ox + 10, 0, -60); G.add(boom);

  const update = (t) => {
    const tr = since('raungan', t), tl = since('lari', t), ta = since('asteroid', t), td = since('dampak', t), tv = since('letusan', t), tf = since('api', t);
    D.forEach((d, i) => {
      const run = tl !== null; const kind = d.userData.kind;
      const walk = after ? 0 : run ? 1.6 : (kind === 'sauropod' || d === star ? 0.35 : 0.5);
      const roar = d === star && tr !== null && t - tr < 2.4 ? Math.sin(Math.min(1, (t - tr) / 0.3) * Math.PI / 2) * (t - tr > 2 ? (2.4 - (t - tr)) / 0.4 : 1) : (d === star && after ? 0.3 : 0);
      d.userData.update(t, {walk, roar});
      const dirX = Math.cos(d.rotation.y), dirZ = -Math.sin(d.rotation.y);
      const dist = (run ? (t - tl) * (kind === 'raptor' ? 7 : kind === 'sauropod' ? 1.5 : 4) : 0) + (after ? 0 : t * (kind === 'sauropod' ? 0.15 : 0.25)) % 1;
      d.position.set(d.userData.home.x + dirX * dist, 0, d.userData.home.z + dirZ * dist);
    });
    pteros.forEach((p, i) => { const a = t * (0.25 + i * 0.03) + i * 1.3, R = 22 + i * 6; p.position.set(ox + 6 + Math.cos(a) * R, 18 + i * 3 + Math.sin(t + i) * 1.2, -40 + Math.sin(a) * R * 0.5); p.rotation.y = -a - Math.PI / 2; p.userData.update(t); p.visible = !after; });
    // volcano
    const vOn = tv !== null; plume.userData.set(vOn ? Math.min(1, ease(t, tv, tv + 5)) : after ? 0.8 : 0.12, t);
    // asteroid streak (2.6 s), then impact at horizon
    const tImp = td !== null ? td : ta !== null ? ta + 2.6 : null;
    if (ta !== null && t >= ta && (tImp === null || t < tImp)) { const k = Math.min(1, (t - ta) / Math.max(0.5, (tImp ?? ta + 2.6) - ta)); rockAst.visible = true; rockAst.position.set(ox - 30 + k * (IMP.x - ox + 30), 230 - k * 230, -240 - k * 80); } else rockAst.visible = false;
    const di = tImp !== null && t >= tImp ? t - tImp : -1;
    dome.material.opacity = di >= 0 ? Math.max(0, 0.9 - di * 0.18) : 0; dome.scale.setScalar(di >= 0 ? 30 + Math.min(di, 3) * 110 : 0.01);
    domeCore.material.opacity = di >= 0 ? Math.max(0, 1 - di * 0.6) : 0; domeCore.scale.setScalar(di >= 0 ? 20 + Math.min(di, 3) * 70 : 0.01);
    mush.userData.set(di >= 0 ? Math.min(1, di / 5) : 0, t);
    const burning = after || (di > 1.5) || tf !== null; fires.forEach((f) => { f.visible = burning; if (burning) f.userData.update(t); });
    ash.set(after || di > 2); if (ash.obj.visible) ash.update(t); embers.set(burning); if (burning) embers.update(t);
    boom.userData.update(t, di > 2.2 ? tImp + 2.2 : null, 2.5);
  };
  const sp = star.position;
  const focus = {
    luas: {p: [ox + 10, 12, 34], l: [ox + 6, 4, -24]},
    dino: {p: [ox + 9, 4.2, 6], l: [ox + 1, 4.3, -5]},
    kawanan: {p: [ox - 10, 4, 6], l: [ox - 26, 2, -20]},
    air: {p: [ox + 14, 8, -6], l: [ox + 34, 7, -46]},
    langit: {p: [ox - 4, 3, 22], l: [ox + 40, 40, -300]},
  };
  const light = () => {
    if (after) return {preset: 'kiamat', pt: {c: '#ff7a3a', i: 25, pos: [ox, 8, -30], d: 120}};
    if (ctx.first('dampak') !== null || ctx.first('asteroid') !== null) return night ? {preset: 'malam', pt: {c: '#ff9a4a', i: 30, pos: [ox + 40, 40, -200], d: 600}} : skyLight(params.time);
    return night ? 'malam' : skyLight(params.time);
  };
  return {focus, update, light, spots: {default: {none: true}}};
}
