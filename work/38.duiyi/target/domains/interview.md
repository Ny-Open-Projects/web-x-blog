# 笔面试专题：高频考点系统精讲

> 共 135 篇实录 ｜ [返回首页](../README.md)

笔面试题的价值在于**把散落的知识点串成可复述的体系**。合集按八个专题组织：HTML、CSS、JavaScript、Promise、浏览器、网络、工程化、Vue——每个专题都是「问题 → 原理 → 变式追问」的三层展开，覆盖真实面试的提问链路。比如 CSS 专题从盒模型问到 BFC，再问到 flex:1 的三个属性，最后落到性能：为什么动画用 transform。

JavaScript 与 Promise 两个专题是重中之重。前者覆盖类型判断、原型链、闭包、事件循环输出序列题——输出序列题考的不是记忆，而是「同步 → 微任务 → 宏任务」三段清空规则的严格执行；后者覆盖 then 链的值穿透、错误冒泡、并发控制（Promise.all/race/allSettled 的手写），async/await 的本质（generator + 自动执行器的语法糖）。

浏览器与网络专题把「从输入 URL 到页面呈现」拆成可评分的步骤：DNS/TCP/TLS、HTTP 方法与状态码、强缓存与协商缓存、渲染管线、重排重绘。工程化专题覆盖构建产物优化（分包、压缩、Tree Shaking）、首屏指标（FCP/LCP）、监控上报思路。Vue 专题围绕响应式、diff、组件通信三大源头展开变式。

使用建议：不要当题库背。每道题先自答，再对照精讲找差距，最后把差距追溯到对应知识域的文章补原理——这个站点的知识域导航就是为此设计的：笔面试专题是「检验层」，知识域合集是「供给层」。

## 精选必读（入门先看这 6 篇）

- [手写Promise-介绍](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/04%20Promise/06.%20%E6%89%8B%E5%86%99Promise-%E4%BB%8B%E7%BB%8D.md)（04 Promise）
- [手写Promise-实现状态的变化](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/04%20Promise/07.%20%E6%89%8B%E5%86%99Promise-%E5%AE%9E%E7%8E%B0%E7%8A%B6%E6%80%81%E7%9A%84%E5%8F%98%E5%8C%96.md)（04 Promise）
- [手写Promise-创建then函数](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/04%20Promise/08.%20%E6%89%8B%E5%86%99Promise-%E5%88%9B%E5%BB%BAthen%E5%87%BD%E6%95%B0.md)（04 Promise）
- [手写Promise-执行队列](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/04%20Promise/09.%20%E6%89%8B%E5%86%99Promise-%E6%89%A7%E8%A1%8C%E9%98%9F%E5%88%97.md)（04 Promise）
- [手写Promise-遍历执行队列](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/04%20Promise/10.%20%E6%89%8B%E5%86%99Promise-%E9%81%8D%E5%8E%86%E6%89%A7%E8%A1%8C%E9%98%9F%E5%88%97.md)（04 Promise）
- [手写Promise-完成核心代码](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/04%20Promise/11.%20%E6%89%8B%E5%86%99Promise-%E5%AE%8C%E6%88%90%E6%A0%B8%E5%BF%83%E4%BB%A3%E7%A0%81.md)（04 Promise）

## 学习路径

```mermaid
flowchart LR
    A["HTML / CSS 基础题"] --> B["JavaScript 输出序列"]
    B --> C["Promise 并发控制"]
    C --> D["浏览器渲染与缓存"]
    D --> E["HTTP 与 HTTPS"]
    E --> F["工程化与性能"]
    F --> G["框架原理追问链"]
```

## 知识全景

```mermaid
mindmap
  root((笔面试专题))
    HTML CSS
      语义化
      盒模型
      BFC
      布局对比
    JavaScript
      类型判断
      原型链
      闭包
      输出序列题
    异步
      Promise 三态
      值穿透
      all race 手写
      async 本质
    浏览器网络
      缓存两级
      渲染管线
      状态码
      HTTPS
    框架工程
      响应式原理
      diff 与 key
      分包与压缩
      性能指标
```

## 代表性示例（javascript，可直接运行）

