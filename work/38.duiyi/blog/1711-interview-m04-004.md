---
disableNunjucks: true
title: "async 与 await 精讲：返回值规则、await 等待机制与循环表白实战"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "04 Promise"]
---

# async 与 await 精讲：返回值规则、await 等待机制与循环表白实战

> **合集**：笔面试专题 ｜ **模块**：04 Promise ｜ **阅读**：约 30 分钟

Promise 的 then 链已经能把异步写顺，但一层层回调仍然绕不开。ES7 带来的 async 与 await 把异步代码写成了接近同步的顺序形式：函数前加一个标记，等待处加一个关键字，返回值和异常处理都有固定规则。这篇把这两个关键字的语义、返回值约定、try-catch 改写方式讲透，再用循环表白的实战把串行异步写一遍。

## 你将学到

- Promise 到底解决了什么、没解决什么，以及为什么异步语法只能由官方推出
- async 可以标记的四种函数形式，以及被标记函数一定返回 Promise 的规则
- async 函数的四类返回值：空返回、普通值、内部 Promise、抛出异常分别对应什么状态
- await 的等待语义，为什么它必须写在 async 函数内部
- 用 try-catch 接管被拒绝的 Promise，以及 delay 工具函数的封装
- 循环表白的串行写法，以及 for 循环漏写 await 和 forEach 回调里写 async 的后果
- 远程取数据与定时输出两个练习，对比 then 链与 async/await 两种写法

## 一、Promise 的两大功绩与异步模型的统一

在夸 async/await 之前，先给 Promise 一个公正的评价。很多人以为 Promise 消除了回调，其实没有。`new Promise((resolve, reject) => {})` 里面的执行器本身就是一个回调，`.then(() => {})` 里传的也是回调。只要还在传函数进去让别人在合适的时机调用，回调这个形式就没有消失。

Promise 真正的功绩有两个。第一个是用链式调用消除了回调地狱。过去多个异步任务要按顺序执行，只能一层层往回调里套，缩进越来越深，错误也没法统一处理；Promise 把每个异步结果包装成一个对象，`.then` 返回新的 Promise，调用可以一直平铺写下去，失败还可以统一交给最后的 `.catch`。

第二个功绩更隐蔽：它把所有异步场景统一成了同一种模型。计时器、网络请求、事件监听、动画帧，原来各有各的写法；Promise 出现以后，它们都可以被包装成“一个将来会完成的任务”，有 pending、fulfilled、rejected 三种状态，有 then、catch、finally 这些统一的方法。统一的好处在于语言层面终于能针对“异步任务”这几个字设计新语法。

这一点解释了为什么 async/await 只能由官方推出。Promise 本身是社区规范，Promise A+ 就是民间约定出来的，谁都可以照着实现一个库；但 `async` 和 `await` 是两个关键字，要让引擎在解析代码时认出来并且改变执行流程，只有语言规范制定方才能做。既然所有异步都已经被统一成 Promise，官方顺理成章地在 ES7（2016 年）推出了这两个关键字，让异步代码彻底不再需要手写回调。

## 二、async 标记函数：四种写法都合法

async 是 asynchronous 的缩写，写法是把 `async` 放在函数关键字或参数列表前面。普通函数声明、函数表达式、箭头函数、立即执行函数都可以被标记：

```js
async function m1() {}
const m2 = async function () {};
const m3 = async () => {};
(async function () {
  console.log("异步立即执行函数");
})();
```

四种写法的共同点是函数前面多了 async 关键字，调用方式不变。立即执行函数那种写法比较特殊，`async function () {}` 外面必须用小括号把整个函数表达式包起来，后面再跟一对小括号调用，否则解析器会把它当函数声明，函数声明后面直接跟小括号是语法错误。

被 async 标记之后，函数只有一个必须记住的行为：它一定返回一个 Promise。不管函数体里有没有 return，不管 return 的是什么，调用处拿到的永远是 Promise 对象。这一点和普通函数截然不同，普通函数返回什么就是什么，异步函数返回的是“这个函数执行结果”的容器。

