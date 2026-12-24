---
title: [WCN-664] 笔试：实现 scoped CSS 哈希生成器（基于文件内容生成稳定 scopeId + 选择器改写 + 深度选择器）
date: 2026-11-23
categories: [去框架化组件]
tags: [前端面试, 笔试题, WCN]
type: 笔试题
---

## WCN-664：笔试：实现 scoped CSS 哈希生成器（基于文件内容生成稳定 scopeId + 选择器改写 + 深度选择器）

**答**：
- 需求：实现 scopeStyle(css, content)：① 用简单哈希（如 djb2）对 content 生成 scopeId ② 改写普通选择器追加 [data-s-id] ③ 识别 :deep(...) 语法，保留内部选择器不加属性 ④ 幂等（已有属性不重复加）。
- 思路：djb2 哈希；按选择器逗号分割逐个处理；:deep(X) → X 去掉 deep 包裹且只给 X 前半段加属性（实际 deep 让后半段不受限）。
- 边界：@media/@keyframes 内的选择器不改写；属性选择器已含 data-s-id 则跳过。

```javascript
function hash(content) {
  let h = 5381;
  for (let i = 0; i < content.length; i++) h = ((h << 5) + h + content.charCodeAt(i)) >>> 0;
  return h.toString(36).padStart(8, '0').slice(0, 8); // 短内容也补齐 8 位，id 长度稳定
}
function rewrite(sel, id) {
  if (sel.includes('data-s-')) return sel; // 幂等
  if (sel.includes(':deep(')) {
    const idx = sel.indexOf(':deep(');
    const before = sel.slice(0, idx).trim(); // 去掉尾空格，属性应贴在 before 选择器后
    const inner = sel.slice(idx + ':deep('.length).replace(/\)$/, '');
    return `${before}[data-s-${id}] ${inner}`; // deep 内不加属性
  }
  return `${sel}[data-s-${id}]`;
}
export function scopeStyle(css, content) {
  const id = hash(content);
  const stack = [];   // 逐层记录是否处于 at-rule 块内（@media/@keyframes 内不改写）
  let out = '', buf = '', quote = null, depth = 0;
  // 逐字符扫描，跳过字符串字面量里的 { }（如 [data-x="{"]），避免误判选择器边界
  for (let i = 0; i < css.length; i++) {
    const ch = css[i];
    if (quote) {
      if (ch === '\\') { buf += ch + (css[++i] ?? ''); continue; }
      if (ch === quote) quote = null;
      buf += ch; continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; buf += ch; continue; }
    if (ch === '{' && depth === 0) {
      const sel = buf.trim(); buf = '';
      const isAt = sel.startsWith('@');
      stack.push(isAt);
      if (!isAt && !stack.includes(true))
        out += sel.split(',').map(s => rewrite(s.trim(), id)).join(',') + '{';
      else out += sel + '{';
      depth = 1; continue;
    }
    if (ch === '{') { depth++; buf += ch; continue; }
    else if (ch === '}') {
      depth--;
      if (depth === 0) { stack.pop(); out += buf + '}'; buf = ''; }
      else buf += '}';
    } else buf += ch;
  }
  return out + buf;
}
console.log(scopeStyle('.btn:hover{color:red}.a :deep(.b){x:y}', 'file-content'));
```

**评分点**：
- djb2 哈希对相同内容生成稳定 id（可重复构建）。
- 普通选择器正确追加属性选择器，逗号分隔逐个处理。
- :deep() 语法识别正确（内部选择器不被限制）。
- 幂等 + at-rule（@media/@keyframes）不改写。
