---
disableNunjucks: true
title: "手写 Promise 收尾：catch 与 finally 的行业写法"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "04 Promise"]
---

# 手写 Promise 收尾：catch 与 finally 的行业写法
> **合集**：笔面试专题 ｜ **模块**：04 Promise ｜ **阅读**：约 14 分钟

手写 Promise 写到 A+ 规范就已经是面试里的高分答案了，catch 和 finally 这两个方法严格说不属于 A+ 规范，是 ES6 后来补上的语法糖。这篇把它们的实现讲透：catch 借 then 一行搞定，finally 靠包装一层做到无参、忽略返回值、状态跟随旧 promise，只有回调里抛错才改变结果。另外把面试里到底写在哪里的定位问题一次说清。

## 你将学到

- 分清 A+ 规范和 ES6 扩展方法的边界，知道面试里该写到什么程度
- 用 then 一行实现 catch，理解它为什么等价于只传失败回调
- 说清 finally 的四个行为特性：都执行、无参数、返回值无效、抛错改变状态
- 用包装函数实现 finally，做到成功原样透传、失败原因穿透
- 对比在自建 MyPromise 原型上扩展和覆盖官方 Promise.prototype 两种写法
- 用原生 Promise 做参照，验证自写实现的行为是否一致
- 掌握 finally 最常见的工程场景：加载状态清理与资源释放

## 一、先把定位讲清楚：这两个方法不在 A+ 规范里

动手写之前，先明确一件事，这决定了面试时你要花多少力气。

Promise A+ 规范只定义了 then 一个实例方法，外加 promise 状态、thenable 判定、微任务时序这一整套规则。我们前面几篇手写的构造器、executor、状态机、处理队列、值穿透、异常传递，全部是为了让 then 符合 A+ 规范。写完这些，一个能过 A+ 测试集的 Promise 就成型了，面试里已经是远超及格的答案。

catch 和 finally 不在这份规范里。它们是 ES6 在语言层面给 Promise 增加的两个便利方法。catch 是 then 的语法糖，finally 是"无论结果如何都执行一段清理逻辑"的语法糖。既然是语法糖，它们完全可以基于已有的 then 实现出来，不需要碰状态机内部。

这个定位带来两个实际结论。

第一，如果面试题是"手写一个 Promise"，写到 A+ 规范就可以收笔，catch、finally 和静态方法都可以不写，除非面试官特别要求。硬要往下写当然更好，但前面那部分才是评分重点。

第二，如果面试题单独要求"实现 catch"或"实现 finally"，那就不必把整个 Promise 重写一遍。直接在官方 Promise 的原型上覆盖对应方法即可，几行代码就能交卷，把宝贵的笔试时间省下来。这是很多新人容易吃亏的地方，一上来就从构造器开始默写一个完整类，写了半小时还没写到题目真正要的那几行。

本篇为了和前面的手写系列连贯，会在自建的 MyPromise 上演示，但每个方法都会补充官方原型上的等价写法。面试时按题目要求选一种就行，逻辑完全一样。

## 二、catch 的本质：只传失败回调的 then

catch 看起来是个独立方法，其实一点新东西都没有。它就是把 then 的第一个参数留空，只传第二个失败回调。

```js
function catchOnly(onRejected) {
  return this.then(undefined, onRejected);
}
```

这里用 catchOnly 命名是因为 catch 是保留字，直接写 `catch(onRejected)` 作为对象方法名在 ES6 之后其实合法，但作为函数声明会语法报错。放在类的方法位置或者对象简写里可以直接叫 catch，独立函数就用别的名字。

then 收到 undefined 作为成功回调时，会发生什么？回看我们实现的处理函数分派逻辑：如果 executor 不是函数，就按当前状态把值或原因直接透传下去。所以成功路径上一个 undefined 会被判成非函数，值原样传给下一个 promise；失败路径上的 onRejected 才真正执行。这正是 catch 想要的语义，只拦失败，成功放行。

