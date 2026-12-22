---
disableNunjucks: true
title: "Promise 静态方法精讲：all、any、race、allSettled"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "04 Promise"]
---

# Promise 静态方法精讲：all、any、race、allSettled

> **合集**：笔面试专题 ｜ **模块**：04 Promise ｜ **阅读**：约 28 分钟

当多个异步任务需要同时发起、再统一汇总结果时，靠手动维护计数很容易写出漏处理或重复回调的代码。Promise 提供的六个静态方法正是为这类并发编排准备的。这篇从一次同时做饭、洗衣、扫地的场景出发，逐个拆解 `resolve`、`reject`、`all`、`any`、`race`、`allSettled` 的语义与返回值，再用四道基于 `fetchStudents` 的经典代码题把选型思路固定下来。

## 你将学到

- 为什么多个异步任务同时启动后难以手动汇总结果
- `Promise.resolve` 与 `Promise.reject` 的快捷创建方式及返回值行为
- `Promise.all` 的全成功条件、结果顺序与失败短路机制
- `Promise.any` 的任一成功语义与 `AggregateError` 的读取方式
- `Promise.race` 的“第一个有结果”规则与挂起边界
- `Promise.allSettled` 的已决汇总结构与永不失败特性
- 四道 `fetchStudents` 代码题的逐题选型与实现
- 空数组、非 Promise 元素、挂起任务等细节与手写实现思路

## 一、从三个并行任务说起

先看一个生活化的场景。家里有三个待办任务：做饭、洗衣服、打扫卫生，分别交给电饭煲、洗衣机、扫地机器人去完成。用户操作它们启动后，不需要站在旁边等，可以去做别的事，因为它们完成后会各自给出反馈。

用代码表示这三个任务：

```js
function cook() {
  return new Promise((resolve, reject) => {
    console.log("打开电饭煲");
    setTimeout(() => {
      if (Math.random() < 0.5) {
        resolve("饭已煮好");
      } else {
        reject("做饭时忘了加水");
      }
    }, 2000);
  });
}

function wash() {
  return new Promise((resolve, reject) => {
    console.log("打开洗衣机");
    setTimeout(() => {
      if (Math.random() < 0.5) {
        resolve("衣服已洗好");
      } else {
        reject("洗衣服时停水了");
      }
    }, 2500);
  });
}

function sweep() {
  return new Promise((resolve, reject) => {
    console.log("启动扫地机器人");
    setTimeout(() => {
      if (Math.random() < 0.5) {
        resolve("地板已扫干净");
      } else {
        reject("扫地机器人被杂物卡住");
      }
    }, 3000);
  });
}
```

每个函数返回一个 Promise，内部用一个定时器模拟耗时，成功时 `resolve` 一句完成说明，失败时 `reject` 一句失败原因。三个任务耗时不同，2 秒、2.5 秒、3 秒，成功概率各一半。

现在的需求是：三个任务同时开始，不用等前一个结束再启动后一个；等全部任务都出结果后，给用户汇总一条报告，哪些成功、哪些失败都要说清楚。如果只靠 Promise 的基础链式写法，会遇到一个麻烦：直接调用三个函数确实能让它们同时启动，但要在哪里写汇总逻辑？

## 二、同时启动与串行的写法对比

先看三种写法分别会发生什么。

第一种是串行，前一个任务完成后再启动下一个：

```js
function runSerial() {
  return cook()
    .then((cookResult) => {
      console.log(cookResult);
      return wash();
    })
    .then((washResult) => {
      console.log(washResult);
      return sweep();
    })
    .then((sweepResult) => {
      console.log(sweepResult);
    })
    .catch((error) => {
      console.log("中途失败", error);
    });
}
```

串行总耗时是 2 + 2.5 + 3 = 7.5 秒，而且一旦做饭失败，后面洗衣和扫地都不会启动。这个写法适合有先后依赖的任务，例如必须登录拿到 token 才能拉取用户数据，但不适合三个互相独立的家务。

第二种是同时调用，各自挂后续处理：

```js
function runParallelWithoutSummary() {
  cook().then(
    (result) => console.log("做饭成功", result),
    (reason) => console.log("做饭失败", reason)
  );
  wash().then(
    (result) => console.log("洗衣成功", result),
    (reason) => console.log("洗衣失败", reason)
  );
  sweep().then(
    (result) => console.log("扫地成功", result),
    (reason) => console.log("扫地失败", reason)
  );
}
```

三个函数立刻被调用，定时器同时开始计时，总耗时约 3 秒，确实并行了。但汇总逻辑没有地方写。你只能在每个回调里记录状态，然后自己维护一个计数器，等三个回调都执行完再拼报告。如果任务数量动态变化，计数器逻辑很容易写错；如果某个任务内部抛异常没有被正确处理，计数永远不会到齐。

第三种就是静态方法。例如使用 `Promise.allSettled([cook(), wash(), sweep()])`，它会返回一个新的 Promise，等数组里三个任务全部有结果后完成，结果里逐项说明每个任务是成功还是失败。汇总逻辑只需要写在它的 `then` 里：

```js
function runAllSettled() {
  return Promise.allSettled([cook(), wash(), sweep()]).then((results) => {
    const report = results
      .map((item) => {
        return item.status === "fulfilled" ? item.value : item.reason;
      })
      .join("；");
    console.log(report);
    return report;
  });
}
```

