---
title: [ZSM-189] 笔试：手写 useOptimisticList（列表乐观增删 + 服务端对账去重）
date: 2026-11-19
categories: [状态管理新范式]
tags: [前端面试, 笔试题, ZSM]
type: 笔试题
---

## ZSM-189：手写 useOptimisticList（列表乐观增删 + 服务端对账去重）
**答**：实现 `useOptimisticList(serverItems, { idKey = 'id' })`：1) serverItems 变化时与本地乐观条目合并对账——乐观条目被服务端确认（id 命中）后替换为服务端版本，未命中的（被他人删除的）移除；2) `add(item)` 乐观追加（临时 id = tmp_ 前缀），提交成功后带临时 id 去对账；3) `remove(id)` 乐观移除，失败恢复；4) 返回 { items, add, remove }。核心考点：临时 id 与服务端 id 的映射对账、合并顺序稳定（乐观条目保持用户操作位置）。

```javascript
export function useOptimisticList(serverItems = [], { idKey = 'id' } = {}) {
  // pending：乐观追加的条目。saved 为 null = 提交中；有值 = 服务端已创建、等列表对账后移除
  const [pending, setPending] = useState([])   // 乐观条目（可能已提交）
  const [removedIds, setRemovedIds] = useState(() => new Set())   // 乐观移除的服务端条目

  // 对账：已确认的条目一旦出现在 serverItems 里就退出 pending，之后以服务端为准（被他人删除会自动消失）
  useEffect(() => {
    const serverIds = new Set(serverItems.map(i => i[idKey]))
    setPending(p => p.some(e => e.saved && serverIds.has(e.saved[idKey]))
      ? p.filter(e => !(e.saved && serverIds.has(e.saved[idKey]))) : p)
    setRemovedIds(r => {                        // 服务端列表里已经没有的，不必再挡
      const next = new Set([...r].filter(id => serverIds.has(id)))
      return next.size === r.size ? r : next
    })
  }, [serverItems, idKey])

  const add = useCallback(async (draft) => {
    const tmpId = `tmp_${crypto.randomUUID()}`
    setPending(p => [...p, { tmpId, saved: null, view: { ...draft, [idKey]: tmpId } }])   // 乐观插入
    try {
      const saved = await api.create(draft)    // 服务端真实 id
      setPending(p => p.map(e => e.tmpId === tmpId ? { ...e, saved } : e))   // 保留占位，等服务端列表对账替换
      return saved
    } catch (e) {
      setPending(p => p.filter(e => e.tmpId !== tmpId))   // 失败移除乐观占位
      throw e
    }
  }, [idKey])

  const items = useMemo(() => {
    const serverIds = new Set(serverItems.map(i => i[idKey]))
    // 提交中的 + 已创建但列表还没对账到的；乐观条目排在服务端列表尾部，保持用户操作位置
    const extra = pending.filter(e => !e.saved || !serverIds.has(e.saved[idKey]))
    return [
      ...serverItems.filter(i => !removedIds.has(i[idKey])),   // 乐观移除的先摘掉
      ...extra.map(e => e.saved ?? e.view),
    ]
  }, [serverItems, pending, removedIds, idKey])

  const remove = useCallback(async (id) => {
    // 乐观移除本地：占位条目 / 已创建未对账的条目一并摘掉
    setPending(p => p.some(e => e.tmpId === id || e.view[idKey] === id || e.saved?.[idKey] === id)
      ? p.filter(e => e.tmpId !== id && e.view[idKey] !== id && e.saved?.[idKey] !== id) : p)
    if (String(id).startsWith('tmp_')) return   // tmp 条目不再发请求
    setRemovedIds(r => new Set(r).add(id))      // 服务端条目：立即从合并结果里消失
    try {
      await api.remove(id)                      // 服务端真实删除
    } catch (e) {
      setRemovedIds(r => { const next = new Set(r); next.delete(id); return next })   // 失败恢复
      throw e
    }
  }, [idKey])

  return { items, add, remove }
}

// 评分点：
// 1. 临时 id（tmp_ 前缀）与服务端 id 的映射与对账
// 2. 服务端刷新后：确认条目被替换、被删条目自动消失（对账核心）
// 3. add 失败移除乐观占位；remove 对 tmp 条目不再发请求
// 4. 合并顺序稳定，用户感知不到跳位
// 5. useMemo 派生，serverItems 与 pending 双依赖
```
