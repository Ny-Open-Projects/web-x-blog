---
disableNunjucks: true
title: "手写Promise-完成核心代码"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "04 Promise"]
---

# 手写Promise-完成核心代码
> **合集**：笔面试专题 ｜ **模块**：04 Promise ｜ **阅读**：约 19 分钟 ｜ **篇目**：1718 / 2037

**导语**：手写 Promise 面试题的收官之笔——**then 处理器的执行逻辑**。前面已备好状态机、then 收集回调进队列、微队列工具；本篇实现"时机成熟后如何运行一个 handler"，写完它，**Promise A+ 规范就全部实现**。本文按面试答题视角组织：三类情况的判定顺序 + 两个高频追问（状态穿透、如何判断 Promise）。

## 本篇路线

- 主流程：把 handler 的处理放进 runMicroTask 微队列
- 判定一：状态不匹配 → 什么都不做
- 判定二：executor 不是函数 → **状态穿透**（新 promise 跟随原 promise）
- 判定三：正常函数 → try/catch 执行；出错 reject(reason)，成功再判返回值
- 返回 Promise → 状态数据一致跟随（isPromiseObject 判定法）；A+ 互操作与 await 验证

## 正文

### 一、主流程：微队列中处理 handler

处理方法接收一个 **handler**（then 注册进队列的对象，含状态、executor、resolve、reject 四个成员），整个处理放进之前写好的 **runMicroTask** 中执行——then 的回调本就该在微队列里跑。

### 二、判定一：状态不匹配，直接忽略

handler 自带一个"期望状态"（成功后运行/失败后运行）。**当前 promise 状态与 handler 期望状态不一致**（如 promise 已 reject、handler 等的是成功回调）——这个函数传了也白传，**什么都不做**。

### 三、判定二：不是函数 → 状态穿透

状态匹配但 executor **不是函数**（没传、传了 undefined/数字/字符串都算）——这是 **then 的状态穿透**规则：**新 promise 与原 promise 完全同状态同数据**。用三目直接透传：

```js
if (typeof executor !== "function") {
  this.state === FULFILLED
    ? handler.resolve(this.value)      // 我成功它就成功，数据是我的
    : handler.reject(this.value);      // 我失败它就失败，原因也是我的
  return;
}
```

验证：promise1 一秒后 reject(1) 且没传失败回调 → promise2 状态 rejected、值同为 1；成功侧同理——这就是"**找不到处理，状态数据原样穿透**"。

### 四、判定三：正常函数 → try/catch 执行

状态匹配且是函数，就要执行它，**新 promise 的状态由函数的执行结果决定**：

```js
try {
  const result = executor(this.value);          // 传入当前 promise 的 value
  // 见下：result 可能是 Promise
  if (isPromiseObject(result)) {
    result.then(handler.resolve, handler.reject);  // 跟随 result 的状态数据
  } else {
    handler.resolve(result);                   // 成功：数据 = 返回值
  }
} catch (err) {
  handler.reject(err);                          // 执行报错 → 失败，原因 = 错误对象
}
```

细节：调用 handler.executor 时先把 handler **解构**（executor/resolve/reject 拿出来直接调用），避免函数内部 this 指向 handler 造成意外。验证：then 回调里 throw "abc" → promise2 失败、原因 "abc"；返回 123 → promise2 fulfilled、值 123。

### 五、高频追问一：如何判断一个值是不是 Promise

**不要用 instanceof**——Promise 的定义是"满足 A+ 规范的东西"，未必是 ES6 的 Promise 构造函数造出来的。规范判定法：

```js
function isPromiseObject(obj) {
  return !!(obj
    && (typeof obj === "object" || typeof obj === "function")
    && typeof obj.then === "function");
}
```

三条：**必须有值、必须是对象（或函数）、必须含一个 then 方法**——满足即视为 Promise，其余不管。`!!` 双取反把 undefined/0 之类统一归一为布尔。

