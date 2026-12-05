---
disableNunjucks: true
title: "Promise相关面试题"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "04 Promise"]
---

# Promise相关面试题
> **合集**：笔面试专题 ｜ **模块**：04 Promise ｜ **阅读**：约 50 分钟 ｜ **篇目**：1712 / 2037


# 笔面试题·Promise（5）：Promise 相关面试题精选

Promise 是 ES6 里面试题最密集的地方，玩的花样很多。不可能把每道题都讲——**抓住核心原理，就可以解开所有的面试题**。

## 一、考点回顾

1. **基本概念**：填空/选择/问答——Promise 的阶段、状态变化。代码题可能考**状态转换**：new Promise 里先 resolve(1) 再 resolve(2) 再 reject()——**状态一旦确定不可能变化，数据也不会变**；
2. **链式调用规则**：单独一节课专门讲过，记住那几条这种题就 OK；
3. **静态方法**：all/race/any/allSettled 这几个会考；
4. **async/await**：语法糖，本质上考的还是 Promise；
5. **与事件循环结合**：考题量非常大。

## 二、进队列总结（做题前提）

| 回调 | 进的队列 |
| --- | --- |
| setTimeout / setInterval | **宏队列**（普通用户） |
| Promise.then / catch 的回调 | **微队列**（VIP） |
| requestAnimationFrame、事件处理函数 | **宏队列** |

**做题方法：拿出草稿纸**——画执行栈、宏队列、微队列，把函数一个个往里摆，再在旁边记输出结果。千万别在脑袋里瞎想，会的题做错太划不来。

## 三、九道题精讲

**题 1**：`new Promise((resolve) => { console.log(1); resolve(); console.log(2); }).then(() => console.log(3)); console.log(4)` → **1 2 4 3**。执行器回调同步执行；resolve 后代码照样执行完（只是状态再变无效）；then 回调进微队列等执行栈清空。

**题 2**：

```js
const promise = new Promise((resolve) => {
  console.log(1);
  setTimeout(() => { console.log(2); resolve(10000); console.log(3); }, 0);
});
promise.then(() => console.log(4));
console.log(5);
// 1 5 2 3 4
```

0 秒后 → 回调进**宏队列**；then 时 pending——**回调现在不进微队列**（等 promise 完成那一刻才进）；宏队列执行：输出 2 → 改状态（此刻 then 回调进微队列）→ **栈里还有输出 3 不能打断**（VIP 也不能让前面的客户办到一半走人）→ 3 → 栈清空 → 微队列 4。**变体**（resolve 直接写、setTimeout 包外面）→ 2 4 3 1。

**题 3**：

```js
const pro1 = new Promise((resolve, reject) => setTimeout(resolve, 1000));
const pro2 = pro1.catch(() => console.log("fn2"));
console.log(pro1, pro2);           // pending pending（链式规则：前面挂起后面必挂起）
setTimeout(() => console.log(pro1, pro2), 2000);
// 一秒后 resolve → fulfilled undefined；pro2 没处理成功 → 与之一致
// 2 秒后输出：fulfilled undefined, fulfilled undefined
// 若改成 setTimeout(reject, 1000)：rejected undefined → catch 执行无错 → pro2 fulfilled 2
```

**题 4（async/await 语法糖）**：

```js
async function m() { const n = await 1; console.log(n); }
console.log(0); m(); console.log(2);
// 0 2 1
```

await 1 ≈ await Promise.resolve(1)；**await 后面的代码全在 then 回调（微队列）里**；**m() 不会卡住**——async 函数瞬间返回 Promise 结束，不可能等十年。n 是完成后给 n 赋值的代码，本质在微队列。

**题 5（递归式变体）**：

```js
async function m() { console.log(0); const p = m(); console.log(await p); }
(async function () { console.log(await m()); console.log(2); })();
console.log(3);
// 0 3 1 2
```

m 递归调用返回 pending 的 promise；外层 await m() 的**后续代码进不了微队列**（m 还没完成）→ 3 先输出；微队列先跑里层：输出 1 → 里层函数代码跑完 → 它的 promise 完成 → 外层 await 解除 → 输出 2。**JS 永远不能卡住**（执行线程和渲染线程互斥）。

**题 6（有无 await 的嵌套区别）**：

```js
async function m1() { return 1; }
async function m2() { const n = await m1(); console.log(n); }
async function m3() { const n = m2(); console.log(n); return 3; }   // 没有 await！
m3().then((n) => console.log(n));
console.log(4);
m3().then((n) => console.log(n));
// Promise(pending)、4、1、3、1
```

m3 没 await → n 是 m2 返回的 promise 对象（输出 pending 的 Promise）→ m3 瞬间完成（3）→ 微队列输出 1 → 3；m2 有 await → 它要等 m1（已完成）→ 输出 1 进微队列 → m2 完成（数据 2），但 m3 没等它。每次调用新开内存，再来一遍。**不需要背，抓住分析方法就行。**

**题 7**：**then 传非函数** → 相当于传 null，返回的 promise 与前面状态数据一致（那行等于删了）。`resolve` 后 then 里传的 promise 对象也是无效参数；**console.log 是函数**（接收一个参数输出）→ `then(console.log)` 有效，输出 1。

**题 8（经典题）**：

```js
let a;
const b = new Promise((resolve) => {
  console.log("promise1");
  setTimeout(() => resolve(), 1000);
}).then(() => console.log("promise2"))
  .then(() => console.log("promise3"))
  .then(() => console.log("promise4"));
a = (async () => {
  console.log(a);          // undefined —— 赋值表达式先算右边再赋值
  console.log(await b);    // b = 链上最后一个 promise
  console.log("after");
})();
console.log("end");
// promise1、undefined、end、promise2、promise3、promise4、Promise(pending)、after
```

细节：**then 方法是瞬间调用完的**（返回新 promise 状态 pending）；赋值表达式**先算右边再赋值**，所以函数里输出 a 是 undefined；await b 等一秒后连锁完成 → 输出 a（仍是 pending）→ after → **await a = 自己等自己**（"没口罩不能出小区，不出小区怎么买口罩？"）→ 后面如果有代码永远不执行。**挂起不代表程序卡住**。

**题 9（经典大题）**：

```js
console.log("script start");
async function async1() {
  console.log("async1 start");
  await async2();
  console.log("async1 end");
}
async function async2() { console.log("async2"); }
setTimeout(() => console.log("setTimeout"), 0);
async1();
new Promise((resolve) => { console.log("promise1"); resolve(); }).then(() => console.log("promise2"));
console.log("script end");
// script start → async1 start → async2 → promise1 → script end
// → async1 end（微） → promise2（微） → setTimeout（宏）
```

## 四、总结

不用背——背不出来。**只需记住：JS 代码永远不会卡住**，不会傻等一个东西完成才继续运行；它有事就去做，完成跟我说一声我再跑回来。await 是语法糖，给人感觉卡住，实际后续代码都在 then 里。现在能理解五六成就不错，面试前回过头看感触会不一样；现在不讲，后面学其他知识会有隐患。


## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

