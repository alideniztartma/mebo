// Her şeyi tek dosyaya toplar: dist/index.html (web sürümü ve APK'nın içindeki sayfa)
import { build, transform } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const HEDEF = ['chrome58'];
const js = await build({ entryPoints: ['src/ana.js'], bundle: true, write: false, minify: true, format: 'iife', target: HEDEF, loader: { '.wasm': 'binary' }, charset: 'utf8' });
const css = await transform(readFileSync('src/stil.css', 'utf8'), { loader: 'css', minify: true, target: HEDEF });
const yazi = ['latin-ext', 'latin'].map((k) => {
  const b = readFileSync(`node_modules/@fontsource-variable/rubik/files/rubik-${k}-wght-normal.woff2`).toString('base64');
  const u = k === 'latin' ? 'U+0000-00FF,U+0131,U+2013-2014,U+2018-201A,U+201C-201E,U+2026' : 'U+0100-0130,U+0132-02BA,U+1E00-1EFF';
  return `@font-face{font-family:Rubik;font-weight:300 900;src:url(data:font/woff2;base64,${b}) format("woff2");unicode-range:${u}}`;
}).join('');
const html = readFileSync('src/index.html', 'utf8').replace('/*STIL*/', () => yazi + css.code).replace('/*KOD*/', () => js.outputFiles[0].text.replace(/<\/script/g, '<\\/script'));
mkdirSync('dist', { recursive: true }); writeFileSync('dist/index.html', html);
console.log('dist/index.html', (html.length / 1024).toFixed(0), 'KB');