```js
// 官方原型上的等价写法
Promise.prototype.catch = function (onRejected) {
  return Promise.prototype.then.call(this, undefined, onRejected);
};
```

这里用 `then.call(this, ...)` 是为了把调用对象绑定到当前 promise 实例。直接写 `this.then(undefined, onRejected)` 效果一样，而且更短。两种写法在面试里都能拿分，后者可读性更好。

写一个最小验证就能看出它和原生行为一致。

```js
const source = Promise.reject("失败原因");
const handled = source.catch((reason) => {
  return "已恢复:" + reason;
});
handled.then((value) => {
  console.log(value);
});
```

reject 出来的 promise 进入 catch，失败回调把原因转成一句恢复文案并返回。因为 catch 内部调的是 then，而 then 会把回调返回值包装成新 promise 的结果，所以 handled 是成功的，成功值是那句文案。这就是 catch 能"吃掉"错误并让链条恢复的原因。

## 三、finally 的四个行为特性

finally 比 catch 复杂，因为它的语义里藏着几个反直觉的约束。先把行为列清楚，再想怎么实现。

第一条，无论成功还是失败，回调都会执行。这是它名字的由来，无论 promise 落到哪个终态，这段逻辑都跑一遍。

第二条，回调没有参数。成功的值、失败的原因都不会传进去。finally 拿不到数据，它只关心"结束了"这件事本身。

第三条，回调的返回值无效。哪怕 finally 里 return 了一个值，返回的新 promise 状态和数据都和旧 promise 完全一致。resolve(1) 之后接一个返回 123 的 finally，结果仍然是成功值 1，不是 123。

第四条是唯一的例外：回调里如果抛出错误，新 promise 会以这个错误失败，状态被改变。这是 finally 唯一能影响结果的方式。

这四条里第三条最容易让人困惑。为什么 return 没用？因为 finally 的设计目标就是"不干扰结果，只做副作用"。清理工作不该改变业务数据，所以规范刻意忽略它的返回值。

把四条放在一起看，finally 的行为可以概括成一句话：它把旧 promise 的结果原样往后传，自己只在中间插一段无参的副作用代码，唯独这段如果抛错，就改用这个错误作为新结果。

用原生 Promise 跑一遍确认这些特性。

```js
const ok = Promise.resolve(1).finally(() => 123);
ok.then((v) => console.log("成功值:", v));

const bad = Promise.reject("原原因").finally(() => "无关返回值");
bad.catch((r) => console.log("失败原因:", r));

const broken = Promise.resolve(1).finally(() => {
  throw new Error("清理时出错");
});
broken.catch((e) => console.log("抛错后:", e.message));
```

三行输出分别是成功值 1、失败原因原原因、抛错后清理时出错。前两条验证了返回值无效和状态跟随，第三条验证了抛错改变状态。

## 四、实现思路：包装一层

知道行为之后，实现思路就清楚了。finally 本质上也是注册两个回调到 then 上，一个是成功回调，一个是失败回调，而且都要执行同一个 onSettled 函数。

如果直接把 onSettled 注册进去，会发生两件不符合要求的事：成功值和失败原因会被当成参数传进回调，回调的返回值会被当成新 promise 的结果。这两点正好违反了第二条和第三条。

解决办法是包一层函数，在外层函数里先调用 onSettled，再手动决定往外抛什么。

```js
function finallySettled(onSettled) {
  return this.then(
    (value) => {
      onSettled();
      return value;
    },
    (reason) => {
      onSettled();
      throw reason;
    }
  );
}
```

逐行拆解这两个包装函数。

成功分支收到 value 后，先执行 onSettled，注意调用时不传任何参数，这就满足了无参特性。然后 `return value` 把原数据交出去。因为 then 会把这个返回值作为新 promise 的成功值，所以数据原样透传，onSettled 自己的返回值被丢弃，返回值无效也满足了。