把知识之后，本篇呢单独来聊一聊关于这个 Promise 的面相关面试题。 ，Promise 这个面试题，也是 ES6里边面试题非常密集的地方，它玩的花样呢也可能比较多。 我不可能说把每一道你可将来可能会遇到的每一道面试拿出来讲，那个太多了，没有必要。 只要抓住它的核心，抓住它的核心原理，就可以解开所有的面试题。
像这里的列出来一些面试题的基本考点，一个就是概念，这都是讲过的，回顾一下。 一个就是 promise 的概念，概念的话，它主要可能会出现一些填空题、选择题，或者是问答题，它肯定会问你啊 promise 的一些核心的一些步骤、哪哪些阶段，或者是状态的变化？ 就问这些东西，就基本概念。 ，如果说出现代码题的话，它可能会问你。
给你一段代码，让你说出它的输出结果。 那么这个代码里边可能针对这个基本概念的考察的话，他会可能会问你，像某一些状态之间能不能进行转换？ 就是之前其实做过一种类似的题。 你看面试题的第这道题就是，不，哪道题？
之前我这里好像没有列出来。 就之前在做那个做过一个题，就是。 它在 promise new 一个 promise 的时候，写到代码里边吧。 那么在 new 一个 promise 的时候，这里边它可能会出现这种形式，reject，它可能先 resolve 一个一，然后呢再 resolve 一个二，再 reject 一个东西，它可能会用这种题来考察你，就是针对这个 promise 的状态。
它会不会因为改变的数据？ 数据会不会导致变化？ 改变了一个状态，状态会不会变变化？ 可能会针对这个东西来进行考察。
之前，那么你牢记，promise的状态一旦确定了之后是不可能会变化的，它的数据也好，状态也好，它不可能会变化。 那么就这种题就没有任何问题了，还是比较简单的。 这种题，然后，第二个考点呢是关于它的链式调用规则这一块，可能就比较复杂一点，就是。 单独的有一节课？
专门来讲讲它的练练习调整规则。 那么记住这么几个条，这几条，你把这几条搞清楚了过后，那么这种题呢就OK了。
然后这里就不再赘述了，因为我之前专门拿一节课来时间来讲这个东西
然后，还有就是针对它的一些静态方法，这个也算是比较简单的，就最复杂也可能就是在这一块了
针对它的静态方法，就这么一些？ 你看一下就完事儿了。 ，它可能会针对什么 or ，any 啊这些东西来进行考察。 ，然后就是针对 I think 和 a谓者这两个玩意儿是一个语是语法糖，它其实本质上考的还是 promise 。
这个地方一会儿看一下题吧，看一下题，就可以明白了。
然后最后一个考点呢是针对把 promise 跟事件循环结合起来考，这种题是呃考题的量是非常大的
就之前学过事件循环，还记得吗？ 就这里执行上下文。 的异步的函数，会放到这个红就是微队列或者是红队列？ 那么针对这一块，有一个知识说一下。
目前学的所有的关于 JS 的知识，有这么几种情况，函数会进入事件队列。
## 总结一下，一个是 set time out 和一个是 set interval，就计时器
计时器甭甭管是哪一个，它的回调，时间到达之后，它的回调它一定是进入事件队列的。 进入哪一个队列？ 进入这个红队列，就是普通用户，这是VIP吧？ 普通用户，然后，Promise的then函数它也有一个回调？
这个then函数是不是有一个回调？ then函数里边的回调，它是进入的是它是微任务，它进入了哪儿？ 进入的是这个微队列，知道吧？ 这个记住。
然后剩下的就是之前还学过这个requestAnimationFrame以及
就它的回调，是进入那个红队列，以及的事件处理函数，比方说点击事件、鼠标移入事件啊等等，事件发生的时候，那个函数它也是先会进入红队列。 其实目前学的东西，就是这个 promise 认函数它的回调进入的是微队列。 当然了，开启函数也是一样，开启函数本身就是认的翻版。 说这个之前补充一下接下来再做一些面试题，来不断的去巩固前面学的知识。
一共出了这么九道。 面试题，这九道面试题的话是非常有代表性的。 下面分析一看，第一个题基本上都是问你，给你一段代码，让你说出它的输出结果。 来分析一下。
当然，你可以先不听我讲，你自己根据之前学的知识，包括本篇补充的这个事件队列的知识，自己想一想它会输出啥，然后运行一下，看它的输出结果跟你想的一样吗来下面分析第一道题。 第一道题，这里，他问你输出什么？ 这个就打开，打开一个记事本。 你之后做题的时候，千万不要在脑袋里边瞎想，特别容易错。
像这种题，你本身就有这样的知识，有这样的能力。 听我讲了这么多节课之后，本来是能做出来的。 结果，你自己想，可能一一不留神就做错了。 应该拿出一个记事本，或者是拿出一个草稿纸、笔和纸都可以，画一画。
那个事件队列、红队列、微队列，那平时可以用这种方式来记录一下。 比方说一开始是全局上下文？ 或者是用一个执行栈，然后呢一个红队列，一个微队列，用这种方式看一下这里边有什么东西，然后再打开一个记事本，然后这里写上输出结果。 来，把一开始一开始的时候，是一个全局上下文，也就是这里在执行全局代码？
开始执行，开始执行的时候创建了一个 promise，然后呢给它传了一个回调。
## 注意，这个回调它是不进入事件队列的，它是直接执行的
所以直接执行这里是不是输出了一？ 输出结果是不是一接下来这里还一个记录一下这个 promise 的状态。 一开始是盆底，这个 promise 新建这个 promise 是盆底？ 状态永永远是盆底，一开始。
然后，输出了一个一，接下来 resolve 是不是把它的状态变成了什么？
变成了 fulfilled 数据是什么？ 数据是 independent？ 就这样子，用这样的方式来记录一下。 但然后继接着输出二。
有些说，那这个状态变了，是不是要运行这个？ 现在代码都还没有执行到这儿来，不着急。 这里这个这句话，只是改变它的状态，还没法执行这个回调啊resolve 把变状态变了过后，再输出二，没问题吧？ ，它为什么在这里给你加个输出？
其实就是考察你。 可能有些有误解，是不是状态一旦确定之后，后边代码就不执行了？ 不是的，还是要执行完的，只是后边更改状态的代码无效了，只是如此。 那其实代码要执行完的啊那么我先接下来，把这个 promise 就复制给了变量 promise接着我继续代码继续往后走，然后，这里给它注册了一个回调函数，说你的状态一旦完成之后，请你运行这个回调函数。
完成了吗？ 是不是完成了？ 现在状现在状态是就是完成的，成功的？ 成功的时候，请你执行这个回调函数。
那么，先按你说的话，现在应该执行这个回调。 但是，你要记住，这个认函数的回调是要进入微队列的。 所以说，这里，虽然说时机已经成熟了，但是它的做法呢是把这个函数把它叫做 f n 一，把这个函数加到哪儿？ 是实际上是加到微队列的。
就把它叫叫做 f n 一，这个函数。 实际上放到这儿的，等待执行，因为目前的全局上下文还没有执行结束？ 事件那个执行站还没有清空，所以说，执行站还要继续执行。 ，执行站里边目前是执行的全局上下文，就这里结束就。
反过来吧，心里边知道就行了。 主要是把个队列和 promise 状态要记住一下那么接下来在微队列里边是不是有一个函数？ 就把它叫做 f n ，就这个函数，或者说自己可以标记一下 f n 三这个函数是要输出三的。 要，以后你我再跟你讲。
你以后在做笔试的时候，一定要用这种方式，不容易出错。 虽然这个这个题简单，但是你要养成这个习惯，不然的话，你这个本身会的题都做错了，那就很划不来。 你不会的题错了，你做不出来，那是无所谓，猜，猜错了无所谓，本来就不会。 那你会的题都要做错，那就太划不来了这里。
这个函数进入了微队列，等待执行。
然后继续执行全局上下文，是不是输出了四然后全局上下文执行结束了，没有什么东西可以执行了
这个时候，从微队列里边拿出这个函数来执行，是不是输出了三？ 就一二四三，要这意思吧再运行，是不是一二四三这是第一道题啊第二道题，代码copy过来。 扔过来，来一样的做法，你来自己试一下，自己试一下。 这道题就纯粹锻炼，就是其实跟刚才题没有什么本质的区别。
你试一下用刚才那种分析方式来做一下，好了没？ ，我不知道你做的答案是不是正确的。 相信如果说你听懂了我之前的解释的话，应该能够做出来又来吧。 这里创建了一个 promise，那么这里呢有一个 promise ，它的状态是什么？
Pending，写好。
接下来运行这个任务，开始进任务开始进行输出一
接下来 set timeout 这里有个函数，那么我没有传第二个参数，就说没有传这个等待时间，没有传等待时间就相当于是传了个零，说明这个函数马上要被执行？
这个事件循环的知识不需要重新再演示了吧？ 调用这个 set timeout 函数，set timeout 函数。 ，通知计时线程，你给我计时，计时结束过后，运行一个函数 fn，计时马上就结束了，是放到微队列红队列？ 进入这儿了，所以说，这一步执行完了之后，实际上的红队列里边有一个函数就是 fn，你心里边清楚就是这个函数就行了，它进入了红队列，等待被执行。
现在执行了没？ 没有执行，然后把这个 promise 复制给谁？ 复制给这个变量。 复制给他？
所以它的状态是 pending。 因此，如果说你在这里去输出这个 promise，之前的是不是可以解释了？ 为什么在这里输出 promise 得到的状态？ 是什么？
得到的状态是 pending，就这个原因。 ，你看得到状态是不是 pending？ 继续，继续来分析现在这些东西嘛还不执行？ 一个函数在红队列里边等待执行接下来告诉这个 promise，如果说你运行你成功之后，请运行这个回调。
那么这里现在有个问题了，这个回调函数现在进不进微队列？ 进不进？ 不进的？ 为什么不进？
它要等它完成之后才能进微队列。 现在是完成吗？ 现在是挂起的状态？ 所以说这个函数。
是不会进入微队列的！ 你是要等这个函数什么时候进微队列？ 我都我一切不清楚，它什么时候完成，什么时候进微队列？ 所以这个函数，现在还不着急。
我只是告诉 Promise 以后，将来有一天，比方说你一年之后完成了，那你一年之后这个函数进微队列是这么个意思啊然后就输出五，所以说这里可能看到的输出，最开始就是一和五接下来时间，接下来干嘛？ 全局上下文执行结束了，没事情做了？ 就把红队列的东西是不是拿出来执行？ 执行它是不是执行这个函数？
执行这个函数的过程中，红队列拿出来执行了。 执行这个函数的过程中，输出了什么？ 输出了二。
然后，把这个 promise 状态改为了 fulfilled，数据上一万，然后再输出三应该是应该是这样的过程，不好意思，先输出二，然后，更改状态，改状态的时候
之前是不是说好的？ 你一旦完成之后执行这个函数？ 所以说这里状态一变，这个时候他会把这个函数加入到微队列。 这个函数把它姑且把它命名为 f n 四，输出四。
但是，目前现执不执行微队列？ 不执行。 为什么？ 因为现在执行站还有东西没有执行完！
你不能说把这个函数执行到一半跑去执行微队列了。 虽然说你是 VIP，但是前面那个客户。 你如果你可以VIP可以插队，但是前面那个客户你不能说办业务办了一半，然后你把你让他走，然后把后边的客户然后再过来，那不能这样子？ 这样子太霸道了。
所以这个函数要执行完，执行站执行站必须要清空之后再看围队列，再看这个队列，然后先找围队列，再找红队列。 但是别人正在执行，你不能打断，然后再输出三？
然后这个函数是不是执行完了执行完了，执行栈清空了，没有什么东西可以执行了
这个时候，把微队列里边东西 f n 四拿出来执行，于是输出四幺五二三四运行幺五二三四。 ，这些题，这其实无论它怎么考你，它可以用各种各样的变形变种都无所谓。 比方说，这里，还可以把这个题呢又又变成这样的形式 resolve ，然后，在上边去设置一个 set timeout。 ，这里输出一个一、二、三、四，好，那看这个题吧。
那道理是一样的，你自己先做一下此处讲一讲。
首先，第一步零秒后运行这个函数，所以说一开始呢有个红队列，红队列里边是一个函数f n，就这个函数，你把f n一，输出一
到红队里，然后接着执行。 ，执行的时候，就得到一个 promise，这个 promise 状态呢一开始是 pending，然后呢输出一个二？
然后把这个 promise 状态改成 fulfilled，数据是 undefine，把这个 promise 复制给他，那么它的状态就是这个东西
接下来告诉 promise，如果说你完成了运行这个回调函数，完成了吗？
是不是完成了？ 所以说微队列里边就会加入一个回调函数。 fn三输出三的回调函数，然后再输出四。
接下来执行栈清空了，没有什么东西可以执行了
然后就看什么？
看事件队列，VIP先来，fn三是不是先运行它，输出三？ 微队列清空，然后呢再看红队列，fn一是不是运行它，输出一？ 那么就是二四三幺？ 用这种方式去解题啊下一道题，第三题。
这道题好像是做过的，来吧，再来一次。
首先，你先先做，每道题都是你先做，自己先做，来做了听我讲首先呢是拿到这个 promise 状态是什么？
肯定想都没有想，先写出来。
然后，setTimeout 一秒钟过后
一秒钟过后运行这个函数，所以说，这里呢可以简单记录一下。 一秒后，运行某一个函数，就是有个计时线程在那里计时。 一秒后运行谁？ 运行这个 f n ，把这个函数叫做 f n现现在一秒到了，还早，还早，继续往后执行。
然后告 promise 一 catch，是不是 promise 一如果失败的时候运行这个回调？
现在失败了吗？ 没有吧？ 现在是喷定还是挂起阶段？ 我都不知道他要不要失败？
任务都还没有，都还没有结果，所以，我也不知道他要不要失败。 反正跟他说一声。 失败之后，失败后运行了这个是 fn 二，那么得到一个新的 promise。 刚才呢是 promise 一，好，那么这个 promise 一调用开启方法是返回一个新的 promise。
那么 promise 二的状态是什么这个地方考察的是啥？ 考察的是这一块的知识，链式调用。 链式调用规则你自己去看一下。 之前也是反复的讲过的，只它的状态取决于前边这个任务的状态。
前面是挂起，无论是什么情况，前面是挂起，它一定挂起，百分之百挂起，所以它的状态一定是挂起？ 所以它的状态，目它也没有结果接下来输出 promise 一和 promise 二。 那么 promise 一的状态是不是盆地？ promise 二的状态是不是盆地？
然后这个两秒后又来，两秒后运行什么？
运行这个回调，能把它叫做 fn 三吗接下来现在事情是不是做完了？ 没有什么代码可以执行了。
接下来等等什么？
就等时间。 一秒后这个东西到了，一秒后的到了，是不是运行这个函数？ 这个函数要干？ 是把 Promise 一的状态改为 fulfilled，数据是 on demand那么 Promise 一的状态，那么一秒后就做完成这个事儿，他就做了这么一件事儿那么 Promise 一的状态变成 fulfilled 之后，有这么连续几两件事儿就可以确定了。
第一件事儿，Promise 一有没有成？ 它是成功了？ 有没有成功的回调？ 没有，它只有失败的回调，所以成功的回调没法执行啥。
第二，后边这个任务的状态要发生相应的变化，怎么变化？ 看那个一二三，看这儿一二三三条规则，什么情况？ 前边这个任务完成了，但是，后边它没有针对完成做相应的处理，没有相应的后续处理。 这就导致了后边那个任务的状态和数据跟前面那个任务保持一致，所以 Promise 二的状态变成这样子了，就变成这样子了。
这个函数执行吗？ 它不执行，因为它是失败的回调，并不是成功的回调，明白意思吧？ 所以这个函数是不执行的。
然后，两秒后再输出，输出两个 Promise 得到的结果就是就这样的结果
这道题就这样子出来了。 运行两秒后，你看数据出来了，两个都完成，数据都是 on demand再来看，如果说我这里写的是 reject ？ 又来分析一下，又来呗那么刚才的唯一的变化就是什么？ 变化就是在这儿，一开始都一开始都是没有问题的，都是平顶。
这个你自己去分析。 就在这儿，我这个一秒后把这个 reject 的时候，它的状态不是 fulfilled 了，它的状态是什么？ reject 的。 原因是什么？
原因没有给，没有给的话就是 undefined，会变这样子。
然后 promise 二的状态是什么？
它被拒绝了，有没有后续处理？ 你看是不是有后续处理？ F 二要做什么？ 进入微队列？
F 二是不是要进入微队列执行？ 那么 Promise 二的状态就取决于这个函数的执行结果，所以说这个时候要去执行这个函数。 而这个函数执行的过程中有没有错误？ 没有错误，没有错误，那么 Promise 二反得到的状态就是 fulfilled，数据是什么？
数据是二，返回的结果就是它的数据因此，两秒后把这两个 Promise 输出得到的结果就是这样子看一下。 ，你看是不是这样子这是这种题，在面试刁人这一块，会有点绕，但是你按照我这个分析的话，是没有任何问题的接下来下一道题，三四，好，这道题，看一下吧。 这道题输出啥？ 其实这道题，本质上，也就是考的是 promise，只是，他给你用了语法糖，就是 a think 和 a wait？
来干扰你，其实本质上就是 promise。 来吧，这里是函数声明？ 声明函数它不会导致任何结果。 关键是关注的是函数调用。
这里调用了 m 函数，是不是调用了 m 函数？ m 函数里边。 等待了一个一，等待一是什么？ 是不是等待了 promise resolve 一，相当于是这样子写的？
我之前说过的，这里如果说直接写个数据的话，就相当于是用这种方式来写。 等待一个一，是不是等待了一个 promise 完成？ 那么后边注意看，我鼠标框住这一部分，这一部分这一部分的代码实际上是在一个事件队列里边，你怎么理解？ 呵呵，你把这个函数想象成这种格式，你就明白了。
因为async它只是个语法糖。 ，等待一，应该是这样子写的。 return的是promise resolve一，等待一返回的是，然后，then。 所以说，看到没？
它实际上是这么写的：把这个给 n 负值放到这儿参数里边，然后呢再输出 n 放到这儿，明白意思吧？ 它本质上是这个样子。 所以说，再回来看这个函数。 ，在这边再该加一个吧，加一个输出，输出零来吧，运行这个函数，运行这个函数是不是马上就会输出零？
这个没问题吧？ 这个函数马上得到运行，输出零接下来等待一。 那么后边是不是全在任里边？ 那么相当于是个给n赋值，给n赋值的这个代码和给这个输出n，是不是这都在任里边？
它等待完成之后，我才给它赋值。 n是什么？ n是那个完成之后的数据。 这个完成的数据是不是就是一？
一就是一的本质就是这个，在这里而为什么后边写一，就相当于是写的这个，之前说过的。 那么，相当于是这个 promise 完成之后，我才去运行这个代码。 所以，给 n 赋值的代码和给输出 n，实际上它本质是在那个微队列里边。 这个输出 n 相当于就是输出一，是在微队列里边这个代码，明白意思吧？
你要这么去看，因为它用语法糖在干扰你。 比方说，那这里 promise 等待一年，那我难道我就在这里卡住，等等它一年吗？ 那不可能！ 说过，JS 是一个异步的语言，它不可能有阻塞的，它不会真正的去等待我去干别的事儿去了。
什么时候完，我就再接接着把后边的代码执行了。 因此，我调用 m 函数，它输出了零之后，它不会让这里不会让 m 函数卡住，所以这里一定要清楚，它不会让 m 函数卡住，m 函数就直接结束了，在这里就结束了。 你说就像这里一样，调用 m 函数返回一个 promise，结束了。 它不是说我一定要等到这个喊回调执行过后我才结束。
那你这样想吧，我这个任务异步任务，我这个任务不是立即完成的，我是要等十年才完成。 ，那你说你这个函数在卡十年，一直后边代码就不运行了，一直在等等它卡十年，那可能吗？ 不可能！ 所以说这个函数马上就瞬间就结束了，一运行返回个Promise结束了。
这些代码等它等Promise完成之后，它自然会去运行。 所以这里是把它换成这种格式，实际上是一样的。 我输出了零，好，遇到这个代码，这个函数结束了，接下来输出二。 你要这样子去看啊输出二完了之后，再再看微队列，微队列是不是在运行这段代码？
给n赋值，再输出n，是不是输出一？ 所以这道代码，这道题的答案是零二幺。 好好去理一下。 这道题，下面第五题也是考察类似的类似的东西，稍微做了一下变变化，也就是刚才那个题做了一下稍微做做了一下变化。
那么我这里还是从零开始输出吧。 来看一下这个题。 ，本质上是一样的。 来吧，这里是一个函数声明，不用管它。
这里是一个立即执行函数，那么执行的是谁？ 执行的是这个函数？ 执行这个函数，来，我执行这个函数。 调用 m 函数，调用 m 函数是不是在调用这个？
那么先执行 m 函数，m 函数，好，执行 m 函数是不是先输出零？
然后等待一，等待一，我这里是不是会卡住？
不会卡住，这个函数立即就执行结束了。 所以说这后边给n赋值，输出n在哪儿？ 在微队里给n赋值，输出n那就相当于是输出一吗？ 所以说输出一是在哪儿？
是在微队里边等着那么就回过头来，这个m函数是不是返回了一个promise？ m函数是不是返回了一个 promise？ 那么，请问，我现在问一个问题，这个 promise 的状态是啥？ 那也就是说，我现在把这个代码全部去掉，全部去掉，我输出一下 m 函数调用 m 函数的返回结果，这个一定是输出 promise？
这毫无疑问，因为它是 async 标记了的。 那么这个函数的状态是啥？ 这个时候输出的状态，先把这个东西看懂，状态是啥？ 状态是 pending 挂起。
为什么是 pending ？ 因为这个函数还还没完。 虽然说知道它已经运行完了，但是，它是这个 promise 它返回了一个 promise。 这个 promise 是什么时候结束？
它要把这里边代码运行完了过后才结束，才完成？ 因为这个代码运行完了之后，才才能确定返回值。 我这里相当于是返回了 undefined。 这函数没有运行完，这个代码都还没有运行完，所以说这个 promise 呢还没有结束。
因此，如果说这个时候这个时时间点去输出得到的就是偏低，明儿意思？ ，因为这个函数还没运行完。 如果说把这段段代码运行完了之后，就输出一从队列里边取出完了过后，那么这个函数的返回的Promise状态就可以确定了。 所以说，再回到刚才的问题，有点绕。
先输出零，然后，m函数就运行完了。 等待一还不会真正的在等待，那么后边代码是放到微队里边的，输出一？ 放到微队里边，输出一。 那么这个函数返回的Promise刚才看到过的，是不是目前是挂起的？
因此这里要等待它完成。 换句话说，什么时候这个Promise完成？ 它必须要把这个一输出了之后才会完成。 所以说。
现在能输出二吗？ 输出不了？ 是不能输出二？ 没有办法输出二。
而我要等，现在等他完，他现在完成吗？ 没有完成。 ，那我这边是不是也是要卡住？ 我说这个，那这个函数是不是也会导致卡住？
不会，因为这个函数而这个函数也是一样的。 你始终记住，JS代码是永远不可能卡住的。 就是我，因为知道浏览器的执行线程、执行JS的线程跟那个渲染页面的线程是互斥的。 你执行JS的时候，如果卡住了，那就导致了页页面上啥都不能动了，连滚动条都不能滚动了。
所以JS语言是一定不能卡住的，它都是用异步的处理。 这个就是关键是容容易绕晕的，就是因为这个是地方是语法糖，你看不到那个原始的Promise格式。 但是你始终记住，而wait一旦出现了而wait关键字，后边的代码它不是立即执行的，它是要放到唯一队列里边的。 它会等待前面的 promise 完成，完成过后，这个代码是会放到微队列里边的。
那么这里也是一样，等待这个 promise 完成，完成之后，我把输出二要放到微队列。 那现在有没有到微队列？ 现在都没有，因为这个 promise 都没完成。 promise 什么时候完成？
我要把一输出了过后，我要把这个代码运行过后，我这个 promise 才完成。 这个 promise 完成过后，这个代码才会倒入到微队列？ 那现在还早得很。 所以说，这个函数又执行完了。
他不会在傻了吧唧的在这里等一年，等他完成。 那比方说，这我这里虽然说是立即完成，但是那万一这个是promise完成时间也说不准？ 那如果说我这里用了一个呃delay函数？ 之前写过了delay函数，那等了一年？
他等一年，我要在这边等一年吗？ 那不会等，接着就马上运行输出三。 这个时候执行站清空，反复的看一下这一段，好好去梳理一下。 执行站清空，清空了之后。
懂？ 那这里微队列就拿是不是拿出来输出一了？ 微队列里边是把这段代码拿出来运行了，输出一。 因为这个有语法糖的存在，其实这个东西是实际上是认里边认那个回调里边。
输出一，输出一完了过后，这个函数是这个的代码函数代码是不是全部运行完了？ 运行完了之后，这个 pro 返回的 promise 就完成了。 ，这个 promise 完成了之后。 这个输出二代码进入到微堆列。
由于现在没有什么别的事情可以执行，所以说这个拿出来输出了，输出二说零三幺二，这个结果是，明白意思吧？ ，下面这道题又是类似的考点，翻来覆去绕的。 ，讲的这些面试题。 都是讲的这个Promise相关的面试题，都是给你出的相对比较深一点的。
因为我还是希望去能够去冲击一下。 最基本的面试题的话都没有什么好说的了，因为我把知识已经讲的非常细了。 来看一下这道题，甭管他咋做，道理都是一样的。 来吧首先，这些都是函数声明，看都不用看。
调用m三，调用m三是调用它？ 现在是在调用m三？ m三会一定会返回一个Promise，因为还标记了async，它一定返回一个Promise。 调用m三，然后，这里边m三里边又在调用啥？
调用m二，好，那么会去运行m二，m二里边在调用m一。 现在去运行 m 一，m 一返回的是啥？ 不要告诉我返回的一，返回的是一个 promise。 m 一就这一块返回的是一个 promise，得到了数数据，完成数据呢就是一。
所以说之前演示过，m 一返回的 promise ，相那么这句话就相当于是写了一个 promise 结果为一，就相当于是写的这个。 换句话说，就相当于是写了一个这个，道理很简单？ 所以这里去调用 m 一就是这样的结果那么这个 m 一这个地方得到了 promise，是不是就已经是完成了？ 数据是多少？
数据是一，也就这个表达式，它就想把一复制给 n，但是不好意思，由于我使用了 await， await 后边的代码全是在认认那个回调里边。 你可以这样的想象，要等待这个 promise 完成之后做后续处理，所以这个代码都是后续处理。 因此，输出 n 这个函数，输出二这个动作，输出一这个动作在哪里？ 在微队列里边。
输出一，是不是这个地方输输出一这个动作在伪队列里边那么回到 M 三这里，调用 M 二。 我在会在这里等待它吗？ 我这里都没有用 await？ 都没有用 await，没有用 await 的话，我这里 n 是什么？
如果说我用了 await，看，如果说我用了 await。 那么我要等待 m m 二那个 promise 完成，什么时候完成？ 它必须要输出一之后才完成，然后才会运行后边的代码？ 但是我没有用 await，没有用 await 的话，拿到的是什么？
Promise，m 二本身就返回的是 promise？ async 标记的 async 它一定返回 promise，说这个 n 是什么？ 输出了 n，所以第一个输出得到的就是一个 promise 状态是啥？ 就是 m 二返回那个 promise，目前的状态是啥？
是不是瓶颈？ 为什么是瓶颈？ 他把个代码运行完？ 他这代码都没有运行完，是不是只能是瓶颈？
得到输出的是瓶颈。
然后，返回三
那么这个 promise 完成吗？ 就完成了。 ，他不会去等上面前面这个 promise，因为我这里没有用 await，那拿到的就是 promise 对象。 如果说你用了 await，那就不一样了。
你用了 await 的话，那么 m 三函数它会把这一段代码进行等待，等待什么？ 等待前面那个 promise 完成，前面那个 promise 目目前是 pending？ 所以说目前这个 m 三返回的结果也是 pending。 但是你由于没有用 await，没有等待，我没有什么好等待的，我就是把之前那个 promise 拿到输出，然后我返回个三，那我这个 promise 就直接结束了。
所以说 m 三这个 m 三函数。 ，M二返回了Promise，M一我就不说了。 M一刚才调用M一的时候，返回了Promise，那就是已经 fulfill 的了。 数据是一。
M二那个函数，目前还是 pending，还在挂起，因为它没有输出，没有输出一，所以它目前还是挂起。 调用M三这个函数返回的，由于它没有等待，中间没有任何等待，所以说它直接就是完成了。 ，代码就，但你看看它这个有没有完成，就看它代码有没有全部运行。 全部运行出来了，也有返回结果了，那是不是就一定完成了？
数据是什么？ 数据是三接下来运行到这儿，因为三函数调用完成，调用完了，调用任函数。 告诉啥？ 如果说你前面这个 promise 就这个 promise，前面这个 promise 完成过后，你给我运行这个，那这个完成了吗？
是不是完成了？ 完成了，这个代码这个函数会到哪？ 是不是到微队列？ 它不会立即执行的？
这是输出几？ 是不是输出那个完成的数据三？ 那么就输出三是到微队列里边？ 没问题吧接下来这个地方又调了一次M三，又调了一次，那结果不是一样的吗？
有什么区别？ 那又重新来了一遍？ 来吧，又调M三，那这里是不是运行M二？ M二是不是运行M一？
M一那这里要重新开一个了？ 这一次调用跟之前一个调用已经不一样了。 m一用一个符号标注一下吧，就是这一次新的这一次调用m一得到的是结果是for field一，然后呢这一次m二，因为函数可以调用很多次，每一次调用的都是新开一块内存调用m二，m二返回的是什么？ 要等待m二这里是不是要等待那个m一完成？
m一完成了吗？ 完成了，所以说后边代码会放入哪？ 输出一这个代码又会放入微队列，输出一就这段代码又会放放入微队列？ 所以 M 二目前也是挂，这个 M 二也是挂起，因为它要把这个后边代码执行完了过，跟刚刚才一样的，要把这个代码执行完了过后才继续运行。
然后接下来是 M 三，调用这个 M 三，M 三呢我没有等待 M 二？
所以说，我这里输出的是 Promise，那还是跟刚才一样的，又重新调了一次，那么 M 三就直接完成了。 four field 三？ 这是这一次调用 m 三，刚才是不是一样的？ 就重新来了一遍？
然后输出四，又输出四。
接下来代码执行完了，没有啥东西可以执行了
然后 v 对的也不要一个拿出来，先输出一，再输出三，再输出一？
一个来吧。 第一次先输出一，这里是不是输出一？ ，那么这个执行完了过后，是不是导致了 m 二就执行结束了？ m 二执行结束了，那么这之前那个 m 二调用。
是不是得到了就是 fulfill 数据是二，m二执行结束了，跟 m三有关系吗？ 没有关系，因为 m三没有去等待它那么这里输出一，然后再输出三，这输出三是哪来的？ 是这个函数，输出三，这个执行完了，然后再输出一，是不是刚才第二次调用这个 m二的时候一样的道理？ 那么这里变成了 fulfill。
得到的结果是二，输出一，所以是这个题的最终输出结果就这个 premise 坡顶两个坡顶，四幺三幺。 不跟你吹牛，我没有我不知道这个问题的答案是啥，我没有去背过这个，不需要背。 你只要抓住我这种分析方法，你这个题随便怎么他怎么来绕你，就绕不绕就不你都可以把它做出来，要慢慢去分析。 有些地方看不看的不是很懂，有点晕的话，你反复多看几遍。
第七题，你如果说觉得累了，可以休息一会儿再看，都没关系。 这个题，这个题其实蛮简单的，就是一个小的知识。 有些不知道，跟你说一下。 ，是这样子。
如果说认方法里边传了一个，因为我认方法里边都传的是一个回调函数？ 传的是一个函数。 如果说你传的不是函数，又传一个乱七八糟的别的东西，传一个数字、字符串、对象，你只要传的不是函数，你就这样子一个最简单的方式，你就把这个代码给我删了。 你就这样子就行了。
实际上说的严格一点的话，那么如果说认方法调用认方法法的时候，他发现你传的参数不是函数，那么他反这个认方法返回的 promise 就是原来那个 promise，你就相当于是你没有注册，相当于是传了一个 null。 你这样想吧。 传了一个 null，之前说过了？ 你没，相当于是你没有注册回调函数。
没有注册回调函数的话，那么这个 promise 跟前面那个 promise 状态、数据都是一致的。 所以说，你将相当于是可以把这给删了，它啥都没写你看到吧？ 我这里传了一个一，这里传了一个二，二是不是不是函数？ 不？
那就把这个删了。 这里 resolve 这里传的是什么？ 传的是一个 promise 对象，不是函数吧？ 那不是函数，它就是无效的传递。
啥？ 这个 console log 是不是函数？ ， console log 是不是函数？ 那不是函数是啥？
那么平时我用用的是啥东西？ 不就是个函数？ 它接收一个参数？ 你把它写成一个函数格式就是这样子格式，log 有一个参数，然后，它就负责把这个参数，把这个参数来输出，不就是一个函数？
所以说这个是不是函数？ 是函数，那么就可以，那没问题。 那么这个 promise 完成之后，它会把这个数据传递给这个函数，那么相当于是把一传给这个 log 函数，那就输出了一，所以这个结果就是输出一。 ，你把刚才那个东西加上，乱七八糟的代码加上，其实也是输出一，你传的都是无效参数？
是一样的，这个小小的细节跟说一下第八题就九题是一个综合型的大题，也是非常经典的 promise 的两道面试题。 网上有很多的文章去解释这两道面试题，就是你听我讲就行了。 来吧，你自己可以尝试着先做一下。 ，标题有点复杂，来走一遍，把这个弄过来，上边是分析。
下边是输出，好来吧。 这里呢是定义了一个变量a，目前啊肯定是Undefined的，那是还有还能说啥？
然后呢定义了一个变量b，这里有个小的细节，给你说一下：变量的定义，变量的定义和赋值实际上是分两步完成的，知道吧？
它会先运算后边的表达式，然后，再把这个表达式的结果复制给变量。 这是一个非常朴素的一个真理，但是，很可能很容易忘记这一点。 所以这个 b 的变量的值，目前是 undefined ，它先是 undefined，是这样子的，它先是 undefined，然后，把这个表达式算出来过后再复制给 b那么接下来是不是开始算这个表达式了？ 这个表达式在干？
创建一个 promise，一个这是个很长的表达式。 你把它简化之后？ 它代码应该是这样子的：new Promise，然后传了一个啥，然后呢调用它的then传了一个啥，再调用它的then传了一个啥，再调用then传了一个啥，就是这么一个表达式。 那么这个表达式我请它复制给了b，请问这个表达b这个b这个表达就是这个表达是复制给b复制的是哪一个Promise？
是这个吗？ 还是这个then函数返回的？ 还有这个任函数返回的，还有这个任函数返回的。 我记得有一节课我说过的，这是最基础的概念了？
一个对象调一个调一个方法，再调一个方法，再调一个方法，再调一个方法，整个表达式返回的是啥？ 返回的是最后一个。 所以说这里返回的是啥？ 返回的是这个任函数的 promise。
有些可能有那不对，你看，这个 promise 要等一秒后才完成，所以说这个任是不是要等一秒后才完成？ 这个任是不是要等一秒后才完成？ 你错了。 一秒这些回调函数是这样子的：一秒后才会运行，一秒后才会运行，这个是没问题的。
但是这个认函数方法是马上就得调用？ 马在调用认方法，你看，你是不是调用方法创建一个对象，调用它的方法认，这个认会返回一个新的对象，又会调用这个方新的对象的认方法，再返返回了新对象，调用它的方法，方法是瞬间就调用完了。 只是这个 promise 这个方法返回的 promise 的状态。 还不能确定，所以说 B 是一个什么？
是一个 promise，它的状态是啥？ 是 pending，挂起的那来再详细分析一下。 这个代码怎到底是怎么执行的？ 它这样执行的：计算先运行这个表达式，运行这个表达式，是不是要从左到右运行首先运行左边，先运行这个值表达式。
只是把它说干？ 创建了一个 promise，我就把它叫做 p 一。 这是第一个 promise，创建一个 promise，然后，输出了什么？ 马上输出，这个代码是马上运行的！
输出 promise 一，然后，运一秒后运行这个函数。 记住一下，一秒后，完成 p 一。 这个函数其实就是完成这个 promise，所以这个 promise 一开始状态是什么？ 喷定，好，那么这个 promise 创建好了，创建好了之后调它的认方法，这个认方法是不是产生了第二个 promise？
第一个 promise 是不是取决于前面那个 promise？ 是不是取决于前面那个 promise 状态？ 前面是喷定，那它就是喷定。 这个回调现在运行吗？
现在不运行，它连队列都不回调，因为目前都是喷定状态。 前面是喷定状态，前边完成才会运行这个回调？
然后，p 三这里再调用认方法，是不是返回第？
第三个 promise 它的状态是什么？ 它的状态就是也是 pending，因为它前一个 promise 状态是 pending？
然后 p 四也是 pending，那么这个 b 一 b 实际上是就是提示，实际上是最后一个？
那么这个表呢是就运行完了，创建 promise 复制给 b 都是 pending，一秒后 p 一完成，然后造成了连锁反应，好，这是这个代码。 现在目前输出只有 promise 一。 下面看下面，又创建一个 promise，给 f 值，好好来分析一下。 m 的目前的值的是 undefined，来吧，给 f 值，创建一个 promise，这个代码是不是立即执行？
注意这个 promise 标记为 async 的，这个回调函数，这个函数以以标记的是 async，就说这个函数返回的是也是 promise，甭管它，那个我无所谓
先输出 a 这个函数，这个代码立即执行。 请问 a 目前的值是啥？ 是不是 undefined？ 为什么现在还没有完成赋值？
我要把这个表达式运算完了过后才来赋值？ 先右再左，赋值表达式。 运行右边的，运行完了之后再给 a 赋值。 现在目前这个 a 这边代码还在运行，这是给它传的一个参数函数，那个函数还在运行，所以目前的 a 还是 undefined等待 b。
等待B是不是等待P四？ 是不是等待P四？ P四现在是不是pending？ 因此，这后面的代码现在执行吗？
不执行，后面一长串代码都不会执行的。 目前为什么？ 因为P四还是挂起的。 我现在P四完成之后，我才能继续往后执行？
但是程序不可不会卡住，程序可不不会卡。 这个函数就结束了。 等到 b 完成过后，它再回过头来执行这个，明白吧？ 明白这意思吧？
那这个函数就执行结束了。 这个函数执行结束了过后，这个表达式就执行结束了就反产生了一个 promise，复制给了 a，那么 a 就是一个什么 promise？ 姑且把它叫做 p 五，这个 promise， a 就是 p 五。 那么请问 p 五的状态是啥？
这个状态是啥？ 这个还不简单吗？ 你是通过六来创建的 promise。 那么状态，你看你有没有调用 resolve ？
有没有调用 reject ？ 目前只运行到这儿就结束了，所以说目前啥都没调用，它的状态肯定是 pending。 ，这还有什么好疑问的吗然后，输出了，然后再输出 end。 一二三，输出完了。
接下来等，等发生连锁反应，一秒后完成 p 一，一秒后完成的是谁？
这个 promise来吧。 P一完成之后，就导致了谁？ 导致了这个的函数进入微队列。 那因为没有别的事儿了，就直接拿出来执行。
输出啥？ P一P一就完成了。 For field，然后就运行这个函数，输出了Promise二。 ，后边就没什么好说的了。
因为它执行的过程中没有产生错误，只成功完成了，所以说P二也是也跟着完成了。 P二一完成，这个又到微队列，又拿出来执行，所以说输出 P Promise 三，Promise 三，同样道理，这个玩这个玩 P三也完成了，然后跟着 P四也完成了，然后就输出 Promise 四，P四也完成了，那么就依次输出二三，四，好，P四完成了之后，是不是又导致了这里就等待就结束了？ 它等待 B 吗？ B 就是 P 四吗？
所以说它。 b是不是完成了？ 完成了过后，那么这里边代码可以继续了。 但是p五还是pending，因为它没有调用resolve。
然后接下来输出什么？
输出a。 那么a不好意思，a，现在a有值了，不是，现在a有值了。 现在a是不是p五？ 所以现在输出a是什么？
输出的是一个promise，状态是什么？ 还是pending？ 目前a的值再输出一个after。 After一，然后接下来有意思的就是等待A完成。
A现在目前是pending？ 你看P五是pending，等待A完成这个事儿有尽头吗？ 是不是没有尽头？ 现在代码又结束了，这个函函数执行了一段，然后又到这儿等待又结束了，又不执啥都没啥事情可以做了，因为它只有A完成之后才会接着做后面的事情。
但是A现在是不是pending？ 没有完成。 那现在就相当于是等待自己，自己等待自己，说我等待我完成之后，我就完成我。 那是不是永远等不到？
这有点像前段时间疫情，你家里面没口罩了，但是又不不能出小区。 出小区的时候，有一个大妈戴着红袖箍，问你不能出小区，出小区要戴口罩。 你说你没有口罩，所以说出门去买口罩。 那不行，你没有口罩不能出小区。
有有了口罩才能出小区，但是我不出门又怎么去买口罩？ 就是这么一个就是这么一个问题。 他等待自己完成，完成之后才能完成自己，那你永远等不到？ 自己本来就是挂起的，所以这个代码就不执行了，后边就不执行了，永远没法执行？
你永远等不到它完成，它永远挂起，挂起，无所谓。 但是你要记住，挂起不代表程序卡住，程序永远不会卡的，界面式程序是永远不会卡的。 就这个，相当于是后边的代码是在一个函数里边，这个函数永远不不执行了而已。 就相当于是定义了一个函数，这个函数没有去调用它，它就永远不执行，没有什么，这个 await 只是一个语法糖而已。
所以这两个代码无效，最终结果就这样子。 你先看一下，自己对一下，我肯定是这样子。 你学会了这样的分析方法之后，这些题都不用怕了。 这些面试题，我觉得你现在呢了解一个六七十可以了，后边你在准备面试的时候，你肯定要回过头来看的。
那到时候肯定又忘完了，这是正常的。 有有的多少印象有，算多少印象。 这道题这也是一道经典的面试题。 来吧，这里定了两个函数，这两个函数呢没有调用它，没调用它拉倒，看都不用去看。
只关心函数的调用，然后输出 scripts start，输出这个，输出这个然后，在零秒后输出这个，所以说红队的零秒后输出这个输出 set timeout？ 零秒马上就到了，排队调用 async 一来吧，调用。 async 一运行，它是不是输出这个 async 一 start，然后调用啥？ 调用 async 二。
那么输输出二sync二，好，二sync二运行完了，二sync二会返回啥？ 返回一个promise，这个promise是不是完成了？ 它中间没报错？ 它虽然没返回，它返回的就相当于是undefined，所以这个二sync二返回的是一个promise，它的相关数据呢是undefined。
那我这里要等待这个promise完成，现在是不是已经完成了？ 那么后边代码进入微队里，不再重复解释了。 这个就相当于是在任里边。 不是马上运行！
虽然说它目前已经完成了，但是，它不是马上运行，它进入微队列。 所以微队列里边是输出 async 一 end？ 那么 async 一调用完调用结束，接下来创建一个新的 promise，这个新的 promise 呢马上运行这段代码，输出 promise 一。
然后，把这个 promise 完成，把这个 promise 记录一下啊
p 就是 fulfilled，就不用记了。 其实这个地方很简单的，完成这个 promise，完成这个 promise 过后，这里有个 then。 目前这个 promise 是不是已经完成了？ 已经完成了过后，这个函数，不好意思，你进入微队列，你不能马上执行了。
你进入微队列，所以微队列边有加又加了一个输出 promise 二接下来继续运行 script end script运行完了之后，从队里边排队了。 队里边有有普通用户，有VIP，首先VIP输出这个I think end，就输出这个这句话输出完过后，这个函数返回的Promise就OK了，就完成了。 之前一直在挂起输出它，然后，再输出Promise二，是不是？ 输出Promise二灰队的清空了，然后再来红队的这套帽子，输出这个这套帽子。
这些题你要背，怎么背得出？ 这对比一下，肯定是没有问题的这就是 Promise 里边常见的这面试题，还是比较复杂？ 有可能都听晕了。 这些题，现步骤呢不对你做过多的要求，你能听懂多少听懂多少，尽量听懂一些。
平时我跟开发，其实关系倒是不是特别大。 但是你这一点要知道，它是你只需要记住一点，就JS代码它永远不会卡住，不会在那里傻等等一个东西完成了完了过后我才继续往后运行。 它有事就去做？ 这是JS的异步处理机制，我不会等，不会干等，我后边有事我就忙忙后边的事就去了。
你那边完成跟我说一声，我跑过来重新运行你的就行了就行了。 ，所以说这道题就这一部分，前面几道题还比较关键一点。 前面几道题其实在告诉你，它不会卡住代码。 你看这里，比如我这里，比方说像这，像这儿，然后我这里等待了一秒钟过后，它不会说我这边必须要等你一秒，然后再运行这个，然后再运行这个，它不会卡住的。
它是等一等，你去等？ 计时线程去等。 等完了过后，回我回过头来再运行就完事儿。 所以这一点要理解清楚。
这个 await ，它只是一个语法糖，感觉上了好像这个代码这个函数在卡住了，感给人感觉上是卡住的？ ，在等待它过后再继续运行，实际上是一个语法糖。 后边单位中心，实际上是在认里边，可以这样理解啊这是本篇的内容，尽量理解吧，因为你现在呢你要说我你一定要求你把这些。 每道题理解的非常透彻了，可能不太不是很现实。
慢慢随着代码量的提升，逻辑思维能力的提升，你等你到真正到了面试的那个步骤的时候，再回过头来看的话，感触就会有不一样。 但是，这些东西我必须要提前给你说，不说的话后面讲起来讲某些知识的时候会有很多的隐患啊我希望，这一段时间学习这个Promise，能够把里边理解个百分之六十。 百分之五十就不错了。 面试的时候，再回头来复习。
如果说我现在这边步骤我啥都不讲，直接等到你面试的时候来说的话，你就直接更加懵了，而且还会对面试之前你学其他知识造成很多困扰那么本篇就到此结束了！ 拜拜。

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

