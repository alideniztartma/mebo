import { Robot, MOD, karistir } from './robot.js';
import { Dunya, cerceve } from './dunya.js';
import { android, webBluetooth, tara as cihazTara, taramaBitir, sesOlayi, jiroOlayi, sistemOlayi, AndroidHat, WebHat, SanalHat } from './baglanti.js';
import { Yuz } from './yuz.js';
import { Radar } from './radar.js';
import { Sahne } from './sahne.js';
import { Harita } from './harita.js';
import { Algi, yasa, sevinc, sallan, zipla, kavis } from './canli.js';
import { coz } from './komut.js';
import { anla, Kisilik, Ses } from './zeka.js';
import robotWasm from '../../sim/robot.wasm';

const $ = (s) => document.querySelector(s), $$ = (s) => Array.prototype.slice.call(document.querySelectorAll(s));
const uyg = $('#uyg'), bekle = (ms) => new Promise((r) => setTimeout(r, ms));
const an = android();
const titre = (ms) => { try { if (an) an.titre(ms); else if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* titreşim yoksa olmasın */ } };

/* ---------- kalıcı ayarlar ---------- */
const depo = {
  oku(k, y) { try { const v = localStorage.getItem('mebo.' + k); return v === null ? y : JSON.parse(v); } catch (e) { return y; } },
  yaz(k, v) { try { localStorage.setItem('mebo.' + k, JSON.stringify(v)); } catch (e) { /* gizli pencere */ } },
};
const ayar = Object.assign({ hiz: 70, guc: 150, fren: true, frenCm: 20, siyah: false, motor: 0, trim: 0, donA: 45, donB: 2, kenar: false, pil: false, arka: true, bosSes: true, kendi: false, sohbet: false, cmSn: 0.19, konus: true, park: false, aktifBuzzer: false, yonTamam: false }, depo.oku('ayar', {}));
const ayarYaz = () => { depo.yaz('ayar', ayar); robot.ayarGonder(); };

const robot = new Robot(ayar), yuz = new Yuz($('#yuz')), radar = new Radar($('#radar')), kisi = new Kisilik(depo), ses = new Ses();
ses.acik = ayar.konus;
const harita = new Harita($('#oda'));
let dunya = null, sahne = null, sim = false, araniyor = null, uyuyor = false;
const algi = new Algi();
let ustte = false, jiroAci = null, jiroT = 0;   // telefon robotun üstünde: gerçek dönüş açısı (sağa artı)
let ozel = null;             // uygulamanın yürüttüğü iş: {tur:'gez'|'nobet'|'program', iptal}
const hizGucu = () => Math.round(ayar.hiz * 2.55);

/* ---------- konuşma ---------- */
let laf = null, lafZaman;
function soyle(s, o = {}) {
  if (!s) return;
  laf = s; clearTimeout(lafZaman); lafZaman = setTimeout(() => { laf = null; yenile(); }, o.sure || Math.max(2600, s.length * 75));
  if (o.yuz) yuz.an(o.yuz, o.yuzSure || 2.4);
  if (!o.sessiz) ses.konus(s);
  yenile();
}
let arkada = false;
sistemOlayi((tur, v) => {
  if (tur === 'dur') { if (!robot.kilit) acil(); }              // bildirimdeki DUR
  else { arkada = !v; if (arkada) { birak(); if (kornaT !== null) kornaBas(false); } }
});
const arkaKur = () => { if (an && an.arka) an.arka(!!(ayar.arka && robot.hat && !sim)); };
sesOlayi((tur, v) => {
  if (tur === 'konusma') ses.konusuyor = !!v;
  else if (tur === 'soz') { if (v.son) ses.dinliyor = false; duyuldu(v.metin, v.son); }
  else { ses.dinliyor = false; duyuldu('', true, v); }
});

