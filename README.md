# Mebo

Mebo, Arduino Uno'lu okul robotunu Android telefondan ya da web tarayıcısından süren, yüzü olan bir kontrol uygulaması ve robot yazılımıdır.

> 4.3 gerçek robotta çalıştı. 4.4'teki bağlantı düzeltmeleri sanal Uno ve simülatörde test edildi, gerçek robotta henüz denenmedi.

## Kurulum

### 1. Dosyaları indir

GitHub'da **Releases** bölümündeki `mebo-son` sürümünden iki dosyayı indir:

- `Mebo.apk` (telefona)
- `mebo_robot.ino` (bilgisayara)

### 2. Arduino'ya yükle

1. **HM-10 Bluetooth modülünü soketinden çıkar.** Takılıyken kod yüklenmez.
2. `mebo_robot.ino` dosyasını Arduino IDE ile aç.
3. Robotu USB ile bağla. Port görünmüyorsa CH340 sürücüsünü kur.
4. Kart olarak **Arduino Uno** seç, doğru portu seç.
5. **Yükle** düğmesine bas.
6. Yükleme bitince USB'yi çıkar, HM-10'u geri tak.

### 3. İlk deneme

1. **Robotu tekerlekleri havada duracak şekilde koy.**
2. `Mebo.apk` dosyasını telefona kur. Android bilinmeyen kaynak izni isteyebilir.
3. Robotun anahtarını ve telefonun Bluetooth'unu aç.
4. **Robota bağlan**'a dokun. Listeden modülü seç (HM-10, BT05 ya da MLT-BT05).
5. İlk bağlantıda açılan **yön kontrolünü** yap. Motor ters bağlıysa uygulama bunu düzeltir.

## Web sürümü

Aynı sürümdeki `Mebo.html` dosyasını indir, **Chrome** ya da **Edge** ile aç. Bağlantı için Web Bluetooth kullanılır. iPhone'daki Safari bunu desteklemez.

Robot olmadan denemek için **Simülatörü aç**'a dokun.

## Özellikler

| Özellik | Ne yapar |
|---|---|
| Sürüş | Joystick, hız ayarı, telefonu eğerek sürme |
| Korna | Korna, piyano, kısa melodiler |
| Acil durdurma | Büyük **DUR** düğmesi |
| Çarpışma freni | Önde engel varsa ileri gitmez |
| Canlı Mebo | Evcil hayvan gibi gezer, koklar, oynar, irkilir, uyur, elini burnuna tutunca mırlar |
| Hiperaktif | Yerinde duramaz: fırlar, döner, zıplar, öter |
| Modlar | Çizgi izle, engelden kaç, elini takip et, nöbet |
| Sensör ekranı | Mesafe, çizgi sensörü, motor gücü, radar |
| Numaralar | Dans, kare, selam, topaç. Telefonu robotun üstüne koyunca dönüşler jiroskopla ölçülür |
| Makrolar | Sürüşü kaydet ya da blokla program yaz |
| Mebo | Animasyonlu yüz, dokununca tepki, sesli cevap |
| Simülatör | Aynı Arduino kodunu sanal robotta çalıştırır |

Komutlar zincirlenebilir: "40 santim geri gel, iki tur at, sonra havla". Son yaptığını "bunun adı fırtına olsun" diyerek öğretebilir, sonra "fırtına" diyerek yaptırabilirsin. Canlı Mebo açıkken **Konuş**'a bir kez basınca mikrofon açık kalır: "hayır, oraya gitme", "geri dön", "aferin".

**Konuş** düğmesiyle örnek komutlar: "ileri git", "sağa dön", "dans et", "çizgiyi izle", "etrafına bak", "nöbet tut", "dur".

## Güvenlik

Bağlantı susarsa Arduino robotu kendisi durdurur:

| Durum | En geç |
|---|---|
| Elle sürüş | 0,6 saniye |
| Otonom modlar | 1 saniye |
| Eski tek harfli komut | 1 saniye |

- **Çarpışma freni yalnız önü görür.** Yalnız ön mesafe sensörü çalışıyorsa işe yarar. Kapatılabilir.
- **Arka planda da çalışır.** Uygulamadan çıkınca robot durmaz; bildirimdeki DUR düğmesi durdurur. Ayarlardan kapatılabilir.
- **Acil dur kilitli kalır.** Devam etmek için kilidi açman gerekir.
- Robotun üstündeki **D12 butonu** da robotu durdurur. Tekrar basınca kilit açılır.

## Bağlantı sık kopuyorsa

Sol üstteki bağlantı düğmesine dokun, uygulama tuttuğu günlükten tahmini nedeni yazar. Zayıf pilde motorlar çekince gerilim düşer, Bluetooth modülü ya da Arduino yeniden başlar. Pilleri yenile, HM-10'u soketine iyice bastır, gerekirse **Pili koru** ayarını aç.

4.4 ile gelenler:

- Arduino kendi 5V hattını ölçer. Gerilim çökerse motor gücünü kısar, toparlanınca geri verir.
- Bağlantı açık görünüp 3 saniye veri gelmezse uygulama kapatıp yeniden bağlanır.
- Kopmadan önceki gerilim günlüğe yazılır, böylece pil mi modül mü belli olur.

