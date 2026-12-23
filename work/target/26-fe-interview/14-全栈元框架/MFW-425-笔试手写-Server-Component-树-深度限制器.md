---
title: [MFW-425] 笔试：手写 RSC 树深度与规模限制器
date: 2026-11-20
categories: [全栈元框架]
tags: [前端面试, 笔试题, MFW]
type: 笔试题
---

## MFW-425：树规模限制器
**答**：实现 `guardRscTree(render, { maxDepth = 40, maxNodes = 5000, onBreach })`：1) 渲染期计数（React Fiber 不可直查——用 Babel 插件期静态上報 + 运行时 createElement wrap 双保险：运行时 wrap 计数实际节点、静态分析报潜在深链）；2) 超限行为分级：dev 抛错（定位组件链）/prod 降级（该子树替换为「内容过大」占位——页面不死）；3) 递归组件防炸（如无限嵌套评论树——depth 计数天然覆盖）；4) 输出违例 { route, depth, nodes, path }。

```javascript
import { AsyncLocalStorage } from 'node:async_hooks'

const als = new AsyncLocalStorage()       // 每次渲染独立 budget（并发渲染互不串）
const wrappedTypes = new WeakMap()
let installed = false
let origCreateElement = null
let activeLimit = null                  // 当前生效限额：重复 install 时更新，已缓存包装器同步读到新值

export function installNodeBudget(nextLimit) {
  activeLimit = nextLimit
  if (!origCreateElement) origCreateElement = React.createElement
  const wrapType = (type) => {            // 包装函数组件：真实执行期维护 render 深度栈
    if (typeof type !== 'function') return type
    if (wrappedTypes.has(type)) return wrappedTypes.get(type)
    const wrapped = function (props) {
      const b = als.getStore()
      if (!b) return type(props)
      b.depth++
      b.path.push(type.displayName ?? type.name ?? 'Anonymous')
      try {
        if (b.depth > activeLimit.maxDepth) return activeLimit.onBreach(b.snapshot())   // dev throw / prod 占位
        return type(props)
      } finally {
        b.depth--
        b.path.pop()
      }
    }
    wrappedTypes.set(type, wrapped)
    return wrapped
  }
  if (!installed) {
    React.createElement = function (type, ...rest) {
      const b = als.getStore()
      if (b) {
        b.n++
        if (b.n > activeLimit.maxNodes) return activeLimit.onBreach(b.snapshot())
      }
      return origCreateElement.call(React, wrapType(type), ...rest)
    }
    installed = true
  }
  return {
    run(route, render) {                  // RSC 入口：独立预算 + 深度路径
      const budget = {
        n: 0, depth: 0, route, path: [],
        snapshot() { return { route, nodes: this.n, depth: this.depth, path: [...this.path] } },
      }
      return als.run(budget, render)
    },
    uninstall() {                         // finally 恢复原始引用，防包装器泄漏
      if (installed && origCreateElement) {
        React.createElement = origCreateElement
        installed = false
        origCreateElement = null
      }
    },
  }
}
// RSC 入口用法：const guard = installNodeBudget(limit); try { guard.run(route, () => render()) } finally { guard.uninstall() }
// 递归评论树 depth 由数据层限制（查询 LIMIT + 层级字段）+ 此运行时兜底
```
**评分点**：
- 双保险（静态插件预警 + 运行时计数兜底——动态组合树静态查不全）
- 分级响应（dev throw / prod 占位——可用性优先）
- 递归组件场景点明（数据层 LIMIT + 运行时兜底双层）
- finally 恢复原始引用（包 SEP 装器不泄漏）
