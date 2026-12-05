---
disableNunjucks: true
title: "手写Promise-执行队列"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "04 Promise"]
---

# 手写Promise-执行队列
> **合集**：笔面试专题 ｜ **模块**：04 Promise ｜ **阅读**：约 12 分钟 ｜ **篇目**：1716 / 2037

**导语**：手写 Promise 最难一环——**then 与执行队列**：不立即执行、对象化入队、把 resolve/reject 也存进去。

## 本篇路线

- then 不立即执行
- 队列与对象化
- pushHandler 抽离
- 链式调用的储备
- 验证与位置

## 正文

### 一、then 不立即执行

then(fn) 传入的函数**不是马上执行、也不马上进微队列**——**必须等状态确定**（示例 1 秒后才 resolve，函数就等 1 秒）。then 的本质 = **把函数放进队列**，状态确定后从头到尾执行。

### 二、队列与对象化

直接 push 函数行不通——将来执行时**不知道该函数是成功后执行还是失败后执行**。所以队列每项是**对象**：

```text
{ executor: fn1, state: FULFILLED }
{ executor: fn2, state: REJECTED }
```

抽离：

```text
export default {
// 向处理队列中添加一个函数
pushHandler(executor, state) {
  this.handlers.push({ executor, state });
}
// then 里调用两次
this.pushHandler(onFulfilled, FULFILLED);
this.pushHandler(onRejected, REJECTED);
};
```

then 传啥放啥（undefined/非函数）——**执行时再处理**。

### 三、链式调用的储备（关键设计）

then 返回 Promise 才能链式调用——但这个 Promise **何时 resolve**？要等将来执行队列时才知道！**拿不到 resolve/reject 怎么办——现在就把它们存进对象**：

```javascript
export default {
pushHandler(executor, state, resolve, reject) {
  this.handlers.push({ executor, state, resolve, reject });
}
// resolve = 让 then 返回的 promise 成功
// reject  = 让 then 返回的 promise 失败
};
```

将来执行时：函数成功就调 resolve、失败就调 reject——**先存后用**。

### 四、验证

两次 `then(fn1, undefined)` / `then(fn2, undefined)` → resolve 后 handlers 里有 4 项（fn1/FULFILLED、undefined/REJECTED、fn2/FULFILLED…）。

### 五、代码位置

因为需要 resolve/reject 参数，**这段代码必须写在 `return new MyPromise(...)` 内部**。

## 本篇要点

