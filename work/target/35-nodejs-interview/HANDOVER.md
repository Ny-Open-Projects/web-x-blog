# Node.js 大厂面试题库（课程 35）· 进度与交接文档

> 基线时间：2026-12-23 23:00（GMT+8）｜维护人：上一轮执行 agent｜**本文是接手第一份要读的文件**。
> 一句话结论：**本专题已完整收官，题库 12346 题，三门禁全绿，18 个模块配额全部达标，当前没有任何 ACTIVE 的自动化任务。接手者不需要再补题，也不要重跑历史补题链。**

---

## 0. 30 秒结论（先看这里）

| 项目 | 当前值 |
|---|---|
| 真源数据 | `work/target/35-nodejs-interview/data/`（JSONL，按 `a/b/c/d` 分区） |
| 题目总量 | **12346** 题（A 5717 / B 5247 / C 625 / D 757） |
| 模块数 | 46 个（A01–A15、B01–B11、C01–C04、D01–D16） |
| 大纲目标 | 11180 题（当前 110.4%，已超） |
| 配额补全链 | 2026-12-21 12:01 → 2026-12-23 22:40；补 1164 题 / 配额 1074，**状态 `stopped`** |
| 满额接力链 | 2026-12-19 → 2026-12-21；10054 → 11182，**状态 `stopped`** |
| 三门禁 | build ✓ 12346 题；check-answers ✓ 4839 道选择；health_check **问题总数 0** |
| 打包成品 | `app/index.html` + `app/data/bank.js`（17 MB，离线刷题页） |
| 自动化任务 | 本专题相关接力任务：**已删除 / 已 PAUSED**；全库当前 3 条任务全部 PAUSED，无 ACTIVE |
| git | **本轮及配额链全程未 commit、未 push**；`work/target/35-nodejs-interview` 下 201 个路径有未提交改动（63 M + 138 ??） |
| 下一步 | 除非用户提出新的扩题/改题需求，否则**只做核对与答复，不改数据** |

---

## 1. 路径地图（别找错目录）

| 路径（相对仓库根 `/Users/Wang/Code/github/web-x-blog`） | 作用 | 注意 |
|---|---|---|
| `work/target/35-nodejs-interview/data/` | **题库唯一真源**（约 18 MB） | 改题只改这里 |
| `work/target/35-nodejs-interview/data/a/` | A 区面试题（A01–A15，99 个 jsonl） | |
| `work/target/35-nodejs-interview/data/b/` | B 区笔试单选（B01–B11，59 个 jsonl） | |
| `work/target/35-nodejs-interview/data/c/` | C 区场景题（C01–C04，12 个 jsonl） | |
| `work/target/35-nodejs-interview/data/d/` | D 区算法题（D01–D16，48 个 jsonl） | |
| `work/target/35-nodejs-interview/data/manifest.json` | 构建生成的统计清单 | 由 `build.js` 回写 |
| `work/target/35-nodejs-interview/app/index.html` | 离线刷题页面入口 | 由 `build.js` 改写后变 dirty |
| `work/target/35-nodejs-interview/app/data/bank.js` | `build.js` 生成的打包题库（17 MB） | 不要手改 |
| `work/target/35-nodejs-interview/scripts/` | 全部工具链（见 §4） | 部分文件未纳入 git |
| `work/target/35-nodejs-interview/outline/大纲.md` | 题库设计大纲 v1.1 | **含过期目标数**，见 §9 陷阱 4 |
| `work/target/35-nodejs-interview/outline/进度.md` | 自动生成的分区/模块统计（12346） | **请勿手工编辑** |
| `work/source/35.nodejs-interview-bank/` | 迁移前保留的旧素材/旧版（仅 1003 行） | **只读，不是真源**，别拿它覆盖 data |
| `ai/state/chain-quota-fill/BATCH_BOOK.md` | 模块配额补全链任务书（每批 12 题、工具链、红线） | 链已收官，作为历史 SOP 参考 |
| `ai/state/chain-quota-fill/CHAIN.md` | 配额链台账：状态、分摊表、批 1–99 台账、**§4 历批考点清单（避重必读）** | 279 行 |
| `ai/state/chain-refill/CHAIN.md` | 满额接力链台账（更早的 95 批），**§5 考点清单** | 避重必读 |
| `.workbuddy/memory/2026-12-23.md` | 项目当日工作日志（含批 97–99 记录） | |
| `.workbuddy/memory/automations/cb44a0d7-…/memory.md` | 配额链接力任务执行历史（批 86–99 摘要） | 对应已删除的一次性接力任务 |
| `work/35.nodejs/` | **不存在**（目录重构后 35 号已还原到旧路径，勿再迁移） | 见 §9 陷阱 3 |

