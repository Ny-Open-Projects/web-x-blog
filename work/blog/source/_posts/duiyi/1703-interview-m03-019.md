---
disableNunjucks: true
title: "函数柯里化"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "03 JavaScript"]
---

# 函数柯里化
> **合集**：笔面试专题 ｜ **模块**：03 JavaScript ｜ **阅读**：约 34 分钟 ｜ **篇目**：1703 / 2037


# 函数柯里化：概念、应用、通用实现与经典面试题

函数柯里化（currying，又译卡瑞化/加里化，国内一般叫柯里化）是面试高频题：既问概念，也常让你手写一个柯里化函数。

它属于函数式编程

编程范式两种：**命令式**（想清楚每一步怎么实现——我们一直写的都是这种）和**声明式**（只说要什么结果——HTML、CSS 就是典型的声明式语言，`color: red` 声明要红色，怎么实现不关心）。函数式编程属于声明式，入门门槛较高（涉及很多数学知识），但**柯里化是其中比较简单的一个知识点**。

**定义**：把**接收多个参数的函数**变换成**接收单一参数的函数**，并返回接收余下参数且返回结果的新函数。由逻辑学家 Haskell Curry 命名。直译很绕，看例子秒懂。

## 快速入门

```js
// 原函数：接收两个参数
function add(x, y) { return x + y; }

// 柯里化改造：每次只接收一个参数，返回一个新函数
function add(x) {
  return function (y) {
    return x + y;
  };
}
console.log(add(1)(2));   // 3
```

调用 `add(1)` 返回的是那个内部函数；内部函数用到了外层的 x——**这里利用了闭包**（不清楚闭包的建议先看闭包章节），最终拿到 x 和 y 求和。看完例子回头看定义，就看得懂了。

## 实际应用：真的有用，不是噱头

柯里化最大的好处：**固定参数（参数复用）**。

**场景一：参数复用**。校验函数 check(reg, str)：每次正则相同、只有待验证字符串不同，但你每次都得把正则再传一遍。柯里化后：

```js
function check(reg) {
  return function (str) {
    return reg.test(str);
  };
}
const checkABC = check(/abc/);      // 固定下正则，得到新函数
checkABC('abcdef');                 // 以后只传不一样的参数
// 正则要换？再 check 一次拿到新函数即可
```

参数多的函数同理：五个参数里前三个总是相同，柯里化把相同的固定下来，每次只传变化的。

**场景二：提前确认**。跨浏览器绑事件：

```js
const on = (function () {
  if (document.addEventListener) {
    // 标准浏览器
    return function (element, event, handler) {
      element.addEventListener(event, handler, false);
    };
  }
  // IE
  return function (element, event, handler) {
    element.attachEvent(`on${event}`, handler);
  };
})();
```

不柯里化的话每次绑定都要判断一遍 addEventListener 是否存在；柯里化后**判断只做一次**，on 永远是其中一个函数——提前确认走哪个分支，避免每次重复判断。项目里封装这类兼容代码非常常见。

## 封装通用柯里化函数

期望用法：`curry(fn)` 返回一个函数，参数可以一次传够，也可以分多次传，**凑够 fn 的形参数量才执行**：

```js
function curry() {
  const fn = Array.prototype.shift.call(arguments);   // 第一个参数：要柯里化的函数
  const args = Array.prototype.slice.call(arguments); // 第一次调用时剩余参数，转数组

  function _curry() {
    args.push(...arguments);                          // 新传的参数推进 args
    if (args.length === fn.length) {                  // fn.length = 形参个数
      return fn.apply(null, args);                    // 够了：执行并返回结果
    }
    return _curry;                                    // 不够：继续返回函数等着收参
  }
  return _curry;
}
```

要点：`arguments` 是伪数组，用 `Array.prototype.slice.call` 转真数组；`fn.length` 能拿到函数的形参数量。调用方式很自由：`curry(add, 1)(2)(3)(4)`、`curry(add, 1, 2)(3, 4)` 都行，凑够就执行。写进自己的工具库，以后要柯里化直接调。

## 经典面试题：参数个数不固定的累加

```js
add(1)(2)(3)          // 6
add(1)(2, 3)(4)(5)    // 15
```

和普通柯里化的区别：**参数个数不固定**，凑不够"固定数量"就执行不了。思路还是柯里化（每次收集参数），但**何时结束**靠 `toString`：

```js
function add() {
  const args = Array.prototype.slice.call(arguments);   // 不用排除第一个，全收
  function _adder() {
    args.push(...arguments);        // 继续收集
    return _adder;                  // 一直返回函数，可以无限调用
  }
  _adder.toString = function () {   // 触发 toString = 通知"参数够了"
    return args.reduce((a, b) => a + b, 0);
  };
  return _adder;
}
```

`console.log(add(1)(2)(3))` 输出时会隐式调用 toString → 求和。没调 toString 之前它一直返回函数，你随时可以继续传参。利用的就是"对象转字符串时调用 toString"这一语言机制。

**真题口径**：柯里化就是把接收多个参数的函数变换成接收单一参数的函数（并返回接收余下参数的新函数）；它的实际价值是固定参数复用与提前确认。理解之后用自己的话组织出来即可。


## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

