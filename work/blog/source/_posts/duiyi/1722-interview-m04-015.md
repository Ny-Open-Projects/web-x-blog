---
disableNunjucks: true
title: "手写Promise-allSettled"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "04 Promise"]
---

# 手写Promise-allSettled
> **合集**：笔面试专题 ｜ **模块**：04 Promise ｜ **阅读**：约 5 分钟 ｜ **篇目**：1722 / 2037

**导语**：手写 Promise allSettled（笔面试题版）：等待全部**已决**（settled = 尘埃落定），成败皆收、按序汇总、永不失败。与 all 的差异一句话：**all 一票否决，allSettled 全员采样**。

## 本篇路线

- 语义对照：all 一票否决 vs allSettled 全员采样
- 挂起行为
- 结果对象格式
- 使用场景

## 正文

### 一、语义对照

| | all | allSettled |
|---|---|---|
| 失败处理 | 任一失败 → 整体失败 | 失败也作为一条结果收录 |
| 返回状态 | 可能失败 | **永远成功** |
| 挂起条件 | 等最慢成员已决 | 等最慢成员已决（相同） |

### 二、结果格式

每个成员映射为一个结果对象，按**传入顺序**汇总：

```javascript
[
  { status: "rejected", reason: 错误原因 },   // 失败成员
  { status: "fulfilled", value: 数据 },        // 成功成员
  /* … */
]
```

### 三、使用场景

需要**所有结果**的批量操作：并发请求多个接口（个别失败不影响其余展示）、批量文件处理、同时查询多个数据源——**不想要 fail-fast** 语义时用它。

### 四、与 all 的实现关系

allSettled 可以基于 all 实现：给每个成员包一层"成功也返回、失败也返回"的壳，壳永远成功——全部壳完成后 all 自然成功，结果按序给出。

## 本篇要点

