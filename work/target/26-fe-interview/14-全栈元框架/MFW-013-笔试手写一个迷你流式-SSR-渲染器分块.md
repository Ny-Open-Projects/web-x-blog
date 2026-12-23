---
title: [MFW-013] 笔试：手写迷你流式 SSR 渲染器（分块输出 + 占位替换）
date: 2026-11-17
categories: [全栈元框架]
tags: [前端面试, 笔试题, MFW]
type: 笔试题
---

## MFW-013：笔试：手写迷你流式 SSR 渲染器（分块输出 + 占位替换）
**答**：实现 `streamRender(node, res)`：组件树中「异步组件」（返回 Promise 的函数组件）渲染时先输出 `<!--slot:N-->` 占位注释 + fallback HTML，继续渲染其余树；Promise resolve 后输出一段 `<script>` 把占位处替换为真实 HTML。边界：异常组件替换为错误占位；全部完成后输出结束标记。

```javascript
const { randomUUID } = require('crypto');

function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }

async function* renderNode(node) {
  if (typeof node === 'string' || typeof node === 'number') { yield esc(node); return; }
  if (node == null) return;
  const { type, props = {} } = node;
  if (typeof type === 'function') {
    const out = type(props);
    if (out && typeof out.then === 'function') {
      // 异步组件：返回占位 id，由外层先 yield 占位，再等待真实内容
      const id = randomUUID();
      yield { suspend: id, promise: out };
      return;
    }
    yield* renderNode(out);
    return;
  }
  yield `<${type}>`;
  if (Array.isArray(props.children)) for (const c of props.children) yield* renderNode(c);
  else yield* renderNode(props.children);
  yield `</${type}>`;
}

// 嵌套异步组件：递归等待并把内层占位也展开成最终 HTML（避免把 suspend 对象拼成 [object Object]）
async function renderToString(node) {
  let buf = '';
  for await (const h of renderNode(node)) {
    if (h && h.suspend) {
      try {
        const resolved = await h.promise;
        buf += await renderToString(resolved);
      } catch (e) {
        buf += `<div class="error">出错了：${esc(e.message)}</div>`;
      }
    } else {
      buf += h;
    }
  }
  return buf;
}

async function streamRender(node, res) {
  res.setHeader('content-type', 'text/html; charset=utf-8');
  const pending = new Set();
  let ended = false;
  const finish = () => { if (!ended) { ended = true; res.end('<!--done-->'); } };  // 防 main 结束与 finally 双 end
  for await (const chunk of renderNode(node)) {
    if (chunk && chunk.suspend) {
      const { suspend: id, promise } = chunk;
      res.write(`<div data-slot="${id}">${esc('加载中…')}</div>`);   // 占位带 data-slot，供客户端脚本定位
      pending.add(id);
      promise.then(
        async (html) => {                              // 返回 Promise，finally 等到写入完成后再结束流
          const buf = await renderToString(html);        // 支持嵌套异步组件：递归等待并展开

          // 到达后用脚本把占位内容替换为真实 HTML
          res.write(`<template id="t-${id}">${buf}</template>
<script>
  var slot = document.querySelector('[data-slot="${id}"]');
  slot.replaceWith(document.getElementById('t-${id}').content);
  document.getElementById('t-${id}').remove();
</script>`);
        },
        (e) => res.write(`<div data-slot="${id}" class="error">出错了：${esc(e.message)}</div>`),
      ).finally(() => { pending.delete(id); if (!pending.size) finish(); });
    } else {
      res.write(chunk);
    }
  }
  if (!pending.size) finish();
}

module.exports = { streamRender };

// **评分点**
// 1. shell 先写、挂起位置只写占位 + fallback，其余树继续渲染（不阻塞）。
// 2. Promise 到达后用 inline script + template/replaceWith 完成客户端替换——理解 React 流式的真实机制。
// 3. 错误路径：Promise reject 时替换为错误占位，且流最终必须 end（不悬挂）。
// 4. 嵌套异步组件由 renderToString 递归等待展开（占位内再占位可收敛；局限：外层替换会等内层完成）。
```
