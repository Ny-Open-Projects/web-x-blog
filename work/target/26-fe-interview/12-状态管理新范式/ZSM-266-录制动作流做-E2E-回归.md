---
title: [ZSM-266] 录制用户动作流重放做回归测试可行吗
date: 2026-11-20
categories: [状态管理新范式]
tags: [前端面试, 面试题, ZSM]
type: 面试题
---

## ZSM-266：录制用户动作流重放做回归测试可行吗

**答**：
- 可行但有坑：录制层录真实用户操作（点击/输入/网络响应），回放时要么真跑浏览器（Playwright）要么纯状态层重放（快但只验证逻辑不验证 UI）
- 两个失败模式：环境漂移（回放时接口返回变了/文案变了）→ 录制网络响应做 mock 锁环境；动态数据（时间/id）→ 录制时做参数化占位
- 工程建议：录制回放当「候选测试生成器」——录一次自动转成 Playwright 脚本，人工修补选择器后进回归集，而不是直接把录制当测试跑
- 断言生成：录制时同步记录关键节点状态快照，回放后对比——自动生成断言，降低写用例成本

```javascript
// 录制数据（示意）：动作流 + 关键节点的状态快照（断言从快照生成）
const recording = {
  url: '/cart',
  actions: [
    { type: 'click', selector: '.add-btn' },
    { type: 'fill', selector: '#qty', value: '2' },
    { type: 'assert', snapshot: { cartCount: 2 } },
  ],
}

// 快照字段 → 页面定位：录的时候记的是状态，断言要落到元素上
const SNAPSHOT_SELECTOR = { cartCount: '.count' }
const q = (v) => `'${String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`   // 生成字符串字面量
const step = (a) =>
  a.type === 'click' ? `await page.click(${q(a.selector)})` :
  a.type === 'fill' ? `await page.fill(${q(a.selector)}, ${q(a.value)})` :
  a.type === 'assert' ? Object.entries(a.snapshot)
    .map(([k, v]) => `await expect(page.locator(${q(SNAPSHOT_SELECTOR[k])})).toHaveText(${q(v)})`).join('; ') :
  null                                        // 未知动作：留给人工补

// 录制 → 脚本（示意）：录一次自动转成 Playwright 用例；选择器 / mock 由人工修补后再进回归集
function toPlaywrightTest(name, rec) {
  const body = rec.actions.map(step).filter(Boolean)
  return `test(${q(name)}, async ({ page }) => {\n  await page.goto(${q(rec.url)}); ${body.join('; ')}\n})`
}

// 导出结果：
// test('cart-flow', async ({ page }) => {
//   await page.goto('/cart'); await page.click('.add-btn'); await page.fill('#qty', '2'); await expect(page.locator('.count')).toHaveText('2')
// })
```