失败分支收到 reason 后，同样先执行 onSettled，然后 `throw reason` 把原原因继续抛出去。then 的失败回调里抛错会让返回的 promise 以这个错误失败，原因穿透就实现了。这里不能用 `return reason`，那会让新 promise 变成成功态，原因会被当成成功值，状态就错了。

抛错改变状态的特性在这个实现里是自然成立的。onSettled 在包装函数内部同步执行，如果它抛错，整个包装函数就抛出错误，根本走不到后面的 return 或 throw。then 捕获到这个错误，让返回的 promise 失败，失败原因就是 onSettled 抛出的错误。不需要额外写任何判断。

```js
// 官方原型上的等价写法
Promise.prototype.finally = function (onSettled) {
  return this.then(
    (value) => {
      onSettled();
      return value;
    },
    (reason) => {
      onSettled();
      throw reason;
    }
  );
};
```

整段实现的核心就两个字：包装。用一层函数把 onSettled 罩住，既让它执行，又不让它接触数据流，还能在它出错时让错误自然冒泡。这种"利用现有 then 的语义，再套一层适配"的思路，比重新实现一遍状态机聪明得多，也是面试官想看到的组合能力。

## 五、在自建 MyPromise 上扩展

如果是接着前面的手写系列往下写，把这两个方法挂到 MyPromise 的原型上即可。ES6 的 class 语法支持直接写方法，比在原型对象上逐个赋值更整齐。

```js
class MyPromise {
  catch(onRejected) {
    return this.then(undefined, onRejected);
  }

  finally(onSettled) {
    return this.then(
      (value) => {
        onSettled();
        return value;
      },
      (reason) => {
        onSettled();
        throw reason;
      }
    );
  }
}
```

这里能直接用 class 语法，是因为 MyPromise 是自己的类，随便改。如果题目要求在官方 Promise 上实现，就不能改语言内置的 class，只能走原型赋值那条路，也就是上一节末尾的写法。

两种方法在功能上完全等价，只有一个细微差别：class 里的方法是挂在原型上的，不可枚举；直接给 Promise.prototype 赋值的属性默认是可枚举的。这个差别几乎不会影响使用，但在某些遍历原型属性的场景里能被观察到。面试里不要求讲到这一层，知道即可。

写进自己类里还有一个好处：逻辑集中。catch 和 finally 紧挨着 then 定义，读代码时能一眼看出它们都在复用 then，不会被散落在文件各处。这也是手写系列一直强调的代码组织原则。

## 六、对照原生行为做验证

实现完后，最有说服力的验证方式就是把自写版本和原生版本跑同一组用例，对比输出。下面这组覆盖成功、失败、抛错、异步四种情况。

```js
function check(label, made, native) {
  Promise.all([made, native]).then(([a, b]) => {
    console.log(label, a.state === b.state && a.value === b.value ? "一致" : "不一致");
  });
}

function snapshot(p) {
  return p.then(
    (value) => ({ state: "成功", value }),
    (reason) => ({ state: "失败", value: reason })
  );
}
```

check 接收两个 promise，用 snapshot 把各自的终态归一成普通对象，再比较状态和值是否一致。把 MyPromise 换成 you own 的实现，就能逐个场景验证。

场景一，源 promise 成功，finally 回调返回值。两个版本都应该得到成功值，且值等于源 promise 的原始值，不是回调的返回值。

场景二，源 promise 失败，finally 回调正常执行。两个版本都应该得到失败，原因等于源 promise 的原始原因。

场景三，finally 回调里抛错。不管源 promise 原本是成功还是失败，两个版本都应该得到失败，原因是回调抛出的错误。

场景四，finally 回调里返回一个异步 promise。按规范，finally 不会等待这个返回的 promise，它只关心回调同步执行的部分。两个版本都应该在处理完源 promise 后立即继续，不因为返回的 promise 还没完成而卡住。

