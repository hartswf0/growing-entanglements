// Things of the bay, at their real sizes in metres: ships, boats, canoes, hale, the heiau, the camp.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
const matDS = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
export const propMat = mat, propMatDS = matDS;

function tint(g, c) {
  const col = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  if (g.index) g = g.toNonIndexed();
  g.deleteAttribute('uv');
  return g;
}
const box = (w, h, d, c, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); g.translate(x, y, z); return tint(g, c); };
const cyl = (r0, r1, h, c, x = 0, y = 0, z = 0, seg = 6, rx = 0, rz = 0) => { const g = new THREE.CylinderGeometry(r0, r1, h, seg); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); g.translate(x, y, z); return tint(g, c); };
const merged = (parts, ds) => { const g = mergeGeometries(parts.map(p => { p.computeVertexNormals(); return p; })); return new THREE.Mesh(g, ds ? matDS : mat); };

// A hull lofted from stations along its length (x forward): open U sections from gunwale to keel.
function hull(len, beam, depth, c, sheer = 0.5, stern = 0.1, free = null) {
  const N = 12, R = 8, pos = [], idx = [];
  if (free === null) free = depth * 0.45;
  for (let i = 0; i <= N; i++) {
    const t = i / N, x = (t - 0.5) * len;
    const w = beam * 0.5 * Math.pow(Math.sin(Math.PI * Math.min(1, t * (1 - stern) + stern)), 0.6);
    const top = free + sheer * depth * 0.25 * Math.pow(Math.abs(t - 0.45) * 2, 2);
    const dp = depth * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)));
    for (let j = 0; j <= R; j++) { const a = (j / R) * Math.PI, cz = Math.cos(a); pos.push(x, top - Math.sin(a) * dp, Math.sign(cz) * Math.pow(Math.abs(cz), 0.6) * w); }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j, b = a + R + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  return tint(g, c);
}

// HMS Resolution: a Whitby collier, 33.7 m on deck, 10.7 m beam. Sails are separate so they can be furled.
export function makeShip(len = 33.7, beam = 10.7, name = 'Resolution') {
  const g = new THREE.Group(); g.name = name;
  const P = [];
  P.push(hull(len, beam, 6.4, 0x3b2a1c, 0.6, 0.16, 2.9));
  P.push(box(len * 0.9, 0.25, beam * 0.8, 0x9a7a52, 0, 2.7, 0));                 // deck
  P.push(box(len * 0.92, 0.5, 0.25, 0xc9a23a, 0, 2.2, beam * 0.47), box(len * 0.92, 0.5, 0.25, 0xc9a23a, 0, 2.2, -beam * 0.47)); // ochre strake
  P.push(box(len * 0.2, 1.6, beam * 0.74, 0x4a3524, -len * 0.38, 3.4, 0));       // quarterdeck
  P.push(box(0.3, 2.2, beam * 0.6, 0x2a2018, -len * 0.49, 2.6, 0));              // stern
  const masts = [[len * 0.28, 30], [-len * 0.02, 34], [-len * 0.3, 24]];
  for (const [x, h] of masts) {
    P.push(cyl(0.22, 0.38, h, 0x6b4a2a, x, 2.7 + h / 2, 0));
    for (const [yy, w] of [[0.42, 0.62], [0.68, 0.48], [0.9, 0.34]]) P.push(cyl(0.12, 0.12, beam * 2.2 * w, 0x3a2a1a, x, 2.7 + h * yy, 0, 5, Math.PI / 2));
    P.push(box(1.6, 0.15, 2.4, 0x3a2a1a, x, 2.7 + h * 0.45, 0));
  }
  P.push(cyl(0.16, 0.26, 13, 0x6b4a2a, len * 0.5 + 4.5, 5.2, 0, 5, 0, -1.2));     // bowsprit
  // standing rigging
  for (const [x, h] of masts) for (const s of [-1, 1]) P.push(cyl(0.035, 0.035, Math.hypot(h * 0.42, beam * 0.5), 0x1a1612, x - 1, 2.7 + h * 0.21, s * beam * 0.25, 3, s * Math.atan2(beam * 0.5, h * 0.42)));
  // boats on the booms
  P.push(box(7, 0.9, 2, 0x8a7a62, len * 0.1, 3.5, 0));
  g.add(merged(P));
  const sails = new THREE.Group(); const S = [];
  for (const [x, h] of masts) for (const [y0, y1, w] of [[0.44, 0.66, 0.6], [0.69, 0.88, 0.46]]) {
    const sg = new THREE.PlaneGeometry(beam * 2.2 * w, h * (y1 - y0), 4, 3); const p = sg.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.cos(p.getX(i) / (beam * 1.1 * w) * 1.4) * 1.3 * (1 - Math.abs(p.getY(i)) / (h * (y1 - y0)) * 0.6));
    sg.rotateY(Math.PI / 2); sg.translate(x + 0.3, 2.7 + h * (y0 + y1) / 2, 0); S.push(tint(sg, 0xe9e2cf));
  }
  const sm = merged(S, true); sm.material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x5a554a }); sails.add(sm); g.add(sails);
  const furled = []; for (const [x, h] of masts) for (const [yy, w] of [[0.66, 0.6], [0.88, 0.46]]) furled.push(cyl(0.3, 0.3, beam * 2.1 * w, 0xddd5c0, x, 2.7 + h * yy - 0.25, 0, 6, Math.PI / 2));
  const fm = merged(furled); fm.visible = false; g.add(fm);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.9), new THREE.MeshBasicMaterial({ color: 0xb81e1e, side: THREE.DoubleSide })); flag.position.set(-len * 0.5 - 1.5, 9.5, 0); g.add(flag);
  const jack = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.95), new THREE.MeshBasicMaterial({ color: 0x1c2a6a, side: THREE.DoubleSide })); jack.position.set(-len * 0.5 - 0.6, 9.95, 0.02); g.add(jack);
  g.userData = { sails: sm, furled: fm, len, beam, foremast: null };
  g.userData.setSail = on => { sm.visible = on; fm.visible = !on; };
  return g;
}

