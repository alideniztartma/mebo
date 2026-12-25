// Okuldaki robotta 4.1 yüklü ve öyle kalacak: uygulama onu asla "fabrika yazılımı" sanmamalı.
// sim/robot-4.1.wasm, 4.1 etiketli mebo_robot.ino'dan (commit 8b93b3e) sim/derle.sh ile derlendi.
import { readFileSync } from 'node:fs';
import { Dunya } from '../web/src/dunya.js';
import { Robot } from '../web/src/robot.js';
const modul = new WebAssembly.Module(readFileSync(new URL('../sim/robot-4.1.wasm', import.meta.url)));
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
let kaldi = 0; const ok = (a, s, b = '') => { if (!s) kaldi++; console.log((s ? '  ✓ ' : '  ✗ ') + a + (b !== '' ? `  (${b})` : '')); };
const bek = async (f, ms) => { const b = Date.now(); while (!f() && Date.now() - b < ms) await bekle(10); return f() ? Date.now() - b : -1; };
function kur({ duyar = () => true, uyanma = 0, fabrika = false, tanidik = false }) {
  const o = { d: new Dunya(modul), r: new Robot({ fren: true, frenCm: 20, siyah: false, motor: 0, trim: 0 }), tazele: 0, hat: 0, olay: [], t0: Date.now(), harf: '' };
  for (const k of ['hazir', 'duyuldu', 'koptu']) o.r.on(k, (v) => o.olay.push(k === 'koptu' ? 'koptu:' + v.neden : k));
  o.yeni = () => { o.hat++; const h = { yenilenir: true, tanidik, yaz: async (s) => { if (fabrika) { o.harf += s.replace(/#[^\n]*\n?/g, ''); if (s === 'S') setTimeout(() => h.onVeri && h.onVeri('Dur\r\n'), 20); } else if (Date.now() - o.t0 >= uyanma) o.d.gonder(s); await bekle(4); }, tazele() { o.tazele++; }, kapat() {} };
    o.d.onVeri = (s) => { if (!fabrika && duyar(o)) setTimeout(() => h.onVeri && h.onVeri(s), 10); }; return h; };
  o.zaman = setInterval(() => o.d.ilerle(10), 10);
  o.r.on('koptu', async ({ neden }) => { if (neden === 'sagir') { await bekle(120); o.r.baglan(o.yeni(), true); } });
  o.guc = () => o.d.r.guc(6) + o.d.r.guc(9) - o.d.r.guc(5) - o.d.r.guc(10);
  o.bitir = () => { clearInterval(o.zaman); clearInterval(o.r.zaman); };
  return o;
}
async function kullan(o, ad) {
  o.r.sur(150, 150); ok(ad + 'sürer', (await bek(() => o.guc() >= 250, 1500)) >= 0, o.guc());
  o.r.sur(0, 0); ok(ad + 'bırakınca durur', (await bek(() => !o.guc(), 500)) >= 0);
  o.r.korna(880, 200); ok(ad + 'korna çalar', (await bek(() => o.d.r.ses() > 0, 500)) >= 0);
  await bekle(300); o.r.sur(150, 150); await bekle(400); o.r.acilDur(); ok(ad + 'DUR hemen durdurur', (await bek(() => !o.guc(), 400)) >= 0);
  await bekle(300); o.r.acilKaldir(); await bekle(500); o.r.sur(150, 150); ok(ad + 'kilit açılınca yine sürer', (await bek(() => o.guc() >= 250, 1500)) >= 0); o.r.dur(); await bekle(300); ok(ad + 'durur', !o.guc());
}
await Promise.all([
  (async () => { const o = kur({}); await o.r.baglan(o.yeni()); const t = await bek(() => o.r.tur === 'mebo', 2000); ok('normal: 4.1 tanınır', t >= 0 && o.r.surum === '4.1' && !o.r.kor, t + ' ms'); await kullan(o, 'normal: '); ok('normal: sensör okunur', o.r.d.cm !== null && o.r.d.cm !== -1, o.r.d.cm); ok('normal: hiç kopmaz, tazeleme gerekmez', o.olay.join() === 'hazir' && !o.tazele && o.hat === 1, o.olay.join()); o.bitir(); })(),
  (async () => { const o = kur({ duyar: (x) => x.tazele > 0 }); await o.r.baglan(o.yeni()); const t = await bek(() => o.r.tur === 'mebo', 3000); ok('abonelik açılmamış: tazelenince tanınır', t >= 0 && o.r.surum === '4.1' && o.hat === 1, t + ' ms'); o.bitir(); })(),
  (async () => { const o = kur({ duyar: (x) => x.hat > 1 }); await o.r.baglan(o.yeni()); const t = await bek(() => o.r.tur === 'mebo', 6000); ok('hat bozuk: yeniden bağlanınca tanınır', t >= 0 && o.r.surum === '4.1', t + ' ms'); await kullan(o, 'hat bozuk: '); o.bitir(); })(),
  (async () => { const o = kur({ uyanma: 5000 }); await o.r.baglan(o.yeni()); const t = await bek(() => o.r.tur === 'mebo' && !o.r.kor, 9000); ok('kart 5 saniye geç uyanır: tanınır', t >= 0 && o.r.surum === '4.1', t + ' ms'); ok('geç uyanan: fabrika denmez', !o.olay.includes('temel')); o.bitir(); })(),
  (async () => { let ac = false; const o = kur({ duyar: () => ac }); await o.r.baglan(o.yeni()); const t = await bek(() => o.r.kor, 9000); ok('robot hiç duyulmuyor: yine çalışır', t >= 0 && o.r.tur === 'mebo', t + ' ms'); await kullan(o, 'duyulmuyor: ');
    o.r.modBasla(2, 150); ok('duyulmuyor: robotun kendi modu başlar', (await bek(() => o.guc() !== 0, 800)) >= 0); o.r.dur(); await bekle(400); ok('duyulmuyor: mod durur', !o.guc() && o.r.d.mod === 0);
    await bekle(3500); ok('duyulmuyor: bekçi bağlantıyı kesmez', o.r.tur === 'mebo' && o.olay.filter((x) => x.startsWith('koptu')).join() === 'koptu:sagir', o.olay.join()); ac = true; const g = await bek(() => !o.r.kor, 2500); ok('ses gelince kendiliğinden düzelir', g >= 0 && o.r.surum === '4.1' && o.olay.includes('duyuldu'), g + ' ms'); await bekle(500); ok('ses gelince sensör okunur', o.r.d.cm !== -1); o.bitir(); })(),
  (async () => { const o = kur({ fabrika: true }); await o.r.baglan(o.yeni()); const t = await bek(() => o.r.tur === 'temel', 4500); ok('gerçek fabrika yazılımı ayırt edilir', t >= 0, t + ' ms'); o.r.sur(200, 200); await bekle(500); ok('fabrikaya harf gider', /F/.test(o.harf)); o.bitir(); })(),
  (async () => { const o = kur({ fabrika: true, tanidik: true }); await o.r.baglan(o.yeni()); await bekle(9000); ok('tanıdık robota fabrika denmez', o.r.tur === 'mebo' && !o.olay.includes('temel'), o.olay.join()); o.bitir(); })(),
]);
console.log(kaldi ? kaldi + ' kaldı' : 'hepsi geçti'); process.exit(kaldi ? 1 : 0);
