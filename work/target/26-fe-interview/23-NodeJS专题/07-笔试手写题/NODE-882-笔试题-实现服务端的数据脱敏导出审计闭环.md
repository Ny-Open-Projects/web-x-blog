---
title: [NODE-882] 笔试题——实现数据导出脱敏审计闭环（导出→脱敏→审计→追踪）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-882：手写导出闭环

**需求与边界**：
- 需求：导出脱敏审计——① 导出脱敏强制（schema 驱动）；② 导出审计（操作者/范围/行数）；③ 导出文件水印；④ 泄露追溯（水印 → 操作者）。
- 边界：① 导出的行级权限；② 导出的保留期；③ 导出的配额（频率限制——NODE-641）。

**答**：
```javascript
const RETENTION_MS = 30 * 24 * 3600_000;                // 导出文件保留 30 天
const watermarks = new Map();                            // 水印 → 操作者（泄露追溯）
const wmOf = (user) => { const id = `wm-${user}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`; watermarks.set(id, { user, ts: Date.now() }); return id; };
function installExportWorker(worker) {
  worker.on('export', async (job) => {
    if (!(await exportQuota.tryTake(job.user))) return notify(job.user, { code: 'EXPORT_RATE_LIMITED' });   // 导出配额（NODE-641）
    try {
      const rows = await scopedQuery(job);               // 行级权限
      const masked = deepMask(rows, exportRules);        // 脱敏强制（出口统一）：先脱敏再落文件
      const wm = wmOf(job.user);
      const file = await streamToCsv(masked, { watermark: wm });   // 水印：从文件能反查到操作者
      await oss.put(file);                               // 传到对象存储
      const url = await oss.signatureUrl(file.name, { expires: 3600 });   // 下载直链 1 小时有效
      await schedulePurge(file.name, RETENTION_MS);      // 到保留期清理
      await auditExport({ user: job.user, query: job.query, rows: rows.length, file: file.name, watermark: wm, retention: '30d', retentionUntil: Date.now() + RETENTION_MS });   // 导出审计
      await notify(job.user, { url });
    } catch (e) {
      await auditExport({ user: job.user, query: job.query, error: String(e) });   // 失败也留痕
      await notify(job.user, { code: 'EXPORT_FAILED' });
    }
  });
}
// 泄露追溯：文件水印 → 操作者
function traceWatermark(fileWatermarkText) {
  const m = /wm-[A-Za-z0-9-]+/.exec(fileWatermarkText ?? '');   // 水印只含字母数字和连字符：别把后面的正文也吃进去
  return m && watermarks.has(m[0]) ? watermarks.get(m[0]).user : null;
}
```

**评分点**:
- 脱敏强制（schema 驱动——出口统一）。
- 水印 + 泄露追溯。
- 行级权限 + 配额。
- 审计闭环 + 保留期。
