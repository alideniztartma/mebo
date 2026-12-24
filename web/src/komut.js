/* Türkçe komut zinciri çözücü. "50 santim git, sonra iki kere sağa dön ve havla" -> adım listesi.
   Dönüş: { adim, dongu } | { anlasilmayan } | null (hareket komutu değil, sohbet olabilir) */
import { sade } from './zeka.js';
const SAYI = { yarım: 0.5, bir: 1, iki: 2, üç: 3, dört: 4, beş: 5, altı: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10, onbeş: 15, yirmi: 20, otuz: 30, kırk: 40, kırkbeş: 45, elli: 50, altmış: 60, yetmiş: 70, seksen: 80, doksan: 90, yüz: 100 };
const N = '(\\d+(?: buçuk)?|bir buçuk|' + Object.keys(SAYI).join('|') + ')';
const sayi = (s) => (s === 'bir buçuk' ? 1.5 : /buçuk/.test(s) ? parseInt(s, 10) + 0.5 : SAYI[s] !== undefined ? SAYI[s] : +s);
const al = (m, birim) => { const e = m.match(new RegExp(' ' + N + ' ?(?:' + birim + ')')); return e ? sayi(e[1]) : null; };
const don = (y, der) => ({ t: 'don', y, der });
const sekil = (n, sn, y) => { const a = []; for (let i = 0; i < n; i++) a.push({ t: 'git', y: 1, sn }, don(y || 1, Math.round(360 / n))); return a; };

function cumle(ham) {
  let m = ' ' + ham + ' ';
  const v = (r) => r.test(m), sn = al(m, 'saniye|sn '), cm = al(m, 'santim|cm ') || (al(m, 'metre') || 0) * 100 || null;
  const hiz = v(/ (hızlı\S*|koş\S*|çabuk|fırla|uçar?ak) /) ? 1 : v(/ yavaş\S* /) ? -1 : 0, H = (a) => (hiz ? a.map((x) => Object.assign({ hiz }, x)) : a);
  const yon = v(/ sol\S* /) ? -1 : 1, boy = v(/ (büyük|kocaman) /) ? 1.5 : v(/ (küçük|minik|ufak) /) ? 0.5 : 1;
  let e;
  if ((e = m.match(/^ (.+) (?:de|diye bağır|diye seslen|söyle) $/)) && !v(/ şarkı /)) return [{ t: 'soyle', metin: e[1] }];
  if (v(/ (hayır|yapma|gitme|oraya değil|yanlış|yasak|olmaz) /)) return [{ t: 'azar' }];
  if (v(/ (eve|evine|başladığın yere|başa) (dön|git|gel)/)) return [{ t: 'ev' }];
  if (v(/ kare /)) return H(sekil(4, boy, yon));
  if (v(/ üçgen /)) return H(sekil(3, boy, yon));
  if (v(/ (altıgen) /)) return H(sekil(6, boy * 0.6, yon));
  if (v(/ yıldız /)) { const a = []; for (let i = 0; i < 5; i++) a.push({ t: 'git', y: 1, sn: boy }, don(yon, 144)); return H(a); }
  if (v(/ (daire|çember|yuvarlak) /)) return [{ t: 'kavis', y: yon, sn: 4 * boy }];
  if (v(/ sekiz (çiz|yap)/)) return [{ t: 'kavis', y: 1, sn: 3 * boy }, { t: 'kavis', y: -1, sn: 3 * boy }];
  if (v(/ zikzak|zigzag /)) { const a = [don(1, 35)]; for (let i = 0; i < 4; i++) a.push({ t: 'git', y: 1, sn: 0.6 }, don(i % 2 ? 1 : -1, 70)); a.push(don(1, 35)); return H(a); }
  if (v(/ dans /)) return [{ t: 'numara', no: 'dans' }];
  if (v(/ (selam ver|selamla)/)) return [{ t: 'numara', no: 'selam' }];
  if (v(/ topaç /)) return [{ t: 'numara', no: 'topac' }];
  if (v(/ (havla\S*|hav hav) /)) return [{ t: 'ses', no: 13, ad: 'Havla' }];
  if (v(/ (mırla\S*|miyavla\S*|mırılda\S*) /)) return [{ t: 'ses', no: 10, ad: 'Mırla' }];
  if (v(/ esne /)) return [{ t: 'ses', no: 12, ad: 'Esne' }];
  if (v(/ (ağla|sızlan|üzül)\S* /)) return [{ t: 'ses', no: 11, ad: 'Sızlan', yuz: 'endise' }];
  if (v(/ (cıvılda|öt|şakı|robotça konuş)\S* /) && !v(/ korna /)) return [{ t: 'civil' }];
  if (v(/ (kuyruk|kuyruğunu) (salla)/) || v(/ sallan /)) return [{ t: 'salla' }];
  if (v(/ (zıpla|hopla)\S* /)) return [{ t: 'zipla' }];
  if (v(/ kuyruğunu (kovala|yakala)/)) return [{ t: 'ses', no: 15, ad: 'Oyun sesi' }, don(1, 360), don(1, 360)];
  if (v(/ (ölü taklidi|öl) /)) return [{ t: 'olu' }];
  if (v(/ kokla\S* /)) return [{ t: 'kokla' }];
  if (v(/ (korna|düdük|bip)\S* /)) return [{ t: 'korna' }];
  if (v(/ (şarkı|melodi|müzik)\S* /)) return [{ t: 'melodi', no: 5 }];
  if (v(/ (bekle|dur|sabret)\S* /) && sn) return [{ t: 'bekle', sn: Math.min(30, sn) }];
  if (v(/ bekle /)) return [{ t: 'bekle', sn: 1 }];
  if (v(/ (hiperaktif|çıldır|coş|kudur)\S* /)) return [{ t: 'yasa', tempo: 'hiper', sn: sn || 0 }];
  if (v(/ çizgi\S* /)) return [{ t: 'mod', no: 1, sn: sn || 0 }];
  if (v(/ (takip|peşim\S*|elimi) /)) return [{ t: 'mod', no: 3, sn: sn || 0 }];
  if (v(/ engel\S* (kaç|gez)\S* /)) return [{ t: 'mod', no: 2, sn: sn || 0 }];
  if (v(/ (gez|dolaş|takıl|canlan|serbest|oyna)\S* /)) return [{ t: 'yasa', tempo: 'canli', sn: sn || 0 }];
  if (v(/ (etraf\S*|çevre\S*) (bak|tara|kontrol)\S* /) || v(/ tara /)) return [{ t: 'tara' }];
  // dönüşler
  const der = al(m, 'derece'), tur = al(m, 'tur '), geri = v(/ (geri|geriye|arkaya) (git|gel|kaç|çekil|yürü|\d|bir|iki|üç)/) || / geri $| geriye $| geri çekil/.test(m);
  if (v(/ (arkanı|arkaya) dön/) || v(/ geri dön /)) return H([don(yon, 180)]);
  if (tur !== null && v(/ (tur|dön|at)\S* /)) { const a = []; for (let k = Math.min(10, tur) * 360; k > 0; k -= 360) a.push(don(yon, Math.min(360, k))); return a; }
  if (v(/ (etrafında|yerinde|kendi) .*dön/)) return [don(yon, 360)];
  if (v(/ (sağ|sol)\S* /) && !cm && !(sn && v(/ (git|kay)\S* /))) return [don(yon, Math.min(360, der || (v(/ (hafif|biraz|azıcık)\S* /) ? 30 : 90)))];
  if (der) return [don(yon, Math.min(360, der))];
  // ilerleme
  if (v(/ (duvar|engel)\S* /) && v(/ (kadar|kala|git|yaklaş|dayan)\S* /)) return H([{ t: 'engel', cm: cm ? Math.max(6, Math.min(150, cm)) : 0 }]);
  if (v(/ (ileri|git|yürü|ilerle|düz|koş|fırla|geri|geriye|gel|yaklaş|uzaklaş|çekil)\S* /)) {
    const y = geri || v(/ (geri|geriye|uzaklaş|çekil)\S* /) ? -1 : 1, on = v(/ (sağ|sol)\S* /) ? [don(yon, 90)] : [];
    if (cm) return on.concat(H([{ t: 'yol', y, cm: Math.min(300, cm) }]));
    return on.concat(H([{ t: 'git', y, sn: Math.min(20, sn || (v(/ (biraz|azıcık) /) ? 0.5 : 1)) }]));
  }
  if (v(/ dön\S* /)) return [don(yon, 90)];
  return null;
}

