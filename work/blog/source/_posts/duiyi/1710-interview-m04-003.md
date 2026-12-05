---
disableNunjucks: true
title: "Promise的静态方法"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "04 Promise"]
---

# Promise的静态方法
> **合集**：笔面试专题 ｜ **模块**：04 Promise ｜ **阅读**：约 38 分钟 ｜ **篇目**：1710 / 2037


# Promise 静态方法（面试考点梳理）

Promise 的笔面试题里，**静态方法**是高频出题点：给一段代码问输出顺序、问结果数组的形态、问失败时能拿到什么。本篇按考点把六个静态方法过一遍。

## 速记表

| 方法 | 成功条件 | 失败条件 | 成功数据 |
| --- | --- | --- | --- |
| Promise.resolve | 直接完成 | — | 传入值 |
| Promise.reject | — | 直接失败 | — |
| Promise.all | 全部成功 | 任一失败（立即） | 按传入顺序的数组 |
| Promise.any | 任一成功 | 全部失败 | 最先成功的那一个 |
| Promise.allSettled | 全部已决 | 永不失败 | {status, value/reason} 数组 |
| Promise.race | 最先出结果者成功 | 最先出结果者失败 | 最先出结果的数据 |

## 高频考点

**考点 1：all 的汇总顺序**。结果数组**按传入顺序**排列，与哪个任务先完成无关——答错这一点基本直接挂。

**考点 2：all 失败即短路**。任何一个任务失败，整体立即失败，且**只拿到那一个失败原因**（百米短跑记录员：一人摔倒转身就走）。

**考点 3：allSettled 不可能失败**。它只有挂起和成功两种状态，结果每项是 `{status: 'fulfilled', value}` 或 `{status: 'rejected', reason}`。

**考点 4：any 的 AggregateError**。全部失败时错误是 **AggregateError 对象**，错误数组在 **err.errors** 属性上。Node 版本低时 any 不存在。

**考点 5：race 的"失败也算结果"**。race 不是"谁先成功用谁"，而是"**谁先有结果用谁**"——最先出结果的任务如果失败，整体就是失败。

**考点 6：resolve/reject 的来源**。`Promise.resolve(x)` 等价于 `new Promise(resolve => resolve(x))`，reject 同理；多见于测试、框架源码。

## 代码题模板：fetchStudents

`fetchStudents(page)` 随机成功（返回学生数组）或失败，四道经典题：

```js
// 1. all：1~10 页按序合并
Promise.all(new Array(10).fill(1).map((_, i) => fetchStudents(i + 1)))
  .then(d => d.flat()).catch(err => console.log(err));

// 2. allSettled：失败页跳过
Promise.allSettled(new Array(10).fill(1).map((_, i) => fetchStudents(i + 1)))
  .then(rs => rs.filter(r => r.status === 'fulfilled')
                 .map(r => r.value).flat());

// 3. any：任一页成功即可；全失败打印 err.errors
Promise.any(new Array(10).fill(1).map((_, i) => fetchStudents(i + 1)))
  .then(d => console.log(d)).catch(err => console.log(err.errors));

// 4. race：最先有结果的输出
Promise.race(new Array(10).fill(1).map((_, i) => fetchStudents(i + 1)))
  .then(console.log, console.log);
```

把六个方法的语义和这张速记表记牢，Promise 静态方法的题基本绕不倒你。


## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

