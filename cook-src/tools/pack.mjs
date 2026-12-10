// Packs figures, baked motion clips and the elevation grid into one binary blob + manifest.
// Clips (Mesh2Motion, CC0) are retargeted here onto the MakeHuman/Anny rig so the page needs no glTF loader.
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { PNG } from 'pngjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

const chunks = []; let offset = 0;
function put(typed) {
  const b = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
  const pad = (4 - (offset % 4)) % 4;
  if (pad) { chunks.push(Buffer.alloc(pad)); offset += pad; }
  const at = offset; chunks.push(b); offset += b.length;
  return [at, typed.length];
}
const manifest = { people: {}, clips: {}, bakeBones: [], height: null };
const clean = n => n.replace(/\./g, '');

// ------------------------------------------------------------------ figures
const PEOPLE = ['adult_m', 'adult_f', 'elder'];
const rigs = {};
for (const name of PEOPLE) {
  const doc = await io.read(path.join(ROOT, 'assets/people', name + '.glb'));
  const r = doc.getRoot();
  const meshNode = r.listNodes().find(n => n.getMesh());
  const prim = meshNode.getMesh().listPrimitives()[0];
  const skin0 = r.listSkins()[0], j0 = skin0.listJoints()[0];
  const ibm0 = []; skin0.getInverseBindMatrices().getElement(0, ibm0);
  // quantisation folds its scale into the inverse bind matrices: rest-space position = jointWorld0 * IBM0 * p
  const wm = new THREE.Matrix4().fromArray(j0.getWorldMatrix()).multiply(new THREE.Matrix4().fromArray(ibm0));
  const P = prim.getAttribute('POSITION'), N = prim.getAttribute('NORMAL'), J = prim.getAttribute('JOINTS_0'), W = prim.getAttribute('WEIGHTS_0');
  const n = P.getCount();
  const pos = new Float32Array(n * 3), nor = new Int8Array(n * 3), jt = new Uint8Array(n * 4), wt = new Uint8Array(n * 4);
  const v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(wm), e = [];
  for (let i = 0; i < n; i++) {
    P.getElement(i, e); v.set(e[0], e[1], e[2]).applyMatrix4(wm); pos.set([v.x, v.y, v.z], i * 3);
    N.getElement(i, e); v.set(e[0], e[1], e[2]).applyMatrix3(nm).normalize(); nor.set([v.x * 127, v.y * 127, v.z * 127], i * 3);
    J.getElement(i, e); jt.set(e, i * 4);
    W.getElement(i, e); const s = e[0] + e[1] + e[2] + e[3] || 1; wt.set(e.map(x => Math.round(x / s * 255)), i * 4);
  }
  const idx = new Uint16Array(prim.getIndices().getArray());
  const joints = r.listSkins()[0].listJoints();
  const bones = joints.map(j => ({ n: clean(j.getName()), p: joints.indexOf(j.getParentNode()), t: j.getTranslation().map(x => +x.toFixed(5)) }));
  let minY = 1e9, maxY = -1e9; for (let i = 0; i < n; i++) { minY = Math.min(minY, pos[i * 3 + 1]); maxY = Math.max(maxY, pos[i * 3 + 1]); }
  manifest.people[name] = { pos: put(pos), nor: put(nor), jt: put(jt), wt: put(wt), idx: put(idx), bones, minY, maxY };
  rigs[name] = bones;
  console.log(name, n, 'verts', idx.length / 3, 'tris', 'height', (maxY - minY).toFixed(3));
}

function buildTarget(bones) {
  const B = bones.map(b => { const o = new THREE.Bone(); o.name = b.n; o.position.fromArray(b.t); return o; });
  const root = new THREE.Group();
  bones.forEach((b, i) => (b.p >= 0 ? B[b.p] : root).add(B[i]));
  root.updateMatrixWorld(true);
  return root;
}

// ------------------------------------------------------------------ source skeleton
const skDoc = await io.read(path.join(ROOT, 'assets/skeleton.glb'));
function buildSource() {
  const map = new Map();
  const mk = node => {
    const o = (node.getName() === 'Armature') ? new THREE.Group() : new THREE.Bone();
    o.name = node.getName(); o.position.fromArray(node.getTranslation()); o.quaternion.fromArray(node.getRotation()); o.scale.fromArray(node.getScale());
    map.set(node.getName(), o);
    for (const c of node.listChildren()) o.add(mk(c));
    return o;
  };
  const top = new THREE.Group();
  for (const c of skDoc.getRoot().listScenes()[0].listChildren()) top.add(mk(c));
  top.updateMatrixWorld(true);
  return { top, map };
}