```javascript
// 经典输出序列题：检验「同步 -> 微任务 -> 宏任务」清空规则
console.log("1");                                  // 同步

setTimeout(() => {
  console.log("2");                                // 宏任务
  Promise.resolve().then(() => console.log("3"));  // 宏任务里的微任务
}, 0);

Promise.resolve()
  .then(() => {
    console.log("4");                              // 微任务
    setTimeout(() => console.log("5"), 0);         // 排入下一轮宏任务
  })
  .then(() => console.log("6"));                   // 微任务链

console.log("7");                                  // 同步

// 正确输出：1 7 4 6 2 3 5
// 规则：整段同步代码先清空（1,7）→ 微任务队列清空（4,6）
//       → 取一个宏任务（2）→ 宏任务之后立刻清空它产生的微任务（3）
//       → 再取下一个宏任务（5）。每取一个宏任务，都要先清空微任务。
```

## 学完本合集，你应该能回答

1. 同步、微任务、宏任务的清空顺序？每轮循环的边界在哪？
2. Promise 链中抛错后如何被最近的 catch 捕获？catch 后链还会继续吗？
3. HTTP 301 与 302 的语义差异？浏览器分别如何缓存？
4. 首屏指标 FCP 与 LCP 的定义与优化手段？
5. Vue 响应式的追问链：defineProperty → 依赖收集 → 数组边界 → Proxy？

## 合集目录

### 01 HTML（7 篇）

- [文档声明](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/01%20HTML/01.%20%E6%96%87%E6%A1%A3%E5%A3%B0%E6%98%8E.md)
- [语义化](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/01%20HTML/02.%20%E8%AF%AD%E4%B9%89%E5%8C%96.md)
- [W3C](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/01%20HTML/03.%20W3C.md)
- [SEO](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/01%20HTML/04.%20SEO.md)
- [iframe](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/01%20HTML/05.%20iframe.md)
- [微格式](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/01%20HTML/06.%20%E5%BE%AE%E6%A0%BC%E5%BC%8F.md)
- [替换元素](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/01%20HTML/07.%20%E6%9B%BF%E6%8D%A2%E5%85%83%E7%B4%A0.md)

### 02 CSS（18 篇）

- [CSS单位总结](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/02%20CSS/01.%20CSS%E5%8D%95%E4%BD%8D%E6%80%BB%E7%BB%93.md)
- [居中方式总结](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/02%20CSS/02.%20%E5%B1%85%E4%B8%AD%E6%96%B9%E5%BC%8F%E6%80%BB%E7%BB%93.md)
- [隐藏元素方式总结](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/02%20CSS/03.%20%E9%9A%90%E8%97%8F%E5%85%83%E7%B4%A0%E6%96%B9%E5%BC%8F%E6%80%BB%E7%BB%93.md)
- [浮动](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/02%20CSS/04.%20%E6%B5%AE%E5%8A%A8.md)
- [定位总结](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/02%20CSS/05.%20%E5%AE%9A%E4%BD%8D%E6%80%BB%E7%BB%93.md)
- [BFC](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/02%20CSS/06.%20BFC.md)
- [CSS属性计算过程](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/02%20CSS/07.%20CSS%E5%B1%9E%E6%80%A7%E8%AE%A1%E7%AE%97%E8%BF%87%E7%A8%8B.md)
- [CSS层叠继承规则总结](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/02%20CSS/08.%20CSS%E5%B1%82%E5%8F%A0%E7%BB%A7%E6%89%BF%E8%A7%84%E5%88%99%E6%80%BB%E7%BB%93.md)
- [import指令](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/02%20CSS/09.%20import%E6%8C%87%E4%BB%A4.md)
- [CSS3的calc函数](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/02%20CSS/10.%20CSS3%E7%9A%84calc%E5%87%BD%E6%95%B0.md)
- [CSS3的媒介(media)查询](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/02%20CSS/11.%20CSS3%E7%9A%84%E5%AA%92%E4%BB%8B%28media%29%E6%9F%A5%E8%AF%A2.md)
- [过渡和动画事件](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/02%20CSS/12.%20%E8%BF%87%E6%B8%A1%E5%92%8C%E5%8A%A8%E7%94%BB%E4%BA%8B%E4%BB%B6.md)
- [渐进增强和优雅降级](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/02%20CSS/13.%20%E6%B8%90%E8%BF%9B%E5%A2%9E%E5%BC%BA%E5%92%8C%E4%BC%98%E9%9B%85%E9%99%8D%E7%BA%A7.md)
- [CSS3变形](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/02%20CSS/14.%20CSS3%E5%8F%98%E5%BD%A2.md)
- [渐进式渲染](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/02%20CSS/15.%20%E6%B8%90%E8%BF%9B%E5%BC%8F%E6%B8%B2%E6%9F%93.md)
- [CSS渲染性能优化](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/02%20CSS/16.%20CSS%E6%B8%B2%E6%9F%93%E6%80%A7%E8%83%BD%E4%BC%98%E5%8C%96.md)
- [堆叠上下文](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/02%20CSS/17.%20%E5%A0%86%E5%8F%A0%E4%B8%8A%E4%B8%8B%E6%96%87.md)
- [CSS3 遮罩](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/02%20CSS/18.%20CSS3%20%E9%81%AE%E7%BD%A9.md)