```js
async function m1() {}
console.log(m1());          // Promise { <fulfilled>: undefined }

async function m2() {
  return 123;
}
console.log(m2());          // Promise { <fulfilled>: 123 }
```

注意这里打印出来的状态已经是 fulfilled，而不是 pending。原因是函数体里没有任何等待，调用的一瞬间函数就同步执行完了，返回值直接决定了 Promise 的结果。只有函数体内部出现 await 且等待的任务还没完成时，调用处拿到的 Promise 才处于 pending 状态。很多人把 async 函数和“一定会等一会儿”画等号，这是误解。

还有一个使用细节：async 函数里的 this、arguments、new.target 与普通函数保持同样的绑定规则。箭头函数本身没有自己的 this，标记 async 之后的箭头函数同样继承外层 this；普通 async 函数被作为对象方法调用时，this 依然指向调用它的对象。不要把 async 当成改变了函数绑定行为的修饰符。

## 三、async 函数的返回值规则

async 函数的返回值可以分成四类情况来记，弄明白这四类，后面的题目和业务代码都不会出错。

第一类，没有 return 语句。函数执行完默认返回 undefined，async 把它包装成一个已经成功完成、数据为 undefined 的 Promise，等价于 `Promise.resolve(undefined)`。第二类，return 了一个普通值。这个值成为 Promise 成功的数据，等价于 `Promise.resolve(value)`。第三类，return 了一个 Promise。外层返回的 Promise 会跟随内部这个 Promise 的状态和数据，内部成功外层成功，内部失败外层失败，数据保持一致。第四类，函数体里抛出异常。异常不会直接冒泡到调用处，而是被 async 函数捕获，变成返回 Promise 的失败状态，失败原因就是抛出的那个值。

用一个可以直接运行的例子把四类都验证一遍：

```js
async function r1() {}
async function r2() {
  return 123;
}
async function r3() {
  return new Promise((resolve) => resolve("内部 Promise 的数据"));
}
async function r4() {
  throw new Error("函数体抛出的错误");
}

r1().then((value) => console.log("r1", value));            // r1 undefined
r2().then((value) => console.log("r2", value));            // r2 123
r3().then((value) => console.log("r3", value));            // r3 内部 Promise 的数据
r4().catch((reason) => console.log("r4", reason.message)); // r4 函数体抛出的错误
```

第三类值得多说一句。有人会问，既然 return 一个 Promise 时外面会跟着内部走，那还要 `async` 标记干什么。标记仍然有意义：它保证了无论函数怎么写，调用方拿到的都是 Promise，可以统一用 then 或 await 处理；同时函数体里才能写 await。如果去掉标记直接 return 一个 Promise，调用方也能拿到 Promise，但函数内部就不能等待了，而且一旦有人改成 return 普通值，调用方就会突然拿到非 Promise，接口约定被破坏。

第四类也很关键。`throw` 在 async 函数里等价于 reject。这带来一个很自然的写法：在 async 函数里做参数校验，不合法就直接 `throw new Error("...")`，调用方统一在 catch 里处理，不用每个分支都返回错误对象。但要注意，如果这个 async 函数被调用时外面既没有 await 也没有 catch，这个失败会变成未处理的 Promise 拒绝，浏览器控制台会报错，所以调用方一定要接住。

## 四、await 的等待语义

await 的作用是等待一个 Promise 完成，等它完成之后，整个 await 表达式的值就是它成功时的数据。写成最直白的形式：

```js
async function test() {
  const data = await new Promise((resolve) => resolve(11));
  console.log(data); // 11
}
test();
```

代码执行到 await 这一行时，如果右边的 Promise 还在 pending，函数会暂停在这里，把控制权交回给调用方，等 Promise 完成后从暂停处继续执行，并把数据赋给 data。这里“暂停”只是这个 async 函数自身的暂停，调用它的那段同步代码并不会被卡住，这是理解后面所有题目的关键。

