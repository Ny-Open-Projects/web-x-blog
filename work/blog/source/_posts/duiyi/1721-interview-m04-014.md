---
disableNunjucks: true
title: "手写Promise-all"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "04 Promise"]
---

# 手写Promise-all
> **合集**：笔面试专题 ｜ **模块**：04 Promise ｜ **阅读**：约 20 分钟 ｜ **篇目**：1721 / 2037

**导语**：手写 Promise 面试题高频题——**Promise.all**。面试官最爱追问两个点：为什么用 for-of 不用 for、结果数组怎么保证有序。本篇按面试答题视角拆解：签名注释 → 计数器 → 下标对位 → 失败短路 → 两个边界（空迭代器、传参报错）。

## 本篇路线

- 语义与签名：传迭代器，全部成功才成功（结果按**传入顺序**），任一失败即失败
- 面试考点一：**必须 for-of**——迭代器不一定有下标
- 考点二：结果有序——**不能用 push，必须按下标赋值**（results[i] = data）
- 考点三：完成判定——count 总数 + fulfilledCount 已完成数
- 边界：空迭代器直接 resolve([])；遍历/调用报错 reject；单独实现时返回官方 Promise

## 正文

### 一、语义与签名（先把注释写全）

```js
Promise.all = function (iterator) {
  return new Promise((resolve, reject) => { /* … */ });
};
```

- 入参：**迭代器**——不只是数组！数组只是迭代器的一种；**不是所有迭代器都有下标、都能用 for 循环**；
- 成功条件：**全部 Promise 成功** → 返回成功，数据是**所有成功数据组成的数组，且顺序与传入顺序一致**（不是谁先完成谁在前）；
- 失败条件：**任何一个失败** → 立即失败，原因 = **第一个失败者**的原因；
- 非成员项会被 `Promise.resolve()` 包一层。

**面试双注意**：① 遍历用 **for-of**（面试官问为什么不用 for：因为入参可能是无下标的迭代器）；② 让你**单独实现** all 时，`return new Promise(...)` 别照抄 myPromise——没让你实现自己的 Promise 就返回官方的。

### 二、骨架：计数 + 结果数组

```js
let count = 0;                  // 迭代器成员总数（循环里累加）
let fulfilledCount = 0;         // 已完成数
const results = [];             // 最终 resolve 的数组
let i = 0;
try {
  for (const p of iterator) {
    count++;                                  // 数出总数
    const idx = i++;                          // 必须用 let/i++，块级作用域锁定下标！
    Promise.resolve(p).then(
      (data) => {
        results[idx] = data;                  // ★ 下标对位，绝不 push
        fulfilledCount++;
        if (fulfilledCount === count) resolve(results);   // 最后一个完成的负责揭晓
      },
      (reason) => reject(reason)              // 任一失败 → 整体失败（reject 幂等，重复调用无效）
    );
  }
} catch (err) { reject(err); }
```

三大关键：① **计数**：迭代器没有 length，循环里 count++ 统计总数；每个成员 then 里 fulfilledCount++，**相等即全部完成**——只有最后一个完成的 promise 负责 resolve（resolve 只生效一次，天然幂等）；② **下标对位**：`idx` 在**循环体内用 let** 声明——块级作用域保证每次循环一个新变量、值锁死；若用 var，变量提升到函数顶部，所有回调闭包共享一个已变成终值的 i，对应关系全毁（经典闭包坑）；`results[idx] = data` 而非 push——**先完成的不一定先到位，push 会乱序**；③ **失败短路**：每个成员都注册 reject 处理，第一个失败的直接 reject 整体，后续失败调用无效。

### 三、两个边界

1. **空迭代器**：进不了循环，promise 永远 pending——按 MDN 口径，**count === 0 时直接 resolve([])**；
2. **传参报错**：传 null 等非迭代器，for-of 遍历瞬间抛错——用 **try/catch 包住整段**，catch 里 reject(err)。

### 四、答题总结

