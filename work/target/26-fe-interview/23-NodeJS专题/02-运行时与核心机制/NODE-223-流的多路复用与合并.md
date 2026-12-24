---
title: [NODE-223] 流的多路复用与合并？
date: 2026-11-19
categories: [Node.js与BFF]
tags: [前端面试, 面试题, 20]
type: 面试题
---

## NODE-223：流的多路复用与合并？
**答**：
- 合并：多源顺序合并（concat）vs 交错合并（merge）——stream-chain 自实现或 async generator 组合（Readable.from(mergeIterators(...))）。
- 多路分用：一个流按规则分发到多个下游（tee/duplex）——Transform 双 push 或 Web Streams 的 tee()。
- 背压注意：merge 多源时"慢源拖累快源"（交错输出）；下游慢时所有源都要能背压暂停。
- 实战：多实例日志合并采集（NODE-34x MQ 主题分流类似）、多源备份聚合。

```javascript
import { Readable } from 'node:stream';
// 顺序合并
async function* concat(...sources) { for (const s of sources) yield* s; }
// 交错合并（轮询制，保留各源背压）
async function* merge(...sources) {
  const iters = sources.map(s => s[Symbol.asyncIterator]());
  let pending = iters.map((it, i) => ({ i, p: it.next() }));   // 各源在途的 next()
  while (pending.length) {
    const { i, r, e } = await Promise.any(pending.map(({ i, p }) =>
      p.then((r) => ({ i, r }), (e) => ({ i, e }))));          // 哪个源先出数据就先处理哪个
    if (e) throw e;                                             // 任一源出错：向上抛，不吞
    if (r.done) { pending = pending.filter((x) => x.i !== i); continue; }   // 读完的源移出竞争
    yield r.value;
    pending.find((x) => x.i === i).p = iters[i].next();
  }
}
function pipeMerged(streamA, streamB, target) {
  Readable.from(merge(streamA, streamB)).pipe(target);   // 交错消费 A/B
}
```