---

## 2. 当前规模与分布（实测真值）

### 2.1 分区汇总

| 分区 | 题型 `type` | 题数 | 说明 |
|---|---|---:|---|
| A · 面试题 | `interview` | 5717 | 有 `answer` + `followups` |
| B · 笔试题 | `written` | 5247 | 单选，`options`×4 + `answerIndex` + `explain` |
| C · 场景题 | `scenario` | 625 | 已超计划 |
| D · 算法专题 | `algorithm` | 757 | 已超计划 |
| **合计** | | **12346** | |

### 2.2 难度分布

| L1 | L2 | L3 | L4 | L5 |
|---:|---:|---:|---:|---:|
| 1716（13.9%） | 1516（12.3%） | 5307（43.0%） | 2763（22.4%） | 1044（8.5%） |

### 2.3 各模块题数与当前最大号（号段不连续，**切勿按 max+1 推新号**）

| 模块 | 名称 | 题数 | 最大号 |
|---|---|---:|---:|
| A01 | 运行时与事件循环 | 399 | 0895 |
| A02 | JavaScript 核心与异步编程 | 589 | 0929 |
| A03 | 模块化与工程化 | 322 | 0777 |
| A04 | 核心 API：fs/stream/buffer/net/进程 | 527 | 0963 |
| A05 | 网络与协议 | 415 | 0709 |
| A06 | 框架与架构模式 | 442 | 0923 |
| A07 | 数据库与中间件 | 482 | 0708 |
| A08 | 性能优化与可观测性 | 401 | 0707 |
| A09 | 稳定性与安全 | 382 | 0708 |
| A10 | 部署运维与云原生 | 355 | 0551 |
| A11 | 源码与底层原理 | 302 | 0528 |
| A12 | 高阶架构与软技能 | 238 | 0531 |
| A13 | Node.js × AI Agent 工程 | 629 | 0718 |
| A14 | 高频手写代码 | 131 | 0544 |
| A15 | Agent 高频手写代码 | 103 | 0509 |
| B01 | JS 语法与类型 | 705 | 0921 |
| B02 | 异步与事件循环输出 | 567 | 0935 |
| B03 | Node 核心 API | 583 | 0923 |
| B04 | 模块化与工程化 | 396 | 0935 |
| B05 | 网络与 HTTP | 533 | 0983 |
| B06 | 数据库与 Redis | 584 | 0959 |
| B07 | 框架使用与配置 | 440 | 0526 |
| B08 | 代码阅读与找 Bug | 575 | 0911 |
| B09 | 安全与性能常识 | 295 | 0523 |
| B10 | 算法与数据结构笔试 | 279 | 0435 |
| B11 | AI Agent 笔试题 | 290 | 0509 |
| C01 | 系统设计 | 198 | 0529 |
| C02 | 故障排查 | 201 | 0551 |
| C03 | 技术决策 | 128 | 0513 |
| C04 | Agent 系统场景题 | 98 | 0502 |
| D01 | 数组与双指针 | 55 | 0411 |
| D02 | 哈希与计数 | 47 | 0451 |
| D03 | 链表 | 56 | 0471 |
| D04 | 栈与队列 | 43 | 0430 |
| D05 | 二叉树 | 59 | 0463 |
| D06 | 堆与 TopK | 37 | 0430 |
| D07 | 二分查找 | 60 | 0463 |
| D08 | 回溯 | 57 | 0454 |
| D09 | 动态规划 | 36 | 0430 |
| D10 | 贪心 | 59 | 0454 |
| D11 | 图与拓扑 | 34 | 0430 |
| D12 | 位运算 | 47 | 0451 |
| D13 | 字符串 | 39 | 0430 |
| D14 | 设计类 | 35 | 0430 |
| D15 | 并发与异步算法 | 58 | 0463 |
| D16 | 排序与 partition | 35 | 0430 |

