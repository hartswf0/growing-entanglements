// One puck, one contextual verb, one card. Everything else is the world.
import * as THREE from 'three';
import { H } from './terrain.js';
import { PLACES } from './world.js';
import { F, ROLE_NAME, reading, octant, bdiFor, glossFor, actKey, fluxCss, season, dateLabel, DAY_SECONDS } from './model.js';
import { EMB, counts, buildIndex, onMark } from './codex.js';

const $ = id => document.getElementById(id);
let G = null, Model = null, IDX = null, actx = null, shakeT = 0, labels = [], toasts = [], codexSel = [0, 0], codexDirty = true, hudT = 0;
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const pretty = s => s.replace(/_/g, ' ');

function init(g, model) {
  G = g; Model = model; Model.setHud(Hud);
  IDX = buildIndex(JSON.parse($('o1').textContent));
  $('introP').innerHTML = 'HMS <i>Resolution</i> and <i>Discovery</i> stand in to Kealakekua Bay on the Kona coast of Hawaiʻi, at the height of the Makahiki, the season of the god Lono. The ground is the measured terrain of the bay; every person on it chooses what to do from two accounts of the world at once.<br><br><b>W A S D</b> sail, row, walk · <b>Shift</b> run · <b>E</b> lower the boat / land / embark · <b>Q</b> the one thing to do here · <b>Tab</b> flip the lens between practical and symbolic · <b>T</b> let time run · <b>M</b> chart · <b>C</b> the model, embodied · drag to look, wheel to zoom.';
  const L = (name, x, z, y, big) => { const el = document.createElement('span'); el.textContent = name; if (big) el.className = 'big'; $('labels').appendChild(el); labels.push({ el, x, z, y, big }); };
  for (const s of G.world.sites) L(s.name, s.x, s.z, 30, true);
  L('Hikiau heiau', PLACES.heiau.x, PLACES.heiau.z, 22); L('the observatory', PLACES.camp.x, PLACES.camp.z, 12);
  L('Pali Kapu o Keōua', -150, -620, 190); L('the field system', PLACES.upland.x, PLACES.upland.z, H(PLACES.upland.x, PLACES.upland.z) + 30);
  labels.push({ el: (() => { const e = document.createElement('span'); e.textContent = 'Resolution'; $('labels').appendChild(e); return e; })(), ship: 1, y: 40 });
  labels.push({ el: (() => { const e = document.createElement('span'); e.textContent = 'Discovery'; $('labels').appendChild(e); return e; })(), ship: 2, y: 36 });
  onMark(() => { codexDirty = true; });
  lensChanged();
}
function resize(w, h) { const c = $('fx'); c.width = w; c.height = h; }

// ---------------------------------------------------------------- words
function toast(p, s, color) {
  if (toasts.some(q => q.p === p)) return;
  const el = document.createElement('div'); el.className = 'toast'; $('toasts').appendChild(el);
  const t = { el, p, s: s || p, color, life: 6.5 + Math.max(p.length, (s || p).length) * 0.045 };
  toasts.push(t); paintToast(t); requestAnimationFrame(() => el.classList.add('on'));
  while (toasts.length > 2) { const o = toasts.shift(); o.el.remove(); }
}
function paintToast(t) { t.el.textContent = F.lens ? t.s : t.p; t.el.style.color = t.color || (F.lens ? '#ffd0dc' : '#c8f1f4'); }
function lensChanged() {
  document.body.classList.toggle('sym', !!F.lens);
  $('lens1').textContent = F.lens ? 'Symbolic order' : 'Practical reason';
  toasts.forEach(paintToast); codexDirty = true;
}
function sound(kind, freq) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)(); const t = actx.currentTime, g = actx.createGain(); g.connect(actx.destination);
    if (kind === 'bell') { const o = actx.createOscillator(); o.type = 'sine'; o.frequency.value = freq || 440; g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.6); o.connect(g); o.start(t); o.stop(t + 1.7); }
    else { const n = actx.createBufferSource(), len = kind === 'shot' ? 0.35 : 0.12, b = actx.createBuffer(1, actx.sampleRate * len, actx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, kind === 'shot' ? 2 : 4); n.buffer = b; const f = actx.createBiquadFilter(); f.type = kind === 'clank' ? 'highpass' : 'lowpass'; f.frequency.value = kind === 'clank' ? 2500 : kind === 'shot' ? 1400 : 300; g.gain.value = kind === 'shot' ? 0.4 : 0.2; n.connect(f); f.connect(g); n.start(t); }
  } catch (e) { /* silent */ }
}
function shake(a) { shakeT = Math.max(shakeT, a); }
function pointer(x, y) { F.ptr = { x, y, t: 2.5 }; }

