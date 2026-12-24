/*
  MEBO - Okul robotu yazılımı 4.4          Kart: Arduino Uno

  Robotzade'nin çalışan örnek kodları temel alındı. Pinler, 9600 baud hız,
  motor yönleri, PWM frekansı ve F B L R S harfleri aynıdır.

  PİNLER
    Sol motor    ileri D6,  geri D5       Çizgi sensörü  sol A0, orta A1, sağ A2
    Sağ motor    ileri D9,  geri D10      Buton          D12
    Mesafe       TRIG D8,   ECHO D7       Buzzer         D13
    HM-10        D0 / D1 (kod yüklerken modülü soketinden çıkar!)

  ESKİ PROTOKOL (aynen çalışır; cevaplar da aynıdır)
    F ileri   B geri   L sola dön   R sağa dön   S dur
    Tek fark: güvenlik için harf ESKI_SURE içinde tekrar gelmezse robot durur.

  YENİ KOMUTLAR   #KOMUT,sayı,sayı*TOPLAM\n
    TOPLAM: '#' ile '*' arasındaki karakterlerin XOR'u, 3 haneli ondalık.
    Bozulan satır uygulanmaz. Bu komutların içinde F B L R S harfi hiç geçmez,
    bu yüzden fabrika yazılımına yanlışlıkla gitse bile robot kımıldamaz.
      ?                          tanış            -> #I,MEBO,4.4
      M,sol,sag                  motor gücü -255..255 (en geç 600 ms'de bir yinele)
      D,sol,sag,ms               süreli hareket, en çok 1500 ms
      A,mod,guc                  0 dur 1 çizgi 2 engelden kaç 3 elini takip et
      Q,adim,ms,guc              yerinde dönerek tarama -> #G,adım,cm ... #G,-1,0
      H,hz,ms                    korna (hz 0: buzzer'a düz akım)
      N,no                       ses 0..15 (cıvıltı, mırlama, havlama...)
      X / Z                      acil dur / acil durdurmayı kaldır
      K,fren,cm,siyah,motor,trim ayarlar (fren: 1 açık, +2 masa kenarı koruması;
                                    motor: 1 sol ters, 2 sağ ters, 4 yer değiş)
      P,n                        yaşıyorum        -> #O,n
    Robotun gönderdikleri
      #T,cm,cizgi,sol,sag,mod,bayrak,bozuk     (cm: 0 önü açık, -1 sensör cevap vermiyor)
      #E,kod    1 buton 2 bağlantı sustu 3 çizgi yok 4 sıkıştı 5 sensör yok 6 süre bitti 7 acil kalktı 8 ayar iste
                 9 elini kaybettim
      #V,mV,enaz,tavan   5V hattının gerilimi, son satırdan beri en düşüğü, izin verilen en çok güç
*/
#include <Arduino.h>

// ------------------------------ Ayarlar ------------------------------
const unsigned int ESKI_SURE   = 1000;  // ms, tek harfli komutun ömrü (0: fabrikadaki gibi sınırsız)
const unsigned int SURUS_SURE  = 600;   // ms, M komutu bu sürede yinelenmezse dur
const unsigned int OTO_SURE    = 1000;  // ms, otonom modda telefon susarsa dur
const int  ENGEL_CM  = 20;              // engelden kaçma mesafesi (fabrika değeri)
const int  TAKIP_CM  = 15;              // takipte elinle arasında tuttuğu mesafe
const int  TAKIP_UZAK = 50;             // takipte görülen en uzak el
const unsigned int DONUS_SURE = 130;    // ms, engelde ilk dönüş; sonra önü açılana dek döner

// ------------------------------- Pinler ------------------------------
const uint8_t SOL_GERI = 5, SOL_ILERI = 6, SAG_ILERI = 9, SAG_GERI = 10;
const uint8_t TRIG = 8, ECHO = 7, BUTON = 12, BUZZER = 13;
const uint8_t CIZGI_SOL = A0, CIZGI_ORTA = A1, CIZGI_SAG = A2;

// Fabrika kodu Timer0'ı 8 kat hızlandırdığı için millis()/micros() de 8 kat
// hızlı sayar. Süreler hep bu iki fonksiyonla, gerçek zamana çevrilerek ölçülür.
unsigned long gecenMs(unsigned long t0) { return (millis() - t0) >> 3; }
unsigned long gercekUs(unsigned long fark) { return fark >> 3; }

enum { MANUEL, CIZGI, KACIS, TAKIP, TARAMA, SURELI };
enum { E_BUTON = 1, E_BAGLANTI, E_CIZGI, E_SIKISTI, E_SENSOR, E_SURE, E_SERBEST, E_AYAR, E_KAYIP };

uint8_t mod = MANUEL;
int istekSol = 0, istekSag = 0;      // istenen güç
int gucSol = 0, gucSag = 0;          // motora gerçekten giden güç
int modGuc = 150;
bool acil = false;

bool frenAcik = true, siyahCizgi = false, engelVar = false;
bool kenarAcik = false, kenarVar = false;   // masa kenarı koruması (açık renk zeminde)
int  frenCm = 20, trim = 0;
uint8_t motorAyar = 0;

