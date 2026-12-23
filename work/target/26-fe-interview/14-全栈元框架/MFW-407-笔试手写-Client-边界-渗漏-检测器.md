---
title: [MFW-407] 笔试：手写 'use client' 渗漏检测器
date: 2026-11-20
categories: [全栈元框架]
tags: [前端面试, 笔试题, MFW]
type: 笔试题
---

## MFW-407：边界渗漏检测
**答**：实现 `detectLeak(files)`：1) files：`{ path, isClient, imports: string[], exports: string[] }[]`；2) 规则一：无 'use client' 模块从 client 模块 import（RSC 引 client 内部 = 服务端执行客户端代码——序列化断裂）；3) 规则二：client 模块从 server-only 包 import（DB 驱动进浏览器包）；4) 规则三：client→client 传函数 props 的模块对（跨客户端边界不可序列化——父 RSC 传 fn 是合法，client 父传 client 子 fn 也断裂）；5) 输出违规对与建议（边界组件下移/类型改 DTO）。

```javascript
const SERVER_ONLY = /^(server-only|node:|fs|path|pg|mysql2?|mongodb|@prisma\/client|better-sqlite3)(\/|$)/

export function detectLeak(files, { compilerWarnings = [] } = {}) {
  const byP = new Map(files.map((f) => [f.path, f]))
  const errs = []
  for (const f of files) {
    for (const imp of f.imports) {
      const t = byP.get(imp)
      // 规则一：RSC（非 client）模块 import client 模块
      if (t && !f.isClient && t.isClient)
        errs.push({ type: 'RSC_IMPORTS_CLIENT', from: f.path, to: imp,
          fix: '把共享逻辑抽到无端模块，或给目标加 RSC 入口包装' })
      // 规则二：client 模块 import server-only（内部 serverOnly 标记或外部 server-only 包）
      if (f.isClient && ((t && t.serverOnly) || SERVER_ONLY.test(imp)))
        errs.push({ type: 'CLIENT_IMPORTS_SERVER', from: f.path, to: imp,
          fix: '通过 Route Handler/Action 暴露能力' })
    }
  }
  // 规则三：client→client 函数 props 跨边界（静态难全查，合并编译器告警回填）
  for (const w of compilerWarnings) {
    if (w?.type === 'fn-prop') {
      errs.push({ type: 'FN_PROP_CROSS_BOUNDARY', from: w.from, to: w.to, prop: w.prop,
        fix: '函数 props 改为可序列化 DTO，或把交互逻辑下沉到子 client 组件内部' })
    }
  }
  return { violations: errs,
    note: 'fn-props 由编译器告警通过 compilerWarnings 合并到本报告（静态仅能查显式字面量）' }
}
```
**评分点**：
- 三类渗漏全覆盖（RSC←client / client←server / fn-prop 跨界）
- 修复建议带方向（抽无端模块 vs 赽 Action——不是只报错）
- 诚实边界：fn-prop 静态难全查（合并编译器告警——工具互补声明）
