---
disableNunjucks: true
title: "作用域和作用域链"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "03 JavaScript"]
---

# 作用域和作用域链
> **合集**：笔面试专题 ｜ **模块**：03 JavaScript ｜ **阅读**：约 25 分钟 ｜ **篇目**：1692 / 2037

**导语**：JS 面试题——**谈谈你对作用域和作用域链的理解**。两问拆开答：作用域=概念+三种类型及特点；作用域链=自由变量+逐层查找+**静态（创建时确定）这个必答点**。

## 本篇路线

- **作用域=隔离**：独立地盘、变量不外泄——**不同作用域同名变量不冲突**（函数里 i=1、外面 let i=2 互不干扰）
- **ES6 前只有全局+函数作用域（另有 IIFE）**；**ES6 用 let/const 带来块级作用域**
- **全局作用域三种情形**：**①最外层函数和最外层函数外定义的变量 ②未声明直接赋值的变量自动成为全局（test 里 i=10 调用后外面能访问）③window 对象的属性（location ≡ window.location）**
- **弊端：污染全局命名空间**——**jQuery/React 源码全放 IIFE 里**（jQuery 只暴露一个 $，内部 i/j 不污染你的变量）
- **函数作用域**：调用时生成、内可访外反之不行、分层（bar 里 c 是参数、a/b 逐层往外找）
- **块语句（var）不创建作用域**；**循环绑事件经典题：var → 全部输出第四个（同一个 i）；let → 块级作用域每次一个新 i → 一二三**
- **作用域链**：**自由变量=当前作用域没定义的变量 → 逐层向外找直到全局，这条链=作用域链**
- **必答点：向外查找找的是创建时的父级（静态），不是调用时（动态）**——fn 在全局创建、IIFE 里调用 → x 找到 10 不是 20；**作用域=静态（解释阶段词法/语法分析时确定，永不变）；执行上下文=动态（执行阶段创建，如 this）**

## 正文

### 一、作用域

**概念**：作用域是运行时代码中**特定部分里变量、函数的可访问性**——**决定可见性，本质是隔离**。函数 a 里 `let i = 1`，**函数作用域在调用时生成**，调用完外面访问 i 访问不到——**家里的垃圾桶只有你能用**；**不同作用域同名变量不冲突**（函数内 i=1、外层 let i=2，各打各的——**小区垃圾桶和你家垃圾桶**）。**ES6 之前没有块级作用域**，只有全局+函数（另有 IIFE 模拟）；**ES6 通过 let/const 带来块级作用域**。

**全局作用域三种情形**：**①最外层函数与最外层函数之外定义的变量**（outVariable 全局可访问；outFun 里调 innerFun——innerVariable 内层没有就往外层 outFun 找；**outFun 执行完内部全释放**——innerFun/innerVariable 外面全 is not defined）；**②所有未声明直接赋值的变量自动声明为全局**——test 函数里直接 `i = 10`（没声明），**调用后外面也能访问 i**；**③所有 window 对象的属性**（window.name/location/top——直接 log location 与 window.location 一模一样）。**弊端：污染全局命名空间、引起变量名冲突**——张三的 data 对象被李四的 data 覆盖；**所以 jQuery/React 这类库源码全部包在 IIFE 里**：jQuery 只对外暴露 $ 一个全局变量，内部的 i、j 全封在里面。

**函数作用域**：调用函数时生成（doSomething 里 stuName 外面访问报错）；**分层：内层可以访问外层，反之不行**（bar 里 c 是参数、a/b 没有 → 逐层往外层 foo 找——**画作用域气泡图**：全局{foo}→foo{a, bar, b}→bar{c}）。**注意：块语句（var 时代）不创建作用域**——**ES6 用 let/const 才有块级作用域**，且**它们不允许重复声明**。**循环绑事件经典题**：三个按钮 `for(var i=0...){ btns[i].onclick = function(){ console.log("第"+(i+1)+"个") } }`——**全输出第四个**：var 无块级作用域，**回调里用的都是同一个 i**（循环结束后=3）；**把 var 改成 let**——**每次循环一个块级作用域、各存各的 i** → 输出一二三。

### 二、作用域链（必答：静态）

**自由变量**：当前作用域中没有定义的变量——fn 里 `console.log(a)`，fn 没有 a，**往外层找到全局的 100**。**自由变量的值要向外层逐层查找；外层没有再往外……直到全局作用域——这一层层的关系就是作用域链**（a→b→c 三层嵌套，c 里找 i：c 没有→b 没有→a 没有→全局 10）。

**关键点（面试必答）：向「父级作用域」找的说法不严谨——找的是函数创建时所在的那个作用域，静态确定，与调用无关**：

```js
var x = 10;
function fn() { console.log(x); }
(function () { var x = 20; fn(); })();   // 输出 10！不是 20
```

——**fn 创建在全局（它的上一级=全局 x=10）；IIFE 里只是调用**。eat/food 例子同理：eat 在全局创建 → 永远找全局的 rice；**把 eat 的创建挪进 IIFE 里才会找 noodle**。

**作用域 vs 执行上下文（易混）**：**作用域是静态的**——JS 分**解释阶段**（词法分析、语法分析、**作用域规则确定——函数创建时作用域和值就写进了作用域链对象，确定后永不变**）与**执行阶段**（创建执行上下文、执行代码、垃圾回收）；**执行上下文是动态的**——**根据调用方式决定（最典型：this 的指向）**。**语文比喻**：同一个词放在不同上下文里意思不同——上下文是动态的；作用域是写代码结构时就定了的。

**参考答题**：**问作用域**——先概念（隔离）、再类型（全局/函数/块级）、再各类型特点，**一个题说两三分钟**；**问作用域链**——自由变量概念 → 沿作用域链向外找 → **作用域是静态的、创建时确定永不变（这个点一定要答）**。

## 本篇要点