这四个场景全过，说明实现和原生行为对齐。值得注意的是第四个场景，很多自写实现会不小心等待返回值，那是因为没有把 onSettled 的返回值丢弃。我们的包装函数只调用不接收返回值，天然不会等。

## 七、工程场景：加载状态的清理

finally 在真实项目里最常见的用途是清理加载状态。请求开始时把 loading 置为 true，不管成功还是失败都要置回 false。

```js
async function loadDetail(id) {
  setLoading(true);
  try {
    const data = await fetchDetail(id);
    setDetail(data);
  } finally {
    setLoading(false);
  }
}
```

这段代码里 finally 的作用就在请求链路结束时兜底清理。fetchDetail 成功，走到 finally 关掉 loading；fetchDetail 抛错，异常会先被 finally 里的清理接住执行，再继续往外抛给调用方，loading 同样被关掉。不会出现请求失败后页面一直转圈的情况。

如果不用 finally，就得在 try 和 catch 里各写一次 setLoading(false)。两处重复代码容易漏掉一处，finally 把清理动作收敛到一处，是它最实在的价值。

对照到我们自己实现的 finally 上，行为是一致的：异常不会被 finally 吞掉，它会按原原因继续往外传，除非 finally 回调自己又抛了新错。这一点在调试时要留意，如果清理代码里抛了错，会覆盖掉原本的业务错误，让人误以为问题出在清理逻辑上。

```js
async function loadWithCleanup(id) {
  setLoading(true);
  return fetchDetail(id).finally(() => {
    setLoading(false);
  });
}
```

这个版本更简洁，直接把清理挂在 promise 链上。fetchDetail 返回的数据会原样传给调用方，finally 不碰数据，只负责关 loading。这正是 finally"不改变结果"特性的直接应用。

## 八、为什么 finally 要设计成无参

初学者常问：既然 finally 无论成功失败都执行，为什么不把结果传进去，让我根据结果做不同清理？

答案藏在 finally 的名字和定位里。它叫 finally，语义是"最后总要做的收尾"，收尾动作应该是无差别的。关闭加载状态、释放文件句柄、断开数据库连接，这些操作不依赖结果是成功还是失败。如果允许根据结果分支，它就退化成了 then 的两个回调，失去了存在意义。

强制无参还有一个工程上的好处：防止清理逻辑意外改变业务数据流。回调拿不到数据，就没法 return 一个数据去覆盖原结果，从语言设计上堵死了误用的口子。这也是为什么返回值被刻意忽略，规范和引擎在帮你守着这条边界。

真要根据结果做不同处理，就老老实实用 then 的两个回调。

```js
somePromise.then(
  (value) => {
    cleanup("成功");
    return value;
  },
  (reason) => {
    cleanup("失败");
    throw reason;
  }
);
```

这段代码其实就是 finally 包装函数展开后的样子，只不过显式传了状态字符串。看清这层对应关系，就理解了 finally 不过是 then 双回调模式的一个固定模板。

## 九、把 finally 展开成 then 的完整推导

为了真正吃透包装那层函数在做什么，我们把它一步步展开，看它和裸 then 的差别在哪。这个推导过程本身就是面试里很好的回答素材，能说明你不是背代码，而是理解设计动机。

先看最天真的写法，直接把 onSettled 注册到 then 的两个位置。

```js
function naiveFinally(onSettled) {
  return this.then(onSettled, onSettled);
}
```

这段代码满足第一条特性吗？满足，成功失败都会调用 onSettled。满足第二条无参吗？不满足，成功值或失败原因会被当参数传进去。满足第三条返回值无效吗？不满足，onSettled 的返回值会被 then 当成新 promise 的結果，直接改变结果。

问题出在 then 的回调是"既能接收数据又能产出数据"的通道，而 finally 的回调应该是一个"既不接收也不产出"的旁观者。要在一个数据通道里塞进一个旁观者，就得用一层函数把它隔离开。

