---
disableNunjucks: true
title: "Promise基础"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "04 Promise"]
---

# Promise基础
> **合集**：笔面试专题 ｜ **模块**：04 Promise ｜ **阅读**：约 59 分钟 ｜ **篇目**：1708 / 2037


# ES6（Promise 01）：Promise 基础——规范与基本用法

前端开发的坎不多，Promise 算一个。代码里它占比不大（集中在网络通信），**但面试题里占比极大**——ES6 出题最集中的就是 Promise。学习分两块：**先规范、后 API**——规范是"裁判"（你应该这样写），API 是按规范做出来的实现；**规范清楚了 API 并不复杂**。

## 一、为什么需要 Promise：回调地狱

场景（串行表白）：给女神一号发短信 → 成功就结束，**失败才给二号发**（前一个出结果后才决定要不要发后一个）……直到成功或全部失败。

传统写法 sendMsg(name, onFulfilled, onRejected)——成功/失败各传一个回调，回调参数接收对方回复的消息：

```js
function sendMsg(name, onFulfilled, onRejected) {
  console.log("给 " + name + " 发送了一条短信");
  setTimeout(() => {                       // 模拟等待回复 1 秒
    if (Math.random() < 0.1) {             // 10% 成功率
      onFulfilled("我是九，你是三，除了你还是你");   // 成功，回复消息
    } else {
      onRejected("我们不合适");                       // 失败，拒绝消息
    }
  }, 1000);
}
```

串行连续表白 → **只能在回调里再调 sendMsg**（不等到结果就发下一条，万一两个都同意就尴尬了）→ 回调套回调套回调，四层嵌套括号已经没法看，四十个女神直接爆炸。**这就是回调地狱（callback hell）**——ES6 Promise 的重要使命就是解决它。以前的异步处理全是回调：setTimeout、setInterval、addEventListener 全是这个模式。

## 二、Promise A+ 规范（四点，核心中的核心）

规范最早来自**社区**（Promise A 规范被抛弃，**Promise A+** 得到共识），ES6 的 Promise 构造函数就是它的官方实现（自己也能照规范写一套，细节多而已）。

**① 每个异步任务表现为一个对象**（Promise 对象/任务对象）——发短信、远程登录、延时弹窗都是异步任务，每个都要包成对象（以前直接写函数，没有这层包装）。

**② 两个阶段、三个状态**：

- 两个阶段：**未决 unsettled**（任务没完、没有结果——消息发出去了对方还没回）→ **已决 settled**（有了确定的结果——回复同意/拒绝都算，甚至网络断开发不出去也算已决）；
- 三个状态：未决阶段必为 **pending（挂起）**；已决后要么 **fulfilled（完成）**要么 **rejected（拒绝）**。⭐ 状态单词面试易考；
- **不可逆**：从未决到已决不能逆向行驶（时间不能倒流）；**状态一旦确定永久固定**——已拒绝的任务不可能再变完成（想继续？那是一个新任务）。

**③ 两个过程术语**：从挂起到完成 = **resolve**（解决了）；从挂起到失败 = **reject**（拒绝）。且**完成时可能携带相关数据**（登录成功返回用户对象、跑完百米记录用时），**失败时可能携带失败原因**（拒绝消息、脚扭伤了）——多个数据封装成对象。无论成功失败，数据/原因都记录在任务状态里，随时可取。

**④ 可以对任务进行后续处理**：针对完成状态的后续处理 = **onFulfilled**（可以拿到完成状态的相关数据）；针对失败的后续处理 = **onRejected**（可以拿到失败的原因）。任务完成了我还想输出回复、写日记、买电影票——这些就是后续处理。

## 三、ES6 Promise API：创建任务

```js
const pro = new Promise((resolve, reject) => {
  // ⭐ 这个函数【立即执行】，用来【描述任务过程】
  console.log("开始百米短跑");
  const duration = Math.floor(Math.random() * 5) * 1000;   // 随机耗时
  setTimeout(() => {
    if (Math.random() < 0.5) {
      resolve(duration);        // ⭐ 从挂起变成完成，携带相关数据
    } else {
      reject("脚扭伤了");        // ⭐ 从挂起变成失败，携带失败原因
    }
  }, duration);
});
```

