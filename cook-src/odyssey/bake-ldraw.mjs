// Bake LDraw cards from the tractor-dce-gyo Odyssey kit into flat-shaded
// triangle meshes the engine's instanced mesh pass can draw.
//
//   node cook-src/odyssey/bake-ldraw.mjs [path-to-odyssey-kit]
//
// Reads cards/*.mpd, packs/*.json (LDraw parts, CC BY 4.0) and LDConfig.ldr.
// Writes cook-src/odyssey/bricks.json: { pal:[r,g,b,...], meshes:{ name:{ n, p:base64 Int16, c:base64 Uint8, ... } } }
// Geometry is LDraw units x4, axes mapped to the engine (x, y, z-up) = (lx, lz, -ly).
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const here = path.dirname(url.fileURLToPath(import.meta.url));
const KIT = process.env.ODY_KIT || '/home/user/hartswf0/tractor-dce-gyo/odyssey';
const Q = 4; // quantisation: 1/4 LDU

// ---------- library ----------
const LIB = new Map();
for (const f of fs.readdirSync(path.join(KIT, 'packs'))) {
  if (!f.endsWith('.json')) continue;
  const o = JSON.parse(fs.readFileSync(path.join(KIT, 'packs', f), 'utf8'));
  for (const k in o) if (typeof o[k] === 'string') LIB.set(k.toLowerCase().replace(/\\/g, '/'), o[k]);
}
function libFind(name) {
  let n = name.toLowerCase().replace(/\\/g, '/').trim();
  if (n.startsWith('48/')) n = n.slice(3);
  if (/^\d+-\d+[a-z]/.test(n)) for (const k of ['8/' + n, 'p/8/' + n]) if (LIB.has(k)) return k;
  for (const k of [n, 'parts/' + n, 'p/' + n]) if (LIB.has(k)) return k;
  return null;
}
const COLOURS = new Map();
for (const line of fs.readFileSync(path.join(KIT, '..', 'ldraw', 'LDConfig.ldr'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/!COLOUR\s+\S+\s+CODE\s+(\d+)\s+VALUE\s+#([0-9A-Fa-f]{6})/);
  if (m) COLOURS.set(+m[1], [parseInt(m[2].slice(0, 2), 16), parseInt(m[2].slice(2, 4), 16), parseInt(m[2].slice(4, 6), 16)]);
}

const PARSED = new Map();
function parse(text) {
  const out = [];
  for (const raw of text.split(/\r?\n/)) {
    const t = raw.trim();
    const c = t.charCodeAt(0);
    if (c === 49) { // '1'
      const a = t.split(/\s+/);
      out.push({ t: 1, col: +a[1], m: a.slice(2, 14).map(Number), file: a.slice(14).join(' ') });
    } else if (c === 51 || c === 52) {
      const a = t.split(/\s+/);
      out.push({ t: c - 48, col: +a[1], v: a.slice(2, c === 51 ? 11 : 14).map(Number) });
    }
  }
  return out;
}
function readMpd(file) {
  const text = fs.readFileSync(file, 'utf8');
  const subs = new Map(); let main = null, cur = null, buf = [];
  const flush = () => { if (cur !== null) subs.set(cur.toLowerCase(), parse(buf.join('\n'))); };
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^0\s+FILE\s+(.+)$/);
    if (m) { flush(); cur = m[1].trim(); buf = []; if (!main) main = cur.toLowerCase(); }
    else if (/^0\s+NOFILE/.test(line)) { flush(); cur = null; buf = []; }
    else buf.push(line);
  }
  flush();
  if (!main) { subs.set('main', parse(text)); main = 'main'; }
  return { subs, main };
}

