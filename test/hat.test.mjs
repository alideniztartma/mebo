// Uygulamanın bağlantı katmanı + gerçek robot yazılımı, bozuk bir Bluetooth hattı üzerinden.
import { readFileSync } from 'node:fs';
import { Dunya } from '../web/src/dunya.js';
import { Robot } from '../web/src/robot.js';
const modul = new WebAssembly.Module(readFileSync(new URL(process.env.ROBOT || '../sim/robot.wasm', import.meta.url)));
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
let kaldi = 0; const ok = (a, s, b = '') => { if (!s) kaldi++; console.log((s ? '  ✓ ' : '  ✗ ') + a + (b !== '' ? `  (${b})` : '')); };
async function dene(kayip, bozuk, gecikme) {
  const d = new Dunya(modul), ayar = { fren: true, frenCm: 20, siyah: false, motor: 0, trim: 0 }, r = new Robot(ayar);
  const boz = (s) => [...s].filter(() => Math.random() >= kayip).map((c) => (Math.random() < bozuk ? String.fromCharCode(Math.random() * 255) : c)).join('');
  const hat = { yaz: async (s) => { setTimeout(() => d.gonder(boz(s)), gecikme); await bekle(8); }, kapat() { d.bagli = false; } };
  d.onVeri = (s) => setTimeout(() => hat.onVeri && hat.onVeri(boz(s)), gecikme);
  let once = performance.now(); const t = setInterval(() => { const s = performance.now(); d.ilerle(Math.min(100, s - once)); once = s; }, 10);
  const ad = `%${kayip * 100} kayıp, %${bozuk * 100} bozuk, ${gecikme} ms: `, g = () => Math.abs(d.r.guc(6)) + Math.abs(d.r.guc(9)) + d.r.guc(5) + d.r.guc(10);
  const bek = async (f, ms) => { const b = Date.now(); while (!f() && Date.now() - b < ms) await bekle(10); return f() ? Date.now() - b : -1; };
  await r.baglan(hat); ok(ad + 'tanışır', (await bek(() => r.tur === 'mebo', 2600)) >= 0);
  let kopuk = 0, n = 0; r.sur(120, -120); await bekle(500); for (let i = 0; i < 100; i++) { r.sur(120, -120); await bekle(20); n++; if (!g()) kopuk++; } if (kayip < 0.02) ok(ad + 'sürüş kesilmez', kopuk < 15, kopuk + '/100'); else console.log('    ' + ad + 'sürüş kesik kesik (' + kopuk + '/100), bu bozuklukta beklenen; aşağıda durdurma denenir');
  r.acilDur(); const a = await bek(() => !g(), 1500); ok(ad + 'acil dur', a >= 0 && a < 250, a + ' ms'); await bek(() => r.d.acil, 1000); ok(ad + 'kilit robota ulaşır', r.d.acil);
  r.acilKaldir(); ok(ad + 'kilit açılır', (await bek(() => !r.d.acil, 1500)) >= 0);
  r.sur(120, -120); await bekle(400); r.sur(0, 0); const b = await bek(() => !g(), 1500); ok(ad + 'bırakınca durur', b >= 0 && b < 400, b + ' ms');
  await bekle(400); r.sur(120, -120); await bekle(400); r.kapat(); const k = await bek(() => !g(), 1500); ok(ad + 'bağlantıyı kapatınca durur', k >= 0 && k < 700, k + ' ms');
  clearInterval(t); clearInterval(r.zaman);
}
{ // modül kapanıp açılınca GATT açık görünür ama veri gelmez: uygulama beklemeden kopmuş saymalı
  const d = new Dunya(modul), r = new Robot({ fren: true, frenCm: 20, siyah: false, motor: 0, trim: 0 }); let kapandi = false, kop = null;
  const hat = { yaz: async (s) => { d.gonder(s); await bekle(4); }, kapat() { kapandi = true; } }; d.onVeri = (s) => hat.onVeri && hat.onVeri(s);
  const t = setInterval(() => d.ilerle(10), 10); r.on('koptu', (k) => { kop = k; });
  await r.baglan(hat); await bekle(5000); ok('sağlam hatta kendiliğinden kopmaz', !kop && r.tur === 'mebo'); ok('gerilim okunur', r.volt && Math.abs(r.volt.mv - 5000) < 100, r.volt && r.volt.mv);
  d.bagli = false; const b = Date.now(); while (!kop && Date.now() - b < 6000) await bekle(20); ok('susan bağlantı kapatılır', kop && kop.neden === 'sustu' && kapandi, Date.now() - b + ' ms'); ok('kopmadan önceki gerilim saklanır', kop && kop.volt && kop.volt.tavan === 255);
  clearInterval(t); clearInterval(r.zaman); }
{ // ekran kapalıyken sistem zamanlayıcıyı saniyede bire indirir, seyrek yoklanan robot da susar: bu kopma değildir
  const d = new Dunya(modul), r = new Robot({ fren: true, frenCm: 20, siyah: false, motor: 0, trim: 0 }); let kop = null;
  const hat = { yaz: async (s) => { d.gonder(s); await bekle(4); }, kapat() {} }; d.onVeri = (s) => hat.onVeri && hat.onVeri(s);
  const t = setInterval(() => d.ilerle(10), 10); r.on('koptu', (k) => { kop = k; });
  await r.baglan(hat); await bekle(1500); clearInterval(r.zaman); r.zaman = setInterval(() => r.tik(), 950); await bekle(9000);
  ok('arka planda sağlam bağlantı kapatılmaz', !kop, kop ? kop.neden : ''); clearInterval(r.zaman); r.zaman = setInterval(() => r.tik(), 50); await bekle(1500);
  ok('ekrana dönünce sürer', !kop && r.tur === 'mebo'); clearInterval(t); clearInterval(r.zaman); }
await dene(0, 0, 20); await dene(0.01, 0.01, 60); await dene(0.03, 0.02, 120);
console.log(kaldi ? kaldi + ' kaldı' : 'hepsi geçti'); process.exit(kaldi ? 1 : 0);