> 文件组织：`data/<区>/<模块>.jsonl` + 历史数字分片 `<模块>-1.jsonl`…，配额链新题固定追加到 **`<模块>-L3.jsonl`** 与 **`<模块>-L4.jsonl`**（若模块原本没有这两个分片则新建）。

---

## 3. 单题数据结构与校验口径

### 3.1 字段

每行一个 JSON。全库 12346 条均含：
`id`（如 `B01-0910`）、`type`、`module`、`topic`、`level`（L1–L5）、`difficulty`、`tags`、`freq`、`stem`、`answer`。

- **A 区 interview**：另有 `answer`（≥120 字，L4 建议 300–500 字，正文结论明确）、`followups`（≥2 条，每条必须以全角「？」结尾）。写题时禁止半角 `?` 与 `|`（反引号内代码除外）。
- **B 区 written**：另有 `subType:"single"`、`options`（4 个互不相同）、`answerIndex`（0–3）、`explain`（≥60 字，不许用字母指代选项；`freq` 只能取 `高频`/`常考`/`了解`）、`followups: []`（B 区也保留空数组字段）。
- **C 区 scenario**：`answer` 下限 120（L1/L2）或 300（L3–L5）。
- **D 区 algorithm**：`answer` ≥80 字。
- 历史遗留字段（**不要批量清理**）：`B01-0054`、`B01-0069` 带额外 `note`；`B01-0269` 带 `answer_fix_needed: true`（内容与答案经核对是自洽的，三门禁通过）。

### 3.2 校验规则（`health_check.js` 口径）

- `module` 首字母决定 `type`：A→interview、B→written、C→scenario、D→algorithm，不符即报错。
- 缺 `id/type/module/topic/level/stem`、无 `answer/explain`、答案过短、追问不足 2 条或格式错、选择题缺选项/答案越界 → 计入问题。
- 当前基线：**问题总数 0**；L1/L5 未覆盖模块：无。

### 3.3 工具链文件

| 文件 | 用途 |
|---|---|
| `scripts/build.js` | 校验全库 + 回写 manifest + 生成 `app/data/bank.js`；输出 `校验通过 ✓` |
| `scripts/check-answers.js` | 选择题 `answer` 字母与 `answerIndex` 指向选项一致性；当前检查 4839 道 |
| `scripts/health_check.js` | 全库体检（分区/字段/答案长度/追问等）；问题总数必须 0 |
| `scripts/fix_spec.py` | spec 预处理：补 `stem`、清空 options、拆分 `;;` |
| `scripts/check_spec.py` | spec 预检（topic/stem/4 互异选项/explain/answer/followups） |
| `scripts/gen_level.py` | spec → 块文件 `/tmp/qf_<模块>_<级别>.txt` |
| `scripts/load_batch.py` | 块文件 → 批次 `/tmp/c35_last_batch.py`（固定写这个路径，**每次调用会覆盖**） |
| `scripts/write_level.py` | 批次按号段路由，校验去重后追加到 `data/<区>/<模块>-<级别>.jsonl` |
| `scripts/coverage.py` / `gaps.py` / `checklist.py` | 考点覆盖核对（v2.0 考点清单与支撑题数） |
| `scripts/hand_runner.py` | 手写批次执行器（解析 `qs = [...]` 批次写到分片） |
| `scripts/next_id.py` | 打印模块下一个题号与空洞 |
| `scripts/reorg35.py` / `rebuild_l1.py` | 历史一次性整理脚本，**不要随手重跑** |

---

## 4. 三门禁与当前输出（接手先复跑确认）

在 `work/target/35-nodejs-interview/` 下执行：