unsigned long sonSurus = 0, sonCerceve = 0, modBasi = 0;
unsigned int surusOmru = SURUS_SURE;
bool eskiSurus = false;              // son hareket tek harfli komuttan geldi
bool ayarsiz = true;                 // K komutu henüz gelmedi
bool oturum = false;                 // uygulama bağlı ve yeni protokolü konuşuyor

// ------------------------------ Gönderme -----------------------------
// Hat 9600 baud ve HM-10 kopyaları yoğun trafikte takılabiliyor: robot dururken ve hiçbir şey
// değişmiyorken telemetri seyrekleşir, değişiklik olunca yine en geç 100 ms içinde gider.
const unsigned int TELE_HIZLI = 100, TELE_SEYREK = 300, GERILIM_SURE = 2000;
// Robot asla göndermeyi beklemez; yer yoksa sonraki turda dener.
char cikis[44];
uint8_t cikisN = 0;
uint16_t bekleyenOlay = 0;
bool bekleyenTanis = false, bekleyenPing = false, bekleyenTarama = false;
int pingNo = 0, taramaNo = 0, taramaCm = 0;
unsigned int bozuk = 0;
unsigned long sonTelemetri = 0, sonGerilim = 0;
int teleCm = -9;
uint8_t teleDurum = 0;

void yazBasla(char tur) { cikisN = 0; cikis[cikisN++] = '#'; cikis[cikisN++] = tur; }
void yazSayi(int v) {
  char t[6]; uint8_t n = 0;
  cikis[cikisN++] = ',';
  if (v < 0) { cikis[cikisN++] = '-'; v = -v; }
  do { t[n++] = '0' + v % 10; v /= 10; } while (v);
  while (n) cikis[cikisN++] = t[--n];
}
bool yazBitir() {
  uint8_t x = 0;
  for (uint8_t i = 1; i < cikisN; i++) x ^= (uint8_t)cikis[i];
  cikis[cikisN++] = '*';
  cikis[cikisN++] = '0' + x / 100;
  cikis[cikisN++] = '0' + x / 10 % 10;
  cikis[cikisN++] = '0' + x % 10;
  cikis[cikisN++] = '\n';
  if (Serial.availableForWrite() < cikisN) return false;
  Serial.write((const uint8_t *)cikis, cikisN);
  return true;
}
void olay(uint8_t kod) { bekleyenOlay |= 1U << kod; }

// ------------------------------- Motorlar -----------------------------
void motorCifti(uint8_t ileri, uint8_t geri, int v) {
  if (v > 0)      { analogWrite(geri, 0);  analogWrite(ileri, v); }
  else if (v < 0) { analogWrite(ileri, 0); analogWrite(geri, -v); }
  else            { analogWrite(ileri, 0); analogWrite(geri, 0); }
}
int gidenSol = 0, gidenSag = 0;      // şu an pinlerdeki güç

// ------------------------------ Gerilim -------------------------------
// Uno kendi 5V hattını, içindeki 1.1V referansı ölçerek bulur (ek parça gerekmez, mutlak değer ±%10).
// Motor kalkınca hat çökerse Bluetooth modülü ya da kart yeniden başlar: bağlantı kopar.
// Çökme görülünce motor gücü hemen kısılır, hat toparlanınca yavaşça geri verilir.
const uint8_t TAVAN_ENAZ = 110;      // kısarken inilen en düşük güç (robot hâlâ yürür)
uint16_t vHam = 0, vBos = 0, vEnCok = 0;   // ADC sonucu x8, süzülmüş; gerilim DÜŞTÜKÇE BÜYÜR
uint8_t vSay = 0, tavan = 255;
unsigned long tavanT = 0, motorT = 0;

unsigned int mV(uint16_t ham) { return ham ? 9001800UL / ham : 0; }     // 1.1 V * 1023 * 8
bool cokuyor() { return vBos && vHam > vBos + vBos / 8; }                 // boştakinden ~%11 düşük (5,0 V -> 4,4 V)
void gerilimIsle() {
  if (ADCSRA & _BV(ADSC)) return;
  uint16_t a = ADC;
  ADCSRA |= _BV(ADSC);
  if (vSay < 200) { vSay++; vHam = a << 3; return; }        // referans otursun
  vHam += a - (vHam >> 3);
  if (vHam > vEnCok) vEnCok = vHam;
  if (gidenSol || gidenSag) motorT = millis();
  else if (!vBos) vBos = vHam;
  else if (gecenMs(motorT) > 400) {                         // boştaki değeri yavaşça izle
    if (vHam > vBos) vBos++; else if (vHam < vBos) vBos--;
  }
  if (cokuyor()) {
    if (gecenMs(tavanT) >= 3) {                             // önce şu anki güce in, sonra kıs
      int g = max(abs(gidenSol), abs(gidenSag));
      if (g && g < tavan) tavan = g;
      tavanT = millis(); tavan = tavan > TAVAN_ENAZ + 12 ? tavan - 12 : TAVAN_ENAZ;
    }
  } else if (tavan < 255 && gecenMs(tavanT) >= 25) { tavanT = millis(); tavan++; }
}

