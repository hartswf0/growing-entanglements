// Kealakekua Bay, Kona coast of Hawaiʻi: USGS 3DEP 1/3 arc-second elevation (about 10 m posts).
// The sea floor is NOT measured: the survey stops at the shoreline, so depth is synthesised from distance to shore.
import * as THREE from 'three';

export const GEO = { lon0: -155.965, lat0: 19.505, dLon: 0.08, dLat: 0.10, OX: 430, OY: 300, SX: 9.72, SZ: 10.25 };
export const T = { w: 0, h: 0, H: null, minX: 0, maxX: 0, minZ: 0, maxZ: 0 };

export function ll(lat, lon) {
  const px = (lon - GEO.lon0) / GEO.dLon * T.w, py = (GEO.lat0 - lat) / GEO.dLat * T.h;
  return { x: (px - GEO.OX) * GEO.SX, z: (py - GEO.OY) * GEO.SZ };
}

export function initHeight(pak) {
  const m = pak.man.height;
  T.w = m.w; T.h = m.h;
  const q = new Uint16Array(pak.buf, m.data[0], m.data[1]);
  T.H = new Float32Array(q.length);
  for (let i = 0; i < q.length; i++) T.H[i] = q[i] * m.scale + m.bias;
  T.minX = -GEO.OX * GEO.SX; T.maxX = (T.w - 1 - GEO.OX) * GEO.SX;
  T.minZ = -GEO.OY * GEO.SZ; T.maxZ = (T.h - 1 - GEO.OY) * GEO.SZ;
}

// bilinear ground height in metres; negative is sea floor
export function H(x, z) {
  let fx = x / GEO.SX + GEO.OX, fy = z / GEO.SZ + GEO.OY;
  if (fx < 0) fx = 0; else if (fx > T.w - 1.001) fx = T.w - 1.001;
  if (fy < 0) fy = 0; else if (fy > T.h - 1.001) fy = T.h - 1.001;
  const ix = fx | 0, iy = fy | 0, ax = fx - ix, ay = fy - iy, i = iy * T.w + ix, h = T.H;
  return (h[i] * (1 - ax) + h[i + 1] * ax) * (1 - ay) + (h[i + T.w] * (1 - ax) + h[i + T.w + 1] * ax) * ay;
}
export const isLand = (x, z) => H(x, z) > 0.25;
export function slope(x, z) { const e = 6; return Math.hypot(H(x + e, z) - H(x - e, z), H(x, z + e) - H(x, z - e)) / (2 * e); }

// nearest dry ground / nearest water along a spiral, for placing things on a measured coast
export function findLand(x, z, minH = 0.6, maxR = 400, maxSlope = 0.5) {
  if (H(x, z) > minH && slope(x, z) < maxSlope) return { x, z };
  for (let r = 8; r <= maxR; r += 8) for (let a = 0; a < 6.283; a += Math.max(0.12, 10 / r)) {
    const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
    if (H(px, pz) > minH && slope(px, pz) < maxSlope) return { x: px, z: pz };
  }
  return { x, z };
}
export function findWater(x, z, depth = 2, maxR = 600) {
  if (H(x, z) < -depth) return { x, z };
  for (let r = 8; r <= maxR; r += 8) for (let a = 0; a < 6.283; a += Math.max(0.12, 10 / r)) {
    const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
    if (H(px, pz) < -depth) return { x: px, z: pz };
  }
  return { x, z };
}
// direction (radians, atan2(z,x)) from a shore point toward open water
export function seaward(x, z) {
  let sx = 0, sz = 0;
  for (let a = 0; a < 6.283; a += 0.3) for (const r of [40, 90, 160]) {
    const h = H(x + Math.cos(a) * r, z + Math.sin(a) * r);
    if (h < 0) { sx += Math.cos(a); sz += Math.sin(a); }
  }
  return Math.atan2(sz, sx);
}

