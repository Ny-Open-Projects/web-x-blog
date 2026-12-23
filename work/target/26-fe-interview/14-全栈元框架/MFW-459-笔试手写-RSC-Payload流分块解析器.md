---
title: [MFW-459] 笔试：手写 RSC Payload 流分块解析器
date: 2026-11-20
categories: [全栈元框架]
tags: [前端面试, 笔试题, MFW]
type: 笔试题
---

## MFW-459：RSC Payload 流分块解析器（复水侧）
**答**：实现 `createFlightParser()`：1) 输入为 TextDecoderStream 逐 chunk 喂 `push(text)`，RSC 流按行分隔：行格式 `ID:["..."]`（新模块/数据行）或续行（不带 ID 前缀，拼到上一行）；2) `push` 返回本轮新增的完整记录 [{ id, body }]，不完整行留在缓冲；3) `flush()` 校验缓冲清空，否则抛 `TruncatedFlightError`（流被截断——网络中断常见）；4) 供客户端 Router Cache 增量合并。

```javascript
export class TruncatedFlightError extends Error {
  constructor(rest = '') { super('TruncatedFlightError: ' + rest); this.name = 'TruncatedFlightError'; this.rest = rest }
}

export function createFlightParser(onRecord) {
  let buf = ''                                  // 未换行的半行（跨 chunk 保留）
  let cur = null                                // 当前记录：下个记录头/流结束前不落盘（续行可能跨 chunk 到达）
  const emitCur = (out) => {
    if (!cur) return
    onRecord({ id: cur.id, body: cur.body })    // 解析与消费分离：回调增量合并入 Router Cache
    out.push({ id: cur.id, body: cur.body })
    cur = null
  }
  return {
    push(chunk) {
      const out = []
      buf += chunk
      const parts = buf.split('\n')
      buf = parts.pop()                         // 尾段可能不完整，留在缓冲（半行不误解析）
      for (const raw of parts) {
        const line = raw.replace(/\r$/, '')
        if (!line.trim()) continue
        const m = line.match(/^([0-9a-f]+):(.*)$/)
        if (m) {
          emitCur(out)                          // 新记录头出现 → 上一条已确认无续行，落盘
          cur = { id: m[1], body: m[2] }
        } else if (cur) {
          cur.body += '\n' + line               // 续行归属当前记录（即使上一记录已跨 chunk 也保留）
        }
      }
      return out                                // 本轮确认完整的记录 [{ id, body }]
    },
    flush() {
      if (buf.trim()) throw new TruncatedFlightError(buf.slice(0, 40))   // 残缺半行=流被截断
      const out = []
      emitCur(out)                              // 流正常结束：收尾最后一条记录
      return out
    },
  }
}
```

**评分点**：
- split('\n') 后 pop 缓冲尾段（半行不误解析——流式解析核心）
- 无 ID 续行归属上一记录（Flight 格式关键细节）
- flush 校验残缺缓冲抛截断错误（中断可检测而非静默丢数据）
- 解析与消费分离（onRecord 回调，增量合并入 Router Cache）
