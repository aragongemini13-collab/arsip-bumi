// Builds the whole video world from episode.json + timing.json using the scene library.
import * as THREE from 'three';
import {character} from './char.js';
import {sign, signTex, rng} from './kit.js';
import {SHOTS, KEYS, S, EP, EPISODE, CUTS, END, wordT, shotAt, shotSpan, ease, evTime} from './time.js';
import {LIGHTS} from './lights.js';
import CATALOG from './catalog.json';
import {SCENES} from './scenes/index.js';
import {musicNote} from './helpers.js';

const SLOT = 400; // x distance between scene instances
const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);

// ---------------------------------------------------------------- sanitising (never crash on odd JSON)
function cleanShot(raw, key) {
  const s = {...(raw || {})};
  if (!SCENES[s.scene]) s.scene = 'peta';
  const cat = CATALOG.scenes[s.scene] || {};
  const params = {...(s.params || {})};
  for (const [k, opts] of Object.entries(cat.params || {})) {
    if (Array.isArray(opts) && !opts.includes(params[k])) params[k] = opts[0];
  }
  s.params = params;
  if (!(cat.focus || []).includes(s.focus)) s.focus = (cat.focus || ['luas'])[0];
  if (s.focus2 && !(cat.focus || []).includes(s.focus2)) delete s.focus2;
  if (!CATALOG.motions.includes(s.motion)) s.motion = 'push';
  if (s.motion === 'travel' && !s.focus2) s.motion = 'push';
  s.events = (Array.isArray(s.events) ? s.events : []).filter((e) => e && typeof e.type === 'string').slice(0, 8);
  s.signs = (Array.isArray(s.signs) ? s.signs : []).filter((x) => x && x.text).slice(0, 2);
  const p = s.people || {};
  s.people = {type: CATALOG.people_types[p.type] ? p.type : 'warga', count: Math.max(0, Math.min(10, Number(p.count) || 0)), action: CATALOG.people_actions.includes(p.action) ? p.action : 'diam', where: p.where || null};
  if (cat.people === false) s.people.count = 0;
  s.key = key;
  return s;
}
export const SHOTCFG = Object.fromEntries(KEYS.map((k) => [k, cleanShot(EP[k], k)]));