// Yumuşak kalkış: motor ilk anda çok akım çeker, pil gerilimi çöker, Bluetooth kopar.
// Güç 100'den başlayıp hızla artar, yön değişirken kısa bir an bırakılır. Durmak her zaman anında olur.
unsigned long rampaT = 0;
uint8_t birakSol = 0, birakSag = 0;  // yön değişiminde beklenen adım
void motorUygula() {
  int sol = gidenSol, sag = gidenSag;
  if (trim > 0) sol = (long)sol * (100 - trim) / 100;
  if (trim < 0) sag = (long)sag * (100 + trim) / 100;
  if (motorAyar & 4) { int t = sol; sol = sag; sag = t; }
  if (motorAyar & 1) sol = -sol;
  if (motorAyar & 2) sag = -sag;
  motorCifti(SOL_ILERI, SOL_GERI, sol);
  motorCifti(SAG_ILERI, SAG_GERI, sag);
}
int yumusat(int giden, int hedef, uint8_t &birak) {
  if (!hedef) { birak = 0; return 0; }
  if (giden && (giden > 0) != (hedef > 0)) { birak = 10; return 0; }
  if (birak) { birak--; return 0; }
  int h = min(abs(hedef), (int)tavan), g = max(abs(giden), 92) + 8;
  if (g > h) g = h;
  return hedef > 0 ? g : -g;
}
void motorIsle(bool hemen) {
  if (!hemen && gidenSol == gucSol && gidenSag == gucSag && tavan == 255) return;
  if (!hemen && gecenMs(rampaT) < 4) return;
  rampaT = millis();
  int s = eskiSurus && mod == MANUEL ? gucSol : yumusat(gidenSol, gucSol, birakSol);
  int r = eskiSurus && mod == MANUEL ? gucSag : yumusat(gidenSag, gucSag, birakSag);
  if (s == gidenSol && r == gidenSag) return;
  gidenSol = s; gidenSag = r;
  motorUygula();
}
void motorYaz(int sol, int sag) {
  if (acil) sol = sag = 0;
  if (sol == gucSol && sag == gucSag) return;
  gucSol = sol; gucSag = sag;
  motorIsle(true);
}
void dur() {
  mod = MANUEL;
  istekSol = istekSag = 0;
  motorYaz(0, 0);
}
void acilDur() { acil = true; dur(); }

extern int mesafe;
bool mesafeYakin();

// Elle sürüşte çarpışma freni: yalnızca ileri gidişi keser; geri ve yerinde dönüş serbest.
// Eski tek harfli komutlar fabrikadaki gibi frensiz çalışır.
void frenliSur(int sol, int sag) {
  int ileri = (sol + sag) / 2, donus = (sol - sag) / 2;
  if (mesafe < 0 && ileri < 0) engelVar = false;          // sensör sustuysa geri çekilince fren açılır
  if (kenarVar && !eskiSurus && ileri > 0) { motorYaz(0, 0); return; }
  if (frenAcik && !eskiSurus && ileri > 0) {
    if (engelVar) {
      if (abs(donus) < 60) donus = 0;
      sol = donus; sag = -donus;
    } else if (mesafeYakin() && ileri > 140) {
      sol = constrain(140 + donus, -255, 255);
      sag = constrain(140 - donus, -255, 255);
    }
  }
  motorYaz(sol, sag);
}

// --------------------------- Mesafe sensörü ---------------------------
// Fabrika koduyla aynı uzun tetik (5 ms LOW, 10 ms HIGH), ama beklemeden:
// yankı süresini D7 kesmesi ölçer, robot bu sırada komut dinlemeye devam eder.
volatile uint8_t yanki = 0;          // 0 kapalı, 1 yükselmeyi bekle, 2 düşmeyi bekle, 3 hazır
volatile unsigned long yankiBas = 0, yankiSon = 0;
enum { S_BEKLE, S_TETIK, S_YANKI, S_MESGUL };
uint8_t sonar = S_BEKLE;
unsigned long sonarT = 0;
unsigned long erkenUs = 0;           // tetik sürerken tamamlanan yankı (bazı kopya sensörler)
int olcum[3] = {500, 500, 500};
uint8_t olcumI = 0, olcumsuz = 0;
unsigned int olcumNo = 0;            // toplam geçerli ölçüm
int mesafe = -1;                     // cm; 0 önü açık, -1 sensör cevap vermiyor

ISR(PCINT2_vect) {
  bool yuksek = PIND & _BV(PD7);
  if (yanki == 1 && yuksek)       { yankiBas = micros(); yanki = 2; }
  else if (yanki == 2 && !yuksek) { yankiSon = micros(); yanki = 3; }
}

bool mesafeYakin() { return mesafe > 0 && mesafe < frenCm + 15; }