// ------------------------------------------------------------------ retarget (after make-photo motion-lab/retarget.js)
const MAP = { pelvis: 'root', spine_01: 'spine05', spine_02: 'spine03', spine_03: 'spine01', neck_01: 'neck01', head: 'head',
  clavicle_l: 'clavicleL', upperarm_l: 'upperarm01L', lowerarm_l: 'lowerarm01L', hand_l: 'wristL',
  clavicle_r: 'clavicleR', upperarm_r: 'upperarm01R', lowerarm_r: 'lowerarm01R', hand_r: 'wristR',
  thigh_l: 'upperleg01L', calf_l: 'lowerleg01L', foot_l: 'footL', ball_l: 'toe1-1L',
  thigh_r: 'upperleg01R', calf_r: 'lowerleg01R', foot_r: 'footR', ball_r: 'toe1-1R' };
const CHILD = { pelvis: 'spine_01', spine_01: 'spine_02', spine_02: 'spine_03', spine_03: 'neck_01', neck_01: 'head',
  clavicle_l: 'upperarm_l', upperarm_l: 'lowerarm_l', lowerarm_l: 'hand_l', hand_l: 'middle_01_l',
  clavicle_r: 'upperarm_r', upperarm_r: 'lowerarm_r', lowerarm_r: 'hand_r', hand_r: 'middle_01_r',
  thigh_l: 'calf_l', calf_l: 'foot_l', foot_l: 'ball_l', thigh_r: 'calf_r', calf_r: 'foot_r', foot_r: 'ball_r' };
const MAPX = { ...MAP, middle_01_l: 'finger3-1L', middle_01_r: 'finger3-1R' };
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
function bonesByName(root) { const m = {}; root.traverse(o => { m[o.name] = o; }); return m; }
function makeRetarget(src, dst) {
  const S = bonesByName(src), D = bonesByName(dst);
  src.updateMatrixWorld(true); dst.updateMatrixWorld(true);
  const pairs = [];
  const wp = b => b.getWorldPosition(new THREE.Vector3());
  for (const [s, d] of Object.entries(MAP)) {
    if (!S[s] || !D[d]) throw new Error('missing bone ' + s + '>' + d);
    const sr = S[s].getWorldQuaternion(new THREE.Quaternion()), dr = D[d].getWorldQuaternion(new THREE.Quaternion());
    const c = CHILD[s];
    if (c && S[c] && D[MAPX[c]]) {
      const sd = wp(S[c]).sub(wp(S[s])).normalize(), td = wp(D[MAPX[c]]).sub(wp(D[d])).normalize();
      if (sd.lengthSq() > .5 && td.lengthSq() > .5) dr.premultiply(new THREE.Quaternion().setFromUnitVectors(td, sd));
    }
    let depth = 0; for (let p = D[d]; p; p = p.parent) depth++;
    pairs.push({ s: S[s], d: D[d], srInv: sr.clone().invert(), dr, depth, name: d });
  }
  pairs.sort((a, b) => a.depth - b.depth);
  const hipS = S.pelvis.getWorldPosition(new THREE.Vector3()), hipD = D.root.getWorldPosition(new THREE.Vector3()), ratio = hipD.y / hipS.y;
  return {
    pairs, S, D, ratio, hipD,
    apply() {
      src.updateMatrixWorld(true); dst.updateMatrixWorld(true);
      const inv = new THREE.Quaternion();
      for (const p of pairs) {
        p.s.getWorldQuaternion(q1); q1.multiply(p.srInv); q2.copy(q1).multiply(p.dr);
        p.d.parent.getWorldQuaternion(inv).invert();
        p.d.quaternion.copy(inv.multiply(q2)); p.d.updateMatrixWorld(true);
      }
      S.pelvis.getWorldPosition(v1); v1.sub(hipS).multiplyScalar(ratio);
      v2.copy(hipD).add(v1); D.root.position.copy(v2); D.root.updateMatrixWorld(true);
    }
  };
}

// ------------------------------------------------------------------ bake clips
const FPS = 24;
const src = buildSource(), dst = buildTarget(rigs.adult_m);
const RT = makeRetarget(src.top, dst);
const bakeBones = RT.pairs.map(p => p.name);
manifest.bakeBones = bakeBones; manifest.fps = FPS; manifest.hipY = RT.hipD.y;
const rest = new Map(); for (const [k, o] of src.map) rest.set(k, { p: o.position.clone(), q: o.quaternion.clone() });

