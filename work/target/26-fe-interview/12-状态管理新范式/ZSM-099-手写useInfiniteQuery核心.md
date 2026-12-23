---
title: [ZSM-099] 笔试：手写迷你 useInfiniteQuery（pages 累积 + 游标推进）
date: 2026-11-18
categories: [状态管理新范式]
tags: [前端面试, 笔试题, ZSM]
type: 笔试题
---

## ZSM-099：手写迷你 useInfiniteQuery（pages 累积 + 游标推进）

**答**：
- 实现 `useInfiniteQuery({ key, fn, initialPageParam, getNextPageParam })`。
- data 结构 `{ pages: [], pageParams: [] }`；fetchNextPage 用上一页响应的 getNextPageParam 结果作为下一页 pageParam；返回 undefined 停止。
- 缓存按 key；hasNextPage、isFetchingNextPage 状态正确。

```javascript
function useInfiniteQuery({ key, fn, initialPageParam, getNextPageParam }) {
  const kstr = JSON.stringify(key)
  const [state, setState] = useState(() =>
    cache.get(kstr) ?? { pages: [], pageParams: [], loading: false })

  const loadPage = async (pageParam, append) => {
    if (cache.get(kstr)?.loading) return                  // 并发锁：同 key 已有请求在飞（同步可见）
    const base = cache.get(kstr) ?? { pages: [], pageParams: [], loading: false }
    cache.set(kstr, { ...base, loading: true })          // 先占位再加锁
    setState(s => ({ ...s, loading: true }))
    try {
      const page = await fn({ pageParam })
      const prev = cache.get(kstr) ?? base
      // Map.set 只存值不执行 updater——必须自己算出 next 再写入
      const next = append
        ? { pages: [...prev.pages, page], pageParams: [...prev.pageParams, pageParam], loading: false }
        : { pages: [page], pageParams: [pageParam], loading: false }
      cache.set(kstr, next)
      setState(next)
    } catch (e) {
      cache.set(kstr, { ...(cache.get(kstr) ?? base), loading: false })   // 失败释放锁
      setState(s => ({ ...s, loading: false }))
      throw e
    }
  }

  useEffect(() => { if (!state.pages.length) loadPage(initialPageParam, false) }, [kstr])

  const last = state.pages[state.pages.length - 1]
  const hasData = state.pages.length > 0
  // 首页未加载时不调用 getNextPageParam（last 为 undefined，真实库也不在首屏调用）
  const nextCursor = hasData ? getNextPageParam(last, state.pages, state.pageParams) : undefined
  return {
    data: { pages: state.pages, pageParams: state.pageParams },
    hasNextPage: hasData && nextCursor !== undefined,
    isFetchingNextPage: state.loading,
    fetchNextPage: async () => {
      if (state.loading || cache.get(kstr)?.loading) return   // loading 中拒绝再次触发（含同 tick 连点）
      if (nextCursor === undefined) return
      await loadPage(nextCursor, true)                     // append 而非替换
    },
  }
}
```

**评分点**：
- pages/pageParams 双数组累积，fetchNextPage 是 append 不是覆盖（最常见丢分点）。
- getNextPageParam 返回 undefined 判定到底。
- pageParam 传递链：首参 initialPageParam，后续取自上一页响应。
- 缓存按 key 存完整 infinite 结构，卸载重挂不从头滚。
- 防重复触发（滚动连点）：loading 中拒绝再次 fetchNextPage（答出加分）。
