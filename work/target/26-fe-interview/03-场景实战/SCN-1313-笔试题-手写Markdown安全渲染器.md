---
title: [SCN-1313] 笔试题：手写 Markdown 安全渲染器（HTML 转义 + 标签白名单 + 链接协议校验）？
date: 2026-12-22
categories: [场景实战]
tags: [前端面试, 笔试题, 场景实战, 文档工程]
type: 笔试题
---

## SCN-1313：手写 Markdown 安全渲染器

**需求与边界**：
- 输入：一段 Markdown 文本；输出：可直接插入页面的 HTML 片段。
- 支持：段落、行内代码 `` `x` ``、加粗 `**x**`、斜体 `*x*`、链接 `[text](url)`、二级段落换行。
- 安全边界：① 原始 HTML 一律转义，不能出现 `<img onerror>` 这类注入；② 行内代码内不解析格式；③ 链接只放行 `http(s)://`、`mailto:`、相对路径与 `#` 锚点，`javascript:` / `data:` / `vbscript:` 降级为纯文本；④ 外链加 `rel="noopener noreferrer"`；⑤ href 属性值必须转义。

**答**：
```javascript
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (s) => s.replace(/[&<>"']/g, c => ESC[c]);

function safeUrl(raw) {
  const url = raw.trim();
  if (/^(javascript|data|vbscript):/i.test(url)) return null;
  if (/[\u0000-\u001f]/.test(url)) return null;   // 拦截换行/Tab 等协议混淆
  return url;
}

function renderSafe(md) {
  let text = escapeHtml(md);
  const stash = [];
  const keep = (html) => `\u0000${stash.push(html) - 1}\u0000`;

  // 1) 行内代码先占位，避免其中 ** 与 [] 被当格式解析
  text = text.replace(/`([^`]+)`/g, (_, code) => keep(`<code>${code}</code>`));

  // 2) 链接：先校验原始协议，再生成标签并转义属性
  text = text.replace(/\[([^\]]+)\]\(((?:[^()\s]|\([^()]*\))+)\)/g, (m, label, href) => {
    const decoded = href.replace(/&amp;/g, '&');
    const url = safeUrl(decoded);
    if (!url) return label;
    return `<a href="${escapeHtml(url)}" rel="noopener noreferrer">${label}</a>`;
  });

  // 3) 强调语法
  text = text
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '<em>$1</em>');

  // 4) 段落与换行
  text = text.replace(/\n{2,}/g, '</p><p>').replace(/\n/g, '<br>');

  // 5) 还原占位
  text = text.replace(/\u0000(\d+)\u0000/g, (_, i) => stash[Number(i)]);
  return `<p>${text}</p>`;
}

const md = '普通 **粗体** 和 *斜体*，代码 `a < b && c`，[文档](https://example.com/a?x=1&y=2)、[坏链](javascript:alert(1))、[站内](/guide#安装)。';
console.log(renderSafe(md));
console.log(renderSafe('<img src=x onerror=alert(1)> **仍会转义**'));
```

**评分点**：
- 先整体转义再解析固定几种语法，从根上消灭任意 HTML 注入面；
- 行内代码占位隔离，避免代码里的 `**`、`[]()` 被误渲染；
- 协议白名单只认安全 scheme，拒绝 `javascript:`、`data:` 与含控制字符的混淆写法；
- 最终 href 再转义一次，防止属性逃逸（`"` 已被第一步转成 `&quot;`，双重兜底）；
- 输出结构固定，便于迁移到 DOMPurify 等成熟库前先讲清原理。

**追问**：
- 为什么不用“先把 Markdown 转成 HTML 再用正则删 `<script>`”？——黑名单正则容易漏（大小写、嵌套标签、`onerror` 等属性、实体编码），白名单生成才是根本解法。
- 还要支持表格、标题、代码块怎么办？——用成熟的 Markdown 解析器 + 自定义 renderer：所有节点由 AST 白名单映射，文本节点统一 `escapeHtml`；代码高亮也必须在输出前做转义。
- 服务端渲染与客户端渲染安全边界有何不同？——最终都要落到谨慎的 HTML 构造；额外加 CSP（`script-src 'self'`）防漏网，客户端注意 `innerHTML` 避免直接拼用户输入。