- **作用域=隔离**；**三种：全局（三种情形+污染问题）/函数/块级（let const）**
- **未声明赋值自动全局；window 属性全局；库源码用 IIFE 防污染**
- **自由变量沿作用域链向外找**；**找的是创建时的作用域——静态！**
- **作用域静态 vs 执行上下文动态（this）**——两阶段：解释（定作用域）/执行（定上下文）
- **答题套路：概念→类型→特点，撑两三分钟**

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

， 好，本篇的话，下面分析一个 JS 里面啊经常考的一个点，就是关于作用域和作用域链。 ，这里的话，这道面试题，谈谈你对作用域和作用域链的这个理解。 那这里的话，他问的是两个问题，一个是作用域，一个是作用域链。 那一个来看。
那首先的话是关于这个作用域。 那什么是作用域？ ，作用域的话，这个应该是知道的。 它是什么？
作用域是在这个运行时代码中，某些特定部分中变量、函数对象的可访问性。 换句话说，它决定了这些就是代码区块中啊这些变量或者资源的可见性。 也就是说，的作用域的话，你可以把它理解成是不是就是一种隔离？ 不同的这个作用域，比如说我的在函数里面，比如举个例子，比如说我这边 function。
a，那接下来在这里声明一个变量，比如i等于个一，ok，好，那我这边的话有这么一个这个函数，有这么一个函数，然后我这边调用一下，调用的时候，然后加这边这个函数是不是就会生成一个函数作用域？ 生成这么一个函数作用域之后，然后接下来当我的函数调用完毕之后，然后接下来在外面此处访问这个i，访问得到吧？ 说访问不到？ 为什么？
因为你这个 I 的话是属于是不是这个函数作用域的？ 外面是不可用的，外面是不可用的，明白吧？ ，就好比你家的这个垃圾桶，然后放在你家里，那其他人就外面的人他是不可以用的，只有你自己能够用？ ，这个就是作用域一个基本的理解。
这边可以这样理解，作用域就是一个独立的地盘，让变量不会外泄。 暴露出去，也是它最大的作用是什么？ 就是隔离变量，不同作用域下同名变量不会有冲突。 比如说我这边，我在外面再来声明一个这个 i，但我这边不应该用用 var ，我用 let 好一些。
我比如说我这边使用 let 声明一个这个 i，然后在这边声明一个这个 i 这个二，它这边会不会报错？ 它这边是不会报错？ ，这边的话。 它打印出来的就是哪个？
打印出来就是这个，看到没有？ 这个 I 和这个 I 它是不会冲突的，因为它们两个处于不同的这个作用域。 就好比就是你家外面的，就你小区下面的楼下的这个垃圾桶和你家的这个垃圾桶，两个不会冲突？ 不会冲突啊然后这边 ES6之前这个 JS 面没有会计作用域。
只有什么？ 只有全局作用域和函数作用域。 这个之前在讲那个 let 就是那个 var let const 的区别的时候，说过。
然后它还有一个这个 ivo ivo，单独来说
然后到了 ES6 的 ES6 的到来，给提供了什么？
给提供了这个块级作用域。 它是通过什么？ 通过这个 let 和 const，通过这两个这个关键字，是不是来实现的？ ，这是首先一个这个作用域的一个这个概念那接下来说了 ES6之前的话，这个作用域分为这个全局作用域和函数作用域。
那接下来依次来看一下全局作用域和函数作用域。 那首先的话，这个全局作用域，全局作用域的话，一个来看。 所谓全局作用域，指的是在代码中，注意任何地方，任何地方都能访问到的，这个对象拥有全局作用域。 一般来说，以下几种情形拥有全局作用域。
首先第一种最外层函数和最外层函数外面定义的这个变量拥有全局作用域这边下面分析，比如我这边，我这边是不是画了一个这个 out variable？ 那这个的话就是在哪里？ 这个是不是就是在全局作用域定义的？
然后接下来这边的话有一个这个 function，这里有一个叫做这个 out fun 的一个这个函数，然后这个 out fun 里面，然后加这边有一个这个 in 这个 variable
那这个的话就是属于什么？ 这个变量就属于在函数作用域里面啊然后接下来这边 console 点 log out variable 能不能访问得到？ 是不是可以访问得到？ 完全没问题。
这边打印出来然后接下来这边调用 out fun，调用 out fun，然后接下来的话这边会调这个 inner fun，这边又有一个函数啊 inner fun，inner fun，然后接下来这边打印这个 inner variable，inner variable，然后在我的这个 inner fun 里面。 有没有这个 inner variable？ 有没有？ 没有，没有，它就会到它的外层去找。
看到没有？ 找到这个就是你的这个 out fun 这个函数里面是不是有一个这个 inner 这个 in variable它就找了这个。 所以这边的话打印出来什么？ 就是内层变量打印出这个啊然后接这边 console 点 log in variable。
你这个时候打印这个 in variable，这个 in variable 是属于哪个？ 是不是属于这个 out fun 这个函数作用域里面的？ 属于这个作用域里面的，所以你这边的话，你在外面你是访问不了的，所以它这边会报错，is not defined这边的话调用这个 inner fun，那调用 inner fun 这个 inner fun 是不是也是在这个 out fun 里面，是不是定义的？ 当你的这个 out fun 这个执行完毕之后，那里面的所有东西就都释放掉了，所以它这边的话就也是 is not defined，啊第二个，所有未定义直接赋值的这个变量，自动声明为全局作用域。
什么意思？ 就比如说我这边的话，直接，这边直接给了一个这个 variable variable，然后接下来这里直接赋值，我说没有声明？ 没有声明，没有声明，然后叫我直接赋值，那这个变量它就会成为一个什么？ 它就会成为一个这个全局的，它就会存在于这个全局作用域里面这边举个例子，比如说，比如说这边 function ，这边写个 test然后既然我这边直接这个 i 等于个十，看到没有？
我这边的话这个 i 我是不是没有声明？ 声明没有声明，我直接给它赋值，那这个 i 就会是一个全局。 变量，看到没有？
然后我这边我当然我我得调用一下啊然后既然我在外面，此处访问，此处访问这个 i然后加这边走，拿到没有？
是不是拿到了？ 这里就拿到了。 这边是这个第二个特点，就是没有就没有声明的，它会直接成为一个这个全局变量接下来第三点，所有 window 对象属性。 ，拥有全局作用域下面分析，window 对象内置属性拥有全局作用域。
比如说这个 window 点 name、window 点 location、啊 window 点 top 这些，这些的话它就是也是一个全局变量。 比如说这边新建一个，对，这边新建一个，然后这里 index.html，我把这个先关一下然后这里 script ，你看我这边我直接 log log，比如说 location，你看这边能不能打印出来？
然后把这边打开，是不是能够拿到？
这个等价于什么？ 等价于你这边的话直接 log window 点 location ，两个是一样的。 ，这边刷新一下，看到没有？ 两个是不是一模一样？
所以它这边的话，它就说就是所有 window 对象的属性，它也是全局的啊然后全局作用域有一个弊端，好，这边换一行，全局作用域有个弊端就是什么？ 它会有一个叫做就是污染全局命名空间，引起什么？ 引起这个变量名的这个冲突。 什么意思？
比如举个例子，比如这个是张三写的代码，张三呢写的代码里面有一个叫做 data。 data里面，然后写了一个这个data对应的是一个对象再加李四，李四他也有个变量也是data。 那接下来你想把它放在一起的话，那这个是不是就会把上面的这个给覆盖掉？ ？
所以说为什么的话，就是在比如像jQuery，或者这个，reporter这些库的源码里面，所有的代码都是放在一个立即执行函数里面的。 为什么？ 它就是不想就是被受到污染。 ，因为比如说像我 jQuery 这么大的一个库，它里面肯定会定义很多变量啊之类的。
那我如果的话，我如果就是正常来写，比如说我举个例子，比如说以前引入 jQuery，引入 jQuery ，比如说这边的话，好，我就直接写，比如说这边引入了这个 jQuery 点 js，好，我这边引入了这个 jQuery，引入了 jQuery，知道它是不是只会给暴露一个什么？ 是不是只会给暴露一个这个 jQuery 这个对象？ 它会不会有多余的东西？ 说没有，为什么？
它就是为了不想造成这个全局污染。 比如在这个 jQuery 它写的这个库的这个源码里面，它里面肯定有很多变量，什么 i ，j ，这些肯定会有很多。 那它如果全部放在全局里面，那就是自己，用户自己在写的时候，让我这边随便写一个，比如说这边 i 等于一，那这个是不是就会把他人家写的这个给覆盖掉？ 全局污染了？
你这边的话就会，你这边写定义的这个变量就会覆盖，就是这个源码库里面的，说这边的话就是尽量不要干嘛？ 尽量不要就是把的变量定义到这个全局作用域里面，以免引起什么？ 引起这个全局命名空间的这个污染，好，这是关于这个全局作用域，好，然后接下来第二个，第二个的话是这个函数作用域。 ，函数作用域刚才其实也提到了，就是什么？
是不是就是你这边调用一个这个函数的时候，函数是有一个作用域的？ 比如下面分析这个代码，这边的话 do something do something，然后接下来这里声明了一个变量 stu name，那这个变量的话，它就只在什么？ 是不是只在这个函数里面可以被访问的？ 你如果在外面你来访问行不行？
是不行？ 它这边会报错。
然后接下来这边调这个 inner c inner c，这个 inner c 是不是也是在这个 do something 这个函数里面？
所以它就也会报错。 函数作用域然后的作用域是分层的，也就是说内部作用域可以访问外层作用域的变量，反之不行。 但这里说是这个外层，其实的话这个说法是不准确的。 这个在下面会说。
先这里的话，先把它理解成外层，？ 这边，下面分析这个例子。 这个例子的话，首先这边这个父传了一个这个二，这边接收过来的，然后这边有个b，然后加这边的话，调用这个bar，调用这个bar，bar这边是不是打印输出a b c那这样一点来理在bar这个函数，注意只看这儿，只看这儿，在bar这个函数里面有没有变量a？ 是没有。
变量b有没有？ 是不是也没有？ c有没有？ c是不是有？
C的话是不是这里传过来的？ C是有的，好，A、B是没有的。 A、B没有怎么办？
然后B没有的话，那就会去从它的这个外层，就也就是说这个父父是不是它的这个外层？
从这儿去找，然后接下来这边是不是就找到谁了？ 是不是找到这个B了？
然后加A，A的话，然后这里是不是传进来的？
看到没有？ 这里的话，我这个父接收一个参数，这个就是我的这个A，所以最终的话，这边A、B、C拿到。 ，这边下面分析，泡泡一全局作用域标有标识符这个 for，泡泡二作用域是这个 for，是这个 for，然后接下来有标识符 a，然后接下来这个 bar，然后这个 b，然后泡泡三，泡泡三的话就是这个 bar，bar 的话就只有什么？ 是不是只有 c？
只有 c，就最外层最外层的全局作用域，它是一个这个 for。 ，只有一个负，然后接下来来到这个负这个作用域，这个作用域的话就有什么？ 就有这边是不是传过来一个 a，然后接下来是不是有一个这个 bar？
然后接下来还有一个这个 b，那泡泡 c 就是这个函数，这个 bar 这个作用域，这个作用域就只有一个什么？
是不只有一个 c？ ，虽然我这个只有一个 c，但是我可以干嘛？ 我可以一层往外来找，好，然后值得注意的是这个快语句。 ，就是这个会计作用，它不会创建一个新的这个会计作用域。
这个在之前是讲过的，就是最早的时候在 ES 五里面，你是不存在会计作用域？ 但是这个 ES6引入了会计作用域，怎么做？ 就是通过这个 let 和这个 const ，那你这边这个大括号是不是会形成一个会计作用域？ 但是在以前的话，你这个大括号里面，你这边这个 var 是不行的？
这是这个好，然后这边下面这个会计作用域，这个其实就是刚才所讲的，就是你如果想声明会计作用域，你可以通过什么？ 可以通过这个 let 和 const 来进行一个这个声明，这个就不多说了。 那包括这个 let 和 const，它是不能重复声明的，这个是不是之前也说过的？ 在那个 let 就那个 var let const。
那一章，也是说过的然后下一个循环中绑定块作用域的这个妙用，比如说这边举个例子，比如说我这边，把这个代码下面分析。 比如这里，这里是不是有三个按钮？ 有三个按钮然后有三个按钮之后，然后接下来的话，这边拿到所有的这个按钮，给它绑定这个 click 事件下面分析这个代码。 这边的话，首先的话就是，拿到所有的按钮？
拿到之后，然后接下来的话，遍历所有的按钮，各自给它绑定一个事件，然后打印这是第几个？ 这是第 i 加一个按钮那接下来这边下面分析这段代码。 刷新，好，然后加这边过来一点，好，点击，你会发现这边显示的是这是第四个，这是第四个，这是第四个。 你看，你会发现所有的显示的都是什么？
都是第四个。 那为什么？ ，原因很简单，就是因为以前这个你用这个 var 的形式来声明的变量，那这种形式的话，它有没有会计作用域？ 它是没有会计作用域？
也就是你最终用的都是什么？ 是不是同一个 i ？ 看到没有？ 最终你这边用到的都是同一个 i，但是你这边的话，如果就是。
想让它不一样怎么办？ ，你这边就是可以把这个前面的这个声明从 Y 改成 Let，改成 Let 之后，然后这样它是不是就存在这个会计作用域？ 因为这边有大括号，是不是有会计作用域？ 那每一个 I 是不是它是不一样的那这边，下面分析，比如这边改成 Let，好，然后这样这边重新刷新，这边看到没有？
第一个、第二个、第三个，你看这种方式是不是就 OK 了？ 看到没有？ ，这也是一个很典型的示例。 ，这是关于这个作用域。
就是介绍了一下什么是作用域，然后全局作用域、函数作用域以及这个块级作用域。 你到时候你面试的时候，你回答你也从这三个点来回答。
首先的话，比如问到作用，你首先解释一下什么是作用域，然后接下来就解释一下作用域啊有哪些作用域，最常见的全局作用域、函数作用域
和这个会计作用域，然后每一种作用域它的这个特点有什么？ 挨着把它理出来，那这个问题就算回答的差不多了然后接下第二个，第二个的话是这个作用域链。 那在解释这个作用域链之前，首先要解释一个新的名词，叫做自由变量。 什么叫做自由变量？
其实这个概念很简单，下面分析，比如在下面的代码中，console点log a。 要得到什么？ 要得到这个 a 变量的值。 但是你看，在这个 f n 这个函数里面，f n 里面有没有 a 变量？
我有没有声明 a 变量？ 没有，没有，它是不是就会从这个外层去找？ 找到谁？ 是不是找到这个全局作用域里面的这个一百？
所以最终这里打印出一百。 那这个 a 就是一个什么？ a 就是一个自由变量，看到没有？ 这边当前作用域没有定义的变量。
它就是一个什么？ 就是一个自由变量，好，这里的话看到一个现象，就是这边的话，当我的这个当前作用域里面没有这个变量，也就是说我要访问一个自由变量的值的时候，它会顺着外层去找，外层，外层如果还没有，那接下来就再外层，但前提是你还有，那这个的话就是什么？ 这个就是作用域链，这边下面分析。 而上面，这个例子它是从它的负极找到了。
那如果负极也没有，它就会一层向上寻找，直到什么？ 直到全局作用域都没找到，它就这个放弃了。 那么这个一层的这个关系就是什么？ 就是作用域链，看到没有？
也就是说，它就像一个链条一样，我顺着这个链条一层的往外找，那最终找到全局作用域，找到了，那接下来就使用。 ，没找到的话，那就没有找到的话，那你这边的话就是最终是不是就没有这个变量？ 比如这边举个例子，比如说这里，比如这边 function a，function a 下面有一个这个 function b，function b 下面有个 function c，好，然后接着这边，这边的话要 log。 log一个这个i，然后将我这边调用一下，然后将这边调用一下，然后将这边调用一下。
OK，好，那最终的话，这边，这边再声明一下，y一个i等于个十最终这里会打印出多少？ ，这边下面分析，其实心里都有答案。 这里最终的话会打印出，是不是打印出十？ x top。
是不是十？ 那这个过程来理一下。 这边的话，我要在这个 c 啊这边，当我调用这个 c 这个函数的时候，它这边会啊这边开启一个这个 c 这个函数作用域然后既然我这边我的这个作用域里面有没有 i，有没有？ 是没有，没有的话，它就会干嘛？
它就会去从这个 b 这个函数作用域里面去找，看有没有，说还是没有，还是没有。
然后接下来它就会去从这个 a 这个函数作用域里面去找
是不是也没有？ 那最终是干嘛？ 最终从这个全局作用域里面去找，然后jasper找到了，看到没有？ 那是不是就是一层像链条一样？
这个就是所谓的作用域链。 但是作用域链有一个很重要的知识点，也是很关键的知识点，就是这边的话，刚才说过，这里的话，说它需要向它的父级作用域去寻找。
然后你看我这边写了个注意，这种说法其实不严谨
这种说法是不严谨的。 为什么？ 它真的是它的负极吗？ ，这边的话不见得。
下面分析。 ，下面分析，关于自由变量的这个值，上面提到是负作用域中取，这种解释其实是会产生歧义的。 因为上面的话只是为了就是好好，所以暂时说的是就是像这个负极作用域去取，其实是什么？ 其实是像就是。
这里的话就是，我想想，这里该怎么说？ 就是这里它的上一级作用域是在它创建的时候，就这里创建的时候就决定了，而不是调用的时候。 ，这就是 JS 里面作用域的一个这个特点，它是静态的。 静态的什么意思？
来看代码，比如我这边 var 了一个 x 是十然后接下来这边是不是有一个这个 fn然后接下来这边有一个这个 show。 秀的话，然后接下来这边我定义了一个 x 是二十，然后接下来在这个立即执行函数里面，我执行这个 f，f 就是什么？ f 是不是就是这个函数？ 这个函数那接下来这边打印出多少？
有的就是按正常情况来讲的话，他可能会觉得，这边的话它的上一级是二十，就应该打印出二十。 但是不对的，为什么？ 因为我创建这个函数是在哪里创建的？ 是不是在这个位置创建的？
我这个位置是属于什么？ 是不是调用步骤了？ 这个位置才是什么？ 是不是我创建的地方？
说创建的地方，然后下面看这边 x 啊 x 然后针对这个地方的上一级是不是找到谁？ 是不是找到十？ 所以最终这里打印出的值是十，看到没有？ ，把这段代码运行一下。
把这儿注释掉。 ，这边来看一下，看到没有？ 最终是不是十？ ，你注意，它是在创建的时候、建立的时候确定的，而不是在你调用的时候。
反复强调，这个很重要。 你这个面试的时候，你一定要把这一点答出来。 它其实考察就是考察你知不知道这一点。 我这边我还举了一个例子，还举了一个例子。
这边下面分析，这边 const food 等于个 rice，然后接下来这边有一个这个 eat 这个函数。 ，这边的话是这个 eat food，好，然后接下来的话，这里有一个立即执行函数，人家这边调用 eat，eat 是不是这个？ ，其实和上面的例子是不是一样的？ 是这个然后接下这边最终打印出什么？
它是打印出这个 eat noodle 吗？ ，不会，它会打印出什么？ 是 eat rice？ 为什么？
因为对于这个 eat 这个函数来讲，它是在这个位置创建的，这个位置创建的话，然后接下来它的这个 food。 这个 food 的这个值，它往外一层找，是不是找到这个 rice ？ 而不是取决于你这个调用步骤，看到没有？ 那我如果我把这个代码我稍微改一下，我怎么改一下？
我改成这个样子，我把这个就是 eat 这个函数的这个创建也放到这个立即执行函数里面。 那这个时候它这个 food 去找它的上一级，是不是就找到这个 noodle 了？ 那这边是不是最终打印出就是 eat noodle？ ，你要注意，就是这个点，就是的这个作用域链它是静态的，它的这个取值是在创建阶段决定的，而不是什么？
而不是调用步骤，一定切记啊最后的话说一下关于这个作用域和这个执行上下文，这个的话也是就是很多容易搞搞混的一点，就特别是对于就是刚开始学习的。 就是很容易就会觉得作用域和这个执行上下文是一个东西，它很多时候它确实是就是很相似，很多时候都很相似，所以说很多以为就是它是同一个东西，但是其实不是的。 执行上下文它是什么？ 它是动态的，动态决定的，它就根据什么？
根据你的这个调用的方式来决定这个词，但是作用域不一样。 作用域的话，在你创建的阶段它就定下来了。 一旦定下来，它就不变了！ 这边下面分析，知道J是属于解释性语言，它分为两个阶段，解释和执行阶段。
两个阶段做的事情不一样，解释阶段要做的是词法分析，然后语法分析，作用域规则的确定。 你看，在这个步骤，在这个步骤，的作用域它所对应的值是不是就已经确定下来了？ 一旦确定下来，它还会不会变？ 它是不是就不会变了？
然后接下来在执行阶段，执行阶段，然后接下来才干嘛？
才开始创建执行上下文，人家这边执行代码垃圾回收，也就是说在执行阶段，它会根据你这边比如说调用函数的这个方式，来决定这个具体的这个值是多少。 所以说这个下面分析，比如说这边执行上下文最明显的就是 this 的指向，它是在执行时确定的。 反复强调，执行上下文它是这个动态的。 它是在执行的时候才能确定这个值，其实这个也很好理解，就是上下文。
你想想上下文，就学语文，语文里面是不是会有个上下文？ 那你不同的词语，注意不同的词语，你放在这个不同的上下文里面，它的这个意思是不一样的？ 有些时候你的一个词语它究竟是什么意思，你要看它的这个上下文环境才能够这个决定，它是一个动态的，而作用域就不一样了。 作用域的话，是你在编写代码结构的时候就确定了，所以两者最大的区别就是这个的话是动态的，而这个的话是静态的。
定义的时候就确定了，这其实也就是刚才这边所讲的。 你看这边，比如说我这边调用这个 f，调用这个 f，它打印出十而不是二十，为什么？ 因为这边根据这个作用域链，它是不是在这个定义的时候，是不是就决定了？ 这个 x 是取这个位置。
因为我为什么？ 因为我这个函数是在这个位置创建的？ 它是静态的，就这边儿这里有个词，静态的，作用域是静态的，而执行上下文是动态的，明白没有？ ，就这个区别，把两者要搞清楚啊然后接下来的话，这个真题的这个解答，什么是这个作用域？
那你这个就按照这边来解答？ 就是你首先解释一下什么是作用域，但是面试的时候不要就一句话就完了。 你这边的话，就是别人问你什么是作用域，那你首先解释了作用域之后，然后叫你还顺便说一下这个作用域它的这个类型？ 有什么全局作用域、函数作用域、块级作用域？
然后全局作用域的特点是什么？
函数作用域的特点是什么？ 块级作用域的特点是什么？ 挨着说一下，就争取就是比如别人问你一个问题，你能够说一个两三分钟，而不是说就是你一句话就完了，这样子的面试效果是最好的第二个是作用域链。 那作用域链的话，那就是，你先解释一下，就是什么是自由变量？
它访问自由变量就是通过什么？ 是不是通过作用域链？
然后接下来一个很大的特点就是作用域链，就是关于的这个作用域，它是静态的，就这里它是静态的这个点一定要达到，这个点一定要达到，？
这边所谓静态就是作用域中的值一旦被确定，永远不会变。 ，函数你可以不被调用，但是作用域中的值你在函数创建的时候就写入了，并且存储在这个作用域链对象里面，就是你在创建的时候它就已经确定了，它是静态的，本篇就先到这里，下来再看一下，拜拜。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-javascript-master/frontend-interview-javascript-master/26. 尺寸和位置/尺寸和位置.html`**

```markup
<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Document</title>
    <style>
        * {
            margin: 0;
            padding: 0;
        }

        body{
            height: 5000px;
        }

        /* .container {
            width: 200px;
            height: 200px;
            background-color: red;
            border: 5px solid;
            overflow: auto;
            padding: 10px;
            margin: 20px;
        } */
        .container {
            width: 200px;
            height: 200px;
            background-color: skyblue;
            border: 1px solid;
            overflow: auto;
            padding: 10px;
            margin: 20px;
            position: relative;
        }

        .item {
            width: 50px;
            height: 50px;
            background-color: blue;
            position: absolute;
            left: 100px;
            top: 100px;
        }
    </style>
