// Builds ../../odyssey.html from ../../captain-cook.html: the same engine, with the Odyssey
// mission layer on top and the measured Kealakekua terrain left out (the engine's own sea is used).
//   node cook-src/odyssey/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '..', '..');
let html = readFileSync(join(root, 'captain-cook.html'), 'utf8');
const layer = readFileSync(join(here, 'odyssey.js'), 'utf8');
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b); if (i < 0 || j < 0) throw new Error('marker missing: ' + a); return s.slice(0, i) + s.slice(j + b.length); };
html = cut(html, '<!-- @@COOK-DEM-BEGIN -->', '<!-- @@COOK-DEM-END -->');
html = html.replace(/<title>[^<]*<\/title>/, '<title>Nostos · an open-world Odyssey</title>');
html = html.replace(/<meta name="description"[^>]*>/, '<meta name="description" content="Nostos: an open-world Odyssey. Sail the wine-dark sea, land where you like, and play the episodes of the poem as missions.">');
const first = html.indexOf('<script>\n(function() {');
if (first < 0) throw new Error('engine script not found');
// minifigs replace the skinned bodies, so their pack is left out; the baked LEGO kit goes in instead
html = cut(html, '<!-- @@COOK-PAK-BEGIN -->', '<!-- @@COOK-PAK-END -->');
const bricks = readFileSync(join(here, 'bricks.json'), 'utf8');
const first2 = html.indexOf('<script>\n(function() {');
html = html.slice(0, first2) + '<script>window.ODYSSEY = true; window.BRICKS = ' + bricks + ';</script>\n' + html.slice(first2);
const end = html.lastIndexOf('</body>');
html = html.slice(0, end) + '<script>\n' + layer + '\n</script>\n' + html.slice(end);
writeFileSync(join(root, 'odyssey.html'), html);
console.log('odyssey.html', (html.length / 1048576).toFixed(2) + ' MB');
