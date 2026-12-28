#!/bin/bash
# Gathers what the iPhone app is made of into ios/build: the web files, the ids it is registered under, and the engine.
set -euo pipefail
cd "$(dirname "$0")"; mkdir -p build

# The web files, without what only a website or a developer needs.
rm -rf build/web; mkdir build/web
(cd ../app && tar cf - --exclude ./tools --exclude ./package.json --exclude ./README.md --exclude ./phone.html --exclude ./app-ids.json .) | tar xf - -C build/web
# {"mal":"…","anilistReturns":"…"}: kept as a secret, never in the public code. Without it people are asked for their own.
if [ -n "${APP_IDS:-}" ]; then printf %s "$APP_IDS" | python3 -c 'import json,sys; d=json.load(sys.stdin); json.dump({k:str(d[k]) for k in ("mal","anilist","anilistReturns") if d.get(k)}, open("build/web/app-ids.json","w"))'; fi

# Microsoft's ONNX Runtime for iPhone (MIT), the same generation that the engine is tested with elsewhere.
VERSION=1.20.0
if [ ! -d build/onnxruntime.xcframework ]; then
  curl -fL --retry 3 -o build/ort.zip "https://download.onnxruntime.ai/pod-archive-onnxruntime-c-$VERSION.zip"
  # Written down at the first build. From then on the build stops if the file is ever another one.
  SUM=$(shasum -a 256 build/ort.zip | cut -d' ' -f1); echo "ONNX Runtime $VERSION sha256 $SUM"
  if [ -s ort.sha256 ] && [ "$(cat ort.sha256)" != "$SUM" ]; then echo "This is not the ONNX Runtime that was checked."; exit 1; fi
  rm -rf build/ort; unzip -q build/ort.zip -d build/ort
  mv "$(find build/ort -type d -name onnxruntime.xcframework | head -1)" build/onnxruntime.xcframework
fi
HEAD=$(find build/ort build/onnxruntime.xcframework -name onnxruntime_cxx_api.h 2>/dev/null | head -1)
[ -n "$HEAD" ] || { echo "No C++ headers in the ONNX Runtime download"; exit 1; }
rm -rf build/ort-headers; cp -R "$(dirname "$HEAD")" build/ort-headers
du -sh build/web build/onnxruntime.xcframework
