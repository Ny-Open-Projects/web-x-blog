---
disableNunjucks: true
title: "手写Promise-catch和finally"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "04 Promise"]
---

# 手写Promise-catch和finally
> **合集**：笔面试专题 ｜ **模块**：04 Promise ｜ **阅读**：约 10 分钟 ｜ **篇目**：1719 / 2037

**导语**：手写 Promise 收尾（面试题视角）——**catch 和 finally**。定位先讲清：手写 Promise 到 A+ 规范即满分；这两个是 ES6 新增、**不属于 A+ 规范**，面试单独要求时才写。

## 本篇路线

- 面试定位
- catch：一行搞定
- finally 的行为特性
- 实现思路：包装
- 报错穿透例外

## 正文

### 一、面试定位

- 手写 Promise（A+ 规范）= 高要求题，写出本系列代码即远超满分水准；
- 有的面试只让你单独写 **catch / finally / 静态方法**——此时直接在**官方 Promise.prototype** 上扩展即可，不必自建类。

### 二、catch：一行

catch 本质 = then 只传失败回调：

```js
export default {
catch(onRejected) {
  return this.then(undefined, onRejected);
}
// 官方写法：Promise.prototype.catch = fn => Promise.prototype.then.call(this, undefined, fn)
};
```

### 三、finally 的行为特性

1. **无论成功失败都执行**回调；
2. 回调**无参数**（收不到数据/原因）；
3. 回调**返回值无效**——返回的新 promise 状态与旧 promise **完全一致**（resolve(1) 后 finally 返回 123，仍是成功数据 1）；
4. **例外**：回调里**抛错** → 新 promise 以该错误失败（状态被改变）。

### 四、实现：包装一层

思路：成功和失败都注册同一个回调，但直接注册会**把数据/原因传进回调**——所以**包一层**：

```javascript
export default {
finally(onSettled) {
  return this.then(
    (value) => { onSettled(); return value; },          // 先执行回调，再把原数据抛出去
    (reason) => { onSettled(); throw reason; }          // 不传参 + 原因继续抛
  );
}
};
```

- 成功：跑完 onSettled 后 **return value**——数据原样传递、返回值无效；
- 失败：跑完 onSettled 后 **throw reason**——原因穿透；
- 抛错场景自然成立：回调里报错 → 外层函数报错 → 返回的 promise 被拒绝。

### 五、验证

resolve(1) → finally 收到 undefined、返回值无效、pro2 状态成功数据 1；reject(1) → pro2 同样失败原因 1；回调内 throw "123" → pro2 失败原因 123。与官方 Promise 行为完全一致。

## 本篇要点

- catch / finally **不属于 A+ 规范**——ES6 新增；面试单独写时用官方 Promise.prototype
- **catch = then(undefined, onRejected)** 一行
- finally：无参、返回值无效、状态跟随旧 promise、**抛错才改变状态**
- 实现核心：包装——成功 `return value`、失败 `throw reason`
- 考察能力：利用现有 then 想象力组合

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

