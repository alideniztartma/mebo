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

/* m: ana.js'in verdiği beden (uyu, don, sureli, ses, yuz, hal, mod, dur, cm, algi, guc) */
export async function yasa(m, is) {
  let enerji = 0.8, oyun = 0.6, son = '';
  const hal = (s) => { is.yazi = s; };
  const sallan = async (n) => { for (let i = 0; i < n; i++) { m.sureli(150, -150, 70); await m.uyu(is, 130); m.sureli(-150, 150, 70); await m.uyu(is, 130); } };
  const D = {
    async gez() {
      hal('Etrafta dolaşıyorum.'); m.yuz('surus'); m.mod(2, 120 + Math.round(R() * 40)); const s = Date.now() + 3000 + R() * 5500;
      while (Date.now() < s) { await m.uyu(is, 100); if (m.modu() !== 2 && Date.now() > s - 2500) break; } m.dur(); await m.uyu(is, 450); enerji -= 0.1;
    },
    async bakin() {
      hal('Bakınıyorum.'); m.yuz('merak'); const y = R() < 0.5 ? 1 : -1; m.ses(8);
      await m.don(is, y, 35); await m.uyu(is, 500 + R() * 500); await m.don(is, -y, 70); await m.uyu(is, 500 + R() * 600); await m.don(is, y, 35);
    },
    async kokla() {
      const c = m.cm(); if (!(c > 15 && c < 90)) return D.bakin();
      hal('Bu ne ki? Kokluyorum.'); m.yuz('kokla'); m.ses(8); await m.uyu(is, 500);
      for (let i = 0; i < 14 && (m.cm() > 13 || m.cm() === 0); i++) { m.sureli(120, 120, 130); await m.uyu(is, 330); if (m.cm() === 0) break; }
      for (let i = 0; i < 2; i++) { m.ses(9); await m.uyu(is, 750); }
      if (R() < 0.35) { hal('Hapşu!'); m.yuz('engel'); m.ses(7); m.sureli(-170, -170, 180); await m.uyu(is, 700); } else { hal('Fena değilmiş.'); m.yuz('mutlu'); m.ses(6); m.sureli(-130, -130, 350); await m.uyu(is, 700); }
      enerji -= 0.05;
    },
    async kuyruk() { hal(sec(['Oynayalım mı?', 'Mutluyum!', 'Hav!'])); m.yuz('gulme'); m.ses(sec([6, 13, 15])); await sallan(4); oyun -= 0.1; },
    async kovala() { hal('Kuyruğumu yakalayacağım!'); m.yuz('hizli'); m.ses(15); const y = R() < 0.5 ? 1 : -1; await m.don(is, y, 360); await m.don(is, y, 200); m.yuz('uykulu'); hal('Başım döndü.'); await m.uyu(is, 1300); enerji -= 0.15; oyun -= 0.3; },
    async otur() { hal('Dinleniyorum.'); m.yuz('mutlu'); const s = Date.now() + 2500 + R() * 3500; while (Date.now() < s) await m.uyu(is, 120); enerji += 0.06; oyun += 0.12; },
    async uyku() {
      hal('Esniyorum.'); m.yuz('uykulu'); m.ses(12); await m.uyu(is, 1700); hal('Uyuyorum. Önüme gelirsen uyanırım.'); m.yuz('uyku'); is.uykuda = true;
      const s = Date.now() + 15000 + R() * 12000; let h = Date.now() + 2500; const ilk = m.cm();
      try { while (Date.now() < s) { await m.uyu(is, 120); const c = m.cm(); if (c > 0 && c < 60 && (ilk === 0 || c < ilk - 12)) break; if (Date.now() > h) { h = Date.now() + 4200; m.ses(14); } } } finally { is.uykuda = false; }
      hal('Uyandım!'); m.yuz('uyan'); m.ses(8); enerji = 0.9; oyun = 0.7; await sallan(1);
    },
  };
  const irkil = async () => { hal('Ay, korktum!'); m.yuz('engel'); m.titre(60); m.ses(7); m.sureli(-190, -190, 230); await m.uyu(is, 800); hal('Sen miydin?'); m.yuz('endise'); m.ses(8); await m.don(is, R() < 0.5 ? 1 : -1, 18); await m.uyu(is, 700); };
  const sevil = async () => {
    hal('Mırrr… çok güzel.'); m.yuz('sevgi'); m.sev(); let n = 0;
    while (m.cm() > 0 && m.cm() < 18 && n < 7) { m.ses(10); await m.uyu(is, 850); n++; }
    if (n >= 2) { hal('Nereye? Ben de geleyim!'); m.yuz('gulme'); m.ses(6); m.mod(3, 160); const s = Date.now() + 14000; while (Date.now() < s && m.modu() !== 0 || Date.now() < s - 13000) await m.uyu(is, 120); m.dur(); await m.uyu(is, 300); }
    oyun += 0.3; enerji += 0.05;
  };
  m.ses(12); m.yuz('uyan'); hal('Uyandım, geriniyorum.'); m.sureli(120, 120, 160); await m.uyu(is, 500); m.sureli(-120, -120, 160); await m.uyu(is, 500);
  is.kes = () => { const a = m.algi; if (is.icte) return null; if (a.olay === 'irkil') { a.olay = null; return irkil; } if (a.oksama()) { a.elT = 0; return sevil; } return null; };
  for (;;) {
    enerji = Math.max(0, Math.min(1, enerji)); oyun = Math.max(0, Math.min(1, oyun));
    const a = [['gez', 3 * enerji], ['bakin', 1.2], ['kokla', m.cm() > 15 && m.cm() < 90 ? 2.4 : 0], ['kuyruk', 1.4 * oyun], ['kovala', 0.9 * oyun * enerji], ['otur', 1 + (1 - enerji)], ['uyku', enerji < 0.35 ? 3 : 0]].filter((x) => x[0] !== son);
    let r = R() * a.reduce((t, x) => t + x[1], 0), k = 'gez'; for (const [ad, w] of a) if ((r -= w) <= 0) { k = ad; break; }
    son = k;
    try { await D[k](); await m.uyu(is, 250 + R() * 700); }
    catch (e) { if (!e || !e.tepki) throw e; m.dur(); is.icte = true; try { await m.uyu(is, 60); await e.tepki(); } finally { is.icte = false; } }
  }
}
