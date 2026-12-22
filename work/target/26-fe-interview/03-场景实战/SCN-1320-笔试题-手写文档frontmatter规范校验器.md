---
title: [SCN-1320] 笔试题：手写文档 frontmatter 规范校验器（必填字段 / 枚举 / slug / 日期合法性）？
date: 2026-12-22
categories: [场景实战]
tags: [前端面试, 笔试题, 场景实战, 文档工程]
type: 笔试题
---

## SCN-1320：手写文档 frontmatter 规范校验器

**需求与边界**：
- 输入：完整 Markdown 文本（以 `---` 包裹的简单 YAML frontmatter + 正文）。
- 规则：① 必填 `title`、`slug`、`owner`、`updatedAt`、`type`；② `type` 枚举 `guide / api / reference / tutorial / ops`；③ `slug` 为小写 kebab-case（`a-z0-9` 与 `-`）；④ `updatedAt` 必须是真实存在的 `YYYY-MM-DD`（拒绝 `2026-02-31`）；⑤ `tags` 若存在则必须是非空数组；⑥ 正文不能为空。
- 输出：`{ path, ok, errors: [{ code, field?, value? }] }`，一次收集所有问题。
- 边界：解析器只支持本题用到的简单 YAML 子集（`key: value`、行内数组 `[a, b]`、引号可选），解析失败或缺少 frontmatter 返回 `NO_FRONTMATTER`。

**答**：
```javascript
function parseFrontmatter(md) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(md);
  if (!m) return { data: null, body: md };
  const data = {};
  for (const rawLine of m[1].split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const idx = line.indexOf(':');
    if (idx < 0) return { data: null, body: md, parseError: `无法解析: ${line}` };
    const key = line.slice(0, idx).trim();
    let val = line.slice(idx + 1).trim();
    if (/^\[.*\]$/.test(val)) {
      val = val.slice(1, -1).split(',').map(s => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
    } else {
      val = val.replace(/^["']|["']$/g, '');
    }
    data[key] = val;
  }
  return { data, body: md.slice(m[0].length) };
}

function isValidDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

const REQUIRED = ['title', 'slug', 'owner', 'updatedAt', 'type'];
const TYPES = new Set(['guide', 'api', 'reference', 'tutorial', 'ops']);

function validateDoc(markdown, { path = 'doc.md' } = {}) {
  const fm = parseFrontmatter(markdown);
  if (!fm.data) return { path, ok: false, errors: [{ code: 'NO_FRONTMATTER', detail: fm.parseError }] };
  const d = fm.data;
  const errors = [];

  for (const field of REQUIRED) {
    if (!d[field] || (typeof d[field] === 'string' && !d[field].trim())) {
      errors.push({ code: 'MISSING_FIELD', field });
    }
  }
  if (d.slug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(d.slug)) {
    errors.push({ code: 'BAD_SLUG', field: 'slug', value: d.slug });
  }
  if (d.type && !TYPES.has(d.type)) {
    errors.push({ code: 'BAD_TYPE', field: 'type', value: d.type });
  }
  if (d.updatedAt && !isValidDate(d.updatedAt)) {
    errors.push({ code: 'BAD_DATE', field: 'updatedAt', value: d.updatedAt });
  }
  if ('tags' in d && (!Array.isArray(d.tags) || d.tags.length === 0)) {
    errors.push({ code: 'EMPTY_TAGS', field: 'tags' });
  }
  if (!fm.body.trim()) errors.push({ code: 'EMPTY_BODY' });

  return { path, ok: errors.length === 0, errors };
}

const good = '---\ntitle: 增量构建指南\nslug: incremental-build\nowner: docs-team\nupdatedAt: 2026-12-20\ntype: guide\ntags: [docs, build]\n---\n\n正文内容。';
const bad = '---\ntitle: ""\nslug: Docs Guide\nowner:\nupdatedAt: 2026-02-31\ntype: blog\ntags: []\n---\n\n';
console.log(JSON.stringify(validateDoc(good, { path: 'docs/build.md' })));
console.log(JSON.stringify(validateDoc(bad, { path: 'docs/bad.md' }), null, 2));
console.log(JSON.stringify(validateDoc('没有 frontmatter 的文档')));
```

**评分点**：
- 手写 frontmatter 解析需限制在简单子集，规范说明“不支持嵌套 YAML”，真实项目用 `gray-matter`/`js-yaml`；
- 日期校验不能只测正则：用 `Date.UTC` 构造后回读年月日，拦截 `2026-02-31` 自动进位；
- slug 用锚定正则整串匹配，避免只校验部分字符；
- 校验结果统一收集并给出 `code/field/value`，便于 CLI 格式化与 CI 注释；
- 区分“字段缺失/空串”与“字段非法”，错误信息可操作。

**追问**：
- 自定义字段（如 `reviewCycleDays`）怎么校验？——用 schema 声明式描述（Zod/JSON Schema），通用校验器读取规则，避免每加字段改函数。
- 同一 slug 冲突在哪里查？——单文档校验管不了全局唯一性，需要在集合层维护 `slug -> path` 表并报 `DUP_SLUG`；路由生成直接以 slug 为路径时尤其重要。
- 校验器如何接入编辑期？——作为 pre-commit / 编辑器保存钩子，错误就地显示；CI 再跑一次作为合并门禁。
