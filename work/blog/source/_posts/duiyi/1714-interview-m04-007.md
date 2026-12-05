---
disableNunjucks: true
title: "手写Promise-实现状态的变化"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "04 Promise"]
---

# 手写Promise-实现状态的变化
> **合集**：笔面试专题 ｜ **模块**：04 Promise ｜ **阅读**：约 16 分钟 ｜ **篇目**：1714 / 2037

**导语**：手写 Promise 第一课——**构造器与状态变化**：executor 立即执行、**_resolve/_reject 私有方法 + bind 修 this**、状态不可逆、try-catch 兜错。

## 本篇路线

- 构造器与 executor
- 私有方法与参数
- 改状态与数据
- 状态不可逆判断
- 执行报错兜底

## 正文

### 一、构造器与 executor

```javascript
class MyPromise {
  constructor(executor) {          // executor：任务执行器，同步立即执行
    this._state = PENDING;         // 初始状态
    this._value = undefined;       // 相关数据
    executor(this._resolve.bind(this), this._reject.bind(this));
  }
}
```

### 二、私有方法与参数

executor 需要 resolve/reject 两个函数——**不希望用户直接调用**，定义在原型上并**下划线开头**（模仿 Vue 等库的私有命名）：

```text
export default {
_resolve(data) { /* 标记当前任务完成 */ }
_reject(reason) { /* 标记当前任务失败 */ }
};
```

- 各带一个参数：**data = 任务完成的相关数据；reason = 任务失败的相关数据**（不传即 undefined）。

### 三、改状态与数据

本质：**resolve/reject 什么都不干，只改状态和数据**：

```text
export default {
_changeState(newState, value) {
  this._state = newState;
  this._value = value;
}
_resolve(data) { this._changeState(FULFILLED, data); }
_reject(reason) { this._changeState(REJECTED, reason); }
};
```

### 四、状态不可逆判断

Promise 状态**一旦确定不可再改**（resolve 后再 reject 应无效）：

```javascript
export default {
_changeState(newState, value) {
  if (this._state !== PENDING) return;   // 已改过 → 直接放弃
  this._state = newState;
  this._value = value;
}
};
```

一个判断搞定"只有第一次生效"。

### 五、执行报错兜底

executor 执行中**一旦抛错，状态自动变 rejected**——try-catch 包住：

```javascript
try {
  executor(this._resolve.bind(this), this._reject.bind(this));
} catch (err) {
  this._reject(err);     // 错误对象作为失败原因
}
```

实测：executor 里 throw "123" → 状态 rejected、值为 123。

### 六、两个代码优化点

1. **状态字符串 → 常量**：`const PENDING = "pending"` 等写在文件顶部——状态名历史上就改过一次（resolve→fulfilled），字符串散落难维护；
2. **重复代码抽函数**：resolve/reject 都改状态 → 抽出 _changeState 复用。

> 大厂考手写 Promise：一半考逻辑思维，一半考**代码组织能力**——把这两点做足，写出来会"吓到面试官"。

## 本篇要点

- constructor(executor)：**同步立即执行**，注入 resolve/reject
- 私有：**下划线开头 _resolve/_reject**；**bind(this) 修 this**（class 严格模式直接调 this 为 undefined）
- **_changeState(new, value)**：先判 `state !== PENDING` 再改——**状态不可逆**
- **try-catch 包 executor**：抛错 → reject(错误对象)
- 优化：**状态常量化 + 重复逻辑抽取**

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

