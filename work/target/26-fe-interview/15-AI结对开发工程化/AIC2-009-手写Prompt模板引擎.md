---
title: [AIC2-009] 笔试：手写 Prompt 模板引擎（插值 + 校验 + 循环/条件）
date: 2026-11-28
categories: [AI结对开发工程化]
tags: [前端面试, 笔试题, AIC]
type: 笔试题
---

## AIC2-009：手写 Prompt 模板引擎

**需求**：团队 prompt 模板需要参数化渲染。实现 `renderTemplate(tpl, params)`：
1. 变量插值：`{{name}}`，从 `params` 取值；点路径取嵌套属性（`{{user.name}}`）；变量未提供 → 抛 `Error('missing: name')`（prompt 不允许静默空值）。
2. 循环：`{{#each items}}...{{this}}...{{/each}}`，循环体内 `{{this}}` 指当前元素，嵌套变量相对当前项解析；`items` 非 数组抛错。
3. 条件：`{{#if flag}}...{{/if}}`，flag 为 falsy 时整段剔除；支持 `{{#if !flag}}` 取反。
4. 转义：`{{!!literal}}` 输出字面量 `{{...}}`（模板里展示示例用）。
5. 渲染前**必填校验**：模板头部可声明 `required: a, b`（注释行 `{{! required: x, y }}`），缺失直接抛错，优于渲染中途才失败。
6. 全部渲染为同步函数返回字符串。

**边界说明**：变量值为对象时 JSON.stringify；循环体可嵌套一层（不要求无限嵌套，支持一层 each 内 if 即可）。

```javascript
function resolve(path, scope) {
  const val = path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), scope);
  if (val === undefined) throw new Error(`missing: ${path}`);
  return val;
}

function stringify(v) {
  return typeof v === 'object' ? JSON.stringify(v) : String(v);
}

function renderTemplate(tpl, params = {}) {
  // ① required 校验
  const req = tpl.match(/^\{\{!\s*required:\s*(.+?)\s*\}\}/m);
  if (req) {
    for (const name of req[1].split(',').map(s => s.trim())) {
      if (params[name] === undefined) throw new Error(`missing: ${name}`);
    }
  }
  // 注释行（含 required 声明）整行剔除，避免污染渲染输出
  tpl = tpl.replace(/^[ \t]*\{\{!(?!!)[^}]*\}\}[ \t]*\r?\n?/gm, '');

  const tokens = tpl.split(/(\{\{[^}]+\}\})/);      // 变量/标签与文本交错

  function evalTokens(tokens, scope) {
    let out = '';
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      if (!t.startsWith('{{')) { out += t; continue; }

      const inner = t.slice(2, -2).trim();
      if (inner.startsWith('!!')) { out += '{{' + inner.slice(2).trim() + '}}'; continue; } // 字面量转义
      if (inner.startsWith('!')) continue;      // 行内注释不输出

      let m;
      if ((m = inner.match(/^#each (\w[\w.]*)$/))) {
        // 找到配对的 {{/each}}（按标签深度计数）
        const end = findBlockEnd(tokens, i, '#each', '/each');
        const body = tokens.slice(i + 1, end);
        const list = resolve(m[1], scope);
        if (!Array.isArray(list)) throw new Error(`not array: ${m[1]}`);
        out += list.map(item => evalTokens(body, { ...scope, this: item, ...item }))
                   .join('');
        i = end;
      } else if ((m = inner.match(/^#if (!?)([\w.]+)$/))) {
        const end = findBlockEnd(tokens, i, '#if', '/if');
        const cond = resolve(m[2], scope);
        const truthy = m[1] ? !cond : !!cond;
        if (truthy) out += evalTokens(tokens.slice(i + 1, end), scope);
        i = end;
      } else if (inner.startsWith('/') === false) {
        out += stringify(resolve(inner, scope));     // 普通插值
      }
      // /each /if 的结束标签在块内处理时已跳过
    }
    return out;
  }

  return evalTokens(tokens, params);
}

function findBlockEnd(tokens, start, openTag, closeTag) {
  let depth = 0;
  for (let j = start; j < tokens.length; j++) {
    const m = tokens[j].match(/^\{\{\s*(#?)(\w+)?/);
    if (m && m[1] === '#' && m[2] === openTag.slice(1)) depth++;
    if (m && tokens[j].includes(`/${closeTag.slice(1)}`)) {
      depth--;
      if (depth === 0) return j;
    }
  }
  throw new Error(`unclosed block: ${openTag}`);
}
```

**评分点**：
- 缺失变量显式抛错（静默空值判 0 分，prompt 场景这是事故来源）。
- 点路径解析 + 对象值 JSON.stringify。
- each/if 块的配对查找（深度计数），循环体内 `{{this}}` 与相对作用域。
- `{{#if !flag}}` 取反、`{{!!literal}}` 转义。
- required 头部前置校验。

**变体与延伸**：
- 变体 1：加 `{{#each items as item}}` 别名语法。
- 变体 2：模板编译缓存（同模板多次渲染解析一次），讨论适用条件。
- 追问：为什么 prompt 模板宁愿抛错也不允许空值？——空值会让模型在错误上下文里"编"答案，属于隐性注入。
