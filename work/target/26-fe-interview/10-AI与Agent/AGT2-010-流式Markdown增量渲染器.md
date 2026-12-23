---
title: [AGT2-010] 笔试：手写流式 Markdown 增量渲染调度器（未闭合代码块处理）
date: 2026-11-28
categories: [AI与Agent]
tags: [前端面试, 笔试题, Agent]
type: 笔试题
---

## AGT2-010：手写流式 Markdown 增量渲染调度器

**需求**：LLM 流式输出的 Markdown 文本逐段到达。要求实现 `createStreamRenderer(render)`：
1. `push(text)`：追加增量文本；`end()`：流结束。
2. **攒批节流**：push 只更新缓冲，按固定帧间隔（如 50ms）合并渲染一次；同一帧内多次 push 只触发一次 `render(fullText)`。
3. **未闭合代码块保护**：文本中代码围栏（三反引号或三波浪线，起始行可带语言标注如 js）数量为奇数时，说明最后一个代码块未闭合——渲染时把缓冲截到最后一个围栏行之前的部分做正式渲染，未闭合块用「半透明占位」单独传给 render（第二个参数 `pendingBlock`）。
4. `end()` 后必须完整渲染全部文本（含未闭合块按普通文本兜底），并清掉定时器。
5. `dispose()`：提前销毁，清定时器，不再触发任何 render。

**边界说明**：围栏判定按"行首至多 3 个空格 + 连续 ≥3 个相同字符"识别；行内 `` ` `` 不算。

```javascript
function createStreamRenderer(render, interval = 50) {
  let buf = '';
  let timer = null;
  let disposed = false;

  const FENCE = /^[ \t]{0,3}(`{3,}|~{3,})/gm;          // 行首至多 3 空格围栏

  function splitPending(text) {
    let count = 0, lastFenceStart = -1;
    let m;
    FENCE.lastIndex = 0;
    while ((m = FENCE.exec(text)) !== null) {
      count++;
      lastFenceStart = m.index;                         // 最后一个围栏行的起点
    }
    if (count % 2 === 1) {
      // 奇数：最后一个代码块未闭合，截到最后一个围栏行之前
      const stable = text.slice(0, lastFenceStart);
      return { stable, pending: text.slice(lastFenceStart) };
    }
    return { stable: text, pending: '' };
  }

  function doRender(final = false) {
    timer = null;
    if (final) { render(buf, ''); return; }
    const { stable, pending } = splitPending(buf);
    render(stable, pending);                            // pending 用占位样式渲染
  }

  function push(text) {
    if (disposed) return;
    buf += text;
    if (!timer) timer = setTimeout(() => doRender(false), interval);
  }

  function end() {
    if (disposed) return;
    if (timer) { clearTimeout(timer); timer = null; }
    doRender(true);
  }

  function dispose() {
    disposed = true;
    if (timer) { clearTimeout(timer); timer = null; }
  }

  return { push, end, dispose };
}

// 用法：render(stable, pending) 里 pending 块加 class="streaming-placeholder"
```

**评分点**：
- 攒批节流：timer 去重，一帧最多 render 一次；end/dispose 清理定时器（泄漏即扣分）。
- 奇偶围栏计数判定未闭合代码块（核心考点）。
- 未闭合块从「最后一个围栏行」切开，已闭合部分照常渲染，不闪断。
- 行首围栏识别允许 ≤3 空格缩进、三反引号与三波浪线、带语言标注。
- dispose 后 push 不再产生渲染副作用。

**变体与延伸**：
- 变体 1：增量渲染时对已闭合段落缓存解析结果，只重渲染最后一个段落（性能优化）。
- 变体 2：支持行内公式 `$...$` 的未闭合占位。
- 追问：为什么不每帧全文重新 parse？——长答案下 O(n) 每帧解析会卡主线程，需缓存 + 增量。
