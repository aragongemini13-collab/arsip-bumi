// Ice-age steppe: mammoth herd, snowy conifers, cliff with cave mouth, hide tents + campfire
import * as THREE from 'three';
import {toon, ground, rng, box} from '../kit.js';
import {mammoth, conifer, rock} from '../ancient.js';
import {nightSky, clouds, weatherFx, skyLight, fire} from './common.js';

export function build(ctx) {
  const {ox, params, G, since} = ctx;
  const night = params.time === 'malam', storm = params.weather === 'badai_salju';
  G.add(ground(400, 320, '#e6ecf2', {x: ox, z: -80, seed: 2201, repeat: 14}));
  const r = rng(2202);
  for (let i = 0; i < 40; i++) { const g = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.6, 4), toon('#b8a878')); g.position.set(ox + (r() - 0.5) * 80, 0.3, 10 - r() * 50); G.add(g); }
  for (let i = 0; i < 34; i++) { const t = conifer(7 + r() * 8, i, true); const x = (r() - 0.5) * 200, z = -50 - r() * 100; t.position.set(ox + x, 0, z); G.add(t); }
  // cliff with cave mouth (left)
  for (const [x, y, z, s] of [[-34, 6, -26, 14], [-44, 9, -34, 16], [-26, 4, -30, 10], [-38, 15, -38, 12]]) { const cl = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 1), toon('#8a8478', null, {flatShading: true})); cl.position.set(ox + x, y, z); cl.scale.y = 1.1; G.add(cl); const cap = new THREE.Mesh(new THREE.DodecahedronGeometry(s * 0.7, 1), toon('#eef2f6', null, {flatShading: true})); cap.position.set(ox + x, y + s * 0.65, z); cap.scale.y = 0.35; G.add(cap); }
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(3.4, 20, 0, Math.PI), new THREE.MeshBasicMaterial({color: '#1a1210'})); mouth.position.set(ox - 22, 0.02, -15.5); mouth.rotation.y = 0.5; G.add(mouth);
  for (let i = 0; i < 10; i++) { const k = rock(0.8 + r() * 1.5, i, '#8d8a80'); k.position.set(ox - 18 + (r() - 0.5) * 14, 0.3, -10 + (r() - 0.5) * 6); G.add(k); }
  // camp: hide tents + fire
  const tents = []; for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(1.8, 3.4, 8), toon(['#9a7a52', '#8a6a46', '#a8845a'][i])); t.position.set(ox - 10 + i * 4, 1.7, -8 - (i % 2) * 2); G.add(t); tents.push(t); }
  const camp = fire(0.8); camp.position.set(ox - 6, 0, -4); G.add(camp);
  // herd
  const herd = Array.from({length: params.hewan === 'sedikit' ? 2 : 5}, (_, i) => { const m = mammoth({seed: i + 2, color: ['#6b4a32', '#7a5538', '#5f4230'][i % 3]}); m.position.set(ox + 8 + i * 7, 0, -26 - (i % 2) * 7); m.rotation.y = Math.PI; m.userData.home = m.position.clone(); G.add(m); return m; });
  clouds(G, ox, 6, 2203, {y: 40, z: -160, spread: 110, size: 9, color: night ? '#3d4c6e' : '#d9dee6'});
  const ns = nightSky(G, ox, 2204); ns.set(night);
  const snow = weatherFx(G, ox, -10, 'salju', {w: 80, d: 60, h: 26, n: 2600});
  const update = (t) => {
    const tb = since('berburu', t), ts = since('badai_salju', t);
    herd.forEach((m, i) => { const run = tb !== null; m.userData.update(t, {walk: run ? 1.4 : 0.4}); const d = run ? (t - tb) * 3.2 : (t * 0.3) % 2; m.position.x = m.userData.home.x - d; });
    camp.userData.update(t, since('api', t) !== null ? 1.6 : 1);
    const sOn = storm || ts !== null; snow.set(true); snow.obj.material.size = sOn ? 6 : 3.2; snow.update(t * (sOn ? 2.2 : 1));
  };
  const focus = {
    luas: {p: [ox + 6, 9, 28], l: [ox + 4, 3, -24]},
    kawanan: {p: [ox + 2, 4.5, -6], l: [ox + 18, 4, -30]},
    pemburu: {p: [ox - 2, 2.4, 6], l: [ox - 7, 1.8, -4]},
    gua: {p: [ox - 12, 3.5, 4], l: [ox - 22, 3, -15]},
  };
  return {focus, update, light: () => (night ? {preset: 'malam_salju', pt: {c: '#ff9a4a', i: 14, pos: [ox - 6, 2, -4], d: 30}} : storm ? 'salju' : skyLight(params.time, 'salju')),
    spots: {default: {x: ox - 4, z: -1.5, y: 0.02, w: 4.5, run: [1, 0, -0.6]}, pemburu: {x: ox - 6, z: -1.2, y: 0.02, w: 4, run: [1, 0, -0.6]}, kawanan: {x: ox + 4, z: -14, y: 0.02, w: 5, run: [1, 0, -0.4]}, gua: {x: ox - 18, z: -9, y: 0.02, w: 4}}};
}