```js
function wrapFinally(onSettled) {
  return this.then(
    (value) => {
      onSettled();
      return value;
    },
    (reason) => {
      onSettled();
      throw reason;
    }
  );
}
```

隔离的手法就是在外层箭头函数里调用 onSettled 后 discard 它的返回值，再自己决定交出什么。成功路径交出原来的 value，失败路径交出原来的 reason。这样 onSettled 做了什么、返回了什么，都不会流进 then 的结果通道。

现在逐条对照四条特性验证这个实现。

都执行：成功回调和失败回调里都调了 onSettled，无论走哪条路径都会执行。

无参数：调用写成 `onSettled()`，括号里空的，没有把 value 或 reason 传进去。

返回值无效：两个外层函数都没有用 onSettled 的返回值，成功路径返回的是参数 value，失败路径抛的是参数 reason，和回调返回什么无关。

抛错改变状态：onSettled 在外层函数体内同步执行，一旦抛错，外层函数立即中断，后面的 return 或 throw 都不执行，错误被 then 捕获，返回的 promise 以该错误失败。

四条全部对上。这个推导说明 finally 不是凭空设计出来的，它是从 then 的语义约束里推出来的唯一合理写法。

## 十、catch 在错误传播链里的行为

catch 的一个关键价值是它能拦在链条中间，把错误消化掉，让后续链路继续走。理解这一点，才能明白为什么错误处理要放在链的末尾而不是开头。

看一个连续变换的例子。

```js
function demoChain() {
  return fetchUser()
    .then((user) => user.profile)
    .then((profile) => profile.name)
    .catch((error) => {
      console.log("拦截到错误:", error);
      return "默认名称";
    })
    .then((name) => {
      console.log("最终名称:", name);
    });
}
```

链条前段任何一个环节抛错，都会跳过后续所有 then，直接落到 catch。catch 返回"默认名称"，这是一个正常值，于是 catch 返回的新 promise 变成成功态，最后一个 then 能正常收到这个值。错误被 catch 吃掉，链条恢复。

如果把 catch 放在最前面，效果完全不同。

```js
function demoWrongOrder() {
  return fetchUser()
    .catch((error) => "默认名称")
    .then((user) => user.profile)
    .then((profile) => profile.name);
}
```

这个 catch 只能拦 fetchUser 的错误，拦不到后面 then 里抛的错。一旦 user.profile 访问了 undefined 的属性，错误会继续往后传，没人处理。所以错误处理的 catch 一般放在链尾，或者放在确实需要局部恢复的位置。

catch 的位置还决定它能恢复什么。放在链尾的 catch 返回正常值，能把整条链恢复成成功。返回新的 promise，则结果跟随那个新 promise。抛出错误，则继续往下传。这三种出口行为完全继承 then 的回调返回值规则，因为 catch 本来就是 then。

一个常见误区是以为 catch 之后的错误不会再传播。其实 catch 里的回调如果自己抛错，照样会继续往后传。

```js
function demoRethrow() {
  return Promise.reject("原始错误")
    .catch((error) => {
      throw new Error("包装后:" + error);
    })
    .catch((error) => {
      console.log("二次拦截:", error.message);
    });
}
```

第一个 catch 把原始错误包装成一个新错误抛出去，第二个 catch 才能拦到。链式 catch 可以层层加工错误，每一层都能决定是否消化、是否继续传。

## 十一、微任务时序：回调到底什么时候执行

手写 Promise 系列一直强调微任务，catch 和 finally 也逃不开这个约束。它们底层走的是 then，而 then 的回调一定被放进微队列异步执行，不会同步执行。

```js
function demoTiming() {
  console.log("一");
  Promise.resolve(1)
    .catch((e) => console.log("catch"))
    .finally(() => console.log("finally"))
    .then((v) => console.log("then"));
  console.log("二");
}
```

输出顺序是一、二、then，catch 和 finally 的回调都没执行。因为源 promise 是成功的，catch 的成功路径没有回调，直接透传，finally 的回调呢？按理说 finally 无论成功失败都执行，这里应该打印 finally 才对。