// m = [x y z a b c d e f g h i]  (LDraw order) ; compose parent * child
function mul(P, C) {
  const [px, py, pz, a, b, c, d, e, f, g, h, i] = P;
  const [cx, cy, cz, A, B, Cc, D, E, F, G, H, I] = C;
  return [
    a * cx + b * cy + c * cz + px, d * cx + e * cy + f * cz + py, g * cx + h * cy + i * cz + pz,
    a * A + b * D + c * G, a * B + b * E + c * H, a * Cc + b * F + c * I,
    d * A + e * D + f * G, d * B + e * E + f * H, d * Cc + e * F + f * I,
    g * A + h * D + i * G, g * B + h * E + i * H, g * Cc + h * F + i * I];
}
function xf(M, x, y, z) {
  return [M[3] * x + M[4] * y + M[5] * z + M[0], M[6] * x + M[7] * y + M[8] * z + M[1], M[9] * x + M[10] * y + M[11] * z + M[2]];
}
const IDENT = [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1];

const TOP_STUD = /^(stud|stud2|stud2a|studa|studp01|studel|stud10|stud15|stud6|stud6a|stud17a|stud18a|stud2s|studx|stud9)\.dat$/;
const ANY_STUD = /(^|\/)(\d+-\d+)?stud\w*\.dat$|filstud/;

// Is a library part, studs aside, just a box?  -> its local AABB, else null
const BOXY = new Map();
const FORCE_BOX = /(^|\/)(98283|3062b|30136|2877|3794[ab]?|3794|15573|87580|6636|2431|63864|3069b|3070b|3068b)\.dat$/;
function boxOf(key) {
  if (BOXY.has(key)) return BOXY.get(key);
  const T = [];
  (function walk(lines, M, depth) {
    if (depth > 24) return;
    for (const L of lines) {
      if (L.t === 1) {
        const lower = L.file.toLowerCase().replace(/\\/g, '/').trim();
        if (ANY_STUD.test(lower)) continue;
        const k = libFind(lower); if (!k) continue;
        if (!PARSED.has(k)) PARSED.set(k, parse(LIB.get(k)));
        walk(PARSED.get(k), mul(M, L.m), depth + 1);
      } else {
        const v = L.v, n = L.t === 3 ? 3 : 4, P = [];
        for (let i = 0; i < n; i++) P.push(xf(M, v[i * 3], v[i * 3 + 1], v[i * 3 + 2]));
        T.push([P[0], P[1], P[2]]); if (n === 4) T.push([P[0], P[2], P[3]]);
      }
    }
  })(PARSED.get(key), IDENT, 0);
  const bb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  for (const t of T) for (const p of t) for (let a = 0; a < 3; a++) { if (p[a] < bb[a]) bb[a] = p[a]; if (p[a] > bb[a + 3]) bb[a + 3] = p[a]; }
  const cov = [0, 0, 0, 0, 0, 0];
  for (const t of T) {
    const [a, b, c] = t;
    const nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const area = Math.hypot(nx, ny, nz) / 2;
    for (let ax = 0; ax < 3; ax++) for (let s = 0; s < 2; s++) {
      const pl = bb[ax + s * 3];
      if (Math.abs(a[ax] - pl) < 0.05 && Math.abs(b[ax] - pl) < 0.05 && Math.abs(c[ax] - pl) < 0.05) cov[ax + s * 3] += area;
    }
  }
  const sz = [bb[3] - bb[0], bb[4] - bb[1], bb[5] - bb[2]];
  const fa = [sz[1] * sz[2], sz[0] * sz[2], sz[0] * sz[1]];
  let ok = T.length > 0 && sz[0] > 1 && sz[1] > 1 && sz[2] > 1;
  // faces: x-, y- (top), z-, x+, z+ must be covered; y+ (underside) is hollow on real bricks
  for (const f of [0, 1, 2, 3, 5]) if (cov[f] < fa[f % 3] * 0.85 || cov[f] > fa[f % 3] * 1.3) ok = false;
  if (FORCE_BOX.test(key) && T.length) ok = true;
  const r = ok ? bb : null; BOXY.set(key, r); return r;
}
const axisAligned = M => { for (let k = 3; k < 12; k++) { const a = Math.abs(M[k]); if (a > 0.001 && Math.abs(a - 1) > 0.001) return false; } return true; };

