# 前端4 — fe26 r3 P4 存疑逐条裁决并行 Worker 4

你是「前端4」会话，负责下表中分配批次的逐条裁决与修复。**模型由本会话自行指定（推荐性价比 flash 档）**。

## 0. 开工前（只做一次）

1. 若本会话标题还不是「前端4」，先调用 `workbuddy_app_set_conversation_title(title="前端4")`。
2. 确认工具目录：`ai/factcheck/r3/closure/parallel/tools/`（含 `p4dlib.py` / `dump_card.py` / `audit_all.js`）与 `scoped_check.js`、`status.py` 均存在。

## 1. 铁律（必须遵守）

- **只修改**下表分配批次里的卡片文件，以及表中指定编号的报告文件 `ai/factcheck/r3/focus/REPORT-P4-DOUBTS-NN.md`；禁止改动台账、组清单、其它卡片、其它编号的报告或公共脚本。
- **禁止任何 git 写操作**：不要 `git add` / `git commit` / `git push` / `git checkout` / `git reset`。提交由主会话「前端1」统一串行完成。
- **禁止跑全库 `/tmp/audit_all.js`**（其它 worker 可能正在写文件，会读到半写状态）；每批只跑本批局部语法校验 `scoped_check.js`，全库复扫由主会话统一做。
- 所有 Bash 调用带 `dangerouslyDisableSandbox: true`；node 命令前加 `NODE_OPTIONS=`。
- 每批独立使用 `/tmp/touched_gNNN.txt` 与 `/tmp/tgNNN.mjs`（NNN 与组号一致），不要覆盖其它 worker 的临时文件。
- 完成表中**全部批次后即停**，输出各批修复/不改/台账滞后的汇总，等待主会话调度。

## 2. 单批 SOP（以 `gNNN`、报告编号 `NN` 为例）

在题库根 `/Users/Wang/Code/github/web-x-blog/work/target/26-fe-interview` 下执行：

1. **读台账与组文件**
   - `awk -F'\t' '$2=="gNNN"{print NR": "$3" | "$4}' ai/factcheck/r3/closure/doubts-triage.tsv`
   - `cat ai/factcheck/r3/groups/gNNN.txt`
   - 个别台账行被换行截断，以卡片实读为准；台账提到的卡若不存在，查 `git log --diff-filter=D -- <路径>` 判断是否已删（记为「台账滞后」）。
2. **逐条读卡**：`python3 ai/factcheck/r3/closure/parallel/tools/dump_card.py <卡号...>`；输出 `===== cid NOT FOUND =====` 表示无此卡。台账里 `TST-943/944` 这类合并写法表示多张卡，分配表已展开为独立卡号；逐条都要裁决，不要漏卡。
3. **逐条裁决**：
   - 确定缺陷 / 答文与代码口径不一致 / 缺实现 / 边界错误 → 修复；
   - 示意简化、严格口径且与答文自洽 → 不改维持（在报告里写清理由）；
   - 已处理或卡已删除 → 台账滞后。
4. **写修复脚本**：`/tmp/fixp4_gNNN.py`，头部
   ```python
   import sys
   sys.path.insert(0, '/Users/Wang/Code/github/web-x-blog/work/target/26-fe-interview/ai/factcheck/r3/closure/parallel/tools')
   from p4dlib import rep, dump_touched
   ```
   用 `rep(cid, old, new)` 精确替换（old 串必须与卡片原文逐字符一致，断言 count）；末尾 `dump_touched('/tmp/touched_gNNN.txt')`。先 `rm -f /tmp/touched_gNNN.txt`，再执行脚本。
   若 `AssertionError: count=0`，重读该卡原文修正 old 串，必要时把不同卡的补丁拆成 b/c 脚本，不要跳过。
5. **局部语法校验**：`NODE_OPTIONS= node ai/factcheck/r3/closure/parallel/scoped_check.js /tmp/touched_gNNN.txt`，期望 `fails 0`。
6. **实抽代码冒烟**：写 `/tmp/tgNNN.mjs`（模板可参照 `/tmp/tg126.mjs`），从**卡片实际代码块**抽取执行（JS 块用 AsyncFunction 注入 stub；TS/TSX/JSX 用 `esbuild.transformSync`；异步 load 必须 `await`），覆盖本批所有改动卡，运行 `NODE_OPTIONS= node /tmp/tgNNN.mjs` 必须 `ALL OK`。冒烟断言写错时改断言；若确为卡片缺陷则回第 4 步修卡。
7. **写报告**：`ai/factcheck/r3/focus/REPORT-P4-DOUBTS-NN.md`（编号见下表，务必与队列一致），格式参照 `REPORT-P4-DOUBTS-49.md`：范围与口径、修复清单（逐卡）、不改/台账滞后清单、验证（局部校验与冒烟结果）。
8. **查看进度**：`python3 ai/factcheck/r3/closure/parallel/status.py`，确认该批 `READY` 后进入下一批。

