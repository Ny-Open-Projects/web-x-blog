---
disableNunjucks: true
title: "async和await"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "04 Promise"]
---

# async和await
> **合集**：笔面试专题 ｜ **模块**：04 Promise ｜ **阅读**：约 33 分钟 ｜ **篇目**：1711 / 2037


# async 和 await

先给 Promise 一个公正的评价：**它没有消除回调**——`new Promise` 的任务启动函数是回调，then 里也是回调。它的两大功绩是：①用链式调用**消除了回调地狱**，让回调有序进行；②把所有异步场景**统一**成"异步任务"这一种模型。统一的意义在于：官方此时才能出面出新语法——对象、函数民间也能造（Promise A+ 规范就是社区定的），但**语法只有官方能定**。异步统一之后，ES7（2016 年）推出了两个关键字：**async** 与 **await**，它们可以真正消除异步场景里的回调。

## async：标记函数

async 是 asynchronous（异步的）的缩写，**标注在函数前面**——普通函数、箭头函数、函数表达式、立即执行函数统统可以：

```js
async function m() {}
const f = async () => {};      // 异步箭头函数
(async function(){})();        // 异步立即执行函数
```

作用一句话：**被 async 标记的函数，一定返回 Promise**。

```js
async function m() {}          // 没 return
m();                           // fulfilled，数据 undefined（等价于 return undefined）
async function m2() { return 123; }
m2();                          // fulfilled，数据 123 —— 等价于 return new Promise(r => r(123))
```

两个细节：

- **返回值本身是 Promise**：`async function m(){ return new Promise(...) }` 的结果状态与数据**与该 Promise 保持一致**——相当于没标 async（标了也一样）。
- **函数执行中报错/抛错**：返回的 Promise 变为 **rejected**，错误对象（或抛出的值）就是失败原因。

## await：等待

await 表示等待某一个 Promise 完成，完成后**整个表达式的值就是完成后的数据**：

```js
async function test() {
  const data = await new Promise(resolve => resolve(11));
  console.log(data);           // 11
}
```

规则：

- **await 必须写在 async 函数内部**，否则直接语法错误：`await is only valid in async function`。为什么？因为"等待"本身就意味着当前任务也是异步的——我要等前一个任务完成才能继续，所以我自己也必须是异步任务（和链式编程的逻辑一致）。顶层 await 目前仍在讨论中，现在还不行。
- **等待的不是 Promise 会自动包装**：`await 1` 等价于 `await Promise.resolve(1)`，结果还是 1。
- **Promise 失败则 await 抛出异常**。失败的后续处理从"then 的失败回调"变成 **try-catch**：

```js
async function demo() {
  try {
    const res = await mockRequest(url);
    console.log("成功", res);
  } catch (err) {
    console.log("失败", err);
  }
}
```

> **语法糖**：async/await 没有带来任何功能上的实质变化，纯粹是用旧技术把写法变舒服——像糖，没营养但舒服。之所以觉得它难，是因为 Promise 没理解透；Promise 清楚了，它特别简单。

配套工具：把回调式的 setTimeout 封装成 delay（官方不敢改 setTimeout——改了老代码全崩，兼容性不敢动）：

```js
function delay(duration) {
  return new Promise(resolve => setTimeout(resolve, duration));
}
```

## 实战：循环表白 40 位女神

需求：女神名字放在数组里，**循环逐个表白，失败表白下一个，成功停止**。传统 Promise 写法相当麻烦，async/await 一遍成型：

```js
const beautyGirls = [/* 40 个名字 */];
function sendMessage(name) { /* 返回 Promise，fulfilled=同意，rejected=拒绝 */ }

(async function () {
  let isSuccess = false;
  for (const name of beautyGirls) {
    try {
      const reply = await sendMessage(name);   // 串行：等这一次完成才进入下一次循环
      console.log(name, reply, "表白成功");
      isSuccess = true;
      break;                                    // 成功就退出循环
    } catch (reply) {
      console.log(name, reply, "表白失败");
    }
  }
  if (!isSuccess) console.log("注定孤独一生");
})();
```

关键点：**for 循环里必须写 await**——不写的话循环不会等待，瞬间把 40 条消息全发出去，最后一起收到回复，显然不符合"依次表白"。失败被 catch 捕获后继续下一轮；全失败靠 isSuccess 标志位收尾（经典的查找问题写法）。整个过程**零回调**，代码回归最传统的顺序写法。

## 练习