第一条重要规则是：await 必须写在 async 函数内部。写在普通函数里，解析阶段就会直接抛语法错误 `SyntaxError: await is only valid in async function`。原因在于“等待”这件事意味着当前任务本身也是异步的：我要等前一个任务完成后才能接着做，那我自己当然得是一个异步任务，否则整个调用链就是同步的，没法被事件循环调度。这和链式调用里的规则是同一个逻辑，后面的 Promise 想继续，前面的 Promise 必须先处在异步体系里。顶层作用域直接写 await 在早期版本会报错，后来模块的顶层 await 才被逐步支持，在 class 方法或普通函数里仍然必须先用 async 标记。

第二条规则是：等待的不是 Promise 会自动包装。写 `await 1`，引擎会把它当作 `await Promise.resolve(1)` 处理，结果仍然是 1。写 `await "hello"` 结果就是 "hello"。所以 await 后面并不挑类型，任何值都能等，只是非 Promise 会被当作已经完成的任务，但“让出执行栈、把后续代码放进微任务”这个动作依然会发生，这一点在面试题里经常考。

第三条规则是：被等待的 Promise 如果失败，await 会把这个失败以抛出异常的形式抛到当前位置。这就意味着处理失败的方式从 Promise 的 `.catch` 换成了 try-catch。看下面这段对比就清楚了：

```js
function mockRequest(url) {
  return new Promise((resolve, reject) => {
    if (url) {
      resolve(`来自 ${url} 的数据`);
    } else {
      reject(new Error("缺少请求地址"));
    }
  });
}

async function load(url) {
  try {
    const res = await mockRequest(url);
    console.log("成功", res);
  } catch (err) {
    console.log("失败", err.message);
  }
}

load("/api/user"); // 成功 来自 /api/user 的数据
load("");          // 失败 缺少请求地址
```

try 块里的 await 如果等来的是 fulfilled，就走正常分支；等来的是 rejected，这个异常会被 catch 接住。这样异步失败和同步 throw 的处理方式就统一了，不用再写 then 加 catch 两个回调。

需要提醒的是，async/await 没有任何功能上的实质变化，它就是把 Promise 的 then 写法换了一种更舒服的表达。源稿里打了个比方，这叫语法糖：像糖一样，没有营养但吃着舒服。觉得它难，本质是 Promise 没理解透，只要清楚 await 后面的代码其实都进了 then 的回调，async 只是让函数返回 Promise，它就特别简单。

## 五、用 try-catch 接管异步失败

在 Promise 时代，失败处理被拆成两个位置：成功写一个回调传给 then，失败再写一个回调传给 catch。多个异步任务串起来的时候，每一节的失败可能被中间的错误处理吞掉，也可能漏写导致未捕获。换成 async/await 后，失败处理回到熟悉的 try-catch 结构，同步代码和异步代码放在同一个 try 块里，任何一步 throw 或者 reject 都会被同一个 catch 接住。

```js
async function fetchProfile() {
  try {
    const user = await mockRequest("/api/user");
    const detail = await mockRequest(`/api/user/detail?name=${encodeURIComponent(user)}`);
    console.log("资料", detail);
    return detail;
  } catch (err) {
    console.log("拉取资料失败", err.message);
    return null;
  }
}

fetchProfile();
```

这段代码从读的感觉上就是两行串行请求：先拿到用户，再用用户信息查详情。只要任意一步失败，后续代码不再执行，直接跳到 catch，函数最后返回 null 作为兜底。如果换成 then 链，要在每一步都考虑失败怎么传下去，要么中间插 catch，要么链尾统一 catch，代码量更多，出错也更容易漏。

几个细节要留意。第一，catch 到的值不一定是 Error 实例。Promise 可以被 `reject("字符串")`，也可以 `throw 123`，此时 catch 拿到的就是那个原始值。工程里通常统一 reject Error 对象，方便取 message 和 stack。第二，如果 catch 块里又 throw 了新的异常，异常会继续往外抛，变成返回 Promise 的 rejected 状态，调用方还需要再处理。第三，try 块里不要放和错误处理无关的大段同步逻辑，比如循环处理，否则不容易区分是哪一步抛的错。第四，`try { return await p } catch {}` 和 `try { return p } catch {}` 不一样，后者没有等待就返回了 Promise，失败不会进 catch，这个区别在面试里经常问。

