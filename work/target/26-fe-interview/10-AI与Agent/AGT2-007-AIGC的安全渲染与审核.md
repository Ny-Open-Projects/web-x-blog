---
title: [AGT2-007] AI 生成内容（AIGC）在页面上怎么安全渲染与审核？
date: 2026-11-28
categories: [AI与Agent]
tags: [前端面试, 面试题, Agent]
type: 面试题
---

## AGT2-007：AI 生成内容（AIGC）在页面上怎么安全渲染与审核？

**答**：
- 定性：AIGC 是「不可信第三方内容」——它可能含敏感词、错误事实、恶意 HTML/链接、甚至图片隐写指令，渲染策略要与用户评论同级或更严。
- 渲染安全三件套：Markdown 渲染关闭原生 HTML 透传（或过 sanitizer 白名单）；链接强制 `rel="noopener noreferrer"` 且外链提示；AI 生成代码块只展示不自动执行（"运行示例"按钮走沙箱 iframe/web worker）。
- 内容合规：服务端审核为主（敏感词/图像模型），前端做双保险——客户端敏感词快筛（明显违规内容直接不渲染）+ 举报入口 + 一键隐藏。
- 事实性风险的产品表达：AI 答案附引用来源（引用块锚点到原文），无来源的关键结论加「未验证」标识；这比弹免责声明更有效。
- 图片/多媒体：AIGC 图片强制水印与标识（合规要求），懒加载 + 尺寸占位防抖动；SVG 要特别注意（可含 script）——用 `<img>` 而非内联。
- 持久化前再消毒：用户收藏/分享 AI 内容时，导出的是消毒后的确定版本，而不是原始流式片段。

```javascript
// 消毒渲染管线：MD → HTML → sanitize
import DOMPurify from 'dompurify';

function renderAIContent(md) {
  const html = mdToHtml(md, { allowRawHtml: false }); // 关闭 HTML 透传
  const clean = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ['p', 'pre', 'code', 'ul', 'li', 'table', 'a', 'img', 'h1', 'h2', 'h3'],
    ALLOWED_ATTR: ['href', 'src', 'alt', 'class'],
    ADD_ATTR: ['target'],
  });
  const el = document.createElement('div');
  el.innerHTML = clean;
  el.querySelectorAll('a').forEach(a => {           // 外链加固
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  });
  el.querySelectorAll('svg, script, iframe').forEach(n => n.remove());
  return el;
}
```

**追问**：
- 为什么 SVG 要特别处理？——SVG 可以内嵌 `<script>`，`<img src=x.svg>` 才是安全姿势。
- 引用来源怎么实现？——RAG 命中块带元数据（见 AGT-201 父子块），前端把引用标记渲染成可点击锚点。
