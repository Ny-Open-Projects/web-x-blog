---
disableNunjucks: true
title: "手写 Promise 静态方法：resolve 的三分支与 reject"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "04 Promise"]
---

# 手写 Promise 静态方法：resolve 的三分支与 reject
> **合集**：笔面试专题 ｜ **模块**：04 Promise ｜ **阅读**：约 12 分钟

Promise 的静态方法不需要创建对象实例，直接通过构造函数属性调用。这篇实现其中最常用的两个：resolve 和 reject。resolve 要分三种情况处理，传入的已经是 Promise 就原样返回，是 PromiseLike 就包装一层保持状态，是普通值就直接完成；reject 简单粗暴，无条件返回失败 Promise。最后讲清面试里到底该写在哪里。

## 你将学到

- 分清静态方法和实例方法，理解为什么它们挂在构造函数上
- 用类属性赋值和 static 语法两种写法实现同一个静态方法
- 讲清 resolve 的三分支：Promise 实例、PromiseLike、普通值
- 理解 PromiseLike 判定为什么要检查 then 是不是函数
- 实现 reject 的极简版本，说清它为什么不做类型判断
- 掌握面试只考局部方法时在官方 Promise 上覆盖的做法
- 用原生 Promise 对照验证自写实现的行为

## 一、静态方法与实例方法的区别

前面写的 then、catch、finally 都是实例方法，要先 new 一个 Promise 才能调用。静态方法不一样，它挂在构造函数本身上，直接 `Promise.resolve(...)` 就能用。

```js
const p1 = new Promise(function (resolve) {
  resolve(1);
});
const p2 = Promise.resolve(1);
```

p1 和 p2 都是成功的 Promise，成功值都是 1。区别在于 p1 要走一遍构造器、executor、状态流转，p2 是工厂方法一步到位。静态方法本质上是 Promise 这个构造函数上的属性，调用它不需要实例。

从实现角度看，静态方法就是给构造函数加一个函数属性。

```js
function MyPromise() {}

MyPromise.resolve = function (data) {};
MyPromise.reject = function (reason) {};
```

也可以用 ES6 的 static 语法写在类内部。

```js
class MyPromise {
  static resolve(data) {}
  static reject(reason) {}
}
```

两种写法效果基本相同，静态方法都在构造函数对象上，不在实例原型上。细微差别是 static 方法不可枚举，直接赋值的属性默认可枚举，日常使用感知不到。

## 二、两种写法的取舍

面试官可能让你选一种写，或者问哪种更好。源课里的观点是类属性赋值更好，理由是逻辑高聚合。

```js
MyPromise.resolve = function (data) {
  // 完整实现
};
```

这种写法把 resolve 的逻辑集中在一处，和 MyPromise 的定义紧密相连。static 语法写在类的内部，从类的角度看更整齐，但如果类定义在文件中间，静态方法也会跟着挤在中间，读起来不一定更清楚。

```js
class MyPromise {
  constructor(executor) {}
  then(onFulfilled, onRejected) {}
  finally(onSettled) {}
  static resolve(data) {}
  static reject(reason) {}
}
```

实际项目里 static 语法更常见，因为它语义明确，一眼就知道这是静态方法。两种都能拿分，选一种写熟，被问到时说出另一种也知道就行。

本篇为了和源码仓库的实现对齐，主要采用第一种类属性赋值的写法，同时给出 static 版本对照。

## 三、resolve 的三种情况

resolve 的核心功能一句话：返回一个已经完成或者状态已确定的 Promise。但它对手里的 data 要分三种情况处理。

第一种，data 本身就是当前类的实例。直接返回 data，不做任何处理。

```js
if (data instanceof MyPromise) {
  return data;
}
```

这是幂等性保证。`Promise.resolve(existingPromise) === existingPromise` 在原生里成立，自写实现也要做到。如果这里重新 new 一个并把 existingPromise 塞进去，虽然结果状态一样，但返回的是新对象，幂等性就破了。面试追问时常考这一点。