function hash2(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  return (hash2(ix, iy) * (1 - ux) + hash2(ix + 1, iy) * ux) * (1 - uy) + (hash2(ix, iy + 1) * (1 - ux) + hash2(ix + 1, iy + 1) * ux) * uy;
}
export function fbm(x, y) { return vnoise(x, y) * 0.5 + vnoise(x * 2.1, y * 2.1) * 0.3 + vnoise(x * 4.7, y * 4.7) * 0.2; }

// Ground cover as it stood in 1779: bare lava at the shore, dry kula grass, then the walled
// field system (kuaiwi) of sweet potato, taro and breadfruit, then cloud forest.
const _c = new THREE.Color();
export function groundColor(x, z, h, sl, out) {
  const n = fbm(x * 0.004, z * 0.004), n2 = fbm(x * 0.03 + 9, z * 0.03);
  let r, g, b;
  if (h < 0.2) { // sea floor: sand and reef
    const d = Math.min(1, -h / 14); r = 0.62 - 0.35 * d; g = 0.6 - 0.22 * d; b = 0.46 - 0.1 * d;
  } else if (h < 3 + n * 4) { // shore: black pāhoehoe with pockets of coral sand
    const sand = n2 > 0.62 ? 1 : 0; r = 0.16 + 0.5 * sand + 0.08 * n; g = 0.15 + 0.46 * sand + 0.07 * n; b = 0.15 + 0.36 * sand + 0.06 * n;
  } else if (h < 120) { const t = h / 120; r = 0.50 - 0.2 * t + 0.1 * n; g = 0.46 - 0.02 * t + 0.1 * n; b = 0.26 - 0.08 * t; }
  else if (h < 560) { // field system: long plots running upslope between stone ridges
    const plot = (Math.floor((x + z * 0.35) / 46) + Math.floor(h / 26)) % 3;
    const ridge = Math.abs(((x + z * 0.35) / 46) % 1) < 0.06 ? 1 : 0;
    r = 0.24 + 0.07 * plot + 0.06 * n; g = 0.40 + 0.05 * plot + 0.1 * n; b = 0.16 + 0.03 * plot;
    if (ridge) { r = 0.3; g = 0.3; b = 0.28; }
  } else { r = 0.12 + 0.06 * n; g = 0.27 + 0.1 * n; b = 0.13; }
  if (h > 0.5 && sl > 0.55) { const k = Math.min(1, (sl - 0.55) * 2.2); r += (0.36 - r) * k; g += (0.31 - g) * k; b += (0.27 - b) * k; } // pali rock
  out[0] = r; out[1] = g; out[2] = b;
}

function patch(x0, y0, x1, y1, step, hole, skirt) {
  // grid of posts from px x0..x1, y0..y1 inclusive, at `step`; `hole` = [hx0,hy0,hx1,hy1] cells left empty
  const nx = Math.floor((x1 - x0) / step) + 1, ny = Math.floor((y1 - y0) / step) + 1;
  const pos = new Float32Array(nx * ny * 3), col = new Float32Array(nx * ny * 3), nor = new Float32Array(nx * ny * 3);
  const c = [0, 0, 0];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const px = x0 + i * step, py = y0 + j * step, k = (j * nx + i) * 3;
    const x = (px - GEO.OX) * GEO.SX, z = (py - GEO.OY) * GEO.SZ;
    let h = T.H[Math.min(T.h - 1, py) * T.w + Math.min(T.w - 1, px)];
    const e = 10, hx = H(x + e, z) - H(x - e, z), hz = H(x, z + e) - H(x, z - e);
    const il = 1 / Math.hypot(hx, 2 * e, hz);
    nor[k] = -hx * il; nor[k + 1] = 2 * e * il; nor[k + 2] = -hz * il;
    groundColor(x, z, h, Math.hypot(hx, hz) / (2 * e), c);
    if (skirt && (i === 0 || j === 0 || i === nx - 1 || j === ny - 1)) h -= 4;
    pos[k] = x; pos[k + 1] = h; pos[k + 2] = z; col[k] = c[0]; col[k + 1] = c[1]; col[k + 2] = c[2];
  }
  const idx = [];
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const px = x0 + i * step, py = y0 + j * step;
    if (hole && px >= hole[0] && px < hole[2] && py >= hole[1] && py < hole[3]) continue;
    const a = j * nx + i, b = a + 1, d = a + nx, e2 = d + 1;
    if (pos[a * 3 + 1] < -60 && pos[e2 * 3 + 1] < -60) continue; // deep water needs no floor
    idx.push(a, d, b, b, d, e2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
  return g;
}