那么现在开始来写这个 promise，写 promise 实际上写的是什么？ 其实写的就是一个构造器？ 通过一个 new，然后能能通过这个构造器 promise ，然后给它传一个参数，就能创建这么一个 promise？ 这是的创建方式。
那本篇，就先来写这个构造器。 完全可以使用 ES6给提供的 class 来写完成这个构造器的书写。
然后名字，就给它取名为 my promise因为它是一个构造器，所以说需要写一个 constructor
那么这个 constructor ，里边有没有参数？ 你会发现它是需要传递一个参数的？ 那么这个参数是啥？ 其实就是 promise 本身就是一个任务，那这个参数是什么？
参数是一个函数，这个函数，它表示的是任务的执行过程，它描述了这个任务一开始做什么，再做什么？ 那这里，给它取个名字叫做 executor， e s q 的什么意思？ 就执行器。
然后打打个注释，这是创建一个 promise
然后，这个地方是什么？
它是一个函数方型。
然后，它是表示任务执行器调用这个函数，它就会执行任务
然后通过之前学习的Promise，应该知道这个函数是不是同步执行的，立即执行？
这里这个函数立即执行，立即执行OK，那么这就是一个基本的结构就出来了。 那么这个函数要立即执行，那怎么来执行？ 是不是通过这种方式？ 调用它就是不就完事儿了？
一调用这个函数，那么这个函数要不要传参数？ 你看一下这个函数有没有参数，是不是有两个参数？ 这两个参数是什么？ 又是一个函数，一个 resolve，一个 reject？
是不是有两个参数？ 那么这里，需要给它传递两个参数，一个是 resolve，一个是 reject。 那么如何来传递？ 当然可以在这里呢去写两个函数，一个是 resolve，啊 resolve 函数，给它定义两个函数。
然后，一个是 reject，是通通过这种方式给它传递进去。 但是这样子做的话，会把这里代码写的很乱。 所以说我这边，就打算这里开新开两个，在原型上给它开两个函数。 因为这两个函数，我不希望用户调用。
我这里我这个函数会把它传进来？ 所以说我这里不希望用户调用。 因此，我这里从命名上，给它加上一个下划线，这也是无忧的，既然无忧，或者一些别的第三方库的一些做法，一些私有的东西，我把它写成一个下划线开头。 那么这里，我写一个 resolve 函数，然后还有一个就是 reject 函数。
reject ，这两个函数我打打上一个注释。 这个函数是做什么？ 因为代码最后可能比较多，其实也就两百多行吧，也不是很多。 其实也哦还不止两百多行，因为还有静态方法，还是要把注释打好。
这个函数是做什么？ 就是标记当前任务完成？ 一调这个函数，相当于是调这个，调这个函数相当于是调这个。 那么就标记当前任务完成，然后这里呢就是标记当前任务失败？
就做这么一个作用再来看一下，这两个函这两个函数有没有参数？ 那肯定有参数，为什么？ 因为我调这个函数的时候 resolve 的时候，我是不是要给它传，可以给它传参数？ ，调入这个者也可以不传，也可以传，不传的话相当于是传的是 undefined？
是不是可以传参数？ 因此这两个函数都是有参数的。 这两个参数，分别给它命名为 data？ 任务完成的时候是不是可以有一个啊那个参数注释？
它的类型是 ND data 表示的是什么意思？ 表示任务完成的相关数据。
然后这边，它也会有个参数叫 reason，就是任务失败的时候的相关数据
parent ND，那么这里呢就是 reason，任务失败的相关数据那么把这个结构写出来了。 那这两个函数各有参参数。 好了，有了这两个函数之后，我这边在调用这个任务描述函数的时候，调用它的时候，那我是不是把这两个函数给它就完事儿了？ 我这里不要用，但是我给你，你任何时候都可以调用。
一调用，那我这个调用这个任务就完成了，调这个任务就失败了。 所以说我这里，可以通过这个 this 啊 resolve 是把函数就传给它了，this reject 函数传给它了，就这个基本逻辑就出来了。 那么比方说，我这里函数里边写输出一个啊完成。 ，这里，我输出一个失败，然后，我还可以把打印出来？
data，这里的失败，我就是打印这个 reason，写错了那这个基本结构出来之后，来试一下，把它变成的 my resolve，my promise先调用这个 resolve ，看一下我调这个函数的时候，因为我这里传传递的是它？ 所以我调这个函数的时候，实际上调的是谁？ 实际上调的就是这个？
然后传递到一个一二三，那么这个一二三，实际上传传给谁了？
就传给这个 delta？ 来试一下。
然后就用那个 code runner ，然后你你直接调用，是不是？
就输出了这个，说明啥？ 说明这里调用的 resolve 确实是这个。 OK，就写到这儿了写到这儿有没有什么问题？ 其实还是有一些问题的，因为我这个函数里边，肯定你可以想象，这个函数里边，一个 promise 完成了，要做什么事情？
Promise是完成了，有人说，Promise是完成，是不是要调用then？ 那不一定，因为我这里可能个then任何都没有调用then？ 跟then没有直接的关系，有一些关系没有直接的关系。 Promise完成过后做什么？
回忆一下，之前讲Promise的时候，是不是两个阶段，三个状态？ 一开始状态是什么pending？ 完成之后的状态是什么？ 完成状态是什么fulfilled？
失败的状态是什么rejected？ 所以说无论是完成也好，还是失败也好，实际上是要改变状态的。 因此，完成实际上是做什么？ 改变状态和数据？
装成功之后，是不是有个数据把数据改了？
然后失败的时候改什么？
改变，也是改变状态和数据？ 这个数据就是失败的原因，是不是都要做这么一件事儿？ 因此，这里肯定要改变状态和数据。 那状态和数据在哪儿？
在哪里去改变？ 其实非常简单，我就给每一个Promise啊设置一些属性，设置两个属性，一个是状态。 用一个下划线 state，这个属性一开始是什么 pending？ 这叫状态。
还有一个属性，就是 value，这是一开始是 undefined，这是数据。 其实要改什么？ ，要改什么？ 其实不就是改这两个东西吗？
如果说你成功了，我改什么？ 是不是改这个 this，state，把它变为什么？ 变为 fulfilled？ 是不是变变这个？
然后，再把这个数据，value呢变成什么data？
那我失败的时候，是不是要做这么一件事？ 变变成reject。
然后，数据，失败的原因呢就是个reason，是不是要做这么一件事？
这个逻辑没问题吧那么没问题的话，再来运行一下。 那么这个时候，你会发现它报错了。 ，他说为什么报错了？ 他说这个无法读取state of undefined。
从undefined里面读属性state呢是读不到的。 为什么读不到？ 是因为这个this啊是undefined。 那为什么 this 是 undefined ？
说 this 的指向，因为调这个 resolve，调这个 resolve，实际上调什么？ 调了只有这个 resolve？ 那么这个 resolve 里边用到了 this，那 this 的指向谁？ 说 this 的指向取决于什么？
取决于如何调用它。 那我这里怎么调用？ 是不是直接调用的？ 直接调用它的 this 指向谁？
是按理说应该指向全局变量，但是由于我使用了 ES6 的 class，然后就导致，它是在严格模式下边。 严格模式下边，在这里的 this 呢指向的是 undefined。 你所以造成了这个这样的问题，那怎么办？ 我希望是什么？
希望这个 this 指向什么？ 指向当前的 promise 对象。 那我在传的时候可以这样子，加上个 band，是不是就可以搞定了？ band this。
那么这样子的，它得到它 band 方法会返回一个新的函数，这个新的函数，就是绑定了 this 的函数那么这边也是一样，band this。 这个这里的 this 是什么？ 这里的 this 就是当前的 promise，当前新创建的 promise？
然后，我把这个函数绑定了 this，那么之后调用这个函数，无论你怎么调用它，它 this 的都是指向啊新的 promise
那么现在再现在再看一下，是不是没报错了来试一下。 这里呢得到一个这个 promise，输出这个 promise右键运行，把这个运行干脆换到可以换到另外一个地方吗？ ，这个能换吗？ 等一下，我试一下。
将移到右侧，这样子舒服一些。 那现在？ 你看现在是不是完成了 resolve 一、二、三？ 那么就 fulfilled 值，就是一、二、三。
那如果说我用这个 reject ，那它状态就是 rejected？ 一、二、三OK，这一块就完成了。 那么写到这儿，其实可以进一步优化的程序。
## 首先第一个优化点就是这些状态，目前用的是字符串的处理方式
你看这里是字符串，这里是字符串。 那么这种到处，那么就会发现。 在代码里边可能这些字符串啊分布在很多地方，以后呢将来的判断、判断它的状态、各种状态的处理的，都可能会用到这种字符串，是不是会反复使用？ 那么这种字符串会反复出现的话，那么会造成一些很难维护的一个问题。
将来我如果说把状态的名字想变一下，其实 Promise 这个 ES6的 Promise 它状态名字都变过一次，一开始完成的状态名字叫做 resolve，后来变成了 fulfill，所以将来要改变状态名字是不是要到处改？ 所以说一般来说对这里的做法。 一个优秀的代码，可以把它变成一个常量，用常量来代替这个字符串。 那可以把常量写到上上边，就是记录，Promise 的三种状态，就一共有只有三种状态。
那么这里，常量的写法，一般来说，我说的常量不是这个 const ，指的是这个它真正的是常量，这真正的永远不会改变的这种东西。 ，就写盆地，那么就写盆地，用这种模式来写，这种模式也其实也很常见的。 ，还有一个就是 for。 field，把它变成 for field然后还有一个就是 rejected，写成 rejected那么这里，我就可以用这个常量来替代这个字符串了，这样子写出来优雅的多。
其实大厂在考验考虑这些东西的时候，一方面在考验你的逻辑思维能力，一方面呢也在考验你的代码处理能力。 你像把这种这些代码把它处理好了之后，写出来真的很吓人的。 说实话，要会被会把面试官吓到的。 如果说你真的能够把我这些 promise 手写的东西吃透，然后面试真的能我把它写出来的话，真的会很吓人的啊这是一个优化点。
然后这个优化点完了之后，你会发现这一块有重复代码
其实你会发现，改变状态，去无论是 resolve 也好，还是 reject 也好，他们都会在改变状态？ 所以说可以把改变状态这个行为呢抽离出去，形成一个单独的函数。 因此，我在这里呢写上一个 change status。 state，你告诉我一个新的状态，还有一个就是新的数据，OK，那我就帮你改变状态那么这里呢就是更改状态，更改任务状态那么状第一个参数状态，肯定是一个字符串？
状态是一个是一个字符串，这是新状态。 那么这里呢就是相关数据，成功了，这是any，任何数据都可以。 ，相关数据。 你成功之后，你这个数据，就是成功的数据。
你失败的话，就是失败的原因，反正就通过它来传递。 那么这里呢要做的事情其实很简单了，是不是就调用这个 this，change state state，把新的状态是什么？ 新的状态就是这个，因为你成功了吧，所以新的状态是什么？ fulfilled。
用常量，然后，那个值，值是什么？ 值的就是 data data data，是不是一句话就写完了？ 那么，同样到这边，也是一句话就写完。 那么这里的就变变成 reason 失败了，rejected？
是不是写完了那么这个改变状态的话，做什么事情？ 就把刚才的代码写一遍。 ，当前的状态是不是把它变了，变成 new state？
然后，把当前的什么 value 也变了，变成什么？
变成那个 value，是不是就完事儿了来试一下，你会看到效果，仍然是一样的。 你看，变成拒绝了，然后调用 resolve就变成完成了？ OK，好，这一块就完成了完成之后，再再来研究。 这里有有没有问题？
肯定是有问题的，因为说过，Promise的状态更改啊是不能，就是一旦确定下来是不能改的，这个状态是不能改的。 比方说现在如果说这样子的话，你会发现它状态改了两次，第一次呢变成 resolve，后来又变成了 rejecting？ 数据也变了。 那么状态是不能更改的，所以说在改变状态的时候，是不是要做过一个判断？
做什么判断？ 判断一下，如果说你当前的状态已经不等于 pending 的，说明什么？ 说明目前状态已经更改，状态已经被改了。 那么这一你后边你这一次调用这个 change status，说明说已经一一定不是第一次调用了？
之前已经把状态改过了。 那么这个时候我就是不是什么都不干，啥也不干？ 就写这么一个判断，是不是就完事儿了？ 那这个判断出来了过后，再来看，是不是只有第一个成功了，改变状态，那后续的是不是都失败了？
那后续如果说我这里改成其他的，哪怕是同一个状态的不同数据也会失败？ 为什么？ 是不是跟那个 promise 是一样的？ ，为什么？
就因为经经过这么一个判断，所以一个判断就可以搞定这件事儿这里是不是完继续，还有什么问题？ 就是如果说，在 promise 执行过程中，如果说报错了，一二三。 那我这里有没有处理？ 肯定是没有处理。
但是知道，Promise的执行期间，在这些执行期间，一旦报错，是不是状态就自动变成了什么失败？ 那怎么在处理这个事儿？ 其实非常简单，我就直接把这个函数在执行过程中看它有没有错误，只要有错误，我就直接帮帮你调用这个reject。 那怎么来处理？
是不是在这里，在执行这个函数的过程中，你在执行这个函数，我用一个try把它包起来，只要你执行过程中，不管你是发现了什么错误，只要你报了错误。 那我这里干嘛？ 我这里就直接调用这个 reject ，帮帮你调用，调用什么？ 错误的原因是什么？
不就是错误对象吗保存。 你现在看一下，运行，你看是不是被拒绝了？
然后，数据是什么？
数据是一二三，因为我抛出的是一二三。 当然，你抛出的是别的话，那就它就是别的。 运行？ 状态被拒绝。
然后，错为呃，拒绝的原因，就这个原因，一个 a 一个 error 对象
就通过这么一个代码就可以处理。 OK，那么咱本篇呢就写写到这儿吧。 本篇实现了什么？ 实现了Promise给它记录状态和记录相关数据，然后呢也实现了对那个构造器，对这个执行器的调用。
而且调用过程中可以监控它有没有错误，有错误的话我直接把它变成拒绝态。
然后会发现，无论是Resolve也好，还是Reject也好，它们的本质工作其实没有做啥事儿，只是改变状态而已，只是把状态给它更改了更改状态的时候，做了个判断，判断一下这个状态是不是已经被更改过了
更改过了，我就不再去重复更改； 没有更改过，我就把状态更改了就行了。 OK，那么这一块是不是完成了先参照做，把它写到这么一块，体会一下这个代码到底是什么含义。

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

## 相关资料

- 笔记.md
- 笔记.md
- 说明.md

---

⬅️ 上一篇：[手写Promise-介绍](/2026/12/05/duiyi/1713-interview-m04-006/) ｜ 下一篇：[手写Promise-创建then函数](/2026/12/05/duiyi/1715-interview-m04-008/) ➡️ ｜ 返回模块 ｜ 所属合集