第二种，data 是 PromiseLike，也就是一个实现了 then 方法但不是当前类实例的对象。

```js
if (isPromiseLike(data)) {
  return new MyPromise(function (resolve, reject) {
    data.then(resolve, reject);
  });
}
```

包装一层新 Promise，把它的 resolve 和 reject 交给 data.then 当回调。这样 data 成功时新 Promise 成功，data 失败时新 Promise 失败，状态跟随 data。这是 A+ 规范里 thenable 吸收思想的复用。

PromiseLike 和 Promise 实例的区别在于来源。MyPromise 实例是自己类造的，能直接用；PromiseLike 是别的库或别的实现造的，只符合 thenable 协议，得包一层才能纳入自己的体系。

第三种，普通值。直接 new 一个并立刻 resolve。

```js
return new MyPromise(function (resolve) {
  resolve(data);
});
```

这是平时最常见的用法。`Promise.resolve(1)` 传的就是普通数字，拿到一个成功值为 1 的 Promise。

## 四、PromiseLike 判定为什么检查 then

判定函数长这样。

```js
function isPromiseLike(obj) {
  return obj !== null &&
    (typeof obj === "object" || typeof obj === "function") &&
    typeof obj.then === "function";
}
```

三个条件缺一不可。

第一，排除 null。直接写 `obj && typeof obj.then === "function"` 也能排除 null 和 undefined，但显式写出来更清楚。

第二，限定对象或函数。原始值比如数字、字符串不会有 then 属性，理论上判断也没问题，但显式限定类型符合 thenable 规范的定义，也避免给原始值挂属性这种边缘情况。

第三，检查 then 是函数。光有 then 属性不够，必须是可调用的。如果一个对象的 then 是字符串，`data.then(resolve, reject)` 会抛错，把它当 PromiseLike 处理就炸了。

```js
const fakeThen = { then: "not a function" };
```

这个对象有 then 但不是函数，不该被当 PromiseLike。判定函数会返回 false，走普通值分支，包装成一个成功值是这个对象的 Promise，行为正确。

反例是只写 `if (data.then)`，把上面这个假对象误判成 PromiseLike，调用时直接报错。面试里把三个条件说出来，能体现对 A+ 规范的理解深度。

## 五、reject 为什么极简

resolve 有三分支，reject 却只有一个动作。

```js
MyPromise.reject = function (reason) {
  return new MyPromise(function (resolve, reject) {
    reject(reason);
  });
};
```

无条件 new 一个并立刻 reject，不做任何类型判断。原因很直接：失败原因可以是任何值，不需要解析。

resolve 之所以要分情况，是因为传入的值本身可能携带"我要以什么状态完成"的信息。Promise 实例和 PromiseLike 都有自己的状态，resolve 必须尊重它们，不能粗暴地把它们当成成功值。这是 resolve 的语义决定的：它要吸收传入值的状态。

reject 没有这个负担。失败原因就是失败原因，哪怕传进去的是一个 Promise，也只是一个"失败原因是某个 Promise 对象"的失败，不需要等待它、吸收它。原生行为如此，规范如此，照做即可。

```js
Promise.reject(Promise.resolve(1));
```

这个 Promise 是失败的，失败原因是那个成功的 Promise 对象本身。它不会变成成功，也不会等待里面的 1。这正是 reject 不判断类型的证据。

有个常见的对比问题：resolve 传 Promise 会吸收状态，reject 传 Promise 不会。面试问到就按这个逻辑答，根源是两者语义不同，一个要吸收状态一个只记录原因。

## 六、完整实现与对照验证

把两个静态方法合在一起。

```js
function isPromiseLike(obj) {
  return obj !== null &&
    (typeof obj === "object" || typeof obj === "function") &&
    typeof obj.then === "function";
}

MyPromise.resolve = function (data) {
  if (data instanceof MyPromise) {
    return data;
  }

  if (isPromiseLike(data)) {
    return new MyPromise(function (resolve, reject) {
      data.then(resolve, reject);
    });
  }

  return new MyPromise(function (resolve) {
    resolve(data);
  });
};

MyPromise.reject = function (reason) {
  return new MyPromise(function (resolve, reject) {
    reject(reason);
  });
};
```

