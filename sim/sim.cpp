// Robot yazılımının kendisi: aynı .ino dosyası, ayrı kopya değil.
#include "Arduino.h"
uint8_t TCCR0B = 3, TCCR1B = 3, PCICR = 0, PCMSK2 = 0, simPin[20], ADMUX = 0, ADCSRA = 0; int simMv = 5000;
uint32_t simUs = 0; double simMsRaw = 0;
static int pwm[20]; static int hz = 0;
static char rx[256], tx[512]; static int rxA = 0, rxB = 0, txN = 0; static double txDolu = 0;
SimSerial Serial;
extern "C" void *memcpy(void *d, const void *s, size_t n) { char *a = (char *)d; const char *b = (const char *)s; while (n--) *a++ = *b++; return d; }
extern "C" void *memset(void *d, int v, size_t n) { char *a = (char *)d; while (n--) *a++ = v; return d; }
void digitalWrite(uint8_t p, uint8_t v) { simPin[p] = v; pwm[p] = v ? 255 : 0; }
void analogWrite(uint8_t p, int v) { pwm[p] = v; simPin[p] = v > 0; }
void tone(uint8_t p, unsigned int h) { hz = h; }
void noTone(uint8_t p) { hz = 0; }
int SimSerial::available() { return (rxB - rxA) & 255; }
int SimSerial::read() { if (rxA == rxB) return -1; char c = rx[rxA]; rxA = (rxA + 1) & 255; return (uint8_t)c; }
int SimSerial::availableForWrite() { return 63 - (int)txDolu; }
void SimSerial::write(char c) { if (txN < 512) tx[txN++] = c; txDolu += 1; }
void SimSerial::write(const uint8_t *b, int n) { while (n--) write((char)*b++); }
void SimSerial::println(const __FlashStringHelper *s) { const char *c = (const char *)s; while (*c) write(*c++); write('\r'); write('\n'); }
#include "../arduino/mebo_robot/mebo_robot.ino"
#define DISA __attribute__((visibility("default"))) extern "C"
DISA void acilis() { setup(); }
DISA void basla() { for (int i = 0; i < 20; i++) { simPin[i] = i == 12 || i >= 14; pwm[i] = 0; } setup(); }
// us mikrosaniye ilerle ve loop() çalıştır
DISA void ilerle(int us) {
  simMsRaw += us / 1000.0; simUs += us;
  txDolu -= us / 1041.7; if (txDolu < 0) txDolu = 0;   // 9600 baud
  static int adcUs = 0; adcUs += us; if (adcUs >= 104) { adcUs = 0; ADCSRA &= ~_BV(ADSC); }   // çevrim 104 us
  loop();
}
DISA void gerilim(int mv) { simMv = mv; }
DISA void bayt(int c) { rx[rxB] = c; rxB = (rxB + 1) & 255; }
DISA char *txAdres() { return tx; }
DISA int txAl() { int n = txN; txN = 0; return n; }
DISA int guc(int p) { return pwm[p]; }
DISA int pin(int p) { return simPin[p]; }
DISA int ses() { return hz ? hz : (simPin[13] ? 1 : 0); }
DISA void pinYaz(int p, int v) { simPin[p] = v; }
// ECHO kenarı: bir sonraki adımın içindeki tam anında kesme üretir
DISA void yankiKenar(int v, int us) {
  if (simPin[7] == v) return;
  simPin[7] = v; simUs += us;
  if ((PCICR & 4) && (PCMSK2 & 128)) PCINT2_vect();
  simUs -= us;
}