</head>

<body>
    <div id="container" class="container" style="width:400px">Lorem ipsum dolor sit amet consectetur adipisicing elit.
        Dolores provident
        mollitia distinctio cupiditate earum, odio delectus quis sapiente! Veritatis, minus, praesentium suscipit
        adipisci impedit ipsa eos dolor amet possimus illo eum aperiam! Atque at eveniet corrupti quas non voluptate?
        Neque rerum alias numquam totam mollitia nemo nihil asperiores animi pariatur dolorum cum magni nesciunt, quasi
        eius obcaecati fugiat, officia maxime ullam ducimus quia! Perferendis unde rerum, a consequatur incidunt
        accusantium recusandae dolorum aspernatur. Suscipit ipsam inventore id. Repellendus ad vitae dolores ipsam
        quibusdam architecto ex magni illum quisquam? Sunt ullam error eum a magni architecto consequatur sed nobis
        obcaecati quo.</div>
    <!-- <div id="container" class="container">
        <div id="item" class="item"></div>
    </div> -->
    <script>
        var container = document.getElementById("container");
        console.log("clientWidth:", container.clientWidth); // 220
        console.log("clientHeight:", container.clientHeight); // 220
        // console.log("offsetWidth:", container.offsetWidth); // 230
        // console.log("offsetWidth:", container.offsetWidth); // 230
        // console.log("clientTop:", container.clientTop); // 5
        // console.log("clientLeft:", container.clientLeft); // 5

        // var item = document.getElementById('item');
        // console.log(item.offsetParent); // 100
        // console.log(item.offsetLeft); // 100
        // console.log(item.offsetTop);

        // console.log("scrollHeight:", container.scrollHeight);
        // console.log("scrollWidth:", container.scrollWidth);

        // container.onscroll = function () {
        //     console.log("scrollTop:", container.scrollTop);
        //     console.log("scrollLeft:", container.scrollLeft);
        // }

        // console.log(container.style.width);

        container.onclick = function (ev) {
            var evt = ev || event;
            console.log("clientXY::" + evt.clientX + ":" + evt.clientY);
            console.log("screenXY::" + evt.screenX + ":" + evt.screenY);
            console.log("offsetXY::" + evt.offsetX + ":" + evt.offsetY);
            console.log("pageXY::" + evt.pageX + ":" + evt.pageY);
        }
    </script>
