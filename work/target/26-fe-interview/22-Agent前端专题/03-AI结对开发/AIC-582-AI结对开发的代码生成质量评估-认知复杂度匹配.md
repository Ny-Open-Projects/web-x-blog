---
title: [AIC-582] AI 代码的认知复杂度匹配
date: 2026-11-22
categories: [AI结对开发工程化]
tags: [前端面试, 面试题, AIC]
type: 面试题
---

## AIC-582：AI 代码的认知复杂度匹配

**答**：
- AI 代码的认知复杂度问题：1) **过简**（AI 生成"过度简化"的代码——忽略了业务复杂度（"10 行解决"但实际需要 100 行——AI 的简化与业务需求不匹配 RBL-507 幻觉的简化维度）；2) **过繁**（AI 生成"过度工程"的代码——不必要的抽象/设计模式/防御性编程（"100 行解决 10 行的事"——AI 的过度工程 RBL-522 规范违背的反向）；3) **匹配**：代码的认知复杂度 = 业务复杂度（简陋业务 + 简陋代码 = 好；复杂业务 + 复杂代码 = 好——"匹配"而非"越简越好"或"越繁越好"）。
- 认知复杂度的度量：Cognitive Complexity（SonarSource 的度量——每个控制流结构 +1，再按嵌套深度累加，不是「嵌套深度 × 条件数量」的乘积；不是圈复杂度（CC 计算分支数——认知复杂度计算"人理解有多难"）；「认知复杂度 > 15 = 需要重构」；下方实现是简化版，递归 / 带标签跳转 / 三元内嵌套不计，对象字面量方法简写不识别为函数边界，模板字符串与正则字面量不做词法处理）。
- 追问钩子：为什么「AI 生成的代码」的认知复杂度经常与业务不匹配？——AI 的"复杂度校准"基于训练数据的分布（简单 demo 多、复杂业务少——AI 倾向生成简单代码）；业务复杂度 > AI 默认复杂度 → AI "过度简化"（漏了业务逻辑——用户需求没完全实现）；「复杂度匹配的验证」：对比"AI 代码的认知复杂度"与"类似人写代码的认知复杂度"——差异大 = AI 的复杂度与项目不匹配（需要 prompt 校准 RBL-506）。

```typescript
// 认知复杂度（简化版 SonarSource）：与圈复杂度的区别——分支数相同，嵌套越深、布尔条件越长，人越难读
// 计分规则（简化）：
//   +1：if / else if / else / for / while / do / switch / catch / 三元
//   再加嵌套层数：if / for / while / do / switch / catch / 三元（else、else if 不加）
//   逻辑运算符：连续的同一种 && 或 || 记 1 次（a && b && c 记 1；a && b || c 记 2）
//   嵌套层数按「{} 是哪个关键字开的」来数，不看缩进；函数 / 箭头函数 / class 是边界，各算各的
// 不计：try / finally、递归、带标签的 break / continue；三元内部的嵌套不计；对象字面量里的方法简写识别不了
// 局限：模板字符串里的 ${}、正则字面量不处理（正则里的引号会被当成字符串）
function stripStringsAndComments(code: string): string {
  const out: string[] = [];
  let quote: string | null = null;
  for (let i = 0; i < code.length; i++) {
    const c = code[i];
    if (quote) {
      if (c === '\\') i++;                        // 转义：跳过下一个字符
      else if (c === quote) quote = null;
      out.push(c === '\n' ? '\n' : ' ');          // 字符串内容换成空格，行号不变
      continue;
    }
    if (c === '/' && code[i + 1] === '/') { while (i < code.length && code[i] !== '\n') i++; out.push('\n'); continue; }
    if (c === '/' && code[i + 1] === '*') {
      i += 2;
      while (i < code.length && !(code[i] === '*' && code[i + 1] === '/')) out.push(code[i++] === '\n' ? '\n' : ' ');
      i++; continue;
    }
    if (c === '"' || c === "'" || c === '`') { quote = c; out.push(' '); continue; }
    out.push(c);
  }
  return out.join('');
}
function cognitiveComplexity(code: string): number {
  let complexity = 0, pending: string | null = null, parenDepth = 0, lastOp = '', justDo = false;
  const stack: string[] = [];             // 每个没闭合的 { 是哪个关键字开的
  const opStack: string[] = [];
  const NESTING = new Set(['if', 'else', 'else if', 'for', 'while', 'do', 'switch', 'catch']);
  const nesting = () => {                 // 当前代码嵌在几层结构里（只数最近的函数边界之内）
    const from = stack.lastIndexOf('fn');
    return stack.slice(from + 1).filter(t => NESTING.has(t)).length;
  };
  const TOKEN = /=>|[(){};]|&&|\|\||(?<![?])\?(?![?.:])|\b(else\s+if|if|else|for|while|do|switch|catch|try|finally|function|class)\b/g;
  for (const line of stripStringsAndComments(code).split('\n')) {
    for (const m of line.matchAll(TOKEN)) {
      const t = m[0].replace(/\s+/g, ' ');
      const keyword = /[a-z]/.test(t[0]);
      const wasDo = justDo;                       // 记下「上一个 } 闭合的是不是 do 块」
      if (keyword || t === ';' || t === '{' || t === '}') justDo = false;
      if (t === '=>' || t === 'function' || t === 'class') { pending = 'fn'; continue; }
      if (t === 'try' || t === 'finally') { pending = t; continue; }   // 不计分，也不算嵌套
      if (t === '(') { parenDepth++; opStack.push(lastOp); continue; }
      if (t === ')') { parenDepth = Math.max(0, parenDepth - 1); lastOp = opStack.pop() ?? ''; continue; }
      if (t === '{') { stack.push(pending ?? 'block'); pending = null; continue; }
      if (t === '}') { justDo = stack.pop() === 'do'; pending = null; lastOp = ''; continue; }
      if (t === ';') { if (parenDepth === 0) pending = null; lastOp = ''; continue; }
      if (t === '&&' || t === '||') {                    // 换了一种运算符就新开一段
        if (t !== lastOp) { complexity++; lastOp = t; }
        continue;
      }
      if (t === '?') { complexity += 1 + nesting(); continue; }   // 三元（?. ?? ?: 已被排除）
      if (t === 'while' && wasDo) { pending = null; continue; }   // do…while 的 while 不重复计分
      pending = t;                                       // if / else if / else / for / while / do / switch / catch
      complexity += 1 + (t === 'else' || t === 'else if' ? 0 : nesting());
    }
  }
  return complexity;
}
```
