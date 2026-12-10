import * as THREE from 'three';
import { initHeight, H, T, buildTerrain, buildSea, buildSky, isLand, slope } from './terrain.js';
import { initPeople, Figure, clipNames, CLIP_SPEED } from './people.js';
import { buildWorld, PLACES, blocked } from './world.js';
import * as P from './props.js';
import { Model } from './model.js';
import { Hud } from './hud.js';

const $ = id => document.getElementById(id);
const qs = new URLSearchParams(location.search);
const lowPower = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || qs.has('low');

// ------------------------------------------------------------------ assets
function loadPak() {
  const b64 = $('pak').textContent.trim(), bin = atob(b64), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return { buf: u8.buffer, man: JSON.parse($('pakman').textContent) };
}

export const G = {
  scene: null, camera: null, renderer: null, lowPower,
  time: 0, simRate: 1, fast: false,
  mode: 'ship',             // ship | boat | foot
  cook: null,               // Figure
  ship: null, ship2: null, boat: null,
  shipS: { x: 0, z: 0, hdg: 0, v: 0, sail: 0.6, anchored: false },
  boatS: { x: 0, z: 0, hdg: 0, v: 0, beached: false },
  foot: { x: 0, z: 0, hdg: 0, v: 0, run: false },
  cam: { yaw: 0.6, pitch: 0.32, dist: 90, want: { ship: 90, boat: 22, foot: 8 }, tx: 0, ty: 0, tz: 0, map: false, mapT: 0 },
  input: { fx: 0, fz: 0, run: false, keys: {} },
  sun: null, hemi: null, seaMat: null, sky: null,
  figures: [], puffs: []
};

const _v = new THREE.Vector3();

function boot() {
  const pak = loadPak();
  initHeight(pak); initPeople(pak);
  const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: !lowPower, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPower ? 1.5 : 2));
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xbcd6e4, 900, 9000);
  const camera = new THREE.PerspectiveCamera(52, 1, 0.5, 30000);
  G.scene = scene; G.camera = camera; G.renderer = renderer;
  G.hemi = new THREE.HemisphereLight(0xcfe4f4, 0x4a4436, 1.15); scene.add(G.hemi);
  G.sun = new THREE.DirectionalLight(0xfff0d0, 2.0); scene.add(G.sun);
  buildTerrain(scene, lowPower); G.seaMat = buildSea(scene); G.sky = buildSky(scene);
  G.world = buildWorld(scene, lowPower);

  // the ships
  G.ship = P.makeShip(33.7, 10.7, 'Resolution'); scene.add(G.ship);
  G.ship2 = P.makeShip(27.9, 8.6, 'Discovery'); scene.add(G.ship2);
  G.boat = P.makeBoat(); scene.add(G.boat);
  const e = PLACES.entry, a = PLACES.anchor;
  Object.assign(G.shipS, { x: e.x, z: e.z, hdg: Math.atan2(a.z - e.z, a.x - e.x), v: 2.4, sail: 0.8 });
  G.ship2S = { x: e.x - 260, z: e.z + 120, hdg: G.shipS.hdg, v: 2.3, anchored: false };

  Model.init(G); Hud.init(G, Model);
  resize(); window.addEventListener('resize', resize);
  bindInput();
  $('loadMsg').textContent = '';
  if (qs.has('auto')) start();
  let last = performance.now();
  function frame(now) {
    const raw = Math.min(0.1, (now - last) / 1000); last = now;
    tick(raw);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.cookModel = { G, Model, PLACES, H, Hud, THREE, sim(sec, step = 0.1) { for (let t = 0; t < sec; t += step) { G.time += step; stepShip(step); stepBoat(step); stepFoot(step); Model.update(step, step); } } };
}

let started = false;
function start() { started = true; $('intro').classList.add('gone'); }

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  G.renderer.setSize(w, h, false); G.camera.aspect = w / h; G.camera.updateProjectionMatrix();
  Hud.resize(w, h);
}

