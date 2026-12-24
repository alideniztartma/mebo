#!/usr/bin/env bash
# Emülatör testi: test/android/emulator.sh <apk> <api> <cikti klasörü>
# Emülatörde robot ve gerçek Bluetooth yoktur; burada açılış, sayfa içi öz test (sanal robot) ve çökme denetlenir.
set -uo pipefail
apk="$1"; api="$2"; cikti="$3"; paket=me.alideniz.mebo
mkdir -p "$cikti"; log="$cikti/logcat-$api.txt"; ozet="$cikti/sonuc-$api.txt"; : > "$log"; : > "$ozet"
yaz() { echo "$*" | tee -a "$ozet"; }
resim() { adb exec-out screencap -p > "$cikti/ekran-$api-$1.png" || true; }
sayfa() { grep -a "MeboJS" "$log"; }
cokme() {
  if grep -a -A3 "FATAL EXCEPTION" "$log" | grep -aq "Process: $paket"; then return 0; fi
  grep -aqE "sayfa motoru kapandı|WebView açılamadı|ANR in $paket" "$log"
}
kal() {
  yaz "KALDI: $*"; resim hata
  echo "--- MeboJS / Mebo ---"; grep -aE "[A-Z]/(MeboJS|Mebo) *\(" "$log" | tail -60
  echo "--- çökme ---"; grep -a -A30 "FATAL EXCEPTION" "$log" | tail -60
  exit 1
}
bekle() { # bekle <saniye> <regex>
  local son=$((SECONDS + $1))
  while [ $SECONDS -lt $son ]; do
    if sayfa | grep -aqE "$2"; then return 0; fi
    if cokme; then return 1; fi
    sleep 1
  done
  return 1
}

adb wait-for-device
adb shell settings put global hide_error_dialogs 1 || true
adb shell settings put system accelerometer_rotation 0 || true
adb shell settings put system user_rotation 0 || true
adb shell wm dismiss-keyguard || true
yaz "API $api, Android $(adb shell getprop ro.build.version.release | tr -d '\r')"
adb shell dumpsys webviewupdate 2>/dev/null | grep -i "Current WebView package" | tr -d '\r' | tee -a "$ozet"

adb logcat -c || true
adb logcat -v time >> "$log" 2>/dev/null & gunluk=$!
trap 'kill $gunluk 2>/dev/null' EXIT

adb install -r "$apk" || kal "kurulamadı"
adb shell am start -W -n "$paket/.MainActivity" || kal "başlatılamadı"
bekle 90 "MEBO HAZIR" || kal "'MEBO HAZIR' gelmedi"
yaz "GEÇTİ: sayfa açıldı"
grep -a "Mebo *(.*WebView " "$log" | head -1 | sed 's/.*WebView /WebView: /' | tr -d '\r' | tee -a "$ozet"
sleep 3; resim 1

adb shell am start -n "$paket/.MainActivity" --es test sim
bekle 60 "MEBO TEST (TAMAM|HATA)" || kal "öz test sonucu 60 sn içinde gelmedi"
if sayfa | grep -aq "MEBO TEST HATA"; then kal "$(sayfa | grep -a 'MEBO TEST HATA' | head -3)"; fi
yaz "GEÇTİ: sayfa içi öz test"
sleep 1; resim 2

once="$(adb shell pidof $paket | tr -d '\r')"
adb shell settings put system user_rotation 1; sleep 4; resim 3
adb shell settings put system user_rotation 0; sleep 2

# arka planda çalışma: servis açık olmalı, sayfanın 50 ms'lik zamanlayıcısı yavaşlamamalı
adb shell pm grant $paket android.permission.POST_NOTIFICATIONS 2>/dev/null || true
adb shell pm grant $paket android.permission.BLUETOOTH_CONNECT 2>/dev/null || true
adb shell am start -n "$paket/.MainActivity" --es test arka; sleep 1
adb shell input keyevent KEYCODE_HOME; sleep 3
adb shell dumpsys activity services $paket | grep -q "isForeground=true" || kal "arka plan servisi çalışmıyor"
bekle 15 "MEBO ARKA" || kal "arka planda zamanlayıcı durdu"
tik="$(sayfa | grep -ao 'MEBO ARKA [0-9]*' | tail -1 | grep -o '[0-9]*')"
[ "$tik" -gt 120 ] || kal "arka planda zamanlayıcı yavaşladı ($tik/180)"
yaz "GEÇTİ: arka planda çalışıyor ($tik/180 vuruş)"

# arka plana alıp geri dönünce aynı süreç yaşamalı
adb shell input keyevent KEYCODE_HOME; sleep 2
adb shell am start -W -n "$paket/.MainActivity"; sleep 2
sonra="$(adb shell pidof $paket | tr -d '\r')"
cokme && kal "uygulama çöktü"
[ -n "$once" ] && [ "$once" = "$sonra" ] || kal "süreç yeniden başladı ya da öldü ($once -> $sonra)"
[ "$(sayfa | grep -ac 'MEBO HAZIR')" = 1 ] || kal "sayfa kendiliğinden yeniden yüklendi"
yaz "GEÇTİ: döndürme ve arka plan, çökme yok"
hatalar="$(grep -aE "E/MeboJS *\(" "$log" | head -5)"
[ -z "$hatalar" ] || yaz "UYARI, konsol hataları: $hatalar"
yaz "TAMAM"