</body>

</html>
```

**`frontend-interview-javascript-master/frontend-interview-javascript-master/22. 深浅拷贝/深浅拷贝.html`**

```markup
<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Document</title>
</head>

<body>
    <script src="https://cdn.bootcdn.net/ajax/libs/jquery/3.6.0/jquery.min.js"></script>
    <script>
        //  浅拷贝
        // 1. 直接赋值
        //    var stu = {
        //        name : "xiejie"
        //    }
        //    var stu2 = stu;
        //    stu2.name = "zhangsan";
        //    console.log(stu.name);

        // 2. Object.assign 方法
        // Object.assign 方法的基本使用
        // var obj = Object.assign({name:"xiejie", age : 20},{age : 18, gender : "female"},{gender: "male"})
        // console.log(obj);

        // 使用 Object.assign 方法实现对象的拷贝
        // var stu = {
        //     name : "xiejie",
        //     age : 18
        // }
        // var stu2 = Object.assign({}, stu);
        // console.log(stu2);

        // 使用 Object.assign 方法是一个浅拷贝
        // const stu = {
        //     name: 'xiejie',
        //     age: 18,
        //     stuInfo: {
        //         No: 1,
        //         score: 100
        //     }
        // }
        // var stu2 = Object.assign({}, stu);
        // stu2.name = "zhangsan";
        // stu2.stuInfo.No = 2;
        // console.log(stu);
        // console.log(stu2);

        // 3. ES6 的扩展运算符
        // var arr = [1, 2, 3];
        // var arr2 = [3, 4, 5 ,6, ...arr];
        // console.log(arr2);

        // 使用扩展运算符也可以实现对象的拷贝
        // var stu = {
        //     name: "xiejie",
        //     age: 18
        // }
        // var stu2 = { ...stu };
        // stu2.name = "zhangsan";
        // console.log(stu);
        // console.log(stu2);

        // 但是使用扩展运算符实际上也是浅拷贝
        // var stu = {
        //     name: "xiejie",
        //     age: 18,
        //     stuInfo : {
        //         No : 1
        //     }
        // }
        // var stu2 = { ...stu };
        // stu2.name = "zhangsan";
        // stu2.stuInfo.No = 2;
        // console.log(stu);
        // console.log(stu2);

        // 4. 使用数组的 slice 和 concat 方法来快速的复制一份数组
        // var arr = [1,2,3];
        // var arr2 = arr.slice();
        // var arr3 = arr.concat();
        // arr2[0] = 100;
        // arr3[0] = 1000;
        // console.log(arr);
        // console.log(arr2);
        // console.log(arr3);

        // 但是这两个方法也是浅拷贝
        // var arr = [1,2,3,{name : "xiejie",age : 18}];
        // var arr2 = arr.slice();
        // var arr3 = arr.concat();
        // arr2[3].name = "zhangsan";
        // arr3[3].age = 28;
        // console.log(arr);
        // console.log(arr2);
        // console.log(arr3);

        // 5. jQuery 中有一个叫做 $.extend 的方法，可以实现深浅拷贝
        // var stu = {
        //     name: "xiejie",
        //     age: 18,
        //     stuInfo: {
        //         No: 1
        //     }
        // }
        // var cloneObj = {};
        // 该方法接收 3 个参数：1. 布尔值（true 代表深拷贝，false 代表浅拷贝，不传默认就是浅拷贝）
        // 2. 目标对象
        // 3. 被拷贝的对象
        // $.extend(cloneObj, stu);
        // cloneObj.stuInfo.No = 100;
        // console.log(stu);
        // console.log(cloneObj);


        // 深拷贝


        // 1. JSON.parse(JSON.stringify)
        // var stu = {
        //     name: "xiejie",
        //     age: 18,
        //     stuInfo: {
        //         No: 1
        //     }
        // }
        // var stu2 = JSON.parse(JSON.stringify(stu));
        // stu.stuInfo.No = 1000;
        // console.log(stu);
        // console.log(stu2);

        // 但是这种方式有缺陷，JSON.parse 本意上是用来处理 JSON 数据的
        // JSON 数据是不允许有函数的

        // var stu = {
        //     name: "xiejie",
        //     age: 18,
        //     stuInfo: {
        //         No: 1
        //     },
        //     sayHello(){
        //         console.log("Hello");
        //     }
        // }
        // var stu2 = JSON.parse(JSON.stringify(stu));
        // stu.stuInfo.No = 1000;
        // console.log(stu);
        // console.log(stu2);

        // 2. 使用 jQuery 中的 $extend 来拷贝
        // var stu = {
        //     name: "xiejie",
        //     age: 18,
        //     stuInfo: {
        //         No: 1
        //     },
        //     sayHello() {
        //         console.log("Hello");
        //     }
        // }
        // var cloneObj = {};
        // 该方法接收 3 个参数：1. 布尔值（true 代表深拷贝，false 代表浅拷贝，不传默认就是浅拷贝）
        // 2. 目标对象
        // 3. 被拷贝的对象
        // $.extend(true, cloneObj, stu);
        // cloneObj.stuInfo.No = 100;
        // console.log(stu);
        // console.log(cloneObj);

        // 3. 如果是使用原生 js，那么要实现对象的深拷贝就只有老老实实的写递归了

        var stu = {
            name: "xiejie",
            age: 18,
            stuInfo: {
                No: 1
            },
            sayHello() {
                console.log("Hello");
            }
        }

        /*
         * target : 要克隆的对象
         * [{},{}....]
         */
        function deepClone(target) {
            var result; // 最终克隆的新的对象
            if (typeof target === "object") {
                // 如果进入到 if，那么就需要各种判断
                if (Array.isArray(target)) {
                    result = [];
                    for (var i in target) {
                        result.push(deepClone(target[i]));
                    }
                } else if (target === null) {
                    result = null;
                } else if (target.constructor === RegExp || target.constructor === Date) {
                    result = target;
                } else {
                    // 进入此分支，说明是一个对象
                    result = {};
                    for (var i in target) {
                        result[i] = deepClone(target[i]);
                    }
                }
            } else {
                // 进入此分支，说明当前的 target 是诸如 number、boolean、string 之类的类型
                result = target;
            }
            return result;
        }


        var stu2 = deepClone(stu);
        stu2.stuInfo.No = 1000;
        console.log(stu);
        console.log(stu2);


        var arr = [1, 2, 3, { name: "xiejie", age: 18 }];
        var arr2 = deepClone(arr);
        arr2[3].name = "zhangsan";
        console.log(arr);
        console.log(arr2);
    </script>
