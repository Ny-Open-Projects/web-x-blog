---
disableNunjucks: true
title: "Promise的链式调用"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "04 Promise"]
---

# Promise的链式调用
> **合集**：笔面试专题 ｜ **模块**：04 Promise ｜ **阅读**：约 49 分钟 ｜ **篇目**：1709 / 2037


# 笔面试题·Promise（2）：链式调用规则

Promise 的链式处理是 Promise 里最复杂的一块，也是面试考得最多的——考 Promise 的笔试题基本就是考链式处理。链式处理规则很多，但都可以在现实生活中找到对应的例子。

**前置**：把"单个 Promise 对象如何确定状态"那张图印在脑海里——new 的时候调 resolve 就成功、调 reject 就失败，后续处理再看执行过程。

## 一、补充：catch 方法

之前做后续处理用的是 then(onFulfilled, onRejected)——两个参数。如果**只关心失败、不关心成功**：

```js
new Promise((resolve, reject) => {
  reject(new Error("abc"));       // 失败原因一般传错误对象（也可以是任何东西）
}).then(null, (err) => {
  console.log("失败了", err);     // 成功传 null，只处理失败
}).catch((err) => {
  console.log("失败了", err);     // catch 只传失败回调，与上面完全等效
});
```

**注意**：如果失败了没有处理失败（比如 then 里只传了 null），控制台会警告"未处理的 promise 失败"（Unhandled promise rejection）；处理了就没了。

## 二、链式调用：后续处理是一个新任务

现实世界很多任务是串行的：学习 → 考试 → 出成绩 → 填志愿 → 入学，前一个没完后一个进行不了。**后续处理本身就是一个新任务**——所以 then 方法会返回一个**新的 Promise**：

```js
const pro1 = new Promise((resolve) => {
  console.log("学习");       // 执行器回调：同步执行
  resolve();                 // 学习完成
});
const pro2 = pro1.then(() => {
  console.log("考试");       // 后续处理（新任务）
});
console.log(pro2);           // pro2 仍然是一个 Promise（then 返回的）！
```

**细节**：then 的 onFulfilled/onRejected 会进入微队列，是异步执行的，所以输出顺序不是"学习 → 考试 → Promise"。**关键认识：pro2 是 then 返回的新任务；考试完再 then 出成绩，又会返回新的 Promise——一个任务接一个任务串起来。**

新任务的状态怎么确定？三种情况（这三条理清楚，链式面试题随便出）：

### 规则 1：前一个任务的状态没有相应的后续处理 → 新任务状态跟前面一致（数据也一致）

- 学习失败（中奖五个亿不学了 → reject），但你只处理了成功没处理失败 → **考试这个新任务也失败，失败原因跟学习一样**；
- 学习成功返回 1，你只处理了失败 → 新任务 fulfilled，数据也是 1；
- 失败也一样：前面 rejected 原因 123，后面没处理失败 → 新任务 rejected 原因 123。

### 规则 2：有后续处理，但还没有执行 → 新任务挂起

学习要 setTimeout 2 秒才完成，then 有后续处理但**还没运行** → 新任务也只能 pending。前面挂起，你也只能挂起。

### 规则 3（重点）：前面任务已完成、也有相应后续处理 → **看后续处理的执行过程**

- 执行过程中**无错 → 新任务 fulfilled，数据 = 处理函数的返回值**（返回 100 数据就是 100；没有 return 就是 undefined）；
- 执行过程中**有错（throw 或代码报错）→ rejected，失败原因 = 抛出的东西**（一般是错误对象；抛 123 原因就是 123）。报错也包括代码本身的错误，比如 undefined.toString() → "Cannot read properties of undefined (reading 'toString')"；
- **处理失败也是同理**：学习失败了但我 catch 处理了，处理过程没报错 → 新任务照样成功（"处理好了就没问题了"），数据 = 返回值；处理过程又报错 → 才失败；
- **特殊情况：后续处理返回的是一个新的 Promise 对象 → 新任务的状态和数据跟这个返回的 Promise 一致**。比如 then 里 return new Promise((resolve, reject) => {...})——里面没调 resolve/reject 就一直 pending，外层新任务也就一直 pending（这个对象挂起它就挂起）。

**为什么这么绕？——因为现实世界本来就复杂**。平时都是感性认识"差不多就行"，用代码模型去分析就精确了。**代码都是为了反映现实世界的。**

## 三、用规则解题

**题 1**（输出 Promise 状态即问状态+数据）：

```js
const pro1 = new Promise((resolve) => setTimeout(() => resolve(1), 1000));
const pro2 = pro1.then((data) => { console.log(data); return data + 1; });
const pro3 = pro2.then((data) => { console.log(data); });
setTimeout(() => console.log(pro1, pro2, pro3), 2000);
// 立即输出：pending pending pending（前一个挂起后面必挂起）
// 1 秒后：输出 1、2
// 2 秒后：fulfilled 1、fulfilled 2、fulfilled undefined（pro3 没 return）
```

**变形（pro2 没处理成功）**：pro1 resolve(1)，pro2 只写 catch → pro2 状态数据跟 pro1 一致（fulfilled 1）；pro3 有后续处理，输出 1 后无错 → fulfilled undefined。

**题 2（链式写法）**：

```js
Promise.resolve(1)
  .then((data) => { console.log(data); return 2; })   // pro2: fulfilled 2
  .catch((err) => { console.log(err); return 3; })    // pro2 成功没处理失败 → pro3 与之一致（fulfilled 2）
  .then((data) => { console.log(data); });            // pro4: 输出 2，无错 → fulfilled undefined
// 输出：1、2；整个表达式 = 最后一个 then 返回的 pro4 = fulfilled undefined
```

**题 3（错误传递链）**：

```js
const pro1 = new Promise((resolve) => { throw new Error("执行报错"); });  // 执行器报错 = reject
const pro2 = pro1.then(() => { console.log(111); });      // 只处理成功，没处理失败 → rejected（同因）
const pro3 = pro2.catch((err) => { console.log(err); throw err; });  // 处理了但又抛 → rejected
const pro4 = pro3.then(() => { console.log(222); });      // pro3 失败没处理失败 → rejected
// 输出：222 那个不执行；111 也不执行；只有 catch 里输出错误对象
```

**变形（返回错误对象而不是抛出）**：then 里 `return err`——**返回一个对象跟普通对象没区别，不报错** → pro2 是 fulfilled，数据是那个错误对象；pro3 没处理成功 → 跟 pro2 一致；pro4 处理成功输出它。

## 四、解决回调地狱

```js
function sendMessage(msg) { return new Promise(/* … */); }  // 返回 promise

sendMessage("给李建国发消息")
  .catch((resp) => { console.log(resp); return sendMessage("给王富贵发消息"); })
  .catch((resp) => { console.log(resp); return sendMessage("给周聚财发消息"); })
  .catch((resp) => { console.log(resp); return sendMessage("给刘仁勇发消息"); })
  .then((resp) => console.log("有人同意了"), () => console.log("全部失败，表白失败"));
```

