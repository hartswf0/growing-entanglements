  // =========================================================================
  // MEASURED GROUND · Kealakekua Bay from USGS 3DEP elevation (1/3 arc-second),
  // resampled to 12.5 m and blended into the engine's own height field around
  // the starting anchorage. 1 world unit = 1 m. The sea floor is NOT measured:
  // it is synthesized from distance to shore.
  // Source: cook-src/engine/terrain.js (injected by cook-src/engine/inject.mjs)
  // =========================================================================
  const CookTerrain = (() => {
    const T = { ready: false, on: false, w: 0, h: 0, x0: 0, y0: 0, cell: 12.5, margin: 520, grid: null, tex: null,
      // real places, in engine world units (x east, y south)
      places: { hikiau: [2303, 38], napoopoo: [2402, 444], kaawaloa: [816, -761], keei: [1835, 1485], anchor: [1300, -331], cliff: [1500, -700] } };
    // inverse of the engine's elevation curve  e = 145 h + 260 max(0, h - 0.03)^1.35
    function hForElevation(e) {
      if (e <= 0) return 0;
      let lo = 0, hi = 6;
      for (let k = 0; k < 26; k++) { const m = (lo + hi) * 0.5, f = m * 145 + Math.pow(Math.max(0, m - 0.03), 1.35) * 260; if (f < e) lo = m; else hi = m; }
      return (lo + hi) * 0.5;
    }
    function load() {
      const el = document.getElementById('cookDem'); if (!el) return false;
      const bin = atob(el.textContent.replace(/\s+/g, '')), n = bin.length >> 1;
      T.w = +el.dataset.w; T.h = +el.dataset.h; T.x0 = +el.dataset.x0; T.y0 = +el.dataset.y0; T.cell = +el.dataset.cell;
      if (n !== T.w * T.h) return false;
      const g = new Float32Array(n), sc = +el.dataset.scale, bias = +el.dataset.bias;
      for (let i = 0; i < n; i++) {
        const z = (bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8)) * sc + bias; // metres
        g[i] = z > 0 ? hForElevation(z) + 0.0005 : -Math.min(0.30, 0.006 + (-z) / 240);
      }
      T.grid = g; T.ready = true; T.on = true;
      return true;
    }
    // weight of the measured ground at a world point: 1 inside, easing to 0 at the edge of the patch
    function weight(wx, wy) {
      if (!T.on) return 0;
      const fx = wx - T.x0, fy = wy - T.y0, W = (T.w - 1) * T.cell, H = (T.h - 1) * T.cell;
      if (fx <= 0 || fy <= 0 || fx >= W || fy >= H) return 0;
      const e = Math.min(fx, fy, W - fx, H - fy) / T.margin;
      return e >= 1 ? 1 : e * e * (3 - 2 * e);
    }
    function blend(wx, wy, hProc) {
      const k = weight(wx, wy); if (k <= 0) return hProc;
      const gx = (wx - T.x0) / T.cell, gy = (wy - T.y0) / T.cell, ix = Math.min(T.w - 2, gx | 0), iy = Math.min(T.h - 2, gy | 0), ax = gx - ix, ay = gy - iy, g = T.grid, o = iy * T.w + ix;
      const hd = (g[o] * (1 - ax) + g[o + 1] * ax) * (1 - ay) + (g[o + T.w] * (1 - ax) + g[o + T.w + 1] * ax) * ay;
      return hProc + (hd - hProc) * k;
    }
    function initGL(gl) {
      if (!T.ready) return;
      T.tex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, T.tex);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, T.w, T.h, 0, gl.RED, gl.FLOAT, T.grid);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      gl.activeTexture(gl.TEXTURE0);
    }
    function bind(gl, locDem, locRect, locOn) {
      if (!locDem) return;
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, T.tex); gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(locDem, 3);
      // texel centres: uv = (world - x0) / cell / w + 0.5 / w
      gl.uniform4f(locRect, T.x0 - 0.5 * T.cell, T.y0 - 0.5 * T.cell, 1 / (T.w * T.cell), 1 / (T.h * T.cell));
      gl.uniform4f(locOn, T.on && T.tex ? 1 : 0, T.margin, (T.w - 1) * T.cell, (T.h - 1) * T.cell);
    }
    // GLSL twin of blend(): pasted into the sea/land shader ahead of its height functions
    T.GLSL = `
      uniform sampler2D uDem;
      uniform vec4 uDemRect;  // [x0 - cell/2, y0 - cell/2, 1/(w cell), 1/(h cell)]
      uniform vec4 uDemOn;    // [on, margin, width, height]
      // x: measured height, y: its weight (1 inside the patch, easing to 0 at its edge)
      vec2 demSample(vec2 w) {
        if (uDemOn.x < 0.5) return vec2(0.0);
        vec2 f = w - (uDemRect.xy + 0.5 / uDemRect.zw / vec2(textureSize(uDem, 0)));
        if (f.x <= 0.0 || f.y <= 0.0 || f.x >= uDemOn.z || f.y >= uDemOn.w) return vec2(0.0);
        float e = clamp(min(min(f.x, f.y), min(uDemOn.z - f.x, uDemOn.w - f.y)) / uDemOn.y, 0.0, 1.0);
        return vec2(textureLod(uDem, (w - uDemRect.xy) * uDemRect.zw, 0.0).r, e * e * (3.0 - 2.0 * e));
      }
`;
    try { load(); } catch (e) { console.warn('CookTerrain: measured ground unavailable', e); }
    T.load = load; T.blend = blend; T.weight = weight; T.initGL = initGL; T.bind = bind;
    return T;
  })();
