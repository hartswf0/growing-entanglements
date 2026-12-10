  // =========================================================================
  // THE CODEX · every entity → sub-entity → morphism → action of the information
  // architecture (o1.json), tied to the person, animation, incident or mechanism
  // that carries it in the running world. mark(key) is called when it happens.
  // Source: cook-src/engine/codex.js (injected by cook-src/engine/inject.mjs)
  // =========================================================================
  const CookCodex = (() => {
    // Every node of the information architecture (o1.json: entities → sub-entities → morphisms → actions)
    // is tied to the thing in the running world that embodies it. `mark(key)` is called when that thing happens.
    const EMB = {
      // ---- what people on the shore do (sampled acts, each with an animation)
      'act:labor':    ['Work', 'Farmers dig and water the upland plots, fishers haul nets, women beat kapa: the ordinary round, animated with dig / water / rope-pull / hammer clips.'],
      'act:watch':    ['Watch', 'People stand off with folded arms in a ring or a scatter (order ↔ entropy) and size the strangers up.'],
      'act:trade':    ['Barter for goods', 'An islander walks a hog, taro or kapa to a seaman and talks price; iron leaves the ship, provisions arrive.'],
      'act:offer':    ['Symbolic exchange · hoʻokupu', 'An offering is carried up, laid down, and the giver kneels. Nothing is asked.'],
      'act:follow':   ['Procession', 'A crowd walks behind Cook; in season it is Lono’s circuit, out of season a crowd to be watched.'],
      'act:take':     ['Acquire technology by other means', 'A crouched approach to the boat, a grab, a sprint home with iron.'],
      'act:kapu':     ['Withhold · keep kapu', 'Houses shut, canoes drawn up, the beach empty.'],
      'act:taunt':    ['Taunt', 'Angry gestures, turned backs, stones.'],
      'act:strike':   ['Strike', 'A run in with club or iron dagger; overhead blows.'],
      'act:muster':   ['Formulate tactical defence', 'Warriors put on war mats, take spears, and close up round their chief.'],
      'act:flee':     ['Flee', 'A sprint away from the muskets, toward home.'],
      'act:chant':    ['Perform ritual', 'Priests face the images and chant; order and shared meaning spread to those in earshot.'],
      'act:prostrate':['Kapu moe', 'Commoners drop to the ground as the sacred one passes.'],
      'act:provide':  ['Provide provisions · offer religious services', 'The priests’ people carry hogs to the camp each morning and ask nothing.'],
      'act:enforce':  ['Enforce tabu · control access', 'A man with a white-balled wand waves the crowd back; pūloʻuloʻu stand round the field.'],
      'act:prophesy': ['Disseminate prophecies · formulate religious interpretations', 'A priest speaks to a knot of listeners; their reading of the strangers shifts toward his.'],
      'act:parley':   ['Mediate conflict · employ strategic restraint · balance power', 'A chief steps between crowd and marines, palms down; tension falls, stolen things come back.'],
      'act:demand':   ['Negotiate for weapons · seek technological advantage', 'A chief asks for iron daggers and names what he will give.'],
      'act:display':  ['Display power', 'Spear drill in sight of the ships; the king’s canoes, cloaks and feathered gods.'],
      'act:revel':    ['Makahiki games', 'Boxing, dancing and clapping crowds while Lono’s season is open.'],
      // ---- what the British do (also sampled, also read twice)
      'brit:duty':    ['Stand guard', 'Marines stand to their posts with shouldered muskets.'],
      'brit:forage':  ['Manage supplies', 'The watering party rolls casks to the spring and back; the wooding party carries timber.'],
      'brit:barter':  ['Exploit trade opportunities', 'Seamen trade on their own account: nails drawn from the ship for whatever is offered.'],
      'brit:standto': ['Display power (European)', 'The marines close ranks and present arms.'],
      'brit:fire':    ['Fire', 'A musket goes off, with or without the word of command.'],
      'brit:flee':    ['Break', 'The party runs for the boat.'],
      'brit:survey':  ['Assess', 'The astronomer works at the clock and quadrant in the walled field.'],
      'brit:repair':  ['Repair', 'Carpenters hammer at the sprung foremast on its trestles by the heiau.'],
      // ---- staged incidents from the journals
      'inc:flotilla': ['Initial encounter', 'Canoes put out from both shores and ring the ships as they stand in.'],
      'inc:koah':     ['Koah and Palea come aboard', 'A priest and a chief board; Palea clears the canoes away with a word.'],
      'inc:rite':     ['Hānaipū at Hikiau', 'Cook is led up the heiau, the crowd goes down on its face, the images are saluted, a hog is offered, he is wrapped in red tapa and fed.'],
      'inc:tapa':     ['Red tapa wrapping', 'The kahuna wraps the stranger in red cloth; he wears it down from the platform.'],
      'inc:coconut':  ['Coconut presentation', 'A coconut and a small pig are held up to him during the chant.'],
      'inc:campkapu': ['The field is made kapu', 'Priests plant white-balled wands round the observatory; no commoner crosses the line.'],
      'inc:king':     ['The king’s visit', 'Kalaniʻōpuʻu arrives from Maui: the bay is closed, then three great canoes, cloaks, helmets and feathered gods.'],
      'inc:cloak':    ['Feather cloak and helmet', 'The king puts his own cloak on Cook’s shoulders; names are exchanged.'],
      'inc:watman':   ['A sailor dies', 'William Watman is buried on the heiau; the strangers are seen to be mortal.'],
      'inc:fence':    ['The firewood fence', 'Lieutenant King buys the heiau’s paling for firewood; sailors carry off the fence and the images. Kaʻōʻō asks only for the central image back.'],
      'inc:hatchets': ['Hatchets for the fence', 'Two iron hatchets are handed to the priest Keliʻikea for the wood.'],
      'inc:closing':  ['Makahiki closes', 'Lono’s image is bound and put away; Kū’s season opens; the chiefs ask when the ships will go.'],
      'inc:farewell': ['Farewell gift', 'A great heap of hogs, vegetables and kapa is laid out at the camp.'],
      'inc:gale':     ['The sprung mast', 'A gale off Kohala splits the foremast; the ships must put back.'],
      'inc:return':   ['The return out of season', 'The bay is empty and silent. No canoes come out.'],
      'inc:tongs':    ['The armourer’s tongs', 'Tongs are snatched from the Discovery; a chase, Palea’s canoe seized, Palea knocked down with an oar, stones — and Palea calls the crowd off.'],
      'inc:cutter':   ['The stolen cutter', 'The Discovery’s large cutter is taken in the night and broken up for its iron.'],
      'inc:blockade': ['The bay is blockaded', 'Ship’s boats are posted across the mouth of the bay to stop canoes.'],
      'inc:hostage':  ['The hostage plan', 'Cook lands with marines, wakes the king and walks him toward the boat.'],
      'inc:plead':    ['The king sits down', 'Kānekapōlei and two chiefs plead with him; he sits on the shore.'],
      'inc:kalimu':   ['News of a chief shot', 'Word comes across the bay that the boats have killed the chief Kalimu.'],
      'inc:death':    ['The death of Cook', 'At the water’s edge at Kaʻawaloa.'],
      'inc:after':    ['Aftermath', 'The epilogue: bones returned, Clerke’s restraint, and what iron and guns did afterward.'],
      // ---- the machinery
      'mech:lens':    ['Differing interpretations', 'The lens (Tab) redraws every label, tint and readout as practical reason or as symbolic order. It never changes what happens.'],
      'mech:vectors': ['Cultural action vectors', 'Each person carries s (practical↔symbolic), c (individual↔collective), o (entropic↔negentropic); the ground glyph under them shows it.'],
      'mech:softmax': ['Rapid inference', 'Acts are sampled from p(a) ∝ exp(β(o)·[(1−s)·Up + s·Us]); the focus card shows p for the act in progress.'],
      'mech:tree':    ['Decision tree', 'P>0.7 & I>0.6 reads as practical reason (Obeyesekere); S>0.7 & C>0.6 as mythical reality (Sahlins); otherwise entangled. Shown on every focus card.'],
      'mech:priors':  ['Cultural priors', 'Role priors (king, kahuna, aliʻi, koa, makaʻāinana, officer, marine, seaman) set where each person starts in the field.'],
      'mech:learn':   ['Adaptive learning', 'Each shore keeps a running belief that the stranger is Lono, updated by evidence (season, rite, gifts, deaths, demands, blood).'],
      'mech:meta':    ['Meta-learning', 'The weight given to new evidence falls as evidence accumulates and rises with surprise.'],
      'mech:copy':    ['Fast approximation', 'With probability ∝ c a person skips the calculation and does what most people near them are doing.'],
      'mech:calib':   ['Probability calibration', 'The run keeps a tally of how much of what people did each account explains; the epilogue reports it.'],
      'mech:phase':   ['Dynamic interaction patterns', 'Initial encounter → ritual integration → rising tensions → open conflict, read off the state and shown in the top bar.'],
      'mech:season':  ['Seasonal variation', 'Makahiki (Lono) is open on arrival and closes about day 13–19; the season term enters most symbolic utilities.'],
      'mech:kapufb':  ['Tabu as feedback', 'Kapu closes the beach, stops trade, and so starves the ships, which raises temper, which raises tension.'],
      'mech:news':    ['Oral histories and prophecies', 'What happens on one shore travels to the others and shifts their belief before the ships arrive.'],
      'mech:stores':  ['Resource strain', 'Provisions, iron and firewood are counted; a district’s goods are eaten down by a long stay.'],
      'mech:geo':     ['Environmental and geographical factors', 'The bay: the priests’ shore with its heiau, the chiefs’ shore across the water, deep water close in; canoes, kapu and news all follow the coast.'],
      'mech:tech':    ['Technological disparity', 'Muskets take time to reload; iron is the thing wanted; daggers made from ship’s iron end up in chiefs’ hands.'],
      'mech:agents':  ['Agents', 'Kalaniʻōpuʻu, Kaʻōʻō, Keliʻikea, Koah, Palea, Kanaʻina, Kānekapōlei; Cook, Clerke, King, Phillips, Bayly: each a figure with priors and a BDI card.'],
      'mech:bdi':     ['Beliefs, desires, intentions', 'The focus card prints the belief / desire / intention of that role for the octant of the field it stands in.'],
      'mech:faction': ['Factions', 'Priests of Lono stay allied to the British after the chiefs turn; the two shores diverge.'],
      'mech:officers':['The expedition is not one mind', 'Officers, marines and seamen act on their own utilities: King buys the fence, a marine fires unordered, seamen draw nails.'],
      'mech:source':  ['Sources and method', 'The epilogue and this panel name what is measured (the terrain), what is staged from the journals, and what is sampled.']
    };
    const counts = {};
    let listener = null;
    function mark(...keys) { for (const k of keys) { counts[k] = (counts[k] || 0) + 1; if (listener) listener(k); } }
    function onMark(fn) { listener = fn; }

    // keyword rules, first match wins; tested against "entity path · morphism · action text"
    const RULES = [
      [/hostage/i, 'inc:hostage'], [/mediate_conflict|mediat|restraint|de-?escalat|appease/i, 'act:parley'],
      [/firewood|fence|paling/i, 'inc:fence'], [/hatchet/i, 'inc:hatchets'], [/coconut/i, 'inc:coconut'], [/red (tapa|cloth)|wrapp/i, 'inc:tapa'],
      [/cloak|helmet|gift[- ]giv|strategic_gift/i, 'inc:cloak'], [/hanaipu|hānaipū|hikiau|temple/i, 'inc:rite'],
      [/apotheosis|orono|lono manifest|divin|god\b|deif/i, 'mech:learn'],
      [/koah|ka'?ō'?ō|kaoo|palea|new_agents|agent_profile|profile_expansion/i, 'mech:agents'],
      [/european_officers|officers|internal (conflict|expedition)|within the expedition|loyalty|crew/i, 'mech:officers'],
      [/initial_encounter/i, 'inc:flotilla'], [/ritual_integration/i, 'inc:rite'], [/rising_tensions/i, 'inc:tongs'], [/open_conflict/i, 'inc:death'],
      [/dynamic_interaction|phase/i, 'mech:phase'],
      [/oral|prophec|histor(y|ies) and/i, 'mech:news'], [/tabu|kapu|controlled_access|control access|restrict/i, 'act:enforce'],
      [/season|makahiki|kū\b|ku season/i, 'mech:season'], [/navigation|coastal|geograph|environment|land_and_labor/i, 'mech:geo'],
      [/weapon|dagger|technolog|iron|firearm|musket/i, 'act:demand'],
      [/theft|steal|stolen|pilfer|alternative means|opportunis/i, 'act:take'],
      [/trade|barter|exchange of goods|resource-based|acquisition/i, 'act:trade'],
      [/provision|supplies|secure_resources|resource_management|strategize_resource|allocation|scarcity|strain|economic/i, 'mech:stores'],
      [/ritual|ceremon|chant|sacrific|priest/i, 'act:chant'], [/offering|reciproc|symbolic_exchange|symbolic exchange/i, 'act:offer'],
      [/power|hierarch|kingship|intimidat|authority|sovereign/i, 'act:display'],
      [/alliance|negotiat|diplom/i, 'act:parley'], [/threat|defen[cs]e|conflict|violence|trust|breakdown|failure/i, 'act:muster'],
      [/decision_tree|threshold/i, 'mech:tree'], [/prior/i, 'mech:priors'], [/meta/i, 'mech:meta'], [/adaptive|learning|iterative|refine/i, 'mech:learn'],
      [/fast_approx|heuristic|approximation/i, 'mech:copy'], [/calibrat|validat|outcome|probabilistic_refinement|weights?/i, 'mech:calib'],
      [/action_vectors|vector|inference|probabilistic/i, 'mech:softmax'],
      [/belief|desire|intention|concern|bdi/i, 'mech:bdi'],
      [/misunderstand|misinterpret|misperception|differing|interpretation|perspective|geertz|thick|symbol|meaning|lens|sahlins|obeyesekere/i, 'mech:lens'],
      [/long_term|consequence|aftermath|death/i, 'inc:after'], [/layer|interaction|strategic_behavior|cultural_context|structural/i, 'mech:vectors'],
      [/faction|lono_priests/i, 'mech:faction'],
      [/source|bias|reliab|comparison|comparative|cross-?ref|data|study|recommend|limitation|contextualiz/i, 'mech:source']
    ];
    function classify(text) { for (const [re, k] of RULES) if (re.test(text)) return k; return 'mech:source'; }

    // flatten o1.json into rows the panel can show; every action gets an embodiment key
    function buildIndex(o1) {
      const tops = [];
      const walk = (e, path, depth, bucket) => {
        const node = { name: e.name, desc: e.description || '', depth, subs: [], morphs: [] };
        const p2 = path + ' ' + e.name + ' ' + (e.description || '');
        for (const m of e.morphisms || []) {
          const acts = (m.actions || []).map(a => {
            const verb = Object.keys(a)[0], val = a[verb], text = Array.isArray(val) ? val.join('; ') : (typeof val === 'object' ? JSON.stringify(val) : String(val));
            let key = classify(e.name + ' ' + verb + ' ' + text); if (key === 'mech:source') key = classify(p2 + ' ' + m.name);
            return { verb, text, key };
          });
          node.morphs.push({ name: m.name, acts });
        }
        for (const s of e.entities || []) walk(s, p2, depth + 1, node.subs);
        bucket.push(node);
      };
      for (const d of o1.data) for (const e of d.entities || []) walk(e, '', 0, tops);
      let nAct = 0, nEnt = 0; const used = {};
      const cnt = n => { nEnt++; for (const m of n.morphs) for (const a of m.acts) { nAct++; used[a.key] = (used[a.key] || 0) + 1; } n.subs.forEach(cnt); };
      tops.forEach(cnt);
      return { tops, nAct, nEnt, used };
    }

    // ---------------------------------------------------------------- the panel
    let IDX = null, sel = [0, 0], dirty = true, el = null;
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const pretty = s => String(s).replace(/_/g, ' ');
    const CSS = `#codex{position:fixed;inset:5vh 4vw;background:rgba(8,16,24,.95);color:#e8f0f2;border-radius:14px;padding:14px 16px;display:grid;grid-template-rows:auto 1fr auto;gap:8px;font-family:system-ui,sans-serif;font-size:12.5px;z-index:60;box-shadow:0 12px 60px rgba(0,0,0,.6)}
#codex[hidden]{display:none}#codex h3{margin:0;font:600 15px Georgia,serif}#codex .sub{opacity:.75;font-size:12px}
#codex .cols{display:grid;grid-template-columns:1fr 1fr 1.6fr;gap:10px;min-height:0}
#codex .col{overflow:auto;border:1px solid rgba(255,255,255,.12);border-radius:8px;padding:6px}
#codex .col h4{margin:2px 4px 6px;font:600 10.5px system-ui;letter-spacing:.1em;text-transform:uppercase;opacity:.6}
#codex .it{padding:4px 6px;border-radius:6px;cursor:pointer;display:flex;justify-content:space-between;gap:6px}
#codex .it:hover{background:rgba(255,255,255,.07)}#codex .it.sel{background:rgba(127,219,230,.18)}#codex .it small{opacity:.6;white-space:nowrap}
#codex .m{margin:4px 2px 10px}#codex .m>b{font-size:11px;letter-spacing:.08em;text-transform:uppercase;opacity:.7}
#codex .a{margin:4px 0 4px 6px;padding:5px 8px;border-left:2px solid rgba(255,255,255,.2)}#codex .a.lit{border-left-color:#e9c46a;background:rgba(233,196,106,.08)}
#codex .a em{opacity:.75}#codex .e{display:block;margin-top:3px;font-size:11.5px;color:#9fe3ec}
#codex .e i{font-style:normal;background:rgba(233,196,106,.9);color:#10202a;border-radius:7px;padding:0 6px;font-size:10.5px;margin-left:6px}
#codex .x{position:absolute;top:8px;right:12px;border:0;background:none;color:inherit;font-size:22px;cursor:pointer;padding:4px 8px}#codex .foot{opacity:.7;font-size:11.5px}
@media (max-width:700px){#codex{inset:2vh 2vw}#codex .cols{grid-template-columns:1fr;overflow:auto}#codex .col{overflow:visible}}`;
    function init() {
      if (el) return;
      const src = document.getElementById('cookO1');
      try { IDX = buildIndex(JSON.parse(src.textContent)); } catch (e) { IDX = { tops: [], nAct: 0, nEnt: 0, used: {} }; }
      const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
      el = document.createElement('div'); el.id = 'codex'; el.hidden = true; document.body.appendChild(el);
      for (const ev of ['pointerdown', 'pointerup', 'pointermove', 'wheel', 'click', 'touchstart']) el.addEventListener(ev, e => e.stopPropagation());
      onMark(() => { dirty = true; });
      setInterval(() => { if (el && !el.hidden && dirty) render(); }, 700);
    }
    function isOpen() { return !!el && !el.hidden; }
    function toggle(force) { init(); const on = force === undefined ? el.hidden : force; el.hidden = !on; if (on) { dirty = true; render(); } return on; }
    function nodeLit(n) { let c = 0; for (const m of n.morphs) for (const a of m.acts) if (counts[a.key]) c++; for (const s of n.subs) c += nodeLit(s); return c; }
    function nodeActs(n) { let c = 0; for (const m of n.morphs) c += m.acts.length; for (const s of n.subs) c += nodeActs(s); return c; }
    function flatSubs(n, out, d) { out = out || []; d = d || 0; for (const s of n.subs) { out.push({ n: s, d }); flatSubs(s, out, d + 1); } return out; }
    function render() {
      if (!el || el.hidden || !IDX.tops.length) return; dirty = false;
      const scroll = Array.from(el.querySelectorAll('.col')).map(c => c.scrollTop);
      const top = IDX.tops[sel[0]], subs = flatSubs(top), cur = subs[sel[1]] ? subs[sel[1]].n : top;
      let lit = 0; for (const t of IDX.tops) lit += nodeLit(t);
      const colE = IDX.tops.map((t, i) => `<div class="it${i === sel[0] ? ' sel' : ''}" data-e="${i}"><span>${esc(pretty(t.name))}</span><small>${nodeLit(t)}/${nodeActs(t)}</small></div>`).join('');
      const colS = subs.map((s, i) => `<div class="it${i === sel[1] ? ' sel' : ''}" data-s="${i}" style="padding-left:${6 + s.d * 12}px"><span>${esc(pretty(s.n.name))}</span><small>${nodeLit(s.n)}/${nodeActs(s.n)}</small></div>`).join('');
      const colA = `<div class="m"><em>${esc(cur.desc)}</em></div>` + (cur.morphs.map(m => `<div class="m"><b>${esc(pretty(m.name))}</b>` + m.acts.map(a => { const e = EMB[a.key], c = counts[a.key] || 0; return `<div class="a${c ? ' lit' : ''}"><em>${esc(a.verb)}</em> ${esc(a.text)}<span class="e">⟶ ${esc(e[0])}: ${esc(e[1])}${c ? `<i>${c}×</i>` : ''}</span></div>`; }).join('') + '</div>').join('') || '<div class="m">Choose a sub-entity.</div>');
      el.innerHTML = `<button class="x" aria-label="Close">×</button><div><h3>The model, embodied</h3><div class="sub">${IDX.nEnt} entities and ${IDX.nAct} actions from the information architecture, each tied to the person, animation, incident or mechanism that carries it here. ${lit} of ${IDX.nAct} have been enacted in this run so far.</div></div>
        <div class="cols"><div class="col"><h4>Entities</h4>${colE}</div><div class="col"><h4>Sub-entities</h4>${colS}</div><div class="col"><h4>Morphisms → actions → embodiment</h4>${colA}</div></div>
        <div class="foot">Staged from the journals: the dated incidents. Sampled: what every person does between them. The lens (Tab) changes the reading, never the events.</div>`;
      el.querySelectorAll('.col').forEach((c, i) => { c.scrollTop = i < 2 ? (scroll[i] || 0) : 0; });
      el.querySelector('.x').onclick = () => toggle(false);
      el.querySelectorAll('[data-e]').forEach(n => n.onclick = () => { sel = [+n.dataset.e, 0]; dirty = true; render(); });
      el.querySelectorAll('[data-s]').forEach(n => n.onclick = () => { sel[1] = +n.dataset.s; dirty = true; render(); });
    }
    return { EMB, counts, mark, init, toggle, isOpen, index: () => IDX };
  })();