function epilogue(o) {
  const el = $('epilogue'); el.hidden = false;
  el.querySelector('.ep-date').textContent = o.date; el.querySelector('.ep-p').textContent = o.p; el.querySelector('.ep-s').textContent = o.s;
  el.querySelector('.ep-n').innerHTML = esc(o.n) + '<br><br><span class="aft"></span>'; el._after = o.after; paintAfter();
}
function paintAfter() { const el = $('epilogue'); if (el._after) el.querySelector('.aft').textContent = el._after[F.lens]; }

// ---------------------------------------------------------------- the codex: o1.json, entity → sub-entity → morphism → action, each tied to its embodiment
function toggleCodex(force) { const el = $('codex'); const on = force === undefined ? el.hidden : force; el.hidden = !on; if (on) { codexDirty = true; renderCodex(); } }
function nodeLit(n) { let c = 0; for (const m of n.morphs) for (const a of m.acts) if (counts[a.key]) c++; for (const s of n.subs) c += nodeLit(s); return c; }
function nodeActs(n) { let c = 0; for (const m of n.morphs) c += m.acts.length; for (const s of n.subs) c += nodeActs(s); return c; }
function flatSubs(n, out = [], d = 0) { for (const s of n.subs) { out.push({ n: s, d }); flatSubs(s, out, d + 1); } return out; }
function renderCodex() {
  const el = $('codex'); if (el.hidden || !codexDirty) return; codexDirty = false;
  const top = IDX.tops[codexSel[0]], subs = flatSubs(top), cur = subs[codexSel[1]] ? subs[codexSel[1]].n : top;
  let lit = 0; for (const t of IDX.tops) lit += nodeLit(t);
  const colE = IDX.tops.map((t, i) => `<div class="it${i === codexSel[0] ? ' sel' : ''}" data-e="${i}"><span>${esc(pretty(t.name))}</span><small>${nodeLit(t)}/${nodeActs(t)}</small></div>`).join('');
  const colS = subs.map((s, i) => `<div class="it${i === codexSel[1] ? ' sel' : ''}" data-s="${i}" style="padding-left:${6 + s.d * 12}px"><span>${esc(pretty(s.n.name))}</span><small>${nodeLit(s.n)}/${nodeActs(s.n)}</small></div>`).join('');
  const colA = `<div class="m"><em>${esc(cur.desc)}</em></div>` + cur.morphs.map(m => `<div class="m"><b>${esc(pretty(m.name))}</b>` + m.acts.map(a => { const e = EMB[a.key], c = counts[a.key] || 0; return `<div class="a${c ? ' lit' : ''}"><em>${esc(a.verb)}</em> ${esc(a.text)}<span class="e">⟶ ${esc(e[0])}: ${esc(e[1])}${c ? `<i>${c}×</i>` : ''}</span></div>`; }).join('') + '</div>').join('') || '<div class="m">Choose a sub-entity.</div>';
  el.innerHTML = `<button class="x" aria-label="Close">×</button><div><h3>The model, embodied</h3><div class="sub">${IDX.nEnt} entities and ${IDX.nAct} actions from the information architecture, each tied to the person, animation, incident or mechanism that carries it here. ${lit} of ${IDX.nAct} have been enacted in this run so far.</div></div>
    <div class="cols"><div class="col"><h4>Entities</h4>${colE}</div><div class="col"><h4>Sub-entities</h4>${colS}</div><div class="col"><h4>Morphisms → actions → embodiment</h4>${colA}</div></div>
    <div class="foot">Measured: the terrain (USGS 3DEP, 10 m). Staged from the journals: the dated incidents. Sampled: what every person does between them. The sea floor is not measured.</div>`;
  el.querySelector('.x').onclick = () => toggleCodex(false);
  el.querySelectorAll('[data-e]').forEach(n => n.onclick = () => { codexSel = [+n.dataset.e, 0]; codexDirty = true; renderCodex(); });
  el.querySelectorAll('[data-s]').forEach(n => n.onclick = () => { codexSel[1] = +n.dataset.s; codexDirty = true; renderCodex(); });
}