// ---------------------------------------------------------------- people looks per type
const LOOKS = {
  warga: [{palette: 'kokoGreen', hat: 'peci', mustache: true}, {palette: 'gamisBlue', hijab: '#e9dcc3', gamis: true}, {palette: 'teal'}, {palette: 'mustard', hat: 'cap'}, {palette: 'gamis', hijab: '#f2e6cc', gamis: true}, {palette: 'red'}, {palette: 'koko', hat: 'peci'}],
  warga_lama: [{palette: 'koko', hat: 'peci', mustache: true}, {palette: 'kokoGreen', hat: 'peci'}, {palette: 'gamis', hijab: '#d9a441', gamis: true}, {palette: 'mustard', hat: 'none'}, {palette: 'gamisBlue', hijab: '#e6d39a', gamis: true}],
  eropa_lama: [{palette: 'official', hat: 'top', mustache: true}, {palette: 'clerk', hat: 'bowler'}, {palette: 'pink', hat: 'none'}, {palette: 'navy', hat: 'top'}, {palette: 'student', hat: 'bowler'}],
  modern: [{palette: 'engineer'}, {palette: 'clerk', glasses: true}, {palette: 'kaos'}, {palette: 'pink'}, {palette: 'teal', hat: 'cap'}, {palette: 'gamisBlue', hijab: '#e9dcc3', gamis: true}],
  turis: [{palette: 'red', hat: 'cap'}, {palette: 'teal', glasses: true}, {palette: 'mustard', hat: 'cap'}, {palette: 'pink'}, {palette: 'kaos', hat: 'bowler'}],
  pelajar: [{palette: 'red', scale: 0.6}, {palette: 'navy', scale: 0.62}, {palette: 'pink', scale: 0.6, hijab: '#f6f2e6', gamis: true}, {palette: 'teal', scale: 0.58}, {palette: 'mustard', scale: 0.6}],
  ilmuwan: [{palette: 'koko', glasses: true}, {palette: 'official', glasses: true, mustache: true}, {palette: 'clerk', glasses: true}],
  kru: [{palette: 'navy', mustache: true}, {palette: 'navy'}, {palette: 'navy', glasses: true}],
  nelayan: [{palette: 'mustard', hat: 'cap'}, {palette: 'teal'}, {palette: 'kokoGreen', hat: 'peci'}],
  pekerja: [{palette: 'welder', hat: 'cap'}, {palette: 'engineer', hat: 'cap'}, {palette: 'kaos'}],
  pejabat: [{palette: 'official', mustache: true}, {palette: 'navy', glasses: true}, {palette: 'clerk'}],
  manusia_purba: [{palette: 'kulit', hat: 'purba', weapon: 'tombak', beard: true}, {palette: 'kulit2', hat: 'purba', weapon: 'gada'}, {palette: 'kulit', hat: 'purba', weapon: 'obor', beard: true}, {palette: 'kulit2', hat: 'purba'}],
  prajurit_kuno: [{palette: 'legiun', hat: 'helm_romawi', weapon: 'tombak', shield: 'kotak'}, {palette: 'legiun', hat: 'helm_romawi', weapon: 'pedang', shield: 'kotak', mustache: true}],
  ksatria: [{palette: 'zirah', hat: 'helm_ksatria', weapon: 'pedang', shield: 'bulat'}, {palette: 'zirah2', hat: 'helm_ksatria', weapon: 'tombak', shield: 'bulat'}, {palette: 'zirah', hat: 'none', weapon: 'pedang', beard: true}],
  prajurit_nusantara: [{palette: 'lurik', hat: 'iket', weapon: 'tombak', mustache: true}, {palette: 'lurik2', hat: 'iket', weapon: 'keris'}, {palette: 'lurik', hat: 'iket', weapon: 'tombak', shield: 'bulat'}],
  tentara: [{palette: 'tentara', hat: 'helm_tentara', weapon: 'senapan'}, {palette: 'tentara2', hat: 'helm_tentara', weapon: 'senapan', mustache: true}, {palette: 'tentara', hat: 'cap', weapon: 'senapan'}],
  tentara_lama: [{palette: 'mantel', hat: 'tricorne', weapon: 'senapan'}, {palette: 'mantel', hat: 'top', weapon: 'senapan', mustache: true}, {palette: 'red', hat: 'tricorne', weapon: 'senapan'}],
};

// ---------------------------------------------------------------- world
let WORLD = null;
export function getWorld() { if (!WORLD) WORLD = buildAll(); return WORLD; }

