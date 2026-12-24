/* Canlı Mebo: evcil hayvan gibi yaşayan davranış beyni.
   Algı: mesafe sensörünün zaman içindeki değişiminden "ne oluyor" çıkarır.
   Beden dili gerçek tekerleklerle, ses robotun kendi buzzer'ıyla. */
const R = Math.random, sec = (a) => a[Math.floor(R() * a.length)];

export class Algi {
  constructor() { this.g = []; this.elT = 0; this.olay = null; }
  ekle(d) {
    const t = Date.now(), dur = !d.sol && !d.sag;
    if (!dur) { this.hareketT = t; this.g = []; this.elT = 0; }
    this.cm = d.cm; this.cizgi = d.cizgi;
    if (!dur || t - (this.hareketT || 0) < 250) { this.hiz = null; return; }
    const v = d.cm === 0 ? 400 : d.cm; if (d.cm < 0) { this.hiz = null; this.g = []; return; }
    this.g.push([t, v]); while (this.g.length && t - this.g[0][0] > 700) this.g.shift();
    const n = this.g.length; if (n < 4) { this.hiz = 0; return; }
    let a = 0, b = 0, c = 0, e = 0; for (const [x, y] of this.g) { a += x - t; b += y; } a /= n; b /= n;
    for (const [x, y] of this.g) { c += (x - t - a) * (y - b); e += (x - t - a) ** 2; }
    this.hiz = v > 150 ? 0 : (c / e) * 1000;                     // cm/sn, eksi: yaklaşıyor
    const once = Math.max(...this.g.map((x) => x[1]));
    if (v < 16 && once > 34 && t - (this.irkT || 0) > 3000) { this.irkT = t; this.olay = 'irkil'; }
    if (v <= 13 && Math.abs(this.hiz) < 14) { if (!this.elT) this.elT = t; } else if (v > 18) this.elT = 0;
  }
  oksama() { return this.elT && Date.now() - this.elT > 900; }
  anlat() {
    const c = this.cm;
    if (c === null || c === undefined) return '';
    if (c < 0) return 'Mesafe sensörüm cevap vermiyor.';
    if (c === 0) return 'Önüm bomboş, 4 metreye kadar bir şey yok.';
    const ne = c < 8 ? 'Burnumun dibinde bir şey var' : c < 25 ? 'Hemen önümde bir şey var' : c < 80 ? 'Biraz ileride bir şey var' : 'Uzakta bir şey görüyorum';
    const h = this.hiz === null ? '' : this.hiz < -8 ? `, saniyede ${Math.round(-this.hiz)} santim yaklaşıyor` : this.hiz > 8 ? `, saniyede ${Math.round(this.hiz)} santim uzaklaşıyor` : ', kıpırdamıyor';
    return `${ne}: ${c} santim${h}.`;
  }
}

/* m: ana.js'in verdiği beden (uyu, don, sureli, sur, ses, civil, yuz, kalp, mod, dur, cm, algi) */
const hal = (is, s) => { is.yazi = s; };
export async function sallan(m, is, n) { for (let i = 0; i < n; i++) { m.sureli(160, -160, 70); await m.uyu(is, 125); m.sureli(-160, 160, 70); await m.uyu(is, 125); } }
export async function zipla(m, is, n) { for (let i = 0; i < n; i++) { m.sureli(190, 190, 70); await m.uyu(is, 115); m.sureli(-190, -190, 70); await m.uyu(is, 115); } }
export async function kavis(m, is, y, sn, g) { const b = Date.now() + sn * 1000; while (Date.now() < b) { m.sur(y > 0 ? g : g * 0.42, y > 0 ? g * 0.42 : g); await m.uyu(is, 60); } m.sur(0, 0); await m.uyu(is, 160); }
const acik = (m, n) => m.cm() === 0 || m.cm() > n;
/* bir fırlama: önü açıksa ok gibi gider, değilse açık yer bulana dek döner */
async function firla(m, is, n) {
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 6 && !acik(m, 45); k++) { await m.cevir(is, R() < 0.5 ? 1 : -1, 70); await m.uyu(is, 60); }
    const g = 190 + Math.round(R() * 40), ms = 260 + Math.round(R() * 380); m.sureli(g, g, ms); await m.uyu(is, ms + 40);
    if (R() < 0.7) m.ses(sec([3, 6, 6, 7, 13, 15]));
    await m.cevir(is, R() < 0.5 ? 1 : -1, 60 + R() * 130);
  }
}
/* sevilince: cıvıltı, kuyruk, kalpler ve etrafta mutluluk turu */
export async function sevinc(m, is, sure) {
  hal(is, sec(['Beni seviyorsun!', 'Yaşasın!', 'Çok mutluyum!'])); m.yuz('gulme'); m.kalp(6); m.ses(6); await sallan(m, is, 3); m.civil(6); m.yuz('sevgi'); await m.uyu(is, 700);
  hal(is, 'Mutluluk turu!'); m.yuz('hizli'); await m.cevir(is, 1, 360, 210); const s = Date.now() + (sure || 8000);
  while (Date.now() < s) { m.mod(2, 170); const t = Date.now() + 1300 + R() * 1500; while (Date.now() < t) await m.uyu(is, 100); m.dur(); await m.uyu(is, 120); m.ses(sec([1, 6, 13, 15])); m.kalp(2); if (R() < 0.5) await sallan(m, is, 2); else await zipla(m, is, 2); }
  hal(is, sec(['Oh be!', 'Bir daha sev!', 'En iyi arkadaşım sensin.'])); m.yuz('sevgi'); m.ses(6); m.kalp(4); await m.uyu(is, 900);
}