### 03 JavaScript（23 篇）

- [let、var、const的区别](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/03%20JavaScript/01.%20let%E3%80%81var%E3%80%81const%E7%9A%84%E5%8C%BA%E5%88%AB.md)
- [值和引用](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/03%20JavaScript/02.%20%E5%80%BC%E5%92%8C%E5%BC%95%E7%94%A8.md)
- [包装类型](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/03%20JavaScript/03.%20%E5%8C%85%E8%A3%85%E7%B1%BB%E5%9E%8B.md)
- [数据类型的转换_压缩](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/03%20JavaScript/04.%20%E6%95%B0%E6%8D%AE%E7%B1%BB%E5%9E%8B%E7%9A%84%E8%BD%AC%E6%8D%A2_%E5%8E%8B%E7%BC%A9.md)
- [运算符](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/03%20JavaScript/05.%20%E8%BF%90%E7%AE%97%E7%AC%A6.md)
- [原型和原型链](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/03%20JavaScript/06.%20%E5%8E%9F%E5%9E%8B%E5%92%8C%E5%8E%9F%E5%9E%8B%E9%93%BE.md)
- [执行栈和执行上下文](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/03%20JavaScript/07.%20%E6%89%A7%E8%A1%8C%E6%A0%88%E5%92%8C%E6%89%A7%E8%A1%8C%E4%B8%8A%E4%B8%8B%E6%96%87.md)
- [作用域和作用域链](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/03%20JavaScript/08.%20%E4%BD%9C%E7%94%A8%E5%9F%9F%E5%92%8C%E4%BD%9C%E7%94%A8%E5%9F%9F%E9%93%BE.md)
- [this指向](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/03%20JavaScript/09.%20this%E6%8C%87%E5%90%91.md)
- [闭包（新）](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/03%20JavaScript/10.%20%E9%97%AD%E5%8C%85%EF%BC%88%E6%96%B0%EF%BC%89.md)
- [DOM 事件的传播机制](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/03%20JavaScript/11.%20DOM%20%E4%BA%8B%E4%BB%B6%E7%9A%84%E4%BC%A0%E6%92%AD%E6%9C%BA%E5%88%B6.md)
- [阻止事件默认行为](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/03%20JavaScript/12.%20%E9%98%BB%E6%AD%A2%E4%BA%8B%E4%BB%B6%E9%BB%98%E8%AE%A4%E8%A1%8C%E4%B8%BA.md)
- [递归](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/03%20JavaScript/13.%20%E9%80%92%E5%BD%92.md)
- [浮点数精度问题](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/03%20JavaScript/14.%20%E6%B5%AE%E7%82%B9%E6%95%B0%E7%B2%BE%E5%BA%A6%E9%97%AE%E9%A2%98.md)
- [严格模式](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/03%20JavaScript/15.%20%E4%B8%A5%E6%A0%BC%E6%A8%A1%E5%BC%8F.md)
- [垃圾回收与内存泄漏](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/03%20JavaScript/16.%20%E5%9E%83%E5%9C%BE%E5%9B%9E%E6%94%B6%E4%B8%8E%E5%86%85%E5%AD%98%E6%B3%84%E6%BC%8F.md)
- [WeakSet 和 WeakMap](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/03%20JavaScript/17.%20WeakSet%20%E5%92%8C%20WeakMap.md)
- [深浅拷贝](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/03%20JavaScript/18.%20%E6%B7%B1%E6%B5%85%E6%8B%B7%E8%B4%9D.md)
- [函数柯里化](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/03%20JavaScript/19.%20%E5%87%BD%E6%95%B0%E6%9F%AF%E9%87%8C%E5%8C%96.md)
- [Node的事件循环](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/03%20JavaScript/20.%20Node%E7%9A%84%E4%BA%8B%E4%BB%B6%E5%BE%AA%E7%8E%AF.md)
- [eval](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/03%20JavaScript/21.%20eval.md)
- [尺寸和位置](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/03%20JavaScript/22.%20%E5%B0%BA%E5%AF%B8%E5%92%8C%E4%BD%8D%E7%BD%AE.md)
- [更多知识](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/03%20JavaScript/23.%20%E6%9B%B4%E5%A4%9A%E7%9F%A5%E8%AF%86.md)

