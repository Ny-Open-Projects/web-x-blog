#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""生成 66 篇 skip 转正的批次计划与批任务书。

确定性生成，不写业务内容：篇目清单从断点表与 mp4_blog_map 取，
批次划分按讲次自然序 6 篇一批，任务书模板内联在本文件。

用法：
  python3 gen_plan.py            # 生成 BATCH_PLAN.md + prompts/batch-NN.md
"""
import json
import os

R = ("/Volumes/XDISK X9/学习/AI/done/other/xxx/"
     "慕课网体系课-AI Agent全栈开发工程师【完结】")
REPO = "/Users/Wang/Code/github/web-x-blog"
OUT = os.path.join(REPO, "ai/state/chain-aiagent")
PROGRESS = os.path.join(R, "target_v2", "_PROGRESS.md")
MP4MAP = os.path.join(R, "graph", "mp4_blog_map.json")
LEDGER = os.path.join(R, "graph", "code_ledger.json")
PACK = "/tmp/ai_agent_rw"
BATCH = 6
FLOOR = 32768


def load():
    mp = {r["lesson_id"]: r for r in json.load(open(MP4MAP, encoding="utf-8"))}
    led = json.load(open(LEDGER, encoding="utf-8"))
    rows = []
    for ln in open(PROGRESS, encoding="utf-8"):
        if not ln.startswith("|"):
            continue
        c = [x.strip() for x in ln.strip().strip("|").split("|")]
        if len(c) < 5 or c[0] != "skip":
            continue
        lid = c[1]
        blog = mp.get(lid, {}).get("blog", "")
        old = os.path.join(R, "target", blog)
        rows.append({
            "lid": lid,
            "title": c[2],
            "blog": blog,
            "abs": os.path.join(R, "target_v2", blog),
            "blocks": len(led.get(lid, {}).get("blocks", [])),
            "old": os.path.getsize(old) if os.path.exists(old) else 0,
            "kind": "小结" if "小结" in c[2] else "概述",
        })
    rows.sort(key=lambda r: [int(x) for x in r["lid"].split("-")])
    return rows


HEAD = """# 批任务书 · 第 {no:02d} 批（{n} 篇）

> 本文件自包含。执行者不需要任何上一批的记忆，按本文件做完即可。

## 0. 你是谁，要做什么

你是这门课程博客化流水线的**批执行者**。当前批目标：把 `慕课网体系课-AI Agent全栈开发工程师【完结】`
剩下的 {n} 篇「章节概述 / 小结」讲次，按统一的深度口径重写成可独立阅读的技术长文。

这批是全库收口的第 {no:02d} 批（共 {total} 批）。前面的 {done} 篇正文已 done，本批做完后还剩 {rest} 篇。

## 1. 绝对路径（不要自己推路径，全部照抄）

| 项 | 路径 |
| --- | --- |
| 仓库 | `/Users/Wang/Code/github/web-x-blog` |
| 课程根 | `{R}` |
| 成品目录 | `{R}/target_v2/` |
| 断点表 | `{R}/target_v2/_PROGRESS.md` |
| 账本 | `{R}/graph/code_ledger.json` |
| 素材包 | `/tmp/ai_agent_rw/<讲次>/` |
| Python | `/usr/local/bin/python3` |

**编号陷阱（老坑，必读）**：`target_v2` 的目录号（01、02…）与讲次章号**不是同一套**。
例如讲次 `16-1-1` 落在 `17 多模态插件及开放API与三方应用集成/` 目录下。下表给出的成品路径
是真路径，直接照抄，不要按讲次号去推目录。

## 2. 本批篇目（按顺序做，一篇做完再下一篇）

| # | 讲次 | 类型 | 账本块 | 旧成品 | 成品路径（相对 target_v2） |
| --- | --- | --- | --- | --- | --- |
{rows}

## 3. 深度口径（本批硬指标）

- **成品字节下限 {floor} B**（`wc -c` 实测，UTF-8）。这是用户在 2026-12-10 拍板的口径，
  与技术篇 32768 B 对齐。低于下限即判失败，必须补写再交。
- 不允许注水：不重复同一句话、不堆同义排比、不写「本节我们学习了」这类空转段落。
  32KB 靠**章级信息密度**撑起来，见第 4 节。
- 字数分布参考：纲要 600~900 B；正文 5~8 节，每节 3500~4500 B；代码/API/Demo/面试题/参考/总结
  合计 8000 B 以上。

## 4. 两类篇目的取材口径

### 4.1 概述篇（`01 概述.md`）= 本章全景导览

必须有下面四块，这是撑起 32KB 的正当来源，不是凑数：