这就是静态方法的价值：把“同时发起多个异步任务，再按统一规则合并状态”的逻辑封装成标准 API，不需要手写计数器和状态机。

## 三、resolve 与 reject：快捷创建已决任务

在讲四个组合方法之前，先看最简单的两个静态方法。`Promise.resolve(data)` 返回一个已经成功的 Promise，成功数据就是传入的 `data`：

```js
const resolved = Promise.resolve(1);

resolved.then((value) => {
  console.log("resolve 的值", value);
});

const equivalent = new Promise((resolve) => {
  resolve(1);
});

equivalent.then((value) => {
  console.log("构造函数的值", value);
});
```

两者效果完全一样，区别只是写法更短。`Promise.reject(reason)` 则返回一个已经失败的 Promise，失败原因就是传入的 `reason`：

```js
const rejected = Promise.reject(new Error("出错了"));

rejected.catch((reason) => {
  console.log("reject 的原因", reason.message);
});

const equivalentReject = new Promise((resolve, reject) => {
  reject(new Error("出错了"));
});

equivalentReject.catch((reason) => {
  console.log("构造函数的原因", reason.message);
});
```

`Promise.reject` 不会把传入的 Promise 再包一层，传什么就是什么失败原因。`Promise.resolve` 稍微特殊一点，如果传入的本身就是一个 Promise，它会判断构造函数是否相同，同类型直接返回原对象：

```js
const original = Promise.resolve("原始值");
const same = Promise.resolve(original);
console.log("是否是同一个对象", original === same);

const thenable = {
  then(resolve) {
    resolve("来自 thenable 的值");
  }
};

Promise.resolve(thenable).then((value) => {
  console.log("thenable 结果", value);
});
```

`original === same` 输出 `true`，因为传入的是原生 Promise，直接原样返回。传入一个带有 `then` 方法的普通对象时，`Promise.resolve` 会创建一个新 Promise，并让那个对象的 `then` 方法决定新 Promise 的结果，这叫 thenable 吸收。平时业务中这两个方法主要用于测试、模拟接口返回，或者在一些需要统一返回 Promise 的函数里做兜底。

## 四、Promise.all：全部成功才成功

`Promise.all(iterable)` 接收一个可迭代对象，通常是一个 Promise 数组，返回一个新的 Promise。它的规则可以用一句话概括：一个都不能少，全部成功才算成功。

```js
const allResult = Promise.all([
  Promise.resolve(1),
  Promise.resolve(2),
  Promise.resolve(3)
]);

allResult.then((values) => {
  console.log("全部成功", values);
});
```

三个任务都 fulfilled，所以 `allResult` 也 fulfilled，数据是数组 `[1, 2, 3]`。为什么结果是一个数组而不是单个值？因为 `all` 要等所有任务完成，每个任务都有一个数据，自然需要把它们收集到一起。数组里第 0 项对应传入数组的第 0 个任务，第 1 项对应第 1 个任务，依此类推。

顺序这一点是面试高频考点。结果数组的顺序和传入顺序一致，与哪个任务先完成无关。用不同延迟验证：

```js
function delayBy(value, wait) {
  return new Promise((resolve) => {
    setTimeout(() => resolve(value), wait);
  });
}

Promise.all([
  delayBy("第一页", 300),
  delayBy("第二页", 100),
  delayBy("第三页", 200)
]).then((values) => {
  console.log("按传入顺序汇总", values);
});
```

第二页最早完成，第一页最晚完成，但输出仍然是 `["第一页", "第二页", "第三页"]`。`Promise.all` 内部给每个任务记录了下标，完成时按原下标写入结果数组，所以最终顺序稳定。

如果数组里某个任务一直挂起，既不 resolve 也不 reject，那么 `Promise.all` 也一直 pending。因为条件“全部成功”永远无法满足：

```js
const pendingTask = new Promise(() => {
  console.log("这个任务永远不会 resolve 或 reject");
});

const waitingAll = Promise.all([Promise.resolve(1), pendingTask]);

setTimeout(() => {
  console.log("一秒后 waitingAll", waitingAll);
}, 1000);
```

一秒后打印会看到 `waitingAll` 是 pending。还有一个容易忽略的点：如果传入数组里包含非 Promise 的普通值，`Promise.all` 内部会用类似 `Promise.resolve` 的方式把它包装成成功状态：

```js
Promise.all([1, Promise.resolve(2), "三"]).then((values) => {
  console.log("混合元素", values);
});
```

输出 `[1, 2, "三"]`。空数组也有明确结果：

```js
Promise.all([]).then((values) => {
  console.log("空数组", values.length, values);
});
```

输出 `空数组 0 []`。从逻辑上讲，没有任何任务需要等待，全部成功的条件空真成立，所以立即成功并返回空数组。

## 五、Promise.all 的失败短路

只要数组里有一个任务失败，`Promise.all` 返回的新 Promise 就立即失败，失败原因就是第一个失败任务的原因：

```js
const allFailDemo = Promise.all([
  Promise.resolve(1),
  Promise.reject("第二个任务失败"),
  new Promise(() => {
    console.log("这个任务还在继续跑");
  })
]);

allFailDemo.catch((reason) => {
  console.log("all 失败原因", reason);
});
```

