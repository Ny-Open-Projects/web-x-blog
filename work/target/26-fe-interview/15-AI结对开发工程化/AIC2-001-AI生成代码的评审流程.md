---
title: [AIC2-001] AI 生成的代码进主干，评审流程该怎么设计？
date: 2026-11-28
categories: [AI结对开发工程化]
tags: [前端面试, 面试题, AIC]
type: 面试题
---

## AIC2-001：AI 生成的代码进主干，评审流程该怎么设计？

**答**：
- 核心立场：AI 代码与人类代码**同一质量门禁**，但评审重心不同——人评人看"思路对不对"，AI 代码思路往往"看起来对"，评审要重点打**边界、错误处理、测试真实性**三处。
- 流程分层：AI 生成 → 作者自审（diff 逐行过，禁止整块接受不看）→ 机器门禁（lint/类型/测试/覆盖率）→ 人工评审（聚焦风险区）→ 合并。AI 代码的 PR 描述必须标注"AI 参与"与生成范围，让评审者分配注意力。
- 风险区清单（评审优先看）：① 测试是否为"迁就实现"的假测试（断言跟着错实现走）；② 错误处理是否吞异常；③ 依赖引入是否重复/过时（AI 爱发明不存在的 API 或装多余包）；④ 性能隐雷（循环里 await、无界缓存）；⑤ 与现有抽象是否冲突（AI 不知道团队约定）。
- 机器门禁的加固：AI 代码提交时提高要求——覆盖率增量门禁、禁止跳过测试标记（`it.skip`）、依赖白名单检查。
- 度量闭环：记录 AI 代码的缺陷逃逸率、评审改动的行数占比，与人类代码对比——这个数据决定团队策略是放宽还是收紧。
- 反面模式：禁止"AI 生成 + 直接合并"，也禁止"因为快就跳过评审"——省下的时间要花在评审而非绕过。

```javascript
// CI 门禁对 AI 代码加严的检查脚本（示意）
async function gate(pr) {
  const checks = [
    lint(pr), typecheck(pr), test(pr, { forbidSkip: true }),   // AI 代码禁止 skip
    coverageDelta(pr, { min: 0.8 }),        // 覆盖率增量 ≥ 80%
    dependencyWhitelist(pr),                // 新依赖需白名单
  ];
  const results = await Promise.all(checks);
  const failed = results.filter(r => !r.ok);
  if (failed.length) {
    return { verdict: 'block', reasons: failed.map(f => f.name) };
  }
  // AI 参与 PR：额外要求「人工评审 comment ≥ 1」防橡皮图章
  if (pr.meta.aiAssisted && pr.meta.humanComments === 0) {
    return { verdict: 'block', reasons: ['ai-assisted PR requires human review comment'] };
  }
  return { verdict: 'pass' };
}
```

**追问**：
- 怎么识别假测试？——变异测试（改坏实现看测试是否红）是自动手段；人工看断言是否只测 happy path。
- 评审效率下降怎么办？——按风险分层，低风险样板代码（表单校验、类型定义）可快速通道。
