/* Gerçek robot için tahmini harita: konum sensörü yok; yol motor gücünden, yön (varsa) telefonun jiroskopundan hesaplanır. */
import { robotCiz } from './radar.js';
export class Harita {
  constructor(c) { this.c = c; this.k = 2.2; this.sil(); }
  sil() { this.x = this.y = this.a = 0; this.iz = [[0, 0]]; this.engel = []; this.t = 0; this.cx = this.cy = 0; this.j0 = null; }
  /* d: telemetri, o: {cmSn, donB, jiro (derece ya da null)} */
  ekle(d, o) {
    const t = Date.now(), dt = this.t ? Math.min(0.25, (t - this.t) / 1000) : 0; this.t = t;
    const f = (g) => (Math.abs(g) < 45 ? 0 : g), l = f(this.l || 0), r = f(this.r || 0); this.l = d.sol; this.r = d.sag;
    const v = ((l + r) / 2) * o.cmSn, w = ((l - r) / 2 / 150) * (1000 / o.donB) * Math.PI / 180, e = this.a;
    if (o.jiro !== null) { if (this.j0 === null) this.j0 = o.jiro - this.a * 180 / Math.PI; this.a = (o.jiro - this.j0) * Math.PI / 180; } else { this.j0 = null; this.a += w * dt; }
    const m = (e + this.a) / 2; this.x += Math.sin(m) * v * dt; this.y -= Math.cos(m) * v * dt;
    const s = this.iz[this.iz.length - 1]; if (Math.hypot(this.x - s[0], this.y - s[1]) > 3) { this.iz.push([this.x, this.y]); if (this.iz.length > 1500) this.iz.shift(); }
    if (d.cm > 3 && d.cm < 150) { const q = d.cm + 10, px = this.x + Math.sin(this.a) * q, py = this.y - Math.cos(this.a) * q, b = this.engel.filter((z) => Math.hypot(z[0] - px, z[1] - py) < 6)[0]; if (b) b[2] = Math.min(6, b[2] + 1); else { this.engel.push([px, py, 1]); if (this.engel.length > 700) this.engel.shift(); } }
  }
  ciz() {
    const c = this.c, x = c.getContext('2d'), o = window.devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight; if (!W || !H) return;
    if (c.width !== Math.round(W * o) || c.height !== Math.round(H * o)) { c.width = Math.round(W * o); c.height = Math.round(H * o); }
    let ax = this.x - 60, bx = this.x + 60, ay = this.y - 60, by = this.y + 60; for (const p of this.iz.concat(this.engel)) { ax = Math.min(ax, p[0] - 15); bx = Math.max(bx, p[0] + 15); ay = Math.min(ay, p[1] - 15); by = Math.max(by, p[1] + 15); }
    const hk = Math.max(0.35, Math.min(2.2, Math.min(W / (bx - ax), H / (by - ay)))); this.k += (hk - this.k) * 0.08; this.cx += ((ax + bx) / 2 - this.cx) * 0.08; this.cy += ((ay + by) / 2 - this.cy) * 0.08;
    x.setTransform(o, 0, 0, o, 0, 0); x.clearRect(0, 0, W, H); x.fillStyle = 'rgba(255,255,255,.55)'; x.beginPath(); const R = 18; x.moveTo(R, 0); x.arcTo(W, 0, W, H, R); x.arcTo(W, H, 0, H, R); x.arcTo(0, H, 0, 0, R); x.arcTo(0, 0, W, 0, R); x.fill(); x.save(); x.clip();
    x.translate(W / 2, H / 2); x.scale(this.k, this.k); x.translate(-this.cx, -this.cy);
    x.strokeStyle = 'rgba(23,34,59,.12)'; x.lineWidth = 1 / this.k; const g = 50, gx = Math.floor((this.cx - W / this.k) / g) * g, gy = Math.floor((this.cy - H / this.k) / g) * g;
    x.beginPath(); for (let i = gx; i < this.cx + W / this.k; i += g) { x.moveTo(i, gy); x.lineTo(i, this.cy + H / this.k); } for (let i = gy; i < this.cy + H / this.k; i += g) { x.moveTo(gx, i); x.lineTo(this.cx + W / this.k, i); } x.stroke();
    x.strokeStyle = '#17223B'; x.globalAlpha = 0.45; x.lineWidth = 4; x.lineCap = x.lineJoin = 'round'; x.beginPath(); this.iz.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p[0], p[1])); x.lineTo(this.x, this.y); x.stroke();
    for (const [a, b, n] of this.engel) { x.globalAlpha = 0.3 + n * 0.11; x.fillStyle = '#FF4B3E'; x.beginPath(); x.arc(a, b, 3.5, 0, 7); x.fill(); }
    x.globalAlpha = 1; x.translate(this.x, this.y); x.rotate(this.a); robotCiz(x, 0.95); x.restore();
    x.fillStyle = '#17223B'; x.font = '600 12px Rubik,sans-serif'; x.fillText('Tahmini harita, kareler 50 cm', 12, H - 11);
  }
}