第二个任务失败后，`allFailDemo` 进入 rejected，catch 拿到字符串 `"第二个任务失败"`。第三个任务虽然永远 pending，但不影响 already rejected 的状态。

为什么失败时不汇总所有失败原因，而只给第一个？可以用百米短跑来理解：十个选手起跑，记录员负责记录全部选手的成绩。只要有一个人摔倒，记录员就知道这次任务不成立了，转身离开，不再等其他人跑完。此时他唯一确定的信息就是摔倒那个人的失败原因，其他人是成功还是失败、还有没有跑完，他都不知道，所以没法汇总。

需要特别注意一个实际行为：`Promise.all` 拒绝后，其他异步任务并没有被取消。它们依然在运行，定时器照样触发，网络请求照样返回，只是它们的结果会被 `Promise.all` 忽略，并且后续再有失败也不会生成未处理拒绝警告，因为 `all` 返回的 Promise 已经处理了第一个拒绝。前端代码里如果想真正中断请求，需要配合 `AbortController` 或者在业务回调里判断是否已经失败。

```js
function requestWithCancel() {
  const controller = new AbortController();
  const timeout = setTimeout(() => {
    controller.abort();
  }, 1000);

  return fetch("/api/data", { signal: controller.signal })
    .finally(() => clearTimeout(timeout));
}
```

这个例子说明 Promise 的组合方法只负责状态编排，不负责资源取消。理解这一点可以避免误以为 `Promise.all` 第一个失败后其他任务“自动停了”。

## 六、Promise.any：任一成功即可

`Promise.all` 要求所有任务都成功，条件比较严格。`Promise.any` 的规则相反：只要有一个任务成功，它就成功；只有全部任务都失败，它才失败。

```js
const anyResult = Promise.any([
  Promise.reject("第一个失败"),
  Promise.resolve("第二个成功"),
  Promise.resolve("第三个成功")
]);

anyResult.then((value) => {
  console.log("any 成功数据", value);
});
```

第一个任务立即失败，第二个任务成功，第三个也成功。由于任意一个成功就满足条件，`anyResult` fulfilled，成功数据是最先成功的那个任务的值，这里是 `"第二个成功"`。它的数据是单个值，不是数组，因为“任一成功”的场景只需要一个可用结果，不像 `all` 需要把所有结果收集起来。

设置不同延迟时，哪一个先成功就取哪一个：

```js
function delayTask(label, wait, shouldFail) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (shouldFail) {
        reject(label + " 失败");
      } else {
        resolve(label + " 成功");
      }
    }, wait);
  });
}

Promise.any([
  delayTask("第一页", 300, true),
  delayTask("第二页", 100, true),
  delayTask("第三页", 200, false)
]).then((value) => {
  console.log("最先成功的结果", value);
});
```

第一页 300 毫秒后失败，第二页 100 毫秒后失败，第三页 200 毫秒后成功。虽然第二页最早有结果，但它是失败，不满足“成功”条件；等到第三页成功时，`any` 立即 fulfilled，数据是 `"第三页 成功"`。后面第一页的失败被忽略。

如果所有任务都失败，`Promise.any` 会 reject，失败原因不是某一个任务的原因，而是一个 `AggregateError` 对象。这个对象有一个 `errors` 属性，里面按传入顺序保存了所有任务的失败原因：

```js
const allFailed = Promise.any([
  Promise.reject("错误一"),
  Promise.reject("错误二"),
  Promise.reject("错误三")
]);

allFailed.catch((error) => {
  console.log("错误类型", error.constructor.name);
  console.log("errors 数组", error.errors);
});
```

输出错误类型 `AggregateError`，`error.errors` 为 `["错误一", "错误二", "错误三"]`。读取全部失败信息时要访问 `error.errors`，直接打印 `error` 可能只看到一句笼统的描述。`AggregateError` 是现代 JavaScript 标准的一部分，浏览器在较新的版本中支持，Node 15 以后也内置了 `Promise.any`。如果运行环境版本较低提示 `Promise.any is not a function`，需要升级环境或者用 polyfill，代码本身没有写错。

空数组传给 `Promise.any` 会立即以 `AggregateError` 失败，`errors` 为空数组，因为“至少一个成功”在没有任何任务时无法满足。

## 七、Promise.race：第一个有结果者胜出

`Promise.race` 的规则是竞速：数组里哪个任务最先产生结果，不论是成功还是失败，它就把自己的状态和数据传给返回的新 Promise。

```js
const raceResult = Promise.race([
  Promise.reject("第一个立即失败"),
  new Promise((resolve) => {
    setTimeout(() => resolve("第二个稍后成功"), 100);
  }),
  Promise.resolve("第三个立即成功")
]);

raceResult.then(
  (value) => console.log("race 成功", value),
  (reason) => console.log("race 失败", reason)
);
```

第一个任务立即 rejected，第三个任务立即 fulfilled。同一轮同步创建中，按数组顺序处理，第一个任务已经决定了状态，所以 `raceResult` rejected，原因是 `"第一个立即失败"`。如果把第一个去掉：

```js
const raceSuccess = Promise.race([
  new Promise((resolve) => {
    setTimeout(() => resolve("慢任务"), 200);
  }),
  new Promise((resolve) => {
    setTimeout(() => resolve("快任务"), 50);
  })
]);

raceSuccess.then((value) => {
  console.log("race 结果", value);
});
```

