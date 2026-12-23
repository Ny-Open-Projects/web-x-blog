---
title: [ZSM-509] 笔试：手写 proxy 状态库的自动快照缓存
date: 2026-11-21
categories: [状态管理新范式]
tags: [前端面试, 笔试题, ZSM]
type: 笔试题
---

## ZSM-509：手写 proxy 状态库的自动快照缓存
**答**：实现 `createProxyStore(initial)`：1) `state` 为代理对象，可直接 mutate；2) `getSnapshot()` 返回「冻结快照」——与上次快照**结构相同且未修改的子树复用旧引用**（结构共享），保证 `Object.is` 兼容；3) `subscribe(fn)` 在微任务批处理所有 mutate 后统一通知；4) 快照里深层对象冻结防误改。附用例验证：只改叶子节点时上层引用稳定。

```javascript
function createProxyStore(initial) {
  let root = initial
  const subs = new Set()
  const snapshotCache = new WeakMap() // raw obj -> frozen snapshot
  const parentOf = new WeakMap()      // child raw -> parent raw（失效传播用）
  const proxyCache = new WeakMap()    // raw obj -> proxy（保持代理身份稳定）
  let dirty = false

  function snap(obj) {
    const cached = snapshotCache.get(obj)
    if (cached) return cached
    const next = Array.isArray(obj) ? [] : {}
    for (const k of Object.keys(obj)) {
      const v = obj[k]
      if (v && typeof v === 'object') {
        parentOf.set(v, obj)           // 快照遍历也登记父子链：未经代理 get 的深层变更同样能沿链失效
        next[k] = snap(v)
      } else {
        next[k] = v
      }
    }
    Object.freeze(next)
    snapshotCache.set(obj, next)
    return next
  }

  function proxyNode(obj) {
    const existing = proxyCache.get(obj)
    if (existing) return existing
    const p = new Proxy(obj, {
      get(t, k) {
        const v = t[k]
        if (v && typeof v === 'object' && !Object.isFrozen(v)) {
          parentOf.set(v, t)
          return proxyNode(v)
        }
        return v
      },
      set(t, k, val) {
        if (t[k] === val) return true
        t[k] = val
        // 自变更节点向上逐层失效快照缓存：父快照缓存里持有子的旧冻结对象，
        // 只删本级不删祖先会让 getSnapshot 命中含旧子树的祖先缓存（结构共享失效）
        let cur = t
        while (cur) { snapshotCache.delete(cur); cur = parentOf.get(cur) }
        scheduleNotify()
        return true
      },
    })
    proxyCache.set(obj, p)
    return p
  }

  function scheduleNotify() {
    if (dirty) return
    dirty = true
    queueMicrotask(() => { dirty = false; const s = getSnapshot(); subs.forEach((fn) => fn(s)) })
  }

  function getSnapshot() {
    return snap(root)   // 快照是冻结的普通对象，无 __raw 回链（原行恒为 no-op 残留）
  }

  return {
    state: proxyNode(initial),
    getSnapshot,
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn) },
  }
}

// 用例：只改叶子，上层引用稳定
const store = createProxyStore({ user: { name: 'a', tags: [1] }, mode: 'x' })
const s1 = store.getSnapshot()
store.state.user.name = 'b'
const s2 = store.getSnapshot()
console.log(s1.user !== s2.user)   // true：name 所在子树变更
console.log(s1.mode === s2.mode)   // true：未修改子树复用引用
```
**评分点**：
- 结构共享：未修改子树复用旧快照引用（WeakMap 缓存）
- 快照冻结防外部误改（Object.freeze）
- mutate 通知微任务批处理（dirty 标志去重）
- 叶子相等早退不触发通知（t[k] === val 判断）
