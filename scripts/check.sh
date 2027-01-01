#!/bin/bash
# 정적 사이트를 새로 만든 뒤 일곱 묶음을 세 개씩 동시에 검사한다. 묶음 이름을 주면 사이트를 다시 만들지 않고 그 묶음만 검사한다.
#   ~/.claude/scripts/guard-run.sh -p 600 -t 170 -- bash scripts/check.sh [touch find ask data shots states pages]
cd "$(dirname "$0")/.."; mkdir -p qa
if [ $# = 0 ]; then
  python3 scripts/build_bundle.py > qa/bundle.log 2>&1 || { cat qa/bundle.log; exit 1; }
  node scripts/build_pages.mjs > qa/build.log 2>&1 || { cat qa/build.log; exit 1; }
  tail -1 qa/bundle.log; cat qa/build.log
  set -- pages states touch find ask shots data
fi
printf '%s\n' "$@" | xargs -P 3 -I{} sh -c 'node scripts/check.mjs qa {} > qa/{}.log 2>&1'; st=$?
for p in "$@"; do echo "[$p]"; grep -hE '^(ok|FAIL|모두|실패)|Error' qa/$p.log; done
exit $st