这次 50 毫秒的任务先完成，输出 `"race 结果 快任务"`，200 毫秒的任务完成时结果被忽略。

`race` 的含义是“谁先有结果用谁”，不是“谁先成功用谁”。如果最先有结果的任务失败了，返回的 Promise 也失败：

```js
const raceFailed = Promise.race([
  new Promise((resolve, reject) => {
    setTimeout(() => reject("快速失败"), 30);
  }),
  new Promise((resolve) => {
    setTimeout(() => resolve("慢速成功"), 100);
  })
]);

raceFailed.catch((reason) => {
  console.log("race 失败原因", reason);
});
```

输出 `"race 失败原因 快速失败"`。因此 `race` 常被用来做超时控制，把真实请求和一个定时器 Promise 放进数组，如果定时器先 reject，整个 `race` 就失败，实现超时提示。

还有一个边界：如果传入空数组，`Promise.race([])` 会永远 pending，因为没有任何任务能产生结果，也就没有任务能决定最终状态。

```js
const emptyRace = Promise.race([]);

setTimeout(() => {
  console.log("空数组 race", emptyRace);
}, 100);
```

控制台显示 pending。这个行为和 `all([])`、`allSettled([])` 立即成功不同，面试里偶尔会考。

## 八、Promise.allSettled：等待所有任务已决

`Promise.all` 在第一个失败时立即短路，但在很多业务里，我们不想因为一个任务失败就丢掉其他任务的结果。`Promise.allSettled` 用于这种场景：等数组里所有任务都产生结果，无论成功还是失败，它自己永远成功。

```js
const settledResult = Promise.allSettled([
  Promise.resolve(1),
  Promise.reject("二"),
  Promise.resolve(3)
]);

settledResult.then((results) => {
  console.log(results);
});
```

输出是一个长度为 3 的数组，每一项是一个对象，描述对应任务的结果：

- 第一个任务成功，结果是 `{ status: "fulfilled", value: 1 }`。
- 第二个任务失败，结果是 `{ status: "rejected", reason: "二" }`。
- 第三个任务成功，结果是 `{ status: "fulfilled", value: 3 }`。

这里的关键词是 settled，中文常译为“已决”。一个 Promise 只有两种已决状态，fulfilled 和 rejected，pending 是未决。`allSettled` 的条件是“所有任务都不要再处于 pending”，只要都有结果了，它就 fulfilled。既然它不关心任务成功还是失败，就永远不会因为任务失败而 reject。

这个特性让它非常适合做汇总报告。例如同时请求多个互不依赖的接口，某个接口挂了不影响其他接口数据的展示，只需要把失败项标记出来：

```js
const apiResults = Promise.allSettled([
  delayTask("用户信息", 100, false),
  delayTask("订单列表", 150, true),
  delayTask("消息数量", 120, false)
]);

apiResults.then((results) => {
  const summary = results.map((item) => {
    if (item.status === "fulfilled") {
      return { ok: true, data: item.value };
    }
    return { ok: false, message: item.reason };
  });
  console.log(summary);
});
```

`results` 的顺序仍然按照传入数组的顺序排列，和任务完成的先后无关。如果某个任务一直 pending，`allSettled` 也跟着 pending。传入空数组时它立即成功并返回空数组。

## 九、四个方法横向对比与选型

六个静态方法放在一起对比：

| 方法 | 成功条件 | 失败条件 | 成功数据 | 失败原因 |
| --- | --- | --- | --- | --- |
| `Promise.resolve` | 直接成功 | 不会失败 | 传入值或吸收 thenable | 无 |
| `Promise.reject` | 不会成功 | 直接失败 | 无 | 传入原因 |
| `Promise.all` | 全部成功 | 任一失败立即失败 | 按传入顺序的数据数组 | 第一个失败任务的原因 |
| `Promise.any` | 任一成功 | 全部失败 | 最先成功的单个值 | `AggregateError`，`errors` 含全部原因 |
| `Promise.race` | 最先有结果的任务成功 | 最先有结果的任务失败 | 最先有结果任务的数据 | 最先有结果任务的原因 |
| `Promise.allSettled` | 全部任务都已决（必然） | 永不失败 | 每项 `{status, value/reason}` 数组 | 无 |

选型时先问自己三个问题：

1. 是需要全部成功，还是只要有一个成功就行，还是不管成功失败都要拿到所有结果？
2. 失败时是要立即停掉汇总，还是要收集所有失败原因？
3. 是只关心最先出结果的那一个，还是顺序无关、全部都要？

全部成功才能继续，例如获取十页数据全部合并，任一页失败就不再使用结果，选 `all`。只要有一个成功就能用，例如多个镜像源竞速获取同一份资源，选 `any`。不管成败都要逐项汇报，例如批量导入多行数据后显示哪几行成功哪几行失败，选 `allSettled`。只取最先出结果的任务，例如接口请求加超时控制，选 `race`。

## 十、fetchStudents：模拟网络请求

后面的四道练习题都基于同一个模拟函数 `fetchStudents(page)`。它接收页码，返回一个 Promise，在随机延迟后以一定概率失败或者返回该页的十个学生：