再看一个准确的版本。

```js
function demoTiming2() {
  console.log("开始");
  Promise.resolve(1)
    .then((v) => {
      console.log("then 回调");
      return v;
    })
    .finally(() => console.log("finally 回调"))
    .then((v) => console.log("最终:", v));
  console.log("结束");
}
```

输出是开始、结束、then 回调、finally 回调、最终。同步的 console 先执行，所有 promise 回调排到微队列，按注册顺序依次执行。finally 的回调排在 then 回调之后、最终 then 之前，符合它在链上的位置。

这个时序对你自己写的实现有直接要求：catch 和 finally 必须通过 then 注册回调，不能自己同步调用。如果某个自写实现在 finally 里直接同步执行 onSettled，时序就和原生对不上，在交织多个 promise 的题里会露馅。我们的实现里 onSettled 是在 then 的回调内部调用的，而 then 的回调由微队列调度，所以时序天然正确。

再看一个和 async 交织的例子。

```js
async function demoAsyncTiming() {
  const p = Promise.resolve(1).finally(() => console.log("finally 执行"));
  console.log("await 之前");
  const value = await p;
  console.log("await 之后:", value);
}
```

输出是 await 之前、finally 执行、await 之后。await 会让出执行权，微队列里的 finally 回调趁这个空档执行完，然后 await 恢复。这再次说明 finally 回调是异步的，不是调用 finally 那一刻同步跑的。

## 十二、与 async await 里的 try finally 对照

async 函数里的 try catch finally 结构，和 promise 链的 catch finally 是两套写法，但语义高度一致。看懂对照关系，能在两种风格间自由切换。

promise 链写法。

```js
function withPromiseChain() {
  return request()
    .then((data) => process(data))
    .catch((error) => {
      handleError(error);
      return null;
    })
    .finally(() => {
      closeResource();
    });
}
```

等价的 async 写法。

```js
async function withAsyncAwait() {
  try {
    const data = await request();
    return process(data);
  } catch (error) {
    handleError(error);
    return null;
  } finally {
    closeResource();
  }
}
```

两者的清理动作都在 finally 里，都会在成功失败两条路径上执行，都不改变返回结果。区别只在语法层面：promise 链用回调把逻辑摊平，async 用同步外观把逻辑写得更线性。

有一个细微差别值得知道。async 的 try finally 里，如果 finally 块抛错，会覆盖 try 或 catch 里的返回值或异常。promise 的 finally 回调抛错，同样会覆盖原结果。两者在这点上行为一致。

```js
async function demoFinallyOverride() {
  try {
    return "正常结果";
  } finally {
    throw new Error("清理出错");
  }
}
```

这个函数最终抛出的错误是"清理出错"，"正常结果"被丢弃。和 promise finally 里抛错覆盖结果完全一样。

理解了这层对照，就能明白 finally 的设计不是 promise 独有的怪脾气，而是"收尾动作不该干扰主流程，除非它自己出错"这条通用原则在 promise 上的落地。

## 十三、把完整上下文串起来看

为了让你看到 catch 和 finally 在整个 MyPromise 里的位置，这里给出相关方法的完整片段。它们全都复用 then，没有任何一个碰状态机内部。

