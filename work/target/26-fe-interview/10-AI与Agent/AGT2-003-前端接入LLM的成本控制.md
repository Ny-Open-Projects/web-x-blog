---
title: [AGT2-003] 前端侧有哪些手段控制 LLM 调用成本？
date: 2026-11-28
categories: [AI与Agent]
tags: [前端面试, 面试题, Agent]
type: 面试题
---

## AGT2-003：前端侧有哪些手段控制 LLM 调用成本？

**答**：
- 成本 = token 用量 × 次数 × 单价，前端能在这三处下手：**省 token**（上下文裁剪）、**省次数**（缓存与去抖）、**降单价**（模型分级路由）。
- 省次数：相同输入做前端缓存（localStorage/服务端 KV，按 prompt hash + 模型版本做 key）；输入去抖（用户还在打字不发请求）；停止条件（流式输出已满足需求就提前 abort）。
- 省 token：只传必要上下文——对话历史做滑动窗口裁剪、粘贴的大段内容只传摘要或引用 ID、系统提示词放服务端而不是每次由前端拼。
- 降单价：简单任务（改写标题、补全标签）路由到便宜的小模型，复杂推理才用大模型；前端把「任务类型」显式传给后端路由。
- 防滥用：前端限流只是体验层，真正的预算控制必须在服务端（按用户/租户配额），前端负责提前提示余量、超限后引导。
- 可观测：每次调用上报 prompt tokens / completion tokens / 模型名，按功能维度聚合，否则成本失控时无法定位是哪个功能烧的钱。

```javascript
// 带 hash 缓存 + 去抖 + 任务路由的调用器
function debounce(fn, ms) {
  let timer = null;
  let waiters = [];
  return (...args) => new Promise((resolve, reject) => {
    waiters.push({ resolve, reject });
    clearTimeout(timer);
    timer = setTimeout(() => {
      const cur = waiters; waiters = [];
      Promise.resolve().then(() => fn(...args)).then(
        (v) => cur.forEach(w => w.resolve(v)),
        (e) => cur.forEach(w => w.reject(e)));
    }, ms);
  });
}
const memo = new Map();
function keyOf(prompt, model) {
  return `${model}:${simpleHash(prompt)}`;
}
const debouncers = new Map();           // 每个 key 独立去抖，避免不同 prompt 串结果
function debouncedAsk(prompt, model) {
  const k = keyOf(prompt, model);
  if (!debouncers.has(k)) debouncers.set(k, debounce((p, m) => rawAsk(p, m), 600));
  return debouncers.get(k)(prompt, model);
}

async function ask(prompt, taskType) {
  const model = route(taskType);        // 'fast' | 'reasoning'
  const k = keyOf(prompt, model);
  if (memo.has(k)) return memo.get(k);  // 相同输入（含在途）直接复用
  const p = debouncedAsk(prompt, model).then((res) => {
    report('llm_usage', { model, tokens: res.usage, taskType });
    return res;
  }, (e) => { memo.delete(k); throw e; });
  memo.set(k, p);
  return p;
}
```

**追问**：
- 前端缓存的失效策略？——模型版本更新、系统提示词变更时全量失效，key 里必须带版本。
- 服务端怎么接？——按用户配额熔断 + 余额提醒，见 AGT2-012 的上下文预算裁剪。