- then 的函数**等状态确定才执行**
- 队列项 = **{executor, state, resolve, reject}** 对象
- **pushHandler 抽离**；传啥放啥、执行时再处理
- **链式的关键：把 resolve/reject 存进队列**
- 代码写在 new MyPromise 内部

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本篇，开始来真正的实现这个认函数。 当然，一节课肯定是搞不定的。 这个认函数是最复杂的。 其实 Promise A 加规范里边最复杂的就是认认函数了，因为它就是规定认函数如何去执行下面分析这个认函数。
知道它要传两个参数，当然你传一个的话，第二个参数相当于是 on defend。
然后这个认函数呢还可以多次调用啊
你看我这里调用两次，实际上可以调用很多次的。 那么每一次调用呢是传了一个函数进去？ 那么我现在问第一个问题。 这个函数是不是立即执行？
比如说不是，它应该放到微队列去执行。 那是不是放立即把它放到微队列？ 其实也不是，为什么？ 如果说这些函数立即放到微队列，那你想一想，那一定是这些函数先执行？
那凭什么要执行？ 它必须要成功之后才执行！ 你看我这儿是不是一秒钟之一？ ，这里写多了！
一秒钟之后我才成功。 那你先想一下，这个这些任函数是马上执行吗？ 那肯定不是马上执行。 甚至都不会马上放到微队列，你看是不是等了一秒钟才出来的？
因此，认为任函数，它并不是马上执行，也不是马上把它放到微队列。 可以认为马，可以认为放到微队列就是马上执行了？ 它并不是马上要去做这件事儿，而是什么时候做？ 是要等状态确定了之后再去做。
那想一想，任函数它到底要做什么事儿？ 其实仔细梳理的话，知道。 认函数它做做什么事儿？ 它做的事情，其实就是把的函数放到一个队列。
第一个函数调用认放放进去一个执行吗？ 不执行，就相当于是一个数组。
然后第二个，又调用一次认，又放一个函数进去，再调一次认，又放一个函数进去，再调一次又放一个？
放了很多的队，放了很多的函数到这个队列里边去了。 等到将来状态确定了之后，再依次去执行这个队列，从头到尾把它执行一遍。 把这些函数，是不是这个意思？ 所以说，理清楚这个之后， promise 里边就需要一个队列来存放这个函数。
因此，认函数的作用就特别简单了，就变成了什么？ 你给我一个函数，我就把它放队列里边去； 给我一个函数，我就把它放队列里边去那于是，我在这里呢去写上这么一个队列。 这个队列其实也可以非常简单，就给它取取个名字叫做 handlers，叫处理函数，就是一个空数组，处理函数。 形成的队列，当然这个队列里边，可以想象每每一项是什么？
每一项不就是一个函数吗？ 我就把 unfulfilled 放进来，调用的时候把 unrejected 的也放进来那么这个时候就产生问题了。 那我能能这样做吗？ 如果说我这里直接写个 handlers push，把这个 unfulfilled 放进去，然后，再来一个 push ，或者是直接在这里用个逗号，可以加多个的 unrejected 也放进去。
我能这样做吗？ 好像不行。 为什么？ 如果说你这样做了，那么会导致一个什么样的问题？
你并不当将来当到时候要执行的时候，看到第一个函数，比方说将来成功了，将来成功了，现在队列里边呢有两个函数，一个是 f n 一，一个是 f n 二。 将来如果说再多次调用 n 的话，比方说多次调用 n，那么它就可能会放很多的函数进去。 将来成功了要执行，你拿出第一个函数。 你并不知道这个函数是成功之后执行还是失败之后执行，你并不知道。
你拿到第二个函数，也不知道这个函数是成功之后执行还是失败之之后执行，他也不知道？ 是不是遇到这么一个问题？ 因此，就觉得，那么这一块，要还要标记每个函数是成功之后执行还是失败之后执行。 所以说，这个 handler 是数组，还不是单单的一不停的往里边放函数那么简单，它应该放的是什么？
应该放的是一个的对象。 第一个对象里边，把它取个属性，叫 executor 执行器，是个函数。
然后，就是要求的状态是什么？
state 状态呢是 fulfilled？ 这是第第一个对象。 第二个对象呢是 executor fn 二函数二，然后，它要求的状态是什么状态？ 叫 rejected，是不是要这样子？
因此，它要放一个的对象。 那么，把这件事儿，单独去抽离一个函数来做这件事儿，叫做 push handlers。 ，给它取，给它一些参数。 第一个参数，你要给我传一个函数 executor。
第二个参数呢是 state打个注释，这个函数做什么事情？ 向处理队列中添加一个函数。 那么这就是这第一个参数就是函数本身，方形，这是添加的函数。 第二个参数是什么？
是状态？ 是一个字符串，表示的是该函数什么状态下执行。 你成功之后执行还是失败之后执行？ 那么要在这里写。
那这里写法其实很简单，我怎么写？ 我就是 this handlers push 添加一个对象。 这个对象里边有这么一些属性，一个是 executor，一个是 state，是把它加到这个 handler 里边，是不是加到加加进去？ 那这边，是不是要怎么来处理这个事儿？
是不是来调用两次？ 一个呢是 this push handlers，啊 push handlers，不加 s，啊为什么？ 因为每次加一个？ 第一个参数传什么？
Unfulfilled。 第二个参数上传什么？ 状态就是 fulfilled。 那个常量是不是字符串？
看没 fulfill 的？ 那么这是加上第一个函数，然后加上第二个函数。 re这个体的，re这个体的表表示说这个函数只有成功之后才执行，这个函数呢只有失败之后执行。 那么具体怎么执行，现在先不考虑。
先看加进去，早晚肯定能执行的？ 你循环遍历，它是不是能够拿到这些函数一个执行？ 这个没问题接着来。 那么，如果说任方法里边，因为它任方法传递的是比较随意的，比方说它有可能可以建立这样传递，你，然后比方说你刚看刚才的这种情况，是不是加了很多的函数到队列里边去了？
每次调用任是不是都会加函数到队列里边去？ 那万一是它这样传递？ 又传递这个东西？ 或者它啥都不给你传递？
那这种情况又怎么处理的？ 也就是说，你传递的函数它不是一个函数，它是一个乱七八糟的东西。 那么这个到时候肯定是。 就要出问题了？
那么到时候执行的时候，可以执行的时候判断。 ，判断，比方说你这里给我传的是 undefined，那我加了一下叫 undefined。 那到时候执行的时候一看，那我咋执行？ 你给我传的是 undefined，我没法执行，没法执行怎么办？
那就是后续执行的时候再说，再说这个问题？ 那这个地方，当时要先想到，先想到。 那第二个参数，比方说这里不传的是这个东西，那到时候咋执行？ 没法执行，它都不是一个函数？
但是，到时候就可以把它略过，或者是怎么样，到时候再处理，是执行的时候再处理。 现现在只管放，你给我传啥我就往里边放那么这里是这个往里边放这个逻辑能理解吧这是第一个，往里边放。
然后，还要想到一件事儿，什么事儿？
就是，那如果说到时候，你看这个认方法认方法返回的是啥？ 认方法返回的是不是一个 promise？ 那么这一块当时讲面试题的时候，各种面试题，各种 promise 原理的时候，是不是特别重点强调这一块？ 它返回的是 promise，才能够进行链式调用。
关键就是个 promise，什么时候完成，什么时候失败？ 你比方说你这里的我什么时候完成它？ resolve，什么时候调？ 现在问题是不是调用的问题？
是什么时候调用我都不知道？ 什么时候调用？ 是不是要一定要等将来去执行这些东西的时候才能调用？ 比方说我，比方说第一个啊函数，现在完成了，那我要执行这个函数。
那么执行这个函数，执行过程中没问题。 ，就是你传递的这个函数，执行这个函数没问题。 这个函数是啥？ 也就是你传递的这个函数？
这个函数其实就是个 f n 一，你可以这样想想。 那么要执行这个函数没问题，那么说明啥？ 说明 then 返回来的那个 promise 就是成功的。 那执行这个函数失败了，那个 promise 是不是就该 reject？
说明了啥？ 说明了要只有等到将来执行的时候，我才能确定这个 promise 是成功还是失败？ 那么等我将来执行的时候，我在哪里去获得这个 pro resolve 函数？ 在哪里去获得这个 reject 函数？
是不是拿不到？ 那怎么办？ 其实也很简单，我加这个队列的时候，我是不是可以把这个 resolve reject 函数放进来？ 那么将来我执行的时候就特别简单了。
我执行这个函数，发现它成功了，我就调用 resolve； 它执行失败了，我就调用 reject。 所以我可以把这两个函数也给它放进来。 那于是，在加的时候，还要传两个参数，一个是 resolve，一个是 reject那么这里，加上一个参数。 这个 resolve 是什么？
这个是方形。 resolve 这个 resolve 是什么？ 就是，then 函数返回的 promise 调这个函数，是让 then 函数返回的 promise 成功。 那么自然而然，下面有一个 reject 调这个函数，是让 then 函数返回的 promise 失败。
我现在去处理这件事吗？ 现在不处理，我只是把它放到这个队列里面去。 将来执行这个队列的时候，那我就可以根据各种情况，到底它应该成功，还是应该失败，是不是就可以处理了？ 因此，我这里先不处理，但是我将来再进行处理。
OK，那么这里是不是要多两个参数？ 那么同样的，把它放到对象里面来。 这个函数其实很简单，就是把它放队放到这个队列里面去，叫 push handler。 OK，那么有了，现在要求了多两个参数了，那我这里是不是要传一个 result？
那是不是代码就不能写这儿了？ 应该写哪儿？ 是不是应该写这儿然后要传一个什么 resolve，要传一个 reject，那同样的道理，下边的这个下面呢也是一样？ 是不是把它放到队列里边去？
OK，那现在完成了吗？ 其实最核心的就完成了，就已经完成了来试一下。 ，现在，把它不说别的，先先随便来一些，来两个吧。 这里的函数。
我懒得去输出啥的，因为现在没有执行，所以说现在输出肯定是没有效果的。 ，然后，A一这是A一，然后这下面现在是方，再写个方格形。 A二为什么要命名？ 主要是为了便于看得清楚。
然后再调用一次，第再调用一次这那么这是B一、B二，OK
那来，现在换成My Promise，接下来。 resolve之后，打印一下这pro嘛你看到，那么handlers里边是不是有四个函数？ 第一个函数fa一，它什么时候执行？ 它fulfill的时候，它要执行这个函数。
resolve是不是一个方法？ reject是不是方法传进来了？ 那么resolve或者reject是不是这个的resolve reject？ 那么将来我执行这个函数的时候，没，如果说没什么问题，我就调用resolve。
把这个 promise 完成，然后调用 rejecter 的时候没问题，我就把调用 resolve rejecter ，就是它如果出了问题，我就调用 rejecter，把这个 promise 拒绝，就这么个意思。 传了四个函数，这个队列是不是出来了？ a a 一 a 二 b 一 b 二。 那如果说我这里只传了一个，或者说我不不在这里输出，在这里输出都可以。
反正我就调用任的方式，它不是执行，再重申一次，不是执行，我只是放到队列里边去，将来执行的时候再输。 ，你看是不是？ 堆列也出来了。 我虽然目前的状态，目前状态跟那个堆列有关系吗？
没有什么关系？ 只有将来执行的时候，这类的关系。 比方说，将来执行的时候发现状态是偏低，那我就不能执行？ 一个都不能执行，是不是这个意思？
就是这个意思。 我先把堆列给它放好，那将来以待将来来执行这就是本篇能实现的内容，就是往堆列里边放。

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

⬅️ 上一篇：[手写Promise-创建then函数](/2026/12/05/duiyi/1715-interview-m04-008/) ｜ 下一篇：[手写Promise-遍历执行队列](/2026/12/05/duiyi/1717-interview-m04-010/) ➡️ ｜ 返回模块 ｜ 所属合集
