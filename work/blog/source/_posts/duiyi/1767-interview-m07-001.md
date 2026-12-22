---
disableNunjucks: true
title: "CMJ和ESM"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "07 工程化"]
---

# CMJ和ESM
> **合集**：笔面试专题 ｜ **模块**：07 工程化 ｜ **阅读**：约 38 分钟 ｜ **篇目**：1767 / 2037


# CommonJS 与 ES Module 的区别

模块化的面试题就两类：**两者的区别**（背关键词）+ **代码题**（CommonJS 考 exports/this 的指向，ESM 考符号绑定）。理解了原理，代码题随便出。

## CommonJS（CJS）关键词

1. **社区标准**：不是官方的（Node 社区最早搞出来的），浏览器肯定不原生支持；
2. **用函数实现**：社区标准没有权力造新语法（let/const 那种只有官方能推），只有**新 API**——导入就是 **require 函数**；
3. **仅 Node 环境支持**；
4. **动态依赖**：require 是普通函数调用，**可以出现在任何地方**（if、循环、函数里）；不运行到那句话，你永远不知道它依赖谁；
5. **动态依赖是同步执行的**：require 要读文件（IO 操作，跟内存操作不是一个量级的慢），**代码会卡在原地等读完**才继续往下走。

## CommonJS 的原理：理解 require 就行

伪代码（说明逻辑，不是可执行代码）：

```js
function require(模块路径) {
  const cache = 缓存[路径];
  if (cache) return cache;                     // ①有缓存直接返回
  function run(exports, require, module, __filename, __dirname) {
    /* 模块的代码全部放进这个函数里运行 */
  }                                            // ②包一层函数
  const module = { exports: {} };              // ③准备 module.exports
  run.call(module.exports, module.exports, require, module,
           模块完整路径, 模块所在目录);          // ④call 调用，this 绑 exports
  缓存[路径] = module.exports;                 // ⑤结果进缓存
  return module.exports;                       // ⑥require 的返回值
}
```

由此解释了一切：**模块代码在函数里运行**（不污染全局——模块里输出 arguments.length 是 5，实锤五个参数）；模块里之所以能用 **exports、require、module、__filename、__dirname**，全因为它们是**函数的参数**。**关键结论：模块运行过程中，this、exports、module.exports 三者指向同一个对象**（this 被 call 绑定为 module.exports，第一个参数也是它）；但 **require 最终返回的是 module.exports**。

## 代码题套路（画图！三个箭头指向同一个对象）

- `this.a = 1; this.b = 2;` → 导出 { a: 1, b: 2 }（this 就是那个对象）；
- `this.a = 1; exports.b = 2;` → 还是 { a: 1, b: 2 }（同一对象加属性）；
- `exports.a = 1; module.exports.b = 2;` → 同样 { a: 1, b: 2 }；
- **`module.exports = { b: 2 }` 重新赋值 → 断开！** exports/this 还指向旧对象，返回的是新对象 → **只导出 { b: 2 }**；
- `exports.a = 1; module.exports = ...` 后再 `module.exports.b = 2` 同理。

**实战建议：千万别混用**——要么 module.exports 一次性赋对象，要么一直用 exports.xxx，混着用极易踩"重新赋值断链"的坑。

真题演示：`exports.a = 'a'; module.exports.b = 'b'; this.c = 'c'; exports = { d: 'd' }` → 前三个都是往同一对象加属性，最后一句把 exports 指向新对象断开——**导出 { a, b, c }**。画图按步骤推，百发百中。

## ES Module（ESM）关键词

1. **官方标准**：随 ES2015（ES6）发布，**所有环境都支持**（Node 过去不支持、现在支持但要处理；Node 里一般还是用 CJS）；
2. **新语法**：官方有权造语法——import / export 关键字；
3. **既支持静态依赖也支持动态依赖**：
   - **静态**：`import xxx from './a.js'` **必须写在模块最顶部**（运行前就要确定依赖关系），放进判断/循环/函数里直接**语法错误**（浏览器有纠错会自动提上去，但别这么写）；
   - **动态**：`import('./a.js')` **变成函数、返回 Promise**（2020 年已形成标准）——模块加载完成后在 then 里拿到模块对象（含 default 和各具名导出）。**它是异步的**：不卡代码（对比 require 真的会卡），可以写在任何地方。路由懒加载就是它；