### 六、高频追问二：A+ 规范完成后的验证

A+ 规范**只规定 then**——参数、时序、处理规则全在 then 里；all/race/finally 等静态方法**不在 A+ 范围内**，属"小事"，之后再补。写完即可做两组杀手级验证：

1. **互操作**：自己 Promise 的 then 里返回官方 Promise.resolve(2)，后续回调拿到 2；反过来官方 Promise 里返回自己的 Promise 也正常——因为大家都符合 A+；
2. **await 识别**：`await delay(2000)`（delay 返回自实现的 MyPromise）正常等待——**await 认 A+ 不认构造函数**。

## 本篇要点

- then 处理器三段判定：**状态不匹配 → 丢弃；executor 非函数 → 状态穿透（resolve/reject 直接带上 this.value）；正常函数 → try/catch 执行**
- **执行出错 reject(err)、成功取返回值**；返回值是 Promise 则 `result.then(我的resolve, 我的reject)` 跟随其状态数据
- **判断 Promise 用规范法**：对象 + 有 then 函数（`!!` 归一布尔），**别用 instanceof**
- A+ = **只规范 then**；all/race/finally 是附加题
- 收官双验证：**官方 Promise 与手写 Promise 互操作、await 能等自写 Promise**——都过即 A+ 达标

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

