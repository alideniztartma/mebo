/* Simülatörün oda görünümü. Kutular parmakla taşınabilir. */
import { PIST } from './dunya.js';
import { robotCiz } from './radar.js';
export class Sahne {
  constructor(c, dunya, acik) {
    this.acik = acik;
    this.c = c; this.d = dunya; this.x = c.getContext('2d'); this.tut = null;
    const yer = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left - this.ox) / this.k, (e.clientY - r.top - this.oy) / this.k]; };
    c.addEventListener('pointerdown', (e) => {
      if (!this.k || !this.acik()) return;
      const [x, y] = yer(e), i = dunya.oda.kutular.findIndex(([a, b, w, h]) => x > a - 6 && y > b - 6 && x < a + w + 6 && y < b + h + 6);
      if (i >= 0) this.tut = { k: dunya.oda.kutular[i], x, y, a: dunya.oda.kutular[i][0], b: dunya.oda.kutular[i][1] };
      else if (Math.hypot(x - dunya.x, y - dunya.y) < 16) this.tut = { robot: true, x, y, a: dunya.x, b: dunya.y };
      if (this.tut) { try { c.setPointerCapture(e.pointerId); } catch (h) { /* */ } }
    });
    c.addEventListener('pointermove', (e) => {
      const t = this.tut; if (!t) return; const [x, y] = yer(e), o = dunya.oda;
      const s = (v, a, b) => Math.max(a, Math.min(b, v));
      if (t.robot) { dunya.x = s(t.a + x - t.x, 10, o.en - 10); dunya.y = s(t.b + y - t.y, 10, o.boy - 10); dunya.vl = dunya.vr = 0; }
      else { t.k[0] = s(t.a + x - t.x, 0, o.en - t.k[2]); t.k[1] = s(t.b + y - t.y, 0, o.boy - t.k[3]); }
    });
    for (const b of ['pointerup', 'pointercancel']) c.addEventListener(b, () => { this.tut = null; });
  }
  ciz() {
    const c = this.c, x = this.x, d = this.d, o = window.devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight; if (!W || !H) return;
    if (c.width !== Math.round(W * o) || c.height !== Math.round(H * o)) { c.width = Math.round(W * o); c.height = Math.round(H * o); }
    const k = this.k = Math.min(W / d.oda.en, H / d.oda.boy); this.ox = (W - d.oda.en * k) / 2; this.oy = (H - d.oda.boy * k) / 2;
    x.setTransform(o, 0, 0, o, 0, 0); x.clearRect(0, 0, W, H); x.translate(this.ox, this.oy); x.scale(k, k);
    const kut = (a, b, w, h, r) => { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); };
    kut(0, 0, d.oda.en, d.oda.boy, 10); x.fillStyle = '#C9F5E4'; x.fill();
    const p = PIST; kut(p.x - 13, p.y - 13, p.en + 26, p.boy + 26, p.r + 12); x.fillStyle = d.siyahPist ? '#FFFFFF' : '#17223B'; x.fill();
    kut(p.x + 13, p.y + 13, p.en - 26, p.boy - 26, p.r - 12); x.fillStyle = '#C9F5E4'; x.fill();
    kut(p.x, p.y, p.en, p.boy, p.r); x.lineWidth = p.kalin; x.strokeStyle = d.siyahPist ? '#17223B' : '#FFFFFF'; x.stroke();
    for (const [a, b, w, h] of d.oda.kutular) { kut(a, b + 3, w, h, 5); x.fillStyle = '#2E9A73'; x.fill(); kut(a, b, w, h, 5); x.fillStyle = '#46BE92'; x.fill(); }
    // sensör ışını
    const m = Math.min(200, d.mesafe());
    x.save(); x.translate(d.x, d.y); x.rotate(d.a);
    x.beginPath(); x.moveTo(0, -10); x.arc(0, -10, m, -Math.PI / 2 - 0.18, -Math.PI / 2 + 0.18); x.closePath(); x.fillStyle = m < 30 ? 'rgba(255,75,62,.4)' : 'rgba(255,198,41,.45)'; x.fill();
    robotCiz(x, 0.95); x.restore();
  }
}
