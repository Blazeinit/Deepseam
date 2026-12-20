#!/usr/bin/env bash
# Deepseam browser regression suite (Playwright + headless Chromium, SwiftShader WebGL).
#   bash tests/playwright/run-all.sh            # every suite
#   bash tests/playwright/run-all.sh e2e save   # just these
# Starts the Vite dev server on :5173 if it isn't running. Screenshots land in tests/playwright/out/.
# A suite passes when its last "ERRORS [...]" line is empty and it exits 0.
set -u
cd "$(dirname "$0")"
mkdir -p out
PORT="${PORT:-5173}"
export DEEPSEAM_URL="http://localhost:$PORT/"
if ! curl -s -o /dev/null "$DEEPSEAM_URL"; then
  (cd ../.. && setsid nohup npx vite --port "$PORT" --strictPort > tests/playwright/out/vite.log 2>&1 < /dev/null &)
  for i in $(seq 1 30); do curl -s -o /dev/null "$DEEPSEAM_URL" && break; sleep 1; done
fi
SUITES=("$@")
[ ${#SUITES[@]} -eq 0 ] && SUITES=(e2e combat sword swordtouch save topics regions bolts enemies endings dsave deepslife uichaos monkey drawprobe floaters phone2 cc studio)
pass=0; fail=0
for s in "${SUITES[@]}"; do
  log="out/$s.log"
  args=(); script=$s; [ "$s" = swordtouch ] && { script=sword; args=(touch); }; [ "$s" = cc ] && args=(cc desk); [ "$s" = studio ] && args=(st desk); [ "$s" = phone2 ] && args=(ph); [ "$s" = monkey ] && args=(cave,foundry,cavern,castle,grotto,mine,barrow 15)
  (cd out && timeout 900 node ../$script.cjs "${args[@]}") > "$log" 2>&1; code=$?
  last=$(grep -E "ERRORS|ERR " "$log" | tail -1)
  if [ $code -eq 0 ] && { [ -z "$last" ] || echo "$last" | grep -q '\[\]'; }; then pass=$((pass+1)); echo "PASS  $s"; else fail=$((fail+1)); echo "FAIL  $s  (exit $code) ${last:0:200}"; fi
done
echo "passed $pass, failed $fail"
[ $fail -eq 0 ]