后面说，这个我上课的时候举的那个东哥的那例子，都是开玩笑，都是为这个把这个知识呢讲的透彻一点，讲的有趣一点。 这并不代表它是真的，你因为我这个课呢还是要说清楚。 有些把它当真了，也并不代表我的价值观。 反正就举例子，瞎举例子，声明清楚，不要拿这个来说事儿。
说明清楚了，就可以接着来了。 是个连续剧，他又遇到新婚的问题了。 之前表白，可能成功了，已经开始在一起过日子了。 这个时候，出门，他给呢交代了几个任务：，你把我饭给我做了，衣服洗了，然后，卫生给他打扫了，就这么三件事儿。
那么这三件事儿，不需要亲自去做，但是你要去操作一下，比方你做饭的时候，谁还去亲自做饭？ 都交给电饭煲？ 洗衣服呢是交给洗衣机，那打扫卫生呢交给扫地机器人儿，但是呢你要去操作？ 而且呢他去完成这些事儿呢需要一段时间。
呢她就有要求，你把这些事儿做了，全部成了，你给我汇报一下，都成了，没问题了。 ，如果说有失败了，你要给我汇报一下，到底怎么回事？ 你为什么干不成？ 回来要不要跪键盘？
这些事情？ 要汇报一下。 那么，在做这个事儿的时候，他就有两种选择。 第一种，就像以前表白的样子，前面那件事儿完了之后，我再去做后边的那件事儿。
那么，在这个例子里边，显然不合适。 比方说，你开做电饭就是做饭的时候，你把电饭煲打开，它要做一个小时，你就在那里等一个小时，没必要吧？ 让它去做，然后，你就自自己去做别的事儿，比方说。 打开洗衣机，把衣服扔进去，然后，它，打开扫地机器人儿，让它去干活？
## 最后，来收结果就完事儿了
因此，在这一次跟之前的表白那个场景就不一样了。 这一次，他决定为了最大程度的节约时间，他把这些任务呢同时进行，最终呢把结果汇总。 比方说你做饭，按了过后你就不管了； 洗衣机衣服扔进去不管了； 扫地机器人儿打开之后不管了。 让这些他们自己去做，做完了之后，他总会有个回馈。
比方说，他做了一个小时成功了，他做了一个半小时失败了，他做了两个小时成功了。 那么所有的任务加起来也就是两个小时？ 同时进行，完事儿之后，把最终的结果呢来汇总。 两个小时过后都完了？
那你第一个成功了，第二个失败了，第三个成功了，那么这样子呢就把它做一个汇总消息。 其实这个汇总，也可以把它看成是一个任务？ 它要等其他的任务都完成之后，那么这个任务才能完成，这就是汇总。 从代码的层面来表示的话，下面有一段伪代码。
比方说，我这里写了三个函数，一个是 cook 做饭，你自行看一下吧。 这个函数也没什么复杂的，返回一个 promise？ 一个任务，然后，等了两两秒钟之后。 有可能翻译OK，有可能呢失败。
洗衣服一样的，等了二点五秒，有可能成功，有可能失败。 打扫卫生一样的，等了，这里等多等一会儿吧，等了三秒钟。 那么它有可能成功，有可能失败？ 我就写了这么三个函数。
那么接下来的要求是，你如何利用这三个函数，让这些任务同时进行？
然后最终，又可以汇总成一个结果
其实同时运行它并不难。 下面分析，同时运行这些任务它并不难。 来再写个 JS，把这三个函数扔进来。 ，我这里呢把它折叠一下，都不用去看它怎么去实现的。
总之这三个函数就是三个任务。 那同时运行非常简单，第一个函数调用它，第二个函数调用它，不就同时进行了吗？ 我又没有是，我又没有说第一个函数的后续处理中去调用下一个。 ，swipe？
不就同时进行了吗？ 运行，你看是不是同时进行了？
然后有些失败了，有些成功了？
这不就同时同那如果说要串行怎么办？ 就像之前表白，上一个结束之后再运行下一个，那该怎么写？ 比方说先做饭，做饭完了过后，后续处理？ 我再去什么洗衣服？
后续处理我调用what型这样子，有些看不懂了？ 那这样子这不是？ 就能看懂了，要返回吗？ 那嵌套函数是不是返回可以直接这样子写？
你做饭做成功了，然后，我就去洗衣服，返回一个 promise如果说洗衣服洗完了之后，我再去打扫卫生？ 这不就是串行吗？ 就是串行！ 你看，先做饭，做饭完了过后再洗衣服，洗衣服完了之后，再打开扫地机器人，对，扫地机器人好，然后失败了。
这就是串行。 那同时进行，就非常简单，我不用在后续处理边处理，我直接就调用了？ 先去做饭，再去洗衣服，再直接打扫卫生。
然后至于做饭的后续处理，我这里没管； 洗衣服的后续处理我这里没管； 打扫卫生的后续处理我没管
这样子符合要求吗？ 这样子，倒是可以让他们同时进行。 但是我怎么汇总？ 问题是我在哪里写汇总代码？
请问你，你帮我写一下，你我在哪里写汇总带吗？ ，你说可以在这里写，这里写你咋写？ 你怎么知道？ 这个时候你怎么知道他成功了？
他什么时候成功？ 他什么时候成功？ 他什么时候成功？ 哪个什么时候失败？
是不是都不知道？ 那你说我在这里写可以吗？ 我在这里写的话，我只能说我知道做饭成功了，做饭失败了。 但是其他任务？
成功还是失败？ 我也不清楚了？ 所以这个代码，就造成了一些麻烦。 那么这些麻烦怎么解决？
就本篇学的知识，就静态方法。 静态方法呢这一块知识特别简单。 前面的东西理解后过后，这个静态方法就是其实很轻松的。 就是 Promise ，它是个构造函数，它给提供了一些静态方法。
什么叫静态方法？ 就通过这个 Promise 函数可以直接调用的方法叫静态方法。 我之前也讲过？ 这就是个静态方法。
那么它有哪些静态方法？ 给观察一下。 第一个静态方法 resolve，表示的是。 直接返回一个完成状态的任务，啥意思？
我给观察新开一个解释，就是说这个 promise 你调用这个 resolve 里边随便写个数据，任务完成之后不是有个数据吗？ 你直接写个数据，它就会返回一个任务，这个任务，它就直接就是完成状态，就这么简单。 它就这种写法就相当于是个咋写的？ 就相当于是你这样子写的，你有一个 promise，然后？
然后，调用它的 resolve，一，这里它 resolve 就这么简单，就相当于是这句话。 其实这个函数它本来实现的方式就是这样子实现的，所以说，没什么好说的？ 它就给你提供那这样子写呢方便一点。 那说这个方法有啥用？
其实这个方法对平时开发来说没什么用，有的时候就做一些测试，或者更加更多的是出现在面试题里边。 ，以后，你学到一些框架，分做一。 如果说你想是深入的去理解一些框架的源码的话，有些框架、第三方库，他们的源码里边儿有用到。 我这里呢不去详细展开了。
总之跟你应平时写代码关系不大的。 当然，你成成为一个资深的前端开发工程师的话，可能跟你就有关系就比较多了。 但现在吧，跟你没什么关系，就是这么一个东西然后，reject这个方法就相反，它返回的是一个拒绝状态的任务，就失败状态的任务。 那么，就比方说这里写个 reject，里边写个就里边就是失败的原因。
它就返回一个 promise，它是它直接就是拒绝状态。
然后，原因就是一？
传的什么就是什么，非常简单。 你这里边就相当于是相当于是这句话就相当于是什么？ 就相当于是 new 这个 promise， resolve reject，那么这里 reject，一就相当于是这样写的？ 是一样的这是前两个。
静态方法，这个静态跟静态方法，以后去做一些演示的时候可以用一下，也非常简单，就直接返回一个 promise。 后边四个呢是需要一点理解的，因为后边四个东西细节其实蛮多的，但是不需要记，要去理解，理解清楚了过后，理解你只要理解了这个含这些方法的含义，你把含义理解清楚了，那么它的细节，你都可以通过逻辑去推。 比方说这个方法叫 all，里面传一个啥？ 传一个任务数组。
啥意思？ 比方说，我可以这样子写，promise all 里边传的是啥？ 是一个数组。 数组的每一项是啥？
每一项就是个 promise。 比方说，是不是可以这样子写，promise result？ 那你看，这个是不是第一数组的第一项？ 第一项是不是个给它的是一个 promise？
那当然说，有些必须要，我也不知道为啥，有些他必须要变量，他不用变量，他就是代码就看不懂了。 ，一定要用这种方式把变量再放过来。 ，我都有啥？ 我都不知道有啥区别。
总之这是个 promise 吧？ 刚才演示过？ 一个是个完成的 promise，当然你是不是可以有拒绝的？ 也可以有拒绝的？
promise reject ？ ，这是不是数组的第二项？ ，有连这个都看不懂，他一定要把这个数组呢放到一个变量里边儿，然后把数组再传过来。 ，我也不知道有啥区别。
反正就是给他一个数组，你给怎么给无所谓的，他每一项你怎么写无所谓的，总之得是 promise ，每一项，这不一样？ 有啥区别？ 总之你给他传一些 promise 进去，这个数组里边有会有些 promise 传进去。 这个 all 这个方法，它会返回一个新的任务，就这个，它会得到一个新的任务。
关键要找了就是这个任务什啥啥时候是挂起，啥时候是完成，啥时候是失败？ 二是什么意思？ 全部，一个都不能少！ 你所有的任务必须要全部成功，我就成功。
就这个数组里边有很多任务？ 一起去做，一起去弄。
然后，你只要全部成功了，那我就成功了
比方说，我这里写个一二三，result，三个任务是不是都是完成的状态？ 我给他传了三个任务，三个任务都是完成的。 那么这个 promise 就是完成的，就这么简单你看，直接看帽子。 一秒钟之后吧，输出一下。
说，那为什么刚才都是平顶？ 我之后再说。 是不是完成的？ ，完成的数据它为什么是一个数组？
你想这个道理，一个都不能少，是不是要等每一个任务全所有的任务全部完成？ 完成了过后，肯定不止一个数据，是不是有很多数据？ 它有一个，它有一个，它有一个。 那么他就把这些数据呢合并成为一个数组。
所以说，如果说你针对这个 promise 做后续处理，你该怎么写？ then 做后续处理，result。 那么这个 result 是啥？ 不就是这个数组吗？
它这个数这个 result 就是把这里边的所有的 promise 完成之后，所有的完成的相关数据汇总之后得到的结果，是不是？ 它必它叫一个不能少，all 就是全部，一个不能少，全部都必须成功，那我就成功。 那如果说这里边的 promise 有其中一个 promise 是挂起，它既没有成功又没有失败，那是这种情况。 像这个 promise 是不是一直挂起的？
那么像这种情况，那么请问这个 pro 什么状态？ 那肯定就是挂起。 你看现在这个函回调函数还能运行吗？ 不能运行了。
然后再看一下，它一什么叫一个不能少？
你自己体会一下。 一秒钟之后输出一下这个 promise 的状态。 就是pending？ 它必须要全部成功，它才能成功。
一个挂起，它就全部，它就挂起。 那什么时候失败？ 只要有一个失败，它就失败。 那比方说吧，我这里呢把其中一个失reject，那么这个promise什么状态？
这个promise，那它就是失败你看是不是reject的？ 数据是什么？ 数据是二。 ，那有奇了怪了，那你成功的时候不是把数据汇总了吗？
失败的时候为什么不汇总？ 你自己想那个逻辑吧。 只要有一个失败，我就失败了，啥意思？ 比方说有十个人短跑百米，只要有一个人摔倒了，整个任务结束了，不再玩了，玩不下去，不用玩了。
那我就比方一个记录员，他就看所有的成功了，我就把每个人的用时记录下来。 只要有一个人失败了，我转身就走。 那比方说，跑到中途有一个人摔倒了，说有一个任务失败了，他转身就走了。 那么剩下的人还可能还没跑完，他看不看，看都不看了。
所以，他怎么汇总？ 他没法汇总，他只知道失败的那个人，他能够百分之百确定的是失败的那个人的失败原因是二，其他的人不知道，因为我这里写的是任务立即完成？ 但是你给的任务，他不一定是立即完成的，他可能是正在挂起的，他也说不清楚。 所以说他只能他失败的时候，他只清楚是。
失败的那一个的原因，看到一个失败了就OK了，就走了。 这就是为什么失败的时候只有一个数据。 所以这个东西要通过现实世界，就是通过正常的逻辑去推。 你去背是没用的，背不住的。
这是all，然后any以后会举一些实际的例子。 any返回一个也是一样，返回一个任务。 它什么意思？ 它指的是。
只只要有一个成功，是不是相反的？ or是所有的，nd表示任何一个。 只要有任何一个成功了，那我这个新的任务就成功了。 那思考一想，开动你的脑袋想一想，这个任务它想一秒钟之后它是成功还是失败？
是不是成功的？ 为啥是nd？ 只要有一个？ 我不需要全部，我只要一个就行了。
弱水三千，我只取一瓢？ 这瓢的好。 那么这里只需要有一个任务成功就行了。 那这里成功了两两个，那够了，绰绰有余了？
我只要一个，一个成功就OK。 那么，这是第一个问题，他一定是成功了，这毫无疑问。 那么关键是，他成功的数据是啥？ 你告诉我是第是几个，是一个数据还是多个数据？
多个数据是数组，是一个数据还是数组？ 按逻辑来说，是不是应该是一个数据？ 为什么 n 你就是任何一个成功就行？ 也就是说，他成功了之后，其他就不用看了，是不是只得到一个能确定的，就是那个成功的那个数据？
谁先成功，他也不一定知道。 我这边写的，就是因为按照顺序他是成先成功的？ 所以得到的数据，应该是一。 来？
上面是 n 你是哪？ n 你。 Promise any is not a function. ，这个地方，我跟说一下，这个函数是存在的。 他说这个函数不存在，这个函数是存在的。
出现这个错误的原因，是因为我这边漏的版本有点低。 因为我这边用这个 run code 运行，它不是在浏览器环境里边运行的，是漏的环境里面运行的。 我说漏的环境版版本有点低，它这个函数还没有，我把它换到浏览器浏览器里边就没问题了。 是不是得到二？
fulfilled一？ 完成一，是不是有一个完成？
## 首先它完成，那得到的结果就是一
当然，实际情况里边，我这里用的是就是马上就得到的是一个完成的promise，完成了任务。 但实际情况里边，这些任务呢都需要经过一段时间。 这是关于这个点，这是n例。
然后像那么什么时候失败？
全部任务失败，是不是跟上面刚好相反？ 全部任务失败就失败？ 没有一个任务完成，那就失败。 比方我这里全部都是被拒绝的，是不是全部都失败了？
那么请问，全部都失败了，他肯定失败了。 相关原因是单个数据还是多个？ 是不是多个了？ 因为他能够确定的是全部任务都失败了，这是百分之他失败的时候，他一定是全部任务都失败，所以他会把全部任务失败的原因都汇总。
到浏览器里边啊这边，这里已经刷新，刷新了一次啊你看这里，你看是不是得到了是一个数组？ 它封装到一个对象里边了。 下面分析吧。 ，这边用catch，catch，看一下打印一下这个result。
这里就只能套理论暗器，六个环境里边现在没有。 打印一下，我这打印出来啥？ 开，catch，console，log，失败，这样打印一下，再来。 ，得，他得到的是个对象。
这个对象里边有个属性叫 errors，它有一些错误消息。 错误消息就是它给封装了一下，所以要得到所有的错误，要得到它的点 errors，要这样子写。 浏览器里边，小心！ 你看失败这是关于这个 any，好看一下有没有别的函数？
还有 all settled。 那么这个又是什么意思？ 它也是一样，返回一个新的任务，给它传一个数组。 它表示说，全部我不一定要全部成功，反正全部都得有结果。
什么要有结果？ 已决。 什么叫已决？ 还记得吗？
啥叫已决？ ，跑下去了。 我前文的那个资料，已经删掉了。 就是那张图，还是把找一下吧。
我找一下前文的那个图。 在，结实，破裂是基础，就这个图，看见没？ 就这个图。 只要你是已决，就是表示有了结果，你不一定是成功，它有可能失败，有可能是成功，无所谓。
只要你有结果，你不是挂起就行了。 任务数组中所有任务只要有了结果，那么我这个新的Promise就成功。 这种情况下是不可能有失败的。 你想一想这个道理，有没有可能？
这个逻辑下有没有可能这个失败？ 它不可能失败的，无所谓，我不管你这里边Promise是成功还是失败，无所谓。 你只要有结果，全部只要有了结果我就成功了。 那如果说一直没有结果？
一直没有结果，它就挂起。 就它只有两种状态，挂起和成功，它不可能有失败的。 比方说，我给观察一下吧。 比如说，有些成功了，有些失败了。
然后，这里用的是 all settled
## 首先看一下它最终的状态，是不是它成功了？
它的数据，有点意思。 它也是汇总，它跟那个 all 也是一样。 all ，它只管成功的？ 所以说只把成功的来汇总。
那么但是 all settled ？ settled 什么意思？ 就是已决的意思。 我只要保证所有的完成，就是有结果就行了。
那么这个结果，是有可能有成功，有可能有失败，所以它汇总的信息呢要比较详细一点。 比方说，像第一个，它对应什么？ 它对应的是第一个 promise，它就对应这个结果。 它的状态呢是第一个 promise 的状态是完成了，值呢是一； 第二个 promise 的状态呢是拒绝的，那原因呢是二； 第三个 promise 状态是完成的，值为三。
自己就对照着看一下。 是不是这个道理？ 所以它得到了还是一个汇总结果，数组。
然后，这个汇总结果比较详细，每一个呢是一个对象
它这个对象呢就告诉你，它这个 promise，每一个 promise 它最最后的情况是什么？ 它都有结果了。 如果说其中一个 promise 一直是挂起的话，那么它就一直挂起。 这就是 all settled再下一个 race，race 的话就是比赛？
看谁？ 先有结果，我不管你是成功还是失败，只要你有结果，我就我的结果呢就跟你一样叫 race ，看谁先有结果。 那么由于这里，每所有的所有的 promise 啊都是立即完成的，立即结束的，所以说这是成功的，这是失败的，这是成功的，那么它就会按照顺序，第一个是成功的，那么这个就是成功的，明白的意思？ 下面分析吧。
第一个是成功的，那么最终，他就。 这个 promise 就是成功的，第一个的数据是一，那么它的数据就是一？ ，当然我这边都是立即完成的，所以它取第一个。 但是实际情况下，这里边的 promise 完成的时间是不确定的？
有可能它需要一秒钟完成，有可能它需要三秒钟，有可能它就立即完成了，那么就取的是它。 谁先完成竞赛？ 谁先有结果就用谁的。 那么如果说第，如果说谁，比方说他第一个是先失败，那么就用，那么他就失败了。
他就失败了。 数据原因，跟他的失败原因是一样的。 就谁先成功，他就成功； 数据跟他成功的一样，谁先失败，他就失败。 就这么个意思。
就找第一个有结果的，这就是race竞赛这就是Promise里边的所有静态方法。 那么平时用的话，灵活运用。 其实平时静态方法都用的不多，有的时候会用到。 下面呢有一个有些练习题，把练习题做了之后，再来看那个例子。
这里呢有个函数，这个函数的作用，当然这个函数是我模拟的，模拟一个网络通信，说你给我一个页码，我就能从网络中获取这个页码的一些学生数据来用一下吧。 这个函数你自己有兴趣的话可以看一下，就写了一些模拟的数据，没兴趣的话就不用看了，无所谓的。 用的其实也是学过的知识，只是有点绕而已。 比方说我传一个一，表示获取第一页的学生，它给你返回了啥？
返回的是Promise。 你看这个注释已经打的很清楚了。 返回的 promise 应该怎么用？ 所以后续处理，你给我获取学生，那么你那么这是一个任务，这个任务完成之后是不是拿到一些学生数据？
比方说的 data ，或者是 students，输出一下这个学生数据。 students，运行。 ，它这里需要一段时间。 ，它这里报错了，说明啥？
他告诉你网络错误，获取第一页数据失败。 他觉得他有可能会有错误，其实我都是模拟的，我用一个随机数来模拟。 比方说到这边，我就给他注册两个吧。 catch，error，那到底是什么原因失败的？
你给我说一下。 等了一段时间，是不是拿到一拿到一个数组？ 这个数组里面，我其实学生我做的很简单，一个是学生编号i d，一个是学生的姓名，我就用这种方式。 反正就是模拟，来模拟一个网络通信有这么一个任务，得到一个学生，然后，拿这个学就是可以去获取某一页的学生，成功就拿到这个学生的数组，失败呢就拿到失败的原因，明白吧？
这是个这个函数接下来要利用这个函数来做一些练习。 第一个练习，你可以自己尝试去做一下。 获取一到十页的学生，就我十十页的学生都要获取。 那么最终获取到了过后？
按照页码的顺序合并成一个数组。 任何一页的数据获取出现错误，则任务不再继续，打印错误消息。 这啥意思？ 就是说我这边，我可能一下子不不要一页的拿，我一下子去拿十页的学生，然后同时二三四五六七八九十，我同时从网络上去拿十页的学生。
所以，我一开始要调用这个函数几次？ 是不是十次？ 那么比方说中途有某一页错了，这拿第五页的时候错了，那么剩下的数据不要了，任务不再继续，无所谓了，不要了，我就跟打印错误消息就完事儿了。 那这道题怎么做？
我就问你，这是几个静态方法？ 你觉得使用哪一个？ 那一个看，这几个不要，这两个就不用看了。
## 首先是 all， all 是什么意思？
全一个都不能少。 这个是不是一个都不能少？ 你甭管它后边干啥了。 我要获取十页这个任务，是不是一个都不能少？
必须要全部都达到，全部都要成功？ 一个都不能失败，失败一个我就没法继续了。 是不是就应该使用 all？ 那就是用。
Promise all，这里边传啥？ 传一个任务数组。 这里是不是有很多任务要获取十页？ 那么就传一个任务数组，那这个任务数组怎么写？
所以写推荐几种写法。 第一种写法，就是你拿一个数组，十页，这个写法你懂的？ 我调用这个函数十次，五、六、七、八、九，现在用这种最笨的写法，最笨的写法也是最好理解的。 所以每调用一个函数，这个返回的是什么？
返回的就是个Promise。 如果说你连这个都看不懂。 ，那我就没办法了。 那你可能只能这样子写了，因为有些我也不知道为啥，他一定要用变量，不用变量他脑袋是懵的。
拿到第一个 promise，拿到第二个 promise，这里写 p 一，这里写 p 一，写这儿，然后一共写十个，这里写 p 一 p 二 p 三 p 十。 ，那我就不讲了。 这种写法，如果说你一定要用这种写法写，你就去写这里，得到一个数组，是不是数组传递来？ 我也不知道这个是任务，每个任务是不是说第一个任务就一定先完成？
那也不一定。 你看我这里，为了说明这一点，我都把时每个任务等待的时间都是随机的，我都不知道它什么时候完？ 所以说不一定是哪个先完成，但是它最终汇总的结果一定是按照这个顺序来汇总这个是不是个 promise？ 那么对这个 promise 进行后续处理。
如果说这个 promise 成功了，说明啥？ ，说明啥？ 说明是不是所有任务都成功了？ 那么换而言之，如果说这个 promise 失败了，是不是只只能说明其中一个，至少其中一个失败了，其他是不是失败？
我不知道。 来，你看一下吧过去是不是有一个失败了？ 第三页数据失败了，那么这个任这个事情是不是没做了？ 不用做了再来看。
第五页数据又失败了。 来，我把几率调低一点，这个几率有点高，失败的几率再来。 十个好，你看，最终的汇总的结果，你看这个 results，一个很大的数组。 这是第一个任务完成的，这是第二个任务完成的数据，第三个任务完成的数据，第四个任务完成的数据。
然后它的格式就是这样子，它的汇总结果是这样子，是一个数组？
第一个任务完成的数据是不是一个也是个数组？ 一个学生吗？ ，第二个任务完成的数据是不是有很多学生？ 第三个任务完成的数据是不是获取到第三页的学生？
那么我要按顺序，就是我要把这个数组展开，是不是要把里面每一个数组展开？ ，我这介绍一个方法，要把数组展开，因为要把这种格式的东西展开其实非常简单。 给观察一下吧，比方说我有个数组，这个数组里边第一项又是一个数组，第二项又是一个数组，第三项又是一个数组。 我要把这个要展开，其实就把这个调用这个数组一个方法叫 flat，返回的就是有一个展开的数组，有这么一个 API ，之前没有讲，那这个顺便说一下，它就把这个数组里边它的子数组给它展开所以说这边呢要做了什么事情？
来，完了，好看一下吧你看是不是得到了按顺序了？ 这个按顺序，它不是说它一定是他先完成，他再完成，他再完成，不是的。 他有可能是他先完成，然后，他再完成，然后他再完成。 但是他最终汇总的时候，他会一定会按照你给他传入的顺序来进行汇总，他会自动给你按照传输的顺序来汇总，这个不用担心这第一道题，第一道题说这里写的有点恶心？
所以说我写代码的话，我肯定不会用这种写。 那如果说要获获取一到一百页，那你咋办？ 所以有些就开始想到，是不是用循环？ 每一次循环往里边加一个，除了用循环之外，还可以用这种方式来写。
不是有十页吗？ 创建一个十的数组，然后呢用个 fill，随便 fill 一个东西，把数组的每一项填充一个东西，你自己看。 六一个，六一个二位，十个 fill，每一项填充随便填充一个，全成个一随便。 那么是不是得到十个一的数组？
那么对这个数组，在使用 map 映射？ 映射是不是又这里要传一个函数？ 函数的第一项是不是数组的每一个每一项的值？ 第二个函函数的第二个参数是不是下标？
返回啥？ 返回 i 加一，下标加一。 你看是不是得到一一到十的数组了？ 第一个我也不不需要它每一项，每一项是啥无所谓，我只是把下标加一作为它数组的项。
那么，你看第一项是不是表表示页码一？ 第二项表示页码二？ 那么这个，你看我这里可以这样写，这个是不是就这个数组？ 就这样的一个数组。
针对这个数组，我在干？ 在用 map 映射，再继续映射。 啊，其实我这里都不用两次映射了，其实就在这里可以映射了。 这个 i 加一。
其实就已经是下标加一了。 数组的第一项就是一，数组的第二项就是二。 如果说你实在看不懂的话，我就再来一次演示。 对这个数组再来一次演示，那么就是每一项我就把它当成一个页码。
返回的是什么？ 返回的是 fetch student page。 这样子的这个数组返回的是不是就是个 promise 的数组了？ 输出一下 promise。
看一下，这样子到底是不是一个 promise 的数组了？ promise 也是对象，你不要把它讲的那么神奇。 给我一个页码，返回的是这个函数的返回结果。 这个函数的返回结果不就是Promise吗？
于是把每一个数字映射成了一个Promise。 ，当然了，你其实这个两个Map呢也没有必要。 你其实在这里fetch是丢的一次，到这里i加一加上就完事儿。 那你说说，我要有一一百个学生？
这里写个一百就完事儿，循环都不用写，效果是完全一样的。 十秒钟，对，不不一定是十秒，OK这是第一题，把这个保留着。 下一道题，获取一到十页的学生，不用写了，然后按照页码的顺序合并成一个数组，一样的？ 如果某些页码的数据获取失败。
就不加入该数据即可，是不是跟之前不一样了？ 跟之前用的 all，只要有一个失败，任务都没了？ 就直接打印失败原因就完事儿了。 但是现在不是，你失败是失败你的吧？
我就是那一页不要了，然后你第五页失败了，我第五页不要了，我就合并的时候就一二三四六七八九十？ 如果说第三到三和五页都失败了，那就一二四六七八九十？ 我就这样子。 I don't need you. Failed, I don't care. Then look at which one to use. Failed doesn't matter. Just you need to have results, right?
All settled, right? This is just you. All tasks in the group have been resolved, right? You can't, you can't say a task hasn't been completed yet. You're done, no. All tasks have to be completed, all have to have results. You may have failed, you may have succeeded. I don't care. I just need to succeed. So we can use promise or settle here. 把这个数组传进去，这么多任务传进去那么我看一下结果。 我这里不用开启了，因为这个是不可能失败的。
刚才说过了，这种情况是不可能失败的，所以说我这里看看结果就行了，看result出的结果。 ，你有可能中间有失败，有可能中间有成功，无所谓。 你看，status有些他第一个成功了，得到了得到了一个数组，这个学生对象的数组。 第二个成功了，得到学生对象的数组。
第三个成功了，第四个也成功了，第十五个，第六这个是第几个？ 第六也失败了。 第七个成功了，第八个成功了。 所以说，是不是这里只需要成功的，失败的我管都不管，我只需要成功的，那怎么办？
，之前学过的一些数组 API 拿出来用了，results 是 filter 对这个对象进行过滤，filter 什么来着？ 我只要啥？ 我只要那个成功的，就是它的 status 是不是要等于 fulfilled？ fulfilled 表示成功？
这个是表示失败。 我只要成功的，这样子会是不是返回一个新数组？ 这个新数组是不是就只有成功的？
然后我针对这个新数组，我再来 map
先来看，一步来。 袁总，你可能稍微快一点就有点招不住了。 输出一下。 那么这里，我把失败几率调高一点。
零点三，那么很多就可能会导致大面积的失败。 那么这样子一过滤，你看这个 results 里边儿是不是只有成功的？ 一、二、三、四、五、六、七，只有七个？ 有三个失败了，零点三还是蛮合适的？
百分之三十的几率，所以只有七个，我就只拿到成功的。 我拿到成功的时候，我不要我不要这个对象，我要它里边的每这个数组？ 所以说此处个映射，这是一个数组，我继续映射它。 ，把每一项 item 每一项，我只要什么？
只要它的 value？ 其其他个属性我不要了，我只要它的 value。 你看一下这样得到的结果，那你看是不是又形成了那种格式了？ 是不是又形成了格式？
为什么不是从一开始？ 因为第一也失败了？ 对这个种格式，再来 flatten 排平。 这个 flat 意思就是平面的意思，把这种有深度的数组结构把它拍拍扁，形成一维数组。
这不就是这道题的结果吗？ ，有些页码是缺失的，比方第六页，第六页六开头的就没有，九开头的也没有？ 这就是这道题用 all settled下一道题，获取一到十页的学生，你可以都可以先自己先尝试着做一下。 获取一到十页的学生打印最先获取到的数据，注意它的描述。
如果全部都获取失败，则打印所有的错误消息。 你觉得是哪一个？ 什么叫打印最先获取到的数据？ 就是我只要那个第一个成功的，就是任意一成功，我不管你是哪一个，只要你成功了，我就OK了。
我只剩我就把你打印出来，全部失败，我就打印所有的错误消息汇总。 所以说我这里不怎么写，promise any promise。 如果说成我这边成功了，说明有一个学生有一个学生获取到了，那我就打印这个学生，打印最先获取到的数据就完事儿了。 你看一下，只要有一个成功，他又遇到这个问题。
我看一下，我在这边直接运行了，是的，P点解释，漏掉，不行，这个漏掉里边还没有这个NP方法，那我只能这玩意儿只能在浏览器里边运行了。 ，我怎么又跑到练习题里边去写了？ ，一会儿把它弄出去。 我只能在浏览器里边运行了，知道是不是？
发现第二页先成功？ 那么得到第二页的，那不一定的。 哪一页先成功不一定的？ 现在是第三页先成功？
再刷新！ 现在是第一页先成功，这说不准的。 ，哪个人物先先成功，不，说不准。 但反正无所谓，只要哪哪个先成功，我就打印哪一个。
的成功消息，什么情况下我会失败？ 就全部都失败了，我就会失败。 那么我就打印那个失败的消息。 什么时候全部会失败？
就全部失败了。 比方说，我这里做的夸张一点，小于一，是不是就一定失败？ 那么这种情况下，它一定是全部失败。 你看，我一直在等，等所有任务完成，发现全部都失败了。
全部都失败的时候，我打印一下它的里边的 errors？ 有一个属性，之前看到过的，这个属性就可以拿到所有的错误消息。 你看，这是个数数组，这是个数组。 第一个错误消息，第二个错误消息。
OK，这是这道题下一道题。 获取一道实验的学生输出最先得到的结果，有结果输出结果，有错误输出错误，这啥意思？ 不就是race吗？ 反正有结果就行，我不管你是成功还是失败。
就第一个。 有结果的那个人物，一到十页？ 我是拿第一页的数据，拿第二的数据，谁先回来？ 不管你是拿到还是没拿到，你回来了，我就看看一下你怎么什么情况，其他的不管。
所以说这里呢就也很简单，Promise， Race， Promise，Result，第一个的数据，还有就是第一个的错误消息，我就用这样子写了都行。 那这边，几率调低一点，零点三。 我也不知道，我现在我也不知道第一个到底是成功还是失败。 反正就第一个有结果的，第一个第一个有结果的说明啥？
说明是第十页，第十页率先有结果，它结果呢是失败的，那我就运行到这个，看没？ 再来一次，这是第三页率先有结果，第三页的结果是成功的，我就拿到第三页。 那么这种情况，如果说什么情况下会用这种？ ，好像没在目前这个场景下面，好像也不会用到这种方式。
就举了这么个例子最后，我给观察一下的解决办法。 前面不是说有这么三个函数吗？ 的解决办法就是这么一套代码，不能这样子写？ 那怎么写？
这样子写。 他不就是要个要一个结果吗？ 不管他不管全部成功还是全部失败还是有些成功有些失败，我就要汇总一个结果。 所以说这里。
最适合用 all settled，只要你有结果就行，因为我要给汇报？ 那么哪几个 promise？ 第一个调用第二个函数是不是拿到一个 promise？ 调这个函数是不是拿到一个 promise？
调这个函数是不是拿到一个 promise？ 这三个 promise 都去做吧。 ，如果说反正就是我最重要汇总会汇总成一个结果，你都有结果了之后，下面代码如果说你看不懂的话，此处一步来看。 你都有结果了，下面分析这个 result。
是不是前两个都有出了问题，最后一个成功了？ ，再来看运行，那说不准的，我因为我用了随机。 ，第一个成功了，后边两个都出了问题？ 甭管出什么问题吧，反正就是汇报一下，给汇报。
怎么汇报？ ，当然就是就这就无所谓了。 其实你只要能看懂这个就无所谓了。 那我这边用了一种方式，就是说我把它形成把这个变成一个字符串。
如果说你是成功的，我就得到它的 value； 如果说你是失败的，我就得到它的 reason。 ，然后，得到这么一个字符串数组。 所以我这里咋写的？ result filter 不是 map，把每一个对象根据做一个三步运算。
如果说它的 status 等于 fulfilled， fulfilled，表示如果说你的任务成功的成功的话，我就拿你的 value； 如果说你是失败的，我就拿你的 reason。 总会有一个数小有一个数据？ 那下面分析是这个结果输出，是不是拿到一个字符串的数组？ 拿到一个字符串数组，然后，我把这个字符串的数组呢用join连接起来，用一个分号连接吧。
我就是写的这么简单？ 你自己看。 ，没有什么好说的。 map得到它的，要么就得到它的value，要么把它的reason。
然后，用分号连接，最后把这个得到的字符最终的那个字符串打印出来啊
这就是给邓少汇报的结果？ 你会从这个汇报结果可以别可以看出，做饭好像出了问题，衣服好像没问题了，机器人呢有问题这就是本篇的东西。 本篇东西整体还是比较简单的，就是做一些有了一些静态方法。 可以对让对多任务的场景，有了一些控制能力这是本篇的内容。
下去把这个题好好去梳理一下。 你可以自己写不出来，然后，听到我之后，你要能写出来？
然后，把这个的例子，也好去体会一下
OK，本篇就到这儿了。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

