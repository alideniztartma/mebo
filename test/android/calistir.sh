#!/usr/bin/env bash
# Saf mantık + sahte GATT ile BleHat testi: yalnızca JDK ister.
set -euo pipefail
kok="$(cd "$(dirname "$0")/../.." && pwd)"; t="$kok/test/android"; j="$kok/android/app/src/main/java/me/alideniz/mebo"
cikti="$(mktemp -d)"; trap 'rm -rf "$cikti"' EXIT
derle() { javac -encoding UTF-8 -Xlint:-options -nowarn -source 8 -target 8 -d "$cikti" "$@"; }
kos() { java -Dfile.encoding=UTF-8 -Dstdout.encoding=UTF-8 -cp "$cikti" "me.alideniz.mebo.$1"; }
derle "$j/Mantik.java" "$t/MantikTest.java"          # Android'siz derlenebilmeli
kos MantikTest
derle -cp "$cikti" $(find "$t/sahte" -name '*.java') "$j/BleHat.java" "$t/BleHatTest.java"
kos BleHatTest