### 04 Promise（16 篇）

- [Promise基础](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/04%20Promise/01.%20Promise%E5%9F%BA%E7%A1%80.md)
- [Promise的链式调用](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/04%20Promise/02.%20Promise%E7%9A%84%E9%93%BE%E5%BC%8F%E8%B0%83%E7%94%A8.md)
- [Promise的静态方法](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/04%20Promise/03.%20Promise%E7%9A%84%E9%9D%99%E6%80%81%E6%96%B9%E6%B3%95.md)
- [async和await](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/04%20Promise/04.%20async%E5%92%8Cawait.md)
- [Promise相关面试题](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/04%20Promise/05.%20Promise%E7%9B%B8%E5%85%B3%E9%9D%A2%E8%AF%95%E9%A2%98.md)
- [手写Promise-介绍](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/04%20Promise/06.%20%E6%89%8B%E5%86%99Promise-%E4%BB%8B%E7%BB%8D.md)
- [手写Promise-实现状态的变化](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/04%20Promise/07.%20%E6%89%8B%E5%86%99Promise-%E5%AE%9E%E7%8E%B0%E7%8A%B6%E6%80%81%E7%9A%84%E5%8F%98%E5%8C%96.md)
- [手写Promise-创建then函数](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/04%20Promise/08.%20%E6%89%8B%E5%86%99Promise-%E5%88%9B%E5%BB%BAthen%E5%87%BD%E6%95%B0.md)
- [手写Promise-执行队列](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/04%20Promise/09.%20%E6%89%8B%E5%86%99Promise-%E6%89%A7%E8%A1%8C%E9%98%9F%E5%88%97.md)
- [手写Promise-遍历执行队列](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/04%20Promise/10.%20%E6%89%8B%E5%86%99Promise-%E9%81%8D%E5%8E%86%E6%89%A7%E8%A1%8C%E9%98%9F%E5%88%97.md)
- [手写Promise-完成核心代码](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/04%20Promise/11.%20%E6%89%8B%E5%86%99Promise-%E5%AE%8C%E6%88%90%E6%A0%B8%E5%BF%83%E4%BB%A3%E7%A0%81.md)
- [手写Promise-catch和finally](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/04%20Promise/12.%20%E6%89%8B%E5%86%99Promise-catch%E5%92%8Cfinally.md)
- [手写Promise-resolve和reject](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/04%20Promise/13.%20%E6%89%8B%E5%86%99Promise-resolve%E5%92%8Creject.md)
- [手写Promise-all](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/04%20Promise/14.%20%E6%89%8B%E5%86%99Promise-all.md)
- [手写Promise-allSettled](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/04%20Promise/15.%20%E6%89%8B%E5%86%99Promise-allSettled.md)
- [手写Promise-race](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/04%20Promise/16.%20%E6%89%8B%E5%86%99Promise-race.md)

### 05 浏览器（18 篇）