function buildAll() {
  const W = new THREE.Group();
  const chars = [];
  const instances = {}; // sig -> {slot, scene, api, shots}
  let slot = 0;
  for (const k of KEYS) {
    const s = SHOTCFG[k];
    const sig = s.scene + ':' + JSON.stringify(s.params);
    if (!instances[sig]) instances[sig] = {slot: slot++, scene: s.scene, params: s.params, shots: []};
    instances[sig].shots.push(k);
    s._sig = sig;
  }
  for (const inst of Object.values(instances)) {
    const ox = inst.slot * SLOT;
    const G = new THREE.Group(); W.add(G); inst.group = G;
    const ctx = {
      ox, params: inst.params, G, shots: inst.shots.map((k) => SHOTCFG[k]),
      addChar: (opts, x, y, z) => { const c = character({tie: false, ...opts}); c.position.set(x, y, z); G.add(c); chars.push(c); return c; },
      T: wordT, S, ease,
      // latest time <= t of an event of `type` in any shot of this instance, else null
      since: (type, t) => { let best = null; for (const k of inst.shots) for (const e of SHOTCFG[k].events) if (e.type === type) { const et = wordT(k, e.at ?? 0); if (et <= t && (best === null || et > best)) best = et; } return best; },
      first: (type) => { let best = null; for (const k of inst.shots) for (const e of SHOTCFG[k].events) if (e.type === type) { const et = wordT(k, e.at ?? 0); if (best === null || et < best) best = et; } return best; },
      cfg: (k) => SHOTCFG[k],
    };
    try { inst.api = SCENES[inst.scene].build(ctx); } catch (err) { console.error('scene failed', inst.scene, err); inst.api = SCENES.angka.build({...ctx, params: {items: [{value: '', sub: ''}]}}); }
  }

  // people per shot
  const crowds = {};
  for (const k of KEYS) {
    const s = SHOTCFG[k]; const inst = instances[s._sig]; const api = inst.api;
    if (!s.people.count) continue;
    const spot = (api.spots && (api.spots[s.people.where] || api.spots[s.focus] || api.spots.default)) || null;
    if (spot && spot.none) continue;
    if (!spot) continue;
    const looks = LOOKS[s.people.type] || LOOKS.warga; const r = rng(KEYS.indexOf(k) * 31 + 7);
    const list = [];
    for (let i = 0; i < s.people.count; i++) {
      const lk = looks[i % looks.length];
      const sc = (lk.scale || 1) * (spot.scale || 1);
      const c = character({tie: false, ...lk, scale: sc, seed: 500 + KEYS.indexOf(k) * 20 + i});
      const n = s.people.count, row = i % 2;
      const x = spot.x + (n === 1 ? 0 : (i / (n - 1) - 0.5) * (spot.w || 4)) + (r() - 0.5) * 0.3;
      const z = spot.z + row * 0.6 * (spot.scale || 1) + (r() - 0.5) * 0.2;
      c.position.set(x, spot.y || 0, z); c.userData.base = c.position.clone(); c.userData.i = i;
      if (spot.back) c.userData.baseYaw = Math.PI;
      c.visible = false; inst.group.add(c); list.push(c);
    }
    const notes = s.people.action === 'bernyanyi' ? Array.from({length: 6}, (_, i) => { const n = musicNote(['#fff6dc', '#ffd66b', '#9fdcff'][i % 3]); n.visible = false; inst.group.add(n); return n; }) : [];
    crowds[k] = {list, spot, action: s.people.action, notes};
  }

  // signs per shot (billboards near the focus target)
  const signs = {};
  for (const k of KEYS) {
    const s = SHOTCFG[k]; const api = instances[s._sig].api;
    const fn = s.focus2 && s.motion === 'travel' ? s.focus2 : s.focus; const f = (api.focusFor && api.focusFor(k, fn)) || api.focus[fn] || Object.values(api.focus)[0];
    const d = v3(f.p).distanceTo(v3(f.l));
    signs[k] = s.signs.map((g, i) => {
      const w = Math.max(1.2, d * 0.42), h = w * (g.sub ? 0.42 : 0.3);
      const bg = i === 0 ? '#e0533d' : '#2f5d62';
      const txt = String(g.text).slice(0, 18), sub = g.sub ? String(g.sub).slice(0, 34) : null;
      const big = txt.length <= 8;
      const m = sign(txt, w, h, {bg, fg: '#fff6dc', w: 720, h: sub ? 300 : 210, font: `bold ${big ? 150 : 104}px Arial`, sub});
      const up = d * (0.3 + (s.signs.length > 1 ? (i === 0 ? 0.16 : -0.04) : 0.06));
      m.position.set(f.l[0], f.l[1] + up, f.l[2]); m.visible = false; m.userData.at = wordT(k, g.at ?? 0);
      instances[s._sig].group.add(m); return m;
    });
  }

  // camera plans
  const PLAN = {};
  for (const k of KEYS) {
    const s = SHOTCFG[k]; const api = instances[s._sig].api;
    const F = (api.focusFor && api.focusFor(k, s.focus)) || api.focus[s.focus] || Object.values(api.focus)[0];
    const F2 = s.focus2 ? ((api.focusFor && api.focusFor(k, s.focus2)) || api.focus[s.focus2]) : null;
    PLAN[k] = {keys: motionKeys(F, F2, s.motion), beats: s.motion === 'travel' && s.travel_at != null ? [0, s.travel_at, S[k].words] : null, anchor: F.l};
  }
  const CURVES = {};
  KEYS.forEach((k, i) => {
    const P = PLAN[k]; const a = CUTS[i], b = i + 1 < KEYS.length ? CUTS[i + 1] : END + 1.5;
    let T;
    if (P.beats) { T = P.beats.map((n) => wordT(k, n)); T[0] = a; T[T.length - 1] = b; for (let j = 1; j < T.length; j++) if (T[j] <= T[j - 1]) T[j] = T[j - 1] + 0.05; }
    else T = P.keys.map((_, j) => a + (b - a) * j / (P.keys.length - 1));
    CURVES[k] = {p: new THREE.CatmullRomCurve3(P.keys.map((q) => v3(q.p)), false, 'centripetal'), l: new THREE.CatmullRomCurve3(P.keys.map((q) => v3(q.l)), false, 'centripetal'), T, a, b};
  });

  // global events
  const SHAKE = [], FLASH = [], DIM = [];
  const SHAKERS = {tabrakan: [0.05, 2.0], meteor: [0.06, 1.2], dampak: [0.16, 2.6], runtuh: [0.07, 1.6], meriam: [0.04, 0.6], raungan: [0.03, 1.0], tornado: [0.03, 2.0], guncang: [0.08, 1.4], gempa: [0.1, 2.0], meletus: [0.08, 1.6], ledakan: [0.1, 1.2], mendarat: [0.1, 0.7], awan_panas: [0.05, 1.5], longsor: [0.06, 1.4], meletus_jauh: [0.03, 1.2], mesin_mati: [0.04, 1.0], jatuh: [0.06, 1.0]};
  for (const k of KEYS) for (const e of SHOTCFG[k].events) {
    const et = wordT(k, e.at ?? 0);
    if (SHAKERS[e.type]) SHAKE.push({t: et, amp: SHAKERS[e.type][0], dur: SHAKERS[e.type][1]});
    if (['kilat', 'petir', 'ledakan', 'dampak'].includes(e.type)) FLASH.push({t: et, f: e.type === 'petir' ? 0.5 : e.type === 'dampak' ? 0.95 : 0.7});
    if (e.type === 'redup') DIM.push({t: et, end: shotSpan(k)[1]});
  }

  const groupsBySig = Object.fromEntries(Object.entries(instances).map(([sig, inst]) => [sig, inst.group]));
  let cur = null;
  const update = (t, camera, key) => {
    const s = SHOTCFG[key]; const inst = instances[s._sig];
    if (cur !== s._sig) { for (const [sig, g] of Object.entries(groupsBySig)) g.visible = sig === s._sig; cur = s._sig; }
    for (const c of chars) if (c.parent && c.parent.visible !== false) c.userData.update(t, camera.position, c.userData.baseYaw || 0);
    try { inst.api.update && inst.api.update(t, key, {cam: camera, cfg: s, ev: (type) => { const e = s.events.find((x) => x.type === type); return e ? wordT(key, e.at ?? 0) : null; }}); } catch (err) { /* keep rendering */ }
    // crowds
    for (const [k, cr] of Object.entries(crowds)) {
      const on = k === key; cr.list.forEach((c) => { c.visible = on; }); cr.notes.forEach((n) => { n.visible = on; });
      if (!on) continue;
      const [a, b] = shotSpan(k); const el = Math.max(0, t - a);
      cr.list.forEach((c, i) => {
        c.userData.update(t, camera.position, c.userData.baseYaw || 0);
        const B = c.userData.base; const ph = t * 9 + i * 1.3;
        c.userData.talk = 0; c.position.copy(B);
        if (cr.action === 'bicara' || cr.action === 'bernyanyi') { c.userData.talk = i % 2 === 0 ? 1 : 0.3; c.userData.armR.rotation.z = 0.5 + Math.sin(t * 2 + i) * 0.2; }
        else if (cr.action === 'menunjuk') { c.userData.armR.rotation.z = 2.2 + Math.sin(t * 2 + i) * 0.05; }
        else if (cr.action === 'panik') { c.userData.armR.rotation.z = 2.4 + Math.sin(ph) * 0.3; c.userData.armL.rotation.z = -2.4 - Math.sin(ph + 1) * 0.3; c.position.x += Math.sin(t * 5 + i) * 0.08; }
        else if (cr.action === 'sorak') { c.userData.armR.rotation.z = 2.7 + Math.sin(ph) * 0.2; c.userData.armL.rotation.z = -2.7 - Math.sin(ph) * 0.2; c.position.y += Math.abs(Math.sin(ph * 0.9)) * 0.12 * (cr.spot.scale || 1); }
        else if (cr.action === 'lari') { const dir = cr.spot.run || [0, 0, -1]; const sp = 2.2 * (cr.spot.scale || 1); c.position.x += dir[0] * el * sp; c.position.z += dir[2] * el * sp; c.position.y += (cr.spot.runY ? cr.spot.runY(c.position.x, c.position.z) : 0) + Math.abs(Math.sin(ph * 1.2)) * 0.08 * (cr.spot.scale || 1); c.userData.armR.rotation.z = 0.8 + Math.sin(ph * 1.2) * 0.6; c.userData.armL.rotation.z = -0.8 + Math.sin(ph * 1.2 + 3) * 0.6; }
        else if (cr.action === 'serbu') { const dir = cr.spot.run || [1, 0, 0]; const sp = 3.2 * (cr.spot.scale || 1); c.position.x += dir[0] * el * sp; c.position.z += dir[2] * el * sp; c.position.y += (cr.spot.runY ? cr.spot.runY(c.position.x, c.position.z) : 0) + Math.abs(Math.sin(ph * 1.4)) * 0.1 * (cr.spot.scale || 1); c.userData.armR.rotation.z = 2.0 + Math.sin(ph * 1.4) * 0.25; c.userData.armL.rotation.z = -0.9 + Math.sin(ph * 1.4 + 3) * 0.5; }
        else if (cr.action === 'bertarung') { const sw = Math.sin(t * 7 + i * 2); c.userData.armR.rotation.z = 1.4 + sw * 0.9; c.userData.armL.rotation.z = -0.6; c.position.x += Math.sin(t * 3.5 + i) * 0.15; }
        else if (cr.action === 'menatap') { c.userData.armR.rotation.z = i % 2 ? 1.2 : 0.3; }
      });
      cr.notes.forEach((n, i) => { const A = cr.list[i % cr.list.length].position; const q = ((t * 0.45 + i * 0.37) % 1 + 1) % 1; const sc = cr.spot.scale || 1; n.position.set(A.x + Math.sin(t * 2 + i) * 0.3 * sc, A.y + (1.7 + q * 1.4) * sc, A.z + 0.2); n.scale.setScalar(Math.max(0.01, Math.sin(q * Math.PI)) * sc); });
    }
    // signs
    for (const [k, arr] of Object.entries(signs)) arr.forEach((m) => { const on = k === key && t >= m.userData.at - 0.05; m.visible = on; if (on) { m.scale.setScalar(Math.max(0.001, ease(t, m.userData.at - 0.05, m.userData.at + 0.25))); m.quaternion.copy(camera.quaternion); } });
  };

  const lightFor = (key) => {
    const s = SHOTCFG[key]; const api = instances[s._sig].api;
    let L = api.light ? api.light(key) : 'siang';
    if (typeof L === 'string') L = {preset: L};
    return {...(LIGHTS[L.preset] || LIGHTS.siang), pt: L.pt || null, name: L.preset};
  };
  return {group: W, update, CURVES, PLAN, SHAKE, FLASH, DIM, lightFor};
}

