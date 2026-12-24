---
disableNunjucks: true
title: "JavaScript 闭包：作用域链、循环定时器与销毁时机"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "03 JavaScript"]
---

# JavaScript 闭包：作用域链、循环定时器与销毁时机

> **合集**：笔面试专题 ｜ **模块**：03 JavaScript ｜ **阅读**：约 19 分钟

闭包是面试里绕不开的题，问法通常固定在三个方向：它是什么、用在哪里、怎么销毁。很多解释把它说成一种高级技术，结果越听越糊。本篇换一个角度，从执行时的现象和作用域链的实现讲起，用断点观察真实的 Closure 对象，再落到循环定时器的经典题与引用释放的做法。

## 你将学到

- 为什么说闭包是现象而不是具体技术
- 作用域链如何在函数定义时确定，与调用位置无关
- 垃圾回收规则如何影响哪些变量会进入闭包
- 在调试器里看到 Closure 对象的实际内容
- 手动创建闭包的唯一方式与两大特征
- 用闭包隔离全局变量污染的方法
- 循环定时器输出相同值的两种修正思路
- 闭包销毁与引用置空的操作时机

## 一、先给结论：闭包是现象

先抛出一句可能和直觉相反的结论：闭包不是一种具体的技术，它只是一种现象。执行函数的时候，只要代码里用到了外部数据，就产生了闭包。换句话说，你不是专门写一段叫闭包的代码，而是在使用外部变量这个动作发生时，闭包现象就自然出现了。

那为什么会有闭包？实现这个现象的机制是作用域链。每个函数在定义时就确定了它的作用域链，函数内部访问一个变量，如果当前作用域里没有，引擎会沿着作用域链向外层找，一直找到全局。这条查找路径让内层函数能够拿到外层函数的局部变量，也正是在这条链上，被引用的变量无法被回收，闭包就形成了。

把两句话合起来看就清楚了：**闭包是使用外部数据这一现象的名字，作用域链是它的实现手段**。理解了作用域链和垃圾回收这两条前置知识，闭包的含义就只剩字面意思：闭是封闭、闭环，包是包裹的空间，合起来可以理解成一个存储被引用变量的封闭空间。

## 二、前置知识一：作用域与作用域链

作用域可以理解为每个函数拥有的独立地盘，函数内部声明的变量默认只在自身体内可见。关键点在于作用域在定义时就确定，不会随着函数的调用位置变化。

```js
const globalName = "全局";

function outer() {
  const outerName = "外层";

  function inner() {
    const innerName = "内层";
    console.log(globalName, outerName, innerName);
  }

  return inner;
}

const fn = outer();
fn();
```

这段代码里，inner 函数内部依次打印三个变量。前两个在 inner 自己的作用域里找不到，就会向外层找：outerName 在 outer 的函数作用域里找到，globalName 在全局作用域里找到，innerName 就在自己身上。按 inner 的定义位置往外的这一串作用域连接起来，就是作用域链。

注意，即使 fn 是在全局作用域里被调用的，它访问 outerName 时也不会去全局找，而是按照定义时的链条回到 outer 的作用域。如果定义时外层没有这个名字，找遍全局就没有了，会返回 undefined 或者抛未定义错误。这就是词法作用域，查找路径在写代码那一刻就定死了。

作用域链还有几个容易被忽略的性质：

1. 函数每次执行都会创建新的执行上下文，但作用域链的父子关系仍然遵照定义位置。
2. 同一层级的多个函数互不共享局部作用域，兄弟函数里面的变量彼此看不见。
3. 内层函数可以使用外层函数的变量和参数，反过来外层看不见内层的局部变量。
4. 函数的参数也属于它的作用域，所以在内层看外层参数也像普通变量一样能拿到。

## 三、前置知识二：垃圾回收与引用

JavaScript 不需要手动释放变量内存，引擎有垃圾回收机制。核心规则并不复杂：一个变量或者对象只要还在被引用，还有可能被访问到，垃圾回收器就不会回收它；当它不再被任何可达的引用指向时，才会在某次回收中被释放。

```js
let alive = { name: "还在使用" };

const holder = {
  ref: alive,
};

console.log(holder.ref.name);

alive = null;

console.log(holder.ref.name);
```

这段代码里 `alive` 和 `holder.ref` 都指向同一个对象。把 `alive` 置为 null 以后，对象并没有消失，因为 `holder.ref` 还引用着它，第二行打印仍然能拿到名字。只有当所有引用都断开，对象才失去可达性，内存才可能被回收。

