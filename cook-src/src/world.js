// The bay as it was dressed in January 1779: villages, the heiau, the camp, trees, walls.
import * as THREE from 'three';
import { H, ll, findLand, findWater, seaward, slope, fbm, T } from './terrain.js';
import * as P from './props.js';

export const PLACES = {};
const rnd = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();

function village(scene, name, lat, lon, nHouse, spread, opts = {}) {
  const c0 = ll(lat, lon), c = findLand(c0.x, c0.z, 1.5, 300, 0.25);
  const sea = seaward(c.x, c.z);
  // the landing: walk seaward from the centre to the waterline
  let bx = c.x, bz = c.z;
  for (let i = 0; i < 80 && H(bx + Math.cos(sea) * 4, bz + Math.sin(sea) * 4) > 0.5; i++) { bx += Math.cos(sea) * 4; bz += Math.sin(sea) * 4; }
  const houses = [];
  for (let i = 0, tries = 0; houses.length < nHouse && tries < 400; tries++) {
    const a = rnd() * 6.283, r = 14 + Math.sqrt(rnd()) * spread, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r, h = H(x, z);
    if (h < 1.6 || slope(x, z) > 0.22) continue;
    if (houses.some(o => Math.hypot(o.x - x, o.z - z) < 13)) continue;
    if (opts.avoid && opts.avoid.some(o => Math.hypot(o.x - x, o.z - z) < o.r)) continue;
    const big = i < (opts.big || 0); i++;
    houses.push({ x, z, y: h, r: -sea + (rnd() - 0.5) * 0.9, big });
  }
  for (const h of houses) { const m = h.big ? P.makeHale(5.5, 10, 4.8, 0x8f7a48) : P.makeHale(3.6 + rnd() * 1.2, 5.5 + rnd() * 2, 3.0 + rnd() * 0.8, rnd() < 0.5 ? 0x9a8450 : 0x86703f); m.position.set(h.x, h.y - 0.15, h.z); m.rotation.y = h.r; scene.add(m); }
  for (const h of houses) SOLID.push({ x: h.x, z: h.z, r: h.big ? 4.2 : 2.9 });
  const site = { name, x: c.x, z: c.z, sea, beach: { x: bx, z: bz }, houses };
  PLACES[name] = site;
  return site;
}

