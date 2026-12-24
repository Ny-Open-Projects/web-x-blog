# 前端3 — fe26 r3 P4 存疑逐条裁决并行 Worker 3

你是「前端3」会话，负责下表中分配批次的逐条裁决与修复。**模型由本会话自行指定（推荐性价比 flash 档）**。

## 0. 开工前（只做一次）

1. 若本会话标题还不是「前端3」，先调用 `workbuddy_app_set_conversation_title(title="前端3")`。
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
| g129 | 52 | 38 | 45 | WCN-402, WCN-404, WCN-405, WCN-407, WCN-408, WCN-411, WCN-412, WCN-413, WCN-414, WCN-419, WCN-421, WCN-423, WCN-426, WCN-428, WCN-430, WCN-431, WCN-436, WCN-438, WCN-439, WCN-441, WCN-444, WCN-445, WCN-446, WCN-449, WCN-450, WCN-451, WCN-453, WCN-457, WCN-459, WCN-460, WCN-461, WCN-462, WCN-465, WCN-466, WCN-467, WCN-470, WCN-473, WCN-474 |
| g134 | 57 | 45 | 45 | WCN-774, WCN-775, WCN-776, WCN-777, WCN-779, WCN-781, WCN-782, WCN-783, WCN-784, WCN-785, WCN-786, WCN-787, WCN-789, WCN-790, WCN-791, WCN-796, WCN-797, WCN-798, WCN-800, WCN-820, WCN-825, WCN-843, WCN-845, WCN-846, WCN-848, WCN-871, WCN-893, WCN-894, WCN-903, WCN-907, WCN-917, WCN-927, WCN-933, WCN-937, WCN-940, WCN-947, WCN-950, WCN-953, WCN-957, WCN-960, WCN-963, WCN-967, WCN-970, WCN-973, WCN-977 |
| g139 | 62 | 11 | 45 | AGT-1162, AGT-1182, AGT-1183, AGT-1187, AGT-1188, AGT-1190, AGT-1198, AGT-1204, AGT-1208, AGT-1211, AGT-1218 |
| g144 | 67 | 3 | 45 | AGT-689, AGT-788, AGT-743 |
| g149 | 72 | 9 | 45 | NODE-010（题面，未改）, AIC-706（未改）, AIC-940（题面，未改）, AIC-942（未改）, AIC-974（未改）, NODE-009（未改）, NODE-055（未改）, AIC 系（未改）, 题面（未改） |
| g154 | 77 | 19 | 45 | NODE-839（未改）, NODE-843（未改）, NODE-844（题面，未改）, NODE-849（题面，未改）, NODE-850（题面，未改）, NODE-853（未改）, NODE-854（未改）, NODE-857（题面，未改）, NODE-858、NODE-874（题面，未改）, NODE-869（题面，未改）, NODE-870（题面，未改）, NODE-875（未改）, NODE-879（题面，未改）, NODE-880（未改）, NODE-882（未改）, NODE-883（未改）, NODE-885、NODE-886（题面，未改）, NODE-889（未改）, 题面（未改） |
| g159 | 82 | 8 | 45 | JS-023（题面，未改）, JS-040（未改，工具限制）, JS-048（未改，工具限制）, JS-060（未改）, JS-016（未改）, H5-411（未改）, JS-050（未改）, 本组题面（未改） |
| g164 | 87 | 13 | 45 | WEB-114、WEB-130（未改，工具限制）, WEB-017（代码块以外，未动）, WEB-023（题面，未改）, TS-197（注释，未改）, TS-195（题面，未改）, TS-196（题面，未改）, WEB-127（题面，未改）, WEB-150（代码未改）, WEB-129（题面，未改）, WEB-020（未改的部分）, WEB-144（未改）, 本组题面（未改）, 本组章节残留 |
| g169 | 92 | 7 | 45 | R19-060、076、078、079、080、084、086、098、104、105、108、109、110、111、114、120、122、124、125、128、133（EXT 21 张）, R19-104、106、110、123、363（同块多文件示意）, R19-078、129、363（工具限制）, R19-063（未改）, R19-071、074、133（口径不一致）, R19-075（未改）, 本组题面（未改） |
| g174 | 97 | 5 | 45 | BLD-027（修后转 EXT）, EXT 2 张（BLD-025、BLD-027，未改/修后）, SCN-263 缩进可疑（原卡自带）, 跨卡引用悬空 21 处（未改）, 本组题面（未改） |
| g179 | 102 | 2 | 45 | PER-212（修前后 OK*）, 本组题面（未改） |
| g184 | 107 | 1 | 45 | 本组题面（未改） |
| g189 | 112 | 2 | 45 | EXT 7 张（ARC-083/092/126/145/204/205/209；未改）, 本组题面（未改） |
| g194 | 117 | 1 | 45 | 本组题面（未改） |
| g199 | 122 | 2 | 45 | SOFT 45 张（未改）, 本组题面（未改） |
| g204 | 127 | 17 | 45 | MFW-035, MFW-062, MFW-263, MFW-268, MFW-292 / MFW-345, MFW-345, MFW-346, MFW-352, MFW-361, MFW-362, MFW-373, TST-020, TST-079, VIZ-211, VIZ-222, 全组, 跨卡引用 / 标题 |
| g209 | 132 | 12 | 45 | NODE-287, NODE-158, NODE-177, NODE-220, NODE-174, NODE-163 / NODE-192, NODE-121（未改）, NODE-207, NODE-216（逻辑未改）, NODE-193, NODE-094 / 106 / 135 / 159 / 171 / 180 / 194 / 195 / 207, 本组 23 张 |

## 4. 完成标准

- 每批：`scoped_check.js` → `fails 0`；`/tmp/tgNNN.mjs` → `ALL OK`；报告已写入且编号正确。
- 报告里不要写「全库复扫」结果（那是主会话统一提交前做的）；写「局部语法校验」与「实抽冒烟」即可。
- 全部批次完成后回复主会话：已 READY 的批次清单、每批修复/不改/滞后卡号、任何未决问题。
