---
title: [ZSM-205] 离线场景下 mutation 怎么排队等网络恢复再发
date: 2026-11-20
categories: [状态管理新范式]
tags: [前端面试, 面试题, ZSM]
type: 面试题
---

## ZSM-205：离线场景下 mutation 怎么排队等网络恢复再发

**答**：
- `networkMode` 控制断网行为：`online`（默认，断网时暂停请求、联网后自动继续）、`always`（照发）、`offlineFirst`（先发一次，失败后暂停等待重连重试）——mutation 想排队就用 `offlineFirst`
- 配合 `createSyncStoragePersister` + `persistQueryClient`，mutation 会被写入 storage，网络恢复 + 页面重载后自动重放
- 需要挂 `resumePausedMutations`：persister 恢复后调用它，让暂停的 mutation 继续执行
- 顺序敏感的操作要给 mutation 设置相同的 `scope: { id }`，库会按 scope 串行执行与重放，避免乱序覆盖（按 v5 文档 Scoping mutations，未在真库实跑）

```javascript
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister'
import { persistQueryClient } from '@tanstack/react-query-persist-client'
import { QueryClient, onlineManager } from '@tanstack/react-query'

const queryClient = new QueryClient({
  // offlineFirst：先发一次，离线失败后进入暂停、等重连再继续
  // scope：同一个 scope.id 的 mutation 串行执行（包括恢复后的重放），避免乱序覆盖
  defaultOptions: { mutations: { networkMode: 'offlineFirst', scope: { id: 'op' } } },
})

const persister = createSyncStoragePersister({ storage: localStorage })
persistQueryClient({ queryClient, persister })   // 暂停中的 mutation 默认会被持久化，重载后恢复

onlineManager.addEventListener('online', () => {
  queryClient.resumePausedMutations()   // 恢复暂停的 mutation 队列
})
```
