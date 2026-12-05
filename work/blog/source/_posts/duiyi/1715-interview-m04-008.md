---
disableNunjucks: true
title: "手写Promise-创建then函数"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "04 Promise"]
---

# 手写Promise-创建then函数
> **合集**：笔面试专题 ｜ **模块**：04 Promise ｜ **阅读**：约 12 分钟 ｜ **篇目**：1715 / 2037

**导语**：手写 Promise 核心——**then 函数搭架子**：参数、返回值、以及跨环境的**微队列辅助函数**。

## 本篇路线

- then 的参数与返回值
- 架子：返回新 Promise
- 微队列辅助函数 runMicroTask
- Node 环境实现
- 浏览器环境实现

## 正文

### 一、参数与返回值

写任何函数先想两件事——**参数**与**返回值**：

- **参数两个**：onFulfilled（成功后调用的函数）+ onRejected（失败后调用的函数）；只传一个 = 第二个传 undefined；
- **返回值**：**无例外返回一个新 Promise**。

```javascript
export default {
then(onFulfilled, onRejected) {
  return new MyPromise((resolve, reject) => {
    // 架子（像递归——构造函数里也是 executor）
  });
}
};
```

### 二、两件要处理的事

1. then 注册的回调**不是马上执行**——要等状态确定（复杂，后续处理）；
2. 即使执行，也**必须放到微队列**——本篇完成这件。

### 三、runMicroTask 辅助函数

```javascript
// 运行一个微队列任务：把传递的函数放到微队列中
function runMicroTask(callback) { /* … */ }
```

**面试可粗糙写**（不算核心，不扣分也不加分）：

```javascript
setTimeout(callback, 0);   // 模拟异步，不是真微队列
```

### 四、Node 环境

```javascript
if (typeof process !== "undefined" && process.nextTick) {
  process.nextTick(callback);   // Node 的微队列
}
```

实测输出顺序：同步 3 → nextTick 的 2 → setTimeout 的 1（**微队列先于宏队列**）。

### 五、浏览器环境

```javascript
if (typeof MutationObserver !== "undefined") {
  const observer = new MutationObserver(callback);   // 观察元素变化
  const p = document.createElement("p");
  observer.observe(p, { childList: true });          // 观察 childList
  p.innerHTML = "1";                                  // 改一下 → 触发 → callback 进微队列
}
// 兜底：低版本/未知环境 → setTimeout（参照 Vue 的写法）
```

实测「2 变化了 1」——setTimeout 先进宏队列、MutationObserver 后进微队列，**微队列先执行**。

### 六、封装意识

每次 new MutationObserver 浪费效率——可做**单例**（但要自己维护队列，复杂）；**封装成函数，将来改只改这一处**。验证：三二一顺序正确 = 微队列实现成功。

## 本篇要点