- `new Promise(fn)` 创建任务对象，**初始状态一定是 pending**（任务总是未决开始）；
- 传入的函数**立即执行**，它的代码就是任务的过程描述（先做什么再做什么）；
- 函数收到两个参数 **resolve / reject**——调用 resolve 把任务从挂起变完成（数据作参数传入），调用 reject 变失败（原因作参数）。

## 四、ES6 Promise API：后续处理（then）

```js
pro.then(
  (data) => console.log("OK，跑了 " + data + " 秒"),     // onFulfilled：拿到相关数据
  (reason) => console.log("不好意思，" + reason)          // onRejected：拿到失败原因
);
```

then 两个参数都是函数：任务成功运行第一个（相关数据作为参数传过来），失败运行第二个。**使用时不用管任务当前是什么状态**——成功自动运行第一个、失败自动运行第二个。⭐ 顺便说规范：**代码里尽量用 === 而不是 ==**（== 忽略类型判断，很多公司 lint 强制三个等号）。

## 五、改造表白函数

```js
function sendMsg(name) {
  return new Promise((resolve, reject) => {    // 返回任务对象
    console.log("给 " + name + " 发送短信");
    setTimeout(() => {
      if (Math.random() < 0.1) resolve("同意啦");
      else reject("我们不合适");
    }, 1000);
  });
}
sendMsg("李建国").then(
  (reply) => console.log("成功：" + reply),
  (reply) => console.log("失败：" + reply)
);
```

调用方式变成"拿到 promise 直接 .then"（不必存变量再 then，一个意思）。⚠️ **此刻回调地狱还没有解决**——串行场景里还得在 then 里继续调 sendMsg，层层嵌套依旧。解决它需要后续的 then 链等知识，饭要一口口吃。

## 六、练习题

**1. delay 函数**（延迟类任务不可能失败）：

```js
function delay(duration) {
  return new Promise((resolve) => {
    setTimeout(resolve, duration);    // 时间到任务完成，无相关数据（不传 = undefined）
  });
}
delay(1000).then(() => console.log("finish"));   // 等效 setTimeout(fn, 1000)，写法变了
```

**2. createImage（图片加载任务）**：创建 image 元素并加载——**图片加载需要时间，是异步任务**；加载成功任务完成（相关数据 = 图片 DOM 元素），加载失败任务失败（相关数据 = 失败事件对象）。依据：image 有 **load** 事件（加载完成触发）和 **error** 事件（加载失败触发——防盗链图片会 403 权限不够）。使用：成功后把图片 append 到容器 / 显示宽高（**⚠️ 图片没加载完成时拿宽高永远是 0**，load 之后才能拿到）；失败打印原因。体会"**你只管描述任务何时成功何时失败，不管后续处理**"——后续处理可以任意灵活。

**3. 使用别人写好的返回 Promise 的函数**（getProvince 加载远程省份数据）：

```js
getProvince().then(
  (provinces) => {     // 省份对象数组 [{ label, value }]
    const html = provinces
      .map((p) => `<option value="${p.value}">${p.label}</option>`)
      .join("");
    document.querySelector("#selProvince").innerHTML = html;
  },
  (reason) => console.log(reason)
);
```

⭐ **最低要求**：别人给你的函数注释写明返回 Promise、成功拿到啥失败拿到啥，你至少要**会 .then 用它**——这都做不到就没法干活。（audio.play() 返回 promise 也是同理：开始播放是异步任务，不需要后续处理就可以不写 then。）

**4. 状态面试题**：

```js
const pro = new Promise((resolve) => { console.log("任务开始"); resolve(1); reject(2); });
console.log("任务结束");
```

输出"任务开始、任务结束"；**最终状态 fulfilled、相关数据 1**——resolve 之后的 reject **无效**（状态已固定，运行了跟没运行一样，不报错）；后续再改相关数据也无效。

## 七、收尾

