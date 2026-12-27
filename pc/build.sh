#!/bin/bash
# Makes "YallaManga for PC.zip" in pc/build/.
set -e; P="$(cd "$(dirname "$0")" && pwd)"; B="$P/build/YallaManga"
rm -rf "$P/build"; mkdir -p "$B/app"
cp -r "$P/parts" "$P/Start YallaManga.bat" "$B/"
for d in index.html css js img sources sample lang dict models vendor; do cp -r "$P/../app/$d" "$B/app/"; done
cp "$P/phone.html" "$B/app/"; cp "$P/qrcode.mjs" "$B/app/vendor/"
cd "$P/build"; zip -qr "YallaManga for PC.zip" YallaManga; ls -lh *.zip