export function buildTerrain(scene, lowPower) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  // fine detail from a tiling noise so the 10 m posts do not read as flat triangles up close
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(position,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWp;
      float th(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float tn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(th(i),th(i+vec2(1,0)),f.x), mix(th(i+vec2(0,1)),th(i+vec2(1,1)),f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float dd = length(cameraPosition - vWp);
      // the shore itself: black pāhoehoe with pockets of coral sand and tide pools, finer than the survey posts
      float shoreK = 1. - smoothstep(2.5, 6., vWp.y);
      float lavaN = tn(vWp.xz*.035) * .6 + tn(vWp.xz*.21) * .4;
      vec3 lava = mix(vec3(.10,.095,.09), vec3(.23,.21,.19), tn(vWp.xz*1.3));
      vec3 sand = mix(vec3(.78,.73,.58), vec3(.66,.60,.46), tn(vWp.xz*.8));
      vec3 shore = mix(lava, sand, smoothstep(.64, .70, lavaN));
      shore = mix(shore, shore*vec3(.75,.8,.85), smoothstep(.35, -.2, vWp.y));
      diffuseColor.rgb = mix(diffuseColor.rgb, shore, shoreK * step(-1.5, vWp.y));
      float dN = tn(vWp.xz*1.7)*.45 + tn(vWp.xz*.31)*.35 + tn(vWp.xz*6.)*.2;
      diffuseColor.rgb *= mix(.62 + .76*dN, 1., smoothstep(40., 700., dd));`);
  };
  // whole coast at 20 m, the bay itself at 10 m
  const F = [200, 150, 640, 520];
  const coarse = new THREE.Mesh(patch(0, 0, T.w - 2, T.h - 2, lowPower ? 4 : 2, F, false), mat);
  const fine = new THREE.Mesh(patch(F[0], F[1], F[2], F[3], lowPower ? 2 : 1, null, true), mat);
  coarse.frustumCulled = false; fine.frustumCulled = false;
  scene.add(coarse, fine);
  return { coarse, fine, mat };
}

export function buildSea(scene) {
  // depth texture: red = metres above sea level (negative = floor)
  const tex = new THREE.DataTexture(new Float32Array(T.H), T.w, T.h, THREE.RedFormat, THREE.FloatType);
  tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.needsUpdate = true;
  const U = {
    uTime: { value: 0 }, uBed: { value: tex }, uOrg: { value: new THREE.Vector2(T.minX, T.minZ) }, uSize: { value: new THREE.Vector2(T.maxX - T.minX, T.maxZ - T.minZ) },
    uTex: { value: new THREE.Vector2(T.w, T.h) },
    uDeep: { value: new THREE.Color(0x0b3a5e) }, uShallow: { value: new THREE.Color(0x2fa7a4) }, uSky: { value: new THREE.Color(0xa8cfe8) },
    uSunDir: { value: new THREE.Vector3(0.4, 0.8, 0.3) }, uSunCol: { value: new THREE.Color(0xfff2d0) }, uLight: { value: 1 }
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, U]), fog: true, transparent: true, depthWrite: false,
    vertexShader: `uniform float uTime; varying vec3 vW;
      #include <fog_pars_vertex>
      float swell(vec2 p){ return sin(dot(p, vec2(.021,.013)) + uTime*.9)*.30 + sin(dot(p, vec2(-.017,.029)) + uTime*1.3)*.18 + sin(dot(p, vec2(.061,-.047)) + uTime*2.1)*.06; }
      void main(){ vec4 w = modelMatrix * vec4(position,1.); float d = length(w.xz - cameraPosition.xz); w.y += swell(w.xz) * (1. - smoothstep(500., 2400., d)); vW = w.xyz;
        vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform float uTime, uLight; uniform sampler2D uBed; uniform vec2 uOrg, uSize, uTex; uniform vec3 uDeep, uShallow, uSky, uSunDir, uSunCol; varying vec3 vW;
      #include <fog_pars_fragment>
      float h(vec2 p){ return sin(dot(p, vec2(.21,.13)) + uTime*1.7)*.5 + sin(dot(p, vec2(-.17,.29)) + uTime*2.3)*.35 + sin(dot(p, vec2(.61,-.47)) + uTime*3.4)*.15; }
      float bed(vec2 xz){ vec2 uv = clamp((xz - uOrg)/uSize, 0., 1.) * (uTex - 1.); vec2 i = floor(uv), f = uv - i; vec2 s = 1./uTex;
        float a = texture2D(uBed,(i+.5)*s).r, b = texture2D(uBed,(i+vec2(1.5,.5))*s).r, c = texture2D(uBed,(i+vec2(.5,1.5))*s).r, d = texture2D(uBed,(i+1.5)*s).r;
        return mix(mix(a,b,f.x), mix(c,d,f.x), f.y); }
      void main(){ float depth = max(0., -bed(vW.xz));
        vec2 e = vec2(.6,0.); float far = 1./(1. + length(cameraPosition.xz - vW.xz)/90.);
        vec3 n = normalize(vec3((h(vW.xz-e.xy) - h(vW.xz+e.xy))*far, 2.2, (h(vW.xz-e.yx) - h(vW.xz+e.yx))*far));
        vec3 v = normalize(cameraPosition - vW); float fres = pow(1. - max(dot(n,v),0.), 4.);
        vec3 col = mix(uShallow, uDeep, smoothstep(1., 34., depth)); col = mix(col, uSky, fres*.55);
        col += uSunCol * pow(max(dot(reflect(-normalize(uSunDir), n), v), 0.), 160.) * 1.8;
        float foam = (1. - smoothstep(.2, 2.6, depth)) * smoothstep(.2,.85, sin(depth*4. - uTime*2. + h(vW.xz*.5)*2.)*.5+.5);
        col = mix(col, vec3(.93,.97,1.), foam*.75) * uLight;
        gl_FragColor = vec4(col, mix(.5,.95, smoothstep(.3, 5., depth)));
        #include <fog_fragment>
      }`
  });
  const g = new THREE.PlaneGeometry(26000, 26000, 160, 160); g.rotateX(-Math.PI / 2);
  const sea = new THREE.Mesh(g, mat); sea.renderOrder = 2; sea.frustumCulled = false;
  sea.position.set((T.minX + T.maxX) / 2 - 3000, 0, (T.minZ + T.maxZ) / 2);
  scene.add(sea);
  return mat;
}

export function buildSky(scene) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTop: { value: new THREE.Color(0x3f7fc4) }, uHor: { value: new THREE.Color(0xcfe3ee) }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(0xfff0c8) }, uNight: { value: 0 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform vec3 uTop,uHor,uSun,uSunCol; uniform float uNight; varying vec3 vD;
      float hs(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
      void main(){ vec3 d = normalize(vD); float t = pow(max(d.y,0.), .55);
        vec3 c = mix(uHor, uTop, t); float s = max(dot(d, normalize(uSun)), 0.);
        c += uSunCol * (pow(s, 700.)*3. + pow(s, 12.)*.22);
        vec3 g = floor(d*190.); float st = step(.9965, hs(g)) * uNight * smoothstep(0.,.25,d.y); c += vec3(st);
        gl_FragColor = vec4(c,1.); }`
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(14000, 24, 12), mat); sky.frustumCulled = false; sky.renderOrder = -1;
  scene.add(sky);
  return { sky, mat };
}
