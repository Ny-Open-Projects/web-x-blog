---
title: [1124] 笔试手写：实现 useCachedMutation
date: 2026-11-22
categories: [状态管理新范式]
tags: [前端面试, 笔试题, Mutation]
type: 笔试题
---

## 1124：笔试手写：实现 useCachedMutation

**答**：实现 createCachedMutation(queryCache, invalidator)：mutate(key, payload) 先乐观写 queryCache.set(key, mergeFn(payload))（若 key 已有缓存），然后提交 submit(payload)；成功后 invalidator(keys) 精准失效关联查询（而非全量刷新）；失败回滚缓存到快照并返回 error。返回 { mutate, undo(opId) }。

```js
function createCachedMutation(queryCache, submit, invalidator) {
  const snapshots = new Map();
  let seq = 0;
  return {
    mutate(key, payload, mergeFn, relatedKeys = []) {
      const opId = `op${++seq}`;
      const existed = queryCache.has(key);
      const prev = existed ? structuredClone(queryCache.get(key)) : null;
      snapshots.set(opId, { key, existed, prev }); // 快照按 opId 存，支持 undo
      if (existed) queryCache.set(key, mergeFn(queryCache.get(key), payload)); // 乐观写
      const task = Promise.resolve()
        .then(() => submit(payload))
        .then(
          (res) => { invalidator(relatedKeys); snapshots.delete(opId); // 精准失效关联（不全量刷新）
            return { ok: true, res, opId }; },
          (e) => {                                 // 回滚
            if (existed) queryCache.set(key, prev);
            else queryCache.delete(key);
            snapshots.delete(opId);
            return { ok: false, error: String(e), opId };
          },
        );
      task.opId = opId;                            // 调用方可立即拿 opId 做 undo
      return task;
    },
    undo(opId) {                                  // 手动撤销尚未结算的乐观写
      const snap = snapshots.get(opId);
      if (!snap) return false;
      if (snap.existed) queryCache.set(snap.key, snap.prev);
      else queryCache.delete(snap.key);
      snapshots.delete(opId);
      return true;
    },
  };
}
```

**评分点**：
- 乐观写前置 + 快照回滚（与 ZSM-098/122 同思想，聚焦缓存联动）
- invalidator 只失效 relatedKeys（失效粒度纪律）
- 回滚覆盖「原本无缓存」的分支（delete 而非 set null）
- 能讨论：与 TanStack onMutate 回调体系的对应关系
