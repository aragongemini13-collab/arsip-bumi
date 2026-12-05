// Formation of the Earth, in stages (params.tahap):
// nebula (dust disk around young Sun), akresi (planetesimals building a planet), theia (giant impact -> Moon),
// hadean (ground level: magma sea, meteors), samudra (first oceans, rain, volcanic islands, stromatolites), pangea (globe: supercontinent drifting apart)
import * as THREE from 'three';
import {toon, rng, box} from '../kit.js';
import {mkCanvas, texOf, volcano, ashColumn, glowMat} from '../helpers.js';
import {rock, explosion} from '../ancient.js';
import {weatherFx, waterPlane} from './common.js';

const SPACE_Y = 2000;
function stars(G, c, seed, n = 1400) {
  const r = rng(seed); const pos = new Float32Array(n * 3); const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const u = r() * 2 - 1, a = r() * Math.PI * 2, R = 780; const s = Math.sqrt(1 - u * u); pos.set([c.x + Math.cos(a) * s * R, c.y + u * R, c.z + Math.sin(a) * s * R], i * 3); const w = 0.7 + r() * 0.3; col.set([w, w * (0.85 + r() * 0.15), w * (0.8 + r() * 0.2)], i * 3); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const p = new THREE.Points(geo, new THREE.PointsMaterial({size: 2, sizeAttenuation: false, vertexColors: true, fog: false})); p.frustumCulled = false; G.add(p); return p;
}
function lavaTex(seed = 1, cool = 0) {
  const [c, g] = mkCanvas(1024, 512); const r = rng(seed);
  g.fillStyle = cool > 0.5 ? '#3a3330' : '#ff7a22'; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 260; i++) { const x = r() * 1024, y = r() * 512, s = 14 + r() * 50; g.fillStyle = cool > 0.5 ? `rgb(${40 + r() * 30},${36 + r() * 25},${34 + r() * 20})` : `rgb(${50 + r() * 40},${30 + r() * 20},${24 + r() * 15})`; g.beginPath(); for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2, rr = s * (0.6 + r() * 0.5); g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.8); } g.fill(); }
  if (cool <= 0.5) for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(255,${180 + r() * 60},80,0.5)`; g.beginPath(); g.arc(r() * 1024, r() * 512, 2 + r() * 6, 0, 7); g.fill(); }
  const t = texOf(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// continents: polygon (dlon,dlat) around a centre; centres for Pangaea (~200 Ma) and today
const CONT = [
  {c: '#8aa05a', poly: [[-30, 25], [-10, 28], [25, 10], [30, -5], [10, -20], [-5, -30], [-15, -15], [-35, 5]], pan: [-38, 32], now: [-100, 45]},
  {c: '#7a9a50', poly: [[-20, 25], [10, 20], [25, 5], [15, -20], [0, -40], [-10, -35], [-15, 0]], pan: [-22, -12], now: [-60, -15]},
  {c: '#b8a060', poly: [[-25, 30], [15, 32], [30, 15], [30, -5], [15, -30], [5, -30], [-5, 0], [-30, 10]], pan: [12, 2], now: [20, 5]},
  {c: '#8a9a5a', poly: [[-60, 20], [-30, 25], [10, 25], [50, 20], [60, 5], [40, -15], [10, -25], [-10, -20], [-35, -10], [-60, -5]], pan: [40, 48], now: [80, 50]},
  {c: '#9a9050', poly: [[-10, 10], [10, 10], [5, -12], [0, -15]], pan: [45, -22], now: [78, 20]},
  {c: '#c09a5a', poly: [[-20, 10], [15, 12], [20, -5], [10, -15], [-15, -12]], pan: [62, -45], now: [135, -25]},
  {c: '#e6eef2', poly: [[-40, 10], [40, 10], [45, -8], [-45, -8]], pan: [28, -62], now: [0, -80]},
];
function drawContinents(g, k) {
  g.fillStyle = '#2f6fa8'; g.fillRect(0, 0, 1024, 512);
  g.fillStyle = 'rgba(255,255,255,0.05)'; for (let i = 0; i < 6; i++) g.fillRect(0, i * 90, 1024, 30);
  for (const C of CONT) { const cx = C.pan[0] + (C.now[0] - C.pan[0]) * k, cy = C.pan[1] + (C.now[1] - C.pan[1]) * k; g.fillStyle = C.c; g.strokeStyle = '#351f22'; g.lineWidth = 4; g.beginPath(); C.poly.forEach(([dx, dy], i) => { const x = (cx + dx + 180) / 360 * 1024, y = (90 - (cy + dy)) / 180 * 512; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.fill(); g.stroke(); }
}

export function build(ctx) {
  const {ox, params, G, since, ease} = ctx;
  const tahap = params.tahap; const r = rng(2701);
  const C = new THREE.Vector3(ox, SPACE_Y, -60);
  const space = ['nebula', 'akresi', 'theia', 'pangea'].includes(tahap);
  let update = () => {}; let focus; let light = 'angkasa';
  if (space) {
    stars(G, C, 2702);
    if (tahap !== 'nebula') { // distant young Sun (the nebula stage has it at the disk centre)
      const sunG = new THREE.Group(); sunG.position.set(C.x - 260, C.y + 70, C.z - 300); G.add(sunG);
      sunG.add(new THREE.Mesh(new THREE.SphereGeometry(18, 24, 16), new THREE.MeshBasicMaterial({color: '#fff2c0', fog: false})));
      for (let i = 1; i <= 3; i++) sunG.add(new THREE.Mesh(new THREE.SphereGeometry(18 + i * 12, 20, 14), glowMat('#ffb050', 0.18 / i)));
    }
  }
  if (tahap === 'nebula') {
    const n = 9000; const pos = new Float32Array(n * 3); const col = new Float32Array(n * 3); const rad = new Float32Array(n), ang = new Float32Array(n), hgt = new Float32Array(n);
    for (let i = 0; i < n; i++) { let R = 8 + Math.pow(r(), 0.7) * 90; if (R > 40 && R < 46 && r() < 0.8) R += 8; rad[i] = R; ang[i] = r() * Math.PI * 2; hgt[i] = (r() - 0.5) * (1 + R * 0.06); const hot = Math.max(0, 1 - R / 50); col.set([0.75 + hot * 0.25, 0.5 + hot * 0.35 - r() * 0.1, 0.35 + hot * 0.1 + r() * 0.15], i * 3); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const disk = new THREE.Points(geo, new THREE.PointsMaterial({size: 2.4, sizeAttenuation: false, vertexColors: true, fog: false, transparent: true, opacity: 0.9})); disk.frustumCulled = false; G.add(disk);
    const haze = new THREE.Mesh(new THREE.RingGeometry(6, 95, 64), new THREE.MeshBasicMaterial({color: '#c98a5a', transparent: true, opacity: 0.05, side: THREE.DoubleSide, fog: false})); haze.rotation.x = -Math.PI / 2; haze.position.copy(C); G.add(haze);
    const sun = new THREE.Group(); sun.position.copy(C); G.add(sun); const core = new THREE.Mesh(new THREE.SphereGeometry(4, 20, 14), new THREE.MeshBasicMaterial({color: '#fff2c0', fog: false})); sun.add(core); const glows = [1, 2, 3].map((i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(4 + i * 3.5, 20, 14), glowMat('#ffb050', 0.22 / i)); sun.add(m); return m; });
    const clumps = Array.from({length: 12}, () => { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.6 + r() * 1.0, 0), toon('#7a6a5a')); m.userData = {R: 14 + r() * 70, a: r() * 6}; G.add(m); return m; });
    update = (t) => {
      const tn = since('nyala', t); const lit = tn === null ? 0.6 : Math.min(1, 0.6 + (t - tn) * 0.5);
      for (let i = 0; i < n; i++) { const a = ang[i] + t * (6 / Math.pow(rad[i], 1.2)); pos[i * 3] = C.x + Math.cos(a) * rad[i]; pos[i * 3 + 1] = C.y + hgt[i]; pos[i * 3 + 2] = C.z + Math.sin(a) * rad[i]; }
      geo.attributes.position.needsUpdate = true;
      core.scale.setScalar(0.8 + lit * 0.4); glows.forEach((g, i) => { g.material.opacity = (0.22 / (i + 1)) * (0.5 + lit); g.scale.setScalar(1 + Math.sin(t * 2 + i) * 0.04); });
      clumps.forEach((m) => { const a = m.userData.a + t * (6 / Math.pow(m.userData.R, 1.2)); m.position.set(C.x + Math.cos(a) * m.userData.R, C.y, C.z + Math.sin(a) * m.userData.R); m.rotation.set(t, t * 0.7, 0); });
    };
    focus = {luas: {p: [C.x, C.y + 70, C.z + 110], l: [C.x, C.y, C.z]}, dekat: {p: [C.x + 30, C.y + 8, C.z + 40], l: [C.x, C.y, C.z]}, objek: {p: [C.x + 60, C.y + 4, C.z + 30], l: [C.x + 30, C.y, C.z - 10]}, langit: {p: [C.x - 40, C.y + 2, C.z + 90], l: [C.x, C.y + 6, C.z]}};
  }
  if (tahap === 'akresi' || tahap === 'theia') {
    const lt = lavaTex(2703);
    const earth = new THREE.Mesh(new THREE.SphereGeometry(8, 48, 32), new THREE.MeshBasicMaterial({map: lt, fog: false})); earth.position.copy(C); G.add(earth);
    const eglow = new THREE.Mesh(new THREE.SphereGeometry(9.2, 32, 20), glowMat('#ff7a2a', 0.25)); eglow.position.copy(C); G.add(eglow);
    if (tahap === 'akresi') {
      const pos = earth.geometry.attributes.position; for (let i = 0; i < pos.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(pos, i); const k = 1 + (Math.sin(v.x * 1.3) * Math.cos(v.y * 1.7) + Math.sin(v.z * 2.1)) * 0.05; pos.setXYZ(i, v.x * k, v.y * k, v.z * k); }
      const rocks = Array.from({length: 40}, (_, i) => { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.4 + r() * 1.2, 0), toon(['#6a5a4a', '#7a6a5a', '#5a4a3e'][i % 3])); m.userData = {R: 14 + r() * 40, a: r() * 6, y: (r() - 0.5) * 8, fall: r() * 9}; G.add(m); return m; });
      const pops = Array.from({length: 8}, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(1.2, 10, 8), glowMat('#ffd27a', 0)); G.add(m); return m; });
      update = (t) => {
        const grow = 0.55 + Math.min(1, t / 60) * 0.45; earth.scale.setScalar(grow); eglow.scale.setScalar(grow); earth.rotation.y = t * 0.15;
        pops.forEach((p) => { p.material.opacity = 0; });
        rocks.forEach((m, i) => { const u = m.userData; const cyc = ((t + u.fall) % 9) / 9; const c3 = Math.pow(cyc, 3); const R = u.R * (1 - c3) + 8 * grow * c3; const a = u.a + t * (8 / Math.pow(u.R, 1.1)); m.position.set(C.x + Math.cos(a) * R, C.y + u.y * (1 - cyc), C.z + Math.sin(a) * R); m.rotation.set(t * 1.3 + i, t, 0); m.visible = cyc < 0.97; if (cyc > 0.93) { const pp = pops[i % 8]; pp.position.copy(m.position); pp.material.opacity = (cyc - 0.93) / 0.07; } });
      };
    } else {
      const theia = new THREE.Mesh(new THREE.SphereGeometry(4.2, 32, 20), toon('#8a6a50')); G.add(theia);
      const nD = 3000; const dp = new Float32Array(nD * 3); const dv = Array.from({length: nD}, () => [r() * Math.PI * 2, 10 + r() * 16, (r() - 0.5) * 0.4, r()]);
      const dgeo = new THREE.BufferGeometry(); dgeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
      const debris = new THREE.Points(dgeo, new THREE.PointsMaterial({color: '#ffb066', size: 2.6, sizeAttenuation: false, fog: false, transparent: true})); debris.frustumCulled = false; debris.visible = false; G.add(debris);
      const flash = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), glowMat('#fff2c0', 0)); G.add(flash);
      const moon = new THREE.Mesh(new THREE.SphereGeometry(2.2, 28, 18), toon('#b8b0a6')); moon.visible = false; G.add(moon);
      const hitPt = new THREE.Vector3(C.x - 7, C.y + 2, C.z + 3);
      update = (t) => {
        earth.rotation.y = t * 0.2;
        const tc = since('tabrakan', t); const tc0 = ctx.first('tabrakan');
        if (tc === null) { // approaching; reaches the Earth exactly at the impact time if one is scheduled
          const k = tc0 === null ? Math.min(0.7, t / 60) : Math.max(0, 1 - (tc0 - t) / 4); theia.visible = true;
          theia.position.set(hitPt.x - 4 - (1 - k) * 46, hitPt.y + 2 + (1 - k) * 10, hitPt.z + 1 + (1 - k) * 18);
        } else theia.visible = false;
        const d = tc === null ? -1 : t - tc;
        flash.position.copy(hitPt); flash.material.opacity = d >= 0 && d < 0.7 ? 1 - d / 0.7 : 0; flash.scale.setScalar(d >= 0 ? Math.min(14, 4 + d * 14) : 0.01);
        debris.visible = d >= 0;
        if (d >= 0) { const spread = Math.min(1, d / 1.5); for (let i = 0; i < nD; i++) { const [a, R, h, s] = dv[i]; const rr = 8 + (R - 8) * spread; const ang = a + d * (1.2 / Math.sqrt(rr / 8)) * (0.3 + s * 0.2); const sink = d > 4 && s < Math.min(0.6, (d - 4) * 0.15); dp[i * 3] = C.x + Math.cos(ang) * rr; dp[i * 3 + 1] = sink ? -99999 : C.y + h * rr * (1 - spread * 0.8); dp[i * 3 + 2] = C.z + Math.sin(ang) * rr; } dgeo.attributes.position.needsUpdate = true; debris.material.opacity = Math.max(0.3, 1 - d * 0.08); }
        moon.visible = d > 3.5; if (moon.visible) { const k = Math.min(1, (d - 3.5) / 3); const a = d * 0.25; moon.scale.setScalar(0.3 + k * 0.7); moon.position.set(C.x + Math.cos(a) * 22, C.y + 1, C.z + Math.sin(a) * 22); }
      };
    }
    focus = {luas: {p: [C.x + 6, C.y + 14, C.z + 52], l: [C.x - 8, C.y, C.z]}, dekat: {p: [C.x + 6, C.y + 4, C.z + 22], l: [C.x, C.y, C.z]}, objek: tahap === 'theia' ? {p: [C.x - 8, C.y + 8, C.z + 46], l: [C.x - 16, C.y + 4, C.z + 6]} : {p: [C.x + 20, C.y + 6, C.z + 28], l: [C.x, C.y, C.z]}, langit: {p: [C.x + 30, C.y - 6, C.z + 50], l: [C.x - 20, C.y + 6, C.z - 20]}};
  }
  if (tahap === 'pangea') {
    const [cv, g2] = mkCanvas(1024, 512); const tex = texOf(cv); drawContinents(g2, params.state === 'sekarang' ? 1 : 0);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(12, 64, 40), new THREE.MeshToonMaterial({map: tex})); globe.position.copy(C); G.add(globe);
    const atm = new THREE.Mesh(new THREE.SphereGeometry(12.8, 40, 24), glowMat('#8ac8ff', 0.18)); atm.position.copy(C); G.add(atm);
    let lastK = -1;
    update = (t) => {
      globe.rotation.y = -1.75 + t * 0.012;
      const tp = since('pecah', t); const k = params.state === 'sekarang' ? 1 : tp === null ? 0 : Math.min(1, ease(t, tp, tp + 6));
      if (Math.abs(k - lastK) > 0.004) { drawContinents(g2, k); tex.needsUpdate = true; lastK = k; }
    };
    focus = {luas: {p: [C.x, C.y - 4, C.z + 46], l: [C.x, C.y - 7, C.z]}, dekat: {p: [C.x + 4, C.y + 2, C.z + 28], l: [C.x, C.y - 3, C.z]}, objek: {p: [C.x - 8, C.y - 2, C.z + 32], l: [C.x, C.y - 5, C.z]}, langit: {p: [C.x + 20, C.y - 4, C.z + 40], l: [C.x - 10, C.y + 4, C.z]}};
  }
  if (tahap === 'hadean' || tahap === 'samudra') {
    const sea = tahap === 'samudra';
    const lt = lavaTex(2704, sea ? 1 : 0); lt.repeat.set(10, 8);
    const plain = new THREE.Mesh(new THREE.PlaneGeometry(500, 400), sea ? new THREE.MeshLambertMaterial({color: '#5a5048'}) : new THREE.MeshBasicMaterial({map: lt})); plain.rotation.x = -Math.PI / 2; plain.position.set(ox, 0, -100); G.add(plain);
    const cool = lavaTex(2705, 1); cool.repeat.set(10, 8); const coolM = new THREE.MeshLambertMaterial({map: cool, transparent: true, opacity: 0}); coolM.visible = !sea; const crust = new THREE.Mesh(new THREE.PlaneGeometry(500, 400), coolM); crust.rotation.x = -Math.PI / 2; crust.position.set(ox, 0.03, -100); G.add(crust);
    const ocean = waterPlane(500, 360, '#4a8a8a', 0.9); ocean.position.set(ox, sea ? 0.25 : -5, -116); G.add(ocean);
    const vols = []; for (const [x, z, s] of [[-40, -120, 1], [30, -150, 1.3], [70, -90, 0.7], [-15, -60, 0.5]]) { const v = volcano(18 * s, 16 * s, 2706 + x, '#3a302a'); v.position.set(ox + x, 0, z); G.add(v); const pl = ashColumn(40 * s, 20 * s, 2710 + x, '#4a4440', 1.0 * s); pl.position.set(ox + x, v.userData.top, z); G.add(pl); vols.push(pl); }
    for (let i = 0; i < 30; i++) { const k = rock(0.6 + r() * 1.8, i, '#2f2a28'); k.position.set(ox + (r() - 0.5) * 70, 0.3, 8 - r() * 50); if (!sea || k.position.z > -6) G.add(k); }
    const stroms = []; if (sea) for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.8 + r() * 0.8, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), toon('#5a7a4a')); m.position.set(ox - 4 + (r() - 0.5) * 16, 0.15, 2 - r() * 6); m.scale.y = 0.7; m.visible = false; G.add(m); stroms.push(m); }
    if (sea) { G.add(box(90, 0.6, 8, '#7a6e62', {x: ox, y: 0.2, z: 13, thick: 0, edges: false})); for (let i = 0; i < 16; i++) { const k = rock(0.5 + r() * 1.0, 60 + i, '#6a625a'); k.position.set(ox + (r() - 0.5) * 30, 0.3, 9 + r() * 4); G.add(k); } }
    const booms = [[-12, -30], [18, -50], [-30, -70], [6, -22], [40, -60]].map(([x, z]) => { const e = explosion(); e.position.set(ox + x, 0, z); G.add(e); return e; });
    const mets = booms.map(() => { const m = new THREE.Group(); m.add(new THREE.Mesh(new THREE.SphereGeometry(0.8, 10, 8), new THREE.MeshBasicMaterial({color: '#fff2c0', fog: false}))); const tl = new THREE.Mesh(new THREE.ConeGeometry(0.8, 14, 8, 1, true), glowMat('#ff9a3a', 0.5)); tl.position.y = 7; m.add(tl); m.rotation.z = -0.5; m.visible = false; G.add(m); return m; });
    const rain = weatherFx(G, ox, -10, 'badai', {w: 70, d: 50, h: 26}); rain.set(sea);
    const steam = weatherFx(G, ox, -14, 'asap', {w: 70, d: 40, h: 14}); steam.set(false);
    const embers = weatherFx(G, ox, -10, 'bara', {w: 70, d: 50, h: 20}); embers.set(!sea);
    update = (t) => {
      const tm = since('meteor', t), th = since('hujan', t), tv = since('letusan', t), tk = since('kehidupan', t);
      vols.forEach((p, i) => p.userData.set(tv !== null ? Math.min(1, ease(t, tv + i * 0.3, tv + 4)) : 0.35 + i * 0.1, t));
      booms.forEach((b, i) => {
        let td = null; if (tm !== null) td = tm + i * 0.6; else if (!sea) { const per = 16, off = i * 3.1 + 1.5; td = t < off ? null : off + Math.floor((t - off) / per) * per; }
        b.userData.update(t, td, 1.6); const m = mets[i]; const q = td === null ? -1 : (t - (td - 0.8)) / 0.8; m.visible = q > 0 && q < 1; if (m.visible) m.position.set(b.position.x + (1 - q) * 30, (1 - q) * 60, b.position.z - (1 - q) * 6);
      });
      const cl = th === null ? 0 : Math.min(1, (t - th) / 5); coolM.opacity = sea ? 1 : cl * 0.85;
      rain.set(sea || th !== null); if (rain.obj.visible) rain.update(t);
      steam.set(th !== null && !sea); if (steam.obj.visible) steam.update(t);
      embers.set(!sea && cl < 0.6); if (embers.obj.visible) embers.update(t);
      stroms.forEach((s, i) => { s.visible = tk !== null && t > tk + i * 0.2; });
    };
    focus = {luas: {p: [ox + 6, 12, 30], l: [ox + 4, 4, -40]}, dekat: {p: [ox + 4, 3.4, 18], l: [ox - 2, 1.2, 0]}, objek: {p: [ox - 4, 8, 16], l: [ox + 30, 14, -150]}, langit: {p: [ox, 3, 20], l: [ox + 10, 40, -120]}};
    light = sea ? 'badai' : {preset: 'kiamat', pt: {c: '#ff7a2a', i: 30, pos: [ox, 6, -10], d: 120}};
  }
  return {focus, update, light: () => light, spots: {default: {none: true}}};
}