1. **本章讲次全景表**：本章每一讲一行，列 讲次 / 标题 / 解决什么问题 / 关键产物。
   事实从同章已完成的成品正文里提炼（那些篇已经 done，直接读）。
2. **本章架构图**：一张 mermaid，画出本章各模块的调用关系与数据流。节点只能来自成品里真实出现的
   组件 / 接口 / 表名。
3. **技术选型与依赖**：本章用到的库、版本、配置项、环境变量，逐条给出「为什么用它」。
4. **前置依赖与学习路径**：学本章前需要什么，学完能做什么，常见坑三条以上。

### 4.2 小结篇（`NN 小结.md`）= 本章知识地图 + 验收清单

必须有：

1. **知识地图**：mermaid 一张，把本章概念按「基础 → 进阶 → 工程化」分层。
2. **关键决策与理由**：本章做过的每个技术决策，为什么这么选，换一种会怎样。
3. **易错点清单**：表格，列 现象 / 根因 / 正确做法。
4. **验收自查表**：表格，列 检查项 / 命令或观察点 / 通过标准。
5. **代码骨架索引**：本章账本里的代码块分别是干什么的，指向第几节（不要重贴代码）。

### 4.3 通用事实来源优先级

1. `10-base-*.md`（旧成品切片）= 正文底本，**必读全文**，技术事实以它为准。
2. 同章已 done 的兄弟篇（`target_v2/<本章目录>/*.md`）= 章级全景的唯一事实源。
   概述/小结要写章级内容，必须读它们，不能凭想象。
3. `20-audio-*.md`（口播稿）= 只做补漏与纠错，**不许照抄口播腔**（「本篇我们一起来完成…」必须改写）。
4. `21-video-*.md`（画面稿）= 只在确认界面/交互细节时读。

**禁编造**：接口名、字段名、表名、包名、版本号必须有出处（底本 / 兄弟篇 / 账本）。写不出来就改成
定性描述。代码一律走账本，账本没有的写成文字说明。

## 5. 结构契约（v4，缺一不可、顺序不可改）

```text
front-matter (title / date / categories / tags)
# AI Agent全面进阶: <原标题>
<导读段 2~4 句>
## 纲要
## <语义化正文节> × N   (至少 1 张 mermaid + 1 张表格)
## 代码
## API 速览
## Demo 示例
## 面试可能被问到的问题
## 参考文档
## 总结
相关度：100%。是否需要继续：否。代码是否可运行：是/否。
```

front-matter 的 `title` 必须与 H1 去前缀后一致；`categories` 第一项是课程名，第二项是二级类目
（见素材包 `00-meta.md` 的「二级类目」行）；`date` 保留原值或按当天。

硬约束（门禁逐条查）：面试题 14~17 题且**问题单独一行加粗**、答案另起段；至少 1 张 mermaid、
至少 1 张表格；表格单元格内不许裸 `|`；禁 `——` 破折号、禁弯引号、禁 HTML 实体、段落间禁 `---`；
标题禁数字序号；文件任何位置（含代码围栏）出现 `$` 必须有一段 `**符号基础**`；
结尾单独一行 `相关度：100%。是否需要继续：否。代码是否可运行：是/否。`。

## 6. 单篇执行流程（严格照做）

对第 2 节表里的每一篇，按这个循环走完再进入下一篇：

```bash
PY=/usr/local/bin/python3
ROOT="{R}"
LID=<讲次>
REL="<第 2 节给的相对路径>"
OUT="$ROOT/target_v2/$REL"
```

1. **读包**：`cat /tmp/ai_agent_rw/$LID/00-meta.md`，按 meta 的读取顺序读素材。
2. **读章**：`ls "$ROOT/target_v2/<本章目录>/"`，把同章 done 篇的 H1 与纲要扫一遍（这是章级事实源）。
3. **写稿**：整篇写入 `$OUT`。代码位置一律写 `@@BLOCK:<idx>@@` 占位，idx 见 `30-ledger-brief.md`。
   散文里不要出现 `@@BLOCK:` 字面量（会被注入器重复替换）。
4. **注入 + 双门禁**：

```bash
cp "$OUT" "$OUT.bak-draft-$(date +%Y%m%d%H%M)"
$PY /Users/Wang/Code/github/web-x-blog/ai/scripts/ai_agent_inject_ledger.py "$OUT" "$LID" "$ROOT/graph/code_ledger.json"
$PY /Users/Wang/Code/github/web-x-blog/ai/scripts/ai_agent_extract_code.py --verify "$OUT" "$ROOT/graph/code_ledger.json"
$PY /Users/Wang/Code/github/web-x-blog/ai/scripts/ai_agent_format_audit.py "$OUT"
test $(wc -c < "$OUT") -ge {floor} && echo "SIZE OK" || echo "SIZE FAIL"
```

