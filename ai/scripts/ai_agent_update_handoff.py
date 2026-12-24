#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""更新交接文档 CURRENT.md 的 §4d / §4e 段（补深度批次路线与并行会话）。"""
import os
import shutil
import datetime

P = "/Users/Wang/Code/github/web-x-blog/ai/handoff/CURRENT.md"

OLD_START = "**判据**：把代码围栏全部剔除后剩下的正文字节数"
OLD_END = "主会话的 `plan` 就会跳过这些讲次，不会重复派发。"

NEW = """**判据**：把代码围栏全部剔除后剩下的正文字节数（下称「散文体量」）。
- 第一梯队：`散文 < 12,288 B` → **38 篇**，整篇重写（2026-12-10 12:07 起，**已全部完成**）
- 第二梯队：`散文 12,288 ~ 20,480 B` → **111 篇**，本轮主战场（2026-12-10 13:40 起走扩写路线）
- 目标：`散文 ≥ 32,768 B`（32 KB，对齐已深化 28 篇的实际中位 43 KB）

### 4d-1. 两条路线，怎么选（2026-12-10 13:40 修正）

| | 整篇重写（flip → plan → finalize） | **深化扩写（deepen plan → verify → apply）** |
|---|---|---|
| 适用 | 散文 < 12 KB（不到标准一半） | 散文 ≥ 12 KB（结构已合格，只是浅） |
| 代码来源 | 写手写 `@@BLOCK:idx@@` 占位，主会话注入 | **成稿里已有注入好的账本代码，写手逐字保留** |
| 编造风险 | 高（写手可能手敲/截短代码 → 门禁打回） | **零**（主会话逐字比对代码围栏，任何差异拒收） |
| 产出 | `<成稿名>.md` | `<成稿名>.deep` → 验收后替换 |
| 本轮采用 | 第一梯队 38 篇（已完） | **第二梯队 111 篇（正在做）** |

**为什么第二梯队改走扩写**：整篇重写时写手要自己敲 `@@BLOCK:idx@@` 占位，
实测会**手敲并截短**账本代码（真实事故：`2-2-6` 把 pytest 测试类截短后内联，
代码门禁判「疑似编造」，整篇返工）。扩写路线里代码**已经注入好在成稿里**，
写手只管逐字复制，主会话用 `code_fences()` 逐字比对 → 结构上杜绝编造。
已用 `1-2-3` 验证通过：散文 14,481 → 53,176 B，代码围栏 0 段逐字一致，双门禁全绿。

**事故修复工具**：`ai/scripts/ai_agent_fix_fabricated.py <lid>`
（把成稿里「疑似编造」的代码围栏按首行+行数匹配换回本课账本原文，改前自动备份；
修完自动复跑代码门禁+格式门禁。`2-2-6` 就是这么修好的。）

```bash
# 深化扩写（当前主路线）
$PY ai/scripts/ai_agent_deepen.py status --n 20 --prose-min 32768   # 看剩余待深化
$PY ai/scripts/ai_agent_deepen.py plan --n 4 --prose-min 32768       # 备料 + 派发文件 + 登记在跑
$PY ai/scripts/ai_agent_deepen.py verify <lid> --prose-min 32768     # 验收 .deep（代码逐字比对 + 双门禁 + 逐篇严格核账本）
$PY ai/scripts/ai_agent_deepen.py apply  <lid> --prose-min 32768     # 替换成稿 + 写回字节数
$PY ai/scripts/ai_agent_deepen.py release <lid...>                   # 子 Agent 跑挂后解锁台账

# 整篇重写（第一梯队用的，保留备用）
$PY ai/scripts/ai_agent_deepen.py flip --prose-min 12288             # 翻成 pending（自动备份旧稿）
$PY ai/scripts/ai_agent_batch_run.py plan --n 4 --size "38~46"
$PY ai/scripts/ai_agent_batch_run.py finalize <lid>
```

- `flip` / `apply` 会备份旧稿成 `<成稿名>.md.bak-prerewrite-*` / `.bak-predeep-*`，
  **不要手工删**，收尾时由 `ai_agent_cleanup_backups.py` 统一挪走。
- `flip` 遇到标题命中 `SKIP_RE` 的讲次会跳过（章节路线图类保留原样）。
- 派发文件在 `/tmp/ai_agent_deep/<lid>.md`，写手须知在 `/tmp/ai_agent_deep/_worker_brief.md`
  （写手侧只读 brief 就能开工，省 token；`/tmp` 会被清理，消失就重跑 `plan`）。
- **注意**：`flip` 之后旧稿的 `.md` 还在盘上，**这时 harvest/salvage 必须能区分新旧**，见 §5.4h。

## 4e. 并行写稿会话（8 路产能）

开了一个**辅助写稿会话**专门写稿，主会话统一注入验收：

```
session_id: mvs_b2fbe602ac184eb09beb59d89ac04e2e      # v2（2026-12-10 13:41 新建）
标题: AI Agent 课程博客补深度 · 辅助写稿会话 v2
```

> v1 会话 `mvs_bbeb99d0eb0d42c7a6ce4479998317fd` 已因 **insufficient balance (1008)** 停摆，
> 其 22 篇登记在 `running.tsv` 里的讲次全是陈旧记录（文件仍是旧薄稿），已清空台账。
> 它那 21 篇被误标成 done 但文件没重写的 → 已全部回到待深化队列。

**权责划分（必须说清，否则会双写）**：

| | 辅助写稿会话 | 主会话 |
|---|---|---|
| 跑 `prepare` / `prompt` / `deepen plan` | ✅（仅这几个子命令） | ✅ |
| 写稿（`.md` 或 `.md.deep`） | ✅ | ✅ |
| 跑注入器 | ❌ | ✅ |
| 改 `_PROGRESS.md` / `running.tsv` | ❌ | ✅ |
| 碰 `target/` | ❌ | ❌（只读） |
| 跑全库 `harvest` | ❌（会误捡别人在写的半成品） | ⚠️ 只捡指定 lid |

**分单方式**：主会话 `mark <lids...>` 把讲次登记进 `running.tsv`（辅助会话不许碰这个文件），
主会话的 `plan` 就会跳过这些讲次，不会重复派发。"""


def main():
    t = open(P, encoding="utf-8").read()
    i = t.find(OLD_START)
    j = t.find(OLD_END)
    if i < 0 or j < 0:
        raise SystemExit("[FAIL] 没找到要替换的区间")
    j += len(OLD_END)
    bak = P + ".bak-" + datetime.datetime.now().strftime("%Y%m%d%H%M%S")
    shutil.copy2(P, bak)
    open(P, "w", encoding="utf-8").write(t[:i] + NEW + t[j:])
    print("[OK] 已更新 §4d/§4e，备份 %s" % os.path.basename(bak))


if __name__ == "__main__":
    main()