// ------------------------------------------------------------------ input
function bindInput() {
  const K = G.input.keys;
  window.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return;
    const k = e.key.toLowerCase(); K[k] = true;
    if (k === 'tab' || k === 'l') { e.preventDefault(); if (!e.repeat) Model.flip(); }
    if (!started) { if (k === 'enter' || k === ' ') start(); return; }
    if (e.repeat) return;
    if (k === 'q') Model.engage();
    if (k === 'e') boardKey();
    if (k === 'c') Hud.toggleCodex();
    if (k === 't') setFast(!G.fast);
    if (k === 'm') G.cam.map = !G.cam.map;
    if (k === 'escape') Hud.toggleCodex(false);
  });
  window.addEventListener('keyup', e => { K[e.key.toLowerCase()] = false; });
  $('go').onclick = start;
  $('lensPuck').onclick = () => Model.flip();
  $('act').onclick = () => Model.engage();
  $('board').onclick = boardKey;
  $('bCodex').onclick = () => Hud.toggleCodex();
  $('bTime').onclick = () => setFast(!G.fast);
  $('bMap').onclick = () => { G.cam.map = !G.cam.map; };
  $('epFlip').onclick = () => Model.flip();
  $('epAgain').onclick = () => location.reload();
  // camera drag + pinch, virtual stick
  const cv = $('gl'); let drag = null, pinch = 0; const pts = new Map();
  const stick = $('stick'), nub = stick.firstElementChild; let stickId = null;
  cv.addEventListener('pointerdown', e => {
    cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (e.pointerType === 'touch' && e.clientX < window.innerWidth * 0.42 && e.clientY > window.innerHeight * 0.45 && stickId === null) {
      stickId = e.pointerId; stick.style.left = e.clientX - 55 + 'px'; stick.style.top = e.clientY - 55 + 'px'; stick.classList.add('on'); stick._o = { x: e.clientX, y: e.clientY };
    } else drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  cv.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) { Hud.pointer(e.clientX, e.clientY); return; }
    if (e.pointerId === stickId) {
      let dx = e.clientX - stick._o.x, dy = e.clientY - stick._o.y; const d = Math.hypot(dx, dy), m = 46; if (d > m) { dx *= m / d; dy *= m / d; }
      nub.style.transform = `translate(${dx}px,${dy}px)`; G.input.sx = dx / m; G.input.sy = dy / m; return;
    }
    if (pts.size === 2 && stickId === null) {
      p.x = e.clientX; p.y = e.clientY; const [a, b] = [...pts.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch) G.cam.want[G.mode] = clampDist(G.cam.want[G.mode] * pinch / d); pinch = d; return;
    }
    if (drag && drag.id === e.pointerId) {
      G.cam.yaw -= (e.clientX - drag.x) * 0.006; G.cam.pitch = Math.max(0.04, Math.min(1.45, G.cam.pitch + (e.clientY - drag.y) * 0.005));
      drag.x = e.clientX; drag.y = e.clientY;
    }
    p.x = e.clientX; p.y = e.clientY;
  });
  const up = e => { pts.delete(e.pointerId); pinch = 0; if (e.pointerId === stickId) { stickId = null; stick.classList.remove('on'); nub.style.transform = ''; G.input.sx = G.input.sy = 0; } if (drag && drag.id === e.pointerId) drag = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); G.cam.want[G.mode] = clampDist(G.cam.want[G.mode] * Math.exp(e.deltaY * 0.0012)); }, { passive: false });
}
const clampDist = d => Math.max(3.5, Math.min(5200, d));
function setFast(on) { G.fast = on; $('bTime').classList.toggle('on', on); }

// E: the one key that moves Cook between ship, boat and shore
function boardKey() {
  const s = G.shipS, b = G.boatS;
  if (Model.F.fallen) return;
  if (G.mode === 'ship') {
    if (Math.abs(s.v) > 1.2) { Hud.toast('Way on her still. Shorten sail (S) before lowering the pinnace.', 'A god does not leap from a moving ship.'); return; }
    s.anchored = true; s.v = 0; s.sail = 0; G.ship.userData.setSail(false);
    b.x = s.x + Math.sin(s.hdg) * 9; b.z = s.z - Math.cos(s.hdg) * 9; b.hdg = s.hdg; b.v = 0; b.beached = false;
    G.mode = 'boat'; Model.onLower();
  } else if (G.mode === 'boat') {
    if (Math.hypot(b.x - s.x, b.z - s.z) < 30) { G.mode = 'ship'; Model.onAboard(); return; }
    if (b.beached || H(b.x, b.z) > -1.6) { landParty(); return; }
    Hud.toast('Pull for the shore, or back to the ship.', 'The water between is neither land nor ship.');
  } else {
    if (Math.hypot(G.foot.x - b.x, G.foot.z - b.z) < 16) { G.mode = 'boat'; b.beached = false; b.v = -0.6; Model.onEmbark(); }
    else Hud.toast('The pinnace lies ' + Math.round(Math.hypot(G.foot.x - b.x, G.foot.z - b.z)) + ' m off. Walk back to her.', 'The boat is the thread back to the ship.');
  }
}
function landParty() {
  const b = G.boatS; b.beached = true; b.v = 0;
  // step ashore at the nearest dry ground ahead of the bow
  let x = b.x, z = b.z; for (let i = 0; i < 40 && H(x, z) < 0.35; i++) { x += Math.cos(b.hdg) * 1.5; z += Math.sin(b.hdg) * 1.5; }
  if (H(x, z) < 0.35) { let best = null; for (let a = 0; a < 6.283; a += 0.2) for (let r = 4; r < 60; r += 4) { const px = b.x + Math.cos(a) * r, pz = b.z + Math.sin(a) * r; if (H(px, pz) > 0.4 && (!best || r < best.r)) best = { x: px, z: pz, r }; } if (best) { x = best.x; z = best.z; } }
  G.foot.x = x; G.foot.z = z; G.foot.hdg = b.hdg; G.mode = 'foot'; Model.onLanding();
}
G.boardKey = boardKey;

