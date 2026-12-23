---
title: [MFW-366] searchParams 状态机（非法组合防御性归一）
date: 2026-11-20
categories: [全栈元框架]
tags: [前端面试, 笔试题, MFW]
type: 笔试题
---

## MFW-366：searchParams 状态机

**答**：
- 问题：URL 可任意构造（RBL-358 信任边界）——组合非法（tab=chart&export=csv&deep=500 互相矛盾）直接进查询 = DoS 与语义混乱
- 状态机归一：合法状态集显式枚举（模式互斥表：view ∈ {list,chart}；export 仅 list 态合法）→ 解析函数「先判模式再取参」——非法组合归一到最近合法态（不是 500 是纠正）
- 纠错 UX：被丢弃的参数给一次性提示（「已忽略导出参数：图表视图不支持」——透明而非静默吞）；归一后的 URL replaceState 回写（书签分享得到合法形态）
- 测试：组合模糊测试（随机参数对 → 断言输出 ∈ 合法集——状态机正确性的自动验证）

```javascript
const MODES = new Set(['list', 'chart'])
const ILLEGAL_BY_MODE = { chart: ['export', 'page'] }      // 模式互斥表：chart 态下 export / page 非法

function normalizeFilters(search) {
  const s = parse(search)                                        // URLSearchParams → 普通对象
  const mode = MODES.has(s.view) ? s.view : 'list'                // 先判模式：非法值归一到最近合法态（不是 500 是纠正）
  const cleaned = { ...s, view: mode }
  const dropped = []
  for (const k of ILLEGAL_BY_MODE[mode] ?? []) {                  // 再按模式裁掉互斥参数
    if (k in cleaned) { dropped.push(k); delete cleaned[k] }
  }
  if ('page' in cleaned) cleaned.page = clampPage(cleaned.page)  // 页码归一
  if (dropped.length) toastOnce(`已忽略：${dropped.join('、')}（${mode} 视图不支持）`)   // 透明而非静默吞
  history.replaceState(null, '', `?${new URLSearchParams(cleaned)}`)   // 书签合法化
  return typed(cleaned)                                          // schema 出口
}

function parse(search) { return Object.fromEntries(new URLSearchParams(search)) }
function clampPage(p) { return Math.max(1, Math.min(1000, Number(p) || 1)) }
// 属性测试：randomPairs → out ∈ LEGAL_SET
```
