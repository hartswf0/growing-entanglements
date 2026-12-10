// NOSTOS · an open-world Odyssey on the Cook engine.
// A mission layer only: the sea, the ship, the people and their behaviour come from the
// engine (window.cookModel). Episodes follow Homer's books; all wording here is original.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const css = `
  #lensPuck,#lensTint,#cookAct,#btnCodex,#codex,#mind,#cookEpilogue{display:none!important}
  .ody{position:absolute;z-index:15;color:#f3ead8;font:13px/1.35 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;pointer-events:none}
  #odyObj{left:12px;top:50px;max-width:min(340px,calc(100vw - 170px));background:rgba(12,18,26,.82);border-left:3px solid #d9a441;border-radius:0 10px 10px 0;padding:8px 12px 9px}
  #odyObj b{display:block;font:600 11px/1.2 Georgia,serif;letter-spacing:.14em;text-transform:uppercase;color:#d9a441;margin-bottom:3px}
  #odyObj i{display:block;font-style:normal;font-size:11px;opacity:.7;margin-top:3px}
  #odySub{left:50%;bottom:64px;transform:translateX(-50%);width:max-content;max-width:min(680px,calc(100vw - 28px));text-align:center;font:15px/1.4 Georgia,"Times New Roman",serif;text-shadow:0 1px 3px #000,0 0 12px rgba(0,0,0,.8);opacity:0;transition:opacity .35s}
  #odySub.on{opacity:1}#odySub em{color:#e8c36a;font-style:normal}
  #odyMapWrap{right:12px;top:50px;width:132px;height:132px;border-radius:50%;overflow:hidden;border:2px solid rgba(217,164,65,.75);box-shadow:0 4px 14px rgba(0,0,0,.5);background:#0d2233}
  #odyMap{width:132px;height:132px;display:block}
  #odyWrath{right:12px;top:188px;width:132px;text-align:center;font-size:11px;letter-spacing:.06em}
  #odyWrath span{font-size:15px;letter-spacing:2px;color:#6fd3e0}#odyWrath span.off{opacity:.22}
  #odyMeter{left:50%;top:50px;transform:translateX(-50%);width:min(300px,46vw);text-align:center;font-size:11px;letter-spacing:.08em;display:none}
  #odyMeter div{height:9px;border-radius:5px;background:rgba(10,16,24,.8);border:1px solid rgba(255,255,255,.35);overflow:hidden;margin-bottom:3px}
  #odyMeter div u{display:block;height:100%;width:0;background:linear-gradient(90deg,#8e6bd8,#f08ab4)}
  #odyAct{left:50%;bottom:104px;transform:translateX(-50%);pointer-events:auto;cursor:pointer;display:none;padding:9px 18px;border-radius:22px;border:1.2px solid #d9a441;background:rgba(12,18,26,.88);font:italic 14px Georgia,serif;color:#f3ead8}
  #odyCard{inset:0;display:none;align-items:center;justify-content:center;background:rgba(6,10,16,.55);pointer-events:auto;z-index:30}
  #odyCard.on{display:flex}
  #odyCard div{max-width:520px;margin:18px;padding:22px 26px;border-radius:14px;background:rgba(12,18,26,.94);border:1px solid rgba(217,164,65,.6);text-align:center}
  #odyCard h1{margin:0 0 4px;font:600 30px/1.1 Georgia,serif;letter-spacing:.2em;color:#e8c36a}
  #odyCard h2{margin:0 0 12px;font:italic 15px Georgia,serif;opacity:.85}
  #odyCard p{margin:0 0 14px;font-size:13.5px;line-height:1.5}
  #odyCard button{pointer-events:auto;cursor:pointer;padding:9px 22px;border-radius:20px;border:1px solid #d9a441;background:rgba(217,164,65,.16);color:#f3ead8;font:600 13px -apple-system,sans-serif}
  #odyFx{position:absolute;inset:0;z-index:12;pointer-events:none}
  @media (max-width:860px){#odyObj{top:46px;font-size:12px;max-width:calc(100vw - 132px)}#odyMapWrap{width:104px;height:104px;top:46px;right:8px}#odyMap{width:104px;height:104px}#odyWrath{top:154px;right:8px;width:104px}#odySub{bottom:168px;font-size:13.5px}#odyAct{bottom:206px}#odyMeter{top:158px}}`;

  let M, F, G = null, wrap, fx, fxc, map, mapc, mapImg = null, mapT = 0, last = 0, subT = 0;
  const key = {};
  const say = (who, text, secs) => { const e = $('odySub'); e.innerHTML = (who ? '<em>' + who + ':</em> ' : '') + text; e.classList.add('on'); subT = secs || Math.max(3.5, text.length * 0.06); };
  const obj = (title, text, hint) => { $('odyObj').innerHTML = '<b>' + title + '</b>' + text + (hint ? '<i>' + hint + '</i>' : ''); };
  const act = (label, fn) => { const e = $('odyAct'); if (!label) { e.style.display = 'none'; G.act = null; return; } if (G.actLabel !== label) { e.textContent = label + (wrap.clientWidth > 860 ? ' · Q' : ''); G.actLabel = label; } e.style.display = 'block'; G.act = fn; };
  const meter = (label, v) => { const e = $('odyMeter'); if (label == null) { e.style.display = 'none'; return; } e.style.display = 'block'; e.firstChild.firstChild.style.width = Math.round(Math.max(0, Math.min(1, v)) * 100) + '%'; e.lastChild.textContent = label; };
  const card = (h1, h2, p, btn, fn) => { const e = $('odyCard'); e.innerHTML = '<div><h1>' + h1 + '</h1><h2>' + h2 + '</h2><p>' + p + '</p><button type="button">' + btn + '</button></div>'; e.classList.add('on'); e.querySelector('button').onclick = () => { e.classList.remove('on'); try { M.sound.unlock(); } catch (_e) {} if (fn) fn(); }; };
  const me = () => M.shore.active ? M.shore : M.player;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const ashoreAt = (s) => M.shore.active && dist(M.shore, s) < 420;
  const wrath = (n) => { G.wrath = Math.max(0, Math.min(5, G.wrath + n)); G.wrathT = 70; };

  // ---------------------------------------------------------------- the world: four landfalls found on the engine's own sea
  function findLandfalls() {
    const c = [];
    for (let a = 0; a < 32; a++) {
      const an = a / 32 * Math.PI * 2;
      for (let r = 700; r <= 6400; r += 90) { const x = Math.cos(an) * r, y = Math.sin(an) * r; if (M.height(x, y) > 0.012) { c.push({ x, y, r }); break; } }
    }
    c.sort((p, q) => p.r - q.r);
    const pick = [];
    for (const p of c) { if (pick.every(q => dist(p, q) > 1300)) pick.push(p); if (pick.length === 4) break; }
    for (const p of c) { if (pick.length >= 4) break; if (pick.every(q => dist(p, q) > 600)) pick.push(p); }
    return pick;
  }
  function setup() {
    const lf = findLandfalls(), names = ['Isle of the Cyclopes', 'Aeaea', 'The Sirens’ Rock', 'Ithaca'];
    G = { step: 0, m: 0, t: 0, wrath: 0, wrathT: 0, sites: [], act: null, actLabel: '', heard: 0, allure: 0, kills0: 0, landed: false };
    for (let i = 0; i < 4; i++) { const p = lf[i] || lf[lf.length - 1]; const s = p && F0().addSite(p.x, p.y, names[i], i === 3); G.sites.push(s || null); }
    G.ok = G.sites.every(Boolean);
  }
  const F0 = () => M.field;

  // people of a place under the mission's direction rather than their own
  function direct(site, fn) { for (let i = 0; i < site.agents.length; i++) { const a = site.agents[i]; if (!a.alive) continue; a.hold = 2; a.busy = 2; fn(a, i); } }
  function hideAll(site, keep) { direct(site, (a) => { if (!keep || !keep(a)) a.hidden = true; }); }
  function stand(a, x, y, clip, face) { a.hidden = false; a.x += (x - a.x) * 0.2; a.y += (y - a.y) * 0.2; a.tx = a.x; a.ty = a.y; a.hx = a.x; a.hy = a.y; a.act = 0; a.moving = 0; if (face != null) a.face = face; a.fig = Object.assign(a.fig || {}, { clip }); }

  // ---------------------------------------------------------------- missions
  const MISSIONS = [
    { // Book IX
      title: 'Nobody’s Escape', book: 'Book IX', site: 0,
      brief: 'The Cyclops has eaten six of your men and rolled a stone across the door. You have put out his eye. Now get the rest out past him.',
      start(s) { const g = s.agents.find(a => a.role === 3) || s.agents[0]; G.giant = g; g.scale = 3.1; g.fig = { body: 'elder', outfit: 'malo', wear: [], hold: 'club', clip: 'walk-cautious' }; g.x = s.hx; g.y = s.hy; G.heardAt = null; G.step = 0; G.heard = 0; },
      tick(s, dt) {
        const g = G.giant, p = M.shore, cave = { x: s.hx, y: s.hy };
        hideAll(s, a => a === g);
        if (!M.shore.active) { if (G.step === 2) return done('“Nobody” sails away. You shout your real name back across the water. Poseidon hears it.', 2); obj(this.book + ' · ' + this.title, 'Land on the island.', 'E to go ashore'); meter(null); return; }
        const spd = Math.hypot(p.vx, p.vy), d = dist(g, p);
        if (G.step === 0) { obj(this.book + ' · ' + this.title, 'Reach the cave where your men are shut in.', 'Walk. He cannot see, but he hears running.'); G.mark = cave; if (dist(p, cave) < 26) act('Untie the men from under the rams', () => { G.step = 2; say('Odysseus', 'Quietly. Hold to the wool and move when the flock moves.'); M.sound.bell(520); }); else act(null); }
        else { obj(this.book + ' · ' + this.title, 'Get back to the boat without being heard.', 'Shift runs, and running is loud.'); G.mark = { x: M.shore.skiffX || s.x, y: M.shore.skiffY || s.y }; act(null); }
        // the blind giant: hunts what he hears, otherwise gropes about the cave mouth
        const loud = spd > 30 ? 1 : (spd > 6 && d < 48 ? 0.45 : 0);
        if (loud > 0) G.heardAt = { x: p.x, y: p.y };
        G.heard = Math.max(0, Math.min(1, G.heard + (loud > 0 ? loud * 0.55 : -0.22) * dt + (d < 26 ? 0.5 * dt : 0)));
        let tx, ty, v = 9;
        if (G.heardAt && G.heard > 0.25) { tx = G.heardAt.x; ty = G.heardAt.y; v = 15 + 14 * G.heard; }
        else { const a = G.t * 0.35; tx = cave.x + Math.cos(a) * 34 + (s.x - cave.x) * 0.3; ty = cave.y + Math.sin(a * 1.3) * 34 + (s.y - cave.y) * 0.3; }
        const gd = Math.hypot(tx - g.x, ty - g.y);
        if (gd > 3) { g.x += (tx - g.x) / gd * v * dt; g.y += (ty - g.y) / gd * v * dt; g.face = Math.atan2(ty - g.y, tx - g.x); g.moving = 1; g.fig.clip = v > 14 ? 'walk' : 'walk-cautious'; } else { g.moving = 0; g.fig.clip = 'confused'; }
        g.hidden = false; g.tx = g.x; g.ty = g.y; g.hx = g.x; g.hy = g.y; g.act = 0; g.stride += dt * 4;
        meter('HE HEARS YOU', G.heard);
        if (G.heard > 0.6 && Math.random() < dt * 0.5) say('Polyphemus', ['Who is there? Who is creeping out?', 'Nobody! Nobody is hurting me!', 'I hear feet that are not sheep’s feet.'][(Math.random() * 3) | 0]);
        if (d < 15 || G.heard >= 1) { say('Polyphemus', 'Got you.'); M.sound.crowd('shout', 0.5); p.x = cave.x + 8; p.y = cave.y + 8; p.vx = p.vy = 0; G.heard = 0.2; G.heardAt = null; g.x = cave.x + (s.x - cave.x) * 0.6; g.y = cave.y + (s.y - cave.y) * 0.6; G.step = Math.min(G.step, 2) && 2; }
      }
    },
    { // Book X
      title: 'Swine & Dine', book: 'Book X', site: 1,
      brief: 'Half the crew went up to the house in the trees and did not come back. Eurylochus says the lady there keeps pigs that used to be sailors.',
      start(s) { G.step = 0; G.circe = s.agents.find(a => a.role === 0) || s.agents.find(a => a.role === 2) || s.agents[0]; G.circe.fig = { body: 'adult_f', outfit: 'pauRed', wear: [], hold: 'gourd', clip: 'idle-foldarms' }; G.circe.scale = 0.95; const ia = Math.atan2(s.hy - s.y, s.hx - s.x) + 1.1; G.moly = { x: s.x + Math.cos(ia) * 120, y: s.y + Math.sin(ia) * 120 }; },
      tick(s, dt) {
        const c = G.circe, p = M.shore; let n = 0;
        direct(s, (a) => { if (a === c) return stand(a, s.kx, s.ky, G.step >= 2 ? 'greeting' : 'idle-foldarms', Math.atan2(p.y - a.y, p.x - a.x));
          if (a.role === 4 && n < 7) { n++; a.hidden = false; a.fig = G.step >= 2 ? { body: 'adult_m', outfit: 'malo', clip: n % 2 ? 'victory' : 'clapping' } : { body: 'adult_m', outfit: 'malo', clip: 'crouch-walk', rate: 0.7 }; if (G.step < 2) { const an = G.t * 0.25 + n * 0.9; a.tx = s.kx + Math.cos(an) * (16 + n * 3); a.ty = s.ky + Math.sin(an) * (14 + n * 2); a.act = 0; a.hx = a.tx; a.hy = a.ty; } else { a.tx = a.x; a.ty = a.y; } }
          else a.hidden = true; });
        meter(null);
        if (!M.shore.active) { if (G.step === 2) return done('A year of feasting later, she tells you the way home runs through the house of the dead, and past the Sirens.', 0); obj(this.book + ' · ' + this.title, 'Land on Aeaea.', 'E to go ashore'); return; }
        if (G.step === 0) { obj(this.book + ' · ' + this.title, 'Find the moly before you go near her table.', 'Hermes said: a black root, a white flower.'); G.mark = G.moly; if (dist(p, G.moly) < 22) act('Pull up the moly', () => { G.step = 1; say('Odysseus', 'Hard for a man to dig. Not for a god to give.'); M.sound.bell(660); }); else act(null); if (dist(p, c) < 40 && subT <= 0) say('Eurylochus', 'Oink. (Odysseus, she put something in the wine!)'); }
        else if (G.step === 1) { obj(this.book + ' · ' + this.title, 'Go to Circe. Drink, draw your sword, make her swear.', 'Crew: 7 pigs, 0 men'); G.mark = c; if (dist(p, c) < 26) act('Make her swear the oath', () => { G.step = 2; say('Circe', 'No drug has ever failed before. You must be Odysseus. Put up the sword.'); M.sound.crowd('cheer', 1); }); else act(null); }
        else { obj(this.book + ' · ' + this.title, 'Your men are men again. Take them back to the ship.', 'E at the boat'); G.mark = { x: M.shore.skiffX || s.x, y: M.shore.skiffY || s.y }; act(null); }
      }
    },
    { // Book XII
      title: 'Song of the Sirens', book: 'Book XII', site: 2, atSea: true,
      brief: 'Wax in the crew’s ears. You at the mast, tied, because you want to hear it. Hold the course past the rock whatever the song does to the helm.',
      start(s) { G.step = 0; G.allure = 0; const sa = s.sea, px = -Math.sin(sa), py = Math.cos(sa); const off = { x: s.x + Math.cos(sa) * 330, y: s.y + Math.sin(sa) * 330 }; G.gateA = { x: off.x + px * 780, y: off.y + py * 780 }; G.gateB = { x: off.x - px * 780, y: off.y - py * 780 }; if (dist(M.player, G.gateB) < dist(M.player, G.gateA)) { const t = G.gateA; G.gateA = G.gateB; G.gateB = t; } },
      tick(s, dt) {
        let n = 0; direct(s, (a) => { if (n < 4 && a.role >= 3) { n++; stand(a, s.x + Math.cos(s.sea + n) * (6 + n * 5), s.y + Math.sin(s.sea + n) * (6 + n * 5), 'singing', s.sea); a.fig.body = 'adult_f'; a.fig.outfit = n % 2 ? 'pau' : 'pauRed'; a.fig.wear = []; a.fig.hold = ''; } else a.hidden = true; });
        const P = M.player, d = dist(P, s);
        if (G.step === 0) { obj(this.book + ' · ' + this.title, 'Sail to the mouth of the strait.', 'Stay aboard for this one.'); G.mark = G.gateA; meter(null); if (dist(P, G.gateA) < 240) { G.step = 1; say('Odysseus', 'Tie me tighter. If I beg you to turn in, row harder.'); } return; }
        obj(this.book + ' · ' + this.title, 'Hold your course past the rock.', 'The song pulls the helm. Steer against it.'); G.mark = G.gateB;
        G.allure = Math.max(0, Math.min(1, 1.25 - d / 900));
        const want = Math.atan2(s.y - P.y, s.x - P.x); let da = want - P.angle; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
        P.angle += Math.sign(da) * Math.min(Math.abs(da), G.allure * 0.42 * dt);
        meter('SIREN ALLURE ' + Math.round(G.allure * 100) + '%', G.allure);
        if (G.allure > 0.5 && subT <= 0) say(Math.random() < 0.5 ? 'Odysseus' : 'Crewman', Math.random() < 0.5 ? 'Untie me! They are singing about Troy. Untie me, you fools!' : '(cannot hear a thing) … row, row, row …');
        if (d < 150 || M.shore.active) { say('Sirens', 'Come closer. We know everything that happened at Troy.'); M.sound.crowd('wail', 1); P.x = G.gateA.x; P.y = G.gateA.y; P.vx = P.vy = 0; G.step = 0; if (M.shore.active) { M.shore.active = false; } }
        else if (dist(P, G.gateB) < 240) done('You heard it and lived. Nobody else can say so.', 0);
      }
    },
    { // Books XXI–XXII
      title: 'Nostos', book: 'Books XXI–XXII', site: 3,
      brief: 'Twenty years. A hundred and eight suitors are eating your herds and courting your wife. They think you are a beggar. You have just strung the bow.',
      start(s) { G.step = 0; G.kills0 = s.dead; G.pen = s.agents.find(a => a.role === 1) || s.agents[1]; G.pen.fig = { body: 'adult_f', outfit: 'pau', wear: ['kihei'], hold: '', clip: 'idle-listening' }; },
      tick(s, dt) {
        const p = M.shore, kills = s.dead - G.kills0, need = 12, pen = G.pen;
        let left = 0;
        direct(s, (a) => { if (a === pen) return stand(a, s.hx, s.hy, G.step === 2 ? 'greeting' : 'idle-listening', Math.atan2(p.y - a.y, p.x - a.x));
          if (G.step >= 2) { a.hidden = true; return; }
          a.hidden = false; a.fig = { outfit: a.role === 4 ? 'malo' : 'maloRed', wear: [] }; left++;
          if (M.shore.active && G.step === 1) { a.act = 8; a.fear = 0; } else { a.act = 19; } });
        meter(null);
        if (!M.shore.active) { obj(this.book + ' · ' + this.title, 'Land on Ithaca.', 'E to go ashore'); return; }
        if (G.step === 0) { obj(this.book + ' · ' + this.title, 'Walk up to your own hall.', 'They are feasting. Nobody knows you.'); G.mark = { x: s.kx, y: s.ky }; act(null); if (dist(p, { x: s.kx, y: s.ky }) < 70) { G.step = 1; say('Odysseus', 'Endure, my heart. You have borne worse than this.'); M.sound.bell(330); } }
        else if (G.step === 1) { obj(this.book + ' · ' + this.title, 'Clear the hall. Suitors down: ' + Math.min(kills, need) + ' / ' + need, wrap.clientWidth > 860 ? 'Space or F looses the bow' : 'FIRE looses the bow'); G.mark = null; act(null); if (kills >= need || left === 0) { G.step = 2; say('Odysseus', 'It is done. Bring fire and sulphur and clean the hall.'); M.sound.crowd('cheer', 0.6); } }
        else { obj(this.book + ' · ' + this.title, 'Go to Penelope.', 'She will test you about the bed.'); G.mark = pen; if (dist(p, pen) < 24) act('Tell her how you built the bed', () => { act(null); G.m = MISSIONS.length; card('NOSTOS', 'Homecoming', 'An olive tree grew where the bedpost stands; you built the room round it. Only two people know that. She knows you now.<br><br>The sea is still open. Sail anywhere.', 'Keep sailing'); }); else act(null); }
      }
    }
  ];
  function done(text, addWrath) {
    const m = MISSIONS[G.m]; act(null); meter(null); G.mark = null; if (addWrath) wrath(addWrath);
    M.sound.bell(784); setTimeout(() => M.sound.bell(988), 220);
    const next = MISSIONS[G.m + 1];
    G.m++; G.started = false;
    card(m.title, m.book + ' · done', text + (next ? '<br><br><b>Next:</b> ' + next.title + ' · ' + G.sites[next.site].name : ''), 'Sail on');
  }

  // ---------------------------------------------------------------- frame
  function frame(ts) {
    requestAnimationFrame(frame);
    M = window.cookModel; if (!M) return; F = M.field.F;
    const dt = Math.min(0.1, (ts - last) / 1000 || 0); last = ts;
    if (!G) { if (ts < 1500) return; setup(); if (!G.ok) { obj('Nostos', 'No landfall found on this sea. Reload to deal another.'); return; } card('NOSTOS', 'an open-world Odyssey', 'Troy is ten years behind you and Ithaca is somewhere ahead. Sail where you like; the gold marks on the chart are the way home.<br><br>WASD or the stick to steer · E to land and re-embark · Space or F to loose · Shift to run', 'Set sail'); }
    if ($('odyCard').classList.contains('on')) return;
    G.t += dt;
    if (subT > 0) { subT -= dt; if (subT <= 0) $('odySub').classList.remove('on'); }
    // Poseidon's anger shows in the weather and fades with time
    if (G.wrathT > 0) { G.wrathT -= dt; if (G.wrathT <= 0 && G.wrath > 0) { G.wrath--; G.wrathT = 70; } }
    const W = M.weather; W.targetSwell = Math.max(W.targetSwell, 0.86 + G.wrath * 0.4); if (G.wrath >= 3) W.targetRain = Math.max(W.targetRain, 0.3 * (G.wrath - 2));
    $('odyWrath').innerHTML = 'POSEIDON<br>' + [0, 1, 2, 3, 4].map(i => '<span class="' + (i < G.wrath ? '' : 'off') + '">ψ</span>').join('');
    F.cookHp = Math.max(F.cookHp, 1);
    const m = MISSIONS[G.m];
    if (!m) { obj('Free sailing', 'Ithaca is yours again. The sea is open.'); G.mark = null; meter(null); }
    else {
      const s = G.sites[m.site], here = m.atSea ? dist(M.player, s) < 2600 : (dist(me(), s) < 520);
      if (!G.started) {
        obj('The way home', 'Sail to ' + s.name + '.', m.book + ' · ' + m.title); G.mark = s; act(null); meter(null);
        for (const o of G.sites) if (o && o !== s) hideAll(o);
        hideAll(s);
        if (here) { G.started = true; m.start(s); card(m.title, m.book + ' · ' + s.name, m.brief, 'Begin'); }
      } else { for (const o of G.sites) if (o && o !== s) hideAll(o); m.tick(s, dt); }
    }
    drawFx(); mapT -= dt; if (mapT <= 0) { mapT = 0.5; bakeMap(); } drawMap();
  }

  // objective marker in the world
  function drawFx() {
    const [vw, vh] = M.view(); if (fx.width !== vw || fx.height !== vh) { fx.width = vw; fx.height = vh; }
    fxc.clearRect(0, 0, vw, vh);
    const k = G.mark; if (!k) return;
    const pr = M.project(k.x, k.y, Math.max(0, M.elev(k.x, k.y, 1)) + 10), d = dist(me(), k);
    let x = pr[0], y = pr[1]; const off = !(x > 20 && x < vw - 20 && y > 60 && y < vh - 80) || !isFinite(x);
    if (off) { const a = Math.atan2(k.y - me().y, k.x - me().x), c = M.cam; const rel = a - (c.yaw || 0); x = vw / 2 + Math.sin(rel) * vw * 0.42; y = vh / 2 - Math.cos(rel) * vh * 0.34; }
    const pulse = 1 + 0.15 * Math.sin(G.t * 4);
    fxc.strokeStyle = '#e8c36a'; fxc.fillStyle = 'rgba(232,195,106,.9)'; fxc.lineWidth = 2;
    fxc.beginPath(); fxc.moveTo(x, y - 11 * pulse); fxc.lineTo(x + 8 * pulse, y); fxc.lineTo(x, y + 11 * pulse); fxc.lineTo(x - 8 * pulse, y); fxc.closePath(); fxc.globalAlpha = off ? 0.6 : 0.95; fxc.fill(); fxc.globalAlpha = 1;
    fxc.font = '600 11px -apple-system,sans-serif'; fxc.textAlign = 'center'; fxc.fillStyle = '#f3ead8'; fxc.strokeStyle = 'rgba(0,0,0,.7)'; fxc.lineWidth = 3;
    const t = d > 950 ? (d / 1000).toFixed(1) + ' km' : Math.round(d) + ' m'; fxc.strokeText(t, x, y + 26); fxc.fillText(t, x, y + 26);
  }
  // chart: land and sea sampled from the engine's own height field
  const MAPN = 44;
  function bakeMap() {
    const span = M.shore.active ? 520 : 3600, c = me(); if (!mapImg) mapImg = mapc.createImageData(MAPN, MAPN);
    G.mapSpan = span; G.mapC = { x: c.x, y: c.y };
    for (let j = 0; j < MAPN; j++) for (let i = 0; i < MAPN; i++) {
      const h = M.height(c.x + (i / (MAPN - 1) - 0.5) * span, c.y + (j / (MAPN - 1) - 0.5) * span), o = (j * MAPN + i) * 4;
      if (h > 0.004) { const t = Math.min(1, h * 6); mapImg.data[o] = 196 - 70 * t; mapImg.data[o + 1] = 178 - 40 * t; mapImg.data[o + 2] = 128 - 60 * t; }
      else { const t = Math.min(1, -h * 9); mapImg.data[o] = 38 - 20 * t; mapImg.data[o + 1] = 104 - 50 * t; mapImg.data[o + 2] = 128 - 40 * t; }
      mapImg.data[o + 3] = 255;
    }
  }
  let mapTmp = null;
  function drawMap() {
    if (!mapImg) return; const S = map.width;
    if (!mapTmp) { mapTmp = document.createElement('canvas'); mapTmp.width = mapTmp.height = MAPN; }
    mapTmp.getContext('2d').putImageData(mapImg, 0, 0);
    mapc.imageSmoothingEnabled = true; mapc.drawImage(mapTmp, 0, 0, S, S);
    const c = me(), to = (p) => [S / 2 + (p.x - G.mapC.x) / G.mapSpan * S, S / 2 + (p.y - G.mapC.y) / G.mapSpan * S];
    for (const s of G.sites) { if (!s) continue; const [x, y] = to(s); mapc.fillStyle = 'rgba(255,255,255,.75)'; mapc.beginPath(); mapc.arc(x, y, 2.5, 0, 7); mapc.fill(); }
    if (G.giant && MISSIONS[G.m] && G.m === 0 && G.started) { const [x, y] = to(G.giant); mapc.fillStyle = '#e0483c'; mapc.beginPath(); mapc.arc(x, y, 4, 0, 7); mapc.fill(); }
    if (G.mark) { let [x, y] = to(G.mark); const dx = x - S / 2, dy = y - S / 2, r = Math.hypot(dx, dy), R = S / 2 - 8; if (r > R) { x = S / 2 + dx / r * R; y = S / 2 + dy / r * R; } mapc.fillStyle = '#e8c36a'; mapc.strokeStyle = '#000'; mapc.lineWidth = 1; mapc.beginPath(); mapc.moveTo(x, y - 6); mapc.lineTo(x + 5, y); mapc.lineTo(x, y + 6); mapc.lineTo(x - 5, y); mapc.closePath(); mapc.fill(); mapc.stroke(); }
    const [px, py] = to(c), a = M.shore.active ? (M.shore.facing || 0) : M.player.angle;
    mapc.save(); mapc.translate(px, py); mapc.rotate(a); mapc.fillStyle = '#fff'; mapc.strokeStyle = '#000'; mapc.beginPath(); mapc.moveTo(7, 0); mapc.lineTo(-5, 4.5); mapc.lineTo(-2.5, 0); mapc.lineTo(-5, -4.5); mapc.closePath(); mapc.fill(); mapc.stroke(); mapc.restore();
    mapc.fillStyle = '#f3ead8'; mapc.font = '600 9px sans-serif'; mapc.textAlign = 'center'; mapc.fillText('N', S / 2, 11);
  }

  function boot() {
    wrap = $('stageWrap') || document.body;
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    const mk = (tag, id, cls, html) => { const e = document.createElement(tag); e.id = id; if (cls) e.className = cls; if (html) e.innerHTML = html; wrap.appendChild(e); return e; };
    fx = mk('canvas', 'odyFx'); fxc = fx.getContext('2d');
    mk('div', 'odyObj', 'ody'); mk('div', 'odySub', 'ody'); mk('div', 'odyMeter', 'ody', '<div><u></u></div><span></span>');
    const mw = mk('div', 'odyMapWrap', 'ody'); map = document.createElement('canvas'); map.id = 'odyMap'; map.width = map.height = 264; mw.appendChild(map); mapc = map.getContext('2d');
    mk('div', 'odyWrath', 'ody'); mk('div', 'odyCard', 'ody');
    const ab = mk('button', 'odyAct', 'ody'); ab.type = 'button';
    const fire = (e) => { if (e) { e.stopPropagation(); e.preventDefault(); } if (G && G.act) { const f = G.act; G.act = null; G.actLabel = ''; f(); } };
    ab.addEventListener('click', fire); ab.addEventListener('pointerdown', (e) => e.stopPropagation());
    window.addEventListener('keydown', (e) => { if (e.code === 'KeyQ' && !e.repeat) fire(); }, true);
    requestAnimationFrame(frame);
  }
  window.OdysseyGame = {
    onDeath(site) { if (!G) return; say('Athena', 'Not here. Not like this. Again.'); const s = site || G.sites[3]; M.shore.x = s.x; M.shore.y = s.y; M.shore.vx = M.shore.vy = 0; if (G.m === 3 && G.step === 1) G.step = 0; },
    state() { return G; }, missions: MISSIONS
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