// ship's pinnace / launch / cutter, 7–8 m, six oars
export function makeBoat(len = 7.6, c = 0xd8d2c0) {
  const g = new THREE.Group(); const P = [hull(len, 2.1, 1.0, c, 0.4, 0.12, 0.6)];
  for (let i = 0; i < 4; i++) P.push(box(0.22, 0.05, 1.7, 0x8a6a42, -len * 0.3 + i * len * 0.2, 0.42, 0));
  P.push(box(len * 0.96, 0.08, 0.08, 0x2a2018, 0, 0.5, 1.0), box(len * 0.96, 0.08, 0.08, 0x2a2018, 0, 0.5, -1.0));
  g.add(merged(P, true));
  const oars = new THREE.Group();
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const o = new THREE.Mesh(cyl(0.035, 0.035, 3.4, 0x9a7a52, 0, 0, s * 1.7, 4, Math.PI / 2), mat); o.position.set(-len * 0.2 + i * len * 0.2, 0.55, 0); o.userData.s = s; oars.add(o); }
  g.add(oars); g.userData = { oars, len };
  return g;
}

// waʻa kaukahi: single hull with ama (float) on ʻiako (booms); waʻa kaulua: two hulls, platform, crab-claw sail
export function makeCanoe(double = false) {
  const g = new THREE.Group(); const L = double ? 16 : 7.2, P = [];
  if (!double) {
    P.push(hull(L, 0.52, 0.62, 0x241812, 1.2, 0, 0.34));
    P.push(box(L * 0.92, 0.07, 0.05, 0xd8c890, 0, 0.3, 0.27), box(L * 0.92, 0.07, 0.05, 0xd8c890, 0, 0.3, -0.27));
    P.push(cyl(0.1, 0.1, L * 0.62, 0xc8b070, 0, 0.02, 1.75, 6, 0, Math.PI / 2));
    for (const x of [-1.1, 1.3]) P.push(box(0.07, 0.07, 2.0, 0x8a6a42, x, 0.32, 0.9, 0, -0.12));
  } else {
    for (const s of [-1, 1]) { P.push(hull(L, 0.8, 0.95, 0x241812, 1.2, 0, 0.6).translate(0, 0, s * 1.5)); }
    P.push(box(L * 0.4, 0.1, 3.6, 0x9a7a52, 0, 0.62, 0));
    for (const x of [-4.5, -1.5, 1.5, 4.5]) P.push(box(0.1, 0.1, 3.6, 0x8a6a42, x, 0.55, 0));
    P.push(cyl(0.09, 0.12, 8.5, 0x6b4a2a, 1.5, 4.8, 0));
  }
  g.add(merged(P, true));
  if (double) { // peʻa: the inverted-triangle mat sail
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute([1.6, 0.9, 0, 1.6, 9.2, 0, -4.6, 8.6, 0, 1.6, 0.9, 0, -4.6, 8.6, 0, -1.2, 5.2, 0], 3));
    const s = new THREE.Mesh(tint(sg, 0xd9c48a), matDS); s.geometry.computeVertexNormals(); g.add(s);
  }
  g.userData = { L, double, seats: double ? [[-4.5, -1.5], [-2.5, -1.5], [-4.5, 1.5], [-2.5, 1.5], [3.6, -1.5], [3.6, 1.5], [0, 0]] : [[-1.7, 0], [0.2, 0], [1.9, 0]], seatY: double ? 0.62 : 0.02 };
  return g;
}