， 好，本篇下面分析这个，函数颗粒化，这个是面试中啊也是很大概率会出现的一一道题。 他就会问你什么是函数颗粒化，甚至让你自己写一个这个颗粒化函数那这边的话，从这么几个点来介绍。 那首先的话就是介绍一下这个什么是这个函数颗粒化，或者说这个颗粒化函数。
然后接下来的话，下面分析一个这个颗粒化函数的一个快速入门示例
然后知道了什么是这个颗粒化之后，然后下面分析这个颗粒化函数，它在开发中的一个实际的应用，它有没有实际的应用价值？
它究竟只是这个噱头而已，还是说就是实际开发中它确实挺有用的？
然后接下来来封装一个这个颗粒化函数，最后就是什么？
## 最后就是呃拿一道经典的这个颗粒化面试题
看一下，一个来看。 那首先第一个，第一个的话，首先简单介绍一下，这个，什么是函数颗粒化，或者说什么是颗粒化函数？ 它这个的话，其实是属于这个函数式编程里面的啊一个内容。 当然，关于这个什么是函数式编程，它其实是就是另外一种编程范式了，它又是属于这个声明式编程的。
就常见了两种这个编程范式，一种是命令式。 一种是声明式，就之前一直接触的都是什么？ 都是命令式。 命令式的话，就是最大的特点就是，你要去想我每一步要怎么实现。
但声明式就不用。 声明式的话，就是我告诉他我想要什么，然后接下来的话，我直接就是，就是书写我要的结果就可以了。 比如说典型的，HTML、CSS，他们就是声明式的语言。 那你想想，你写那个CSS？
我写个color red。 我是不是声明我要红色？ 但具体它怎么实现，然后得到的红色，是不关心？ ，这个就是不同的两种编程范式。
但是这个函数式编程的话，它总的来讲的话，其实入门是比较困难的，比较困难，因为它里面涉及到很多这个数学里面的这个知识，就入门的门槛比这个命令式编程要高很多。 那的这个颗粒化函数，它属于这个函数式编程里面的一个这个知识。 ，然后这个知识的话还是比较简单的。 这边下面分析，首先在计算机科学中，颗粒化，英语叫做这个 carry，又译为什么？
卡瑞化或者加里化，但一般就是国内译为都是就叫做颗粒化。 它指的是什么？ 好看这句话，它指的是把是接收多个参数的函数。
## 注意，首先它是把这个接收多个参数的函数，把一个函数
变成一个什么？ 变成另一个函数，看到没有？ 把下面分析，这边把什么？ 把一个函数变成一个函数。
那把一个函数变成另外一个函数，那把这个函数什么样的函数？ 接收多个参数的函数变成什么样的函数？ 变成接收一个单一参数的函数，看到没有？
然后，并且把这个函数把它返回出去，这个其实就是克里化
那说起来的话是比较绕的？ ，一会儿让看个实际的例子，就明白了下面这个技术是由这个克里斯托弗啊斯特雷奇以这个逻辑学家这个哈斯凯尔加利命名的，就是以一个人名，就是这个人人的名字，他是个逻辑学家，然后就是这个克里斯托弗斯特雷奇就以这个逻辑学家的。 这个名字来命名的，好，然后其他的直觉上，然后颗粒化生成。 如果你共固定某些参数，你将得到接收余下参数的一个函数。
但现在你来看这些的话，你理解都不深？ 你看上去就是这句话，你也不知道他在说什么这边下面分析一个这个快速入门的这个示例，就知道了啊比如这边，这个例子很简单？ 我把这个例子。 我把这个例子复制过来，拿过来！
我把这个放大一点吧好，把这个例子拿过来。 这个是一个很简单的例子啊？ 有一个这个 and 方法，and 函数，and 函数，不能说方法，以对象的形式调用才是方法这边的话是这个 and 函数，那它接收什么？ 是不是接收两个参数？
x 和 y？ 那接下来这边返回，返回是不是 x 加 y？ 那这个函数它就是接收什么？ 是接收多个参数？
该函数就是接收多个参数。 好了，接下来的话，要对它进行一个这个颗粒化，要将它进行颗粒化。
接下来，接下来要将其进行颗粒化
颗颗粒化，那颗粒化的核心就是什么？ 把它重新变成一个什么？ 是不是只接收一个参数的？ 所以，这边的话，这边 function 然后 add ，你只接收一个参数，但你只接收一个参数是不够？
然后怎么办？
这边的话，给你返回一个返回一个函数。 看到没有？ 我给你返回一个函数，然后接下这个函数的话，然后接下再接收剩下的这个参数然后接下来的话，这边 return x 加一个 y。 看到没有？
我每次我的函数只接收几个参数？ 是不是只接收一个参数？ ，无论是这个 end 还是它返回的这个函数，只接收一个参数那接下来这边在调用的时候，就可以干嘛？ 这边就可以这样子。
我首先传个一。 那传一个一，这个是不够？ 那传一个一之后，一传进来，x是一，那接下来它会返回一个什么？ 是不是会返回一个这个函数？
也就是说，你整个这一块它得到的返回值是一个什么？ 是一个函数，什么函数？ 就是这个函数，看到没有？ 就是这个函数。
然后接下来的话，这边再来传二，然后接下来它这边返回x加y啊
这边可以试一下，我这边的话。 log，好，这边下面分析，走，看到没有？ 这边是不是搞定了然后怎么还输出了两个方形？ ，这里，把这儿注释掉，把这儿注释掉，OK，是不是搞定了？
你看这就是一个颗粒化函数的一个快速入门示例。 这边回来看一下。 这边，刚才写的代码，好，在上面的代码中，就对这个 and 函数进行了一个柯里化改造，干嘛？ 只接收一个参数，但是返回的也不是值了，而是返回的是一个什么？
是不是一个函数？ 那这个函数也接受一个参数，然后利用闭包的特性，注意这里利用到了闭包。 如果你不知道什么是闭包，建议你去把这个闭包这个章节啊先看一下。 这里的话很明显。
你看这里是不是很明显用到了b八？ 这边，这个x x的话就来源于这个and作用域的这个x然后，然后最后，然后访问到最开始传入了x的值，最终返回x和y的和。 ，你把这个例子看了之后，你回头你再过来来看，他把接收多个参数的函数变换成接收一个单一参数的函数。 你现在是不是感觉就要看得懂一些了？
稍微看得懂一些了，当然现在的话，对这个概念啊稍微清晰了一些。 但是现在肯定一定会有一个新的疑问，就什么疑问？ 是我为什么要这么做？ 我以前我像这边，我传两个参数好好的，我干嘛我这边我要搞成这样子？
这么复杂？
然后还给我返回一个函数，然后接下来再来调用，为什么呢那接下来来说一下颗粒化它的好处
颗粒化其实就一个好处，最大的好处是什么？ 固定参数，固定参数什么意思？ 回到这边，下面分析，看一下，这边，颗粒化的实际应用下面分析，它比如说这边实际的应用，首先这边就是参数复用，其实也就是刚才我所说的这个固定参数。 比如说我这边。
这边的话，我封装了一个函数。 这个函数干嘛？ 这个函数接收一个正则表达式，然后，接收一个这个你要验证的字符串，然后接下来返回它是否符合要求。 看到没有把这个例子下面分析把这个拿过来一点这边的话，有一个这个 check，这边啊接收两个参数？
一个是这个。 ，你接收的这个正则表达式，然后的话是一个你要验证的字符串然后接下来你看这边，这边的话传入正则表达式，然后验证的字符串，好，这边出结果。 我要这个正则表达式，然后加验证的字符串出结果。 但是这里就有个问题，假设每一次的这个正则表达式都是一样的，你注意，每一次我的正则表达式都是一样的，只有什么？
只有字符串不一样。 ，就是要验证的字符串不一样，但是你在用这个方法的时候，你不得不干嘛？ 不得不？ 还是得老老实实的传？
你还是得老老实实的传这个参数。 那叫比如说 A B C，你还是得传。 为什么？ 因为你函数就是这么设计的，它需要接收两个参数，所以你这边话哪怕第一项都是一样的，那你第二项也得传那把这个场景扩展开来。
那假设我有这么一个函数，比如说 test 函数。 那接收五个参数 a b c d e 接收五个参数，但是发现就是在使用的时候，实际使用的时候，a b c d 或者比如说 a b c ，都是什么？ 都是一样的，经常变的都是什么？ 都是这个后面两个，但是，我又不可能在这个 test 的函数里面把 a b c 全部固定死，因为有些时候我想要就是用户也可以。
就传不同的A、不同的B、不同的C，但是大部分情况的话，这个A、B、C都是相同的。 那你如果没有颗粒化的话，那你以后调用的时候，是不是每次都得这样子A、B、C、D、E，是不是都就是前面哪怕是相同的，是不是也得传递？ 也需要传递。 那所以说，你看这个时候就体现出什么？
就体现出颗粒化的好处了！ 有了这个颗粒化之后，那接下来。 比如上面的这个代码，就可以怎么来改把这儿删掉。 那上面的这个代码，我把这儿注释掉。
那这边是不是就是可以 function，然后这边的话就是 check，好，然后接下来它接受一个什么？ 接受一个 reg？
然后接下来这边注意 turn 一个 function，好，这边的话是你要这个验证的这个 str，好，然后接下来这边的话 return return reg 点这个 str
哦不不，这边应该是调 test，test str，看到没有？ 我把它改成这个样子之后，那接下来回头的话，我就可以干嘛？ 比如说我这边是相同的，这个正则表达是相同的，那我这边的话就可以 check，然后把这个正则把它传进去，传进去，然后得到一个什么？ 得到一个新的函数，得到一个新的函数。
然后接下来的话，我这边以后我在用的时候，我就用什么？
我是不是就用这个新的函数？
然后我传一个参数，是不是就可以了？
这边下面分析，log一下。 看到没有？ ，然后像这边我只需要传一个参数，前面相同的我不需要再传了。 比如这边a b c，好，这边下面分析，搞定没有？
是不是仍然结果出来了？ 看到没有？ 这就是这个颗粒化最大的好处，就是什么？ 固定参数。
看到没有？ 固定参数！ 你可以把视频暂停一下，你可以把这一块好好理解一下！ 当然，我这边的话，因为我参数很少，我这边是不是就只有两个参数？
你想，你应该能够想象得到，就是有些函数它接受的参数是很多的？ 它接受的参数是很多的。 那很多的话，那比如说如果前面都是相同的话，那我每次都得传这个相同的这个参数。 这点就很烦！
我通过把这个函数颗粒化之后，我以后，我就把这个相同的参数我就把它固定下来了。 固定下来，你看我这后面我只用传什么？ 是不是只用传不一样的？ 一样的这个是不是就已经固定下来了？
啊！ 那如果比如说我这个正则表达式，比如我下一次要用的时候，正则表达式不一样了，那不一样了吗？ 那你这边就直接重新调什么？ 是不是重新调 check 就可以了？
重新调 check ，然后这边随便。 传一个这个正则表达式，比如说 a 到 z，然后这个加一个这边 g？ 你随便传一个，然后接下来它，你注意它得到的是一个什么？ 你一定要注意它得到的是一个什么？
说它得到的是一个函数。 说你这边的话，直接在调用，直接在调用，然后加这边比较 test，是不 OK 的？ OK 的，这就是关于的这个。 ，就颗粒化函数，它的第一个实际应用，参数复用，我这边给你写一下，其实就是什么？
其实就是固定参数。 ，我写写到下面，写到下面，就是将参数就相同的参数，相同的参数固定下来，看到没有？ 这就是它的这个实际应用然后接下来第二个，第二个这儿写的是提前确认，其实和上面是一样的，和上面是一样的。 这个例子把它看一下，比如说这边，画了一个 on 等于一个这个 function，这个 function 的话接收一个什么？
接收一个 element，element 下面分析，element 是要绑定事件的这个 DOM 元素然后接下来这个 event，event 是你要绑定什么事件？
然后 handler handler 是这个事件处理函数啊
然后接下来进来是不是有一个 if else 判断？
if document 点这个 and event listener，那说明是不是标准 DOM 的绑定方式？ ，否则的话它就怎么绑？ 否则是不是就是 IE IE 的话，它是不是就是 attach events？ ，那你每一次在绑定的时候，比如说我这边每一次绑定，我这边 on ，比如说我这边有一个这个。
div元素，有有个div，那像我要绑定一个，比如说click事件，click事件，好，那接下来这边是不是有一个事件处理函数？ ，这事件处理函数我就不写，我写一个这个函数我这边是不是来绑定？ 但绑定的话，你进去每次都需要干？ 每次都需要干？
每次是不是都需要判断一下document点and event listener？ 看它究竟是什么这个浏览器。 ，如果是标准的，就是支持这个的，那就用这种方式绑； 如果是 IE ， IE 不支持这个，那就用这个 attach event 来绑。 你每一个都得判断一下，但是你想想有没有必要？
有没有必要？ 说没有必要？ ，我就可以干嘛？ 我就可以在一开始就判断了。
所以你看我这边，这边，这边的话，然后这边 if document 点 and event listener，判断完了之后干嘛？ 返回一个。 函数，看到没有？ 返回一个函数。
那么我下一次在用的时候，我用的就是哪个？ 我用的是不是就是这个函数？ 这个函数还需不需要做一个这个 document 点 and event listener 的判断？ 还需不需要？
是不是就不需要了？ 这里的话就不需要了。 也就是说，我这边的话，这边的话，我这个 on 通过这个 on on 的话，它这边的话是一个立即执行函数，然后就返回了个函数，所以这个 on 最终也是不是也是个函数？
然后我这边在这个调用的时候，我每次这个调用的时候，调用的时候，它还会不会执行这一步？
它是不会执行这一步，为什么？ 因为它这边的话，你这个 on 实际上是哪个函数？ 是不是这个函数？ 你的这个 on 实际上是这个函数，这个函数的话，然后现在它我不需要再判断了，因为之前的话已经判断过了，一开始我就通过这个判断了究竟给你返回哪个函数，是返回这个。
还是返回这个。 那当你调用这个 on 的时候，要么调用的是这个，要么调用的是这个。 我不需要再做这个 if 判断了。 看到没有？
这就是这个提前确认。 其实也是什么？ 是不是先确认好？ 你看这里的话，就是也是颗粒化函数的一个应用。
那下面是换了一种写法，你看一下下面这个。 下面这边的话，然后一开始接收四个参数。 看到没？ 这个就更加明显了，这个就更加明显。
一开始接收四个参数，is support 是否支持？ 那接下来后面三个是啊一样的。 那你如果没有颗粒化的话，我干嘛？ 我每次是不是都得调四个参数？
我每次这边每次绑事件的时候，我这边都得传一个啊支持，比如假设传一个 true，那加第二次也得传一个 true，也得传个 true 啊 true。 你在同一个浏览器里面，你是不是这个肯定是一样的？ 肯定是一样的。 那这边的话，每次都是得传一个这个 true，那每次传一个 true，那你这个是不是没有必要？
没有必要。 所以说这边的话就直接干嘛？ 这边的话，就直接使用这个颗粒化，把这个固定下来，固定下来之后，然后加这边返回一个这个函数，看到没有？ 返回一个函数，这就是关于这个颗粒化的一个实际应用。
这边下面分析。 在做项目的过程中，封装一些代码操作，非常的常见。
然后，这里当然提供两种写法哈
那这其实就是什么？ 提前确定了会走哪一个方法，避免什么？ 是避免每次都进行判断？ 避免我每次都进行判断。
说这个在开发中其实是有实际这个作用的，就是有这个实际的价值的，然后这里的话，接下来就开始来，准备封装一个通用的这个颗粒化函数，因为刚才上面写的这个颗粒化，上面写的这些例子它不够通用？ 不够通用，都是针对当前的这个场景写的那接下来来封装一个通用的颗粒化函数这边的话来到这里，把这儿注释掉，把这儿注释掉然后接下来这边封装。 封装一个通用的颗粒化函数。 那这边，先来看一下这个通用的这个颗粒化函数怎么用。
比如说，我假设我这个已经封装好了，假设已经封装好了那接下来的话，后期我比如说我这边有一个 function and，比如说它接收什么？ 接收这个 a b c d。 它接收四个参数，四个参数，然后接下来这边 return a 加 b 加 c 加 d，看到没有？ 那接下来到时候我要对这个函数进行颗粒化的时候，我就不用自己再手写了，我就调用我这个，怎么调用？
我这边的话就可以直接调这个 carry，调 carry，然后把什么？ 把我的这个方法传进去，比如说我这边呢可以传一个这个 and。 and然后接下来，那接下来你这参数是不够？ 因为我这边的话就是，你要首先第一个参数是你要运行什么样的函数？
然后接下来这边的话就是这个参数，然后接下来这边它就会给你返回一个函数，返回一个函数，然后将我这边继续来传，比如传一个一，传一个一，好，然后在这边传一个二，传一个三，传一个四，那这个时候是不是参数够了？
这个时候参数够了之后，然后加最终它才会给我干嘛？ 就是运行，或者说执行这个函数，或者这样子，或者我这边的话 carry，我一开始传什么？ 我传多传一点，有一，二，那我现在是不是这边的话就传了三个参数？ 传了三个参数之后，然后接下来的话还缺几个？
还缺几个？ 是不还缺两个？ 那你这边就可以传，反正凑够，就是这边这个参数，凑够四个，凑够四个，它就可以执行。 第一个，第一个肯定是你要执行的函数，明白没有？
第一个肯定是你要执行的函数，就是它有多种多样的这个调用方法，包括你可以这个样子，比如说我这边的话就是 and，然后一二？
然后三，然后四，看到没有？
多种多样的调用方式，只要你把最后这个参数给我凑够四个。 就可以了啊那这边的话，就要封装这么一个通用的这个 carry。 它第一个参数肯定是什么？ 是不是肯定是这个你要进行颗粒化的那个函数？
你要进行一个这个颗粒化函数，那接下来你哪个函数要进行颗粒化？ 所以它这边的话，这边可以通过什么？ 可以通过这个哇一个 fn 等于个 arguments ，就不在这里写了。 就不在这里写了，直接通过什么？
通过这个 arguments 来拿，拿到什么？
首先这边是拿到要执行的函数，这是首先是第一步拿到这个之后，然后接下来的话，我不知道它后面是不是还有没有这个参数？
那如果比如说像这个的话，后面是不是没有参数了？ 但这边的话是不是后面有参数？ 所以这个事情我是不知道的，不知道了怎么办？ 那我这边的话，就把这个后面的、后面的这个所有参数，我把它拿到，拿到我把它转成一个数组。
比如我这边 y y 一个 x 等于一个这个 array 点这个 prototype 点这个 slice 点 core 好，然后接下来这边 arguments，然后接下来从第几个？ 从第一个。 看到没有？ 这个就是获取，就是第一个以后的参数。
比如说我这边第一次，第一次，第一次的话，我这边的话，这个刚才的这个 argument 零，把谁拿到了？ 把谁拿到？ 是不是把它拿到了？ 把它拿到了之后，然后接下来后面是不是还有两个参数？
看到没有？
然后这样我就把这两个参数拿到，然后这样组成一个什么？
组成一个数组。 这边可以打印出来看一下。 我把这个复制一份。 ，把这个先注释掉，然后这边的话，这个不要了，这个不要了，这个不要了然后这样这边来打印一下 log，这个是 f n，这样子 f n f n，好，然后接下来的话，这边 arcs arcs arcs，OK那接下来这边下面分析，清空一下，走，看到没有？
## 首先第一个f n是不是肯定是拿到的是什么？
是不是拿到就是你要执行这个颗粒化函数的这个函数？ 就是你要执行的这个函数，是不是先拿到它？ 拿到它之后，然后接下来拿到什么？ 是不是拿到你第一次调用的时候它后面的这个参数？
你这个第一个和第三个因为没有，所以它是一个空数组然后接下来的话，它这边。 ，第二次调就是这边第二次调用，第二次调用这边是有这个一和二，那我这边是不是就把一和二拿到了？ 那假设我这边再来一个，我这边的话传一个一、二、三啊三，那这样这边走，那这边是不是就把一、二、三就拿到了，并且是一个什么？ 是不是一个数组？
看到没有？ 并且是个数组啊然后完事儿之后，然后这样下一步，下一步就需要干嘛？ 就需要判断。 这个参数是否足够？
接下来就需要判断，判断什么？
判断这个参数是否足够。 因为足够的话，我是不是直接运行这个 f 分？ 那比如说这边 if if什么？ if 这个 x x 是不是就是啊这里后面的这个参数？
点这个 length。 它如果全等于什么？ 全等于 f n 点认识， f n f n 是谁？ f n 是不是就是这个你要执行的这个函数？
然后点认识点认识是不是获取到它行参的数量？
如果相等，进入此 if 进入此 if，说明第一次参数就是传够了的，传。 传够了的？ 那第一次就传够了，那这样就直接干嘛？ 是不是直接执行？
直接执行这个 f n 函数？ 那怎么执行？ 那这边就是 f n，然后接下来点这个 apply ，然后接下来把什么把这个 x 传过去那这样这边是不是会得到一个这个结果？ 得到一个结果，然后这样你把这个结果。
就返回？ 那没有进衣服，没有进衣服，是不是说明是不是没有传够？ 没有传够，这边暂时返回一个字符串，就是参数不够，参数不够，那接下来这边下面分析，这边再来一个四，好，然后这边是不是得打印一下？ ，这边呢把这个挨着放进去，然后。
一二三四五，然后把这个拿过去，然后把这个拿过去，好，只有哪个是只有最后一个是可以输出结果的？ 其他的话都会给我返回什么？ 是不是参数不够这边来试一试，看到没有？ 是不是前面四个是不是都给我返回的是参数不够？
只有最后一个，因为最后一个你传够了的？ 你是不是传够了的？ 传够了，那我这边的话是不是就直接执行了？ 它进 if 是不是就执行了？
OK，好，然后接下来完事儿之后，那这边如果参数不够的情况，下面是处理什么？ 参数不够的情况，那参数不够的情况，肯定不是说返回一个字符串？ 应该返回一个什么？ 是返回一个新的函数？
这边的话就是有一个这个 function function，然后接下来有一个什么？ 有一个这个下划线 carry，有这么一个这个函数然后接下来这边，这边的话我就返回这个函数，看到没有？ ，那我就给你返回这么一个函数接下来再来执行，看到没有？ ，前面几个都是返回的是什么？
因为参数不够，参数不够返回的是不是都是这个？ 都是这个函数，看到没有？
然后加最后一个参数够了，它进 if 是不是返回？
是不是直接执行啊那接下来知道前面几个都是返回的是这个函数了。 那前面几个返回的函数，然后接下来它要继续干嘛？ 是不是既然是个函数，那我接下来是不是可以继续调用？ 继续调用，然后接下来这边就可以来传值，传一、传二、传三、传四，我是不是可以这样子？
话删一点，删一点。 也就是说，这边的话，你第一次执行到这儿，这儿的话返回是一个函数。 那既然是一个函数，那我这边是不是可以继续的调用它？ 那这样传这个值，那比如说我这边传一个一，只传一个一，参数够不够？
是不是仍然不够？ 但是我现在是不是已经接收到一个参数了？ 接收到一个参数，然后接下来干嘛？ 将这个新的参数推入到的这个 args 里面。
这边的话就是直接点点 arguments，把 arguments 展开，然后拿到这个 arguments 的值推入到这个 args 面然后接下来这边可以 log 一下，log 一下，然后这里的话是这个 args接下来这边再来执行，走，看到没有？ 这边的话是不是就是一了？ 这边是不是就是一了？ ，这边呢有一个这个 undefined ，undefined 是因为我这边，这边的话它没有返回值，整个这个它是一个函数，没有个返回值，所以它这边打印出来是 undefined。
OK，那现在是不是还是不够还是不够的话，那我就再干嘛？ 再继续 return，继续 return 这个函数，看到没有？ 直到什么？ 直到它每一次接收参数，然后这样推入到这个 args 里面，然后接下来你需要干嘛？
是做一个判断。 x 点 lens 如果全全等于 f n 点 lens，好，那接下来这边是不是执行这句话？ 看到没有？ 那一个通用的这个颗粒化函数就写完了这边可以看一下，比如说这里走，你看这边，这边是不是参数不够？
参数不够的话，它这边继续返回什么？ 是 carry ？ 把每一次然后。 这个 x 把它打印出来吗？
log x x， OK，走，你看 x 现在是不是一？
然后加这边 carry 它返回来是不是又是个函数？
又是个函数，那我是不是可以继续调用？ 我又传一个二，传个二，然后加进来，它是不是又会接收到这个参数？ 接收到参数，它又推入到这个 x 里面。
然后加这边再来，你看
这次是不是就是有两个了？ 以此类推，然后接下来这边传个三，走，是不是三个？
然后接下来再传一个四，再传一个四，是不是就够了？
再传一个四，是不是就够了？ 看到没有？ 这边是不是就打印出这个十了？ 看到没有？
这就是一个封装的一个通用的颗粒化函数这个通用的颗粒化函数，然后接下来下面的话有这么一些测试。 这边有些测试，可以看一下。 这边的话，我就直接复制过去，直接复制过来。 ，这边测试，这个其实就刚才那个，只不过少一个参数？
然后你这边，可以就是各种各样的用法都可以，反正要保证什么？
最终就是你三个参数是够的，因为你这边是不是接收三个参数？ ，然后加这边测试二，测试二的话是传一个这个正则进去。 ，也是OK的。 那这边下面分析，看到没有？
都是OK的。 ，你这边可以把这个删了，打印出来，是不是都是OK的？ 看到没有？ ，都是OK的。
这就是这个封装的这个通用的这个颗粒化函数。 ，你这个的话，其实你可以把这个代码加到什么？ 加到你自己的那个啊函数库里面，你的工具库里面。 应该有一个自己的工具库吧？
把这个加进去，加进去以后，你要进行这个颗粒化的时候，是不是你直接调这个调这个函数就可以了？ 不需要考虑那么多，直接调这个就可以了。 ，好，然后最后的话，下面分析一道这个比较经典的这个颗粒化的这个面试题啊这道面试题是这样子的，你看我这边调用 end 方法，然后加这边一，其实一个参数一，那很明显它返回的是一个什么？ 是不是个函数？
函数，我你后面是不是才能继续加括号？
然后加二二，然后很明显它这边是不是又返回的是一个函数？
然后加这边三，然后加等于六，其实就是把这个值是不是加起来这边是不是也是值加起来？
但是这个很有意思的是什么？ 我参数的个数是不固定的，你注意，和刚才的颗粒化是不一样的哟。 刚刚才的那个颗粒化的话，是不是参数是固这个固定的？ 比如你看这边？
比如我对这个函数进行一个颗粒化操作。 那这个参数就是不是就是三个？ 对，只要我这边凑够三个，是不是就发车？ 凑够三个，这边出结果执行？
好，那接下来这边是不固定的。 你看我这边一二三三个参数，一二三四，看到没有？ 四个参数，然后加一二三四五，看到没有？ 是不固定的那这个怎么做？
这边的话其实还是会使用到颗粒化，肯定会使用到颗粒化。 为什么？ 因为我每次要接收它新的这个参数。 ？
每次接受到好，那接下来下面分析这道题怎么写。 把这道题拿过来，好，把上面注释掉。 上面注释掉，好，然后接下来这边一道面试题，一道面试题，把这个拉过来点这个面试题是这个样子的。 OK，好，那接下来这边来写一下这边的话就是 function，function and ，function and那首先第一步的话，我需要干嘛？
我需要定义一个数组来存储所有的参数，因为你看我这边，我第一次可能是不是传一个？ 那这样也有可能传什么？ 是不是传这个多个？ 那我首先第一次干嘛？
我先把这个它的这个参数。 先把它拿到，拿到的话，那就和刚才那个是一样的。 刚才是怎么拿的？ 是不是这里 array，然后 prototype slice call。
那这样这边只不过是从第一个。 那现在的话不需要排除第一个，那这样这边是不是就直接这个样子？ args，这边是不需要排除，把第一个排除？
然后就拿到什么？
拿到所有的参数。 就拿到第一次调用，第一次调用的所有的参数，写慢一点，一点来看。 那这边的话就老老规矩，这边打印出来搂一眼这个 args 好，然后加这边也就不注释了啊，这样子，这样子。 and 然后这个第一次传了个一然后加这边第二次是一、二、三，好，然后加这边又是一，一样的然后接下来这边执行，看到没有？
这就把它第一次的这个所有的参数拿到了？ 拿到之后，然后接下来干嘛？
接下来返回一个函数，返回一个函数
那这边的话就是有一个这个 function，function 下划线 adder。 ener，这个函数是最终你要返回的，return这个ener。 那这个函数是干嘛的？ 这个函数就是收集，继续收集参数。
该函数，该函数会被返回。 该函数的作用是什么？ 继续收集参数。 因为你后面还就是会继续传参数。
那既然你继续传，那我就继续收集喽我把这个退一下。 ，你这边的话，你这个要继续传参，那我这边就继续收集喽那我这边怎么办？ 那我这边的话就 x 点这个 push 点 push ，然后加这边点点 arguments。 看到没有？
我就把你新接受的参数，比如你这边第二次这个传了个二进来，那这样我是不是也把它推入到这个 x 里面？ 你这边第二次传了个四过来，我是不是也把它推推入到这个 x 里面那加这边的话，打印一下 log x，然后加这边仍然，刚才不该那个不该删的然后接下来这边第二次。 那加这边这个是第二次？ 那加这边第二次，好，那这样这边下面分析。
and 一，二二这里，你看，我是不是就把你第二次的参数是不是拉进去了？ 看到没有？ 这边是，二二？ 但是现在有个问题，我不知道你骑没骑。
你看我这边有可能干嘛？ 是不是传了一二之后，然后讲我这边是不是要继续传呀那既然我这边继续干嘛？ 继续 return 这个下划线啊的 ender，继续返回。 那继续返回？
那它岂不是就是无休无尽的吗？ 那比如说这边打印 x x，好，这边下面分析，这边好，来讲我这边再来一个这个三。 ，你看这边，这边的话是不是就会接受一个这个三？
## 注意，这个的话是这儿，它会打两次啊，看到没有？
比如说我这边的话再来一个，三四五，然后现在这边走，是不是三四五？ 看到没有？ 那这里的话它就一直，你就可以一直调，因为一直都是干嘛？ 是不是一直都是返回这个函数？
这个函数又接收参数，然后这样我要做的事情很简单，我就是把你接收到的新的参数。 推入到我的这个 args 里面。 那什么时候不接收？ 什么时候不接收呢那这边的话，就给它定义一个 to string 方法，看到没有？
这边的话就给这个定义一个 to string to string，然后等于一个 function 。 当你调用这个 to string 方法的时候，让这边就知道，你的参数已经够了。 这边当当调用什么？ to string 方法的时候，to string 方法的时候，说明我不要再接收参数了，接收参数了？
然后接下来执行什么？
执行计算操作？ ，那我这边？ 那我就开始计算。 那计算就很简单，计算的话就是你这个 x，x 它是个数组。
那这样我这边可以使用这个 reduce，reduce这边的话拿到两项的值，好，然后这样这边返回什么？ 返回 a 加 b？ 那最终它会得到一个这个结果，得到这个结果，然后这样我这边直接 return，看到没有？ ，那回头的话我这边的话我就可以干嘛？
比如我这边一二三，我已经接收够了，接收够了，我就调什么？ 是不是调这个 two string 方法？ ，这边下面分析好不好使？ console 点 log ，然后复制两份，然后把这个拿过去，然后把这个拿过去，好，然后接下来这边下面分析，走。
第一个十六，这边没有调 to string？ 你注意，你没调 to string 的话，它就会一直返回的是什么？ 返回的是这个下划线 ender？ 一直，然后又又返回的是一个函数。
这边的话调一下 to string，是不搞定了？ 哪怕我这边的话，我再继续传，无所谓，无所谓，别往这边继续传，那没关系？ ，加在里面就可以了。 看到没有？
这个就是这道面试题。 这里的话其实就是用到了颗粒化函数，看到没有？ 啊，这是关于这个整个颗粒化，介绍这么多下面是关于这个真题，什么是颗粒化？ 那这个就简单了？
什么是颗粒化？ 那你就自己用你自己的语言，你稍微组织一下，自己说一下什么是这个颗粒化。 它其实就是什么？ 是把一个多参的函数变成什么？
变成单参的函数。 ？ 把多参的，就以前接受多个参数的函数，变成什么？ 变成接收一个参数的函数！
这个就是合理化。 你自己把那个语言组织一下，前提是你要先理解。 你理解了之后，你就可以用自己的话把它说出来啊本篇就先到这里，拜拜。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-javascript-master/frontend-interview-javascript-master/23. 函数柯里化/函数柯里化.js`**

```javascript
// 该函数就是接受不了多个参数
// function add(x, y) {
//     return x + y;
// }
// console.log(add(1, 2)); // 3
// console.log(add(5, 7)); // 12