</body>

</html>
```

**`frontend-interview-javascript-master/frontend-interview-javascript-master/12. DOM事件的注册和移除/DOM 事件的注册和移除.html`**

```markup
<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Document</title>
</head>

<body>
    <button id="btn">test</button>
    <script>
        var btn = document.getElementById("btn");
        // btn.onclick = function () {
        //     console.log("Hello");
        // }
        // btn.onclick = function(){
        //     console.log("World");
        //     btn.onclick = null;
        // }
        // btn.ondblclick = function(){
        //     console.log("dobule~~");
        // }

        var fn1 = function () {
            console.log("Hello!");
            btn.removeEventListener('click', fn1)

        }

        var fn2 = function () {
            console.log("World!");
        }
        btn.addEventListener("click", fn1, false);
        btn.addEventListener("click", fn2, false);
    </script>
</body>

</html>
```

**`frontend-interview-javascript-master/frontend-interview-javascript-master/09. this指向/this指向.js`**（共 251 行，截取前 250 行）

```javascript
// 只要这个函数是以普通函数的形式被调用
// function fn1(){
//     console.log(this); // 指向全局对象
// }
// fn1();

// 如果是严格模式，那么 this 的值为 undefiend
// function fn2(){
//     'use strict'
//     console.log(this);
// }
// fn2();