```bash
node scripts/build.js          # 期望：校验通过 ✓ 输出 app/data/bank.js；总量 12346
node scripts/check-answers.js  # 期望：共 12346 行，检查 4839 道选择题，答案一致性全部通过 ✓
node scripts/health_check.js   # 期望：问题总数: 0；L1/L5 未覆盖的模块: 无
```

2026-12-23 22:40 实测输出：
- `build.js`：模块超规划保留提示若干，最后 `校验通过 ✓ 输出: app/data/bank.js`
- `check-answers.js`：`选择题检查: 共 12346 行, 检查 4839 道选择题` / `答案一致性全部通过 ✓`
- `health_check.js`：`问题总数: 0`；难度 `{"L1":1716,"L2":1516,"L3":5307,"L4":2763,"L5":1044}`

> 注意：`build.js` 会改写 `data/manifest.json` 与 `app/data/bank.js`，跑完 git 会再多 dirty 文件；这是正常行为。

---

## 5. 自动化与历史链状态（不要再起任务）

当前 `automation_update(mode=list)` 只有 3 条，全部 `PAUSED`，**无 ACTIVE**：

| 任务 | 状态 | 说明 |
|---|---|---|
| 题库满额接力 · 每小时自动循环（`499364da…`，HOURLY） | PAUSED | 满额链收官遗留，勿重启 |
| Redis 题库接力 · 21:20（`37ff6bd9…`） | PAUSED | 无关历史任务 |
| 渡一批量改稿 · 接力（`a144c6a0…`） | PAUSED | 无关历史任务 |

- 「模块配额接力」一次性接力任务（`cb44a0d7-ce90-4911-8cab-02d8acda1314` 会话下的 `99bb0150-…`）在收官后已 PAUSED，随后**按用户要求已删除**；其对应自动化记忆仍在 `.workbuddy/memory/automations/cb44a0d7-…/memory.md`。
- 用户已要求清理该专题在 WorkBuddy 空间下的批量任务会话（保留了当前会话 `f279ce0e-9c0a-4632-a559-edcf49789534`，其余 156 条软删除）。
- **除非用户明确要求开启新链，否则不要创建任何 automation、不要恢复 PAUSED 任务。**

### 5.1 两条历史补题链（都已完成）

| 链 | 时间 | 起点 → 终点 | 规模 | 状态 |
|---|---|---|---|---|
| 满额接力 `refill` | 2026-12-19 23:2x → 12-21 11:4x | 10054 → 11182 | 约 95 批 | `stopped` |
| 模块配额补全 `quota-fill` | 2026-12-21 12:01 → 2026-12-23 22:40 | 11182 → 12346 | 台账 97 行 × 12 = 1164 题（配额 1074） | `stopped` |

配额链说明：
- 分摊表 18 个未满配额模块共 1074 题；每批固定 12 题（L3×7 + L4×5），一律选「剩余补量最大」的模块。
- 实际累计补 **1164 题**（超配额 90），原因是中途固定批规模与末尾收尾超补，最终每个模块已补数 ≥ 配额。
- 台账批号 1–99 连续，但表格中 **缺批 21、22 两行**（历史并行写入漏记号，97 行 × 12 = 1164 与累计数完全自洽，**不是丢数据，不要补做**）。
- 最后一批：**批 99**（12-23 22:40），模块 **B01**，号段 **B01-0910~0921**，总量 12334 → 12346；此后按收官条件停止接力。

### 5.2 配额链 18 个模块最终账（已补 / 配额）

| 模块 | 已补/配额 | 模块 | 已补/配额 | 模块 | 已补/配额 |
|---|---|---|---|---|---|
| B02 | 156/154 | B03 | 120/111 | B08 | 108/108 |
| B06 | 96/91 | B05 | 84/82 | B07 | 84/76 |
| A01 | 36/36 | A05 | 60/60 | A06 | 48/44 |
| A04 | 60/55 | A07 | 60/53 | B09 | 60/53 |
| A08 | 36/35 | B04 | 36/33 | A03 | 36/26 |
| B01 | 36/25 | A09 | 24/17 | A02 | 24/15 |

合计：已补 1164 / 配额 1074，18/18 达标，**剩余补量 0**。