对照原生验证三种输入。

```js
function snapshot(promise) {
  return promise.then(
    function (value) { return { state: "成功", value: value }; },
    function (reason) { return { state: "失败", value: reason }; }
  );
}
```

snapshot 把任意 Promise 的终态归一成普通对象，方便比较。用普通值调用，两个版本都得到成功值本身。用同类实例调用，两个版本都返回传入的同一个对象。用 PromiseLike 调用，两个版本都得到跟随该对象状态的新 Promise。

验证幂等性时只用 assert 比较引用。

```js
function checkIdentity(Constructor) {
  const p = Constructor.resolve(1);
  console.log(Constructor.resolve(p) === p);
}
```

两个构造函数都应该打印 true。这个测试简单但很有说服力，能让面试官看到你注意到了别人容易漏的幂等性。

## 七、面试里到底写在哪里

这是本篇最实用的部分，直接决定笔试能拿多少分。

场景一，题目是"手写一个 Promise"。这时写完整的 A+ 实现，包括构造器、状态机、then、thenable 吸收、微任务调度。写完这些已经是高分，静态方法可以顺手加上，但不是必须。

场景二，题目是"实现 Promise.resolve 方法"或"实现 Promise.reject"。这种题只要求局部，千万不要从构造器开始默写整个 Promise。正确的做法是在官方 Promise 上直接覆盖。

```js
Promise.resolve = function (data) {
  if (data instanceof Promise) return data;
  if (data && typeof data.then === "function") {
    return new Promise(function (resolve, reject) {
      data.then(resolve, reject);
    });
  }
  return new Promise(function (resolve) {
    resolve(data);
  });
};
```

注意这里所有 instanceof 和 new 都换成官方 Promise，因为题目让你实现的是官方版本。完整手写一遍要半小时到一小时，笔试给的时间往往只有十分钟，全写进去时间不够，还容易在细枝末节上出错，反而拿不到这题的分。

场景三，题目是"在你的 MyPromise 上补充静态方法"。这时用前面的类属性赋值或 static 语法，instanceof 判断换成 MyPromise。

三种场景的代码逻辑完全一样，只是挂载位置和类名不同。面试时先听清题目要求哪种，再决定写在哪里。这一步判断比代码本身更重要。

## 八、和 thenable 吸收的关系

resolve 的第二种情况，本质上和 then 里的 thenable 吸收是同一套思想。

then 处理回调返回值时，如果发现返回值是 thenable，就把新 Promise 的决议权交给它。resolve 处理传入值时，如果发现是 PromiseLike，也把新 Promise 的决议权交给它。两处都在做同一件事：遇到"自带状态的对象"就把自己的状态绑定过去，而不是把它当普通数据。

```js
const thenable = {
  then: function (resolve, reject) {
    setTimeout(function () {
      resolve("来自 thenable");
    }, 0);
  },
};

const p = Promise.resolve(thenable);
```

p 会在 setTimeout 触发后变成成功，成功值是"来自 thenable"。它不会立刻完成，因为要等 thenable 决议。这就是"状态跟随"的具体表现。

理解这层关系，就能把 then 和 resolve 的实现统一起来看：它们共享一个 isPromiseLike 判定，共享一套状态跟随逻辑。面试里如果能主动指出这个联系，说明你是从规范层面理解，不是孤立背代码。

## 九、为什么 instanceof 在原样返回分支不可替代

第一分支用 `data instanceof MyPromise`，看起来简单，其实是最准确的判断方式。换成别的写法都会出问题。

有人想用 isPromiseLike 代替，觉得反正都是判定 Promise。不行，因为 isPromiseLike 会把别的库的 Promise 也判成真，那样就走不到"原样返回"分支，而是进去包装一层。虽然包装后状态一样，但返回了新对象，幂等性丢了。

