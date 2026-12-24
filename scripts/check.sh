#!/bin/bash
# 정적 사이트를 새로 만든 뒤 다섯 묶음을 동시에 검사한다.
#   ~/.claude/scripts/guard-run.sh -p 600 -t 170 -- bash scripts/check.sh
cd "$(dirname "$0")/.."; st=0; pids=(); mkdir -p qa
python3 scripts/build_bundle.py > qa/bundle.log 2>&1 || { cat qa/bundle.log; exit 1; }
node scripts/build_pages.mjs > qa/build.log 2>&1 || { cat qa/build.log; exit 1; }
tail -1 qa/bundle.log; cat qa/build.log
P="touch data shots states pages"
for p in $P; do node scripts/check.mjs qa $p > qa/$p.log 2>&1 & pids+=($!); done
for x in "${pids[@]}"; do wait $x || st=1; done
for p in $P; do echo "[$p]"; grep -hE '^(ok|FAIL|모두|실패)|Error' qa/$p.log; done
exit $st
