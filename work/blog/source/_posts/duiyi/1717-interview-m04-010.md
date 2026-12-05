---
disableNunjucks: true
title: "手写Promise-遍历执行队列"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "04 Promise"]
---

# 手写Promise-遍历执行队列
> **合集**：笔面试专题 ｜ **模块**：04 Promise ｜ **阅读**：约 11 分钟 ｜ **篇目**：1717 / 2037

**导语**：手写 Promise 关键一课——**执行队列 runHandlers**：什么时候执行、怎么边遍历边删除（含一道经典数组面试题）。

## 本篇路线

- runHandlers 与挂起短路
- 两个调用时机
- 拆分 runOneHandler
- 处理一个删一个
- for+shift 跳元素陷阱

## 正文

### 一、挂起短路

```javascript
function runHandlers() {
  if (this.state === PENDING) return;   // 挂起状态看都不看队列
  // ...
}
```

### 二、两个调用时机

1. **resolve/reject 改状态后**——一秒后才 resolve，但一秒前已 then 注册（队列已形成）→ 状态一变就从头看一遍；
2. **then 里也要调**——then 时状态可能**已经确定**：入队之后立刻 runHandlers。

> 抽离 runHandlers 的好处：每个函数几行、结构清晰、**避免重复代码**。空数组进不了循环 = 什么都不做，逻辑自然正确。

### 三、拆分 runOneHandler

循环只负责「拿出来」：

```javascript
for (const handler of this.handlers) {
  this.runOneHandler(handler);   // 具体处理单独开函数
}
```

**降低复杂度的通用思路**：每个单元逻辑极简、天然可复用——全堆一起的代码自己都看不下去。

### 四、处理一个删一个

不删的后果：resolve 时处理 2 个；之后又一个 then → **重复处理 4 个**！必须处理完就删。

### 五、for + shift 跳元素（经典面试题）

```javascript
const arr = [1,2,3,4,5];
for (let i = 0; i < arr.length; i++) {
  console.log(arr[i]);
  arr.shift();     // ❌ 输出 1 3 5，剩 [5]
}
```

删第一个后**后面的元素前移、下标跳到下一个** → 跳过 2、4。**解法：永远只拿第一项**：

```javascript
while (this.handlers[0]) {
  const handler = this.handlers[0];
  this.runOneHandler(handler);
  this.handlers.shift();     // 处理一项删一项
}
```

实测：处理一项删一项，全部遍历且清空。

## 本篇要点

- **PENDING 直接 return**；改状态、then 都要 runHandlers
- **runOneHandler 拆分**：循环管拿、函数管处理
- 不删除 = **重复执行**
- **for + shift 跳元素**（1 3 5 剩 5）可出面试题
- **while (queue[0]) { 处理 + shift }** 标准解

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

