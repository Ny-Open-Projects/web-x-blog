---
title: [AGT2-009] 笔试：手写 SSE 流式解析器，处理事件跨 chunk 被切断
date: 2026-11-28
categories: [AI与Agent]
tags: [前端面试, 笔试题, Agent]
type: 笔试题
---

## AGT2-009：手写一个 SSE（Server-Sent Events）解析器

**需求**：LLM 接口用 SSE 返回流式事件（`data: {...}\n\n` 帧）。网络层 `reader.read()` 返回的 chunk 边界不保证对齐事件边界——一个事件可能被拆到两个 chunk，也可能一个 chunk 含多个事件。要求实现 `createSSEParser(onEvent)`：
1. 输入：`push(chunkText)` 喂入任意切割的文本；内部维护缓冲。
2. 按 SSE 规范解析：事件以空行（`\n\n`，容忍 `\r\n\r\n`）分隔；支持多行 `data:` 拼接（换行连接）、`event:` 字段、`id:` 字段；忽略注释行（`:` 开头）。
3. 每解析出完整事件回调 `onEvent({ event, id, data })`（data 为多行拼接后的字符串）。
4. 提供 `flush()`：流结束时处理残留缓冲（以无空行结尾的残帧丢弃并返回）。
5. `[DONE]` 哨兵：data 为 `[DONE]` 时不再解析后续。

**边界说明**：不要求处理 `retry:` 字段；输入为 UTF-8 文本（调用方已 decode）。

```javascript
function createSSEParser(onEvent) {
  let buf = '';

  function processBlock(block) {
    // block: 一个完整事件的多行文本
    let event = 'message', id = null;
    const dataLines = [];
    for (const line of block.split('\n')) {
      if (!line || line.startsWith(':')) continue;      // 空行/注释
      const idx = line.indexOf(':');
      const field = idx === -1 ? line : line.slice(0, idx);
      let value = idx === -1 ? '' : line.slice(idx + 1);
      if (value.startsWith(' ')) value = value.slice(1); // 规范：冒号后一个空格可省略
      if (field === 'event') event = value;
      else if (field === 'id') id = value;
      else if (field === 'data') dataLines.push(value);
    }
    if (dataLines.length) {
      const data = dataLines.join('\n');
      onEvent({ event, id, data });
      return data === '[DONE]';                          // 哨兵
    }
    return false;
  }

  function push(chunkText) {
    if (buf === null) return;                            // 已 DONE
    buf += chunkText;
    // 统一换行符后按空行切块；\r\n 保留在行内处理
    buf = buf.replace(/\r\n/g, '\n');
    const parts = buf.split('\n\n');
    buf = parts.pop();                                   // 最后一段可能是残帧
    for (const block of parts) {
      if (processBlock(block)) { buf = null; return; }   // DONE 后丢弃剩余
    }
  }

  function flush() {
    buf = null;                                          // 丢弃无空行结尾的残帧
  }

  return { push, flush };
}
```

**评分点**：
- 缓冲与 `split('\n\n')` + `pop()` 的残帧处理（核心考点，直接 split 不留残帧判 0 分）。
- 多行 `data:` 按换行拼接、`event/id` 字段解析、注释行忽略。
- 容忍 `\r\n`（先归一化或按 `\r\n\r\n` 切）。
- `[DONE]` 哨兵后停止解析，`flush` 不再产出。
- 事件无 `data:` 行时不回调（如纯注释块）。

**变体与延伸**：
- 变体 1：改造为支持 `retry:` 字段并返回重连间隔。
- 变体 2：流中混入非法行（无冒号且非字段名）——按规范应忽略该行。
- 追问：为什么不能用 `split(/\n\n/)` 后不缓冲直接解析？——网络 chunk 边界与事件边界不对齐。