```js
function fetchStudents(page) {
  return new Promise((resolve, reject) => {
    const delay = Math.floor(Math.random() * 5000);

    setTimeout(() => {
      if (Math.random() < 0.3) {
        reject(new Error("网络错误！获取第" + page + "页数据失败！"));
        return;
      }

      const students = new Array(10).fill(null).map((item, index) => {
        const serial = (page - 1) * 10 + index + 1;
        return {
          id: "NO." + serial,
          name: "姓名" + serial
        };
      });

      resolve(students);
    }, delay);
  });
}
```

随机延迟范围 0 到 5 秒，失败概率 30%，成功时返回十个对象，每个对象有 `id` 和 `name`。失败原因是一个 Error 对象，消息里带页码。这个模拟函数故意让完成时间和成功与否都不确定，能真实检验 `all`、`allSettled`、`any`、`race` 的行为差异。

生成十个任务的数组有一个简洁写法：

```js
const pages = new Array(10).fill(1).map((item, index) => index + 1);
console.log(pages);

const tasks = new Array(10).fill(1).map((item, index) => fetchStudents(index + 1));
console.log(tasks.length);
```

`new Array(10).fill(1)` 创建长度为 10、每项都是 1 的数组，`map` 的回调第二个参数是下标，加 1 得到页码，再映射成对应的 Promise。得到的是 `[Promise, Promise, ...]`，共 10 个任务。这里调用 `fetchStudents` 十次，十个定时器同时开始计时，是并发启动。

## 十一、题一：all 获取一到十页并按页码合并

题目要求：获取 1 到 10 页的学生，最终按页码顺序合并成一个数组；任何一页出错，任务不再继续，打印错误消息。

分析需求：需要十页全部成功才算成功，任一页失败就整体失败，这正是 `Promise.all` 的语义。每个任务成功后返回十个学生的数组，十个任务的结果经过 `all` 汇总成“数组的数组”，再用 `flat()` 展平成一维数组。`flat()` 是数组方法，默认展开一层，正好把每页的学生数组合并成一个学生数组。

```js
function loadAllPages() {
  const requests = new Array(10).fill(1).map((item, index) => {
    return fetchStudents(index + 1);
  });

  return Promise.all(requests)
    .then((pagesData) => {
      return pagesData.flat();
    })
    .catch((error) => {
      console.log("加载失败", error.message);
      return [];
    });
}

loadAllPages().then((students) => {
  console.log("合并后的学生数量", students.length);
});
```

如果十页全部成功，`pagesData` 是长度为 10 的数组，每一项是十个学生，`flat()` 后长度为 100，顺序按照第 1 页到第 10 页排列。如果有任意一页失败，`all` 立即 reject，进入 `catch` 打印错误消息并返回空数组。

这里有一个细节值得说明：`all` 失败后立即进入 `catch`，但其他还没返回的 `fetchStudents` 任务并不会被取消，它们的定时器仍然会触发。只是它们的结果不会再影响已经失败的外层 Promise。如果业务上需要在失败后取消其他请求，真实项目要使用 `AbortController` 或为每个请求单独保存取消函数，静态方法本身不负责这件事。

## 十二、题二：allSettled 跳过失败页

题目要求：获取 1 到 10 页的学生，按页码顺序合并，如果某些页码获取失败，就不把该页数据加入结果即可。

这次不能因为一页失败就丢掉全部，要求是“尽力而为，能拿多少拿多少”，所以选 `Promise.allSettled`。它永远成功，结果数组里每一项都告诉我们该页是成功还是失败。处理步骤是过滤出成功的项，取出其中的 `value`，再展平：

```js
function loadAvailablePages() {
  const requests = new Array(10).fill(1).map((item, index) => {
    return fetchStudents(index + 1);
  });

  return Promise.allSettled(requests).then((results) => {
    const fulfilledPages = results.filter((item) => item.status === "fulfilled");
    const pagesData = fulfilledPages.map((item) => item.value);
    return pagesData.flat();
  });
}

loadAvailablePages().then((students) => {
  console.log("可用学生数量", students.length);
});
```

如果第 3 页和第 5 页失败，其余八页成功，`results` 里对应项是 `{ status: "rejected", reason: Error }`，过滤时被排除；剩余八项映射出八个学生数组，展平后是 80 个学生。如果某页失败后重新请求，也可以在这一步单独针对失败项发重试请求，但基础题目只需要跳过即可。

注意 `filter` 和 `map` 的顺序可以交换，先 `filter` 再 `map` 更清晰，因为 `map` 里如果直接访问 `item.value`，失败项的 `value` 是 `undefined`，虽然过滤后能排除，但读代码的人会困惑。保持“先筛状态，再取数据”的步骤更稳妥。

## 十三、题三：any 打印最先成功的页面

题目要求：获取 1 到 10 页的学生，打印最先获取到的数据；如果全部都获取失败，则打印所有的错误消息。

解析题目里的关键词：“最先获取到的数据”强调有一个成功就够，不要求全部完成；“全部获取失败”才失败。这正是 `Promise.any` 的语义。十个任务同时启动，谁先成功就返回谁的数据，其他任务的结果被忽略；如果全部失败，`catch` 拿到一个 `AggregateError`，通过 `error.errors` 打印所有失败原因。

```js
function loadFastestPage() {
  const requests = new Array(10).fill(1).map((item, index) => {
    return fetchStudents(index + 1);
  });

  return Promise.any(requests)
    .then((students) => {
      console.log("最先拿到的学生数量", students.length);
      return students;
    })
    .catch((error) => {
      console.log("全部失败，错误数量", error.errors.length);
      error.errors.forEach((reason) => {
        console.log(reason.message);
      });
      return [];
    });
}

loadFastestPage();
```