// 接下来我们要将其进行柯里化

// function add(x){
//     return function(y){
//         return x + y;
//     }
// }

// console.log(add(1)(2));

// 固定参数

// function check(reg, txt) {
//     return reg.test(txt)
// }

// // 即使是相同的正则表达式，也需要重新传递一次
// console.log(check(/\d+/g, 'test1')); // true
// console.log(check(/\d+/g, 'testtest')); // false

// function check(reg){
//     return function(str){
//         return reg.test(str);
//     }
// }

// var func = check(/\d+/g);
// console.log(func('test1'));
// console.log(func('testtest'));
// console.log(func('abc'));


// console.log(check(/[a-z]+/g)('test'));


// 封装一个通用的柯里化函数

// function curry() {
//     var fn = arguments[0]; // 拿到要执行的函数
//     var args = Array.prototype.slice.call(arguments, 1);
//     // 接下来，我们就需要判断这个参数是否足够
//     if(args.length === fn.length){
//         // 进入此 if，说明第一次参数就是传够了的
//         // 直接执行 fn 函数
//         return fn.apply(this, args);
//     }
//     // 下面是处理参数不够的情况
//     function _curry(){
//         args.push(...arguments);
//         if(args.length === fn.length){
//             return fn.apply(this, args);
//         }
//         return _curry;
//     }
//     return _curry;
// }