## Robotun yapamadıkları

- Hızını ve konumunu ölçemez.
- Pil yüzdesini ölçemez. Yalnız 5V hattının çöküp çökmediğini görür.
- Yanındaki ve arkasındaki engelleri göremez.
- Servo motoru yoktur.
- **Radar**, robotun kendi etrafında dönmesiyle yapılır. Açılar tahminidir.
- **Labirent modu yoktur.** İkinci (sağ) mesafe sensörünün takılı olduğu doğrulanmadı.
- **Sesli komut** telefonun kendi ses tanımasını kullanır. İnternet isteyebilir.

## Fabrika yazılımıyla uyum

Robotta 4.1 yüklü kalabilir, uygulama onunla tam çalışır. Robottan hiç ses gelmezse uygulama önce veri aboneliğini tazeler, sonra bir kez yeniden bağlanır. Yine duyamazsa sürüş, korna ve DUR çalışmaya devam eder; sessizliği fabrika yazılımı saymaz.

Uygulama eski `Robot_BluetoothKontrol.ino` ile de bağlanır. O zaman yalnız yön verir.

> **Dikkat:** Eski yazılımda bağlantı koparsa robot **DURMAZ**. Gerekirse anahtarından kapat.

Yeni yazılım `F B L R S` harflerini aynen anlar. Tek fark: harf 1 saniye içinde tekrar gelmezse robot durur. Bu komutlarda çarpışma freni çalışmaz.

## Pinler

| Parça | Pin |
|---|---|
| Sol motor ileri / geri | D6 / D5 |
| Sağ motor ileri / geri | D9 / D10 |
| Mesafe sensörü TRIG / ECHO | D8 / D7 |
| Çizgi sensörü sol / orta / sağ | A0 / A1 / A2 |
| Buton | D12 |
| Buzzer | D13 |
| HM-10 | D0 / D1 |

## Protokol

Hız 9600 baud.

**Eski komutlar:** `F` ileri, `B` geri, `L` sola, `R` sağa, `S` dur.

**Yeni komutlar** şu biçimdedir: `#KOMUT,sayı,sayı*TOPLAM` ve satır sonu (`\n`).

`TOPLAM`, `#` ile `*` arasındaki karakterlerin XOR değeridir. 3 haneli yazılır. Örnek: `#?*063`.

| Komut | Anlamı |
|---|---|
| `?` | Tanış. Cevap: `#I,MEBO,4.4` |
| `M,sol,sag` | Motor gücü, -255 ile 255 arası |
| `D,sol,sag,ms` | Süreli hareket, en çok 1500 ms |
| `A,mod,guc` | 0 dur, 1 çizgi, 2 kaç, 3 takip |
| `Q,adim,ms,guc` | Dönerek tarama |
| `H,hz,ms` | Korna |
| `N,no` | Ses, 0 ile 15 arası |
| `X` / `Z` | Acil dur / kilidi aç |
| `K,fren,cm,siyah,motor,trim` | Ayarlar (fren: 1 açık, +2 masa kenarı koruması). Açılıştan sonra gelmeden `M D A Q` çalışmaz |
| `P,n` | Yaşıyor mu. Cevap: `#O,n` |

Robotun gönderdiği satırlar (sonlarında `*TOPLAM` vardır):

| Satır | Anlamı |
|---|---|
| `#T,cm,cizgi,sol,sag,mod,bayrak,bozuk` | Sensör ve durum bilgisi |
| `#G,adım,cm` | Tarama ölçümü, `#G,-1,0` bitti |
| `#E,kod` | Olay |
| `#V,mV,enaz,tavan` | 5V hattı, son satırdan beri en düşüğü, izin verilen en çok motor gücü |

- `cm`: 0 önü açık, -1 sensör cevap vermiyor.
- Olay kodları: 1 buton, 2 bağlantı sustu, 3 çizgi yok, 4 sıkıştı, 5 sensör yok, 6 süre bitti, 7 kilit açıldı, 8 ayar iste, 9 elini kaybettim.

Toplamı tutmayan komut uygulanmaz.

## Geliştirenler için

Komutları deponun ana klasöründe çalıştır.

**Web:**

```sh
(cd web && npm ci && npm run build)
```

**Simülatör** (aynı `.ino` dosyasını WebAssembly'ye çevirir, clang ve lld ister):

```sh
sh sim/derle.sh
```

**Testler:**

```sh
node test/yazilim.test.mjs
node test/hat.test.mjs
node test/surum41.test.mjs   # robotta 4.1 yüklüyken
```

**Sanal Uno testi** (gcc-avr, avr-libc, arduino-core-avr ve simavr ister):

```sh
sh arduino/derle.sh
gcc -O2 test/uno.c -o /tmp/uno -lsimavr -lelf && /tmp/uno /tmp/mebo-avr/mebo.elf
```

**APK** GitHub Actions ile derlenir. İmza anahtarı bilerek depodadır. Herkese açık bir hata ayıklama anahtarıdır, gizli değildir.

## Kaynak

Robot yazılımı, Robotzade'nin örnek kodları temel alınarak yazıldı.