- [浏览器渲染流程-水印](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/05%20%E6%B5%8F%E8%A7%88%E5%99%A8/01.%20%E6%B5%8F%E8%A7%88%E5%99%A8%E6%B8%B2%E6%9F%93%E6%B5%81%E7%A8%8B-%E6%B0%B4%E5%8D%B0.md)
- [资源提示关键词](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/05%20%E6%B5%8F%E8%A7%88%E5%99%A8/02.%20%E8%B5%84%E6%BA%90%E6%8F%90%E7%A4%BA%E5%85%B3%E9%94%AE%E8%AF%8D.md)
- [浏览器的组成部分](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/05%20%E6%B5%8F%E8%A7%88%E5%99%A8/03.%20%E6%B5%8F%E8%A7%88%E5%99%A8%E7%9A%84%E7%BB%84%E6%88%90%E9%83%A8%E5%88%86.md)
- [浏览器离线存储概述](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/05%20%E6%B5%8F%E8%A7%88%E5%99%A8/04.%20%E6%B5%8F%E8%A7%88%E5%99%A8%E7%A6%BB%E7%BA%BF%E5%AD%98%E5%82%A8%E6%A6%82%E8%BF%B0.md)
- [WebSQL](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/05%20%E6%B5%8F%E8%A7%88%E5%99%A8/05.%20WebSQL.md)
- [IndexedDB](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/05%20%E6%B5%8F%E8%A7%88%E5%99%A8/06.%20IndexedDB.md)
- [File API](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/05%20%E6%B5%8F%E8%A7%88%E5%99%A8/07.%20File%20API.md)
- [浏览器缓存](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/05%20%E6%B5%8F%E8%A7%88%E5%99%A8/08.%20%E6%B5%8F%E8%A7%88%E5%99%A8%E7%BC%93%E5%AD%98.md)
- [跨标签页通信概述](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/05%20%E6%B5%8F%E8%A7%88%E5%99%A8/09.%20%E8%B7%A8%E6%A0%87%E7%AD%BE%E9%A1%B5%E9%80%9A%E4%BF%A1%E6%A6%82%E8%BF%B0.md)
- [BroadCast实现跨标签页通信](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/05%20%E6%B5%8F%E8%A7%88%E5%99%A8/10.%20BroadCast%E5%AE%9E%E7%8E%B0%E8%B7%A8%E6%A0%87%E7%AD%BE%E9%A1%B5%E9%80%9A%E4%BF%A1.md)
- [ServiceWorker实现跨标签页通信](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/05%20%E6%B5%8F%E8%A7%88%E5%99%A8/11.%20ServiceWorker%E5%AE%9E%E7%8E%B0%E8%B7%A8%E6%A0%87%E7%AD%BE%E9%A1%B5%E9%80%9A%E4%BF%A1.md)
- [storage实现跨标签页通信](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/05%20%E6%B5%8F%E8%A7%88%E5%99%A8/12.%20storage%E5%AE%9E%E7%8E%B0%E8%B7%A8%E6%A0%87%E7%AD%BE%E9%A1%B5%E9%80%9A%E4%BF%A1.md)
- [SharedWorker实现跨标签页通信](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/05%20%E6%B5%8F%E8%A7%88%E5%99%A8/13.%20SharedWorker%E5%AE%9E%E7%8E%B0%E8%B7%A8%E6%A0%87%E7%AD%BE%E9%A1%B5%E9%80%9A%E4%BF%A1.md)
- [IndexedDB实现跨标签页通信](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/05%20%E6%B5%8F%E8%A7%88%E5%99%A8/14.%20IndexedDB%E5%AE%9E%E7%8E%B0%E8%B7%A8%E6%A0%87%E7%AD%BE%E9%A1%B5%E9%80%9A%E4%BF%A1.md)
- [cookie实现跨标签页通信](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/05%20%E6%B5%8F%E8%A7%88%E5%99%A8/15.%20cookie%E5%AE%9E%E7%8E%B0%E8%B7%A8%E6%A0%87%E7%AD%BE%E9%A1%B5%E9%80%9A%E4%BF%A1.md)
- [postMessage实现跨标签页通信](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/05%20%E6%B5%8F%E8%A7%88%E5%99%A8/16.%20postMessage%E5%AE%9E%E7%8E%B0%E8%B7%A8%E6%A0%87%E7%AD%BE%E9%A1%B5%E9%80%9A%E4%BF%A1.md)
- [Websocket实现跨标签页通信](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/05%20%E6%B5%8F%E8%A7%88%E5%99%A8/17.%20Websocket%E5%AE%9E%E7%8E%B0%E8%B7%A8%E6%A0%87%E7%AD%BE%E9%A1%B5%E9%80%9A%E4%BF%A1.md)
- [web worker](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/05%20%E6%B5%8F%E8%A7%88%E5%99%A8/18.%20web%20worker.md)

### 06 网络（25 篇）