// // 测试 1
// function add(a, b, c) {
//     return a + b + c;
// }

// console.log(curry(add)(1)(2)(3)); // 6
// console.log(curry(add, 1)(2)(3)); // 6
// console.log(curry(add, 1, 2, 3)); // 6
// console.log(curry(add, 1)(3, 4)); // 8

// var addCurrying = curry(add)(2);
// console.log(addCurrying(7)(8)); // 17

// // 测试 2
// function check(reg, txt) {
//     return reg.test(txt)
// }
// var hasNumber = curry(check)(/\d+/g);
// console.log(hasNumber('test1'));// true


// 一道面试题

// add(1)(2)(3) = 6;
// add(1, 2, 3)(4) = 10;
// add(1)(2)(3)(4)(5) = 15;


function add(){
    // 拿到第一次调用的所有的参数
    var args = Array.prototype.slice.call(arguments);
    
    // 该函数会被返回，该函数的作用是继续收集参数
    function _adder(){
        args.push(...arguments);
        return _adder;
    }

    // 当调用 toString 方法的时候，说明我不要再接收参数了
    // 执行计算操作
    _adder.toString = function(){
        return args.reduce((a,b)=>a+b);
    }

    return _adder;
}

console.log(add(1)(2)(3).toString())
console.log(add(1, 2, 3)(4).toString())
console.log(add(1)(2)(3,4,5)(6,7).toString())
```

**`资料-保存自资料资料.pdf/js收官所需资料/2-javascript必会常用知识点/index.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>Document</title>
    <style>
        /* div {
            border: 1px solid black;
            width: 200px;
            height: 100px;;
        } */

        body {
            height: 3000px;
        }

        #wrapper {
            position: absolute;
            top: 1500px;
        }
    </style>
