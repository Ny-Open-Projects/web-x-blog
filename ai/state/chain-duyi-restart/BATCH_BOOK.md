# 批任务书 · 渡一前端大师课 批量改稿接力链（每批 5 篇）

> 本文件自包含。执行者不需要任何上一批的记忆，按本文件做完即可。
> 链规格全文见 `ai/state/chain-duyi-restart/CHAIN.md`（只读，出问题时才读）。

## 0. 你是谁，要做什么

你是「渡一前端大师课」博客化流水线的**批执行者**。每一批领 **5 篇**旧转录稿，
按统一的深度口径整篇重写成可独立阅读的技术长文，写回站点并回灌发布。

**候选池共 795 篇，已完成 315 篇，剩余 467 篇**。每批 5 篇，约 90 批跑完。

## 1. 绝对路径（不要自己推，全部照抄）

| 项 | 路径 |
| --- | --- |
| 仓库 | `/Users/Wang/Code/github/web-x-blog` |
| 源稿 | `/Users/Wang/Desktop/new2/渡一前端大师课/target/` |
| 成品目录 | `/Users/Wang/Code/github/web-x-blog/work/blog/source/_posts/duiyi/` |
| 账本 | `/Users/Wang/Code/github/web-x-blog/ai/memory/duyi-batch-ledger.json` |
| 批次日志 | `/Users/Wang/Code/github/web-x-blog/ai/memory/duyi-batch-log.md` |
| 本链台账 | `/Users/Wang/Code/github/web-x-blog/ai/state/chain-duyi-restart/CHAIN.md` |
| 门禁日志目录 | `/Users/Wang/Code/github/web-x-blog/ai/state/chain-duyi-restart/logs/` |
| 批次脚本 | `/Users/Wang/Code/github/web-x-blog/ai/scripts/duyi_batch_next.py` |
| 质检脚本 | `/Users/Wang/Code/github/web-x-blog/ai/scripts/duyi_qc.py`、`duyi_batch_check.py` |
| 发布脚本 | `/Users/Wang/Code/github/web-x-blog/ai/scripts/duyi_publish.py` |
| 构建脚本 | `/Users/Wang/Code/github/web-x-blog/ai/scripts/duyi_hexo_build.py` |
| 术语表 | `/Users/Wang/Code/github/web-x-blog/ai/scripts/duyi_terms.py` |
| Python | `/usr/local/bin/python3` |

## 2. 开工前必做的三件事（顺序不能换）

### 2.1 核对接力任务唯一性

调用 `automation_update`（mode=list）核对：本链**只允许存在 1 条 ACTIVE 的一次性接力任务**。
发现多条 → 把多余的 `mode=update` 成 `status=PAUSED`，只保留 `scheduledAt` 最晚的一条。
（不堆叠原则：任何时刻只留一条。）

### 2.2 交接签名识别

读 `ai/state/chain-duyi-restart/CHAIN.md` 第 3 节，按四重反向证据判断有没有「活写手」：
成品是否全 MISSING / 成品目录有无心跳后的改动 / `ps aux` 有无改稿进程 / ACTIVE 接力任务是否唯一。

- 四项吻合（成品全缺 + 零改动 + 无进程 + 唯一）→ 是上一批收口的交接签名，照常开工。
- **发现成品已存在** → 逐篇核对字节与门禁日志；与台账一致则**不重写**（红线：已完成的不跑），
  在 CHAIN.md 记一笔复核结论后，直接跳到第 6 步接下一批。
- 发现确有活写手 → **立刻停止，不写任何文件**，把情况记进 CHAIN.md 后结束。

### 2.3 状态置位

在 `ai/state/chain-duyi-restart/CHAIN.md` 第 1 节把状态改 `running`，
心跳写 `date` 的真实输出（`date "+%Y-%m-%dT%H:%M:%S"`），不许编造时间。

## 3. 领批

```bash
cd /Users/Wang/Code/github/web-x-blog && python3 ai/scripts/duyi_batch_next.py status
cd /Users/Wang/Code/github/web-x-blog && python3 ai/scripts/duyi_batch_next.py claim 5
```

`claim 5` 会写账本 `in_flight`，输出 5 篇的：slug、标题、所属模块、**源稿绝对路径**、**成品绝对路径**。

**候选为 0 时**（脚本打印「没有 pending 讲次」或 `可领取候选 0`）：
→ 跳到第 7 步收官。

**一篇一篇做**，不要 5 篇同时开。5 篇并行会触发 429 配额（2026-12-10 批 06 实测过）。

## 4. 改稿口径（硬指标，逐篇执行）

### 4.1 深度

