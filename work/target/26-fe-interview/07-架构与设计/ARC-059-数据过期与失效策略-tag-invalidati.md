---
title: [ARC-059] 数据过期与失效策略（tag invalidation）如何设计？
date: 2026-11-17
categories: [前端架构]
tags: [前端面试, 面试题, 17]
type: 面试题
---

## ARC-059：数据过期与失效策略（tag invalidation）如何设计？
**答**：
- 两种失效模型：TTL 过期（简单，适合列表/配置类）与 tag invalidation（写操作精确失效相关查询，适合关联密集的中后台）。
- tag 设计按实体粒度（`['order', id]`、`['orders', 'list', filters]`），写操作的 mutation 声明失效哪些 tag，代替到处手写 refetch。
- 面试要点：失效粒度太粗导致过多请求，太细导致漏失效；一般按"实体 + 列表"两层 tag。

```typescript
// 补桩：QueryClient/useQuery/api
const QueryClient = class {
  constructor() { this.defaults = {}; }
  setMutationDefaults(key, opts) { this.defaults[key] = opts; }
  invalidateQueries(o) { (this.invalidated ??= []).push(o.queryKey); }
};
const api = { post: async () => {}, patch: async () => {} };
const useQuery = (opts) => opts;
const orderId = 'o1', fetchOrder = async () => {}, fetchOrders = async () => {}, filter = {};
const qc = new QueryClient();
useQuery({ queryKey: ['order', orderId], queryFn: () => fetchOrder(orderId) });
useQuery({ queryKey: ['orders', 'list', filter], queryFn: () => fetchOrders(filter) });
qc.setMutationDefaults(['createOrder'], {
  mutationFn: (dto) => api.post('/orders', dto),
  onSuccess: () => {
    qc.invalidateQueries({ queryKey: ['orders'] });
    qc.invalidateQueries({ queryKey: ['dashboard'] });
  },
});
qc.setMutationDefaults(['updateOrder'], {
  mutationFn: ({ id, patch }) => api.patch(`/orders/${id}`, patch),
  onSuccess: (_r, { id }) => { qc.invalidateQueries({ queryKey: ['order', id] }); },
});
```

---