- then：**两参数 + 必返回新 Promise**（架子）
- then 的函数**等状态确定 + 进微队列**执行
- **runMicroTask**：Node 用 **process.nextTick**；浏览器用 **MutationObserver**（observe childList + 改 DOM 触发）；兜底 setTimeout
- 面试粗糙写 setTimeout 不扣分；**封装隔离可替换**
- 非核心，别陷进去

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本篇，来实现这个认函数。 当然，一一节课哈实现不了这个认函数，因为这个认函数呢还是比较复杂的。 先把这个认函数的大概的架子给它搭起来。 在这里呢去写这么一个认函数。
当去写任何一个函数的时候，一定要去思考这么几个东西：第一个，它有什么样的参数传入； 第二个，有什么样的返回值。 那要完成思考这个问题的话，就可以写一个 promise 。 下面分析这个 promise 的认函数，它应该返回什么？ 应该那个。
传入什么比方说这里随便写了一个 promise ，这个 promise 不是一个任函数？ 这个任函数实际上有几个参数？ 是不是讲过了？ 有两个参数？
比方说这里 data，这是一个参数。
然后，有个 reason，这是一个参数
那么可以看到，这里非常明显的有两个参数。 第一个参数传入什么？ 传入的是一个函数，表示什么？ 表示成功之后要做的事儿？
第二个参数呢是也是一个函数，表示失败之后要做的事儿，是不是有两个参数？ 那有人说，那有的时候只可以只传一个。 其实传一个的时候，你可以想象成为表示的是第二个参数传的是 undefined？ 因此，它会有两个参数传入，这是第一个。
所以说这里呢去写几个参数，写两个，一个是叫 on fulfilled，一个是 on rejected，表示这个表示什么意思？ 成功之后的调用的函数来记录一下，这个是方格形，啊这边呢也是方格形这是 promise a 加规范的。 任函数 promise a 加规范？ 它对任函数有非常详细的规定。
它有什么样的参数传入，然后又返回什么？ 它就非常详细的规定这里呢把参数写出来了。 稍等一下，我关一下门。 好了，好，这里把参数传出来了？
这里有两个参数，那它返回什么？ 它返回啥？ 看到这个任函数返回了什么？ 是不是一个新的 promise？
它而且它没有特殊情况，它一定返回新的 promise。 所以说这里呢想都不用想。 直接给它返回一个 new 啊 new 一个新的 promise，注意这 promise 的用自己这个，因为是自己手写嘛 new promise 啊一个新的 promise，那么新的 promise 里边是不是要传入一个参数？ 是不是要传入一个函数 resolve reject ？
这个实现没？ 直接实现了？ 的构造函数里边不就是一个 executor ？ 那这个不就是一个 executor ？
这就像有点像递归啊那么把这个架子就基本上写出来了。 OK。 那接下来要想的是一个比较深层次的问题，就是这个认函数，它到底要做啥？ 认函数要做什么？
认函数再详细的描述一下：当你成功之后，我做这件事儿； 当你失败之后，我出我做这件事儿，是马上做吗？ 那不一定？ 但是知道，这是表示的是注册一个成功的回调函数，注册一个失败的回调函数。 因此，他这些事情，并不是马上做的，这是第一个点。
这个点，本篇呢先不着急去处理它，因为这个点确实比较复杂。 第二个点是知道，任函数，就算它马上要去执执行这个函数，是不是一定要会把它放到微队列里边？ 他会把这个函数不会立即执行，把它放到微队列里边执行。 那么这件事儿，本篇要把它完成。
那如何来产生一个微队列？ 知道 promise 这一块儿，promise 知道 promise 这个任。 ，又一个 promise 后边那个 then 方法，它会产，这里边的函数会放放到微队列里边。 那么还，那我现在不能用这个 promise？
因为要现在要手写。 那如何来产生一个微队列？ 问题是，好，这里，同这已经超过了的知识范围了。 ，我这里呢写一个，写一个，然后慢慢给你讲。
我现在需要写一个辅助函数这个方型叫 micro 啊 run micro。 task 运行一个微队列任务，你给我传一个函数进来，这是一个辅助，这是一个工具函数。 打个注释认的东西，先放这儿，先放这儿。 之后呢还要进行详细的处理。
这里是一个函数，表示什么意思？ 运行一个微队列任务，或者说，把传递的函数放到微队列中。 就做这么一件事儿，你给我传一个函数进来，然后，我把这个函数放到微队列里边。 先把这个功能实现，因为这个功能肯定是要用到的？
虽然本篇呢可能暂时用不到，因为我还要详细的去分析这个 z，但是，这个功能肯定是有的？ 先把它写出来，先把这些细枝末节的东西写出来。 那么这里的写法，其实，你在面试里的时候，你可以把它写的特别的粗糙也没问题，因为这不是 promise 的核心。 你可以怎么写？
非常简单，你就写个 set time out。
然后把这个 callback 放进去，零秒后执行这个
那这个是不是微队列？ 那不是，不是微队列？ 但是用这个东西来模拟，模拟一个异步执行，这可不可以？ 当然是可以的。
其实也不会扣分，但是这一块你要加分那是不可能的。 它不会扣分，因为它知道这一块并不是 promise 的核心。 ，这是这个点说一下。 你可以简单的写，但是，作为教程的话，我肯定还是要尽量把它实现的完善一点。
那我这一块怎么去实现？ 我这里呢需要区分两个环境，一个是漏的环境，因为 Promise 这个东西，它是 ES6的官方标准，所以说它在各种环境里边都能支持。 漏的环境里边支持，浏览器环境里边也支持首先来搞定漏的环境，判断漏的环境。 漏的环境里边有一个对象叫做 process，浏览器里边没有的。
lo lo的环境里面有这个对象，并且，这个对象呢还有一个属性叫做 next take，有这么一个东西，这个东西呢就是 lo 的环境里边的微队列来马上试一下，比方说在这里呢去新开一个一点js，去比方现在就 lo 的环境？ process next 这一块，点 next take，这边传一个函数进来这里输出一个一，一、二、三，然后上边，再输出一个 c timeout，传一个函数，输出一个一，这里输出一个二，然后呢 c timeout 是零。 以后你学习那个，你就非常清楚了。 这里输出一个三，那么这个输出顺序，肯定是三先输出？
这个毫无疑问的。 那么一到底先输出还是二先输出？ 因为它是放到 V 队列里边这个东西，所以说它先输出再输出一来运行看一下。 三、二、一，所以在 no 的环境里边特别简单，我用它就可以实现一个微队列。
反正我不能用 promiseOK，那么在 no 的环境里边，我发现它有 process 这个对象，而且这个对象里边有个 next take。 OK，那我就可以怎么样？ 我就可以 process next take，我把这个函数就放到，是不是可以放到微队列里边了？ 你看这个 pro next take 它就是做做这个事儿的，它把这个函数放到微队列里边马上执行这是 no 的环境。
那么，浏览器环境如何来实现微对列？ ，浏览器环境，说一下。 有些个页面，浏览器环境里边有一个对象叫做 Mutation Observer。 ，这个对象我也很少用，它的 API 我经常都爱忘，所以说我经常都会查那个查那个 MDN。
叫做 Mutation Observer，它是一个构造函数。 又一个 Mutation Observer。 那么这个里边会传递一个函数进去，这个函数呢就是放到微队列里边执行的这里输出一个啊变化了。 ，那么这个 observation observer 是什么意思？
它表示的是一个观察器，它可以观察一些元素的变化，只要元素一变化，它就会执行这个函数。 但是执行的时候，它是先把这个函数放到微队列里边执行，它是处这么个作用。 凭什么开发没有什么用？ 这个，而且有些浏览器它都不支持。
那么这个东西，它就可以实现这个。 那如何来观察一个元素的变化？ 比方说，我这里去创建一个元素，当然也可以从页面上获取一个元素，都无所谓。 创建一个元素，然后，用这个 observer 去观察它，它有个方法叫 observe，观察这个元素。
你看第一个参数传元素，然后第二个参数，你要告诉他观察什么，因为元素里面有属性，有什么里边的节点？ 那我这里观察什么？ 观察它的 child list，啊设为 true，表示什么？ 表示观察。
该元素内部的变化，只要内部有东西变了，那么它就会观察器就会知道，它知道了之后，它就会运行这个函数。 但是运行的时候一定要注意，它是放到微队列里边执行的比方说，现在呢去做什么事，把这个 p 点 inner attribute 给它改了，随便改吧，改成一个一。 它一开始啥都没有？ 给它改一个东西，加一个东西，那么这个元素是不是里里边变了？
child list 是不是变了？ child list 变了过之后，它就会执行这个函数。 那么这个函数它是放到微队列里边执行的。 比方说这里输出一个一，然后，在上边再输出一个 set timeout，然后在这里输出，这里输出一个，这里输出一吧，这里输出二，然后，在这里就这样吧OK，在浏览器里面看一下。
浏览器，你看输出的结果是什么？ 二变化了一，什么意思？ 二是不是同步代码马上执行了？ 执行了过后，本来它先到红队列的，知道吧？
但是，后来它又到微队列了。 那么就是红队列里边和微队列里边是不是都有？ 这它在红队列，它在微队列，那么肯定是微队列先执行。 哪怕它先到红队列，它后到微队列，它为什么后到微队列？
一看执行这个的时候，是不是马上就到红队列了？ 它没有等待时间吗？
然后，执行完二，执行完是这 in the html 把这个设置了之后，这个是不是马上就到微队列了？
然后再输出二
输出二之后，先执行微队列，所以执行它，然后再执行它。 因此就看到了二变化了一就可以利用它来模拟微队列把这个地方删掉。 OK，就用这段代码给它 copy 过去，到这边来判断什么？ 判断浏览器首先支不支持啊 Mutation Observer 有没有这个东西？
如果说有的话，那我就用这种方式创建一个元素，然后呢去观察这个元素。 当观察到变化的时候，我执行什么？ 执行的就是 callback。 实际上就是拖排然后，我故意把元素改一下，然后是不是这个东西就到微队列了？
OK，那么这是漏的环境，这是浏览器环境。 那还有一种环境，我都不知道它是啥环境了。 反正，就是有可能是一些低版本的浏览器，某些性偶尔有可能是一些莫名其妙的环境。 那么这种情况，我就确实搞不定了，我就不知道该怎么去弄微队列了。
那我就直接用 set timeout ，这是一种非常完善的做法。 其实这种做法，就是参照了那个 Vue 的。 写法，那我讲到这儿，顺便说一下，这个做法呢其实并不是很完善，它里边还是有一些效率的问题。 你看，我每一次运行这个函数，它都要去新建一个 mutation observer？
是不是有点浪费效率？ 其实完全可以做一个单例，就是只有一个 observer，然后我让元素不断的变化。 当然，这样子的话会导致程序比较复杂，因为它还要去维护队列，有点麻烦。 所以，这里呢就不用去考虑那么深了，因为这里毕竟也不是啊 promise 的核心内容。
如果说你这一块儿啊觉得去太麻烦了，你就直接写个这个，里面没有问题。 但是把它封装一下，将来要改的话就改这一块就行了封装了这个函数之后，来试一下。 现在其实跟 my promise 已经暂时没有什么关系了。 先把它实现。
OK，这里呢找到这 run micro task 好，我给它传递一个函数进去。 这里输出一个二，上面一个 set timeout timeout，那么这里呢输出一个一。
然后，下边输出三，下面分析，如果它打印的是数据，打印的顺序是三二一，那就是正确的运行，是不是三二一？
那就正确的。 OK，那么本篇，就实现了这么一个函数。 第一个，把任函数的结构写出来了，有两个参数，然后呢返回一个新的Promise，这个结构出来了。
然后还实现了这么一个辅助函数，将来要用的
到了把它写好之后，将来就非常方便了。 我要产生微队列，调用这个函数。 把函数传进去？ 那么它就会把这个函数放到微队列里边，马上执行，马上把它放到微队列里边，将来执行。
OK，这是本篇的内容。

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

⬅️ 上一篇：[手写Promise-实现状态的变化](/2026/12/05/duiyi/1714-interview-m04-007/) ｜ 下一篇：[手写Promise-执行队列](/2026/12/05/duiyi/1716-interview-m04-009/) ➡️ ｜ 返回模块 ｜ 所属合集
