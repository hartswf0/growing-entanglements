// =========================================================================
// THE CULTURAL FIELD at Kealakekua · a probabilistic cultural systems model
//
// Every person carries three coordinates (the flux-field axes):
//   s  practical 0 ↔ 1 symbolic      which account of the world weighs on them
//   c  individual 0 ↔ 1 collective   how far they act as their neighbours act
//   o  entropic 0 ↔ 1 negentropic    how sharply their choice follows its reasons
// Each act has TWO utilities, one from practical reason, one from the symbolic order.
//   p(a) ∝ exp(β(o) · [((1-s)·Up(a) + s·Us(a))·roleW(a) + bias(a)])
// and with probability ∝ c the act is copied from the people standing near.
// The British are sampled the same way, from their own two accounts.
// The lens never changes what happens; it changes which account is drawn.
// =========================================================================
import * as THREE from 'three';
import { H, T, isLand, slope, findLand, findWater } from './terrain.js';
import { Figure, CLIP_SPEED, bakeStatic } from './people.js';
import { PLACES } from './world.js';
import * as P from './props.js';
import { mark, counts } from './codex.js';

let G = null, Hud = null, BDI = null;
const R_KING = 0, R_PRIEST = 1, R_CHIEF = 2, R_WARRIOR = 3, R_COMMONER = 4, B_OFFICER = 5, B_MARINE = 6, B_SEAMAN = 7;
export const ROLE_NAME = ['Aliʻi nui', 'Kahuna of Lono', 'Aliʻi', 'Koa', 'Makaʻāinana', 'Officer', 'Marine', 'Seaman'];
const ROLE_BDI = [1, 2, 3, 4, -1, 5, 6, 6];
//                    s     c     o
const ROLE_BIAS = [[0.70, 0.80, 0.75], [0.92, 0.75, 0.88], [0.38, 0.50, 0.55], [0.55, 0.72, 0.50], [0.45, 0.45, 0.35], [0.30, 0.55, 0.80], [0.22, 0.80, 0.70], [0.10, 0.35, 0.40]];

const A_LABOR = 0, A_WATCH = 1, A_TRADE = 2, A_OFFER = 3, A_FOLLOW = 4, A_TAKE = 5, A_KAPU = 6, A_TAUNT = 7, A_STRIKE = 8, A_MUSTER = 9, A_FLEE = 10, A_CHANT = 11,
  A_PROSTRATE = 12, A_PROVIDE = 13, A_ENFORCE = 14, A_PROPHESY = 15, A_PARLEY = 16, A_DEMAND = 17, A_DISPLAY = 18, A_REVEL = 19, N_ACT = 20;
const ACT_KEY = ['labor', 'watch', 'trade', 'offer', 'follow', 'take', 'kapu', 'taunt', 'strike', 'muster', 'flee', 'chant', 'prostrate', 'provide', 'enforce', 'prophesy', 'parley', 'demand', 'display', 'revel'];
// the same act, glossed twice: [practical reason, symbolic order]
const ACT_GLOSS = [
  ['works the plots and the nets', 'keeps the ordinary round'],
  ['sizes up the strangers', 'waits for a sign'],
  ['barters a hog for iron', 'gives, and the akua gives back'],
  ['courts a powerful ally', 'lays hoʻokupu before Lono'],
  ['crowds in to look', 'walks in Lono’s procession'],
  ['makes off with iron', 'claims what the akua carries'],
  ['withholds: nothing left to sell', 'keeps kapu: the bay is closed'],
  ['jeers at guests who overstay', 'mocks a god out of season'],
  ['defends the chief with club and dagger', 'strikes down the fallen god'],
  ['arms and closes ranks', 'gathers under Kū'],
  ['runs from the muskets', 'flees the thunder'],
  ['calls the crowd to order', 'chants Lono into his place'],
  ['drops flat: to stand is death', 'kapu moe: no one stands before the sacred'],
  ['carries hogs to the camp, unasked', 'feeds Lono from the god’s own land'],
  ['clears the crowd with wand and shout', 'sets the kapu: this ground is closed'],
  ['tells the crowd what the ships are', 'recites Lono’s return from Kahiki'],
  ['steps between, palms down', 'restores the balance, the pono'],
  ['asks for iron daggers and names a price', 'asks the god for a share of his mana'],
  ['drills the spearmen where the ships can see', 'shows the feathered god to the strangers'],
  ['boxes and wrestles before a crowd', 'plays the games of Lono’s season']
];
//            labor watch trade offer follow take kapu taunt strike muster flee chant | prost provide enforce prophesy parley demand display revel
const ROLE_W = [
  [0.1, 1.0, 0.3, 1.2, 0.2, 0.0, 1.0, 0.2, 0.3, 0.8, 0.6, 0.3, 0.0, 0.0, 0.3, 0.0, 1.2, 0.9, 1.1, 0.0],
  [0.1, 0.8, 0.2, 1.4, 0.8, 0.0, 1.2, 0.4, 0.3, 0.3, 0.5, 1.6, 0.0, 0.7, 1.0, 1.3, 0.8, 0.0, 0.3, 0.0],
  [0.2, 1.0, 1.2, 0.9, 0.6, 1.3, 0.8, 1.0, 1.0, 1.2, 0.5, 0.2, 0.0, 0.0, 0.8, 0.0, 1.4, 1.4, 0.9, 0.3],
  [0.3, 1.0, 0.5, 0.5, 0.7, 0.8, 0.6, 1.2, 1.5, 1.6, 0.4, 0.2, 0.3, 0.0, 1.2, 0.0, 0.2, 0.3, 1.4, 0.9],
  [1.2, 1.0, 1.4, 1.0, 1.2, 1.0, 1.0, 0.9, 0.6, 0.3, 1.2, 0.3, 1.3, 0.6, 0.0, 0.0, 0.0, 0.0, 0.0, 1.2]
];
// thresholds: nobody raises a club, or runs, without reasons that add up
const ACT_BIAS = [0.2, 0.1, 0, 0, 0, -0.18, -0.2, -0.35, -0.7, -0.25, -0.35, 0, -0.1, -0.05, -0.25, -0.2, -0.25, -0.2, -0.3, -0.2];

const Bq_DUTY = 0, Bq_FORAGE = 1, Bq_BARTER = 2, Bq_STANDTO = 3, Bq_FIRE = 4, Bq_FLEE = 5, Bq_SURVEY = 6, Bq_REPAIR = 7, N_B = 8;
const B_KEY = ['duty', 'forage', 'barter', 'standto', 'fire', 'flee', 'survey', 'repair'];
const B_GLOSS = [
  ['stands his post', 'keeps the King’s order in a foreign place'],
  ['fills casks, cuts wood', 'treats the land as the ship’s store'],
  ['trades a nail for a hog', 'undoes the captain’s tariff, nail by nail'],
  ['closes ranks, bayonets fixed', 'shows the uniform'],
  ['fires at the man with the stone', 'answers insult with thunder'],
  ['runs for the boat', 'breaks: the line was all the magic they had'],
  ['times the moons of Jupiter', 'fixes the island on the Admiralty’s chart'],
  ['fishes the sprung mast', 'mends the thing that brought them back']
];
const B_BIAS = [0.25, 0, -0.1, -0.2, -0.75, -0.6, 0, 0];

export const DAY_SECONDS = 90;        // one model day per 90 s of real time at ×1
const EPOCH = Date.UTC(1779, 0, 17);
const PHASES = ['Initial encounter', 'Ritual integration', 'Rising tensions', 'Open conflict'];

export const F = {
  lens: 0, lensT: 0, day: 0.12, sites: [], brits: [], party: [], camp: [], water: [],
  stores: { provisions: 40, iron: 60, wood: 30, temper: 0.12 },
  cookHp: 100, cookShots: 0, cookReload: 0, fallen: false, fallenSite: null, tally: { p: 0.0001, s: 0.0001 },
  focus: null, ctx: null, rite: null, hostage: null, near: null, phase: 0,
  toastCd: 0, renown: 0, log: [], inc: {}, returned: false, leftDay: -1, cookAg: null, ptr: null
};

