#!/bin/bash
# Runs every check. Needs setup.sh first, plus Python Playwright with Chromium.
up(){ curl -s -o /dev/null "localhost:$1/"; }
up 8123 || (cd /home/claude/yallamanga-app; setsid python3 -m http.server 8123 >/dev/null 2>&1 &)
up 8124 || (cd /tmp; setsid python3 mock.py >/dev/null 2>&1 &)
pkill -f mockanki.py; (cd /tmp; setsid python3 mockanki.py >/dev/null 2>&1 &)
sleep 2; bad=0
for t in t8 t15 t17 t18 t19 t21 t22 t23 t24 dd; do
  (cd /tmp; timeout 280 python3 $t.py >/tmp/$t.log 2>&1) && echo "ok   $t" || { echo "FAIL $t (see /tmp/$t.log)"; bad=1; }
done
node "$(dirname "$0")/spoken.mjs" >/tmp/spoken.log 2>&1 && echo "ok   spoken" || { echo "FAIL spoken"; bad=1; }
node "$(dirname "$0")/extensions-unit.mjs" >/tmp/ext-unit.log 2>&1 && echo "ok   extensions-unit" || { echo "FAIL extensions-unit"; bad=1; }
node "$(dirname "$0")/wording.mjs" >/tmp/wording.log 2>&1 && echo "ok   wording" || { echo "FAIL wording"; bad=1; }
node "$(dirname "$0")/quality/refs.mjs" >/tmp/refs.log 2>&1 && echo "ok   references" || { echo "FAIL references"; bad=1; }
node "$(dirname "$0")/scene.mjs" >/tmp/scene.log 2>&1 && echo "ok   scene" || { echo "FAIL scene"; bad=1; }
for t in name home-cover iphone-flow chapters formats phone panel series bring lists known extensions extensions-long newlook blocked dialect motion reading better heat quality/pages; do
  (timeout 560 python3 "$(dirname "$0")/$t.py" >/tmp/$(basename $t).log 2>&1) && echo "ok   $t" || { echo "FAIL $t (see /tmp/$(basename $t).log)"; bad=1; }
done; exit $bad