- [五层网络模型](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/06%20%E7%BD%91%E7%BB%9C/01.%20%E4%BA%94%E5%B1%82%E7%BD%91%E7%BB%9C%E6%A8%A1%E5%9E%8B.md)
- [常见请求方法](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/06%20%E7%BD%91%E7%BB%9C/02.%20%E5%B8%B8%E8%A7%81%E8%AF%B7%E6%B1%82%E6%96%B9%E6%B3%95.md)
- [cookie](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/06%20%E7%BD%91%E7%BB%9C/03.%20cookie.md)
- [cookie和storage](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/06%20%E7%BD%91%E7%BB%9C/04.%20cookie%E5%92%8Cstorage.md)
- [加密](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/06%20%E7%BD%91%E7%BB%9C/05.%20%E5%8A%A0%E5%AF%86.md)
- [jwt](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/06%20%E7%BD%91%E7%BB%9C/06.%20jwt.md)
- [同源策略](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/06%20%E7%BD%91%E7%BB%9C/07.%20%E5%90%8C%E6%BA%90%E7%AD%96%E7%95%A5.md)
- [跨域-代理](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/06%20%E7%BD%91%E7%BB%9C/08.%20%E8%B7%A8%E5%9F%9F-%E4%BB%A3%E7%90%86.md)
- [跨域-CORS](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/06%20%E7%BD%91%E7%BB%9C/09.%20%E8%B7%A8%E5%9F%9F-CORS.md)
- [跨域-JSONP](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/06%20%E7%BD%91%E7%BB%9C/10.%20%E8%B7%A8%E5%9F%9F-JSONP.md)
- [文件上传](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/06%20%E7%BD%91%E7%BB%9C/11.%20%E6%96%87%E4%BB%B6%E4%B8%8A%E4%BC%A0.md)
- [输入url地址后](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/06%20%E7%BD%91%E7%BB%9C/12.%20%E8%BE%93%E5%85%A5url%E5%9C%B0%E5%9D%80%E5%90%8E.md)
- [文件下载](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/06%20%E7%BD%91%E7%BB%9C/13.%20%E6%96%87%E4%BB%B6%E4%B8%8B%E8%BD%BD.md)
- [session](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/06%20%E7%BD%91%E7%BB%9C/14.%20session.md)
- [HTTP缓存协议](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/06%20%E7%BD%91%E7%BB%9C/15.%20HTTP%E7%BC%93%E5%AD%98%E5%8D%8F%E8%AE%AE.md)
- [TCP协议](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/06%20%E7%BD%91%E7%BB%9C/16.%20TCP%E5%8D%8F%E8%AE%AE.md)
- [CSRF攻击](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/06%20%E7%BD%91%E7%BB%9C/17.%20CSRF%E6%94%BB%E5%87%BB.md)
- [XSS攻击](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/06%20%E7%BD%91%E7%BB%9C/18.%20XSS%E6%94%BB%E5%87%BB.md)
- [网络性能优化](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/06%20%E7%BD%91%E7%BB%9C/19.%20%E7%BD%91%E7%BB%9C%E6%80%A7%E8%83%BD%E4%BC%98%E5%8C%96.md)
- [断点续传](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/06%20%E7%BD%91%E7%BB%9C/20.%20%E6%96%AD%E7%82%B9%E7%BB%AD%E4%BC%A0.md)
- [域名和DNS](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/06%20%E7%BD%91%E7%BB%9C/21.%20%E5%9F%9F%E5%90%8D%E5%92%8CDNS.md)
- [SSL、TLS、HTTPS](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/06%20%E7%BD%91%E7%BB%9C/22.%20SSL%E3%80%81TLS%E3%80%81HTTPS.md)
- [HTTP各版本差异](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/06%20%E7%BD%91%E7%BB%9C/23.%20HTTP%E5%90%84%E7%89%88%E6%9C%AC%E5%B7%AE%E5%BC%82.md)
- [WebSocket](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/06%20%E7%BD%91%E7%BB%9C/24.%20WebSocket.md)
- [WebSocket实战](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/06%20%E7%BD%91%E7%BB%9C/25.%20WebSocket%E5%AE%9E%E6%88%98.md)

### 07 工程化（8 篇）

