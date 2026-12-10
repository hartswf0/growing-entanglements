// Skinned human figures (Anny / MakeHuman CC0 mesh) driven by Mesh2Motion CC0 clips baked onto their rig.
// Dress is painted per vertex from the rest pose, with a few rigid pieces hung on bones.
import * as THREE from 'three';

const KEEP = /^(root|pelvis[LR]|upperleg0[12][LR]|lowerleg0[12][LR]|foot[LR]|spine0[1-5]|clavicle[LR]|shoulder01[LR]|upperarm0[12][LR]|lowerarm0[12][LR]|wrist[LR]|neck0[1-3]|head)$/;
const BODIES = {};
let BAKE = null, CLIPS = {}, FPS = 24, MAN_HIP = 0.925;
export const CLIP_SPEED = { walk: 1.3, 'walk-relaxed': 1.1, 'walk-carry': 1.05, 'walk-cautious': 0.75, 'crouch-walk': 0.9, jog: 3.0, sprint: 5.2, 'tired-hunched': 0.8, push: 0.6 };

export function initPeople(pak) {
  const man = pak.man; FPS = man.fps; MAN_HIP = man.hipY; BAKE = man.bakeBones;
  for (const [name, p] of Object.entries(man.people)) {
    // drop finger, toe and eye bones: their weights fall to the nearest kept ancestor
    const remap = [], keepIdx = [];
    p.bones.forEach((b, i) => {
      if (KEEP.test(b.n)) { remap[i] = keepIdx.length; keepIdx.push(i); }
      else { let a = b.p; while (a >= 0 && !KEEP.test(p.bones[a].n)) a = p.bones[a].p; remap[i] = -1 - a; }
    });
    const final = remap.map(r => r >= 0 ? r : remap[-1 - r]);
    const worldT = p.bones.map(() => [0, 0, 0]);
    p.bones.forEach((b, i) => { const pp = b.p >= 0 ? worldT[b.p] : [0, 0, 0]; worldT[i] = [pp[0] + b.t[0], pp[1] + b.t[1], pp[2] + b.t[2]]; });
    const bones = keepIdx.map(i => {
      const b = p.bones[i]; let a = b.p; while (a >= 0 && !KEEP.test(p.bones[a].n)) a = p.bones[a].p;
      const pw = a >= 0 ? worldT[a] : [0, 0, 0], w = worldT[i];
      return { n: b.n, p: a >= 0 ? final[a] : -1, t: [w[0] - pw[0], w[1] - pw[1], w[2] - pw[2]], w };
    });
    const n = p.pos[1] / 3;
    const pos = new Float32Array(pak.buf, p.pos[0], p.pos[1]);
    const nor8 = new Int8Array(pak.buf, p.nor[0], p.nor[1]), jt = new Uint8Array(pak.buf, p.jt[0], p.jt[1]), wt = new Uint8Array(pak.buf, p.wt[0], p.wt[1]);
    const nor = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) nor[i] = nor8[i] / 127;
    const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), dom = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      let best = -1, bw = -1;
      for (let k = 0; k < 4; k++) { const j = final[jt[i * 4 + k]], w = wt[i * 4 + k] / 255; si[i * 4 + k] = j; sw[i * 4 + k] = w; if (w > bw) { bw = w; best = j; } }
      dom[i] = best;
    }
    const idx = new Uint16Array(pak.buf, p.idx[0], p.idx[1]);
    BODIES[name] = { name, bones, pos, nor, si, sw, dom, idx, n, minY: p.minY, height: p.maxY - p.minY, hipY: bones[0].w[1], geo: {} };
  }
  for (const [name, c] of Object.entries(man.clips)) {
    CLIPS[name] = { n: c.n, dur: c.dur, q: new Int16Array(pak.buf, c.q[0], c.q[1]), p: new Float32Array(pak.buf, c.p[0], c.p[1]) };
  }
}
export const clipNames = () => Object.keys(CLIPS);