**`frontend-interview-promise-master/frontend-interview-promise-master/03. Promise的静态方法/1.js`**

```javascript
// 做饭
function cook() {
  return new Promise((resolve, reject) => {
    console.log('邓哥打开了电饭煲');
    setTimeout(() => {
      if (Math.random() < 0.5) {
        resolve('饭已ok');
      } else {
        reject('做饭却忘了加水，米饭变成了爆米花');
      }
    }, 2000);
  });
}

// 洗衣服
function wash() {
  return new Promise((resolve, reject) => {
    console.log('邓哥打开了洗衣机');
    setTimeout(() => {
      if (Math.random() < 0.5) {
        resolve('衣服已经洗好');
      } else {
        reject('洗衣服时停水了，洗了个寂寞');
      }
    }, 2500);
  });
}

// 打扫卫生
function sweep() {
  return new Promise((resolve, reject) => {
    console.log('邓哥打开了扫地机器人');
    setTimeout(() => {
      if (Math.random() < 0.5) {
        resolve('地板扫的非常干净');
      } else {
        reject('扫地机器人被哈士奇一爪掀翻了');
      }
    }, 3000);
  });
}

Promise.allSettled([cook(), wash(), sweep()]).then((result) => {
  // 处理汇总结果

  const report = result
    .map((r) => (r.status === 'fulfilled' ? r.value : r.reason))
    .join(';');
  console.log(report);
});
```

**`frontend-interview-promise-master/frontend-interview-promise-master/03. Promise的静态方法/2.js`**

```javascript
// const pro = new Promise((resolve, reject) => {
//   reject(1);
// });
// console.log(pro);

const pro = Promise.race([
  Promise.reject(1),
  Promise.reject(2),
  Promise.resolve(3),
]);
setTimeout(() => {
  console.log(pro);
}, 1000);
// pro.catch((result) => {
//   console.log('失败', result.errors);
// });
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

## 相关资料

- 笔记.md
- 笔记.md
- 笔记.md
- 说明.md
- 笔记.md

---

⬅️ 上一篇：[Promise的链式调用](/2026/12/05/duiyi/1709-interview-m04-002/) ｜ 下一篇：[async和await](/2026/12/05/duiyi/1711-interview-m04-004/) ➡️ ｜ 返回模块 ｜ 所属合集