成功时 `then` 收到的 `students` 是一个长度为 10 的数组，对应最先成功的那一页，而不是十页合并后的 100 个。`any` 不会保存失败任务的信息，因为只要有一个成功，失败就不再重要。全部失败时 `error.errors` 是长度为 10 的数组，每一项是一个 Error 对象，按传入顺序排列，逐个打印 `reason.message` 就能看到每一页的失败原因。

如果运行环境提示 `Promise.any is not a function`，先检查 Node 或浏览器版本。Node 15 以上支持 `Promise.any`，一些旧的内置运行器或者旧浏览器不支持，需要在真实浏览器控制台或者升级环境后运行。也可以用 `Promise.allSettled` 模拟“任一成功”的逻辑，但在支持的环境下直接用 `any` 更清晰。

## 十四、题四：race 输出最先有结果的任务

题目要求：获取 1 到 10 页的学生，输出最先得到的结果，有结果就输出结果，有错误就输出错误。

注意这里不管成功还是失败，只要第一个有结果就采用它。这正是 `Promise.race`。它的 `then` 第一个参数处理成功，第二个参数处理失败，或者后面接 `catch`：

```js
function loadFirstSettledPage() {
  const requests = new Array(10).fill(1).map((item, index) => {
    return fetchStudents(index + 1);
  });

  return Promise.race(requests).then(
    (students) => {
      console.log("最先成功的一页，学生数量", students.length);
      return { ok: true, students };
    },
    (error) => {
      console.log("最先失败的一页", error.message);
      return { ok: false, message: error.message };
    }
  );
}

loadFirstSettledPage();
```

十个任务里哪个定时器最短，那个任务最先出结果。如果它成功，打印学生数量；如果它失败，打印错误消息。多个任务同时完成时，按数组顺序靠前的先被处理，但由于每个任务的延迟都是 `Math.floor(Math.random() * 5000)`，实际几乎不会完全相同。

`race` 和 `any` 容易混淆，对比记忆：`any` 忽略失败，等第一个成功，全部失败才失败；`race` 不忽略失败，第一个有结果就立即采用，哪怕它是失败。如果题目说“打印最先成功的数据，全部失败才报错”，选 `any`；如果说“谁先回来用谁，失败也算结果”，选 `race`。

`race` 还可以用来给上面某个组合方法加超时。例如给 `Promise.any` 加一个 3 秒的超时任务：

```js
function withTimeout(promise, ms) {
  const timeout = new Promise((resolve, reject) => {
    setTimeout(() => {
      reject(new Error("操作超时"));
    }, ms);
  });
  return Promise.race([promise, timeout]);
}

const pageRequests = [fetchStudents(1), fetchStudents(2)];
withTimeout(Promise.any(pageRequests), 3000)
  .then((students) => {
    console.log("在时限内成功", students.length);
  })
  .catch((error) => {
    console.log("超时或全部失败", error.message);
  });
```

如果 `any` 在 3 秒内成功，`race` 得到成功结果；如果 3 秒到了还没结果，超时任务 reject，`race` 立即失败并进入 `catch`。`Promise.any` 本身还会继续等待那些请求，但外部已经不再关心它的结果。

## 十五、厨房三任务汇总报告

回到开头的做饭、洗衣、扫地场景，用 `allSettled` 写一个完整的汇报函数。需求是三个任务同时开始，全部结束后用一条字符串汇总，每个任务失败要带上原因：

```js
function runHousework() {
  const tasks = [cook(), wash(), sweep()];

  return Promise.allSettled(tasks).then((results) => {
    const report = results
      .map((item) => {
        if (item.status === "fulfilled") {
          return item.value;
        }
        return item.reason;
      })
      .join("；");

    console.log("家务汇报：" + report);
    return report;
  });
}

runHousework();
```

`results` 的顺序固定对应 `[cook, wash, sweep]`，不管谁先完成。每项取出成功值或失败原因，用分号连接成一句完整报告。比如做饭成功、洗衣失败、扫地失败时，输出“家务汇报：饭已煮好；洗衣服时停水了；扫地机器人被杂物卡住”。

如果场景换成“只要有一件成功就算完成”，用 `Promise.any([cook(), wash(), sweep()])`；如果要求三件都成功才算完成，用 `Promise.all`；如果要看谁最先有结果，用 `Promise.race`。同一个任务数组，换一个静态方法就换了一种业务规则，这也是静态方法设计的意图：把组合规则交给调用方选择。

## 十六、手写实现思路：理解内部计数逻辑

面试官有时会要求手写 `Promise.all` 或 `Promise.allSettled`。理解了自动汇总的规则后，手写并不复杂，核心就是维护结果数组和一个完成计数器。

先写一个简化版 `myAll`：

```js
function myAll(promises) {
  return new Promise((resolve, reject) => {
    const list = Array.from(promises);
    const results = new Array(list.length);
    let count = 0;

    if (list.length === 0) {
      resolve(results);
      return;
    }

    list.forEach((item, index) => {
      Promise.resolve(item).then(
        (value) => {
          results[index] = value;
          count++;
          if (count === list.length) {
            resolve(results);
          }
        },
        (reason) => {
          reject(reason);
        }
      );
    });
  });
}
```

