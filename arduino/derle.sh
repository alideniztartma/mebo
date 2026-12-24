#!/bin/sh
# Arduino IDE olmadan derler (Debian/Ubuntu: gcc-avr avr-libc arduino-core-avr).
# Kullanım: derle.sh [çıktı klasörü] [ino dosyası]
cd "$(dirname "$0")" || exit 1
A=${ARDUINO_AVR:-/usr/share/arduino/hardware/arduino/avr}; O=${1:-/tmp/mebo-avr}; INO=${2:-mebo_robot/mebo_robot.ino}; mkdir -p "$O"
FL="-mmcu=atmega328p -DF_CPU=16000000L -DARDUINO=10819 -DARDUINO_AVR_UNO -DARDUINO_ARCH_AVR -Os -ffunction-sections -fdata-sections -flto -I$A/cores/arduino -I$A/variants/standard"
for f in "$A"/cores/arduino/*.c; do avr-gcc $FL -std=gnu11 -w -c "$f" -o "$O/$(basename "$f").o" || exit 1; done
for f in "$A"/cores/arduino/*.cpp; do avr-g++ $FL -std=gnu++11 -fno-exceptions -fno-threadsafe-statics -w -c "$f" -o "$O/$(basename "$f").o" || exit 1; done
for f in "$A"/cores/arduino/*.S; do avr-gcc $FL -x assembler-with-cpp -c "$f" -o "$O/$(basename "$f").o" || exit 1; done
avr-g++ $FL -std=gnu++11 -fno-exceptions -fno-threadsafe-statics -Wall -include Arduino.h -x c++ -c "$INO" -o "$O/sketch.o" || exit 1
avr-gcc $FL -fuse-linker-plugin -Wl,--gc-sections -o "$O/mebo.elf" "$O"/*.o -lm || exit 1
avr-objcopy -O ihex -R .eeprom "$O/mebo.elf" "$O/mebo.hex" && avr-size -C --mcu=atmega328p "$O/mebo.elf" | grep -E 'Program|Data'