- allSettled：全部已决才完成，结果按序汇总
- 每条结果 = {status: fulfilled|rejected, value|reason}
- 与 all 的差异 = 是否一票否决
- 批量并发且需要完整结果时选 allSettled

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本篇，来实现另外一个 Promise 的静态方法，叫做 all settled。 这个方法，跟 all 的区别在哪儿？ 就这个方法，它返回的 Promise 一定成功，它不可能失败的。 比方说，现在有个 Promise 一，它十毫秒之后它失败，然后，还有个二、三、四和五都是成功的？
那么我这个 Promise ，如果说是 all 的话，那它一定失败了，因为它失败了，任何一个失败它都会失败。 但是这个 Promise all settled 什么意思？ 表示只要所有的已决，我 set to 的就是已决的意思？ 只要你 OK 了就行，有结果就行， set to 就是反正一切尘埃落定了？
你该成功也可以，失败也可以，只要你有结果就行。 那么他会把所有的结果呢来进行汇总，来运行看一下，你会发现，你看每一个得到结果呢是一个对象，失败的时候呢它状态是为 reject 的，然后它的原因。
然后，成功的时候，状态是 fulfill 的，它的数据，它就给你汇总起来
因为这个 promise 是永远不可能失败的，它可能挂起？ 只要有一个 promise 没有解决，然后这里一一秒钟，那这三这四个是不是很快就结束了？ 但它没有结束，那么它就是挂起。 那等到一秒钟之后，那么成功。
好看一下，一秒钟之后，你看它才会成功，就这么一个逻辑来实现这个静态方法。 其实这个静态方法。 很好实现，需要一点想象力。 它代码并不复杂。
打把先把我这里写注释，你想象一下该怎么去实现？ 这是个执执行器，这个迭代器这是所有等待所有的 promise 有结果之后，该方法返回的。 Promise 完成，并且按照顺序还是一样，按照顺序将所有结果汇总，汇总出来就这么一个玩意儿。 这个函数怎么实现？
其实它的代码跟 or 是不是差不多？ 如果发现你跟它发跟 or 差不多的话，你可以想一想，能不能就利用这个 or 来去完成？ 实际上是可以的。 写一遍，写了过后，你好多应应该恍然大悟了。
我这边，去准备好一个数组，就是 p s 吧。 这个数组里边装什么？ 我把这里边的 promise 啊给它改一下，稍微改一下，然后装到这个数组里边去。 promise 怎么改？
你看，我就这样改 push 添加一个 pro，往里边装一个 promise，但是装的不是直接装这个 p，而是通过 p 点 in 方法然后。 这是那个成功的数据，这是呢失败的原因 reason。 你想一想，我这个 promise 调用 zin，是不管它是成功还是失败，都会运，要么运行这个函数，要么运行这个函数。 我只要保证这两个函数不要报错，是不是只要保证这两个函数不要报错，那么这个 promise 返回的它一定是成功的，是不是这个逻辑？
这个 promise 是不是一定成功的？ 所以说，我这里往这个数组里面加的所有的 promise，按照这种逻辑的话，它一定成功的。 那么成功之后，就是无非就是成功之后的数据是什么？ 数据是啥？
我这里直接我都懒得写 return 语句了，返回来就是一个对象？ 用小括号括一下，括一下好，的好处就是让它不要有歧义，表示这是一个对象，一个表达是一个对象。 这对象里边有两，如果说你成功了，这个对象里边有两个属性，一个属性呢叫做 status，rejected。 ，当然，我这里可以直接使用上面的常量 rejected 的，如果它的，不，它的 fulfill 的，成功的是由 fulfill 的。
然后它的数据是什么？
就是 value。 这成功的，好，失败的是不是也一样的道理？ 失败的时候，它的 status 是什么？ 是那个 rejected，rejected数据呢是 value。
数，原因呢是 reason。 我要保证什么？ 我要往这个数组一项加一个新的 promise。 这个新的 promise 是通过它来产生的。
它有可能失败，但是这个新的 promise 是绝不可能失败的？ 那么这样子是不是就形成了一个 promise 的数组了？ 那么这个 promise 的数组里边每一个 promise 只可能成功，不可能失败。 而成功的成功的成功之后返回这么一个对象，它的数据是这么一个对象。
失败的时候，它的数它也是成功的，成功的数据是这么一个对象。 那么我只需要把这个数组发调用这个this，不对，调用那个my promise or，然后把这个数组传进去，是不是完事儿了？ 因为or的话，or这个东西它是不是，它本来可能会失败，但是里边的由于这里边的promise不可能失败的，所以都必须要成功，所以说这个or方法返回的promise一定成功，而且数据呢就是我这里给它返回的数据，就是按照这种结构返回的，就写完了。 你好好去理一下。
没有必要去写一大堆代码，因此我把这里的换成 my，得到的效果呢是完全一样的。 ，OK，再运行一下，一秒钟之后是不是得到这个东西？ ，不对，不对，我这里这里还没改，把这里改成 my promise。 ，这里有个错误。
对，这个 p ，它有可能它不是一个 promise？ 所以说这里呢应该用什么？ 用 my promise resolve 把它包一下。 ，在运行，你看是不是完全一样的结果？
OK，这就是这个 all state 如何去实现？

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

**`frontend-interview-promise-master/frontend-interview-promise-master/05. Promise相关面试题/3.js`**

```javascript
const promise1 = new Promise((resolve, reject) => {
  setTimeout(() => {
    reject();
  }, 1000);
});
const promise2 = promise1.catch(() => {
  return 2;
});

console.log('promise1', promise1);
console.log('promise2', promise2);

setTimeout(() => {
  console.log('promise1', promise1);
  console.log('promise2', promise2);
}, 2000);
```

**`frontend-interview-promise-master/frontend-interview-promise-master/05. Promise相关面试题/2.js`**

```javascript
setTimeout(() => {
  console.log(1);
});

const promise = new Promise((resolve, reject) => {
  console.log(2);
  resolve();
});

promise.then(() => {
  console.log(3);
});

console.log(4);
```

## 相关资料

- 笔记.md
- 笔记.md
- 说明.md

---

⬅️ 上一篇：[手写Promise-all](/2026/12/05/duiyi/1721-interview-m04-014/) ｜ 下一篇：[手写Promise-race](/2026/12/05/duiyi/1723-interview-m04-016/) ➡️ ｜ 返回模块 ｜ 所属合集