把这条规则套到函数上：函数执行完毕以后，正常情况下它的局部变量会随着执行上下文销毁而释放。但如果这个函数的局部变量被外部某个仍然活着的函数引用了，相当于有引用指向它，垃圾回收器就不会动它，这个变量就留在内存里。这正是闭包能保住局部变量的原因，也是它可能引起内存占用增加的原因。

从引用关系理解闭包，比死记定义更有用。后面讲销毁闭包、讲哪些变量会进入闭包，都只是这一条规则的推论。

## 四、在断点里看 Closure 对象

光看文字容易抽象，用调试器看一下立刻就有具体画面。准备一段嵌套函数：

```js
function makeCounter() {
  let count = 0;

  return {
    inc() {
      count += 1;
      return count;
    },
    get() {
      return count;
    },
  };
}

const counter = makeCounter();
console.log(counter.inc());
console.log(counter.get());
```

在浏览器打开开发者工具，切到 Sources 面板，在 `count += 1` 那一行左边点击打上断点，再执行页面代码。断点命中时，右侧 Scope 面板里会列出几种作用域，其中一项就是 Closure，展开它能看到 `count: 0`。

这说明什么？说明 makeCounter 这个外层函数早就执行完了，但 `count` 变量并没有销毁。因为返回的 inc 与 get 两个函数都在使用它，引擎为此保留了一块封闭的存储空间，把 count 存进去。每次调用 inc，操作的都是这块空间里的同一个 count，所以计数能持续累加。

如果在断点里继续观察，调用一次 inc 后 count 从 0 变成 1，再调用 get 读到的也是 1。两个方法共享同一个闭包空间，不是各自复制一份。这解释了很多题里为什么两个函数能共享同一个局部变量。

## 五、只有被引用的变量才会进闭包

闭包空间里并不是把外层函数的所有变量都搬进去，只有被内层引用的变量才会被保留。看一个三层嵌套的例子：

```js
function levelOne() {
  let i = 10;
  let j = 20;
  let k = 30;

  function levelTwo() {
    let x = 40;
    let y = 50;

    function levelThree() {
      console.log(i, k, x);
    }

    return levelThree;
  }

  return levelTwo;
}

const levelTwoRef = levelOne();
const levelThreeRef = levelTwoRef();
levelThreeRef();
```

在 levelThree 里打印断点观察 Scope，会看到两个 Closure 层级：

1. 第一层闭包里存的是 i 与 k，j 没有出现，因为 levelThree 没有引用 j。
2. 第二层闭包里存的是 x，y 没有出现，因为没有被引用。
3. 全局作用域里只有 top 层级，没有函数局部变量。

这正好印证了垃圾回收规则：y 从没被内层访问，levelTwo 执行完后它就没有任何引用，可以正常回收；x 被 levelThree 引用了，所以必须留下来。j 也是同理被回收了，尽管它和 i、k 是在同一层声明的。

理解这一点有两个实际好处。第一个是排查内存时知道为什么某些大对象会留在闭包里：谁被引用了谁就留下，检查内层函数用到了哪些外部变量即可。第二个是回答面试题“闭包里存了什么”时能给出具体判断依据，而不是笼统地说存了外层所有变量。

## 六、手动创建闭包：函数里返回函数

函数执行时自动形成的闭包，随着函数结束就会自动释放，不需要开发者操心。真正需要人工控制的场景是手动创建闭包，而手动创建的方式基本只有一种：在函数内部 return 一个函数给外部。

```js
function createFoodBox() {
  const food = "苹果";

  function look() {
    console.log("盒子里是", food);
  }

  return look;
}

const box = createFoodBox();
box();
```

createFoodBox 执行结束后，按普通规则局部变量 food 应该消失，但返回的 look 函数还引用着 food，于是 food 被保留，后面调用 box 仍然能打印出“苹果”。这就是手动把外层局部变量通过内层函数带出来的过程。

再看一个更实用的变体，把对外的操作封装成方法：

```js
function createBankAccount(initial) {
  let balance = initial;

  function deposit(amount) {
    balance += amount;
    return balance;
  }

  function withdraw(amount) {
    if (amount > balance) {
      return "余额不足";
    }
    balance -= amount;
    return balance;
  }

  return {
    deposit,
    withdraw,
  };
}

const account = createBankAccount(100);
console.log(account.deposit(50));
console.log(account.withdraw(30));
console.log(account.deposit(10));
```