- [CMJ和ESM](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/07%20%E5%B7%A5%E7%A8%8B%E5%8C%96/01.%20CMJ%E5%92%8CESM.md)
- [npx](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/07%20%E5%B7%A5%E7%A8%8B%E5%8C%96/02.%20npx.md)
- [ESLint](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/07%20%E5%B7%A5%E7%A8%8B%E5%8C%96/03.%20ESLint.md)
- [关于webpack的诸多问题](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/07%20%E5%B7%A5%E7%A8%8B%E5%8C%96/04.%20%E5%85%B3%E4%BA%8Ewebpack%E7%9A%84%E8%AF%B8%E5%A4%9A%E9%97%AE%E9%A2%98.md)
- [webpack scope hoisting](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/07%20%E5%B7%A5%E7%A8%8B%E5%8C%96/05.%20webpack%20scope%20hoisting.md)
- [webpack5更新了什么](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/07%20%E5%B7%A5%E7%A8%8B%E5%8C%96/06.%20webpack5%E6%9B%B4%E6%96%B0%E4%BA%86%E4%BB%80%E4%B9%88.md)
- [npm模块安装机制](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/07%20%E5%B7%A5%E7%A8%8B%E5%8C%96/07.%20npm%E6%A8%A1%E5%9D%97%E5%AE%89%E8%A3%85%E6%9C%BA%E5%88%B6.md)
- [模块联邦](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/07%20%E5%B7%A5%E7%A8%8B%E5%8C%96/08.%20%E6%A8%A1%E5%9D%97%E8%81%94%E9%82%A6.md)

### 08 vue（20 篇）

- [组件通信总结](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/08%20vue/01.%20%5Bvue%5D%E7%BB%84%E4%BB%B6%E9%80%9A%E4%BF%A1%E6%80%BB%E7%BB%93.md)
- [虚拟DOM详解](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/08%20vue/02.%20%5Bvue%5D%E8%99%9A%E6%8B%9FDOM%E8%AF%A6%E8%A7%A3.md)
- [v-model](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/08%20vue/03.%20%5Bvue%5Dv-model.md)
- [数据响应原理](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/08%20vue/04.%20%5Bvue%5D%E6%95%B0%E6%8D%AE%E5%93%8D%E5%BA%94%E5%8E%9F%E7%90%86.md)
- [diff](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/08%20vue/05.%20%5Bvue%5Ddiff.md)
- [生命周期详解](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/08%20vue/06.%20%5Bvue%5D%E7%94%9F%E5%91%BD%E5%91%A8%E6%9C%9F%E8%AF%A6%E8%A7%A3.md)
- [你不知道的computed](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/08%20vue/07.%20%5Bvue%5D%E4%BD%A0%E4%B8%8D%E7%9F%A5%E9%81%93%E7%9A%84computed.md)
- [filter过滤器](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/08%20vue/08.%20%5Bvue%5Dfilter%E8%BF%87%E6%BB%A4%E5%99%A8.md)
- [作用域插槽](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/08%20vue/09.%20%5Bvue%5D%E4%BD%9C%E7%94%A8%E5%9F%9F%E6%8F%92%E6%A7%BD.md)
- [过渡和动画](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/08%20vue/10.%20%5Bvue%5D%E8%BF%87%E6%B8%A1%E5%92%8C%E5%8A%A8%E7%94%BB.md)
- [优化](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/08%20vue/11.%20%5Bvue%5D%E4%BC%98%E5%8C%96.md)
- [keep-alive](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/08%20vue/12.%20%5Bvue%5Dkeep-alive.md)
- [长列表优化](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/08%20vue/13.%20%5Bvue%5D%E9%95%BF%E5%88%97%E8%A1%A8%E4%BC%98%E5%8C%96.md)
- [其他API](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/08%20vue/14.%20%5Bvue%5D%E5%85%B6%E4%BB%96API.md)
- [模式和环境变量](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/08%20vue/15.%20%5Bcli%5D%E6%A8%A1%E5%BC%8F%E5%92%8C%E7%8E%AF%E5%A2%83%E5%8F%98%E9%87%8F.md)
- [更多配置](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/08%20vue/16.%20%5Bcli%5D%E6%9B%B4%E5%A4%9A%E9%85%8D%E7%BD%AE.md)
- [更多命令](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/08%20vue/17.%20%5Bcli%5D%E6%9B%B4%E5%A4%9A%E5%91%BD%E4%BB%A4.md)
- [嵌套路由](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/08%20vue/18.%20%E5%B5%8C%E5%A5%97%E8%B7%AF%E7%94%B1.md)
- [路由切换动画](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/08%20vue/19.%20%E8%B7%AF%E7%94%B1%E5%88%87%E6%8D%A2%E5%8A%A8%E7%94%BB.md)
- [导航守卫](../03%20%E7%AC%94%E9%9D%A2%E8%AF%95%E9%A2%98/08%20vue/20.%20%E5%AF%BC%E8%88%AA%E5%AE%88%E5%8D%AB.md)