const clamp01 = v => v < 0 ? 0 : (v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const sigmoid = x => 1 / (1 + Math.exp(-x));
function hash01(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
function turnTo(a, b, m) { let d = b - a; while (d > Math.PI) d -= 6.2832; while (d < -Math.PI) d += 6.2832; return a + Math.max(-m, Math.min(m, d)); }
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Lono's season: Makahiki is open when the ships arrive and closes a little over two weeks later.
export function season(day) { const d = ((day % 365) + 365) % 365; return Math.max(1 - smooth(13, 19, d), smooth(285, 300, d)); }
export function dateLabel() {
  const dt = new Date(EPOCH + Math.floor(F.day) * 86400000), h = ((F.day % 1) * 24 + 6) % 24;
  return dt.getUTCDate() + ' ' + ['Jan', 'Feb', 'Mar'][dt.getUTCMonth()] + ' 1779 · ' + String(h | 0).padStart(2, '0') + ':' + String(((h % 1) * 60) | 0).padStart(2, '0');
}
const isNight = () => { const f = F.day % 1; return f > 0.52 || f < 0.0; };

function say(p, s, color, force) {
  if (!force && F.toastCd > 0) return;
  F.toastCd = 4.5;
  Hud.toast(p, s, color);
  F.log.push({ day: F.day, p, s }); if (F.log.length > 80) F.log.shift();
}

// ---------------------------------------------------------------- standing ground
export function standY(x, z) {
  const hk = PLACES.heiau;
  if (hk) {
    const dx = x - hk.x, dz = z - hk.z, c = Math.cos(hk.sea), s = Math.sin(hk.sea), lx = dx * c + dz * s, lz = -dx * s + dz * c;
    if (Math.abs(lz) < 15 && lx > -35 && lx < 25) { const g = Math.max(H(x, z), -0.9); return lx < -26 ? lerp(g, hk.y, (lx + 35) / 9) : hk.y; }
  }
  return Math.max(H(x, z), -0.9);
}

// ---------------------------------------------------------------- sites and people
function makeAgent(site, role, o = {}) {
  const b = ROLE_BIAS[role], n = F.sites.length * 100 + (site ? site.agents.length : F.brits.length) * 7 + role * 31;
  const jit = role === R_COMMONER ? 0.42 : 0.16;
  const female = !!o.female;
  const body = o.body || (female ? 'adult_f' : role === R_KING ? 'elder' : 'adult_m');
  const outfit = o.outfit || (role === R_KING ? 'maloRed' : role === R_PRIEST ? 'kahuna' : role === R_CHIEF ? (female ? 'pauRed' : 'maloRed') : role === R_WARRIOR ? 'koa' : female ? 'pau' : 'malo');
  const fig = new Figure(body, outfit, { scale: o.scale || (role === R_WARRIOR ? 1.03 : 0.96 + hash01(n + 9) * 0.07) });
  for (const w of o.wear || []) fig.don(w);
  G.scene.add(fig.group);
  const hx = o.x, hz = o.z;
  const ag = {
    site, role, name: o.name || null, fig, female, brit: role >= B_OFFICER, idx: site ? site.agents.length : F.brits.length,
    x: hx + (hash01(n) - 0.5) * 3, z: hz + (hash01(n + 1) - 0.5) * 3, hx, hz, tx: hx, tz: hz, face: hash01(n + 2) * 6.28,
    s: clamp01(b[0] + (hash01(n + 4) - 0.5) * jit), c: clamp01(b[1] + (hash01(n + 5) - 0.5) * jit), o: clamp01(b[2] + (hash01(n + 6) - 0.5) * jit),
    bs: 0, bc: b[1], bo: b[2],
    act: role >= B_OFFICER ? Bq_DUTY : role === R_PRIEST ? A_CHANT : role === R_WARRIOR ? A_WATCH : A_LABOR, think: hash01(n + 7) * 2, busy: 0, fear: 0, hitCd: 0, reload: 0,
    alive: true, hidden: false, away: !!o.away, carrying: '', shareS: 0.5, pAct: 0.5, v: 0, job: o.job || 'idle', station: o.station || null,
    prostrate: 0, hold: o.hold || '', still: 'idle-a', stillRate: 1, gest: 0
  };
  ag.bs = ag.s; if (o.s !== undefined) { ag.s = ag.bs = o.s; } if (o.c !== undefined) ag.c = ag.bc = o.c; if (o.o !== undefined) ag.o = ag.bo = o.o;
  if (ag.hold) fig.hold(ag.hold);
  (site ? site.agents : F.brits).push(ag);
  return ag;
}

function makeSite(w, id, principal) {
  const site = {
    id, name: w.name, principal, x: w.x, z: w.z, sea: w.sea, bx: w.beach.x, bz: w.beach.z,
    hx: w.heiau ? w.heiau.altar.x : w.x, hz: w.heiau ? w.heiau.altar.z : w.z, kx: w.houses[0].x, kz: w.houses[0].z,
    houses: w.houses, agents: [], canoes: [], heiau: w.heiau || null,
    S: 0.5, C: 0.5, O: 0.5, tension: 0.05, mana: 0.3, logit: -0.8, nObs: 0, ev: [], goods: 0.92, iron: 0, daggers: 0, stolen: 0,
    violence: 0, dead: 0, kapu: 0, dissonance: 0, contact: false, contactDay: -1, leftDay: -1, away: true,
    boatTaken: false, hostage: false, kingAboard: 0, shareS: 0.5, present: 0, ashore: false, camp: false, kingVisit: 0, provideT: 0, flotillaSaid: false, king: null
  };
  F.sites.push(site);
  return site;
}

function populate() {
  const [nap, kaa, keei, hon] = G.world.sites.map((w, i) => makeSite(w, i, i < 2));
  const hk = PLACES.heiau, L = hk.local;
  const house = (site, i) => site.houses[(i + 1) % site.houses.length];
  const near = (p, r, k) => { const q = findLand(p.x + Math.cos(k * 2.4) * r, p.z + Math.sin(k * 2.4) * r, 1, 30, 0.4); return q; };
  // --- Nāpōʻopoʻo: the priests of Lono
  const pAt = L(-4, 4);
  makeAgent(nap, R_PRIEST, { name: 'Kaʻōʻō', body: 'elder', wear: ['kihei'], hold: 'staff', x: pAt.x, z: pAt.z, s: 0.95, c: 0.8, o: 0.92 });
  makeAgent(nap, R_PRIEST, { name: 'Keliʻikea', wear: ['kihei'], x: L(0, -5).x, z: L(0, -5).z, s: 0.9 });
  makeAgent(nap, R_PRIEST, { name: 'Koah', body: 'elder', hold: 'wand', x: L(-30, 6).x, z: L(-30, 6).z, s: 0.72, c: 0.6, o: 0.8, scale: 0.9 });
  makeAgent(nap, R_PRIEST, { x: L(-8, -8).x, z: L(-8, -8).z, hold: 'wand' });
  makeAgent(nap, R_CHIEF, { name: 'Kanaʻina', wear: ['cape'], x: nap.kx + 6, z: nap.kz + 4 });
  for (let i = 0; i < 4; i++) { const q = near({ x: nap.kx, z: nap.kz }, 9, i); makeAgent(nap, R_WARRIOR, { x: q.x, z: q.z, hold: 'spear' }); }
  const jobs = ['net', 'kapa', 'dig', 'gather', 'water', 'sit'];
  for (let i = 0; i < (G.lowPower ? 10 : 15); i++) { const h = house(nap, i), q = near(h, 6, i); makeAgent(nap, R_COMMONER, { x: q.x, z: q.z, female: i % 3 === 1, job: jobs[i % jobs.length] }); }
  const up = PLACES.upland; for (let i = 0; i < 4; i++) { const q = findLand(up.x + (i % 2) * 40 - 20, up.z + ((i / 2) | 0) * 50 - 25, 100, 80, 0.4); makeAgent(nap, R_COMMONER, { x: q.x, z: q.z, job: i % 2 ? 'dig' : 'water', female: i === 3, farmer: true }).farmer = true; }
  // --- Kaʻawaloa: the chiefs
  const rh = kaa.houses[0];
  const king = makeAgent(kaa, R_KING, { name: 'Kalaniʻōpuʻu', wear: ['ahuula', 'mahiole'], x: rh.x + 5, z: rh.z + 3, away: true });
  kaa.king = king;
  makeAgent(kaa, R_CHIEF, { name: 'Kānekapōlei', female: true, x: rh.x + 3, z: rh.z - 4, s: 0.6, c: 0.85, away: true }).wife = true;
  makeAgent(kaa, R_CHIEF, { name: 'Palea', wear: ['cape', 'mahiole'], x: rh.x - 7, z: rh.z + 6, s: 0.3, c: 0.4, o: 0.6 });
  makeAgent(kaa, R_CHIEF, { name: 'Nuaʻa', x: rh.x + 9, z: rh.z + 9, s: 0.5 });
  makeAgent(kaa, R_PRIEST, { x: kaa.x + 4, z: kaa.z + 2, hold: 'staff' });
  for (let i = 0; i < 7; i++) { const q = near(rh, 11, i); makeAgent(kaa, R_WARRIOR, { x: q.x, z: q.z, hold: 'spear' }); }
  for (let i = 0; i < (G.lowPower ? 9 : 14); i++) { const h = house(kaa, i + 2), q = near(h, 6, i); makeAgent(kaa, R_COMMONER, { x: q.x, z: q.z, female: i % 3 === 0, job: jobs[(i + 2) % jobs.length] }); }
  // --- Keʻei and Hōnaunau
  for (const [st, n] of [[keei, 6], [hon, 7]]) {
    makeAgent(st, R_CHIEF, { x: st.kx + 4, z: st.kz + 3, wear: ['cape'] });
    if (st === hon) makeAgent(st, R_PRIEST, { x: st.x, z: st.z, hold: 'staff' });
    makeAgent(st, R_WARRIOR, { x: st.kx - 5, z: st.kz + 5, hold: 'spear' });
    for (let i = 0; i < n; i++) { const h = house(st, i), q = near(h, 6, i); makeAgent(st, R_COMMONER, { x: q.x, z: q.z, female: i % 2 === 0, job: jobs[i % jobs.length] }); }
  }
  // canoes drawn up on each beach
  for (const [site, n, nd] of [[nap, 7, 0], [kaa, 6, 3], [keei, 3, 0], [hon, 3, 0]]) {
    const ta = site.sea + Math.PI / 2;
    for (let i = 0; i < n + nd; i++) {
      const big = i >= n, off = (i - (n + nd - 1) / 2) * (big ? 9 : 5);
      let x = site.bx + Math.cos(ta) * off, z = site.bz + Math.sin(ta) * off;
      // slide to this stretch of the waterline
      for (let k = 0; k < 40 && H(x, z) < 0.3; k++) { x -= Math.cos(site.sea) * 2; z -= Math.sin(site.sea) * 2; }
      for (let k = 0; k < 40 && H(x + Math.cos(site.sea) * 2, z + Math.sin(site.sea) * 2) > 0.3; k++) { x += Math.cos(site.sea) * 2; z += Math.sin(site.sea) * 2; }
      const mesh = P.makeCanoe(big); G.scene.add(mesh);
      const crew = new THREE.Group(); mesh.add(crew);
      for (const [sx, sz] of mesh.userData.seats.slice(0, big ? 7 : 2)) { const m = new THREE.Mesh(paddlerGeo(), paddlerMat); m.position.set(sx, mesh.userData.seatY - 0.42, sz); m.rotation.y = Math.PI / 2; crew.add(m); }
      crew.visible = false;
      site.canoes.push({ x, z, hx: x, hz: z, face: site.sea + (hash01(i * 5 + site.id) - 0.5) * 0.4, state: 0, t: 2 + hash01(i * 9 + site.id) * 10, slot: i, big, cargo: 0, tradeCd: 4 + i, mesh, crew });
    }
  }
  // --- the British
  const cook = makeAgent(null, B_OFFICER, { name: 'Captain James Cook', outfit: 'officer', wear: ['tricorne'], scale: 1.07, x: 0, z: 0, s: 0.3, c: 0.3, o: 0.85 });
  cook.isCook = true; F.cookAg = cook; G.cook = cook.fig;
  const ph = makeAgent(null, B_OFFICER, { name: 'Lt Molesworth Phillips', outfit: 'marine', wear: ['tricorne'], hold: 'musket', x: 0, z: 0, station: 'party' }); F.party.push(ph);
  for (let i = 0; i < (G.lowPower ? 3 : 5); i++) F.party.push(makeAgent(null, B_MARINE, { outfit: 'marine', wear: ['tricorne'], hold: 'musket', x: 0, z: 0, station: 'party' }));
  for (let i = 0; i < 3; i++) F.water.push(makeAgent(null, B_SEAMAN, { outfit: i % 2 ? 'seaman' : 'seamanBlue', wear: i === 1 ? ['roundhat'] : [], x: 0, z: 0, station: 'water' }));
  const cp = PLACES.camp;
  F.camp.push(makeAgent(null, B_OFFICER, { name: 'Lt James King', outfit: 'officer', wear: ['tricorne'], x: cp.x + 3, z: cp.z + 2, station: 'camp', s: 0.45, o: 0.8 }));
  F.camp.push(makeAgent(null, B_OFFICER, { name: 'William Bayly, astronomer', outfit: 'astronomer', body: 'elder', x: cp.x - 3, z: cp.z - 4, station: 'camp', job: 'survey', s: 0.2 }));
  F.camp.push(makeAgent(null, B_SEAMAN, { name: 'carpenter', outfit: 'seaman', x: cp.mastAt.x + 2, z: cp.mastAt.z + 1, station: 'camp', job: 'repair' }));
  F.camp.push(makeAgent(null, B_SEAMAN, { name: 'carpenter’s mate', outfit: 'seamanBlue', x: cp.mastAt.x - 4, z: cp.mastAt.z - 1, station: 'camp', job: 'repair' }));
  for (let i = 0; i < 2; i++) F.camp.push(makeAgent(null, B_MARINE, { outfit: 'marine', wear: ['tricorne'], hold: 'musket', x: cp.x + (i ? 18 : -18), z: cp.z + (i ? -12 : 14), station: 'camp' }));
  for (const a of F.brits) { a.hidden = true; }
}

let _pgeo = null; const paddlerMat = new THREE.MeshLambertMaterial({ vertexColors: true });
function paddlerGeo() { return _pgeo || (_pgeo = bakeStatic('adult_m', 'malo', 'sitting-idle', 0.6, true)); }

// ---------------------------------------------------------------- belief: is the stranger Lono?  (cultural prior + adaptive learning)
function evidence(site, w, why) {
  // meta-learning: early evidence moves belief more than late; evidence against the current belief moves it more
  const surprise = (w * site.logit < 0) ? 1 + 0.5 * Math.min(2, Math.abs(site.logit)) : 1;
  const lr = (1.5 / (1 + 0.1 * site.nObs)) * surprise;
  site.logit = Math.max(-4, Math.min(4, site.logit + w * lr)); site.nObs++;
  site.ev.push({ day: F.day, why, w: +(w * lr).toFixed(2) }); if (site.ev.length > 14) site.ev.shift();
  mark('mech:learn'); if (surprise > 1.2) mark('mech:meta');
}
function news(src, why) { // word travels along the coast
  for (const s of F.sites) if (s !== src) { s.logit += (src.logit - s.logit) * 0.22; s.tension = clamp01(s.tension + (src.tension - s.tension) * 0.18); s.ev.push({ day: F.day, why: 'news from ' + src.name + ': ' + why, w: 0 }); if (s.ev.length > 14) s.ev.shift(); }
  mark('mech:news');
}

// ---------------------------------------------------------------- the two utilities
const _up = new Float32Array(N_ACT), _us = new Float32Array(N_ACT), _p = new Float32Array(N_ACT);
function utilities(ag, site, near, cookHere) {
  const L = season(F.day), M = site.mana, Tn = site.tension, Gd = site.goods;
  if (site.hostage && F.hostage && !ag.farmer) near = Math.max(near, F.hostage.heat); // the whole shore closes in
  const I = (F.stores.iron > 0.5 ? 1 : 0.1) * (1 - Math.min(0.75, site.iron / 60));
  const V = site.violence, fear = Math.max(ag.fear, V * 0.6), D = site.dissonance;
  const Hs = site.hostage ? 0.55 + 1.5 * (F.hostage ? F.hostage.heat : 0) : 0, Pr = site.present, K = site.kapu > 0 ? 1 : 0;
  const camp = site.camp ? 1 : 0, sacredNear = (cookHere ? near * M * L : 0) + (site.kingVisit > 0 ? 0.9 : 0);
  // practical reason
  _up[A_LABOR] = 0.55 + 0.45 * (1 - Gd) + (1 - Pr) * 0.5 - 0.6 * Hs;
  _up[A_WATCH] = 0.5 * Pr + 0.1;
  _up[A_TRADE] = Pr * (1.25 * I * Gd * (1 - Tn) - 0.8 * V) * (cookHere || camp ? 1 : 0.3);
  _up[A_OFFER] = Pr * (0.12 + (ag.role <= R_CHIEF ? 0.7 * (1 - Tn) * (1 - Math.min(1, site.iron / 30)) : 0.05));
  _up[A_FOLLOW] = Pr * 0.35 * near * (1 - V);
  _up[A_TAKE] = Pr * 1.05 * I * (1 - 0.5 * Gd) * (1 - fear) * (0.45 + 0.55 * near + 0.3 * Tn) * (cookHere || camp ? 1 : 0);
  _up[A_KAPU] = Pr * (0.15 + 0.95 * (1 - Gd) * (1 - Gd));
  _up[A_TAUNT] = Pr * 0.95 * Tn * (1 - fear);
  _up[A_STRIKE] = Pr * (1.35 * Tn * Tn + 1.5 * Hs - 1.1 * fear * (1 - ag.c)) * (0.35 + 0.65 * near);
  _up[A_MUSTER] = 0.9 * Tn + Hs;
  _up[A_FLEE] = 1.3 * fear * (1 - ag.c) + 0.15 * Tn;
  _up[A_CHANT] = 0.05;
  _up[A_PROSTRATE] = 0.9 * sacredNear * (site.kingVisit > 0 ? 1 : 0.4);
  _up[A_PROVIDE] = camp * 0.18 * (1 - Tn);
  _up[A_ENFORCE] = Pr * (0.35 * near + 0.4 * Tn) * (1 - V) + 0.5 * K;
  _up[A_PROPHESY] = Pr * 0.2;
  _up[A_PARLEY] = Pr * (2.4 * Tn * (1 - Tn) * (1 - V) * (0.4 + 0.6 * Gd) + 0.4 * (site.stolen > 0 ? 1 : 0)) - 0.6 * Hs;
  _up[A_DEMAND] = Pr * 1.1 * I * (1 - Math.min(1, site.daggers / 6)) * (0.4 + 0.6 * near) * (1 - V) * (cookHere ? 1 : 0.2);
  _up[A_DISPLAY] = Pr * (0.3 + 0.6 * Tn) * (1 - V) * 0.8;
  _up[A_REVEL] = Pr * L * 0.3 * (1 - Tn);
  // symbolic order
  _us[A_LABOR] = 0.35 * (1 - L) + (1 - Pr) * 0.3 - 0.4 * Hs;
  _us[A_WATCH] = 0.3 * Pr + 0.1;
  _us[A_TRADE] = Pr * 0.2;
  _us[A_OFFER] = Pr * (1.05 * M * L + 0.3 * M);
  _us[A_FOLLOW] = Pr * 1.4 * M * near * (0.4 + 0.6 * L);
  _us[A_TAKE] = Pr * (0.5 * (1 - M) * (1 - L) + 0.22 * M * L) * (cookHere || camp ? 1 : 0);
  _us[A_KAPU] = 1.0 * K + Pr * 0.9 * D;
  _us[A_TAUNT] = Pr * (0.9 * (1 - L) * (1 - M) * Tn + 1.1 * D * (0.4 + Tn));
  _us[A_STRIKE] = Pr * (1.7 * D * Tn + 1.9 * Hs) * (0.35 + 0.65 * near);
  _us[A_MUSTER] = 0.75 * (1 - L) * (0.3 + Tn) + Hs;
  _us[A_FLEE] = 0.7 * fear * L * M;
  _us[A_CHANT] = (ag.role === R_PRIEST ? 1.3 : 0.2 * ag.c) * (0.4 + 0.6 * Math.max(L, K));
  _us[A_PROSTRATE] = 1.5 * sacredNear;
  _us[A_PROVIDE] = camp * (1.25 * M * L + 0.5 * (site.provideT > 0 ? 1 : 0)) * (ag.role === R_PRIEST ? 0.8 : 1);
  _us[A_ENFORCE] = 0.9 * K + 0.7 * camp * M + 0.5 * (site.kingVisit > 0 ? 1 : 0);
  _us[A_PROPHESY] = Pr * (0.75 + 0.5 * D + 0.4 * (site.nObs < 6 ? 1 : 0));
  _us[A_PARLEY] = Pr * 1.3 * Tn * M * L;
  _us[A_DEMAND] = Pr * 0.25 * M * (cookHere ? 1 : 0.2);
  _us[A_DISPLAY] = Pr * 0.7 * (1 - L) + 1.3 * (site.kingVisit > 0 ? 1 : 0);
  _us[A_REVEL] = Pr * 1.0 * L * M * (1 - Tn) * (isNight() ? 0.3 : 1);
}

function decide(ag, site, near, modal, cookHere) {
  utilities(ag, site, near, cookHere);
  const w = ROLE_W[ag.role], beta = 2.2 + 4.6 * ag.o;
  let sum = 0;
  for (let a = 0; a < N_ACT; a++) { const u = ((1 - ag.s) * _up[a] + ag.s * _us[a]) * w[a] + ACT_BIAS[a]; _p[a] = w[a] <= 0 ? 0 : Math.exp(beta * u); sum += _p[a]; }
  let pick = ag.act;
  if (modal >= 0 && w[modal] > 0 && Math.random() < ag.c * 0.55) { pick = modal; mark('mech:copy'); }      // collective: do as the people near you do
  else if (Math.random() > 0.25 + 0.3 * ag.o || ag.busy <= 0) { let r = Math.random() * sum; for (let a = 0; a < N_ACT; a++) { r -= _p[a]; if (r <= 0) { pick = a; break; } } }
  ag.pAct = _p[pick] / sum;
  const es = Math.max(0, ag.s * _us[pick]), ep = Math.max(0, (1 - ag.s) * _up[pick]);
  ag.shareS = (es + ep) > 1e-4 ? es / (es + ep) : 0.5;
  if (site.present > 0.2) { F.tally.s += es; F.tally.p += ep; site.shareS = lerp(site.shareS, ag.shareS, 0.04); }
  if (pick !== ag.act) { ag.act = pick; ag.busy = 4 + Math.random() * 5; ag.carrying = ''; ag.stage = 0; if (site.present > 0.3) mark('act:' + ACT_KEY[pick]); }
  ag.hidden = false;
}

// which book would file this person where (the model's decision tree)
export function reading(ag) {
  const Pp = 1 - ag.s, I = 1 - ag.c;
  if (Pp > 0.7 && I > 0.6) return ['practical reason', 'Obeyesekere'];
  if (ag.s > 0.7 && ag.c > 0.6) return ['mythical reality', 'Sahlins'];
  return ['entangled', 'neither book alone'];
}
export function octant(ag) { return (ag.s > 0.5 ? 'S' : 'P') + (ag.c > 0.5 ? 'C' : 'I') + (ag.o > 0.5 ? 'N' : 'E'); }
export function bdiFor(ag) { const row = ag.isCook ? 0 : ROLE_BDI[ag.role]; const oc = BDI[octant(ag)]; return row >= 0 && oc ? oc.r[row] : null; }
export function glossFor(ag) { return ag.isCook ? ['commands; bargains; keeps the tariff', 'stands where the season has put him'] : ag.brit ? B_GLOSS[ag.act] : ACT_GLOSS[ag.act]; }
export function actKey(ag) { return ag.brit ? 'brit:' + B_KEY[ag.act] : 'act:' + ACT_KEY[ag.act]; }

// ---------------------------------------------------------------- events that perturb the field
function impulse(site, x, z, rad, ds, dc, dOrd) {
  for (const ag of site.agents) {
    if (!ag.alive) continue;
    const d = Math.hypot(ag.x - x, ag.z - z); if (d > rad) continue;
    const w = 1 - d / rad;
    ag.s = clamp01(ag.s + ds * w); ag.c = clamp01(ag.c + dc * w); ag.o = clamp01(ag.o + dOrd * w);
  }
}

function puff(x, y, z) { G.puffs.push({ x, y, z, t: 0 }); }
function fireAt(shooter, target, ball) {
  shooter.reload = 20; shooter.gest = 0.8;
  const y = standY(shooter.x, shooter.z) + 1.4; puff(shooter.x + Math.cos(shooter.face) * 1.2, y, shooter.z + Math.sin(shooter.face) * 1.2);
  Hud.sound('shot'); mark('brit:fire', 'mech:tech');
  let killed = 0;
  if (target && ball && Math.random() < 0.6 && target.alive) { target.alive = false; killed = 1; target.site.dead++; if (F.hostage && F.hostage.king === target) endHostage(false); }
  onGunfire(target ? target.x : shooter.x, target ? target.z : shooter.z, killed, target ? target.site : F.near, target);
}
function onGunfire(ix, iz, killed, site0, target) {
  const L = season(F.day);
  F.stores.temper = clamp01(F.stores.temper + 0.03);
  for (const site of F.sites) {
    const dSite = Math.hypot(site.x - ix, site.z - iz);
    if (dSite > 700 && site !== site0) continue;
    for (const ag of site.agents) { if (!ag.alive) continue; const d = Math.hypot(ag.x - ix, ag.z - iz); if (d < 150) { ag.fear = Math.max(ag.fear, 1 - d / 150); ag.think = Math.min(ag.think, 0.2 + Math.random() * 0.4); } }
    site.violence = 1;
    const awe = L * site.mana > 0.32 && killed === 0;
    // Bifurcation: in season, with mana, thunder confirms the god. Otherwise these are men who kill.
    impulse(site, ix, iz, 160, awe ? 0.12 : -0.14, 0.1 + 0.22 * killed, -0.28);
    site.tension = clamp01(site.tension + (awe ? 0.03 : 0.12) + 0.3 * killed);
    evidence(site, awe ? 0.25 : -0.3 - 0.9 * killed, killed ? 'a man shot dead' : awe ? 'thunder in season' : 'thunder out of season');
    if (killed > 0) {
      F.renown -= 0.15; if (target && target.role <= R_CHIEF) site.tension = clamp01(site.tension + 0.3);
      say('A' + (target && target.role === R_CHIEF ? ' chief' : 'n islander') + ' is shot dead at ' + site.name + '. The crowd does not scatter.', 'Blood on the shore of ' + site.name + '. The stranger’s mana is the mana of a killer.', '#ffb0a0', true);
      news(site, 'a killing');
    } else if (site.present > 0.3) {
      if (awe) say('A musket fired for show. The beach falls silent.', 'Thunder from the god’s own people. Lono is heard.', null);
      else say('A shot. People take cover, and take note.', 'The stranger makes thunder out of season.', null);
    }
  }
}

function endHostage(aboard) {
  const hs = F.hostage; if (!hs) return;
  const site = hs.site; site.hostage = false; F.hostage = null;
  if (aboard) {
    site.kingAboard = 120; site.boatTaken = false;
    site.tension = clamp01(site.tension * 0.6 + 0.25); evidence(site, -1.2, 'the king carried off'); site.kapu = 120;
    hs.king.hidden = true; impulse(site, site.x, site.z, 200, -0.1, 0.25, 0.1);
    say('The king is in the pinnace. The cutter will come back by nightfall.', 'The sacred chief is carried off over the water. The bay goes under kapu.', '#ffe9a8', true);
    news(site, 'the king taken');
  }
}

// ---------------------------------------------------------------- Cook's one contextual verb
function computeContext() {
  F.ctx = null;
  if (G.mode !== 'foot' || F.fallen || !F.near || F.rite) return;
  const site = F.near, c = G.foot;
  if (F.hostage) { F.ctx = { kind: 'release', label: ['Let the king go', 'Take your hands off the chief'] }; return; }
  let king = null, nearest = null, nd = 7, threat = null, td = 14, demander = null;
  for (const ag of site.agents) {
    if (!ag.alive || ag.hidden || ag.away) continue;
    const d = Math.hypot(ag.x - c.x, ag.z - c.z);
    if (ag.role === R_KING && d < 8) king = ag;
    if (ag.act === A_DEMAND && d < 7) demander = ag;
    if ((ag.act === A_STRIKE || ag.act === A_TAUNT) && d < td) { td = d; threat = ag; }
    if (d < nd && (ag.act <= A_FOLLOW || ag.act === A_CHANT || ag.act === A_PROVIDE)) { nd = d; nearest = ag; }
  }
  if (threat && site.tension > 0.45 && F.cookReload <= 0 && F.cookShots < 2) { F.ctx = { kind: 'fire', agent: threat, label: [F.cookShots === 0 ? 'Fire small shot at the man with the stone' : 'Fire ball', 'Answer with thunder'] }; return; }
  if (king) {
    if (site.boatTaken || site.tension > 0.5) F.ctx = { kind: 'seize', agent: king, label: ['Take the king aboard as hostage for the cutter', 'Lay hands on the aliʻi nui'] };
    else F.ctx = { kind: 'gift', agent: king, label: ['Give the king iron, for alliance', 'Exchange names and cloaks with the king'] };
    return;
  }
  if (demander && F.stores.iron >= 4) { F.ctx = { kind: 'dagger', agent: demander, label: ['Have the armourer make him iron daggers', 'Give the chief a share of the ship’s mana'] }; return; }
  if (site.heiau) {
    const dS = Math.hypot(site.heiau.steps.x - c.x, site.heiau.steps.z - c.z), dH = Math.hypot(site.heiau.x - c.x, site.heiau.z - c.z);
    if ((dS < 14 || dH < 30) && site.kapu <= 0 && site.tension < 0.6 && !F.inc.riteDone && site.agents.some(a => a.alive && a.role === R_PRIEST)) { F.ctx = { kind: 'rite', label: ['Go up with the priests: a feast is offered', 'Be received at Hikiau as Lono'] }; return; }
    if (dH < 34 && F.stores.wood < 14 && !F.inc.fence && F.stores.iron >= 2) { F.ctx = { kind: 'fence', label: ['Buy the heiau’s paling for firewood', 'Take the fence of the god’s house'] }; return; }
  }
  if (nearest && F.stores.iron >= 2) F.ctx = { kind: 'barter', agent: nearest, label: ['Barter iron for hogs and taro', 'Give iron, receive the land’s gifts'] };
}

export function engage() {
  if (F.fallen) return;
  computeContext();
  const cx = F.ctx; if (!cx) return;
  const site = F.near, L = season(F.day), cook = F.cookAg;
  cook.gest = 1.6;
  if (cx.kind === 'barter') {
    const got = 5 * site.goods * (0.6 + 0.4 * (1 - site.tension));
    F.stores.iron = Math.max(0, F.stores.iron - 2); F.stores.provisions = Math.min(100, F.stores.provisions + got);
    site.goods = clamp01(site.goods - 0.03); site.iron += 2; site.tension = clamp01(site.tension - 0.01);
    cx.agent.s = clamp01(cx.agent.s - 0.06); cx.agent.carrying = 'iron'; cx.agent.act = A_LABOR; cx.agent.busy = 8; cx.agent.gest = 1.5;
    impulse(site, G.foot.x, G.foot.z, 25, -0.03, -0.02, 0.01); // exchange makes the meeting a market
    Hud.sound('clank'); mark('act:trade', 'mech:stores');
    say('Two spikes for a hog. Provisions ' + Math.round(F.stores.provisions) + '.', 'Iron passes to the land. The land feeds the ship.', null);
  } else if (cx.kind === 'gift') {
    F.stores.iron = Math.max(0, F.stores.iron - 6); F.stores.provisions = Math.min(100, F.stores.provisions + 8 * site.goods);
    site.iron += 6; site.tension = clamp01(site.tension - 0.18); evidence(site, 0.3 * L + 0.1, 'gifts with the king');
    impulse(site, cx.agent.x, cx.agent.z, 50, 0.04, 0.08, 0.08);
    cook.fig.don('cape'); cx.agent.gest = 2; F.inc.cloak = true;
    Hud.sound('bell', 660); mark('inc:cloak', 'act:offer');
    say('An adze and a linen shirt for the king. He sends hogs, and puts his own feather cloak on the captain.', 'The king lays his ʻahuʻula on the stranger’s shoulders. Names are exchanged: each is now the other.', '#ffe9a8', true);
  } else if (cx.kind === 'dagger') {
    F.stores.iron = Math.max(0, F.stores.iron - 4); site.daggers += 2; site.iron += 4; site.tension = clamp01(site.tension - 0.08);
    cx.agent.hold = 'dagger'; cx.agent.fig.hold('dagger'); cx.agent.act = A_WATCH; cx.agent.busy = 10; cx.agent.s = clamp01(cx.agent.s - 0.08);
    Hud.sound('clank'); mark('act:demand', 'mech:tech');
    say('The armourer beats two spikes into daggers on the chiefs’ own pattern. The chief is delighted.', 'Iron pāhoa: the stranger’s mana, shaped to a chief’s hand.', '#ffe9a8', true);
  } else if (cx.kind === 'rite') {
    startRite(site);
  } else if (cx.kind === 'fence') {
    fenceIncident(true);
  } else if (cx.kind === 'fire') {
    const ball = F.cookShots >= 1; F.cookShots++; F.cookReload = ball ? 30 : 2;
    cook.face = Math.atan2(cx.agent.z - cook.z, cx.agent.x - cook.x);
    if (!ball) {
      puff(cook.x, standY(cook.x, cook.z) + 1.4, cook.z); Hud.sound('shot'); mark('brit:fire', 'mech:tech');
      site.tension = clamp01(site.tension + 0.1); evidence(site, -0.4, 'small shot does no harm');
      for (const ag of site.agents) if (ag.alive && dist(ag, cook) < 40) ag.fear = Math.max(0, ag.fear - 0.3);
      say('Small shot. It rattles off the man’s war mat and he laughs.', 'The thunder strikes and does not kill. The mat is stronger than the god.', '#ffb0a0', true);
    } else { fireAt(cook, cx.agent, true); cook.reload = 0; }
  } else if (cx.kind === 'seize') {
    F.hostage = { site, king: cx.agent, sitting: 0, t: 0, pleaded: false, heat: 0 };
    site.hostage = true; site.tension = clamp01(site.tension + 0.05);
    for (const a of site.agents) a.think = Math.random() * 0.8;
    Hud.sound('bell', 220); mark('inc:hostage');
    say('The captain takes the old king by the hand: come aboard the Resolution. He comes willingly. Walk him to the boat.', 'A hand is laid on the sacred chief. Every eye on the shore sees it.', '#ffb0a0', true);
  } else if (cx.kind === 'release') {
    const s2 = F.hostage.site; endHostage(false); s2.tension = clamp01(s2.tension - 0.15);
    say('The king is let go. The crowd does not thin.', 'The hand is lifted. The kapu was still broken.', null, true);
  }
}

// ---------------------------------------------------------------- hānaipū: the reception at Hikiau
const RITE = [
  [7, 'Koah takes the captain by the hand and leads him up onto the platform. Lieutenant King follows, bemused.', 'Koah, bearing the wand, leads Lono up into his own house. The people go down on their faces.', ['inc:rite', 'act:prostrate']],
  [8, 'Twelve wooden figures in a half circle. Koah speaks to each. The captain is made to kiss the small one in red cloth.', 'The images are greeted one by one; before Kū, wrapped in red, the stranger bows as Lono must.', ['act:chant']],
  [8, 'A long recital from Keliʻikea; the crowd answers “Lono” at intervals. A putrid hog is handed up and laid down.', 'Keliʻikea chants; the people answer “O Lono”. The offering hog is presented and set upon the lele.', ['act:chant', 'act:offer']],
  [7, 'They hold his arms out from his sides, one priest each, as though he were a yard and sail.', 'His arms are held outstretched: he is made the akua loa, Lono’s crosspiece hung with white kapa.', ['mech:lens']],
  [7, 'A piece of red cloth is wrapped round the captain’s shoulders. A coconut and a small pig are held up to him.', 'The kahuna wraps the stranger in red tapa. The coconut and the pig are presented: the god’s portion.', ['inc:tapa', 'inc:coconut']],
  [8, 'Baked hog and kava. Koah chews the meat and feeds it to him by hand; the captain cannot swallow it.', 'Hānaipū: Lono is fed. He has stood in Lono’s place and eaten Lono’s portion. He is bound into the year.', ['act:provide']]
];
function startRite(site) {
  F.rite = { site, t: 0, stage: -1, done: false }; Hud.sound('bell', 392);
  for (const a of site.agents) if (a.alive && a.role === R_PRIEST) { a.act = A_CHANT; a.busy = 60; }
  mark('inc:rite');
}
function updateRite(dt) {
  const rt = F.rite; if (!rt) return;
  const site = rt.site, hk = site.heiau, L = season(F.day);
  if (G.mode !== 'foot') { F.rite = null; return; }
  rt.t += dt;
  let acc = 0, st = 0; for (; st < RITE.length; st++) { acc += RITE[st][0]; if (rt.t < acc) break; }
  // Cook is walked through it: steps → before the images → the lele
  const way = [hk.steps, hk.local(-22, 0), hk.local(1, 0), hk.local(3, 0), hk.local(3, 0), hk.local(-6, 3)][Math.min(5, st)];
  const dx = way.x - G.foot.x, dz = way.z - G.foot.z, d = Math.hypot(dx, dz);
  if (d > 0.4) { const stp = Math.min(d, 1.5 * dt); G.foot.x += dx / d * stp; G.foot.z += dz / d * stp; G.foot.hdg = turnTo(G.foot.hdg, Math.atan2(dz, dx), dt * 5); G.foot.moving = 1.3; } else { G.foot.moving = 0; G.foot.hdg = turnTo(G.foot.hdg, hk.sea, dt * 3); }
  if (st !== rt.stage && st < RITE.length) {
    rt.stage = st; const R = RITE[st]; say(R[1], R[2], '#ffd0dc', true); mark(...R[3]);
    if (st === 4) F.cookAg.fig.don('tapa');
    Hud.sound('bell', 392 + st * 30);
  }
  F.cookAg.ritePose = st === 3 ? 1 : 0;
  impulse(site, site.hx, site.hz, 80, 0.02 * dt, 0.03 * dt, 0.04 * dt);
  for (const a of site.agents) {
    if (!a.alive) continue;
    if (a.role === R_PRIEST) { a.act = A_CHANT; a.busy = 3; }
    else if (a.role === R_COMMONER && !a.farmer && Math.hypot(a.x - hk.x, a.z - hk.z) < 90) { a.act = A_PROSTRATE; a.busy = 3; }
  }
  if (st >= RITE.length) {
    F.rite = null; F.inc.riteDone = true; F.cookAg.ritePose = 0;
    evidence(site, 0.5 + 1.0 * L, 'he stood in Lono’s place and ate'); site.tension = clamp01(site.tension - 0.12);
    F.stores.provisions = Math.min(100, F.stores.provisions + 10 * site.goods); site.goods = clamp01(site.goods - 0.03);
    impulse(site, site.hx, site.hz, 100, 0.1, 0.12, 0.14); news(site, 'received at Hikiau');
    Hud.sound('bell', 523.25);
    say('A long and rather tiresome ceremony, the captain notes; but the priests are now firm friends and the camp is safe.', 'The rite is complete. The year has its Lono, and Lono has his season — which ends.', '#ffe9a8', true);
    campKapu();
  }
}
function campKapu() {
  if (F.inc.campKapu) return; F.inc.campKapu = true; PLACES.camp.wands.visible = true; mark('inc:campkapu', 'act:enforce', 'mech:kapufb');
}

// ---------------------------------------------------------------- staged incidents (from the journals), fired by the state of the field
function fenceIncident(byCook) {
  if (F.inc.fence) return; F.inc.fence = true;
  const nap = F.sites[0], hk = PLACES.heiau;
  F.stores.iron = Math.max(0, F.stores.iron - 2); F.stores.wood = Math.min(60, F.stores.wood + 26);
  hk.obj.userData.fence.visible = false; F.inc.fenceT = 26;
  for (const sm of F.water) { sm.job = 'fence'; sm.t = 0; }
  const pious = nap.mana * season(F.day);
  evidence(nap, -0.35 - 0.5 * (1 - pious), 'the fence and the images carried off'); nap.tension = clamp01(nap.tension + 0.05 + 0.1 * (1 - pious));
  mark('inc:fence', 'inc:hatchets', 'mech:officers', 'brit:forage'); news(nap, 'the paling taken');
  say((byCook ? 'The captain' : 'Lieutenant King') + ' offers two hatchets for the old paling round the heiau. Keliʻikea takes them without a word; the sailors carry off the fence, and the idols with it.',
      'The fence of the god’s house goes down to the boats as firewood, and the images with it. Kaʻōʻō asks only for the small one in red. It is given back.', '#ffe9a8', true);
}

function incidents(dt, prevDay) {
  const I = F.inc, d = F.day, [nap, kaa] = F.sites, s = G.shipS, L = season(d);
  const crossed = t => prevDay < t && d >= t;
  if (!I.flotilla && Math.hypot(s.x - PLACES.anchor.x, s.z - PLACES.anchor.z) < 1300) {
    I.flotilla = true; mark('inc:flotilla', 'mech:geo');
    say('Kealakekua: canoes by the hundred, perhaps a thousand; hogs, sweet potatoes, a people eager for iron. Stand in and anchor off the north shore (S to shorten sail, E to lower the pinnace).',
        'The sails come as Lono’s white kapa on the crosspiece, in Lono’s season, sailing the god’s own circuit. The shore cries “O Lono!”', '#ffe9a8', true);
  }
  if (!I.koah && s.anchored) {
    I.koah = true; I.campDay = d; mark('inc:koah', 'act:enforce', 'mech:agents');
    for (const a of F.camp) { a.hidden = false; }
    nap.camp = true;
    say('Anchored in 13 fathoms. The chief Palea comes aboard and clears the decks of visitors with a word; a small old priest, Koah, presents a pig and a red cloth. An observatory goes up beside the heiau across the bay.',
        'Palea sets a kapu on the ship and the canoes fall back. Koah wraps the stranger in red cloth and gives him the offering pig, as an image is given it.', '#ffe9a8', true);
  }
  if (I.koah && !I.campKapu && d > I.campDay + 0.5) { campKapu(); say('The priests plant white-topped wands round the astronomers’ field. No canoe lands there now; no one crosses the wall.', 'The field is made kapu by the priests of Lono: it is the god’s ground.', '#ffe9a8'); }
  if (crossed(Math.floor(d) + 0.02) || (I.koah && !I.prov0)) { // each morning the priests' people bring food, while the welcome holds
    I.prov0 = true;
    if (nap.camp && nap.mana * L > 0.3 && nap.goods > 0.2 && nap.kapu <= 0) { nap.provideT = 30; mark('act:provide'); F.stores.provisions = Math.min(100, F.stores.provisions + 4 * nap.goods); nap.goods = clamp01(nap.goods - 0.012); }
    F.stores.wood = Math.max(0, F.stores.wood - 2);
  }
  if (crossed(7.6)) {
    for (const st of [nap, kaa]) st.kapu = Math.max(st.kapu, DAY_SECONDS * 0.6);
    mark('act:enforce', 'mech:kapufb');
    say('No canoes this morning, and no provisions. The bay is under a taboo: the king is expected from Maui.', 'Kapu on the bay. Kalaniʻōpuʻu is coming home from the war on Maui.', '#ffe9a8', true);
  }
  if (crossed(8.3)) {
    for (const a of kaa.agents) if (a.away) { a.away = false; a.hidden = false; a.x = kaa.bx - Math.cos(kaa.sea) * 14; a.z = kaa.bz - Math.sin(kaa.sea) * 14; }
    kaa.kingVisit = 80; nap.kingVisit = 40; kaa.kapu = 0; nap.kapu = 0; mark('inc:king', 'act:display');
    say('Three great canoes: the king in a feather cloak and helmet with his chiefs; priests with huge wicker heads set with dog’s teeth; hogs and vegetables. Go ashore at Kaʻawaloa to receive him.',
        'Kalaniʻōpuʻu comes in state with the feathered gods, Kūkāʻilimoku among them. The king of Kū’s people goes to meet Lono.', '#ffe9a8', true);
  }
  if (crossed(9.6) && !I.cloak) { I.cloak = true; F.cookAg.fig.don('cape'); evidence(kaa, 0.3, 'cloaks exchanged aboard'); mark('inc:cloak'); F.stores.provisions = Math.min(100, F.stores.provisions + 8);
    say('The king comes aboard unasked, throws his own cloak over the captain’s shoulders, sets a feather helmet on his head and lays five or six more cloaks at his feet.', 'The king dresses Lono in a chief’s feathers and exchanges names with him.', '#ffe9a8', true); }
  if (crossed(11) && L > 0.5 && nap.tension < 0.4) { mark('act:revel'); say('Boxing matches on the level ground, with a crowd; in the evening the ship’s fireworks terrify and delight them.', 'The games of the Makahiki: boxing under Lono’s banner. The strangers answer with fire in the sky.', null, true); }
  if (crossed(13)) { mark('inc:closing', 'mech:season'); say('The trade has slackened. Hogs are dear and the district is eaten thin.', 'The Makahiki is closing. Lono’s image is taken down and bound.', '#ffe9a8', true); }
  if (crossed(14.6)) {
    mark('inc:watman'); evidence(nap, -0.45, 'a stranger dies and is buried'); news(nap, 'one of them died');
    say('William Watman, seaman, dies of a paralytic stroke. At the king’s wish he is buried on the heiau; the priests add hogs and chants of their own to the service for three nights.', 'One of Lono’s people dies. He is laid in the heiau, and the kahuna complete the strangers’ rite with their own.', '#ffe9a8', true);
  }
  if (crossed(15.2) && !I.fence) fenceIncident(false);
  if (crossed(16.3)) { mark('inc:closing', 'act:parley'); say('The chiefs ask, politely, when the ships will sail — and seem pleased it will be soon. They stroke the sailors’ sides: you came lean; you are fat now.', 'Kū’s season is opening. It is no longer Lono’s time to be here.', '#ffe9a8', true); }
  if (crossed(17.4) && nap.tension < 0.6) {
    I.farewell = true; mark('inc:farewell', 'act:offer'); F.stores.provisions = Math.min(100, F.stores.provisions + 26);
    const o = P.makeOfferings(); o.scale.setScalar(3); o.position.set(PLACES.camp.x + 14, H(PLACES.camp.x + 14, PLACES.camp.z + 6), PLACES.camp.z + 6); G.scene.add(o);
    say('A farewell present: a heap of vegetables and kapa and a whole herd of hogs, levied from the commoners. Time to sail: go aboard and stand out of the bay to the west.', 'The closing tribute of the Makahiki is laid before Lono. The god is provisioned for his journey back to Kahiki. He should go.', '#ffe9a8', true);
  }
  if (crossed(19.5) && !F.returned) { // overstaying does the work the gale did
    for (const st of [nap, kaa]) { st.dissonance = Math.max(st.dissonance, st.mana * (1 - L) * 0.7); st.kapu = Math.max(st.kapu, 40); }
    mark('inc:return'); say('The ships are still here. No canoes come out now. Why have they not gone?', 'Lono has not left when he should be gone. The god is out of his season.', '#ffb0a0', true);
  }
  // after the return (or a long overstay): thefts, the tongs, the cutter
  const late = F.returned ? d > F.returnDay + 0.9 : d > 21;
  if (late && s.anchored && !I.mast && F.returned) { I.mast = true; PLACES.camp.mast.visible = true; mark('brit:repair', 'mech:faction');
    say('The foremast is got out and floated ashore to the old camp by the heiau. The priests kapu the place again and stay friendly; the chiefs across the bay do not come near.', 'The priests of Lono still tend their god’s camp. At Kaʻawaloa the chiefs of Kū watch.', '#ffe9a8', true); }
  if (late && !I.tongs && (kaa.tension > 0.3 || d > (F.returned ? F.returnDay + 1.6 : 22))) {
    I.tongs = true; kaa.tension = clamp01(kaa.tension + 0.14); nap.tension = clamp01(nap.tension + 0.08); F.stores.temper = clamp01(F.stores.temper + 0.2); kaa.stolen++;
    mark('inc:tongs', 'act:take', 'act:parley', 'mech:officers'); news(kaa, 'Palea struck');
    for (const a of kaa.agents) if (a.name === 'Palea') { a.act = A_PARLEY; a.busy = 30; }
    say('The armourer’s tongs are snatched from the Discovery’s deck. Edgar and Vancouver give chase, seize Palea’s canoe, and knock the chief down with an oar. The crowd stones them and takes the pinnace’s oars — until Palea himself gets up and calls it off, and brings the tongs back.',
        'Iron is taken from the ship that should not be here. A chief is struck by a sailor. Palea holds his people back, this once.', '#ffb0a0', true);
  }
  if (I.tongs && !I.cutter && (d > I.tongsDay + 0.5) && isNight()) {
    I.cutter = true; kaa.boatTaken = true; kaa.tension = clamp01(kaa.tension + 0.12); F.stores.temper = clamp01(F.stores.temper + 0.3);
    mark('inc:cutter', 'inc:blockade', 'act:take', 'act:enforce');
    for (const b of blockade) b.visible = true;
    say('The Discovery’s large cutter is gone from her mooring buoy: taken in the night, for her nails. The captain loads his double gun. The bay is to be blockaded and the king brought aboard until she is returned. Land at Kaʻawaloa.',
        'The ship’s boat is taken to the land and broken up for its iron. The stranger closes the bay, as a chief sets a kapu.', '#ffb0a0', true);
  }
  if (I.tongs && I.tongsDay === undefined) I.tongsDay = d;
  if (F.hostage && !I.kalimu && F.hostage.t > 28) {
    I.kalimu = true; const st = F.hostage.site; st.tension = clamp01(st.tension + 0.3); evidence(st, -0.9, 'the boats have killed Kalimu'); mark('inc:kalimu', 'mech:news');
    for (const a of st.agents) { a.think = Math.random() * 0.5; if (a.role === R_WARRIOR || a.role === R_CHIEF) { a.fig.don('warmat'); a.hold = a.role === R_CHIEF ? 'dagger' : 'club'; a.fig.hold(a.hold); } }
    say('A man runs in shouting: the boats at the south point have fired on a canoe and killed the chief Kalimu. The women and children are sent away. The men put on their war mats.',
        '“It is war: the strangers have killed a chief.” The crowd arms. Stones and iron daggers appear.', '#ffb0a0', true);
  }
}
const blockade = [];

// ---------------------------------------------------------------- per-step simulation
export function update(dt, rawDt) {
  F.lensT += ((F.lens ? 1 : 0) - F.lensT) * Math.min(1, rawDt * 6);
  if (F.toastCd > 0) F.toastCd -= rawDt;
  if (F.fallen) return;
  const prevDay = F.day; F.day += dt / DAY_SECONDS;
  const dDay = F.day - prevDay, L = season(F.day), st = F.stores;
  if (F.cookReload > 0) F.cookReload -= dt;
  // stores: the crews eat; a hungry ship is a short-tempered ship
  st.provisions = Math.max(0, st.provisions - 1.5 * dDay);
  st.temper = clamp01(st.temper - 0.004 * dt + (st.provisions < 8 ? 0.006 * dt : 0) + (st.wood < 4 ? 0.002 * dt : 0));

  const ashore = G.mode === 'foot', s = G.shipS;
  const fx = ashore ? G.foot.x : G.mode === 'boat' ? G.boatS.x : s.x, fz = ashore ? G.foot.z : G.mode === 'boat' ? G.boatS.z : s.z;
  let best = null, bestD = 1e9;
  for (const site of F.sites) {
    const dShip = Math.hypot(site.x - s.x, site.z - s.z), dFocus = Math.hypot(site.x - fx, site.z - fz);
    site.ashore = ashore && dFocus < 330;
    const present = site.ashore ? 1 : Math.max(clamp01(1 - (dShip - 1100) / 700) * 0.8, clamp01(1 - (dFocus - 250) / 300), site.camp ? 0.7 : 0);
    site.present += (present - site.present) * Math.min(1, dt * 0.5);
    if (dFocus < bestD) { bestD = dFocus; best = site; }
    if (present < 0.05 && !site.ashore) { if (site.contact && !site.away) { site.away = true; site.leftDay = F.day; } site.violence *= 0.98; }
    if (present > 0.25 && !site.contact) firstContact(site, L);
    if (present > 0.25 && site.away && site.contact) returnTo(site, L);
    updateSite(site, dt, L, ashore);
  }
  F.near = bestD < 700 ? best : null;
  incidents(dt, prevDay);
  updateVoyage();
  updateBritish(dt);
  updateRite(dt);
  updateHostage(dt);
  computeContext();
  const tn = Math.max(F.sites[0].tension, F.sites[1].tension), vi = Math.max(F.sites[0].violence, F.sites[1].violence);
  const ph = (vi > 0.5 || F.hostage || tn > 0.8) ? 3 : (tn > 0.35 || L < 0.5 || F.returned) ? 2 : F.inc.riteDone || F.day > 2 ? 1 : 0;
  if (ph !== F.phase) { F.phase = ph; mark('mech:phase'); }
  if (F.cookHp < 100 && (!F.near || F.near.tension < 0.3)) F.cookHp = Math.min(100, F.cookHp + dt * 0.6);
}

function updateVoyage() {
  const s = G.shipS, a = PLACES.anchor, d = Math.hypot(s.x - a.x, s.z - a.z);
  if (G.mode !== 'ship' || d < 2750) { F.inc.seaWarn = false; return; }
  if (F.day < 5 || F.returned) {
    if (!F.inc.seaWarn) { F.inc.seaWarn = true; say(F.returned ? 'There is nowhere else to fish a mast. Put back into the bay.' : 'The ships have only just made this anchorage after seven weeks beating round the island. Put back.', 'The circuit is not yet complete.', null, true); }
    s.hdg = turnTo(s.hdg, Math.atan2(a.z - s.z, a.x - s.x), 0.02); return;
  }
  // the gale off Kohala: a week passes, the foremast is sprung, there is no other harbour
  F.returned = true; F.leftDay = F.day; F.day = Math.max(F.day + 7, 25.2) ; F.day = Math.floor(F.day) + 0.2; F.returnDay = F.day;
  const e = PLACES.entry; s.x = e.x; s.z = e.z; s.hdg = Math.atan2(a.z - e.z, a.x - e.x); s.v = 1.6; s.sail = 0.55;
  G.ship2S.x = e.x - 240; G.ship2S.z = e.z + 110; G.ship2S.anchored = false; G.ship2.userData.setSail(true);
  for (const site of F.sites) { if (site.contact) { site.away = true; site.leftDay = F.leftDay; } site.present = 0; }
  F.sites[0].camp = false; for (const c of F.camp) c.hidden = true; PLACES.camp.wands.visible = false; F.inc.koah2 = false;
  F.stores.provisions = Math.max(12, F.stores.provisions - 10); F.stores.wood = Math.max(6, F.stores.wood - 12);
  mark('inc:gale', 'inc:return', 'mech:season');
  say('A week out, off Kohala, a gale: the Resolution’s foremast is sprung at the heel and she is making water. There is no other harbour known. On 11 February the ships stand back into Kealakekua.',
      'Lono sailed, as he should. Now the white sails come back, with a broken mast, when the god’s season is over.', '#ffb0a0', true);
}

function firstContact(site, L) {
  site.contact = true; site.away = false; site.contactDay = F.day;
  site.logit = (L > 0.5 ? 0.55 * L * (0.7 + 0.3 * hash01(site.id + 5)) + 0.4 * F.renown : -1.2 + 0.3 * F.renown); site.mana = sigmoid(site.logit); site.nObs = 0;
  evidence(site, L > 0.5 ? 0.5 : -0.3, L > 0.5 ? 'white sails in Lono’s season' : 'strangers in Kū’s season');
  site.tension = clamp01(0.06 + 0.12 * (1 - L) - 0.05 * F.renown);
  for (const ag of site.agents) { ag.s = clamp01(ag.s + 0.22 * (sigmoid(site.logit) - 0.4)); ag.think = Math.random() * 1.5; }
  F.renown = clamp01(F.renown + 0.25); mark('mech:priors');
  if (!site.principal) say(site.name + ': people on the rocks, watching the boats.', site.name + ': word of Lono has come before him.', '#ffe9a8');
}

function returnTo(site, L) {
  site.away = false;
  const gone = F.day - site.leftDay; if (gone < 0.6) return;
  site.goods = clamp01(site.goods + 0.02 * gone);
  if (L < 0.45 && site.mana > 0.28) {
    site.dissonance = clamp01(site.mana * (1 - L)); site.kapu = 60; site.tension = clamp01(site.tension + 0.1);
    if (site.principal && !F.inc.returnSaid) { F.inc.returnSaid = true; mark('inc:return', 'mech:kapufb');
      say('The bay is empty. Where a thousand canoes met the ships there is not one. A boat sent ashore learns the king has put a taboo on the place.', 'Lono has come back when he should be gone. The bay is silent under kapu. The god is out of his season.', '#ffb0a0', true); }
  }
}

const _hist = new Int16Array(N_ACT);
function updateSite(site, dt, L, ashore) {
  const A = site.agents, n = A.length;
  site.violence = Math.max(0, site.violence - dt * 0.02);
  // two ships' companies eat a district down; it recovers only when they are gone
  site.goods = clamp01(site.goods + dt * (0.00012 * (1 - site.present) - 0.00033 * site.present * (site.principal ? 1 : 0.3)));
  if (site.kapu > 0) site.kapu -= dt;
  if (site.kingVisit > 0) site.kingVisit -= dt;
  if (site.provideT > 0) site.provideT -= dt;
  if (site.kingAboard > 0) { site.kingAboard -= dt; if (site.kingAboard <= 0 && site.king && site.king.alive) { site.king.hidden = false; site.king.x = site.bx; site.king.z = site.bz; } }
  site.dissonance = Math.max(0, site.dissonance - dt * 0.00015);
  const strain = site.present * (0.004 * (1 - site.goods) * (1 - site.goods) + 0.0034 * site.dissonance + 0.002 * F.stores.temper + 0.0009 * (1 - L));
  site.tension = clamp01(site.tension + dt * (strain * Math.max(0, 1 - site.tension / 0.78) - 0.0011 * (1 - site.present * 0.7) + (site.hostage ? 0.0065 : 0)));
  // belief is not constant: it is fed in season and spent by demands, deaths and overstaying
  site.logit += dt * site.present * (0.0006 * L - 0.0011 * (1 - L) * (1 - site.dissonance) - 0.0012 * (1 - site.goods));
  site.mana = lerp(site.mana, sigmoid(site.logit), Math.min(1, dt * 0.5));
  if (site.present < 0.03 && Math.hypot(site.x - G.cam.tx, site.z - G.cam.tz) > 1500) return; // nobody to act toward

  // where the strangers are met
  const cookHere = ashore && site.ashore && !F.fallen;
  let cpx = site.bx, cpz = site.bz;
  if (cookHere) { cpx = G.foot.x; cpz = G.foot.z; } else if (site.camp) { cpx = PLACES.camp.x; cpz = PLACES.camp.z; }

  let sS = 0, sC = 0, sO = 0, alive = 0;
  _hist.fill(0);
  for (const ag of A) if (ag.alive && !ag.hidden && !ag.away) _hist[ag.act]++;
  let modal = -1, mBest = 0; for (let a = 0; a < N_ACT; a++) if (_hist[a] > mBest) { mBest = _hist[a]; modal = a; }

  for (let i = 0; i < n; i++) {
    const ag = A[i];
    if (!ag.alive || ag.away) continue;
    alive++; sS += ag.s; sC += ag.c; sO += ag.o;
    if (ag.role === R_KING && site.kingAboard > 0) continue;
    ag.fear = Math.max(0, ag.fear - dt * 0.04);
    ag.busy -= dt; ag.think -= dt; ag.hitCd -= dt; if (ag.gest > 0) ag.gest -= dt;
    const dCook = Math.hypot(ag.x - cpx, ag.z - cpz);
    const near = ag.farmer ? 0 : cookHere ? clamp01(1 - (dCook - 6) / 70) : (site.camp ? 0.45 : 0.3) * site.present;
    if (ag.think <= 0) {
      ag.think = 2.2 + Math.random() * 3;
      // state drift: role prior, the field, and one neighbour (locality, intensity, coherence)
      const j = A[(Math.random() * n) | 0];
      if (j !== ag && j.alive && !j.away && Math.hypot(j.x - ag.x, j.z - ag.z) < 30) {
        const pull = 0.05 + 0.16 * ag.c;
        ag.s += (j.s - ag.s) * pull; ag.o += (j.o - ag.o) * pull; ag.c += (j.c - ag.c) * 0.06;
        if (j.act === A_CHANT || j.act === A_PROPHESY) { ag.s += 0.03; ag.c += 0.03; ag.o += 0.035; }
        if (j.act === A_MUSTER || j.act === A_ENFORCE) { ag.c += 0.03; ag.o += 0.03; }
      }
      const ts = ag.bs + 0.22 * (site.mana - 0.45) + 0.12 * site.dissonance;
      const tc = ag.bc + 0.3 * site.tension + (site.hostage ? 0.2 : 0);
      const to = ag.bo + 0.15 * L - 0.5 * site.violence - 0.15 * (1 - site.goods);
      ag.s = clamp01(ag.s + (ts - ag.s) * 0.05 + (Math.random() - 0.5) * 0.05 * (1 - ag.o));
      ag.c = clamp01(ag.c + (tc - ag.c) * 0.05 + (Math.random() - 0.5) * 0.03);
      ag.o = clamp01(ag.o + (to - ag.o) * 0.06 + (Math.random() - 0.5) * 0.04);
      if (!(F.hostage && F.hostage.king === ag) && !(ag.wife && F.hostage)) { if (ag.farmer) { ag.act = A_LABOR; ag.pAct = 0.9; ag.shareS = 0.3; } else decide(ag, site, near, modal, cookHere); }
    }
    moveAgent(ag, site, dt, cpx, cpz, cookHere, dCook, i, L);
  }
  if (alive > 0) { site.S = sS / alive; site.C = sC / alive; site.O = sO / alive; }
  updateCanoes(site, dt, L);
}

// Formation: entropy scatters people, negentropy sets them in ranks.
function slotAround(ag, i, fx, fz, faceA, ringR, spacing) {
  const col = (i % 6) - 2.5, row = (i / 6) | 0;
  const ca = Math.cos(faceA), sa = Math.sin(faceA);
  const gx = fx - ca * (ringR + row * spacing) - sa * col * spacing, gz = fz - sa * (ringR + row * spacing) + ca * col * spacing;
  const ra = hash01(i * 3.7 + ag.site.id) * 6.283 + Math.sin(F.day * 3 + i) * 0.4, rr = ringR + hash01(i * 9.1) * ringR * 1.2;
  const rx = fx + Math.cos(ra) * rr, rz = fz + Math.sin(ra) * rr;
  const k = smooth(0.25, 0.8, ag.o);
  ag.tx = lerp(rx, gx, k); ag.tz = lerp(rz, gz, k);
}

const GOODS = ['hog', 'taro', 'kapa', 'gourd'];
function moveAgent(ag, site, dt, cpx, cpz, cookHere, dCook, i, L) {
  let speed = 1.3, arrive = 0.6, still = 'idle-a', rate = 1, faceTo = null;
  const toCook = Math.atan2(cpz - ag.z, cpx - ag.x);
  const faceFrom = Math.atan2(cpz - site.kz, cpx - site.kx);
  const strangers = cookHere || site.camp;
  if (F.hostage && F.hostage.king === ag) {
    // led by the hand, or sitting down on the shore
    if (F.hostage.sitting > 0) { ag.tx = ag.x; ag.tz = ag.z; still = 'crouch-idle'; }
    else { ag.tx = G.foot.x - Math.cos(G.foot.hdg) * 1.4 + Math.sin(G.foot.hdg) * 0.7; ag.tz = G.foot.z - Math.sin(G.foot.hdg) * 1.4 - Math.cos(G.foot.hdg) * 0.7; speed = 1.2; arrive = 0.5; }
    faceTo = toCook;
  } else if (ag.wife && F.hostage && F.hostage.site === site) {
    const k = F.hostage.king; ag.tx = k.x + 1.2; ag.tz = k.z + 0.6; speed = 2.6; still = F.hostage.sitting > 0 ? 'kneel' : 'reject'; faceTo = Math.atan2(k.z - ag.z, k.x - ag.x);
  } else switch (ag.act) {
    case A_LABOR: {
      if (ag.carrying) { ag.tx = ag.hx; ag.tz = ag.hz; if (Math.hypot(ag.x - ag.hx, ag.z - ag.hz) < 3) { ag.carrying = ''; ag.busy = 4; } break; }
      if (ag.busy <= 0 || Math.hypot(ag.tx - ag.hx, ag.tz - ag.hz) > 26) { const a = Math.random() * 6.283, r = 3 + Math.random() * 16; ag.tx = ag.hx + Math.cos(a) * r; ag.tz = ag.hz + Math.sin(a) * r; ag.busy = 8 + Math.random() * 14; if (ag.job === 'net') { ag.tx = site.bx - Math.cos(site.sea) * 3 + Math.cos(a) * 8; ag.tz = site.bz - Math.sin(site.sea) * 3 + Math.sin(a) * 8; } }
      speed = 0.95; still = { dig: 'shovel-dig', water: 'farm-watering', net: 'rope-pull', kapa: 'hammering', gather: 'pick-up', sit: 'sitting-talking', idle: 'idle-a' }[ag.job] || 'idle-a';
      if (ag.job === 'kapa') rate = 0.7;
      break;
    }
    case A_WATCH: slotAround(ag, i, cpx, cpz, faceFrom, 12, 1.6); still = i % 3 ? 'idle-foldarms' : 'idle-listening'; faceTo = toCook; break;
    case A_FOLLOW: slotAround(ag, i, cpx, cpz, cookHere ? G.foot.hdg : faceFrom, 4.5, 1.4); speed = 1.6; still = L > 0.5 && site.mana > 0.5 && i % 2 ? 'clapping' : 'idle-a'; faceTo = toCook; break;
    case A_TRADE: case A_OFFER: case A_PROVIDE: {
      // fetch something from home, bring it, set it down
      if (!ag.stage) { ag.tx = ag.hx; ag.tz = ag.hz; if (Math.hypot(ag.x - ag.hx, ag.z - ag.hz) < 4) { ag.stage = 1; ag.carrying = ag.act === A_TRADE ? GOODS[i % 4] : (i % 2 ? 'hog' : 'taro'); } break; }
      let gx = cpx, gz = cpz;
      if (ag.act === A_OFFER && !cookHere) { gx = site.hx; gz = site.hz; }
      const d = Math.hypot(gx - ag.x, gz - ag.z), reach = ag.act === A_TRADE ? 2.2 : 3.5;
      if (d > reach + 0.5) { const a = Math.atan2(gz - ag.z, gx - ag.x); ag.tx = gx - Math.cos(a) * reach; ag.tz = gz - Math.sin(a) * reach; }
      else { ag.tx = ag.x; ag.tz = ag.z; if (ag.hitCd <= 0) { ag.hitCd = 7 + Math.random() * 5; completeExchange(ag, site, cookHere); } }
      still = ag.act === A_TRADE ? 'idle-talking' : 'kneel'; faceTo = Math.atan2(gz - ag.z, gx - ag.x); speed = 1.25;
      break;
    }
    case A_TAKE: {
      const t = cookHere ? { x: G.boatS.x, z: G.boatS.z } : site.camp ? { x: PLACES.camp.x + 6, z: PLACES.camp.z - 5 } : null;
      if (!t) { ag.act = A_WATCH; break; }
      if (ag.carrying) { ag.tx = ag.hx; ag.tz = ag.hz; speed = 5.0; if (Math.hypot(ag.x - ag.hx, ag.z - ag.hz) < 4) { ag.carrying = ''; ag.act = A_LABOR; ag.busy = 10; } }
      else { const a = Math.atan2(t.z - ag.z, t.x - ag.x); ag.tx = t.x - Math.cos(a) * 2.2; ag.tz = t.z - Math.sin(a) * 2.2; speed = 0.95; ag.sneak = true; still = 'pick-up'; if (Math.hypot(ag.x - ag.tx, ag.z - ag.tz) < 1.2) completeTake(ag, site); }
      break;
    }
    case A_KAPU: { ag.tx = ag.hx; ag.tz = ag.hz; if (Math.hypot(ag.x - ag.hx, ag.z - ag.hz) < 3) ag.hidden = true; break; }
    case A_TAUNT: {
      slotAround(ag, i, cpx, cpz, faceFrom, 9, 1.8); speed = 2.2; still = ['angry', 'reject', 'dance-arm-pump'][i % 3]; faceTo = toCook;
      if (strangers && dCook < 22 && ag.hitCd <= 0) {
        ag.hitCd = 6 + Math.random() * 6; site.tension = clamp01(site.tension + 0.012); F.stores.temper = clamp01(F.stores.temper + 0.025); ag.gest = 1;
        if (cookHere && Math.random() < 0.35) { F.cookHp -= 2; say('Stones. One strikes a marine’s hat off.', 'Stones are thrown at the god. He bleeds like a man.', '#ffb0a0'); evidence(site, -0.15, 'he bleeds'); }
      }
      break;
    }
    case A_STRIKE: {
      if (!cookHere) { slotAround(ag, i, cpx, cpz, faceFrom, 7, 1.6); speed = 2.4; still = 'angry'; faceTo = toCook; break; }
      ag.tx = cpx; ag.tz = cpz; speed = 4.6; arrive = 1.3; still = 'hammering'; rate = 1.5; faceTo = toCook;
      // while the king still walks willingly and no blood is drawn, hands are raised but not brought down
      if (dCook < 2.4 && ag.hitCd <= 0 && F.hostage && F.hostage.heat < 0.12 && site.violence < 0.08) { ag.hitCd = 3 + Math.random() * 3; ag.gest = 1; site.tension = clamp01(site.tension + 0.01); still = 'angry'; }
      else if (dCook < 1.9 && ag.hitCd <= 0) {
        ag.hitCd = 2.6 + Math.random() * 2.4;
        F.cookHp -= (ag.role === R_COMMONER ? 1.6 : 2.8) * (ag.hold === 'dagger' ? 1.6 : 1);
        F.stores.temper = clamp01(F.stores.temper + 0.08); Hud.sound('thud'); Hud.shake(0.5);
        if (F.cookHp <= 0) fall(site, ag);
      }
      break;
    }
    case A_MUSTER: {
      const k = site.king && site.king.alive && !site.king.away ? site.king : { x: site.kx, z: site.kz };
      slotAround(ag, i, k.x, k.z, faceFrom + Math.PI, 3, 1.5); speed = 2.8; still = 'idle-foldarms'; faceTo = toCook;
      if (ag.role === R_WARRIOR && site.tension > 0.5) ag.fig.don('warmat');
      break;
    }
    case A_FLEE: { const away = Math.atan2(ag.z - cpz, ag.x - cpx); ag.tx = ag.x + Math.cos(away) * 20 + (ag.hx - ag.x) * 0.3; ag.tz = ag.z + Math.sin(away) * 20 + (ag.hz - ag.z) * 0.3; speed = 5.0; still = 'crouch-idle'; break; }
    case A_CHANT: {
      slotAround(ag, i, site.hx, site.hz, site.sea, 5, 1.6); still = i % 2 ? 'singing' : 'pray'; faceTo = site.sea;
      if (ag.hitCd <= 0) { ag.hitCd = 4; impulse(site, ag.x, ag.z, 45, 0.012, 0.016, 0.02); }
      break;
    }
    case A_PROSTRATE: { ag.tx = ag.x; ag.tz = ag.z; still = 'kneel'; ag.prostrate = 1; faceTo = toCook; break; }
    case A_ENFORCE: {
      // stand on the line between the crowd and what is closed
      const cx = site.camp && !cookHere ? PLACES.camp.x : cpx, cz = site.camp && !cookHere ? PLACES.camp.z : cpz, a = hash01(i * 5.1) * 6.283 + F.day * 0.3, r = site.camp && !cookHere ? 27 : 7;
      ag.tx = cx + Math.cos(a) * r; ag.tz = cz + Math.sin(a) * r; still = i % 2 ? 'reject' : 'idle-foldarms'; faceTo = a; speed = 1.5;
      if (!ag.hold) { ag.hold = 'wand'; ag.fig.hold('wand'); }
      if (ag.hitCd <= 0) { ag.hitCd = 5; impulse(site, ag.x, ag.z, 14, 0, 0.02, 0.05); for (const b of site.agents) if (b !== ag && b.alive && (b.act === A_TAKE || b.act === A_TAUNT || b.act === A_FOLLOW) && Math.hypot(b.x - ag.x, b.z - ag.z) < 9) { b.fear = Math.min(1, b.fear + 0.15); b.think = 0; if (b.act === A_TAKE && !b.carrying) b.act = A_WATCH; } }
      break;
    }
    case A_PROPHESY: {
      ag.tx = site.x + Math.cos(i) * 5; ag.tz = site.z + Math.sin(i) * 5; still = 'idle-talking'; speed = 1.1;
      if (ag.hitCd <= 0 && Math.hypot(ag.x - ag.tx, ag.z - ag.tz) < 2) { ag.hitCd = 6; for (const b of site.agents) if (b !== ag && b.alive && Math.hypot(b.x - ag.x, b.z - ag.z) < 12) { b.s += (ag.s - b.s) * 0.08; b.c = clamp01(b.c + 0.02); } site.logit += (ag.s - 0.5) * 0.03; }
      break;
    }
    case A_PARLEY: {
      const mx = (cpx + site.kx) / 2, mz = (cpz + site.kz) / 2; const a = Math.atan2(cpz - mz, cpx - mx);
      ag.tx = cookHere ? cpx - Math.cos(a) * 3.2 : mx; ag.tz = cookHere ? cpz - Math.sin(a) * 3.2 : mz; still = ag.gest > 0 ? 'greeting' : 'yes'; faceTo = cookHere ? toCook : toCook + Math.PI; speed = 1.8;
      if (ag.hitCd <= 0 && Math.hypot(ag.x - ag.tx, ag.z - ag.tz) < 3) {
        ag.hitCd = 9; ag.gest = 3; site.tension = clamp01(site.tension - 0.035); impulse(site, ag.x, ag.z, 20, 0, -0.02, 0.05);
        if (site.stolen > 0) { site.stolen--; F.stores.iron += 1; F.stores.temper = clamp01(F.stores.temper - 0.08); say((ag.name || 'A chief') + ' brings the stolen things back himself, and asks if he will be harmed for it.', (ag.name || 'A chief') + ' restores what was taken: the balance is his to keep.', '#ffe9a8'); }
      }
      break;
    }
    case A_DEMAND: {
      const d = Math.hypot(cpx - ag.x, cpz - ag.z); if (d > 3.4) { ag.tx = cpx - Math.cos(toCook) * 2.6; ag.tz = cpz - Math.sin(toCook) * 2.6; } else { ag.tx = ag.x; ag.tz = ag.z; }
      still = 'idle-talking'; faceTo = toCook; speed = 1.4;
      if (cookHere && d < 4 && ag.hitCd <= 0) { ag.hitCd = 18; site.tension = clamp01(site.tension + 0.015); say((ag.name || 'A chief') + ' wants iron daggers, long ones, like the one the king was given. (Q to have them made.)', (ag.name || 'A chief') + ' asks the stranger for a share of what makes him strong.', null); }
      break;
    }
    case A_DISPLAY: {
      const b = { x: site.bx - Math.cos(site.sea) * 10, z: site.bz - Math.sin(site.sea) * 10 };
      slotAround(ag, i, b.x, b.z, site.sea + Math.PI, 2, 1.8); still = i % 2 ? 'victory' : 'idle-foldarms'; faceTo = site.sea; speed = 1.5;
      if (ag.hitCd <= 0) { ag.hitCd = 6; impulse(site, ag.x, ag.z, 25, 0, 0.02, 0.03); }
      break;
    }
    case A_REVEL: {
      const a = hash01(i * 2.3) * 6.283; ag.tx = site.x + 12 + Math.cos(a) * (i % 5 ? 5 : 1.2); ag.tz = site.z + 8 + Math.sin(a) * (i % 5 ? 5 : 1.2);
      still = i % 5 === 0 ? 'angry' : ['clapping', 'dance-simple', 'dance-arm-pump', 'clapping'][i % 4]; faceTo = a + Math.PI; speed = 1.3;
      break;
    }
  }
  if (ag.act !== A_PROSTRATE) ag.prostrate = 0;
  if (ag.act !== A_TAKE) ag.sneak = false;
  // step, staying on dry land; the pali is not climbed
  const dx = ag.tx - ag.x, dz = ag.tz - ag.z, d = Math.hypot(dx, dz);
  ag.v = 0;
  if (d > arrive) {
    const stp = Math.min(d, speed * dt), nx = ag.x + dx / d * stp, nz = ag.z + dz / d * stp, nh = H(nx, nz);
    if (nh > -0.7 && Math.abs(nh - H(ag.x, ag.z)) < stp * 1.4 + 0.05) { ag.x = nx; ag.z = nz; ag.v = speed; }
    else { // slide along the obstacle
      const px = ag.x - dz / d * stp, pz = ag.z + dx / d * stp;
      if (H(px, pz) > -0.7 && Math.abs(H(px, pz) - H(ag.x, ag.z)) < stp * 1.2) { ag.x = px; ag.z = pz; ag.v = speed * 0.7; } else if (Math.random() < dt) { ag.tx = ag.hx; ag.tz = ag.hz; }
    }
    ag.face = turnTo(ag.face, Math.atan2(dz, dx), dt * 6);
  } else if (faceTo !== null) ag.face = turnTo(ag.face, faceTo, dt * 4);
  ag.still = still; ag.stillRate = rate;
}

function completeExchange(ag, site, cookHere) {
  const st = F.stores; ag.gest = 1.2;
  if (ag.act === A_TRADE) {
    if (st.iron < 1) { ag.act = A_WATCH; return; }
    st.iron -= 1; site.iron += 1; st.provisions = Math.min(100, st.provisions + (cookHere ? 3.2 : 1.6) * site.goods);
    site.goods = clamp01(site.goods - 0.012); ag.s = clamp01(ag.s - 0.05); ag.c = clamp01(ag.c - 0.02);
    ag.carrying = 'iron'; ag.act = A_LABOR; ag.busy = 10; ag.stage = 0; mark('mech:stores');
  } else if (ag.act === A_PROVIDE) {
    st.provisions = Math.min(100, st.provisions + 1.6 * site.goods); site.goods = clamp01(site.goods - 0.006);
    ag.carrying = ''; ag.act = A_LABOR; ag.busy = 14; ag.stage = 0;
    if (Math.random() < 0.3) say('More hogs from the priests’ people, laid down at the tents. They will take nothing for them.', 'The household of Kaʻōʻō feeds Lono from Lono’s own land, as the season requires.', null);
  } else {
    if (!cookHere) { evidence(site, 0.01, 'offering'); ag.stage = 0; ag.carrying = ''; return; }
    st.provisions = Math.min(100, st.provisions + 0.8 * site.goods); site.goods = clamp01(site.goods - 0.004);
    evidence(site, 0.04, 'offering accepted'); ag.s = clamp01(ag.s + 0.03); ag.carrying = ''; ag.stage = 0; ag.busy = 6;
    say('A ' + (ag.role <= R_CHIEF ? 'chief' : 'commoner') + ' brings a pig and asks nothing. Goodwill, banked.', 'A pig is laid at the stranger’s feet, face to the ground. Hoʻokupu.', null);
  }
}

function completeTake(ag, site) {
  const st = F.stores; ag.carrying = 'iron'; ag.sneak = false;
  st.iron = Math.max(0, st.iron - 2); site.iron += 2; site.stolen++;
  st.temper = clamp01(st.temper + 0.09); site.tension = clamp01(site.tension + 0.03);
  impulse(site, ag.x, ag.z, 30, -0.02, 0.0, -0.05); Hud.sound('clank');
  say('A ' + ROLE_NAME[ag.role].toLowerCase() + ' runs off with the armourer’s chisel. Theft, the journals call it.', 'What Lono brings is the land’s to share. A hand takes iron from the boat.', '#ffe9a8');
}

// ---------------------------------------------------------------- canoes: the shore reaching out to the ship
function updateCanoes(site, dt, L) {
  const C = site.canoes, st = F.stores, s = G.shipS;
  const dShip = Math.hypot(site.x - s.x, site.z - s.z);
  const shipSlow = Math.abs(s.v) < 1.2;
  const open = site.contact && site.kapu <= 0 && site.violence < 0.3 && dShip < 2200 && !F.inc.cutter;
  const cam = G.camera ? G.camera.position : s;
  // how many put out: curiosity and trade (practical) or the god's welcome (symbolic); none under kapu or want
  const eager = clamp01(0.25 + 0.5 * site.goods * (1 - site.S) + 0.9 * site.mana * L * site.S - 0.9 * site.tension - 0.8 * site.dissonance);
  const want = open ? Math.round(C.length * eager) : 0;
  let out = 0; for (const c of C) if (c.state === 1 || c.state === 2) out++;
  for (const cn of C) {
    cn.t -= dt;
    let tx = cn.hx, tz = cn.hz, speed = 0;
    if (cn.state === 0) {
      const go = cn.big ? site.kingVisit > 0 : (out < want && !isNight());
      if (go && cn.t <= 0) { cn.state = 1; cn.t = 900 + Math.random() * 500; out++; } else if (cn.t <= 0) cn.t = 6 + Math.random() * 8;
    } else if (cn.state === 1 || cn.state === 2) {
      // ring the ship: ranks when the shore is ordered, a scatter when it is not
      const k = smooth(0.3, 0.75, site.O), nC = C.length;
      const ga = (cn.slot / nC) * 6.283 + site.id * 1.3 + F.day * 2.2, ra = hash01(cn.slot * 5.3 + site.id) * 6.283 + Math.sin(F.day * 9 + cn.slot) * 0.8;
      const a = lerp(ra, ga, k), rr = lerp(34 + hash01(cn.slot * 2.2) * 50, 46 + site.id * 9, k) + (cn.big ? 14 : 0);
      tx = s.x + Math.cos(a) * rr; tz = s.z + Math.sin(a) * rr; speed = cn.big ? 2.6 : 2.2;
      const d = Math.hypot(tx - cn.x, tz - cn.z);
      cn.state = d < 14 ? 2 : 1;
      if (cn.state === 2 && shipSlow && !cn.big) {
        cn.tradeCd -= dt;
        if (cn.tradeCd <= 0) {
          cn.tradeCd = 30 + Math.random() * 30;
          const pTake = clamp01(0.06 + 0.5 * (1 - site.goods) * (1 - site.S) + 0.25 * site.tension + 0.12 * site.S * site.mana * L) * (1 - site.violence);
          if (Math.random() < pTake * 0.16 && st.iron > 1) {
            st.iron -= 0.5; site.iron += 0.5; st.temper = clamp01(st.temper + 0.05); site.tension = clamp01(site.tension + 0.012); cn.state = 3; cn.cargo = 2; mark('act:take');
            say('A canoe makes off with a chisel pried from the hull.', 'Iron leaves the ship as offerings came to it.', null);
          } else if (st.iron >= 1 && site.goods > 0.08) { st.iron -= 0.07; site.iron += 0.07; st.provisions = Math.min(100, st.provisions + 0.4 * site.goods); site.goods = clamp01(site.goods - 0.0022); cn.cargo = 1; mark('act:trade'); }
        }
      }
      if (out >= 4 && !site.flotillaSaid && L > 0.5 && site.mana > 0.5 && s.anchored) { site.flotillaSaid = true; say('Canoes crowd the ship so thickly she heels. They want iron.', 'The canoes ring the ship in ranks, as the god’s circuit rings the island.', '#ffe9a8'); }
      if ((!open && !cn.big) || cn.t <= 0 || (cn.big ? site.kingVisit <= 0 : out > want + 1)) { cn.state = 3; out--; }
    } else {
      speed = cn.cargo === 2 ? 3.0 : 2.2;
      if (Math.hypot(cn.hx - cn.x, cn.hz - cn.z) < 3) { cn.state = 0; cn.cargo = 0; cn.t = 20 + Math.random() * 40; cn.x = cn.hx; cn.z = cn.hz; cn.face = site.sea; }
    }
    cn.v = 0;
    if (speed > 0) {
      const dx = tx - cn.x, dz = tz - cn.z, d = Math.hypot(dx, dz);
      if (d > 1.5) {
        const want2 = Math.atan2(dz, dx); cn.face = turnTo(cn.face, want2, dt * 0.9);
        const far = Math.hypot(cn.x - cam.x, cn.z - cam.z) > 320 ? 3.5 : 1; // unseen crossings are compressed, like the days
        const stp = Math.min(d, speed * far * dt * (d < 12 ? 0.5 : 1));
        const nx = cn.x + Math.cos(cn.face) * stp, nz = cn.z + Math.sin(cn.face) * stp;
        const launching = Math.hypot(cn.x - cn.hx, cn.z - cn.hz) < 30;
        if (H(nx, nz) < 0.2 || launching) { cn.x = nx; cn.z = nz; } else { cn.face += dt * 1.6; const sx = cn.x + Math.cos(cn.face) * stp, sz = cn.z + Math.sin(cn.face) * stp; if (H(sx, sz) < 0.2) { cn.x = sx; cn.z = sz; } }
        cn.v = speed;
      }
    }
  }
}

// ---------------------------------------------------------------- the British are agents too
const _bu = new Float32Array(N_B), _bs = new Float32Array(N_B), _bp = new Float32Array(N_B);
function decideBrit(ag, site, threat) {
  const st = F.stores, Tn = site ? site.tension : 0, thr = threat ? 1 : 0, strike = threat && threat.act === A_STRIKE ? 1 : 0, insult = threat && threat.act === A_TAKE ? 1 : 0;
  const sea = ag.role === B_SEAMAN ? 1 : 0, sold = 1 - sea, loaded = ag.reload <= 0 ? 1 : 0;
  _bu[Bq_DUTY] = 0.5; _bs[Bq_DUTY] = 0.6;
  _bu[Bq_FORAGE] = sea * (ag.station === 'water' ? 1 : 0) * (0.6 + 0.5 * (1 - st.provisions / 100)); _bs[Bq_FORAGE] = sea * 0.2 * (ag.station === 'water' ? 1 : 0);
  _bu[Bq_BARTER] = sea * 0.7 * (site ? site.goods : 0) * (st.iron > 1 ? 1 : 0) * (1 - Tn); _bs[Bq_BARTER] = 0.05;
  _bu[Bq_STANDTO] = sold * 1.3 * Tn; _bs[Bq_STANDTO] = sold * (0.9 * Tn + (F.hostage ? 0.5 : 0));
  _bu[Bq_FIRE] = sold * loaded * thr * (0.8 * Tn + 0.7 * strike); _bs[Bq_FIRE] = sold * loaded * thr * (0.7 * st.temper + 0.6 * insult + 0.3 * strike);
  _bu[Bq_FLEE] = thr * Tn * (1 - ag.c) * (1.3 - 0.7 * loaded) + sea * Tn; _bs[Bq_FLEE] = -0.3;
  _bu[Bq_SURVEY] = ag.job === 'survey' ? 1.4 : 0; _bs[Bq_SURVEY] = ag.job === 'survey' ? 1.2 : 0;
  _bu[Bq_REPAIR] = ag.job === 'repair' && F.inc.mast ? 1.6 : ag.job === 'repair' ? 0.3 : 0; _bs[Bq_REPAIR] = 0.2 * (ag.job === 'repair' ? 1 : 0);
  const beta = 2.2 + 4.6 * ag.o; let sum = 0;
  for (let a = 0; a < N_B; a++) { const u = (1 - ag.s) * _bu[a] + ag.s * _bs[a] + B_BIAS[a]; _bp[a] = Math.exp(beta * u); sum += _bp[a]; }
  let r = Math.random() * sum, pick = 0; for (let a = 0; a < N_B; a++) { r -= _bp[a]; if (r <= 0) { pick = a; break; } }
  ag.pAct = _bp[pick] / sum;
  const es = Math.max(0, ag.s * _bs[pick]), ep = Math.max(0, (1 - ag.s) * _bu[pick]); ag.shareS = (es + ep) > 1e-4 ? es / (es + ep) : 0.5;
  if (pick !== ag.act) { ag.act = pick; mark('brit:' + B_KEY[pick]); }
}
function nearestThreat(ag, site, r) {
  let t = null, td = r; if (!site) return null;
  for (const o of site.agents) { if (!o.alive || o.hidden || o.away) continue; if (o.act !== A_STRIKE && o.act !== A_TAUNT && !(o.act === A_TAKE && o.carrying)) continue; const d = Math.hypot(o.x - ag.x, o.z - ag.z); if (d < td) { td = d; t = o; } }
  return t;
}
function stepTo(ag, tx, tz, speed, dt, arrive = 0.6) {
  const dx = tx - ag.x, dz = tz - ag.z, d = Math.hypot(dx, dz); ag.v = 0;
  if (d > arrive) { const stp = Math.min(d, speed * dt), nx = ag.x + dx / d * stp, nz = ag.z + dz / d * stp; if (H(nx, nz) > -0.6) { ag.x = nx; ag.z = nz; ag.v = speed; } ag.face = turnTo(ag.face, Math.atan2(dz, dx), dt * 6); return false; }
  return true;
}
function updateBritish(dt) {
  const ashore = G.mode === 'foot', site = F.near, st = F.stores, cook = F.cookAg, f = G.foot;
  cook.x = f.x; cook.z = f.z; cook.face = f.hdg; cook.v = f.moving || 0; cook.hidden = false; if (cook.gest > 0) cook.gest -= dt;
  cook.s = clamp01(0.25 + 0.3 * st.temper + (F.hostage ? 0.15 : 0)); cook.o = clamp01(0.85 - 0.4 * st.temper);
  // the shore party: marines drawn up behind the captain
  F.party.forEach((ag, i) => {
    ag.hidden = !ashore; if (!ashore || !ag.alive) return;
    ag.reload = Math.max(0, ag.reload - dt); ag.think -= dt; if (ag.gest > 0) ag.gest -= dt;
    const threat = nearestThreat(ag, site, 22);
    if (ag.think <= 0) { ag.think = 1.2 + Math.random() * 1.6; ag.o = clamp01(ag.bo - st.temper * 0.5 - (site ? site.violence * 0.2 : 0)); decideBrit(ag, site, threat); }
    const col = (i % 3) - 1, row = 1 + ((i / 3) | 0), tight = ag.act === Bq_STANDTO ? 0.9 : 1.5;
    let tx = f.x - Math.cos(f.hdg) * row * tight * 1.5 - Math.sin(f.hdg) * col * tight, tz = f.z - Math.sin(f.hdg) * row * tight * 1.5 + Math.cos(f.hdg) * col * tight, sp = 3.6;
    if (ag.act === Bq_FLEE) { tx = G.boatS.x; tz = G.boatS.z; sp = 4.8; }
    stepTo(ag, tx, tz, Math.min(sp, Math.max(1.5, Math.hypot(tx - ag.x, tz - ag.z) * 1.2)), dt, 0.5);
    if (ag.v === 0) ag.face = turnTo(ag.face, threat ? Math.atan2(threat.z - ag.z, threat.x - ag.x) : f.hdg, dt * 4);
    ag.still = ag.act === Bq_STANDTO ? 'idle-foldarms' : 'idle-a';
    if (ag.act === Bq_FIRE && threat && ag.reload <= 0) {
      ag.face = Math.atan2(threat.z - ag.z, threat.x - ag.x); fireAt(ag, threat, true); ag.act = Bq_STANDTO;
      say('A marine fires without the word of command.', 'The strangers’ fear speaks before their chief does.', '#ffb0a0'); mark('mech:officers');
    }
  });
  // the watering party: to the spring and back, without orders; or carrying off the fence
  F.water.forEach((sm, i) => {
    sm.hidden = !ashore && sm.job !== 'fence'; if (sm.hidden) return;
    sm.think -= dt; sm.t = (sm.t || 0) - dt;
    const home = sm.job === 'fence' ? { x: F.sites[0].bx, z: F.sites[0].bz } : { x: G.boatS.x - Math.cos(G.boatS.hdg) * (2 + i), z: G.boatS.z - Math.sin(G.boatS.hdg) * (2 + i) };
    if (sm.think <= 0) { sm.think = 2 + Math.random() * 2; decideBrit(sm, site, nearestThreat(sm, site, 15)); if (sm.act !== Bq_FLEE && sm.act !== Bq_BARTER) sm.act = Bq_FORAGE; }
    if (sm.job === 'fence') {
      const hk = PLACES.heiau, src = hk.local(-24 + i * 6, 14);
      if (!sm.leg) { if (stepTo(sm, src.x, src.z, 1.3, dt, 1.5)) { sm.leg = 1; sm.carrying = i === 1 ? 'image' : 'wood'; } } else if (stepTo(sm, home.x, home.z, 1.05, dt, 2)) { sm.leg = 0; sm.carrying = ''; }
      sm.still = 'pick-up';
      if ((F.inc.fenceT -= dt / 3) <= 0) { sm.job = ''; sm.carrying = ''; }
    } else if (sm.act === Bq_FLEE) { stepTo(sm, home.x, home.z, 4.6, dt, 1.5); sm.still = 'crouch-idle'; }
    else {
      if (sm.t <= 0) { sm.leg = 1 - (sm.leg || 0); sm.t = 50 + Math.random() * 20; if (sm.leg === 1 && site) { const a = site.sea + Math.PI + (i - 1) * 0.5, q = findLand(home.x + Math.cos(a) * 45, home.z + Math.sin(a) * 45, 0.8, 40, 0.4); sm.gx = q.x; sm.gz = q.z; } }
      const gx = sm.leg === 1 && sm.gx !== undefined ? sm.gx : home.x, gz = sm.leg === 1 && sm.gz !== undefined ? sm.gz : home.z;
      if (stepTo(sm, gx, gz, sm.carrying ? 1.0 : 1.3, dt, 1.5)) { if (sm.leg === 1) sm.carrying = 'cask'; else if (sm.carrying) { sm.carrying = ''; st.provisions = Math.min(100, st.provisions + 0.8); mark('brit:forage'); } }
      sm.still = sm.leg === 1 ? 'farm-watering' : 'idle-a';
    }
  });
  // the camp by the heiau
  const nap = F.sites[0];
  for (const ag of F.camp) {
    if (ag.hidden || !ag.alive) continue;
    ag.reload = Math.max(0, ag.reload - dt); ag.think -= dt;
    const threat = nearestThreat(ag, nap, 18);
    if (ag.think <= 0) { ag.think = 2 + Math.random() * 3; decideBrit(ag, nap, threat); }
    stepTo(ag, ag.hx, ag.hz, 1.3, dt, 1.2);
    ag.still = ag.act === Bq_SURVEY ? 'interact' : ag.act === Bq_REPAIR && F.inc.mast ? 'hammering' : ag.act === Bq_STANDTO ? 'idle-foldarms' : ag.name === 'Lt James King' ? 'idle-talking' : 'idle-a';
    if (ag.act === Bq_FIRE && threat && ag.reload <= 0 && ag.role !== B_SEAMAN) { ag.face = Math.atan2(threat.z - ag.z, threat.x - ag.x); fireAt(ag, threat, true); ag.act = Bq_STANDTO; say('A sentry at the camp fires on a man making off with a cooper’s adze.', 'Thunder at the god’s own camp.', '#ffb0a0'); }
  }
}

function updateHostage(dt) {
  const hs = F.hostage; if (!hs) return;
  const site = hs.site, king = hs.king;
  if (G.mode !== 'foot' || !king.alive) { endHostage(false); return; }
  hs.t += dt; hs.heat = clamp01(hs.heat + dt * (F.inc.kalimu ? 0.022 : hs.pleaded ? 0.008 : 0.002));
  const dBoat = Math.hypot(king.x - G.boatS.x, king.z - G.boatS.z);
  if (hs.pleaded) hs.sitting = 99; // he does not get up again: release him (Q) or stand there
  // his people plead with him; the more the shore acts as one, the sooner he sits down
  else if (!hs.pleaded && hs.t > 8 && Math.random() < dt * (0.02 + 0.12 * site.tension * site.C + (dBoat < 40 ? 0.05 : 0))) {
    hs.sitting = 14 + Math.random() * 10; hs.pleaded = true; site.tension = clamp01(site.tension + 0.1); mark('inc:plead', 'act:parley');
    say('Kānekapōlei runs up in tears and begs him not to go; two chiefs take hold of him and make him sit. The old king looks dejected and frightened.', 'His wife and his chiefs hold the king to the land. He sits. Around him the crowd puts on its war mats.', '#ffb0a0', true);
  }
  if (dBoat < 9 && hs.sitting <= 0) say('At the boat. Embark now (E) and the king is yours.', 'One more step and the chief leaves the land.', '#ffe9a8');
}

function fall(site, by) {
  if (F.fallen) return;
  F.fallen = true; F.fallenSite = site; F.cookHp = 0; endHostage(false); site.tension = 1; mark('inc:death', 'inc:after', 'mech:calib');
  Hud.sound('bell', 196); setTimeout(() => Hud.sound('bell', 146.8), 500);
  const sh = F.tally.s / (F.tally.s + F.tally.p), L = season(F.day), who = (by.name || 'the ' + ROLE_NAME[by.role].toLowerCase());
  for (const m of F.party) if (m.alive) m.act = Bq_FLEE;
  Hud.epilogue({
    date: site.name + ' · ' + dateLabel().split(' · ')[0],
    p: (site.goods < 0.5 ? 'A district eaten thin, ' : 'A crowded shore, ') + (site.boatTaken ? 'a stolen cutter, ' : '') + (F.returned ? 'ships that came back for a mast, ' : '') + 'a commander who answered with hostages and a double gun' + (site.dead > 0 ? ', and ' + site.dead + ' dead on the rocks before him' : '') + (F.inc.kalimu ? '; then word that the boats had killed a chief' : '') + '. ' + who.charAt(0).toUpperCase() + who.slice(1) + ', who struck him, was defending his king. Any people would have done the same.',
    s: (L < 0.4 ? 'Lono came back when his season was over. ' : 'The god stood on the shore while his season still held, and laid hands on the king. ') + 'A god who returns out of time is the king’s rival, and the year has only one ending for him. ' + who.charAt(0).toUpperCase() + who.slice(1) + ', who struck him, completed a rite.',
    n: 'Across this run the symbolic account carried ' + Math.round(sh * 100) + '% of what the people of the shore did, and the practical account ' + Math.round((1 - sh) * 100) + '%. Neither carried all of it. Flip the lens and read the same death again.',
    after: ['Afterward: the marines’ muskets were empty and four of them died in the water. Clerke, dying himself, refused the reprisal his officers demanded, though the ships’ guns were fired and a village burned before he could stop it. The priests of Lono, still friends, brought back part of the body by night; the long bones, kept and honoured as a chief’s are, came later, wrapped in black-and-white kapa. The ships sailed on 22 February. A young chief who was on that shore, Kamehameha, took the lesson of iron and guns, and within thirty years ruled all the islands.',
            'Afterward: the bones were distributed as a great chief’s are, and for years were carried in the Makahiki procession as Lono’s own. The priests asked the British, weeping, when Lono would come back. The season turned to Kū. Kamehameha, who carried Kū’s feathered image, inherited the god of war, and the mana of the strangers’ iron.']
  });
}

// ---------------------------------------------------------------- hooks from the helm
export function onLower() { if (!F.inc.lowered) { F.inc.lowered = true; say('The pinnace is lowered with the marines. Pull for the heiau (south-east) or the chiefs’ shore at Kaʻawaloa (north-west). E to land.', 'The stranger comes down from his floating heiau.', null, true); } }
export function onAboard() { }
export function onWeigh() { if (F.day > 5 && !F.returned) say('Weigh, and stand out to the west.', 'Lono takes his leave.', null); }
export function onLanding() {
  const b = G.boatS; let site = F.near, bd = 1e9;
  for (const q of F.sites) { const d = Math.hypot(q.x - b.x, q.z - b.z); if (d < bd) { bd = d; site = q; } }
  if (bd > 900) site = null;
  F.party.forEach((m, i) => { m.x = b.x + (i - 2) * 0.8; m.z = b.z + (i % 2) * 0.8; m.act = Bq_DUTY; });
  F.water.forEach((m, i) => { m.x = b.x - i; m.z = b.z + 1; m.t = i * 6; m.leg = 0; m.carrying = ''; });
  if (site && site.contact) say('Ashore at ' + site.name + ' with the marines. Three hands go for water.', 'The stranger steps onto the land of ' + site.name + '.', null);
}
export function onEmbark() {
  if (F.hostage) { const near = Math.hypot(F.hostage.king.x - G.foot.x, F.hostage.king.z - G.foot.z) < 9 && F.hostage.sitting <= 0; endHostage(near); }
  F.rite = null;
}
export function flip() { F.lens = F.lens ? 0 : 1; mark('mech:lens'); Hud.lensChanged(); }

// ---------------------------------------------------------------- drawing: figures, field glyphs, links
function fluxRGB(s, out) { // practical: blue/teal · middle: grey/purple · symbolic: red/pink
  if (s < 0.5) { const t = s * 2; out[0] = lerp(34, 148, t) / 255; out[1] = lerp(178, 136, t) / 255; out[2] = lerp(196, 176, t) / 255; }
  else { const t = (s - 0.5) * 2; out[0] = lerp(148, 236, t) / 255; out[1] = lerp(136, 72, t) / 255; out[2] = lerp(176, 116, t) / 255; }
  return out;
}
export function fluxCss(s, a) { const c = fluxRGB(s, [0, 0, 0]); return `rgba(${(c[0] * 255) | 0},${(c[1] * 255) | 0},${(c[2] * 255) | 0},${a})`; }

let glyphs, links, puffMesh; const MAXG = 160, _m = new THREE.Matrix4(), _c3 = [0, 0, 0];
function buildFieldVis() {
  const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(MAXG), 1));
  g.setAttribute('aShare', new THREE.InstancedBufferAttribute(new Float32Array(MAXG), 1));
  g.setAttribute('aCol', new THREE.InstancedBufferAttribute(new Float32Array(MAXG * 3), 3));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uAlpha: { value: 0.6 } },
    vertexShader: 'attribute float aS, aShare; attribute vec3 aCol; varying vec2 vUv; varying float vS, vShare; varying vec3 vCol; void main(){ vUv = uv*2.-1.; vS = aS; vShare = aShare; vCol = aCol; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.); }',
    fragmentShader: `uniform float uAlpha; varying vec2 vUv; varying float vS, vShare; varying vec3 vCol;
      float sdBox(vec2 p, float b, float r){ vec2 q = abs(p) - b + r; return length(max(q,0.)) + min(max(q.x,q.y),0.) - r; }
      void main(){ // square when practical, round when symbolic
        float r = clamp(vS*1.15 - .05, 0., 1.) * .62; float d = sdBox(vUv, .62, r);
        float body = smoothstep(.02, -.02, d) * .55; float edge = smoothstep(.07, .0, abs(d)) ;
        float dr = sdBox(vUv, .88, r*1.42); float ang = atan(vUv.x, -vUv.y)/6.2832 + .5; float arc = smoothstep(.06,.0,abs(dr)) * step(ang, vShare);
        float a = max(max(body, edge), arc); if (a < .02) discard;
        gl_FragColor = vec4(mix(vCol, vec3(1.), arc*.6 + edge*.2), a*uAlpha); }`
  });
  glyphs = new THREE.InstancedMesh(g, mat, MAXG); glyphs.frustumCulled = false; glyphs.renderOrder = 3; G.scene.add(glyphs);
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAXG * 6 * 3), 3)); lg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(MAXG * 6 * 3), 3));
  links = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.4, depthWrite: false })); links.frustumCulled = false; links.renderOrder = 3; G.scene.add(links);
  const pg = new THREE.SphereGeometry(1, 7, 5); puffMesh = new THREE.InstancedMesh(pg, new THREE.MeshBasicMaterial({ color: 0xe8e4da, transparent: true, opacity: 0.6, depthWrite: false }), 24); puffMesh.frustumCulled = false; puffMesh.count = 0; G.scene.add(puffMesh);
  for (let i = 0; i < 2; i++) { const b = P.makeBoat(7, 0xcfc8b4); const w = findWater(-900 + i * 500, 900 + i * 260, 10, 400); b.position.set(w.x, 0.05, w.z); b.rotation.y = 0.8 + i; b.visible = false; G.scene.add(b); blockade.push(b); }
}

