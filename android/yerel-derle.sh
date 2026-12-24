#!/usr/bin/env bash
# Gradle'sız derleme (internet/Maven kapalı makineler için). Asıl derleme GitHub Actions'taki Gradle'dır.
# Kullanım: ANDROID_JAR=/yol/android-35.jar ANDROID_KAYNAK_JAR=/yol/android-34.jar android/yerel-derle.sh [cikti.apk]
# Gerekenler: aapt2, javac, dalvik-exchange (dx), zipalign, apksigner. dx yüzünden kodda lambda kullanılmaz.
set -euo pipefail
kok="$(cd "$(dirname "$0")" && pwd)"
jar="${ANDROID_JAR:-/home/claude/tools/android-platforms/android-35/android.jar}"
# Debian'ın eski aapt2'si android-35 kaynak tablosunu okuyamıyor; yalnız kaynak bağlama 34 ile yapılır
kjar="${ANDROID_KAYNAK_JAR:-/home/claude/tools/kaynak-jar/android-34.jar}"; [ -f "$kjar" ] || kjar="$jar"
is="$kok/build/yerel"; apk="${1:-$is/Mebo.apk}"
ana="$kok/app/src/main"
rm -rf "$is"; mkdir -p "$is/gen" "$is/sinif" "$is/dex" "$(dirname "$apk")"

varlik="$kok/../web/dist"
if [ ! -f "$varlik/index.html" ]; then
  echo "UYARI: web/dist/index.html yok, yalnız derlemeyi sınamak için geçici sayfa konuyor" >&2
  varlik="$is/gecici"; mkdir -p "$varlik"
  echo '<!doctype html><meta charset=utf-8><title>Mebo</title><p>Geçici sayfa<script>console.log("MEBO HAZIR")</script>' > "$varlik/index.html"
fi
oku() { sed -n "s/^ *$1 '\{0,1\}\([^' ]*\)'\{0,1\} *$/\1/p" "$kok/app/build.gradle" | head -1; }

# AGP'nin eklediği paket adı ve debuggable burada elle verilir
sed 's|<manifest |<manifest package="me.alideniz.mebo" |' "$ana/AndroidManifest.xml" > "$is/AndroidManifest.xml"
aapt2 compile --dir "$ana/res" -o "$is/res.zip"
aapt2 link -o "$is/ham.apk" -I "$kjar" --manifest "$is/AndroidManifest.xml" --java "$is/gen" -A "$varlik" \
  --min-sdk-version "$(oku minSdk)" --target-sdk-version "$(oku targetSdk)" \
  --version-code "$(oku versionCode)" --version-name "$(oku versionName)" --debug-mode "$is/res.zip"
find "$ana/java" "$is/gen" -name '*.java' > "$is/kaynak.txt"
javac -encoding UTF-8 -Xlint:-options -nowarn -source 8 -target 8 -bootclasspath "$jar" -d "$is/sinif" @"$is/kaynak.txt"
dalvik-exchange --dex --min-sdk-version=24 --output="$is/dex/classes.dex" "$is/sinif"
(cd "$is/dex" && zip -q -j ../ham.apk classes.dex)
zipalign -f -p 4 "$is/ham.apk" "$is/hizali.apk"
apksigner sign --ks "$kok/mebo-debug.keystore" --ks-pass pass:android --key-pass pass:android --ks-key-alias androiddebugkey \
  --min-sdk-version 24 --out "$apk" "$is/hizali.apk"
echo "Hazır: $apk"