这个例子展示了闭包的封装能力：balance 是一个私有变量，外部无法直接读写，只能通过返回的 deposit 和 withdraw 两个函数操作。外部代码没有办法绕过规则直接把余额设成负数，也没法读取到原始变量名。这种通过闭包保护内部状态的做法，在没有私有字段语法之前很常见。

## 七、闭包的两大特征

从手动创建的例子能总结出闭包的两个特征：

第一，外部环境可以访问函数内部的局部变量。本来是 createFoodBox 里的 food，外部拿不到，现在通过返回的 box 函数可以间接使用它。

第二，局部变量不会随着上下文销毁而销毁。函数执行结束后，正常情况下局部变量会被回收，但因为有内层函数引用它，这块变量就一直保存在闭包空间里。

这两条也可以反过来帮助判断闭包是否存在：只要一个内层函数离开了外层函数的执行环境，并且还能访问外层的局部变量，就说明形成了一个不会随外层上下文销毁的引用空间。

还有一个常被拿来对比的问题是：函数参数算不算外部变量？算。参数本质上也是函数作用域里的局部变量，被内层引用时同样会进入闭包空间。常见的防抖、节流函数用到的 timer 变量，就是典型的通过闭包保留状态的例子。

## 八、经典应用：隔离全局变量

早期没有模块系统时，多个脚本共用全局作用域，变量名很容易冲突。用闭包可以模拟私有作用域，避免污染全局。

```js
const utils = (function () {
  const prefix = "[工具]";

  function format(message) {
    return prefix + " " + message;
  }

  function log(message) {
    return format(message);
  }

  return {
    log,
  };
})();

console.log(utils.log("开始处理"));
console.log(typeof prefix);
```

这段代码用立即执行函数（IIFE）创建一个临时函数作用域，prefix 和 format 都定义在函数内部，不会挂到全局对象上。最后只把 log 这一个方法返回出去挂到 utils 变量上。外部既能使用 log，又访问不到 prefix，全局命名空间只多了一个 utils。

如果不用这种写法，等价的结果可能需要把 prefix 和 format 都放在顶层，一下占用两个全局变量，名字还可能与别处的代码冲突。闭包让代码获得了“内部实现细节不对外暴露”的能力，前端历史上很多小型库都是这个结构。

在现代项目里，ES Module 和块级作用域已经承担了大部分隔离职责，但闭包的这种思路并没有过时，例如写一个只暴露特定方法的工厂函数时，依然使用同样的结构。

## 九、经典面试题：循环加定时器

接下来是频率最高的笔试题：

```js
for (var i = 1; i <= 3; i++) {
  setTimeout(function () {
    console.log(i);
  }, 0);
}
```

输出结果不是 1、2、3，而是 4、4、4。原因要分两层看。

第一层是 setTimeout 的异步。定时器回调不会立刻执行，而是等同步代码全部跑完、事件循环空闲后才会依次进入任务队列执行。所以 for 循环会以很快的速度从 i 等于 1 跑到 3，循环结束后 i 自增到 4 才退出。

第二层是 var 的作用域。用 var 声明的 i 属于函数作用域或者全局作用域，三个定时器回调里写的都是同一个变量名 i，它们沿作用域链找到了同一个 i。等回调真正执行时，循环早就结束，这个 i 已经是 4，所以三个函数打印的都是同一个结果。

如果把间隔改成不同时间还能观察到执行顺序：

```js
for (var j = 1; j <= 3; j++) {
  setTimeout(function () {
    console.log("延时", j * 100, "毫秒，输出", j);
  }, j * 100);
}
```

这里的输出顺序是延时 100 到 300 毫秒依次触发，但每次打印出来的变量值都是 4。时间间隔不同只影响回调执行的先后，不影响它们共享同一个变量的事实。

这个例子也解释了为什么有的面试官会问：如果要让输出正确，你能想到几种办法？一种要改变量作用域，另一种要不改变量共享。下面分别展开。

## 十、两种解法：IIFE 与 let

第一种解法是在每次循环里用立即执行函数把当前的 i 传参保存下来：

```js
for (var k = 1; k <= 3; k++) {
  (function (current) {
    setTimeout(function () {
      console.log(current);
    }, 0);
  })(k);
}
```

