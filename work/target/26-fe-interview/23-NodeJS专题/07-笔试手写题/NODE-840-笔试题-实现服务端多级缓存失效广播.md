---
title: [NODE-840] 笔试题——实现多级缓存失效广播（pub/sub + 断点补漏）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-840：手写失效广播

**需求与边界**：
- 需求：缓存失效广播（NODE-727）——① pub/sub 广播失效（NODE-727）；② 失效消息丢失的补漏（失效版本号——断点补漏，NODE-640 seq 空洞语义）；③ 批量失效合并（OPS-320）；④ 失效与写路径联动。
- 边界：① 失效消息的 seq 单调（空洞检测——seq 补漏）；② 重连补漏（resumeFrom——NODE-628 断线补增量）；③ 广播风暴防御（OPS-320 合并）。

**答**：
```javascript
function invalidateBus({ batchWindowMs = 20 } = {}) {
  let seq = 0;
  let timer = null;                                       // 合并窗口：同一个短窗口里的失效合成一条消息（广播风暴防御——OPS-320）
  let pending = new Set(); let waiters = [];
  const flush = async () => {
    const keys = [...pending]; pending = new Set(); timer = null;
    const done = waiters; waiters = [];
    try {
      if (!keys.length) return;
      await redis.del(...keys);
      await redis.publish('cache:inv', JSON.stringify({ keys, seq: ++seq }));   // seq 只在真正发出时递增：不制造空洞
    } catch (e) { for (const w of done) w.reject(e); throw e; }
    for (const w of done) w.resolve();
  };
  return {
    invalidate(...keys) {                                 // 批量失效（OPS-320 合并）：返回的 promise 在这一批发出去之后才落地
      for (const k of keys.flat()) pending.add(k);
      if (!timer) timer = setTimeout(() => flush().catch(() => {}), batchWindowMs);
      return new Promise((resolve, reject) => waiters.push({ resolve, reject }));
    },
    subscribe(instanceL1) {
      let lastSeq = 0;                                    // 这个实例最后收到的 seq（闭包里的状态，不在 this 上——回调里的 this 不是返回对象）
      const resync = async () => { await instanceL1.clear(); };   // 全量 resync：漏掉的失效不知道是哪些键，只能整表清
      redisSub.subscribe('cache:inv');
      redisSub.on('message', (ch, raw) => {
        if (ch !== 'cache:inv') return;
        let msg; try { msg = JSON.parse(raw); } catch { return; }   // 畸形消息：丢掉，别把监听器带崩
        const { keys, seq: s } = msg;
        if (s > lastSeq + 1) resync();                    // seq 空洞：全量 resync（NODE-640 兜底）
        lastSeq = s;
        keys.forEach(k => instanceL1.delete(k));
      });
      redisSub.on('reconnect', () => resync());           // 重连补漏（NODE-628 resumeFrom 语义）：断线期间的消息全丢了
    },
  };
}
```

**评分点**:
- pub/sub 广播失效（NODE-727）。
- seq 空洞检测 + 全量 resync（消息丢失兜底——NODE-640 最终一致）。
- 重连补漏（NODE-628 resume 语义）。
- 批量失效合并（OPS-320）。
