#!/bin/bash
# Gathers what the iPhone app is made of into ios/build: the web files, the ids it is registered under, and the engine.
set -euo pipefail
cd "$(dirname "$0")"; mkdir -p build

# The web files, without what only a website or a developer needs.
rm -rf build/web; mkdir build/web
(cd ../app && tar cf - --exclude ./tools --exclude ./package.json --exclude ./README.md --exclude ./phone.html --exclude ./app-ids.json .) | tar xf - -C build/web
# {"mal":"…","anilistReturns":"…"}: kept as a secret, never in the public code. Without it people are asked for their own.
if [ -n "${APP_IDS:-}" ]; then printf %s "$APP_IDS" | python3 -c 'import json,sys; d=json.load(sys.stdin); json.dump({k:str(d[k]) for k in ("mal","anilist","anilistReturns") if d.get(k)}, open("build/web/app-ids.json","w"))'; fi

# Microsoft's ONNX Runtime for iPhone (MIT), the same generation that the engine is tested with elsewhere. It comes
# from Microsoft's package at nuget.org: download.onnxruntime.ai has had a wrong certificate since November 2026.
# SUM is that package's own. It was checked against the hash nuget.org publishes; look both up when changing VERSION.
VERSION=1.20.0
SUM=36dbafacb1bc532e92d02371bd70582a61105872561fc9982314854d1c7ebf72
if [ ! -d build/onnxruntime.xcframework ]; then
  curl -fL --retry 3 -o build/ort.zip "https://api.nuget.org/v3-flatcontainer/microsoft.ml.onnxruntime/$VERSION/microsoft.ml.onnxruntime.$VERSION.nupkg"
  [ "$(shasum -a 256 build/ort.zip | cut -d' ' -f1)" = "$SUM" ] || { echo "This is not the ONNX Runtime that was checked."; exit 1; }
  rm -rf build/ort; mkdir build/ort
  unzip -q -o build/ort.zip runtimes/ios/native/onnxruntime.xcframework.zip -d build/ort
  unzip -q build/ort/runtimes/ios/native/onnxruntime.xcframework.zip 'onnxruntime.xcframework/*' -d build
fi
HEAD=$(find build/onnxruntime.xcframework -path '*ios-arm64/*' -name onnxruntime_cxx_api.h 2>/dev/null | head -1)
[ -n "$HEAD" ] || { echo "No C++ headers in the ONNX Runtime download"; exit 1; }
rm -rf build/ort-headers; cp -R "$(dirname "$HEAD")" build/ort-headers
du -sh build/web build/onnxruntime.xcframework