/* ---------- durum: tek yerden hesaplanır ---------- */
const mebo = () => robot.tur === 'mebo';
function durum() {
  const d = robot.d;
  if (araniyor) return ['ara', 'merak', araniyor];
  if (!robot.hat) return ['uyku', 'uyku', 'Uyuyorum. Beni robota bağla.'];
  if (robot.tur === 'tanisma') return ['ara', 'uyan', 'Uyanıyorum…'];
  if (robot.kilit) return ['acil', 'acil', 'Acil durdum. Devam etmek için kilidi aç.'];
  const temel = sim ? 'sim' : 'bagli';
  if (robot.kor && !robot.istek && !robot.d.mod) return [temel, 'merak', 'Komutların gidiyor ama robotun sesini duyamıyorum. Sensörsüz sürüyorum.'];
  if (robot.sessiz()) return ['ara', 'endise', 'Robottan ses gelmiyor.'];
  if (robot.tur === 'temel') return [temel, robot.istek ? 'surus' : 'mutlu', robot.istek ? 'Gidiyorum.' : 'Robotta fabrika yazılımı var. Şimdilik sadece yön verebilirsin.'];
  if (ozel && ozel.tur === 'nobet') return ['oto', 'oto', ozel.yazi || 'Nöbetteyim.'];
  if (ozel && (ozel.tur === 'gez' || ozel.tur === 'hiper')) return [ozel.uykuda ? 'uyku' : ozel.tur === 'hiper' ? 'hiper' : temel, ozel.ifade || 'mutlu', ozel.yazi || 'Yaşıyorum!'];
  if (d.mod === MOD.CIZGI) return ['oto', 'oto', d.engel && ayar.fren ? 'Çizgimde engel var, bekliyorum.' : 'Çizgiyi izliyorum.'];
  if (d.mod === MOD.KACIS) return ['oto', d.sol < 0 ? 'endise' : 'surus', d.sol < 0 ? 'Engel! Dönüyorum.' : 'Engellerden kaçıyorum.'];
  if (d.mod === MOD.TAKIP) return ['oto', 'merak', d.sol > 0 && d.sag > 0 ? 'Geliyorum!' : d.sol < 0 && d.sag < 0 ? 'Çok yaklaştın, kaçıyorum!' : d.sol || d.sag ? 'Elin nereye gitti?' : d.cm > 0 && d.cm < 50 ? 'Buradayım.' : 'Elini önüme tut.'];
  if (d.mod === MOD.TARAMA) return ['oto', 'merak', 'Etrafıma bakıyorum.'];
  const ileri = robot.istek && robot.istek[0] + robot.istek[1] > 60;
  if (ileri && d.kenar) return ['engel', 'engel', 'Burası uçurum! İleri gitmiyorum.'];
  if (ileri && d.engel) return ['engel', 'engel', 'Önümde engel var, ileri gitmiyorum.'];
  if (ozel && ozel.tur === 'program') return ['oto', 'gulme', ozel.yazi || 'Numara yapıyorum.'];
  if (robot.istek && (robot.istek[0] || robot.istek[1])) {
    const [l, r] = robot.istek;
    return [temel, l + r > 380 ? 'hizli' : 'surus', l + r > 60 ? 'Gidiyorum.' : l + r < -60 ? 'Geri geliyorum.' : 'Dönüyorum.'];
  }
  if (d.cm === -1) return [temel, 'endise', 'Mesafe sensörüm cevap vermiyor. Fren çalışmaz, dikkatli sür.'];
  if (seviliyor) return [temel, 'sevgi', 'Mırrr…'];
  if (uyuyor) return [temel, 'uyku', 'Uyuyorum. Dokunursan uyanırım.'];
  if (d.cm > 0 && d.cm < 12) return [temel, 'endise', 'Burnumun dibinde bir şey var.'];
  return [temel, Date.now() - kisi.sonIlgi > 60000 ? 'uykulu' : 'mutlu', 'Hazırım.'];
}
const RENK = { uyku: '#AEBBD0', ara: '#C9D5EA', bagli: '#FFC629', sim: '#7ADFB5', oto: '#5BB8FF', engel: '#FF8A3D', hiper: '#FF86C8', acil: '#FF4B3E' };
let ruh = 'uyku', boyaNo = 0;
$('#alan').style.background = RENK.uyku;
function boya(yeni) {
  if (yeni === ruh) return; ruh = yeni; uyg.setAttribute('data-ruh', yeni);
  const b = $('#boya'), a = $('#alan'), no = ++boyaNo, renk = RENK[yeni];
  const bitir = () => { if (no === boyaNo) { a.style.background = renk; b.style.visibility = 'hidden'; } };
  if (an && an.renk) an.renk(renk); else document.querySelector('meta[name=theme-color]').content = renk;
  if (yuz.sakin || !b.animate) { bitir(); return; }
  b.style.background = renk; b.style.visibility = 'visible';
  b.animate([{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { duration: 900, easing: 'cubic-bezier(.3,0,.5,1)' }).onfinish = bitir;
  setTimeout(bitir, 950);
}
let sonYazi = {};
function yaz(k, s) { if (sonYazi[k] !== s) { sonYazi[k] = s; $(k).innerHTML = s; } }
const temiz = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function yenile() {
  const [r, i, s] = durum(), d = robot.d, bagli = robot.hazir();
  boya(r); yuz.ifade(i);
  yaz('#soz', temiz(ses.dinliyor && (duyulan || !hepDinle) ? duyulan || 'Dinliyorum…' : laf || s)); $('#soz').className = ses.dinliyor ? 'dinle' : '';
  uyg.toggleAttribute ? uyg.toggleAttribute('data-bagli', bagli) : bagli ? uyg.setAttribute('data-bagli', '') : uyg.removeAttribute('data-bagli');
  robot.kilit ? uyg.setAttribute('data-kilit', '') : uyg.removeAttribute('data-kilit');
  yaz('#bag span', temiz(araniyor ? 'Bağlanıyor' : robot.hat ? (sim ? 'Simülatör' : (robot.hat.ad || 'Robot')) : 'Bağlı değil'));
  $('#cm').hidden = !mebo() || d.cm === null;
  if (d.cm !== null) yaz('#cm', d.cm < 0 ? 'Sensör yok' : d.cm === 0 ? 'Önü açık' : `${d.cm} <small>cm</small>`);
  yaz('#dur', robot.kilit ? 'Kilidi<br>aç' : 'DUR');
  if (bagli && uyg.getAttribute('data-sekme') === 'basla') sekme('sur');
  if (!robot.hat && !yeniden && uyg.getAttribute('data-sekme') !== 'basla') sekme('basla');
  $('#simDugme').hidden = !(bagli && (sim || mebo())); if (!bagli && !yeniden) odaGoster(false);
  $('#simPist').textContent = sim ? 'Piste koy' : 'Haritayı sil'; $('#simKopar').hidden = !sim; $('#simPist').hidden = !sim && !odaAcik; const gy = odaAcik ? 'Yüzünü göster' : sim ? 'Odayı göster' : 'Haritayı göster'; if ($('#simGor').textContent !== gy) $('#simGor').textContent = gy;
  $('#kol').classList.toggle('temel', robot.tur === 'temel');
  $('#kolYazi').textContent = egik ? 'Basılı tut ve eğ' : '';
  const a0 = uyg.getAttribute('data-sekme');
  $('#frenD').setAttribute('aria-pressed', ayar.fren); $('#frenD').lastChild.textContent = ayar.fren ? `Fren ${ayar.frenCm}` : 'Fren yok';
  $('#egD').setAttribute('aria-pressed', !!egik);
  $('#mik').classList.toggle('acik', ses.dinliyor || hepDinle); $('#mik2').classList.toggle('acik', ses.dinliyor || hepDinle); $('#mik2').hidden = !bagli || a0 === 'sur';
  modCiz(); sensorCiz(); 
}
setInterval(() => { try { yenile(); } catch (e) { console.error(e); } }, 120);

/* ---------- sekmeler ---------- */
function sekme(a) {
  uyg.setAttribute('data-sekme', a);
  $$('.sayfa').forEach((s) => { s.hidden = s.getAttribute('data-s') !== a; });
  $$('nav [data-g]').forEach((b) => (b.getAttribute('data-g') === a ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  $('#icerik').scrollTop = 0;
  if (a === 'numara') numaraCiz();
}
$$('nav [data-g]').forEach((b) => b.addEventListener('click', () => sekme(b.getAttribute('data-g'))));

/* ---------- acil durdurma: parmağın değdiği anda ---------- */
function acil() {
  if (robot.kilit) { robot.acilKaldir(); titre(20); yenile(); return; }
  ozelDur(); robot.acilDur(); ses.sus(); laf = null; titre(120); yenile();
}
$('#dur').addEventListener('pointerdown', (e) => { e.preventDefault(); acil(); });
$('#dur').addEventListener('click', (e) => { if (e.detail === 0) acil(); });        // klavye / ekran okuyucu
function durdur() { ozelDur(); robot.dur(); }

/* ---------- bağlantı ---------- */
let ilkTanisma = false, sonCihaz = null, denemeNo = 0, yeniden = false, devamTur = null, baglandiT = 0, sonHareket = 0;
/* ---------- kopma günlüğü: neden koptuğunu tahmin etmek için ---------- */
let kopma = depo.oku('kopma', []).filter((k) => Date.now() - k.t < 864e5);
const kopmaYaz = () => depo.yaz('kopma', kopma.slice(-30));
function teshis() {
  const k = kopma.filter((x) => Date.now() - x.t < 36e5), n = k.length; if (!n) return null;
  const s = k.filter((x) => x.sifir).length, h = k.filter((x) => x.hareket).length, e = `Son bir saatte ${n} kopma. `;
  const v = k.filter((x) => x.volt), cokuk = v.filter((x) => x.volt.tavan < 255 || x.volt.enAz < 4400).length;
  if (s) return { pil: true, y: e + `${s} tanesinde Arduino da kapanıp açılmış. Bu pil demek: motorlar çekince gerilim düşüyor, kart yeniden başlıyor. Pilleri şarj et ya da değiştir.` };
  if (cokuk) return { pil: true, y: e + `${cokuk} tanesinden hemen önce robotun gerilimi düşmüş. Bu pil demek. Pilleri şarj et ya da değiştir.` };
  if (k.filter((x) => x.neden === 'sustu').length / n >= 0.6) return { y: e + 'Bluetooth bağlı kaldı ama Arduino’dan ses gelmedi. HM-10 soketinde gevşek duruyor olabilir: söküp iyice bastır, kabloları kontrol et.' };
  if (n >= 2 && v.length / n >= 0.6) return { y: e + 'Robotun gerilimi sağlamdı, yani neden pil gibi durmuyor. HM-10’u söküp iyice bastır, telefonu yaklaştır, telefonda başka Bluetooth cihazı bağlıysa kapat.' };
  if (n >= 2 && h / n >= 0.6) return { pil: true, y: e + `${h} tanesi motorlar çalışırken oldu. En olası neden zayıf pil ya da gevşek Bluetooth modülü. Pilleri yenile, HM-10’u soketine iyice bastır.` };
  if (n >= 2 && k.filter((x) => x.neden === 'menzil').length / n >= 0.6) return { y: e + 'Sinyal kayboluyor. Telefonu robota yaklaştır, araya metal ya da gövde girmesin, HM-10’u soketine iyice bastır.' };
  return { y: e + 'Belirgin bir düzen göremedim. HM-10’u söküp tak, pilleri yenile, telefonun Bluetooth’unu kapatıp aç.' };
}
const sonKopma = () => { const k = kopma[kopma.length - 1]; return k ? `<p class="ipucu" style="text-align:left">Son kopma: ${temiz(k.neden)}${k.sure ? `, bağlandıktan ${Math.round(k.sure / 1000)} saniye sonra` : ''}${k.volt ? `, gerilim en az ${(k.volt.enAz / 1000).toFixed(1).replace('.', ',')} V` : ''}.</p>` : ''; };
async function baglan(hat, yazi, yokla) {
  const no = ++denemeNo; araniyor = yazi || 'Robota bağlanıyorum…'; yaprakKapat(); yenile();
  hat.tanidik = !!hat.kimlik && depo.oku('tanidik', []).includes(hat.kimlik);
  try { await hat.ac(); if (no !== denemeNo) { hat.kapat(); return false; } araniyor = null; baglandiT = Date.now(); await robot.baglan(hat, yokla); yenile(); return true; }
  catch (e) {
    if (no !== denemeNo) return false;
    araniyor = null; console.warn('bağlantı', e && e.message);
    const m = String(e && e.message);
    basNot(/servis/.test(m) ? 'Bu cihaz robotun Bluetooth modülü değil. Listeden HM-10, BT05 ya da MLT-BT05 olanı seç.' : /izin/.test(m) ? 'Bluetooth izni verilmedi. Telefon ayarlarından Mebo’ya izin ver.' : 'Bağlanamadım. Robotun anahtarı açık mı, başka telefon bağlı mı bak.');
    yenile(); return false;
  }
}
const basNot = (s) => { $('#baslaNot').textContent = s; };
async function robotaBaglan() {
  sim = false;
  if (an) { cihazlarYaprak(); return; }
  if (!webBluetooth()) { basNot('Bu tarayıcı Bluetooth kullanamıyor. Telefonda Mebo uygulamasını, bilgisayarda Chrome ya da Edge’i kullan. Simülatör her yerde çalışır.'); return; }
  try { const c = await WebHat.sec(); sonCihaz = { yeni: () => new WebHat(c) }; await baglan(sonCihaz.yeni()); }
  catch (e) { if (e && e.name !== 'NotFoundError') basNot('Bluetooth açılamadı. Bilgisayarın Bluetooth’u açık mı bak.'); }
}
function cihazlarYaprak() {
  const l = {}; let hata = '', bitti = false;
  const ciz = () => {
    const c = Object.keys(l).map((k) => l[k]).filter((x) => x.mebo || x.ad).sort((a, b) => (b.mebo - a.mebo) || b.rssi - a.rssi);
    const k = $('#cihazlar'); if (!k) return;
    k.innerHTML = c.map((x) => `<button class="cihaz ${x.mebo ? 'mebo' : ''}" data-a="${temiz(x.adres)}"><span>${temiz(x.ad || 'Adsız cihaz')}</span><small>${x.mebo ? 'Robot modülü' : ''} ${x.rssi > -60 ? 'yakında' : x.rssi > -80 ? '' : 'uzakta'}</small></button>`).join('')
      + `<p class="ipucu" style="margin-top:14px">${hata || (bitti ? (c.length ? 'Robot listede yoksa anahtarını kapatıp aç ve yeniden ara.' : 'Hiç cihaz bulamadım. Robotun anahtarı açık mı?') : 'Arıyorum…')}</p>` + (bitti || hata ? '<button class="buyuk" id="yenidenAra" style="margin-top:12px">Yeniden ara</button>' : '');
    $$('#cihazlar .cihaz').forEach((b) => { b.onclick = () => { taramaBitir(); const x = l[b.getAttribute('data-a')]; sonCihaz = { yeni: () => new AndroidHat(x) }; baglan(sonCihaz.yeni()); }; });
    if ($('#yenidenAra')) $('#yenidenAra').onclick = cihazlarYaprak;
  };
  yaprak('<h2>Robotunu seç</h2><p>HM-10, BT05 ya da MLT-BT05 gibi görünür.</p><div id="cihazlar"></div>', taramaBitir);
  cihazTara((tur, v) => {
    if (tur === 'cihaz') l[v.adres] = v;
    else if (v.durum === 'bitti') bitti = true;
    else if (v.durum === 'hata') hata = { izin: 'Bluetooth izni gerekiyor. Telefon ayarlarından Mebo’ya izin ver.', kapali: 'Telefonun Bluetooth’u kapalı. Aç ve yeniden ara.', konum: 'Bu Android sürümünde cihaz aramak için konumun da açık olması gerekiyor.', yok: 'Bu telefonda Bluetooth LE yok.', sik: 'Üst üste çok aradın. Yarım dakika bekleyip yeniden ara.' }[v.neden] || 'Arama başlatılamadı.';
    ciz();
  });
  ciz();
}
async function simAc() {
  sim = true; sonCihaz = null; araniyor = 'Simülatör açılıyor…'; yenile();
  try {
    if (!dunya) {
      dunya = new Dunya((await WebAssembly.instantiate(robotWasm, {})).instance); sahne = new Sahne($('#oda'), dunya, () => sim);
      let once = performance.now();
      setInterval(() => { const s = performance.now(), dt = Math.min(100, s - once); once = s; if (robot.hat instanceof SanalHat || dunya.artan-- > 0) { try { dunya.siyahPist = ayar.siyah; dunya.ilerle(dt); simSes(); } catch (e) { console.error(e); } } }, 16);
    }
    dunya.sifirla(); await baglan(new SanalHat(dunya), 'Simülatör açılıyor…');
  } catch (e) { console.error(e); sim = false; araniyor = null; basNot('Bu cihazda simülatör çalışmıyor.'); yenile(); }
}
let sesK = null;
function simSes() {                                            // sanal buzzer'ın sesi telefondan
  const f = dunya.r.ses(); if (sesK && sesK.f === f) return;
  try {
    if (!sesK) { if (!f) return; const A = window.AudioContext || window.webkitAudioContext, c = new A(), o = c.createOscillator(), g = c.createGain(); o.type = 'square'; g.gain.value = 0; o.connect(g); g.connect(c.destination); o.start(); sesK = { c, o, g }; }
    sesK.f = f; if (f) sesK.o.frequency.value = f === 1 ? 2400 : f; sesK.g.gain.setTargetAtTime(f ? 0.05 : 0, sesK.c.currentTime, 0.004);
    if (sesK.c.state === 'suspended') sesK.c.resume();
  } catch (e) { /* ses çalınamıyor */ }
}
$('#baglan').onclick = robotaBaglan;
$('#simAc').onclick = simAc;
$('#bag').onclick = () => {
  if (araniyor) { denemeNo++; araniyor = null; yeniden = false; yenile(); return; }
  const tn = sim ? null : teshis();
  if (!robot.hat) { robotaBaglan(); return; }
  yaprak(`<h2>${sim ? 'Simülatör' : temiz(robot.hat.ad || 'Robot')}</h2><p>${sim ? 'Sanal robot, Arduino’ya yüklediğin yazılımın aynısını çalıştırır.' : robot.kor ? 'Bağlıyım ve komutlar gidiyor, ama robottan cevap gelmiyor. Sürüş, korna, melodi ve DUR çalışır; sensör isteyenler çalışmaz. Robotu kapatıp aç, HM-10’u soketine iyice bastır, pilleri kontrol et.' : mebo() ? `Mebo yazılımı ${robot.surum}. Gecikme ${robot.gecikme === null ? 'ölçülüyor' : robot.gecikme + ' ms'}. Yolda bozulan satır: ${robot.d.bozuk}.${robot.volt ? ` Besleme yaklaşık ${(robot.volt.mv / 1000).toFixed(1).replace('.', ',')} V${robot.volt.tavan < 255 ? ', zayıf olduğu için motor gücünü kısıyorum' : ''}.` : ''}` : 'Robot yalnız fabrika yazılımının cevabını verdi. Robotta Mebo varsa kapatıp aç ve yeniden bağlan.'}</p>${tn ? `<h3>Neden kopuyor?</h3><p class="ipucu" style="text-align:left;font-size:15px;margin-bottom:12px">${tn.y}</p>${sonKopma()}${tn.pil && !ayar.pil ? '<button class="buyuk ana" id="pilK">Gücü kıs, pili koru</button>' : ''}<button class="buyuk" id="gunS">Kopma günlüğünü sil</button>` : ''}<button class="buyuk" id="kes">Bağlantıyı kes</button>`);
  if ($('#pilK')) $('#pilK').onclick = () => { ayar.pil = true; ayarYaz(); yaprakKapat(); soyle('Tamam, motorları daha az zorlayacağım.', { sessiz: true }); };
  if ($('#gunS')) $('#gunS').onclick = () => { kopma = []; kopmaYaz(); yaprakKapat(); };
  $('#kes').onclick = () => { yaprakKapat(); ozelDur(); robot.kapat(); };
};
robot.on('koptu', async ({ neden, tur, volt }) => {
  const eskiTur = ozel && (ozel.tur === 'gez' || ozel.tur === 'hiper') ? ozel.tur : null;
  ozelDur(); laf = null; const c = sonCihaz, sagir = neden === 'sagir';
  radar.bitir(); $('#tara').disabled = false;
  if (neden === 'kapatildi') { arkaKur(); basNot('Robotun anahtarını ve telefonun Bluetooth’unu aç.'); yenile(); return; }
  if (!sagir) { titre(200); yuz.an('endise', 3); }
  if (neden === 'kopardin') { dunya.artan = 200; basNot('Bağlantıyı kopardın. Sanal robot kendi kendine durdu.'); yenile(); return; }
  basNot(tur === 'temel' ? 'Bağlantı koptu. Fabrika yazılımında robot kendisi durmaz, gerekirse anahtarından kapat.' : 'Bağlantı koptu. Robot kendini durdurur.');
  if (!c) return;
  if (!sagir) ilkTanisma = false; else if (!yeniden) ilkTanisma = true;
  if (!sagir) kopma.push({ t: Date.now(), neden, sure: Date.now() - baglandiT, hareket: Date.now() - sonHareket < 1200, volt }); kopmaYaz();
  const b = Date.now(), Y = sagir ? 'Robotu uyandırıyorum…' : 'Bağlantı koptu, geri bağlanıyorum…'; yeniden = true; devamTur = eskiTur;
  for (let i = 0; Date.now() - b < 180000; i++) {                 // ekran değişmeden, hemen ve ısrarla
    const no = denemeNo; araniyor = Y; yenile(); await bekle([120, 350, 700, 1200][i] || 2000);
    if (no !== denemeNo || robot.hat || !araniyor) { if (!robot.hat) yeniden = false; return; }
    if (await baglan(c.yeni(), Y, true)) { if (Date.now() - b > 10000) devamTur = null; return; }
  }
  yeniden = false; araniyor = null; arkaKur(); const t = teshis(); if (t) basNot(t.y); yenile();
});
robot.on('sifirlandi', () => { const k = kopma[kopma.length - 1]; if (k && Date.now() - k.t < 90000) k.sifir = true; else if (!sim) kopma.push({ t: Date.now(), neden: 'sifir', sifir: true, hareket: true }); kopmaYaz(); });
robot.on('duyuldu', () => { tanidikYaz(); arkaKur(); soyle('Seni duyuyorum!', { yuz: 'gulme', sessiz: true }); });
function tanidikYaz() { const k = robot.hat && robot.hat.kimlik; if (!k || sim || !mebo() || robot.kor) return; const l = depo.oku('tanidik', []); if (!l.includes(k)) depo.yaz('tanidik', [...l, k].slice(-20)); }
robot.on('hazir', () => {
  arkaKur(); tanidikYaz();
  if (yeniden && ilkTanisma) { yeniden = false; devamTur = null; } ilkTanisma = false;
  if (yeniden) {                                                 // kopmadan dönüş: selam yok, kaldığı yerden
    yeniden = false; const d = devamTur; devamTur = null; soyle('Geri geldim!', { yuz: 'gulme', sessiz: true });
    setTimeout(() => {
      const t = teshis(), n = kopma.filter((x) => Date.now() - x.t < 3e5).length;
      if (t && n >= 3 && Date.now() - (kopma.uyari || 0) > 3e5) { kopma.uyari = Date.now(); soyle('Çok kopuyoruz. Sol üstteki bağlantı düğmesine dokun, nedenini yazdım.', { yuz: 'endise', sure: 7000 }); }
      if (d && mebo() && !ozel && !robot.kilit && !robot.istek && !document.hidden) gez(d, true);
    }, 1200); return;
  }
  kisi.ilgi(); uyuyor = false; yuz.an('gulme', 1.8); titre(30);
  if (mebo() && !sim && parseFloat(robot.surum) < 4.1) { yaprak(`<h2>Robotun yazılımını yenile</h2><p>Robotta ${temiz(robot.surum)} var. Elini kovalama, hayvan sesleri ve masa kenarı koruması 4.1 ile geldi. HM-10’u çıkar, yeni mebo_robot.ino dosyasını yükle, modülü geri tak.</p><button class="buyuk ana" id="eskiT">Tamam</button>`); $('#eskiT').onclick = yaprakKapat; }
  if (mebo()) { const s = kisi.selam(); setTimeout(() => soyle(s, { yuz: 'mutlu' }), 500); }
  if (mebo() && !sim && !ayar.yonTamam) setTimeout(yonYaprak, 1800);
});
robot.on('olay', (k) => {
  if (k === 1) { ozelDur(); laf = null; titre(120); }
  if (k === 2 && robot.hat && !robot.istek) soyle('Bir an seni duyamadım, durdum.', { sessiz: true });
  if (k === 3) soyle('Çizgiyi kaybettim. Beni çizginin üstüne koy.', { yuz: 'endise' });
  if (k === 9) { robot.melodi(11); soyle('Elini kaybettim. Önüme tutarsan yine gelirim.', { yuz: 'endise', sessiz: true }); }
  if (k === 4) { ozelDur(); soyle('Sıkıştım, çıkamıyorum.', { yuz: 'endise' }); }
  if (k === 5) { radar.bitir(); soyle('Mesafe sensörüm cevap vermiyor. Kablosuna bakar mısın?', { yuz: 'endise' }); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden && robot.hat) { birak(); durdur(); } });
window.addEventListener('pagehide', () => { if (robot.hat) robot.dur(); });

/* ---------- sürüş kolu ---------- */
const kol = $('#kol'), topuz = $('#topuz'), iz = $('#kolIz'), tus = {};
let tutan = null, kx = 0, ky = 0, egik = null;
function kolYaz(x, y) {
  kx = x; ky = y; const R = (kol.clientWidth - 84) / 2, u = Math.hypot(x, y) * R;
  topuz.style.transform = `translate(${x * R}px,${-y * R}px)`;
  iz.style.width = u ? u + 42 + 'px' : 0; iz.style.transform = `rotate(${Math.atan2(-y, x)}rad)`;
}
function surYolla() {
  if (robot.kilit) return;
  const [l, r] = karistir(kx, ky, hizGucu());
  if ((l || r) && (ozel || robot.d.mod !== MOD.ELLE)) ozelDur(true);
  robot.sur(l, r); if (l || r) { kisi.ilgi(); uyuyor = false; yuz.bak(kx, -ky * 0.8); }
}
function kolKonum(e) {
  const r = kol.getBoundingClientRect(), R = (r.width - 84) / 2 || 1;
  let x = (e.clientX - r.left - r.width / 2) / R, y = -(e.clientY - r.top - r.height / 2) / R; const b = Math.hypot(x, y);
  if (b > 1) { x /= b; y /= b; } kolYaz(x, y); surYolla();
}
function birak() {
  tutan = null; kol.style.cursor = ''; topuz.style.transition = iz.style.transition = 'all .22s cubic-bezier(.2,1.6,.4,1)'; kolYaz(0, 0); yuz.bak(null);
  setTimeout(() => { if (tutan === null) topuz.style.transition = iz.style.transition = ''; }, 230);
  if (robot.istek) { robot.sur(0, 0); robot.gercek = [0, 0]; }
}
kol.addEventListener('pointerdown', (e) => {
  if (tutan !== null || robot.kilit) return; tutan = e.pointerId; e.preventDefault(); titre(8);
  try { kol.setPointerCapture(e.pointerId); } catch (h) { /* */ }
  topuz.style.transition = iz.style.transition = ''; if (egik) egik.sifir = null; else kolKonum(e);
});
kol.addEventListener('pointermove', (e) => { if (e.pointerId === tutan && !egik) kolKonum(e); });
for (const a of ['pointerup', 'pointercancel', 'lostpointercapture']) kol.addEventListener(a, (e) => { if (e.pointerId === tutan) birak(); });
window.addEventListener('blur', () => { for (const k in tus) delete tus[k]; if (tutan !== null || kx || ky) birak(); });

/* telefonu eğerek sürme: yalnızca kola basılı tutarken */
function egim(e) {
  if (!egik || e.beta === null || e.gamma === null) return; egik.var = true; if (tutan === null) return;
  const aci = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
  let x = e.gamma, y = -e.beta; if (aci === 90) { x = e.beta; y = e.gamma; } else if (aci === 270 || aci === -90) { x = -e.beta; y = -e.gamma; }
  if (!egik.sifir) egik.sifir = [x, y];
  const s = (v) => Math.max(-1, Math.min(1, v / 28)); let a = s(x - egik.sifir[0]), b = s(y - egik.sifir[1]); const u = Math.hypot(a, b); if (u > 1) { a /= u; b /= u; }
  kolYaz(a, b); surYolla();
}
$('#egD').onclick = async () => {
  if (egik) { window.removeEventListener('deviceorientation', egim); egik = null; birak(); yenile(); return; }
  try { if (window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission) await DeviceOrientationEvent.requestPermission(); } catch (e) { /* izin yoksa aşağıda anlaşılır */ }
  const b = egik = { sifir: null, var: false }; window.addEventListener('deviceorientation', egim); yenile();
  setTimeout(() => { if (egik === b && !b.var) { egik = null; window.removeEventListener('deviceorientation', egim); soyle('Bu cihazda eğim sensörü yok.', { sessiz: true }); } }, 900);
};
/* klavye */
const YON = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, 1], s: [0, -1], a: [-1, 0], d: [1, 0] };
function tuslar() { let x = 0, y = 0; for (const k in tus) { x += YON[k][0]; y += YON[k][1]; } x = Math.max(-1, Math.min(1, x)); y = Math.max(-1, Math.min(1, y)); if (x && y) { x *= 0.7; y *= 0.7; } if (!x && !y) birak(); else { kolYaz(x, y); surYolla(); } }
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' && e.target.type === 'text') return;
  if (e.key === 'Escape') { yaprakKapat(); return; }
  if (e.code === 'Space' && robot.hat) { e.preventDefault(); if (!e.repeat) acil(); return; }
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (e.repeat) { if (YON[k] && robot.hat) e.preventDefault(); return; }
  if (k === 'h') kornaBas(true);
  if (YON[k] && robot.hat && $('#perde').hidden && e.target.type !== 'range') { e.preventDefault(); tus[k] = 1; tuslar(); }
});
window.addEventListener('keyup', (e) => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (k === 'h') kornaBas(false); if (tus[k]) { delete tus[k]; tuslar(); } });