## 六、delay：把 setTimeout 封装成 Promise

实际业务里最常见的需求是“等一会儿再继续”。setTimeout 是回调式 API，直接用在 async 函数里没法接住，所以需要把它包装成 Promise，这个工具函数几乎每个项目都会写一遍：

```js
function delay(duration) {
  return new Promise((resolve) => {
    setTimeout(resolve, duration);
  });
}

async function demo() {
  console.log("开始");
  await delay(1000);
  console.log("一秒后");
}
demo();
```

delay 函数本身不标 async，它直接返回一个手写的 Promise，在 setTimeout 到期时调用 resolve。这样写比标 async 再等更轻，也没有多余的包装。使用的时候在 async 函数里 `await delay(1000)`，代码停在这里，一秒后继续，后续逻辑看起来就是同步的顺序执行。

为什么标准库不干脆把 setTimeout 改成返回 Promise。源稿里解释，官方不敢改 setTimeout，因为老代码里全是 `setTimeout(fn, 1000);` 这种用法，它本来就不返回值；一旦改成返回 Promise，虽然大部分旧代码仍能跑，但任何依赖返回值判断或重写 setTimeout 的库都会受影响，语言设计对兼容性非常谨慎。所以社区宁愿自己封装一个 delay，也不动老 API。

delay 还有一个实用用途：给丑陋的加载状态加一个最短展示时间，或者在循环里做间隔执行。比如防抖节流、轮询只间隔一会儿、重试前退避。封装好之后，写 `for` 循环配合 `await delay(500)` 就能实现一个简单的定时轮询：

```js
async function poll(total) {
  for (let i = 0; i < total; i += 1) {
    console.log(`第 ${i + 1} 次查询`);
    await delay(500);
  }
  console.log("轮询结束");
}
```

注意这里 await delay 写在循环体里，每次迭代都会等半秒再进入下一次。如果改成 `for (const item of list) { delay(500); }`，延迟函数虽然被调用了，但返回的 Promise 没被 await，循环不会等待，几百毫秒内就会把全部循环跑完，时间间隔根本不存在。这是初学 async/await 时最常犯的错误之一。

## 七、实战：循环表白 40 位女神

前面都是语法，真正体现 async/await 价值的是把异步串行逻辑写清楚。源稿里的场景是：把 40 位女神的姓名放在数组里，从左到右一个一个表白，对方拒绝就换下一个，答应了就停止，如果全部拒绝就宣布失败。

先准备模拟数据。名单用数组表示，sendMessage 返回 Promise，成功表示同意，失败表示拒绝，内部用随机延迟模拟网络耗时：

```js
const beautyGirls = ["小美", "小丽", "小芳", "小敏", "小娟", "小静", "小燕", "小霞"];

function sendMessage(name) {
  return new Promise((resolve, reject) => {
    const delayTime = Math.random() * 1000;
    setTimeout(() => {
      if (Math.random() > 0.7) {
        resolve(`${name} 说：我愿意`);
      } else {
        reject(`${name} 说：你是个好人`);
      }
    }, delayTime);
  });
}
```

接下来是核心逻辑。要求是一次只表白一个人，等结果回来再决定下一步，用 for...of 配合 async/await 写出来非常自然：

```js
(async function () {
  let isSuccess = false;

  for (const name of beautyGirls) {
    try {
      const reply = await sendMessage(name);
      console.log(name, reply, "表白成功");
      isSuccess = true;
      break;
    } catch (reply) {
      console.log(name, reply, "表白失败");
    }
  }

  if (!isSuccess) {
    console.log("注定孤独一生");
  }
})();
```

逐段看这段代码是如何做到串行的。最外层是一个立即执行的异步函数，函数体内部的循环每次只取一个名字，`await sendMessage(name)` 会让函数暂停，直到这一次表白有了结果才进入下一轮。成功时进入 try 分支，打印结果，把 isSuccess 置为 true，然后 `break` 跳出循环，后面的人不会再被表白。失败时 reject 的值被 catch 接住，catch 里只打印结果并继续下一轮循环，所以拒绝一个人不会中断整个流程。循环结束后检查 isSuccess，还是 false 就说明全部拒绝。