const SOLID = [];
export function blocked(x, z) { for (const o of SOLID) if (Math.abs(x - o.x) < o.r && Math.abs(z - o.z) < o.r && Math.hypot(x - o.x, z - o.z) < o.r) return true; return false; }
export function buildWorld(scene, lowPower) {
  // --- Hikiau and Nāpōʻopoʻo: the priests' shore
  const hk = ll(19.47417, -155.91944), hkL = findLand(hk.x, hk.z, 3, 200, 0.2);
  const heiau = P.makeHeiau(); const hSea = seaward(hkL.x, hkL.z);
  heiau.position.set(hkL.x, H(hkL.x, hkL.z) - 0.8, hkL.z); heiau.rotation.y = -hSea; // tower end toward the sea
  scene.add(heiau);
  PLACES.heiau = { x: hkL.x, z: hkL.z, y: heiau.position.y + heiau.userData.top, sea: hSea, obj: heiau, r: 34 };
  const local = (lx, lz) => { const c = Math.cos(hSea), s = Math.sin(hSea); return { x: hkL.x + lx * c - lz * s, z: hkL.z + lx * s + lz * c }; };
  PLACES.heiau.local = local;
  PLACES.heiau.steps = local(-36, 0); PLACES.heiau.altar = local(4, 0); PLACES.heiau.imagesAt = local(10, 0);
  // the astronomers' field beside the heiau (a sweet-potato patch, walled)
  const ob0 = local(-10, 62), ob = findLand(ob0.x, ob0.z, 2, 120, 0.15);
  const obs = P.makeObservatory(); obs.position.set(ob.x, H(ob.x, ob.z), ob.z); obs.rotation.y = -hSea; scene.add(obs);
  PLACES.camp = { x: ob.x, z: ob.z, r: 26 };
  const wands = new THREE.Group(); // pūloʻuloʻu: the field is put under kapu by the priests
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, x = ob.x + Math.cos(a) * 26, z = ob.z + Math.sin(a) * 26; const w = P.makeWand(); w.position.set(x, H(x, z), z); wands.add(w); }
  wands.visible = false; scene.add(wands); PLACES.camp.wands = wands;
  const mast = P.makeMastOnTrestles(); const mp = findLand(ob.x + Math.cos(hSea) * 30, ob.z + Math.sin(hSea) * 30, 1.2, 80, 0.15); mast.position.set(mp.x, H(mp.x, mp.z), mp.z); mast.rotation.y = -hSea + 1.57; mast.visible = false; scene.add(mast);
  PLACES.camp.mast = mast; PLACES.camp.mastAt = mp;
  const akua = P.makeAkuaLoa(); const ak = local(30, -4); akua.position.set(ak.x, Math.max(0.5, H(ak.x, ak.z)), ak.z); akua.rotation.y = -hSea + 1.57; scene.add(akua); PLACES.heiau.akua = akua;
  const avoid = [{ x: hkL.x, z: hkL.z, r: 46 }, { x: ob.x, z: ob.z, r: 32 }];
  const nap = village(scene, 'Nāpōʻopoʻo', 19.4713, -155.9190, lowPower ? 12 : 20, 170, { avoid, big: 1 });
  nap.heiau = PLACES.heiau;
  // --- Kaʻawaloa: the chiefs' shore, on the lava flat under the pali
  const kaa = village(scene, 'Kaʻawaloa', 19.4812, -155.9333, lowPower ? 14 : 24, 190, { big: 3 });
  kaa.royal = kaa.houses[0];
  const mon = ll(19.48139, -155.93361), ld = findLand(mon.x, mon.z, 0.6, 120, 0.3);
  // the landing rock: nearest waterline to the monument site
  const ls = seaward(ld.x, ld.z); let lx = ld.x, lz = ld.z;
  for (let i = 0; i < 60 && H(lx + Math.cos(ls) * 3, lz + Math.sin(ls) * 3) > 0.4; i++) { lx += Math.cos(ls) * 3; lz += Math.sin(ls) * 3; }
  kaa.beach = { x: lx, z: lz }; kaa.sea = ls;
  // --- lesser villages along the coast
  const keei = village(scene, 'Keʻei', 19.4622, -155.9225, lowPower ? 5 : 8, 120);
  const hon = village(scene, 'Hōnaunau', 19.4222, -155.9098, lowPower ? 6 : 10, 150, { big: 1 });
  const pu = P.makeWall(60); const pw = findLand(hon.x + 40, hon.z + 20, 1.5, 100, 0.2); pu.position.set(pw.x, H(pw.x, pw.z), pw.z); pu.scale.set(1, 3, 2.5); scene.add(pu); // the great wall of the puʻuhonua
  // upland farms above the pali
  const up = ll(19.4772, -155.9080), upl = findLand(up.x, up.z, 150, 500, 0.3);
  PLACES.upland = { name: 'the uplands', x: upl.x, z: upl.z };
  // anchorage in the bay, off Kaʻawaloa where the ships lay
  PLACES.anchor = findWater(-380, -60, 14, 300);
  PLACES.anchor2 = findWater(-120, 60, 14, 300);
  PLACES.entry = { x: -2050, z: 760 };

  // --- trees: coconut along the shore flats, breadfruit and kukui in the field belt
  const palms = [], ulu = [], kukui = [];
  const nP = lowPower ? 260 : 620, nU = lowPower ? 380 : 1000;
  for (const v of [nap, kaa, keei, hon]) for (let i = 0; i < nP / 4; i++) {
    const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 330, x = v.x + Math.cos(a) * r, z = v.z + Math.sin(a) * r, h = H(x, z);
    if (h < 1.2 || h > 40 || slope(x, z) > 0.3) continue;
    if (Math.hypot(x - hkL.x, z - hkL.z) < 40 || Math.hypot(x - ob.x, z - ob.z) < 30) continue;
    if (v.houses.some(o => Math.hypot(o.x - x, o.z - z) < 6)) continue;
    palms.push({ x, y: h - 0.2, z, r: rnd() * 6.283, s: 0.8 + rnd() * 0.5 });
  }
  for (let i = 0; i < nU * 3; i++) {
    const x = T.minX + 800 + rnd() * (T.maxX - T.minX - 900), z = T.minZ + 300 + rnd() * (T.maxZ - T.minZ - 600), h = H(x, z);
    if (h < 60 || slope(x, z) > 0.45) continue;
    const dense = h > 560 ? 1 : h > 130 ? 0.5 : 0.12;
    if (rnd() > dense * (0.4 + fbm(x * 0.003, z * 0.003))) continue;
    (h > 400 || rnd() < 0.4 ? kukui : ulu).push({ x, y: h - 0.3, z, r: rnd() * 6.283, s: 0.9 + rnd() * 0.9 });
    if (ulu.length + kukui.length > nU) break;
  }
  scene.add(P.makeTrees(palms, 'palm'), P.makeTrees(ulu, 'ulu'), P.makeTrees(kukui, 'kukui'));
  // hogs rooting about the villages
  const hogs = []; for (const v of [nap, kaa, keei, hon]) for (let i = 0; i < 7; i++) { const a = rnd() * 6.283, r = 20 + rnd() * 90, x = v.x + Math.cos(a) * r, z = v.z + Math.sin(a) * r, h = H(x, z); if (h > 1.5) hogs.push({ x, y: h, z, r: rnd() * 6.283, s: 0.8 + rnd() * 0.5 }); }
  scene.add(P.instanced(P.makeHog(), hogs));
  // stone walls of the field system near the villages
  const walls = []; for (const v of [nap, kaa]) for (let i = 0; i < 10; i++) { const a = -v.sea + Math.PI + (rnd() - 0.5) * 1.6, r = 120 + rnd() * 160, x = v.x + Math.cos(a) * r, z = v.z + Math.sin(a) * r, h = H(x, z); if (h > 2 && slope(x, z) < 0.3) walls.push({ x, y: h - 0.2, z, r: rnd() * 3.14 }); }
  scene.add(P.instanced(P.makeWall(26), walls));
  return { heiau, sites: [nap, kaa, keei, hon] };
}
