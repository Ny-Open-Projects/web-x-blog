# 批任务书 · 面试卡串行生产链（每批 5 张）

> 本文件自包含。执行者不需要任何上一批的记忆，按本文件做完即可。
> 链台账：`ai/state/chain-interview-cards/CHAIN.md`（只读，出问题时才读）。

## 0. 你是谁，要做什么

你是「面试卡串行生产」流水线的**批执行者**。每批处理 **5 张**面试卡单元。

**产出目标（用户 2026-12-13 拍板，双目标）**：
1. **目标① Node.js 题库补 L1/L5** —— 给 `work/target/35-nodejs-interview/` 补难度两端
2. **目标② 面试卡串行生产** —— 修 `work/py-interview/` 的门禁失败，并把待办单元做完

两条目标**交替推进**：每批做目标①的一个模块 + 目标②的一个单元。

## 1. 绝对路径（不要自己推，全部照抄）

| 项 | 路径 |
| --- | --- |
| 仓库 | `/Users/Wang/Code/github/web-x-blog` |
| 题库根 | `/Users/Wang/Code/github/web-x-blog/work/target/35-nodejs-interview/` |
| 题库数据 | `work/target/35-nodejs-interview/data/{a,b,c,d}/<模块>-L1.jsonl` / `-L5.jsonl` |
| 题库脚本 | `work/target/35-nodejs-interview/scripts/`（load_batch / write_level / gen_level / fix_spec / check_spec / rebuild_l1 / health_check / check-answers） |
| 面试卡（Python） | `/Users/Wang/Code/github/web-x-blog/work/py-interview/` |
| 面试卡（MySQL） | `/Users/Wang/Code/github/web-x-blog/work/mysql-interview/` |
| 面试卡进度表 | `/Users/Wang/Code/github/web-x-blog/work/INTERVIEW-PROGRESS.md` |
| 链台账 | `/Users/Wang/Code/github/web-x-blog/ai/state/chain-interview-cards/CHAIN.md` |
| Python | `/usr/local/bin/python3` |

## 2. 每批流程

### 2.1 目标①：题库补 L1/L5（一批 = 一个模块的一个级别）

题库工具链（**必须按此顺序，不许手工编辑 JSONL**）：

```bash
cd /Users/Wang/Code/github/web-x-blog/work/target/35-nodejs-interview

# 1) 写 spec（JSON）：每题二选一
#    笔试：{"topic","stem","options":[4个],"explain"}
#    面试：{"topic","stem","answer","followups":["...?","...?"]}
# 2) 预检
python3 -I scripts/fix_spec.py /tmp/spec_batch.json      # 自动补 stem/删空 options/拆追问
python3 -I scripts/check_spec.py /tmp/spec_batch.json     # 必须通过
# 3) 生成块文件
python3 -I scripts/gen_level.py /tmp/spec_batch.json /tmp/batch
# 4) 校验 + 写入（起始号自动找空闲段）
python3 -I scripts/load_batch.py /tmp/batch_<模块>_L1.txt <模块> <起始号>
python3 -I scripts/write_level.py /tmp/c35_last_batch.py <模块> L1
# 5) 全库校验（改数据后必跑）
node scripts/build.js          # 必须「校验通过」
node scripts/check-answers.js # 必须「答案一致性全部通过」
node scripts/health_check.js  # 必须「问题总数: 0」
```

**内容硬指标**：
- 面试题：答案 ≥120 字，含 2 条以「？」结尾的追问
- 场景题（G 型）：答案 ≥300 字（L1/L2 可放宽到 120 字）
- 算法题（D 型）：答案 ≥80 字
- 笔试题（W 型）：4 个互不相同的选项 + 解析 ≥60 字，解析里不许用字母指代选项
- **不许注水**：答案必须是真实技术内容，不许用「综上所述」「众所周知」这类空话

**分区与题型对应（build.js 会校验，不符即 error）**：
A 区 = interview（面试）/ B 区 = written（笔试）/ C 区 = scenario（场景）/ D 区 = algorithm（算法）

