// Open plains / farmland: farmhouse, barn, windmill, fields. states: normal / kekeringan / badai_debu / banjir; events: tornado, badai_debu, banjir, petir
import * as THREE from 'three';
import {toon, ground, rng, box, cyl} from '../kit.js';
import {woodHouse, cornRow} from '../helpers.js';
import {tornado} from '../ancient.js';
import * as P from '../props.js';
import {nightSky, clouds, weatherFx, skyLight, waterPlane, cracks} from './common.js';

export function build(ctx) {
  const {ox, params, G, since, ease} = ctx;
  const st = params.state, night = params.time === 'malam', dry = st === 'kekeringan' || st === 'badai_debu';
  G.add(ground(400, 320, dry ? '#b8a070' : '#8aa85a', {x: ox, z: -60, seed: 2601, repeat: 16}));
  if (dry) { const c = cracks(60, 40, 2602); c.position.set(ox, 0.03, -8); G.add(c); }
  const r = rng(2603);
  for (let i = 0; i < 9; i++) { const row = cornRow(26, i, dry); row.position.set(ox + 10, 0, -2 - i * 1.6); G.add(row); }
  const house = woodHouse(2604, false); house.position.set(ox - 10, 0, -14); G.add(house);
  const barn = new THREE.Group(); barn.add(box(8, 6, 10, '#a8433a', {y: 3, thick: 0.04})); const rf = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.6, 10.4, 3, 1), toon('#5a3a2e')); rf.rotation.set(Math.PI / 2, 0, Math.PI / 2 * 0); rf.rotation.z = Math.PI / 2; rf.rotation.y = Math.PI / 2; rf.position.y = 7.4; rf.scale.set(0.9, 1, 0.5); barn.add(rf); barn.position.set(ox - 24, 0, -26); G.add(barn);
  const mill = new THREE.Group(); mill.add(cyl(0.3, 0.5, 12, '#c9ccd2', {y: 6, seg: 6})); const blades = new THREE.Group(); for (let i = 0; i < 6; i++) { const bl = box(0.3, 3, 0.05, '#e9e2cf', {y: 1.6, thick: 0.01}); const pv = new THREE.Group(); pv.add(bl); pv.rotation.z = i / 6 * Math.PI * 2; blades.add(pv); } blades.position.set(0, 12, 0.4); mill.add(blades); mill.position.set(ox + 22, 0, -30); G.add(mill);
  for (let x = -14; x <= 30; x += 2.5) { G.add(cyl(0.08, 0.08, 1.3, '#8a6a46', {x: ox + x, y: 0.65, z: 2.5, seg: 6, thick: 0.01})); } for (const y of [0.5, 1.0]) G.add(box(44, 0.1, 0.06, '#9a7a52', {x: ox + 8, y, z: 2.5, thick: 0.005}));
  for (let i = 0; i < 10; i++) { const t = P.tree(1 + r() * 0.8, i); t.position.set(ox + (r() - 0.5) * 200, 0, -60 - r() * 50); G.add(t); }
  clouds(G, ox, 7, 2605, {y: 40, z: -170, spread: 120, size: 10, color: night ? '#3d4c6e' : params.weather === 'badai' ? '#5f6670' : undefined});
  const ns = nightSky(G, ox, 2606); ns.set(night);
  const tw = tornado(48); tw.position.set(ox + 40, 0, -80); tw.visible = false; G.add(tw);
  const dustWall = new THREE.Mesh(new THREE.BoxGeometry(400, 60, 30), new THREE.MeshLambertMaterial({color: '#8a6a4a', transparent: true, opacity: 0.85})); dustWall.position.set(ox, 30, -200); dustWall.visible = false; G.add(dustWall);
  const dust = weatherFx(G, ox, -10, 'pasir', {w: 80, d: 60, h: 24}); dust.set(false);
  const rain = ['hujan', 'badai'].includes(params.weather) ? weatherFx(G, ox, -10, params.weather, {w: 70, d: 50, h: 24}) : null;
  const flood = waterPlane(400, 200, '#7a7a62', 0.9); flood.position.set(ox, -1, -40); flood.visible = false; G.add(flood);
  const update = (t) => {
    const tt = since('tornado', t), td = since('badai_debu', t), tb = since('banjir', t);
    blades.rotation.z = t * (tt !== null ? 6 : 1.2);
    tw.visible = tt !== null; if (tw.visible) { tw.userData.update(t); const k = Math.min(1, (t - tt) / 6); tw.position.set(ox + 40 - k * 34, 0, -80 + k * 46); tw.scale.setScalar(Math.min(1, (t - tt) / 0.8 + 0.2)); }
    const dOn = st === 'badai_debu' || td !== null; dustWall.visible = dOn; if (dOn) dustWall.position.z = st === 'badai_debu' && td === null ? -60 : -200 + Math.min(1, (t - td) / 4) * 150; dust.set(dOn && (td === null || t - td > 2.5)); if (dust.obj.visible) dust.update(t);
    const fl = st === 'banjir' || tb !== null; flood.visible = fl; if (fl) flood.position.y = -0.4 + (tb === null ? 1 : Math.min(1, (t - tb) / 3)) * 1.4;
    if (rain) rain.update(t);
  };
  const focus = {
    luas: {p: [ox + 8, 10, 30], l: [ox, 4, -20]},
    rumah: {p: [ox - 2, 3, 2], l: [ox - 10, 3, -14]},
    ladang: {p: [ox + 16, 2.5, 6], l: [ox + 10, 1, -6]},
    langit: {p: [ox - 6, 3, 16], l: [ox + 30, 22, -70]},
  };
  return {focus, update, light: () => (st === 'badai_debu' || ctx.first('badai_debu') !== null ? 'debu' : night ? 'malam' : skyLight(params.time, params.weather)),
    spots: {default: {x: ox - 4, z: -2, y: 0.02, w: 4.5, run: [-1, 0, -0.3]}, rumah: {x: ox - 8, z: -6, y: 0.02, w: 4}, ladang: {x: ox + 8, z: 1, y: 0.02, w: 4.5}}};
}
