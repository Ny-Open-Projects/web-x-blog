---
disableNunjucks: true
title: "手写Promise-resolve和reject"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "04 Promise"]
---

# 手写Promise-resolve和reject
> **合集**：笔面试专题 ｜ **模块**：04 Promise ｜ **阅读**：约 7 分钟 ｜ **篇目**：1720 / 2037

**导语**：手写 Promise 的两个**静态方法**——resolve 与 reject：不需要创建实例，直接通过构造函数属性调用。resolve 有三种情况（Promise 对象 / PromiseLike / 普通值），reject 最简单。

## 本篇路线

- 静态方法 vs 实例方法
- resolve 三种情况
- reject 的极简实现
- 面试写法建议

## 正文

### 一、静态方法 vs 实例方法

```text
// 写法一（推荐）：高聚合，逻辑集中
MyPromise.resolve = function (data) { /* … */ };

// 写法二（等价）：ES6 static 语法
static resolve(data) { /* … */ }
```

两种写法效果相同——写法一逻辑更集中，推荐使用。

### 二、resolve 的三种情况

```javascript
MyPromise.resolve = function (data) {
  // 情况①：data 本身就是 Promise → 直接返回
  if (data instanceof MyPromise) return data;

  // 情况②：data 是 PromiseLike（实现了 then 方法）→ 包装后状态保持一致
  if (data && typeof data.then === "function") {
    return new MyPromise(function (resolve, reject) {
      data.then(resolve, reject);
    });
  }

  // 情况③：普通值 → 返回已完成 Promise
  return new MyPromise(function (resolve) { resolve(data); });
};
```

| 输入 | 处理 | 返回 |
|---|---|---|
| MyPromise 实例 | 原样返回 | 同一 Promise |
| PromiseLike（有 then） | 包装，状态跟随 | 新 Promise |
| 普通值 | 直接 resolve | 已完成 Promise |

### 三、reject 极简实现

```javascript
MyPromise.reject = function (reason) {
  return new MyPromise(function (resolve, reject) {
    reject(reason);
  });
};
```

无条件返回已失败 Promise——不做任何类型判断。

### 四、面试写法建议

面试只要求实现 resolve 而非完整 Promise 时，**直接在官方 Promise 上重新赋值**即可——不要傻到把整个 Promise 重写一遍（完整手写需 30-60 分钟，笔试时间不够）。

## 本篇要点