这里外层 IIFE 在每次循环都会执行一次，接收当时的 k 作为参数。参数 current 属于 IIFE 的函数作用域，每次执行都会创建一个新的作用域和新的 current 变量，值分别是 1、2、3。定时器回调引用的就是各自那次执行的 current，所以输出变成 1、2、3。每个回调都有自己的闭包空间和值，互不影响。

第二种解法是用 ES6 的 let：

```js
for (let m = 1; m <= 3; m++) {
  setTimeout(function () {
    console.log(m);
  }, 0);
}
```

let 声明属于块级作用域，在 for 循环头部声明的 m 每一轮迭代都会创建一个新的绑定，相当于每轮循环都有一个独立的变量。三个定时器回调引用的分别是三轮循环里各自的 m，所以输出 1、2、3。这个写法比 IIFE 简洁，是现代代码里的首选。

如果面试官继续追问，为什么 let 能做到每个迭代独立？可以这样理解：let 的绑定按块创建，每次迭代都会复制上一轮的值到新一轮的绑定中，循环体的 closures 捕获的是当前迭代的绑定。这是词法环境的迭代机制，作用域链的查找仍然是从内层向外层，只是每轮循环都有一个不同的 m 在链上。

再拓展一步，下面这种写法会输出什么？

```js
for (let n = 1; n <= 3; n++) {
  setTimeout(function () {
    console.log(n);
  }, 0);
  n = n + 10;
}
```

在每轮循环体内修改 n，会影响本轮绑定的值，并且下一轮初始化时会从上一轮的值复制，所以打印结果需要按迭代顺序推演，容易出错。实际写代码时不要在 for 循环里同时修改循环变量和让回调捕获它，语义容易混淆。

## 十一、如何销毁闭包

闭包不销毁会不会一直占内存？要分两种情况回答。

第一种，自动形成的闭包随着函数执行结束自动销毁，例如块级作用域里临时定义的函数，在函数执行完就随上下文一起释放，不需要人工处理，也处理不了。

第二种，手动创建的闭包，把内层函数返回出去保存在外部变量上，它就会一直存在，直到这个引用被释放。常见的释放方式是把保存函数的变量设为 null：

```js
function createLogger(tag) {
  let logs = [];

  function log(message) {
    logs.push("[" + tag + "] " + message);
    return logs.length;
  }

  return {
    log,
    getLogs() {
      return logs;
    },
  };
}

let logger = createLogger("订单");

logger.log("创建订单");
console.log(logger.getLogs());

logger = null;
```

把 `logger` 设为 null 后，返回的对象不再有外部引用，对象里保存的两个方法以及它们的闭包空间也跟着不可达，logs 数组和 tag 变量会被垃圾回收。如果这个对象还被别的地方引用，比如挂到了事件监听上、放进了某个数组里，单纯把 logger 置空还不够，需要把所有外部引用一并断开。

另外要说明的是，置空只是解除引用，真正的内存回收由引擎在合适的时机完成，不能立刻通过某个接口强制执行。在调试时可以在 DevTools 的 Memory 面板拍快照，对比置空前后对象数量变化，验证引用是否释放。

## 十二、引用链上的常见隐患

理解了销毁时机，就能识别一些典型的隐患写法。

隐患一，定时器里长期引用大对象。例如把一个大数组闭包到定时器回调里，但定时器没有清理，习惯性 `clearInterval` 忘写，结果每次触发都在用数据，数据也一直被保留。解决办法是只要定时器任务结束，就调用 clearInterval 清除，并把定时器标识变量保持在可访问的作用域里。

隐患二，事件监听注册在长生命周期元素上，回调闭包了大对象。元素还在文档里，回调就还在，闭包里的数据也就释放不了。处理方式是在组件销毁或元素不再需要时调用 removeEventListener，传入与注册时同一个函数引用。注意用 bind 或箭头函数每次都会产生新函数，解绑时要保存住注册时的那个引用。

隐患三，闭包捕获了函数的参数对象或循环变量，但后续不再需要。这不会造成逻辑错误，但内存占用可能比预期大。可以让操作尽量返回一个新值然后置空引用，或者在函数结束后把不再使用的外层变量设为 null。

回到面试题“如何销毁闭包”的标准答法：手动创建的闭包通过把引用的变量置为 null 来切断引用链，让垃圾回收器自动回收；自动形成的闭包随函数执行结束自动释放。需要补充的是，如果有多个引用指向闭包函数，要把所有引用都断开。

