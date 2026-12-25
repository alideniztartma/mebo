/* Robotla konuşan katman. Ekran çiziminden tamamen bağımsızdır:
   arayüzde bir hata olsa bile sürüş, durdurma ve "yaşıyorum" sinyali aksamaz. */
import { cerceve, TOPLAM } from './dunya.js';

export const MOD = { ELLE: 0, CIZGI: 1, KACIS: 2, TAKIP: 3, TARAMA: 4, SURELI: 5 };
const SUSMA = 3000;                 // ms, hat açık görünüp hiç veri gelmiyorsa bağlantı ölmüştür
const TAZELE = 1200, SAGIR = 3000;  // ms, tanışmada hiç ses yoksa önce aboneliği tazele, sonra hattı baştan aç
const HARF = (l, r) => (!l && !r ? 'S' : l + r > 80 ? 'F' : l + r < -80 ? 'B' : l > r ? 'R' : 'L');

export class Robot {
  constructor(ayar) {
    this.ayar = ayar;               // {fren, frenCm, siyah, motor, trim}
    this.dinleyen = {};
    this.hat = null; this.sagirSay = 0;
    this.sifirla();
    this.zaman = setInterval(() => { try { this.tik(); } catch (e) { console.error(e); } }, 50);
  }
  on(ad, f) { (this.dinleyen[ad] = this.dinleyen[ad] || []).push(f); }
  haber(ad, v) { (this.dinleyen[ad] || []).forEach((f) => { try { f(v); } catch (e) { console.error(e); } }); }
  sifirla() {
    this.tur = null;                // null, 'tanisma', 'mebo', 'temel'
    this.d = { cm: null, cizgi: 0, sol: 0, sag: 0, mod: 0, engel: false, kenar: false, acil: false, bozuk: 0, t: 0 };
    this.istek = null;              // elle sürüş isteği [sol, sag]
    this.gercek = [0, 0];           // yumuşatılmış, en son gönderilen
    this.kilit = false;             // acil durdurma isteği (uygulama tarafı)
    this.kilitAc = 0;
    this.kor = false;               // komutlar gidiyor ama robottan hiç ses gelmiyor
    this.duydu = false; this.metin = false; this.tazelendi = false; this.surum = null;
    this.sayac = 0; this.durTekrar = 0; this.kuyruk = []; this.yaziyor = false; this.tampon = '';
    this.volt = null;               // {mv, enAz, tavan, t}: Uno'nun ölçtüğü 5V hattı (4.4+)
    this.sonVeri = Date.now(); this.sonTik = Date.now();
    this.kare = false; this.ping = null; this.gecikme = null; this.pingNo = 0;
  }
  /* yokla: kopmadan sonra dönüyoruz; Arduino bu arada kapanıp açılmış mı öğren */
  async baglan(hat, yokla) {
    this.kapat(true);
    this.sifirla();
    this.hat = hat; this.yokla = !!yokla;
    if (!yokla) this.sagirSay = 0;
    hat.onVeri = (s) => { if (this.hat === hat) this.gelen(s); };
    hat.onKop = (neden) => { if (this.hat === hat) { this.koptu(neden); } };
    this.tur = 'tanisma'; this.basla = Date.now();
    this.ham('S');                  // robot önceki bağlantıdan hareketli kalmasın
    this.komut('?');
    this.haber('durum');
  }
  koptu(neden) { const tur = this.tur, volt = this.volt; this.hat = null; this.sifirla(); this.haber('koptu', { neden, tur, volt }); }
  kapat(sessiz) {
    const h = this.hat; if (!h) return;
    this.kuyruk = []; this.hat = null;
    const son = () => { try { const y = h.yaz('S'); if (y && y.catch) y.catch(() => {}); } catch (e) { /* hat zaten kapalı */ } };
    son(); setTimeout(son, 60);
    setTimeout(() => h.kapat(), 120);
    this.sifirla();
    if (!sessiz) this.haber('koptu', { neden: 'kapatildi' });
  }

