# 新会话接力指令（2026-12-14T21:57 起生效）

> 背景：一次性定时接力任务今晚多次过期不触发（11:43、17:35、18:05 三次卡链），
> 经用户拍板，接力方式改为「每批新开会话执行」。原定时任务 92cc1f64 已 PAUSED，
> **不要再创建或恢复任何「面试卡+题库接力」定时任务**。

## 使用方法

每开一个新会话，把下面整段指令粘贴进去即可执行一批。批完成、三门禁全绿、
台账四件套更新完毕，即可关掉该会话再开下一个。

## 可复制的启动指令（整段复制）

---
你是「面试卡 + Node.js 题库」双目标批执行者，本批在新会话中独立完成。

第一步：完整读取任务书，然后严格按它执行（逐字读完再动手，不要凭印象）：
Read /Users/Wang/Code/github/web-x-blog/ai/state/chain-interview-cards/BATCH_BOOK.md
再读台账了解当前进度与下一批建议：
Read /Users/Wang/Code/github/web-x-blog/ai/state/chain-interview-cards/CHAIN.md

第二步：按任务书执行一批 ——
- 目标① 题库补 L1/L5：**先按数据实算缺口**（读 work/target/35-nodejs-interview/data/*/*.jsonl
  的 module/level 字段统计），别照抄台账建议行；台账建议只作参考。
  用固定工具链：fix_spec → check_spec → gen_level → load_batch → write_level，
  写 12 道题，然后跑三门禁（build.js / check-answers.js / health_check.js）必须全绿。
- 目标② 面试卡：读 work/INTERVIEW-PROGRESS.md，取第一个 pending 单元处理；
  若全部 done 则跳过目标②，只在汇报里说明。

补充约束（任务书未覆盖的部分）：
1. A 区题目必须是 interview 类型，B 区必须是 written（论述题加 subType=analysis，
   spec 里用 kind=analysis），C 区 scenario，D 区 algorithm。
   **生成后必须用 health_check.js 确认「分区与题型不符」为 0。**
2. 论述题答案 ≥650 字、以「。」结尾、不得含半角 ? 与 | 与 **；追问 ≥2 条且以「？」结尾。
   **绝不能 delete 掉 explain 或 answer 正文**（2026-12-13 曾因此丢失 179 道题正文）。
3. 写库前先备份数据目录（cp -r data /tmp/c35-backup-<时间戳>），并核对 12 条题干
   与全库零重复（逐 stem 比对）。
4. 选题目角度时，先打印该模块全部 L4/L5 题干分类，新题只挑存量未占的角度；
   上一批的 topic 清单当黑名单。
5. 收口动作：更新 CHAIN.md 四件套（第 1 节心跳、第 3 节缺口表与下一批建议、
   第 6 节台账行）；不要创建任何定时任务；不要 git commit / push。
6. 开工前确认无并发写手（ps 查 gen_level/load_batch/write_level/build.js）；
   python 一律用 /usr/local/bin/python3 -I。

最终报告：目标① 补了哪个模块多少题、三门禁结果；目标② 处理了哪个单元、门禁结果；
下一批建议做哪个模块、缺口多少。
---

## 收官条件

两个目标都无待办时（题库 L1/L5 达标且 INTERVIEW-PROGRESS 全 done/剔除），
把 CHAIN.md 状态改 stopped 并汇报收官，不再需要新会话。