1. 远程获取英雄数据的函数已标记 async——看到 async 标记**不用看内部**，它必返回 Promise。取数据两种写法：`getHeroes().then(list => ...)`，或立即执行 async 函数里 `await getHeroes()`；渲染就是把英雄对象 map 成 li 字符串、`join("")` 后赋给 innerHTML。
2. 完成 delay 函数（必须会写：setTimeout 的 Promise 化封装），再实现"等 1 秒输出 OK，共三次"：链式写法 then 接 then，或 async 函数里 `for` 三次 `await delay(1000); console.log("OK")`——后者舒服得多，改成十次也只改一个数字。

Promise 篇到这里结束。后续开发里最常见的场景就是：拿到一个标记了 async 的函数，用 await 获取远程数据——这个坎必须迈过去，后面的 Promise 面试专题接着消化。


## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

至此， promise 这一块东西就了。 ， promise 这个东西，它其实也体验到了，它并没有消除回调？ 它回调是没有消除的。 你看 promise 里边，写的怎么写的？
promise，溜了一个溜了一个 promise，然后这里边写了啥东西？ 这里边是不是有回调？ 是不是回调函数？
然后后边的 then then 方法里边是不是一个回调函数？
它其实没有消除回调，但它消除了什么？ 它有两个作用，第一个作用呢是消除了回调地狱，它不用回调嵌回调了？ 它可以使用链式编程，让整个回调函数呢有序的进行，这是它第一个好处。 第二个好处呢就是以后的所有的异步场景，其实都可以使用 Promise 来完成，那么就统一了。
不管你是公司也好，还是个人也好，张三也好，李四也好，处理回调，处理这个异步场景。 都把它变成一个异步任务，这样子，就把异步的处理呢统一的起来。 统一有什么好处？ 本篇看一下，统一之后的好处在于，官方这个时候就可以出面了。
既然呢都用了这种方式来处理异步，好，我就给你出一个新的语法。
## 注意，只有官方才能出新语法
你像这个函写个函数，写个对象，谁不会？ 也可以写？ 你不是官方，你可以写。 像这个 Promise 最早的时候是不是个 A 加规范？
最早的时候产生了一个社区规范，它就不是官方搞的，它无非就是让你去做一个对象，然后，做一个对象里面有哪些方法给你规定好，像一些对象、函数啊这些都已经这些东西呢不一定官方来搞，民间也可以搞出来，但是只有语法必须要官方规定，比方说什么关键字？ for 循环、while 循环这些就必须要官方规定，你民间是搞不出来这个东西的。 ，那么这个东西，于是由于的异步处理统一了起来，统一之后的好处就在于，你既然都使用了Promise了，好，我给你出一个新的语法，让你写Promise也好，让你去处理Promise也好，变得更加简单。 那么这个语法，就是本篇学的。
这个语法可以真正的消除回调，它不是说消除所有场景的回调，指的是消除异步场景里边的回调，它是真的可以消除了。 ，下面分析。 有了 Promise 之后，异步的任务呢有有了一种统一的处理方式。 那么 ES 官方呢就对它进一步进行了优化。
ES 七就是 ES 二零幺六，二零一六年出的，它就出了两个关键字，一个是 async，它的全称叫做那个 asynchronous，表示的是异步的；，await 表示等待，就出了这么两个关键字。 这两个关键词，让可以更加优雅的来表达 promise ，举看一下吧。 就来分开学一下，非常简单。 你把 promise 理解清楚了过后，这个 async 和 await 呢就并并不复杂了啊第一个是 async，表示的是 asynchronous，它是用来干嘛的？
它是用来修修饰函数的，就是它写它的写的地方也不能乱写，也不能随便找个地方写，它必须要标注在函数前边。 比方说像这种场这种场景，你看前面是用了一个 async？ 当然也有的时候呢是一个匿名函数。 比方说是一个箭头函数，那箭头函数可不可以用 async ？
可以标注在前面就可以了。 那么这就是一个异步的箭头函数。 比方说有的时候，写一个就是函数表达式，其实本质上跟箭头函数也是差不多的，那么也可以标注在前面。 那有的时候写个立即执行函数，比方说像这种立即执行函数？
那么前面也可以标注一个 async。 ，有的时候立即执行函数，它不一定是那个普通函数形式，它有可能是箭头函数。 箭头函数它本质上跟这个也有什么区别？ 它除了 this 指向，有一些细节上的区别，本质上它还是个函数表达式？
这也是一个函数。 那么前边也可以标记为 async。 那总之，它用来修饰函数，各种函数前边它都可以去标注这个 async。 那么这个 async 标注到函数前边有什么作用？
它就表明了这个函数百分之百、百分之一千、一万，它一定返回 promise此处观察一下吧。 ，这里，学全面去写一个 JS。 那么这个 JS ，就写个方法 M。 这方法我啥都没有。
那如果说我啥都不写的话，调用这个方法，它返回的是啥？ 它返回的那就是 undefined？ 因为它没有用 return，这个没问题吧？ 但是我只要在这个函数前面标记了 async，这个函数它一定返回 Promise，哪怕这个函数里面一行代码都没有，它一定返回 Promise。
你看是不是 Promise？ 就这么简单。 它表明这个函数它一定返回 Promise。 那么这个函数里边儿，你用如果说你用了 return，后边又跟了一个表达式或者值，那这里这个函数里边现在没有用 return？
没有用 return 就相当于是你 return 了一个 undefined？ 那么这个 return 就是返回的东西变成了什么？ 如果说你没有标记这个 async，那你返回的是啥？ 那就是啥？
但是你标记了这个 async，这个函数它的返回值。 表示的是 promise 完成之后的数据。 这张图，一定要脑袋里边一定要记下来。 完成状态是不是有个相关数据？
失败状态是不是有相关原因？ 那么这个就相当于是完成之后的相关数据。 那么现在下面分析这个 promise 是不是返回的是一个 promise，它的数据呢就 undefined。 当你不写这句话，跟写不写都是一样。
那如果说你返回一个一二三，那么完成它返它的 promise 呢状态就是一二三，简不简单？ 是不是特别简单？ 那么这样子，就这个这行这个函数这个代码，就相当于是这样子写的，一模一样的，就相当于是你 return 了一个 new Promise，然后，这里呢用了一个 resolve，这个 resolve 呢里边写了一个一二三。 下面这个代码是不是要麻烦一些写写起来？
上面那个代码是不是写起来要舒服一些，要简单一些？ 就那么回事儿，所以，不用太过于纠结，这个其实挺简单的。 有的朋友觉得这个有些之前，可能接触过这些关键词，觉得它挺难，是因为你 promise 没有了解清楚。 你 promise 了解清楚，这个特特别简单，你看着意思吧？
它其实就是一个语法糖。 语法糖，什么叫语法糖？ 就是它并没有带来功能性质的变化，实质性质的变化并没有。 它其实利用以前的技术，让你写起来更加舒服一点，就像吃糖一样？
吃糖没有什么营养。 但是能让你舒服，就是这么一个东西叫语法糖。 那这就是这个 a think 还 a think 这个关键字的作用。 那你看，我这里写了个方法，调用这个方法之后，这个方法返回的是啥？
返回的是个 promise。 那你要用怎么来用这个方法？ 那看看你怎么用，就是那相当于是就你怎么去用 promise 的。 调用这个方法是不是可以用 in ？
是不是可以用 in 或者用 data ？ 输出 data 是不是的输出的就是一、二、三？ 输出也是，它返回的就是 promise 。 promise 该怎么用，它就怎么用？
就这么简单。 那你看，那如果说这个方法里边它返又返回了一个 promise ？ ，如果说啊这里边返回的是，比方我 new 了一个 promise， resolve ，我这里 set timeout 一秒钟之后 resolve 一、二、三，那你看这个方法它返回的是一个 promise？ 它又标记为 I think。
按照逻辑来讲的话，它应该是怎么回事？ 应该是这个方法它返回了一个 promise，然后，这个 promise 的数据呢又是一个 promise？ 因为它 return 的 promise，return 是啥？ 那么这个 promise 的数据就是啥？
那它的数据呢就应该也是一个 promise。 按理说是应该是这个逻辑，实际上不是的。 像这种情况，它会给你进行一个特殊处理。 如果说你这个函数返回的是一个 promise，那么就相当于是你没有标记这个。
明白了吧？ 你标记跟没标记是一样的，因为标记这个返回的就是 promise？ 你没有标记的话，返回的还是 promise，所以说这个相当于是你没有标记。 当然你标记上也没有没事儿，标记过了它其实就是这个 promise 拿到的。
因此，这里调用这个函数， z z，那么它一一秒钟之后它就会输出一二三？ 一秒钟之后完成，完成之后它就运行这个函数，输出一二三，道理是一样的。 ，就是相当于没有标记，就这么一种情况。 那我这里的解释更加准确一点，就是说，如果说你返回的是一个 Promise，你看这个返回的是不是 Promise，那么这个函数得到了 Promise ，它的状态和数据跟它保持一致。
其实你就这样理解，你相当于是你没有写这个 async这是关于这一点，一个小的细节。 ，另外，如果说你这个函数执行过程中报错了，那比方说，我这里，刚我这个示例里边呢是直接抛了一个错误。 那有可能？ 我不是抛了错误，是直接本身代码报错。
比方说，我这里写了一个数据，然后，我去调用这个数据的 tostring 方法？ 那我是不能没有这个 tostring 方法的。 所以说我运行这个函数的时候，我给他注册两个回调，一个是成功之后的回调，一个是失败之后的回调。 成功的时候我返回一二三吗？
失败的时候我输出这个错误。 那么你大观察一下，他会运行哪个回调？ 它其实是会运行失败的一个回调。 它这个函数执行过程中，如果说报了错，那么相当于是因为这个函数返回的一定是 Promise？
那么就相当于是这个 Promise 怎么样失败了下面分析，是不是运行到这个？ 那如果再看的更加清楚一点，就是把输出一下 m 函数的返回结果。 你看它返回的是啥？ 返回的是一个 Promise，这个 Promise 是 rejected，表示失败了。
那么后边是一个失败的。 错误失败的原因就是抛出了一个错误？ 那么这就是这种场景。 它总之这个函数返回的是Promise，要么成功，成功就是正常执行完，然后return的结果就是成功之后的数据。
那么还有一种就是失败，失败的话那就是它中间如果说抛了错，它就失败了。 ，这是这个async关键字。 ，然后下面这个await，await怎么表示什么意思？ 它表示等待某一个Promise完成。
## 注意，这个 await 关键字它必须要写到函数里边
你说你不能这样子写，比方说这个这是一个 promise？ 返回了一个 promise，我这里写个就这样子写吧。 那么调用这个函数，在前边你是不能这样子写的，为什么？ 因为 await 是个关键字，它这样写要报错的。
你看，告诉你语法错误，你看这个错误是不是语法错误？ Syntax。 他说，await呢 is only valid in a sync function. 它表示什么意思？ 表示await它必须要在一个函数里边，而且这个函数还必须要是async的，标记为async的函数。
也就是说，这个代码，如果说你要运行这个代码，你就必须要写到一个函数里边，必须要写到一个函数里边。 将来，我可能过了一两年之后，现在正在讨论要不要把这个await升到顶级代码，就不在函数里边也可以用。 ，当然都希望这样做，但是目前，因为一些细节上的原因，这样做还有点冒险，所以说目前还正在讨论步骤。 可能过了一两年，它就可以这样子写，现在还不行，必须要放到函数里边，而且，这个函数还必须要标记为 async，就这么个意思。
那么现在，去调用这个 test 函数。 那么首先你看这个 test 函数标记了 sync 后，它是不是也返回 Promise？ ，那么这里这个函数里边，可以等待。 这个，这个 promise，明白这意思吧？
这个 await 什么意思？ 它表示的是等待某一个 promise 完成。 那你看 m 这个函数返返回的是不是 promise？ promise 完成之后，整个这个表达式它会得到一个什么？
它会得到一个数据。 当你要去接收的话，你可以接收； 不需要的话，就不不需要。 这个数据是什么？ 就是这个 promise 完成后的结果。
明白这意思吧？ ，比方说我这样子写 resolve，我写个幺，这是不是个 promise？ 那么这个 await 什么意思？ 等待这个 promise 完成。
那管你是什么时候完成，你立即完成就完成，你一年之后完成，那我也得等，反正等你完成。 等你完成过后，这个整个表达式返回的是完成之后的数据。 你完成之后的数据是幺幺，那么在这里把幺幺赋值给 data。 那么这里边我就输出给他看一下吧。
你看是不是幺幺那么调用这个 m 函数？ 那思考一想，这个会输出什么样的结果？ 那你看吧，m 这个函数是不是返回的是什么 promise ？ 那么这个 promise 完成之后返回的是什么？
一二三？ 那么这里是不是得到一二三？ 其实这个代码，就相当于是怎么写的？ 就相当于是这样子写的，m z 等它完成之后输出它的值，是不是就是这个代码？
是不是就是个代码？ 其实是一样的，它只是呢用了 await 语法，是不是把回调给我消除掉了？ 你不用去用回调的模式了，这样代码是不是看上去更加舒服一点？ 等待这个 promise 完成，完成之后的数据放到变量里边？
那么这样子看上去舒服很多。 那么，这样解释一下，为什么他要说这个 await 必须要放到 async 里边函数里边？ 为什么会这样子？ 思考一想这个道理。
其实这个跟现实这样逻辑是挂钩的。 你有两个任务，你要等待第一个任务完成之后，我才能继续进行这个任务。 那么第一个任务是异步的，第一个任务是一个 promise，是一个异步任务。 那么我请问你，它是不是一个异步任务？
是不是也是一个异步任务？ 就跟之前说的学的那个链式编程是一样的。 后续任务它也是一个异步任务，我要等待前一个任务完成之后，我才能继续进行下去。 那我本身也需要等待一段时间？
那比方说，举个实际的例子，这里，我用一个 delay，duration ，你给我传一个等待时间，那么这边，我就返回的是什么？ 返回一个 prom。 Promise，我用传统的方式，这个函数要会写。 DN 这个函数，set timeout duration 是不是之前写过的？
没错这个函数我就没有用 async 来写，因为这个地方，set timeout 呢本身是回调模式。 这个它，因为他说那既然有了 Promise 过后，set timeout 像这种函数，它为什么不给你做成 Promise 的这种形式，还用还要使用回调？ 他不敢，他不是说他不想。 他不敢，因为他这里他这一改的话，以前的代码好多都要出问题。
他考虑以前的问代码的兼容性，他不敢改。 所以说，这一块，自己把封装一下就完事儿了，把这些 timers 封装成 delay 函数，延迟。 它返回的就是个 promise？ 等待一段时间过后，这个 promise 完成有了这个函数之后，你看怎么来使用这个 await 来使调用它？
可以等待，比方说之前要咋写？ 之前可能是这样子写的。 D内，比方说得等待一秒钟，然后，去执行某一个东西，执行某个东西。 以前是不是得这样子写？
是不是有回调运行？ 你看是不是等了一秒钟执行某个东西？ 这个很简单吗？ 可不可以这样做？
可以。 但是有了 await 之后，就有了而 think 和 await 关键字之后，可以这样子。 我再新开一个任务，这个一这个任务，就是等待一秒钟之后去执行这个东西，就把这件事儿呢封装到一个函数里边。 我就调用这个 delay，等待一秒钟，它返回的是不是一个 promise？
那我等待它，等待它完成那这个时候，我不需要完成之后的数据。 你看，完成之后是没有数据的。 那我这个地方，完成之后没有数据，我也不需要。 不需要的话就直接等。
等待它完成，完成之后？ 在输出执行某个东西，效果是完全一样的。 那你看上面代码看上去舒舒服，还是下面个代码看上去舒服？ 下面代码是没有回调的，就舒服很多。
但是，唯一的美中不足的地方，就是必须要把它放到一个函数里边，因为它我要去等待它完成，那我本身也是个异步任务？ 这个逻辑是通的。 ，有的时候，有的时候我觉得这个函数就是为了写一个 await 我生成一个函数，那有的时候可能会这样的写。 把它写成一个立即执行函数，把它写成一个立即执行函数，对，效果是一样的。
当然了，你也可以使用箭头函数，效果是一样的？ 这就是 await那么这是 await 的基本用法。 ，有一些细节说一下。 而微层，也可以等待其他数据。
比方说，你等待的不是 Promise，那么这个就相当于是什么？ 比方说，你这里等待的是一，比方说，我这里举个例子，输出 data，那么输出什么？ 它输出肯定结果也是一。 这就代码就相当于是什么？
如果说你等待的不是 Promise，那么它会给你变成 Promise，它怎么变？ 就是你这里不是 Promise，它就把你。 这里的表达是这个结果，比方结果是一，他就给你变成这个样子，明白吧？ 总之，always它等待的一定是promise。
如果说你写的不是promise，它就可以变成这种格式，把你写的东西放这儿。 所以说，最终还是promise等待的，这是一个细节。 ，另外一个细节，就是说，如这个promise它不一定是成功，有可能会失败。 那如果说它失败了，我这句代码它就会报错，它就会抛出一个异常。
举个例子吧，比方说我这里不一定是成功，我有可能会失败，那我就比方说写写失败，那么这就代码了，它就会得到一个异常，一秒钟，一秒钟之后它就会抛出一个异常，你看是不是得到一个异常？ 那么如果说你要处理失败的话，以前得怎么写？ 以前是不是得这样子写？ 我 define，然后呢成功之后干？
我输出成功，然后呢失败之后干？ 我输出失败原因，或者是输出失败。 我以前是不是要用回调的形形式来写？ 那你看现在是怎么写法？
新的写法，新的写法的话，它由于它这里会抛出异常，所以说可以利用那个基础部分学习的 try catch。 这是成功的代码。 如果说执行过程中这句话报错了，是抛出了异常，可以开启，让它转而运行这里的代码。 这就是失败的原因！
你需要的话就用，我这里不需要，打印失败。 ，这里直接打印成功？ 就写成这么一种格式。 你看上面那个格式，看上去是不是舒服很多？
没有回调？ ，失败？ 那这就是 await 它的处理方式这就是本篇内容，其实内容不多，就两个关键词，它其实就是在 Promise 基础上让你进一步代码写上去更加舒服一点。 现在回到。
最开始学习Promise的问题，又是的问题了告诉，你小瞧他了。 他的女神可不只只有四个，他的女神可能是四十个，可能是四百个？ 还是很厉害的人。 那么现在这种情况怎么办？
刚才之前四个女神都要写一大堆代码，那四十个他是不是写的更多？ 你看现在用本篇的think和位置，非常舒服的解决。 那么，如为了方便编写这个表白代码，所以他决定，把这个四十位女神的名字呢放到一个数组里边，叫做 beauty girls，美女这边全是他的女神的名字。 用小本记一下。
然后，他决定循环这个数组，一个表白，失败了就表白下一个，成功了就停止
那么这个代码怎么写？ 我把之前代码从头写一遍，好，复制。 把这个代码弄过来，这就是一个最终的完美的解决办法。 你看这个代码，看最终写出来就非常舒服了。
总之，这是个女生的名，女生的名字数组，全是字符串数组随机生成的扔这儿。
然后这是之前那个函数 send message 发送表白短信，这不变，返回的是 promise
那有人说前面要不要标标几个 async 不用了？ 因为它返回的就是 promise，以标记而 send 的目的不就是让它返回 promise 吗？ 你这里返回的本身就是 promise ，所以说不用了接下来就。 接着之前那些，那么现在怎么写？
只如果说你用传统的那个 promise 写，还是麻烦？ 能不能写？ 其实可以写。 有兴趣的，下来可以想一想怎么写？
还是挺有点麻烦的。 能写，肯定是能写，能用循环来写。 现在用 async 和 await 的话，非常的舒服。 你看怎么写？
## 首先我写个立即执行函数，这个函数，肯定是一个异步函数 async 函数
有的时候说异步函数，它就指的是就是。 这个函数返回的是 promise，这是个异步函数。 像这个就是个异步函数？ 它不一定是标记的 async，它只要返回 promise，它就是个异步函数。
由于 async 标记之后，它一定返回 promise，所以 async 标记过后的函数一定是异步函数，这么个逻辑。 为什么把它写成一个异步函数？ 因为它里边要用 await，看看怎么写。 它不是有很多女生吗？
我就循环用 for 循环。 循环每一个女生的名字，Beauty Girls？ Girls，好，这里输出女这女生的名字。 你看是不是循环了，得到所有的女生名字了？
接下来，在某一个对每一个学生，去 send message 发送消息，把名字传进去
是对每一个女生发送消息？ 那如果说你直接这样子写的话，他就同时发送消息了。 第一次循环发送个消息，他不会等的？ 不会等这个消息，不会等这个任务完成，他马上就进入下一个循环，又发送一个消息，他不会等那个消任务完成，所以他瞬间就发送了很多消息？
然后，最终一起收到回复
那这样子显然不合适。 我要一个发，那怎么办？ 我就是可以在 for 循环里边去写 await。 每一次循环，你别着急进行下一次循环，你先把这个代码等了，等一下再说。
等它什么？ 等它那个 promise 完成，这是不是 promise 完成之后？ 之前是怎么做的？ 用 then？
现在不用 then 了。 完成之后，它会返回一个完成之后的数据。 完成之后不是有数据吗？ 那这个数据？
按照之前的写法，完成之后的数据是什么？ 一个字符串表示女生的回复。 失败之后，也会有个字符串表示女生的回复完成之后会拿到一个回复，就输出？ 那么再再输出一个，表白成功。
现在来运行看一下。 第一个，你看是不是一个进行，一个进行？ ，那为什么进行一个没有进行到下一个？ 是因为第一个就失败了，失败会怎么样？
之前说了。 而wait等待的时候，如果说发生了失败，它就会抛出一个异常，这句代码就报错了。 报错的话，整个代码是不会往后执行吗那么如果说我这里是不是要去处理这个错误？ 可以用try开启。
上边是没有报错的情况，没有报错是不是成功了？ 成功之后拿到成功的消息，输出成功的消息，让表白成功如果说失败了。 失败了，他是不是会给我一个失败的原因？ 失败的原因是什么？
是不是也是一个回复字符串？ 那么这里可以说可以接，也可以接受到一个 reply 回复。 那么输出一下回复，这里输出一下，表白失败看一下一个来。 第一个是表白失败，第二个也是表白失败，第三个表白失败，就是一直往后都表白失败？
表白失败这表白成功了。 这里所以还有 bug，什么 bug？ 就表白成功之后，不需要进一步表表白了，不需要继续表白了。 那怎么办？
很简单，这里是循环？ 表白成功之后退出循环再看一下运行，暂停，就不再往后面继续表白了。 失败，失败，失败了过后就继续循环？ 失败，失败。
表白成功是不再继续了？ 这个代码看上去是不是舒服太多了？ 它没有回调吗？ 整个过程一看有回调吗？
没有回调，它变成了一种最传统的那种代码书写方式，非常的清晰。 要循环所有的女孩名字，依次发送短信。 每一次发送短信要等，还不着急进行下一次循环，等一下。 但表白成功还是失败？
成功了过后，我就输出成功的回回复消息，然后输出，然后结束循环，不再继续了。 失败了，如果说失败了，转而进入失败的处理，处理过后继续循环？ 这个代代码逻辑很好，很容易理解那如果说如果说全部都失败，全部都失败过后，可能还要输出一句啊总结性的话。 那这个又怎么办？
那这个处理的方式，跟过去 JS 基础里边相当于是一个查找问题？ 循环查找每一个女孩的回复结果，看一下如果说。 只要有一个成功了，那就成功了； 所有的失败那就失败了。 所以就用一个 flag 吧，用一个变量就完事儿了。
就是，以 success 是不是成功了？ 默认是没有成功。 只要有一个成功了，你就把它设置为 true？ 那如果说循环结束过后都没有成功，就一直是失败，一直是失败，那么这个代码就不会运行？
这是个非常基础的编程问题，相当于是个查找问题。 要先把它设置为 force 成功之后就把它设为 true。 如果说都没有成功，那最终还是不是还是 force？ 所以说出了循环之后，出了循环之后，判断一下这个变量。
如果说这个变量还是 force，还是没有成功？ 这感叹号啥意思？ 感叹号，感叹号就是没有的意思，不是没有就这个感叹号否定的意思。 但如果说还是没有成功，那么最后就输出，注定孤独一生，四十个都不行，那就没办法。
那就不用一个等了！ 就成功了，那这句话是没有输出这里停止。 ，把名字改改少一点吧，就两就两个吧。 ，在运行这里是不是输出了？
你看，像像这个代码，看上去有清爽很多，整个过程没有毁掉。 这就是 async 和 await ，给开发。 Promise 的异步场景，带来了一些好处。 那么整个 Pro 异步，就学习完了。
然后最最后，还有一节课，就讲专门来讲这一块的面试题
好，先来做一下本篇的练习题。 练习题有两道题，第一道题，他告诉你有一个函数已经给你写好了，这个函数里边咋写的，你现在不用管，因为这是你后边要学的。 现在呢还有点超纲，但是呢这个函数已经写好了，注释也给打好了，你要知道怎么运用。 这个函数，它是远程获取王者荣耀所有的英雄数据。
你要知道它怎么用，看一下这个函数标记的是啥？ 标记的是不是 async？ 那么这个函数返回什么类型？ 返回什么类型？
返回的它一定是 promise。 只要你看到一个函数标记为 async，看都不用去看函函数里边的东西，它返回的一定是 promise，一个异步任务。 你在调用这个函数过后，它返回的是啥？ 返回的是Promise，那你是不是可以用Z？
成功之后是不是可以拿到一个东西，拿到一个相关的数据？ 输出一下数据，来看一下，就成功之后这个数据是啥运行看一下吧。 open with Z F十二，是不是得到一个数组？ 成功之后得到一个数组，这个数组呢是所有的王者荣耀的英雄。
每个英雄是一个对象，那是不是你后边可以接着处理的？ ，当然了，你除了用这种方式，是不是还可以用这里后学习的，think 的方式？ ，写个立即执行函数吧。 调用这个方法，它返回的是 promise，promise 是不是可以等待 await 等待它？
等待它完了过后，成功之后是不是可能拿到成功之后的数据？ ，如果说你要处理失败的话，你就用 try catch。 我这里不需要处理失败。
然后这里刷新一下，是不是还是可以拿到这个数据？
看到没？ 那么这样这种下面这种写法，就它就没有这个 in 里边的回调。 其实这种写法它也是一个语法糖，它最终还是肯定使用的是 in 。 就写起来要写的舒服一点这里输出了这个得到所有的英雄数据了。
那么接着的要求是把它显示到这个 UL 里边拿到这个 UL 了。 document 也是给你这个 ID，就是这里要做啥？ ，老问题了？ 我要生成每个英雄生成一个 LI，这个英雄是一个数组吧？
每个英雄是一个对啥？ 是一个对象吧？ 是个对象。 那每个英雄把对把每个英雄的对象变成啥？
变成一个 LI，不就做这个事儿吗？ LI 里边的内容？ 我只需要拼接英雄的名字，点 CN，对以前。 做过很多次了？
就不再反复的说了。 于是，会拿到一个新数组，这个新数组的每一项呢是一个 LI 元素。 刷新，啥？ 他说 documents get ，这写错了。
刷新，get elements by id 哪里写的有问题？ 我昨天没有写等号。 ，你看是不是拿到一个新的数组？ 这个新的数组把每一个英雄对象变成了一个 LI 字符串。
然后，接下来用什么？
用 join 把那个字把这个数组拼一下？ 刷新，是不是拿到这么一个字符串了？ 把这个字符串使用 inner at 没有复制过去，是不是完了？ 刷新，就拿到所有的英雄了？
这是第一道题，可以。 ！ 听着，每道题我之前，你可以尝试做一下第二题。 第二题，第第一个问题，让你完成D内函数。
这个函数是不是之前做过的？ 而且刚刚才写过的！ 你自己写，我这里不讲，直接copy过来了。 这个没什么好说的。
这个函数要会写，就是其实这个函数就是封装set timeout，set timeout这种形式，变成promise的这种形式。 ，这个函数等待一段时间，它返回一个 Promise。 之前呢是 setTimeout，是等待一段时间然后运行一个回调？ 现在是等待返回一个 Promise，这个 Promise 等待一段时间之后它会自动完成，没什么好说的。
然后，利用这个 delay 函数让你做这么一件事儿：等待三次啊
看下面，先等待一秒，然后输出一个 OK，再等待一秒，再输出一个 OK，再等待一秒，输出一个 OK。 怎么写？ 你自己去想办法写一下好了没我看一下，不知道里面是怎么写的？ 这里可以有两种写法，一种就是用 Promise 的 API 来写，等待一秒钟，then 输出什么 OK？
然后，返回下一个任务，又等待一秒钟，又等待一秒钟，然后输出 OK，再等待一秒钟
然后，是就是一个任务接一个任务？
链式编程这种写法其实要比那个C用回调很肯定要好。 它没有地回调地狱，它没有一个回调套一个回调？ 这样子肯定要舒服的多。 一秒钟，我这里，这里有没有接个车？
有点热看，等待一秒钟，OK，再等待一秒钟，OK，再等待一秒钟，OK，好，结束了。 也可以利用本篇学下的东西，那写下更加舒服了。 你看，我用 await 和 think，这是个一步函数。 我在这里边直接写个循环就完了，循环几次？
循环三次？ 不是要输出三个 OK 吗？ 每一次循环干？ 等待。
一秒钟输出，OK。 那你看这个代码哪个舒服？ 肯定上面这个舒服太多了？ 循环三次，OK，OK，OK，效果是完全一样的，然后循环结束了。
而且这样子特别好维护，比方说我要等待，我要做十次这样的事儿，我这就改成十就完事了。 ，其实下面的代码呢也可以用循环，只是有点麻烦而已，有点麻烦的。 用这种形式比较。 比较方便一点。
OK，那，有没有知道下面这个东西怎么能用循环写？ 你可以自己想想办法。 ，想不出来也没事儿，反正有了生成微草之后，又可以用上面那种写法更加舒服那么Promise呢学习呢异步任务的学习又结束了。 花了不少的时间，来学这个东西，因为这个东西特别重要，一是面试题特别考，考试题很密集，另外呢就是。
这本身也是一个比较有难度的地方。 前端有难度的地方其实不多，这算算是一块儿。 另外，就它其实跟以后开发呢影响呢倒不是特别大。 ，以后开发对你的影响是啥？
对你影响就是这个，其实就是第一题，告诉你有一个函数，它标记为 async，你要知道去怎么，就是它是一个异步函数。 甭管它标没标记 async，反正它返回或者是 promise。 它能拿到一些远程的数据，需要用这个函数去获取到远程数据，就这样获取。 其实跟以后经常会写这种代码，其他场景有没有用到Promise的时候？
有，不多，最常见的场景就是这个。 但是如果说你这一块儿仅仅你去把这一块儿东西按部就班的背下来也不行，因为反正也会有很多隐患。 所以花点时间把它学了，反正早晚都得学的，这个坎儿必须要迈过去的！ 加油吧把本篇的完成。
后边会哪一节课专门来讲Promise面试题，一定要看啊本篇的内容到这儿了，拜拜。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

**`frontend-interview-promise-master/frontend-interview-promise-master/04. async和await/练习题参考答案/p2.js`**

```javascript
// 完成delay函数
// 该函数可以等待一段指定的时间
// 返回Promise
function delay(duration) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      resolve();
    }, duration);
  });
}

// 利用delay函数，等待3次，每次等待1秒，每次等待完成后输出ok
// 等待1秒->ok->等待1秒->ok->等待1秒->ok

(async () => {
  for (let i = 0; i < 3; i++) {
    await delay(1000);
    console.log('ok');
  }
})();

// delay(1000)
//   .then(() => {
//     console.log('ok');
//     return delay(1000);
//   })
//   .then(() => {
//     console.log('ok');
//     return delay(1000);
//   })
//   .then(() => {
//     console.log('ok');
//   });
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

## 相关资料

- 笔记.md
- 笔记.md
- 说明.md
- 笔记.md

---

⬅️ 上一篇：[Promise的静态方法](/2026/12/05/duiyi/1710-interview-m04-003/) ｜ 下一篇：[Promise相关面试题](/2026/12/05/duiyi/1712-interview-m04-005/) ➡️ ｜ 返回模块 ｜ 所属合集