本篇要求：**把规范这张图（未决→已决、pending→fulfilled/rejected、resolve/reject、相关数据、onFulfilled/onRejected）背熟**，会创建任务、会对任务做后续处理，做完练习题即可。Promise 是必须迈过去的坎——比后端的面向对象那道坎好迈多了。本篇完。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-promise-master/frontend-interview-promise-master/01. Promise基础/练习题参考答案/p2.html`**

```markup
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Document</title>
  </head>
  <body>
    <div class="container"></div>
    <p class="label"></p>
    <script>
      // 根据指定的图片路径，创建一个img元素
      // 该函数需要返回一个Promise，当图片加载完成后，任务完成，若图片加载失败，任务失败
      // 任务完成后，需要提供的数据是图片DOM元素；任务失败时，需要提供失败的原因
      // 提示：img元素有两个事件，load事件会在图像加载完成时触发，error事件会在图像加载失败时触发
      function createImage(imgUrl) {
        return new Promise((resolve, reject) => {
          const img = document.createElement('img');
          img.src = imgUrl;
          img.onload = () => {
            // 图像加载完成
            resolve(img);
          };
          img.onerror = (e) => {
            // 图像加载失败
            reject(e);
          };
        });
      }

      // 使用createImage函数创建一个图像，图像路径自行定义
      // 当图像成功加载后，将图像宽高显示在p元素中，当图像加载失败后，输出加载失败的原因
      const url1 =
        'https://dss3.bdstatic.com/70cFv8Sh_Q1YnxGkpoWK1HF6hhy/it/u=155346741,3953923104&fm=26&gp=0.jpg';
      createImage(url1).then(
        (img) => {
          const p = document.querySelector('.label');
          p.innerHTML = `${img.width} * ${img.height}`;
        },
        (reason) => {
          console.log(reason);
        }
      );

      // 使用createImage函数创建一个图像，图像路径自行定义
      // 当图像成功加载后，将图像元素加入到container容器中，当图像加载失败后，输出加载失败的原因
      createImage(url1).then(
        (img) => {
          const div = document.querySelector('.container');
          div.appendChild(img);
        },
        (reason) => {
          console.log(reason);
        }
      );
    </script>
  </body>
</html>
```

**`frontend-interview-promise-master/frontend-interview-promise-master/06. 手写Promise/MyPromise.js`**（共 251 行，截取前 250 行）

```javascript
// 记录Promise的三种状态
const PENDING = 'pending';
const FULFILLED = 'fulfilled';
const REJECTED = 'rejected';

/**
 * 运行一个微队列任务
 * 把传递的函数放到微队列中
 * @param {Function} callback
 */
function runMicroTask(callback) {
  // 判断node环境
  // 为了避免「变量未定义」的错误，这里最好加上前缀globalThis
  // globalThis是一个关键字，指代全局对象，浏览器环境为window，node环境为global
  if (globalThis.process && globalThis.process.nextTick) {
    process.nextTick(callback);
  } else if (globalThis.MutationObserver) {
    const p = document.createElement('p');
    const observer = new MutationObserver(callback);
    observer.observe(p, {
      // childList: true, // 观察该元素内部的变化
    });
    p.innerHTML = '1';
  } else {
    setTimeout(callback, 0);
  }
}

/**
 * 判断一个数据是否是Promise对象
 * @param {any} obj
 * @returns
 */
function isPromise(obj) {
  return !!(obj && typeof obj === 'object' && typeof obj.then === 'function');
}

class MyPromise {
  /**
   * 创建一个Promise
   * @param {Function} executor 任务执行器，立即执行
   */
  constructor(executor) {
    // this._state = PENDING; // 状态
    // this._value = undefined; // 数据
    // this._handlers = []; // 处理函数形成的队列
    try {
      executor(this._resolve.bind(this), this._reject.bind(this));
    } catch (error) {
      this._reject(error);
      console.error(error);
    }
  }

  /**
   * 向处理队列中添加一个函数
   * @param {Function} executor 添加的函数
   * @param {String} state 该函数什么状态下执行
   * @param {Function} resolve 让then函数返回的Promise成功
   * @param {Function} reject 让then函数返回的Promise失败
   */
  _pushHandler(executor, state, resolve, reject) {
    this._handlers.push({
      executor,
      state,
      resolve,
      reject,
    });
  }

