// Injects the engine-side modules and the figure pak into ../captain-cook.html between marker lines.
// Usage: node engine/inject.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, '..');
const target = path.join(ROOT, '..', 'captain-cook.html');
let html = fs.readFileSync(target, 'utf8');
function between(begin, end, body) {
  const a = html.indexOf(begin), b = html.indexOf(end);
  if (a < 0 || b < 0 || b < a) throw new Error('markers missing: ' + begin);
  html = html.slice(0, a + begin.length) + '\n' + body + '\n' + html.slice(b);
}
const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'gen/pak.json'), 'utf8'));
const pak = fs.readFileSync(path.join(ROOT, 'gen/pak.bin'));
// figures and clips sit before the height grid in the pak; the engine pak carries only those
const cut = man.height ? man.height.data[0] : pak.length;
const figMan = { people: man.people, clips: man.clips, bakeBones: man.bakeBones, fps: man.fps, hipY: man.hipY };
for (const p of Object.values(figMan.people)) for (const b of p.bones) b.t = b.t.map(v => +v.toFixed(5));
between('<!-- @@COOK-PAK-BEGIN -->', '<!-- @@COOK-PAK-END -->',
  '<script id="cookPakMan" type="application/json">' + JSON.stringify(figMan) + '</script>\n<script id="cookO1" type="application/json">' + JSON.stringify(JSON.parse(fs.readFileSync(path.join(ROOT, '..', 'o1.json'), 'utf8'))).replace(/</g, '\\u003c') + '</script>\n<script id="cookPak" type="text/plain">' + pak.subarray(0, cut).toString('base64') + '</script>');
for (const [tag, file] of [['FIGURES', 'figures.js'], ['TERRAIN', 'terrain.js'], ['CODEX', 'codex.js']]) {
  const f = path.join(HERE, file);
  if (!fs.existsSync(f) || html.indexOf('// @@COOK-' + tag + '-BEGIN') < 0) continue;
  between('// @@COOK-' + tag + '-BEGIN', '// @@COOK-' + tag + '-END', fs.readFileSync(f, 'utf8').replace(/\n$/, ''));
}
fs.writeFileSync(target, html);
console.log(target, (html.length / 1e6).toFixed(2), 'MB');