export function coz(ham) {
  let m = sade(ham.replace(/[,;.!?]+/g, ' sonra ')).replace(/(?:^| )(mebo|lütfen|hadi|haydi|şimdi|hemen|bana|bir de)(?= |$)/g, ' ').replace(/\s+/g, ' ').trim();
  if (!m) return null;
  let dongu = false, tekrar = 1;
  m = (' ' + m + ' ').replace(/ (sürekli|durmadan|hiç durmadan|sonsuza kadar) /, () => { dongu = true; return ' '; });
  const he = m.match(new RegExp(' (?:hepsini|bunları|bunu) ' + N + ' (?:kere|kez|defa) (?:yap\\S*|tekrarla\\S*)? ?')); if (he) { tekrar = Math.min(20, sayi(he[1])); m = m.replace(he[0], ' '); }
  // konuşurken "sonra" demeden dizilen komutlar: fiilden sonra yeni komut başlar
  m = m.replace(/ (git|gel|dön|çal|çiz|havla|zıpla|hopla|salla|bekle|at|koş|yürü|ilerle|et|bak|cıvılda|mırla|çekil|kokla|kovala)(?= (?!kadar |sonra |ve |diye |ardından ))(?= \S)/g, ' $1 sonra');
  m = m.replace(new RegExp(' sonra (?=' + N + ' (?:saniye|sn|santim|cm|derece|kere|kez|defa) (?:sonra |ve |$))', 'g'), ' ');
  const p = m.split(/ (?:(?:ondan|bundan|daha) sonra|ardından|arkasından|sonra|en son|en sonunda|ve) /).map((x) => x.replace(/ (sonra|ve) /g, ' ').trim()).filter((x) => x && x !== 'sonra' && x !== 've');
  if (!p.length) return null;
  let a = [];
  for (const c of p) {
    let k = 1, q = c; const e = (' ' + c + ' ').match(new RegExp(' ' + N + ' (?:kere|kez|defa) ')); if (e) { k = Math.max(1, Math.min(20, Math.round(sayi(e[1])))); q = (' ' + c + ' ').replace(e[0], ' ').trim(); }
    const s = cumle(q); if (!s) { if (p.length === 1) return null; return { anlasilmayan: c }; }
    for (let i = 0; i < k; i++) a = a.concat(s);
  }
  let t = []; for (let i = 0; i < tekrar; i++) t = t.concat(a);
  return { adim: t.slice(0, 200).map((x) => Object.assign({}, x)), dongu };
}