  /**
   * 根据实际情况，执行队列
   */
  _runHandlers() {
    if (this._state === PENDING) {
      // 目前任务仍在挂起
      return;
    }
    while (this._handlers[0]) {
      const handler = this._handlers[0];
      this._runOneHandler(handler);
      this._handlers.shift();
    }
  }

  /**
   * 处理一个handler
   * @param {Object} handler
   */
  _runOneHandler({ executor, state, resolve, reject }) {
    runMicroTask(() => {
      if (this._state !== state) {
        // 状态不一致，不处理
        return;
      }

      if (typeof executor !== 'function') {
        // 传递后续处理并非一个函数
        this._state === FULFILLED ? resolve(this._value) : reject(this._value);
        return;
      }
      try {
        const result = executor(this._value);
        if (isPromise(result)) {
          result.then(resolve, reject);
        } else {
          resolve(result);
        }
      } catch (error) {
        reject(error);
        console.error(error);
      }
    });
  }

  /**
   * Promise A+规范的then
   * @param {Function} onFulfilled
   * @param {Function} onRejected
   */
  then(onFulfilled, onRejected) {
    return new MyPromise((resolve, reject) => {
      this._pushHandler(onFulfilled, FULFILLED, resolve, reject);
      this._pushHandler(onRejected, REJECTED, resolve, reject);
      // this._runHandlers(); // 执行队列
    });
  }

  /**
   * 仅处理失败的场景
   * @param {Function} onRejected
   */
  catch(onRejected) {
    return this.then(null, onRejected);
  }

  /**
   * 无论成功还是失败都会执行回调
   * @param {Function} onSettled
   */
  finally(onSettled) {
    return this.then(
      (data) => {
        onSettled();
        return data;
      },
      (reason) => {
        onSettled();
        throw reason;
      }
    );
  }

  /**
   * 更改任务状态
   * @param {String} newState 新状态
   * @param {any} value 相关数据
   */
  _changeState(newState, value) {
    if (this._state !== PENDING) {
      // 目前状态已经更改
      return;
    }
    this._state = newState;
    this._value = value;
    // this._runHandlers(); // 状态变化，执行队列
  }

  /**
   * 标记当前任务完成
   * @param {any} data 任务完成的相关数据
   */
  _resolve(data) {
    this._changeState(FULFILLED, data);
  }

  /**
   * 标记当前任务失败
   * @param {any} reason 任务失败的相关数据
   */
  _reject(reason) {
    this._changeState(REJECTED, reason);
  }

  /**
   * 返回一个已完成的Promise
   * 特殊情况：
   * 1. 传递的data本身就是ES6的Promise对象
   * 2. 传递的data是PromiseLike（Promise A+），返回新的Promise，状态和其保持一致即可
   * @param {any} data
   */
  static resolve(data) {
    if (data instanceof MyPromise) {
      return data;
    }
    return new MyPromise((resolve, reject) => {
      if (isPromise(data)) {
        data.then(resolve, reject);
      } else {
        resolve(data);
      }
    });
  }

  /**
   * 得到一个被拒绝的Promise
   * @param {any}} reason
   */
  static reject(reason) {
    return new MyPromise((resolve, reject) => {
      reject(reason);
    });
  }

  /**
   * 得到一个新的Promise
   * 该Promise的状态取决于proms的执行
   * proms是一个迭代器，包含多个Promise
   * 全部Promise成功，则返回的Promise成功，数据为所有Promise成功的数据，并且顺序是按照传入的顺序排列
   * 只要有一个Promise失败，则返回的Promise失败，原因是第一个失败的Promise的原因
   * @param {iterator} proms
   */
  static all(proms) {
    return new MyPromise((resolve, reject) => {
      try {
        const results = [];
        // let count = 0; // Promise的总数
        // let fulfilledCount = 0; // 已完成的数量
        for (const p of proms) {
          let i = count;
          count++;
          MyPromise.resolve(p).then((data) => {
            fulfilledCount++;
            results[i] = data;
            if (fulfilledCount === count) {
              // 当前是最后一个Promise完成了
              resolve(results);
            }
          }, reject);
        }
        if (count === 0) {
          resolve(results);
        }
      } catch (error) {
        reject(error);
        console.error(error);
      }
    });
  }

// …（原文过长，此处省略）
}
```

**`frontend-interview-promise-master/frontend-interview-promise-master/04. async和await/2.js`**

```javascript
// 女神的名字数组
const beautyGirls = ['梁平', '邱杰'];

