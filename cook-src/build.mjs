// node build.mjs [out.html]  — bundles src/ and gen/pak.* into one self-contained page
import fs from 'node:fs';
import path from 'node:path';
import esbuild from 'esbuild';
const ROOT = path.dirname(new URL(import.meta.url).pathname);
const out = process.argv[2] || path.join(ROOT, '..', 'captain-cook-kealakekua.html');
const r = await esbuild.build({ entryPoints: [path.join(ROOT, 'src/main.js')], bundle: true, minify: !process.env.NOMIN, format: 'iife', write: false, target: 'es2020', legalComments: 'none' });
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const pak = fs.readFileSync(path.join(ROOT, 'gen/pak.bin')).toString('base64');
const man = fs.readFileSync(path.join(ROOT, 'gen/pak.json'), 'utf8');
const o1 = JSON.stringify(JSON.parse(fs.readFileSync(path.join(ROOT, '..', 'o1.json'), 'utf8'))).replace(/</g, '\\u003c');
const bdi = fs.readFileSync(path.join(ROOT, 'assets/bdi.json'), 'utf8').replace(/</g, '\\u003c');
let html = fs.readFileSync(path.join(ROOT, 'src/page.html'), 'utf8');
const css = fs.readFileSync(path.join(ROOT, 'src/page.css'), 'utf8');
html = html.replace('/*CSS*/', () => css).replace('__PAKMAN__', () => man).replace('__O1__', () => o1).replace('__BDI__', () => bdi).replace('__PAK__', () => pak).replace('/*JS*/', () => js);
fs.writeFileSync(out, html);
console.log(out, (html.length / 1e6).toFixed(2), 'MB (js', (js.length / 1e6).toFixed(2), ')');