```js
function badResolve(data) {
  if (isPromiseLike(data)) {
    return data;
  }
  return new MyPromise(function (resolve) {
    resolve(data);
  });
}
```

这个错误版本把任何 PromiseLike 都原样返回。问题是返回的那个对象不一定是 MyPromise 实例，它没有我们实现里的其他方法，调用方以为拿到的是 MyPromise 却拿不到，后面链式调用可能出问题。

正确做法是分层：instanceof 判断"是不是我这个类的实例"，是就原样返回；isPromiseLike 判断"是不是符合协议的外部对象"，是就包装。两个判断各管一层，不能混用。

instanceof 的原理是检查原型链上有没有 MyPromise.prototype。自己类 new 出来的实例天然满足，外部对象不满足。这个判断精确、高效，是这一分支的唯一正确选择。

还有一个边界：跨 realm 的对象。iframe 里创建的 Promise 和主页面里的 Promise 不是同一个构造函数，instanceof 会失效。这种极端场景在前端面试里几乎不考，知道有这回事即可，真遇到了要用 Object.prototype.toString 或 Symbol.toStringTag 判定。

## 十、resolve 的同步与异步时序

一个容易被追问的点：resolve 返回的 Promise 是同步完成还是异步完成？答案是同步决议状态，但回调仍然异步执行。

```js
function demoTiming() {
  console.log("开始");
  const p = Promise.resolve(1);
  p.then(function (v) {
    console.log("then 回调", v);
  });
  console.log("结束");
}
```

输出是开始、结束、then 回调。p 在 `Promise.resolve(1)` 那一刻就已经是成功态了，但 then 里的回调还是被放进微队列，等同步代码跑完才执行。这是 Promise 的基本时序约束，静态方法也不例。

自写实现里，`new MyPromise(function (resolve) { resolve(data); })` 的 executor 是同步执行的，resolve 立刻把状态改成 fulfilled。如果 then 的实现把回调放进微队列，时序就和原生一致。要是 then 里同步调回调，输出会变成开始、then 回调、结束，和原生对不上。

thenable 分支的时序稍有不同。

```js
const delayed = {
  then: function (resolve) {
    setTimeout(function () {
      resolve("延迟值");
    }, 0);
  },
};

Promise.resolve(delayed).then(function (v) {
  console.log(v);
});
```

这里 Promise.resolve 返回的 Promise 不会立刻完成，要等 thenable 里的 setTimeout 触发。状态跟随 thenable 的决议时机，这正是"状态跟随"的完整含义，不只是跟随值，还跟随时机。

面试如果问"Promise.resolve 是同步还是异步"，不能简单答一个词。准确说法是：决议动作同步发起，但对 thenable 会等待其决议；回调执行始终是异步的，走微队列。

## 十一、把静态方法放进完整类的位置

静态方法在整个 MyPromise 里的位置，决定了它们和实例方法的关系。给出一个结构完整的骨架，重点看静态方法和实例方法是怎么共存的。

```js
const PENDING = "pending";
const FULFILLED = "fulfilled";
const REJECTED = "rejected";

class MyPromise {
  constructor(executor) {
    this.state = PENDING;
    this.value = undefined;
    this.callbacks = [];
    var self = this;

    function resolve(value) {
      if (self.state !== PENDING) return;
      self.state = FULFILLED;
      self.value = value;
      self.flush();
    }

    function reject(reason) {
      if (self.state !== PENDING) return;
      self.state = REJECTED;
      self.value = reason;
      self.flush();
    }

    executor(resolve, reject);
  }

  flush() {}

  then(onFulfilled, onRejected) {}

  catch(onRejected) {
    return this.then(undefined, onRejected);
  }

  finally(onSettled) {
    return this.then(
      function (value) {
        onSettled();
        return value;
      },
      function (reason) {
        onSettled();
        throw reason;
      }
    );
  }
}

MyPromise.resolve = function (data) {
  if (data instanceof MyPromise) return data;
  if (data && typeof data.then === "function") {
    return new MyPromise(function (resolve, reject) {
      data.then(resolve, reject);
    });
  }
  return new MyPromise(function (resolve) {
    resolve(data);
  });
};

MyPromise.reject = function (reason) {
  return new MyPromise(function (resolve, reject) {
    reject(reason);
  });
};
```

