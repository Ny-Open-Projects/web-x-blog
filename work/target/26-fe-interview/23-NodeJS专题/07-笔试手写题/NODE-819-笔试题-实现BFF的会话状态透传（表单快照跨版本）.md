---
title: [NODE-819] 笔试题——实现 BFF 会话状态透传（版本切换表单不丢）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-819：手写会话透传

**需求与边界**：
- 需求：版本切换会话保护（OPS-218）——① 会话状态快照端点（客户端断开/版本对齐刷新前保存——OPS-218 表单）；② 快照恢复（新版本加载后恢复——schema 兼容转换， 迁移器）；③ 快照 TTL 与加密（敏感表单——最小存活）；④ 冲突处理（多 Tab 快照覆盖——last-write-wins + 提示）。
- 边界：① 快照 schema 版本（旧版本快照新版本恢复——字段迁移）；② 敏感字段不进快照（密码类）；③ 快照服务端存储的加密（payload 加密——加密上传）。

**答**：
```javascript
const snapKey = (req) => `snap:${req.user.id}:${req.query.tab ?? 'default'}`;   // 多 Tab 键隔离（tab 维度——冲突显式）
function registerSnapshotRoutes(app) {
  app.post('/session/snapshot', auth(), async (req, res) => {
    const { data, schemaVer } = sanitize(req.body);      // 敏感字段剔除
    const key = snapKey(req);
    const prev = await redis.get(key);                 // 同一个 Tab 谁后写谁生效（last-write-wins）
    const encrypted = await encrypt(data);               // 加密存储
    const savedAt = Date.now();
    await redis.setex(key, 600, JSON.stringify({ encrypted, schemaVer, savedAt }));   // TTL 600s（会话窗口——OPS-218 重入语义）
    res.json({ savedAt, overwrote: !!prev });           // 覆盖提示
  });
  app.get('/session/snapshot', auth(), async (req, res) => {
    const snap = await redis.get(snapKey(req));
    if (!snap) return res.json(null);
    const { encrypted, schemaVer, savedAt } = JSON.parse(snap);
    if (schemaVer > CURRENT_SNAP_VER) return res.json(null);   // 比当前版本还新的快照：迁移不了，不恢复
    const migrated = migrateSnapshot(await decrypt(encrypted), schemaVer, CURRENT_SNAP_VER);   // schema 迁移
    res.setHeader('X-Snapshot-Saved-At', new Date(savedAt).toUTCString());   // 时效标注：前端能看到快照有多旧
    res.json(migrated);
  });
}
function migrateSnapshot(data, from, to) {             // 字段迁移器
  for (let v = from; v < to; v++) data = SNAP_MIGRATIONS[v]?.(data) ?? data;
  return data;
}
```

**评分点**:
- 快照加密 + 敏感字段剔除（最小存活）。
- schema 版本迁移（迁移器——跨版本恢复）。
- TTL 600s（会话窗口——OPS-218 重入语义）。
- 多 Tab 键隔离（tab 维度——冲突显式）。