好了，至此，已经完成了整个 Promise A 加规范。 如果说将来你在面试的时候，让你手写一个 Promise，比方说题就是让你手写一个 Promise，写到这儿就够了，只写一个 Promise A 加规范就可以了。 那么剩下的还有什么 catch 、 finally ，还有些静态方法，可以不写，除非它有特别的要求，知道吧？ 一般来说面试题的时候，要么就考察你手写 Promise，当然如果说考察你手写 Promise 的话，这个要求是比较高的。
但是如果说能够把我这样的一个代码写出来，我告诉，毫不夸张的说，如果说满分是一百分，你可以拿到一百二。 整个面试的所有的人员中，你看你就是最靓的仔！ 这个代码的质量是非常高的。 ，如但是，有可能面试的时候不让你手写 Promise，就不需要你写的太复杂了，可能会让你去写一些什么 catch 、 finally ，还有一些静态方法。
那依次来一下。 那么这些方法，它不是 A 加规范的。 所以说，让你单独的去写这些方法的时候，你可以针对，你可以直接针对这个官方的 promise 来进行书写。 那比方说你要写这个认房开启方法，你怎么写？
promise prototype catch？ 重新给它改成另外一个函数，就实现就完事儿了。 OK，这就是你具体的写的位置。 当然了，因为这边呢使用的是已经写好了自己的 promise，所以说这边可以怎么写？
可以写 my promise prototype 啊 prototype。
然后给它加上一个开启方法，当然可以在这里写，也可以呢利用 ES6的语法
我再重申一次，如果说面试的时候让你单独的去写开启，你直接把这里换成官方的 Promise 就可以了，因为我这里呢就要完整的实现一个我自己的 Promise，所以说我这里接着我的写？ 以后在面试的时候你直接使用官方的。 前提条件啊是让他单他要让你单独的去写开启那因为这里呢使用的是是在自己的 Promise 上进行扩展。 因此，我可以充分的利用 ES6的语法。
ES6的语法是不是可以在这里写原型方法？ 来写个开启，开启方法那简单的简直是令人发指，有多令人发指？ 因为之前是不是讲过，开启实际上本质就是这，它只是少传了一个 unfulfilled？ 它只处理那个失败，所以说，仅处理失败的场景。
就这里，怎么写？ 就一句话就写完了！ 当然官方的也是一样，你直接调用它的 in 方法就完事儿了。 第一个参数传大，第二个参数， on reject 的就完了，就这么简单，是不是很非常简单？
你就电重复次使用这个 in 就完事儿了，那开局就写完了，是不是很简单然后接下来是一个方法是 finally ，可能有不不太清楚这个 finally 这个方法，此处说一下。 finally 这个方法呢是这样，它表示呢是。 任何就是无论是什么结果都会运行，啥意思？ 比方说，我这里写一个 promise ，说又一个 promise，这里边就 resolve 吧，resolve 个一，OK，然后，去调用这个 finally，它里边也要传，只传一个回调函数，而且这个回调函数，它没有参数，也没有返回结果，返回结果它反正也不认的这里传一个。
函数，这个函数是无论如何都会运行的，叫 finally。 finally，好，输出一下。 那等一会儿，再去打印一下，打印一下这个 pro，这个 pro，输出一下 pro，看它的状态。 运行，你会发现，首先有这么一个特点：finally 成功之后有没有运行？
有运行。
然后如果说失败，失败之后有没有运行？
也有运行？ 它无论如何都会运行的。 那么这种情况？ 虽然用的比较少，但是要知道一点，了解一点。
首先，它不是 Promise A 加规范，A 加规范已经讲完了，后边都是 EE S 六给新增的一些东西，把它实现反正这个方法它无论如何都会运行，它有这么一个特点
就是讲的时候，讲它的这个作用的时候，可以想一想怎么去写，充分的利用现有的东西。
然后还有个什么情况？
你会发现，比方说 resolve。 你会发现这个 finally ，它也会，我这里写错了，应该写这个 pro 二。 看 pro 二到底是啥？ 你会发现 pro 二，它也会跟任何方法一样，也会返回一个新的 promise，只不过，不太一样的地方就是这个新的 promise 的状态跟旧的是完全一致的。
看到没？ 是完全一致的。 也就是说什么意思？ 就是说你这个上面这个 promise 完成了，成功的数据是一，那么它的也是成功的。
也是数据是一？ 跟你这里的执行没有任何关系。 你这里如果说我这里返回一个一二三，那你看它还是没变化，因为它不需要你这个返回结果？ 它变成了这种这样的一个模式。
那如果说失败？ reject 一，那么这里，promise 二，它也是失败的，因为我这里呢没有针对这个 promise 进行失败的处理，它有个警告，没关系。 那么我看到 promise 二，它也有一个失，它也是失败的，原因也是一。 那我这边虽然执这边虽然执行的过程中没有问题，但是你还是失败了，是不有点像穿透？
就是它本身，不改变状态，但是有一种情况例外，就是它如果说抛出了一个错误，那么数据变成它的错误了。 你可以想一想，它是一个什么样的逻辑？ 其实这个逻辑一想到一想通了，发现这个太简单了。 这个逻辑，如果说你看 resolve，如果说它是成功的，那么如果说成功，如果说里边抛了一个错误的话，那么它你觉得？
它仍然会失败，仍然是一二三，好像不太容易想得到？ 它到底是一个什么的逻辑？ 好像挺复杂的样子。 其实它这里贼简单，好，翻到里，翻到里，它传一个什么？
传一个回调函数。 那么就给它取个名字叫 unsettled，就是你只要已决，不管你是成功还是失败，我都会处理，就都会运行这个函数。 这是，这也是传了一个函数。 这个函数它不需要参数，也那个返回结果，你返回都无所谓，反正我也不用的。
就这就是什么？ ，无论成功还是失败，都会执行毁掉。 它是这么一个逻辑。 那你想一想，其实我把个代码写出来，你一看就明白了。
你想一想，无论成这个函数，它无论成功还是失败，它都会执行，而且它也会这个函数本身也会返回Promise，是不是就是这么一个逻辑？ 是不是就这么一个逻辑？ 我调用 this 方法，同时注册成功和失败都是它。 你成功之后运行它，失败之后也运行它，是不是就这么逻辑？
那么这个逻辑一写出来，是不是首先它返回 promise 没问题吧？
然后，无论成功还是失败都会执行，没问题吧？
这个没问题的。 但是，有一些小的问题，什么问题？ 是如果说你这样子写的话，那么会导致什么？ 会导致这边成功之后它的数据会传过来？
这个数据是会传过来的，但是你看这边的数据是没有传过来的。 什么地方？ 他会把数据传过来，失败的时候也是，他会把原因传过来？ 他会有这么一个逻辑。
那么这里发现，我这个函数好像接受不到这个参数，而且这个函数它返回结果是无效的，返回结果是无效的，它不会改变这里的成功。 那么如果说我直接这样子写的话，肯定不行。 那怎么写？ 要想有点想象力！
我这样子写的。 我给你套一个函数？ 我这个函数返回啥？ 就返回这个 delta？
你给我传的是什么？ 你成功了，那我就运行这个函数。 这个函数执行期间没有问题，那我就我同时给你返回这个 delta。
然后在返回 delta 之前，我运行一下你这个 on set 的，说就完了，把包一下，是不是这个逻辑啊如果说你失败了？
如果说你失败了，这个 reason，reason。 ，reason咋写的？ ，reason，失败的原因。 你失败了，我还是要运行这个，我不会给你传任何参数，所以说那边就收不到参数了？
然后，我抛出一个错误，reason，呵呵，没了
他就是给你包了一下，是不是有点想象力？ 就完事儿了。 因此，你会发现我这里呢把它换成my promise一样没有任何问题你看。 value是一，翻到里 undefend，这里收不到这个参数，而且这里返回的是无效的。
但是如果说这里报错，那就没法了！ 一二三，是不是跟刚才就一样了？ 有这个体的value一二三，为什么报错就不行？ 你看这个逻逻辑，它如果说本来是成功的，但是你这里这个运行期间报错了，那么就会导致我这个函数报错，我这个函数报错了，那么这个返回的promise那肯定是也是被拒绝的？
那同样的道理，这里也是一样。 ，这里像如果说我这里报错了，那么同样的它会改变那个错误的数据。 如果说这里没有报错，那么它会跟着把之前那个错误报出来，就是个逻辑。 你可以就是去跟那个官方的Promise比较一下，就非常简单。
就是这两个函数就写完了，放到里就会发现，A加规范已实现，剩下的东西都比较简单了。 无论是直接跟着官方的写，还是我实现自己的，都是这个写法。 你说官方的写法也是这样的写法，无非呢你写的位置呢就不是在这个位置，你就写的位置就是。 Promise prototype, ah, catch catch怎么写？
啊, on rejected.然后在这里呢, return this in是一样的？ 一点区别都没有。 On rejected是也是不是一样的？ 都是调了它之利用之前的认方法。
那翻到里也写法也是一样的。 OK，这就是那个这两个函数的实现。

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

## 相关资料

- 笔记.md
- 笔记.md
- 说明.md

---

⬅️ 上一篇：[手写Promise-完成核心代码](/2026/12/05/duiyi/1718-interview-m04-011/) ｜ 下一篇：[手写Promise-resolve和reject](/2026/12/05/duiyi/1720-interview-m04-013/) ➡️ ｜ 返回模块 ｜ 所属合集
