---
title: [AGT-472] 笔试题——实现会话导出格式转换（JSON→Markdown/HTML+附件打包）？
date: 2026-11-20
categories: [AI与Agent]
tags: [前端面试, 笔试题, Agent]
type: 笔试题
---

## AGT-472：手写导出转换器：多格式渲染、附件收集、schema 版本标注

**需求与边界**：
- 输入：会话 JSON、目标格式；输出：可读文件。
- 边界要求：① 消息角色映射（user/assistant/tool 各有样式）；② 结构块渲染（表格/代码转 Markdown）；③ 附件（图片/文件）收集打包（引用相对路径不断链）；④ 导出含 schema 版本与生成时间。

**答**：
```javascript
function exportConversation(session, format) {
  const fmt = { markdown: md, html }[format];      // Markdown / HTML 双渲染
  if (!fmt) throw new Error(`不支持格式: ${format}`);
  const files = [];                                 // 附件收集
  const collect = (name, data) => {
    const rel = `attachments/${files.length}_${name}`;
    files.push({ rel, data });
    return rel;                                     // 相对路径引用
  };
  const body = session.messages.map(m => {
    const who = { user: '👤 用户', assistant: '🤖 助手',
      tool: '🔧 工具' }[m.role] ?? m.role;
    // 消息自带的附件（文件）一并打包
    for (const a of m.attachments ?? []) collect(a.name, a.data);
    const content = fmt(m, { collect });
    return `### ${who}（${timeOf(m)}）\n\n${content}`;
  }).join('\n\n---\n\n');
  return {
    files: [{ rel: format === 'html' ? 'conversation.html' : 'conversation.md', data:
      (format === 'html'
        ? `<h1>会话导出</h1><p>schema v${session.schemaVersion} · 生成于 ${new Date().toISOString()}</p>`
        : `# 会话导出\n\n> schema v${session.schemaVersion}` +
          ` · 生成于 ${new Date().toISOString()}`) + `\n\n${body}` },
      ...files],
  };
}
function md(m, ctx) {
  if (m.role === 'tool')
    return `**调用** ${m.tool}\n\n\`\`\`\n${truncate(m.result)}\n\`\`\``;
  // 正文里的图片：改写成指向打包后相对路径的图片引用（离线不断链）
  const inline = (text) => String(text).replace(
    /!\[([^\]]*)\]\(([^)]+)\)/g,
    (_, alt, src) => `![${alt}](${ctx.collect(fileNameOf(src), src)})`);
  // 结构块：表格转 Markdown 表格；没有结构块的消息走正文
  return m.blocks?.length
    ? m.blocks.map(b => b.type === 'table' ? renderMdTable(b.data) : inline(b.text)).join('\n')
    : inline(m.content ?? '');
}
const escHtml = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function html(m, ctx) {
  if (m.role === 'tool')
    return `<pre><code>${escHtml(truncate(m.result))}</code></pre>`;
  // 先整体转义再识别图片语法，防止正文里的 <script> 等原样进入 HTML
  const inline = (text) => escHtml(String(text)).replace(
    /!\[([^\]]*)\]\(([^)]+)\)/g,
    (_, alt, src) => `<img alt="${alt}" src="${ctx.collect(fileNameOf(src), src)}" />`);
  return m.blocks?.length
    ? m.blocks.map(b => b.type === 'table'
      ? `<pre>${escHtml(JSON.stringify(b.data))}</pre>` : `<p>${inline(b.text)}</p>`).join('\n')
    : `<p>${inline(m.content ?? '')}</p>`;
}
const timeOf = (m) => new Date(m.ts).toISOString();
const truncate = (s, max = 2000) =>
  (typeof s === 'string' ? s : JSON.stringify(s)).slice(0, max);
const fileNameOf = (src) => String(src).split('/').pop().split('?')[0];
// 表格数据：{ columns: [...], rows: [[...], ...] }
function renderMdTable({ columns, rows }) {
  const cell = (v) => String(v ?? '').replace(/\|/g, '\\|');
  return [
    `| ${columns.map(cell).join(' | ')} |`,
    `|${columns.map(() => '---').join('|')}|`,
    ...rows.map(r => `| ${r.map(cell).join(' | ')} |`),
  ].join('\n');
}
```

**评分点**:
- 角色映射与时间戳、结构块转 Markdown 表格。
- 附件收集打包+相对路径引用（离线可读不断链）。
- schema 版本与生成时间标注（可解释可追溯）。
- 未知格式显式报错（不静默降级）。
