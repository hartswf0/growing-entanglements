// Every node of the information architecture (o1.json: entities → sub-entities → morphisms → actions)
// is tied to the thing in the running world that embodies it. `mark(key)` is called when that thing happens.
export const EMB = {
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
  'mech:geo':     ['Environmental and geographical factors', 'The measured bay: the priests’ shore at Hikiau, the chiefs’ shore at Kaʻawaloa, the pali between, deep water close in.'],
  'mech:tech':    ['Technological disparity', 'Muskets take time to reload; iron is the thing wanted; daggers made from ship’s iron end up in chiefs’ hands.'],
  'mech:agents':  ['Agents', 'Kalaniʻōpuʻu, Kaʻōʻō, Keliʻikea, Koah, Palea, Kanaʻina, Kānekapōlei; Cook, Clerke, King, Phillips, Bayly: each a figure with priors and a BDI card.'],
  'mech:bdi':     ['Beliefs, desires, intentions', 'The focus card prints the belief / desire / intention of that role for the octant of the field it stands in.'],
  'mech:faction': ['Factions', 'Priests of Lono stay allied to the British after the chiefs turn; the two shores diverge.'],
  'mech:officers':['The expedition is not one mind', 'Officers, marines and seamen act on their own utilities: King buys the fence, a marine fires unordered, seamen draw nails.'],
  'mech:source':  ['Sources and method', 'The epilogue and this panel name what is measured (the terrain), what is staged from the journals, and what is sampled.']
};
export const counts = {};
let listener = null;
export function mark(...keys) { for (const k of keys) { counts[k] = (counts[k] || 0) + 1; if (listener) listener(k); } }
export function onMark(fn) { listener = fn; }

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
export function buildIndex(o1) {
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