// 向某位女生发送一则表白短信
// name: 女神的姓名
function sendMessage(name) {
  return new Promise((resolve, reject) => {
    // 模拟 发送表白短信
    console.log(
      `邓哥 -> ${name}：最近有谣言说我喜欢你，我要澄清一下，那不是谣言😘`
    );
    console.log(`等待${name}回复......`);
    // 模拟 女神回复需要一段时间
    setTimeout(() => {
      // 模拟 有10%的几率成功
      if (Math.random() <= 0.1) {
        // 成功，调用 onFuffiled，并传递女神的回复
        resolve(`${name} -> 邓哥：我是九，你是三，除了你还是你😘`);
      } else {
        // 失败，调用 onRejected，并传递女神的回复
        reject(`${name} -> 邓哥：你是个好人😜`);
      }
    }, 1000);
  });
}

(async () => {
  let isSuccess = false;
  for (const name of beautyGirls) {
    try {
      const reply = await sendMessage(name);
      console.log(reply);
      console.log('表白成功！');
      isSuccess = true;
      break;
    } catch (reply) {
      console.log(reply);
      console.log('表白失败');
    }
  }

  if (!isSuccess) {
    console.log('邓哥注定孤独一生');
  }
})();
```

**`frontend-interview-promise-master/frontend-interview-promise-master/02. Promise的链式调用/3.js`**

```javascript
// 向某位女生发送一则表白短信
// name: 女神的姓名
// 返回：Promise
function sendMessage(name) {
  return new Promise((resolve, reject) => {
    // 模拟 发送表白短信
    console.log(
      `邓哥 -> ${name}：最近有谣言说我喜欢你，我要澄清一下，那不是谣言😘`
    );
    console.log(`等待${name}回复......`);
    // 模拟 女神回复需要一段时间
    setTimeout(() => {
      // 模拟 有10%的几率成功
      if (Math.random() <= 0.3) {
        // 成功，调用 onFuffiled，并传递女神的回复
        resolve(`${name} -> 邓哥：我是九，你是三，除了你还是你😘`);
      } else {
        // 失败，调用 onRejected，并传递女神的回复
        reject(`${name} -> 邓哥：你是个好人😜`);
      }
    }, 1000);
  });
}

sendMessage('李建国')
  .catch((reply) => {
    // 失败，继续
    console.log(reply);
    return sendMessage('王富贵');
  })
  .catch((reply) => {
    // 失败，继续
    console.log(reply);
    return sendMessage('周聚财');
  })
  .catch((reply) => {
    // 失败，继续
    console.log(reply);
    return sendMessage('刘人勇');
  })
  .then(
    (reply) => {
      // 成功，结束
      console.log(reply);
      console.log('邓哥终于找到了自己的伴侣');
    },
    (reply) => {
      // 最后一个也失败了
      console.log(reply);
      console.log('邓哥命犯天煞孤星，无伴终老，孤独一生');
    }
  );
```

**`frontend-interview-promise-master/frontend-interview-promise-master/06. 手写Promise/MyPromise.js`**（共 251 行，截取前 250 行）

```javascript
// 记录Promise的三种状态
const PENDING = 'pending';
const FULFILLED = 'fulfilled';
const REJECTED = 'rejected';

/**
 * 运行一个微队列任务
 * 把传递的函数放到微队列中
 * @param {Function} callback
 */
function runMicroTask(callback) {
  // 判断node环境
  // 为了避免「变量未定义」的错误，这里最好加上前缀globalThis
  // globalThis是一个关键字，指代全局对象，浏览器环境为window，node环境为global
  if (globalThis.process && globalThis.process.nextTick) {
    process.nextTick(callback);
  } else if (globalThis.MutationObserver) {
    const p = document.createElement('p');
    const observer = new MutationObserver(callback);
    observer.observe(p, {
      // childList: true, // 观察该元素内部的变化
    });
    p.innerHTML = '1';
  } else {
    setTimeout(callback, 0);
  }
}