// hale pili: pole frame thatched with pili grass down to a low stone footing
export function makeHale(w = 4.5, l = 7.5, h = 4.2, c = 0xb39a5c) {
  const P = [];
  const roof = new THREE.BufferGeometry(); const a = w / 2, b = l / 2, e = 0.5, r = h, k = b * 0.72;
  roof.setAttribute('position', new THREE.Float32BufferAttribute([
    -a, e, -b, -a, e, b, 0, r, k, -a, e, -b, 0, r, k, 0, r, -k,
    a, e, b, a, e, -b, 0, r, -k, a, e, b, 0, r, -k, 0, r, k,
    -a, e, b, a, e, b, 0, r, k, a, e, -b, -a, e, -b, 0, r, -k], 3));
  P.push(tint(roof, c));
  P.push(box(w, e, l, 0x8a7a52, 0, e / 2, 0), box(w + 0.5, 0.25, l + 0.5, 0x3a3836, 0, 0.1, 0));
  P.push(box(0.05, 1.2, 0.8, 0x1a1410, a * 0.72, 0.9, 0, 0, 0, 0.5));
  P.push(cyl(0.05, 0.05, l * 0.8, 0x6b4a2a, 0, r + 0.03, 0, 4, Math.PI / 2));
  return merged(P, true);
}

// Hikiau heiau: a dry-stone platform (about 50 × 30 m as it stood), a wooden paling, the row of kiʻi
// before the lele (offering stand), the ʻanuʻu oracle tower and the hale at the seaward end.
export function makeHeiau() {
  const g = new THREE.Group(); const P = [];
  const stone = [0x3b3a3a, 0x444240, 0x353433];
  P.push(box(52, 3.2, 32, stone[0], 0, 1.6, 0), box(48, 0.8, 28, stone[1], 0, 3.5, 0), box(20, 0.7, 14, stone[2], 12, 4.2, 0));
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.8 + (i % 5) * 0.25; P.push(box(r * 1.6, r, r * 1.4, stone[i % 3], Math.cos(a) * 27 * (0.9 + (i % 3) * 0.05), r * 0.45, Math.sin(a) * 17, a)); }
  for (let i = 0; i < 8; i++) P.push(box(3.2, 0.4, 1.0, stone[(i + 1) % 3], -27.5 - i * 0.9, 3.0 - i * 0.4, 0)); // steps on the inland end
  // ʻanuʻu tower: lashed poles, sheathed in white kapa
  for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) P.push(cyl(0.09, 0.11, 8, 0x6b4a2a, 18 + x, 8.5, z, 5));
  for (const y of [6, 8, 10, 12]) P.push(box(3.2, 0.08, 3.2, 0x6b4a2a, 18, y, 0));
  P.push(box(3.0, 5.0, 0.06, 0xf2efe2, 18, 9.6, 1.55), box(0.06, 5.0, 3.0, 0xf2efe2, 19.55, 9.6, 0));
  // lele (offering stand) and hale
  P.push(box(3, 0.1, 1.4, 0x7a5a3a, 6, 6.1, 0)); for (const [x, z] of [[-1.3, -0.6], [1.3, -0.6], [-1.3, 0.6], [1.3, 0.6]]) P.push(cyl(0.06, 0.06, 1.6, 0x6b4a2a, 6 + x, 5.3, z, 4));
  g.add(merged(P));
  const h1 = makeHale(4, 7, 3.6); h1.position.set(-12, 3.9, -7); g.add(h1);
  const h2 = makeHale(3.5, 5, 3.2); h2.position.set(-14, 3.9, 7); h2.rotation.y = 0.4; g.add(h2);
  // kiʻi: carved images in a crescent, the central one smaller, wrapped in red
  const images = new THREE.Group();
  for (let i = 0; i < 12; i++) {
    const a = (i - 5.5) * 0.16, r = 9, x = 6 + Math.cos(a) * r - 2, z = Math.sin(a) * r * 1.4;
    const Q = [cyl(0.2, 0.26, 2.6, 0x2b1c12, 0, 1.3, 0, 6), box(0.62, 0.7, 0.5, 0x2b1c12, 0, 2.9, 0), box(0.9, 0.5, 0.12, 0x2b1c12, 0, 3.45, 0)];
    const m = merged(Q); m.position.set(x, 4.55, z); m.rotation.y = -Math.PI / 2 - a; images.add(m);
  }
  const ku = merged([cyl(0.16, 0.2, 1.3, 0x2b1c12, 0, 0.65, 0, 6), box(0.5, 0.5, 0.4, 0x2b1c12, 0, 1.55, 0), box(0.56, 0.6, 0.46, 0xa81c16, 0, 0.8, 0)]);
  ku.position.set(9.5, 4.55, 0); ku.rotation.y = -Math.PI / 2; images.add(ku);
  g.add(images);
  // paling: the fence the ships bought for firewood
  const fence = new THREE.Group(); const FP = [];
  const run = (x0, z0, x1, z1) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.9); for (let i = 0; i <= n; i++) { const t = i / n; FP.push(cyl(0.06, 0.07, 1.7 + (i % 3) * 0.12, 0x7a6244, x0 + (x1 - x0) * t, 4.7, z0 + (z1 - z0) * t, 4)); } FP.push(box(Math.hypot(x1 - x0, z1 - z0), 0.07, 0.07, 0x6b5438, (x0 + x1) / 2, 5.1, (z0 + z1) / 2, -Math.atan2(z1 - z0, x1 - x0))); };
  run(-23, -13, 23, -13); run(23, -13, 23, 13); run(23, 13, -23, 13); run(-23, 13, -23, 3); run(-23, -3, -23, -13);
  fence.add(merged(FP)); g.add(fence);
  g.userData = { images, fence, ku, top: 3.9 };
  return g;
}