- **成品字节 ≥ 32768 B**（`wc -c` 实测，UTF-8）。低于下限判失败，必须补写再交。
- **整篇重写**：旧转录段全删重写，不是增补、不是润色。
- **不许注水**：不重复同一句话、不堆同义排比、不写「本节我们学习了」这类空转段落。
  32KB 靠**章级信息密度**撑起来。

### 4.2 front-matter 四字段（逐字段与源稿一致）

`title` / `date` / `categories` / `tags`。`categories` 首项固定（见 `duyi_publish.py` 的 `CAT_TOP`）。
写完逐字段断言一致，不许改写。

### 4.3 代码围栏（老坑，连踩七批）

- **JSX 一律 `jsx` 围栏**，不许进 `js` 围栏。
- `js` 围栏里只放**完整函数声明**与**完整类**，不许放裸类方法片段。
- TypeScript 抽象类、接口 → `ts` 围栏。
- 算式、纯文本 → `text` 围栏（不参与语法解析）。
- 同一作用域内不同代码块不复用变量名，避免被判「同作用域重复声明」。

### 4.4 内容来源

- **技术事实以源稿为准**：接口、函数名、字段名、组件名、状态名、目录结构都从源稿抄，不许凭印象补。
- **口播腔必须改写**：「本篇我们一起来完成…」「打开 IDE 我们来去实现…」「这样子的话就没问题了」
  这类句子一律换成技术陈述句。
- 源稿略写处可补，但补的内容必须是该技术点的真实事实，不许编造。

### 4.5 术语

用 `duyi_terms.py` 的对照表校正音译词（机翻残留）。

## 5. 双门禁（任一红不写回）

```bash
cd /Users/Wang/Code/github/web-x-blog
python3 ai/scripts/duyi_qc.py <成品路径>          # 期望 18/18 PASS
python3 ai/scripts/duyi_batch_check.py <5个成品路径>  # 期望 5 篇 PASS
```

门禁日志写到 `ai/state/chain-duyi-restart/logs/gate-batch-NN.txt`。

红了就**修到绿再交**，修不完的篇目不写回，在 CHAIN.md 记录阻塞原因。

## 6. 发布回灌

```bash
cd /Users/Wang/Code/github/web-x-blog && python3 ai/scripts/duyi_publish.py --write
cd /Users/Wang/Code/github/web-x-blog && python3 ai/scripts/duyi_hexo_build.py
```

**hexo 构建有 V8 OOM 风险**（`RegExp` 阶段，见 merge 台账）：
构建失败**不阻塞改稿**，记录到 CHAIN.md 后留待下一批再试，**不许删内容绕过**。

## 7. 提交与接力（这步是「做完接下一批」的关键）

```bash
cd /Users/Wang/Code/github/web-x-blog && python3 ai/scripts/duyi_batch_next.py commit --topics "主题A|主题B|主题C|主题D|主题E"
```

`commit` 会打印**下一批的 `NEXT_AT`**（由脚本统一计算冷却结束时刻 / 在跑批次预计完成时刻，**不要自己盲算时间**）。

拿到 `NEXT_AT` 后：

1. 调 `automation_update`（mode=list）找出本链的 ACTIVE 接力任务；
   **没有则新建一条**（`mode=create`，`scheduleType=once`，`scheduledAt` = `NEXT_AT`，
   `name` = `渡一改稿接力 · <NEXT_AT>`）；**有则复用**（`mode=update` 只改 `scheduledAt` 与 `name`）。
2. **不新建第二条**。任何时刻只允许一条 ACTIVE 接力任务。

## 8. 台账更新（必做，否则下一批不知道做到哪）

1. `ai/state/chain-duyi-restart/CHAIN.md`
   - 第 1 节：已完成篇数 +5、当前批号、心跳
   - 第 6 节：追加本批台账行（批次号 / 时间 / 5 个 slug / 字节合计 / 门禁结果）
   - 踩坑与口径处置记在「本批经验」里（沿用 2026-12-10 的写法）
2. `ai/memory/duyi-batch-log.md` 追加本批记录（格式沿用该文件既有小节）

## 9. 收官条件

`claim` 报候选为 0 时：
1. **不建继任者**（不留悬挂任务）
2. CHAIN.md 状态改 `stopped`
3. 跑一次全量回归（`duyi_qc.py` 全库 + `duyi_batch_check.py` 全库）确认无回归
4. 汇报收官：总篇数、总字节、门禁结果、累计批数

## 10. 红线（不可协商）

- 源稿目录只读，只读取不改写不删除。
- 已完成（done）的篇目不动。
- 字节 < 32768 的篇目不写回。
- 双门禁任一红不写回。
- 断点表写回必须串行，禁止并发写账本。
- **不要 git commit / push**（等用户指令）。
- 不编造技术事实、不编造代码、不编造时间。