  /* ---- yazma kuyruğu: aynı türden eski komutun yerine yenisi geçer ---- */
  ham(s, anahtar) {
    if (!this.hat) return;
    if (anahtar) { const e = this.kuyruk.find((k) => k.anahtar === anahtar); if (e) { e.s = s; return; } }
    this.kuyruk.push({ s, anahtar });
    this.pompa();
  }
  komut(k, anahtar) { this.ham(cerceve(k), anahtar || k[0]); }
  async pompa() {
    if (this.yaziyor) return;
    this.yaziyor = true;
    const hat = this.hat;
    try {
      while (this.kuyruk.length && this.hat === hat && hat) {
        const { s } = this.kuyruk.shift();
        for (let i = 0; i < s.length; i += 20) await hat.yaz(s.slice(i, i + 20));
      }
    } catch (e) { this.kuyruk = []; }
    this.yaziyor = false;
    if (this.kuyruk.length && this.hat) setTimeout(() => this.pompa(), 0);
  }

  /* ---- gelen satırlar ---- */
  gelen(s) {
    this.sonVeri = Date.now(); this.duydu = true; this.tampon += s; if (/Dur|Ileri|Geri|Sag|Sol/.test(this.tampon)) this.metin = true; if (s.indexOf('#') >= 0) this.kare = true;   // '#' fabrika yazılımında hiç geçmez: bozuk da gelse bu Mebo
    if (this.tampon.length > 600) this.tampon = this.tampon.slice(-200);
    let i;
    while ((i = this.tampon.search(/[\r\n]/)) >= 0) {
      const satir = this.tampon.slice(0, i); this.tampon = this.tampon.slice(i + 1);
      const b = satir.lastIndexOf('#'), y = satir.lastIndexOf('*');
      if (b < 0 || y < b) continue;
      const g = satir.slice(b + 1, y);
      if (TOPLAM(g) !== satir.slice(y + 1)) continue;
      this.satir(g.split(','));
    }
  }
  satir(p) {
    const n = p.slice(1).map(Number), simdi = Date.now();
    if (p[0] === 'I') {
      this.sagirSay = 0;
      if (this.kor) { this.kor = false; this.surum = p[2]; this.d.cm = null; this.ayarGonder(); this.haber('duyuldu'); }
      else if (this.tur !== 'mebo') { this.tur = 'mebo'; this.surum = p[2]; if (this.yokla) { this.komut('M,0,0'); setTimeout(() => this.ayarGonder(), 220); } else this.ayarGonder(); this.haber('hazir'); }
    } else if (p[0] === 'T' && n.length >= 7) {
      if (this.tur !== 'mebo' || this.kor) return;     // tanışma satırı birazdan gelir
      const eski = this.d;
      this.d = { cm: n[0], cizgi: n[1], sol: n[2], sag: n[3], mod: n[4], engel: !!(n[5] & 1), acil: !!(n[5] & 2), kenar: !!(n[5] & 8), bozuk: n[6], t: simdi };
      if (this.d.bozuk !== eski.bozuk && eski.t) this.bozukT = simdi;   // hat bozuyorsa daha sık yinele
      if (this.d.acil && !eski.acil && !this.kilitAc) this.kilit = true;
      if (!this.d.acil && this.kilitAc) this.kilitAc = 0;
      this.haber('veri', this.d);
    } else if (p[0] === 'E') {
      if (n[0] === 1) this.kilit = true;
      if (n[0] === 8) { this.ayarGonder(); this.haber('sifirlandi'); return; }
      if (n[0] === 7) { this.kilit = false; this.kilitAc = 0; }
      this.haber('olay', n[0]);
    } else if (p[0] === 'V' && n.length >= 3) { this.volt = { mv: n[0], enAz: n[1], tavan: n[2], t: simdi }; this.haber('volt', this.volt); }
    else if (p[0] === 'G') this.haber('tarama', { adim: n[0], cm: n[1] });
    else if (p[0] === 'O' && this.ping && n[0] === this.ping.no) { this.gecikme = simdi - this.ping.t; this.ping = null; }
  }

