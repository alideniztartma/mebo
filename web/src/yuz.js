/* Mebo'nun yüzü. Gözleri robotun gerçek "gözü" olan HC-SR04 mesafe sensörüdür,
   burnu da sensörün ortasındaki kristal. Bütün hareketler yaylı değerlerdir. */
const NS = 'http://www.w3.org/2000/svg';
const IFADE = {
  //         üst kapak, alt kapak, göz bebeği, kaş açısı, kaş boyu, ağız eğri, ağız en, ağız aç, yanak
  uyku:     { ust: 1,    alt: 0,       bebek: 26, kas: 0,   kasY: 0,   egri: 10,  en: 20, ac: 0,  yanak: 0 },
  uyan:     { ust: 0,    alt: 0,    bebek: 24, kas: 0,   kasY: 10,  egri: 6,   en: 14, ac: 26, yanak: 0 },
  mutlu:    { ust: 0.06, alt: 0,    bebek: 31, kas: 0,   kasY: 0,   egri: 30,  en: 40, ac: 0,  yanak: 0.35 },
  surus:    { ust: 0.2,  alt: 0.06, bebek: 29, kas: 5,   kasY: -4,  egri: 18,  en: 34, ac: 0,  yanak: 0 },
  hizli:    { ust: 0.1,  alt: 0.14, bebek: 27, kas: 8,   kasY: -4,  egri: 34,  en: 46, ac: 30, yanak: 0.5 },
  endise:   { ust: 0,    alt: 0,    bebek: 20, kas: -14, kasY: 8,   egri: -14, en: 26, ac: 0,  yanak: 0 },
  engel:    { ust: 0,    alt: 0,    bebek: 14, kas: -18, kasY: 14,  egri: -4,  en: 18, ac: 34, yanak: 0 },
  acil:     { ust: 0.46, alt: 0.1,  bebek: 26, kas: 0,   kasY: -10, egri: 0,   en: 34, ac: 0,  yanak: 0 },
  oto:      { ust: 0.14, alt: 0,    bebek: 27, kas: 3,   kasY: 0,   egri: 14,  en: 26, ac: 0,  yanak: 0 },
  sevgi:    { ust: 0.1,  alt: 0.66, bebek: 34, kas: 0,   kasY: 6,   egri: 34,  en: 36, ac: 20, yanak: 1 },
  gulme:    { ust: 0.04, alt: 0.5,  bebek: 30, kas: 0,   kasY: 10,  egri: 40,  en: 48, ac: 52, yanak: 0.8 },
  merak:    { ust: 0,    alt: 0,    bebek: 28, kas: -8,  kasY: 6,   egri: 4,   en: 14, ac: 0,  yanak: 0 },
  kokla:    { ust: 0.1,  alt: 0.1,  bebek: 24, kas: -6,  kasY: 6,   egri: 4,   en: 12, ac: 0,  yanak: 0 },
  uykulu:   { ust: 0.52, alt: 0,    bebek: 27, kas: -6,  kasY: 0,   egri: 6,   en: 18, ac: 0,  yanak: 0 },
};
const KULAK = { uyku: 62, uykulu: 48, endise: 40, acil: 30, sevgi: 26, gulme: -8, engel: -14, uyan: -14, merak: -12, kokla: 6, hizli: 34, surus: 8, oto: 0, mutlu: 4 };
const R = 64;
const R1 = Math.random;
export class Yuz {
  constructor(kutu) {
    this.sakin = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.y = {}; for (const k in IFADE.uyku) this.y[k] = { d: IFADE.uyku[k], v: 0 };
    for (const k of ['bx', 'by', 'kx', 'ky', 'ega', 'kirp', 'ses', 'ka', 'kb']) this.y[k] = { d: 0, v: 0 };
    this.hedef = { ...IFADE.uyku, bx: 0, by: 0, kx: 0, ky: 0, ega: 0, kirp: 0, ses: 0, ka: 62, kb: 62 };
    this.ad = 'uyku'; this.gecici = null; this.bakis = null; this.bos = 0; this.kirpT = 2;
    const goz = (x, i) => `<g transform="translate(${x} 0)"><g data-k="kas${i}"><path d="M-34 0Q0 -9 34 0" /></g>
      <circle r="${R}" class="ak"/><g clip-path="url(#gozKirp)"><g data-k="bebek${i}"><circle data-k="nokta${i}" r="30" class="murekkep"/><circle data-k="isik${i}" r="9" cx="10" cy="-11" class="ak"/></g>
      <g data-k="ust${i}"><rect x="-80" y="-180" width="160" height="180" class="kapak"/><rect x="-80" y="0" width="160" height="140" class="kapak" data-k="kapa${i}"/><path d="M-80 0H80"/></g>
      <g data-k="alt${i}"><path d="M-90 0Q0 -44 90 0V180H-90Z" class="kapak"/><path d="M-90 0Q0 -44 90 0"/></g></g>
      <circle r="${R}" class="cember"/></g>`;
    kutu.innerHTML = `<svg viewBox="-190 -134 380 296" aria-hidden="true"><defs><clipPath id="gozKirp"><circle r="${R - 3}"/></clipPath></defs>
      <g data-k="kafa"><g data-k="halka"></g>${[0, 1].map((i) => `<g transform="translate(${i ? 118 : -118} -46)"><g data-k="kulak${i}"><path class="kulak" transform="scale(${i ? 1 : -1} 1)" d="M-26 8C-20 -34 -2 -68 20 -76C36 -80 46 -20 34 22Z"/><path class="kulakIc" transform="scale(${i ? 1 : -1} 1)" d="M0 2C2 -24 10 -44 20 -52C27 -40 28 -12 22 10Z"/></g></g>`).join('')}<g data-k="yanaklar"><ellipse cx="-150" cy="86" rx="24" ry="14"/><ellipse cx="150" cy="86" rx="24" ry="14"/></g>
      ${goz(-94, 0)}${goz(94, 1)}<rect x="-13" y="26" width="26" height="14" rx="7" class="burun" data-k="burun"/>
      <path data-k="agiz" class="agiz"/><path data-k="dil" class="dil"/>
      <g data-k="zz" class="zz" transform="translate(-122 14)"><path d="M112 -92h16l-16 18h16"/><path d="M142 -108h11l-11 13h11"/></g></g></svg>`;
    this.e = {}; kutu.querySelectorAll('[data-k]').forEach((n) => { this.e[n.getAttribute('data-k')] = n; });
    this.onceki = 0; this.hatali = 0;
    const kare = (t) => {
      requestAnimationFrame(kare);
      try { this.ciz(Math.min(0.05, (t - this.onceki) / 1000 || 0.016)); } catch (e) { if (!this.hatali++) console.error(e); }
      this.onceki = t;
    };
    requestAnimationFrame(kare);
  }
  ifade(ad) { if (ad === this.ad) return; this.ad = ad; this.bos = 0; }
  an(ad, sn) { this.gecici = { ad, t: sn }; }                 // kısa tepki
  bak(x, y) { this.bakis = x === null ? null : [x, y]; }
  yaninda() { return this.gecici ? this.gecici.ad : this.ad; }
  ping() {                                                    // sensör gerçekten ölçüm gönderdiğinde
    if (this.sakin) return;
    for (const x of [-94, 94]) {
      const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', x); c.setAttribute('r', R); c.setAttribute('class', 'dalga');
      c.addEventListener('animationend', () => c.remove()); this.e.halka.appendChild(c);
      if (this.e.halka.childNodes.length > 8) this.e.halka.firstChild.remove();
    }
  }
  ciz(dt) {
    if (this.gecici && (this.gecici.t -= dt) <= 0) this.gecici = null;
    const ad = this.yaninda(); this.bos += dt;
    const h = this.hedef; Object.assign(h, IFADE[ad]);
    // bakış
    if (this.bakis) { h.bx = this.bakis[0]; h.by = this.bakis[1]; }
    else if (ad === 'uyku') h.bx = h.by = 0;
    else if (!this.sakin && (this.bakT = (this.bakT || 0) - dt) <= 0) {
      const g = Math.random(); h.bx = g < 0.45 ? 0 : (Math.random() - 0.5) * 1.5; h.by = g < 0.45 ? 0 : (Math.random() - 0.5) * 0.9; this.bakT = 0.9 + Math.random() * 2.6;
    }
    h.kx = h.bx * 9; h.ky = h.by * 6 + (ad === 'uyku' ? Math.sin(this.bos * 1.6) * 4 : Math.sin(this.bos * 2.1) * 1.5); h.ega = h.bx * 3;
    const ku = KULAK[ad] || 0; if (!this.sakin && (this.kulT = (this.kulT || 3) - dt) <= 0) { this.kulS = R1() < 0.5 ? 1 : 2; this.kulT = this.kulT < -0.16 ? 2.5 + R1() * 5 : this.kulT; if (this.kulT > 0) this.kulS = 0; }
    h.ka = ku + (this.kulS === 1 && ad !== 'uyku' ? 16 : 0); h.kb = ku + (this.kulS === 2 && ad !== 'uyku' ? 16 : 0);
    // göz kırpma
    if (ad !== 'uyku' && (this.kirpT -= dt) <= 0) { h.kirp = 1; if (this.kirpT < -0.09) { h.kirp = 0; this.kirpT = Math.random() < 0.18 ? 0.12 : 2 + Math.random() * 3.5; } }
    if (ad === 'uyku') h.kirp = 0;
    for (const k in h) {
      const s = this.y[k], hizli = k === 'kirp' || k === 'bx' || k === 'by';
      const K = hizli ? 620 : 210, C = hizli ? 44 : 21;
      for (let i = 0; i < 2; i++) { const a = (h[k] - s.d) * K - s.v * C; s.v += a * dt / 2; s.d += s.v * dt / 2; }
    }
    const v = (k) => this.y[k].d, e = this.e, T = (n, s) => n.setAttribute('transform', s), f = (x) => x.toFixed(2);
    T(e.kafa, `translate(${f(v('kx'))} ${f(v('ky'))}) rotate(${f(v('ega'))})`);
    const ust = Math.max(0, Math.min(1, Math.max(v('ust'), v('kirp')))), alt = Math.max(0, Math.min(1, v('alt')));
    const pr = Math.max(8, v('bebek')), men = R - pr - 8;
    for (const i of [0, 1]) {
      T(e['bebek' + i], `translate(${f(v('bx') * men)} ${f(v('by') * men * 0.8)})`);
      e['nokta' + i].setAttribute('r', f(pr)); e['isik' + i].setAttribute('r', f(pr * 0.29)); T(e['isik' + i], `scale(${f(pr / 30)})`);
      T(e['ust' + i], `translate(0 ${f(-R - 6 + ust * (R * 1.52 + 6))}) rotate(${f((i ? 1 : -1) * -v('kas') * 0.35)})`);
      e['kapa' + i].style.opacity = Math.max(0, Math.min(1, (ust - 0.72) / 0.2)); e['alt' + i].style.opacity = ust > 0.9 ? 0 : 1;
      T(e['alt' + i], `translate(0 ${f(R + 34 - alt * (R + 14))})`);
      T(e['kas' + i], `translate(0 ${f(-R - 17 - v('kasY'))}) rotate(${f((i ? -1 : 1) * v('kas'))})`);
      e['kas' + i].style.opacity = Math.min(1, Math.abs(v('kas')) / 6 + Math.max(0, v('kasY')) / 12);
    }
    T(e.kulak0, `rotate(${f(-v('ka'))})`); T(e.kulak1, `rotate(${f(v('kb'))})`);
    T(e.burun, ad === 'kokla' ? `translate(${f(Math.sin(this.bos * 34) * 2.4)} ${f(Math.abs(Math.sin(this.bos * 17)) * -3)})` : 'translate(0 0)');
    e.yanaklar.style.opacity = Math.max(0, v('yanak'));
    const w = Math.max(6, v('en')), c = v('egri'), o = Math.max(0, v('ac') + Math.max(0, v('ses')) * (15 + 11 * Math.sin(this.bos * 19) + 6 * Math.sin(this.bos * 31))), y0 = 118 - c * 0.35;
    e.agiz.setAttribute('d', `M${f(-w)} ${f(y0)}Q0 ${f(y0 + c - o * 0.25)} ${f(w)} ${f(y0)}Q${f(w * 0.75)} ${f(y0 + c + o * 1.2)} 0 ${f(y0 + c * 0.6 + o * 1.15)}Q${f(-w * 0.75)} ${f(y0 + c + o * 1.2)} ${f(-w)} ${f(y0)}Z`);
    e.agiz.style.fillOpacity = o > 3 ? 1 : 0;
    if (o <= 3) e.agiz.setAttribute('d', `M${f(-w)} ${f(y0)}Q0 ${f(y0 + c)} ${f(w)} ${f(y0)}`);
    const dl = Math.max(0, o - 16);
    e.dil.setAttribute('d', dl > 1 ? `M${f(-w * 0.42)} ${f(y0 + c * 0.6 + o * 0.92)}Q0 ${f(y0 + c * 0.6 + o * 0.92 - dl * 0.7)} ${f(w * 0.42)} ${f(y0 + c * 0.6 + o * 0.92)}Q0 ${f(y0 + c * 0.6 + o * 1.12)} ${f(-w * 0.42)} ${f(y0 + c * 0.6 + o * 0.92)}Z` : '');
    e.zz.style.opacity = ad === 'uyku' ? 0.35 + 0.35 * Math.sin(this.bos * 1.6) : 0;
  }
}