这里有两个关键点。第一，for...of 循环里必须写 await。如果去掉 await 只写 `const reply = sendMessage(name)`，循环不会等待任何人回复，会在一瞬间把全部消息发出去，然后各自返回 Promise，最终所有人同时回复，完全不符合“依次表白”的需求。第二，`break` 只跳出 for 循环，执行权回到立即执行函数体继续往下走，此时 isSuccess 为 true，不会走到最后的失败提示。

这个例子的意义是把 Promise 链的写法对比出来。用 then 实现同样的逻辑，每一轮的处理函数里都要判断成功还是失败，失败还要递归调用下一轮，很容易形成回调嵌套；用 async/await 之后，查找问题的经典套路就是设置一个标志位、循环、命中就 break、循环结束检查标志位，和写同步代码的思路完全一致。整个过程没有任何回调，代码回归最传统的顺序结构。

## 八、漏写 await 与 forEach 的陷阱

串行改并行往往只差一个 await。把上一节的表白代码改一下，去掉 await，看看会发生什么：

```text
for (const name of beautyGirls) {
  const reply = sendMessage(name);   // 没有 await，reply 是 Promise
  console.log(name, reply, "表白中"); // 打印的是 Promise 对象，不是回复内容
}
```

循环每一轮都只是调用 sendMessage 把任务启动起来就立刻进入下一轮，reply 拿到的是 pending 的 Promise。所有表白请求几乎在同一时刻发出，回调各自按照网络耗时先后回来，顺序无法保证。这就是并行发出生效，串行语义丢失。要判断某段异步代码是不是串行，只要看 await 是不是出现在循环体内部，并且作用在每一轮真正需要等待的那个 Promise 上。

比漏写 await 更隐蔽的是在 forEach 里用 async 回调。很多人觉得下面这种写法是串行的，其实完全不是：

```text
beautyGirls.forEach(async (name) => {
  const reply = await sendMessage(name);
  console.log(name, reply);
});
console.log("循环结束");
```

forEach 的实现是同步遍历数组，对每个元素调用一次回调函数，然后继续下一个。回调虽然被标成了 async，但 forEach 根本不认识 Promise，也不会等待回调返回的 Promise 完成，更不会把它们收集起来。结果是所有回调在前几个微任务内全部启动，`循环结束` 这一行反而最先打印出来。同样的陷阱也出现在 map、filter、some 里，它们都不会等待 async 回调。

有两种正确做法。要串行就用 for 循环、for...of 或者传统的索引循环，在循环体里写 await。要并行并且等全部完成，用 `Promise.all` 收集结果：

```js
async function sendAll() {
  const tasks = beautyGirls.map((name) => sendMessage(name));
  const results = await Promise.allSettled(tasks);
  results.forEach((item, index) => {
    console.log(beautyGirls[index], item.status, item.value || item.reason);
  });
}
sendAll();
```

这里用 allSettled 是因为表白可能失败，用 Promise.all 的话只要有一个失败整个 Promise 就 reject，拿不到其他人的结果。并行与串行的选择要看业务语义：表白必须一个一个来，所以用串行；批量拉取互不依赖的数据，用并行加 allSettled 更快。写代码前先想清楚任务之间有没有依赖关系，再决定写法，而不是习惯性地哪里都加 await。

## 九、练习一：远程获取英雄数据并渲染

第一个练习来自源稿：项目里有一个获取英雄数据的函数 `getHeroes`，函数已经用 async 标记，调用后返回 Promise，数据是一组英雄对象，需要把它们渲染成列表项。

看到函数被 async 标记，第一反应就是它一定返回 Promise，不需要去看函数体里写没写 return。取得数据有两种写法。第一种继续用 then：

```js
function renderHeroes(list) {
  const ul = document.querySelector("#heroList");
  ul.innerHTML = list.map((hero) => `<li>${hero.name}</li>`).join("");
}

getHeroes().then((list) => {
  renderHeroes(list);
});
```

第二种是在异步立即执行函数里 await，代码更顺序化，并且可以方便地加 try-catch：