/* ---------- korna, kaydırıcılar, fren ---------- */
let kornaT = null; const kornaHz = () => (ayar.aktifBuzzer ? 0 : 2700);
function kornaBas(b) {
  if (b && kornaT === null && mebo()) { robot.korna(kornaHz(), 450); kornaT = setInterval(() => robot.korna(kornaHz(), 450), 220); yuz.an('gulme', 0.5); $('#korna').classList.add('acik'); }
  if (!b && kornaT !== null) { clearInterval(kornaT); kornaT = null; robot.korna(0, 0); $('#korna').classList.remove('acik'); }
  if (b && robot.tur === 'temel') soyle('Fabrika yazılımında korna yok.', { sessiz: true });
}
function basili(el, f) { el.addEventListener('pointerdown', (e) => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (h) { /* */ } f(true, e); }); for (const a of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(a, (e) => f(false, e)); }
basili($('#korna'), kornaBas);
function kaydirici(kutu, k, bicim, f) {
  const i = $(kutu + ' input'), d = $(kutu + ' .dolu'), y = $(kutu + ' em');
  const c = () => { const o = (i.value - i.min) / (i.max - i.min); d.style.width = 16 + o * 84 + '%'; y.textContent = bicim(+i.value); };
  i.value = ayar[k]; c(); i.oninput = () => { ayar[k] = +i.value; c(); if (f) f(); }; i.onchange = ayarYaz; return c;
}
const hizCiz = kaydirici('#hizKutu', 'hiz', (v) => '%' + v);
kaydirici('#gucKutu', 'guc', (v) => '%' + Math.round(v / 2.55), () => { if (!ozel && robot.d.mod >= 1 && robot.d.mod <= 3) { clearTimeout(gucT); gucT = setTimeout(() => robot.modBasla(robot.d.mod, ayar.guc), 300); } });
let gucT;
$('#frenD').onclick = () => { if (!mebo()) return; ayar.fren = !ayar.fren; ayarYaz(); titre(15); if (!ayar.fren) soyle('Freni kapattın. Artık önümü sen kolla.', { yuz: 'endise' }); yenile(); };

/* ---------- hayvan sesleri: robotun buzzer'ı + telefonun hoparlörü ---------- */
let sesC = null;
function hayvanSes(no) {
  robot.melodi(no); if (sim) return;
  if (no !== 10 && no !== 14 && no !== 9 && no !== 12) return;           // buzzer'ın çıkaramadığı kalın sesler telefondan
  try {
    const c = sesC = sesC || new (window.AudioContext || window.webkitAudioContext)(); if (c.state === 'suspended') c.resume(); const t = c.currentTime;
    const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(); f.type = 'lowpass';
    o.type = 'sawtooth'; o.connect(f); f.connect(g); g.connect(c.destination); l.connect(lg); lg.connect(g.gain); g.gain.value = 0; const sure = { 9: 0.4, 10: 0.85, 12: 1, 14: 1.3 }[no];
    if (no === 10) { o.frequency.value = 58; f.frequency.value = 520; l.frequency.value = 24; lg.gain.value = 0.16; g.gain.setTargetAtTime(0.17, t, 0.08); }
    if (no === 14) { o.frequency.setValueAtTime(62, t); o.frequency.linearRampToValueAtTime(88, t + 0.6); o.frequency.linearRampToValueAtTime(50, t + 1.3); f.frequency.value = 380; l.frequency.value = 31; lg.gain.value = 0.12; g.gain.setTargetAtTime(0.13, t, 0.2); }
    if (no === 12) { o.type = 'triangle'; o.frequency.setValueAtTime(320, t); o.frequency.linearRampToValueAtTime(620, t + 0.35); o.frequency.exponentialRampToValueAtTime(170, t + 1); f.frequency.value = 1400; lg.gain.value = 0; g.gain.setTargetAtTime(0.16, t, 0.09); }
    if (no === 9) { o.type = 'square'; o.frequency.setValueAtTime(260, t); f.type = 'bandpass'; f.frequency.value = 1700; l.type = 'square'; l.frequency.value = 7; lg.gain.value = 0.05; g.gain.setTargetAtTime(0.05, t, 0.02); }
    g.gain.setTargetAtTime(0, t + sure - 0.15, 0.06); lg.gain.setTargetAtTime(0, t + sure - 0.15, 0.05); o.start(t); l.start(t); o.stop(t + sure + 0.3); l.stop(t + sure + 0.3);
  } catch (e) { /* ses yoksa buzzer yeter */ }
}
/* rastgele robot cıvıltısı: her seferinde başka */
function civil(n) { let f = 900 + Math.random() * 900; for (let i = 0; i < n; i++) setTimeout(() => { if (!mebo() || robot.kilit) return; f = Math.max(500, Math.min(3400, f * (0.6 + Math.random() * 1.1))); robot.korna(Math.round(f), 50 + Math.round(Math.random() * 70)); }, i * 95); }
/* ekranda uçuşan kalpler */
function kalp(n) { if (yuz.sakin) return; const s = $('#sahne'); for (let i = 0; i < n && s.querySelectorAll('.kalp').length < 24; i++) { const e = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); e.setAttribute('viewBox', '0 0 24 24'); e.setAttribute('class', 'kalp'); e.innerHTML = '<path d="M12 21C5 15 2 12 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 4-3 7-10 13z"/>'; e.style.left = 12 + Math.random() * 72 + '%'; e.style.width = 20 + Math.random() * 26 + 'px'; e.style.animationDelay = i * 0.09 + 's'; e.addEventListener('animationend', () => e.remove()); s.appendChild(e); } }

