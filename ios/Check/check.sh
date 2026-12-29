#!/bin/bash
# Tests everything in the app that has no screen, on Linux or a Mac. Needs swiftc and ONNX Runtime for this computer.
#   ORT=/folder/with/headers ORT_LIB=/path/libonnxruntime.so bash ios/Check/check.sh
# BRAIN_LIB is Engine/brain.cpp built with llama.cpp for this computer. BRAIN_MODELS, a folder with light.gguf, tries the model too.
set -e
cd "$(dirname "$0")/.."; T=$(mktemp -d); SWIFT=${SWIFTC:-swiftc}
${CXX:-clang++} -std=c++17 -O2 -Wall -fPIC -shared -I"$ORT" Engine/engine.cpp -o "$T/libyalla.so" "$ORT_LIB" -Wl,-rpath,"$(dirname "$ORT_LIB")" -lz -lpthread
cp Engine/engine.h Engine/brain.h Check/rules.swift "$T"; mv "$T/rules.swift" "$T/main.swift"
echo 'module CEngine { header "engine.h" header "brain.h" export * }' > "$T/module.modulemap"
$SWIFT -swift-version 5 -I "$T" Sources/Rules.swift Sources/Relay.swift Sources/Engine.swift Sources/Memory.swift Sources/Brain.swift "$T/main.swift" -o "$T/rules" "$T/libyalla.so" $BRAIN_LIB -Xlinker -rpath -Xlinker "$T" -Xlinker -rpath -Xlinker "$(dirname "$ORT_LIB")"
python3 Check/library.py 8141 8142 & L=$!; trap 'kill $L; rm -rf "$T"' EXIT; sleep 1
[ -z "$BRAIN_LIB" ] || export LD_LIBRARY_PATH="$(dirname "$BRAIN_LIB"):$LD_LIBRARY_PATH"
export NO_PROXY=127.0.0.1,localhost no_proxy=127.0.0.1,localhost
"$T/rules" http://127.0.0.1:8141 http://127.0.0.1:8142 "$PWD/../app"