几个关键点对应前面讲的规则。结果数组用 `new Array(list.length)` 按下标赋值，保证顺序与传入顺序一致，不依赖完成顺序。计数器 `count` 记录已完成的任务数，达到总数时统一 resolve。空数组直接 resolve 空数组。每个项用 `Promise.resolve(item)` 包装，兼容传入普通值或 thenable。任意一项失败直接 `reject(reason)`，后续成功项依然会写结果数组，但外层 Promise 已经 settled，不会再次改变状态。

再写简化版 `myAllSettled`：

```js
function myAllSettled(promises) {
  return new Promise((resolve) => {
    const list = Array.from(promises);
    const results = new Array(list.length);
    let count = 0;

    if (list.length === 0) {
      resolve(results);
      return;
    }

    list.forEach((item, index) => {
      Promise.resolve(item).then(
        (value) => {
          results[index] = { status: "fulfilled", value };
          count++;
          if (count === list.length) {
            resolve(results);
          }
        },
        (reason) => {
          results[index] = { status: "rejected", reason };
          count++;
          if (count === list.length) {
            resolve(results);
          }
        }
      );
    });
  });
}
```

`myAllSettled` 没有 `reject` 分支，无论成功失败都计数，计数到齐就 resolve。每一项写成标准的 `{ status, value }` 或 `{ status, reason }` 结构。面试写手写实现时可以先把这两个版本写出来，再补充 `any` 和 `race` 的思路：`any` 类似 `all`，但成功一次就 resolve 并记录成功值，全部失败时 reject 一个带 `errors` 数组的 `AggregateError`；`race` 则任意一项成功或失败都立即调用外层的 resolve 或 reject。

```js
function myRace(promises) {
  return new Promise((resolve, reject) => {
    for (const item of promises) {
      Promise.resolve(item).then(resolve, reject);
    }
  });
}
```

`myRace` 支持可迭代对象，空可迭代对象不会调用 resolve 也不会调用 reject，外层 Promise 保持 pending，和原生行为一致。

## 十七、边界与细节补充

面试题在基础用法之外，常考一些边界值。把这些细节记清楚，答题时能显出理解深度。

第一，传入非 Promise 值。`Promise.all([1, 2, 3])` 会成功并返回 `[1, 2, 3]`，`Promise.allSettled([1, Promise.reject("x")])` 中数字 1 会被包装成 `{ status: "fulfilled", value: 1 }`。`Promise.any([0, ""])` 中 0 和空字符串虽然看起来像假值，但它们都是成功值，所以 `any` 会成功返回最先处理的成功值 0。不要用真假值判断成功失败，只有 Promise 的状态才有意义。

第二，传入 thenable。任何带有 `then` 方法的对象都会被当作类 Promise 处理。`Promise.all([{ then(resolve) { resolve("类 Promise"); } }])` 会得到 `["类 Promise"]`。真实业务里 jQuery 的 Deferred 或者一些第三方库返回的对象就是 thenable。

第三，传入迭代器。组合方法接收的是可迭代对象，数组、Set、生成器都可以。如果传入 `new Set([Promise.resolve(1), Promise.resolve(2)])` 也能正常工作。如果传入普通对象 `{ length: 2 }`，因为不可迭代会抛出 TypeError。

第四，重复的 Promise。`Promise.all([p, p])` 会把同一个 Promise 的结果取两次，结果数组有两个相同值，不会去重。

第五，失败后其他任务继续运行。再次强调，`all` 和 `race` 的失败不会取消其他任务，`any` 的成功也不会取消剩余任务。Promise 没有取消协议，需要取消要使用 `AbortController` 或者业务层的取消标志。

第六，错误不是 Error 实例也能 reject。`Promise.reject("字符串")` 的原因就是字符串，`catch` 里拿到的是原值。只有 `Promise.any` 全部失败时包装出的 `AggregateError` 是标准错误对象，里面的 `errors` 保存原始原因。

把这些边界用一个验证脚本串起来：

```js
async function verifyEdges() {
  const mixed = await Promise.all([1, "二", Promise.resolve(3)]);
  console.log("混合值", mixed);

  const emptyAll = await Promise.all([]);
  console.log("空 all", emptyAll);

  const emptySettled = await Promise.allSettled([]);
  console.log("空 allSettled", emptySettled);

  const firstSuccess = await Promise.any([0, "", Promise.reject("no")]);
  console.log("假值也是成功值", firstSuccess);

  const duplicate = await Promise.all([
    Promise.resolve("重复"),
    Promise.resolve("重复")
  ]);
  console.log("重复结果", duplicate.length, duplicate);
}

verifyEdges();
```

这段代码使用 `async` 函数等待结果，方便在控制台直接查看输出。输出依次是混合值数组、两个空数组、假值 0、长度为 2 的重复结果。

## 十八、速查表与复习清单

| 场景 | 选择 | 结果形态 | 失败形态 |
| --- | --- | --- | --- |
| 全部成功才继续，任一失败即放弃 | `Promise.all` | 按顺序的结果数组 | 第一个失败原因 |
| 只要一个成功即可 | `Promise.any` | 最先成功的单个值 | `AggregateError.errors` 全部原因 |
| 只要最先有结果，不管成败 | `Promise.race` | 最先成功任务的值 | 最先失败任务的原因 |
| 全部都要结果，逐项展示成功失败 | `Promise.allSettled` | `{status, value/reason}` 数组 | 不会失败 |
| 快速造一个成功任务 | `Promise.resolve` | 传入值或被吸收 thenable 的结果 | 不会失败 |
| 快速造一个失败任务 | `Promise.reject` | 不会成功 | 传入原因 |