let frameN = 0, linkT = 0;
const _hv = new THREE.Vector3();
function poseAgent(ag, dt, cam, gi) {
  const fig = ag.fig;
  if (ag.hidden || ag.away) { fig.group.visible = false; return gi; }
  const d = Math.hypot(ag.x - cam.x, ag.z - cam.z), far = G.camDist > 1500 ? 2600 : 520;
  if (d > far + (ag.isCook ? 1e6 : 0)) { fig.group.visible = false; return gi; }
  fig.group.visible = true;
  const y = standY(ag.x, ag.z);
  fig.place(ag.x, y, ag.z, ag.face);
  // clip from what the model has them doing
  if (!ag.alive) { fig.lie += (1 - fig.lie) * Math.min(1, dt * 3); fig.play('idle-a', 0); }
  else if (ag.v > 0.05) {
    const v = ag.v; let clip = v > 4.2 ? 'sprint' : v > 2.4 ? 'jog' : ag.sneak ? 'crouch-walk' : ag.carrying ? 'walk-carry' : (F.hostage && F.hostage.king === ag) ? 'walk-cautious' : v < 1.1 ? 'walk-relaxed' : 'walk';
    fig.play(clip, v / CLIP_SPEED[clip], 0.25);
  } else {
    let clip = ag.still || 'idle-a', rate = ag.stillRate || 1;
    if (ag.brit && ag.gest > 0) clip = 'interact';
    if (ag.isCook) clip = F.fallen ? 'idle-a' : ag.gest > 0 ? 'interact' : 'idle-a';
    fig.play(clip, rate, 0.35, !(clip === 'kneel' || clip === 'pick-up' && false));
  }
  if (ag.isCook && F.fallen) fig.lie += (1 - fig.lie) * Math.min(1, dt * 2);
  if (ag.carrying !== fig.holding && (ag.carrying || fig.held.carry)) { fig.hold(ag.carrying || ag.hold || null); if (!ag.carrying && ag.hold) fig.hold(ag.hold); }
  if (d < 260 || (frameN + ag.idx) % 2 === 0) fig.update(d < 260 ? dt : dt * 2);
  if (ag.ritePose) { fig._add('upperarm01L', 0, 0, 1.25); fig._add('upperarm01R', 0, 0, -1.25); }
  // the ground glyph: the flux-field node under this person
  if (gi < MAXG && d < 700) {
    const sz = (0.9 + 0.9 * ag.pAct) * (1 + Math.min(3, G.camDist / 160));
    _m.makeScale(sz, 1, sz); _m.setPosition(ag.x, y + 0.07, ag.z); glyphs.setMatrixAt(gi, _m);
    glyphs.geometry.attributes.aS.array[gi] = ag.s;
    glyphs.geometry.attributes.aShare.array[gi] = F.lens ? ag.shareS : 1 - ag.shareS;
    fluxRGB(ag.s, _c3); glyphs.geometry.attributes.aCol.array.set(_c3, gi * 3);
    ag._gi = gi; gi++;
  } else ag._gi = -1;
  return gi;
}

