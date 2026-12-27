#!/bin/bash
# Prepares a fresh Linux workspace. The tests expect these exact places.
set -e; R="$(cd "$(dirname "$0")" && pwd)"
mkdir -p /home/claude/pk
[ -e /home/claude/yallamanga-app ] || ln -s "$R/app" /home/claude/yallamanga-app
[ -e /home/claude/mascot ] || ln -s "$R/mascot" /home/claude/mascot
cp "$R"/tests/*.py "$R"/tests/samples/* /tmp/
python3 - "$R" <<'PY'
import sys
from PIL import Image
page = Image.open(sys.argv[1] + '/app/sample/page-1.jpg').convert('RGB')
for i in range(3): page.save(f'/tmp/p{i}.png')
PY
(cd /home/claude/pk && npm i --no-audit --no-fund @fontsource/caveat-brush @fontsource/chilanka @fontsource/dela-gothic-one @fontsource/fuzzy-bubbles @fontsource/gaegu @fontsource/gochi-hand @fontsource/ibm-plex-mono @fontsource/ibm-plex-sans @fontsource/ibm-plex-sans-arabic @fontsource/ibm-plex-sans-jp @fontsource/instrument-serif @fontsource/inter @fontsource/itim @fontsource/mali @fontsource/mynerve @fontsource/patrick-hand @fontsource/sriracha  >/dev/null)
echo "Ready. Run tests/run.sh"
