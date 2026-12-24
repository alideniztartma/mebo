// Gerçek robot yazılımını (WebAssembly'ye çevrilmiş .ino) sanal robotta dener.
import { readFileSync } from 'node:fs';
import { Dunya, cerceve, TOPLAM, pistUzaklik } from '../web/src/dunya.js';
const modul = new WebAssembly.Module(readFileSync(new URL('../sim/robot.wasm', import.meta.url)));
let gecti = 0, kaldi = 0;
const ok = (ad, s, bilgi = '') => { if (s) gecti++; else { kaldi++; } console.log((s ? '  ✓ ' : '  ✗ ') + ad + (bilgi !== '' ? '  (' + bilgi + ')' : '')); };
function yeni(x, y, a) {
  const d = new Dunya(modul); if (x !== undefined) d.sifirla(x, y, a);
  d.ham = ''; d.onVeri = (s) => { d.ham += s; };
  d.kom = (s) => d.gonder(cerceve(s));
  d.guc = () => [d.r.guc(6) - d.r.guc(5), d.r.guc(9) - d.r.guc(10)];
  d.sat = () => { const l = d.ham.split('\n').filter((x) => x[0] === '#').map((x) => { const [g, t] = x.slice(1).split('*'); if (TOPLAM(g) !== t) throw Error('bozuk satır ' + x); return g.split(','); }); return l; };
  d.son = () => d.sat().filter((l) => l[0] === 'T').pop();
  d.olaylar = () => d.sat().filter((l) => l[0] === 'E').map((l) => +l[1]);
  d.kom('K,1,20,0,0,0'); d.ilerle(200); d.ham = '';
  // süre boyunca her 100 ms'de komut yinele
  d.tut = (s, ms) => { for (let t = 0; t < ms; t += 100) { if (s) d.kom(s); d.ilerle(100); } };
  return d;
}
const ham = (x, y, a) => { const d = yeni(x, y, a); d.sifirla(d.x, d.y, d.a); d.ham = ''; return d; };   // K gönderilmemiş robot
const es = (a, b) => JSON.stringify(a) === JSON.stringify(b);

console.log('Fabrika protokolü');
for (const [h, g, c] of [['F', [200, 200], 'Ileri'], ['B', [-200, -200], 'Geri'], ['R', [200, -200], 'Sag'], ['L', [-200, 200], 'Sol'], ['S', [0, 0], 'Dur']]) {
  const d = ham(); d.ilerle(300); d.gonder(h); d.ilerle(50);
  ok(`${h} → ${c}`, es(d.guc(), g) && d.ham === c + '\r\n', d.guc() + ' ' + JSON.stringify(d.ham));
}
{ const d = ham(); d.gonder('F\r\n'); d.ilerle(900); const a = d.guc(); d.ilerle(200); ok('F tekrar gelmezse 1 sn sonra durur', es(a, [200, 200]) && es(d.guc(), [0, 0])); }
{ const d = ham(150, 210); for (let i = 0; i < 20; i++) { d.gonder('F'); d.ilerle(100); } ok('F basılı tutulunca sürekli gider', es(d.guc(), [200, 200])); }
{ const d = yeni(); let m = 0; d.gonder('OK+LOST'); for (let i = 0; i < 100; i++) { d.ilerle(1); m = Math.max(m, Math.abs(d.guc()[0])); } ok('Modülün "OK+LOST" yazısı robotu yürütmez', m === 0); }
{ const d = ham(); d.ilerle(3000); ok('Eski uygulamaya yabancı yazı gitmez', d.ham === ''); }
{ const h = ['?', 'M,-120,255', 'D,90,90,300', 'A,1,150', 'Q,12,90,150', 'H,2700,300', 'N,3', 'X', 'Z', 'K,1,20,0,7,-30', 'P,65'].map(cerceve).join(''); ok('Yeni komutlarda F B L R S harfi yok (fabrika yazılımında zararsız)', !/[FBLRS]/.test(h)); }