## 十三、异步回调与事件监听里的闭包

闭包不只出现在循环题里，日常代码中的异步回调、事件处理、防抖节流都是闭包的常见落地场景。下面看一个防抖工具的简化写法：

```js
function debounce(fn, wait) {
  let timer = null;

  return function debounced(...args) {
    if (timer) {
      clearTimeout(timer);
    }
    timer = setTimeout(function () {
      fn.apply(this, args);
    }, wait);
  };
}
```

debounce 内部声明的 timer 被返回的 debounced 函数引用，每次调用 debounced 读写的都是同一个 timer，所以能够判断上次是否还在等待、需要先清除。即使 debounce 已经执行完，timer 依然保存在闭包空间里，不会被回收。这就是手动创建闭包的一个典型用途：让函数拥有可持久的状态。

再看一个点击计数器的例子：

```js
function bindCounter() {
  let count = 0;
  const button = document.getElementById("counter-btn");

  button.addEventListener("click", function () {
    count += 1;
    button.textContent = "已点击 " + count + " 次";
  });
}

bindCounter();
```

事件回调引用外层函数的 count 和 button。点击事件触发时，回调仍然能拿到 count，并且每次累加的都是同一份存储。如果页面里把这个按钮移除，但事件监听没有解绑，监听器和闭包可能随着按钮一起留在内存里，具体是否回收取决于引擎对 DOM 节点的引用处理，稳妥的做法是手工解绑。

这些例子的共同点是：需要跨多次函数执行保留状态，同时又不希望把这个状态暴露到外部全局，闭包正好满足这两个条件。注意它们都不需要你去刻意创建什么，而是在写回调时自然形成了闭包，这也是为什么开头说闭包是一种现象。

## 十四、答题模板：三问三答

面对“谈谈你对闭包的理解”这类开放题，可以按三段组织答案：

第一段讲定义。闭包是一种现象，当内层函数使用外部作用域（外层函数或全局）的变量时，即使外层函数已经执行结束，这些被引用的变量依然被保留在内存中，内层函数可以继续访问。实现它的机制是词法作用域下的作用域链。

第二段讲应用。闭包常用于封装私有变量、隔离全局命名空间、让函数拥有持久状态、处理循环变量的捕获问题，以及实现防抖节流这类需要记住上次状态的工具函数。

第三段讲销毁。自动形成的闭包随上下文销毁释放，手动创建的闭包通过把外部引用置为 null 断开引用链，并在需要时清除定时器与事件监听。需要注意哪些变量会进入闭包只取决于是否被内层引用。

这个模板把是什么、用在哪、怎么释放三件事说完整，基本覆盖了面试官想听的点。

## 十五、立即执行函数的几种实用变体

前面用 IIFE 做过工具库封装，实际上它还有几种常见变体，背后都是同一个闭包原理。

第一种是带初始化的模块，在返回对象之前先执行一次初始化逻辑：

```js
const store = (function () {
  const data = {};
  let version = 1;

  function get(key) {
    return data[key];
  }

  function set(key, value) {
    data[key] = value;
    version += 1;
  }

  set("ready", true);

  return {
    get,
    set,
    getVersion() {
      return version;
    },
  };
})();

console.log(store.get("ready"));
store.set("name", "demo");
console.log(store.getVersion());
console.log(typeof data);
```

外层函数只执行一次，初始化动作也只跑一次。返回的 get、set、getVersion 三个方法共享同一份 data 和 version，外部代码只能通过它们访问数据，无法直接改内部结构。这种写法在早期 jQuery 插件里很常见，也是单例模式的简单实现。

第二种是只允许执行一次的函数包装：

```js
function once(fn) {
  let called = false;
  let result;

  return function wrapper(...args) {
    if (called) {
      return result;
    }
    called = true;
    result = fn.apply(this, args);
    return result;
  };
}

const init = once(function (name) {
  console.log("初始化", name);
  return "完成";
});

console.log(init("第一次调用"));
console.log(init("第二次调用"));
```

once 接收一个函数，返回的包装函数引用外层的 called 和 result 两个变量。第一次调用时把 called 设为 true 并保存返回值，之后所有调用直接返回保存的结果，原函数不会再次执行。登录初始化、埋点上报、单次授权这类场景常用这个模式，核心状态就是靠闭包保留下来的。

第三种是重试包装，允许失败后再次执行直到成功：