**`frontend-interview-promise-master/frontend-interview-promise-master/03. Promise的静态方法/练习题参考答案/p1.js`**

```javascript
/**
 * 根据页码获取学生数据，返回Promise
 * @param {Number} page 页码
 */
function fetchStudents(page) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (Math.random() < 0.3) {
        reject(new Error(`网络错误！获取第${page}页数据失败！`));
        return;
      }
      // 模拟学生数据
      const stus = new Array(10).fill(null).map((d, i) => ({
        id: `NO.${(page - 1) * 10 + i + 1}`,
        name: `姓名${(page - 1) * 10 + i + 1}`,
      }));
      resolve(stus);
    }, Math.floor(Math.random() * 5000));
  });
}

// 利用 fetchStudents 函数，完成下面的练习

// 获取1-10页的学生，最终按照页码的顺序合并成一个数组，任何一页的数据获取出现错误，则任务不再继续，打印错误消息

const proms = new Array(10).fill(1).map((it, i) => fetchStudents(i + 1));

// Promise.all(proms)
//   .then((result) => {
//     console.log(result.flat());
//   })
//   .catch((err) => {
//     console.log(err);
//   });

// 获取1-10页的学生，最终按照页码的顺序合并成一个数组，如果某些页码的数据获取失败，就不加入该数据即可
// Promise.allSettled(proms).then((result) => {
//   result = result
//     .filter((r) => r.status === 'fulfilled')
//     .map((it) => it.value)
//     .flat();
//   console.log(result);
// });

// 获取1-10页的学生，打印最先获取到的数据，如果全部都获取失败，则打印所有的错误消息
// Promise.any(proms)
//   .then((result) => {
//     console.log(result);
//   })
//   .catch((err) => {
//     console.log(err.errors);
//   });

// 获取1-10页的学生，输出最先得到的结果（有结果输出结果，有错误输出错误）
Promise.race(proms).then(
  (result) => {
    console.log(result);
  },
  (err) => {
    console.log(err);
  }
);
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

## 技术图示

![test.jpg](/images/duiyi/619c17491219.jpg.jpg)

*test.jpg*

## 相关资料

- 笔记.md
- 笔记.md
- 说明.md
- 笔记.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 响应系统.md

---

⬅️ 上一篇：[async和await](/2026/12/05/duiyi/1711-interview-m04-004/) ｜ 下一篇：[手写Promise-介绍](/2026/12/05/duiyi/1713-interview-m04-006/) ➡️ ｜ 返回模块 ｜ 所属合集
