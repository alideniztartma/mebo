/* Derlenmiş Arduino dosyasını (mebo.elf) sanal ATmega328P'de komut komut çalıştırır.
   gcc -O2 test/uno.c -o /tmp/uno -lsimavr -lelf && /tmp/uno /tmp/mebo-avr/mebo.elf */
#include <stdio.h>
#include <string.h>
#include <stdlib.h>
#include <simavr/sim_avr.h>
#include <simavr/sim_elf.h>
#include <simavr/sim_irq.h>
#include <simavr/avr_uart.h>
#include <simavr/avr_ioport.h>
#include <simavr/avr_timer.h>
static avr_t *avr; static char out[65536]; static int on; static int xon = 1; static char tx[512]; static int ta, tb;
static avr_cycle_count_t rise[20], per[20], hi[20], trigUp; static int lvl[20]; static double trigMs; static int echoCm = 50; static int trigN;
static avr_irq_t *rx, *echo; static int kaldi, gecti;
#define US(x) ((avr_cycle_count_t)(x) * 16)
static avr_cycle_count_t eOff(avr_t *a, avr_cycle_count_t w, void *p) { avr_raise_irq(echo, 0); return 0; }
static avr_cycle_count_t eOn(avr_t *a, avr_cycle_count_t w, void *p) { avr_raise_irq(echo, 1); avr_cycle_timer_register(a, US(echoCm * 58 + 20), eOff, 0); return 0; }
static void pinch(avr_irq_t *i, uint32_t v, void *p) {
  int n = (int)(long)p; v = v & 1; if ((int)v == lvl[n]) return; lvl[n] = v;
  if (v) { per[n] = avr->cycle - rise[n]; rise[n] = avr->cycle; } else hi[n] = avr->cycle - rise[n];
  if (n == 8) { if (v) trigUp = avr->cycle; else { trigMs = (avr->cycle - trigUp) / 16000.0; trigN++; if (echoCm > 0) avr_cycle_timer_register(avr, US(450), eOn, 0); } }
}
static void uout(avr_irq_t *i, uint32_t v, void *p) { if (on < 65535) out[on++] = v; out[on] = 0; }
static void xonf(avr_irq_t *i, uint32_t v, void *p) { xon = 1; }
static void xoff(avr_irq_t *i, uint32_t v, void *p) { xon = 0; }
static avr_cycle_count_t nextByte;
static void run(double ms) { avr_cycle_count_t e = avr->cycle + (avr_cycle_count_t)(ms * 16000);
  while (avr->cycle < e) { if (ta != tb && avr->cycle >= nextByte) { avr_raise_irq(rx, (uint8_t)tx[ta]); ta = (ta + 1) % 512; nextByte = avr->cycle + US(1042); }
    int s = avr_run(avr); if (s == cpu_Crashed || s == cpu_Done) { printf("ÇÖKTÜ\n"); exit(2); } } }
static void snd(const char *s) { while (*s) { tx[tb] = *s++; tb = (tb + 1) % 512; } }
static void kom(const char *s) { char b[64]; int x = 0; for (const char *c = s; *c; c++) x ^= *c; sprintf(b, "#%s*%03d\n", s, x); snd(b); }
static void tut(const char *s, int ms) { for (int t = 0; t < ms; t += 100) { kom(s); run(100); } }
/* 25 ms içindeki ortalama görev oranı (0-255) */
static int duty(int n) { avr_cycle_count_t a = 0, t0 = avr->cycle; double top = 0, hh = 0; (void)a; 
  while (avr->cycle < t0 + US(20000)) { avr_cycle_count_t c = avr->cycle; int l = lvl[n]; run(0.002); top += avr->cycle - c; if (l) hh += avr->cycle - c; } return (int)(hh * 255 / top + .5); }