// ------------------------------------------------------------------ movement
function moveInput() {
  const K = G.input.keys; let f = 0, r = 0;
  if (K.w || K.arrowup) f += 1; if (K.s || K.arrowdown) f -= 1; if (K.d || K.arrowright) r += 1; if (K.a || K.arrowleft) r -= 1;
  if (G.input.sx || G.input.sy) { r += G.input.sx; f -= G.input.sy; }
  G.input.f = f; G.input.r = r; G.input.run = !!K.shift || Math.hypot(f, r) > 1.2 || (!!(G.input.sx || G.input.sy) && Math.hypot(G.input.sx, G.input.sy) > 0.92);
}

function stepShip(dt) {
  const s = G.shipS, I = G.input;
  if (G.mode === 'ship' && !Model.F.fallen) {
    if (I.f > 0) { s.sail = Math.min(1, s.sail + dt * 0.4); if (s.anchored) { s.anchored = false; G.ship.userData.setSail(true); Model.onWeigh(); } }
    if (I.f < 0) s.sail = Math.max(0, s.sail - dt * 0.5);
    s.hdg += I.r * dt * 0.16 * Math.min(1, 0.25 + Math.abs(s.v) / 2);
  }
  // a collier under plain sail in a light trade: 6 knots at the very best
  const want = s.anchored ? 0 : s.sail * 3.1;
  s.v += (want - s.v) * Math.min(1, dt * 0.12);
  const nx = s.x + Math.cos(s.hdg) * s.v * dt, nz = s.z + Math.sin(s.hdg) * s.v * dt;
  const ahead = H(nx + Math.cos(s.hdg) * 22, nz + Math.sin(s.hdg) * 22);
  if (ahead > -6) { if (s.v > 0.3) Hud.toast('Shoal water under the forefoot. She will not go closer.', 'The land does not let the great canoe touch it.'); s.v = Math.min(s.v, 0); s.sail = Math.min(s.sail, 0.1); }
  else { s.x = nx; s.z = nz; }
  const roll = Math.sin(G.time * 0.7) * 0.025 + Math.sin(G.time * 1.13) * 0.012;
  G.ship.position.set(s.x, Math.sin(G.time * 0.6) * 0.2, s.z); G.ship.rotation.set(roll, -s.hdg, Math.sin(G.time * 0.5) * 0.012);
  // Discovery keeps company
  const d = G.ship2S, a2 = PLACES.anchor2;
  if (!d.anchored) {
    const tx = s.anchored ? a2.x : s.x - Math.cos(s.hdg) * 230 - Math.sin(s.hdg) * 110, tz = s.anchored ? a2.z : s.z - Math.sin(s.hdg) * 230 + Math.cos(s.hdg) * 110;
    const dd = Math.hypot(tx - d.x, tz - d.z), th = Math.atan2(tz - d.z, tx - d.x);
    let dh = th - d.hdg; while (dh > Math.PI) dh -= 6.283; while (dh < -Math.PI) dh += 6.283;
    d.hdg += Math.max(-0.2 * dt, Math.min(0.2 * dt, dh));
    d.v += ((dd > 30 ? Math.min(3, 0.6 + dd / 60) : 0) - d.v) * Math.min(1, dt * 0.2);
    if (H(d.x + Math.cos(d.hdg) * 30, d.z + Math.sin(d.hdg) * 30) < -6) { d.x += Math.cos(d.hdg) * d.v * dt; d.z += Math.sin(d.hdg) * d.v * dt; }
    if (s.anchored && dd < 34) { d.anchored = true; d.v = 0; G.ship2.userData.setSail(false); }
  } else if (!s.anchored && Math.hypot(s.x - d.x, s.z - d.z) > 320) { d.anchored = false; G.ship2.userData.setSail(true); }
  G.ship2.position.set(d.x, Math.sin(G.time * 0.55 + 1) * 0.2, d.z); G.ship2.rotation.set(Math.sin(G.time * 0.66 + 2) * 0.025, -d.hdg, 0);
}