void olcumEkle(unsigned long us) {
  int cm = us > 23200UL ? 500 : (int)(us / 58);
  if (cm < 1) cm = 1;
  if (mesafe < 0) olcum[0] = olcum[1] = olcum[2] = cm;
  olcum[olcumI] = cm; olcumI = (olcumI + 1) % 3;
  olcumsuz = 0; olcumNo++;
  int a = olcum[0], b = olcum[1], c = olcum[2];
  int orta = max(min(a, b), min(max(a, b), c));
  mesafe = orta >= 500 ? 0 : orta;
  if (mesafe > 0 && mesafe <= frenCm) engelVar = true;
  else if (mesafe == 0 || mesafe > frenCm + 4) engelVar = false;
}
void olcumYok() {
  if (olcumsuz < 5) olcumsuz++;
  else mesafe = -1;                  // engelVar korunur: robot kör halde ileri atılmasın
}
void sonarIsle() {
  switch (sonar) {
    case S_BEKLE:
      if (gecenMs(sonarT) < 25) return;
      if (digitalRead(ECHO) == HIGH) { sonarT = millis(); sonar = S_MESGUL; return; }
      noInterrupts(); yanki = 1; interrupts();
      erkenUs = 0;
      digitalWrite(TRIG, HIGH);
      sonarT = millis(); sonar = S_TETIK;
      break;
    case S_TETIK:
      if (gecenMs(sonarT) < 10) return;
      noInterrupts();
      if (yanki == 3) { erkenUs = gercekUs(yankiSon - yankiBas); yanki = 1; }
      interrupts();
      digitalWrite(TRIG, LOW);
      sonarT = millis(); sonar = S_YANKI;
      break;
    case S_YANKI: {
      noInterrupts();
      uint8_t y = yanki;
      unsigned long us = yankiSon - yankiBas;
      interrupts();
      if (y == 3) olcumEkle(gercekUs(us));
      else if (gecenMs(sonarT) < 45) return;
      else if (y == 2) { olcumEkle(30000UL); yanki = 0; sonarT = millis(); sonar = S_MESGUL; return; }
      else if (erkenUs) olcumEkle(erkenUs);
      else olcumYok();
      yanki = 0;
      sonarT = millis(); sonar = S_BEKLE;
      break;
    }
    case S_MESGUL:                   // önü boşken ECHO'yu uzun süre HIGH tutan sensörler
      if (digitalRead(ECHO) == LOW) { sonarT = millis(); sonar = S_BEKLE; }
      else if (gecenMs(sonarT) > 300) { olcumsuz = 5; olcumYok(); sonarT = millis(); }
      break;
  }
}

// ---------------------------- Çizgi sensörü ---------------------------
// Fabrika: siyah zemin, beyaz çizgi -> çizgi üstünde LOW.
uint8_t cizgiOku() {
  uint8_t ust = siyahCizgi ? HIGH : LOW;
  return (digitalRead(CIZGI_SOL)  == ust ? 4 : 0) |
         (digitalRead(CIZGI_ORTA) == ust ? 2 : 0) |
         (digitalRead(CIZGI_SAG)  == ust ? 1 : 0);
}

// Masanın kenarında zemin yansıtmaz: açık renk zeminde üç sensör birden kararır.
unsigned long kenarT = 0;
void kenarBak() {
  bool koyu = digitalRead(CIZGI_SOL) == HIGH && digitalRead(CIZGI_ORTA) == HIGH && digitalRead(CIZGI_SAG) == HIGH;
  if (!koyu || !kenarAcik) kenarT = millis();
  kenarVar = kenarAcik && gecenMs(kenarT) >= 5;
}

// -------------------------------- Ses ---------------------------------
// Kayan sesler: her parça {başlangıç Hz, bitiş Hz, ms}. Hz 0 sessizlik, ms 0 parça sonu.
struct Nota { uint16_t bas, son, ms; };
const Nota NOTALAR[] PROGMEM = {
  {1047, 1047, 90}, {1319, 1319, 90}, {1568, 1568, 150}, {0, 0, 0},                       // 0 merhaba
  {1568, 1568, 70}, {2093, 2093, 70}, {1568, 1568, 70}, {2093, 2093, 160}, {0, 0, 0},     // 1 mutlu
  {784, 784, 180}, {659, 659, 180}, {523, 523, 320}, {0, 0, 0},                           // 2 üzgün
  {880, 880, 60}, {1760, 1760, 160}, {0, 0, 0},                                           // 3 şaşkın
  {523, 523, 220}, {440, 440, 320}, {0, 0, 0},                                            // 4 uykulu
  {1047, 1047, 110}, {1047, 1047, 110}, {1568, 1568, 110}, {1568, 1568, 110}, {1760, 1760, 110}, {1760, 1760, 110}, {1568, 1568, 220}, {0, 0, 0}, // 5 dans
  {1300, 2500, 70}, {2500, 1600, 60}, {0, 0, 35}, {1600, 3000, 90}, {0, 0, 0},            // 6 sevinç cıvıltısı
  {2900, 1100, 110}, {0, 0, 40}, {2300, 1000, 90}, {0, 0, 0},                             // 7 irkilme
  {700, 1050, 120}, {0, 0, 70}, {850, 1750, 210}, {0, 0, 0},                              // 8 merak
  {320, 560, 45}, {0, 0, 70}, {320, 600, 45}, {0, 0, 70}, {340, 640, 45}, {0, 0, 0},      // 9 koklama
  {130, 170, 55}, {0, 0, 25}, {130, 170, 55}, {0, 0, 25}, {130, 170, 55}, {0, 0, 25}, {130, 170, 55}, {0, 0, 25}, {130, 170, 55}, {0, 0, 25}, {140, 190, 70}, {0, 0, 0}, // 10 mırlama
  {1150, 620, 420}, {0, 0, 70}, {950, 460, 520}, {0, 0, 0},                               // 11 sızlanma
  {480, 950, 380}, {950, 300, 620}, {0, 0, 0},                                            // 12 esneme
  {620, 260, 75}, {0, 0, 95}, {660, 250, 85}, {0, 0, 0},                                  // 13 havlama
  {140, 230, 480}, {0, 0, 260}, {210, 110, 520}, {0, 0, 0},                               // 14 horlama
  {900, 1900, 80}, {1900, 900, 80}, {900, 2700, 130}, {0, 0, 0},                          // 15 oyun daveti
};
const int SON_MELODI = 15;
int8_t notaI = -1;
unsigned long sesT = 0, kayT = 0;
unsigned int sesMs = 0, sesBas = 0, sesSon = 0;
bool sesVar = false;