> 口径提醒：这里的「配额」只是 2026-12-21 时点相对旧基线的**增量补量**，不是模块总计划。模块总量以 §2.3 实测为准。

---

## 6. 若用户要求继续加题：标准操作流程（SOP）

> 先确认：用户是否真的提出了新需求（扩题、补某考点、改错）。没有明确要求就**停在这里**，仅报告 §0 状态。

1. **备份（改数据前必做）**
   ```bash
   cd /Users/Wang/Code/github/web-x-blog/work/target/35-nodejs-interview
   BK="/tmp/c35-backup-$(date +%Y%m%d-%H%M%S)" && mkdir -p "$BK" && cp -r data "$BK/"
   ```
   `/tmp` 备份会被系统清理，长期保存需用户另行决定。

2. **重算现状，选模块**
   - 统计各模块当前题数、最大号、空洞（别信旧文档里的剩余数，`BATCH_BOOK.md` 中的「B02 剩 142」就是过期快照）。
   - 用 node 找**连续空闲号段**，并核对目标模块所有分片已用 ID。
   - 旧链红线（沿用）：不补 C/D、不动 A14/A15、不加 L1/L5；新需求若超出该范围，需用户明确授权。

3. **避重扫描（写题前必做）**
   - 扫全库 12346 条的 `stem/answer/explain/options/tags`；候选关键词须接近 0 命中。
   - 通读 `ai/state/chain-quota-fill/CHAIN.md` §4（批 1–99 考点清单）与 `ai/state/chain-refill/CHAIN.md` §5（满额链考点清单），逐项确认**零同角度**（即使关键词不同、问法不同也算同角度）。
   - 对目标模块全量题干再做一次人工/脚本核对；命中的邻近题要记进「被占弃用」清单。
   - 事实必须实测或查权威文档：Node 项首选本机 **Node v22.23.4**；TS 项 `tsc 5.9.3`；npm `10.9.9`；框架项用对应官方文档/本地版本。禁止编造 API 与行为。

4. **写 spec（JSON）**
   - 结构：`{"B01": {"L3": [ ...7 题... ], "L4": [ ...5 题... ]}}`
   - B 区单题：`{"topic","stem","options":[4个],"explain","freq":"高频"|"常考"}`（`explain` ≥60 字，不用字母指代选项）
   - A 区单题：`{"topic","stem","answer","followups":["…？","…？"]}`（`answer` ≥120 字）
   - 固定工具链（`python3 -I` 不可省；在课程根目录执行）：
     ```bash
     python3 -I scripts/fix_spec.py   /tmp/spec_qf.json
     python3 -I scripts/check_spec.py /tmp/spec_qf.json
     python3 -I scripts/gen_level.py  /tmp/spec_qf.json /tmp/qf
     python3 -I scripts/load_batch.py /tmp/qf_B01_L3.txt B01 910
     python3 -I scripts/write_level.py /tmp/c35_last_batch.py B01 L3
     python3 -I scripts/load_batch.py /tmp/qf_B01_L4.txt B01 917
     python3 -I scripts/write_level.py /tmp/c35_last_batch.py B01 L4
     ```
     **关键坑**：两次 `load_batch.py` 都覆盖同一个 `/tmp/c35_last_batch.py`，所以必须「load L3 → write L3 → load L4 → write L4」交错执行，不能两个 load 跑完再写。
   - 块文件格式：
     - B 区：`@ W <topic> | L3 | 3 | 高频 | 专项`，`S:` 题干，`O:` **正确项 ;; 错项1 ;; 错项2 ;; 错项3**（`load_batch` 会按 `ORDER=[0,2,1,3,1,0,3,2]` 轮转正确项位置），`E:` 解析。
     - A 区：`@ I <topic> | L3 | 3 | 高频 | 标签`，`S:` 题干，`A:` 答案，`F:` 追问1 ;; 追问2。

5. **三门禁全绿才算完成**（命令见 §4）。任何报错先怀疑自己刚写的 spec/号段冲突，不要改体检标准。

