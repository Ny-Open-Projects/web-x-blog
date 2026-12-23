---
title: [NODE2-003] SSR 的注水与脱水，全栈链路上要注意什么？
date: 2026-11-28
categories: [Node.js与BFF]
tags: [前端面试, 面试题, Node]
type: 面试题
---

## NODE2-003：SSR 的注水与脱水，全栈链路上要注意什么？

**答**：
- 术语：**脱水**（dehydrate）= 服务端把运行时状态序列化塞进 HTML（`window.__INITIAL_STATE__`）；**注水**（hydrate）= 客户端恢复这份状态继续运行。全栈链路上事故大多出在「两端状态不一致」。
- 一致性三原则：注水数据与 SSR 渲染用的数据**必须同源同版**（同一请求上下文取的数据，不能客户端注水后又发新请求拿不同版本）；时间戳/随机数/环境分支（`typeof window`）造成的服务端客户端渲染差异是 hydration mismatch 头号来源。
- 安全：`__INITIAL_STATE__` 要防 XSS——用户可控内容出现在状态里时必须转义 `</script>`（常见做法是 JSON 安全序列化：`<` `\u003c`），否则攻击者用用户名闭合 script 标签。
- 大小控制：脱水状态过大会拖慢 HTML 传输与注水解析——只注水「首屏必需 + 客户端无法自行推导」的数据，列表翻页等放接口按需取。
- 性能链路：SSR 服务端取数（串行改并行）→ 流式渲染（renderToPipeableStream，先发壳后发数据）→ 客户端选择性注水（React Server Components / islands 架构减少 JS 执行）。
- 失败语义：SSR 取数失败要定义降级——核心数据失败回退 CSR 渲染（重试一次），并打点区分「SSR 失败回退」与「正常 CSR」，避免降级流量淹没指标。

```javascript
// 安全脱水：防 </script> 逃逸
function dehydrate(state) {
  const json = JSON.stringify(state)
    .replace(/</g, '\\u003c')        // 防 </script> 闭合
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')   // 行分隔符在 JS 字符串里非法
    .replace(/\u2029/g, '\\u2029');
  return `<script>window.__INITIAL_STATE__ = ${json};</script>`;
}
```

**追问**：
- 流式 SSR 里注水数据还没到就先发了 HTML 怎么办？——Suspense 边界 + 内联脚本按块注水（React 18 的 streaming with selective hydration）。
- 为什么不把所有状态都注水？——传输体积与注水解析成本，非首屏状态二次请求更便宜。
