#!/bin/sh
# Arduino yazılımını tarayıcı simülatörü için WebAssembly'ye çevirir (clang + lld gerekir).
cd "$(dirname "$0")" || exit 1
clang++ --target=wasm32 -Oz -std=c++17 -fno-exceptions -fno-rtti -nostdlib -ffreestanding -fno-builtin -I. -Wno-unknown-pragmas \
  -fvisibility=hidden -Wall -Wno-unused-parameter -Wl,--no-entry -Wl,--export-dynamic -Wl,--strip-all \
  -Wl,-z,stack-size=8192 -Wl,--initial-memory=65536 -o robot.wasm sim.cpp && ls -l robot.wasm