function stepBoat(dt) {
  const b = G.boatS, I = G.input, s = G.shipS;
  if (G.mode === 'ship') { b.x = s.x + Math.sin(s.hdg) * 8; b.z = s.z - Math.cos(s.hdg) * 8; b.hdg = s.hdg; G.boat.visible = s.anchored; }
  else G.boat.visible = true;
  if (G.mode === 'boat' && !Model.F.fallen) {
    // six oars: 2.6 m/s (5 knots) flat out
    const want = I.f * (I.f > 0 ? 2.6 : 1.0);
    b.v += (want - b.v) * Math.min(1, dt * 0.9);
    b.hdg += I.r * dt * 0.7 * (0.35 + Math.min(1, Math.abs(b.v)));
    const nx = b.x + Math.cos(b.hdg) * b.v * dt, nz = b.z + Math.sin(b.hdg) * b.v * dt;
    const bow = H(nx + Math.cos(b.hdg) * 3.5, nz + Math.sin(b.hdg) * 3.5);
    if (bow > -0.35 && b.v > 0) { b.v = 0; if (!b.beached) { b.beached = true; } }
    else { b.x = nx; b.z = nz; if (b.v < -0.1 || bow < -1) b.beached = false; }
  } else if (G.mode !== 'ship') b.v *= 0.9;
  const bob = (G.mode === 'ship' || !b.beached) ? Math.sin(G.time * 1.6 + b.x * 0.1) * 0.09 : 0;
  G.boat.position.set(b.x, bob + 0.05, b.z); G.boat.rotation.set(0, -b.hdg, 0);
  const ph = G.time * (1.2 + Math.abs(b.v) * 0.9);
  for (const o of G.boat.userData.oars.children) { o.rotation.y = Math.sin(ph) * 0.5 * Math.min(1, Math.abs(b.v) + 0.15) * o.userData.s; o.rotation.x = Math.cos(ph) * 0.12 * o.userData.s; }
}

function stepFoot(dt) {
  const f = G.foot, I = G.input, c = G.cook;
  if (G.mode !== 'foot') return;
  let moving = 0;
  if (!Model.F.fallen && !Model.F.rite && (I.f || I.r)) {
    // camera-relative heading
    const cy = G.cam.yaw, fx = -Math.sin(cy), fz = -Math.cos(cy), rx = Math.cos(cy), rz = -Math.sin(cy);
    const dx = fx * I.f + rx * I.r, dz = fz * I.f + rz * I.r, m = Math.hypot(dx, dz) || 1;
    const th = Math.atan2(dz / m, dx / m); let dh = th - f.hdg; while (dh > Math.PI) dh -= 6.283; while (dh < -Math.PI) dh += 6.283;
    f.hdg += Math.max(-6 * dt, Math.min(6 * dt, dh));
    // a man in shoes on lava: 1.4 m/s walking, 3.4 at a run, slower uphill
    let sp = I.run ? 3.4 : 1.4;
    const ahead = H(f.x + Math.cos(f.hdg) * 1.2, f.z + Math.sin(f.hdg) * 1.2) - H(f.x, f.z);
    sp *= Math.max(0.3, Math.min(1.05, 1 - (ahead / 1.2) * 1.3));
    if (Model.F.hostage && !Model.F.hostage.sitting) sp = Math.min(sp, 1.1);
    f.v += (sp - f.v) * Math.min(1, dt * 6);
    const nx = f.x + Math.cos(f.hdg) * f.v * dt, nz = f.z + Math.sin(f.hdg) * f.v * dt, nh = H(nx, nz);
    if (nh > -0.9 && (nh - H(f.x, f.z)) / (f.v * dt + 1e-6) < 1.6 && !blocked(nx, nz)) { f.x = nx; f.z = nz; }
    moving = f.v;
  } else f.v = 0;
  f.moving = moving;
}

function groundY(x, z) { return Model.standY(x, z); }
G.groundY = groundY;

