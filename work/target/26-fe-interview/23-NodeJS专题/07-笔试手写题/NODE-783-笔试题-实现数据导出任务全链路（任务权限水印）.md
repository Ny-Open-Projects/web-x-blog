---
title: [NODE-783] 笔试题——实现导出任务全链路（任务/权限/水印/审计）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-783：手写导出全链路

**需求与边界**：
- 需求：导出全链路（NODE-714）——① 异步任务（创建/进度/完成通知）；② 行级权限过滤（导出数据按权限裁剪）；③ 水印与审计（谁导出了什么）；④ 签名直链下载（短时效）。
- 边界：① 数据量上限（行数上限——超限引导异步任务）；② 导出去重（同参数短窗口合并——NODE-714）；③ 导出文件的保留期（TTL 清理——存储治理）。

**答**：
```javascript
const inflightExports = new Map();                      // ② 短窗口同参数去重
const EXPORT_DEDUP_TTL = 60_000;
const EXPORT_RETENTION_S = 7 * 86400;                   // ③ 导出文件保留期（TTL 清理）
function registerExportRoutes(app, worker) {
  app.post('/export', auth(), quota(), async (req, res) => {
    const key = JSON.stringify([req.user.id, req.query.type, req.query]);
    const cached = inflightExports.get(key);
    if (cached && Date.now() - cached.ts < EXPORT_DEDUP_TTL)
      return res.json({ taskId: cached.taskId, deduped: true });
    const count = await countRows(req.query, req.user);  // 行数预检
    if (count > 100_000) return res.status(413).json({ code: 'TOO_LARGE' });   // 上限
    const taskId = crypto.randomUUID();
    await queue.add('export', { taskId, type: req.query.type, userId: req.user.id });   // 只传导出类型，不传任何 SQL 片段
    inflightExports.set(key, { taskId, ts: Date.now() });
    res.json({ taskId });                                // 异步任务
  });
  worker.on('export', async (job) => {
    const spec = exportSpecs[job.type];                 // 导出定义在服务端：SQL 只能来自预定义
    const rows = await db.query(`SELECT * FROM (${spec.sql}) t WHERE ${rowScope(job.userId)}`);   // 行级权限
    const file = await streamToCsv(rows, { watermark: job.userId });   // 水印
    const url = await oss.signatureUrl(file, { expires: 3600 });   // 签名直链下载（短时效）
    await oss.setRetention?.(file, EXPORT_RETENTION_S);   // ③ 导出文件保留期清理（存储治理）
    await auditExport(job.userId, job.type, rows.length); // 审计（谁导出了什么）
    await notifyDone(job.userId, { url, taskId: job.taskId });   // 签名直链通知
  });
}
```

**评分点**:
- 行数预检 + 异步任务化。
- 行级权限过滤进导出（rowScope）。
- 水印 + 审计闭环（谁导出了什么）。
- 签名直链（短时效）。
