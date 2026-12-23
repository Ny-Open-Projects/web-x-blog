---
title: [NODE-947] 笔试题——实现发布档案生成（多维留痕聚合）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-947：手写发布档案

**需求与边界**：
- 需求：发布档案（OPS-248/OPS-220）——① 多维留痕聚合（门禁/灰度/哨兵/回滚——OPS-220）；② 档案的不可变（NODE-775 append-only）；③ 档案的检索（OPS-248）；④ 档案的哈希链（NODE-775）。
- 边界：① 档案的完整性（OPS-309 要素）；② 档案的消费（复盘/审计——OPS-248）；③ 档案的保留期。

**答**：
```javascript
async function releaseArchiveBuild(release, { retention = '30d' } = {}) {
  // 多维留痕聚合（OPS-220）：五个来源可能是异步的，逐个 await 之后再算哈希（否则哈希算的是 Promise）
  const [gates, gray, sentinel, rollback, regression] = await Promise.all([
    releaseGatesLog(release.id),                      // 门禁
    decisionChain(release.id),                        // 灰度决策链
    sentinelLogs(release.id),                         // 哨兵（NODE-798）
    rollbackAudit(release.id),                        // 回滚（NODE-933）
    releaseRegressionReport(release),                 // 回归（NODE-897）
  ]);
  const archive = { release: release.id, gates, gray, sentinel, rollback, regression };
  archive.hash = chainHash(archive);                   // 档案的哈希链（NODE-775）
  await appendArchive(archive);                        // 档案不可变：append-only（OPS-248）
  return { archive, retention };                       // 档案的保留期
}
// 档案的检索（OPS-248）：复盘 / 审计从 append-only 存储里按发布取，取出来先验哈希
async function findReleaseArchive(releaseId) {
  const archive = await readArchive(releaseId);
  if (!archive) return null;
  const { hash, ...body } = archive;
  return { ...archive, intact: hash === chainHash(body) };
}
```

**评分点**:
- 多维聚合（门禁/灰度/哨兵/回滚/回归——OPS-220）。
- append-only + 哈希链（NODE-775）。
- 检索消费（OPS-248）。
- 保留期。
