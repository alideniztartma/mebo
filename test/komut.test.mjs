// Türkçe komut zinciri testleri
import { coz } from '../web/src/komut.js';
const k = (a) => a.map((x) => x.t + (x.y === -1 ? '-' : '') + (x.der || x.sn || x.cm || (x.no !== undefined ? '#' + x.no : '') || (x.metin ? ':' + x.metin : '')) + (x.hiz ? (x.hiz > 0 ? '!' : '~') : '')).join(' ');
const T = [
  ['ileri git', 'git1'], ['geri gel', 'git-1'], ['3 saniye ileri git', 'git3'], ['üç saniye geri git', 'git-3'], ['bir buçuk saniye ileri git', 'git1.5'],
  ['sağa dön', 'don90'], ['sola dön', 'don-90'], ['sola 45 derece dön', 'don-45'], ['arkanı dön', 'don180'], ['iki tur at', 'don360 don360'], ['yarım tur dön', 'don180'], ['sola bir tur at', 'don-360'],
  ['İleri git, sonra sağa dön ve havla', 'git1 don90 ses#13'], ['40 santim geri gel, iki tur at', 'yol-40 don360 don360'], ['50 cm ileri git', 'yol50'], ['bir metre ilerle', 'yol100'],
  ['duvara 30 santim kalana kadar git', 'engel30'], ['engele kadar git', 'engel'], ['hızlı koş', 'git1!'], ['yavaşça ileri git', 'git1~'],
  ['üçgen çiz', 'git1 don120 git1 don120 git1 don120'], ['iki kere havla', 'ses#13 ses#13'], ['üç kere sağa dön sonra korna çal', 'don90 don90 don90 korna'],
  ['ileri git sağa dön', 'git1 don90'], ['ileri git sağa dön dans et havla', 'git1 don90 numara#dans ses#13'], ['beni takip et 10 saniye', 'mod10'], ['ileri git 3 saniye', 'git3'], ['geri git iki tur at', 'git-1 don360 don360'], ['zıpla 3 kere', 'zipla zipla zipla'], ['5 saniye bekle sonra dans et', 'bekle5 numara#dans'], ['on saniye hiperaktif ol sonra ölü taklidi yap', 'yasa10 olu'],
  ['10 saniye beni takip et', 'mod10'], ['mebo lütfen merhaba millet de', 'soyle:merhaba millet'], ['kuyruk salla ve zıpla', 'salla zipla'], ['nasılsın', null], ['seni seviyorum', null], ['şaka yap', null],
  ['adın ne', null], ['kaç santim var önünde', null], ['ileri git, muz ye, sağa dön', 'ANLAMADI:muz ye'], ['ileri git ve sola dön, bunu 2 kere tekrarla', 'git1 don-90 git1 don-90'], ['sekiz çiz', 'kavis3 kavis-3'], ['biraz geri çekil', 'git-0.5'], ['hayır oraya gitme', 'azar'], ['eve dön', 'ev'], ['günaydın', null], ['iyi geceler', null], ['teşekkür ederim', null],
];
let kaldi = 0;
for (const [m, b] of T) { const c = coz(m), g = c === null ? null : c.anlasilmayan ? 'ANLAMADI:' + c.anlasilmayan : k(c.adim); if (g !== b && b !== undefined) { kaldi++; console.log('  ✗ ' + m + ' → ' + g + '   beklenen: ' + b); } }
console.log(`${T.length - kaldi} geçti, ${kaldi} kaldı`); process.exit(kaldi ? 1 : 0);
