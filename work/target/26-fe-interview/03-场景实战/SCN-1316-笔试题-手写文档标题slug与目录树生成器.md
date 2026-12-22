---
title: [SCN-1316] 笔试题：手写文档标题 slug 与目录树生成器（层级跳级 / 重复标题 / 行内语法清理）？
date: 2026-12-22
categories: [场景实战]
tags: [前端面试, 笔试题, 场景实战, 文档工程]
type: 笔试题
---

## SCN-1316：手写文档目录（TOC）生成器

**需求与边界**：
- 输入：Markdown 文本；输出：`{ tree, flat }`，`flat` 为按出现顺序的 `[{ level, title, id }]`，`tree` 为按标题层级嵌套的树。
- 边界：① 跳过代码围栏里的 `#`；② 标题里的行内格式（`**`、`` ` ``、链接）从显示标题中去掉，但链接保留文字；③ 重复标题按出现顺序生成 `id`、`id-1`；④ 层级跳级（h2 直接到 h4）自动挂到最近的更浅节点下，不能丢节点；⑤ 支持 1~6 级标题。

**答**：
```javascript
function slugBase(text) {
  return text
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`~]/g, '')
    .trim().toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

const FENCE = String.fromCharCode(96, 96, 96);

function buildToc(md) {
  const root = { level: 0, title: 'ROOT', id: '', children: [] };
  const stack = [root];
  const used = new Map();
  const flat = [];
  let inFence = false;

  for (const line of md.split('\n')) {
    if (line.trimStart().startsWith(FENCE)) { inFence = !inFence; continue; }
    if (inFence) continue;
    const m = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (!m) continue;

    const level = m[1].length;
    const title = m[2]
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/[*_`~]/g, '')
      .trim();
    const base = slugBase(m[2]);
    const n = used.get(base) ?? 0;
    used.set(base, n + 1);
    const id = n === 0 ? base : `${base}-${n}`;

    const node = { level, title, id, children: [] };
    while (stack.length > 1 && stack[stack.length - 1].level >= level) stack.pop();
    stack[stack.length - 1].children.push(node);
    stack.push(node);
    flat.push({ level, title, id });
  }
  return { tree: root.children, flat };
}

const md = [
  '# 文档站指南',
  '',
  '## 快速开始',
  '### 安装 **依赖**',
  '#### 环境要求',
  '## 快速开始',
  '',
  FENCE + 'bash',
  '# 这不是标题',
  'npm i docs-site',
  FENCE,
  '',
  '### 使用 [CLI](./cli.md) 生成',
].join('\n');

const toc = buildToc(md);
console.log(JSON.stringify(toc.flat, null, 2));
console.log(JSON.stringify(toc.tree, null, 2));
```

**评分点**：
- 围栏状态机排除代码块里的 `#`；
- 标题文本清理与 slug 计算分离：显示标题去格式保留文字，id 只留字母数字；
- 重复 slug 用计数器递增（`快速开始`、`快速开始-1`），与死链检查器规则一致；
- 用栈维护标题层级：`while` 回退到最近的更浅层再挂载，跳级（h2→h4）也能挂到 h2 下；
- `flat` 与 `tree` 同步产出，方便侧边栏和“本页目录”两种展示复用。

**追问**：
- 如果文档以 h2 开头（没有 h1）树会长什么样？——`root.level=0`，h2 直接挂到根下，不会多出空父节点；如果希望补虚拟 h1，可在外层包一个文档标题节点。
- 与渲染器锚点不一致怎么办？——slug 逻辑抽成共享模块供渲染器与 TOC 共用，或直接复用 `rehype-slug` 的结果；本题手写是为了说明规则。
- 需要固定侧边栏顺序而不是按文档顺序怎么办？——TOC 只负责生成锚点结构，导航顺序由 frontmatter 的 `order` 或独立导航配置决定。