  /* ---- 50 ms'de bir ---- */
  tik() {
    if (!this.hat) return;
    const n = ++this.sayac, s = Date.now();
    if (s - this.sonTik > 300) this.sonVeri = s;     // telefon uyumuş ya da zamanlayıcıyı seyreltmiş: robot da az yoklandığı için susar, kopma sayma
    this.sonTik = s;
    // Modül kapanıp açılınca telefon bunu 5-20 saniye fark etmez; beklemeden kapatıp yeniden bağlan
    if (this.tur === 'mebo' && !this.kor && s - this.sonVeri > SUSMA) { const h = this.hat; this.koptu('sustu'); h.kapat(); return; }
    if (this.tur === 'tanisma' || this.tur === 'temel') {
      const gecen = Date.now() - this.basla;
      if (this.tur === 'tanisma') {
        if (!this.duydu && !this.tazelendi && gecen > TAZELE) { this.tazelendi = true; if (this.hat.tazele) this.hat.tazele(); }
        if (gecen > (this.kare ? 8000 : SAGIR)) {
          // Fabrika yazılımı yalnız "Dur" gibi düz yazıyla cevap verir. Sessizlik fabrika demek değildir: abonelik açılmamış
          // ya da kart geç uyanmıştır. Daha önce Mebo olarak tanıştığımız robot da fabrikaya dönmüş sayılmaz.
          if (this.metin && !this.kare && !this.hat.tanidik) { this.tur = 'temel'; this.haber('hazir'); }
          else if (!this.kare && this.hat.yenilenir && this.sagirSay < 1) { this.sagirSay++; const h = this.hat; this.koptu('sagir'); h.kapat(); return; }
          else { this.tur = 'mebo'; this.kor = true; this.d.cm = -1; this.ayarGonder(); this.haber('hazir'); }
        }
      }
      if (n % (this.tur === 'temel' ? 40 : 5) === 0 && !this.istek) this.komut('?');
    }
    if (this.kor) {
      if (n % 20 === 0) this.komut('?');
      if (n % 100 === 0 && this.hat.tazele && !this.istek) this.hat.tazele();
      if (this.kilitAc && s - this.kilitAc > 1500) this.kilitAc = 0;
    }
    if (this.kilit || this.durTekrar > 0) {
      if (n % 2 === 0) {
        if (this.durTekrar > 0 || !this.d.acil) { this.ham('S', 'S'); if (this.kilit && this.tur === 'mebo') this.komut('X'); }
        if (this.durTekrar > 0) this.durTekrar--;
      }
      this.gercek = [0, 0];
    } else if (this.kilitAc && n % 3 === 0 && this.tur === 'mebo') this.komut('Z');
    if (n % 2 === 0 && !this.kilit) this.surTik(n);
    if (this.tur === 'mebo') {
      if (n % 6 === 0 && !(this.istek && !this.kilit)) {
        if (this.ping && Date.now() - this.ping.t > 2000) this.ping = null;
        const no = this.pingNo = (this.pingNo + 1) % 1000;
        if (!this.ping) this.ping = { no, t: Date.now() };
        this.komut('P,' + no);
      }
      if (n % 100 === 0) this.ayarGonder();      // robot kapanıp açılırsa ayarlar geri gelsin
    }
  }
  surTik(n) {
    if (!this.istek) return;
    const g = this.istek.map((h, i) => {
      const o = this.gercek[i], fark = h - o;
      const hizlaniyor = Math.abs(h) > Math.abs(o) && h * o >= 0;
      if (this.nazik() && h * o < 0) return 0;       // 4.1 motoru yumuşatmaz: tersine dönmeden önce bir an bırak
      const adim = this.nazik() && o ? 60 : 90;
      return hizlaniyor && Math.abs(fark) > adim ? o + Math.sign(fark) * adim : h;
    }).map(Math.round);
    const degisti = g[0] !== this.gercek[0] || g[1] !== this.gercek[1];
    this.gercek = g;
    if (this.tur === 'temel') { this.komut(`M,${this.kis(g[0])},${this.kis(g[1])}`, 'M4'); const h = HARF(...g); if (h !== this.harf || n % 8 === 0) this.ham(h, 'M'); this.harf = h; }
    else if (this.tur === 'mebo' && (degisti || n % 4 === 0 || Date.now() - (this.bozukT || 0) < 5000 || (!g[0] && !g[1]))) this.komut(`M,${this.kis(g[0])},${this.kis(g[1])}`);   // aynıysa 200 ms'de bir: hat boğulmasın
    if (this.kor) { const h = HARF(...g); if (h !== 'S') this.ham(h, 'harf'); }      // ne olduğunu duyamıyoruz: fabrika yazılımıysa harfi anlar, Mebo harfi atlar
    if (!g[0] && !g[1] && !degisti && ++this.bos >= 3) { this.istek = null; }
    if (g[0] || g[1]) this.bos = 0;
  }