console.log('Yeni protokol');
{ const d = yeni(); d.kom('?'); d.ilerle(100); ok('Tanışma', d.ham.includes('#I,MEBO,4.4*')); }
{ const d = yeni(); d.tut('M,120,-90', 400); ok('M motor gücü', es(d.guc(), [120, -90])); ok('Telemetri 9-11 Hz', Math.abs(d.sat().filter((l) => l[0] === 'T').length - 4) <= 1); }
{ const d = yeni(); d.gonder('#M,200,200*000\n#M,200,2*'); d.ilerle(400); d.gonder('00*111\nM,200,200\n'); d.ilerle(50); ok('Bozuk komut uygulanmaz', es(d.guc(), [0, 0])); d.kom('P,1'); d.ilerle(200); ok('Bozuk satır sayılır', +d.son()[7] >= 2, d.son()[7]); }
{ const d = yeni(); d.gonder('\xff\x00#M,1#'); d.kom('M,100,100'); d.ilerle(50); ok('Parazitten sonra ilk sağlam komut işlenir', es(d.guc(), [100, 100])); }
{ const d = yeni(); d.kom('P,1'); d.ilerle(100); const e = d.ham; d.gonder(e); d.ham = ''; d.ilerle(100); ok('Kendi çıktısı geri dönse döngü oluşmaz', !d.ham.includes('#O')); }
{ // rastgele bayt yağmuru
  let kotu = 0; for (let s = 0; s < 40; s++) { const d = yeni(); let x = s * 7919 + 1; d.kom('P,1'); for (let i = 0; i < 60; i++) { let g = ''; for (let j = 0; j < 8; j++) { x = (x * 1103515245 + 12345) & 0x7fffffff; g += String.fromCharCode((x >> 16) & 255); } d.gonder(g); if (i % 5 === 0) d.kom('P,1'); d.ilerle(10); if (d.guc().some((v) => v)) kotu++; } } ok('Oturum açıkken rastgele parazit motoru çalıştırmaz', kotu === 0, kotu); }

console.log('Bağlantı kopması');
{ const d = yeni(150, 200, 0); d.tut('M,150,150', 500); d.bagli = false; let t = 0; while (d.guc()[0] && t < 5000) { d.ilerle(10); t += 10; } ok('Elle sürüşte durur', t <= 620 && t > 300, t + ' ms'); }
for (const [m, ad] of [[1, 'Çizgi izlerken'], [2, 'Engelden kaçarken'], [3, 'Takip ederken']]) {
  const d = yeni(150, m === 3 ? 45 : 200, 0); if (m === 1) d.pisteKoy(); d.tut('P,1', 600); d.kom('A,' + m + ',150'); d.tut('P,1', 100);
  const once = d.guc().some((v) => v); d.bagli = false; let t = 0; while (d.guc().some((v) => v) && t < 5000) { d.ilerle(10); t += 10; }
  d.ilerle(2000); ok(ad + ' durur', once && t <= 1050 && es(d.guc(), [0, 0]), t + ' ms'); }
{ const d = yeni(); d.tut('P,1', 400); d.kom('D,120,120,1500'); d.bagli = false; d.ilerle(1600); ok('Süreli hareket kendi biter', es(d.guc(), [0, 0])); }