// 上面介绍了以函数的形式调用，this 的指向
// 这种题目有一种变形
// var foo = {
//     bar : 10,
//     func(){
//         console.log(this);
//         console.log(this.bar);
//     }
// }
// var fn2 = foo.func;
// fn2();
// foo.func();

// 如果一个函数是以对象的方法的形式被调用
// 那么 this 指向该对象
// var stu = {
//     name : "zhangsan",
//     fn(){
//         return this;
//     }
// }
// console.log(stu.fn() === stu);

// var stu = {
//     name : "zhangsan",
//     son : {
//         name : "zhangxiaosan",
//         fn(){
//             return this.name;
//         }
//     }
// }
// console.log(stu.son.fn());

// var o1 = {
//     text : 'o1',
//     fn(){
//         return this.text;
//     }
// }

// var o2 = {
//     text : 'o2',
//     fn(){
//         return o1.fn();
//     }
// }

// var o3 = {
//     text : 'o3',
//     fn(){
//         var fn2 = o1.fn;
//         return fn2(); // 这里就相当于是普通函数的形式被调用
//     }
// }
// console.log(o1.fn()); // o1
// console.log(o2.fn()); // o1
// console.log(o3.fn()); // undefined

// call
// A.call(B)
// A 通常是一个方法（函数）
// B 通常是一个对象
// 调用 A 方法，但是 this 指向 B 这个对象

