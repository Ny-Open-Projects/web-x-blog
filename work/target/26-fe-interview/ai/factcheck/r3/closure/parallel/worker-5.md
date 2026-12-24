# 前端5 — fe26 r3 P4 存疑逐条裁决并行 Worker 5

你是「前端5」会话，负责下表中分配批次的逐条裁决与修复。**模型由本会话自行指定（推荐性价比 flash 档）**。

## 0. 开工前（只做一次）

1. 若本会话标题还不是「前端5」，先调用 `workbuddy_app_set_conversation_title(title="前端5")`。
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
| g131 | 54 | 36 | 45 | WCN-613, WCN-614, WCN-615, WCN-616, WCN-617, WCN-618, WCN-619, WCN-620, WCN-621, WCN-622, WCN-623, WCN-625, WCN-628, WCN-629, WCN-630, WCN-631, WCN-632, WCN-634, WCN-635, WCN-636, WCN-637, WCN-640, WCN-641, WCN-643, WCN-644, WCN-645, WCN-646, WCN-647, WCN-648, WCN-649, WCN-650, WCN-656, WCN-658, WCN-659, WCN-661, WCN-662 |
| g136 | 59 | 5 | 45 | AGT-038 / 047 / 053 / 055 / 060, AGT-033, VIZ-309, VIZ-328, AGT-016 |
| g141 | 64 | 6 | 45 | AGT-430 / 432 / 438, AGT-413, AGT-439, AGT-443, AGT-412, AGT-403 |
| g146 | 69 | 6 | 45 | AGT-915, AGT-923, AGT-979, AGT-998, AGT-950, AGT-999 |
| g151 | 74 | 12 | 45 | NODE-1012（未改）, NODE-1006（未改）, NODE-1014、NODE-1026（未改）, NODE-1017（未改）, NODE-1025（题面，未改）, NODE-1030（题面，未改）, NODE-726（题面，未改）, NODE-727（题面，未改）, NODE-730（题面，未改）, NODE-733（未改）, NODE-738（题面，未改）, 题面（未改） |
| g156 | 79 | 16 | 45 | NODE-959（题面，未改）, NODE-955（题面，未改）, NODE-981（修法取舍）, NODE-991（修法取舍）, NODE-990（修法取舍）, NODE-960（修法取舍）, NODE-993（修法取舍）, NODE-952（修法取舍）, NODE-985（修法取舍）, NODE-966（题面，未改）, NODE-988（题面，未改）, BAS-025（未改）, BAS-085（未改）, CSS-169（题面，未改）, CSS-182（题面，未改）, 本组题面（未改） |
| g161 | 84 | 12 | 45 | JS-130 / JS-131 / JS-169 / JS-204（未改，工具限制）, JS-206（题面口径，未改）, JS-220（题面，未改）, JS-230（未改）, JS-156（未改）, JS-159（未改）, JS-322（未改）, JS-351（未改）, JS-352（未改）, JS-352（题面，未改）, JS-357（未改）, 本组题面（未改） |
| g166 | 89 | 8 | 45 | MP-001、012、017、023、024、025、030、034、040、041、055、062、081、094（未改，宿主限制）, MP-034（未改）, FRP-305、MP-018、FRP-331（未改/修后，EXT）, FRP-317（未改）, FRP-338（未改）, FRP-310（修后仍属示意）, FRP-304（未改的部分）, 本组题面（未改） |
| g171 | 94 | 3 | 45 | EXT 6 张（V3-124、126、127、128、158、263；未改）, 本组题面（未改）, V3-227（同名卡） |
| g176 | 99 | 3 | 45 | PERM 2 张（ENG-174、ENG-185；未改）, EXT 24 张（未改/修后）, 本组题面（未改） |
| g181 | 104 | 1 | 45 | 本组题面（未改） |
| g186 | 109 | 1 | 45 | 本组题面（未改） |
| g191 | 114 | 2 | 45 | PERM/EXT 相关（未改）, 本组题面（未改） |
| g196 | 119 | 3 | 45 | XP-214（无代码块）, EXT 3 张（XP-015 react-native、XP-181/183 electron；未改）, 本组题面（未改） |
| g201 | 124 | 2 | 45 | SOFT 45 张（未改）, 本组题面（未改） |
| g206 | 129 | 11 | 45 | VIZ-318, AGT-032, AGT-049, AGT-046, AGT-056 / VIZ-426, AGT-004, VIZ-373（未改）, VIZ-472（未改）, AGT-052（未改）, VIZ-317 / VIZ-320, 本组 14 张 |
| g211 | 134 | 14 | 45 | NODE-155（未改）, NODE-004（未改）, NODE-168, NODE-124, NODE-042, NODE-178, NODE-183, NODE-097, NODE-091 / NODE-176, NODE-317, NODE-352, NODE-522, NODE-453（未改）, 题面（未改） |

## 4. 完成标准

- 每批：`scoped_check.js` → `fails 0`；`/tmp/tgNNN.mjs` → `ALL OK`；报告已写入且编号正确。
- 报告里不要写「全库复扫」结果（那是主会话统一提交前做的）；写「局部语法校验」与「实抽冒烟」即可。
- 全部批次完成后回复主会话：已 READY 的批次清单、每批修复/不改/滞后卡号、任何未决问题。
