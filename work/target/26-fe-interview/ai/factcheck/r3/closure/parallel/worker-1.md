# 前端1 — fe26 r3 P4 存疑逐条裁决并行 Worker 1

你是「前端1」会话，负责下表中分配批次的逐条裁决与修复。**模型由本会话自行指定（推荐性价比 flash 档）**。

## 0. 开工前（只做一次）

1. 若本会话标题还不是「前端1」，先调用 `workbuddy_app_set_conversation_title(title="前端1")`。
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
| g127 | 50 | 22 | 45 | TST-935, TST-940, TST-941, TST-943, TST-944, TST-953, TST-955, TST-957, TST-960, TST-962, TST-964, TST-969, TST-970, TST-978, TST-981, TST-987, TST-990, TST-991, TST-993, TST-999, WCN-006, WCN-017 |
| g132 | 55 | 45 | 45 | WCN-664, WCN-665, WCN-670, WCN-671, WCN-672, WCN-673, WCN-674, WCN-675, WCN-677, WCN-678, WCN-679, WCN-680, WCN-681, WCN-682, WCN-683, WCN-684, WCN-685, WCN-686, WCN-687, WCN-688, WCN-689, WCN-690, WCN-691, WCN-692, WCN-693, WCN-694, WCN-695, WCN-696, WCN-697, WCN-699, WCN-700, WCN-701, WCN-702, WCN-705, WCN-706, WCN-707, WCN-709, WCN-710, WCN-711, WCN-712, WCN-713, WCN-714, WCN-715, WCN-716, WCN-717 |
| g137 | 60 | 11 | 45 | AGT-064, AGT-079 / AGT-082, AGT-084, AGT-090, AGT-094, AGT-097, AGT-101, AGT-1020, AGT-1036 / AGT-1046, AGT-1033, AGT-104 |
| g142 | 65 | 11 | 45 | AGT-454, AGT-445, AGT-450, AGT-462, AGT-472, AGT-478, AGT-491, AGT-486, AGT-488, AGT-487, AGT-492 / 473 / 490 |
| g147 | 70 | 7 | 45 | AIC-418 / AIC-423, AIC-411 / AIC-451, AIC-413, AIC-426, AIC-461, AIC-462, AIC-409 |
| g152 | 75 | 14 | 45 | NODE-740（题面，未改）, NODE-747（题面，未改）, NODE-751（题面，未改）, NODE-752（未改）, NODE-744（题面，未改）, NODE-753（题面，未改）, NODE-761（题面，未改）, NODE-774（未改）, NODE-775（题面，未改）, NODE-778（题面，未改）, NODE-783（题面，未改）, NODE-780（未改）, NODE-787（未改）, 题面（未改） |
| g157 | 80 | 12 | 45 | CSS-192（题面，未改）, CSS-238（修法取舍）, CSS-283（题面，未改）, H5-145（未改）, H5-202（未改）, H5-215（题面，未改）, H5-217（未改）, H5-218（修法取舍）, H5-222（题面，未改）, H5-230（工具限制）, H5-238（工具限制，未改）, 本组题面（未改） |
| g162 | 85 | 11 | 45 | JS-368 / JS-372 / TS-053（未改，工具限制）, JS-366（未改）, JS-361（未改）, JS-371（未改）, JS-379（未改）, TS-025（修法取舍）, TS-040（修法取舍）, TS-092（未改）, TS-047（未改）, TS-056（未改）, 本组题面（未改） |
| g167 | 90 | 8 | 45 | MP-103、104、105、106、107、109、110、130、131、151、154、155、157、159、160、161、162、163、164、165、166、168（Page）、MP-108、158（Component）、MP-122（App）、MP-112、141、171（wx），共 28 张, MP-120、150（修后 EXT）, MP-127、136、137、148、175（未改，EXT）, MP-124（未改）, MP-157（修后仍属演示）, MP-163（修后部分）, MP-165（修后口径）, 本组题面（未改） |
| g172 | 95 | 3 | 45 | EXT 6 张（SCN-032、042、052、076、082、099；未改）, SCN-057（修前后均 OK*）, 本组题面（未改） |
| g177 | 100 | 3 | 45 | PERM 1 张（PER-090；未改）, EXT 7 张（未改）, 本组题面（未改） |
| g182 | 105 | 2 | 45 | ALG-056（未改）, 本组题面（未改） |
| g187 | 110 | 2 | 45 | ALG-494（未改）, 本组题面（未改） |
| g192 | 115 | 2 | 45 | EXT 1 张（DP-234；未改）, 本组题面（未改） |
| g197 | 120 | 2 | 45 | SOFT 22 张（未改）, 本组题面（未改） |
| g202 | 125 | 3 | 45 | EXT 4 张（ZSM-101/104/107/122；未改）, 无代码块 34 张（未改）, 本组题面（未改） |
| g207 | 130 | 11 | 45 | AGT-068 / AGT-095 / AGT-109 / AGT-112, AGT-244, AGT-102, AGT-217, AGT-222, AGT-238 / AGT-277, AGT-262, AGT-265（未改）, AGT-078, AGT-286, 本组 35 张 |
| g212 | 135 | 2 | 5 | NODE-198, NODE-294 |

## 4. 完成标准

- 每批：`scoped_check.js` → `fails 0`；`/tmp/tgNNN.mjs` → `ALL OK`；报告已写入且编号正确。
- 报告里不要写「全库复扫」结果（那是主会话统一提交前做的）；写「局部语法校验」与「实抽冒烟」即可。
- 全部批次完成后回复主会话：已 READY 的批次清单、每批修复/不改/滞后卡号、任何未决问题。