6. **更新台账**
   - 新开链则新建 `ai/state/` 下目录与 `CHAIN.md`/`BATCH_BOOK.md`，不要覆写已 `stopped` 的两条历史链。
   - 同步更新本文 §2 的数字与「变更记录」，并在 `.workbuddy/memory/YYYY-MM-DD.md` 追加一条摘要。

---

## 7. 避重资产：已有考点怎么查

- 配额链 99 批考点清单：`ai/state/chain-quota-fill/CHAIN.md` **§4**（批 1 起逐条列出本批 12 个考点/被占弃用角度，批 56–99 尤其详细）。
- 满额链 95 批考点清单：`ai/state/chain-refill/CHAIN.md` **§5**。
- 配额链逐批摘要：`.workbuddy/memory/automations/cb44a0d7-…/memory.md`（含备份目录、号段、门禁数字）与 `.workbuddy/memory/2026-12-23.md`。
- 最近一批（批 99，B01）示例，说明「细化到语言边界」的粒度：
  - L3：switch case 惰性求值/贯穿/NaN 走 default；标签语句 break/continue 限制；`RegExp.prototype.compile` 改原对象与失败保留；`Math.atan2` 零符号；`charCodeAt` UTF-16 码元与越界；标签模板对非法转义宽容；默认参数作用域 TDZ。
  - L4：BigInt 负指数/除零/无符号右移；`Array.prototype.join` 循环引用与嵌套；Unicode 属性转义 `\p{...}` 与 v 标志集合运算；`substr` 负参数与小数截断；`RegExp.prototype.source` 转义与空模式。
- 高密度已挖区域（新题易撞车，尽量换角度）：B02 异步/事件循环、B05/A05 HTTP 与协议、B06/A07 数据库与中间件、B07/A06 框架、B01/B08/A02 JS 语言陷阱、A04/B03 Node 核心 API、A03/B04 工程化与包管理。
- 推荐避重命令（全库全文扫描）：
  ```bash
  node -e '
  const fs=require("fs"),path=require("path");
  const kws=process.argv.slice(1);
  for(const d of ["a","b","c","d"]) for(const f of fs.readdirSync("data/"+d)) if(f.endsWith(".jsonl")) {
    for(const l of fs.readFileSync("data/"+d+"/"+f,"utf8").split("\n")) {
      if(!l.trim()) continue; const o=JSON.parse(l);
      const t=[o.topic,o.stem,o.answer,o.explain,(o.options||[]).join(" ")].join(" ");
      for(const k of kws) if(t.includes(k)) console.log(k,"=>",o.id,o.topic);
    }
  }' "关键词1" "关键词2"
  ```

---

## 8. 最近一次变更记录（供追溯）

| 日期时间 | 事件 | 结果 |
|---|---|---|
| 2026-12-21 11:4x | 满额接力链收官 | 总量 11182 ≥ 11180，`refill` stopped，每小时任务 PAUSED |
| 2026-12-21 12:01 | 模块配额补全链启动 | 识别 A/B 区 18 模块缺 1074 题 |
| 2026-12-23 22:23 | 批 98（A03，0766~0777） | 总量 12334，剩余 1（B01） |
| 2026-12-23 22:40 | **批 99（B01，0910~0921）收官** | 总量 12346；18 模块全部达标；`quota-fill` 状态 `stopped`；接力任务 PAUSED 后删除 |
| 2026-12-23 22:5x | 清理该专题批量任务会话 | 软删除 156 条（满额接力 54 + 模块配额 102），保留当前会话；改动前 DB 备份 `/tmp/wb-session-backup-20261223-225111/` |

---

## 9. 已知陷阱与踩坑记录（务必读）