</head>
<body>
    <!-- <p>
        <label for="demo">username:</label>
        <input type="text" id='demo'>
    </p>

    <input type="text" value='ccc' id='demo2'>
    <input type="checkbox" checked='checked' id='demo3'>

    <div id='wrapper'></div> -->



    <div class="wrapper" id='ow'>
        <p class='    demo   active   box    '>
            <span class='   active   '></span>
            <span class='demo  box'></span>
        </p>
        <p class='demo'>
            <span class='   demo    active'></span>
        </p>
    </div>
    <script>

  



        //一. 要说 DOCTYPE 渲染模式，其和最后页面被展示的效果有关系，那我们深入浅出一下吧

        // 浏览器请求页面大致经历了哪些过程
        // 1. 发送url，DNS查询，请求IP地址
        // 2. TCP三次握手
        // 3. 服务器响应内容
        // 4. 按照成哥讲的js时间线理解js解析执行的过程就好
        // 5. 渲染页面： DOM树 CSSDOM树，生成RENDER树，布局，渲染
        // 6. TCP四次挥手


        // 这一过程有很多部分参与，说一下浏览器的组成，和组成部分的功能。
        // 这里着重说一下渲染页面这部分，有渲染引擎主要参与
        // 细化一下来说其渲染的过程：.... 


        // 在布局这块 是由不同渲染模式来定义不同的规则的
        // 拿一个举例子  IE6怪异模式盒子模型 和 标准模式盒子模型    IE6怪异模式和标准模式的margin: 100 auto 0;
        // 总结一下: 渲染的最后效果，由于采取模式的不同而产生了不同的效果
        // 我们能大概了解了渲染模式是什么意思有什么样的作用。



        // IE6怪异模式其实现在主流浏览器都已经不然兼容了（不去迎合了，被废弃掉了）但我们可以见到了解一下历史以及上述的过程吗。

        // 为什么要有怪异模式和标准模式的区别-》向前兼容

        // 如何控制显示页面的浏览器采取什么样的模式来渲染  DOCTYPE




        // 二.

        // Label 标签

        // var oLabel = document.getElementsByTagName('label')[0];
        // oLabel.onclick = function () {
        //     console.log(this);
        // }
        // var oInput = document.getElementById('demo');
        // oInput.onclick = function () {
        //     console.log(this);
        // }
    

        // 属性特性
        // 特性天生就可以具有的如 id type class value checked  有映射关系 js对象->html标签
        // 属性包含特性  非特性的属性 data cst log times等等    无映射关系 js对象->html标签
        // setAttribute getAttribute 是属性就能赋值
        // jq源码  attr prop底层原理就是这个





        // 图片预加载 有充裕的能力时可以这么做
        // 加载图片一点点出现，用户体验比较差

        // var oImage = new Image();
        // oImage.src = 'https://ss3.bdstatic.com/70cFv8Sh_Q1YnxGkpoWK1HF6hhy/it/u=2187922730,604631233&fm=27&gp=0.jpg';
        // oImage.onload = function () {
        //     document.body.appendChild(this);
        // }

        // 图片懒加载
        // BOM中说了

        // 淘宝 图片预加载+懒加载

        // HTMLDivElement.prototype.checkSelf = function () {
        //     if (!this.lock) {
        //         if(this.offsetTop < window.innerHeight + window.pageYOffset) {
        //             console.log('start')
        //             this.lock = true;
        //             var iSpeed = 0.01;
        //             // var self = this;
        //             setTimeout(function () {
        //                 var oImage = new Image();
        //                 oImage.src = 'https://ss3.bdstatic.com/70cFv8Sh_Q1YnxGkpoWK1HF6hhy/it/u=2187922730,604631233&fm=27&gp=0.jpg';
        //                 oImage.onload = function () {
        //                     wrapper.appendChild(this);
        //                 }
        //             }, 1500);

        //         }
        //     }

        // }

        // window.onscroll = function () {
        //     wrapper.checkSelf();
        // }


        // Math.random() [0, 1)

        //  12-36     36-12=24   24 * Math.random() -> [0, 24)  再加 12    12 + 24 * Math.random() -> [12, 36)

        // var n = Math.random() * 100;
        // if (n <= 1) {
        //     console.log('one')
        // }else if (n <= 10) {
        //     console.log('two');
        // }else if (n < 50) {
        //     console.log('three');
        // }else {
        //     console.log('thank you')
        // }



        // 文档碎片
        // docuemnt.createDocumentFragment();
        
        // 集中操作减少布局计算（重排）和绘制次数（重绘）
        // 理想很丰满显示很骨干
        // 其实可以采用字符串拼接的方式
        // 操作DOM成本高，所以可以采用虚拟DOM来搞定
        // 虚拟DOM简单原理


        // 断点调试


        // 封装className 
        // document.getElementsByClassName()
        document.getElementsByClassName = undefined;
        Element.prototype.getElementsByClassName = Document.prototype.getElementsByClassName = document.getElementsByClassName || function (_className) {
            // this DOM
            // 如果 children不兼容的话这里也要通过childNodes来做一下兼容
            var allDomArray = [].slice.call(document.getElementsByTagName('*'), 0);
            var newDomArray = [];
            function trimClassName (dom) {
                var reg = /\s+/g;
                // 把所有的空格变成一个先
                var newClassStr = dom.className.replace(reg, ' ');
                return newClassStr;
            }

            allDomArray.forEach(function (ele, index) {
                var newClassStr = trimClassName(ele).trim();
                var classNameArray = newClassStr.split(' ');
                classNameArray.forEach(function (className, index) {
                    if (className == _className) {
                        newDomArray.push(ele);
                    }
                })
            });
            return newDomArray;
        }




    





    </script>