void sesKes() { noTone(BUZZER); digitalWrite(BUZZER, LOW); sesVar = false; notaI = -1; }
void sesCal(unsigned int bas, unsigned int son, unsigned int ms) {
  if (bas) tone(BUZZER, bas); else { noTone(BUZZER); digitalWrite(BUZZER, LOW); }
  sesBas = bas; sesSon = son; sesVar = true; sesMs = ms; sesT = kayT = millis();
}
void notaCal() {
  Nota n; memcpy_P(&n, &NOTALAR[notaI], sizeof n);
  if (!n.ms) { sesKes(); return; }
  sesCal(n.bas, n.son, n.ms);
}
void melodi(int no) {
  if (no < 0 || no > SON_MELODI) return;
  uint8_t i = 0;
  while (no) { Nota n; memcpy_P(&n, &NOTALAR[i++], sizeof n); if (!n.ms) no--; }
  notaI = i; notaCal();
}
void sesIsle() {
  if (!sesVar) return;
  unsigned long g = gecenMs(sesT);
  if (g >= sesMs) { if (notaI >= 0) { notaI++; notaCal(); } else sesKes(); return; }
  if (sesBas != sesSon && gecenMs(kayT) >= 7) {
    kayT = millis();
    tone(BUZZER, (unsigned int)((long)sesBas + ((long)sesSon - (long)sesBas) * (long)g / (long)sesMs));
  }
}

// ------------------------------- Modlar -------------------------------
unsigned long cizgiT = 0;
int cizgiSol = 0, cizgiSag = 0;

void takipSifirla();
void modBasla(uint8_t m, int guc) {
  dur();
  if (m == MANUEL || acil) return;
  if (m != CIZGI && mesafe < 0) { olay(E_SENSOR); return; }
  mod = m; modGuc = guc;
  takipSifirla();
  cizgiSol = cizgiSag = 0;
  cizgiT = modBasi = millis();
}
void modBitir(uint8_t kod) { dur(); olay(kod); }

void cizgiIzle() {
  uint8_t c = cizgiOku();
  int hizli = modGuc, yavas = (long)modGuc * 4 / 5;      // fabrika: 150 / 120
  bool belli = true;
  switch (c) {
    case 2: cizgiSol = hizli; cizgiSag = hizli; break;   // orta: düz
    case 6: cizgiSol = yavas; cizgiSag = hizli; break;   // sol+orta: hafif sola
    case 3: cizgiSol = hizli; cizgiSag = yavas; break;   // sağ+orta: hafif sağa
    case 4: cizgiSol = 0;     cizgiSag = hizli; break;   // sol: sola
    case 1: cizgiSol = hizli; cizgiSag = 0;     break;   // sağ: sağa
    default: belli = false;                              // kayıp / kavşak: son hareketi sürdür
  }
  if (belli) cizgiT = millis();
  else if (gecenMs(cizgiT) > (c ? 1500 : 700)) { modBitir(E_CIZGI); return; }
  if (frenAcik && engelVar && mesafe < 0) { modBitir(E_SENSOR); return; }
  if (frenAcik && engelVar) { cizgiT = millis(); motorYaz(0, 0); }
  else motorYaz(cizgiSol, cizgiSag);
}
// Önü boşken gider; engelde bazen sağa bazen sola döner, burnunun dibindeyse önce geri çekilir,
// mesafe hiç değişmiyorsa takıldığını anlayıp kurtulmaya çalışır.
enum { K_GIT, K_GERI, K_DON };
uint8_t kacDurum = K_GIT, donusSay = 0;
int8_t kacYon = -1;
unsigned long kacT = 0, takiliT = 0;
int takiliCm = 0;
void kacGec(uint8_t d) { kacDurum = d; kacT = millis(); }
void engeldenKac() {
  if (mesafe < 0) { modBitir(E_SENSOR); return; }
  bool yakin = mesafe > 0 && mesafe < ENGEL_CM;
  switch (kacDurum) {
    case K_GIT:
      if (mesafe == 0 || abs(mesafe - takiliCm) > 1) { takiliCm = mesafe; takiliT = millis(); }
      if (kenarVar || yakin || gecenMs(takiliT) > 2500) {
        bool cekil = kenarVar || !yakin || mesafe < 10;
        kacYon = (micros() >> 7) & 1 ? 1 : -1;
        donusSay = 0; takiliT = millis();
        kacGec(cekil ? K_GERI : K_DON);
      }
      break;
    case K_GERI: if (gecenMs(kacT) >= 260) kacGec(K_DON); break;
    case K_DON:
      if (gecenMs(kacT) < (donusSay ? 55 : DONUS_SURE)) break;
      if (!yakin && !kenarVar) { takiliCm = mesafe; takiliT = millis(); kacGec(K_GIT); }
      else if (++donusSay >= 70) { modBitir(E_SIKISTI); return; }
      else kacT = millis();
      break;
  }
  if (kacDurum == K_GIT) motorYaz(modGuc, modGuc);
  else if (kacDurum == K_GERI) motorYaz(-modGuc, -modGuc);
  else { int g = min(modGuc + 20, 255); motorYaz(kacYon * g, -kacYon * g); }
}