/**
 * 判断一个数据是否是Promise对象
 * @param {any} obj
 * @returns
 */
function isPromise(obj) {
  return !!(obj && typeof obj === 'object' && typeof obj.then === 'function');
}

class MyPromise {
  /**
   * 创建一个Promise
   * @param {Function} executor 任务执行器，立即执行
   */
  constructor(executor) {
    // this._state = PENDING; // 状态
    // this._value = undefined; // 数据
    // this._handlers = []; // 处理函数形成的队列
    try {
      executor(this._resolve.bind(this), this._reject.bind(this));
    } catch (error) {
      this._reject(error);
      console.error(error);
    }
  }

  /**
   * 向处理队列中添加一个函数
   * @param {Function} executor 添加的函数
   * @param {String} state 该函数什么状态下执行
   * @param {Function} resolve 让then函数返回的Promise成功
   * @param {Function} reject 让then函数返回的Promise失败
   */
  _pushHandler(executor, state, resolve, reject) {
    this._handlers.push({
      executor,
      state,
      resolve,
      reject,
    });
  }

  /**
   * 根据实际情况，执行队列
   */
  _runHandlers() {
    if (this._state === PENDING) {
      // 目前任务仍在挂起
      return;
    }
    while (this._handlers[0]) {
      const handler = this._handlers[0];
      this._runOneHandler(handler);
      this._handlers.shift();
    }
  }

  /**
   * 处理一个handler
   * @param {Object} handler
   */
  _runOneHandler({ executor, state, resolve, reject }) {
    runMicroTask(() => {
      if (this._state !== state) {
        // 状态不一致，不处理
        return;
      }

      if (typeof executor !== 'function') {
        // 传递后续处理并非一个函数
        this._state === FULFILLED ? resolve(this._value) : reject(this._value);
        return;
      }
      try {
        const result = executor(this._value);
        if (isPromise(result)) {
          result.then(resolve, reject);
        } else {
          resolve(result);
        }
      } catch (error) {
        reject(error);
        console.error(error);
      }
    });
  }

  /**
   * Promise A+规范的then
   * @param {Function} onFulfilled
   * @param {Function} onRejected
   */
  then(onFulfilled, onRejected) {
    return new MyPromise((resolve, reject) => {
      this._pushHandler(onFulfilled, FULFILLED, resolve, reject);
      this._pushHandler(onRejected, REJECTED, resolve, reject);
      // this._runHandlers(); // 执行队列
    });
  }

  /**
   * 仅处理失败的场景
   * @param {Function} onRejected
   */
  catch(onRejected) {
    return this.then(null, onRejected);
  }

  /**
   * 无论成功还是失败都会执行回调
   * @param {Function} onSettled
   */
  finally(onSettled) {
    return this.then(
      (data) => {
        onSettled();
        return data;
      },
      (reason) => {
        onSettled();
        throw reason;
      }
    );
  }

  /**
   * 更改任务状态
   * @param {String} newState 新状态
   * @param {any} value 相关数据
   */
  _changeState(newState, value) {
    if (this._state !== PENDING) {
      // 目前状态已经更改
      return;
    }
    this._state = newState;
    this._value = value;
    // this._runHandlers(); // 状态变化，执行队列
  }

  /**
   * 标记当前任务完成
   * @param {any} data 任务完成的相关数据
   */
  _resolve(data) {
    this._changeState(FULFILLED, data);
  }

  /**
   * 标记当前任务失败
   * @param {any} reason 任务失败的相关数据
   */
  _reject(reason) {
    this._changeState(REJECTED, reason);
  }

  /**
   * 返回一个已完成的Promise
   * 特殊情况：
   * 1. 传递的data本身就是ES6的Promise对象
   * 2. 传递的data是PromiseLike（Promise A+），返回新的Promise，状态和其保持一致即可
   * @param {any} data
   */
  static resolve(data) {
    if (data instanceof MyPromise) {
      return data;
    }
    return new MyPromise((resolve, reject) => {
      if (isPromise(data)) {
        data.then(resolve, reject);
      } else {
        resolve(data);
      }
    });
  }