// Collect: tris [{v:[9], col, part}], studs [{M, col, part}], parts [{name, M, col, bb}]
function collect(mpd, rootName, M0 = IDENT) {
  const tris = [], studs = [], parts = [];
  function walk(lines, M, col, partIdx, depth, studsOnly) {
    if (depth > 24) return;
    for (const L of lines) {
      if (studsOnly && L.t !== 1) continue;
      const c = (L.col === 16 || L.col === 24) ? col : L.col;
      if (L.t === 1) {
        const lower = L.file.toLowerCase().replace(/\\/g, '/').trim();
        const CM = mul(M, L.m);
        if (mpd.subs.has(lower)) { walk(mpd.subs.get(lower), CM, c, partIdx, depth + 1, studsOnly); continue; }
        const base = lower.split('/').pop();
        if (ANY_STUD.test(lower)) {
          if (TOP_STUD.test(base)) studs.push({ M: CM, col: c, part: partIdx });
          continue;
        }
        const key = libFind(lower);
        if (!key) { MISSING.add(lower); continue; }
        if (!PARSED.has(key)) PARSED.set(key, parse(LIB.get(key)));
        let pi = partIdx;
        if (pi < 0) {
          pi = parts.length;
          const box = boxOf(key);
          const P = { name: base, M: CM, col: c, bb: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], box, solid: !!box && axisAligned(CM) };
          parts.push(P);
          if (box) { // world AABB from the 8 corners; geometry replaced by a box later
            for (let q = 0; q < 8; q++) { const p = xf(CM, box[q & 1 ? 3 : 0], box[q & 2 ? 4 : 1], box[q & 4 ? 5 : 2]); for (let a = 0; a < 3; a++) { if (p[a] < P.bb[a]) P.bb[a] = p[a]; if (p[a] > P.bb[a + 3]) P.bb[a + 3] = p[a]; } }
            walk(PARSED.get(key), CM, c, pi, depth + 1, true);
            continue;
          }
        }
        walk(PARSED.get(key), CM, c, pi, depth + 1, studsOnly);
      } else {
        const v = L.v, n = L.t === 3 ? 3 : 4, P = [];
        for (let k = 0; k < n; k++) P.push(xf(M, v[k * 3], v[k * 3 + 1], v[k * 3 + 2]));
        if (partIdx >= 0) {
          const bb = parts[partIdx].bb;
          for (const p of P) for (let a = 0; a < 3; a++) { if (p[a] < bb[a]) bb[a] = p[a]; if (p[a] > bb[a + 3]) bb[a + 3] = p[a]; }
        }
        tris.push({ v: [...P[0], ...P[1], ...P[2]], col: c, part: partIdx });
        if (n === 4) tris.push({ v: [...P[0], ...P[2], ...P[3]], col: c, part: partIdx });
      }
    }
  }
  walk(mpd.subs.get(rootName), M0, 7, -1, 0);
  return { tris, studs, parts };
}
const MISSING = new Set();

// Low-poly stud: 6-sided, 4 LDU tall, radius 6
function studTris(S, out, N = 6) {
  const r = 6, top = [];
  for (let k = 0; k < N; k++) { const a = k / N * Math.PI * 2; top.push([Math.cos(a) * r, Math.sin(a) * r]); }
  for (let k = 0; k < N; k++) {
    const [x0, z0] = top[k], [x1, z1] = top[(k + 1) % N];
    const a = xf(S.M, x0, 0, z0), b = xf(S.M, x1, 0, z1), c = xf(S.M, x1, -4, z1), d = xf(S.M, x0, -4, z0);
    out.push({ v: [...a, ...b, ...c], col: S.col, part: S.part }, { v: [...a, ...c, ...d], col: S.col, part: S.part });
    if (k >= 1 && k < N - 1) { const o = xf(S.M, top[0][0], -4, top[0][1]); out.push({ v: [...o, ...d, ...c], col: S.col, part: S.part }); }
  }
}

