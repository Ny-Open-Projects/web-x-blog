---
title: [TST-052] 笔试：手写「顺序依赖检测」runner（随机顺序多次执行）
date: 2026-11-17
categories: [自动化测试]
tags: [前端面试, 笔试题, TST]
type: 笔试题
---

## TST-052：笔试：手写「顺序依赖检测」runner（随机顺序多次执行）
**答**：
- 需求：同一个用例列表以不同随机顺序跑 N 轮，任何一轮出现「单独跑通过、混序失败」的组合也就是说判定存在顺序依赖，输出最小失败组合辅助定位。
- 核心：Fisher-Yates 洗牌；每轮记录通过集合；对比首轮基线，diff 出「基线过、本轮挂」的用例即为顺序受害者；再逐个单独跑验证（结果按「顺序依赖 orderDependent / 本身脆弱 fragile」两类分开返回，避免把本身脆弱混进顺序依赖）。
- 边界：随机种子固定（可复现）；N 轮取 5~10；共享状态污染常常是全局单例/mock 未 reset，报告里要给出嫌疑提示。

```javascript
function shuffle(arr, rng = Math.random) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

async function detectOrderDependence(cases, rounds = 5) {
  const runList = async (list) => {
    const passed = new Set();
    for (const c of list) {
      try { await c.fn(); passed.add(c.name); } catch { /* 记失败 */ }
    }
    return passed;
  };

  const baseline = await runList(cases);                       // 第 1 轮做基线
  const suspects = new Map();                                  // name -> { round, order }（首次失败轮与执行顺序，供最小复现）
  let seed = 42; const rng = () => (seed = (seed * 9301 + 49297) % 233280) / 233280; // 固定种子可复现

  for (let r = 0; r < rounds; r++) {
    const order = shuffle(cases, rng);
    const result = await runList(order);
    for (const name of baseline) {
      if (!result.has(name) && !suspects.has(name))
        suspects.set(name, { round: r, order: order.map((x) => x.name) });   // 混序后挂掉的用例
    }
  }

  // 单独复跑嫌疑用例：区分「本身脆弱」与「真正的顺序依赖」（两类分开返回）
  const orderDependent = [], fragile = [];
  for (const [name, info] of suspects) {
    const c = cases.find((x) => x.name === name);
    try {
      await c.fn();
      orderDependent.push({ name, ...info });                  // 单独过、混序挂 → 顺序依赖
    } catch {
      fragile.push({ name, ...info });                         // 单独也挂 → 本身脆弱，与顺序无关
    }
  }
  if (orderDependent.length) {
    console.log('顺序依赖嫌疑：' + orderDependent
      .map((x) => `${x.name}（单独通过，第 ${x.round + 1} 轮混序失败，顺序: ${x.order.join(' → ')}）`).join('; '));
  } else {
    console.log('未检出顺序依赖');
  }
  if (fragile.length) console.log('本身脆弱（单独跑也挂，非顺序依赖）：' + fragile.map((x) => x.name).join(', '));
  return { orderDependent, fragile };
}

// 用法：detectOrderDependence([{ name: 'a', fn }, ...], 5)
```
**评分点**：
- 基线 + 多轮洗牌 diff 的检测思路（不是简单 shuffle 一次）。
- 固定随机种子保证可复现。
- 「单独复跑确认」区分顺序依赖与本身脆弱。
- 对应 Vitest sequence.shuffle / Jest --randomize 的原生做法。