// Elini takip: 15 cm'de durmaya çalışır; uzaklaşırsan hızlanır, yaklaşırsan geri kaçar.
// Sensör tek ve sabit olduğu için elin yana kayınca "kaybolur": o zaman sağa sola dönüp arar.
const int8_t ARAMA[] PROGMEM = {1, 1, -1, -1, -1, -1, 1, 1, 1, 1, 1, -1, -1, -1};
bool gordum = false, araDonuyor = false;
uint8_t araAdim = 0;
int8_t araYon = 1, araNet = 0;
unsigned long gorT = 0, araT = 0;
unsigned int araOlcum = 0;
void takipEt() {
  if (mesafe < 0) {                                       // kısa kesintide moddan çıkma
    motorYaz(0, 0);
    if (gecenMs(gorT) > 4000) modBitir(E_SENSOR);
    return;
  }
  if (mesafe > 0 && mesafe <= TAKIP_UZAK) {
    if (araAdim && araNet) araYon = araNet > 0 ? 1 : -1;  // bir dahaki aramaya bulduğun yönden başla
    gordum = true; gorT = millis(); araAdim = 0; araNet = 0; araDonuyor = false;
    int fark = mesafe - TAKIP_CM;
    if (abs(fark) <= 2) { motorYaz(0, 0); return; }
    int g = min(95 + abs(fark) * 5, fark > 0 ? modGuc : min(modGuc, 140));
    if (fark < 0) g = -g;
    if (g > 0 && kenarVar) g = 0;
    motorYaz(g, g);
    return;
  }
  if (!gordum) { gorT = millis(); motorYaz(0, 0); return; }        // ilk kez el bekleniyor
  if (gecenMs(gorT) < 250) return;                                 // anlık kaçırma: hareketi sürdür
  if (araAdim >= sizeof ARAMA) {                                   // bulamadı: yerinde bekle, mod açık kalsın
    motorYaz(0, 0);
    if (gordum) { gordum = false; araAdim = 0; olay(E_KAYIP); }
    return;
  }
  if (araDonuyor) {
    if (gecenMs(araT) < 75) return;
    motorYaz(0, 0);
    araDonuyor = false; araOlcum = olcumNo; araT = millis(); araAdim++;
    return;
  }
  if (araAdim && olcumNo - araOlcum < 3 && gecenMs(araT) < 260) { motorYaz(0, 0); return; }
  int8_t y = (int8_t)pgm_read_byte(&ARAMA[araAdim]) * araYon;
  araNet += y;
  int g = max(modGuc, 140);
  motorYaz(y * g, -y * g);
  araDonuyor = true; araT = millis();
}

void takipSifirla() {
  kacDurum = K_GIT; donusSay = 0; takiliT = millis(); takiliCm = 0;
  gordum = araDonuyor = false; araAdim = 0; araNet = 0; gorT = millis();
}

int taraAdim = 12, taraMs = 90;
bool taraDonuyor = false;
unsigned int taraOlcum = 0;
void tara() {
  if (taraDonuyor) {
    if (gecenMs(modBasi) < (unsigned int)taraMs) return;
    motorYaz(0, 0);
    if (gecenMs(modBasi) < (unsigned int)taraMs + 160) return;   // sallanma dursun
    taraDonuyor = false; taraOlcum = olcumNo; modBasi = millis();
  }
  if (olcumNo - taraOlcum < 3 && gecenMs(modBasi) < 900) return; // üç taze ölçüm
  if (bekleyenTarama) return;
  if (mesafe < 0) { modBitir(E_SENSOR); return; }
  taramaCm = mesafe; bekleyenTarama = true;
  if (++taramaNo > taraAdim) { taramaNo = -1; dur(); return; }
  motorYaz(modGuc, -modGuc);                                     // sağa dön
  taraDonuyor = true; modBasi = millis();
}

