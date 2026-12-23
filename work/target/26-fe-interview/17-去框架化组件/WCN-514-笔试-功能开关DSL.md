---
title: [WCN-514] 笔试：实现元素级功能开关（feature flag）运行时 DSL 解析器。
date: 2026-11-23
categories: [去框架化组件]
tags: [前端面试, 笔试题, WCN]
type: 笔试题
---

## WCN-514：笔试：实现元素级功能开关（feature flag）运行时 DSL 解析器。

**答**：
- 结论：把开关表达式解析成 AST，按「租户 / 版本 / 用户分桶」上下文求值，元素渲染前判定。
- DSL 支持 and/or/not 与比较运算，禁止任意代码执行（白名单求值，杜绝 eval）。
- 求值结果缓存：同一上下文 + 表达式只算一次，避免渲染热路径重复解析。
- 追问：开关变更如何实时生效？（答：订阅开关配置信号，变更时重算并触发元素更新）

```javascript
// 词法：按括号与逻辑关键字切分，其余片段是一个比较原子（允许运算符两侧留空格）
function tokenize(expr) {
  const toks = []; let i = 0;
  while (i < expr.length) {
    if (/\s/.test(expr[i])) { i++; continue; }
    if (expr[i] === '(' || expr[i] === ')') { toks.push(expr[i++]); continue; }
    const kw = /^(and|or|not)\b/.exec(expr.slice(i));
    if (kw) { toks.push(kw[1]); i += kw[1].length; continue; }
    let j = i;
    while (j < expr.length && expr[j] !== '(' && expr[j] !== ')'
      && !/^\s+(and|or|not)\b/.exec(expr.slice(j))) j++;
    toks.push(expr.slice(i, j).trim());
    i = j;
  }
  return toks;
}
// 递归下降：or → and → not → 原子/括号（白名单求值，无 eval）
function parse(expr) {
  const toks = tokenize(expr); let i = 0;
  const peek = () => toks[i];
  function parseOr() {
    let left = parseAnd();
    while (peek() === 'or') { i++; left = { type: 'or', left, right: parseAnd() }; }
    return left;
  }
  function parseAnd() {
    let left = parseNot();
    while (peek() === 'and') { i++; left = { type: 'and', left, right: parseNot() }; }
    return left;
  }
  function parseNot() {
    if (peek() === 'not') { i++; return { type: 'not', expr: parseNot() }; }
    return parsePrimary();
  }
  function parsePrimary() {
    if (peek() === '(') { i++; const e = parseOr(); if (peek() === ')') i++; return e; }
    const t = toks[i++];
    const m = /^([\w.]+)\s*(>=|<=|==|!=|>|<)\s*(.+)$/.exec(t);
    if (m) return { type: 'cmp', field: m[1], op: m[2], value: m[3].replace(/^['"]|['"]$/g, '') };
    return { type: 'truthy', field: t };
  }
  const ast = parseOr();
  if (i !== toks.length) throw new Error(`非法开关表达式: ${expr}`);
  return ast;
}
const resolve = (field, ctx) => field.split('.').reduce((o, k) => o?.[k], ctx);
function evalNode(node, ctx) {
  switch (node.type) {
    case 'or': return evalNode(node.left, ctx) || evalNode(node.right, ctx);
    case 'and': return evalNode(node.left, ctx) && evalNode(node.right, ctx);
    case 'not': return !evalNode(node.expr, ctx);
    case 'truthy': return !!resolve(node.field, ctx);
    case 'cmp': {
      const actual = resolve(node.field, ctx);
      switch (node.op) {
        case '>': return actual > +node.value;
        case '<': return actual < +node.value;
        case '>=': return actual >= +node.value;
        case '<=': return actual <= +node.value;
        case '==': return String(actual) === node.value;
        case '!=': return String(actual) !== node.value;
      }
    }
  }
  return false;
}
const astCache = new Map();                            // 求值缓存：同表达式只解析一次
function evaluate(expr, ctx) {
  let ast = astCache.get(expr);
  if (!ast) astCache.set(expr, (ast = parse(expr)));
  return evalNode(ast, ctx);
}
const ctx = { tenant: { id: 'A' }, user: { bucket: 7 } };
console.log(evaluate("tenant.id == 'A' and user.bucket < 10", ctx));      // true
console.log(evaluate("not (tenant.id == 'B' or user.bucket > 100)", ctx)); // true
```

**评分点**：
- 白名单 AST 求值，杜绝 eval
- and/or/not 与比较运算
- 表达式求值缓存
- 配置变更订阅刷新
