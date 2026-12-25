/* Bağlantı yolları: telefon (Android köprüsü), tarayıcı (Web Bluetooth), sanal robot.
   Hepsinin ortak yüzü: ac(), yaz(metin ≤20 bayt), kapat(), onVeri, onKop */
const U = (x) => `0000${x}-0000-1000-8000-00805f9b34fb`;
const SERVIS = [U('ffe0'), U('fff0'), U('dfb0'), '6e400001-b5a3-f393-e0a9-e50e24dcca9e', '49535343-fe7d-4ae5-8fa9-9fafd205e455'];
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
const zamanAsimi = (p, ms, ad) => Promise.race([p, bekle(ms).then(() => { throw new Error(ad); })]);

export const android = () => window.MeboAndroid || null;
export const webBluetooth = () => !!(navigator.bluetooth && navigator.bluetooth.requestDevice);

/* ---- Android ---- */
const yerel = { aktif: null, tarama: null };
window.meboYerel = (tur, v) => {
  if (tur === 'cihaz' || tur === 'tarama') { if (yerel.tarama) yerel.tarama(tur, v); return; }
  if (tur === 'gorunum' || tur === 'dur') { if (yerel.sistem) yerel.sistem(tur, v); return; }
  if (tur === 'jiro') { if (yerel.jiro) yerel.jiro(v); return; }
  if (tur === 'soz' || tur === 'sozhata' || tur === 'konusma') { if (yerel.ses) yerel.ses(tur, v); return; }
  if (yerel.aktif) yerel.aktif.olay(tur, v);
};
export function sistemOlayi(f) { yerel.sistem = f; }
export function jiroOlayi(f) { yerel.jiro = f; }
export function sesOlayi(f) { yerel.ses = f; }
export function tara(f) { yerel.tarama = f; android().tara(); }
export function taramaBitir() { yerel.tarama = null; if (android()) android().taramaBitir(); }
export class AndroidHat {
  constructor(cihaz) { this.cihaz = cihaz; this.ad = cihaz.ad; this.kimlik = cihaz.adres; }
  ac() {
    yerel.aktif = this; this.yenilenir = true;
    return new Promise((ok, hata) => { this._ok = ok; this._hata = hata; android().baglan(this.cihaz.adres); });
  }
  olay(tur, v) {
    if (tur === 'acildi') { this.acik = true; if (this._ok) this._ok(); this._ok = null; }
    else if (tur === 'veri') { if (this.onVeri) this.onVeri(v); }
    else if (tur === 'yazildi') { const y = this._y; this._y = null; if (y) y(); }
    else if (tur === 'koptu') {
      const acikti = this.acik; this.acik = false;
      if (yerel.aktif === this) yerel.aktif = null;
      const y = this._y; this._y = null; if (y) y();
      if (!acikti && this._hata) { this._hata(new Error(v)); this._hata = null; }
      else if (acikti && this.onKop) this.onKop(v);
    }
  }
  yaz(s) {
    if (!this.acik) return Promise.reject(new Error('kapalı'));
    return Promise.race([new Promise((r) => { this._y = r; android().yaz(s); }), bekle(400)]);
  }
  tazele() { try { if (this.acik && android().tazele) android().tazele(); } catch (e) { /* eski köprü */ } }
  kapat() { if (yerel.aktif === this) { this.acik = false; yerel.aktif = null; android().kapat(); } }
}

/* ---- Tarayıcı ---- */
export class WebHat {
  constructor(cihaz) { this.cihaz = cihaz; this.kimlik = cihaz.id; }
  static async sec() {
    return navigator.bluetooth.requestDevice({
      filters: [{ services: [SERVIS[0]] }, ...['HM', 'MLT', 'BT', 'JDY', 'AT-09', 'CC41', 'MEB', 'Meb'].map((namePrefix) => ({ namePrefix }))],
      optionalServices: SERVIS,
    });
  }
  async ac() {
    this.ad = this.cihaz.name || 'Robot'; this.yenilenir = true;
    const kop = () => { this.cihaz.removeEventListener('gattserverdisconnected', kop); if (this.acik) { this.acik = false; if (this.onKop) this.onKop('uzak'); } };
    const gatt = await zamanAsimi(this.cihaz.gatt.connect(), 12000, 'zaman');
    let yaz, oku;
    for (const s of SERVIS) {
      let kr; try { kr = await (await gatt.getPrimaryService(s)).getCharacteristics(); } catch (e) { continue; }
      oku = kr.find((c) => c.properties.notify || c.properties.indicate);
      const y = (c) => c.properties.writeWithoutResponse || c.properties.write;
      yaz = oku && y(oku) ? oku : kr.find(y);
      if (oku && yaz) break;
    }
    if (!oku || !yaz) { gatt.disconnect(); throw new Error('servis'); }
    this.yazan = yaz; this.okunan = oku;
    oku.addEventListener('characteristicvaluechanged', (e) => {
      const v = e.target.value; let s = ''; for (let i = 0; i < v.byteLength; i++) s += String.fromCharCode(v.getUint8(i));
      if (this.onVeri) this.onVeri(s);
    });
    await oku.startNotifications();
    this.cihaz.addEventListener('gattserverdisconnected', kop);
    this.acik = true;
  }
  async yaz(s) {
    const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    const y = this.yazan;
    if (y.properties.writeWithoutResponse && y.writeValueWithoutResponse) await y.writeValueWithoutResponse(b);
    else if (y.properties.write && y.writeValueWithResponse) await y.writeValueWithResponse(b);
    else await y.writeValue(b);
    await bekle(8);                               // ucuz HM-10 kopyaları peş peşe pakette bayt kaçırabiliyor
  }
  async tazele() { try { await this.okunan.startNotifications(); } catch (e) { /* hat meşgul, sonra yine denenir */ } }
  kapat() { this.acik = false; try { this.cihaz.gatt.disconnect(); } catch (e) { /* zaten kapalı */ } }
}

/* ---- Sanal robot ---- */
export class SanalHat {
  constructor(dunya) { this.d = dunya; this.ad = 'Sanal robot'; }
  async ac() { this.acik = true; this.d.bagli = true; this.d.onVeri = (s) => setTimeout(() => { if (this.acik && this.onVeri) this.onVeri(s); }, 25); }
  async yaz(s) { setTimeout(() => { if (this.acik) this.d.gonder(s); }, 15); await bekle(4); }
  kopar() { this.acik = false; this.d.bagli = false; if (this.onKop) this.onKop('kopardin'); }
  kapat() { this.acik = false; this.d.bagli = false; }
}