三个门禁 + 字节下限全绿才算这篇完成。任一红就改，改完重跑，直到全绿。

5. **不要写回断点表**（写回由主控串行执行，避免并发写坏）。你只报告：`讲次 / 字节数 / 门禁结果`。

**返工纪律**：注入过的文件不要重复跑 inject（占位符已没了，无害但会多一层备份）；
若要改正文，从 `.bak-draft-*` 恢复后改，再注入。

## 7. 收工（主控执行，写手不看）

1. 串行写回：`$PY ai/scripts/ai_agent_batch_run.py finalize "$LID" --rel "$REL" --no-inject`
2. 把本批字节数与门禁结果追加到 `ai/state/chain-aiagent/logs/gate-batch-{no:02d}.txt`。
3. 更新 `ai/state/chain-aiagent/CHAIN.md`：批次号 +1、已完成数 +{n}、心跳写 `date` 的真实输出、
   台账追加本批 6 行、下一批唤醒单指向 `prompts/batch-{nxt:02d}.md`（没有剩余则链状态改 `stopped`）。
4. 还有剩余篇目时，创建 **10 分钟后触发的一次性自动化任务**，prompt 用
   `prompts/batch-{nxt:02d}.md` 的**全文**，标题写「AI Agent 博客化 第{no2:02d}批」。
   没有剩余就不要再建任务。
5. 跑一次全量回归：`$PY ai/scripts/ai_agent_corpus_check.py`

## 8. 禁止事项

- 不动 `target_v2` 之外的课程目录（`source/`、`graph/`、`target/` 只读）。
- 不改断点表以外的任何台账。
- 不为了凑字节复制正文段落、不编造代码、不虚构链接（参考文档只放 1~3 条真实官方链接）。
- 不改已完成（done）的篇目。
"""


def main():
    rows = load()
    total = (len(rows) + BATCH - 1) // BATCH
    lines = []
    for no in range(total):
        chunk = rows[no * BATCH:(no + 1) * BATCH]
        done_n = no * BATCH
        rest = len(rows) - done_n - len(chunk)
        nxt = no + 2
        tbl = "\n".join(
            "| %d | `%s` | %s | %d | %d B | `%s` |" % (
                i + 1, r["lid"], r["kind"], r["blocks"], r["old"], r["blog"])
            for i, r in enumerate(chunk))
        n2 = 2 if no == 0 else no + 2  # 标题里的「下一批」序号
        body = HEAD.format(
            no=no + 1, n=len(chunk), total=total, done=done_n, rest=rest,
            R=R, rows=tbl, floor=FLOOR, nxt=nxt, no2=no + 1, n2=n2)
        p = os.path.join(OUT, "prompts", "batch-%02d.md" % (no + 1))
        open(p, "w", encoding="utf-8", newline="\n").write(body)
        lines.append((no + 1, chunk))
        print("wrote", p, len(chunk))

    # BATCH_PLAN.md
    plan = ["# 批次计划 · AI Agent 课程 skip 转正", "",
            "总量 %d 篇（39 概述 + 27 小结），每批 %d 篇，共 %d 批。" % (len(rows), BATCH, total),
            "深度口径：**每篇 ≥ %d B**（用户 2026-12-10 拍板，与技术篇对齐）。" % FLOOR,
            "验收：字节下限 + 注入成功 + `extract_code --verify` + `format_audit` 全绿，缺一不算完成。",
            "", "| 批次 | 篇目 | 状态 |", "| --- | --- | --- |"]
    for no, chunk in lines:
        ids = "、".join("`%s`" % r["lid"] for r in chunk)
        plan.append("| %02d | %s | pending |" % (no, ids))
    plan += ["", "## 单元明细", "",
             "| 讲次 | 类型 | 账本块 | 旧成品 | 产出路径 | 批次 |",
             "| --- | --- | --- | --- | --- | --- |"]
    for no, chunk in lines:
        for r in chunk:
            plan.append("| `%s` | %s | %d | %d B | `%s` | %02d |" % (
                r["lid"], r["kind"], r["blocks"], r["old"], r["blog"], no))
    open(os.path.join(OUT, "BATCH_PLAN.md"), "w",
         encoding="utf-8", newline="\n").write("\n".join(plan) + "\n")
    print("wrote BATCH_PLAN.md", len(rows), "units", total, "batches")


if __name__ == "__main__":
    main()