```js
(async function () {
  try {
    const list = await getHeroes();
    const ul = document.querySelector("#heroList");
    ul.innerHTML = list.map((hero) => `<li>${hero.name}</li>`).join("");
  } catch (err) {
    console.log("英雄数据加载失败", err.message);
  }
})();
```

这里渲染的关键是 `map` 返回字符串数组，再用 `join("")` 拼成一个完整的 HTML 字符串，一次性赋给 innerHTML。为什么不用 forEach 逐个 append 节点，因为拼好字符串一次写入只触发一次解析和重排，性能更好，代码也短。要注意的是 innerHTML 直接拼接数据有 XSS 风险，如果 hero.name 可能来自用户输入，就要用 textContent 或者 DOM 创建节点，面试时可以主动提这一点。

另外，这个练习里 getHeroes 虽然已经标了 async，但它的失败同样会以 rejected 形式返回。then 写法如果没有接 catch，失败时数据不渲染也没有提示；async 写法有 try-catch，失败信息能落到用户或者日志里。这就是为什么实际业务里更推荐 async 写法，异常路径不容易被遗忘。

## 十、练习二：每隔一秒输出 OK 三次

第二个练习是掌握 delay 之后必须会的写法：每隔一秒在控制台输出一次 OK，一共输出三次。用 Promise 链写法：

```js
delay(1000)
  .then(() => {
    console.log("OK");
    return delay(1000);
  })
  .then(() => {
    console.log("OK");
    return delay(1000);
  })
  .then(() => {
    console.log("OK");
  });
```

改为 async 函数里写 for 循环：

```js
(async function () {
  for (let i = 0; i < 3; i += 1) {
    await delay(1000);
    console.log("OK");
  }
})();
```

两种写法输出结果一致，后者明显更短，也更容易改需求。要把三次改成十次，循环写法只改一个数字 3，then 链写法要复制整段 then。要在每次输出前加编号，循环写法加个模板字符串就完事。这就是源稿反复强调的语法糖的直观收益：代码的阅读顺序和执行顺序一致，心智负担更低。

练习里还有一个容易被忽略的点：循环变量用 let 声明，每次迭代都会创建一个新的绑定。如果换成 var，虽然这里 await 会按顺序执行、值不会错乱，但在其它异步回调场景会出现变量捕获问题。写循环搭配异步时，默认用 let 或者 for...of 是更稳的习惯。

到这里 Promise 篇的内容就告一段落。源稿最后给了一句很实用的总结：后续开发里最常见的场景就是拿到一个被 async 标记的函数，用 await 去获取远程数据，这个坎必须迈过去。下一篇开始进入 Promise 相关的面试题，把链式规则、静态方法、async 语法糖和事件循环结合起来逐题分析。

## 十一、async/await 与 Promise 的对照关系

把前面所有内容收拢成一张对照表，遇到具体代码时可以直接换算：

| 同步直觉里的写法 | Promise 写法 | async/await 写法 |
| --- | --- | --- |
| 得到结果 | `p.then((v) => { ... })` | `const v = await p;` |
| 失败处理 | `p.catch((e) => { ... })` | `try { await p } catch (e) { ... }` |
| 串行两个任务 | `p.then(() => p2).then(...)` | `const a = await p; const b = await p2;` |
| 并行多个任务 | `Promise.all([p1, p2]).then(...)` | `const list = await Promise.all([p1, p2]);` |
| 无论成败都执行 | `p.finally(...)` | `try { await p } finally { ... }` |
| 返回异步结果 | `return p` | `async function fn() { return p }` |
| 抛出失败 | `return Promise.reject(e)` | `throw e` |

对照表说明 async/await 并没有引入新的异步能力，它只是把 Promise 的链式 API 换成了更接近同步语句的表达。理解了表里每一行的对应关系，看到任何 async 函数都能在脑海里还原成 Promise 链，再结合事件队列去分析输出顺序，这正是下一篇面试题的解题基础。