// ---------------------------------------------------------------- dress
const SKIN_HI = [[0.50, 0.33, 0.22], [0.56, 0.37, 0.25], [0.45, 0.29, 0.19], [0.60, 0.41, 0.28]];
const SKIN_BR = [[0.84, 0.66, 0.54], [0.80, 0.60, 0.48], [0.88, 0.70, 0.58]];
export const OUTFITS = {
  // Hawaiian
  malo:     { skin: SKIN_HI, hair: [0.05, 0.04, 0.04], malo: [0.86, 0.80, 0.66] },
  maloRed:  { skin: SKIN_HI, hair: [0.05, 0.04, 0.04], malo: [0.66, 0.12, 0.10] },
  pau:      { skin: SKIN_HI, hair: [0.05, 0.04, 0.04], pau: [0.82, 0.70, 0.46], longHair: 1 },
  pauRed:   { skin: SKIN_HI, hair: [0.05, 0.04, 0.04], pau: [0.70, 0.16, 0.12], longHair: 1 },
  kahuna:   { skin: SKIN_HI, hair: [0.75, 0.75, 0.72], malo: [0.95, 0.94, 0.88], kihei: [0.95, 0.94, 0.88] },
  koa:      { skin: SKIN_HI, hair: [0.05, 0.04, 0.04], malo: [0.40, 0.26, 0.14] },
  // British
  officer:  { skin: SKIN_BR, hair: [0.30, 0.22, 0.16], coat: [0.10, 0.14, 0.30], facing: [0.93, 0.92, 0.86], breeches: [0.93, 0.92, 0.86], stockings: [0.92, 0.92, 0.9], shoes: [0.06, 0.06, 0.06] },
  marine:   { skin: SKIN_BR, hair: [0.24, 0.18, 0.12], coat: [0.72, 0.10, 0.09], facing: [0.95, 0.95, 0.92], belts: 1, breeches: [0.94, 0.94, 0.9], stockings: [0.10, 0.10, 0.10], shoes: [0.05, 0.05, 0.05] },
  seaman:   { skin: SKIN_BR, hair: [0.20, 0.15, 0.10], coat: [0.80, 0.78, 0.70], shortSleeve: 1, breeches: [0.72, 0.68, 0.58], long: 1, shoes: null },
  seamanBlue: { skin: SKIN_BR, hair: [0.35, 0.25, 0.14], coat: [0.20, 0.27, 0.42], breeches: [0.78, 0.74, 0.64], long: 1, shoes: null },
  astronomer: { skin: SKIN_BR, hair: [0.82, 0.82, 0.8], coat: [0.30, 0.24, 0.18], facing: [0.9, 0.88, 0.8], breeches: [0.2, 0.18, 0.16], stockings: [0.9, 0.9, 0.88], shoes: [0.06, 0.06, 0.06] }
};

