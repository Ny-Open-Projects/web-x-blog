---
title: [AIC-470] 笔试：实现 flaky 用例隔离区管理（自动进出）。
date: 2026-11-20
categories: [AI结对开发]
tags: [前端面试, 笔试题, AIC]
type: 笔试题
---

## AIC-470：笔试：实现 flaky 用例隔离区管理（自动进出）。
**答**：状态 `tests: {id: {results: boolean[], quarantined}}`。隔离条件：最近 10 次中出现 ≥ 2 次失败；回归条件：隔离后连续 20 次通过自动解除。实现 `record(id, passed)` 与 `status(id)`。

```javascript
function makeQuarantine({ window = 10, failThreshold = 2, greenNeeded = 20 } = {}) {
  const tests = new Map();
  return {
    record(id, passed) {
      const t = tests.get(id) ?? { results: [], quarantined: false, greenStreak: 0 };
      t.results.push(!!passed);
      if (t.results.length > 20) t.results.shift();       // 最多留最近 20 次，给 status 算 failRate
      if (t.quarantined) {
        t.greenStreak = passed ? t.greenStreak + 1 : 0;   // 回归计数从隔离时点起算
        if (t.greenStreak >= greenNeeded) {               // 连续 20 次通过 → 解除，历史窗口重置
          t.quarantined = false; t.results = []; t.greenStreak = 0;
        }
      } else if (t.results.slice(-window).filter(x => !x).length >= failThreshold) {   // 最近 10 次里 ≥ 2 次失败
        t.quarantined = true; t.greenStreak = 0;
      }
      tests.set(id, t);
    },
    status(id) {
      const t = tests.get(id);
      if (!t) return { quarantined: false, failRate20: 0 };
      const win = t.results.slice(-20);
      return { quarantined: t.quarantined,
        failRate20: win.length ? +(win.filter(x => !x).length / win.length).toFixed(2) : 0 };
    },
  };
}
const q = makeQuarantine();
for (let i = 0; i < 8; i++) q.record('t', true);
q.record('t', false); q.record('t', false);
console.log(q.status('t').quarantined); // true（10 次内 2 败）
```

**评分点**：
- 隔离判定用最近 10 次窗口统计失败次数。
- 回归计数从隔离时点起算（连续通过计数器）。
- 解除后历史窗口重置（防旧数据反复触发隔离）。
- status 返回 {quarantined, failRate20}。