- 静态方法 = 构造函数属性，无需实例化
- resolve 三分支：Promise 原样 / PromiseLike 包装 / 普通值 resolve
- reject 无条件返回已失败 Promise
- 面试只考局部方法时，在官方 Promise 上赋值即可

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本篇，来实现 Promise 的两个静态方法，一个叫做 resolve，一个叫做 reject？ 为什么说静态方法？ 因为它不需要创建对象，直接通过构造函数里边一个属性就可以，一个成员就可以使用，叫静态方法。 比方说面试的时候让你，面试题就这样描述的，说你来实现一个 resolve 方法，那你这个代码怎么写？
这样子，Promise resolve 等于一个函数，重新给它赋值？ 这是 data。
然后让你实现一个 reject 时，那一样的，那么这里是 reason？
那就这样子写就完事儿了。 由于，这里呢是接着我自己写了一个 promise 继续编写，所以说我这里呢要把这个换成什么？ 换成 my promise，我把它换成 my promise，我换成这么一个东西，换成这个东西？ ，当然，如果也完全可以使用 ES6 的新语法，就这种写法，我完全可以把它变成这种写法 static。
二比 zero，那么这种写法，跟下边这种写法效果是完全一样的，有一点细微非常细微的差别，但是，认为它效果是完全一样的。 也在这里呢写上一个 static，那么哪种写法好？ 肯定是上边这种写法好，因为上边那个写法呢是高聚合的，它那个逻辑呢仍然是 promise 里边的逻辑，它们是代码呢是扎堆的，它没有把它分离？ 所以说这个逻辑呢更加集中，因此啊这种写法呢肯定更更好一点，但是效果都是一样的。
然而，你将来在做面试题的时候，由于呢你没有，比方说他个面试题没有让你自己写一个 promise，他就让你实现一个 resolve，你不可能把自己 promise 从头到尾实现一遍吧？ ，那个太浪费时间了，而且他给的时间肯定不够，因为 resolve 实现不了多少时间。 要回来，比方说就十分钟，那你这个 promise 肯定写不完？ 那怎么办？
那你就用这种写法，针对官方的 resolve 重新赋一个值，就是就行了？ 说清楚！ 本篇要实现两个，一个是。 Rejects. One is resolve. Good. We come now to this resolve. Ah, this thing, we have to look at the official document. We have to look at the official document, which is the MDN document. So what does this mean?
It means to return a promise. Ah, its core function is to return a completed promise. Then it has several logic. There are two special cases. Ah, special cases. I will say. The first special case is the transmitted.，传递的 data 本身就是本身就是 ES6 的 Promise 对象。 如果说是这种情况，比方说我怎么来判断？ 就 data instanceof？ 是不是 ES6 的 Promise 对象？
但是，我因为我这里全是手写的。 如果说你那边只实现 resolve 的话，那这里直接写这样写就 OK 了。 但是由于我这边是自己手写的，所以说我这里把它改成 my Promise 。 你那边将来就做面试题的时候。
只要没别让你去手写这个完整的版的 promise，只是让你手写 resolve，那你这里换成这个官方的 promise，懂这个意思吧？ ，因为我这里自己自既然自己手写了，我肯定要换成自己的。 如果说就是那个 promise 对象就通过个构造器创建的，那我直接返回 data，啥也不管。 对，它是有这么一个逻辑存在。
那么第二种特殊情况，就是，它不是 ES6的 promise，但是，传递的。 data 是 promise like 这是什么东西？ 这就是实现了 promise A 加规范的，它像一个 promise，然后它实现了 promise A 加规范。 如果说是这种情况的话，那我怎么会做？
返回一个新的 promise，返回一个新的 promise。 当然，这个 promise 呢要用 my promise ，我这里要用 my ，你以后要用官方的。 如果说单让你单独写这个内容，我不知道懂我这个意思没有？ 因为我这边呢是自己手写的一个 My Promise，所以说我啥个地方呢都要用我自己的。
但是如果说你将来做面试的时候，没有让你去自己完整的把它去手写一个 Promise，只是让你实现它的一个局部方法，那你肯定这里要写官方的？ 你没有自己手写，不要很傻的去把自己手写一遍，有时间不够的，除非他明确要求你自己手写。 一般来说，自己手写的话需要花费多少时间？ 半个小时到一个小时，就这么长，所以，这里，这里就返回。
一个新的 promise，那这种情况就是返回新的 promise 状态和其保持一致即可。 这个新的 promise 状态是什么？ 什么时候 resolve，什么时候 reject，那就看你。 你判断一下。
如果说 data，之前写不是写过一个函数吗？ 这个函数得实现，到时候你写的时候得实现。 如果说它里边是一个有任方法的一个对象，那么就认为它是一个 promise like，是一个实现了 promise a 加规范的这么一个对象。 那么我就认为你那个你成功了，我就成功了； 你失败了，我就失败了？
他就这么一个逻辑，好，就是这个逻辑。 那么剩下的就是不是特殊情况了，那我就直接返回一个已完成的Promise。 那这个Promise我返回已经返回一个Promise了，怎么让它完成了？ 就其他情况，其他情况然完成是不是就直接resolve就完事儿了？
就完成了。 那么就是整个resolve的实现，就这么三种情况，其实平时用的最多的就这种情况？ 它既不是一个。 就是平常平时怎怎么写的，promise resolve一个一？
那么这里，输出一下pro，它得自然得到一个就是已完成的promise？ 就这么一个情况，这就是这个resolve的逻辑。 ，然后，reject成的逻辑呢是非常粗暴的，非常粗暴的。 它跟那个resolve就不太一样。
这是一个得到一个。 被拒绝的 promise，所以说这里的 reject 层，它直接又一个 my promise resolve reject，然后 reject reason，就完事儿了？ 它就没有那个前面那些乱七八糟的逻辑了。 这就是官方的要求。
官方 MDN 上面就这样子描述的，我就按照描述来写。 OK，那这里得到一个 reject。 你看，是不是没问题的？ OK，那么这就是这一块的逻辑。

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

⬅️ 上一篇：[手写Promise-catch和finally](/2026/12/05/duiyi/1719-interview-m04-012/) ｜ 下一篇：[手写Promise-all](/2026/12/05/duiyi/1721-interview-m04-014/) ➡️ ｜ 返回模块 ｜ 所属合集
