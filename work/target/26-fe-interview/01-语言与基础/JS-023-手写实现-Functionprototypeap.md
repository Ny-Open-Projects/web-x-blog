---
title: [JS-023] 手写实现 Function.prototype.apply？
date: 2026-11-17
categories: [JavaScript]
tags: [前端面试, 笔试题, 04]
type: 笔试题
---

## JS-023：手写实现 Function.prototype.apply？

**答**：
- 与 call 唯一区别：第二个参数是数组或类数组，调用时展开。
- 参数需兼容 null/undefined（等价于不传参）。
- 类数组参数不能直接展开（展开运算符只能展开可迭代对象）：用下标循环或 `Array.prototype.slice.call` 取值。
- 同样要考虑 Symbol 键防冲突、返回值透传。

```javascript
Function.prototype.myApply = function (context, args) {
  context = context ?? globalThis;
  context = Object(context);
  const key = Symbol('fn');
  context[key] = this;
  let result;
  if (args == null) {
    result = context[key]();
  } else {
    const list = [];
    for (let i = 0; i < args.length; i++) list.push(args[i]); // 按下标取：类数组不一定是可迭代对象，不能直接展开
    result = context[key](...list);
  }
  delete context[key];
  return result;
};

function sum(a, b, c) { return a + b + c + this.base; }
console.log(sum.myApply({ base: 100 }, [1, 2, 3])); // 106
console.log(sum.myApply({ base: 100 }, { length: 3, 0: 1, 1: 2, 2: 3 })); // 106，类数组也行
console.log(sum.myApply({ base: 100 }, null));      // NaN，缺参相加
```