实例方法定义在 class 内部，静态方法挂在 class 外部的构造函数对象上。两类方法各司其职：实例方法操作某个具体 Promise 的状态和回调队列，静态方法凭空造出一个新 Promise。

resolve 之所以能放在外部单独定义，是因为它只需要 new MyPromise 和 instanceof MyPromise，不需要访问类的私有字段。如果一个静态方法要读类内部的私有属性，就得用 static 语法写在类里，因为外部函数访问不到私有字段。

## 十二、常见错误写法逐个拆

收集几种面试里高频的错误写法，逐个说明错在哪，考试时避开。

错误一，忘记返回。

```js
MyPromise.resolve = function (data) {
  new MyPromise(function (resolve) {
    resolve(data);
  });
};
```

函数没有 return，调用结果是 undefined。静态方法必须返回 Promise，这是最基本的契约。

错误二，把参数当 executor 用。

```js
MyPromise.resolve = function (data) {
  return new MyPromise(data);
};
```

data 是要包装的值，不是执行器函数。这样写 executor 位置放了普通值，构造时调用 executor 会直接报错。

错误三，用等号比较状态。

```js
MyPromise.resolve = function (data) {
  if (data.constructor === MyPromise) return data;
};
```

constructor 属性可以被改写，不如 instanceof 可靠。而且普通值比如数字也有 constructor，虽然不等于 MyPromise，但语义上绕了一圈。用 instanceof 最直接。

错误四，PromiseLike 分支里异步包裹。

```js
MyPromise.resolve = function (data) {
  if (data && typeof data.then === "function") {
    return new MyPromise(function (resolve) {
      setTimeout(function () {
        resolve(data);
      }, 0);
    });
  }
};
```

把 thenable 当普通值延迟包装，得到的新 Promise 成功值是 thenable 对象本身，而不是它决议后的值。状态没有跟随，语义完全错了。正确写法是 `data.then(resolve, reject)`，把决议权直接交给它。

错误五，reject 里判断参数类型。

```js
MyPromise.reject = function (reason) {
  if (reason instanceof MyPromise) return reason;
};
```

这更离谱，传一个 Promise 给 reject，返回那个 Promise 本身，结果是成功的，和 reject 该有的失败语义完全相反。reject 永远返回失败 Promise，不做任何判断。

## 十三、resolve 在真实代码里的典型用法

静态方法不只是面试题，日常开发里到处都是。看几个常见场景，能理解它为什么这么设计。

把同步值转成 Promise，让接口统一返回 Promise。

```js
function getUser(id) {
  if (!id) {
    return Promise.resolve(null);
  }
  return fetch("/api/user/" + id).then(function (res) {
    return res.json();
  });
}
```

这个函数的两条路径都返回 Promise，调用方可以统一用 then 或 await，不用判断"这次是不是同步返回"。这就是 resolve 最朴素的用途：把普通值提升到 Promise 世界。

并行聚合时把非 Promise 值统一包装。

```js
function loadAll(items) {
  const tasks = items.map(function (item) {
    if (item.ready) {
      return Promise.resolve(item.value);
    }
    return fetchValue(item.id);
  });
  return Promise.all(tasks);
}
```

有的 item 已经有值，有的是异步去取。统一转成 Promise 后就能交给 all 处理，不用把同步和异步分开写。这是 Promise 组合场景里的常见技巧。

作为默认返回值兜底。

```js
function queryWithCache(key) {
  const cached = cache.get(key);
  if (cached !== undefined) {
    return Promise.resolve(cached);
  }
  return request(key).then(function (data) {
    cache.set(key, data);
    return data;
  });
}
```

