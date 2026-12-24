#!/bin/bash
# 새 측정 주가 있으면 받아서 앱 자료, 정적 사이트, 검사까지 한 번에 한다. 없으면 아무것도 바꾸지 않는다.
cd "$(dirname "$0")/.."
python3 scripts/collect.py --check; st=$?
[ $st = 0 ] && { echo '새 주가 없어요.'; exit 0; }
[ $st = 10 ] || exit $st
python3 scripts/collect.py && bash scripts/check.sh