再补两个实际业务里的经验。第一，不要在 async 函数里滥用串行，如果两个请求互不依赖，应该用 Promise.all 并发发出，否则总耗时是两者相加，接口一多延迟就上来了。第二，async 函数一定要处理异常，要么在函数内 try-catch，要么让调用方 await 并 catch，否则失败会变成未处理的拒绝，既没有提示也难排查。这两点和语法同样重要，写业务代码时比背语法更容易出错。

## 十二、回调风格 API 的 Promise 化

业务里不可能只有自己写的 Promise，大量老 API 依赖回调：读取文件、发起 JSONP、监听一次性事件、上传进度通知。想把它们放进 async 函数里 await，需要先包一层 Promise，这就是“Promise 化”。核心套路只有一句话：在原来的回调里，成功时调 resolve，失败时调 reject。

以一次性事件为例。假设有一个模拟的请求对象，读取完成触发 done 事件并传入数据，出错触发 error 事件：

```js
function readData(request) {
  return new Promise((resolve, reject) => {
    request.once("done", (data) => resolve(data));
    request.once("error", (err) => reject(err));
  });
}
```

包好之后，调用处就可以写 `const data = await readData(request)`。这里有两个容易忽略的点。第一，resolve 和 reject 只会有一个生效，Promise 状态一旦确定，另一个再调用也会被忽略，所以不需要额外写只执行一次的开关，但监听器最好保证清理，避免长期驻留造成泄漏。第二，如果原回调是“错误优先”风格，也就是回调第一个参数是错误，第二个参数才是数据，包装时要判断第一个参数，非空就 reject，否则 resolve 第二个参数，不要直接把两个参数都塞给 resolve。

再看带进度的场景。上传或下载可能多次回调进度，但 Promise 只能 resolve 一次。这种场景不能用一个 Promise 包全部，而应该把“进度”做成回调参数，把“最终完成”交给 Promise：

```js
function upload(file, onProgress) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error("没有选择文件"));
      return;
    }
    let percent = 0;
    const timer = setInterval(() => {
      percent += 25;
      onProgress(percent);
      if (percent >= 100) {
        clearInterval(timer);
        resolve({ name: file.name, percent });
      }
    }, 100);
  });
}

async function startUpload() {
  const result = await upload({ name: "report.pdf" }, (percent) => {
    console.log(`上传进度 ${percent}%`);
  });
  console.log("上传完成", result);
}
```

这样写的好处是进度展示和最终结果各归各位。进度是多次通知，用普通回调；最终成败是一次性结果，用 Promise 承接。如果把进度也当成 resolve 的信号，那么第一次 25% 就会让 Promise 结束，后面的回调全部无效，这是把 Promise 化的套路用错地方。

最后注意，Promise 化要做在边界上，不要在业务层到处重复包装。同一个回调 API 被多处使用时，包一次放在工具层或者请求层，业务代码只管 await。包装时也要保留原始错误信息，reject 传 Error 对象而不是字符串，这样调用方在 catch 里能拿到 message 和调用栈。把这些边界处理好，async/await 才能真正把异步代码整理干净。

## 常见坑

- `await` 写在普通函数或 class 方法里忘记给函数加 async 标记，直接报语法错误。
- 用 `forEach` 加 async 回调处理串行任务，循环不等待，请求全部并发发出。
- 循环体里调用返回 Promise 的函数却漏写 await，语义从串行变成并行，打印出来是 Promise 对象。
- 在 async 函数里 return 一个 Promise 后，又在外面套了一层 then，多写一遍解包逻辑。
- async 函数抛出异常后调用处没有 catch，控制台报未处理的 Promise 拒绝。
- `try { return p; } catch {}` 没有 await，返回的是 Promise，失败不会进 catch。
- 误以为 `await` 后面只能是 Promise，遇到普通值就多做一次 Promise.resolve，或者反过来忘了 await 非 Promise 也会让出执行栈。
- 把 `async` 当成“函数一定会异步延迟执行”，实际上没有 await 时函数体完全同步执行。
- 在 `Promise.all` 里放入可能失败的任务，一个失败就整体失败，需要部分结果时应该用 allSettled。
- 把 async 函数直接传给 setTimeout 或事件监听器，以为它会等待，实际返回值被丢弃。

## 面试官会问什么

