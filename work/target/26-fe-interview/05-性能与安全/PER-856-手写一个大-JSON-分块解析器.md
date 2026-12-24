---
title: [PER-856] 手写一个大 JSON 分块解析器：按块解析避免主线程长任务且可中断
date: 2026-11-21
categories: [性能与安全]
tags: [前端面试, 笔试题, 09]
type: 笔试题
---

## PER-856：手写一个大 JSON 分块解析器：按块解析避免主线程长任务且可中断

**答**：
- 需求：实现 parseInChunks(jsonStr, { chunkKB, onProgress })：按字节切块（块边界对齐到逗号，避免切断 token），逐块 JSON.parse 并合并；每块之间用 setTimeout(0) 让出主线程；返回 {promise, cancel}——cancel 后停止解析，返回已解析部分；onProgress 上报进度（0~1）。
- 边界：对齐函数不得切在字符串字面量内（简化处理：跳过引号内的逗号）；最后一块不足一块大小也提交；cancel 后 onProgress 不再调用。
- 评分点：块边界对齐；让出主线程；可中断且结果完整。

```javascript
function parseInChunks(jsonStr, { chunkKB = 64, onProgress } = {}) {
  let cancelled = false, results = [], pos = 0;
  const align = s => {                         // 块尾对齐：顶层（深度 0）逗号，且不在字符串内
    let inStr = false, esc = false, depth = 0, last = -1;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (inStr) {
        if (esc) { esc = false; continue; }
        if (ch === '\\') { esc = true; continue; }
        if (ch === '"') inStr = false;
        continue;
      }
      if (ch === '"') { inStr = true; continue; }
      if (ch === '[' || ch === '{') depth++;
      else if (ch === ']' || ch === '}') depth--;
      else if (ch === ',' && depth === 0) last = i;
    }
    return last;
  };
  const step = () => new Promise(r => setTimeout(r));
  async function run() {
    const chunkBytes = chunkKB * 1024;
    while (pos < jsonStr.length && !cancelled) {
      let end = Math.min(pos + chunkBytes, jsonStr.length);
      if (end < jsonStr.length) {              // 对齐块边界：无顶层逗号则扩块重找
        let c = align(jsonStr.slice(pos, end));
        while (c < 0 && end < jsonStr.length) {
          end = Math.min(end + chunkBytes, jsonStr.length);
          c = align(jsonStr.slice(pos, end));
        }
        if (c > 0) end = pos + c;
      }
      const part = jsonStr.slice(pos, end);
      const items = JSON.parse('[' + part.replace(/^\[|\]$/g, '') + ']');   // 假定顶层数组
      results = results.concat(items);
      pos = end + 1;
      onProgress && !cancelled && onProgress(pos / jsonStr.length);
      await step();                            // 让出主线程
    }
    return results;
  }
  return { promise: run(), cancel: () => { cancelled = true; } };
}
```