console.log('Acil dur ve buton');
{ const d = yeni(); d.tut('M,150,150', 200); d.kom('X'); d.ilerle(30); const a = d.guc(); d.tut('M,150,150', 300); const b = d.guc(); d.kom('A,2,150'); d.ilerle(100); const c = d.guc(); d.kom('Z'); d.ilerle(100); const e = d.guc(); d.tut('M,150,150', 200);
  ok('Acil dur kilitler, Z açar, eski hareket sürmez', es([a, b, c, e], [[0, 0], [0, 0], [0, 0], [0, 0]]) && es(d.guc(), [150, 150])); }
{ const d = yeni(); d.tut('M,150,150', 200); d.r.pinYaz(12, 0); d.tut('M,150,150', 200); ok('Robot üstündeki buton durdurur', es(d.guc(), [0, 0]) && d.olaylar().includes(1)); d.r.pinYaz(12, 1); d.tut('P,1', 200); d.r.pinYaz(12, 0); d.tut('P,1', 200); ok('Tekrar basınca kilit açılır', d.olaylar().includes(7)); }
{ const d = yeni(); d.r.pinYaz(12, 0); d.sifirla(); d.r.acilis(); d.kom('K,1,20,0,0,0'); d.tut('M,100,100', 200); ok('Buton pini hep LOW okusa da robot kilitlenmez', es(d.guc(), [100, 100])); }

console.log('Mesafe sensörü ve çarpışma freni');
for (const cm of [5, 12, 30, 90, 180]) { const d = yeni(150, cm + 10, 0); d.oda.kutular = []; d.tut('P,1', 800); ok(cm + ' cm ölçümü', Math.abs(+d.son()[1] - cm) <= 1, d.son()[1]); }
{ const d = yeni(); d.oda.boy = 900; d.y = 890; d.oda.kutular = []; d.tut('P,1', 900); ok('Önü boşken 0 (açık)', d.son()[1] === '0'); }
{ const d = yeni(); d.sensorVar = false; d.tut('P,1', 900); ok('Sensör yokken −1', d.son()[1] === '-1'); d.kom('A,2,150'); d.tut('P,1', 200); ok('Sensör yokken engelden kaçma başlamaz', d.olaylar().includes(5) && es(d.guc(), [0, 0])); d.tut('M,120,120', 200); ok('Sensör yokken elle sürüş çalışır', es(d.guc(), [120, 120])); }
for (const g of [120, 200, 255]) { const d = yeni(150, 200, 0); d.oda.kutular = []; d.tut('M,' + g + ',' + g, 9000); ok(`Tam gaz ${g}: duvara çarpmaz`, d.y - 9 > 3 && !d.carpti, 'duvara ' + (d.y - 9).toFixed(1) + ' cm'); const y = d.y; d.tut('M,-150,-150', 500); ok('  geri çıkabilir', d.y > y + 3); }
{ const d = yeni(150, 28, 0); d.oda.kutular = []; d.tut('M,150,-150', 700); ok('Engel önündeyken yerinde dönebilir', Math.abs(d.a) > 0.5); }
{ const d = yeni(150, 28, 0); d.oda.kutular = []; d.tut('P,1', 400); d.kom('K,0,20,0,0,0'); d.tut('M,120,120', 200); ok('Fren kapatılabilir', es(d.guc(), [120, 120])); }