/* dururken burnunun önünde el tutulursa her zaman mırlar */
let seviliyor = false, mirT = 0;
setInterval(() => {
  const bos = mebo() && !ozel && !robot.istek && !robot.kilit && robot.d.mod === 0 && robot.d.cm > 0 && robot.d.cm < 18;
  if (!bos) { if (seviliyor && kisi.mirBas && mirT - kisi.mirBas > 2500 && mebo() && !ozel && !robot.istek && !robot.kilit && robot.d.mod === 0) { seviliyor = false; sevincTuru(); } seviliyor = false; return; }
  if (!seviliyor && algi.oksama()) { seviliyor = true; uyuyor = false; kisi.sev(2); } if (seviliyor && Date.now() - mirT > 900) { if (Date.now() - (kisi.mirBas || 0) > 12000) { if (kisi.mirBas && Date.now() - kisi.mirBas < 40000) return; kisi.mirBas = Date.now(); } mirT = Date.now(); hayvanSes(10); kalp(1); }
}, 150);

/* ---------- jiroskop: telefon robotun üstündeyken gerçek dönüş ---------- */
let alfa0 = null, alfaTop = 0;
function jiroGeldi(a) { jiroAci = a; jiroT = Date.now(); }
function alfaGeldi(e) { if (e.alpha === null) return; if (alfa0 !== null) { let f = e.alpha - alfa0; if (f > 180) f -= 360; if (f < -180) f += 360; alfaTop -= f; } alfa0 = e.alpha; jiroGeldi(alfaTop); }
jiroOlayi((a) => jiroGeldi(-a));
setInterval(() => { if (ustte && sim && dunya) jiroGeldi(dunya.a * 180 / Math.PI); }, 20);
async function jiroAc(b) {
  jiroAci = null; if (an && an.jiro) an.jiro(b); else { window.removeEventListener('deviceorientation', alfaGeldi); alfa0 = null; if (b) { try { if (window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission) await DeviceOrientationEvent.requestPermission(); } catch (e) { /* */ } window.addEventListener('deviceorientation', alfaGeldi); } }
  ustte = b; if (!b) return true; for (let i = 0; i < 25 && jiroAci === null; i++) await bekle(50); if (jiroAci === null) { ustte = false; if (an && an.jiro) an.jiro(false); } return ustte;
}
function ustteCiz() { $('#ustte').setAttribute('aria-checked', String(ustte)); }
$('#ustte').onclick = async () => {
  if (ustte) { await jiroAc(false); ustteCiz(); return; }
  if (!mebo()) return; if (!(await jiroAc(true))) { soyle('Bu telefonda jiroskop yok.', { sessiz: true }); return; } ustteCiz();
  if (!ayar.ogrendi && !sim) ogrenYaprak();
};
/* telefon üstteyken birkaç dönüş yapıp süre-açı doğrusunu ve düz gitme ayarını kendisi bulur */
function ogrenYaprak() {
  yaprak('<h2>Dönüşümü öğreneyim</h2><p>Telefonu üstüme düz koy, kaymasın. Yere, boş bir yere bırak. Başlayınca 3 saniye bekler, sonra birkaç kez sağa sola dönerim.</p><button class="buyuk ana" id="ogB">Başla</button><button class="buyuk" id="ogK">Şimdi değil</button>');
  $('#ogK').onclick = yaprakKapat; $('#ogB').onclick = async () => { yaprakKapat(); if (!ustte && !(await jiroAc(true))) { soyle('Bu telefonda jiroskop yok.', { sessiz: true }); return; } ustteCiz(); ogren(); };
}
const ogren = () => yurut({ tur: 'program' }, async (is) => {
  is.yazi = 'Telefonu üstüme koy, başlıyorum…'; await uyu(is, 3000); is.yazi = 'Dönüşümü ölçüyorum.';
  const o = []; for (const ms of [110, 180, 280, 420]) for (const y of [1, -1]) { const a = jiroAci; robot.sureli(150 * y, -150 * y, ms); await uyu(is, ms + 480); o.push([Math.abs(jiroAci - a), ms]); }
  const g = o.filter((x) => x[0] > 6); if (g.length < 4) { soyle('Döndüğümü hissedemedim. Telefon gerçekten üstümde mi?', { yuz: 'endise' }); return; }
  const n = g.length, X = g.reduce((t, x) => t + x[0], 0) / n, Y = g.reduce((t, x) => t + x[1], 0) / n;
  const b = g.reduce((t, x) => t + (x[0] - X) * (x[1] - Y), 0) / g.reduce((t, x) => t + (x[0] - X) ** 2, 0), a = Y - b * X;
  if (!(b > 0.3 && b < 12)) { soyle('Ölçüm tutarsız çıktı. Telefon kaymış olabilir, bir daha deneyelim.', { yuz: 'endise' }); return; }
  ayar.donB = +b.toFixed(3); ayar.donA = Math.max(0, Math.min(200, Math.round(a)));
  ayar.ogrendi = true; ayarYaz(); robot.melodi(1); soyle('Öğrendim! Artık telefonu alsan da daha doğru dönerim.', { yuz: 'gulme' });
});

/* ---------- modlar ---------- */
const MODLAR = [
  { k: 'hiper', ad: 'Hiperaktif', a: 'Yerinde duramaz, fırlar, öter.', s: '<path d="M27 4L11 27h11l-3 17 18-25H25z" fill="currentColor"/>' },
  { k: 'gez', ad: 'Canlı Mebo', a: 'Gezer, koklar. Seslenip yönetebilirsin.', s: '<path class="yuru" d="M8 38c14 4 14-10 6-14S14 8 26 12s6 16 14 14"/><circle cx="8" cy="38" r="3" fill="currentColor"/><circle cx="40" cy="26" r="3" fill="currentColor"/>' },
  { k: 'cizgi', no: 1, ad: 'Çizgi izle', a: 'Beni çizginin üstüne koy.', s: '<path class="yuru" d="M10 42c0-14 28-8 28-20C38 12 20 14 20 6"/>' },
  { k: 'kac', no: 2, ad: 'Engelden kaç', a: '20 cm’de görür, döner.', s: '<rect x="17" y="5" width="22" height="13" rx="3" fill="currentColor"/><path class="yuru" d="M28 43V33c0-6-18-3-18-14v-7"/><path d="M4 17l6-6 6 6"/>' },
  { k: 'takip', no: 3, ad: 'Elini takip et', a: 'Elin nereye, ben oraya.', s: '<path d="M15 25V12a3 3 0 0 1 6 0v9V8a3 3 0 0 1 6 0v13-11a3 3 0 0 1 6 0v17c0 9-4 15-11 15-6 0-9-4-13-12-2-4 2-6 4-3z"/>' },
  { k: 'nobet', ad: 'Nöbet tut', a: 'Önünden geçen olursa öter.', s: '<path d="M4 24c10-16 30-16 40 0-10 16-30 16-40 0z"/><circle cx="24" cy="24" r="6" fill="currentColor"/>' },
];
$('#modlar').innerHTML = MODLAR.map((m) => `<button class="mod" data-m="${m.k}"><svg viewBox="0 0 48 48" stroke-width="3.5">${m.s}</svg><span><b>${m.ad}</b><small>${m.a}</small></span><em>Başlat</em></button>`).join('');
const modAcik = (m) => (m.no ? !ozel && robot.d.mod === m.no : !!ozel && ozel.tur === m.k);
function modCiz() {
  MODLAR.forEach((m) => { const b = $(`[data-m=${m.k}]`), a = modAcik(m); b.classList.toggle('acik', a); b.classList.toggle('kapali', !mebo()); const e = b.lastChild, y = a ? 'Durdur' : 'Başlat'; if (e.textContent !== y) e.textContent = y; });
  $$('#pist button').forEach((b) => b.setAttribute('aria-checked', String(+b.getAttribute('data-v') === +ayar.siyah)));
}
$$('#pist button').forEach((b) => { b.onclick = () => { ayar.siyah = b.getAttribute('data-v') === '1'; ayarYaz(); yenile(); }; });
function modAc(k) {
  const m = MODLAR.filter((x) => x.k === k)[0]; if (!mebo()) { soyle('Bunun için robota Mebo yazılımını yüklemen gerek.', { sessiz: true }); return; }
  if (robot.kilit) return; kisi.ilgi(); uyuyor = false; durdur();
  if (m.no) robot.modBasla(m.no, ayar.guc); else if (robot.d.cm === -1) soyle('Bunun için mesafe sensörüm çalışmalı.', { yuz: 'endise' }); else if (k === 'gez' || k === 'hiper') gez(k); else nobet();
}
$$('.mod').forEach((b) => { b.onclick = () => { const m = MODLAR.filter((x) => x.k === b.getAttribute('data-m'))[0]; titre(15); if (modAcik(m)) durdur(); else modAc(m.k); yenile(); }; });

/* ---------- uygulamanın yürüttüğü işler ---------- */
function ozelDur(surusVar) { if (ozel) { ozel.iptal = true; ozel = null; if (!surusVar) robot.dur(); } else if (surusVar && robot.d.mod !== MOD.ELLE) robot.durTekrar = 0; $$('.adimlar .simdi').forEach((x) => x.classList.remove('simdi')); if (uyg.getAttribute('data-sekme') === 'numara') numaraCiz(); }
const DUR = {}, BITTI = {};
async function uyu(is, ms) { const t = Date.now() + ms; while (Date.now() < t) { if (is.iptal || !robot.hat || robot.kilit) throw DUR; const k = is.kes && is.kes(); if (k) throw { tepki: k }; await bekle(Math.min(40, Math.max(1, t - Date.now()))); } if (is.iptal) throw DUR; }
async function yurut(is, f) {
  durdur(); ozel = is; is.iptal = false; yenile();
  let tam = false; try { await f(is); tam = true; } catch (e) { if (e !== DUR) console.error(e); }
  if (ozel === is) { ozel = null; robot.dur(); if (uyg.getAttribute('data-sekme') === 'numara') numaraCiz(); yenile(); }
  return tam;
}
const donMs = (der) => Math.max(20, Math.min(1500, Math.round(sim ? der * 2.585 : ayar.donA + ayar.donB * der)));
const jiroVar = () => ustte && jiroAci !== null && Date.now() - jiroT < 400;
async function don(is, yon, der) {
  yuz.bak(yon, 0);
  try {
    if (!jiroVar()) { const ms = donMs(der); robot.sureli(150 * yon, -150 * yon, ms); await uyu(is, ms + 260); return; }
    const hedef = is.yon === undefined ? jiroAci + yon * der : (is.yon += yon * der);           // hata adımdan adıma birikmez
    for (let i = 0; i < 9; i++) {
      const k = hedef - jiroAci; if (Math.abs(k) < 3) break;
      const ms = Math.max(ayar.donA + 8, donMs(Math.abs(k) * (Math.abs(k) > 60 ? 0.88 : 0.95))), y = k > 0 ? 1 : -1;
      robot.sureli(150 * y, -150 * y, ms); await uyu(is, ms + 330);
    }
  } finally { yuz.bak(null); }
}
const gucu = (h) => (h > 0 ? 230 : h < 0 ? 115 : hizGucu());
/* belli mesafe: önünde görebildiği bir şey varsa sensörle gerçekten ölçer, yoksa öğrendiği hızla tahmin eder */
async function yol(is, yon, cm) {
  const g = 160; await uyu(is, 200); const c0 = robot.d.cm, olc = c0 > 0 && (yon > 0 ? c0 - cm >= 10 && c0 < 250 : c0 + cm < 250), b = Date.now(), en = cm / (ayar.cmSn * g) * 1000;
  if (yon > 0 && c0 > 0 && c0 - cm < ayar.frenCm + 2 && ayar.fren && c0 - cm < 10) soyle(`Önümde ${c0} santim var, gidebildiğim kadar gidiyorum.`, { sessiz: true });
  const h = jiroVar() ? jiroAci : null; let son = c0;
  while (Date.now() - b < (olc ? en * 2.2 + 600 : en)) {
    if (olc) { son = robot.d.cm; if (son > 0 && (yon > 0 ? c0 - son : son - c0) >= cm - 3) break; }
    if (yon > 0 && robot.d.engel && ayar.fren) break;
    const e = h === null ? 0 : Math.max(-40, Math.min(40, (jiroAci - h) * 3.5)); robot.sur(Math.round(g * yon - e), Math.round(g * yon + e)); await uyu(is, 40);
  }
  const t = Date.now() - b; robot.sur(0, 0); robot.gercek = [0, 0]; await uyu(is, 350);
  const git1 = Math.abs(robot.d.cm - c0); if (olc && !sim && robot.d.cm > 0 && git1 > 20 && t > 500) { const k = git1 / (t / 1000) / g; if (k > 0.05 && k < 0.6) { ayar.cmSn = +(ayar.cmSn * 0.5 + k * 0.5).toFixed(3); depo.yaz('ayar', ayar); } }
}
async function git(is, yon, sn, hiz) {
  const g = gucu(hiz);
  if (jiroVar()) {                                             // yönünü jiroskopla koruyarak dümdüz git
    const h = is.yon === undefined ? jiroAci : is.yon, b = Date.now() + sn * 1000;
    while (Date.now() < b) { const e = Math.max(-45, Math.min(45, (jiroAci - h) * 3.5)); robot.sur(Math.round(g * yon - e), Math.round(g * yon + e)); await uyu(is, 45); }
  } else if (sn <= 1.5) { robot.sureli(g * yon, g * yon, Math.round(sn * 1000)); await uyu(is, sn * 1000 + 180); return; }   // süreyi robot tutar: her kenar eşit
  else { robot.sur(g * yon, g * yon); await uyu(is, sn * 1000); }
  robot.sur(0, 0); robot.gercek = [0, 0]; await uyu(is, 180); }