// var obj = {};
// function fn(){
//     return this;
// }
// console.log(fn() === global);
// console.log(fn.call(obj) === obj);

// 下面的情况，this 指向全局对象
// console.log(fn.call());
// console.log(fn.call(null));
// console.log(fn.call(undefined));
// 总之，this 就指向你传入进去的对象

// console.log(fn.call(true));

// call 第一个参数是 this 指向的对象
// 之后的参数就是参数列表，这些参数会传递给前面的方法
// function add(a, b){
//     return a + b;
// }
// console.log(add.call(null, 1, 2));

// call 一个经常的应用，就是调用原生的方法

// var obj = {};
// hasOwnProperty 该方法是查看一个对象是否有某一个属性或者方法
// 这个属性或者方法必须是自身就有的，而不是继承而来
// console.log(obj.hasOwnProperty('toString')); // false
// console.log(obj.toString()); // [object Object]

// 通过上面的例子，我们可以知道
// obj 能够调用 toString，但是 toString 这个方法并不是他自身所拥有的
// 来自于它的原型对象上面

// obj.hasOwnProperty = function(){
//     return 'aaaaa';
// }
console.log(obj.hasOwnProperty('toString'));  // aaaaa

// 上面我们对 hasOwnProperty 这个方法进行了覆盖
// 使用 call 可以调用原生的方法
// console.log(Object.prototype.hasOwnProperty.call(obj, 'toString'));;