命中缓存时返回一个已完成 Promise，调用方的写法和不命中时完全一样。缓存对调用方透明，这是 resolve 带来的抽象能力。

这些场景都印证了 resolve 三分支设计的价值：传 Promise 原样返回让链式调用不断链，传 thenable 包装让外部实现能纳入体系，传普通值直接包装让同步异步统一。

## 十四、与 all、race 等静态方法的关系

本篇只实现 resolve 和 reject，但静态方法家族还有 all、allSettled、race、any。它们之间不是孤立的，resolve 常常被其他静态方法内部调用。

以 all 为例，它会遍历传入的每一项，把非 Promise 值转成 Promise 再统计。

```js
function simpleAll(items) {
  return Promise.resolve(items).then(function (list) {
    return new Promise(function (resolve, reject) {
      const results = [];
      let done = 0;
      list.forEach(function (item, index) {
        Promise.resolve(item).then(function (value) {
          results[index] = value;
          done++;
          if (done === list.length) resolve(results);
        }, reject);
      });
      if (list.length === 0) resolve(results);
    });
  });
}
```

这里用了两次 resolve。开头 `Promise.resolve(items)` 把可能是 PromiseLike 的输入统一成标准 Promise，内部 `Promise.resolve(item)` 把每个元素统一成 Promise。没有 resolve，all 的实现要自己处理每种输入类型，代码会复杂得多。

reject 在静态方法里也有用，比如 race 遇到空数组返回永远 pending 的 Promise，all 遇到非迭代器输入直接 reject。

```js
function simpleRace(items) {
  return new Promise(function (resolve, reject) {
    if (!items || typeof items[Symbol.iterator] !== "function") {
      reject(new TypeError("参数必须是可迭代对象"));
      return;
    }
    items.forEach(function (item) {
      Promise.resolve(item).then(resolve, reject);
    });
  });
}
```

理解 resolve 和 reject 是其他静态方法的基础构件，就知道为什么面试常常单独考这两个。它们是地基，地基打牢了，all、race 都是在上面搭的。

## 十五、从规范角度看三分支

Promise A+ 规范里有一个核心概念叫 Promise Resolution Procedure，也就是 promise 决议过程。resolve 的三分支正是这个过程的具体落地。

规范说的是：当一个 promise 用值 x 决议时，如果 x 是 promise 本身，不做处理；如果 x 是 thenable，就调用它的 then 并采用其状态；否则用 x 完成 promise。

```text
输入 x
  ├─ 是自身实例 → 原样返回
  ├─ 是 thenable → 包装，状态跟随 x
  └─ 普通值 → 直接完成，值为 x
```

把这段规范文字和我们的代码对照，三分支一一对应。第一分支对应"x 是 promise 本身"，第二分支对应"thenable"，第三分支对应"otherwise"。

```js
MyPromise.resolve = function (data) {
  if (data instanceof MyPromise) return data;
  if (data && typeof data.then === "function") {
    return new MyPromise(function (resolve, reject) {
      data.then(resolve, reject);
    });
  }
  return new MyPromise(function (resolve) {
    resolve(data);
  });
};
```

看懂这层对应，就不是在背三分支，而是在实现规范。面试时说"我按 A+ 的决议过程写，分三种情况"，比干巴巴说"分三种"更有分量。

规范里还有一条：决议过程要防止循环引用，也就是 thenable 的 then 把自己的 promise 传回来会造成无限递归。这条属于进阶内容，笔试很少要求，知道有这个边界即可。

## 十六、一个完整可运行的验证脚本

把实现和测试放在一起，存成 js 文件直接用 node 跑，能验证所有分支。