function finish(col, opts = {}) {
  const { tris, studs, parts } = col;
  // hide studs buried in another part
  let kept = 0;
  for (const S of studs) {
    const p = xf(S.M, 0, -7, 0); let hidden = false;
    for (let i = 0; i < parts.length && !hidden; i++) {
      if (i === S.part) continue; const b = parts[i].bb;
      if (p[0] > b[0] + 1 && p[0] < b[3] - 1 && p[1] > b[1] - 0.5 && p[1] < b[4] + 0.5 && p[2] > b[2] + 1 && p[2] < b[5] - 1 && (parts[i].solid || b[4] - p[1] < 12)) hidden = true;
    }
    if (!hidden) { if (opts.studs !== 0) studTris(S, tris, opts.studs || 6); kept++; }
  }
  // occluders: axis-aligned box parts only
  const CELL = 80, grid = new Map();
  parts.forEach((p, i) => {
    if (!p.solid) return; const b = p.bb;
    for (let x = Math.floor(b[0] / CELL); x <= Math.floor(b[3] / CELL); x++)
      for (let y = Math.floor(b[1] / CELL); y <= Math.floor(b[4] / CELL); y++)
        for (let z = Math.floor(b[2] / CELL); z <= Math.floor(b[5] / CELL); z++) {
          const k = x + ',' + y + ',' + z; (grid.get(k) || grid.set(k, []).get(k)).push(i);
        }
  });
  const inside = (x, y, z, self) => {
    const cand = grid.get(Math.floor(x / CELL) + ',' + Math.floor(y / CELL) + ',' + Math.floor(z / CELL));
    if (cand) for (const i of cand) { if (i === self) continue; const b = parts[i].bb; if (x > b[0] && x < b[3] && y > b[1] && y < b[4] && z > b[2] && z < b[5]) return true; }
    return false;
  };
  // box parts: emit only faces with at least one exposed cell
  const STEP = [20, 8, 20];
  parts.forEach((p, pi) => {
    const b = p.box; if (!b) return;
    for (let ax = 0; ax < 3; ax++) for (let sgn = 0; sgn < 2; sgn++) {
      const u = (ax + 1) % 3, w = (ax + 2) % 3, pl = b[ax + sgn * 3];
      let exposed = opts.cull === false;
      const nu = Math.max(1, Math.round((b[u + 3] - b[u]) / STEP[u])), nw = Math.max(1, Math.round((b[w + 3] - b[w]) / STEP[w]));
      for (let i = 0; i < nu && !exposed; i++) for (let j = 0; j < nw && !exposed; j++) {
        const q = [0, 0, 0]; q[ax] = pl + (sgn ? 1 : -1); q[u] = b[u] + (i + 0.5) * (b[u + 3] - b[u]) / nu; q[w] = b[w] + (j + 0.5) * (b[w + 3] - b[w]) / nw;
        const W = xf(p.M, q[0], q[1], q[2]);
        if (!inside(W[0], W[1], W[2], pi)) exposed = true;
      }
      if (!exposed) continue;
      const c = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([i, j]) => { const q = [0, 0, 0]; q[ax] = pl; q[u] = b[u + i * 3]; q[w] = b[w + j * 3]; return xf(p.M, q[0], q[1], q[2]); });
      tris.push({ v: [...c[0], ...c[1], ...c[2]], col: p.col, part: pi }, { v: [...c[0], ...c[2], ...c[3]], col: p.col, part: pi });
    }
  });
  // heavy sculpted parts (plants, round bricks, rock panels): vertex-cluster them down to a budget
  if (opts.budget) {
    const perPart = new Map();
    for (const T of tris) { if (T.part < 0 || parts[T.part].box) continue; (perPart.get(T.part) || perPart.set(T.part, []).get(T.part)).push(T); }
    const nameCount = new Map();
    for (const pi of perPart.keys()) nameCount.set(parts[pi].name, (nameCount.get(parts[pi].name) || 0) + 1);
    const replaced = new Map();
    for (const [pi, list] of perPart) {
      const budget = Math.max(opts.minPer || 90, Math.min(1800, opts.budget / nameCount.get(parts[pi].name)));
      if (list.length <= budget) continue;
      const o = parts[pi].M; let best = list;
      for (const cell of [2, 3, 4, 6, 8, 11, 15, 20, 28]) {
        const acc = new Map(), keyOf = (x, y, z) => Math.round((x - o[0]) / cell) + ',' + Math.round((y - o[1]) / cell) + ',' + Math.round((z - o[2]) / cell);
        for (const T of list) for (let k = 0; k < 9; k += 3) { const key = keyOf(T.v[k], T.v[k + 1], T.v[k + 2]); const a = acc.get(key) || acc.set(key, [0, 0, 0, 0]).get(key); a[0] += T.v[k]; a[1] += T.v[k + 1]; a[2] += T.v[k + 2]; a[3]++; }
        const seen = new Set(), res = [];
        for (const T of list) {
          const ks = [0, 3, 6].map(k => keyOf(T.v[k], T.v[k + 1], T.v[k + 2]));
          if (ks[0] === ks[1] || ks[1] === ks[2] || ks[0] === ks[2]) continue;
          const sk = [...ks].sort().join('|') + '|' + T.col; if (seen.has(sk)) continue; seen.add(sk);
          const v = []; for (const key of ks) { const a = acc.get(key); v.push(a[0] / a[3], a[1] / a[3], a[2] / a[3]); }
          res.push({ v, col: T.col, part: T.part });
        }
        best = res; if (res.length <= budget) break;
      }
      replaced.set(pi, best);
    }
    if (replaced.size) {
      const keep = tris.filter(T => !replaced.has(T.part)); tris.length = 0; for (const T of keep) tris.push(T);
      for (const list of replaced.values()) for (const T of list) tris.push(T);
    }
  }
  const out = [];
  for (const T of tris) {
    const v = T.v;
    const ux = v[3] - v[0], uy = v[4] - v[1], uz = v[5] - v[2], wx = v[6] - v[0], wy = v[7] - v[1], wz = v[8] - v[2];
    const area = Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx);
    if (area < 0.02) continue;
    if (opts.cull !== false && inside((v[0] + v[3] + v[6]) / 3, (v[1] + v[4] + v[7]) / 3, (v[2] + v[5] + v[8]) / 3, T.part)) continue;
    out.push(T);
  }
  return { tris: out, studsKept: kept, studsAll: studs.length, parts: parts.length };
}