## 3. 分配批次（按表中顺序依次执行）

| 组 | 报告编号 | 存疑条数 | 组内卡数 | 存疑卡号 |
|---|---:|---:|---:|---|
| g130 | 53 | 37 | 45 | WCN-476, WCN-477, WCN-478, WCN-479, WCN-481, WCN-483, WCN-484, WCN-486, WCN-488, WCN-489, WCN-490, WCN-494, WCN-497, WCN-501, WCN-505, WCN-517, WCN-522, WCN-525, WCN-534, WCN-537, WCN-540, WCN-543, WCN-546, WCN-552, WCN-558, WCN-566, WCN-577, WCN-588, WCN-597, WCN-601, WCN-602, WCN-604, WCN-606, WCN-607, WCN-608, WCN-611, WCN-612 |
| g135 | 58 | 10 | 45 | WCN-980, WCN-983, VIZ-221, VIZ-223, VIZ-233, VIZ-251, VIZ-263, VIZ-269 / VIZ-284, VIZ-295, VIZ-301 |
| g140 | 63 | 15 | 45 | AGT-1231, AGT-1241, AGT-1243, AGT-1283, AGT-129, AGT-148, AGT-149, AGT-146, AGT-152, AGT-157, AGT-159, AGT-160, AGT-162, AGT-145, AGT-173 |
| g145 | 68 | 6 | 45 | AGT-835, AGT-837, AGT-848, AGT-889, AGT-896, AGT-902 |
| g150 | 73 | 8 | 45 | NODE-070（题面，未改）, NODE-068（题面，未改）, NODE-485（未改）, NODE-400（未改）, NODE-050（实跑器限制）, NODE-120、NODE-347（已核实，未改）, NODE-077（未改）, 题面（未改） |
| g155 | 78 | 15 | 45 | NODE-892, NODE-894, NODE-903, NODE-904, NODE-906, NODE-923, NODE-925, NODE-926, NODE-928, NODE-934, NODE-935, NODE-939, NODE-941 / NODE-900, NODE-947, 全组 |
| g160 | 83 | 9 | 45 | JS-093（题面，未改）, JS-064 / JS-065 / JS-127（未改，工具限制）, JS-082（未改，工具限制）, JS-069 / JS-070 / JS-080 / JS-116 / JS-117（未改）, JS-070（未改）, JS-067（未改）, JS-068（未改）, JS-104（修法取舍）, 本组题面（未改） |
| g165 | 88 | 9 | 45 | WEB-164（未改，工具限制）, WEB-165、WEB-166（未改，工具限制）, 本组题面（未改）, WEB-223（未改）, WEB-193（未改）, WEB-439（未改的部分）, WEB-462（未改）, WEB-542（未改）, WEB-191（未改） |
| g170 | 93 | 5 | 45 | R19-380、V3-067（未改，工具限制）, R19-399（修后 EXT）, EXT 15 张（未改）, R19-371（修后示意）, 本组题面（未改） |
| g175 | 98 | 3 | 45 | EXT 23 张（未改）, ENG-105（修后 EXT）, 本组题面（未改） |
| g180 | 103 | 1 | 45 | 本组题面（未改） |
| g185 | 108 | 2 | 45 | ALG-171（未改）, 本组题面（未改） |
| g190 | 113 | 1 | 45 | 本组题面（未改） |
| g195 | 118 | 1 | 45 | 本组题面（未改） |
| g200 | 123 | 2 | 45 | SOFT 45 张（未改）, 本组题面（未改） |
| g205 | 128 | 6 | 45 | VIZ-316, VIZ-424, VIZ-443, VIZ-225 / VIZ-372, VIZ-358, VIZ-231 |
| g210 | 133 | 11 | 45 | NODE-030（未改）, NODE-325（未改）, NODE-331, NODE-203, NODE-170, NODE-128（未改）, NODE-117, NODE-313, NODE-268, NODE-570（未改）, 题面（未改） |

## 4. 完成标准

- 每批：`scoped_check.js` → `fails 0`；`/tmp/tgNNN.mjs` → `ALL OK`；报告已写入且编号正确。
- 报告里不要写「全库复扫」结果（那是主会话统一提交前做的）；写「局部语法校验」与「实抽冒烟」即可。
- 全部批次完成后回复主会话：已 READY 的批次清单、每批修复/不改/滞后卡号、任何未决问题。