1. **并行执行导致重复批**：批 98 曾出现「定时任务触发时，另一并行进程已完成同一批」的情况。接手执行前必须重读 `CHAIN.md` 与 `data/` 实际行数；发现目标批已完成就**绝不重复写**。备份目录务必要带时间戳，避免互相覆盖。
2. **任务书里的旧快照**：`BATCH_BOOK.md` 多处以「批 1 已完成 B02 剩 142 仍是最大」举例，这是过期数据；选批必须以 `CHAIN.md` 台账**重算**为准。
3. **目录路径**：课程 35 在重构时被**还原**到 `work/source/35.nodejs-interview-bank` 与 `work/target/35-nodejs-interview`（`work/35.nodejs/` 已不存在）。脚本均按自身位置取相对根目录，勿再迁移目录、勿改脚本里的 `ROOT` 逻辑。
4. **文档目标数互相打架**：`outline/大纲.md` v1.1 写的 11180 以及 §9 的「剩余待写 2320」是设计期快照；`outline/进度.md` 表头写 A 5440 / B 5200 但章节计划列合计又不同；`manifest.json` 各模块 `planned` 合计也不是 11180。**一律以 `data/` 实测总题数 12346 与"所有模块已超计划"为准**，不要按文档里的「剩余」继续补题。
5. **`outline/进度.md` 是自动生成的**（顶部标注请勿手工编辑），改数据后如需刷新看它对应生成脚本，不要手改。
6. **`load_batch.py` 固定写 `/tmp/c35_last_batch.py`**：每调用一次覆盖一次，务必与 `write_level.py` 交错。
7. **ID 号段不连续**：历史有大量空洞与高位跳号；`max+1` 可能撞已有 ID 或落在别的模块保留段，写前必须扫连续空闲区间，且 `write_level.py` 会校验 ID 冲突。
8. **改题红线**：改字段必须保留 `answer`/`explain` 正文，**绝不能 delete**；单题字段修改用 node 按 ID 定位后只改目标字段，不要整体重写 jsonl 排序。2026-12-13 有误删事故记录。
9. **L1/L5 不再加**：设计上 L1/L5 原本低于目标但旧链约定不加；C/D 区早已超配、A14/A15 为计划外增补保留不动。新需求如需改这些，必须由用户明确说明。
10. **提交纪律**：全程**不要 git commit / push**，也不要 `git add -A`（工作区混有多条链的大量改动）。当前 `work/target/35-nodejs-interview` 有 201 个未提交路径：63 个已跟踪文件被修改（含 data 57、manifest、app 2、scripts 2、outline 1）＋138 个未跟踪（130 个新增分片、6 个 scripts、2 个 report 文件）。如需提交请让用户决定范围。
11. **`report.20261221.*.json`**：课程根目录下两个 Node 诊断报告文件（未跟踪、非业务数据），不要误当题库数据解析；也不用删除，除非用户要求。
12. **`work/source/35.nodejs-interview-bank/` 不是参考题库**：只含旧版约 1003 行，与新题库差异巨大；只读，不得复制覆盖 `data/`。
13. **历史遗留字段**：`B01-0054`/`B01-0069` 的 `note`、`B01-0269` 的 `answer_fix_needed` 均不影响门禁，勿批量改动。
14. **B 区选项轮转**：`load_batch` 自动轮转正确项位置（`ORDER=[0,2,1,3,1,0,3,2]`），因此 spec/块文件里 `O:` 行第一个永远是正确项；不要手工按字母顺序摆选项，也不要在 `explain` 中用「A/B/C/D」指代选项。
15. **不要复用旧链的自动化任务**：轮次任务已删/Paused，若用户开新链需重新创建（一次性接力规则见 `BATCH_BOOK.md` §5）；同一时刻只允许 1 条 ACTIVE。

---

## 10. 接手检查清单（10 分钟版）

- [ ] 读本文 §0–§5 + `ai/state/chain-quota-fill/CHAIN.md` 尾部（批 98/99、收官行）
- [ ] 在 `work/target/35-nodejs-interview` 跑三门禁：期望 12346 / 4839 / 0
- [ ] 核对分区总数：5717 / 5247 / 625 / 757 = 12346
- [ ] `automation_update(mode=list)`：确认无 ACTIVE；不要建新任务
- [ ] 问自己：用户这次要的是**只读汇报**还是**新改题**？
  - 只读汇报 → 直接引用 §0，不写文件、不改数据
  - 新改题 → 按 §6 SOP，先备份、先避重、后走工具链与三门禁
- [ ] 任何修改完成后：更新本文 §8 变更记录与当日 `.workbuddy/memory/YYYY-MM-DD.md`；不要 commit/push