  /**
   * 得到一个被拒绝的Promise
   * @param {any}} reason
   */
  static reject(reason) {
    return new MyPromise((resolve, reject) => {
      reject(reason);
    });
  }

  /**
   * 得到一个新的Promise
   * 该Promise的状态取决于proms的执行
   * proms是一个迭代器，包含多个Promise
   * 全部Promise成功，则返回的Promise成功，数据为所有Promise成功的数据，并且顺序是按照传入的顺序排列
   * 只要有一个Promise失败，则返回的Promise失败，原因是第一个失败的Promise的原因
   * @param {iterator} proms
   */
  static all(proms) {
    return new MyPromise((resolve, reject) => {
      try {
        const results = [];
        // let count = 0; // Promise的总数
        // let fulfilledCount = 0; // 已完成的数量
        for (const p of proms) {
          let i = count;
          count++;
          MyPromise.resolve(p).then((data) => {
            fulfilledCount++;
            results[i] = data;
            if (fulfilledCount === count) {
              // 当前是最后一个Promise完成了
              resolve(results);
            }
          }, reject);
        }
        if (count === 0) {
          resolve(results);
        }
      } catch (error) {
        reject(error);
        console.error(error);
      }
    });
  }

// …（原文过长，此处省略）
}
```

**`frontend-interview-promise-master/frontend-interview-promise-master/04. async和await/2.js`**

```javascript
// 女神的名字数组
const beautyGirls = ['梁平', '邱杰'];

// 向某位女生发送一则表白短信
// name: 女神的姓名
function sendMessage(name) {
  return new Promise((resolve, reject) => {
    // 模拟 发送表白短信
    console.log(
      `邓哥 -> ${name}：最近有谣言说我喜欢你，我要澄清一下，那不是谣言😘`
    );
    console.log(`等待${name}回复......`);
    // 模拟 女神回复需要一段时间
    setTimeout(() => {
      // 模拟 有10%的几率成功
      if (Math.random() <= 0.1) {
        // 成功，调用 onFuffiled，并传递女神的回复
        resolve(`${name} -> 邓哥：我是九，你是三，除了你还是你😘`);
      } else {
        // 失败，调用 onRejected，并传递女神的回复
        reject(`${name} -> 邓哥：你是个好人😜`);
      }
    }, 1000);
  });
}

(async () => {
  let isSuccess = false;
  for (const name of beautyGirls) {
    try {
      const reply = await sendMessage(name);
      console.log(reply);
      console.log('表白成功！');
      isSuccess = true;
      break;
    } catch (reply) {
      console.log(reply);
      console.log('表白失败');
    }
  }

  if (!isSuccess) {
    console.log('邓哥注定孤独一生');
  }
})();
```

**`frontend-interview-promise-master/frontend-interview-promise-master/04. async和await/1.js`**

```javascript
function delay(duration) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      reject();
    }, duration);
  });
}

// delay(1000).then(() => {
//   console.log('执行某个东西');
// });

(async () => {
  try {
    await delay(1000);
    console.log('成功');
  } catch (err) {
    console.log('失败');
  }
})();

// delay(1000).then(
//   (data) => {
//     console.log('成功');
//   },
//   (err) => {
//     console.log('失败');
//   }
// );
```

**`frontend-interview-promise-master/frontend-interview-promise-master/05. Promise相关面试题/8.js`**

```javascript
var a;
var b = new Promise((resolve, reject) => {
  console.log('promise1');
  setTimeout(() => {
    resolve();
  }, 1000);
})
  .then(() => {
    console.log('promise2');
  })
  .then(() => {
    console.log('promise3');
  })
  .then(() => {
    console.log('promise4');
  });

a = new Promise(async (resolve, reject) => {
  console.log(a);
  await b;
  console.log(a);
  console.log('after1');
  await a;
  resolve(true);
  console.log('after2');
});

console.log('end');
```

---

⬅️ 上一篇：[更多知识](/2026/12/05/duiyi/1707-interview-m03-023/) ｜ 下一篇：[Promise的链式调用](/2026/12/05/duiyi/1709-interview-m04-002/) ➡️ ｜ 返回模块 ｜ 所属合集