export function animate(dt) {
  frameN++;
  const cam = G.camera.position, ct = { x: G.cam.tx, z: G.cam.tz };
  // Cook rides in whatever carries him
  const cook = F.cookAg, cf = cook.fig;
  let gi = 0;
  if (G.mode === 'foot') { gi = poseAgent(cook, dt, ct, gi); }
  else {
    cf.group.visible = true; cook._gi = -1;
    if (G.mode === 'ship') { const s = G.shipS; cf.place(s.x - Math.cos(s.hdg) * 12, 4.3 + G.ship.position.y, s.z - Math.sin(s.hdg) * 12, s.hdg); cf.play('idle-foldarms'); }
    else { const b = G.boatS; cf.place(b.x - Math.cos(b.hdg) * 2.6, 0.15 + G.boat.position.y, b.z - Math.sin(b.hdg) * 2.6, b.hdg); cf.play('sitting-idle'); cf.sink = 0.3; }
    cf.update(dt); if (G.mode !== 'boat') cf.sink = 0;
  }
  if (G.mode !== 'boat') cf.sink = 0;
  // marines sit in the boat while she is under oars
  F.party.forEach((m, i) => {
    if (G.mode === 'boat') { const b = G.boatS, fx = 1.9 - (i >> 1) * 1.45, sd = (i % 2 ? 0.5 : -0.5); m.fig.group.visible = true; m.fig.place(b.x + Math.cos(b.hdg) * fx - Math.sin(b.hdg) * sd, G.boat.position.y + 0.12, b.z + Math.sin(b.hdg) * fx + Math.cos(b.hdg) * sd, b.hdg + Math.PI); m.fig.play('sitting-idle'); m.fig.sink = 0.3; m.fig.paddle = Math.min(1, Math.abs(b.v) + 0.1) * 0.6; m.fig.update(dt); m._gi = -1; }
    else { m.fig.sink = 0; m.fig.paddle = 0; if (G.mode === 'foot') gi = poseAgent(m, dt, ct, gi); else m.fig.group.visible = false; }
  });
  for (const ag of F.water) gi = poseAgent(ag, dt, ct, gi);
  for (const ag of F.camp) gi = poseAgent(ag, dt, ct, gi);
  for (const site of F.sites) {
    for (const ag of site.agents) gi = poseAgent(ag, dt, ct, gi);
    for (const cn of site.canoes) {
      const bob = cn.state ? Math.sin(G.time * 1.7 + cn.slot) * 0.06 : 0;
      cn.mesh.position.set(cn.x, cn.state ? 0.02 + bob : Math.max(0.15, H(cn.x, cn.z) + 0.3), cn.z); cn.mesh.rotation.set(cn.state ? Math.sin(G.time * 1.3 + cn.slot) * 0.04 : 0.12, -cn.face, 0);
      cn.crew.visible = cn.state !== 0;
      if (cn.crew.visible) cn.crew.children.forEach((m, k) => { m.rotation.z = Math.sin(G.time * 3.4 + k * 1.3 + cn.slot) * 0.16 * (cn.v > 0 ? 1 : 0.2); m.rotation.x = Math.sin(G.time * 3.4 + k) * 0.05; });
    }
  }
  glyphs.count = gi; glyphs.instanceMatrix.needsUpdate = true;
  for (const k of ['aS', 'aShare', 'aCol']) glyphs.geometry.attributes[k].needsUpdate = true;
  glyphs.material.uniforms.uAlpha.value = 0.3 + 0.5 * smooth(12, 140, G.camDist);
  // links: the more collective two neighbours are, the likelier the tie between them is drawn
  linkT -= dt;
  if (linkT <= 0) {
    linkT = 0.25; const pos = links.geometry.attributes.position.array, col = links.geometry.attributes.color.array; let n = 0;
    const add = (a, b) => { if (n >= MAXG * 3) return; const ya = standY(a.x, a.z) + 0.12, yb = standY(b.x, b.z) + 0.12; pos.set([a.x, ya, a.z, b.x, yb, b.z], n * 6); fluxRGB(a.s, _c3); col.set(_c3, n * 6); fluxRGB(b.s, _c3); col.set(_c3, n * 6 + 3); n++; };
    for (const site of F.sites) { const A = site.agents; for (let i = 0; i < A.length; i++) { const a = A[i]; if (a._gi < 0 || a._gi === undefined || !a.alive || a.hidden || a.away) continue; for (let j = i + 1; j < A.length; j++) { const b = A[j]; if (b._gi < 0 || b._gi === undefined || !b.alive || b.hidden || b.away) continue; const d = Math.hypot(a.x - b.x, a.z - b.z); if (d < 11 && (a.c + b.c) * 0.5 > 0.25 + 0.6 * hash01(i * 31 + j * 17)) add(a, b); } } }
    if (G.mode === 'foot') for (const m of F.party) if (m.alive && (m.c + cook.c) * 0.5 > 0.4) add(m, cook);
    links.geometry.setDrawRange(0, n * 2); links.geometry.attributes.position.needsUpdate = true; links.geometry.attributes.color.needsUpdate = true;
  }
  // powder smoke
  let pn = 0; for (let i = G.puffs.length - 1; i >= 0; i--) { const p = G.puffs[i]; p.t += dt; if (p.t > 4) { G.puffs.splice(i, 1); continue; } if (pn < 24) { const s = 0.4 + p.t * 0.9; _m.makeScale(s, s, s); _m.setPosition(p.x + p.t * 0.4, p.y + p.t * 0.5, p.z); puffMesh.setMatrixAt(pn++, _m); } }
  puffMesh.count = pn; puffMesh.instanceMatrix.needsUpdate = true;
  // season things: Lono's standard stands while the Makahiki is open
  PLACES.heiau.akua.visible = season(F.day) > 0.25;
  pickFocus();
}

