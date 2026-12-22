#!/bin/bash
# CPU 占满复跑：4 个忙等循环 + 指定断言文件各跑 N 轮。
# 用法（任意目录）：bash ai/scripts/fe26/stress.sh 轮数 ai/scripts/fe26/tests/g203a.js ...
cd "$(dirname "$0")/../../.." || exit 1   # 仓库根
rounds=$1; shift
pids=()
for i in 1 2 3 4; do node -e "const e=Date.now()+120000; while(Date.now()<e){}" & pids+=($!); done
fail=0
for r in $(seq 1 "$rounds"); do
  for f in "$@"; do
    out=$(node "$f" 2>&1 | tail -1)
    echo "$(basename "$f"):$r $out"
    case "$out" in *"失败 0"*) ;; *) fail=1;; esac
  done
done
kill "${pids[@]}" 2>/dev/null; wait 2>/dev/null
echo "=== done fail=$fail ==="