读法：给李建国发消息**失败了**打印回复再给王富贵发……前面任何一个环节成功（没进 catch），后面的 catch 都不运行，统一走到最后的 then 处理成功。**没有回调套回调**——虽然代码还是不少，但比回调地狱清爽、可读多了。

## 五、平时写代码 vs 面试

平时写代码**不会想那么细**——就是"成功了做什么、失败了做什么"，按逻辑写；成功了要挨着做多件事就 then 链下去；任何一步可能失败就最后统一 catch。**这一二三规则是做面试题用的**。最后一道练习：pending 链（catch 返回 2）等 2 秒输出——自己按分析方法走一遍。

遇到瓶颈不用抱怨，**就是花时间**：理解不清就花两天、三天，把这个坎过去就完事儿了。


## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本篇，来学习 Promise 的链式处理。 Promise 链式处理，应该算是 Promise 里边最复杂的一块内容了。 ，这一块内容，也是面试题考的比较多的部分。 就面试题，如果说考 Promise ，基本上一定是会考这个 Promise 。
如果说考 Promise 的话，考的一些笔试题，但最多的也就是这个链式处理。 链式处理边有很多的规则，但是这些规则，其实在现实生活中都可以找到。 ，这么一个例子，这里呢其实就两张图，上面这张图呢是前文放出来这么一张图，就是学开发，壳儿不多，特别是前端壳真的不多，这是一个壳，加油吧，把它搞定，多花点时间把它搞定就完事儿了，你后边就再也不用怕它了。 第一张图呢是前文的图？
这是单个 Promise 对象，前文学过了，如何去创建一个 Promise 对象，如何去根据它的状态来做一些进一步的处理。 这是前文的知识。 前文这张图，一定要印到脑海里边。 时间我是留充足的，我希望，通过这，下来过后好，一定要好好的把它理解清楚。
这张图你在脑海里边要形成这么一张图。 没事儿的时候，多去过一过，看单个 promise 对象是怎么去确定状态的本篇进入本篇的知识。
## 首先补充一点点东西，就是一个开启方法
特别简单，它什么意思？ 就是说之前啊做后续处理用的是什么方法？ 用的是这个 in 方法？ in 方法里边是不是有两个参数？
第一个参数呢是成功的处理，第二个参数呢是失败的处理。 那如果说你只想处理成功，只想处理失败，不想处理成功？ 成功无无所谓，你成功就成功。 ，我只想处理失败，比方说那个例子，你同意了，同意了过后。
就没啥了？ 当然还是有些后续处理，比方说吧，我就啥也不做了，我就玩儿，我就发个短信玩一玩，啥也不做了。 那你失败了过后？ 我得给下一位去发送消息？
所以说我只有失败的处理，没有成功的处理。 那么你就可以写成这种格式：成功，我传一个 now，我啥也不传； 那么失败的时候，我传一个回调函数来进行处理。 那么这种写法，它可以等效于前面这种写法。 catch只传一个失败的处理？
是一样的，完全一样的。 ，我举个例子吧，比方说这里，我给它写上这么一个，把这个删了。 一点js，这里呢写一个new promise resolve，比方说吧，我就直接失败，直接失败，创建一个错误对象，abc吧，随便给个消息。 ，我失败了，失败？
我给一个失败的原因，失失败的原因？ 一般来说，一般来说是一个错误对象。 当然了，这里可以写任何东西。 ，失败了，这个任务是不是失败了？
那么这个任务失败了之后呢失败了之后？ 需要对这个失败呢做一些处理。 可以怎么写？ 可以用这种方式：then 成功不处理，失败？
就对失败的原因，这就失败的原因。 其实这个就跟这个就是一样的。 它失败了过后，它就会传过来。 执行这个函数，好，这里呢把个失败的原因输出？
就打一个前面打两个字吧，失败了这里呢运行看一下，是不是运行了？ 失败了，这个函数是不是得到运行了？ 这就非常简单。 ，这里呢我说一个点，就是说，如果说失败了，你没有对失败进行处理，比方说失败我也传的是null，那我相当于是没有处理的？
那相当于没有写这个认函数了。 ，如果说你没有对它进行失败处理的话，它会给你报一个警告，他说有一个未处理的 promise，这个 promise 失败了，但是你没有处理，他会给你主要报这么一个警告。 ，这是前文好像遇到过，当时说我当时我说的是后续讲，这些补充一下。 那么这里，我处理了过后，它就不会有这个警告了。
那刚才说不是还是打还是报错了吗？ 那个报错是因为我打印出来的。 如果说你没有打印出来的话，那就看一下吧，它只有一个失败。 这个错误，我把这错误对象打印出来了这就是那个 in 方法可以处理成功，也可以处理失败。
那么如果说像这种情况，我只处理的失败，没有处理成功，那我可以这样子写，把它写成 catch？ 只传一个回调函数，就是失败的回调函数，效果是完全一样的。 ，这是补充一个 catch 方法，这不是重点，重点是下边链式调用，在现实生活中。 其实很多事儿，它不是单个任务孤立存在的，它是有很多任务串联起来的。
比方说，举个例子，那个就以高考为例吧，以读大学为例，你得先学习吧，学习得是一个任务？ 学习完了之后，我要考试，考试完了过后，出成绩，成绩出了之后，填志愿。 填志愿，然后呢再去入学，是不是有这么一个过程？ 就是后边前面的事儿没完，后边的事就进行不了，是不是有一个串行的过程？
前面的任务，一个是一个接一个，一个接一个出现的，这就是多任务的场景。 那么这个场景，就特别适合链式调用。 啥意思？ 认为考试是学习的后续处理。
你了，这是一个独立的任务，了，了过后得考试吧？ 考试又是一个新的任务，所以说这里呢就会发现，后续处理它也是一个新任务。 因此，反映到代码里边就会有这么一个特点：这个认方法它会返回一个新的Promise。 逻辑呢就是认是什么逻辑？
认就是然后，然后是后续处理，后续处理仍然是一个任务在代码里边看一下吧。 ，就如何来表表述学习完了考试？ 就这样 new 一个 promise，首先进行学习？ ，这里就输出学习完了过后， resolve ，这个学习这个任务就结束了。
这是这个任务，这个任务呢就是学习，了过后任务结束，成功学习完了过后，是不是有后续处理？ 后续干？ 后续是不是考试来输出一下。 后续就是考试，因为这里，我就我也不需要数据，就这边也没有个传数据？
我就随便写一写考试就这个东西，它也是一个新的人物。 ，说，那这个不就是个回调函数吗？ 怎么来看出它是一个 promise 的？ 是这样子的，这个 then 方法它会返回一个新的 promise。
此处看一下，输出一下 pro 二，你看一下是不是一个任务？ 是不是一个任务？ Pro二它仍然是一个任务，明儿的意思吧？ ，这个输输出顺序现在不要管，后边还会讲的。
为什么没有先？ 不是先输出考试再去输出这个Promise？ ，后边会讲，现在不用去过多考虑。 其实也非常简单，就是任方法里边的这个 on rejected 和 on fulfilled，它们都是进入微队列，所以说，这是一个异异步的函数，它会在事件队列里边，就前面同步代码执行完了之后，它会从事件队列里边。
拿出来执行，后面再慢慢讲吧。 后面去做一些题，再慢慢讲这个东西。 现在去关关注的就是这个 Pro 二是什么东西？ 它仍然是一个 Promise，哪来的？
是不是任方法返回的？ 你调用任方法，给它传了一个什么东西，然后这个任函数它就会返回一个新的 Promise，有点意思吧？ ，这就是这个任务它是怎么串起来的？ 前一个任务做了后续处理，那么这个后续处理会返回一个新的 Promise那么后边出成绩也是一样。
那如果说针对 Pro 二，我也有后续处理。 考试完了过后出成绩，那么这个任务方法它又会返回一个 Promise。 来输出一下 Pro Pro 三，你看不还是一个 Promise 吗？ 都是 Promise，就一个异任务接着一个任务。
## 首先把这个点
认识清楚，当然这里边有很多细节，麻烦就麻烦在细节特别多第二个关键就是新的任务的状态是什么？ 你不是返回一个新的任务吗？ 原原始任务我清楚，原始任务的状态，就是看你调没调 resolve？ 调 resolve 就成功了，调调 reject 的就失败了。
还有人说，那我这里我为什么没有写 reject 的？ 因为我没用，没用的话就可以不写，明白吧？ 就是这里。 我只跳了 resolve，所以说这个任务呢最终就成功了。
关键是后边这些任务，它的状态是什么？ 这些任务它是没有 resolve 可以调的，没有 reject 可以调的。 它的状态就有这么一二三四，就一这么一二三个点。 这三个点理解清楚了，你把 promise 的这一块知识随便出面试题，没有任何问题。
就是三个三三个点儿，要一点的慢慢来，慢慢理解清楚。 这个其实跟现实世界是挂钩的。 第一个，如果说你前一个任务没有相关的后续处理，那么新的任务的状态呢和前的面的任务一致，数据呢就跟前面的任务的数据是一样的。 这说的是啥意思？
举个例子，先从那个感性的来认识。 比方说你在学习的过程中，突然出了一些问题。 ，比方说出了什么样的问题？ ，你家里边中了彩，买彩票中了大奖，这个时候觉得你家里面有矿了，中了五个亿，你发现你发现自己好像不用学习了，是不是？
这个时候学习这个任务是不是完不成了？ 是不是就失败了？ 你不需要学习了，但是，失败之后，你没你又没有针对失败进行处理，不学习又干？ 就导致，这个考试进行不下去了，是不是这个逻辑？
你学习失败了，是不是导致考试进行不下去了？ 说学习这个任务，这个任务本身失败了，那么考试这个任务它也得失败。 如果说你没有针对这个失败进行处理的话，那么它也得它也得失败我举个例子，比方说我这里学习，突然我中奖了，我把这个就在这写吧，我突然中奖。 五个亿，不学了那么这个是不是任务失败了？
reject，这里我要把 reject 加上，是不是任务失败了如果说把这后边删掉，前面这个任务，我针对这个任务做后续处理，我只处理了成功，成功过后我考试，但是，失败我没有处理，我没有处理它失败，但是学习失败了怎么办？ 我没有处理。 没有处理这个任务，它也会跟着失败，它进行不下去了。 明白这意思吧？
是前一个导致了后一个失败。 你看，后边这个任务我等一会儿，等一会儿我用 set timeout 来输出。 ，不能直接输出，直接输出是pending。 ，这里呢用一个一秒钟之后来输出。
为什么直接输出是pending？ 后边会说，现在不用管。 关注这个 promise 二的状态。 你看一下。
这个 promise 状态是不是 rejected？ 是不是也失败了？ 前本来失败的是谁？ 本来失败的是前面这个任务，但是前面这个任务失败了，他确实失败了。
我针对这个 promise 二是什么意思？ 是前面这个任务的后续处理。 那么后续处理我只处理了成功，没有处理失败，那么就会导致它失败了。 就这个任务的状态就是它失败了。
由于他没有相关的后续处理，就导致了他也跟着失败。 那么失败的原因他是啥原因？ 他就是啥原因？ 总有层要处理，不然他后面的任务怎么办？
那么再来一个例子，如果说成功了，比如说成功了，前面这个任务成功了，但是，我没有针对前面这个任务成功进行处理，我只针对失败了进行处理。 比方说这里。 学习失败了，没法考试了。 我只针对了失败了进行处理，而没有针对成功进行处理。
那么后边的任务是什么情况？ 是一样的。 前边的任务成功了，那我没有针对成功处理，那么它也跟着成功所以说下面分析Promise二，是不是？ ，它这里没有说这个Rejected，它表示成功了。
那么后边Undefined什么意思？ 表示相关数据。 所以说这个得理解清楚。 前边这个任务如果说没有进行后续处理，那么那它是啥？
它就是啥？ ，我再来一个例子，比方说我这里呢写了一个一，那么这个 promise 二它成功，它成功之后它的数据是一，下面分析吧？ 一，它的成功是什么时候成功了？ fulfilled，数据是什么？
是一。 Promise 二它没有针对成功进行处理，那么就导致了 Promise 二就针对 Promise 一，它没有对成功进行处理，它只对失败的进行处理，因此呢就会导致 Promise 二它也会跟那个 Promise 的情况是一一模一样的。 For field field，那么数据也是一，很明显看一下，看没？ 当然失败也当然失败也是一样。
再换成失败的情况。 这里失败了，失败了。 我传个一二三。 那么这边也是，它的后续处理呢只处理了成功，没有处理失败，那么就会导致它的情况，就是 promise 一它是 rejected，原因呢是一二三，就会导致 promise 二它也是 rejected 的原因是一二三看一下吧。
你看 rejected 一二三，前面是不是给报了一些警告？ 他说你没有针对它进行。 它失败了，但是没有真正针对这个失败的任务进行处理，然后，它也失败了？ 你也没有针对它来进行后续处理，所以报了两个警告。
这就是这么一种情况。 第一个情况就是没有相关的后续处理，那么后边的前后边的任务跟前面的任务一致，状态一致，前面咋回事儿你就咋回事儿。 那如果说第二种情况有后续处理，但是呢还没有执行。 新的任务它就会挂起，怎么理解？
B，那么其实简单理解就是前面这个任务是挂起，你也得挂起比方说吧，我这里学习需要一段时间，我没有那么快，我这里呢就 set time out 两秒钟吧，两秒钟，我要学两秒钟才能学习结束，那么学习结束就成功了下面看。 我针对这个任务进行后续处理。 如果说你成功了，我就考试，我就运行这个函数进行考试，是不是可以返回一个新任务？ 那么这个新的任务的状态是什么呢来看一下，运行盆地，为什么是盆地？
你看，我这个后续处理是不是要等到学习成功之后？ 学习成功需要多少时间？ 需要两秒钟。 那我这个肯定时间还没到，一秒钟过后就输出这个。
那么我这个时间到的时候，说明啥？ 说明他还没有成功？ 是不是还没有成功？ 还没有成功，那么他都还没完，没完的话，他也没完，他也是挂起的。
明白意思吧？ 这个好好理解吧？ 就前面这个步骤还没结束，那么你这个新的任务也得是挂起这就是这个后续处理还没有执行，那么新的任务挂起。 我的后续处理是啥？
是这个。 我有有没有有没有的话，就回到第一种情况了。 我有后续处理，但是，我这个后续处理还没执行，那么这个时候这个任务就是挂起的。 就是你学习完了过后，我有没有后续处理？
有后续处理，考试。 但是，我现在还没有开始考试，那么这个任务肯定是挂起的都是这种情况。
重点是第三种情况，第三种情况，又有三个细节，就是我前面这个任务完了，我也有相关的后续处理，没有相关的后续处理，看这个，我也有相关的后续处理
那么，但是，我这个新的任务还没有那么还不能直接的不能直接的确定状态，我要看后续的相关处理是什么情况，比方说。 你学习完了，我的新任务是啥？ 后续处理是啥？ 考试，考试就是个新任务。
但是，你不能说你学习成功了，我考试就一定成功？ 所以说我考试，有没有后续处理？ 有，排除掉第一种情况。 是不是第二种情况？
不是，学习完成了，现在进入第三种情况，我有后续处理，我还得看这个考试的过程。 比方说，在考试的时候突然又中奖了。 ，直接就跑了，或者说考试的时候你睡着了，那考试就失败了？ 要还要看这个考试的过程。
那么这个过程是看啥？ 就看这个函数的执行过程。 简单的说，这个函数执行过程中没有错误，怎么样没有错误不报错，那么你这个任务就成功。 执行的过程中报了错，你这个任务就失败。
明白意思吗？ 就简单的来说就是这两点，就前面这两点。 也前面这两点，慢慢来。 这个时间给你留够，慢慢去慢慢去梳理。
后续处理就是这么一个意思，就表示这个这其实这个后续处理是什么？ 其实就是新任务的执行过程，就是新任务的执行过程。 那么执行的过程中有错失败，没有错成功我举个例子，比方说这里学习，我就直接让它成功了。 ，成功了是不是会执行这个？
执行这个的过程中没有错误，好，那么它成功看一下，你看是不是考试没有错误，它成功吧？ 数据是按例班的。 那如果说考试的过程中有错，错有错怎么来怎么来弄有错？ ，我就throw吧，抛出一个错误，这就是一个报错了？
A、B、C随便写个吧。 或者是睡着了，你看，promise 变成什么？ 变成 reject，说它变成了失败。 所以说不是说它成功它就一定成功，不是说学习成功考试就一定成功，明白意思？
那么好，下面看细节，前面两个的细节。 如果说执行的过程中无错，新的任务状态就为完成就成功。 数据是什么？ 数据是返回值，啥意思？
如果说你成功了，比方我考了一百分，我就返回一个一百。 来看一下，Promise 二成功了，返回一百，是不是新的任务表示？ ，我这个执行过程没问题，成功了，我得到的数据是一百。 那如果说失败了？
失败了，比方我抛了一个错误，抛了一个错误，就是个错误对象？ 那么这就是错失败的原因。 你看。 失败了？
失败的原因是啥？ 这个 error 对象。 当你抛出，一般来说都是抛一个错误对象。 当然，你可以抛别的，抛抛个一二三，或者抛个零，表示零分，那么失败了。
失败的原因是一二三，明白这意思吧？ ，就这么个意思再来。 比方说，这里是手动的抛出错误，还有可能是就是代码执行报错了。 比方说，你这里有个变量，然后，你出源去调用这个变量的一个方法，那我能不能调方法？
不能。 说这个是报错了，报错就导致这个任务失败。 ，你看错误了，失败的原因是什么？ 他说就是这个就是这个错误，无法读取 now 的 to string 方法，明白这意思吧？
再来梳理一下，后续处理就是一个新任务，不是说你前边成功了我就一定成功，不是说你前边失败了我就一定失败，那不一定的，我要看我这个任务的处理过程。 我处理过程中没有问题，那就成功； 处理的过程中有问题，那就失败，明白这意思吧再来一个例子，比方说我这个学习失败了，比方中奖了不学了，那么就是reject，学习失败了接下来，来这边来看一下，用catch。 如果说你不用开启的话，你用那个 in 的话，相当于是这样子写的话，就相当于是没有去处理它的失败？ 那就回到第一种情况了，那就回到第一种情况了。
这，回到第一种情况。 那我这里不考虑第一种情况，就说你失败了，我也有处理失败？ 你不学了，不学了，我那我也不考了，你都不学了，还考啥？ 我就有有没有处理失败？
有处理失败。 那么有处理失败的话，这个任务还是一样的，看处理的过程。 处理的过程中不报错，它就成功，明白意思吧？ 就是我把这个本来是你有问题的，但是，我这边处理了你这个问题，处理了过后，那你就没问题了，就这么个逻辑来运行看一下吧，是不是它成功了？
那成功的数据是什么？ 还是一样，得益于这个函数的返回值。 你返回什么数据，它就是什么数据。 看没那如果说你处理的过程中又出错了？
你本来你都不不考了，那么这个时候突然有一天，你发现中奖，就是颁奖，就是发发奖的机构跑了，跑路了，发奖。 的机构跑路了，你还得考，还得，发现中奖是一潭是一个镜花水月，还得回来考试。 ，不能用这个例子，我就直接报个错得了，直接报个错，是不是又变成拒绝了？ 就是前一个任务失败了，但是我处理了。
我处理的，我就，如果说我没处理，那我也失败了。 那我关键是我处理的这个错误，处理的错，我就不能认为失败了。 我要看我这个处理过程。 如果说我处理的过程中有错误，那我失败； 处理的过程中没有错误，我成功。
所以说，你始终记住，后边的任务的状态，就是如果说我有相关的处理，我一定要看那个处理的过程，甭管是对成功的处理还是对失败的处理。 如果说你前面的任务成功了，我就看成功处理； 如果说前面的任务失败了，我就看失败处理。 我要看这个处理的过程有没有问题，没有问题我就成功，有问题我就失败，明白这意思吧那么最后一个细节，如果说我的后续处理不是不管是成功还是失败，反正就是我的后续处理返回的是一个新的任务对象，那么新任务的状态和这个数据跟这个任务对象一致，啥意思？ ，这种情况就看一下吧。
如果说我这个后续处理。 比方说，我这里还还用成功，你成功了，成功了过后，我这针对这个的后续处理，我返回的是一个任务对象，new promise，又返回了一个新的任务对象。 那么这个对象的情况跟这它的情况就完全一致了。 这个对象是挂起，这个任务就是挂起； 这个对象是成功，这个任务就成功； 这个对象是失败，这个对这个任务就是失败。
所以说，那这个数据当然就是你调成功的数据，就是你调这个 resolve 的时候的数据； 失败的时候就调这个 reject 的数据，就是原因那么比方说我就这样写。 那么，请问这个任务的状态是什么？ 是什么？ 看，盆地。
为什么是盆地？ 他就成你这样的看，从头到尾再看一遍。 这个任务成功吗？ 成功了吗？
成功了。 有没有后续处理？ 有后续处理，那我这个任务就应该看这个后续处理的过程？ 过程中有没有错误？
没有错误。 那么按理说我这个任务就应该完成，但是我这个任务返回的是一个新的Promise，那么我就要看这个新的Promise，它的状态是啥？ 它就是啥。 而这个新的Promise它的状态是啥？
是不是pending挂起的？ 为什么挂起的？ 因为我这里没有调用resolve，没有调用reject，它的任务肯定是一直是等待的。 所以说，新的任务也是等待，你理解这意思吧？
这就是不是很绕？ 很绕。 其实之所以这么绕，根本原因，还不是 promise 的问题，是因为本身现实世界就是这么复杂。 只是，平时呢没有用一种代码模型或者是数学模型去分析它，都是感性认识，感觉上差不多就可以了。
但是一旦用数学模型或者是这种代码模型去分析它的话，它本身就是这么复杂。 代码都是为了反映现实世界的！ 你看，再来整整个过一遍。 后续处理本身就是一个新的人物，后续处理本身就是一个新的人物。
新的任务的状态有三个情况：你前边的任务有了一种状态，但是，我后边的任务没有处理这个状态。 比方说，你前边的任务在这种情况，你来看，前面的任务拒绝了，但是后边的后边的任务，我前面的任务没有针对这个。 失败做任何处理，那么后边的任务也会跟着失败。 原因跟前面的任务原因一致，这是第一个点。
第二个点，我前面的任务成功了，但是，如果说前面的任务还没有成功，还是挂起的状态，像这种情况，一直挂起，或者是等等了很长一段时间才会成功，就是等这段时间它就是挂起的。 我后边这个任务有没有处理？ 有处理，但是，我它是前面任务是挂起的，那我也只能挂起，像这种情况，跟这个人没关系了？ 第三个情况比较复杂的情况是什么情况？
就是我前面的准任务呢没有挂起啦，已经成功，要么成功，要么失败。 后边呢也有相关的处理，那么我就看整个处理过程，处理的过程没有问题，没有错误。 成功处理过程有错误，失败。 如果说处理完了过后，你给我返回的是一个新的 promise，那么我这个情况呢就跟新的 promise 是一样的好好去梳理一下。
那么接下来，来做一些题。 第一道题，再巩固一下。 看一下。 能不能根据学过的知识，说出这道题的输出结果？
这里边，输出了一些Promise。 以后，你在做面试题的时候，凡是让你看到这个问你输出结果是啥，它输出的是Promise，那么你就告诉他，他主要就问你的是这个Promise的状态是什么，它的数相关数据，比方成功的数据是啥，失败的原因是啥。 他主要是问这个来看一下吧。 这里有第一个任务，起始任务，起始任务是等待一秒钟之后成功。
那么目前？ 你这样来记，这个起始任务目前的状态是啥？ 是 pending？ 那肯定是没有相关数据了。
pending 有什么相关数据针对 promise 一做后续处理，就产生了一个 promise 二。 promise 二的状态目前是啥？ Promise 一是挂起，那么毫无疑问，不管是哪一种情况，你自己去看一二三三个点，不管是哪一种情况，Promise 二也只能挂起？ 我这个东西看都懒得看它，看都不用去看它。
Promise 一是挂起，Promise 二一定是挂起。
然后，再看 Promise 三，Promise 三是哪来的？
是针对 Promise 二的后续处理，就是说，如果说你成功了，我就运行这个。 Promise 二目前是啥？ 是 pending。 那么产生的Promise三针对Promise二的后续处理，它也只能是pending。
它是一条链的？ Promise二为什么是pending？ 因为它要等待Promise一。 Promise三为什么是pending？
因为它等待Promise二。 所以三个一定是pending。 因此，不看最后一句话，前边得到结果一定是三个pending接下来再看。
接下来开始运行哪个回调函数？
是不是运行它？ 一秒钟到了，一秒钟到了过后，会怎么样？ 把 Promise 一变成什么？ fulfilled 数据是什么？
数据是一。 它 Promise 一是不是完成了？
接下来要看什么？
看一下 Promise 二，Promise 二有没有针对它完成进行处理？ 如果说如果说 Promise 二没有针对它完成进行处理，它只处理了。 错误！ 假设是这种情况，或者是这里写的是开启，就是我没有针对它完成进行处理。
那么 Promise 二，那毫无疑问跟 Promise 一一样？ 就是刚才说的一二三第一个点。 但是，这里不是这样子，这里是我有没有针对 Promise 一做后续完成，就是成功做后续处理？ 有有的话，就是把个输出打印一下。
你刚才输出的是 pending。 pending三个pending？ 三个挂起的promise，然后刚现在刚到我这儿了，promise一已经完成了，数据是一。 那么promise二的状态它要取决于针对这个成功的后续处理。
看一下整个过程有没有错？ 这个过程你觉得有会不会有错？ 不会有错？ 它这里输出了啥？
输出了它完成的数据一，所以输出了一，所以整个执行过程中没有错误。 没有错误，毫无疑问，Promise 二也会跟着完成，它只取决于那个后续处理的过程有没有错，没有错它就完成。 完成之后，数据是什么？ 数据它的返回值，data是啥？
data是一一加一等于二，返回二，那么它的数据就是二，明白意思吧那么再看 Promise 三，Promise 二完成了，是不是要运行这个？ 那么，Promise三的状态是不是要取决于这个的运行过程？ 那么运行过程有没有运行过程就输出了？ 解，你看Promise二完成的数据是二，那么二就传过来了？
Promise二的数据传过来了，那么这里输出二？ 返回的是什么？ Undefined。 那么Promise三它的状态就取于取决于这个函数的运行过程。
运行过程有错吗？ 没有错，所以说它也是 fulfill Undefined？ 数据是 Undefined那么这就是输出完了。
然后等待两秒钟之后，就再重新输出状态的话，就输出这么一个状态：for field 数据一，就这样子记录吧，数据一
然后，for field 数据二，然后 for field 数据 undefined运行看一下
你看第一个是不是三个盆地？
然后输出一二 undefined，没问题吧？
这就是这么一个场景。 通过这道题，好去再去梳理一下，那一二三个点怎么去运用到面试题当中那么这些题，可以再改一下，多改一下。 这些题，你让此处恶心你，这其实好得多。 我不是我想恶心你，是因为这些面试题本来就挺恶心的。
一、二、十六这一块就是这个麻烦，但只要过去了就没啥了。 就我多恶心你一下吧，避免以后多虐你多虐你一下，避免以后被面试官男女被我虐其实没啥再来！ 这里，比方说我就随便改一下，把它变成改成k又来说说结果。 ，又来吧！
再来分析一次。 Promise一开状状态是什么？ 状态肯定是pending。 那么Promise二肯定是pending。
就前面这个任务没完成，后边的任务一定是pending，一定是没完成的。 Promise三一定是pending，这个毫无疑问。 所以说一开始输出pending，pending，pending这个不变接下来Promise一是不是完成了？ 完成了就是fulfilled，数据为一。
下面看看Promise二，Promise二有没有针对Promise一的完成做处理？ 没有，没有针对它的完成做处理，所以说Promise二的状态。 也是完成，跟 Promise 一一模一样，数据也是一？
然后 Promise 三有没有针对 Promise 二的完成做处理？
有。 那么输出什么？ 输出完成的数据一，所以说这里会输出一。 Promise 三的状态取决于这个函数的运行结果，运行过程有没有错？
没有，运行过程没有错，所以说得到 fulfilled。
然后，数据是 undefined因此最后是输出一一understand
看一下三个pending，然后输出一，然后输出一一understand再来，再来，你多来几个。 ，这边，我就直接看第二题吧。 第二题其实就说的是这个，我把这个题。 所以最最终输出结果就是这里没有这里没有输出了，那么就是盆底盆底，然后呢一三三，我看。
说一三三前面有些警告，他告诉你有些很多promise没有处理它的错误，明白这意思吧下面看第二题。 第二题，那么最后来解决的问题。 ，第二题呢就是这样子写的，你看，就这就形成一个链式调用了。 为什么能能这样子写？
你刚才不是要一个变量一个变量拿到吗？ 其实本质上是一样的。 你看，就这个题。 Promise一，这是Promise一吧？
这个是不是Promise一？ 是不是可以替换到这儿？ 这个是不是Promise二？ 是不是可以替换到这儿？
不就写成这个样子了吗？ ，实际上可以的。 ，都是用表达式。
这是一个Promise调用认过后认方法，是不是返回一个新的Promise？ 说这个这也是个Promise，Promise是不是不是有开启方法？ 那么开启方法跟认方法本质上是一样的。 刚才说了，之前都说了，所以说它也会返回一个 promise，说这里会继续调用证，这就是这就是一个链式编程，就前面返回的也一以每一步返回的都是一个 promise，所以可以依次写那么请问这个代码返回啥？
输出啥？ ，好，下面分析吧。 这个 promise。 把它叫做 Promise 一，成功没？
成功了吧？ 它一一出来就成功了？ Fulfilled。 数据是啥？
是一。 针对这个 Promise 二，是不是产生了一个后续处理？ 这个 Promise 有个任方法，它进行后续处理。 那么这个任方法会是不是会返回一个 Promise 二？
也会返回一个任务对象。 那么它是成这个新的任务是成功的还是失败？ 那取决于前面那个任务。 前面任务成功没？
成功了，成功了就要进行后续处理。 那么看后续处理，这个后续处理过程中有错吗？ 没错吧？ 没错的话，是不是它也成功？
数据是啥？ 数据它返回的值二，这 promise 二，然后针对这个 promise 二，也有后续处理是个开启，也是有后续处理的。 那么这个开启方法会是不是返回一个 promise 三？ promise 三三的状态是不是要针对？
Promise二进行后续处理，但它只处理失败。 Promise二失败了吗？ 没失败，它成功了。 那有没有针对Promise二进行成功的处理？
没有，我只进行失败的处理。 所以说，Promise三的状态，由于它没有针对成功的处理，所以它的状态跟Promise二一致，就是第一种情况，数据也一致然后针对这个Promise三。 又返回这个 promise，又调用这个任意方法，返回一个什么？ 返回一个 promise 四。
对，返回 promise 四。 promise 四的状态是不是取决于 promise 三？ promise 三成功了吗？ 成功了。
有没有针对它进行后续处理？ 不就在后续处理吗？ 所以 promise 四的状态取决于什么？ 取决于这个后续处理的过程有没有报错？
有没有报错？ 没有报错，没有报错就成功。 结果是多少？ 结果是输，结果返回的结果是 undefined那么输出啥？
那你看输出啥吧。 这个 promise 成功了，数据为一，那么这里是不是就输出？ 它成功之后就输出一，就输出一。
然后返回二，是不是导致这个 promise 得到结果是二？
然后，错误处理有没有错误处理？
没有错误处理，它没有错误，所以这个函这个函数不执行。
然后 then
这边，是不是这个函数要执行？ 这个函数执行的时候，是不是得到 promise 三的数据？ 输出二，输出一和二。 那如果说我这里再把这个题再加深一下，我这里得到 pro，最后，用 setTimeout ，一秒钟之后输出这个 pro，请问它的状态和数据是啥？
看懵了没？ 这个 pro 不就是最后一个方法返回的东西吗？ 不就是个Promise四吗？ 不就是吗？
你调用一个函，你看，比方说这样写代码，这个表达式的结果不就是这个函数的返回结果吗？ 它的返回东西返回个对象，调用这个对象的bbb方法，bbb返回个对象，调用它的ccc方法，它返回个对象，调用ddd方法。 这就是个表达式的值，所以就是promise是呃fulfilled on defined？ ，这是这道题。
下面这道题又来看知识，其实本篇就讲完了。 现在就是要不断的去加深这个印象。 ，看第二题。 又来吧，又来。
这个 promise 把它称之为 promise 一。
然后，它的状态呢 fulfilled，数据呢 undefined然后对调用它的 then，这个 then 是不是返回一个新的 promise，针对这个 promise 一进行后续处理？
所以，称之为 promise 二，它的状态是不是取决于？ 后续处理的过程，因为它有后续处理，所以取决它后续处理的过程。 那么这个处理的过程是不是没看一下有没有错？ ，对，看一下有没有错误。
这个处理的过程有没有错误？ 那说没有错误，好好看一下。 它是针对Promise一的后续处理。 Promise一的数据是什么？
Undefined。 那么也就是Risk是Undefined。 要输出一个Undefined的。 toString是不是报错了？
这句话，这句话是不是会报错？ 那么导致了Promise二是什么rejected？ 原因？ 就是你不能，我就你就不能读取undefind的toString方法，这是它的错误原因，是一个错误对象。
由于Promise二是rejected，所以说导致了Promise三。 这是Promise三针对Promise二的后续处理。 处理什么？ 处理错误。
Promise二是不是有是错误了？ 那么 Promise 三，是不是取决于运行这个函数？ 这个函数的运行过程中有错误吗？ 没有错误吧？
没有错误就是 fulfilled。 ，Promise 三的状态取决于针对 Promise 二的后续处理。 Pro，这是不是针对 Promise 二的后续处理？ Promise 二报错了吗？
所以说这里要对处理这个错误，而处理的过程中也处理 OK 了。 就你有有错不怕，只要改了就行？ 你有错了，但是我处理好了，那就没有错误了。 所以，Promise三这非非有的完成了，数据是啥？
数据是返回结果，三然后？ 这个 Promise四，这是 Promise四。 那么，它就针对 Promise三进行后续处理。 Promise三完成了，那么这就是它运行完成的代码，运行过程中。
没有错误，输出几，输出三，然后 promise 四就得到的结果就是完成。 数据是什么？ Undefined，没有，它没有返回吗？ 看一下，输出三，输出三是肯定的下面看一下得到，这，一秒钟之后我输出这个 pro，它的状态是啥？
它的状态就是 fulfilled，就是这个 pro 四。 Understand? 对，好好去梳理一下。 下面这道题，再看，又来！
我反复那个分析，这样子分析就把它掌握好了。 这个 promise promise 一，这里边既没有调用 resolve，既没有调用 reject，那么这里的逻辑是一样的，逻辑一样，就看它有没有报错。 有报错了，那就是错误，那就是失败的。 执行的过程中，你看这个任务都执行不下去了，是报错了，是执行不下去了，那么就失败，明白这意思吧？
所以说，这里，这个新的任务，这边儿是不是失败了？ 不是这个题。
然后失败的原因是啥？
原因是一个错误对象，没错，一是这么个错误对象。 ，这是第一个promise。 第二个 promise 是针对第一个 promise 产生后做的后续处理。 说，如果说你成功了，我就运行这个。
它成功了吗？ 没成功，那它失败了，运行啥？ 没有运行了的？ 是不是没有针对失败进行后续处理？
那么 promise 二什么情况？ 看一下这个一二三，这三个点哪个情况？ 没有针对它的相关结果进行后续处理，那么它的结果就跟它一一致要看针对 Promise 二进行后续处理，是不是 Promise 三？ 针对 Promise 二的后续处理，那么 Promise 二是不是失败了？
有没有针对失败进行处理？ 是不是针对失败进行处理了？ 那么就看处理的过程，处理的过程有报错吗？ 是不是有报错？
它抛了一个什么？ 抛了一个错误，这错误是啥？ 是不是来自于这儿？ 就这个。
它把它传到这个 error 里边去了，你要针对错误进行处理吧，这就是错误原因，你去处理。 我传给你了，好，那么你结果你把这个错误就重新抛出来了。 所以说，由于它执行的过程中报了错，Promise 三也是 reject 的，数据呢仍然一样。 它报报的什么错？
它的数据又是什么数数据再看 Promise 四，针对 Promise 三进行后续处理，就这一块。 Promise 三是什么情况？ 失败了，我有针对失败进行处理吗？ 没有，我只是针对成功进行处理的。
成功关我鸟事儿，没有意义？ 所以说我这里，promise四也是失败，所以说这个题输出啥啥都不会输出，这个函数运行不了，因为它前面失败了，它只这是成功之后运行的，前面失败了它不会运行。 这个函数倒是会运行，它又抛了个错误，导致promise三也跟着失败。 这个函数运行不了，因为前边儿的失败了，前面这个Promise三失败了，所以说它这个成功不会运行，啥都不会输出。
那如果说问你，最终输最终这个Promise什么状态？ 我就不写了，就这个状态然后，我再在这边再来一个吧。 比方说，我这里，我没有报错，我没有报错。 我这里用 resolve，那这又会怎么样？
由来。 Pro 一完成了吧？ 数据是啥一？ Pro 二告诉我什么情况？
对完成有没有处理？ 有处理。 那么执行过程中报错了吗？ 有报错了，哪里报错了？
这个数据当然毫无疑问是一？ 一传过去了。 这个过程哪页报错了？ 它不是 throw ，throw 才是抛出错误才会报错，它是返回 error 只只不过是一个对象而已，它跟普通对象没有什么本质的区别。
它是就是个对象，你返回了一个对象而已。 所以 promise 是完成的，完成的。 它的数据是什么？ 数据是一个 error 对象。
因此它输出了多少？ 输出了一，输出了这个成功的结果一，然后，完成了返回了。 它的相关数据呢是一个错错误对象？ 它没有抛出错误，它只是返回一个错误。
然后，Pro三它只是针对错误进行处理，对成功有没有处理？
对成功没有处理，所以说Pro三的状态跟那个Pro Pro二是一样的，没错。
然后，Pro四针对Pro三进行处理，就是针对Pro三进行处理
成功吗？ 成功了，成功了就运行这个函数。 运行的过程中，它输出了多少？ 输出个 error 对象二。
然后整个的过程中有没有错误？
没有错误，所以说 plus 也是成功的。 ，数据呢是昂迪泰，因为它返这里返回的是昂迪泰运行看一下，看看。 好好去梳理，好好去梳理。 其实重点就是一二三一二三个点？
这三个点理清楚了，你所有的这一块的面试题都不用怕了。 ，无论他怎么出，因为你要说你把所有的面试题、各种情况的面试题做完，那是不可能的。 他出的题千奇百怪，但是你只要掌握了它的核心原理的话，随便他怎么出都不会出错了。 那最后，下面分析，针对这个面试的这个Promise，平时写代码真的是这样子写吗？
不会，不至于，不至于。 ，平时写代码其实很简单，就是我有个任务，然后，我就对它进行处理，我怎么处理？ 我就说这个任务如果说成功了，我就这样做。 失败了，我就这样做。
为什么可以这样子写？ ，就是这种写法，就是其实类似于这种写法，就成功了，我这样子写，这样处理； 失败了，我这样处理。 明白意思吧？ 那为什么也可以这样子写？
你看吧，如果说它成功了，是不是会运行它？ 那就没问题吧？ 它不会，它会运行它？ 除非它处理的过程中有问题，它就会。
除非它处理的过程中有出了问题，那么就会导致前面那个任务失败，然后就会运行它。 如果说没有问题的话，一般来说都没有什么问题。 就是说，如果说它成功了，是不是会运行它？ 这个没问题吧？
如果说它失败了，我这里是不是没有针对它失败进行处理？ 我这里边是不是只写了一个回调，没有针对它的失败进行处理？ 那么这个任方法返回的新的那个 promise 是不是跟原来的 promise 一样？ 状态一样？
其实平时写代码的时候。 没有去想那么细，包括我，我知不知道？ 我当然知道。 我要跟你分析，分析到头头说道。
但是，我不会去想那么细的。 平时写代码的时候怎么写？ 就是写了个 promise，成功了然后做什么，失败了然后做什么，我就直接这样写完了。 我不会去想，这个 then 返回了一个新的 promise，它的状态是啥？
我不会去这样想的。 我只有做面试题的时候我会这样想。 如果说平时写代码的话，我就按照逻辑来写就行了。 它成功了怎么样？
它失败了怎么样？ 我就这样写，然后还有一些常见的写法，就是我可能成功之后，我有很多的事情要挨着着做，那我就会这样写。 你成功了过后，我先做这个，然后呢再做这个，那后边还有处理的话，我就然再然后呢再做这个？ 每个处理都是一个回调函数，就前边处理完了返回个东西，后边呢接着前边返回的结果进行处理，再后边呢接着上一步返回的结果进行处理，就像下一步下一步下一步不停的处理？
这也是一种常见写法。
然后，还有这种写法：你成功了之后做这个，先做这个，然后呢再做这个
如果说前边处理的有任何一步，有可能它失败了，有可能它的处理过程有问题，有可能它的处理过程有问题，反正只要前边的处理有问题，我统一在后边进行错误处理。 这也是一种常见的写法。 其实平时开发的时候不会脑袋里边不会去想这一二三，这一二三是做面试题的。 平时开发的时候就是按逻辑来写。
然后，然后怎么样？
然后怎么样？
有了错误，怎么样？ 怎么样就写就完事儿了最后，给观察一下回调地狱是不是解决了？ 这代码拷 copy 过来。 还有最后一道这个练习题，一会儿再说。
上面这个函数没变，跟前文一样，所以说不不再说了。 这个函数会返回 promise，你看我现在变变成怎么写了？ 给李建国发消息。 成功，我现在不管，管都不管。
我现在就管失败！ 你失败了怎会怎么样？ 如果说你给李建国发消息了，失败了，别人不同意不同意的话，输出你是你这个结果，别人的回复消息。
然后，我再给王富贵发消息，返回这个 send message 的结果
这个 send message 函数返回的是啥？ 返回的是不是 promise ？ ？ 它返回了，是不是 promise？
所以说这里的返回是不是这里的返回是不是 promise？ 那么也就是说，这个 promise 它的状态跟这个返回的 promise 一致，也就是说后后续的处理就是这个 promise，就是这个返回的 promise。 读的话就这样读，给李建国发消息失败了，打印出他的回复，然后呢再给王富贵发。 ，那么这个这个的任务的状，就现在我鼠鼠标框住这个任务的状态，跟这个函数的返回结果是一致的。
如果说给王富贵发也失败了，接着处理，然后给周聚财发。 如果说这个任务也失败了，接着处理给刘仁勇发如果说这个任务针对最后一个环节，统一处理了。 前边有任何一个环节是成功的，你看，如果说给李建国就成功了，他这个开启不不运行吗？ 这个开启不运行吗？
自己去分析，这个开启不运行吗？ 它就会运行到这儿。 就前边有任何一个，因为前面都没有处理过成功，所以我在后边统一处理，统一处理成功。 上上边前面的步步骤有任何一个成功了，就表示别人同意了，输出。
有任如果说前边第一个失败了，处理的； 第二个失败了，处理的； 第三个失败也。
## 最后一个也失败了，刘仁勇也失败了
还要针对他最后一个进行处理！ 他也失败了，说明说啊就没有任何人同意了。 那么的表白是就失败，就写成了这么一种模式。 你看这种模式里边有回调地狱吗？
有没有回调套回调？ 没有吧？ 虽然说代码看上去还是很多，后边的代码会把它变得很简洁。 现在，就本篇，看上去代码还是比较多。
其实已经比之前要少很多了。 你可以对比一下之前那个“毁掉地狱”这种写法，再对比一下这个，这个要清爽、清爽、舒服很多？ 而且比较好阅读。 给李建国发失败了，给王富贵发再失败了，给周聚才发再失败了，给刘登勇发，全部都失败了，那就全部都失败。
前面有任何一个成功了，运行这个？
然后，其实平时写代码的时候，还真不会去一步分析，这个返回了Promise的啥状态
这跟这个函数的返回结果是一致的，还真不会去这样去分析。 就按照逻辑来写就完事儿了。 ，运行看一下。 ，好像全全失败了？
再来运行一次。 ，最后一个成功了。 ，最后一个成功了再把这个几率调高一点吧，调到零点三，看一下吧你看这一步就结束了。 为什么能结束？
因为给李建国发，这一步就成功了。 这个返回的 promise 就成功了。 开启运不运行？ 不运行。
开启运不运行？ 不运行。 不运行。 那么是不是就直接运行到这儿了？
那么这是本篇的内容。 本篇内容，肯定是有点复杂。 这也是 promise 面试编面试编程里边，就 promise 是 promise 最复杂的这一块，就是面试编程这一块。 我的要求就是你要能看懂这个代码，然后，把练习做完。
对，还有最后一道练习题，看一下。 ，看一下吧。 ，还是一样的分析方法。 第一个 Promise 一状态是啥？
Pending？ 一秒钟之后才拒绝，不是 PendingPromise 二来自于哪儿？ 来自于调用 Promise 一的 catch。 那么 Promise 一是pending，你想都不要想。
Promise 二无论是什么情况，一二三哪种情况都是一样，它一定是pending。 ，针对 Promise 一的后续处理产生一个 Promise 二。 那么 Promise 一都在挂起，都在等待。 你不等待，你要干？
你想干？ 所以说一开始输出这两个 Promise 一定是pending。 ，pending接下来一秒钟到了，Promise 一变成被拒绝了。 数据原因？
原因没写。 On defend然后 Promise 二有没有针对 Promise 一的错误进行处理？ 有，有开启错误进行处理，那么就取决于处理的过程，处理的过程。 有问题吗？
没问题，不报错。 所以说，Promise 二是成功的。 数据是多少？ 是二。
那么两秒钟之后输出 Promise 一还是 Promise 二？ 就输出了什么？ Rejected，Undefined，Fulfilled 二，两个喷嚏，然后那边 Reject 的 Undefined。 二，好，这是本篇的内容。
今天啥都不做，就把这个东西好好去梳理清楚就行了。 多留点时间，就是你学习的过程中，如果说遇遇到了一些瓶颈，遇到了一些难题、难关，其实很简单，你不用在那里抱怨来抱怨去，不要有那么多的情绪，就是时间，花时间就完事儿了？ 你不要想着一两分钟就搞定，那是不可能的。 你就多花点时间，你理解不清楚，你就花两两天； 再理解不清楚，花三天。
总之，就把个坎儿过去就完事儿这就是这几课的内容。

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

**`frontend-interview-promise-master/frontend-interview-promise-master/02. Promise的链式调用/练习题.1/p3.js`**

```javascript
// 下面代码的输出结果是什么

const pro = new Promise((resolve, reject) => {
  resolve();
})
  .then((res) => {
    console.log(res.toString()); // 报错
    return 2;
  })
  .catch((err) => {
    return 3;
  })
  .then((res) => {
    console.log(res);
  });

setTimeout(() => {
  console.log(pro);
}, 1000);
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
- 笔记.md
- 说明.md
- 笔记.md

---

⬅️ 上一篇：[Promise基础](/2026/12/05/duiyi/1708-interview-m04-001/) ｜ 下一篇：[Promise的静态方法](/2026/12/05/duiyi/1710-interview-m04-003/) ➡️ ｜ 返回模块 ｜ 所属合集