/* tempo: 'canli' ya da 'hiper' */
export async function yasa(m, is, tempo, devam) {
  const X = tempo === 'hiper';
  let enerji = 1, oyun = 0.8, son = '', nese = 0;                       // nese: sevildikten sonra bir süre coşkulu
  const h = (s) => hal(is, s), cos = () => X || Date.now() < nese;
  const D = {
    async gez() {
      h(X ? sec(['Koş koş koş!', 'Nereye? Oraya!', 'Yetişemezsin!']) : sec(['Etrafta dolaşıyorum.', 'Şuraya bir bakayım.', 'Gel gel gel!'])); m.yuz(cos() ? 'hizli' : 'surus');
      const s = Date.now() + (X ? 1200 + R() * 2200 : 1600 + R() * 2800); let o = Date.now() + 600, v = 0;
      while (Date.now() < s) {
        if (Date.now() > v) { m.mod(2, X ? 180 + Math.round(R() * 50) : sec([140, 155, 175, 200, 220])); v = Date.now() + 900 + R() * 1500; }   // bazen ağır, bazen atak
        await m.uyu(is, 80); if (Date.now() > o) { o = Date.now() + (X ? 700 : 1100) + R() * 900; m.ses(sec(X ? [3, 6, 13, 15] : [3, 6, 8])); }
        if (m.modu() !== 2 && Date.now() > s - 700) break;
      }
      m.dur(); await m.uyu(is, 70 + R() * 120); enerji -= 0.05;
    },
    async bakin() {
      h(X ? 'O neydi? Bu neydi?' : sec(['O ses neydi?', 'Bakınıyorum.', 'Kim var orada?'])); m.yuz('merak'); m.ses(8); const y = R() < 0.5 ? 1 : -1;
      await m.cevir(is, y, 25 + R() * 35); await m.uyu(is, 80 + R() * (X ? 60 : 320)); await m.cevir(is, -y, 40 + R() * 60); if (R() < 0.5) { await m.uyu(is, 60 + R() * 260); await m.cevir(is, y, 20 + R() * 30); }
    },
    async kokla() {
      const c = m.cm(); if (!(c > 10 && c < 90)) return D.bakin();
      h('Bu ne ki?'); m.yuz('kokla'); m.ses(8); const g = sec([125, 150, 180]), b = Date.now();
      while (Date.now() - b < 1300 && m.cm() > m.yakin()) { m.sur(g, g); await m.uyu(is, 40); } m.sur(0, 0);
      h('Kokluyorum.'); m.ses(9); await m.uyu(is, 420);
      if (R() < 0.35) { h('Hapşu!'); m.yuz('engel'); m.ses(7); m.sureli(-200, -200, 150); await m.uyu(is, 330); } else { h(sec(['Fena değilmiş.', 'Hmm, tanıdık.', 'Yenmiyor.'])); m.yuz('mutlu'); m.ses(6); m.sureli(-160, -160, 170); await m.uyu(is, 300); }
      await m.cevir(is, R() < 0.5 ? 1 : -1, 60 + R() * 90); enerji -= 0.03;
    },
    async kuyruk() { h(sec(['Oynayalım mı?', 'Hadi hadi hadi!', 'Hav!'])); m.yuz('gulme'); m.ses(sec([6, 13, 15])); await sallan(m, is, X ? 5 : 4); oyun -= 0.08; },
    async zipla() { h('Hop hop hop!'); m.yuz('gulme'); m.ses(15); await zipla(m, is, X ? 5 : 3); m.ses(6); await m.uyu(is, 200); },
    async civil() { h(sec(['Bip bidi bup!', 'Bidi bidi!', 'Vuup!'])); m.yuz('gulme'); m.civil(X ? 9 : 6); await m.uyu(is, 650); },
    async kovala() { h('Kuyruğumu yakalayacağım!'); m.yuz('hizli'); m.ses(15); const y = R() < 0.5 ? 1 : -1; await m.cevir(is, y, 360, 220); await m.cevir(is, y, 200, 170); if (!X && R() < 0.5) { m.yuz('uykulu'); h('Başım döndü.'); await m.cevir(is, -y, 25, 130); await m.uyu(is, 350); } enerji -= 0.08; oyun -= 0.2; },
    async firla() { h(sec(['Vınnn!', 'Tutun geliyorum!', 'Duramıyorum!'])); m.yuz('hizli'); m.ses(6); await firla(m, is, X ? 3 + Math.floor(R() * 4) : 2); enerji -= 0.1; },
    async sekiz() { if (!acik(m, 60)) return D.kovala(); h('Sekiz çiziyorum!'); m.yuz('hizli'); await kavis(m, is, 1, 1.5, 200); await kavis(m, is, -1, 1.5, 200); m.ses(1); enerji -= 0.08; },
    async otur() { h(X ? 'Bir saniye… Tamam, dinlendim!' : 'Nefesleniyorum.'); m.yuz('mutlu'); const s = Date.now() + (X ? 400 : 500 + R() * 900); while (Date.now() < s) await m.uyu(is, 100); enerji += 0.1; oyun += 0.12; },
    async uyku() {
      h('Esniyorum.'); m.yuz('uykulu'); m.ses(12); await m.uyu(is, 1000); h('Uyuyorum. Önüme gelirsen uyanırım.'); m.yuz('uyku'); is.uykuda = true;
      const s = Date.now() + 4500 + R() * 3500, ilk = m.cm(); let o = Date.now() + 1500;
      try { while (Date.now() < s) { await m.uyu(is, 120); const c = m.cm(); if (c > 0 && c < 60 && (ilk === 0 || c < ilk - 12)) break; if (Date.now() > o) { o = Date.now() + 3800; m.ses(14); } } } finally { is.uykuda = false; }
      h('Uyandım! Ne kaçırdım?'); m.yuz('uyan'); m.ses(8); enerji = 1; oyun = 0.9; await sallan(m, is, 2);
    },
  };
  const irkil = async () => { h('Ay, korktum!'); m.yuz('engel'); m.titre(60); m.ses(7); m.sureli(-190, -190, 230); await m.uyu(is, 420); h('Sen miydin?'); m.yuz(X ? 'gulme' : 'endise'); m.ses(8); await m.cevir(is, R() < 0.5 ? 1 : -1, 18); await m.uyu(is, 200); };
  const sevil = async () => {
    h('Mırrr… çok güzel.'); m.yuz('sevgi'); m.sev(); let n = 0;
    while (m.cm() > 0 && m.cm() < 18 && n < (X ? 3 : 6)) { m.ses(10); m.kalp(2); await m.uyu(is, 800); n++; }
    nese = Date.now() + 25000; enerji = oyun = 1;
    if (R() < 0.6) await sevinc(m, is, 5000);
    else { h('Nereye? Ben de geleyim!'); m.yuz('gulme'); m.ses(6); m.mod(3, 170); const b = Date.now(); while (Date.now() - b < 12000 && (m.modu() !== 0 || Date.now() - b < 1000)) await m.uyu(is, 120); m.dur(); await m.uyu(is, 200); }
  };
  if (devam) m.ses(6); else if (X) { m.ses(15); m.yuz('hizli'); h('Hiperaktif mod! Tutmayın beni!'); await zipla(m, is, 3); } else { m.ses(12); m.yuz('uyan'); h('Uyandım, geriniyorum.'); m.sureli(120, 120, 160); await m.uyu(is, 420); m.sureli(-120, -120, 160); await m.uyu(is, 420); }
  is.sevildi = () => { is.sevT = true; };                                // ekrandan sevilince
  is.kes = () => { const a = m.algi; if (is.icte) return null; if (is.sevT) { is.sevT = false; nese = Date.now() + 25000; enerji = oyun = 1; return () => sevinc(m, is, 5000); } if (a.olay === 'irkil') { a.olay = null; return irkil; } if (a.oksama()) { a.elT = 0; return sevil; } return null; };
  for (;;) {
    enerji = Math.max(0, Math.min(1, enerji)); oyun = Math.max(0, Math.min(1, oyun)); const c = cos() ? 1 : 0, y = m.cm() > 15 && m.cm() < 90;
    const a = (X ? [['gez', 2.4], ['firla', 3], ['zipla', 1.8], ['kuyruk', 1.6], ['kovala', 1.6], ['sekiz', 1.1], ['civil', 1.4], ['bakin', 0.8], ['kokla', y ? 0.8 : 0], ['otur', 0.4]]
      : [['gez', 3 * enerji], ['bakin', 0.9], ['kokla', y ? 1.8 : 0], ['kuyruk', 1.5 * oyun], ['zipla', 0.9 * oyun], ['civil', 1.1], ['kovala', 0.9 * oyun * enerji], ['firla', (0.7 + 2 * c) * enerji], ['sekiz', 0.6 * enerji], ['otur', 0.4 + (1 - enerji)], ['uyku', enerji < 0.2 && !c ? 2.5 : 0]]).filter((x) => x[0] !== son);
    let r = R() * a.reduce((t, x) => t + x[1], 0), k = 'gez'; for (const [ad, w] of a) if ((r -= w) <= 0) { k = ad; break; }
    son = k;
    try { await D[k](); await m.uyu(is, X ? 30 + R() * 90 : R() < 0.2 ? 300 + R() * 500 : 40 + R() * 160); }
    catch (e) { if (!e || !e.tepki) throw e; m.dur(); is.icte = true; try { await m.uyu(is, 50); await e.tepki(); } finally { is.icte = false; } }
  }
}