好了，到现在，一切都准备好了。 可以通过 resolve 和 reject 来改变 promise 状态，也可以通过 then 方法来给 promise 呢增加一些执行函数。 那么这些函数，会放到一个队列里边。 这个队列里边，你看就是一个数组。
将来时机成熟之后，会循环遍历这个队列，然后呢依次拿出来每一个执行器，依次去处理它。 一切都准备好了，就差最后一步了。 所以，本篇，就来实现这个方法，处理一个运行一个执行器，运行一个处理器。 那么，这个方法里边，一旦实现好了，整个 Promise A 加规范就全部实现了来实现这个方法。
这个方法里边有个参数叫做 handler，这个 handler 是什么？ 其实就是这里的对象？ 每一个对象，那么通过循环遍历的方式。 ，依次给它传过来。
那么这个对象拿到之后，要做什么事情？
## 首先回忆一下，认方法这个对象里边是不是包含了认方法传递的函数？
这个函数是不是通就传过来了？ 那么这个函数知道是要放到一个微队列里边执行，所以说，整个的处理过程是否会把它放到微队列里边去进行处理？ 而微队列，之前是不是写过这么一个函数叫做 run micro task？ 那么现在就利用这个函数。
找到这个 run microtask，然后这里边儿给它传一个函数进去，也就是说，现在把这个函数，就把整个处理过程放到一个微队列里边儿。
然后这个函数里边做什么事情？
再现在来分析它的逻辑。 那么，比方说，我目前的状态，我现在把这个地方，把这个地方的打印放这儿吧，放这儿。 ，输出一下，输出一下这个 handle。 好运行。
那么现在输出了四次？ ，再来输出一下当前的状态。 当前的状态是 this state运行一下。 你看一下，目前的状态是 fulfilled。
为什么是 fulfilled ？ 是因为我这里用用了 resolve。 当然，如果说我这里改成了 reject，那么它自然而然就变了？ 变成了 rejected。
那么这是目前的状态。
然后，这有一个 handler，handler 是一个对象，对象里面也有一个状态
那么这个状态是什么意思？ 表示的是当什么的时候，我要执行这个函数？ 那么这里会有个逻辑，就是如果说这个状态跟这个状态不一致，那这个函数执不执行？ 是不执行？
因为它需要的是这个状态，但是目前是这个状态，就状态不一致，不一致的话就什么也不做？ 这个好理解来看一下，所以说这里，可以首先写出这么一个判断。 如果说目前的状态不等于 handler 里边的状态，那么这个时候，就啥也不做？ 状态不匹配，就你传了，传没传函数？
传了，但是，由于状态不匹配，你说的是要失败之后运行，你要成功之后运行，但是目前是失败的，所以你这个函数传了跟没传一样。 那么这里表示的是，状态不一致，达不到。 就是这个函数达不到执行的条件，所以说不处理，不做任何处理，这是这种情况。 那么这种情况把它筛选出去之后，再来看还剩下哪些handler，是不是就筛选掉了一些了？
只剩下什么？ 状态保持一致的，看没状态保持一致的情况下，你看是不是还有一种情况，就是它传的不是函数，它传的是可能是 undefined，比方说像这儿，它第二个参数没传？ 第二个参数没传，就相当于是传了一个 undefined。 那么也有可能，第二三是传了，传的是那，或者是传的是一二三，传的是一个字符串，传的是一个对象，总之不是一个正常的函数，懂我意思吧？
那么就是都这些都是无效的传递，所以说这里还要判断这种情况这里判断一下，如果说你给我传的函数，状态现在一致了，没问题了，那传的状态一致，但是你给我传的这个 executor ，它不是一个函数，怎么来判断它是不是函数？ type？ ，是不是等于方型？ 如果说你不是一个函数，这就是传递的处理，后续处理并非一个函数。
那么它不是函数，回顾一下，这要好好回顾一下，它是怎么处理的？ 它是不处理吗？ 还是会做一些处理？ 它如果传的不是函数，如果说前边的知识学的比较细的，应该能够回忆得起来。
当你有一些参数，是无效的参数，或者是你没有传递，就是之前说的什么？ 之前说的状态穿透。 比方说这里返回一个 Promise 二？ 任方法会返回一个新的 Promise。
说这个 Promise 的状态是什么？ 如果说它有它失败了，但是，我没有失败的处理，那么这个它的状态跟它保持完全一致，就它。 他这个状态，已经确定了，无论是成功还是失败，但是他找不到相关的处理。 这种找不到什么情况？
你没有传，或者是你传的不是一个函数，都是没有相关处理。 那么这种情况下，要把它穿透，就它的状态是什么，它就是什么； 它成功，它就成功； 它的数据是什么，它就出是什么； 它失败，它就失败； 它的失败原因是什么，它就是什么。 那这里也是一样的逻辑。 如果说你给我传的处理函数处理器，它不是一个函数。
不是函数的话，那么我这个 promise 是什么状态？ 你也跟着是什么状态？ 如果说我成功了，你要调用这个 resolve。 你如果说我失败了，你要调用这个 reject。
所以说这里，就直接用个三目运算符。 如果说我的这个状态是什么？ 是 fulfill。 如果说我这个状态是这个，我成功了。
如果说我成功了的话，我要调用这个 handler 的 resolve。 调用这个，那么数据是什么？ 就是我的数据，叫做状态穿透。 如果说我失败了，那么我就要调用 handler 的 reject然后我给它数据是什么？
也是 this value？ 这就处理这么一种情况那来试一下，试一下看是不是真的是这样比方说，这里呢把这个阻塞掉，现在。 一秒，也就是一段时间之后，比如说一秒钟之后，一秒钟之后，这个 promise 失败了。 那么失败，它又没有失败的处理函数，没有。
那么这个 promise 它正返回的 promise 要也会跟着失败，失败的原因跟这里的原因是一样的。 那来试一下，我通过一段时间，比方说这里在它报着之后两秒钟吧，啊或者一千五百秒，一千五百毫秒，然后输出 promise 二一，promise 一和 promise 二。 看一下两个状态是不是一致的？ 一点五秒之后，你看两个 promise 的状态是不是都是 rejecty 的？
值都是一，都没有问题吧？ 所以这叫状态的穿透。 那么同样的道理，如果说我没有连成功都没有传递，那这里如果说成功了，宇宙，我这里成功了，但是，我这里没有处理成功的函数？
然后，来再试一下，你看是不是两个状态都是成功的？
这就是想要的一个结果把这个注释掉。 OK，把这个再取消注释啊现在回到这儿，继续来编写这里的逻辑。 现在什么情况？ 现在的情况就是，一一秒钟之后，现在状态要处理了，进行处理了。
然后这里搞定了什么？
搞定了就是。 不处理它，处理器不是一个函数的情况？ 这种情况搞定了，传递到后续处理并非一个函数。 那么看还看一下剩下还有什么情况？
运行好，剩下的就是一个正常的函数了？ 状态也一致，也是一个正常的函数。 那么这个时候，怎么处理？ 是不是要执行这个函数？
而且知道之前怎么说？ ，这个 promise 的状态应该取决于什么？ 取决于这边的执行的函数。 ，比方说这里一个 data 输出 data 返回一个一，返回一个一二三。
比方说，这里有 resolve resolve 吧。 那么运行看一下啊那么这里传递了两个？ 下边还有，下边还有一个 a 二，这是第一个啊那么下面分析，比方说现在不考虑这个吧，就考虑上面这个状态一致传的也是函数。 那么现在干？
是不是要执行这个函数？ 这个函数的返回结果，这个函数如果说执行过程中没有报错，那么它就是成功的。 它的数据是什么？ 数据就是这个返回结果。
如果说执行的过程中报了错，那么它就是失败的。 那么它的数据？ ，失败的原因，就是报了错误。 因此，这边回到这儿，逻辑是应该是什么？
执通通过try catch来执行这个handler executor。 那么这里有个小细节，如果说你这样调用的话，那么会导致这个函数呢内部，就这个函数的内部，this会指向它，这个是不太合适的。 我希望呢就是怎么处理？ 这个地方其实你可以这样子，其实你可以非常简单的在这里做一个解构，executor它一共就这么一些，executor state，resolve reject？
一共就这么四个属性。 那这里呢后边就直接通过这个不需要这个点儿了，把这个点儿去掉。 这是没问题吧？ 很简单。
那这里是不是可以直接调用这个 executor？ ，直接调用，那么这个 this 的指向就没问题了调用它调用它的时候，需要传什么参数？ 那你看，这个函数是不是有个参数？ 无论是失败的处理函数还是成功的处理函数，是不是有个参数？
这个参数是不是要传递进来？ 这是参参数是什么？ 是不是由当前的 promise 的 value 它的值？ 所以传参数是固定的，传递什么？
传递的是 this value。 传递的是这个参数传进去，然后去执行它。 如果说执行的期间有错，有错怎么样？ 是不是我就要拒绝？
调用这个 reject，调用这个 reject，拒绝这个 promise。 拒的错的原错误就对象就是的原因？ 这个这个逻辑通了来试一下。 ，现在，到这边来。
比方说，我这里 resolve 了，成功了，成功了，是不是要执行它？ 那它执行的过程中，如果说产生了错误，这抛出一个 a b c。 那下面分析 promise 二的状态。 等一会儿，因为我要等 promise 完一完成之后，然后这个到异步队列，就是到那个微队列，然后再去执行这个函数。
然后所以说 promise 二，我要等一会儿再打印啊
然后等个五十毫秒吧，然后再打印，打印什么？
promise 二。 那么预期的状态，应该是失败的？ Promise 一成功了，但是，Promise 二的后续处理过程中出现了问题，那么 Promise 二失败，失败的原因应该就是这个 A B C，看见这个逻辑是不是搞定了这是这一块，这是失败的逻辑。 那么失败的逻辑搞定了之后，我把这些折一折，避免干扰，受到干扰，把这些折一折折起来我回到这儿。
那么如果说没有失败？ 正常执行？ 成功了怎么办？ 那成功的情况？
这里不不抛错了，那就正常执行，没问题。 那我是不是要获取它的返回结果？ 那这里，是不是要拿到它的返回结果？ result，这个返回结果怎么样？
## 首先，因为它执行过程中没有报错，所以说要做什么？
要resolve？ 是不是要让这个promise完成？ 完成之后，它的数据是什么？ 就是这个函数的返回结果。
把这个函数的返回结果作为它这个的数据，让它resolve。 这个使用这个数据，好，再来看一下。 那么现在，没有报错，是不是 fulfilled value 等于一二三，这些都没有问题了？ Promise 二是一个，它呢是一个 promise，它的状态是 fulfilled， value 等于一二三？
都没有问题了。 其实现在还有个小细节，什么小细节？ 就是如果说我这里返回的是什么，返回的不是数字，返回的是一个 promise，我又返回的是一个 promise那么这个 promise 的状态？ 比方说 resolve。
一啊，比方说是像这种情况，那么这种情况，如果说你返回的是 promise，那么它的状态和数据跟它保持完全一致。 早知说过的，如果说你返回的是一个特殊情况是 promise，那么它是那么这个 promise 是什么情况，它就是什么情况，保持完全一致因此，在这里呢又会有个逻辑，就是你如果说你这个返回的结果是 promise，那么这里问题来了，我如何来判断它是不是一个 promise这里呢有个，也不算知识点吧，就是这么一个情况，说明一下。 有的时候呢会在函数里边，特别是你写一些第三方库，或者是写一些框架，当然这些一些高高阶的编程了。 如果说写这些东西的时候，很有可能会遇到要判断一个东西是不是Promise写一下，其实非常简单，如何来判断一个东西是不是Promise？
做一个简单的判断就行了。 不用去判断它是什么构造函数。 有些说，那能不能判断这个 instance？ 不要这样去做。
## 首先，为什么不要去这样做？
因为 promise 这个东西，认为只要满足 promise a 加规范就可以了。 你不一定得是这个 ES6 的 promise，你更加不要说可以自己去写个 promise 的。 说最好不要用这种方式来判断。 那么怎么来判断？
Promise a 加规范规定，Promise 一定得是一个对象，所以说 obj 必须要有值，同时。 obj必须要是一个object字，这必须是个对象，这A加规范规定的。
然后，它不仅要是一个对象，而且它必须要含一个认方法
所以说obj type obj叫认，它必须要得是一个什么？ 得是一个函数，它必须要有个认方法。 那么剩下的事情，就不做判定了。 说只要满足这个要求，那么它就是一个promise。
认为就这样那么这里，有可能。 会返回，就是返回处的情况，那肯定是一致的。 就是有可能，如果说是 force 的情况，它不是 promise 的话，它有可能会返回一些什么？ 比方说这里是 undefined，它就直接返回 undefined 的？
那么这里，这里倒是会返，这里如果说为 true，但是这里为 force，这里如果说是 undefined 的话，它就可能返会返回 undefined。 那么这里如果说是零的话，它就会返回零，这不是想要的。 希望，它返回的永远是 true 和 force。 那么这里有个小技巧。
加两个感叹号？ 先取反，再取反，是不是反反得正？ 那么通过这种方式把它转换成布尔类型。 OK，那么这里这个方法做什么事情？
判断一个数据是否是Promise对象那么有了这个函数之后，再回到这儿。 现在是要判断 is Promise result。 如果说它是一个 promise，之前分析过，就你返回的这个东西，它是 promise，那我这个 promise 状态要跟你保持一致，那怎么弄？ 是不是我就 result then 吧？
你是 promise ，那肯定有 then 函数？ 那么你如果说成功了，你就帮我运行一下我的 resolve，你如果说失败了，你帮我运行一下我的 reject，是不是可以了？ 你成功了，我自然就调用 resolve 就成功了； 你失败了，我就调用 reject，我就失败了？ 这个逻辑就通了。
那当然，如果说你不是 promise 的话，那么我就正常的，绿洲执行有没有报错？ 那就正常绿洲。 现在下面分析，现在返回的是一个 promise 运行，是不是？ 我这里它成功了，我也成功了。
那如果它失败了？ ，我也失败了。 好了，至此，就完成了整个 promise A 加规范。 通过这么一百多行代码，就完成了这个规范了。
你可以尽情的去反复的去测试，是没有问题的。
然后，当然，如果说，我这里边测试到，如果说如果说我没测试到有一些问题的话，欢迎，在的一个仓库里边给指出那么现在，来测试一下
因为完满足了Promise A加规范，Promise A加规范有个什么样的特点？ 就是可以互操作。 所以要互操作，就是我可以使用官方的Promise和我自己写的Promise可以相互操作都没有问题来试一下。 比方说，我这里呢有一个 pro，它是来自于我的 promise，resolve reject然后使用 resolve 一，表示完成。
接下来，用 pro 一调用 then 方法，然后得到 data，data 呢输出一下 data，那么就应该输出一？
那这个肯定是没问题的？ 其他测试，你自己去做了这个没问题。
然后，我在这边呢去返回一个六官方的 promise resolve输出一下， resolve 一下那个二接下来 z 再来输出一下 delta
你看，如果说能够互相操作的话，那么就应该有有这么一个现象：我这个 promise 完成了，完成的数据是什么一？ 那么这里应该输出一，这个没问题？
然后，我返回了一个官方的 promise，这官方的 promise ，因为它返回的是 promise，所以说我这个认方法返回的是什么？
返回的是自这是自己的构造函数？ 认方法返回的是我的 promise？ 我自己写了个 promise 函数的对象。 那么我这个对象，状态应该跟这个官方的 promise 的状态要保持一致？
因为这里 resolved 二，那么我这个认返回的 promise 也该是 resolved 二，所以说这里应该输出二。 那如果说能够互操作的话，那么这里肯定是没问题的。 你会发现没有问题。 那来改一下，我用先用官方的，再用我自己的，看一下有没有问题。
你会发现也没问题，就是的写的东西可以跟官方的互相操作，因为他们都符合 Promise A 加规范都没问题再来看一下，既然符合 A 加规范，那么在使用 async 关键字的时候应该也没问题来试一下。 ，现在，再写一个 D 类函数吧。 ，也写过很多次了？ 这种函数，delay函数，duration。
然后，我这里返回 new my promise result result我 say timeout，多少时间？
duration。 这个时间完成之后，我 resolve这是我自己的写的 my promise。 ，看一下 await 关键字能不能等待这样的一个东西？ await delay，两千输出一下，OK，我现在输出一下，start 运行，start 两秒钟之后，OK，是不是而位置关键字也能识别自己写的 promise？
为什么能识别？ 只要你能符合 A 加规范，那么它就没问题。 所以你可以下来可以，可以多去做一些测试，是没有问题的。 那有的说，那我这个 promise 里边还没有写什么开启方法，还没有？
还有什么？ finally方法还没有，还有一些静态方法，什么or、race呀这些方法都没有。
## 注意，这些方法不是Promise A加规范的
A加规范就规定了你必须要有个认方法，它详细的说了这个认方法应该怎么来处理，有有几个参数，每个参数应该长什么样子，你具体处理该怎么去处理。 所以你把认方法实现了，就实现了Promise A加规范。 那么剩下的什么or还有那些东西，小事儿，真是小事儿。 最复杂的已经搞定了，其他都是小事儿。
后续的后续的，慢慢把其他东西。 一点点实现，你会发现其他东西实现就非常简单了。 OK，那么本篇，就算告一段落了。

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

## 相关资料

- 笔记.md
- 笔记.md
- 说明.md

---

⬅️ 上一篇：[手写Promise-遍历执行队列](/2026/12/05/duiyi/1717-interview-m04-010/) ｜ 下一篇：[手写Promise-catch和finally](/2026/12/05/duiyi/1719-interview-m04-012/) ➡️ ｜ 返回模块 ｜ 所属合集