```js
const PENDING = "pending";
const FULFILLED = "fulfilled";
const REJECTED = "rejected";

class MyPromise {
  constructor(executor) {
    this.state = PENDING;
    this.value = undefined;
    this.handlers = [];
    executor(
      (v) => this.changeState(FULFILLED, v),
      (r) => this.changeState(REJECTED, r)
    );
  }

  changeState(state, value) {
    if (this.state !== PENDING) return;
    this.state = state;
    this.value = value;
  }

  then(onFulfilled, onRejected) {
    return new MyPromise((resolve, reject) => {
      this.handlers.push({ onFulfilled, onRejected, resolve, reject });
      this.flush();
    });
  }

  flush() {
    while (this.handlers.length) {
      const item = this.handlers.shift();
      const cb = this.state === FULFILLED ? item.onFulfilled : item.onRejected;
      queueMicrotask(() => {
        if (typeof cb !== "function") {
          this.state === FULFILLED ? item.resolve(this.value) : item.reject(this.value);
          return;
        }
        try {
          item.resolve(cb(this.value));
        } catch (error) {
          item.reject(error);
        }
      });
    }
  }

  catch(onRejected) {
    return this.then(undefined, onRejected);
  }

  finally(onSettled) {
    return this.then(
      (value) => {
        onSettled();
        return value;
      },
      (reason) => {
        onSettled();
        throw reason;
      }
    );
  }
}
```

注意这个简化版为了突出 catch 和 finally，把值穿透和 thenable 吸收的细节省略了，实际面试要写的完整版得把那些补上。但 catch 和 finally 这两个方法本身一字不用改，它们对底层的依赖只有 then 一个接口。

这也解释了为什么这两个方法能放在最后讲：它们是整个状态机建成之后的装饰，不是地基的一部分。地基是 then，then 稳了，上面加什么都不难。

## 十四、包装函数与值穿透的相互作用

finally 的包装函数里 `return value` 这一句，表面上是把原值原样交出去，实际上它要接受 then 里一整套值穿透规则的检验。如果 value 本身是个 thenable，事情就没那么简单了。

先回顾 then 对回调返回值做了什么：如果返回值是普通值，直接作为新 promise 的成功值；如果是 thenable，就把新 promise 的决议权交给它，状态跟随它；如果回调抛错，新 promise 失败。这套规则对 finally 的包装函数同样生效。

```js
function demoThenableInFinally() {
  const source = Promise.resolve("原数据");
  const chained = source.finally(() => {
    return Promise.resolve("想覆盖的数据");
  });
  chained.then((v) => console.log(v));
}
```

finally 回调返回了一个 promise，想知道它会不会覆盖结果。按我们的实现，onSettled 的返回值根本没被接收，包装函数返回的是参数 value，也就是字符串"原数据"。这个字符串是普通值，直接作为新 promise 的结果。所以输出是原数据，回调返回的那个 promise 被丢弃，不会等待也不会覆盖。

这正是 finally 返回值无效特性的深层机制：不是引擎刻意忽略，而是包装函数压根没把返回值交进 then 的结果通道。

但有一种情况会打破"状态跟随旧 promise"。包装函数 `return value` 里的 value 来自源 promise 的成功值，如果源 promise 的成功值本身是个 thenable 呢？按 A+ 规范，源 promise 在 resolve 时就应该吸收这个 thenable，等到它决议后才把最终值传下来。所以到 finally 手里的 value 已经是吸收后的普通值，不会再是 thenable。

自建实现里如果漏掉了 resolve 时的 thenable 吸收，value 可能还是个带 then 方法的对象。这时 finally 的 `return value` 会被 then 再吸收一次，状态跟随这个对象，看起来结果"变了"。这不是 finally 的锅，是底层 resolve 没实现完整。调试时如果 finally 之后结果莫名其妙变成别的值，先回头查 resolve 有没有做 thenable 判定。

```js
function isThenable(obj) {
  return obj !== null && (typeof obj === "object" || typeof obj === "function")
    && typeof obj.then === "function";
}
```

这个判定函数要保证 null 和 undefined 不误判，直接写 `obj && typeof obj.then === "function"` 也能防住空值，但显式判断类型更清楚。前面几篇实现 resolve 时都带了这个判定，本篇的 finally 依赖它正确工作。

还有一个边界：finally 回调是异步函数时，它返回的 promise 被忽略，但回调内部如果抛错，那个错误不会同步冒到包装函数里。

```js
function demoAsyncFinallyError() {
  return Promise.resolve(1).finally(async () => {
    throw new Error("异步清理出错");
  });
}
```