// ---------- pack ----------
const PAL = []; const PALIDX = new Map();
function palIdx(c) {
  if (!PALIDX.has(c)) { PALIDX.set(c, PAL.length / 3); const rgb = COLOURS.get(c) || [160, 160, 160]; PAL.push(...rgb); }
  return PALIDX.get(c);
}
function pack(tris, origin = [0, 0, 0], turn = 0) {
  const vmap = new Map(), verts = [], idx = [], c = new Uint8Array(tris.length);
  const bb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  tris.forEach((T, i) => {
    for (let k = 0; k < 3; k++) {
      const lx = T.v[k * 3] - origin[0], ly = T.v[k * 3 + 1] - origin[1], lz = T.v[k * 3 + 2] - origin[2];
      const e = turn === 4 ? [-ly, lx, lz] : turn === 1 ? [-lz, lx, -ly] : turn === 2 ? [-lx, -lz, -ly] : turn === 3 ? [lz, -lx, -ly] : [lx, lz, -ly], q = [0, 0, 0];
      for (let a = 0; a < 3; a++) { q[a] = Math.max(-32767, Math.min(32767, Math.round(e[a] * Q))); if (e[a] < bb[a]) bb[a] = e[a]; if (e[a] > bb[a + 3]) bb[a + 3] = e[a]; }
      const key = q[0] + ',' + q[1] + ',' + q[2];
      let id = vmap.get(key); if (id === undefined) { id = verts.length / 3; vmap.set(key, id); verts.push(q[0], q[1], q[2]); }
      idx.push(id);
    }
    c[i] = palIdx(T.col);
  });
  const wide = verts.length / 3 > 65535;
  const I = wide ? new Uint32Array(idx) : new Uint16Array(idx);
  const b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
  return { n: tris.length, w: wide ? 1 : 0, bb: bb.map(x => Math.round(x * 10) / 10), v: b64(new Int16Array(verts)), i: b64(I), c: b64(c) };
}