// ------------------------------------------------------------------ camera, light, frame
function stepCamera(dt) {
  const c = G.cam; let tx, ty, tz;
  if (G.mode === 'ship') { tx = G.shipS.x; tz = G.shipS.z; ty = 9; }
  else if (G.mode === 'boat') { tx = G.boatS.x; tz = G.boatS.z; ty = 1.6; }
  else { tx = G.foot.x; tz = G.foot.z; ty = groundY(tx, tz) + 1.55; }
  const k = Math.min(1, dt * 5); c.tx += (tx - c.tx) * k; c.ty += (ty - c.ty) * k; c.tz += (tz - c.tz) * k;
  c.mapT += ((c.map ? 1 : 0) - c.mapT) * Math.min(1, dt * 3);
  c.dist += ((c.want[G.mode] || 90) - c.dist) * Math.min(1, dt * 2.5);
  const minD = G.mode === 'ship' ? 45 : G.mode === 'boat' ? 9 : 3.5;
  const dist = Math.max(minD, c.dist) * (1 - c.mapT) + 3400 * c.mapT, pitch = c.pitch * (1 - c.mapT) + 1.5 * c.mapT;
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  let px = c.tx + Math.sin(c.yaw) * cp * dist, pz = c.tz + Math.cos(c.yaw) * cp * dist, py = c.ty + sp * dist;
  const gy = Math.max(0, H(px, pz)) + 1.2; if (py < gy) py = gy;
  G.camera.position.set(px, py, pz); G.camera.lookAt(c.tx + (c.mapT * 300), c.ty, c.tz - c.mapT * 300);
  G.camera.near = dist > 400 ? 8 : 0.4; G.camera.far = 30000; G.camera.updateProjectionMatrix();
  G.camDist = dist;
  G.scene.fog.near = 900 + dist * 1.2; G.scene.fog.far = 9000 + dist * 4;
}

function stepLight() {
  // sun for 19.5° N in late January; the model day is compressed, the sky follows it
  const day = Model.F.day, f = day - Math.floor(day); // 0 = 06:00
  const ang = f * Math.PI * 2, el = Math.sin(ang), az = ang;
  const sunY = el, dayK = Math.max(0, Math.min(1, el * 3 + 0.25)), dusk = Math.max(0, 1 - Math.abs(el) * 3.5);
  const dir = _v.set(Math.cos(az) * 0.9, Math.max(0.08, sunY), 0.45).normalize();
  G.sun.position.copy(dir).multiplyScalar(1000); G.sun.intensity = 0.15 + 1.35 * dayK;
  G.sun.color.setRGB(1, 0.94 - 0.3 * dusk, 0.82 - 0.5 * dusk);
  G.hemi.intensity = 0.32 + 0.5 * dayK;
  const sky = G.sky.mat.uniforms;
  sky.uTop.value.setRGB(0.04 + 0.21 * dayK, 0.07 + 0.43 * dayK, 0.16 + 0.61 * dayK);
  sky.uHor.value.setRGB(0.12 + 0.69 * dayK + 0.2 * dusk * dayK, 0.14 + 0.75 * dayK - 0.05 * dusk, 0.22 + 0.71 * dayK - 0.25 * dusk);
  sky.uSun.value.set(Math.cos(az) * 0.9, sunY, 0.45); sky.uNight.value = 1 - dayK;
  G.scene.fog.color.copy(sky.uHor.value);
  const su = G.seaMat.uniforms; su.uSky.value.copy(sky.uHor.value); su.uSunDir.value.copy(dir); su.uLight.value = 0.3 + 0.7 * dayK; su.uTime.value = G.time;
  G.sky.sky.position.copy(G.camera.position);
  G.dayK = dayK;
}

function tick(raw) {
  if (!started) { G.cam.yaw += raw * 0.02; }
  moveInput();
  const rate = (G.fast ? 8 : 1) * (started ? 1 : 0.6);
  const steps = G.fast ? 4 : 1, dt = raw * rate / steps;
  for (let i = 0; i < steps; i++) {
    G.time += dt;
    stepShip(dt); stepBoat(dt); stepFoot(dt);
    Model.update(dt, raw / steps);
  }
  Model.animate(raw * (G.fast ? 2.5 : 1));
  stepCamera(raw); stepLight();
  G.renderer.render(G.scene, G.camera);
  Hud.frame(raw);
}

try { boot(); } catch (err) { console.error(err); const m = document.getElementById('loadMsg'); if (m) m.textContent = 'Could not start: ' + err.message; }