复习时可以按下面的清单自查：

- 能说出六个静态方法各自解决什么场景，并给一个实际例子。
- 能解释 `all` 的结果为什么按传入顺序排列而不是完成顺序。
- 能说出 `all` 短路后其他任务是否会被取消，答案是不会。
- 能写出 `any` 全部失败时读取 `error.errors` 的代码。
- 能区分 `any` 与 `race` 对失败任务的处理差异。
- 知道 `race` 传空数组会永久 pending，`all` 和 `allSettled` 传空数组立即成功。
- 能处理传入非 Promise 值、thenable 的情况，知道普通值会被当作成功值。
- 能手写 `all` 和 `allSettled` 的计数实现，并处理空数组分支。

## 常见坑

- 把 `Promise.all` 的失败理解成取消所有任务，实际其他异步任务仍在继续执行。
- 以为 `all` 的结果按任务完成顺序排列，实际上永远按传入顺序排列。
- 用 `Promise.any` 时直接打印错误对象而忘记读取 `error.errors`，看不到各个失败原因。
- 把 `any` 和 `race` 混用，题目要求失败也作为最先结果输出时用了 `any`，导致失败被忽略。
- 认为 `Promise.race` 一定返回最先成功的任务，实际上最先失败也会让整体失败。
- 忘记 `Promise.any` 在旧环境中可能不存在，测试前先确认运行环境版本。
- 把 `Promise.resolve(promise)` 当成创建新 Promise，实际上传入原生 Promise 会原样返回。
- 用 `Promise.reject` 传入一个 Promise，期望它被解析后再失败，实际上失败原因就是那个 Promise 对象。
- 在 `allSettled` 的结果里直接访问 `item.value` 而不判断 `status`，失败项得到 `undefined`。
- 手写实现时用 `push` 收集结果而不是按下标赋值，导致结果顺序随完成顺序错乱。

## 面试官会问什么

**问：`Promise.all` 和 `Promise.allSettled` 应该怎么选？**

答：如果业务要求所有任务全部成功才能继续，任一失败就整体失败，用 `all`，例如十页数据必须完整合并。如果业务希望尽量拿到所有结果，失败项忽略或者单独标记，不能因为一个任务失败丢掉其他成功结果，用 `allSettled`。判断标准是失败时是否还需要其他任务的结果。

**问：`Promise.any` 和 `Promise.race` 有什么区别？**

答：`any` 只关心成功，它等待第一个成功的任务，失败的任务被忽略，只有全部失败才 reject，原因是 `AggregateError`。`race` 关心最先产生结果的任意状态，谁先成功或失败就用谁，如果最先有结果的任务失败，整体立即失败。常见用法上 `any` 适合多源竞速取可用结果，`race` 适合超时控制。

**问：为什么 `Promise.all` 失败时只返回第一个错误，不返回全部错误？**

答：`all` 的语义是全部成功才成立，一旦某个任务失败，结果就确定为失败，此时并不要求等其他任务完成，也无法确定其他任务是成功还是失败。如果业务需要收集全部失败原因，应使用 `allSettled` 或 `any`，前者逐项给出每项状态，后者在全部失败时通过 `AggregateError.errors` 给出全部原因。

**问：`Promise.all` 中某个任务失败后，其他请求真的停止了吗？**

答：没有停止。`Promise.all` 只控制返回的新 Promise 的状态，不提供取消机制。其他任务仍然继续执行，定时器、网络请求都会完成，只是它们的结果会被忽略。如果需要真正取消，要配合 `AbortController` 在失败回调里主动中止请求，或者使用支持取消的请求库。

**问：手写一个 `Promise.all` 需要注意什么？**

答：先处理空数组直接成功返回空数组；结果数组按下标赋值而不是 push，保证顺序与传入顺序一致；每个项用 `Promise.resolve` 包装，兼容非 Promise 值；维护完成计数器，计数等于总数时 resolve；任意一项 reject 立即调用外层 reject。还要注意传入的是可迭代对象，用 `Array.from` 转成数组后取长度。

## 总结

六个静态方法解决的是并发编排问题。`resolve` 和 `reject` 用于快捷创建已决任务；`all` 要求全部成功，顺序固定，失败短路且不取消其他任务；`any` 只要一个成功，全部失败时通过 `AggregateError.errors` 返回全部原因；`race` 取最先有结果的任务，成败都算结果，空数组会永久 pending；`allSettled` 等所有任务已决，永远不会失败，结果是带有 `status` 与 `value` 或 `reason` 的数组。四道 `fetchStudents` 题目正好一一对应这四种规则，记住“是否全部成功”“是否忽略失败”“是否需要全部结果”这三个问题，选型和写代码都会很稳。

---

⬅️ 上一篇：[Promise的链式调用](/2026/12/05/duiyi/1709-interview-m04-002/) ｜ 下一篇：[async和await](/2026/12/05/duiyi/1711-interview-m04-004/) ➡️ ｜ 返回模块 ｜ 所属合集