// camera keys from a focus {p,l} and a motion name
function motionKeys(F, F2, motion) {
  const p = v3(F.p), l = v3(F.l); const d = p.clone().sub(l); const len = d.length();
  const side = new THREE.Vector3().crossVectors(d, new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar(len * 0.22);
  const K = (pp, ll) => ({p: [pp.x, Math.max(0.35, pp.y), pp.z], l: [ll.x, ll.y, ll.z]});
  const rot = (ang) => { const q = d.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ang); return l.clone().add(q); };
  switch (motion) {
    case 'pull': return [K(l.clone().add(d.clone().multiplyScalar(0.85)), l), K(l.clone().add(d.clone().multiplyScalar(1.05)).add(side.clone().multiplyScalar(0.2)), l), K(l.clone().add(d.clone().multiplyScalar(1.3)).add(side.clone().multiplyScalar(0.3)), l)];
    case 'orbit': return [K(rot(-0.32), l), K(rot(0), l), K(rot(0.32), l)];
    case 'pan': return [K(p.clone().sub(side), l.clone().sub(side.clone().multiplyScalar(0.7))), K(p.clone(), l.clone()), K(p.clone().add(side), l.clone().add(side.clone().multiplyScalar(0.7)))];
    case 'rise': return [K(p.clone().add(new THREE.Vector3(0, -len * 0.25, 0)), l.clone().add(new THREE.Vector3(0, -len * 0.08, 0))), K(p.clone().add(new THREE.Vector3(0, -len * 0.05, 0)), l), K(p.clone().add(new THREE.Vector3(0, len * 0.15, 0)), l.clone().add(new THREE.Vector3(0, len * 0.04, 0)))];
    case 'drop': return [K(p.clone().add(new THREE.Vector3(0, len * 0.35, 0)), l), K(p.clone().add(new THREE.Vector3(0, len * 0.12, 0)), l), K(p.clone(), l)];
    case 'static': return [K(p.clone().add(side.clone().multiplyScalar(-0.06)), l), K(p.clone(), l), K(l.clone().add(d.clone().multiplyScalar(0.94)).add(side.clone().multiplyScalar(0.06)), l)];
    case 'travel': if (F2) { const p2 = v3(F2.p), l2 = v3(F2.l); const pm = p.clone().lerp(p2, 0.5).add(new THREE.Vector3(0, p.distanceTo(p2) * 0.15, 0)); return [K(p, l), K(pm, l.clone().lerp(l2, 0.5)), K(p2, l2)]; } // falls through
    default: return [K(l.clone().add(d.clone().multiplyScalar(1.32)).add(side.clone().multiplyScalar(0.25)), l), K(l.clone().add(d.clone().multiplyScalar(1.12)).add(side.clone().multiplyScalar(0.1)), l), K(p, l)];
  }
}