  /* ---- arayüzün kullandığı komutlar ---- */
  kis(v) { const t = this.ayar.pil ? 150 : 255; return Math.max(-t, Math.min(t, v)); }   // pili koru
  nazik() { return this.tur === 'mebo' && !(parseFloat(this.surum) >= 4.2); }
  hazir() { return !!this.hat && (this.tur === 'mebo' || this.tur === 'temel'); }
  sur(l, r) {
    if (!this.hazir() || this.kilit) return;
    if (!l && !r && !this.istek) return;
    if (!this.istek) this.bos = 0;
    this.istek = [l, r];
  }
  dur() {                                          // normal duruş
    this.istek = null; this.gercek = [0, 0];
    this.kuyruk = this.kuyruk.filter((k) => k.anahtar !== 'M' && k.anahtar !== 'D' && k.anahtar !== 'harf' && k.anahtar !== 'M4');
    this.durTekrar = 3; this.ham('S', 'S'); if (this.kor) this.d.mod = 0;
  }
  acilDur() {
    this.kilit = true; this.kilitAc = 0; this.istek = null; this.gercek = [0, 0];
    this.kuyruk = []; this.durTekrar = 4;
    this.ham('S', 'S'); if (this.tur === 'mebo') this.komut('X');
    this.haber('durum');
  }
  acilKaldir() { this.kilit = false; this.durTekrar = 0; if (this.tur === 'mebo') { this.kilitAc = Date.now(); this.komut('Z'); } this.haber('durum'); }
  modBasla(m, guc) { if (this.tur !== 'mebo' || this.kilit) return; this.istek = null; this.durTekrar = 0; this.komut(`A,${m},${this.kis(guc)}`); if (this.kor) this.d.mod = m; }
  tara(adim, ms, guc) { if (this.tur !== 'mebo' || this.kilit) return; this.istek = null; this.durTekrar = 0; this.komut(`Q,${adim},${ms},${guc}`); }
  sureli(l, r, ms) { if (this.tur !== 'mebo' || this.kilit) return; this.istek = null; this.durTekrar = 0; this.komut(`D,${this.kis(l)},${this.kis(r)},${ms}`); }
  korna(hz, ms) { if (this.tur === 'mebo') this.komut(`H,${hz},${ms}`); }
  melodi(no) { if (this.tur === 'mebo') this.komut(`N,${no}`); }
  ayarGonder() { const a = this.ayar; if (this.tur === 'mebo') this.komut(`K,${(a.fren ? 1 : 0) + (a.kenar ? 2 : 0)},${a.frenCm},${a.siyah ? 1 : 0},${a.motor},${a.trim}`); }
  sessiz() { return this.tur === 'mebo' && this.d.t && Date.now() - this.d.t > 1200; }
}

/* Joystick (x sağ, y ileri; -1..1) -> sol/sağ motor gücü */
export function karistir(x, y, enCok) {
  const b = Math.min(1, Math.hypot(x, y));
  if (b < 0.12) return [0, 0];
  const a = Math.atan2(x, y);
  let l = Math.cos(a) + Math.sin(a) * 0.8, r = Math.cos(a) - Math.sin(a) * 0.8;
  if (Math.abs(x) < 0.12 * b) l = r = Math.sign(y);         // tam ileri/geri kolay tutulsun
  const m = Math.max(1, Math.abs(l), Math.abs(r));
  const g = (b - 0.12) / 0.88, enAz = Math.min(80, enCok);
  const f = (v) => { v /= m; return Math.abs(v) < 0.12 ? 0 : Math.round(Math.sign(v) * (enAz + (enCok - enAz) * g * Math.abs(v))); };
  return [f(l), f(r)];
}