export function makeTent(c = 0xe6dfc8) {
  const r = new THREE.BufferGeometry(); const a = 2, b = 2.6, h = 2.3;
  r.setAttribute('position', new THREE.Float32BufferAttribute([-a, 0, -b, -a, 0, b, 0, h, b, -a, 0, -b, 0, h, b, 0, h, -b, a, 0, b, a, 0, -b, 0, h, -b, a, 0, b, 0, h, -b, 0, h, b, a, 0, -b, -a, 0, -b, 0, h, -b], 3));
  return merged([tint(r, c)], true);
}
export function makeObservatory() { // astronomers' clock tent, quadrant and telescope in the sweet-potato field
  const g = new THREE.Group();
  const t1 = makeTent(); t1.position.set(0, 0, 0); const t2 = makeTent(0xdcd4bb); t2.position.set(7, 0, 2); t2.rotation.y = 0.4; g.add(t1, t2);
  const P = []; for (let i = 0; i < 3; i++) { const a = i * 2.09; P.push(cyl(0.03, 0.03, 1.5, 0x6b4a2a, 3.5 + Math.cos(a) * 0.35, 0.7, -4 + Math.sin(a) * 0.35, 4, Math.sin(a) * 0.25, -Math.cos(a) * 0.25)); }
  P.push(cyl(0.05, 0.06, 1.2, 0xb8973a, 3.5, 1.55, -4, 6, 0.9)); P.push(box(1.2, 0.9, 0.7, 0x5a4630, -3, 0.45, -3), box(0.5, 1.6, 0.4, 0x3a2a1c, -3, 1.2, -3));
  g.add(merged(P)); return g;
}
export function makeMastOnTrestles() { // the sprung foremast, hauled ashore for the carpenters
  const P = [cyl(0.3, 0.42, 26, 0x7a5a36, 0, 1.25, 0, 7, 0, Math.PI / 2)];
  for (const x of [-9, 0, 9]) P.push(box(0.2, 1.1, 1.8, 0x5a4630, x, 0.55, 0), box(0.25, 0.15, 2.2, 0x5a4630, x, 0.95, 0));
  P.push(box(2.2, 0.06, 1.4, 0xd8c8a0, 4, 0.03, 2.2));
  return merged(P);
}
export function makeWand(h = 2.4) { return merged([cyl(0.03, 0.035, h, 0x6b4a2a, 0, h / 2, 0, 4), tint(new THREE.SphereGeometry(0.22, 7, 5).translate(0, h + 0.1, 0), 0xf4f1e6)]); }
// akua loa: Lono's standard, a tall staff with a crosspiece hung with white kapa — the shape of a yard and sail
export function makeAkuaLoa() {
  const P = [cyl(0.05, 0.06, 4.8, 0x5a3d24, 0, 2.4, 0, 5), box(2.6, 0.07, 0.07, 0x5a3d24, 0, 4.4, 0), box(0.2, 0.26, 0.2, 0x2b1c12, 0, 4.9, 0)];
  P.push(box(1.0, 2.6, 0.02, 0xf4f1e6, -0.75, 3.05, 0), box(1.0, 2.6, 0.02, 0xf4f1e6, 0.75, 3.05, 0));
  for (const x of [-1.3, 1.3]) P.push(tint(new THREE.SphereGeometry(0.1, 5, 4).translate(x, 4.3, 0), 0x2b2b2b));
  return merged(P, true);
}
export function makeOfferings() { // hoʻokupu: hogs, breadfruit, sugar cane, kapa laid in a heap
  const P = [];
  for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.3 + (i % 4) * 0.45; const s = new THREE.SphereGeometry(0.22 + (i % 3) * 0.06, 6, 5); if (i % 4 === 0) s.scale(1.9, 0.9, 1); s.translate(Math.cos(a) * r, 0.2 + (i % 2) * 0.22, Math.sin(a) * r); P.push(tint(s, [0x6b4a3c, 0x7a9a3a, 0xc8a850, 0xd9cba4][i % 4])); }
  return merged(P);
}
export function makeWall(len) { return merged([box(len, 1.0, 0.8, 0x3b3a3a, 0, 0.5, 0), box(len * 0.96, 0.25, 0.6, 0x464442, 0, 1.1, 0)]); }
export function makeHog() { const s = new THREE.SphereGeometry(0.26, 7, 5); s.scale(1.8, 1, 0.9); s.translate(0, 0.32, 0); const h = new THREE.SphereGeometry(0.15, 6, 4); h.translate(0.5, 0.36, 0); return merged([tint(s, 0x4a352c), tint(h, 0x4a352c), box(0.07, 0.25, 0.07, 0x3a2a22, 0.25, 0.12, 0.12), box(0.07, 0.25, 0.07, 0x3a2a22, -0.25, 0.12, -0.12), box(0.07, 0.25, 0.07, 0x3a2a22, 0.25, 0.12, -0.12), box(0.07, 0.25, 0.07, 0x3a2a22, -0.25, 0.12, 0.12)]); }