const card = n => n.startsWith('part:') ? { main: 'main', subs: new Map([['main', [{ t: 1, col: +n.split(':')[2] || 7, m: IDENT, file: n.split(':')[1] }]]]) } : readMpd(path.join(KIT, 'cards', n + '.mpd'));

// A whole card (or one of its sub-builds) as a single static mesh, origin at its base centre.
function bakeStatic(cardName, opts = {}) {
  const mpd = card(cardName);
  let root = mpd.main;
  if (opts.sub) { root = [...mpd.subs.keys()].find(k => k.endsWith('- ' + opts.sub + '.ldr')); if (!root) throw new Error('no sub ' + opts.sub + ' in ' + cardName); }
  const col = collect(mpd, root);
  let seatsRaw = [];
  if (opts.dropCols) { const dc = new Set(opts.dropCols), gone = new Set(); col.parts.forEach((p, i) => { if (dc.has(p.col)) gone.add(i); }); col.tris = col.tris.filter(T => !gone.has(T.part)); col.studs = col.studs.filter(S => !gone.has(S.part)); col.parts.forEach((p, i) => { if (gone.has(i)) { p.solid = false; p.box = null; p.bb = [1e9, 1e9, 1e9, 1e9, 1e9, 1e9]; } }); }
  if (opts.figs !== true) { // the cast is placed live in the game; strip posed minifigs and what they hold
    const torsos = col.parts.filter(p => RX.torso.test(p.name)).map(p => [p.M[0], p.M[1], p.M[2]]);
    seatsRaw = col.parts.filter(p => RX.torso.test(p.name)).map(p => ({ p: [p.M[0], p.M[1] + 72, p.M[2]], f: [-p.M[5], -p.M[11]], name: p.name }));
    const drop = new Set();
    col.parts.forEach((p, i) => {
      if (p.box) return;
      for (const k in RX) if (RX[k].test(p.name)) { drop.add(i); return; }
      const cx = (p.bb[0] + p.bb[3]) / 2, cy = (p.bb[1] + p.bb[4]) / 2, cz = (p.bb[2] + p.bb[5]) / 2;
      const span = Math.max(p.bb[3] - p.bb[0], p.bb[4] - p.bb[1], p.bb[5] - p.bb[2]);
      if (span < 130) for (const t of torsos) if (Math.hypot(cx - t[0], cz - t[2]) < 34 && cy > t[1] - 50 && cy < t[1] + 60) { drop.add(i); return; }
    });
    col.tris = col.tris.filter(T => !drop.has(T.part));
    col.studs = col.studs.filter(S => !drop.has(S.part));
    col.parts.forEach((p, i) => { if (drop.has(i)) { p.solid = false; p.bb = [1e9, 1e9, 1e9, 1e9, 1e9, 1e9]; } });
  }
  const fin = finish(col, opts);
  let bb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  for (const T of fin.tris) for (let k = 0; k < 9; k++) { const a = k % 3; if (T.v[k] < bb[a]) bb[a] = T.v[k]; if (T.v[k] > bb[a + 3]) bb[a + 3] = T.v[k]; }
  const origin = opts.origin || [(bb[0] + bb[3]) / 2, bb[4], (bb[2] + bb[5]) / 2]; // LDraw +y is down: bb[4] = lowest point
  const m = pack(fin.tris, origin, opts.turn || 0);
  m.parts = fin.parts; m.studs = fin.studsKept + '/' + fin.studsAll;
  if (opts.seats) { // where the card's own minifigs stood or sat: [x, y, z, yaw] in mesh space
    const T = opts.turn || 0, E = (x, z) => T === 1 ? [-z, x] : T === 2 ? [-x, -z] : T === 3 ? [z, -x] : [x, z];
    m.seats = seatsRaw.map(s => { const e = E(s.p[0] - origin[0], s.p[2] - origin[2]), f = E(s.f[0], s.f[1]); return [e[0], e[1], -(s.p[1] - origin[1]), Math.atan2(f[1], f[0])].map(v => Math.round(v * 100) / 100); });
  }
  if (opts.profile) { // which end is the sharp one?
    let lo = [1e9, -1e9], hi = [1e9, -1e9]; const L = m.bb[3] - m.bb[0];
    for (const T of fin.tris) for (let k = 0; k < 9; k += 3) { const T2 = opts.turn || 0, x = T.v[k] - origin[0], z = T.v[k + 2] - origin[2]; const e = T2 === 1 ? [-z, x] : T2 === 2 ? [-x, -z] : T2 === 3 ? [z, -x] : [x, z]; if (-(T.v[k + 1] - origin[1]) > 60) continue; const b = e[0] > m.bb[3] - L * 0.12 ? hi : e[0] < m.bb[0] + L * 0.12 ? lo : null; if (b) { b[0] = Math.min(b[0], e[1]); b[1] = Math.max(b[1], e[1]); } }
    console.log('   profile: -x end width', (lo[1] - lo[0]).toFixed(0), ' +x end width', (hi[1] - hi[0]).toFixed(0));
  }
  return m;
}