/* hayvan gibi dönüş: her seferinde başka hızda, bazen fazla kaçırıp düzelterek */
async function cevir(is, yon, der, guc) {
  const p = guc || [120, 140, 165, 195, 225][Math.floor(Math.random() * 5)], ms = (d) => Math.max(45, Math.min(1500, Math.round(donMs(Math.min(360, d)) * 150 / p)));
  yuz.bak(yon, 0); try { const t = ms(der); robot.sureli(p * yon, -p * yon, t); await uyu(is, t + 70); if (der > 40 && Math.random() < 0.25) { robot.sureli(-130 * yon, 130 * yon, 60); await uyu(is, 120); } } finally { yuz.bak(null); }
}
const beden = {
  uyu, don, cevir, yakin: () => (ayar.fren ? ayar.frenCm + 3 : 12), sureli: (l, r, ms) => robot.sureli(l, r, ms), ses: hayvanSes, titre, dur: () => robot.dur(), cm: () => robot.d.cm, modu: () => robot.d.mod, algi,
  sur: (l, r) => robot.sur(Math.round(l), Math.round(r)), civil, kalp, mod: (n, g) => robot.modBasla(n, g), yuz: (i) => { if (ozel) ozel.ifade = i; }, sev: () => { kisi.sev(1); },
};
const gez = (t, devam) => yurut({ tur: t || 'gez' }, (is) => yasa(beden, is, t === 'hiper' ? 'hiper' : 'canli', devam));
const canliMi = () => !!ozel && (ozel.tur === 'gez' || ozel.tur === 'hiper');
const sevincTuru = () => { if (ozel && ozel.sevildi) ozel.sevildi(); else if (mebo() && !robot.kilit && !ozel && robot.d.mod === 0) yurut({ tur: 'gez' }, (is) => sevinc(beden, is, 7000)); };
const nobet = () => yurut({ tur: 'nobet', sayi: 0 }, async (is) => {
  soyle('Nöbetteyim. Önümden kimse geçemez.'); is.yazi = 'Önüme bakıp ezberliyorum.'; await uyu(is, 2500);
  const o = []; for (let i = 0; i < 9; i++) { o.push(robot.d.cm || 300); await uyu(is, 120); } o.sort((a, b) => a - b); const taban = Math.min(300, o[4]); let k = 0;
  is.yazi = 'Nöbetteyim.';
  for (;;) {
    const c = robot.d.cm; if (c < 0) { soyle('Sensörüm sustu, nöbeti bıraktım.', { yuz: 'endise' }); throw DUR; }
    k = c > 0 && c < taban - Math.max(12, taban * 0.12) ? k + 1 : 0;
    if (k >= 3) { is.sayi++; is.yazi = `Nöbetteyim. ${is.sayi} kez biri geçti.`; titre(200); yuz.an('engel', 2.5); soyle(`Hey! Kim var orada? ${c} santim önümde.`); for (let i = 0; i < 3; i++) { robot.korna(kornaHz(), 220); await uyu(is, 340); } await uyu(is, 2600); k = 0; }
    await uyu(is, 100);
  }
});

/* ---------- numaralar ve programlar ---------- */
const HAZIR = [
  { ad: 'Dans', k: 'dans', adim: [{ t: 'melodi', no: 5 }, { t: 'don', y: 1, der: 45 }, { t: 'don', y: -1, der: 90 }, { t: 'don', y: 1, der: 45 }, { t: 'don', y: 1, der: 360 }, { t: 'melodi', no: 6 }, { t: 'don', y: -1, der: 45 }, { t: 'don', y: 1, der: 45 }] },
  { ad: 'Kare', k: 'kare', adim: [1, 2, 3, 4].reduce((a) => a.concat([{ t: 'git', y: 1, sn: 1 }, { t: 'don', y: 1, der: 90 }]), []) },
  { ad: 'Selam', k: 'selam', adim: [{ t: 'melodi', no: 0 }, { t: 'don', y: 1, der: 20 }, { t: 'don', y: -1, der: 40 }, { t: 'don', y: 1, der: 20 }] },
  { ad: 'Topaç', k: 'topac', adim: [{ t: 'don', y: 1, der: 360 }, { t: 'don', y: -1, der: 360 }, { t: 'melodi', no: 3 }] },
];
let programlar = depo.oku('program', []);
const BLOK = [
  ['İleri 1 sn', { t: 'git', y: 1, sn: 1 }], ['Geri 1 sn', { t: 'git', y: -1, sn: 1 }], ['Engele kadar git', { t: 'engel' }],
  ['Sola dön', { t: 'don', y: -1, der: 90 }], ['Sağa dön', { t: 'don', y: 1, der: 90 }], ['Arkaya dön', { t: 'don', y: 1, der: 180 }],
  ['1 sn bekle', { t: 'bekle', sn: 1 }], ['Korna', { t: 'korna' }], ['Havla', { t: 'ses', no: 13, ad: 'Havla' }], ['Kuyruk salla', { t: 'salla' }], ['Zıpla', { t: 'zipla' }], ['Cıvılda', { t: 'civil' }],
];
const adimAd = (a) => ({ git: () => `${a.y > 0 ? 'İleri' : 'Geri'} ${a.sn} sn`, don: () => (a.der === 180 ? 'Arkaya dön' : a.der !== 90 ? `${a.y > 0 ? 'Sağa' : 'Sola'} ${a.der}°` : a.y > 0 ? 'Sağa dön' : 'Sola dön'), engel: () => 'Engel görene kadar git', bekle: () => `${a.sn} sn bekle`, korna: () => 'Korna', yol: () => `${a.y > 0 ? 'İleri' : 'Geri'} ${a.cm} cm`, kavis: () => 'Daire', soyle: () => '“' + a.metin + '”', ses: () => a.ad, civil: () => 'Cıvılda', salla: () => 'Kuyruk salla', zipla: () => 'Zıpla', olu: () => 'Ölü taklidi', kokla: () => 'Kokla', mod: () => ['', 'Çizgi izle', 'Engelden kaç', 'Elini takip et'][a.no] + (a.sn ? ` ${a.sn} sn` : ''), yasa: () => (a.tempo === 'hiper' ? 'Hiperaktif' : 'Canlı Mebo') + (a.sn ? ` ${a.sn} sn` : ''), tara: () => 'Etrafı tara', azar: () => 'Vazgeç', ev: () => 'Eve dön', numara: () => 'Numara', melodi: () => 'Melodi', sur: () => 'Kayıtlı sürüş' }[a.t] || (() => '?'))();
async function kos(p) {
  if (!mebo() || robot.kilit) { if (!mebo()) soyle('Bunun için robota Mebo yazılımını yüklemen gerek.', { sessiz: true }); return; }
  kisi.ilgi(); uyuyor = false;
  return yurut({ tur: 'program', p }, async (is) => {
    do {
      if (jiroVar()) is.yon = jiroAci;                         // bütün program aynı pusulaya göre
      for (let i = 0; i < p.adim.length; i++) {
        const a = p.adim[i]; if (a.t !== 'sur') is.yazi = p.k ? null : adimAd(a);
        $$('.adimlar li').forEach((x, n) => x.classList.toggle('simdi', n === i));
        if (a.t === 'numara') { const h = HAZIR.filter((x) => x.k === a.no)[0]; p = Object.assign({}, p, { adim: p.adim.slice(0, i).concat(h.adim, p.adim.slice(i + 1)) }); i--; continue; }
        if (a.t === 'git') await git(is, a.y, a.sn, a.hiz);
        else if (a.t === 'don') await don(is, a.y, a.der);
        else if (a.t === 'bekle') await uyu(is, a.sn * 1000);
        else if (a.t === 'azar') { yuz.an('endise', 2.2); hayvanSes(11); soyle(['Tamam, gitmiyorum.', 'Özür dilerim.', 'Peki, başka yere bakayım.'][Math.floor(Math.random() * 3)], { sessiz: true }); robot.sureli(-170, -170, 260); await uyu(is, 330); await cevir(is, Math.random() < 0.5 ? 1 : -1, 180, 170); await git(is, 1, 0.5); }
        else if (a.t === 'ev') { const x = harita.x, y = harita.y, u = Math.hypot(x, y); if (u < 15) { soyle('Zaten başladığım yerdeyim.'); } else { let f = (Math.atan2(-x, y) - harita.a) * 180 / Math.PI; f = ((f + 180) % 360 + 360) % 360 - 180; soyle('Başladığım yere dönüyorum. Yerimi tahminen biliyorum.', { sessiz: true }); if (Math.abs(f) > 8) await don(is, f > 0 ? 1 : -1, Math.abs(f)); await yol(is, 1, Math.min(300, u)); } }
        else if (a.t === 'yol') await yol(is, a.y, a.cm);
        else if (a.t === 'kavis') await kavis(beden, is, a.y, a.sn, Math.max(150, hizGucu()));
        else if (a.t === 'soyle') { soyle(a.metin[0].toLocaleUpperCase('tr') + a.metin.slice(1), { yuz: 'gulme' }); await uyu(is, Math.max(1200, a.metin.length * 80)); }
        else if (a.t === 'ses') { if (a.yuz) yuz.an(a.yuz, 1.4); hayvanSes(a.no); await uyu(is, { 10: 850, 12: 1200, 11: 1200 }[a.no] || 420); }
        else if (a.t === 'civil') { civil(7); await uyu(is, 800); }
        else if (a.t === 'salla') { hayvanSes(6); await sallan(beden, is, 4); }
        else if (a.t === 'zipla') { hayvanSes(15); await zipla(beden, is, 3); }
        else if (a.t === 'olu') { hayvanSes(11); await don(is, 1, 60); yuz.an('uyku', 3.2); await uyu(is, 3200); hayvanSes(15); yuz.an('gulme', 1.5); await sallan(beden, is, 2); }
        else if (a.t === 'kokla') { yuz.an('kokla', 1.8); hayvanSes(9); await uyu(is, 700); hayvanSes(9); await uyu(is, 700); }
        else if (a.t === 'mod') { if (a.no !== 1 && robot.d.cm === -1) { soyle('Mesafe sensörüm çalışmıyor, bunu yapamam.', { yuz: 'endise' }); throw DUR; } robot.modBasla(a.no, ayar.guc); const b = Date.now(); while ((!a.sn || Date.now() - b < a.sn * 1000) && (robot.d.mod === a.no || Date.now() - b < 1000)) await uyu(is, 80); robot.dur(); await uyu(is, 250); }
        else if (a.t === 'yasa') { const alt = Object.create(null), b = Date.now(); alt.t = a; await Promise.race([yasa(Object.assign({}, beden, { uyu: async (x, ms) => { await uyu(is, ms); if (a.sn && Date.now() - b > a.sn * 1000) throw BITTI; if (is.kes2) { const k = is.kes2(); if (k) throw { tepki: k }; } } }), { set kes(f) { is.kes2 = f; }, get kes() { return is.kes2; }, set yazi(v) { is.yazi = v; } }, a.tempo)]).catch((e) => { if (e !== BITTI) throw e; }); is.kes2 = null; robot.dur(); await uyu(is, 200); }
        else if (a.t === 'tara') { taraT = Date.now(); radar.basla(ADIM); robot.tara(ADIM, donMs(30), 150); await uyu(is, 900); while (robot.d.mod === MOD.TARAMA) await uyu(is, 80); await uyu(is, 1500); }
        else if (a.t === 'korna') { robot.korna(kornaHz(), 350); await uyu(is, 500); }
        else if (a.t === 'melodi') { robot.melodi(a.no); await uyu(is, p.k === 'dans' ? 250 : 700); }
        else if (a.t === 'sur') { robot.sur(a.l, a.r); robot.gercek = [a.l, a.r]; if (a.korna) robot.korna(kornaHz(), a.ms + 80); await uyu(is, a.ms); }
        else if (a.t === 'engel') {
          if (robot.d.cm === -1) { soyle('Mesafe sensörüm çalışmıyor, bu adımı yapamam.', { yuz: 'endise' }); throw DUR; }
          const g = Math.min(180, hizGucu()), b = Date.now(); robot.sur(g, g);
          while (!(robot.d.cm > 0 && robot.d.cm <= (a.cm || ayar.frenCm + 4)) && !(robot.d.engel && ayar.fren) && Date.now() - b < 15000) await uyu(is, 40);
          robot.sur(0, 0); robot.gercek = [0, 0]; await uyu(is, 250);
        }
      }
      robot.sur(0, 0); await uyu(is, 150);
    } while (p.dongu);
  });
}
const SIL = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>', KALEM = '<svg viewBox="0 0 24 24"><path d="M4 20l1-4L16 5l3 3L8 19z"/></svg>';
function numaraCiz() {
  const p = ozel && ozel.p;
  $('#hazirlar').innerHTML = HAZIR.map((h, i) => `<button data-i="${i}" class="${p === h ? 'acik' : ''}">${h.ad}</button>`).join('');
  $$('#hazirlar button').forEach((b) => { b.onclick = () => { const h = HAZIR[+b.getAttribute('data-i')]; if (ozel && ozel.p === h) durdur(); else kos(h); numaraCiz(); }; });
  $('#programlar').innerHTML = programlar.map((x, i) => `<div class="prog ${p === x ? 'acik' : ''}"><button data-i="${i}">${temiz(x.ad)}<small>${x.kayit ? `${(x.adim.reduce((t, a) => t + a.ms, 0) / 1000).toFixed(0)} sn kayıt` : x.adim.length + ' adım'}${x.dongu ? ', sürekli' : ''}. ${p === x ? 'Durdurmak için dokun' : 'Çalıştırmak için dokun'}</small></button><button class="kucuk" data-d="${i}" aria-label="Düzenle">${KALEM}</button><button class="kucuk" data-s="${i}" aria-label="Sil">${SIL}</button></div>`).join('');
  $$('#programlar [data-i]').forEach((b) => { b.onclick = () => { const x = programlar[+b.getAttribute('data-i')]; if (ozel && ozel.p === x) durdur(); else kos(x); numaraCiz(); }; });
  $$('#programlar [data-s]').forEach((b) => { b.onclick = () => { const i = +b.getAttribute('data-s'), x = programlar[i]; yaprak(`<h2>“${temiz(x.ad)}” silinsin mi?</h2><button class="buyuk ana" id="silE">Sil</button><button class="buyuk" id="silH">Vazgeç</button>`); $('#silE').onclick = () => { if (ozel && ozel.p === x) durdur(); programlar.splice(i, 1); depo.yaz('program', programlar); yaprakKapat(); numaraCiz(); }; $('#silH').onclick = yaprakKapat; }; });
  $$('#programlar [data-d]').forEach((b) => { b.onclick = () => blokYaprak(+b.getAttribute('data-d')); });
  $('#kaydet').className = kayit ? 'acik' : ''; $('#kaydet').textContent = kayit ? 'Kaydı bitir' : 'Sürüşü kaydet';
}
/* sürüş kaydı: 100 ms'lik örnekler, aynı olanlar birleştirilir */
let kayit = null;
$('#kaydet').onclick = () => {
  if (!mebo()) return;
  if (kayit) { clearInterval(kayit.t); const a = kayit.a; kayit = null; while (a.length && !a[0].l && !a[0].r && !a[0].korna) a.shift(); while (a.length && !a[a.length - 1].l && !a[a.length - 1].r) a.pop(); if (a.length) { programlar.push({ ad: 'Sürüş ' + (programlar.length + 1), kayit: true, adim: a }); depo.yaz('program', programlar); soyle('Ezberledim. İstersen tekrar yaparım.', { yuz: 'gulme' }); } else soyle('Hiç hareket etmedik ki.', { sessiz: true }); numaraCiz(); return; }
  durdur(); const a = []; kayit = { a, t: setInterval(() => { if (!robot.hat || a.length > 1500) { $('#kaydet').onclick(); return; } const [l, r] = robot.istek ? robot.gercek : [0, 0], k = kornaT !== null, s = a[a.length - 1]; if (s && s.l === l && s.r === r && !!s.korna === k) s.ms += 100; else a.push({ t: 'sur', l, r, ms: 100, korna: k || undefined }); }, 100) };
  sekme('sur'); soyle('Kaydediyorum. Sür, bitince Numara’dan durdur.', { sure: 4000 });
};
$('#yazF').onsubmit = (e) => { e.preventDefault(); const i = $('#yazI'), m = i.value.trim(); if (!m || !robot.hazir()) return; i.value = ''; i.blur(); if (/^dur\b/i.test(m)) { durdur(); soyle('Durdum.'); } else emir(m); };
$('#yazN').onclick = () => { yaprak('<h2>Neler diyebilirsin?</h2><p>Konuş düğmesiyle söyle ya da buraya yaz. Bir örneğe dokunursan hemen yapar.</p>' + ORNEK.map((o) => `<button class="cihaz">${o}</button>`).join('')); $$('#yaprak .cihaz').forEach((b) => { b.onclick = () => { yaprakKapat(); if (mebo()) emir(b.textContent); }; }); };
const ORNEK = ['İleri git, sonra sağa dön ve havla', '40 santim geri gel, iki tur at', 'Duvara 30 santim kalana kadar git', 'Küçük bir kare çiz, sonra dans et', 'Yıldız çiz', 'Hızlı koş, zıpla, kuyruk salla', 'On saniye hiperaktif ol, sonra ölü taklidi yap', 'Üç kere cıvılda ve merhaba millet de', 'Etrafına bak', 'Ölü taklidi yap', 'Bunun adı fırtına olsun', 'Bir daha yap'];
$('#yeniBlok').onclick = () => blokYaprak(-1);
function blokYaprak(i) {
  const p = i < 0 ? { ad: 'Program ' + (programlar.length + 1), adim: [], dongu: false } : JSON.parse(JSON.stringify(programlar[i]));
  yaprak(`<h2>${p.kayit ? 'Kaydı düzenle' : 'Blokla yaz'}</h2><p>${p.kayit ? 'Adını değiştir ya da sürekli tekrarlat.' : 'Bloklara dokun, sırayla dizilsin.'}</p><input type="text" id="pad" maxlength="24" aria-label="Ad" value="${temiz(p.ad)}"><ol class="adimlar" id="adimlar"></ol>${p.kayit ? '' : `<div class="ekle">${BLOK.map((b, n) => `<button data-b="${n}">${b[0]}</button>`).join('')}</div>`}<button class="satir" id="dongu" role="switch" style="margin-top:10px"><span>Sürekli tekrarla</span><i class="sw"></i></button><button class="buyuk" id="pdene">Dene</button><button class="buyuk ana" id="pkaydet">Kaydet</button>`);
  const ciz = () => { if (!p.kayit) { $('#adimlar').innerHTML = p.adim.map((a, n) => `<li><span>${adimAd(a)}</span><button class="kucuk" data-x="${n}" aria-label="Çıkar">${SIL}</button></li>`).join(''); $$('#adimlar [data-x]').forEach((b) => { b.onclick = () => { p.adim.splice(+b.getAttribute('data-x'), 1); ciz(); }; }); } $('#dongu').setAttribute('aria-checked', String(!!p.dongu)); $('#pdene').disabled = $('#pkaydet').disabled = !p.adim.length; };
  $$('.ekle button').forEach((b) => { b.onclick = () => { if (p.adim.length < 60) p.adim.push(Object.assign({}, BLOK[+b.getAttribute('data-b')][1])); titre(8); ciz(); }; });
  $('#dongu').onclick = () => { p.dongu = !p.dongu; ciz(); };
  $('#pdene').onclick = () => { if (ozel && ozel.p === p) durdur(); else kos(p); };
  $('#pkaydet').onclick = () => { durdur(); p.ad = $('#pad').value.trim() || p.ad; if (i < 0) programlar.push(p); else programlar[i] = p; depo.yaz('program', programlar); yaprakKapat(); numaraCiz(); };
  ciz();
}
/* piyano */
const NOTA = [['Do', 523], ['Re', 587], ['Mi', 659], ['Fa', 698], ['Sol', 784], ['La', 880], ['Si', 988], ['Do', 1047]];
$('#piyano').innerHTML = NOTA.map((n, i) => `<button data-n="${i}">${n[0]}</button>`).join('');
$$('#piyano button').forEach((b) => basili(b, (bas) => { if (bas === b.classList.contains('acik')) return; b.classList.toggle('acik', bas); if (bas) { robot.korna(NOTA[+b.getAttribute('data-n')][1], 900); yuz.an('gulme', 0.6); } else robot.korna(0, 0); }));

