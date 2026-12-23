---
title: [NODE-747] 笔试题——实现 Redis 大 key 扫描与渐进治理？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-747：手写大 key 治理

**需求与边界**：
- 需求：Redis 大 key 治理（SCN-NODE-689）——① SCAN 扫描（非阻塞——不用 KEYS 全量阻塞）；② 大 key 检测（type+size——MEMORY USAGE 采样）；③ 渐进删除（hscan 分批 hdel + unlink 异步）；④ 拆分建议（大 hash 拆桶——阈值报告）。
- 边界：① SCAN 的 COUNT 调优（每批大小——扫描时长控制）；② 删除排程低峰（阻塞影响窗口）；③ 写入预防（应用层单值上限——SCN-NODE-689 预防优于治理）。

**答**：
```javascript
async function scanBigKeys(redis, { thresholdMB = 1 } = {}) {
  const big = [];
  let cursor = '0';
  do {
    const [next, keys] = await redis.scan(cursor, { COUNT: 200 });   // 非阻塞扫描
    cursor = next;
    for (const k of keys) {
      const type = await redis.type(k);
      let size = 0;
      if (type === 'hash') size = await redis.hlen(k);   // 元素数
      else if (type === 'zset') size = await redis.zcard(k);   // zset 要用 ZCARD（HLEN 会 WRONGTYPE）
      const mem = await redis.memory('usage', k).catch(() => 0);   // 内存采样
      if (mem > thresholdMB * 1e6) {
        const advice = type === 'hash' && size > 5000 ? '大 hash 按字段分桶（hash tag/分片 key），单 hash 建议 ≤ 5000 字段'
          : type === 'zset' && size > 5000 ? '大 zset 按时间/业务维度拆多个 zset'
          : type === 'string' ? '大字符串压缩或拆分到多个 key'
          : '评估压缩/拆分，并限制单值大小';
        big.push({ key: k, type, mem, elems: size, advice });   // ④ 拆分建议随报告输出
      }
    }
  } while (cursor !== '0');
  return big.sort((a, b) => b.mem - a.mem);
}
// ③ 写入预防：应用层限制单值大小（预防优于治理，SCN-NODE-689）
const MAX_VALUE_BYTES = 64 * 1024;
function assertWritable(value) {
  const bytes = Buffer.byteLength(typeof value === 'string' ? value : JSON.stringify(value));
  if (bytes > MAX_VALUE_BYTES) throw new Error(`单值 ${bytes}B 超过上限 ${MAX_VALUE_BYTES}B，拒绝写入`);
}
async function gradualDelete(redis, key) {             // 渐进删除（SCN-NODE-689）
  let cursor = 0;
  do {
    const [next, items] = await redis.hscan(key, cursor, { COUNT: 100 });
    if (items.length) await redis.hdel(key, items.filter((_, i) => i % 2 === 0));
    cursor = next;
    await sleep(50);                                   // 限速（不阻塞主线程）
  } while (cursor !== '0');
  await redis.unlink(key);                             // 异步删壳（SCN-NODE-689）
}
```

**评分点**:
- SCAN 非阻塞（不用 KEYS——主线程保护）。
- 渐进删除（hscan 分批 + sleep 限速 + unlink 异步——SCN-NODE-689）。
- 大 key 报告排序（治理优先级）。
- 写入预防意识（应用层单值上限——治理优于修复）。