```js
function createRetry(fn, maxTimes) {
  let times = 0;

  return function attempt(...args) {
    times += 1;
    const value = fn.apply(this, args);
    if (value === "失败" && times < maxTimes) {
      return "重试中，当前第 " + times + " 次";
    }
    return times >= maxTimes ? "达到上限" : value;
  };
}

const tryPay = createRetry(function () {
  return "成功";
}, 3);

console.log(tryPay());
console.log(tryPay());
```

这里 times 在两次调用之间持续累加，同样依赖闭包保留状态。如果把 times 放在包装函数内部每次执行重新声明，计数就永远不会累计，这个对比可以帮助理解闭包在状态持久化上的作用。

## 十六、多个实例之间闭包互不干扰

同一个外层函数执行多次时，每次调用都会创建独立的执行上下文和新的闭包空间。下面的例子很容易在面试中被问到：

```js
function makeCounter() {
  let count = 0;

  return function () {
    count += 1;
    return count;
  };
}

const counterA = makeCounter();
const counterB = makeCounter();

console.log(counterA());
console.log(counterA());
console.log(counterB());
```

输出是 1、2、1。counterA 与 counterB 来自同一个函数的不同调用，各自拥有一份 count，操作 A 不会影响 B。这也说明了闭包保存的是每次调用时创建的环境，而不是函数本身共用的唯一空间。

如果改成在返回的函数外面再嵌套一层共享对象，就能让实例之间共享状态：

```js
function createSharedCounter() {
  let shared = 0;

  function build() {
    return function () {
      shared += 1;
      return shared;
    };
  }

  return build;
}

const builder = createSharedCounter();
const first = builder();
const second = builder(["first"]);

console.log(first());
console.log(second());
```

这里 shared 定义在 createSharedCounter 里，两个由同一个 builder 创建的函数都引用它，所以共享递增，输出 1 和 2。同样的语法结构，只改变变量声明的位置，共享与独立的性质就变了。判断题目时先找到被引用的局部变量是在哪一层声明的，再看引用的函数是不是同一次外层调用产生的。

## 十七、缓存与节流中的闭包

工具函数经常用闭包维护一份内部缓存，避免重复计算。下面是一个简单的记忆化实现：

```js
function memoize(fn) {
  const cache = new Map();

  return function memoized(key) {
    if (cache.has(key)) {
      return cache.get(key);
    }
    const value = fn(key);
    cache.set(key, value);
    return value;
  };
}

const square = memoize(function (num) {
  console.log("计算一次", num);
  return num * num;
});

console.log(square(4));
console.log(square(4));
console.log(square(5));
```

第一次调用 square(4) 时缓存里没有结果，执行原函数并存入 Map；第二次调用同一个键直接返回缓存值，不再执行原函数。cache 在 memoize 执行结束后仍然活着，只因为返回的函数引用它。这就是手动闭包保存内部状态的另一个典型用法。

节流函数的写法稍有不同，需要同时记录上次执行的时间戳：

```js
function throttle(fn, interval) {
  let lastTime = 0;

  return function throttled() {
    const now = Date.now();
    if (now - lastTime < interval) {
      return;
    }
    lastTime = now;
    fn.apply(this, arguments);
  };
}

const onScroll = throttle(function (tag) {
  console.log("触发滚动处理", tag);
}, 500);

onScroll("第一次");
onScroll("第二次");
```

两次相邻调用如果间隔小于 500 毫秒，第二次会被忽略。lastTime 是闭包里的局部变量，不会暴露出去，也不会在每次调用时重置。点击防抖同理，只是判断逻辑换成清除上一次定时器。把防抖、节流、once、memoize 放在一起看，会发现它们共同点都是把状态藏在外层函数里，通过返回函数对外提供行为。

## 十八、手动释放闭包的实操步骤

当一段逻辑确实需要长时间持有大块数据时，除了置空变量，还可以按下面的步骤系统处理：

1. 找到持有闭包的变量，确认它在哪些地方被引用，例如是否同时挂到了事件监听、全局对象或定时器里。
2. 在不再需要时清除相关异步任务，定时器用 clearTimeout 或 clearInterval，事件监听用 removeEventListener 并传入注册时的同一函数引用。
3. 把所有指向闭包函数的外部变量设置为 null，必要时把包含它的容器数组或对象上的属性也删除。
4. 用浏览器开发者工具的 Memory 面板拍两次快照，比较对象是否还可达。

