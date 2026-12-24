/* Sanal robot: gerçek Arduino yazılımı (robot.wasm) + basit fizik.
   Uzunluklar cm, açı radyan (0 = yukarı, saat yönü artı). */
export const TOPLAM = (s) => { let x = 0; for (let i = 0; i < s.length; i++) x ^= s.charCodeAt(i); return String(x).padStart(3, '0'); };
export const cerceve = (s) => '#' + s + '*' + TOPLAM(s) + '\n';

export const ODA = {
  en: 300, boy: 220,
  kutular: [[14, 26, 30, 24], [252, 18, 30, 36], [250, 160, 32, 24], [20, 156, 26, 26]], // x,y,en,boy
};
/* Kapalı çizgi pisti: köşeleri yuvarlatılmış dikdörtgen */
export const PIST = { x: 100, y: 58, en: 104, boy: 104, r: 34, kalin: 3 };
export function pistUzaklik(x, y, p = PIST) {
  const cx = p.x + p.en / 2, cy = p.y + p.boy / 2;
  const qx = Math.abs(x - cx) - (p.en / 2 - p.r), qy = Math.abs(y - cy) - (p.boy / 2 - p.r);
  return Math.abs(Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - p.r);
}
export function isin(x, y, a, kutular, en, boy) {
  const dx = Math.sin(a), dy = -Math.cos(a);
  let t = 1e9;
  if (dx > 1e-9) t = Math.min(t, (en - x) / dx); else if (dx < -1e-9) t = Math.min(t, -x / dx);
  if (dy > 1e-9) t = Math.min(t, (boy - y) / dy); else if (dy < -1e-9) t = Math.min(t, -y / dy);
  for (const [kx, ky, kw, kh] of kutular) {
    let a0 = 0, a1 = 1e9;
    for (const [o, d, l, h] of [[x, dx, kx, kx + kw], [y, dy, ky, ky + kh]]) {
      if (Math.abs(d) < 1e-9) { if (o < l || o > h) a0 = 1e9; continue; }
      const p = (l - o) / d, q = (h - o) / d;
      a0 = Math.max(a0, Math.min(p, q)); a1 = Math.min(a1, Math.max(p, q));
    }
    if (a0 <= a1 && a0 > 0) t = Math.min(t, a0);
  }
  return t;
}

export class Dunya {
  /* ornek: WebAssembly.Instance (telefonda eşzamansız açılır) ya da Module (testlerde) */
  constructor(ornek) {
    this.r = (ornek instanceof WebAssembly.Module ? new WebAssembly.Instance(ornek, {}) : ornek).exports;
    this.ilk = new Uint8Array(this.r.memory.buffer).slice();   // sıfırlamak için temiz bellek
    this.oda = { ...ODA, kutular: ODA.kutular.map((k) => k.slice()) };
    this.sensorVar = true;
    this.solZayif = 1; this.kayma = 1;   // testlerde: güçsüz sol motor, patinaj
    this.siyahPist = false;              // false: siyah zemin beyaz çizgi
    this.bagli = true;                   // Bluetooth hattı
    this.onVeri = null;
    this.sifirla();
  }
  sifirla(x = 150, y = 190, a = 0) {
    Object.assign(this, { x, y, a, vl: 0, vr: 0, t: 0, eskiTrig: 0, dusus: null, yankiAc: -1, yankiKap: -1, carpti: false, iz: [] });
    new Uint8Array(this.r.memory.buffer).set(this.ilk);
    this.r.basla();
  }
  pisteKoy() { const p = PIST; this.x = p.x; this.y = p.y + p.boy / 2 + 12; this.a = 0; this.vl = this.vr = 0; this.iz = []; }
  gonder(s) { if (this.bagli) for (let i = 0; i < s.length; i++) this.r.bayt(s.charCodeAt(i)); }
  /* Ön sensör: 12 cm önde, ~20 derecelik koni */
  mesafe() {
    const fx = this.x + Math.sin(this.a) * 10, fy = this.y - Math.cos(this.a) * 10;
    let d = 1e9;
    for (let i = -2; i <= 2; i++) d = Math.min(d, isin(fx, fy, this.a + i * 0.09, this.oda.kutular, this.oda.en, this.oda.boy));
    return Math.max(2, d);
  }
  cizgide(k) {
    const f = 7, x = this.x + Math.sin(this.a) * f + Math.cos(this.a) * k, y = this.y - Math.cos(this.a) * f + Math.sin(this.a) * k;
    return pistUzaklik(x, y) < PIST.kalin / 2 + 0.4;
  }
  adim(us) {
    const r = this.r;
    this.t += us;
    // yankı kenarları
    if (this.yankiAc >= 0 && this.t >= this.yankiAc) { r.yankiKenar(1, us - (this.t - this.yankiAc)); this.yankiAc = -1; }
    if (this.yankiKap >= 0 && this.yankiAc < 0 && this.t >= this.yankiKap) { r.yankiKenar(0, us - (this.t - this.yankiKap)); this.yankiKap = -1; }
    for (const [p, k] of [[14, -1.9], [15, 0], [16, 1.9]]) r.pinYaz(p, this.cizgide(k) !== this.siyahPist ? 0 : 1);
    r.ilerle(us);
    const trig = r.pin(8);
    if (this.eskiTrig && !trig && this.sensorVar) {
      const d = this.mesafe();
      this.yankiAc = this.t + 450; this.yankiKap = this.yankiAc + (d > 400 ? 38000 : d * 58);
    }
    this.eskiTrig = trig;
    // motorlar: D6 sol ileri, D5 sol geri, D9 sağ ileri, D10 sağ geri
    const hiz = (i, g) => { const v = r.guc(i) - r.guc(g), m = Math.abs(v); return m < 45 ? 0 : Math.sign(v) * (m - 25) * 0.27; };
    const dt = us / 1e6, k = 1 - Math.exp(-dt / 0.045);
    this.vl += (hiz(6, 5) * this.solZayif - this.vl) * k; this.vr += (hiz(9, 10) - this.vr) * k;
    const v = (this.vl + this.vr) / 2, w = (this.vl - this.vr) / 10 * this.kayma;
    this.a += w * dt;
    const nx = this.x + Math.sin(this.a) * v * dt, ny = this.y - Math.cos(this.a) * v * dt, R = 9;
    const bos = (x, y) => x > R && y > R && x < this.oda.en - R && y < this.oda.boy - R &&
      !this.oda.kutular.some(([a, b, c, d]) => Math.hypot(x - Math.max(a, Math.min(x, a + c)), y - Math.max(b, Math.min(y, b + d))) < R);
    this.carpti = !bos(nx, ny);
    if (!this.carpti) { this.x = nx; this.y = ny; }
    else { if (bos(nx, this.y)) this.x = nx; if (bos(this.x, ny)) this.y = ny; }
    const n = r.txAl();
    if (n && this.bagli && this.onVeri) {
      const b = new Uint8Array(r.memory.buffer, r.txAdres(), n); let s = ''; for (const c of b) s += String.fromCharCode(c);
      this.onVeri(s);
    }
  }
  ilerle(ms, us = 500) { for (let i = 0, n = Math.round(ms * 1000 / us); i < n; i++) this.adim(us); }
}