这个返回的 promise 会成功，值是 1，不会失败。因为异步函数抛错会变成它自己返回的 promise 的拒绝，而 finally 不接收也不等待这个返回值。这是 finally 与 async 回调组合时的经典陷阱，需要在回调里自己处理错误，或者改用 `.then()` 显式等待清理逻辑。

理解这一层，才算真正搞懂 finally "返回值无效" 的全部含义：它不只忽略普通返回值，连异步清理的错误也一起忽略了。

## 常见坑

把 catch 写成独立函数声明并命名为 catch，保留字会报语法错。放在类方法或对象简写里可以直接叫 catch，独立函数换个名字。

finally 回调忘了调用，只写了 return value。清理逻辑根本没跑，finally 退化成纯透传。

失败分支写成 return reason 而不是 throw reason，会把失败变成成功，原因被当成成功值传下去。

以为 finally 的返回值会改变结果。它只做副作用，返回值被丢弃，状态和数据都跟随旧 promise。

混淆 finally 里抛错和正常返回的差别。抛错会改变状态，正常返回不会，调试时容易看错源头。

面试只要求实现单个方法时，从构造器开始重写整个 Promise，浪费大量时间。直接在官方 Promise.prototype 上覆盖即可。

把 finally 用于需要等待的异步清理。它不会等待回调返回的 promise，异步清理要显式用 await 链。

## 面试官会问什么

**问：catch 和 finally 属于 Promise A+ 规范吗？**

不属于。A+ 规范只定义 then 一个实例方法，catch 和 finally 是 ES6 在语言层面新增的便利方法，都能基于 then 实现。所以手写 Promise 到 A+ 规范就是完整答案，这两个方法是加分项。

**问：finally 的回调拿到的数据是什么？**

什么都拿不到，参数列表是空的。finally 的语义是无差别的收尾，不区分成功失败，所以刻意不传参数。需要根据结果分支就改用 then 的两个回调。

**问：finally 里 return 一个值，结果会变吗？**

不会。返回的新 promise 状态和值都和旧 promise 完全一致。finally 忽略回调返回值，这是设计上刻意做的，防止清理逻辑干扰业务数据。

**问：什么情况下 finally 会改变结果？**

只有回调里抛错。抛出的错误会成为新 promise 的失败原因，覆盖掉原本的结果。这也是 finally 唯一能影响数据流的方式。

**问：面试只让我实现 finally，该写在哪里？**

直接覆盖官方 Promise.prototype.finally 即可，不需要重写整个 Promise 类。用 this.then 注册成功和失败两个回调，各自包一层函数调用 onSettled 再透传结果。几行代码就是满分答案。

## 总结

catch 和 finally 都是 then 的语法糖，理解这一点，实现就变成了组合题而不是构造题。catch 一行 `then(undefined, onRejected)`，成功放行失败拦截。finally 用包装函数罩住 onSettled，成功时 return value 原样透传，失败时 throw reason 让原因穿透，回调无参且返回值被丢弃，只有抛错才改变状态。

定位上记住两条：写完整 Promise 到 A+ 规范就够，catch 和 finally 是 ES6 扩展；单独考某个方法时在官方原型上覆盖，别从头重写。

工程里 finally 最实用的场景是兜底清理，比如请求结束关 loading。它保证异常路径和成功路径都能执行清理，又不会碰业务数据。

上一篇讲的是执行队列和链式调用的收官，这一篇把 catch 和 finally 两个扩展方法补齐，手写 Promise 系列到这里就完整了。下一篇转向静态方法 resolve 和 reject，讲另一种不需要实例的写法。

⬅️ 上一篇：[手写Promise-完成核心代码](/2026/12/05/duiyi/1718-interview-m04-011/) ｜ 下一篇：[手写Promise-resolve和reject](/2026/12/05/duiyi/1720-interview-m04-013/) ➡️ ｜ 返回模块 ｜ 所属合集