前面的工作，已经实现了这么一个队列。 这是这些队列里面就包含了所有有可能会执行到的函数？ 当然也有可能不执行，要根据状态来确定。 还有包括，有些函数它本身是 undefined？
没法执行。 那么这一工作，都要去遍历这个队列，然后呢一个拿出来看看一下到底该怎么来怎么来处理。 于是这在这儿，去抽象这么一个函数，去写这么一个函数。 刚才之前写过这么一个加到队列的函数？
现在，去执行队列的函数。 叫做 raw handlers 执行队列不需要参数，根据实际情况，然后执行队列写写出来这么一个函数。 当然，这个函数呢比较容易想到的是什么？ 比较容易想到的就是，如果说目前的状态 state 等于什么等于 pending，说明啥？
说明目前任务仍在。 挂起，挂起，所以目前任务还没有结束？ 没有成功也没有失败，我都不知道它什么状态。 那么这种情况下是无论如何它不可能去执行这个队列的，看都不会去看它？
那么这种状态，那么直接return那么现在也想过这么一个问题：这个函数什么时候只调用它？ 当然，这个函数没写完。 这个函数什么时候调用它？ 什么时候改状态变了，要不要调用？
比方说，你刚以前一开始是挂机，后来变成功了，那是不是要得挨个挨着看一遍？ 要不要钓鱼？ 肯定要钓鱼于是，知道这一点之后，至少可以在这里，在这个resolve里边儿，不在迁移state里边儿，是不是状态变了之后？ 如果说你状态目前已经改变了，那就啥都不不干了？
如果说状态没有改变，就是之前是挂机，现在把状态改了，那么改了状态之后。 无论你改成成功还是改成失败，是不是得运行这个队列？ Run handlers得运行吧？ 状态变化执行队列，把这个队列从头到尾看一遍，这个没问题吧？
那么就描述了什么？ 描述了，你一秒钟之后那个变成成功，但是我在一秒钟之前就给它注册了这些函数了？ 队列已经形成了，那你成功的时候是不是改变的状态？ 改变状态是不是要从头到尾看一遍这是一个时候。
那么现在思考另外一个问题：如果说是这样的代码？ 它没有等待一秒钟。 那么当调用认的时候，是不是状态已经确定了？ 是不是状态已经确定了？
这个时候是不是已经成它状态已经是成功了？ 那么这个函数加到队列没？ 抓加到队列了。 比方说现在看这种情况，好运行，你看状态现在已经成功了，有没有加到队列？
有，加到一个。 ，加了一个函数，加了一个 undefined？ 第二个参数 undefined。 那么这个时候调用认的时候，这个时候要不要看？
是不是也得看？ 因此调认方法的时候，有两两件事要做。 第一件事加入队列里边去。 第二件事，还是要看一下。
那万一现在状态已已经确定了？ 所所以说调认方法的时候，在这儿把它加入队列里边去。
然后，同样的也要去调用这个 run handlers
你看为什么我要把它抽离出去，避免重复代码，而且让每一个函数？ 结构保持简洁。 你看，我每一个函数其实代码并不多，就那么几行？ 这样子，每一个单元其实逻辑是非常清晰的。
然后调用，这个时候就直接执行队列吧，懂这意思就讲现在所有的那么调用的时机已经确定了，就在这儿。 如果说你目前的状态是挂起的，那我啥的也不看？ 这个队列看都不看。 那么现在来考虑一下六十七行。
如果说这现在的状态不是挂起，要么成功，要么失败，那么这个时候是不是要把队列一个拿出来看？ 那怎么来一个拿出来看？ 一个循环就搞定了？ 用 for loop 循环，拿到每一个 handler。
## 注意，每个 handler 是个对象啊
拿到每一个 handler，去循环什么？ 循环 yes 点 handlers，所以循环这个数组。 当然，这个数组有没有可能是空的？ 当然有可能，那无所谓吧。
比方说，现在都没有注册证？ 那个数那调用这个resolve要不要执行？ 要执行，是不是要执行？ 但是这个数，但是现在的数组是空的，你看handle是空的。
那空的话就进不了循环？ ，进不了循环，那就相当于是啥也没做？ 那没问题的，这个逻辑都是没问题的那么现在？ 现在队列肯定不是空的了。
那么现在去循环这个队列，然后一个一个对象一个对象拿拿出出来处理就完事儿了。 那么具体处理每一个对象？ 那又是一个复杂的过程。 因此，我这里再开一个函数。
别看我函数写的多，其实你可以保持每一个函数的简洁，把注释打好，没有任何问题。 ，就是 run one handler。 你给我传一个 handler。 这个函数是，这是一个 object 啊对象处理每一个 handler？
循环不就是一个拿出来处理吗？ 处理一个，我单独是开成一个函数。 这是后续篇章要实现的，这是就不大注释了这边就是调用这个什么 run handler，run one handler，把什么 handler 传进去，让他去处理，就我不处理，我只是循环帮你循环一个拿出来，先拿出来第一个交给他来处理，先拿出来第二个交给他来处理。 这种思路，一定要学会，来降低复杂度，不然的话全部弄弄在一堆，他写出来那个没法看那个代码。
你自己都受不了。 那这种代码其实非常清晰，你看每一个函数极其简洁，把功能拆分的很细，而且由于功能拆分的很细的，特别容易复用那么现在还要考虑一个问题，就是个队列，你处理了一个是不是就应该把它删掉？ 是不是应该删掉？ 你不删掉的话，会出出现什么样的后果？
你看现在这个，我改变状态了过后，比方说吧，我这里，timeout。 这样子来处理。 Resolve一好，那么现在，我再来一个 set timeout，再来一个，再来一个什么？ Pro.点z方括号l。
你看一下，这里每一次处理的时候，打印一下处理多少个？ 处理this handlers点names。 个函数，然后，这里甚至可以把这个 this handlers 给它打印出来，？ 在这里，用这种方式来处理，来看一下这样子会有有一个什么样的问题？
我这也不输出了。 运行，你看是不是处理了两次？ 为什么会处理两次？ 来分析一下，第一次什么时候处理的？
是不是调用 n 的时候？ 因为这里要等一会儿才调用？ 调用 n 的时候。 是不是要循环遍历一次？
他先把这个 a 一加进去，a 一，然后把第二个参数 on the fan 的加进去，是不是有两个函数在队列里边我就处理了两个函数。 调用认的时候，是不是要运行一遍把这个队列？ 没有这个，没有，哦不，还不，不是调用认的时候，调那个 resolve 的时候，因为调用认的时候现在还是 pending ？ 还是 pending 状态，它不会处理的。
那么调用 resolve 的时候，是不是要处理一次？ 他看到队列里面有两个东西，好，那么这里的循环啊两次。 处理了，接下来下一个 timeout 的时间到达了之后，我又调用了 then。 那么这个时候它状态是不是已经完成了？
那么调用 then 的时候，它也要处理。 调用 then 的时候又要处理，是不是要处理四个之前的 a 一还有 undefined，是不是还有现在的新的 a 二和 undefined？ 说明啥？ 我给你绕了半天，说明啥？
所以我每处理一个，要把之前的给它删掉？ 处理一个就要删一个，所以这件事儿，你理解清楚了就好做了。 那怎么来删？ ，是不是可以通过这个 this？
handlers，shift？ 删除第一个。 你看，我这里出完处理完第一个，第一个就走了，不要了。 那这样子行吗？
这样子肯定不行！ 这是一个小细节，这个倒不是什么多多复杂的事情。 你看，比方说，我这里写个数组 a r，这里写个一、二、三、四、五，来吧。 比方说，我这里用 for loop 循环，去循环它。
循环的时候，每循环一次，我输出一下它了。
然后我再删一个，行
## 最后，我应该是把这个数组删完？
第一个拿到用完就删了，第二个拿到用完就删了，所以应该把这个数组删完。 那么我最后，输出一下这个数组，看一下有没有删完？ 你会发现没有删完。 那么到底是怎么回事儿的？
这是这其实是一个非常基础的问题。 比方说，现在，把这个弄过去，呀那么比方说，循环到第一个，第第一个，它目前的它目前是这样子的，它那个 for 循环是一个遍历的，它遍历到第一个然后，我把第一个给它删了。
接下来，由于现在第一个删了过后，它就导致，它目前就指向这个了？
它目前就指向这个了，你把第一个删了？ 删了过后，你现在去，你现在刚才本来是指向一的，现在指向这个了。 那么在下一个的时候，它指向下一个的时候，下一次循环它就跳过二了，知道吧？ 于是，它就现在就指向三了。
所以你会发现，一输出完了过后就输出几？ 一输出完了过后就输出三，因为它二就略过了，知道吧？ 它有这么一个问题存在。 那么，输出三过后，它又删除第一个，然后相当于删又把这个二删了？
然后二删了过后，三又跑到前面去了，那么它本来是指向三的，结果，它现在指向四了，指向四了，然后再下一次循环，下一次循环，又又输出了五，这里输出了五，然后又删除第一个，它又把三删了，所以最后剩是五，但是输出的是一三五，这记这我记得它这个还可以出面试题的，它就变成这么一个样子了啊
因此怎么来处理这个问题？ 就是我一个看看完了过后就删，其实非常简单，你写这样子写。 ，你这样子写，你写这么一个 index，就不用写 index 了，我就直接看你第一个 a r r 零，就看你第一项，我一个拿，怎么一个拿？ 就拿第一项，永远只拿第一项。
第一项有东西吗？ ，有东西，说明，我现在还没有循环，你这个数组还有东西？ 有东西我就拿第一项？ 拿第一项的时候，我干嘛？
我输出啊第一项，然后。 怎么样？ Shift，删掉。 那现在就没问题了。
你看，运行？ 每一项都遍历到了，同时把全部删完了？ 你看，拿数组的第一项，拿了又拿了出来，输出完了过后删掉，删掉了。 那下一次循环是不是还是取的第一项？
这就是一个遍历同时删除的一个这么一个做法那么知道这个做法之后了，到这边那就非常简单了，我就不用 for 循环，用什么？ 用 while 循环什么？ 循环 this。 handlers，第一项，当然第一项如果说一开始就没有的话，一开始就进不了循环就结束了那么这里，首先第一步运行这个，然后呢再运行这个，是不是完事儿了？
现在看一下，用一项删一项，用一项删一项，那么得到一个结果是什么？ 运行，这里啊应该是得到一下吧，handlers，零运行一开始处理的是 a 一？ 处理一项就删一项，处理一项就删一项。
然后所以说后边再再加队列的时候，是不是就加到 a 二和第二个 undefined？
那之前的就没了？ 所以保证每一个函数，它只能它只会运行一次，不会重复的运行。 ，就这么一个处理，那么就完事儿了。 本篇就实现这么一个东西，就是在运行的时候，就是一个遍历。
那么到，但是要注意，用一个就删一个，用一个就删一个。 那么具体每一个，那么现在就剩下最后一个点了。 每一个怎么办？ 你这一个玩意儿搞定了就完，就没事了，就完事儿了。
是不是？ 一点点分解，一点点分解就可以做到这个样子了这是后续篇章的内容。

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

**`frontend-interview-promise-master/frontend-interview-promise-master/05. Promise相关面试题/9.js`**

```javascript
async function async1() {
  console.log('async1 start');
  await async2();
  console.log('async1 end');
}
async function async2() {
  console.log('async2');
}

console.log('script start');

setTimeout(function () {
  console.log('setTimeout');
}, 0);

async1();

new Promise(function (resolve) {
  console.log('promise1');
  resolve();
}).then(function () {
  console.log('promise2');
});
console.log('script end');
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

## 相关资料

- 笔记.md
- 笔记.md
- 说明.md

---

⬅️ 上一篇：[手写Promise-执行队列](/2026/12/05/duiyi/1716-interview-m04-009/) ｜ 下一篇：[手写Promise-完成核心代码](/2026/12/05/duiyi/1718-interview-m04-011/) ➡️ ｜ 返回模块 ｜ 所属合集