/* ---------- sensör ekranı ---------- */
const gecmis = []; let sonOlcu = 0;
robot.on('veri', (d) => {
  if (d.sol || d.sag) sonHareket = Date.now();
  harita.ekle(d, { cmSn: sim ? 0.225 : ayar.cmSn, donB: sim ? 2.585 : ayar.donB, jiro: jiroVar() ? jiroAci : null });
  algi.ekle(d); if (sesliOku && !ses.konusuyor && Date.now() - okuT > 3500) { const y = algi.anlat(); if (y && y.replace(/\d+/g, '') !== okuSon.replace(/\d+/g, '') || Date.now() - okuT > 9000) { okuT = Date.now(); okuSon = y; ses.konus(y); } }
  const s = Date.now(); if (s - sonOlcu > 180) { sonOlcu = s; gecmis.push(d.cm); if (gecmis.length > 110) gecmis.shift(); }
  if ((d.sol || d.sag) && d.mod !== MOD.TARAMA) radar.hareket();
  if (radar.taraniyor && d.mod !== MOD.TARAMA && s - taraT > 1500) { radar.bitir(); if (radar.nokta.length < radar.adim) radar.hareket(); }
});
let sesliOku = false, okuT = 0, okuSon = '', taraT = 0;
$('#oku').onclick = () => { if (!mebo()) return; sesliOku = !sesliOku; okuT = 0; okuSon = ''; $('#oku').className = sesliOku ? 'acik' : ''; $('#oku').textContent = sesliOku ? 'Okumayı bitir' : 'Sesli oku'; if (!sesliOku) ses.sus(); };
const cizgiAnlat = (c) => (c === 0 ? 'Altımda çizgi yok.' : c === 7 ? 'Üç çizgi sensörüm de çizgi görüyor.' : c === 2 ? 'Çizgi tam ortamda.' : c & 4 ? 'Çizgi solumda kalıyor.' : c & 1 ? 'Çizgi sağımda kalıyor.' : '');
const ADIM = 12;
function tara() { if (!mebo()) return; durdur(); taraT = Date.now(); radar.basla(ADIM); robot.tara(ADIM, donMs(30), 150); sekme('sensor'); }
$('#tara').onclick = () => { if (robot.d.mod === MOD.TARAMA) durdur(); else tara(); };
robot.on('tarama', ({ adim, cm }) => {
  if (adim >= 0) { radar.ekle(adim, cm); yuz.ping(); const a = (adim / ADIM) * Math.PI * 2; yuz.bak(Math.sin(a), 0); return; }
  radar.bitir(); yuz.bak(null);
  const o = radar.nokta.map((c, i) => [c || 999, i]).sort((a, b) => a[0] - b[0])[0]; if (!o) return;
  const yer = ['önümde', 'sağ önümde', 'sağımda', 'sağımda', 'sağımda', 'sağ arkamda', 'arkamda', 'sol arkamda', 'solumda', 'solumda', 'solumda', 'sol önümde'][o[1]];
  soyle(o[0] > 200 ? 'Etrafım bomboş.' : `En yakın şey ${yer}, ${o[0]} santim.`, { yuz: 'mutlu' });
});
function sensorCiz() {
  const d = robot.d; $('#tara').disabled = !mebo() || robot.kilit; const y = d.mod === MOD.TARAMA ? 'Durdur' : 'Etrafı tara'; if ($('#tara').textContent !== y) $('#tara').textContent = y;
  if (mebo()) $('#gordum').textContent = d.sol || d.sag ? `Hareket halindeyim. Önüm ${d.cm > 0 ? d.cm + ' santim' : d.cm === 0 ? 'açık' : 'belirsiz'}.` : algi.anlat() + ' ' + cizgiAnlat(d.cizgi);
  $$('#cizgi i').forEach((e, i) => e.classList.toggle('v', !!(d.cizgi & (4 >> i))));
  [d.sol, d.sag].forEach((g, i) => { const e = $$('#motor i')[i]; e.style.left = g < 0 ? 50 + g / 5.1 + '%' : '50%'; e.style.width = Math.max(1, Math.abs(g) / 5.1) + '%'; });
}
function grafikCiz() {
  const c = $('#grafik'), o = window.devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight; if (!W) return;
  if (c.width !== Math.round(W * o)) { c.width = Math.round(W * o); c.height = Math.round(H * o); }
  const x = c.getContext('2d'); x.setTransform(o, 0, 0, o, 0, 0); x.clearRect(0, 0, W, H); const Y = (v) => H - 4 - (Math.min(200, v || 200) / 200) * (H - 14);
  x.fillStyle = '#EEF2F9'; x.fillRect(0, Y(ayar.frenCm), W, H - Y(ayar.frenCm)); x.fillStyle = '#53607D'; x.font = '500 11px Rubik,sans-serif'; x.fillText('200 cm', 0, 10);
  x.beginPath(); let v = false; gecmis.forEach((g, i) => { const px = W - (gecmis.length - 1 - i) * (W / 109); if (g < 0) { v = false; return; } x[v ? 'lineTo' : 'moveTo'](px, Y(g)); v = true; }); x.lineWidth = 3; x.lineJoin = x.lineCap = 'round'; x.strokeStyle = '#17223B'; x.stroke();
}
let kareT = performance.now();
(function kare(t) { requestAnimationFrame(kare); const dt = Math.min(0.1, Math.max(0, (t || kareT) - kareT) / 1000); kareT = t || kareT; try { if (uyg.getAttribute('data-sekme') === 'sensor') { radar.ciz(robot.d.cm, dt); grafikCiz(); } if (odaAcik) { if (sim && sahne) sahne.ciz(); else harita.ciz(); } } catch (e) { if (!kare.h) { kare.h = 1; console.error(e); } } yuz.hedef.ses = ses.konusuyor ? 1 : 0; })();

