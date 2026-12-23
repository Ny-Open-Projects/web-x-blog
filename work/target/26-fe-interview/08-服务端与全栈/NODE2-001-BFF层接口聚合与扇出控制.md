---
title: [NODE2-001] BFF 层怎么做接口聚合与扇出控制？
date: 2026-11-28
categories: [Node.js与BFF]
tags: [前端面试, 面试题, Node]
type: 面试题
---

## NODE2-001：BFF 层怎么做接口聚合与扇出控制？

**答**：
- BFF 的价值是把「前端要的一次请求」翻译成「后端的 N 次调用」，但 N 次扇出会放大故障：任一下游慢，BFF 就慢——所以聚合的核心工程问题是**扇出控制**：并发上限、超时预算、失败降级三件套。
- 超时预算要**总预算切分**而非逐接口独立超时：页面总预算 500ms，则各下游按重要性分配（核心接口 300ms、次要 150ms），并用 `Promise.allSettled` + 每个请求自己的 AbortController，超时的次要接口直接走降级默认值，不拖垮整体。
- 并发上限：下游是弱依赖时限制同时请求数（如 8），防止一个页面并发打挂下游；实现用信号量或 `p-limit`。
- 降级分层：核心数据失败返回错误（让前端展示失败态），装饰性数据（推荐、评论数）失败给默认值——不要让次要故障污染主流程。
- 缓存：BFF 是加缓存的最佳位置（对下游收敛、对前端透明），按接口做短 TTL + 请求内去重（同一页面两次取相同数据合并）。
- 可观测：聚合接口要给每个下游记录耗时与成败，否则「页面慢」无法定位到具体下游。

```javascript
import pLimit from 'p-limit';

async function aggregate(pageCtx) {
  const limit = pLimit(8);                    // 扇出并发上限
  const totalBudget = 500;                    // ms，总预算
  const call = (name, url, budget, fallback, critical = false) =>
    limit(() => fetchWithTimeout(url, budget, pageCtx))
      .then(r => ({ [name]: r }))
      .catch(e => {
        log('bff_downstream_fail', { name, error: e.message });
        if (critical) throw e;                // 核心数据不降级，失败向上抛
        return { [name]: fallback };          // 次要接口降级默认值
      });

  const [core, rec, comments] = await Promise.all([
    call('core', '/api/goods', 300, null, true),   // 核心数据不降级，失败向上抛
    call('rec', '/api/recs', 150, []),
    call('comments', '/api/comments', 100, { total: 0, list: [] }),
  ]);
  return { ...core, ...rec, ...comments };
}

function fetchWithTimeout(url, ms, ctx) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  return fetch(url, { signal: ctrl.signal, headers: ctxHeaders(ctx) })
    .then(r => r.ok ? r.json() : Promise.reject(new Error(r.status)))
    .finally(() => clearTimeout(t));
}
```

**追问**：
- 核心接口也超时怎么办？——超总预算的 60% 就告警，说明下游真的慢，不是 BFF 能解决的。
- 请求内去重怎么实现？——同一请求上下文里按 key memoize， DataLoader 模式。