```js
const PENDING = "pending";
const FULFILLED = "fulfilled";
const REJECTED = "rejected";

class MyPromise {
  constructor(executor) {
    this.state = PENDING;
    this.value = undefined;
    this.callbacks = [];
    const self = this;

    function resolve(value) {
      if (self.state !== PENDING) return;
      self.state = FULFILLED;
      self.value = value;
    }

    function reject(reason) {
      if (self.state !== PENDING) return;
      self.state = REJECTED;
      self.value = reason;
    }

    executor(resolve, reject);
  }
}

MyPromise.resolve = function (data) {
  if (data instanceof MyPromise) return data;
  if (data && typeof data.then === "function") {
    return new MyPromise(function (resolve, reject) {
      data.then(resolve, reject);
    });
  }
  return new MyPromise(function (resolve) {
    resolve(data);
  });
};

MyPromise.reject = function (reason) {
  return new MyPromise(function (resolve, reject) {
    reject(reason);
  });
};

const input = 1;
const p1 = MyPromise.resolve(input);
const p2 = MyPromise.resolve(p1);
console.log("幂等性:", p2 === p1);
console.log("普通值:", p1.state, p1.value);

const rejected = MyPromise.reject("原因");
console.log("拒绝:", rejected.state, rejected.value);
```

这个简化版只保留了状态字段，没有实现 then 的回调队列，所以对 PromiseLike 分支只验证到"返回的是 MyPromise 实例"这一层，不验证状态跟随。测试幂等性和普通值分支完全够用。

实际面试写代码时，可以先把这个骨架默出来，再根据题目要求补 then 和回调调度。分步写比一口气全写更稳，也方便每一步验证。

## 十七、手写系列的收官建议

到这里手写 Promise 系列全部讲完：构造器与 executor、状态不可逆、then 的参数与返回值、执行队列与链式调用、catch 与 finally、静态方法 resolve 与 reject，还差 all 系列留给下一篇。

如果把这些内容压缩成面试时的答题策略，可以按题目类型分三档应对。

第一档，题目只考一个方法。比如"实现 catch"、"实现 resolve"。直接在官方原型或构造函数上覆盖，写最小实现，十分钟内交卷。这类题考的是你对单个方法语义的理解，不要求完整体系。

第二档，题目考链式调用或核心机制。比如"实现 then 并支持链式"、"实现 thenable 吸收"。要写出状态机、回调队列、微任务调度、值穿透，这是 A+ 规范的核心，也是分值最高的部分。

第三档，题目明确要求手写完整 Promise。从构造器开始一路写到静态方法，这是最高要求，写出 A+ 规范就是满分，扩展方法加分。时间不够时优先保证核心机制正确，静态方法可以最后补。

三档的共同基础是状态机和 then。无论哪档，把这两块写扎实都不会错。扩展方法都是 then 的包装，静态方法都是 new Promise 的封装，本质简单。

准备面试时建议按这个顺序动手：先默写一遍完整类，确保状态机和 then 能跑通；再把 catch、finally、resolve、reject 逐个补上，每次补完用原生 Promise 做对照；最后练几道输出顺序题，巩固微队列时序。这样练下来，遇到任何变体都有底气，不会临场卡壳。

面试里还有一种追问方式：给你一段输出顺序的题，问浏览器打印什么。这类题不要求写代码，只考微任务和宏任务时序。前面讲 catch、finally 和 resolve 时都强调过回调异步执行，记住"状态同步决议，回调微队列执行"这句话，大部分输出题都能推出来。

## 十八、reject 的一个反直觉示例

面试里偶尔会拿这个例子挖坑，值得单独记一笔。

```js
const inner = Promise.resolve("成功值");
const outer = Promise.reject(inner);

outer.catch(function (reason) {
  console.log(reason === inner);
  console.log("失败原因是那个 Promise 对象本身");
});
```

很多人第一反应是 outer 会跟着 inner 变成成功，因为 resolve 会吸收状态。错。outer 是失败的，失败原因就是 inner 这个对象本身。两行都会执行，第一行打印 true，证明 reason 就是传进去的那个 inner。

原因在于吸收状态是 resolve 的专属行为，reject 不做这件事。resolve 的语义是"用某个值完成"，这个值如果自带状态就得尊重它；reject 的语义是"用某个原因失败"，原因就是数据，不管它是什么类型。

