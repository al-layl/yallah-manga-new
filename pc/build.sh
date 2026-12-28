#!/bin/bash
# Makes "Hakoon for PC.zip" in pc/build/.
set -e; P="$(cd "$(dirname "$0")" && pwd)"; B="$P/build/Hakoon"
rm -rf "$P/build"; mkdir -p "$B/app"
cp -r "$P/parts" "$P/Start Hakoon.bat" "$B/"
for d in phone.html index.html css js img sources sample lang dict models vendor fonts; do cp -r "$P/../app/$d" "$B/app/"; done
cd "$P/build"; zip -qr "Hakoon for PC.zip" Hakoon; ls -lh *.zip
