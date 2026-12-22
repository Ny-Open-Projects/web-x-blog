---
title: [SCN-1323] 笔试题：手写 OpenAPI 片段到文档接口章节生成器（参数表 + 响应表 + 转义）？
date: 2026-12-22
categories: [场景实战]
tags: [前端面试, 笔试题, 场景实战, 文档工程]
type: 笔试题
---

## SCN-1323：手写 OpenAPI 片段到文档接口章节生成器

**需求与边界**：
- 输入：精简版 OpenAPI 对象 `{ paths: { [path]: { [method]: { summary, parameters, responses } } } }`，参数 `{ name, in, required, schema: { type }, description }`，响应 `{ description, schema? }`。
- 输出：Markdown 字符串：每个操作一个 `### METHOD /path` 小节，含摘要、参数表（参数 | 位置 | 必填 | 类型 | 说明）、响应表（状态码 | 说明）。
- 边界：① 单元格中的 `|` 必须转义为 `\|`，换行替换成空格，否则表格列错乱；② 无参数/无响应时不留空表头；③ 遍历顺序按输入顺序稳定；④ 不依赖外部库。

**答**：
```javascript
function escapeCell(value) {
  return String(value ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim();
}

function renderApiDoc(spec) {
  const lines = [];

  for (const [path, methods] of Object.entries(spec.paths ?? {})) {
    for (const [method, op] of Object.entries(methods)) {
      lines.push(`### ${method.toUpperCase()} ${path}`, '');
      if (op.summary) lines.push(op.summary, '');

      const params = op.parameters ?? [];
      if (params.length) {
        lines.push('| 参数 | 位置 | 必填 | 类型 | 说明 |', '| --- | --- | --- | --- | --- |');
        for (const p of params) {
          lines.push(`| \`${escapeCell(p.name)}\` | ${escapeCell(p.in)} | ${p.required ? '是' : '否'} | ${escapeCell(p.schema?.type ?? 'string')} | ${escapeCell(p.description)} |`);
        }
        lines.push('');
      }

      const responses = op.responses ?? {};
      const codes = Object.keys(responses);
      if (codes.length) {
        lines.push('| 状态码 | 说明 |', '| --- | --- |');
        for (const code of codes) {
          lines.push(`| ${escapeCell(code)} | ${escapeCell(responses[code].description)} |`);
        }
        lines.push('');
      }
    }
  }
  return lines.join('\n').trim();
}

const spec = {
  paths: {
    '/users/{id}': {
      get: {
        summary: '查询用户详情',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' }, description: '用户 ID | 支持 UUID' },
          { name: 'fields', in: 'query', required: false, schema: { type: 'string' }, description: '返回字段，逗号分隔\n默认全部' },
        ],
        responses: {
          200: { description: '成功 | 返回用户对象' },
          404: { description: '用户不存在' },
        },
      },
    },
    '/users': {
      post: {
        summary: '创建用户',
        parameters: [],
        responses: { 201: { description: '已创建' }, 409: { description: '邮箱冲突' } },
      },
    },
  },
};
console.log(renderApiDoc(spec));
```

**评分点**：
- 操作标题稳定使用大写 HTTP 方法 + 原始路径（保留 `{id}`）；
- 表格单元格转义 `|` 与换行，防止说明里的竖线破坏 Markdown 表格；
- 参数表列信息完整（位置/必填/类型/说明），缺省类型回退 `string`；
- 空参数与空响应不输出空表头，保持文档干净；
- 纯函数无副作用，便于接入构建期文档生成和增量对比。

**追问**：
- 如何从 TypeScript 类型直接生成？——用 TS Compiler API 或 `ts-json-schema-generator` 把类型转 JSON Schema，走同一套渲染；同时把生成结果纳入构建产物，代码与文档同 PR 变更。
- 生成文档怎么保证不手改后被覆盖？——生成的接口区放在自动生成目录并加“由代码生成，请勿手改”标识，人工补充区放独立片段文件，构建时拼装。
- 参数很多时怎么分组？——按 `in`（path/query/header）分组展示，或折叠长表格；本题为保持可读性不展开。