// ------------------------------ Komutlar ------------------------------
void komut(char *s) {
  char k = s[0];
  int a[5] = {0, 0, 0, 0, 0};
  uint8_t n = 0;
  for (char *p = s + 1; *p == ',' && n < 5; n++) {
    p++;
    bool eksi = *p == '-'; if (eksi) p++;
    long v = 0; bool var = false;
    while (*p >= '0' && *p <= '9') { if (v < 3000) v = v * 10 + (*p - '0'); p++; var = true; }
    if (!var) return;
    a[n] = (int)(eksi ? -v : v);
  }
  // Tanınmayan satır bağlantıyı canlı saydırmaz (hat robotun kendi yazısını geri yansıtsa bile)
  bool bilinen = false;
  for (const char *q = "?MDAQHNXZKP"; *q; q++) if (*q == k) bilinen = true;
  if (!bilinen) return;
  sonCerceve = millis(); oturum = true;
  // Uno sürerken sıfırlandıysa motor yönü ayarı kaybolmuştur: uygulama yeniden gönderene dek yürüme
  if (ayarsiz && (k == 'M' || k == 'D' || k == 'A' || k == 'Q')) { olay(E_AYAR); return; }
  switch (k) {
    case '?': dur(); bekleyenTanis = true; break;
    case 'M':
      if (n < 2 || acil) break;
      mod = MANUEL; eskiSurus = false; surusOmru = SURUS_SURE; sonSurus = millis();
      istekSol = constrain(a[0], -255, 255); istekSag = constrain(a[1], -255, 255);
      break;
    case 'D':
      if (n < 3 || acil) break;
      mod = SURELI; eskiSurus = false; modBasi = millis(); surusOmru = constrain(a[2], 10, 1500);
      istekSol = constrain(a[0], -255, 255); istekSag = constrain(a[1], -255, 255);
      break;
    case 'A': if (n) modBasla(constrain(a[0], 0, 3), n > 1 ? constrain(a[1], 60, 255) : 150); break;
    case 'Q':
      modBasla(TARAMA, n > 2 ? constrain(a[2], 60, 255) : 150);
      if (mod != TARAMA) break;
      taraAdim = constrain(a[0], 6, 24); taraMs = constrain(a[1], 20, 500);
      taramaNo = 0; bekleyenTarama = false; taraDonuyor = false; taraOlcum = olcumNo;
      break;
    case 'H':
      if (n < 2 || a[1] <= 0) { sesKes(); break; }
      notaI = -1;
      a[0] = a[0] <= 0 ? 0 : constrain(a[0], 100, 5000);
      sesCal(a[0], a[0], min(a[1], 2000));
      if (!a[0]) digitalWrite(BUZZER, HIGH);               // kendi sesli buzzer
      break;
    case 'N': if (n) melodi(a[0]); break;
    case 'X': acilDur(); break;
    case 'Z': if (acil) { acil = false; dur(); } break;
    case 'K':
      if (n < 5) break;
      ayarsiz = false;
      frenAcik = a[0] & 1; kenarAcik = a[0] & 2; frenCm = constrain(a[1], 8, 60); siyahCizgi = a[2];
      if (motorAyar != (uint8_t)(a[3] & 7)) dur();
      motorAyar = a[3] & 7;
      a[4] = constrain(a[4], -30, 30);
      if (a[4] != trim) {                                  // sürerken de hemen uygula
        trim = a[4];
        motorUygula();
      }
      if (mesafe == 0 || mesafe > frenCm) engelVar = false;
      break;
    case 'P': pingNo = a[0]; bekleyenPing = true; break;
  }
}

// Robotzade Bluetooth uygulamasının tek harfleri
void eskiKomut(char c) {
  int s = 0, r = 0;
  const __FlashStringHelper *ad;
  switch (c) {
    case 'F': s = 200;  r = 200;  ad = F("Ileri"); break;
    case 'B': s = -200; r = -200; ad = F("Geri"); break;
    case 'R': s = 200;  r = -200; ad = F("Sag"); break;
    case 'L': s = -200; r = 200;  ad = F("Sol"); break;
    default:  ad = F("Dur"); break;
  }
  if (acil) ad = F("Dur");
  if (c == 'S') dur();
  else if (!acil) { mod = MANUEL; istekSol = s; istekSag = r; eskiSurus = true; surusOmru = ESKI_SURE; sonSurus = millis(); }
  if (Serial.availableForWrite() > 8) Serial.println(ad);
}

char gelen[40];
uint8_t gelenN = 0;
bool cercevede = false, metinde = false;
unsigned long sonBayt = 0;

void cerceveBitti() {
  cercevede = false;
  gelen[gelenN] = 0;
  uint8_t x = 0, i = 0;
  while (i < gelenN && gelen[i] != '*') x ^= (uint8_t)gelen[i++];
  bool tamam = i > 0 && gelenN == i + 4;
  int t = 0;
  for (uint8_t j = 1; tamam && j < 4; j++) {
    char c = gelen[i + j];
    if (c < '0' || c > '9') tamam = false; else t = t * 10 + (c - '0');
  }
  if (!tamam || t != x) { bozuk++; return; }
  gelen[i] = 0;
  komut(gelen);
}
void dinle() {
  if (cercevede && gecenMs(sonBayt) > 150) { cercevede = false; bozuk++; }
  if (metinde && gecenMs(sonBayt) > 20) metinde = false;
  while (Serial.available()) {
    char c = Serial.read();
    sonBayt = millis();
    if (c == 'S') {                                       // DUR her koşulda, yarım komutun içinde bile
      if (cercevede) { cercevede = false; bozuk++; }
      eskiKomut(c); continue;
    }
    if (c == '#') { if (cercevede) bozuk++; cercevede = true; gelenN = 0; continue; }
    if (cercevede) {
      if (c == '\n' || c == '\r') cerceveBitti();
      else if (gelenN < sizeof(gelen) - 1) gelen[gelenN++] = c;
      else { cercevede = false; metinde = true; bozuk++; }
      continue;
    }
    if (c == '\n' || c == '\r' || c == ' ') { metinde = false; continue; }
    bool harf = c == 'F' || c == 'B' || c == 'L' || c == 'R';
    // Modülün "OK+LOST" gibi yazılarındaki harfler ve oturum açıkken gelen parazit yürütmesin
    if (harf && !metinde && !oturum) eskiKomut(c);
    else if (!harf) metinde = true;
  }
}