第四步不需要每次都用，但在怀疑内存持续上涨时很有效。先拍一次基线快照，执行一组可能产生闭包的操作，再拍一次，筛选与新对象相关的构造函数，看数量是否一直增长且不回落。如果对象数量随操作次数线性增加且 GC 后不下降，就要顺着引用链检查哪个闭包没断开。

有一个常见的误区需要澄清：设置 `obj = null` 不一定马上回收内存，还要确认没有其他引用。例如同一个函数被 return 出去后又赋给了全局数组，那么只清空一个变量是不够的。闭包的存活取决于引用可达性，而不是开发者主观上是否觉得不用了。理解这条规则之后，无论是答题还是排查，都能回到引用关系本身去找答案。

还有一个细微的边界，被闭包引用的变量不能通过 delete 删除来释放，delete 只对属性有效，对词法环境里的绑定不起作用。要让闭包释放外部变量，只能让引用闭包的函数本身被垃圾回收，或者不再存在指向这些绑定的可达路径。这也解释了为什么说销毁闭包的正确方式是断开对闭包函数的外部引用，而不是去操作它内部保存的变量。

## 常见坑

- **以为闭包是特意写出的语法**：它是使用外部变量时自然产生的现象，不是某个专门的关键字或语句。
- **以为外层所有变量都进闭包**：只有被内层函数实际引用的变量才会保留，未被引用的可以正常回收。
- **在 for 循环里用箭头函数直接捕获 var**：箭头函数也受作用域规则约束，注册时捕获的仍是共享变量，得不到每轮独立值。
- **把内层函数返回出去后忘了有多处引用**：只把其中一个变量置空，其他引用还在时闭包不会释放。
- **事件监听用匿名函数注册后又想解绑**：匿名函数没有保留引用，无法正确移除，应保存函数引用再传入。
- **定时器闭包了大对象却从不清理**：即使逻辑上不再需要数据，未清理的定时器会让闭包持续存活。
- **IIFE 里漏传当前循环变量**：立即执行函数要接收并保存当次的值，否则拿到的仍是外部共享变量。
- **在闭包里修改外部变量误以为所有调用互不影响**：同一闭包空间里的变量是共享的，多个内层函数操作的是同一份存储。

## 面试官会问什么

**问：闭包是什么？**  
答：闭包是内层函数访问了外层作用域的变量时产生的一种现象，它通过作用域链实现，使得外层函数执行结束后，被内层引用的变量依然保留在内存里，内层函数可以继续访问和修改。

**问：为什么说闭包是现象而不是技术？**  
答：因为不需要专门的语法，只要函数内部使用了外部数据，闭包就自然存在。真正决定它行为的是词法作用域的作用域链查找规则和垃圾回收的可达性规则。

**问：循环加 setTimeout 为什么输出相同值？怎么改？**  
答：var 声明的循环变量被所有回调共享，回调异步执行时循环已经结束，变量值是最终值。可以在每次循环用立即执行函数传参保存当轮的值，或者把 var 改成 let，让每轮迭代生成独立的块级绑定。

**问：闭包里的局部变量什么时候会被回收？**  
答：自动形成的闭包随函数执行结束释放；手动返回函数形成的闭包在外部引用全部断开后变成不可达，等待垃圾回收器回收。可以通过把外部变量置为 null 并清理定时器与事件监听来断引用。

**问：闭包有哪些实际应用场景？**  
答：封装私有状态、隔离全局变量、让函数保留跨调用的状态、修复循环变量捕获问题，以及实现防抖、节流、缓存函数等工具。它们都依赖闭包保留外部变量而不污染全局的特性。

## 总结

闭包的本质可以用三句话记住：第一，它是函数使用外部变量的现象，不是专门的技术；第二，它的实现依赖作用域链，函数定义时查找路径就确定了，只有被引用的变量才会留在闭包空间里；第三，它的表现形式是局部变量不会随外层上下文销毁，手动创建靠函数返回函数，手动销毁靠断开外部引用。把断点观察 Closure 对象、循环定时器两种解法、防抖保留状态这三个例子写一遍，闭包的世界就清楚了。

⬅️ 上一篇：[this指向](/2026/12/05/duiyi/1693-interview-m03-009/) ｜ 下一篇：[DOM 事件的传播机制](/2026/12/05/duiyi/1695-interview-m03-011/) ➡️ ｜ 返回模块 ｜ 所属合集
