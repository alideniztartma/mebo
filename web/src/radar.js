/* Radar: ön sensörün gördüğü + yerinde dönerek yapılan taramanın noktaları */
const INK = '#17223B';
export class Radar {
  constructor(c) { this.c = c; this.x = c.getContext('2d'); this.nokta = []; this.adim = 12; this.a = 0; this.ha = 0; this.solma = 0; this.taraniyor = false; }
  basla(adim) { this.adim = adim; this.nokta = []; this.solma = 0; this.taraniyor = true; this.a = this.ha = 0; }
  ekle(i, cm) { this.nokta[i] = cm; this.ha = (i / this.adim) * Math.PI * 2; }
  bitir() { this.taraniyor = false; this.ha = Math.PI * 2; }
  hareket() { if (!this.taraniyor && this.nokta.length && !this.solma) this.solma = 1; }
  ciz(cm, dt) {
    const c = this.c, x = this.x, o = window.devicePixelRatio || 1, b = c.clientWidth; if (!b) return;
    if (c.width !== Math.round(b * o)) c.width = c.height = Math.round(b * o);
    const m = b / 2, R = m - 14, P = (d) => 16 + Math.sqrt(Math.min(200, d) / 200) * (R - 16);
    x.setTransform(o, 0, 0, o, 0, 0); x.clearRect(0, 0, b, b); x.translate(m, m);
    x.font = '500 11px Rubik,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const d of [200, 100, 50, 20]) { x.beginPath(); x.arc(0, 0, P(d), 0, 7); x.fillStyle = { 200: '#E6EBF5', 100: '#D9E1F0', 50: '#CAD5EA', 20: '#B8C6E2' }[d]; x.fill(); }
    if (this.solma && (this.solma -= dt / 1.2) <= 0) { this.nokta = []; this.solma = 0; this.a = this.ha = 0; }
    this.a += (this.ha - this.a) * Math.min(1, dt * 7);
    const n = this.nokta, tam = !this.taraniyor && n.length === this.adim;
    if (n.length) {
      x.globalAlpha = this.solma || 1; x.beginPath();
      for (let i = 0; i < n.length; i++) { const a = (i / this.adim) * Math.PI * 2, r = P(n[i] || 200); x[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, -Math.cos(a) * r); }
      if (!tam) x.lineTo(0, 0); x.closePath(); x.fillStyle = 'rgba(91,184,255,.45)'; x.fill();
      for (let i = 0; i < n.length; i++) { if (!n[i]) continue; const a = (i / this.adim) * Math.PI * 2, r = P(n[i]); x.beginPath(); x.arc(Math.sin(a) * r, -Math.cos(a) * r, 5, 0, 7); x.fillStyle = n[i] < 30 ? '#FF4B3E' : INK; x.fill(); }
      x.globalAlpha = 1;
    }
    const a0 = this.taraniyor ? this.a : 0;
    if (cm !== null && cm >= 0) {
      const r = P(cm || 200), k = 0.2; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, r, a0 - Math.PI / 2 - k, a0 - Math.PI / 2 + k); x.closePath();
      x.fillStyle = cm && cm < 30 ? 'rgba(255,75,62,.55)' : 'rgba(255,198,41,.8)'; x.fill();
      if (cm) { x.beginPath(); x.arc(0, 0, r, a0 - Math.PI / 2 - k, a0 - Math.PI / 2 + k); x.lineWidth = 5; x.lineCap = 'round'; x.strokeStyle = cm < 30 ? '#FF4B3E' : INK; x.stroke(); }
    }
    x.fillStyle = '#5A6785'; for (const d of [200, 100, 50]) x.fillText(d, 0, P(d) - 8);
    x.rotate(a0); robotCiz(x, 1); x.rotate(-a0);
  }
}
/* Üstten küçük Mebo; k = ölçek, başı yukarı */
export function robotCiz(x, k) {
  x.save(); x.scale(k, k); x.fillStyle = INK;
  const kut = (a, b, w, h) => { x.beginPath(); x.moveTo(a + 3, b); x.arcTo(a + w, b, a + w, b + h, 3); x.arcTo(a + w, b + h, a, b + h, 3); x.arcTo(a, b + h, a, b, 3); x.arcTo(a, b, a + w, b, 3); x.fill(); };
  x.fillStyle = '#FFFFFF'; kut(-13, -7, 5, 14); kut(8, -7, 5, 14);
  x.fillStyle = INK; kut(-12, -6, 4, 12); kut(8, -6, 4, 12); kut(-9, -13, 18, 24);
  x.fillStyle = '#FFC629'; kut(-7.5, -11.5, 15, 21);
  for (const g of [-3.8, 3.8]) { x.fillStyle = INK; x.beginPath(); x.arc(g, -8, 3.4, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(g, -8, 2.2, 0, 7); x.fill(); x.fillStyle = INK; x.beginPath(); x.arc(g, -8.5, 1.1, 0, 7); x.fill(); }
  x.restore();
}
