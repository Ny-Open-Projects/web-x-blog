# 前端2 — fe26 r3 P4 存疑逐条裁决并行 Worker 2

你是「前端2」会话，负责下表中分配批次的逐条裁决与修复。**模型由本会话自行指定（推荐性价比 flash 档）**。

## 0. 开工前（只做一次）

1. 若本会话标题还不是「前端2」，先调用 `workbuddy_app_set_conversation_title(title="前端2")`。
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
| g128 | 51 | 32 | 45 | WCN-020, WCN-022, WCN-042, WCN-044, WCN-052, WCN-071, WCN-074, WCN-092, WCN-093, WCN-098, WCN-104, WCN-111, WCN-131, WCN-132, WCN-143, WCN-144, WCN-149, WCN-158, WCN-161, WCN-170, WCN-192, WCN-193, WCN-194, WCN-196, WCN-1000, WCN-080, WCN-081, WCN-082, WCN-084, WCN-091, WCN-095, WCN-097 |
| g133 | 56 | 39 | 45 | WCN-718, WCN-719, WCN-720, WCN-721, WCN-722, WCN-723, WCN-724, WCN-726, WCN-728, WCN-729, WCN-731, WCN-732, WCN-733, WCN-734, WCN-738, WCN-739, WCN-740, WCN-741, WCN-743, WCN-744, WCN-745, WCN-746, WCN-747, WCN-748, WCN-751, WCN-752, WCN-753, WCN-755, WCN-756, WCN-757, WCN-762, WCN-763, WCN-765, WCN-767, WCN-768, WCN-770, WCN-771, WCN-772, WCN-773 |
| g138 | 61 | 12 | 45 | AGT-106, AGT-1066, AGT-1072, AGT-1075, AGT-1087, AGT-1096, AGT-1098, AGT-111, AGT-1122, AGT-1125, AGT-114, AGT-1146 |
| g143 | 66 | 22 | 45 | AGT-546, AGT-539, AGT-543 / AGT-640, AGT-544, AGT-547, AGT-548, AGT-550, AGT-585, AGT-586, AGT-587, AGT-588, AGT-589, AGT-591 / AGT-597, AGT-598, AGT-636, AGT-637, AGT-639, AGT-641, AGT-642, AGT-643, AGT-644, AGT-646 |
| g148 | 71 | 15 | 45 | AIC-472, AIC-476, AIC-484, AIC-499, AIC-497, AIC-470, AIC-522 / AIC-554, AIC-558, AIC-570, AIC-572, AIC-582, AIC-586, AIC-703, AIC-560, 16 张面试题 |
| g153 | 76 | 17 | 45 | NODE-790（未改）, NODE-788（题面口径，未改）, NODE-789（未改）, NODE-791（未改）, NODE-796（未改）, NODE-797（未改）, NODE-798（题面，未改）, NODE-801（题面，未改）, NODE-801（未改）, NODE-814（题面，未改）, NODE-816（题面，未改）, NODE-822（题面，未改）, NODE-824（题面，未改）, NODE-830（题面，未改）, NODE-835（题面口径，未改）, NODE-838（未改）, 题面（未改） |
| g158 | 81 | 11 | 45 | H5-251（题面，未改）, H5-273（未改）, H5-281（未改）, H5-289（未改）, H5-351（题面，未改）, H5-362（题面，未改）, H5-364（题面，未改）, H5-341（修法取舍）, H5-338（修法取舍）, H5-365（未改）, 本组题面（未改） |
| g163 | 86 | 10 | 45 | TS-131 / TS-132 / TS-175（未改的部分，工具限制）, TS-141（题面，未改）, TS-144（题面，未改）, TS-103（题面，未改）, TS-155（题面，未改）, TS-120（未改）, TS-145（未改）, TS-134（题面，未改）, TS-129 / TS-159（未改）, 本组题面（未改） |
| g168 | 91 | 8 | 45 | MP-177、315、353（Page）、MP-188、197、325、354（App）、MP-308、329（wx），共 9 张, R19-005（未改，工具限制）, R19-045、046、050、059（未改，EXT）, MP-323（修后的口径）, R19-056（未改，示意合块）, 无 import 行的 React 演示卡（未改）, R19-028（题面口径，未改）, 本组题面（未改） |
| g173 | 96 | 3 | 45 | 跨卡引用悬空 4 处（未改）, 本组题面（未改）, SCN-237（修前后 OK*） |
| g178 | 101 | 2 | 45 | EXT 2 张（PER-103、PER-1078；未改）, 本组题面（未改） |
| g183 | 106 | 2 | 45 | ALG-078（未改）, 本组题面（未改） |
| g188 | 111 | 2 | 45 | ARC-041（未改，EXT）, 本组题面（未改） |
| g193 | 116 | 2 | 45 | EXT 3 张（AV-140 js-md5、AV-202/206 getUserMedia 离线垫片；未改）, 本组题面（未改） |
| g198 | 121 | 2 | 45 | SOFT 45 张（未改）, 本组题面（未改） |
| g203 | 126 | 12 | 45 | ZSM-141, ZSM-202, ZSM-205, ZSM-174, ZSM-179, ZSM-164, ZSM-183, ZSM-395, ZSM-387 / ZSM-357, ZSM-203 / ZSM-381, 全组, ZSM-328 |
| g208 | 131 | 9 | 45 | AIC-246, NODE-006（只改注释与示例）, AGT-684, AGT-817, AGT-802, AGT-680 / AGT-711 / AGT-712 / AGT-623, AGT-881（未改）, AGT-678（未改）, 本组 27 张 |

## 4. 完成标准

- 每批：`scoped_check.js` → `fails 0`；`/tmp/tgNNN.mjs` → `ALL OK`；报告已写入且编号正确。
- 报告里不要写「全库复扫」结果（那是主会话统一提交前做的）；写「局部语法校验」与「实抽冒烟」即可。
- 全部批次完成后回复主会话：已 READY 的批次清单、每批修复/不改/滞后卡号、任何未决问题。