function paint(body, outfit, variant) {
  const key = outfit + ':' + variant;
  if (body.geo[key]) return body.geo[key];
  const O = OUTFITS[outfit], B = body.bones, n = body.n, col = new Float32Array(n * 3);
  const skin = O.skin[variant % O.skin.length], H = body.height, y0 = body.minY, hip = body.hipY;
  const headY = B.find(b => b.n === 'head').w[1];
  const set = (i, c, k = 1) => { col[i * 3] = c[0] * k; col[i * 3 + 1] = c[1] * k; col[i * 3 + 2] = c[2] * k; };
  for (let i = 0; i < n; i++) {
    const x = body.pos[i * 3], y = body.pos[i * 3 + 1], z = body.pos[i * 3 + 2], bn = B[body.dom[i]].n;
    const sh = 0.92 + 0.08 * Math.sin(y * 40 + x * 31);
    set(i, skin, sh);
    const arm = /arm|wrist/.test(bn), uleg = /upperleg/.test(bn), lleg = /lowerleg/.test(bn), foot = /foot/.test(bn), head = bn === 'head', torso = !(arm || uleg || lleg || foot || head || /neck/.test(bn));
    // hair: crown and back of the skull
    if (head && (y > headY + 0.105 || (z < -0.035 && y > headY + 0.02))) set(i, O.hair, sh);
    if (O.longHair && (head || /neck/.test(bn) || bn === 'spine01' || bn === 'spine02') && z < -0.05 && y > headY - 0.22 && Math.abs(x) < 0.13) set(i, O.hair, sh);
    if (head && y > headY + 0.035 && y < headY + 0.075 && z > 0.07 && Math.abs(Math.abs(x) - 0.032) < 0.016) set(i, [0.06, 0.05, 0.05]); // eyes
    if (O.malo && (torso || uleg) && y > hip - 0.16 && y < hip + 0.09) set(i, O.malo, sh);
    if (O.malo && uleg && y > hip - 0.36 && Math.abs(x) < 0.07 && z > 0.02) set(i, O.malo, sh * 0.94); // front flap
    if (O.pau && (torso || uleg) && y < hip + 0.10 && y > hip - 0.46) set(i, O.pau, 0.9 + 0.1 * Math.sign(Math.sin(y * 70)));
    if (O.kihei && torso && y > hip + 0.05 && (x > -0.02 || z < 0)) set(i, O.kihei, sh);
    if (O.coat) {
      if (torso && y > hip - 0.08) set(i, O.coat, sh);
      if (arm && !(O.shortSleeve && /lowerarm/.test(bn))) set(i, O.coat, sh);
      if (O.facing && torso && z > 0.03 && Math.abs(x) < 0.03 && y > hip + 0.02) set(i, O.facing);
      if (O.belts && torso && z > 0 && y > hip + 0.05 && Math.abs(Math.abs(x) - (y - hip) * 0.28) < 0.022) set(i, [0.96, 0.96, 0.94]);
      if (O.breeches && uleg && y < hip - 0.02) set(i, O.breeches, sh);
      if (O.breeches && (torso) && y <= hip - 0.08) set(i, O.breeches, sh);
      if (lleg) { if (O.long) { if (y > y0 + 0.2) set(i, O.breeches, sh); } else if (O.stockings) set(i, O.stockings, sh); }
      if (foot && O.shoes) set(i, O.shoes);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(body.pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(body.nor, 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(body.si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(body.sw, 4));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(body.idx, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.6);
  return (body.geo[key] = g);
}

const figMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const M = c => new THREE.MeshLambertMaterial({ color: c });
const MATS = { red: M(0xa81c16), yellow: M(0xe0b52c), white: M(0xf0eee4), black: M(0x121212), wood: M(0x5a3d24), dark: M(0x2c2018), iron: M(0x8f959c), hog: M(0x6b4a3c), green: M(0x4d7a34), kapa: M(0xd9cba4), gourd: M(0xb98a3e), navy: M(0x18223f), gold: M(0xc9a24a), tapa: M(0xb3201a) };
const G = {
  crest: new THREE.TorusGeometry(0.115, 0.028, 5, 10, Math.PI * 1.05), cap: new THREE.SphereGeometry(0.108, 10, 6, 0, 6.283, 0, 1.75),
  hat: new THREE.CylinderGeometry(0.2, 0.2, 0.03, 3), crown: new THREE.CylinderGeometry(0.09, 0.1, 0.09, 8),
  roundHat: new THREE.CylinderGeometry(0.17, 0.17, 0.02, 10),
  musket: new THREE.BoxGeometry(0.035, 0.035, 1.45), spear: new THREE.CylinderGeometry(0.014, 0.018, 2.6, 5), club: new THREE.CylinderGeometry(0.05, 0.02, 0.55, 6),
  dagger: new THREE.ConeGeometry(0.03, 0.42, 4), staff: new THREE.CylinderGeometry(0.016, 0.016, 1.9, 5), ball: new THREE.SphereGeometry(0.09, 7, 5),
  hog: new THREE.SphereGeometry(0.2, 8, 6), bundle: new THREE.SphereGeometry(0.16, 7, 5), plank: new THREE.BoxGeometry(0.12, 0.05, 1.6),
  cloak: (() => { const g = new THREE.CylinderGeometry(0.2, 0.42, 0.95, 10, 3, true, Math.PI * 0.28, Math.PI * 1.44); g.translate(0, -0.42, 0); return g; })(),
  shortCloak: (() => { const g = new THREE.CylinderGeometry(0.2, 0.33, 0.5, 10, 2, true, Math.PI * 0.3, Math.PI * 1.4); g.translate(0, -0.2, 0); return g; })(),
  paddle: (() => { const g = new THREE.CylinderGeometry(0.016, 0.016, 1.3, 5); return g; })(), blade: new THREE.BoxGeometry(0.16, 0.42, 0.015),
  cask: new THREE.CylinderGeometry(0.13, 0.13, 0.34, 8)
};
G.hog.scale(1.7, 0.9, 0.9);

const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion();
let figSerial = 0;

export class Figure {
  constructor(bodyName, outfit, opts = {}) {
    const body = BODIES[bodyName]; this.body = body;
    this.id = figSerial++;
    this.group = new THREE.Group();
    this.scale = opts.scale || 1;
    this.inner = new THREE.Group(); this.inner.scale.setScalar(this.scale); this.group.add(this.inner);
    this.bones = body.bones.map(b => { const o = new THREE.Bone(); o.name = b.n; o.position.fromArray(b.t); return o; });
    body.bones.forEach((b, i) => { if (b.p >= 0) this.bones[b.p].add(this.bones[i]); });
    this.byName = {}; this.bones.forEach(b => (this.byName[b.name] = b));
    this.inner.add(this.bones[0]);
    this.mesh = new THREE.SkinnedMesh(paint(body, outfit, opts.variant ?? this.id), figMat);
    this.inner.add(this.mesh);
    this.inner.updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton(this.bones));
    this.mesh.frustumCulled = false;
    this.bakeIdx = BAKE.map(n => this.byName[n] || null);
    this.ratio = body.hipY / MAN_HIP;
    this.cur = null; this.prev = null; this.blend = 1; this.fade = 0.25;
    this.held = {}; this.lie = 0; this.sink = 0; this.paddle = 0; this.paddlePhase = Math.random() * 6;
    this.wear = {};
    this.play('idle-a');
    this.cur.t = Math.random() * 3;
  }
  _clip(name, rate, loop) { const c = CLIPS[name] || CLIPS['idle-a']; return { name, c, t: 0, rate, loop, done: false }; }
  play(name, rate = 1, fade = 0.3, loop = true) {
    if (this.cur && this.cur.name === name) { this.cur.rate = rate; this.cur.loop = loop; if (!loop && this.cur.done) { this.cur.t = 0; this.cur.done = false; } return; }
    this.prev = this.cur; this.cur = this._clip(name, rate, loop); this.blend = this.prev ? 0 : 1; this.fade = fade;
  }
  get clipName() { return this.cur.name; }
  get clipDone() { return this.cur.done; }
  _sample(st, bi, out) {
    const c = st.c, f = Math.min(c.n - 1.0001, (st.t / c.dur) * (c.n - 1)), i0 = f | 0, a = f - i0, nb = BAKE.length, q = c.q;
    let o0 = (i0 * nb + bi) * 4, o1 = o0 + nb * 4;
    let x0 = q[o0], y0 = q[o0 + 1], z0 = q[o0 + 2], w0 = q[o0 + 3], x1 = q[o1], y1 = q[o1 + 1], z1 = q[o1 + 2], w1 = q[o1 + 3];
    if (x0 * x1 + y0 * y1 + z0 * z1 + w0 * w1 < 0) { x1 = -x1; y1 = -y1; z1 = -z1; w1 = -w1; }
    out.set(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, z0 + (z1 - z0) * a, w0 + (w1 - w0) * a).normalize();
  }
  _root(st, out) {
    const c = st.c, f = Math.min(c.n - 1.0001, (st.t / c.dur) * (c.n - 1)), i0 = (f | 0) * 3, a = f - (f | 0), p = c.p, r = this.ratio, rest = this.body.bones[0].t;
    out.set(rest[0] + (p[i0] + (p[i0 + 3] - p[i0]) * a) * r, rest[1] + (p[i0 + 1] + (p[i0 + 4] - p[i0 + 1]) * a - MAN_HIP) * r, rest[2] + (p[i0 + 2] + (p[i0 + 5] - p[i0 + 2]) * a - 0.02) * r);
  }
  update(dt) {
    const adv = st => { st.t += dt * st.rate; if (st.t >= st.c.dur) { if (st.loop) st.t %= st.c.dur; else { st.t = st.c.dur - 0.001; st.done = true; } } };
    adv(this.cur);
    if (this.prev) { this.blend += dt / this.fade; if (this.blend >= 1) { this.blend = 1; this.prev = null; } }
    const k = this.blend * this.blend * (3 - 2 * this.blend);
    for (let bi = 0; bi < BAKE.length; bi++) {
      const b = this.bakeIdx[bi]; if (!b) continue;
      this._sample(this.cur, bi, _qa);
      if (this.prev) { this._sample(this.prev, bi, _qb); _qb.slerp(_qa, k); b.quaternion.copy(_qb); } else b.quaternion.copy(_qa);
    }
    const root = this.bones[0];
    this._root(this.cur, root.position);
    if (this.prev) { this._root(this.prev, _v); root.position.lerpVectors(_v, root.position, k); }
    if (this.paddle > 0) { // procedural paddling over a seated pose
      this.paddlePhase += dt * 3.2; const s = Math.sin(this.paddlePhase), c = Math.cos(this.paddlePhase), w = this.paddle;
      const side = this.paddleSide || 1;
      this._add('spine03', s * 0.22 * w, 0, 0); this._add('spine01', s * 0.12 * w, 0.2 * side * w, 0);
      this._add('upperarm01L', (-0.9 + s * 0.5) * w, 0, (0.9 - 0.2 * side) * w); this._add('upperarm01R', (-0.9 + s * 0.5) * w, 0, (-0.9 - 0.2 * side) * w);
      this._add('lowerarm01L', (-0.5 + c * 0.3) * w, 0, 0); this._add('lowerarm01R', (-0.5 + c * 0.3) * w, 0, 0);
    }
    this.inner.rotation.x = -this.lie * Math.PI * 0.5;
    this.inner.position.y = this.lie * 0.18 - this.sink;
  }
  _add(name, rx, ry, rz) { const b = this.byName[name]; if (!b) return; _e.set(rx, ry, rz); _qb.setFromEuler(_e); b.quaternion.multiply(_qb); }
  place(x, y, z, heading) { this.group.position.set(x, y, z); if (heading !== undefined) this.group.rotation.y = Math.PI / 2 - heading; }

  // rigid pieces on bones -------------------------------------------------
  _attach(slot, bone, mesh) { this.drop(slot); if (!mesh) return; this.byName[bone].add(mesh); this.held[slot] = mesh; }
  drop(slot) { const m = this.held[slot]; if (m) { m.parent.remove(m); delete this.held[slot]; } }
  hold(what) {
    if (this.holding === what) return; this.holding = what; this.drop('hand'); this.drop('carry');
    if (!what) return;
    const hand = (g, m, fn) => { const o = new THREE.Mesh(g, m); fn && fn(o); this._attach('hand', 'wristR', o); };
    // long things lie along the forearm (bone x axis), so they stand upright when the arm hangs
    const bw = n => this.body.bones.find(b => b.n === n).w, wa = bw('wristR'), la = bw('lowerarm01R');
    const dir = new THREE.Vector3(la[0] - wa[0], la[1] - wa[1], la[2] - wa[2]).normalize(), up = new THREE.Vector3(0, 1, 0);
    const along = (o, x, axis) => { o.quaternion.setFromUnitVectors(axis || up, dir); o.position.copy(dir).multiplyScalar(x); o.position.z += 0.06; };
    if (what === 'musket') hand(G.musket, MATS.dark, o => along(o, 0.42, new THREE.Vector3(0, 0, 1)));
    else if (what === 'spear') hand(G.spear, MATS.wood, o => along(o, 0.55));
    else if (what === 'club') hand(G.club, MATS.wood, o => along(o, -0.3));
    else if (what === 'dagger') hand(G.dagger, MATS.iron, o => along(o, -0.26));
    else if (what === 'staff') hand(G.staff, MATS.wood, o => along(o, 0.35));
    else if (what === 'wand') { const o = new THREE.Group(), st = new THREE.Mesh(G.staff, MATS.wood), b = new THREE.Mesh(G.ball, MATS.white); b.position.y = 0.98; o.add(st, b); along(o, 0.4); this._attach('hand', 'wristR', o); }
    else if (what === 'paddle') { const o = new THREE.Group(), st = new THREE.Mesh(G.paddle, MATS.wood), b = new THREE.Mesh(G.blade, MATS.wood); b.position.y = -0.8; o.add(st, b); along(o, -0.3); this._attach('hand', 'wristR', o); }
    else {
      const map = { hog: [G.hog, MATS.hog], taro: [G.bundle, MATS.green], kapa: [G.bundle, MATS.kapa], gourd: [G.bundle, MATS.gourd], iron: [G.plank, MATS.iron], wood: [G.plank, MATS.wood], cask: [G.cask, MATS.wood], cloak: [G.bundle, MATS.red], image: [G.club, MATS.dark] }[what];
      if (map) { const o = new THREE.Mesh(map[0], map[1]); o.position.set(0, 0.05, 0.3); if (what === 'iron' || what === 'wood') o.rotation.y = 1.57; this._attach('carry', 'spine02', o); }
    }
  }
  don(what, on = true) {
    if (!!this.wear[what] === on) return;
    if (!on) { const m = this.wear[what]; m.parent.remove(m); delete this.wear[what]; return; }
    let o, bone = 'head';
    if (what === 'mahiole') { o = new THREE.Group(); const c = new THREE.Mesh(G.cap, MATS.red), t = new THREE.Mesh(G.crest, MATS.yellow); t.rotation.y = Math.PI / 2; t.rotation.z = 0; t.position.y = 0.02; o.add(c, t); o.position.set(0, 0.1, 0.01); }
    else if (what === 'tricorne') { o = new THREE.Group(); const b = new THREE.Mesh(G.hat, MATS.black), c = new THREE.Mesh(G.crown, MATS.black); c.position.y = 0.05; o.add(b, c); o.position.set(0, 0.17, 0.02); }
    else if (what === 'roundhat') { o = new THREE.Group(); const b = new THREE.Mesh(G.roundHat, MATS.dark), c = new THREE.Mesh(G.crown, MATS.dark); c.position.y = 0.05; o.add(b, c); o.position.set(0, 0.17, 0.02); }
    else if (what === 'ahuula') { o = new THREE.Mesh(G.cloak, MATS.red); const tr = new THREE.Mesh(G.shortCloak, MATS.yellow); tr.scale.setScalar(1.03); tr.position.y = -0.02; o.add(tr); o.position.set(0, 0.14, -0.01); bone = 'spine01'; }
    else if (what === 'cape') { o = new THREE.Mesh(G.shortCloak, MATS.yellow); o.position.set(0, 0.14, -0.01); bone = 'spine01'; }
    else if (what === 'kihei') { o = new THREE.Mesh(G.cloak, MATS.white); o.position.set(0, 0.14, -0.01); bone = 'spine01'; }
    else if (what === 'tapa') { o = new THREE.Mesh(G.cloak, MATS.tapa); o.scale.set(1.08, 1.0, 1.12); o.position.set(0, 0.15, -0.01); bone = 'spine01'; }
    else if (what === 'warmat') { o = new THREE.Mesh(G.shortCloak, MATS.kapa); o.scale.set(1.1, 1.3, 1.15); o.position.set(0, 0.12, 0); bone = 'spine01'; }
    if (o) { this.byName[bone].add(o); this.wear[what] = o; }
  }
  headWorld(out) { return this.byName.head.getWorldPosition(out); }
}
const _v = new THREE.Vector3(), _e = new THREE.Euler();

// a figure frozen in one pose as plain geometry (canoe crews): skinning applied once on the CPU
export function bakeStatic(bodyName, outfit, clip, t, paddling) {
  const f = new Figure(bodyName, outfit, { variant: 1 });
  f.play(clip); f.cur.t = t; if (paddling) { f.paddle = 1; f.paddlePhase = 1.2; }
  f.update(0); f.group.updateMatrixWorld(true); f.mesh.skeleton.update();
  const src = f.mesh.geometry, n = src.attributes.position.count, pos = new Float32Array(n * 3), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) { f.mesh.getVertexPosition(i, v); pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', src.attributes.color); g.setIndex(src.index); g.computeVertexNormals();
  // a paddle across the lap
  return g;
}