/* Motorları süren zamanlayıcı kayıtları: TCCR0A/B OCR0A/B TCCR1A/B OCR1A/B + D5 D6 D9 D10 çıkış biti */
static void kayit(char *b) { uint8_t *d = avr->data; sprintf(b, "T0 %02x/%02x %d,%d  T1 %02x/%02x %d,%d  pin %x%x", d[0x44], d[0x45], (d[0x44] & 0x80) ? d[0x47] : 0, (d[0x44] & 0x20) ? d[0x48] : 0, d[0x80], d[0x81], (d[0x80] & 0x80) ? d[0x88] : 0, (d[0x80] & 0x20) ? d[0x8a] : 0, d[0x2b] & 0x60, d[0x25] & 0x06); }
static void ok(const char *ad, int s, const char *b) { s ? gecti++ : kaldi++; printf("  %s %s  (%s)\n", s ? "✓" : "✗", ad, b); }
int main(int c, char **v) {
  elf_firmware_t f; memset(&f, 0, sizeof f); if (elf_read_firmware(v[1], &f)) return 1;
  avr = avr_make_mcu_by_name("atmega328p"); avr_init(avr); avr->frequency = f.frequency = 16000000; avr_load_firmware(avr, &f); avr->log = 0; avr->vcc = avr->avcc = 5000;
  uint32_t fl = 0; avr_ioctl(avr, AVR_IOCTL_UART_GET_FLAGS('0'), &fl); fl &= ~AVR_UART_FLAG_STDIO; fl &= ~AVR_UART_FLAG_POLL_SLEEP; avr_ioctl(avr, AVR_IOCTL_UART_SET_FLAGS('0'), &fl);
  rx = avr_io_getirq(avr, AVR_IOCTL_UART_GETIRQ('0'), UART_IRQ_INPUT);
  avr_irq_register_notify(avr_io_getirq(avr, AVR_IOCTL_UART_GETIRQ('0'), UART_IRQ_OUTPUT), uout, 0);
  for (int n = 0; n < 14; n++) avr_irq_register_notify(avr_io_getirq(avr, AVR_IOCTL_IOPORT_GETIRQ(n < 8 ? 'D' : 'B'), n < 8 ? n : n - 8), pinch, (void *)(long)n);
  echo = avr_io_getirq(avr, AVR_IOCTL_IOPORT_GETIRQ('D'), 7);
  avr_raise_irq(avr_io_getirq(avr, AVR_IOCTL_IOPORT_GETIRQ('B'), 4), 1);
  for (int n = 0; n < 3; n++) avr_raise_irq(avr_io_getirq(avr, AVR_IOCTL_IOPORT_GETIRQ('C'), n), 1);
  if (c > 2) { /* "kayit": F B L R S sonrası motor kayıtlarını yaz (fabrika yazılımıyla karşılaştırmak için) */
    run(700); for (const char *h = "FSBSLSRS"; *h; h++) { char o[2] = {*h, 0}, k[100]; on = 0; snd(o); run(60); kayit(k); printf("%c %s  %.*s\n", *h, k, (int)strcspn(out, "\r"), out); } return 0; }
  char b[200]; printf("Sanal ATmega328P\n");
  run(700); int a = trigN; run(1000); sprintf(b, "tetik %.2f ms, saniyede %d ölçüm", trigMs, trigN - a); ok("Sensör tetiği fabrikadaki gibi 10 ms", trigMs > 9.9 && trigMs < 10.6, b);
  on = 0; snd("F"); run(20); int d6 = duty(6), d5 = duty(5), d9 = avr->data[0x88], d10 = (avr->data[0x80] & 0x20) ? avr->data[0x8a] : 0; /* simavr D9/D10 darbesini üretmiyor: kayıttan okunur */ sprintf(b, "D6=%d D9=%d D5=%d D10=%d  %.*s", d6, d9, d5, d10, 5, out);
  ok("F: ileri, güç 200", abs(d6 - 200) < 4 && abs(d9 - 200) < 4 && !d5 && !d10 && !strncmp(out, "Ileri\r\n", 7), b);
  sprintf(b, "D6 %.0f Hz, Timer1 bölücü %d", 16e6 / per[6], avr->data[0x81] & 7); ok("PWM frekansı fabrikayla aynı", abs((int)(16e6 / per[6]) - 7812) < 80 && (avr->data[0x81] & 7) == 2, b);
  avr_cycle_count_t t0 = avr->cycle; snd("F"); run(30); while ((lvl[6] || avr->cycle - rise[6] < US(400)) && avr->cycle - t0 < US(3000000)) run(1); sprintf(b, "%.0f ms", (avr->cycle - t0) / 16000.0); ok("F sonrası sessizlikte gerçek 1 sn'de durur", (avr->cycle - t0) / 16000.0 > 950 && (avr->cycle - t0) / 16000.0 < 1080, b);
  kom("K,1,20,0,0,0"); on = 0; kom("?"); run(100); ok("Tanışma cevabı", strstr(out, "#I,MEBO,4.4*") != 0, "9600 baud");
  int hepsi = 1; char say[200] = ""; for (int k = 0; k < 4; k++) { int cm[] = {5, 20, 75, 200}; echoCm = cm[k]; on = 0; tut("P,1", 700); char *t = 0, *q = out; while ((q = strstr(q, "#T,"))) { t = q; q++; } int g = t ? atoi(t + 3) : -9; sprintf(say + strlen(say), "%d→%d ", echoCm, g); if (abs(g - echoCm) > 1) hepsi = 0; } ok("Mesafe ölçümü (cm)", hepsi, say);
  echoCm = 100; tut("P,1", 400); on = 0; tut("M,200,-120", 500); d6 = duty(6); d10 = (avr->data[0x80] & 0x20) ? avr->data[0x8a] : 0; sprintf(b, "D6=%d D10=%d", d6, d10); ok("M ile ayrı motor gücü", abs(d6 - 200) < 4 && abs(d10 - 120) < 4, b);
  t0 = avr->cycle; run(200); while ((lvl[6] || avr->cycle - rise[6] < US(400)) && avr->cycle - t0 < US(3000000)) run(1); sprintf(b, "%.0f ms", (avr->cycle - t0) / 16000.0); ok("Bağlantı kopunca durur", (avr->cycle - t0) / 16000.0 < 640, b);
  tut("P,1", 300); echoCm = 15; tut("P,1", 400); tut("M,200,200", 300); d6 = duty(6); sprintf(b, "15 cm, D6=%d", d6); ok("Çarpışma freni ileriyi keser", d6 == 0, b);
  tut("M,-200,-200", 200); d5 = duty(5); sprintf(b, "D5=%d", d5); ok("Fren varken geri serbest", abs(d5 - 200) < 4, b);
  echoCm = 100; tut("P,1", 400); kom("X"); run(60); tut("M,200,200", 200); d6 = duty(6); sprintf(b, "D6=%d", d6); ok("Acil dur kilidi", d6 == 0, b); kom("Z"); run(50);
  tut("P,1", 200); kom("H,2700,400"); run(150); sprintf(b, "%.0f Hz", 16e6 / per[13]); ok("Korna", abs((int)(16e6 / per[13]) - 2700) < 30, b);
  int sat = 0, boz = 0; on = 0; tut("M,150,150", 5000); for (char *q = strtok(out, "\n"); q; q = strtok(0, "\n")) { char *y = strchr(q, '*'); if (q[0] != '#' || !y) { boz++; continue; } int x = 0; for (char *z = q + 1; z < y; z++) x ^= *z; if (atoi(y + 1) != x) boz++; sat++; } sprintf(b, "5 sn'de %d satır, %d bozuk", sat, boz); ok("Kesintisiz telemetri", sat > 40 && boz <= 1, b);
  on = 0; tut("P,1", 2500); char *vv = strstr(out, "#V,"); int mv = vv ? atoi(vv + 3) : 0; sprintf(b, "%d mV", mv); ok("Kendi 5V hattını ölçer", abs(mv - 5000) < 150, b);
  tut("M,220,220", 400); d6 = duty(6); sprintf(b, "D6=%d", d6); ok("Gerilim sağlamken tam güç", abs(d6 - 220) < 4, b);
  avr->avcc = 4200; tut("M,220,220", 400); d6 = duty(6); sprintf(b, "4,2 V'ta D6=%d", d6); ok("Gerilim çökünce gücü kısar", d6 >= 100 && d6 < 125, b);
  printf("%d geçti, %d kaldı\n", gecti, kaldi); return kaldi != 0;
}
