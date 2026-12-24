---
title: [NODE2-012] 笔试：手写带 TTL 的 LRU 缓存（单飞 + 命中统计）
date: 2026-11-28
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node]
type: 笔试题
---

## NODE2-012：手写带 TTL 的 LRU 缓存

**需求**：实现 `createCache({ max, ttl })`，要求：
1. `get(key)`：命中且未过期返回值并**提升为最近使用**；过期视为未命中并删除条目。
2. `set(key, value, ttlOverride?)`：写入/更新并置为最近使用；容量满时**先淘汰过期条目，仍满则淘汰最久未使用**。
3. `getOrLoad(key, loader)`：未命中时调用 `loader(key)`（返回 Promise）回填；**同一 key 并发调用必须单飞**（loader 只执行一次，所有调用共享同一 Promise）；loader 失败时不缓存失败结果，错误抛给每个调用方。
4. TTL 惰性判定（读时检查过期），不要求后台定时清理。
5. `stats()` 返回 `{ hits, misses, evictions, errors, size }`；`max`/`ttl` 必须合法，否则 TypeError。

**边界说明**：用 `Map` 的插入序实现 LRU（get 后 delete+set 置新）；value 可为任意对象，不支持为 `undefined` 的语义（set undefined 视为删除）。

```javascript
function createCache({ max, ttl }) {
  if (!(max > 0) || !(ttl > 0)) throw new TypeError('invalid options');
  const map = new Map();                        // key → {value, expire}
  const inflight = new Map();                   // 单飞：key → Promise
  const stats = { hits: 0, misses: 0, evictions: 0, errors: 0 };

  function evictExpired(now) {
    for (const [k, e] of map) {
      if (e.expire <= now) { map.delete(k); stats.evictions++; }
    }
  }

  function get(key) {
    const e = map.get(key);
    if (!e) { stats.misses++; return undefined; }
    if (e.expire <= Date.now()) {               // 惰性过期
      map.delete(key); stats.misses++; stats.evictions++;
      return undefined;
    }
    map.delete(key); map.set(key, e);           // LRU 置新
    stats.hits++;
    return e.value;
  }

  function set(key, value, ttlOverride) {
    if (value === undefined) { map.delete(key); return; }
    if (!map.has(key) && map.size >= max) {
      evictExpired(Date.now());                 // 先清过期
      while (map.size >= max) {                 // 仍满则淘汰最旧
        const oldest = map.keys().next().value;
        map.delete(oldest); stats.evictions++;
      }
    }
    map.set(key, { value, expire: Date.now() + (ttlOverride ?? ttl) });
  }

  function getOrLoad(key, loader) {
    const hit = get(key);
    if (hit !== undefined) return Promise.resolve(hit);
    if (inflight.has(key)) return inflight.get(key);   // 单飞
    const p = Promise.resolve()
      .then(() => loader(key))
      .then(value => { inflight.delete(key); set(key, value); return value; })
      .catch(err => {
        inflight.delete(key);                   // 失败不缓存
        stats.errors++;
        throw err;
      });
    inflight.set(key, p);
    return p;
  }

  return {
    get, set, getOrLoad,
    stats: () => ({ ...stats, size: map.size }),
  };
}
```

**评分点**：
- LRU 语义正确：get 置新（delete+set）、淘汰最久未用（Map 迭代序第一个）。
- 惰性过期判定，过期条目计入 misses/evictions。
- 容量满先淘汰过期再淘汰最旧（顺序错扣分）。
- getOrLoad 单飞：inflight Map 共享 Promise，失败不缓存且删除 in-flight 记录（否则失败后永久卡死是致命 bug）。
- 参数校验与 stats 完整。

**变体与延伸**：
- 变体 1：加 `stale-while-revalidate`——过期后先返回旧值并异步刷新。
- 变体 2：多实例下进程内缓存的一致性问题——TTL 短 + 版本号失效或上 Redis。
- 追问：为什么 loader 失败必须删除 in-flight 记录？——留在 Map 里会让该 key 后续所有请求都拿到同一个 rejected promise。