console.log('Otonom modlar');
for (const g of [100, 130, 150]) { const d = yeni(); d.pisteKoy(); d.tut('P,1', 300); d.kom('A,1,' + g); let sapma = 0, tur = 0, onceki = Math.atan2(d.y - 110, d.x - 152), top = 0;
  for (let t = 0; t < 30000; t += 100) { d.kom('P,1'); d.ilerle(100); const a = Math.atan2(d.y - 110, d.x - 152); let f = a - onceki; if (f > Math.PI) f -= 2 * Math.PI; if (f < -Math.PI) f += 2 * Math.PI; top += f; onceki = a; sapma = Math.max(sapma, pistUzaklik(d.x + Math.sin(d.a) * 7, d.y - Math.cos(d.a) * 7)); }
  ok(`Çizgi izleme (${g})`, Math.abs(top) > 2 * Math.PI && !d.olaylar().includes(3), (Math.abs(top) / 2 / Math.PI).toFixed(1) + ' tur, en çok ' + sapma.toFixed(1) + ' cm sapma'); }
{ const d = yeni(70, 190, 0); d.kom('A,1,150'); d.tut('P,1', 1200); ok('Çizgi yoksa durur ve bildirir', d.olaylar().includes(3) && es(d.guc(), [0, 0])); }
{ const d = yeni(150, 190, 0.4); d.tut('P,1', 500); d.kom('A,2,150'); let c = 0, yol = 0, ox = d.x, oy = d.y; for (let t = 0; t < 40000; t += 100) { d.kom('P,1'); d.ilerle(100); if (d.carpti) c++; yol += Math.hypot(d.x - ox, d.y - oy); ox = d.x; oy = d.y; } ok('Engelden kaçma 40 sn gezer', yol > 400, yol.toFixed(0) + ' cm yol, ' + c + ' temas anı'); }
{ const d = yeni(150, 25, 0); d.oda.kutular = []; d.tut('P,1', 500); d.kom('A,3,150'); d.tut('P,1', 1500); ok('Takip: 15 cm’de durur', Math.abs(d.y - 10 - 15) <= 3.5 && es(d.guc(), [0, 0]), (d.y - 10).toFixed(1) + ' cm'); }
{ // el: robotun önünde gezen küçük kutu
  const d = yeni(150, 200, 0); const el = [146, 165, 8, 3]; d.oda.kutular = [el]; d.oda.boy = 1000; d.y = 900; el[1] = 865; d.tut('P,1', 400); d.kom('A,3,170');
  let enUzak = 0; for (let t = 0; t < 9000; t += 50) { if (t % 100 === 0) d.kom('P,1'); el[1] -= 0.9; d.ilerle(50); enUzak = Math.max(enUzak, d.y - 10 - el[1] - 3); }
  ok('Takip: 18 cm/sn uzaklaşan eli kaçırmaz', enUzak < 50 && !d.olaylar().includes(9), 'en çok ' + enUzak.toFixed(0) + ' cm geride');
  d.tut('P,1', 1500); const y = d.y; for (let i = 0; i < 20; i++) { el[1] += 0.8; if (i % 2 === 0) d.kom('P,1'); d.ilerle(50); } d.tut('P,1', 600); ok('Takip: el yaklaşınca geri kaçar', d.y > y + 6, (d.y - y).toFixed(0) + ' cm');
  for (const yon of [1, -1]) { const m = Math.atan2(el[0] + 4 - d.x, d.y - el[1]); const u = 26, a = d.a + yon * 0.55; el[0] = d.x + Math.sin(a) * u - 4; el[1] = d.y - Math.cos(a) * u; d.olay0 = d.ham.length; d.tut('P,1', 3500); ok('Takip: yana kayan eli ' + (yon > 0 ? 'sağda' : 'solda') + ' arayıp bulur', +d.son()[1] > 0 && +d.son()[1] < 30 && +d.son()[5] === 3, 'mesafe ' + d.son()[1]); }
  el[1] = -500; d.tut('P,1', 7000); ok('Takip: bulamazsa bekler, moddan çıkmaz', d.olaylar().includes(9) && +d.son()[5] === 3 && es(d.guc(), [0, 0])); el[0] = d.x + Math.sin(d.a) * 45 - 4; el[1] = d.y - Math.cos(d.a) * 45; d.tut('P,1', 400); ok('Takip: el geri gelince devam eder', d.guc()[0] > 0, d.guc());
}
{ const d = yeni(150, 190, 0); d.siyahPist = true; d.kom('K,3,20,0,0,0'); d.tut('M,150,150', 200); const a = d.guc(); d.cizgide = () => true; d.tut('M,150,150', 200); const b = d.guc(); d.tut('M,-150,-150', 200); ok('Masa kenarı koruması ileriyi keser, geriyi bırakır', es(a, [150, 150]) && es(b, [0, 0]) && d.guc()[0] === -150, a + ' → ' + b); }
{ const d = yeni(150, 110, 0); d.tut('P,1', 500); d.kom('Q,12,90,150'); d.tut('P,1', 9000); const g = d.sat().filter((l) => l[0] === 'G'); ok('Tarama 12 ölçüm + bitiş', g.length === 13 && g[12][1] === '-1' && +d.son()[5] === 0, 'dönüş ' + (d.a * 180 / Math.PI).toFixed(0) + '°, cm: ' + g.slice(0, 12).map((x) => x[2])); }

