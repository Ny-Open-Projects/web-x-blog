---
title: [HW-191] 手写 offline-first 数据层：本地优先读写 + 服务端同步队列 + 冲突版本向量
date: 2026-11-19
categories: [手写代码]
tags: [前端面试, 笔试题, 24]
type: 笔试题
---
## HW-191：手写 offline-first 数据层：本地优先读写 + 服务端同步队列 + 冲突版本向量
**答**：offline-first 数据层（本地优先架构）：读写都走本地 IDB（离线可用零延迟），写操作进同步队列（带版本号），恢复后与服务端对账（last-write-win 或版本向量检测冲突），这一点展开说。三层：Store（IDB 封装 HW-107）、Queue（outbox）、Sync（重放 + 冲突处理）。

```javascript
class OfflineStore {
  #queue = [];                                              // 内存镜像；持久化在 'outbox' store（刷新不丢）
  async #loadQueue() {
    this.#queue = (await db.getAll('outbox')).sort((a, b) => a.at - b.at);  // 构造时恢复
  }
  async get(key) { return (await db.get('data', key))?.value; }
  async put(key, value) {
    // 同一 IDB 事务内必须连续发起 get/put，不使用 await 间隙（微任务间隙事务会 auto-commit）
    const rev = await new Promise((resolve, reject) => {
      const tx = db.transaction('data', 'readwrite');
      const s = tx.objectStore('data');
      let nextRev = 1;
      const g = s.get(key);
      g.onsuccess = () => {
        nextRev = (g.result?.rev ?? 0) + 1;
        s.put({ value, rev: nextRev, dirty: true }, key);   // 同一事务内连续发请求
      };
      tx.oncomplete = () => resolve(nextRev);
      tx.onerror = () => reject(tx.error);
    });
    const op = { key, rev, value, at: Date.now() };
    this.#queue.push(op);
    await db.put('outbox', op, op.at);                      // outbox 持久化：刷新后仍可续传
    scheduleSync(this);
    return rev;
  }
  async sync(server) {                                     // 恢复后对账
    while (this.#queue.length) {
      const op = this.#queue[0];
      const result = await server.put(op.key, op.value, { ifMatchRev: op.rev - 1 }).catch(() => null);
      if (!result) break;                                   // 断网：停住等下次
      this.#queue.shift(); await db.delete('outbox', op.at);
      if (result.conflict) {                                // 服务端 rev 更新：冲突
        await onConflict(op, result.serverValue);            // UI 提示用户选择（不静默覆盖）
        continue;
      }
      await db.put('data', { value: op.value, rev: result.rev, dirty: false }, op.key);
    }
  }
}

// 本地优先：读写零延迟、离线完整可用 —— 服务端是"同步目标"不是"数据源"
// rev 版本号：本地递增 + 服务端 ifMatchRev 条件写（乐观锁）—— 冲突可检测
// 冲突不静默：UI 提示（本地值 vs 服务端值二选一）—— offline-first 的正确姿势（PER-331 脏读防线）
// 断网停住：队列保留，下次 sync 续传（HW-108 语义）
```

**评分点**：
- 本地优先读写 + 同步队列的三层架构，本题核心。
- rev 版本号 + ifMatchRev 条件写的乐观锁冲突检测。
- 冲突 UI 提示不静默覆盖（PER-331）。
- 断网停住续传（HW-108）与 dirty 标记的清理时机。
