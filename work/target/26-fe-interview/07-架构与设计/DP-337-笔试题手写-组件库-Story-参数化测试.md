---
title: [DP-337] 笔试题：手写组件库 Story 参数化测试？
date: 2026-11-19
categories: [设计模式]
tags: [前端面试, 笔试题, 21]
type: 笔试题
---

## DP-337：笔试题：手写组件库 Story 参数化测试？
**答**：实现 storyTest：1) 遍历组件 props 矩阵（type×size×disabled）生成用例；2) 每用例断言渲染类名与可访问性；3) 全组合与抽样模式（矩阵大时抽样防爆炸）；4) 失败输出组合标识。
**评分点**：
- 笛卡尔积生成正确。
- 抽样策略（均匀抽样保覆盖）。
- 断言基于契约（类名/aria）而非快照唯一。
- 失败信息含组合参数。
```tsx
function cartesian(...sets) {                              // 1) 笛卡尔积
  return sets.reduce((acc, set) => acc.flatMap(combo => set.map(v => [...combo, v])), [[]]);
}
function sampleN(cases, n = 20) {                          // 3) 均匀抽样
  const step = Math.ceil(cases.length / n);
  return cases.filter((_, i) => i % step === 0);
}
// render/axe/test/expect 为测试环境全局（testing-library + jest-axe），此处仅示意思路
function storyTest(Comp, { matrix, full = false, maxSamples = 20,
  contract = (p) => [`btn-${p.type ?? 'default'}`, `btn-${p.size ?? 'md'}`] }) {   // 类名契约参数化
  const keys = Object.keys(matrix);
  const all = cartesian(...keys.map(k => matrix[k]))
    .map(combo => Object.fromEntries(keys.map((k, i) => [k, combo[i]])));
  const cases = full ? all : sampleN(all, maxSamples);
  test.each(cases.map(c => [JSON.stringify(c), c]))('%s renders', async (_, props) => {
    const { container } = render(<Comp {...props}/>);
    const el = container.firstChild;
    for (const cls of contract(props)) expect(el.className).toContain(cls);   // 断言走契约而非硬编码
    expect(await axe(container)).toHaveNoViolations();      // 2)
  });
}
// 失败输出：{ "type":"danger","size":"sm" } renders — 明确到组合（4）
```