4. **符号绑定（最奇特的现象）**：

```js
// a.js
export let count = 0;
export function increase() { count++; }
```

```js
// index.js
import { count as c, increase } from './a.js';
console.log(c);        // 0
increase();
console.log(c);        // 1 ！不是 0！
```

直觉上 c 应该是把 0 复制过来的独立变量（改 a 的 count 跟我没关系）——**错**。**导入时绑定的符号与源模块的变量是同一块内存空间**（类似 C 语言的引用传递，不是复制粘贴）：increase 改 count，c 跟着变。这打破了"JS 里变量赋值都是两块空间"的常识，很多开发者觉得不该暴露这种现象，但它就是标准。**只有"导入时"才符号绑定**——`const c = counter.count`（从导入的对象上取值）就是普通复制，两块空间。设计上有它的考量（模块间数据联动），平时开发影响不大，但要知道"导入的名字有能力被源模块改动"。

## 标准答案（面试口径）

- **CommonJS：社区标准；用函数/API 实现；仅 Node 支持；动态依赖且同步执行；没有符号绑定**；
- **ES Module：官方标准；新语法实现；各种环境都支持；静态+动态依赖（动态是异步的）；有符号绑定**；
- export 与 export default 的区别、代码题：按上面的原理画图推。

最后一道综合题：模块导出 count=1 和 increase；`import counter, { count, increase } from './counter.js'; const c = counter.count;` 然后 increase() 后输出 count、counter.count、c——**符号绑定**的 count 变 2，counter.count 也是 2（同一对象），c 是解构复制出来的一块新空间还是 1 → **输出 2 2 1**。理解清楚，绕不倒你。

## 常见疑问

- **CommonJS 的关键词是什么？** 社区标准、用函数实现（`require` 本质是个函数）、仅 Node 环境原生支持；动态依赖可以出现在代码任何位置，而且是同步执行——代码会卡在原地等文件读完。
- **ESM 的关键词是什么？** 语言层面的新 API，静态结构利于打包器分析；导出的是值的引用，不是简单拷贝。
- **代码题为什么要画图？** 把 `exports.a`、`module.exports.b`、`this.c` 这些箭头指向同一个对象画出来，"三个箭头指向同一个对象"的结论就一目了然，比纯推理可靠。
- **`exports` 和 `module.exports` 有什么关系？** 初始时两者指向同一个对象；一旦给 `module.exports` 重新赋值，两者就分家，此前挂在 `exports` 上的属性不会导出。
- **面试标准答案怎么收？** 讲清来源（社区 vs 语言标准）、加载时机（运行时同步 vs 编译时静态）、导出语义（值拷贝 vs 引用）三点，并明确实战建议：千万别混用。

## 本篇自测

1. CommonJS 为什么支持任意位置的动态依赖？
2. ESM 相比 CJS 在定位上有什么不同？
3. 代码题里"三个箭头指向同一个对象"指什么？
4. 什么时候 `exports` 和 `module.exports` 会分家？
5. 面对这道题的实战建议是什么？

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-engineering-master/frontend-interview-engineering-master/01. CMJ和ESM/esm/index.js`**

```javascript
import { count, increase } from './counter.js';
import * as counter from './counter.js';
const { count: c } = counter;
increase();
console.log(count);
console.log(counter.count);
console.log(c);
```

**`frontend-interview-engineering-master/frontend-interview-engineering-master/01. CMJ和ESM/esm/counter.js`**

```javascript
var count = 1;
export { count };
export function increase() {
  count++;
}
```

**`frontend-interview-engineering-master/frontend-interview-engineering-master/01. CMJ和ESM/1.js`**

```javascript
exports.a = 'a';
module.exports.b = 'b';
this.c = 'c';
module.exports = {
  d: 'd',
};
```

---

⬅️ 上一篇：[WebSocket实战](/2026/12/05/duiyi/1766-interview-m06-025/) ｜ 下一篇：[npx](/2026/12/05/duiyi/1768-interview-m07-002/) ➡️ ｜ 返回模块 ｜ 所属合集