```js
function checkReject(Constructor) {
  const inner = Constructor.resolve(1);
  const outer = Constructor.reject(inner);
  outer.then(
    function () { console.log("不该成功"); },
    function (reason) { console.log(reason === inner); }
  );
}
```

用自写版本和原生版本各跑一次，都会打印 true。这个对照能验证 reject 实现得对不对，也顺带复习了两种语义的差别。记住一句口诀就不会混：resolve 看值里有没有状态要吸收，reject 只管把原因记下来，值是什么原样当原因。面试里把这句说出来，再配上代码，条理就非常清楚了。这也是本篇从头到尾想强调的一点：三分支不是死记硬背的规则，而是从 resolve 的语义一步步推出来的结果，理解了语义，代码自然就写得出来，也不用担心记混分支顺序。

## 常见坑

instanceof 判断写成官方 Promise，但实现的是自己的 MyPromise，导致自己的实例走不到原样返回分支。挂载位置和判断的类名要一致。

PromiseLike 判定只检查 then 属性存在，没检查它是不是函数，遇到 then 是字符串的对象会调用报错。

resolve 的三分支顺序颠倒，把普通值分支写在前面，Promise 实例会被当成普通值重新包装，幂等性丢失。

reject 里画蛇添足加类型判断，比如传入 Promise 时等待它，反而偏离了原生行为。

面试只考局部方法时从头重写整个 Promise，时间不够写不完，题目要的那几行反而没写到。

忘记 new，直接 `return resolve(data)`，返回的不是 Promise 实例。静态方法必须返回 Promise。

## 面试官会问什么

**问：Promise.resolve 传入一个 Promise 会发生什么？**

原样返回同一个对象，不会创建新的。这是幂等性要求，原生实现就是这样，`Promise.resolve(p) === p` 为 true。自写实现要用 instanceof 判断并直接返回。

**问：PromiseLike 是什么，怎么判定？**

实现了 then 方法、符合 A+ 规范但不是当前 Promise 实例的对象。判定要检查对象非空、类型是对象或函数、then 是函数三个条件。判定通过后包装一层新 Promise，状态跟随它。

**问：为什么 reject 不做类型判断？**

失败原因可以是任何值，不需要解析状态。resolve 要吸收传入值的状态所以分三情况，reject 只需记录原因，传什么都当失败原因，包括一个 Promise 对象。

**问：静态方法写在哪里？**

挂在构造函数上，可以用 `MyPromise.resolve = function` 类属性赋值，也可以用 static 语法。实例方法挂在原型上，两者位置不同。面试只考单个静态方法时，直接在官方 Promise 上覆盖最省时间。

**问：resolve 的 thenable 吸收和 then 的返回值处理有什么关系？**

同一套思想。then 遇到回调返回 thenable 就让新 Promise 状态跟随它，resolve 遇到传入值是 PromiseLike 也让新 Promise 状态跟随它。两处共用 isPromiseLike 判定和状态绑定逻辑。

## 总结

resolve 的三分支来自它的语义：返回一个状态已确定的 Promise，同时尊重传入值自带的状态。已经是同类实例就原样返回保证幂等，是 PromiseLike 就包装一层保持状态跟随，是普通值就直接完成。reject 没有吸收状态的负担，无条件返回失败 Promise 即可。

写法上有类属性赋值和 static 语法两种，逻辑一样。真正要在面试里想清楚的是写在哪里：完整手写题写到 A+ 规范就够，单独考某个方法时在官方 Promise 上覆盖，别从头重写浪费时间。

上一篇补齐了 catch 和 finally，这一篇补上两个静态方法，手写 Promise 系列彻底收官。从构造器到状态机，从 then 到静态方法，整条链走完，面试里遇到手写 Promise 的任何变体都能从容应对。

⬅️ 上一篇：[手写Promise-catch和finally](/2026/12/05/duiyi/1719-interview-m04-012/) ｜ 下一篇：[手写Promise-all](/2026/12/05/duiyi/1721-interview-m04-014/) ➡️ ｜ 返回模块 ｜ 所属合集