面试答题抓两个关键点讲透：**计数机制**（总数 vs 已完成数，最后一个完成的触发 resolve）与**顺序保障**（let 锁下标 + 按下标赋值）。空迭代器与传参报错两个边界补上，这道题就是满分卷。

## 本篇要点

- all 语义：**全成才成（结果按传入顺序），一败即败（原因 = 第一个失败者）**；非成员 resolve 包裹
- **for-of 是考点**：入参可能是无下标迭代器；无 length → 循环内 count++ 数总数
- 有序靠两招：**循环体 let 锁下标（var 会闭包踩坑）+ results[idx] = data（禁 push）**
- 完成判定：**fulfilledCount === count 时由最后一个完成者 resolve**；reject 幂等保证失败短路
- 边界：**空迭代器 resolve([])；非迭代器 try/catch reject(err)**；单独实现时 return new Promise 而非自定义类

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本篇，来实现 Promise 的另外一个静态方法，叫做 all。 all 这个静态方法，里边可以传一个什么？ 传一个数组？ 虽然说它可以传数组，其实，它不仅仅可以传数组，还可以传什么？
还可以传迭代器，就是 iterator 迭代器。 前边的面试题，学过了迭代器？ 其实数组呢也是一种迭代，是迭代器的一种。 迭代器一个特点是什么？
可以使用 for of 循环。 来循环它，但是，你不能使用 for for 循环，因为迭代器它不一定有下标的？ 你不能使用 for 循环。 而数组呢是一体，数组是一种迭代器，只不过数组它支持 for 循环，它包括尾数组，尾数组也是迭代器，那么它支持 for 循环。
但是，不是所有的迭代器都支持 for 循环的？ 它得到这么一个迭代器，就这里边可以传迭代器的。 虽然经常传的都是数组，但是，要把它想象成迭代器。 这是面试题，你能不能拿高分的一个点，就写这个 O 方法的时候，注意。
所以说，你到时候写这个 O 方法，那么这里传了一个数组，你要遍历它，你能不能用 for 循环遍历？ 不能，因为它不一定传的是数组，它可能传的是别的迭代器，它可能没有下标。 那到时候面试的时候，你就写的是 for 二五循环。 那么面试官问你，你为什么要用 for 二五？
为什么不用 for 循环？ 你就告诉他，因为这里，有可能它传的是迭代器，迭代器是不能用 for 循环来去循环它的。 ，这是一个考点，要记住那么现在，知道这个O方法不用解释了吧？ 它就是什么意思？
就这里边传了很多东西，传了很多的Promise，你有一个Promise，你六很多个啊Promise，pro pro一pro二，传了很多个Promise。 它必这个函数它会返回一个新的Promise，这个新的Promise什么时候完成成功？ 必须要这里边的所有的Promise全部成功之后，它才成功。 那么，比方说第一个 promise 成功之后，数据是一； 第二个 promise 数据是二； 第三个 promise 数据是三。
那么它成功之后？ 它这里得到的是一个数组，这个 data 是一个数组，这个 data 的值呢就应该是啊一二三，懂这意思吗那如果说这个数组里面传的是还有一个值没有传 promise，没有传 promise 的话，它里边会给你进行处理，怎么处理？ 它就把它变成 promise resolve 是。 懂我的意思吧？
那就用这种方式来处理的。 所以，我这里边变变成了一二三四这就是这么一个逻辑，必须要全部成功，我这个才成功。 那什么时候失败？ 只要有任何一个Promise失败了，哪个先失败，那么我这边反正就是失败了。
只要有任何一个Promise失败，那我就这里就失败了。 那失败的原因是什么？ 就是第一个Promise失败的原因，比方说他先失败了，那他失败的原因是Reason二。 那么这里边，那么 reason 就变成了 reason 二，reason 二？
就这么个逻辑来写这个逻辑。 Promise 这个 or 方法，也是面试的时候比较容易考到的写个 or 方法。 当然，我再一次，啰里吧嗦，这个袁太啰嗦了。 再一次重申，如果说面试让你写 or 方法，没有让你前面去实现自己的 promise，你应该怎么写？
应该在这里写， or 方法？ ，我这个。 不要怪我啰嗦，我就生怕没搞清楚，到时候写的不知道该哪在哪里写，就有点郁闷了那么这边，我就得到一个参数。 OK，这是一个 iterator，这里是一个 iterator，这怎么来定？
，我只能这样定吧。 这是一个得到所有的 promise ，就是得到一个新的 promise。 该 promise 的状态取决于，取决于，取决于 prom promise 的执行。 这个，我就不不过过多打注释了。
它的它是一个迭代器，还是多写一下吧，是一个迭代器，包含多个 promise，全部。 promise 成功，则返回的 promise 成功数据为，所有 promise 成功的数据。 就这里边的数据是 一、二、三、四，那成功的数据一、二、三、四，并且顺序，就这个数据的顺序，它不是按照谁先完成谁就是第一个，不是的，它是按照数组的顺序。 比方说你他先完成，他的数据是三。
不好意思，三还是在这儿，懂的意思吧？ 并且顺序是按照传入的顺序，然后排列。 那么只要有一个只要有一个 promise 失败，则返回的 promise 失败，原因是第一个失败的 promise 的原因，这是它的核心逻辑。 我把打注释打全一点。
好来，来实现吧。 return 先啥都不要想，你给我返回一个 promise 再说。 当然，我这里要返回的是 my promise。 我再一次啰里吧嗦的再重申一次。
你那边如果说让你单独去实现，我方法这里返回的不要不写一个 my promise 。 我就怕照抄，我的天，这个照抄的话就很尴尬了。 到时候要返回官方的啊那么现在我返回了 promise 了，接下来，怎么来处理？
## 首先，我肯那这个要不要循环？
那肯定要循环？ 那循环一个，循环每一个Promise，用for of循环，一定要用for of。 现在，是不是？ 因为先假设，它所有的都能成功。
那成功的时候，我是不是要给它最终我要给它resolve一个东西？ resolve一个什么东西？ resolve一个一个数组，最终我要给它resolve一个数组。 我叫调用这个任务方法，给它给他一个数组。
那比方说有四个，就是一二三四，我要给他传你，我要把个数组传进去。 那么我这里是不是要准备好一个数组？ 那么我这里，results，准备好一个数组来接收每一个promise成功之后的这么一个结果，这个没问题吧那么现在思考一个问题，两个问题其实，第一个问题是，我如何保证这个数组是有序的？ 来排列，什么叫有序的排列？
就第一个 promise 完成之后，我往这个数我往这个数组里边加一项； 第二个 promise 完成之后，我数组里边加一项。 你千万不能这样子写！ 在每一个 promise 完成了？ 你完成了，我就往这个数组里边 results push 一个 data。
你千万不能这样子写，为什么？ 因为你不知道哪一个先完成。 那万万一三先完成了，那就三就变成了第一个了，三就变成第一个了。 我要保证有序。
这是第一个问题，要好好去思考。 第二个问题是什么？ 我如什我如何知道什么时候所有的Promise都完成了？ 这个我如何知道？
是不是这里有好几个问题不知道自己有没有什么方案？ 我这里提供一种方案，我这里呢写上一个变量叫做count，这个表示什么？ promise的计数，如果说用for循环的话，当然有下标的话，我就肯定标准就知道了？ 而且数组还有一个属性length，但是由于它是一个迭代器，它不一定有length属性，更加不能用用for循环。
所以说，这里要用个变量计数。 一开始数字是多少？ 数字是零？ 一开始数字是零。
那么每循环一次，我这个数字是不是要加加？ 是不是要加加？ 每一次循环数字加加吗？ 好的，你想一想，那循环结束之后，这个 caught ，我先不说别的，这个 caught 是不是就是 promise 的重述？
那肯定是。 那比方说，这里换成自己写的 my promise，来试一下。 ，我这里没有这些东西哈，那我就这里就直接写一个 my promise resolve，一，然后呢这里 resolve 二，resolve 三OK，那么这里二三，好，下面分析，一共有四个？ 那这里是不是总这个是不是得到可以得到它的总数？
就是Promise的总数。 那么慢慢从零开始一个记。
然后除了总数之外，还需要一个变量，就是要得到这个Promise的完成数量，叫fulfilled count，它也是从零开始已完成的数量
哪些 promise 是已经完成的？ 那么这个数量我怎么来计数？ 是不是我只有等到这个 promise 完成之后？ ，你完成了一个，那么我就可以计个数了？
fulfilled calls 加加，好，已完成的数量。
接下来，来输出一下，fulfilled call，好，运行，运行
运行怎么没消息？ 前边，靠扯，佳佳，好，我这里打断链了！ 我看一下他为什么他都没弹出来消息？ ，他都没有运行？
没有运行到这句话吗？ 没有运行到这句话，这有点神奇！ 这来这。 这里打个断点，再来，好，终于运行过来了，运行到这儿，运行到这儿，零，零，然后运行到这儿，后边就没运行了，我再来，再来，再试一下，这是什么问题？
我一步步来，运行到这儿，这个加加现在变成了一，没问题，加加变成了二，没问题。 变成了三，三没问题，再变成，先变成四没问题。 ，这里出了问题，这他没出了问题，他应该给我报错！ 他为什么没报错？
我知道这里有问题，我知道这里有问题，他为什么没有报错？ 这个我想来研究一下，他为什么正常应该要报错的？ 为什么问题？ 就是在这儿。
这儿这一个是，它不是 promise，那怎么办？ 像这种不是 promise 怎么办？ 我说过，你就把它当成 promise 怎么办？ 就用 resolve 把包一下。
所以说，针对这个 p ，我先二话不说，我先给他来一个 my promise resolve 再说？ 我先给他包一下再说。 那么你看一下之前实实现的 resolve，如果说你给我传的就是一个 promise 的话，我直接把自身返回了？ 如果说其他情况的话，我给你返回一个 promise。
总之，它返回的就是 promise 了。 因此给它包一下就没问题了来看，但是它应该要报错的才对。 那么现在得到的是四零首先解释这个现象，它为什么得到是四和零？ 不是这里全部都完成了吗？
四个 process 全部都完成了，为什么得到是四和零？ 因为这个加加是放到哪儿的？ 是放到认里边的。 它是不是异步的？
它是不是放到微队列里边执行？ 因此执行这个代码的时候，这个认是不是还没有执行了？ 是这个逻辑吗？ 所以说，这个 for 这个地方，在这里打印，比方说这。
For field count,已完成的数量。 换句话说，我要说明什么道理？ 代码运行到这儿，是不是总数都已经确定好了？ 你看这个行代码都运行了？
说明循环早就结束了。 因为代码运行到这儿的时候，循环已经结束了，因为它在微队列里边。 这个时候总数就已经出来了。 你每完成一个，它加加。
然后，我怎么来知道是不是最后一个？
是不是我这里判断一下 for field count？ 加了之后是不是等于 called？ 如果相等于，说明啥？ 说明当前是最后一个 promise ，最后一个 promise 完成了。
那这里输出一下，全部完成了。 OK，运行，好，你看是不是全部完成了？ 都在这里。 因此，在这个位置使用什么？
使用 resolve，是不是告诉他你全部都完，全部都完成了？ 是不是我这个 promise 也完成了？ 因为个 all 的逻辑就是全部成功之后，那我的。 也跟着成功了那么这里 resolve 好，别的不说，看一下能不能正确的 resolve 成功这个没问题的？
OK，那接下来就是数据了。 我传什么数据进去？ 我传的什么数据？ 它肯定是传的是 resolve，这个毫无疑问。
这里边要把这个 resolve 打印出来。 resolve，运行，打印出来是空的，因为这个数组是空数组，里边啥都没有传的是 result，那么现在，result 里边是没有值的。 那我怎么来给它赋值？ 刚之前是不是说过这个 data 表示我这目前这个 promise 已经完成了，它的数据是 data，但是，我不能用 push，因为用 push 的话，那么会导致顺序不对。
re result ，我不能用 push，为什么现在不报错了？ 问题是我现在纳不了这个问题，它为什么不报错了？ 这个很惆怅。 刚才用用的是这个，这个都没有这个变量？
没有这个变量，它应该会给我报错了。 结果不给我报错，这是什么情况？ 这是，哦，也不，哦我明白了，我明白了，我明白了，为什么不报错？ 是因为我那边开启掉了，我那个 promise 里边没有在控制台打印错误？
我是把它开启掉了。 所以说，如果说你要把这个做的完善一点的话，在这个 wrong 里边，如果说发现了错误？ 我顺便。 除了 reject 之外，我顺便来一个 error 啊，打印一下这个错误？
现在我就知道了，哪哪些的错误是什么情况了。 当然，也可以在，不仅在这儿，在构造器里边？ 这里有一个开启，那么这里 error ， console error 打印错误，就是做这么个处理就完事了。 我说怎么回事？
它不报错太太奇怪了，被开启掉了。 ，好，那么现在回到这儿，现在？ 不能用 push，因为用 push 的话会导致把它换成绕词。 它有可能会出现一种情况，它就是，没问题了吧？
现在应该没问题了。 它还是还有哪？ 二百五十行，二百五十行。 ，这里是 data 啊那么现在看上去好像没问题？
一二三四排列正确的。 那如果说是这种情况，比方说 pro。 pro一，又一个promise，用用的是my promise。 我要等待一会儿，不是马上，我等待十毫秒吧，然后我再完成一。
那么这样子的话，我把pro一传进去的话，那它肯定不是第一个完成的，肯定不是？ 我第一个完成的应该是二，然后是三，然后是四，然后是他。 那么结果就出现了这样的一个二三四幺，那不是想要的，所以说不能用铺息，那怎么做？ 其实逻辑很简单，什么逻辑？
就看循环到第几次。 你第一次循环，那么你这个 promise 完成之后，你就给应该给数组的第一项赋值。 你第二次循环就应该给数组的第二项赋值？ 所以说我这里写个变量，注意一定要用 net ，一定要用 net，不然用 var 的话，那么这个变量就会提到顶部了，就提到这个函数的顶部，又会变成一个典型的闭包问题。
那么这个变量，会导致每个 promise 共用这个变量。 那到时候认的时候，那个变量都已经是一个固定的值了？ 都已经是一个固定的值了。 所以说这个变量，一定要写到个for循环里边，保证这个变量只在单次for循环中生效。
知道，e s六一个块级作用域？ 他们那么这样用内层之后，这个变量是只作用于这个块的每一个每一次循环，这个i都不一样。 那么这个让这个i等于什么？ 等于cos。
但是这句话，要写要提前写吧，要写到这儿。 写到这儿，这样子的每一次，你看第一个 promise 完成之后，输出一下这个 i？ 是不是？ ，第一次完成是不是先完成的是第二个、第三个、第四个，然后最后完成的是第零个？
那么这个 i 是不是就记录了每一个 promise 它对应的下标？ 你看完成的顺序是二、三、四？ 先先下标为一的先完成，下标为二的再完成，下标为三的再完成，然后最后完成的是下标为零。 那么这样子，就是输出一二三零是没问题的，是对应好了的？
如果说它不是这样的输输出，比方说我这里用了八，那你看一下，那管它，那全部都是输出一样的了，而且它对应关系就没了。 所以说这里一定要用net，然后把当前的下标保存一下。 这个cos，就每一次循环它就相当于也可以充当一个下标？ 把它保存一下。
OK，那么这样子一来的话，我这里就是简单了，就变成了什么？ results i 等于什么？ 等于这它。 那现在再看一下运行，是不是一二三四排列好了？
OK，那么成功的情况就已经搞定了，就已经搞定了。 还还有啥？ 你这个每一个Promise完成的时候记个数，如果说数量到达一定数量之后，那我就认为所有的都全部完成了，全部完成我就结束了。 结束的时候我把这个东西数据给你传过来。
这个数据，我要保证它的顺序，所以说我要让每个Promise呢要对应一个i，就是它的下标，每个Promise在整个这个迭代器里边的下标。 对应好了之后，我只要你完成，把这个下标在这个块的重用率里边是不会变的。 那么只要你完成，我就用这个下标给它赋值？ 我不管你是什么时候完成，反正这个i不会变。
OK，那么这个地方搞定了之后，那拒绝怎么办？ 拒绝极其简单，因为拒绝的逻辑是什么？ 只要有任何一个人、任何一个promise失败，那我就失败了。 任何一个对，是不是要对每一个promise注册拒绝处理？
就写一句话。 reject完了，为什么？ 比方说，第二个 promise，比方说第一个 promise 失败了，第一个 promise 一一前前面三个都成功了。 比方说这里 reject，那么这个成功了，这个成功了，这个成功了。
那么他们都计数了，计了三个了？ 它还差一个。
然后十毫秒之后一失败了，那么一失败是不是要调用这个？
调用这个是不是导致这个失败了？ 那有说，那两个失败怎么办？ 两个失败没事儿，因为这个 reject 成了。 它只会调用一次，它第二次调用是无效的，所以说就保证了最先调用的生效，后续调用的就无效了，反正都失败了？
你数据也不能改。 那么这样子？ 你看一下，好，看一下失败的，输出失败，reason失败一，看，是不是没问题？ 那么这失败就搞定了，就非常简单那么这个地方完了之后？
其实这里还有一个逻辑，什么逻辑？ 就是如果说你传的是一个空数组，数组是空的，那么什么叫空的？ 就是它等于零。 如果说它等于零，那么这种情况下你会发现这个 promise 就永远完成不了，因为它进不了循环，懂我的意思吧？
比方说，我这里传了一个空数组，这种情况，那会发现这个 promise 永远都成功不了，永远都失败不了。 那么这种情况官方是怎么处理的？ 你可以查看 MDN 文档。 它的处理方式？
如果说你传递的是零，直接 resolve resolve 什么一个空数组，直接 resolve 一个空数组，这是它的处理方式。 还有一种什么情况？ 还有一种就是在整个执行过程中报了错，是报错。 比方说你传了一个什么，传了一个 now 进去，那么这些都是都会导致报错的。
它都不是一个迭代器。 那么像这种情况报错的情况，那么直接 reject 那就这个这错就是错误的原因，所以这里直接把它拆开写一下如果说报了错，报了错怎么办？ 就是 reject error下面分析，运行失败？ 这是错误的，它的错误的原因。
当然，我这里还是要 console 啊 error 一下。 OK，失败那么这就是这个 promise all 的。 整个的实现代码其实不多，你把个逻辑理顺就行了。 关键逻辑在哪儿？
关键逻辑就是一你一定要有一个计数，总数是多少，已完成有多少，不然的话你就不知道是不是已经是最后一个完成。 只有最后一个完成，我才认为整个 promise 完成。 还有一个关键点在哪儿？ 就是它的排列顺序，结构的排列顺序要跟这个迭代器里边的顺序要保持一致。
所以说我用在循环的时候用一个在循环体里边的变量 i，保证它的作用域只作用于这个循环体，每一次循环都是一个新的 i。 让每一个 promise ，每一个 promise 去对应到这个 i，这样子，不管它什么时候完成，那么它的 i 值它都是对应到了这个下标的值，它不会变化。 把这几个两个关键点抓住，这个代码就比较容易写出来了。 OK，这是关于这个 all 的写法。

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

⬅️ 上一篇：[手写Promise-resolve和reject](/2026/12/05/duiyi/1720-interview-m04-013/) ｜ 下一篇：[手写Promise-allSettled](/2026/12/05/duiyi/1722-interview-m04-015/) ➡️ ｜ 返回模块 ｜ 所属合集