// ---------------------------------------------------------------- per frame
const _v = new THREE.Vector3();
function drawPuck(site) {
  const cv = $('puckCv'), c = cv.getContext('2d'), W = 112; c.clearRect(0, 0, W, W);
  const S = site ? site.S : 0.3, C = site ? site.C : 0.4, O = site ? site.O : 0.6, n = 9, pts = [];
  for (let i = 0; i < n; i++) { // grid when ordered, scatter when not
    const gx = 28 + (i % 3) * 28, gy = 28 + ((i / 3) | 0) * 28, a = i * 2.4 + G.time * 0.15, r = 14 + ((i * 37) % 30);
    const rx = 56 + Math.cos(a) * r, ry = 56 + Math.sin(a) * r, k = Math.max(0, Math.min(1, (O - 0.25) / 0.5));
    pts.push([rx + (gx - rx) * k, ry + (gy - ry) * k]);
  }
  c.lineWidth = 1.2;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (((i * 7 + j * 13) % 10) / 10 < C * 0.9 - 0.1) { c.strokeStyle = fluxCss(S, 0.5); c.beginPath(); c.moveTo(pts[i][0], pts[i][1]); c.lineTo(pts[j][0], pts[j][1]); c.stroke(); }
  for (let i = 0; i < n; i++) { const s = Math.max(0, Math.min(1, S + ((i * 53) % 10 - 5) * 0.03)), r = 7; c.fillStyle = fluxCss(s, 0.95); c.beginPath(); if (c.roundRect) c.roundRect(pts[i][0] - r, pts[i][1] - r, r * 2, r * 2, r * Math.max(0, Math.min(1, s * 1.15 - 0.05))); else c.rect(pts[i][0] - r, pts[i][1] - r, r * 2, r * 2); c.fill(); }
}
const pct = v => Math.round(v * 100);
function frame(dt) {
  if (F.ptr && (F.ptr.t -= dt) <= 0) F.ptr = null;
  for (let i = toasts.length - 1; i >= 0; i--) { const t = toasts[i]; t.life -= dt; if (t.life <= 0) { t.el.classList.remove('on'); const e = t.el; setTimeout(() => e.remove(), 600); toasts.splice(i, 1); } }
  // labels on the chart
  const w = window.innerWidth, h = window.innerHeight, far = G.camDist > 260;
  for (const l of labels) {
    let x = l.x, z = l.z; if (l.ship === 1) { x = G.shipS.x; z = G.shipS.z; } else if (l.ship === 2) { x = G.ship2S.x; z = G.ship2S.z; }
    _v.set(x, l.y, z).project(G.camera); const on = far && _v.z < 1 && Math.abs(_v.x) < 1.05 && Math.abs(_v.y) < 1.05 && (l.big || G.camDist < 4200);
    l.el.style.opacity = on ? 1 : 0; if (on) { l.el.style.left = (_v.x * 0.5 + 0.5) * w + 'px'; l.el.style.top = (-_v.y * 0.5 + 0.5) * h + 'px'; }
  }
  const fx = $('fx').getContext('2d'); fx.clearRect(0, 0, w, h);
  if (shakeT > 0) { shakeT -= dt; fx.fillStyle = `rgba(160,20,20,${Math.min(0.35, shakeT)})`; fx.fillRect(0, 0, w, h); }
  if (F.focus && F.focus._sx !== undefined && !F.fallen) { fx.strokeStyle = fluxCss(F.focus.s, 0.9); fx.lineWidth = 1.5; fx.beginPath(); fx.arc(F.focus._sx, F.focus._sy, 20, 0, 6.283); fx.stroke(); }
  hudT -= dt; if (hudT > 0) return; hudT = 0.12;
  const site = F.near, L = season(F.day), st = F.stores;
  $('date').textContent = dateLabel() + (G.fast ? ' »' : '');
  $('place').textContent = (L > 0.6 ? 'Makahiki · ' : L > 0.2 ? 'Makahiki closing · ' : 'season of Kū · ') + Model.PHASES[F.phase];
  $('stores').textContent = (F.lens ? 'offerings ' : 'provisions ') + Math.round(st.provisions) + ' · iron ' + Math.round(st.iron) + ' · wood ' + Math.round(st.wood) + (G.mode === 'foot' && F.cookHp < 100 ? ' · Cook ' + Math.max(0, Math.round(F.cookHp)) : '');
  drawPuck(site && site.contact ? site : null);
  $('lens2').textContent = site && site.contact
    ? (F.lens ? `${site.name}: Lono? ${pct(site.mana)}% · out of season ${pct(site.dissonance)}%` : `${site.name}: goods ${pct(site.goods)}% · tension ${pct(site.tension)}%`)
    : (F.lens ? 'the same acts, read as rite' : 'the same acts, read as interest');
  // the contextual verb, and the way between ship, boat and shore
  const a = $('act'), b = $('board');
  if (F.ctx && !F.fallen) { a.hidden = false; a.innerHTML = '<kbd>Q</kbd>' + esc(F.ctx.label[F.lens]); } else a.hidden = true;
  let bt = '';
  if (!F.fallen) {
    if (G.mode === 'ship') bt = G.shipS.anchored ? 'Lower the pinnace' : Math.abs(G.shipS.v) < 1.2 ? 'Anchor and lower the pinnace' : '';
    else if (G.mode === 'boat') bt = Math.hypot(G.boatS.x - G.shipS.x, G.boatS.z - G.shipS.z) < 30 ? 'Go aboard the Resolution' : (G.boatS.beached || H(G.boatS.x, G.boatS.z) > -1.6) ? 'Land' : '';
    else if (Math.hypot(G.foot.x - G.boatS.x, G.foot.z - G.boatS.z) < 16) bt = F.hostage ? 'Embark with the king' : 'Embark';
  }
  b.hidden = !bt; if (bt) b.innerHTML = '<kbd>E</kbd>' + bt;
  // the focus card: one person, read through the lens
  const fc = $('focus'), ag = F.focus;
  if (ag && !F.fallen && $('codex').hidden) {
    const gl = glossFor(ag), rd = reading(ag), bd = bdiFor(ag), e = EMB[actKey(ag)];
    const bar = (l, r, v) => `<div class="bar"><span>${l}</span><i><u style="left:${pct(v)}%;background:${fluxCss(l === 'practical' ? v : ag.s, 1)}"></u></i><span>${r}</span></div>`;
    const share = F.lens ? ag.shareS : 1 - ag.shareS;
    fc.innerHTML = `<b>${esc(ag.name || ROLE_NAME[ag.role])}</b> <span style="opacity:.7">${ag.name ? '· ' + ROLE_NAME[ag.role] : ''}${ag.alive ? '' : ' · dead'}</span>
      <div class="g" style="color:${F.lens ? '#ffc4d2' : '#bfeef3'}">${esc(gl[F.lens])}</div>
      ${bar('practical', 'symbolic', ag.s)}${bar('individual', 'collective', ag.c)}${bar('entropic', 'ordered', ag.o)}
      <span class="tag">p ${pct(ag.pAct)}%</span><span class="tag">${F.lens ? 'symbolic' : 'practical'} account explains ${pct(share)}%</span><span class="tag">${rd[0]} · ${rd[1]}</span>${e ? `<span class="tag">${esc(e[0])}</span>` : ''}
      ${bd ? `<div class="bdi"><b>${octant(ag)}</b> believes: ${esc(bd[0])} Wants: ${esc(bd[1])} Intends: ${esc(bd[2])}</div>` : ''}`;
    fc.classList.add('on');
  } else fc.classList.remove('on');
  renderCodex(); paintAfter();
}

export const Hud = { init, resize, toast, sound, shake, pointer, epilogue, lensChanged, toggleCodex, frame };