function sampler(ch) {
  const s = ch.getSampler(), inp = s.getInput(), out = s.getOutput(), n = inp.getCount(), size = out.getElementSize();
  const t = new Float32Array(n), val = new Float32Array(n * size), e = [];
  for (let i = 0; i < n; i++) { t[i] = inp.getScalar(i); out.getElement(i, e); val.set(e, i * size); }
  const step = s.getInterpolation() === 'STEP';
  return (time, target) => {
    let i = 0; while (i < n - 2 && t[i + 1] < time) i++;
    if (n === 1) { return size === 4 ? target.fromArray(val, 0) : target.fromArray(val, 0); }
    const a = Math.min(1, Math.max(0, (time - t[i]) / (t[i + 1] - t[i] || 1)));
    if (size === 4) { q1.fromArray(val, i * 4); q2.fromArray(val, (i + 1) * 4); return target.copy(q1).slerp(q2, step ? 0 : a).normalize(); }
    v1.fromArray(val, i * 3); v2.fromArray(val, (i + 1) * 3); return target.copy(v1).lerp(v2, step ? 0 : a);
  };
}

const clipDir = path.join(ROOT, 'assets/clips');
for (const f of fs.readdirSync(clipDir).filter(f => f.endsWith('.glb')).sort()) {
  const doc = await io.read(path.join(clipDir, f));
  const anim = doc.getRoot().listAnimations()[0];
  let dur = 0; const chans = [];
  for (const ch of anim.listChannels()) {
    const node = ch.getTargetNode().getName(), pth = ch.getTargetPath();
    if (pth === 'scale' || !src.map.has(node)) continue;
    if (pth === 'translation' && node !== 'pelvis') continue;
    const inp = ch.getSampler().getInput(); dur = Math.max(dur, inp.getScalar(inp.getCount() - 1));
    chans.push({ o: src.map.get(node), pth, fn: sampler(ch) });
  }
  const nF = Math.max(2, Math.round(dur * FPS) + 1);
  const quats = new Int16Array(nF * bakeBones.length * 4), rootPos = new Float32Array(nF * 3);
  const feet = [];
  for (let fi = 0; fi < nF; fi++) {
    const time = Math.min(dur, fi / FPS);
    for (const [k, o] of src.map) { const r = rest.get(k); o.position.copy(r.p); o.quaternion.copy(r.q); }
    for (const c of chans) c.fn(time, c.pth === 'rotation' ? c.o.quaternion : c.o.position);
    RT.apply();
    RT.pairs.forEach((p, bi) => { const q = p.d.quaternion; quats.set([q.x * 32767, q.y * 32767, q.z * 32767, q.w * 32767], (fi * bakeBones.length + bi) * 4); });
    rootPos.set([RT.D.root.position.x, RT.D.root.position.y, RT.D.root.position.z], fi * 3);
    feet.push([RT.D.footL.getWorldPosition(new THREE.Vector3()), RT.D.footR.getWorldPosition(new THREE.Vector3())]);
  }
  // ground speed of an in-place clip: planted foot slides back under the hips at walking speed
  let floor = 1e9; for (const p of feet) for (const v of p) floor = Math.min(floor, v.y);
  const vs = [];
  for (let i = 1; i < nF; i++) for (let k = 0; k < 2; k++) {
    if (feet[i][k].y > floor + .03 || feet[i - 1][k].y > floor + .03) continue;
    vs.push(-(feet[i][k].z - feet[i - 1][k].z) * FPS);
  }
  vs.sort((a, b) => a - b);
  const speed = vs.length ? vs[vs.length >> 1] : 0;
  // remove any forward drift of the hips so clips stay in place
  const dz = rootPos[(nF - 1) * 3 + 2] - rootPos[2], dx = rootPos[(nF - 1) * 3] - rootPos[0];
  const drift = Math.hypot(dx, dz);
  manifest.clips[f.replace('.glb', '')] = { n: nF, dur: +dur.toFixed(4), q: put(quats), p: put(rootPos), speed: +speed.toFixed(3), floor: +floor.toFixed(3), drift: +drift.toFixed(3) };
  console.log(f.padEnd(22), nF, 'frames', dur.toFixed(2) + 's', 'speed', speed.toFixed(2), 'drift', drift.toFixed(2), 'footfloor', floor.toFixed(3));
}

// ------------------------------------------------------------------ elevation
const png = PNG.sync.read(fs.readFileSync(path.join(ROOT, 'assets/height.png')));
const hq = new Uint16Array(png.width * png.height);
for (let i = 0; i < hq.length; i++) hq[i] = (png.data[i * 4] << 8) | png.data[i * 4 + 1];
manifest.height = { w: png.width, h: png.height, data: put(hq), scale: 1100 / 65535, bias: -200 };

fs.mkdirSync(path.join(ROOT, 'gen'), { recursive: true });
const blob = Buffer.concat(chunks);
fs.writeFileSync(path.join(ROOT, 'gen/pak.bin'), blob);
fs.writeFileSync(path.join(ROOT, 'gen/pak.json'), JSON.stringify(manifest));
console.log('pak', (blob.length / 1e6).toFixed(2), 'MB');