console.log('Denetimde bulunan durumlar');
for (const g of [1, 40, 120]) { const d = ham(); d.r.pinYaz(12, 0); d.ilerle(g); d.r.pinYaz(12, 1); d.ilerle(400); d.gonder('F'); d.ilerle(50); ok(`Buton hattı ${g} ms geç yükselse de kilitlenmez`, es(d.guc(), [200, 200])); }
{ const d = yeni(); d.kom('K,1,20,0,3,0'); d.tut('M,150,150', 300); d.sifirla(d.x, d.y, d.a); d.ham = ''; d.tut('M,150,150', 500); ok('Sürerken sıfırlanırsa ayar gelmeden yürümez, ayarı ister', es(d.guc(), [0, 0]) && d.olaylar().includes(8)); }
for (const y of ['#M,200,20', '#P,1', '#']) { const d = yeni(); d.tut('P,1', 300); d.kom('A,2,150'); d.ilerle(60); d.gonder(y + 'S'); d.ilerle(8); ok(`Yarım komuttan (${y}) sonra tek S hemen durdurur`, es(d.guc(), [0, 0])); }
{ const d = yeni(150, 28, 0); d.oda.kutular = []; d.tut('P,1', 500); d.sensorVar = false; d.tut('M,200,200', 1500); const a = d.guc(); d.tut('M,-150,-150', 400); d.tut('M,150,150', 300); ok('Engel önünde sensör susarsa ileri atılmaz; geri çekilince açılır', es(a, [0, 0]) && es(d.guc(), [150, 150])); }
{ const d = yeni(); d.tut('P,1', 400); d.kom('A,2,150'); d.sensorVar = false; let t = 0; while (d.r.pin(7) && t++ < 100) d.ilerle(1); d.r.yankiKenar(1, 0); const y = d.y, x = d.x; d.tut('P,1', 2500); ok('ECHO takılı kalırsa kör gitmez', Math.hypot(d.x - x, d.y - y) < 20 && es(d.guc(), [0, 0]), Math.hypot(d.x - x, d.y - y).toFixed(0) + ' cm'); }
{ const d = yeni(); d.kom('X'); d.ilerle(3000); d.ham = ''; d.gonder('F'); d.ilerle(30); ok('Acil kilitliyken eski uygulamaya "Dur" der', d.ham.endsWith('Dur\r\n') && es(d.guc(), [0, 0])); }
{ const d = yeni(); d.tut('P,1', 400); d.kom('A,2,150'); d.ilerle(1500); d.ham = ''; d.kom('P,1'); d.ilerle(100); ok('Otonomda bağlantı susunca sonradan bildirir', d.olaylar().includes(2)); }
{ const d = yeni(); d.tut('P,1', 400); d.kom('A,2,150'); for (let i = 0; i < 20; i++) { d.gonder(cerceve('T,1,2,3')); d.ilerle(100); } ok('Yankılanan telemetri bağlantı sayılmaz', es(d.guc(), [0, 0])); }
{ const d = yeni(); d.tut('M,200,200', 200); d.kom('K,1,20,0,0,20'); d.kom('M,200,200'); d.ilerle(40); ok('Düz gitme ayarı sürerken uygulanır', es(d.guc(), [160, 200])); }

{ const d = yeni(); d.kom('M,220,220'); d.ilerle(3); const a = d.guc()[0]; d.ilerle(30); const b = d.guc()[0]; d.ilerle(80); const c = d.guc()[0]; d.kom('M,0,0'); d.ilerle(3); ok('Yumuşak kalkış, anında duruş', a <= 110 && b > a && b < 220 && c === 220 && d.guc()[0] === 0, [a, b, c, d.guc()[0]].join(' → ')); }
{ const d = yeni(); d.tut('M,200,200', 200); d.kom('M,-200,-200'); d.ilerle(8); const a = d.guc()[0]; d.ilerle(120); ok('Yön değişirken motoru kısa bırakır', a === 0 && d.guc()[0] === -200, a + ' → ' + d.guc()[0]); }

