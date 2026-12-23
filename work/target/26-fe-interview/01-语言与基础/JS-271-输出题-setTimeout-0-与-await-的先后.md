---
title: [JS-271] 输出题：setTimeout(0) 与 await 的先后
date: 2026-11-19
categories: [JavaScript]
tags: [前端面试, 笔试题, 事件循环]
type: 笔试题
---

## JS-271：输出题：setTimeout(0) 与 await 的先后

**题目**：判断 setTimeout(fn, 0) 与 await 后代码的执行顺序，并解释「setTimeout 0 至少 4ms」与微任务排空的规则。

**答**：
```javascript
setTimeout(() => console.log('macro'), 0);
(async () => {
  console.log('sync-in-async');        // 同步执行
  await Promise.resolve();             // 让出，后续进微任务
  console.log('micro-after-await');
})();
Promise.resolve().then(() => console.log('micro-plain'));
console.log('sync-last');
```
```
输出：sync-in-async sync-last micro-after-await micro-plain macro
解释：
- async 函数体内 await 前的代码同步执行
- await 后的代码是微任务；setTimeout(0) 是宏任务
- 微任务永远在当前宏任务结束前全部排空 → micro 两行先于 macro
- 规范：只有定时器嵌套层级 > 5 时，小于 4ms 的延迟才会被提升到 4ms（首层 setTimeout(0) 不受该钳制，实测约 1ms 后执行）；
  所以「setTimeout 0 立即执行」是错误认知（它仍是宏任务，且可能被浏览器延迟）
```

**评分点**：
- 完整顺序：同步 → 微任务（await 语句处 continuation 即入队，早于其后注册的 .then，故 micro-after-await 先于 micro-plain）→ 宏任务
- await 后代码进入微任务的机制
- setTimeout 0 的 4ms 钳制知识
- 「微任务排空优先于宏任务」的一句话总结