// A minifig split into rigid pieces with pivots: body, legR, legL, armR, armL.
const RX = { hips: /^3815/, legR: /^3816/, legL: /^3817/, armR: /^3818/, armL: /^3819/, hand: /^3820/, torso: /^973/, head: /^3626/ };
function bakeFigure(cardName, subName) {
  const mpd = card(cardName);
  const subs = [...mpd.subs.keys()];
  let root = subName ? subs.find(k => k.endsWith('- ' + subName + '.ldr')) : null;
  if (!root) { // first sub-build that contains a torso
    root = subs.find(k => mpd.subs.get(k).some(L => L.t === 1 && RX.torso.test(L.file)));
  }
  if (!root) return null;
  const lines = mpd.subs.get(root);
  const torso = lines.find(L => L.t === 1 && RX.torso.test(L.file));
  if (!torso) return null;
  // work in torso-local space so every figure stands upright facing -z (LDraw front)
  const tm = torso.m, inv = invert(tm);
  const col = collect(mpd, root, inv);
  const { parts } = col;
  const cls = parts.map(p => {
    for (const k in RX) if (RX[k].test(p.name)) return k;
    return 'other';
  });
  // arm pivots (torso-local)
  const pivot = { legR: null, legL: null, armR: null, armL: null, head: null };
  parts.forEach((p, i) => { if (pivot[cls[i]] === null && cls[i] in pivot) pivot[cls[i]] = [p.M[0], p.M[1], p.M[2]]; });
  const group = parts.map((p, i) => {
    const k = cls[i];
    if (k === 'legR' || k === 'legL' || k === 'armR' || k === 'armL') return k;
    if (k === 'head') return 'head';
    if (k === 'hips' || k === 'torso') return 'body';
    const cx = (p.bb[0] + p.bb[3]) / 2, cy = (p.bb[1] + p.bb[4]) / 2;
    if (k === 'hand') return cx < 0 ? 'armR' : 'armL';
    // held things sit out beside the body between shoulder and knee; hair, helmets, capes stay on the body
    const span = Math.max(p.bb[3] - p.bb[0], p.bb[4] - p.bb[1], p.bb[5] - p.bb[2]);
    const cz = (p.bb[2] + p.bb[5]) / 2;
    if (cy > -4 && cy < 60 && (Math.abs(cx) > 17 || cz < -14) && !/^(4524|50231|522|4523|3838|2524)/.test(p.name)) return (cx < 0 && pivot.armR) ? 'armR' : (pivot.armL ? 'armL' : 'body');
    if (cy > 60) return 'drop'; // base plates under the feet
    if (p.bb[4] < -20 && Math.abs(cx) < 14) return 'head'; // hair, helmets, crowns ride on the head
    return 'body';
  });
  const fin = finish(col, { cull: false });
  const by = { body: [], legR: [], legL: [], armR: [], armL: [], head: [] };
  for (const T of fin.tris) { const g = T.part >= 0 ? group[T.part] : 'body'; if (by[g]) by[g].push(T); }
  // feet level: lowest point of the legs (LDraw y down => max y)
  let feet = -1e9; for (const g of ['legR', 'legL', 'body']) for (const T of by[g]) for (let k = 1; k < 9; k += 3) if (T.v[k] > feet) feet = T.v[k];
  const out = { feet: Math.round(feet * 10) / 10, piv: {} };
  out.body = pack(by.body, [0, feet, 0], 1);
  for (const g of ['legR', 'legL', 'armR', 'armL', 'head']) {
    if (!by[g].length || !pivot[g]) { out[g] = null; continue; }
    out[g] = pack(by[g], pivot[g], 1);
    out.piv[g] = [-pivot[g][2], pivot[g][0], feet - pivot[g][1]].map(x => Math.round(x * 10) / 10); // engine axes, relative to feet
  }
  out.n = Object.values(by).reduce((s, a) => s + a.length, 0);
  return out;
}
function invert(m) {
  const [x, y, z, a, b, c, d, e, f, g, h, i] = m;
  const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  const A = (e * i - f * h) / det, B = (c * h - b * i) / det, C = (b * f - c * e) / det;
  const D = (f * g - d * i) / det, E = (a * i - c * g) / det, F = (c * d - a * f) / det;
  const G = (d * h - e * g) / det, H = (b * g - a * h) / det, I = (a * e - b * d) / det;
  return [-(A * x + B * y + C * z), -(D * x + E * y + F * z), -(G * x + H * y + I * z), A, B, C, D, E, F, G, H, I];
}