</body>
</html>
```

**`资料-保存自资料资料.pdf/js收官所需资料/3-JavaScript运动/code/index.html`**（共 251 行，截取前 250 行）

```vue
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>Document</title>
    <style>
        /* div {
            width: 100px;
            height: 100px;
            background: orange;
            position: absolute;
            left: 500px;
            top: 0px;
        }
        button {
            margin-top: 150px;
        }
        span {
            position: absolute;
            left: 300px;
            top: 0px;
            width: 1px;
            height: 100px;
            background: black;
        } */
        /* .wrapper {
            width: 400px;
            height: 80px;
            background: orange;
            position: absolute;
            left: -400px;
            top: 200px;
        }
        .wrapper span {
            width: 50px;
            height: 80px;
            background: red;
            position: absolute;
            right: -50px;
            top: 0px;
        } */


        div {
            position: absolute;
            left: 0px;
            width: 100px;
            height: 100px;
            background: red;
            opacity: 1;
        }
        #topDiv {
            top: 200px;
        }
        #bottomDiv {
            top: 400px;
        }
    </style>
</head>
<body>
    <!-- <div></div>
    <span></span>
    <button id='btn'>run</button> -->


    <!-- <div class="wrapper">
        <span></span>
    </div> -->
<!-- 
    <div id='demo'></div> -->

    <!-- <div></div>
    <div></div>
    <div></div>
    <div></div> -->

    <div id='topDiv'></div>
    <div id="bottomDiv"></div>
    <script>
        // js div
        // width -> 100 400   height 100 400   left 0 200  top 200 300 opacity 1 0.5
        // {width: 400, height: 400, left: 200, top: 300, opacity: 50}

        var oTopDiv = document.getElementById('topDiv');
        var oBottomDiv = document.getElementById('bottomDiv');
        oTopDiv.onclick = function () {
            startMove(this, {width: 400, height: 400, left: 200, top: 300, opacity: 50}, function () {
                startMove(oBottomDiv, {width: 400, height: 400, left: 200, top: 300, opacity: 50}, function () {
                    alert('over');
                })
            })
        }
        function getStyle (dom, attr) {
            if (window.getComputedStyle) {
                return window.getComputedStyle(dom, null)[attr];
            }else {
                return dom.currentStyle[attr];
            }
        }

        function startMove (dom, attrObj, callback) {
            clearInterval(dom.timer);
            var iSpeed = null, iCur = null;
            dom.timer = setInterval(function () {
                var bStop = true;
                for (var attr in attrObj) {
                    // 'width' 'height' 
                    if (attr == 'opacity') {
                        iCur = parseFloat( getStyle(dom, attr) ) * 100;
                    }else {
                        iCur = parseInt( getStyle(dom, attr) );
                    }
                    iSpeed = (attrObj[attr] - iCur) / 7;
                    iSpeed = iSpeed > 0 ? Math.ceil(iSpeed) : Math.floor(iSpeed);
                    if (attr == 'opacity') {
                       dom.style.opacity = (iCur + iSpeed) / 100; 
                    }else {
                       dom.style[attr] = iCur + iSpeed + 'px';
                    }
                    if (iCur != attrObj[attr]) {
                        bStop = false;
                    }
                }
                if (bStop) {
                    clearInterval(dom.timer);
                    typeof callback == 'function' && callback();
                }
            }, 30);
        }

        // var timer = null;
        // var oDivArray = document.getElementsByTagName('div');

        // oDivArray[0].onclick = function () {
        //     startMove(this, 'width', 400);
        // }

        // oDivArray[1].onclick = function () {
        //     startMove(this, 'height', 400);
        // }
        // oDivArray[2].onclick = function () {
        //     startMove(this, 'borderWidth', 20);
        // }

        // oDivArray[3].onclick = function () {
        //     startMove(this, 'opacity', 50);
        // }



        // function startMove (dom, attr, target) {
        //     clearInterval(dom.timer);
        //     var iSpeed = null, iCur = null;
        //     dom.timer = setInterval(function () {
        //         if (attr == 'opacity') {
        //             iCur = parseFloat( getStyle(dom, attr) ) * 100;
        //         }else {
        //             iCur = parseInt( getStyle(dom, attr) );
        //         }
        //         iSpeed = (target - iCur) / 7;
        //         iSpeed = iSpeed > 0 ? Math.ceil(iSpeed) : Math.floor(iSpeed);
        //         if (iCur == target) {
        //             clearInterval(dom.timer);
        //         }
        //         if (attr == 'opacity') {
        //             dom.style.opacity = ( iCur + iSpeed ) / 100;
        //         }else {
        //             dom.style[attr] = iCur + iSpeed + 'px';
        //         }   
        //     }, 30)
        // }


        // for (var i = 0; i < oDivArray.length; i++) {
        //     oDivArray[i].onmouseenter = function () {
        //         startMove(this, 400);
        //     }
        //     oDivArray[i].onmouseleave = function () {
        //         startMove(this, 100);
        //     }
        // }
        // var oDiv = document.getElementById('demo');
        // var oDiv = document.getElementsByClassName('wrapper')[0];
        // oDiv.onmouseenter = function () {
        //     startMove(this, 0);
        // }
        // oDiv.onmouseleave = function () {
        //     startMove(this, -400);
        // }

        // oDiv.onclick = function () {
        //     startMove(this, 50);
        // }



        //  function startMove (dom, target) {
        //     clearInterval(dom.timer);
        //     var iSpeed = null, iCur = null;
        //     dom.timer = setInterval(function () {
        //         iCur = parseInt( getStyle(dom, 'width') );
        //         iSpeed = ( target - iCur ) / 7;
        //         // .... 
        //         iSpeed = iSpeed > 0 ? Math.ceil(iSpeed) : Math.floor(iSpeed);
        //         if (iCur == target) {
        //             clearInterval(dom.timer);
        //         }else {
        //             dom.style.width = iCur + iSpeed + 'px';
        //         }
        //     }, 30);
        // }       





        // function startMove (dom, target) {
        //     clearInterval(timer);
        //     var iSpeed = null, iCur = null;
        //     timer = setInterval(function () {
        //         iCur = parseFloat( getStyle(dom, 'opacity') ) * 100;
        //         iSpeed = (target - iCur) / 7;
        //         iSpeed = iSpeed > 0 ? Math.ceil(iSpeed) : Math.floor(iSpeed);
        //         if (iCur == target) {
        //             clearInterval(timer);
        //         }else {
        //             // 0 - 1    iCur * 100 target * 100 iSpeed * 100  iCur + iSpeed 0 - 100 /  100
        //             dom.style.opacity = (iCur + iSpeed) / 100;
        //         }
        //     }, 30)
        // }




        // var oDiv = document.getElementsByTagName('div')[0];
        // var oBtn = document.getElementById('btn');
        // oBtn.onclick = function () {
        //     // s = vt t s
        //     startMove(oDiv, 300);
        // }
        // 物体的速度 距离目标点越近 就越小 当到达目标点时 速度减小为0
        // function startMove (dom, target) {
        //     clearInterval(timer);
        //     var iSpeed = null;
        //     timer = setInterval(function () {
        //         iSpeed = (target - oDiv.offsetLeft) / 7;
        //         // .... 
