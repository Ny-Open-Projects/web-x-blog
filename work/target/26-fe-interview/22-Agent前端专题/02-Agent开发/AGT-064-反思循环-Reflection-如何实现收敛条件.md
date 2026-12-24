---
title: [AGT-064] 反思循环（Reflection）如何实现？收敛条件怎么定？
date: 2026-11-17
categories: [Agent开发]
tags: [前端面试, 面试题, 14]
type: 面试题
---

## AGT-064：反思循环（Reflection）如何实现？收敛条件怎么定？
**答**：
- 反思 = 在「生成 → 评审 → 修订」环上跑：让模型以评审者身份对照需求清单挑毛病，产出可执行的修订意见。
- 评审必须给维度清单（完整性/事实性/格式）与输出 schema（pass + issues 列表），「再检查一遍」式提示没有效果。
- 收敛条件三选一：评审通过、达到最大轮数、两轮产出差异极小（防抖动震荡）。
- 成本高（每轮 2 次调用），只用于高质量产出场景（报告、代码、对外文案）。

```typescript
import { z } from 'zod';

const RUBRIC = `评审以下产出，逐项检查：
1. 是否覆盖了任务要求的全部要点
2. 是否存在事实或计算错误
3. 是否符合要求的输出格式
输出 JSON：{"pass": boolean, "issues": ["具体问题与修改建议"]}`;

// 归一化编辑距离（0~1，越大越相似）：两轮产出差异极小时视为收敛，防抖动震荡
function similarity(a = '', b = '') {
  if (a === b) return 1;
  const m = a.length, n = b.length;
  if (!m || !n) return 0;
  const dp = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return 1 - dp[m][n] / Math.max(m, n);
}

export async function generateWithReflection(goal: string, maxRounds = 2): Promise<string> {
  let draft = await chatOnce([{ role: 'user', content: goal }]);
  for (let i = 0; i < maxRounds; i++) {
    const review = await structuredLLM(
      [{ role: 'user', content: `${RUBRIC}\n\n任务：${goal}\n\n产出：\n${draft}` }],
      z.object({ pass: z.boolean(), issues: z.array(z.string()) }),
    );
    if (review.pass) return draft;
    const next = await chatOnce([
      { role: 'user', content: goal },
      { role: 'assistant', content: draft },
      { role: 'user', content: `评审意见：\n${review.issues.map((s, j) => `${j + 1}. ${s}`).join('\n')}\n请逐条修订后输出完整新版本。` },
    ]);
    if (similarity(draft, next) >= 0.99) return next; // 两轮产出差异极小：收敛
    draft = next;
  }
  return draft; // 达到上限仍带问题：低置信，交人工复核（不伪造标记字段）
}
```
