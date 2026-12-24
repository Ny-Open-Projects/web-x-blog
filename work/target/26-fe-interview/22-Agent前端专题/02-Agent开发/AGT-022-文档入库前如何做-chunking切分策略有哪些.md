---
title: [AGT-022] 文档入库前如何做 chunking？切分策略有哪些坑？
date: 2026-11-17
categories: [Agent开发]
tags: [前端面试, 面试题, 14]
type: 面试题
---

## AGT-022：文档入库前如何做 chunking？切分策略有哪些坑？
**答**：
- 目标：每个 chunk 语义完整且大小适中（常见 300~800 token），太碎丢失上下文、太大检索不精准。
- 优先按语义边界切：markdown 标题、段落、句子；超长段落再用滑动窗口，并保留 10%~20% overlap 防止语义被切断。
- 每块保留元数据（来源、标题层级），检索命中后能溯源（见 AGT-039）。
- 表格、代码块不要从中间切断；生产可用 LangChain 的 RecursiveCharacterTextSplitter。

```typescript
import fs from 'node:fs';

// 按空行分段落；围栏代码块内部的空行不切
function splitParagraphs(text: string): string[] {
  const paras: string[] = [];
  let cur: string[] = [];
  let inFence = false;
  for (const line of text.split('\n')) {
    if (/^\s*(?:\x60{3}|~~~)/.test(line)) inFence = !inFence;
    if (!inFence && line.trim() === '') {
      if (cur.join('\n').trim()) paras.push(cur.join('\n'));   // 空行结算当前段；纯空白的段丢弃
      cur = [];
      continue;
    }
    cur.push(line);
  }
  const rest = cur.join('\n');
  if (rest.trim()) paras.push(rest);        // 空文档、只有空白行：不出空段落
  return paras;
}

// 三级切分：markdown 标题 → 段落（空行）；只有单个段落仍超长才用滑动窗口 + overlap 硬切，
// 表格和代码块因此不会被拦腰截断
function chunkDocument(doc: string, maxLen = 500, overlap = 50): string[] {
  // 步长是 maxLen - overlap，必须为正，否则滑窗循环不前进（死循环）。
  // overlap 过大时收敛到 maxLen/2，并保证 overlap < maxLen。
  const safeLen = Math.max(1, maxLen);
  const safeOverlap = Math.min(Math.max(0, overlap), safeLen - 1);
  const step = Math.max(1, safeLen - safeOverlap);
  const sections = doc.split(/\n(?=#{1,3}\s)/g); // 按标题切
  const chunks: string[] = [];

  for (const section of sections) {
    if (section.length <= safeLen) {
      chunks.push(section.trim());
      continue;
    }
    for (const para of splitParagraphs(section)) {
      if (para.length <= safeLen) {
        chunks.push(para.trim());
        continue;
      }
      for (let i = 0; i < para.length; i += step) {
        chunks.push(para.slice(i, i + safeLen).trim());
      }
    }
  }
  return chunks.filter(Boolean);
}

// 用法：在脚本入口调用（别写在模块顶层——import 即读文件）
export function chunkFile(path: string): string[] {
  const chunks = chunkDocument(fs.readFileSync(path, 'utf-8'));
  console.log(`共切出 ${chunks.length} 个 chunk`);
  return chunks;
}
```