export { bakeStatic, bakeFigure, card, collect, finish, PAL, MISSING, KIT };

if (process.argv[1] === url.fileURLToPath(import.meta.url)) {
  const { STATIC, FIGURES } = await import('./brick-list.mjs');
  const meshes = {}, figs = {}; let total = 0;
  for (const [name, cardName, opts] of STATIC) {
    const m = bakeStatic(cardName, opts || {}); meshes[name] = m; total += m.n;
    console.log(name.padEnd(16), String(m.n).padStart(7), 'tris', 'parts', m.parts, 'studs', m.studs, 'bb', m.bb.join(' '));
  }
  for (const [name, cardName, sub] of FIGURES) {
    const f = bakeFigure(cardName, sub);
    if (!f) { console.log('!! no figure in', cardName); continue; }
    figs[name] = f; total += f.n;
    console.log(name.padEnd(16), String(f.n).padStart(7), 'tris', 'piv', JSON.stringify(f.piv));
  }
  if (MISSING.size) console.log('missing parts:', [...MISSING].slice(0, 40).join(' '));
  const outFile = path.join(here, 'bricks.json');
  fs.writeFileSync(outFile, JSON.stringify({ q: Q, pal: PAL, meshes, figs }));
  console.log('total tris', total, 'file', (fs.statSync(outFile).size / 1e6).toFixed(2), 'MB');
}