// ------------------------------- Buton --------------------------------
// Boştaki seviye açılışta öğrenilir; buton hiç takılı değilse de robot kilitlenmez.
uint8_t butonBos = HIGH, butonSon = HIGH;
bool butonTanindi = false;
unsigned long butonT = 0;
void butonIsle() {
  uint8_t b = digitalRead(BUTON);
  if (!butonTanindi) { butonBos = butonSon = b; butonT = millis(); butonTanindi = millis() >> 3 > 150; return; }
  if (b == butonSon) { butonT = millis(); return; }
  if (gecenMs(butonT) < 30) return;
  butonSon = b; butonT = millis();
  if (b == butonBos) return;
  if (acil) { acil = false; dur(); olay(E_SERBEST); }
  else { acilDur(); olay(E_BUTON); }
}

// ------------------------------ Güvenlik ------------------------------
void guvenlik() {
  if (oturum && gecenMs(sonCerceve) > OTO_SURE) {
    oturum = false;
    if (mod != MANUEL) modBitir(E_BAGLANTI);
  }
  if (mod == MANUEL && (istekSol || istekSag) && surusOmru && gecenMs(sonSurus) > surusOmru) modBitir(E_BAGLANTI);
}

void gonder() {
  if (bekleyenTanis) {
    yazBasla('I');
    const char ad[] = ",MEBO,4.4";
    for (uint8_t i = 0; ad[i]; i++) cikis[cikisN++] = ad[i];
    if (yazBitir()) bekleyenTanis = false;
    return;
  }
  if (!oturum) { bekleyenOlay &= 1U << E_BAGLANTI; return; }  // eski uygulamaya yabancı yazı gönderme
  if (bekleyenOlay) {
    uint8_t k = 1; while (!(bekleyenOlay & (1U << k))) k++;
    yazBasla('E'); yazSayi(k);
    if (yazBitir()) bekleyenOlay &= ~(1U << k);
    return;
  }
  if (bekleyenTarama) {
    yazBasla('G'); yazSayi(taramaNo < 0 ? -1 : taramaNo - 1); yazSayi(taramaNo < 0 ? 0 : taramaCm);
    if (yazBitir()) bekleyenTarama = false;
    return;
  }
  if (bekleyenPing) { yazBasla('O'); yazSayi(pingNo); if (yazBitir()) bekleyenPing = false; return; }
  unsigned long g = gecenMs(sonTelemetri);
  if (g < TELE_HIZLI) return;
  if (gecenMs(sonGerilim) >= (tavan < 255 ? 500 : GERILIM_SURE)) {
    yazBasla('V'); yazSayi(mV(vHam)); yazSayi(mV(vEnCok)); yazSayi(tavan);
    if (yazBitir()) { sonGerilim = millis(); vEnCok = vHam; }
    return;
  }
  uint8_t c = cizgiOku(), b = (frenAcik && engelVar ? 1 : 0) | (acil ? 2 : 0) | (frenAcik ? 4 : 0) | (kenarVar ? 8 : 0);
  uint8_t durum = c | b << 3;
  if (g < TELE_SEYREK && !gucSol && !gucSag && mod == MANUEL && durum == teleDurum && abs(mesafe - teleCm) <= 1) return;
  yazBasla('T');
  yazSayi(mesafe); yazSayi(c); yazSayi(gucSol); yazSayi(gucSag); yazSayi(mod); yazSayi(b); yazSayi(bozuk % 1000);
  if (yazBitir()) { sonTelemetri = millis(); teleCm = mesafe; teleDurum = durum; }
}

void setup() {
  pinMode(BUTON, INPUT_PULLUP);
  pinMode(BUZZER, OUTPUT);
  pinMode(CIZGI_SOL, INPUT_PULLUP);
  pinMode(CIZGI_ORTA, INPUT_PULLUP);
  pinMode(CIZGI_SAG, INPUT_PULLUP);
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);

  // Fabrika PWM frekansı (D9-D10 ve D5-D6)
  TCCR1B = (TCCR1B & 0b11111000) | 0b00000010;
  TCCR0B = (TCCR0B & 0b11111000) | 0b00000010;

  const uint8_t motorlar[] = {SOL_GERI, SOL_ILERI, SAG_ILERI, SAG_GERI};
  for (uint8_t i = 0; i < 4; i++) { digitalWrite(motorlar[i], LOW); pinMode(motorlar[i], OUTPUT); }

  PCICR |= _BV(PCIE2);                                    // D7 (ECHO) kesmesi
  PCMSK2 |= _BV(PCINT23);

  ADMUX = _BV(REFS0) | 14;                                // referans AVcc, ölçülen: içerideki 1.1 V
  ADCSRA = _BV(ADEN) | _BV(ADSC) | 7;

  Serial.begin(9600);
  melodi(0);
}

void loop() {
  dinle();
  gerilimIsle();
  sonarIsle();
  kenarBak();
  butonIsle();
  guvenlik();
  switch (mod) {
    case MANUEL:  frenliSur(istekSol, istekSag); break;
    case SURELI:
      if (gecenMs(modBasi) >= surusOmru) modBitir(E_SURE);
      else frenliSur(istekSol, istekSag);
      break;
    case CIZGI:   cizgiIzle();   break;
    case KACIS:   engeldenKac(); break;
    case TAKIP:   takipEt();     break;
    case TARAMA:  tara();        break;
  }
  motorIsle(false);
  sesIsle();
  gonder();
}
