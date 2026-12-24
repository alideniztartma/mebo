/* Mebo'nun kişiliği ve Türkçe anlaması. İnternetsiz çalışan hazır kurallardır. */
export const sade = (s) => s.toLocaleLowerCase('tr').replace(/[’'`]/g, '').replace(/[^a-zçğıöşü0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const sec = (a) => a[Math.floor(Math.random() * a.length)];
const SAYI = { bir: 1, iki: 2, üç: 3, dört: 4, beş: 5, altı: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10, yarım: 0.5 };
function sure(m, yok) {
  const e = m.match(/(\d+|bir buçuk|yarım|bir|iki|üç|dört|beş|altı|yedi|sekiz|dokuz|on) ?(saniye|sn)/);
  return e ? (e[1] === 'bir buçuk' ? 1.5 : SAYI[e[1]] || +e[1]) : yok;
}
const SAKA = [
  'Robotlar neden denize girmez? Pas tutarlar!',
  'Dün bir vidayla tartıştım. Çok gevşek konuşuyordu.',
  'En sevdiğim yemek ne biliyor musun? Mikroçip!',
  'Tekerleklerim niye hep yorgun? Çünkü gün boyu dönüp duruyorlar.',
  'Kabloma takıldım, bağlantım koptu. Neyse ki şimdi toparladım.',
];

/* Dönüş: { is, ...bilgi, soz } — is: arayüzün yapacağı iş, soz: Mebo'nun cevabı */
export function anla(ham, k) {
  const m = sade(ham), v = (...r) => r.some((x) => x.test(m)), ad = k.ad ? ' ' + k.ad : '';
  if (!m) return null;
  if (v(/\b(dur|durdur|stop|yeter|bekle|kes)\b/)) return { is: 'dur', soz: sec(['Durdum.', 'Tamam, durdum.']) };
  let e;
  if ((e = m.match(/(?:benim adım|adım|bana) ([a-zçğıöşü]+)(?: de)?$/)) && !/\bne\b/.test(m)) { const a = e[1][0].toLocaleUpperCase('tr') + e[1].slice(1); return { is: 'ad', ad: a, soz: `Memnun oldum ${a}! Ben de Mebo. Adını unutmam.` }; }
  if (v(/adım ne\b|ben kimim|beni tanı/)) return { soz: k.ad ? `Sen ${k.ad}sın. Unutur muyum!`.replace(/(\S+)sın/, (_, a) => a + ek(a)) : 'Daha söylemedin. “Benim adım …” de, aklımda tutayım.', yuz: 'mutlu' };
  if (v(/çizgi/)) return { is: 'mod', mod: 1, soz: 'Gözüm çizgide.' };
  if (v(/engel.*(kaç|gez)|çarpmadan/)) return { is: 'mod', mod: 2, soz: 'Engellerden kaçarak gidiyorum.' };
  if (v(/takip|peşim|beni izle|elimi|\bgel\b/)) return { is: 'mod', mod: 3, soz: 'Elini önüme tut, peşinden geleyim.' };
  if (v(/nöbet|bekçi|koru\b/)) return { is: 'nobet', soz: 'Nöbetteyim. Önümden kimse geçemez.' };
  if (v(/ne görüyorsun|ne var|sensör|etrafında ne/)) return { is: 'anlat' };
  if (v(/kendi (halin|başın|kendin)|\bgez\b|dolaş|takıl|serbest|canlan|oyna(yalım)?\b/)) return { is: 'gez', soz: 'Yaşasın!' };
  if (v(/havla/)) return { is: 'melodi', no: 13, soz: '', yuz: 'gulme' };
  if (v(/miyav|mırla/)) return { is: 'melodi', no: 10, soz: '', yuz: 'sevgi' };
  if (v(/\botur\b/)) return { is: 'dur', soz: 'Oturdum.' };
  if (v(/etraf|tara\b|çevre/)) return { is: 'tara', soz: 'Bir etrafıma bakayım.' };
  if (v(/dans/)) return { is: 'numara', no: 'dans', soz: 'Bunu bekliyordum!' };
  if (v(/kare/)) return { is: 'numara', no: 'kare', soz: 'Kare çiziyorum. Köşeleri tam olmayabilir.' };
  if (v(/selam ver|selamla/)) return { is: 'numara', no: 'selam', soz: 'Selam!' };
  if (v(/korna|\böt\b|\bbip/)) return { is: 'korna', soz: '' };
  if (v(/şarkı|melodi|müzik/)) return { is: 'melodi', no: 5, soz: 'Şarkıcı değilim ama deneyeyim.' };
  if (v(/hızlan|daha hızlı/)) return { is: 'hiz', fark: 15, soz: 'Hızlandım.' };
  if (v(/yavaş/)) return { is: 'hiz', fark: -15, soz: 'Yavaşladım.' };
  if (v(/kaç (santim|cm)|mesafe|önün(de|ü)|ne kadar uzak/)) return { is: 'mesafe' };
  if (v(/arkanı dön|geri dön\b/)) return { is: 'don', yon: 1, derece: 180, soz: 'Arkama dönüyorum.' };
  const derece = (m.match(/(\d+) derece/) || [])[1];
  if (v(/\bsağa?\b/)) return { is: 'don', yon: 1, derece: +derece || 90, soz: 'Sağa dönüyorum.' };
  if (v(/\bsola?\b/)) return { is: 'don', yon: -1, derece: +derece || 90, soz: 'Sola dönüyorum.' };
  if (v(/\bgeri\b|geriye/)) return { is: 'git', yon: -1, sn: Math.min(10, sure(m, 1)), soz: 'Geri geliyorum.' };
  if (v(/\bileri\b|\bgit\b|\byürü|düz|\bilerle/)) return { is: 'git', yon: 1, sn: Math.min(10, sure(m, 1)), soz: sec(['Gidiyorum!', 'Hadi bakalım.']) };
  if (v(/iyi geceler|\buyu\b/)) return { is: 'uyu', soz: `İyi geceler${ad}.` };
  if (v(/uyan/)) return { is: 'uyan', soz: 'Uyandım, uyandım!' };
  if (v(/günaydın/)) return { soz: `Günaydın${ad}! Bugün nereye gidiyoruz?`, yuz: 'mutlu' };
  if (v(/seviyorum|canım|tatlısın|güzelsin/)) return { is: 'sev', n: 6, soz: sec(['Ben de seni seviyorum' + ad + '.', 'Vidalarım gevşedi!', 'Utandırıyorsun beni.']), yuz: 'sevgi' };
  if (v(/aferin|bravo|süper|harika|teşekkür|sağ ol/)) return { is: 'sev', n: 3, soz: sec(['Ne demek' + ad + '!', 'Takım işi bu.', 'Her zaman!']), yuz: 'gulme' };
  if (v(/aptal|salak|kötüsün|sevmiyorum/)) return { is: 'sev', n: -4, soz: sec(['Bu kırdı beni.', 'Ben de elimden geleni yapıyorum.']), yuz: 'endise' };
  if (v(/şaka|fıkra|güldür/)) return { soz: sec(SAKA), yuz: 'gulme' };
  if (v(/nasılsın|ne haber|naber|keyfin/)) return { soz: k.sevgi > 60 ? sec(['Seninleyken keyfim yerinde.', 'Harikayım' + ad + '. Sen nasılsın?']) : sec(['İyiyim. Biraz gezsek daha iyi olurum.', 'İdare ediyorum. Sen nasılsın?']), yuz: 'mutlu' };
  if (v(/iyiyim|fena değil/)) return { soz: 'Buna sevindim.', yuz: 'mutlu' };
  if (v(/kötüyüm|üzgün|canım sıkkın|moralim/)) return { soz: 'Üzüldüm. İstersen beni sür, ya da bir arkadaşınla konuş. İkisi de iyi gelir.', yuz: 'endise' };
  if (v(/adın ne|kimsin|sen nesin/)) return { soz: 'Ben Mebo. İki tekerleğim, bir mesafe gözüm, üç çizgi sensörüm var.', yuz: 'mutlu' };
  if (v(/kaç yaşında|ne zaman doğdun/)) return { soz: k.gun > 0 ? `Seninle tanışalı ${k.gun} gün oldu. Oradan sayıyorum.` : 'Daha bugün tanıştık!', yuz: 'gulme' };
  if (v(/saat kaç/)) return { soz: 'Saat ' + new Date().toLocaleTimeString('tr', { hour: '2-digit', minute: '2-digit' }) + '.' };
  if (v(/ne yapabilir|neler yap|yardım|komut/)) return { soz: 'İleri git, sağa dön, dans et, çizgiyi izle, etrafına bak, nöbet tut diyebilirsin. Dur dersen hemen dururum.' };
  if (v(/merhaba|selam|hey|\balo\b/)) return { is: 'melodi', no: 0, soz: `Merhaba${ad}!`, yuz: 'mutlu' };
  if (v(/görüşürüz|hoşça kal|güle güle|bay bay/)) return { soz: `Görüşürüz${ad}!`, yuz: 'mutlu' };
  return { soz: sec(['Bunu anlamadım. “İleri git” ya da “dans et” gibi söyler misin?', 'Bu kelimeyi daha bilmiyorum.']), yuz: 'merak', bilinmedi: true };
}
function ek(a) { const u = (a.toLocaleLowerCase('tr').match(/[aıoueiöü]/g) || ['i']).pop(); return { a: 'sın', ı: 'sın', o: 'sun', u: 'sun', e: 'sin', i: 'sin', ö: 'sün', ü: 'sün' }[u]; }

export class Kisilik {
  constructor(depo) {
    this.depo = depo;
    const k = depo.oku('kisilik', {});
    this.ad = k.ad || ''; this.sevgi = k.sevgi === undefined ? 50 : k.sevgi; this.ilk = k.ilk || Date.now(); this.son = k.son || 0;
    this.sonIlgi = Date.now();
  }
  get gun() { return Math.floor((Date.now() - this.ilk) / 864e5); }
  yaz() { this.depo.yaz('kisilik', { ad: this.ad, sevgi: this.sevgi, ilk: this.ilk, son: Date.now() }); }
  sev(n) { this.sevgi = Math.max(0, Math.min(100, this.sevgi + n)); this.ilgi(); this.yaz(); }
  ilgi() { this.sonIlgi = Date.now(); }
  selam() {
    const s = new Date().getHours(), ad = this.ad ? ' ' + this.ad : '', ara = this.son ? (Date.now() - this.son) / 36e5 : null;
    this.yaz();
    if (ara === null) return 'Merhaba! Ben Mebo. Senin adın ne?';
    if (ara > 72) return `${this.ad || 'Oh'}, sonunda! ${Math.floor(ara / 24)} gündür görüşemedik.`;
    if (ara < 0.5) return sec([`Yine ben${ad ? ',' + ad : ''}!`, 'Döndüm.', 'Nerede kalmıştık?']);
    return (s < 5 ? 'Bu saatte mi' + (ad ? ',' + ad : '') + '? Peki.' : s < 11 ? `Günaydın${ad}!` : s < 18 ? `Merhaba${ad}!` : `İyi akşamlar${ad}!`);
  }
  sikildi() { return sec(['Bir yere gitsek mi?', 'Sıkıldım biraz.', 'Tekerleklerim uyuştu.', 'Dans et desene.', 'Ne düşünüyorsun?']); }
  gezerken() { return sec(['Burası neresi?', 'Şuraya bir bakayım.', 'Güzel yer.', 'Kim var orada?', 'Hım, ilginç.']); }
}

/* Konuşma ve dinleme: telefonda Android'in kendi sesi, tarayıcıda Web Speech */
export class Ses {
  constructor() { this.konusuyor = false; this.acik = true; this.dinliyor = false; this.an = window.MeboAndroid || null; }
  konus(s) {
    if (!this.acik || !s) return;
    if (this.an) { this.an.konus(s); return; }
    if (!window.speechSynthesis) return;
    try {
      speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(s); u.lang = 'tr-TR'; u.pitch = 1.5; u.rate = 1.08;
      const t = speechSynthesis.getVoices().find((x) => /^tr/i.test(x.lang)); if (t) u.voice = t;
      u.onstart = () => { this.konusuyor = true; }; u.onend = u.onerror = () => { this.konusuyor = false; };
      speechSynthesis.speak(u);
    } catch (e) { /* ses yoksa yazı yeter */ }
  }
  sus() { this.konusuyor = false; if (this.an) this.an.sus(); else if (window.speechSynthesis) speechSynthesis.cancel(); }
  destek() { return !!(this.an || window.SpeechRecognition || window.webkitSpeechRecognition); }
  dinle(f) {                                                   // f(metin, sonMu, hata)
    if (this.dinliyor) { this.birak(); return; }
    this.sus(); this.dinliyor = true; this.f = f;
    if (this.an) { this.an.dinle(); return; }
    const S = window.SpeechRecognition || window.webkitSpeechRecognition, r = this.r = new S();
    r.lang = 'tr-TR'; r.interimResults = true;
    let bitti = false;
    r.onresult = (e) => { const x = e.results[e.results.length - 1]; bitti = x.isFinal; f(x[0].transcript, x.isFinal); };
    r.onerror = (e) => { bitti = true; f('', true, e.error); };
    r.onend = () => { this.dinliyor = false; if (!bitti) f('', true, 'no-speech'); };
    try { r.start(); } catch (e) { this.dinliyor = false; f('', true, 'baslamadi'); }
  }
  birak() { this.dinliyor = false; if (this.an) this.an.dinlemeyiBirak(); else if (this.r) this.r.abort(); }
}