// ---------------------------------------------------------------- camera + global effects (used by Full.jsx)
function warpU(T, t) {
  const n = T.length; if (t <= T[0]) return 0; if (t >= T[n - 1]) return 1;
  const sec = []; for (let i = 0; i < n - 1; i++) sec.push((1 / (n - 1)) / (T[i + 1] - T[i]));
  const m = [0]; for (let i = 1; i < n - 1; i++) m.push(2 * sec[i - 1] * sec[i] / (sec[i - 1] + sec[i])); m.push(0);
  let i = 0; while (t > T[i + 1]) i++;
  const h = T[i + 1] - T[i], x = (t - T[i]) / h, x2 = x * x, x3 = x2 * x;
  return (2 * x3 - 3 * x2 + 1) * (i / (n - 1)) + (x3 - 2 * x2 + x) * h * m[i] + (-2 * x3 + 3 * x2) * ((i + 1) / (n - 1)) + (x3 - x2) * h * m[i + 1];
}
export function shakeAt(t) { let a = 0; for (const e of getWorld().SHAKE) { const d = t - e.t; if (d >= 0 && d < e.dur) a = Math.max(a, e.amp * Math.pow(1 - d / e.dur, 2)); } return a; }
export function flashAt(t) { let f = 0; for (const e of getWorld().FLASH) { const d = t - e.t; if (d >= 0 && d < 0.5) f = Math.max(f, e.f * (1 - d / 0.5)); } return f; }
export function dimAt(t) { let f = 0; for (const e of getWorld().DIM) if (t >= e.t && t < e.end) f = Math.max(f, 0.42 * Math.min(1, (t - e.t) / 0.6)); return f; }
export function cameraAt(t) {
  const W = getWorld(); const k = shotAt(t); const C = W.CURVES[k];
  const u = warpU(C.T, t);
  const pos = C.p.getPointAt(u), look = C.l.getPointAt(u);
  const sh = shakeAt(t);
  if (sh > 0) { const d = pos.distanceTo(look) / 8; pos.x += Math.sin(t * 61) * sh * d; pos.y += Math.sin(t * 47 + 1) * sh * 0.8 * d; look.x += Math.sin(t * 53 + 2) * sh * 2 * d; look.y += Math.sin(t * 37) * sh * 2 * d; }
  return {key: k, pos, look, anchor: W.PLAN[k].anchor};
}
export function dipAt(t) { let o = 0; KEYS.forEach((k, i) => { if (i === 0 || SHOTCFG[k].continue) return; const d = Math.abs(t - CUTS[i]); if (d < 0.2) o = Math.max(o, 1 - d / 0.2); }); return o; }
