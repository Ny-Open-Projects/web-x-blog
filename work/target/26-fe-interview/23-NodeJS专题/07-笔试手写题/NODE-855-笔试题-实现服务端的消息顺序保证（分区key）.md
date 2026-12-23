---
title: [NODE-855] 笔试题——实现消息顺序保证（分区 key + 并行消费顺序窗口）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-855：手写顺序消费

**需求与边界**：
- 需求：顺序消费（NODE-651 进阶）——① 分区 key（同聚合同分区——NODE-733）；② 消费端顺序窗口（并行消费但同 key 串行——per-key 队列，SCN-733）；③ 乱序检测（seq 单调守卫）；④ 顺序 vs 吞吐权衡（key 分区数——并行度）。
- 边界：① per-key 串行的实现（异步队列 per key——SCN-733）；② key 热点（某 key 消息密集——该分区积压，NODE-689）；③ 顺序失败的恢复（失败消息阻塞后续——跳过/死信决策）。

**答**：
```javascript
const lastSeqs = new Map();                              // key → 已处理的最后一个 seq
const tails = new Map();                                 // key → 该 key 串行队列的队尾（per-key 串行——SCN-733）
function startOrderedConsumer(consumer, handler, { maxRetries = 2, onDeadLetter = async () => {} } = {}) {
  const lastSeq = (key) => lastSeqs.get(key) ?? 0;
  const enqueue = (key, task) => {                       // 同 key 串行：接在上一条后面，别的 key 不排队
    const run = (tails.get(key) ?? Promise.resolve()).then(task, task);   // 前一条失败也接着跑
    const tail = run.catch(() => {});                    // 失败不毒化队列
    tails.set(key, tail);
    tail.then(() => { if (tails.get(key) === tail) tails.delete(key); });   // 队列空了就清掉：key 基数高时不攒内存
    return run;
  };
  return consumer.run({ eachMessage: async ({ message }) => {
    const key = message.key;                             // 分区 key（NODE-733）
    const seq = +message.headers.seq;
    if (seq <= lastSeq(key)) return;                     // 乱序 / 重复：丢弃（守卫）
    await enqueue(key, async () => {
      let failure = null;
      if (seq !== lastSeq(key) + 1) failure = { key, seq, message, reason: 'GAP', missing: [lastSeq(key) + 1, seq - 1] };   // 空洞检测（NODE-640）：这条不处理、连消息一起进死信，补齐后再重放
      else for (let attempt = 0; ; attempt++) {
        try { await handler(message); break; }
        catch (e) { if (attempt >= maxRetries) { failure = { key, seq, message, reason: String(e.message ?? e) }; break; } }   // 重试到上限
      }
      if (failure) await onDeadLetter(failure);         // 显式决策：失败 / 空洞上报进死信，不阻塞这个 key 的后续（跳过）
      lastSeqs.set(key, seq);                           // 成不成都不停在它身上：停在失败消息上 = 整个 key 停摆
    });
  } });
}
```

**评分点**:
- 分区 key + per-key 串行队列（NODE-733）。
- seq 单调守卫 + 空洞检测。
- 顺序与吞吐权衡（热点 key 拆散——NODE-689）。
- 顺序失败的恢复决策（跳过/死信——显式）。