/* park sesi */
let parkT = 0;
setInterval(() => { const c = robot.d.cm; if (!ayar.park || !mebo() || ozel || kornaT !== null || !(c > 0 && c < 60) || !robot.istek || robot.istek[0] + robot.istek[1] <= 0) return; if (Date.now() - parkT > Math.max(110, c * 14)) { parkT = Date.now(); robot.korna(kornaHz(), 60); } }, 50);

/* ---------- simülatör görünümü ---------- */
let odaAcik = false;
function odaGoster(b) { if (b === odaAcik) return; odaAcik = b; $('#oda').hidden = !b; $('#yuz').style.visibility = b ? 'hidden' : ''; }
$('#simGor').onclick = () => odaGoster(!odaAcik);
$('#simPist').onclick = () => { if (!sim) { harita.sil(); return; } durdur(); dunya.pisteKoy(); odaGoster(true); };
$('#simKopar').onclick = () => { const h = robot.hat; if (h && h.kopar) { odaGoster(true); h.kopar(); } };

/* ---------- Mebo'ya dokunma, sevme, konuşma ---------- */
let sevme = null; const yz = $('#yuz');
yz.addEventListener('pointerdown', (e) => { sevme = { x: e.clientX, y: e.clientY, yol: 0, t: Date.now() }; });
yz.addEventListener('pointermove', (e) => { const r = yz.getBoundingClientRect(); if (robot.hat && !robot.istek && !robot.kilit) yuz.bak(Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / (r.width / 2))), Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 2) / (r.height / 2)))); if (!sevme) return; sevme.yol += Math.hypot(e.clientX - sevme.x, e.clientY - sevme.y); sevme.x = e.clientX; sevme.y = e.clientY; if (sevme.yol > 260 && robot.hazir() && !robot.kilit) { sevme.yol = 0; sevme.sevdi = true; yuz.an('sevgi', 1.6); titre(12); kalp(3); if (Date.now() - (kisi.sevT || 0) > 1100) { if (Date.now() - (kisi.sevT || 0) > 6000) kisi.sevN = 0; kisi.sevT = Date.now(); kisi.sevN = (kisi.sevN || 0) + 1; kisi.sev(2); if (kisi.sevN >= 3) { kisi.sevN = 0; sevincTuru(); } else { hayvanSes([10, 6][kisi.sevN - 1] || 6); soyle(['Çok iyi geldi.', 'Biraz daha!', 'Gıdıklanıyorum!', 'Hep böyle yap.'][Math.floor(Math.random() * 4)], { sessiz: !!ozel }); } } } });
for (const a of ['pointerup', 'pointercancel', 'pointerleave']) yz.addEventListener(a, () => { if (!robot.istek) yuz.bak(null); if (a !== 'pointerup' && sevme && a !== 'pointercancel') sevme = null; });
yz.addEventListener('click', () => {
  if (sevme && sevme.sevdi) { sevme = null; return; } sevme = null;
  if (!robot.hat) { yuz.an('uykulu', 1.4); return; } if (robot.kilit) return; kisi.ilgi();
  if (uyuyor) { uyuyor = false; soyle('Uyandım!', { yuz: 'uyan' }); robot.melodi(3); return; }
  yuz.an(['gulme', 'merak', 'sevgi', 'uyan'][Math.floor(Math.random() * 4)], 1.1); if (robot.d.mod === 0 && !ozel) robot.melodi(3);
});
/* ---------- dinleme: cümlenin bitmesini beklemez, komutu anladığı an yapar ---------- */
let duyulan = '', islendi = false, erkenT = null, hepDinle = false, sesHata = 0;
const ONEMLI = /(^|\s)(hayır|yapma|gitme|geri dön|geri gel|buraya gel|gel buraya|aferin)(\s|$)/i;
function dinleBasla() { duyulan = ''; islendi = false; clearTimeout(erkenT); ses.dinle(duyuldu); yenile(); }
function mikBas() {
  if (!robot.hazir()) return; if (!ses.destek()) { soyle('Bu tarayıcı ses tanımıyor. Chrome ya da Mebo uygulamasını kullan.', { sessiz: true }); return; }
  laf = null; titre(12);
  if (hepDinle || ses.dinliyor) { hepDinle = false; if (ses.dinliyor) ses.birak(); yenile(); return; }
  if (canliMi()) { hepDinle = true; sesHata = 0; }             // canlıyken mikrofon sen kapatana dek açık kalır
  dinleBasla();
}
$('#mik').onclick = mikBas; $('#mik2').onclick = mikBas;
setInterval(() => { if (!hepDinle || arkada) return; if (!robot.hazir() || document.hidden || robot.kilit) { hepDinle = false; if (ses.dinliyor) ses.birak(); return; } if (!ses.dinliyor && !ses.konusuyor) dinleBasla(); }, 250);
function isle(m) { if (islendi) return; islendi = true; clearTimeout(erkenT); if (ses.dinliyor) ses.birak(); sesHata = 0; emir(m); if (ayar.sohbet && !hepDinle) sohbetBekle = Date.now() + 900; }
function duyuldu(m, son, hata) {
  duyulan = m ? '“' + m + '”' : ''; clearTimeout(erkenT);
  if (/(^|\s)(dur|durdur|stop)(\s|$|[.!?])/i.test(m)) { durdur(); if (!islendi) { islendi = true; ses.birak(); hepDinle = false; soyle('Durdum.'); } return; }
  if (islendi) return;
  if (!son) {                                                   // kısmi sonuç: anlaşılır bir komutsa hemen yap
    const t = m.trim(); yenile(); if (!t || /( sonra| ve|,)$/i.test(t)) return;
    let c = null; try { c = coz(t); } catch (e) { /* bekle */ } const p = programlar.some((x) => x.ad.toLocaleLowerCase('tr') === t.toLocaleLowerCase('tr'));
    if (canliMi() && ONEMLI.test(t)) erkenT = setTimeout(() => isle(t), 150); else if (p || (c && !c.anlasilmayan)) erkenT = setTimeout(() => isle(t), 420);
    return;
  }
  ses.dinliyor = false;
  if (!m) {
    islendi = true; const h = String(hata);
    if (hepDinle) { if (/izin|not-allowed|service|yok|dil/.test(h) || (!/sessiz|anlasilmadi|no-speech|zaman|aborted/.test(h) && ++sesHata > 4)) hepDinle = false; else return; }
    soyle(/izin|not-allowed|service/.test(h) ? 'Mikrofon izni yok. Ayarlardan izin verirsen seni duyarım.' : /network|ag|internet/.test(h) ? 'Telefonun ses tanıması internet istiyor.' : 'Duyamadım, bir daha söyler misin?', { sessiz: true }); return;
  }
  isle(m);
}
let sonKomut = null;
/* zincirleme komutlar: bitince, öncesinde canlıysa kendi haline döner */
function zincir(m) {
  const w = m.trim(), s = w.toLocaleLowerCase('tr').replace(/[.!?]+$/, ''); let e;
  if (/^(tekrar|bir daha|aynısını|yine)( yap| et)?$/.test(s)) { if (!sonKomut) { soyle('Daha bir şey yapmadık ki.'); return true; } soyle('Bir daha!', { sessiz: true }); calistir(sonKomut); return true; }
  if ((e = s.match(/^(?:bunun adı|buna) (.+?)(?: olsun| de)?$/))) { if (!sonKomut) { soyle('Önce bana bir şey yaptır, sonra adını koy.'); return true; } const ad = e[1][0].toLocaleUpperCase('tr') + e[1].slice(1); programlar = programlar.filter((x) => x.ad.toLocaleLowerCase('tr') !== e[1]); programlar.push({ ad: ad.slice(0, 24), adim: sonKomut.adim, dongu: sonKomut.dongu }); depo.yaz('program', programlar); soyle(`“${ad}” numarasını öğrendim. Adını söylemen yeter.`, { yuz: 'gulme' }); return true; }
  const p = programlar.filter((x) => { const a = x.ad.toLocaleLowerCase('tr'); return s === a || s === a + ' yap' || s === a + ' çalıştır'; })[0]; if (p) { soyle(p.ad + '!', { sessiz: true }); calistir(p); return true; }
  if (canliMi()) {                                              // canlıyken seslenince: uyarı, geri çağırma, övgü
    if (/(^| )(aferin|bravo|süper|harika|seni seviyorum|güzel kız|akıllı)/.test(s)) { sevincTuru(); kisi.sev(3); return true; }
    if (/(^| )(geri dön|geri gel|buraya gel|gel buraya|gel|yanıma gel|dön buraya)( mebo)?$/.test(s) && !/sonra| ve |santim|saniye/.test(s)) { yuz.an('gulme', 1.5); hayvanSes(6); soyle(['Geliyorum!', 'Tamam tamam, döndüm!'][Math.floor(Math.random() * 2)], { sessiz: true }); calistir({ ad: 'Gel', adim: [{ t: 'don', y: Math.random() < 0.5 ? 1 : -1, der: 180 }, { t: 'git', y: 1, sn: 1.4, hiz: 1 }] }); return true; }
  }
  const c = coz(m); if (!c) return false;
  if (c.anlasilmayan) { soyle(`“${c.anlasilmayan}” kısmını anlamadım, o yüzden hiçbirine başlamadım.`, { yuz: 'merak' }); return true; }
  if (c.adim.length === 1 && c.adim[0].t === 'yasa' && !c.adim[0].sn) { modAc(c.adim[0].tempo === 'hiper' ? 'hiper' : 'gez'); return true; }
  sonKomut = { ad: 'Komut', adim: c.adim, dongu: c.dongu }; const n = c.adim.length, d = robot.d;
  if (n === 1 && c.adim[0].y > 0 && (c.adim[0].t === 'git' || c.adim[0].t === 'yol') && d.engel && ayar.fren) { soyle('Önümde engel var, gidemem.', { yuz: 'endise' }); return true; }
  if (c.adim[0].t !== 'soyle') soyle(n === 1 ? ['Tamam!', 'Hemen!', 'Peki!'][Math.floor(Math.random() * 3)] : n < 5 ? `Tamam: ${c.adim.map(adimAd).join(', ')}.` : 'Uzun iş ama hallederim!', { sessiz: n > 1 && n < 5 });
  calistir(sonKomut); return true;
}
async function calistir(p) { const eski = ozel && (ozel.tur === 'gez' || ozel.tur === 'hiper') ? ozel.tur : null, no = ++zNo; const bitti = await kos(p); if (eski && bitti && no === zNo && !ozel && robot.hat && !robot.kilit) gez(eski, true); }
let zNo = 0;
function emir(m) {
  if (mebo() && !robot.kilit && !/^(mebo )?(dur|stop|yeter|kes)\b/i.test(m.trim()) && zincir(m)) { kisi.ilgi(); uyuyor = false; return; }
  const c = anla(m, kisi); if (!c) return; kisi.ilgi(); if (c.is !== 'uyu') uyuyor = false;
  const g = mebo() && !robot.kilit; if (robot.kilit && c.is && !/ad|sev/.test(c.is)) { soyle('Acil durum kilidi açık. Önce kilidi aç.'); return; }
  if (!mebo() && c.is && !/ad|sev|dur/.test(c.is)) { soyle('Bunun için robota Mebo yazılımını yüklemen gerek.'); return; }
  let s = c.soz;
  if (c.is === 'dur') durdur(); else if (c.is === 'ad') { kisi.ad = c.ad; kisi.sev(5); } else if (c.is === 'sev') kisi.sev(c.n);
  else if (c.is === 'mod') { durdur(); robot.modBasla(c.mod, ayar.guc); } else if (c.is === 'gez') { modAc('gez'); return; } else if (c.is === 'nobet') { modAc('nobet'); return; }
  else if (c.is === 'anlat') s = algi.anlat() + ' ' + cizgiAnlat(robot.d.cizgi);
  else if (c.is === 'tara') tara(); else if (c.is === 'numara') kos(HAZIR.filter((h) => h.k === c.no)[0]);
  else if (c.is === 'korna') robot.korna(kornaHz(), 500); else if (c.is === 'melodi') robot.melodi(c.no);
  else if (c.is === 'hiz') { ayar.hiz = Math.max(35, Math.min(100, ayar.hiz + c.fark)); $('#hiz').value = ayar.hiz; hizCiz(); ayarYaz(); s += ` Yüzde ${ayar.hiz}.`; }
  else if (c.is === 'mesafe') { const k = robot.d.cm; s = k > 0 ? `Önümde ${k} santim var.` : k === 0 ? 'Önüm açık, dört metreye kadar bir şey görmüyorum.' : 'Mesafe sensörüm cevap vermiyor.'; }
  else if (c.is === 'git' && g) { if (c.yon > 0 && robot.d.engel && ayar.fren) s = 'Önümde engel var, gidemem.'; else kos({ k: 'soz', adim: [{ t: 'git', y: c.yon, sn: c.sn }] }); }
  else if (c.is === 'don' && g) kos({ k: 'soz', adim: [{ t: 'don', y: c.yon, der: Math.min(360, c.derece) }] });
  else if (c.is === 'uyu') { uyuyor = true; robot.melodi(4); }
  soyle(s, { yuz: c.yuz });
}
/* boştayken kıpır kıpır: cıvıltı, bakınma; istenirse kendiliğinden canlanma */
let bosT = Date.now() + 8000;
setInterval(() => {
  if (!mebo() || ozel || robot.istek || robot.kilit || robot.d.mod || uyuyor || seviliyor || ses.dinliyor || ses.konusuyor || kayit || !$('#perde').hidden || document.hidden) return;
  const b = Date.now() - kisi.sonIlgi; if (ayar.kendi && b > 20000 && robot.d.cm !== -1) { gez('gez'); return; }
  if (!ayar.bosSes || b < 6000 || b > 200000 || Date.now() < bosT) return; bosT = Date.now() + 7000 + Math.random() * 11000;
  const r = Math.random(); if (r < 0.35) { civil(3 + Math.floor(Math.random() * 4)); yuz.an('gulme', 1.2); } else if (r < 0.6) { hayvanSes(8); yuz.an('merak', 1.8); } else if (r < 0.8) { hayvanSes([6, 15][Math.floor(Math.random() * 2)]); yuz.an('hizli', 1.2); } else { hayvanSes(9); yuz.an('kokla', 1.4); }
}, 700);
/* sohbet: konuşması bitince yeniden dinle */
let sohbetBekle = 0;
setInterval(() => { if (!sohbetBekle || ses.dinliyor || ses.konusuyor || Date.now() < sohbetBekle) return; sohbetBekle = 0; if (ayar.sohbet && robot.hazir() && !robot.kilit && !document.hidden) dinleBasla(); }, 200);

