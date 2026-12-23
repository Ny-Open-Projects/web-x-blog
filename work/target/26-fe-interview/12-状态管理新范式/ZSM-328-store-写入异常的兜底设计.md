---
title: [ZSM-328] store 写入侧抛异常会不会拖垮整个应用怎么兜底
date: 2026-11-20
categories: [状态管理新范式]
tags: [前端面试, 面试题, ZSM]
type: 面试题
---

## ZSM-328：store 写入侧抛异常会不会拖垮整个应用，怎么兜底

**答**：
- 风险面：updater/派生函数抛错（如 undefined 读属性）、订阅回调抛错（一个 listener 炸掉其余通知）、persist 写盘抛错——三者都发生在 setState 调用栈里
- 防线一：updater 边界 try-catch，失败回滚到写入前快照并上报，绝不让「半个新状态」落地（先算后换，原子提交）
- 防线二：通知循环逐个 listener 隔离 try-catch，一个订阅者出错不影响其他订阅者与主流程
- 防线三：派生函数只读不写、store 数据入口有 schema 兜底（见 ZSM-288）——从源头减少异常

```javascript
// 防线一：先算后换（原子提交）——updater 抛错时状态原样不动，绝不落「半个新状态」
function safeSetState(store, patch) {
  const snapshot = store.getState()
  let next
  try {
    next = { ...snapshot, ...(typeof patch === 'function' ? patch(snapshot) : patch) }
  } catch (e) {
    return report('store_update_error', e)          // 还没写进去：只上报，不需要回滚
  }
  try {
    store.setState(() => next)                     // 原子提交
  } catch (e) {
    report('store_apply_error', e)                 // 提交过程抛错（如订阅回调）
    try { store.setState(() => snapshot) } catch (e2) { report('store_rollback_error', e2) }   // 回滚保证一致性
  }
}

// 防线二：订阅隔离——逐个 listener try-catch；拷贝遍历防退订并发问题
function notifyAll(listeners, state) {
  for (const l of [...listeners]) {
    try { l(state) } catch (e) { report('listener_error', e) }
  }
}
```
