// mebo_robot.ino dosyasını bilgisayarda / tarayıcıda çalıştırmak için küçük Arduino taklidi.
// Fabrika kodundaki Timer0 hızlandırması da taklit edilir (millis/micros 8 kat hızlı).
#pragma once
typedef unsigned char uint8_t; typedef signed char int8_t; typedef unsigned short uint16_t;
typedef unsigned int uint32_t; typedef unsigned long size_t;
#define HIGH 1
#define LOW 0
#define INPUT 0
#define OUTPUT 1
#define INPUT_PULLUP 2
#define A0 14
#define A1 15
#define A2 16
#define PROGMEM
#define F(x) reinterpret_cast<const __FlashStringHelper *>(x)
#define _BV(b) (1 << (b))
#define PD7 7
#define PCIE2 2
#define PCINT23 7
#define REFS0 6
#define ADSC 6
#define ADEN 7
#define min(a, b) ((a) < (b) ? (a) : (b))
#define max(a, b) ((a) > (b) ? (a) : (b))
#define abs(x) ((x) > 0 ? (x) : -(x))
#define constrain(v, a, b) ((v) < (a) ? (a) : ((v) > (b) ? (b) : (v)))
#define ISR(v) void v()
#define pgm_read_byte(p) (*(const uint8_t *)(p))
#define memcpy_P(d, s, n) __builtin_memcpy(d, s, n)
class __FlashStringHelper;
// 1.1 V referansın ölçümü: simMv sanal 5V hattının gerilimi
extern uint8_t ADMUX, ADCSRA; extern int simMv;
#define ADC (ADCSRA &= ~_BV(ADSC), (uint16_t)(1125300 / simMv))
extern uint8_t TCCR0B, TCCR1B, PCICR, PCMSK2, simPin[20];
#define PIND ((simPin[7] ? 0x80 : 0))
extern uint32_t simUs;
static inline unsigned long micros() { return simUs * ((TCCR0B & 7) == 2 ? 8u : 1u); }
extern double simMsRaw;
static inline unsigned long millis() { return (unsigned long)(uint32_t)(simMsRaw * ((TCCR0B & 7) == 2 ? 8.0 : 1.0)); }
static inline void noInterrupts() {}
static inline void interrupts() {}
static inline void pinMode(uint8_t p, uint8_t m) { if (m == INPUT_PULLUP) simPin[p] = simPin[p]; }
void digitalWrite(uint8_t p, uint8_t v);
void analogWrite(uint8_t p, int v);
static inline int digitalRead(uint8_t p) { return simPin[p]; }
void tone(uint8_t p, unsigned int hz);
void noTone(uint8_t p);
struct SimSerial {
  void begin(long) {}
  int available(); int read(); int availableForWrite();
  void write(const uint8_t *b, int n); void write(char c);
  void println(const __FlashStringHelper *s);
};
extern SimSerial Serial;
