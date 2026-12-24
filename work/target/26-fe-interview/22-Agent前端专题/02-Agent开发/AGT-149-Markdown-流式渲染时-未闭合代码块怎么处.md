---
title: [AGT-149] Markdown 流式渲染时，未闭合代码块怎么处理？
date: 2026-11-17
categories: [Agent开发]
tags: [前端面试, 面试题, 14]
type: 面试题
---

## AGT-149：Markdown 流式渲染时，未闭合代码块怎么处理？
**答**：
- 问题：流式中途 ```` ``` ```` 只出现一半（开栅栏未闭合前），按 CommonMark 规则（markdown-it / remark）解析器会把它当代码块一直渲染到文本末尾，结束时又突变为完整代码块，视觉抖动严重；只有栅栏符本身没到齐（一两个反引号）时才会被当普通文字。
- 两种策略：预处理补全（解析前检测未闭合栅栏并临时补上闭合标记，每帧都渲染「确定态」）、分段渲染（已完成块缓存为静态 HTML，只有最后一个未完成块走增量渲染）。
- 预处理还要处理：未闭合行内 ` `` `、未闭合表格行、列表悬挂项——原则是「给解析器喂合法的最小补全输入」。
- 性能要点：全文每 token 重新 parse 会卡，用「稳定前缀 + 活跃尾部」分区：块级完成即标记 immutable，解析只作用于尾部。

```typescript
// Markdown 流式渲染：栅栏补全 + 稳定前缀分区
const FENCE = '\u0060'.repeat(3);   // 围栏用码点构造，避免源码内出现字面围栏
function balanceFences(src: string): string {
  const fenceCount = (src.match(new RegExp('^' + FENCE, 'gm')) ?? []).length;
  if (fenceCount % 2 === 1) return src + '\n' + FENCE; // 奇数栅栏：补闭合（栅栏内的反引号是字面量，不再处理）
  const lastLine = src.slice(src.lastIndexOf('\n') + 1);
  if ((lastLine.match(/`/g) ?? []).length % 2 === 1) src += '`'; // 行内代码未闭合：末行反引号为奇数个才补
  return src;
}

export class StreamingMarkdown {
  private stableHtml = '';        // 已完成块的缓存 HTML
  private stableOffset = 0;

  render(fullText: string): { html: string; activeBlock: boolean } {
    const lastFenceEnd = findLastClosedBlock(fullText);
    if (lastFenceEnd > this.stableOffset) {
      // 块级完成：新完成的段落一次性解析进缓存（immutable）
      const donePart = fullText.slice(this.stableOffset, lastFenceEnd);
      this.stableHtml += window.markdownit().render(donePart);
      this.stableOffset = lastFenceEnd;
    }
    const tail = fullText.slice(this.stableOffset);
    const patched = balanceFences(tail);                // 活跃尾部：补全后再解析
    const fences = (tail.match(new RegExp('^' + FENCE, 'gm')) ?? []).length;
    return { html: this.stableHtml + window.markdownit().render(patched), activeBlock: fences % 2 === 1 }; // 尾部是否还在代码块里
  }

  reset() { this.stableHtml = ''; this.stableOffset = 0; }
}

function findLastClosedBlock(text: string): number {
  const it = window.markdownit(); // 借助 token 遍历找最后一个完整块边界
  const tokens = it.parse(text, {});
  const lines = text.split('\n');
  let mapEnd = 0;
  for (const t of tokens) {
    // 块后面必须紧跟一个真正的空行才算完成：正在流式输出的最后一段（含未闭合栅栏）留在活跃尾部。
    // 文本末尾的换行会 split 出一个空串，那不算空行（t.map[1] 是块结束后的下一行行号）
    if (t.map && t.level === 0 && t.map[1] < lines.length - 1 && lines[t.map[1]].trim() === '') mapEnd = Math.max(mapEnd, t.map[1]);
  }
  // 将行号转回字符偏移：mapEnd 行一定存在，indexOf 不会返回 -1
  let offset = 0;
  for (let line = 0; line < mapEnd; line++) offset = text.indexOf('\n', offset) + 1;
  return offset;
}
```