function pickFocus() {
  let best = null, bd = 1e9; const ptr = F.ptr, cam = G.camera, w = window.innerWidth, h = window.innerHeight;
  const consider = ag => {
    if (!ag.fig.group.visible || ag.hidden || ag.away) return;
    _hv.set(ag.x, standY(ag.x, ag.z) + 1.2, ag.z).project(cam); if (_hv.z > 1) return;
    const sx = (_hv.x * 0.5 + 0.5) * w, sy = (-_hv.y * 0.5 + 0.5) * h; ag._sx = sx; ag._sy = sy;
    let d;
    if (ptr) { d = Math.hypot(sx - ptr.x, sy - ptr.y); if (d > 46) return; }
    else if (G.mode === 'foot') { d = Math.hypot(ag.x - G.foot.x, ag.z - G.foot.z); if (d > 14 || ag.isCook) return; d += ag.brit ? 6 : 0; }
    else return;
    if (d < bd) { bd = d; best = ag; }
  };
  for (const site of F.sites) for (const ag of site.agents) consider(ag);
  for (const ag of F.brits) consider(ag);
  F.focus = best;
}

export const Model = {
  F, init(g) { G = g; BDI = JSON.parse(document.getElementById('bdi').textContent); populate(); buildFieldVis(); mark('mech:vectors', 'mech:softmax', 'mech:geo', 'mech:agents', 'mech:source', 'mech:bdi', 'mech:tree'); },
  setHud(h) { Hud = h; }, update, animate, engage, flip, onLower, onAboard, onWeigh, onLanding, onEmbark, season, dateLabel, PHASES, standY
};