// instanced coconut palms and broad upland trees (kukui, ʻulu)
export function makeTrees(list, kind) {
  const P = [];
  if (kind === 'palm') {
    P.push(cyl(0.12, 0.2, 9, 0x6e5a44, 0.5, 4.5, 0, 5, 0, -0.1));
    for (let i = 0; i < 8; i++) { const a = i * 0.785; const f = new THREE.BufferGeometry(); const L = 3.6, dx = Math.cos(a), dz = Math.sin(a);
      f.setAttribute('position', new THREE.Float32BufferAttribute([1, 9, 0, 1 + dx * L * 0.5 - dz * 0.5, 9.5, dz * L * 0.5 + dx * 0.5, 1 + dx * L, 7.6, dz * L, 1, 9, 0, 1 + dx * L, 7.6, dz * L, 1 + dx * L * 0.5 + dz * 0.5, 9.5, dz * L * 0.5 - dx * 0.5], 3)); P.push(tint(f, i % 2 ? 0x3f6f2a : 0x4d7f32)); }
  } else {
    P.push(cyl(0.18, 0.28, 3.5, 0x4a3a2a, 0, 1.75, 0, 5));
    for (const [x, y, z, r] of [[0, 5.2, 0, 2.6], [1.5, 4.4, 0.6, 1.8], [-1.3, 4.6, -0.8, 1.9]]) P.push(tint(new THREE.IcosahedronGeometry(r, 0).translate(x, y, z), kind === 'ulu' ? 0x2f5f2a : 0x5a8a4a));
  }
  const g = mergeGeometries(P.map(p => { p.computeVertexNormals(); return p; }));
  const m = new THREE.InstancedMesh(g, matDS, list.length); const o = new THREE.Object3D();
  list.forEach((t, i) => { o.position.set(t.x, t.y, t.z); o.rotation.y = t.r; o.scale.setScalar(t.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  m.frustumCulled = false; return m;
}
export function instanced(mesh, list) {
  const m = new THREE.InstancedMesh(mesh.geometry, mesh.material, list.length); const o = new THREE.Object3D();
  list.forEach((t, i) => { o.position.set(t.x, t.y, t.z); o.rotation.set(0, t.r || 0, 0); o.scale.setScalar(t.s || 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  m.frustumCulled = false; return m;
}
