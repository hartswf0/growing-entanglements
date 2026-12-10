  // =========================================================================
  // SKINNED FIGURES · the make-photo people (Anny / MakeHuman CC0 bodies) driven
  // by Mesh2Motion CC0 clips baked onto their rig. One extra draw pass that uses
  // the engine's own camera; every human the engine draws goes through it.
  // Source: cook-src/engine/figures.js (injected by cook-src/engine/inject.mjs)
  // =========================================================================
  const CookFigures = (() => {
    const KEEP = /^(root|pelvis[LR]|upperleg0[12][LR]|lowerleg0[12][LR]|foot[LR]|spine0[1-5]|clavicle[LR]|shoulder01[LR]|upperarm0[12][LR]|lowerarm0[12][LR]|wrist[LR]|neck0[1-3]|head)$/;
    const UNITS = 1.96;            // engine units per metre (the old box figure stood 3.4 units at scale 1)
    const MAXB = 40;
    const BODIES = {}, CLIPS = {}, LOOKS = {}, STATE = new Map();
    let gl = null, prog = null, L = null, BAKE = null, MAN_HIP = 0.925;
    const api = { ready: false, hint: null, count: 0, clipNames: () => Object.keys(CLIPS) };
    let queue = [], autoId = 0, lastT = -1, frameNo = 0;

    // ---------------------------------------------------------------- data
    function b64buf(s) {
      const bin = atob(s.replace(/\s+/g, '')), n = bin.length, u = new Uint8Array(n);
      for (let i = 0; i < n; i++) u[i] = bin.charCodeAt(i);
      return u.buffer;
    }
    function load() {
      const elP = document.getElementById('cookPak'), elM = document.getElementById('cookPakMan');
      if (!elP || !elM) return false;
      const man = JSON.parse(elM.textContent), buf = b64buf(elP.textContent);
      BAKE = man.bakeBones; MAN_HIP = man.hipY;
      for (const name in man.people) {
        const p = man.people[name];
        const remap = [], keepIdx = [];
        p.bones.forEach((b, i) => {
          if (KEEP.test(b.n)) { remap[i] = keepIdx.length; keepIdx.push(i); }
          else { let a = b.p; while (a >= 0 && !KEEP.test(p.bones[a].n)) a = p.bones[a].p; remap[i] = -1 - a; }
        });
        const fin = remap.map(r => r >= 0 ? r : remap[-1 - r]);
        const worldT = p.bones.map(() => [0, 0, 0]);
        p.bones.forEach((b, i) => { const pp = b.p >= 0 ? worldT[b.p] : [0, 0, 0]; worldT[i] = [pp[0] + b.t[0], pp[1] + b.t[1], pp[2] + b.t[2]]; });
        const bones = keepIdx.map(i => {
          const b = p.bones[i]; let a = b.p; while (a >= 0 && !KEEP.test(p.bones[a].n)) a = p.bones[a].p;
          const pw = a >= 0 ? worldT[a] : [0, 0, 0], w = worldT[i];
          return { n: b.n, p: a >= 0 ? fin[a] : -1, t: [w[0] - pw[0], w[1] - pw[1], w[2] - pw[2]], w };
        });
        const n = p.pos[1] / 3;
        const pos = new Float32Array(buf, p.pos[0], p.pos[1]);
        const nor8 = new Int8Array(buf, p.nor[0], p.nor[1]), jt = new Uint8Array(buf, p.jt[0], p.jt[1]), wt = new Uint8Array(buf, p.wt[0], p.wt[1]);
        const nor = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) nor[i] = nor8[i] / 127;
        const si = new Float32Array(n * 4), sw = new Float32Array(n * 4), dom = new Uint8Array(n);
        for (let i = 0; i < n; i++) {
          let best = 0, bw = -1, sum = 0;
          for (let k = 0; k < 4; k++) { const j = fin[jt[i * 4 + k]], w = wt[i * 4 + k] / 255; si[i * 4 + k] = j; sw[i * 4 + k] = w; sum += w; if (w > bw) { bw = w; best = j; } }
          if (sum > 0) for (let k = 0; k < 4; k++) sw[i * 4 + k] /= sum; else sw[i * 4] = 1;
          dom[i] = best;
        }
        const idx = new Uint16Array(buf, p.idx[0], p.idx[1]);
        const byName = {}; bones.forEach((b, i) => (byName[b.n] = i));
        BODIES[name] = { name, bones, byName, pos, nor, si, sw, dom, idx, n, minY: p.minY, height: p.maxY - p.minY, hipY: bones[0].w[1], bakeIdx: BAKE.map(bn => byName[bn] === undefined ? -1 : byName[bn]) };
      }
      for (const name in man.clips) {
        const c = man.clips[name];
        CLIPS[name] = { name, n: c.n, dur: c.dur, q: new Int16Array(buf, c.q[0], c.q[1]), p: new Float32Array(buf, c.p[0], c.p[1]) };
      }
      return true;
    }

    // ---------------------------------------------------------------- dress
    const SKIN_HI = [[0.50, 0.33, 0.22], [0.56, 0.37, 0.25], [0.45, 0.29, 0.19], [0.60, 0.41, 0.28]];
    const SKIN_BR = [[0.84, 0.66, 0.54], [0.80, 0.60, 0.48], [0.88, 0.70, 0.58]];
    const OUTFITS = {
      malo:     { skin: SKIN_HI, hair: [0.05, 0.04, 0.04], malo: [0.86, 0.80, 0.66] },
      maloRed:  { skin: SKIN_HI, hair: [0.05, 0.04, 0.04], malo: [0.66, 0.12, 0.10] },
      pau:      { skin: SKIN_HI, hair: [0.05, 0.04, 0.04], pau: [0.82, 0.70, 0.46], longHair: 1 },
      pauRed:   { skin: SKIN_HI, hair: [0.05, 0.04, 0.04], pau: [0.70, 0.16, 0.12], longHair: 1 },
      kahuna:   { skin: SKIN_HI, hair: [0.75, 0.75, 0.72], malo: [0.95, 0.94, 0.88], kihei: [0.95, 0.94, 0.88] },
      koa:      { skin: SKIN_HI, hair: [0.05, 0.04, 0.04], malo: [0.40, 0.26, 0.14] },
      officer:  { skin: SKIN_BR, hair: [0.30, 0.22, 0.16], coat: [0.10, 0.14, 0.30], facing: [0.93, 0.92, 0.86], breeches: [0.93, 0.92, 0.86], stockings: [0.92, 0.92, 0.9], shoes: [0.06, 0.06, 0.06] },
      marine:   { skin: SKIN_BR, hair: [0.24, 0.18, 0.12], coat: [0.72, 0.10, 0.09], facing: [0.95, 0.95, 0.92], belts: 1, breeches: [0.94, 0.94, 0.9], stockings: [0.10, 0.10, 0.10], shoes: [0.05, 0.05, 0.05] },
      seaman:   { skin: SKIN_BR, hair: [0.20, 0.15, 0.10], coat: [0.80, 0.78, 0.70], shortSleeve: 1, breeches: [0.72, 0.68, 0.58], long: 1, shoes: null },
      seamanBlue: { skin: SKIN_BR, hair: [0.35, 0.25, 0.14], coat: [0.20, 0.27, 0.42], breeches: [0.78, 0.74, 0.64], long: 1, shoes: null },
      astronomer: { skin: SKIN_BR, hair: [0.82, 0.82, 0.8], coat: [0.30, 0.24, 0.18], facing: [0.9, 0.88, 0.8], breeches: [0.2, 0.18, 0.16], stockings: [0.9, 0.9, 0.88], shoes: [0.06, 0.06, 0.06] },
      // the engine's own troops and crews: the coat takes whatever colour the engine asks for
      uniform:  { skin: SKIN_BR.concat(SKIN_HI), hair: [0.16, 0.12, 0.09], coat: [1, 1, 1], tint: 1, belts: 1, breeches: [0.90, 0.88, 0.80], stockings: [0.12, 0.12, 0.12], shoes: [0.05, 0.05, 0.05] }
    };
    const COL = { red: [0.66, 0.11, 0.09], yellow: [0.88, 0.71, 0.17], white: [0.94, 0.93, 0.89], black: [0.07, 0.07, 0.07], wood: [0.35, 0.24, 0.14], dark: [0.17, 0.13, 0.09], iron: [0.56, 0.58, 0.61], hog: [0.42, 0.29, 0.24], green: [0.30, 0.48, 0.20], kapa: [0.85, 0.80, 0.64], gourd: [0.73, 0.54, 0.24], tapa: [0.70, 0.13, 0.09] };

    function paint(body, outfit, variant) {
      const O = OUTFITS[outfit] || OUTFITS.malo, B = body.bones, n = body.n, col = new Float32Array(n * 4);
      const skin = O.skin[variant % O.skin.length], y0 = body.minY, hip = body.hipY, headY = B[body.byName.head].w[1];
      const set = (i, c, k, m) => { k = k === undefined ? 1 : k; col[i * 4] = c[0] * k; col[i * 4 + 1] = c[1] * k; col[i * 4 + 2] = c[2] * k; col[i * 4 + 3] = m ? 1 : 0; };
      for (let i = 0; i < n; i++) {
        const x = body.pos[i * 3], y = body.pos[i * 3 + 1], z = body.pos[i * 3 + 2], bn = B[body.dom[i]].n;
        const sh = 0.92 + 0.08 * Math.sin(y * 40 + x * 31);
        set(i, skin, sh);
        const arm = /arm|wrist/.test(bn), uleg = /upperleg/.test(bn), lleg = /lowerleg/.test(bn), foot = /foot/.test(bn), head = bn === 'head', neck = /neck/.test(bn), torso = !(arm || uleg || lleg || foot || head || neck);
        if (head && (y > headY + 0.105 || (z < -0.035 && y > headY + 0.02))) set(i, O.hair, sh);
        if (O.longHair && (head || neck || bn === 'spine01' || bn === 'spine02') && z < -0.05 && y > headY - 0.22 && Math.abs(x) < 0.13) set(i, O.hair, sh);
        if (head && y > headY + 0.035 && y < headY + 0.075 && z > 0.07 && Math.abs(Math.abs(x) - 0.032) < 0.016) set(i, [0.06, 0.05, 0.05]);
        if (O.malo && (torso || uleg) && y > hip - 0.16 && y < hip + 0.09) set(i, O.malo, sh);
        if (O.malo && uleg && y > hip - 0.36 && Math.abs(x) < 0.07 && z > 0.02) set(i, O.malo, sh * 0.94);
        if (O.pau && (torso || uleg) && y < hip + 0.10 && y > hip - 0.46) set(i, O.pau, 0.9 + 0.1 * Math.sign(Math.sin(y * 70)));
        if (O.kihei && torso && y > hip + 0.05 && (x > -0.02 || z < 0)) set(i, O.kihei, sh);
        if (O.coat) {
          if (torso && y > hip - 0.08) set(i, O.coat, sh, O.tint);
          if (arm && !(O.shortSleeve && /lowerarm/.test(bn))) set(i, O.coat, sh, O.tint);
          if (O.facing && torso && z > 0.03 && Math.abs(x) < 0.03 && y > hip + 0.02) set(i, O.facing);
          if (O.belts && torso && z > 0 && y > hip + 0.05 && Math.abs(Math.abs(x) - (y - hip) * 0.28) < 0.022) set(i, [0.96, 0.96, 0.94]);
          if (O.breeches && uleg && y < hip - 0.02) set(i, O.breeches, sh);
          if (O.breeches && torso && y <= hip - 0.08) set(i, O.breeches, sh);
          if (lleg) { if (O.long) { if (y > y0 + 0.2) set(i, O.breeches, sh); } else if (O.stockings) set(i, O.stockings, sh); }
          if (foot && O.shoes) set(i, O.shoes);
        }
      }
      return col;
    }

    // rigid pieces, built in rest-pose model space and bound whole to one bone
    function Piece() { this.p = []; this.n = []; this.c = []; this.j = []; this.i = []; }
    function basisFromY(d) {
      // an orthonormal frame whose y axis is d
      const l = Math.hypot(d[0], d[1], d[2]) || 1, y = [d[0] / l, d[1] / l, d[2] / l];
      const a = Math.abs(y[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      let x = [a[1] * y[2] - a[2] * y[1], a[2] * y[0] - a[0] * y[2], a[0] * y[1] - a[1] * y[0]];
      const xl = Math.hypot(x[0], x[1], x[2]); x = [x[0] / xl, x[1] / xl, x[2] / xl];
      const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
      return [x, y, z];
    }
    const IDB = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    function emit(P, verts, norms, tris, col, bone, at, basis, scl) {
      const base = P.p.length / 3, b = basis || IDB, s = scl || [1, 1, 1];
      for (let k = 0; k < verts.length; k += 3) {
        const vx = verts[k] * s[0], vy = verts[k + 1] * s[1], vz = verts[k + 2] * s[2];
        P.p.push(at[0] + b[0][0] * vx + b[1][0] * vy + b[2][0] * vz, at[1] + b[0][1] * vx + b[1][1] * vy + b[2][1] * vz, at[2] + b[0][2] * vx + b[1][2] * vy + b[2][2] * vz);
        const nx = norms[k], ny = norms[k + 1], nz = norms[k + 2];
        P.n.push(b[0][0] * nx + b[1][0] * ny + b[2][0] * nz, b[0][1] * nx + b[1][1] * ny + b[2][1] * nz, b[0][2] * nx + b[1][2] * ny + b[2][2] * nz);
        P.c.push(col[0], col[1], col[2], 0); P.j.push(bone);
      }
      for (let k = 0; k < tris.length; k++) P.i.push(base + tris[k]);
    }
    function cyl(rt, rb, h, seg, a0, arc) {
      // axis y, centred; x = sin θ, z = cos θ
      const v = [], n = [], t = [], open = arc !== undefined; a0 = a0 || 0; arc = open ? arc : Math.PI * 2;
      const sl = (rb - rt) / h;
      for (let i = 0; i <= seg; i++) {
        const a = a0 + arc * i / seg, sx = Math.sin(a), cz = Math.cos(a), nl = Math.hypot(1, sl);
        v.push(sx * rt, h / 2, cz * rt, sx * rb, -h / 2, cz * rb);
        n.push(sx / nl, sl / nl, cz / nl, sx / nl, sl / nl, cz / nl);
      }
      for (let i = 0; i < seg; i++) { const a = i * 2; t.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
      if (!open) {
        for (const top of [1, 0]) {
          const r = top ? rt : rb; if (r < 0.001) continue;
          const c = v.length / 3; v.push(0, top ? h / 2 : -h / 2, 0); n.push(0, top ? 1 : -1, 0);
          for (let i = 0; i <= seg; i++) { const a = Math.PI * 2 * i / seg; v.push(Math.sin(a) * r, top ? h / 2 : -h / 2, Math.cos(a) * r); n.push(0, top ? 1 : -1, 0); }
          for (let i = 0; i < seg; i++) t.push(c, c + 1 + i, c + 2 + i);
        }
      }
      return [v, n, t];
    }
    function ball(seg, rings) {
      const v = [], n = [], t = [];
      for (let r = 0; r <= rings; r++) for (let s = 0; s <= seg; s++) {
        const ph = Math.PI * r / rings, th = Math.PI * 2 * s / seg, x = Math.sin(ph) * Math.sin(th), y = Math.cos(ph), z = Math.sin(ph) * Math.cos(th);
        v.push(x, y, z); n.push(x, y, z);
      }
      for (let r = 0; r < rings; r++) for (let s = 0; s < seg; s++) { const a = r * (seg + 1) + s, b = a + seg + 1; t.push(a, b, a + 1, a + 1, b, b + 1); }
      return [v, n, t];
    }
    function box() {
      const v = [], n = [], t = [], F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
      F.forEach((f, k) => {
        const u = [f[1], f[2], f[0]], w = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]];
        for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.push((f[0] + u[0] * a + w[0] * b) / 2, (f[1] + u[1] * a + w[1] * b) / 2, (f[2] + u[2] * a + w[2] * b) / 2); n.push(f[0], f[1], f[2]); }
        t.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3);
      });
      return [v, n, t];
    }
    const G_BALL = ball(8, 6), G_BOX = box();
    const G_CLOAK = cyl(0.2, 0.42, 0.95, 10, Math.PI * 0.28, Math.PI * 1.44), G_SHORT = cyl(0.2, 0.33, 0.5, 10, Math.PI * 0.3, Math.PI * 1.4);

    function accessories(body, wear, hold) {
      const P = new Piece(), B = body.bones, bi = n => body.byName[n], bw = n => B[bi(n)].w;
      const add = (g, col, bone, off, basis, scl) => { const w = bw(bone); emit(P, g[0], g[1], g[2], col, bi(bone), [w[0] + off[0], w[1] + off[1], w[2] + off[2]], basis, scl); };
      for (const what of wear) {
        if (what === 'mahiole') { add(G_BALL, COL.red, 'head', [0, 0.12, 0.01], null, [0.108, 0.1, 0.112]); add(G_BALL, COL.yellow, 'head', [0, 0.15, -0.005], null, [0.022, 0.125, 0.14]); }
        else if (what === 'tricorne') { add(cyl(0.2, 0.2, 0.03, 3), COL.black, 'head', [0, 0.17, 0.02]); add(cyl(0.09, 0.1, 0.09, 8), COL.black, 'head', [0, 0.22, 0.02]); }
        else if (what === 'roundhat') { add(cyl(0.17, 0.17, 0.02, 10), COL.dark, 'head', [0, 0.17, 0.02]); add(cyl(0.09, 0.1, 0.09, 8), COL.dark, 'head', [0, 0.22, 0.02]); }
        else if (what === 'ahuula') { add(G_CLOAK, COL.red, 'spine01', [0, 0.14 - 0.42, -0.01]); add(G_SHORT, COL.yellow, 'spine01', [0, 0.12 - 0.2, -0.01], null, [1.04, 1.04, 1.04]); }
        else if (what === 'cape') add(G_SHORT, COL.yellow, 'spine01', [0, 0.14 - 0.2, -0.01]);
        else if (what === 'kihei') add(G_CLOAK, COL.white, 'spine01', [0, 0.14 - 0.42, -0.01]);
        else if (what === 'tapa') add(G_CLOAK, COL.tapa, 'spine01', [0, 0.15 - 0.42, -0.01], null, [1.08, 1, 1.12]);
        else if (what === 'warmat') add(G_SHORT, COL.kapa, 'spine01', [0, 0.12 - 0.26, 0], null, [1.1, 1.3, 1.15]);
      }
      if (hold) {
        const wa = bw('wristR'), la = bw('lowerarm01R');
        const dir = [la[0] - wa[0], la[1] - wa[1], la[2] - wa[2]], dl = Math.hypot(dir[0], dir[1], dir[2]); dir[0] /= dl; dir[1] /= dl; dir[2] /= dl;
        const bs = basisFromY(dir);
        const hand = (g, col, x, scl) => emit(P, g[0], g[1], g[2], col, bi('wristR'), [wa[0] + dir[0] * x, wa[1] + dir[1] * x, wa[2] + dir[2] * x + 0.06], bs, scl);
        if (hold === 'musket') hand(G_BOX, COL.dark, 0.42, [0.035, 1.45, 0.035]);
        else if (hold === 'spear') hand(cyl(0.014, 0.018, 2.6, 5), COL.wood, 0.55);
        else if (hold === 'club') hand(cyl(0.05, 0.02, 0.55, 6), COL.wood, -0.3);
        else if (hold === 'dagger') hand(cyl(0.001, 0.03, 0.42, 4), COL.iron, -0.26);
        else if (hold === 'staff') hand(cyl(0.016, 0.016, 1.9, 5), COL.wood, 0.35);
        else if (hold === 'wand') { hand(cyl(0.016, 0.016, 1.9, 5), COL.wood, 0.4); hand(G_BALL, COL.white, 1.38, [0.09, 0.09, 0.09]); }
        else if (hold === 'paddle') { hand(cyl(0.016, 0.016, 1.3, 5), COL.wood, -0.3); hand(G_BOX, COL.wood, -1.1, [0.16, 0.42, 0.015]); }
        else {
          const m = { hog: [G_BALL, COL.hog, [0.34, 0.18, 0.18]], taro: [G_BALL, COL.green, [0.16, 0.16, 0.16]], kapa: [G_BALL, COL.kapa, [0.16, 0.16, 0.16]], gourd: [G_BALL, COL.gourd, [0.16, 0.16, 0.16]], cloak: [G_BALL, COL.red, [0.16, 0.16, 0.16]],
                      iron: [G_BOX, COL.iron, [1.6, 0.05, 0.12]], wood: [G_BOX, COL.wood, [1.6, 0.05, 0.12]], cask: [cyl(0.13, 0.13, 0.34, 8), COL.wood, [1, 1, 1], [[0, 1, 0], [1, 0, 0], [0, 0, 1]]], image: [cyl(0.05, 0.03, 0.55, 6), COL.dark, [1, 1, 1]], crate: [G_BOX, [0.74, 0.58, 0.26], [0.36, 0.3, 0.3]] }[hold];
          if (m) add(m[0], m[1], 'spine02', [0, 0.05, 0.3], m[3] || null, m[2]);
        }
      }
      return P;
    }

    function look(bodyName, outfit, variant, wear, hold) {
      const key = bodyName + '|' + outfit + '|' + variant + '|' + wear.join('+') + '|' + (hold || '');
      let lk = LOOKS[key]; if (lk) return lk;
      const body = BODIES[bodyName] || BODIES.adult_m, col = paint(body, outfit, variant), A = accessories(body, wear, hold);
      const na = A.p.length / 3, n = body.n + na;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), c4 = new Float32Array(n * 4), jj = new Float32Array(n * 4), ww = new Float32Array(n * 4);
      pos.set(body.pos); nor.set(body.nor); c4.set(col); jj.set(body.si); ww.set(body.sw);
      for (let i = 0; i < na; i++) {
        const o = body.n + i;
        pos[o * 3] = A.p[i * 3]; pos[o * 3 + 1] = A.p[i * 3 + 1]; pos[o * 3 + 2] = A.p[i * 3 + 2];
        nor[o * 3] = A.n[i * 3]; nor[o * 3 + 1] = A.n[i * 3 + 1]; nor[o * 3 + 2] = A.n[i * 3 + 2];
        c4[o * 4] = A.c[i * 4]; c4[o * 4 + 1] = A.c[i * 4 + 1]; c4[o * 4 + 2] = A.c[i * 4 + 2];
        jj[o * 4] = A.j[i]; ww[o * 4] = 1;
      }
      const idx = new Uint16Array(body.idx.length + A.i.length); idx.set(body.idx); for (let i = 0; i < A.i.length; i++) idx[body.idx.length + i] = body.n + A.i[i];
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const attr = (loc, data, size) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0); };
      attr(0, pos, 3); attr(1, nor, 3); attr(2, c4, 4); attr(3, jj, 4); attr(4, ww, 4);
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      return (LOOKS[key] = { vao, count: idx.length, body });
    }

    // ---------------------------------------------------------------- program
    const VS = `#version 300 es
      precision highp float;
      layout(location = 0) in vec3 aPos;
      layout(location = 1) in vec3 aNor;
      layout(location = 2) in vec4 aCol;
      layout(location = 3) in vec4 aJ;
      layout(location = 4) in vec4 aW;
      uniform mat4 uB[${MAXB}];
      uniform vec4 uInst;   // wx, wy, wz, yaw
      uniform float uScale;
      uniform vec4 uCoat;
      uniform vec2 uView; uniform vec3 uEye; uniform vec3 uCamFwd; uniform vec3 uCamRight; uniform vec3 uCamUp; uniform float uFocal;
      out vec3 vWorldPos; out vec3 vNormal; out vec3 vColor; out float vCamDepth;
      void main() {
        mat4 m = uB[int(aJ.x)] * aW.x + uB[int(aJ.y)] * aW.y + uB[int(aJ.z)] * aW.z + uB[int(aJ.w)] * aW.w;
        vec3 p = (m * vec4(aPos, 1.0)).xyz;
        vec3 n = mat3(m) * aNor;
        // model: y up, facing +z  ->  engine: z up, facing +x
        vec3 lp = vec3(p.z, p.x, p.y) * uScale, ln = vec3(n.z, n.x, n.y);
        float cy = cos(uInst.w), sy = sin(uInst.w);
        vec3 pW = vec3(lp.x * cy - lp.y * sy, lp.x * sy + lp.y * cy, lp.z) + uInst.xyz;
        vec3 nW = normalize(vec3(ln.x * cy - ln.y * sy, ln.x * sy + ln.y * cy, ln.z));
        vec3 rel = pW - uEye;
        float zc = dot(rel, uCamFwd), xc = dot(rel, uCamRight), yc = dot(rel, uCamUp);
        const float zn = 0.55, zf = 6000.0;
        gl_Position = vec4((2.0 * uFocal / uView.x) * xc, (2.0 * uFocal / uView.y) * yc, ((zf + zn) / (zf - zn)) * zc - (2.0 * zf * zn) / (zf - zn), zc);
        vWorldPos = pW; vNormal = nW; vCamDepth = zc;
        vColor = mix(aCol.rgb, aCol.rgb * uCoat.rgb, aCol.a * uCoat.a);
      }`;
    const FS = `#version 300 es
      precision highp float;
      in vec3 vWorldPos; in vec3 vNormal; in vec3 vColor; in float vCamDepth;
      uniform vec4 uWeather; uniform vec3 uMood; uniform float uAlpha; uniform float uDead;
      out vec4 fragColor;
      void main() {
        vec3 N = normalize(vNormal); if (!gl_FrontFacing) N = -N;
        vec3 sunDir = normalize(vec3(-0.58, -0.52, 0.56));
        float NdotL = dot(N, sunDir), diff = clamp(NdotL * 0.75 + 0.25, 0.0, 1.0);
        float skyHemi = 0.5 + 0.5 * N.z;
        vec3 amb = mix(vec3(0.20, 0.30, 0.34), vec3(0.42, 0.50, 0.58), skyHemi);
        vec3 sunCol = mix(vec3(1.06, 1.00, 0.90), vec3(1.18, 0.78, 0.48), uMood.x);
        vec3 lit = vColor * (amb + sunCol * diff * 0.95);
        lit = mix(lit, vec3(dot(lit, vec3(0.33))) * 0.7, uDead);
        lit *= (1.0 - uWeather.w * 0.85);
        float distFog = smoothstep(520.0, 3800.0, vCamDepth);
        vec3 fogCol = mix(vec3(0.55, 0.71, 0.80), vec3(0.92, 0.65, 0.43), uMood.x * 0.8);
        fogCol = mix(fogCol, vec3(0.21, 0.28, 0.34), clamp(uWeather.w * 1.3, 0.0, 1.0));
        fragColor = vec4(mix(lit, fogCol, distFog * 0.86), uAlpha);
      }`;

    function init(glCtx, linkFn) {
      try {
        if (!glCtx || !load()) return false;
        gl = glCtx; prog = linkFn(gl, VS, FS); if (!prog) return false;
        L = {}; for (const u of ['uB', 'uInst', 'uScale', 'uCoat', 'uView', 'uEye', 'uCamFwd', 'uCamRight', 'uCamUp', 'uFocal', 'uWeather', 'uMood', 'uAlpha', 'uDead']) L[u] = gl.getUniformLocation(prog, u);
        api.ready = true;
      } catch (e) { console.warn('CookFigures: falling back to box figures', e); api.ready = false; }
      return api.ready;
    }

    // ---------------------------------------------------------------- animation
    const _q = new Float32Array(4), _q2 = new Float32Array(4), _rp = new Float32Array(3), _rp2 = new Float32Array(3);
    function sample(st, bi, out) {
      const c = st.c, f = Math.min(c.n - 1.0001, (st.t / c.dur) * (c.n - 1)), i0 = f | 0, a = f - i0, nb = BAKE.length, q = c.q;
      const o0 = (i0 * nb + bi) * 4, o1 = o0 + nb * 4;
      let x1 = q[o1], y1 = q[o1 + 1], z1 = q[o1 + 2], w1 = q[o1 + 3];
      const x0 = q[o0], y0 = q[o0 + 1], z0 = q[o0 + 2], w0 = q[o0 + 3];
      if (x0 * x1 + y0 * y1 + z0 * z1 + w0 * w1 < 0) { x1 = -x1; y1 = -y1; z1 = -z1; w1 = -w1; }
      let x = x0 + (x1 - x0) * a, y = y0 + (y1 - y0) * a, z = z0 + (z1 - z0) * a, w = w0 + (w1 - w0) * a;
      const l = Math.hypot(x, y, z, w) || 1; out[0] = x / l; out[1] = y / l; out[2] = z / l; out[3] = w / l;
    }
    function rootPos(st, body, out) {
      const c = st.c, f = Math.min(c.n - 1.0001, (st.t / c.dur) * (c.n - 1)), i0 = (f | 0) * 3, a = f - (f | 0), p = c.p, r = body.hipY / MAN_HIP, rest = body.bones[0].t;
      out[0] = rest[0] + (p[i0] + (p[i0 + 3] - p[i0]) * a) * r;
      out[1] = rest[1] + (p[i0 + 1] + (p[i0 + 4] - p[i0 + 1]) * a - MAN_HIP) * r;
      out[2] = rest[2] + (p[i0 + 2] + (p[i0 + 5] - p[i0 + 2]) * a - 0.02) * r;
    }
    function nlerp(a, b, k, out) {
      let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = d < 0 ? -1 : 1;
      const x = a[0] + (b[0] * s - a[0]) * k, y = a[1] + (b[1] * s - a[1]) * k, z = a[2] + (b[2] * s - a[2]) * k, w = a[3] + (b[3] * s - a[3]) * k, l = Math.hypot(x, y, z, w) || 1;
      out[0] = x / l; out[1] = y / l; out[2] = z / l; out[3] = w / l;
    }
    function qmul(a, b, out) { // a ∘ b
      const ax = a[0], ay = a[1], az = a[2], aw = a[3], bx = b[0], by = b[1], bz = b[2], bw = b[3];
      out[0] = aw * bx + ax * bw + ay * bz - az * by; out[1] = aw * by - ax * bz + ay * bw + az * bx; out[2] = aw * bz + ax * by - ay * bx + az * bw; out[3] = aw * bw - ax * bx - ay * by - az * bz;
    }
    const QL = new Float32Array(MAXB * 4), RW = new Float32Array(MAXB * 9), TW = new Float32Array(MAXB * 3), MB = new Float32Array(MAXB * 16);
    const _ex = new Float32Array(4);
    function axisQ(ax, ang, out) { const s = Math.sin(ang / 2); out[0] = ax === 0 ? s : 0; out[1] = ax === 1 ? s : 0; out[2] = ax === 2 ? s : 0; out[3] = Math.cos(ang / 2); }
    function pre(body, name, ax, ang) { // rotate a bone in its parent's frame, on top of the clip
      const i = body.byName[name]; if (i === undefined) return;
      axisQ(ax, ang, _ex); const q = QL.subarray(i * 4, i * 4 + 4); qmul(_ex, q, q);
    }
    function pose(body, st, opt) {
      const B = body.bones, nb = B.length;
      for (let i = 0; i < nb; i++) { QL[i * 4] = 0; QL[i * 4 + 1] = 0; QL[i * 4 + 2] = 0; QL[i * 4 + 3] = 1; }
      const k = st.blend * st.blend * (3 - 2 * st.blend);
      for (let bi = 0; bi < BAKE.length; bi++) {
        const b = body.bakeIdx[bi]; if (b < 0) continue;
        sample(st.cur, bi, _q);
        if (st.prev) { sample(st.prev, bi, _q2); nlerp(_q2, _q, k, _q); }
        QL[b * 4] = _q[0]; QL[b * 4 + 1] = _q[1]; QL[b * 4 + 2] = _q[2]; QL[b * 4 + 3] = _q[3];
      }
      rootPos(st.cur, body, _rp);
      if (st.prev) { rootPos(st.prev, body, _rp2); _rp[0] = _rp2[0] + (_rp[0] - _rp2[0]) * k; _rp[1] = _rp2[1] + (_rp[1] - _rp2[1]) * k; _rp[2] = _rp2[2] + (_rp[2] - _rp2[2]) * k; }
      _rp[0] = 0; _rp[2] *= 0.15; // the engine moves the figure; keep the clip's bob, drop its travel
      const aim = st.aim;
      if (aim > 0.01) {
        pre(body, 'upperarm01R', 0, -1.25 * aim); pre(body, 'upperarm01L', 0, -1.05 * aim);
        pre(body, 'upperarm01R', 1, 0.45 * aim); pre(body, 'upperarm01L', 1, -0.75 * aim);
      }
      if (opt.paddle) {
        const s = Math.sin(st.pp), c = Math.cos(st.pp);
        pre(body, 'spine03', 0, 0.2 + s * 0.2);
        pre(body, 'upperarm01L', 0, -0.9 + s * 0.5); pre(body, 'upperarm01R', 0, -0.9 + s * 0.5);
        pre(body, 'lowerarm01L', 0, -0.5 + c * 0.3); pre(body, 'lowerarm01R', 0, -0.5 + c * 0.3);
      }
      const lie = st.lie, ca = Math.cos(-lie * Math.PI * 0.5), sa = Math.sin(-lie * Math.PI * 0.5), oy = lie * 0.18 - (opt.sink || 0);
      for (let i = 0; i < nb; i++) {
        const b = B[i], x = QL[i * 4], y = QL[i * 4 + 1], z = QL[i * 4 + 2], w = QL[i * 4 + 3];
        // local rotation matrix (row-major r00..r22)
        const r00 = 1 - 2 * (y * y + z * z), r01 = 2 * (x * y - z * w), r02 = 2 * (x * z + y * w), r10 = 2 * (x * y + z * w), r11 = 1 - 2 * (x * x + z * z), r12 = 2 * (y * z - x * w), r20 = 2 * (x * z - y * w), r21 = 2 * (y * z + x * w), r22 = 1 - 2 * (x * x + y * y);
        const tx = i === 0 ? _rp[0] : b.t[0], ty = i === 0 ? _rp[1] : b.t[1], tz = i === 0 ? _rp[2] : b.t[2];
        let p00, p01, p02, p10, p11, p12, p20, p21, p22, px, py, pz;
        if (b.p < 0) { p00 = 1; p01 = 0; p02 = 0; p10 = 0; p11 = ca; p12 = -sa; p20 = 0; p21 = sa; p22 = ca; px = 0; py = oy; pz = 0; }
        else { const o = b.p * 9; p00 = RW[o]; p01 = RW[o + 1]; p02 = RW[o + 2]; p10 = RW[o + 3]; p11 = RW[o + 4]; p12 = RW[o + 5]; p20 = RW[o + 6]; p21 = RW[o + 7]; p22 = RW[o + 8]; px = TW[b.p * 3]; py = TW[b.p * 3 + 1]; pz = TW[b.p * 3 + 2]; }
        const o = i * 9;
        const w00 = RW[o] = p00 * r00 + p01 * r10 + p02 * r20, w01 = RW[o + 1] = p00 * r01 + p01 * r11 + p02 * r21, w02 = RW[o + 2] = p00 * r02 + p01 * r12 + p02 * r22;
        const w10 = RW[o + 3] = p10 * r00 + p11 * r10 + p12 * r20, w11 = RW[o + 4] = p10 * r01 + p11 * r11 + p12 * r21, w12 = RW[o + 5] = p10 * r02 + p11 * r12 + p12 * r22;
        const w20 = RW[o + 6] = p20 * r00 + p21 * r10 + p22 * r20, w21 = RW[o + 7] = p20 * r01 + p21 * r11 + p22 * r21, w22 = RW[o + 8] = p20 * r02 + p21 * r12 + p22 * r22;
        const wx = TW[i * 3] = px + p00 * tx + p01 * ty + p02 * tz, wy = TW[i * 3 + 1] = py + p10 * tx + p11 * ty + p12 * tz, wz = TW[i * 3 + 2] = pz + p20 * tx + p21 * ty + p22 * tz;
        // skin matrix = World · T(-rest), column-major
        const rx = b.w[0], ry = b.w[1], rz = b.w[2], m = i * 16;
        MB[m] = w00; MB[m + 1] = w10; MB[m + 2] = w20; MB[m + 3] = 0;
        MB[m + 4] = w01; MB[m + 5] = w11; MB[m + 6] = w21; MB[m + 7] = 0;
        MB[m + 8] = w02; MB[m + 9] = w12; MB[m + 10] = w22; MB[m + 11] = 0;
        MB[m + 12] = wx - (w00 * rx + w01 * ry + w02 * rz); MB[m + 13] = wy - (w10 * rx + w11 * ry + w12 * rz); MB[m + 14] = wz - (w20 * rx + w21 * ry + w22 * rz); MB[m + 15] = 1;
      }
    }

    // ---------------------------------------------------------------- per frame
    // o: { id, x, y, z, yaw, scale, body, outfit, variant, wear[], hold, clip, rate, aim, lie, coat[3], dead, paddle, sink, alpha }
    function push(o) { if (api.ready) queue.push(o); }

    // stand-in for the engine's box figure: same arguments
    function human(wx, wy, gz, facing, scale, stride, moveAmt, isWading, isAiming, aimPitch, recoil, r, g, b, hasRifle, hasLoot, mAlpha) {
      if (!api.ready) return false;
      const h = api.hint; api.hint = null;
      const o = h || (ODY ? { id: 'e' + (autoId++), body: 'adult_m', outfit: hasRifle ? 'koa' : 'malo', variant: autoId, wear: hasRifle ? ODY_WEAR : WEAR0, hold: hasRifle ? 'spear' : '' }
                         : { id: 'e' + (autoId++), outfit: 'uniform', coat: [r, g, b], hold: hasRifle ? 'musket' : (hasLoot ? 'crate' : '') });
      o.x = wx; o.y = wy; o.z = gz - (isWading ? 0.42 * scale : 0); o.yaw = facing; o.scale = scale; o.alpha = mAlpha === undefined ? 1 : mAlpha;
      if (!o.clip) { o.clip = moveAmt > 0.78 ? 'jog' : (moveAmt > 0.07 ? 'walk' : 'idle-a'); o.rate = moveAmt > 0.78 ? 0.75 + moveAmt * 0.35 : (moveAmt > 0.07 ? 0.6 + moveAmt * 0.9 : 1); }
      if (o.aim === undefined) o.aim = isAiming ? 1 : 0;
      queue.push(o);
      return true;
    }

    const WEAR0 = [], ODY_WEAR = ['mahiole', 'cape'];
    function render(cam, viewW, viewH, tNow, weather4, mood3) {
      const dt = lastT < 0 ? 0 : Math.max(0, Math.min(0.1, tNow - lastT)); lastT = tNow; frameNo++;
      autoId = 0; api.count = queue.length;
      if (!api.ready || queue.length === 0) { queue.length = 0; return; }
      gl.useProgram(prog);
      gl.uniform2f(L.uView, viewW, viewH);
      gl.uniform3f(L.uEye, cam.eyeX, cam.eyeY, cam.eyeZ); gl.uniform3f(L.uCamFwd, cam.fwdX, cam.fwdY, cam.fwdZ);
      gl.uniform3f(L.uCamRight, cam.rightX, cam.rightY, cam.rightZ); gl.uniform3f(L.uCamUp, cam.upX, cam.upY, cam.upZ);
      gl.uniform1f(L.uFocal, cam.focal);
      gl.uniform4f(L.uWeather, weather4[0], weather4[1], weather4[2], weather4[3]); gl.uniform3f(L.uMood, mood3[0], mood3[1], mood3[2]);
      const cull = gl.isEnabled(gl.CULL_FACE); if (cull) gl.disable(gl.CULL_FACE);
      for (let qi = 0; qi < queue.length; qi++) {
        const o = queue[qi];
        // skip what is behind the eye or far away
        const rx = o.x - cam.eyeX, ry = o.y - cam.eyeY, rz = o.z - cam.eyeZ, zc = rx * cam.fwdX + ry * cam.fwdY + rz * cam.fwdZ;
        if (zc < -6 || zc > 620 * (cam.focal / 700)) continue; // beyond this a figure is a few pixels: the sprite layer carries it
        const lk = look(o.body || 'adult_m', o.outfit || 'malo', o.variant || 0, o.wear || WEAR0, o.hold || '');
        let st = STATE.get(o.id);
        const cname = CLIPS[o.clip] ? o.clip : 'idle-a';
        if (!st) { st = { cur: { c: CLIPS[cname], t: Math.random() * 2, name: cname }, prev: null, blend: 1, aim: 0, lie: 0, pp: Math.random() * 6, seen: frameNo }; STATE.set(o.id, st); }
        if (st.cur.name !== cname) { st.prev = st.cur; st.cur = { c: CLIPS[cname], t: 0, name: cname }; st.blend = 0; }
        const gap = frameNo - st.seen; st.seen = frameNo;
        const d = gap > 3 ? 0 : dt, rate = o.rate === undefined ? 1 : o.rate;
        st.cur.t += d * rate; if (st.cur.t >= st.cur.c.dur) { if (o.once) st.cur.t = st.cur.c.dur - 0.001; else st.cur.t %= st.cur.c.dur; }
        if (st.prev) { st.prev.t = (st.prev.t + d * rate) % st.prev.c.dur; st.blend += d / 0.28; if (st.blend >= 1) { st.blend = 1; st.prev = null; } }
        st.aim += ((o.aim || 0) - st.aim) * Math.min(1, d * 7 + (gap > 3 ? 1 : 0));
        st.lie += ((o.lie || 0) - st.lie) * Math.min(1, d * 3 + (gap > 3 ? 1 : 0));
        st.pp += d * 3.2;
        pose(lk.body, st, o);
        gl.uniformMatrix4fv(L.uB, false, MB.subarray(0, lk.body.bones.length * 16));
        gl.uniform4f(L.uInst, o.x, o.y, o.z, o.yaw);
        gl.uniform1f(L.uScale, UNITS * (o.scale || 1));
        const c = o.coat; if (c) gl.uniform4f(L.uCoat, c[0], c[1], c[2], 1); else gl.uniform4f(L.uCoat, 1, 1, 1, 0);
        gl.uniform1f(L.uAlpha, o.alpha === undefined ? 1 : o.alpha); gl.uniform1f(L.uDead, o.dead ? 1 : 0);
        gl.bindVertexArray(lk.vao);
        gl.drawElements(gl.TRIANGLES, lk.count, gl.UNSIGNED_SHORT, 0);
      }
      if (cull) gl.enable(gl.CULL_FACE);
      gl.bindVertexArray(null);
      queue.length = 0;
      if ((frameNo & 255) === 0) for (const [k, s] of STATE) if (frameNo - s.seen > 600) STATE.delete(k);
    }

    api.init = init; api.push = push; api.human = human; api.render = render; api.OUTFITS = OUTFITS;
    return api;
  })();