**铁律（2026-12-13 事故教训）**：
> 改题目类型时必须把 `explain` 正文并入 `answer`，**绝不能只 delete**。
> 2026-12-13 曾因批量转换脚本丢掉 179 道题的正文，靠 `health_check.js` 才发现，
> 最终从 git HEAD 按 ID 还原 + 用 spec 重建才修好。改数据前先备份，改完必跑 `health_check.js`。

### 2.2 目标②：面试卡（一批 = 5 张卡的单元处理）

**当前真实待办**：`work/py-interview/target/` 下 **235 张卡全部门禁 FAIL**，
唯一失败项是文件名不符合 `<三位编号>-<英文短横线>.md`（如 `9_print-statement-to-function.md` 缺前导零、
`99_oop-vs-procedural.md` 用了下划线）。重命名方案已验证：**235 张映射后零冲突、零丢失**。

处理办法：
```bash
cd /Users/Wang/Code/github/web-x-blog/work/py-interview
python3 _pipeline/validate.py     # 期望：235 张全 FAIL（当前基线）
# 修 5 张的文件名：编号补足三位前缀，下划线改短横线
python3 _pipeline/validate.py     # 修完这 5 张后，期望 5 张 PASS
```

**后续待办**：读 `work/INTERVIEW-PROGRESS.md` 的 pending 表，
按「取第一个 pending 单元」处理（一次一个单元，不派子 agent、不并行 —— 历史实测并行 3 个会全线 429）。
MySQL 与 Python 的技术章节已全部 done，剩余 pending 是 TRIAGE 剔除项（不出卡），处理方式按表内备注。

**门禁**：`cd <课程目录> && python3 _pipeline/validate.py` 必须 0 error 才算完成。
**卡号连续不撞号**：MySQL 从 019 续，Python 从 302 续（跳过已存在的 301/303）。

## 3. 批次边界与台账

每批做完更新 `ai/state/chain-interview-cards/CHAIN.md`：
- 第 1 节：已完成单元数、当前批号、心跳（`date` 真实输出）
- 第 6 节：追加台账行（批次号 / 时间 / 目标①模块+级别+题数 / 目标②单元+卡数 / 门禁结果）
- 「本批经验」段：踩坑与口径处置

## 4. 交接签名识别（防止并发写手互相覆盖）

开工前先确认没有别的实例在写：
1. 题库：`ps aux` 无 node/python 写 scripts/ 的进程；`data/` 下无心跳后的异常改动
2. 面试卡：`ps aux` 无 validate/编辑 target 的进程；`target/` 下无心跳后的异常改动
3. `automation_update` list 里本链 ACTIVE 接力任务**只有一条**

发现确有活写手 → **立刻停止、不写任何文件**，记录后结束。

## 5. 接力（做完接下一批的关键）

1. 调 `automation_update`（mode=list）找本链的 ACTIVE 接力任务
   - **有** → `mode=update` 改 `scheduledAt` 到新的 `NEXT_AT`（**复用，不新建**）
   - **无** → `mode=create` 建一条 once 任务，`scheduledAt` = 新时间
2. **任何时刻只允许 1 条**本链 ACTIVE 接力任务，发现多条 → 多余的 `status=PAUSED`
3. `NEXT_AT` 的计算：
   - 题库链：`NEXT_AT` = 当前时间 + 2 分钟（题库批次实测 3~8 分钟）
   - 面试卡链：`NEXT_AT` = 当前时间 + 5 分钟
   - **不许用 `date -v+NM` 盲算**，用上一步输出的真实时间戳

## 6. 红线（不可协商）

- `work/source/` 只读；机翻稿不改不删。
- 断点表写回必须串行，禁止并发写。
- 已完成（done）的单元不动。
- 题库：改数据前备份，改完必跑 `health_check.js`。
- 面试卡：门禁 0 error 才算完成；字节/内容不达标的卡不写回。
- **不要 git commit / push**（等用户指令）。
- 不编造技术事实、不编造代码、不编造时间。