// apply
// 该方法和 call 基本上一模一样
// 区别仅仅是后面参数的区别，call 后面是参数列表
// 而 apply 后面是一个参数数组

// 使用 apply 调用原生方法

// var arr = [1, 2, 3, 4, 5];

// console.log(Math.max.apply(null, arr));

// console.log(Array.prototype.slice.apply({ 0: 1, 1: 2, 2: 3 }));
// console.log(Array.prototype.slice.apply({ 0: 1, 1: 2, 2: 3, length:3 }));
// console.log(Array.prototype.slice.apply({ 0: 1, 1: 2, 2: 3, length:5 }));
// console.log(Array.prototype.slice);

// bind 绑定 this 指向，返回一个新的函数

// var d = new Date();
// console.log(d);
// console.log(d.getTime());

// var fn = d.getTime;
// fn();
// 上面的调用方式，使得 this 指向了全局对象，而非 Date 实例对象
// 下面使用 bind 来绑定

// var fn = d.getTime.bind(d);
// console.log(fn());

// bind 示例2
// var counter = {
//     count : 0,
//     add(){
//         this.count++;
//     }
// }
// var obj = {
//     count : 100
// }
// var fn = counter.add.bind(obj);
// fn();
// console.log(counter.count);
// console.log(obj.count);


// var counter = {
//     count : 0,
//     add(){
//         'use strict'
//         this.count++;
//     }
// }

// function callback(fn){
//     fn();
// }

// callback(counter.add);
// console.log(counter.count); // 1

// var obj = {
//     name : "zhangsan",
//     arr : [1,2,3],
//     print(){
//         this.arr.forEach(function(n){
//             console.log(this.name);
//             console.log(this === global);
//         }.bind(this))
//     }
// }
// obj.print();

// bind 方法结合 call 方法使用


// console.log([1, 2, 3].slice(0, 1));

// slice 方法来源于 Array.prototype

// console.log(Array.prototype.slice.call([1, 2, 3], 0, 1));

// call 方法来源于 Function.prototype
// var slice = Function.prototype.call.bind(Array.prototype.slice);
// 这里就相当于改写了 slice 方法
// 以前用 slice 方法 [1,2,3].slice(0,1)
// console.log(slice([1,2,3], 0, 1));

// function fn(){
//     console.log(this.v);
// }

// var obj = {
//     v : 123
// }

// var func = Function.prototype.call.bind(Function.prototype.bind);
// func(fn, obj)();


// 箭头函数 this 指向
// var x = 20;
// const obj = {
//     x: 10,
//     test: () => {
//         console.log(this); // {}
//         console.log(this.x); // undefined
//     }
// }
// obj.test();

// var obj = {
//     name: '张三',
//     times: [1, 2, 3],
//     print: function () {
//       this.times.forEach((n)=>{
//         console.log(this.name);
//       });
//     }
//   };
  
//   obj.print()

// var name = "JavaScript";
// const obj = {
//     name: "PHP",
//     test: function () {
//         const i =  ()=> {
//             console.log(this.name);
// …（原文过长，此处省略）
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

## 技术图示

![ad.gif](/images/duiyi/24249318b937.jpg.jpg)

*ad.gif*

![img_01@1x.png](/images/duiyi/1fa4a9261d07.jpg.jpg)

*img_01@1x.png*

![img_01@2x.png](/images/duiyi/c2215be632ad.jpg.jpg)

*img_01@2x.png*

## 相关资料

- 作用域和作用域链.md
- 更多知识.md
- 作用域和作用域链.md
- [-js必会常用知识点.pptx](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_js%E6%94%B6%E5%AE%98%E6%89%80%E9%9C%80%E8%B5%84%E6%96%99_2-javascript%E5%BF%85%E4%BC%9A%E5%B8%B8%E7%94%A8%E7%9F%A5%E8%AF%86%E7%82%B9_-js%E5%BF%85%E4%BC%9A%E5%B8%B8%E7%94%A8%E7%9F%A5%E8%AF%86%E7%82%B9~0fdf5a4e.pptx)
- [-运动1.pptx](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_js%E6%94%B6%E5%AE%98%E6%89%80%E9%9C%80%E8%B5%84%E6%96%99_3-JavaScript%E8%BF%90%E5%8A%A8_-%E8%BF%90%E5%8A%A81~3426ad8c.pptx)

---

⬅️ 上一篇：[执行栈和执行上下文](/2026/12/05/duiyi/1691-interview-m03-007/) ｜ 下一篇：[this指向](/2026/12/05/duiyi/1693-interview-m03-009/) ➡️ ｜ 返回模块 ｜ 所属合集