/* canı sıkılma */
let lafAtma = Date.now();
setInterval(() => { if (!mebo() || ozel || robot.istek || robot.kilit || robot.d.mod || uyuyor || !$('#perde').hidden || document.hidden) return; const b = Date.now() - kisi.sonIlgi; if (b > 240000) { uyuyor = true; robot.melodi(4); } else if (b > 45000 && Date.now() - lafAtma > 70000) { lafAtma = Date.now(); soyle(kisi.sikildi(), { yuz: 'merak' }); } }, 5000);

/* ---------- yapraklar ---------- */
let yaprakBitti = null;
function yaprak(h, f) { yaprakKapat(); $('#yaprak').innerHTML = h; $('#perde').hidden = false; $('#yaprak').scrollTop = 0; $('#yaprak').focus(); yaprakBitti = f || null; }
function yaprakKapat() { if ($('#perde').hidden) return false; $('#perde').hidden = true; const f = yaprakBitti; yaprakBitti = null; if (f) f(); return true; }
$('#perde').addEventListener('click', (e) => { if (e.target.id === 'perde') yaprakKapat(); });
window.meboGeri = () => yaprakKapat() || (robot.hat && uyg.getAttribute('data-sekme') !== 'sur' ? (sekme('sur'), true) : false);

const anahtar = (k, ad, a) => `<button class="satir" data-k="${k}" role="switch" aria-checked="${!!ayar[k]}"><span>${ad}<small>${a}</small></span><i class="sw"></i></button>`;
$('#ayarAc').onclick = () => {
  yaprak(`<h2>Ayarlar</h2>${anahtar('konus', 'Sesli konuş', 'Mebo cevaplarını telefondan söyler.')}${an ? anahtar('arka', 'Arka planda çalış', 'Uygulamadan çıksan da Mebo devam eder. Bildirimde DUR düğmesi olur.') : ''}${anahtar('pil', 'Pili koru', 'Motor gücünü kısar. Bağlantı sürüşte kopuyorsa aç.')}${anahtar('sohbet', 'Sohbet', 'Cevap verdikten sonra seni yine dinler, düğmeye basman gerekmez.')}${anahtar('bosSes', 'Boştayken ses çıkar', 'Sıkılınca cıvıldar, kulak oynatır.')}${anahtar('kendi', 'Kendiliğinden canlan', '20 saniye boş kalırsa gezmeye başlar. Masadayken kapalı tut.')}${anahtar('park', 'Park sesi', 'Sürerken engele yaklaştıkça robot daha sık öter.')}${anahtar('kenar', 'Masadan düşme', 'Açık renk masada kenara gelince durur. Koyu zeminde kapat.')}${anahtar('aktifBuzzer', 'Korna cılız çıkıyor', 'Robottaki buzzer kendi sesli türdense aç.')}
  <h3>Çarpışma freni</h3><label class="kaydir" id="fc"><input type="range" min="8" max="60" step="1" aria-label="Fren mesafesi"><span class="dolu"></span><b>Mesafe</b><em></em></label>
  <h3>Sürüş ayarı</h3><label class="kaydir" id="tr"><input type="range" min="-30" max="30" step="1" aria-label="Düz gitme"><span class="dolu"></span><b>Düz gitme</b><em></em></label><p class="ipucu" style="margin-top:8px">Düz giderken sağa kayıyorsa sağa, sola kayıyorsa sola çek.</p>
  <button class="buyuk ana" id="ogT">Dönüşü telefonla öğret</button><p class="ipucu" style="margin-top:8px">En doğrusu bu. Telefonu üstüme koyarsın, jiroskopla kendim ölçerim.</p>
  <label class="kaydir" id="dn"><input type="range" min="0.6" max="6" step="0.05" aria-label="Dönüş süresi"><span class="dolu"></span><b>Elle ayar, 90°</b><em></em></label><button class="buyuk" id="dnT">90° dön ve bak</button><p class="ipucu" style="margin-top:8px">Az dönüyorsa artır, çok dönüyorsa azalt.</p>
  <button class="buyuk" id="yonT">Yön kontrolünü tekrarla</button>
  <h3>Mebo</h3><button class="satir" id="unut"><span>Beni unut<small>${kisi.ad ? temiz(kisi.ad) + ' adını' : 'Tanıştığınız günü'} ve sevgisini sıfırlar.</small></span></button>`);
  $$('#yaprak [data-k]').forEach((b) => { b.onclick = () => { const k = b.getAttribute('data-k'); if (k === 'kenar' && !ayar.kenar && mebo() && ((ayar.siyah && robot.d.cizgi === 7) || (!ayar.siyah && robot.d.cizgi === 0))) { b.querySelector('small').textContent = 'Zemin koyu görünüyor. Beni açık renk bir masaya koyup yeniden dene.'; return; } ayar[k] = !ayar[k]; b.setAttribute('aria-checked', String(ayar[k])); ses.acik = ayar.konus; if (!ayar.konus) ses.sus(); if (k === 'arka') arkaKur(); if (k === 'aktifBuzzer') robot.korna(kornaHz(), 250); ayarYaz(); }; });
  kaydirici('#fc', 'frenCm', (v) => v + ' cm'); kaydirici('#tr', 'trim', (v) => (v ? (v > 0 ? 'sağa +' : 'sola ') + v : 'orta')); kaydirici('#dn', 'donB', (v) => Math.round(ayar.donA + v * 90) + ' ms'); $('#ogT').onclick = () => { if (mebo()) ogrenYaprak(); };
  $('#dnT').onclick = () => kos({ k: 'soz', adim: [{ t: 'don', y: 1, der: 90 }] });
  $('#yonT').onclick = yonYaprak;
  $('#unut').onclick = () => { kisi.ad = ''; kisi.sevgi = 50; kisi.ilk = Date.now(); kisi.yaz(); yaprakKapat(); soyle('Pardon, tanışıyor muyduk?', { yuz: 'merak' }); };
};
/* ilk bağlantıda motor yönü */
function yonYaprak() {
  if (!mebo()) { yaprakKapat(); soyle('Yön kontrolü için robota bağlan.', { sessiz: true }); return; }
  const dene = (l, r) => { durdur(); robot.ayarGonder(); setTimeout(() => robot.sureli(l, r, 450), 200); };
  const adim1 = () => {
    yaprak('<h2>İleri yönünü bulalım</h2><p>Önümü boşalt ve düğmeye bas. Yarım saniye giderim. Göz gibi duran sensörüm benim önüm.</p><button class="buyuk ana" id="y0">İleri git</button><button class="buyuk" data-c="0">Önüme doğru gitti</button><button class="buyuk" data-c="3">Geriye gitti</button><button class="buyuk" data-c="2">Olduğu yerde döndü</button><button class="buyuk" id="yg">Şimdi değil</button>');
    $('#y0').onclick = () => dene(140, 140); $('#yg').onclick = yaprakKapat;
    $$('#yaprak [data-c]').forEach((b) => { b.onclick = () => { const c = +b.getAttribute('data-c'); ayar.motor ^= c; ayarYaz(); if (c === 2) { adim1(); $('#yaprak p').textContent = 'Düzelttim. Bir daha deneyelim: düğmeye bas ve bak.'; } else adim2(); }; });
  };
  const adim2 = () => {
    yaprak('<h2>Şimdi sağa döneyim</h2><p>Bana arkamdan bak. Düğmeye bas, hangi tarafa döndüğümü söyle.</p><button class="buyuk ana" id="y0">Sağa dön</button><button class="buyuk" data-c="0">Sağa döndü</button><button class="buyuk" data-c="4">Sola döndü</button>');
    $('#y0').onclick = () => dene(140, -140);
    $$('#yaprak [data-c]').forEach((b) => { b.onclick = () => { ayar.motor ^= +b.getAttribute('data-c'); ayar.yonTamam = true; ayarYaz(); yaprakKapat(); soyle('Tamam, artık yönümü biliyorum.', { yuz: 'gulme' }); }; });
  };
  adim1();
}

/* ---------- öz test (emülatör ve tarayıcı testleri bunu çağırır) ---------- */
window.meboTest = async () => {
  const hata = (s) => { throw new Error(s); }, ta = async (f, ms, s) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) hata(s); await bekle(40); } };
  try {
    ses.acik = false; await simAc(); await ta(() => mebo(), 4000, 'tanışma'); await ta(() => robot.d.cm > 0, 3000, 'mesafe');
    const y = dunya.y; ky = 1; surYolla(); await ta(() => dunya.y < y - 10, 4000, 'sürüş'); birak(); await ta(() => !robot.d.sol && robot.d.t, 1500, 'bırakınca durma');
    ky = 1; surYolla(); await bekle(300); robot.acilDur(); await ta(() => robot.d.acil && !robot.d.sol, 1500, 'acil dur'); ky = 0; robot.acilKaldir(); await ta(() => !robot.d.acil, 1500, 'kilit açma');
    dunya.y = 60; dunya.x = 60; await bekle(500); ky = 1; surYolla(); await bekle(2500); birak(); if (dunya.y < 12) hata('çarpışma freni ' + dunya.y);
    dunya.pisteKoy(); await bekle(300); robot.modBasla(1, 150); await ta(() => robot.d.mod === 1, 1500, 'çizgi modu'); const a = dunya.y; await ta(() => dunya.y < a - 15, 4000, 'çizgide ilerleme');
    dunya.artan = 400; robot.hat.kopar(); await ta(() => !dunya.r.guc(6) && !dunya.r.guc(9), 1600, 'kopunca durma');
    await simAc(); await ta(() => mebo(), 4000, 'yeniden bağlanma'); console.log('MEBO TEST TAMAM'); return true;
  } catch (e) { console.log('MEBO TEST HATA ' + e.message); return false; }
};
window.meboArkaTest = () => { let n = 0; const t = setInterval(() => n++, 50); setTimeout(() => { clearInterval(t); console.log('MEBO ARKA ' + n); }, 9000); };
window.meboDuy = (m, son) => { islendi = false; duyuldu(m, son); };
window.meboIc = { harita, simYap(b) { sim = b; }, teshis, get kopma() { return kopma; }, coz, sevincTuru, algi, jiroAc, ogren, get ozel() { return ozel; }, robot, ayar, emir, sekme, kos, HAZIR, tara, yuz, kisi, get dunya() { return dunya; }, odaGoster, modAc, durdur };
sekme('basla'); yenile(); console.log('MEBO HAZIR');