console.log('Zayıf pil ve gerilim');
// Sanal pil: motor gücü arttıkça 5V hattı çöker (tam güçte iki motor: -cokme mV)
const pilli = (cokme) => { const d = yeni(), adim = d.adim.bind(d); d.oda.boy = 5000; d.oda.kutular = []; d.y = 4900; d.enAz = 5000; let v = 5000;
  d.adim = (us) => { const g = d.r.guc(5) + d.r.guc(6) + d.r.guc(9) + d.r.guc(10); v += (5000 - cokme * g / 510 - v) * 0.1; d.enAz = Math.min(d.enAz, v); d.r.gerilim(Math.round(v)); adim(us); }; d.tut('P,1', 1000); d.ham = ''; return d; };
{ const d = pilli(300); d.tut('M,255,255', 3000); const v = d.sat().filter((l) => l[0] === 'V').pop(); ok('Sağlam pilde güç kısılmaz', es(d.guc(), [255, 255]) && v[3] === '255', v); }
{ const d = pilli(1200); d.tut('M,255,255', 4000); const g = d.guc()[0], v = d.sat().filter((l) => l[0] === 'V').pop(); ok('Zayıf pilde güç kısılır, robot yürümeye devam eder', g >= 90 && g < 230, 'güç ' + g); ok('  gerilim tehlikeli bölgeye inmez', d.enAz > 4200, Math.round(d.enAz) + ' mV (korumasız 3800)'); ok('  gerilim uygulamaya bildirilir', v && +v[2] < 4600 && +v[1] > 4000 && +v[3] < 255, v);
  d.kom('M,0,0'); d.ilerle(3); ok('  durma yine anında', es(d.guc(), [0, 0])); d.tut('P,1', 7000); ok('  dinlenince tam güç geri gelir', d.sat().filter((l) => l[0] === 'V').pop()[3] === '255'); }
{ const d = pilli(1200); for (let i = 0; i < 12; i++) d.tut(i % 2 ? 'M,-255,-255' : 'M,255,255', 300); ok('Hiperaktif ileri geri: gerilim korunur', d.enAz > 4200, Math.round(d.enAz) + ' mV'); }
{ const d = yeni(); d.tut('P,1', 1000); d.ham = ''; d.tut('P,1', 3000); const n = d.sat().filter((l) => l[0] === 'T').length; ok('Dururken telemetri seyrekleşir', n >= 8 && n <= 12, n + ' satır / 3 sn'); d.oda.kutular = [[140, d.y - 25, 20, 4]]; d.ham = ''; let t = 0; while (!d.sat().some((l) => l[0] === 'T' && +l[1] > 0 && +l[1] < 20) && t < 1000) { d.ilerle(10); t += 10; } ok('  değişiklik hemen bildirilir', t <= 300, t + ' ms'); }

console.log('Ayarlar');
{ const d = yeni(); d.kom('K,1,20,0,3,0'); d.tut('M,100,150', 200); ok('Motor ters çevirme', es(d.guc(), [-100, -150])); d.kom('K,1,20,0,4,0'); d.tut('M,100,150', 200); ok('Sol/sağ yer değiştirme', es(d.guc(), [150, 100])); d.kom('K,1,20,0,0,10'); d.tut('M,100,150', 200); ok('Düz gitme ayarı', es(d.guc(), [90, 150])); }
{ const d = yeni(); d.kom('H,2700,300'); d.ilerle(100); const a = d.r.ses(); d.ilerle(300); ok('Korna çalar ve susar', a === 2700 && d.r.ses() === 0); }
console.log(`\n${gecti} geçti, ${kaldi} kaldı`); process.exit(kaldi ? 1 : 0);