**问：async/await 是 Promise 的替代品吗？**

答：不是替代，是建立在 Promise 之上的语法糖。async 函数的返回值永远是 Promise，await 本质上是在等待一个 Promise 完成并在它的完成回调里继续执行后续代码。它改变的是书写形式，让串行异步代码看起来像同步代码，底层的状态流转、微任务调度完全还是 Promise 那一套。脱离 Promise 去谈 async/await 一定会理解偏。

**问：一个 async 函数没有写 return，调用后得到什么？**

答：得到一个已经 fulfilled、数据为 undefined 的 Promise。async 函数总会把返回值包装成 Promise，没有 return 时等于 return undefined，于是结果就是 Promise.resolve(undefined)。如果函数体里有 await 且等待尚未完成，调用瞬间这个 Promise 是 pending，等函数体执行完才变成 fulfilled。打印时看到 fulfilled 还是 pending，取决于函数体里有没有未完成的等待。

**问：为什么 await 必须写在 async 函数里？**

答：await 会让当前函数暂停并让出执行栈，这要求当前函数本身就是异步任务，能够被事件循环重新调度。普通函数是同步调用栈的一部分，如果在其中暂停，调用方将无法继续，也无法恢复。标记 async 相当于向引擎声明这个函数是异步的，它返回 Promise，允许内部暂停。这也是顶层 await 长期不支持的原因，后来规范才为模块顶层单独开口子。

**问：async 函数里用 throw 抛出的错误，调用方怎么接？**

答：throw 会让这个 async 函数返回的 Promise 变成 rejected 状态，失败原因就是抛出的值。调用方如果用 await 调用，可以在 try-catch 里接住；如果用 then 调用，要在 catch 里或第二个回调里接住。两边都没有接的话会触发未处理的拒绝事件。在函数内部用 try-catch 包住 await 的代码，则可以把失败在本地消化掉，返回兜底值。

**问：for 循环、forEach 和 Promise.all 在异步场景下怎么选？**

答：有先后依赖、必须一个完成后才进行下一个的用 for 或 for...of 加 await，等待发生在循环体内。彼此独立、希望缩短总耗时的，先用 map 把每个任务启动成 Promise，再交给 Promise.all 或 allSettled 等待全部完成。forEach 不适合任何需要等待的异步场景，它不收集也不等待回调返回的 Promise，异步回调会在遍历结束后继续在后台跑。

**问：为什么说 async/await 没有解决 Promise 的所有问题？**

答：它只改善了串行异步的书写体验。并发控制、超时取消、部分失败汇总、重试退避这些仍然要借助 Promise 的静态方法或者额外封装。比如一批请求里允许部分失败，仍要自己用 allSettled 判断状态；需要取消请求，要配合 AbortController 之类的能力。把 async/await 当万能药，容易出现该并发的地方写成串行、该兜底的错误没有接住的代码。

## 总结

这篇从 Promise 的定位讲到 async 与 await 的完整规则。async 标记函数，被标记后一定返回 Promise；没有返回、返回普通值、返回内部 Promise、抛出异常这四种情况分别对应 fulfilled undefined、fulfilled 该值、跟随内部 Promise、rejected 该错误。await 等待一个 Promise 完成，非 Promise 会自动包装，必须写在 async 函数里，失败时以异常形式抛出，用 try-catch 接管。delay 把 setTimeout 包装成 Promise 后，串行逻辑可以用 for 循环加 await 自然表达，循环表白就是典型例子：标志位加循环加 break，彻底告别回调与递归。最后要记住并行与串行的边界，forEach 里的 async 回调不会被等待，需要并发时用 map 配合 Promise.all 或 allSettled。

下一篇进入 Promise 面试题专场，把状态不可变、链式调用规则、静态方法、async 语法糖和事件循环结合起来，共九道题逐行分析执行顺序。

---

⬅️ 上一篇：[Promise的静态方法](/2026/12/05/duiyi/1710-interview-m04-003/) ｜ 下一篇：[Promise相关面试题](/2026/12/05/duiyi/1712-interview-m04-005/) ➡️ ｜ 返回模块 ｜ 所属合集