…（原文过长，此处省略）
```

## 技术图示

![ad.gif](/images/duiyi/24249318b937.jpg.jpg)

*ad.gif*

![img_01@1x.png](/images/duiyi/1fa4a9261d07.jpg.jpg)

*img_01@1x.png*

![img_01@2x.png](/images/duiyi/c2215be632ad.jpg.jpg)

*img_01@2x.png*

## 相关资料

- 函数柯里化.md
- 更多知识.md
- [-js必会常用知识点.pptx](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_js%E6%94%B6%E5%AE%98%E6%89%80%E9%9C%80%E8%B5%84%E6%96%99_2-javascript%E5%BF%85%E4%BC%9A%E5%B8%B8%E7%94%A8%E7%9F%A5%E8%AF%86%E7%82%B9_-js%E5%BF%85%E4%BC%9A%E5%B8%B8%E7%94%A8%E7%9F%A5%E8%AF%86%E7%82%B9~0fdf5a4e.pptx)
- [-运动1.pptx](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_js%E6%94%B6%E5%AE%98%E6%89%80%E9%9C%80%E8%B5%84%E6%96%99_3-JavaScript%E8%BF%90%E5%8A%A8_-%E8%BF%90%E5%8A%A81~3426ad8c.pptx)

---

⬅️ 上一篇：[深浅拷贝](/2026/12/05/duiyi/1702-interview-m03-018/) ｜ 下一篇：[Node的事件循环](/2026/12/05/duiyi/1704-interview-m03-020/) ➡️ ｜ 返回模块 ｜ 所属合集
