---
disableNunjucks: true
title: "eval"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "03 JavaScript"]
---

# eval
> **合集**：笔面试专题 ｜ **模块**：03 JavaScript ｜ **阅读**：约 45 分钟 ｜ **篇目**：1705 / 2037

**导语**：eval——平时根本不用、面试却爱问的知识点。三件事讲清：**基本用法（字符串当 JS 代码执行；不是字符串/不是合法代码就原样返回）**、**作用域（当前词法环境，严格模式下有自己的词法环境）**、**永远不要使用 eval（MDN 原话）——危险、慢、逻辑混乱**。

## 本篇路线

- **基本用法**：eval 是**全局函数**，接收**字符串**（一段 JS 表达式/语句/系列语句）→ **把字符串当 JS 代码解释执行**
  - eval("console.log('hello world')") 直接执行打印
  - **表达式有返回值**：console.log(eval('2 + 2')) → 4
  - eval('2+2===eval("4")') → true；'2+2===new String(4)' → false——**包装对象 vs 原始值的比较**（不用 eval 直接比也是 false，别怪 eval）
- **参数不合法时原样返回**：
  - **不是字符串**（布尔/number 等）→ 原封不动返回（传 1 返回 number 1，不是字符串）
  - **是字符串但不是合法 JS 代码** → 字符串原样返回（eval('hello')，hello 是已赋值变量 → 返回 'hello'，log 输出 5）
- **总结传参三情形**：非字符串→原样返回；字符串且是 JS 代码→解释执行；字符串但不是代码→原样返回
- **作用域**：eval 里的代码**在当前词法环境中执行**——**能看到外部变量、还能修改它**（eval('a = 10') 改掉外层 a）；**类似函数作用域**：自己有 a 找自己的、没有找外层
- **严格模式**：非严格下 eval('var a = 100') **外部能访问到 a**；**严格模式（use strict）下 eval 有自己的词法环境——内部声明的变量/函数外部不可见**（与函数作用域一致）
- **永远不要使用 eval**：
  - **历史**：JS 当年设计要足够简单（非专业人士也能用，对标 C/C++），很多东西只能 eval 完成——**现在没有任何理由使用**
  - **三大原因**：①**危险**——执行的字符串（尤其用户输入）可被恶意方注入恶意代码；②**慢**——必须调用 JS 解释器，其他结构已被 JS 引擎优化而 eval 没有；③**代码逻辑混乱**
  - **MDN 原话：永远不要使用 eval**
- **真题答法**：eval 是 JS 全局函数，将指定字符串计算为 JS 代码并执行；**现代编程中应尽量避免——以前需要 eval 的场景现在都有更好的替代，不存在非用不可的场景**

## 正文

### 一、基本用法

**eval 是一个全局函数，接收一个字符串**——这个字符串可以是 JS 表达式、语句、或一系列语句——**它会把传入的字符串当作 JS 代码来解释执行**：

```js
eval("console.log('hello world')")   // 控制台打印 hello world
```

不只一句——**一系列语句都行**。用模板字符串包一段代码（var a = 1; var b = 2; if (a > b) {...} else {...}）扔进 eval，照样执行（输出「a 小于 b」）。

**表达式会返回执行结果**：`console.log(eval('2 + 2'))` → 4——eval 把表达式的值返回来。

**易混题**：`eval('2+2===eval("4")')` 是 true；`eval('2+2===new String(4)')` 是 false——**这不是 eval 的问题，是包装对象的知识**：new String 是对象、4 是原始值，**不加 eval 直接比较也是 false**。

### 二、参数不合法：原样返回

eval 的传参分三种情形：

1. **传的不是字符串**（布尔、number 等其他类型）→ **参数原封不动返回**：eval(true) 返回 true；eval(1) 返回 1——**注意返回的 1 是 number 不是字符串**
2. **传的是字符串且是合法 JS 代码** → 解释执行（上面全部例子）
3. **传的是字符串但不是 JS 代码** → **字符串原样返回**：先 `var hello = 5`，再 eval('hello')——'hello' 不是合法代码，就是普通字符串，**原样返回这个字符串**；赋给变量后再 log，输出 5

### 三、eval 的作用域

**eval 里的代码在当前词法环境中执行，因此能看到外部变量**：

```js
function f() {
  let a = 1
  eval('console.log(a)')   // 1 —— 找到外层 a
  eval('a = 10')           // 还能修改！
  console.log(a)           // 10
}
```

**它类似函数作用域**：把 eval 想象成一个函数——**自己作用域里有 a 就用自己的，没有就往外层找**（eval 里再 let a = 100，打印就是 100）。

**严格模式的区别**：非严格模式下，`eval('var a = 100')` 声明的变量**外部能访问到**（函数执行完变量还在、外面 log a 得 100）；**一旦加 'use strict'——eval 有自己的词法环境，内部声明的变量和函数在外部不可见**——这时才和函数作用域一模一样。

### 四、永远不要使用 eval

为什么第一次见这玩意儿？因为**现代编程中根本没人用**——MDN 上写的就是**「永远不要使用 eval」**。

**历史原因**：JS 当年（布兰登·艾克设计时）定位是**足够简单、非专业人士也能用**的语言——语言本身很弱，很多事情只能靠 eval 完成。**现在没有任何理由再使用它**，三个原因：

1. **非常危险**：eval 执行的是字符串——如果这个字符串来自用户输入，**用户就能注入一段恶意代码被执行**
2. **慢**：eval 必须调用 JS 解释器解释执行；而许多其他语法结构早已被 JS 引擎优化，**eval 没有**——通常比替代方案慢很多
3. **代码逻辑混乱**：字符串里的代码无法被工具分析、无法断点调试

### 五、真题解答

**「JavaScript 中 eval 方法是啥？一般什么场景使用？」**

- eval 是 JS 中的一个**全局函数**，**它将指定的字符串计算为 JavaScript 代码并执行（解释）**——前提字符串得是一段合法的 JS 代码；不是的话原样返回
- 场景：**在现代 JS 编程中应该尽量避免使用 eval，基本上没有什么场景了**——以前需要 eval 完成的事情，**现在都有更好的方式替代，不存在某些场景必须使用 eval 才能实现**

## 本篇要点

- **eval(字符串)**：合法 JS 代码→解释执行（**表达式有返回值**）；**非字符串或非代码→原样返回**
- **new String 比较 false** 是包装对象问题，不是 eval 的问题
- **作用域=当前词法环境**（能读能改外部变量）；**严格模式有自己的词法环境**（内部声明外部不可见）
- **永远不要用**：危险（注入）/ 慢（要走解释器、无引擎优化）/ 逻辑混乱——**MDN 原话**
- 答题收尾：**以前的场景都有更好替代，不存在非用不可的场景**

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

， 好，本篇的话，下面分析这个知识点，ewew这个的话，平时应该是用的比较少，或者压根儿说就是压根儿就没用过，应该平时就从来没用过。 但是，这个面试的时候，他又喜欢问，看到没有？ 比如说我这边列举了一道这个面试的这个真题，他问你这个 JavaScript 中 ew 方法是啥？
然后一般的话是在什么场景下使用？
所以说把这个 ew 单独把它拿出来。 ，下面分析一看这个关于这个 EWO 的一些相关知识那我这边的话总结了这么几个。
首先第一个就是关于 EWO 的一个基本用法，这个的话作为一个了解，大致知道这个至少知道这个东西它是干什么用的
第二个就是它的作用域，最后一个就是你看这边永远不要使用 EWO，所以你为什么你看到，好像这个知识点你第一次看到？ 可能有的对于有的来讲，可能就确确实实。 之前从来没用过？ 第一次看到，知道才知道有这么一个东西，为什么？
因为现在的话，建议你不要使用 Uo，好，那这边一个来看。
## 首先的话是这个基本用法，好，首先 Uo 的话，它是一个函数，它接收什么？
接收一个字符串作为参数，看到没有？ 这个字符串的话，你可以是一个 JavaScript 的表达式。 ，或者是语句以及一系列语句，就一系列的这个 Java Script 的语句都可以。
然后接下来它就可以干嘛？
它就可以把你传入的这个字符串当做这个，就是 JS 代码来进行一个解释。 比如说这边，举个例子，这边打开我的 VS Code，这边的话，下面分析，我这边的话，evil，看到没有？ 它是一个函数然后接下来的话，它接收一个什么？ 接收一个字符串。
所以你可以给他传一个字符串进去。 那这个字符串的话，不是一个简单的字符串，这个字符串本身是什么？ 本身是一段JavaScript代码，比如这边 console 点 log hello world然后接下来这边来执行一下，这边CD到桌面，我这个文件在桌面上，然后走，看到没有？ 你看这边是不是在我的控制台打印输出了？
Hello World？ 它是不是把这个字符串当做了 JS 代码来进行一个执行？ ，它并且不仅仅是一句代码，你看这边刚才写的，或者是什么？ 是不是一系列语句啊都可以？
比如说这边这个例子，把这个例子拿过来，然后啊把这个往下拉一点儿，好，那这边下面分析，首先看一下这个字符串，这个字符串的话。 ，这个是一个多行字符串啊！ 当然，没学过这个。 我想想，学过没有？
学过了，学过了！ 这个的话是 ES6 ES6里面的这个模板字符串？
然后这个模板字符串里面，我里面是不是有一段这个 JS 代码？
这个 JS 代码也非常简单，var 一个 a 等于一，b 等于二。 如果 a 大于 b，然后输出这个啊； 否则的话，输出这个。 ，这个很明显，这段字符串就是记录的什么？ 记录了一段这个 JS 代码完事儿之后，我把这个字符串扔到哪里去？
我把它扔到 eval 里面。 OK，来，这边下面分析，走，看到没有？ 最终它输出什么？ 输出 a 小于 b，为什么？
原因很简单，因为你 a 确实小于 b，所以它进 else，看到没有？ 这就是这个 eval 的一个基本用法。 ，包括你这边的话，我那个文档里面举了一些其他的例子，比如说这边的话，一五二加一个二，那这个是一个什么？ 这个是不是就是它是一个表达式了？
它不是个语句，它是个表达式。 那最终这个得到的值是多少？ 这个得到的值就是四。 当然你这样子的话，你是看不到效果的，看到没有？
看不到效果，为什么？ 因为它会把这个值给你返回回来。 返回回来的话，那这边的话，可以 console。 console 点 log，可以打印一下，看到没有？
这里的话就是，它这边的话就是给你返回了一个值，就执行结果，这边二加二是四，执行结果是四，那接下来它把它返回回来，返回回来，然后这样这边通过 console 点 log，把它打印出来啊回到的这个教案，这边的话还举了一些其他的例子，我这边的话就不再那个。 VS Code里面敲了，这边下面分析，这边的话，eval，然后传入的是什么？ 这边的话是new了一个string hello，看到没有？ 这边的话是创建一个字符串，是不是它也是把它把这一段当做JS代码来进行执行了？
这边，eval二加二等等，eval四，返回的是true，好，然后这边二加二等等，这个new string二加二这个是false，为什么？ ，这个是不是涉及到那个包装对象的知识？ 因为它这个是一个包装对象，这个的话就是一个普通的字符串。 你哪怕不用异物，你直接这样子等它返回的就是 force。
那这边可以来看一下，比如说这边的话，直接 log log 一个，比如说这个二，然后等等 new three，然后这边的话传入一个二，走。 所返回的也是个 false，为什么？ 因为这个是一个普通类型，这个是一个什么？ 这个是不是一个包装对象？
所以这边的话就是你不要就是这里加了这个 ifo，你就不认识了。 你这个普通的进行比较，它返回的也是这个 false。 你这边加 ifo 的话，只不过是就是把这个当做 js 代码是不是来执行？
OK，好，然后接下来的话，下面分析。 通过上面的代码，可以发现，eval的话，它会将传入的字符串作为JS来进行一个执行。 那我如果我的这个字符串它不是这个标准的JS代码？ ，如果它不是这个标准的JS代码，那怎么办？
那它会将这个参数原封不动的返回。 ，比如说我这边的话，我传的压根就不是字符串，我传的是什么？ 这个传的是一个布尔值？ 这个传的是什么？
这个传的是一个。 number类型的值那就会把这个值原封不动的返回那这边下面分析一个，比如说这里，这边一我true走，你看最终这边返回的是不是就是true？ 那我这边，我如果啊复制一份儿，比如我传入一个一，好把前面都注释掉吧，把前面注释掉，这个也注释掉，免得影响这个看然后这里看到没有？ 返回的就是一，注意，这个一它不是字符串，这个它不是字符串。
你看这个颜色是不是都是黄色？ 它是一个 number 啊然后如果字符串不是这个 JS 代码，它也会将这个字符串原封不动的返回。 也就是说，两种情况，要么你不是字符串，不是字符，不是字符串，它是其他类型？ 是布尔类型，是那个 number 类型然后我给你原封不动的返回。
第二种，如果你是字符串，是字符串，但是你这个字符串不是JS代码，那么我也会把这个字符串原封不动的返回。 看到没有？ 啊，那这边我这边举了个例子，就把这个例子拿来看一下。 ，把上面的注释掉。
这边，忘了一个hello，hello的话，这边给了个值五人家这边一我hello，那这个的话是不是？ 不是一段这个合法的 JS 代码？ 就是一个普通的字符串，所以最终，它返回的是这个字符串，然后我这边这个字符串的话，我这边是不是又是一个变量名？ 所以这里最终输出什么？
最终输出五，看到没有？ 最终就输出五，好，这个的话就是关于这个 eval 的一个基本用法，看到没有？ 其实很简单，就是把传入的这个 JS 字符串拿来进行一个解释，这边来总结一下。
## 总结一下，就是首先的话，你会给它传参，它是一个函数？
它是个函数，你肯定会向它传参。 传参的话就分为这么几种情况。
## 首先你传的不是字符串，那不是字符串，你就是其他类型喽？
你是比如说布尔类型、number类型或者其他类型，那它就会将参数原封不动的返回。 那第二种是字符串，是字符串，这里又要分，看你这个字符串是不是。 JS代码，如果是JS代码，干？ 是不是解释执行？
如果不是JS代码，将这个字符串是原封不动的返回。 看到没有？ ，这个的话就是关于这个eval的基本用法，你可以自己再看一看，试一试。 OK，好，然后接下来的话，下面分析一个eval的作用域eval里面的代码。
在当前词法环境中执行，因此它可以看到外部的变量。 那这边下面分析这么一个例子，然后这里的话 let 了一个 a 等于个一，然后接下来的话这边有一个这个函数 f？
然后调用 f，调用 f，然后接下来这边又声明了一个这个呃变量 a，a 的话是二
那这个 a 和这个 a 它是什么？ 它是不会这个冲突的？ 因为他们在不同的这个作用域，它是全局作用域，它是函数作用域然后接下来的话，这边 EVA， console 点 log a，我这边是不是要打印这个 a？ 那这个 a 的话，它能不能找到我上一层，也就是说这个 a ？
它是可以的。 那这边下面分析，回到这边，好，把这个放到右边去算了。 ，放到这儿右边。 OK，这样方便点把这个注释掉。
注释掉之后，然后接下来的话，这边，外面那个也就不用写了？ 这边呢就直接写一个 function ，比如说 function f然后接下来这边的话调用一下，调用一下这个函数。 那在这个函数里面， let 一个 a 等于个一然后接下来的话这边 evo 要传入一个字符串 console 点 log a。 那回头的话，它这边这个 a 的话，它就可以找到什么？
找到它外一层的这个作用域，这个 a。 那这边下面分析，走，看到没有？ 是不是就找到了？ ，它不仅可以找到，而且它还可以干嘛？
它还可以，比如说，再举个例子，我这边的话还可以改变，比如说我这边 let 一个 a 等于一个一，好，然后接下来这边 e w e w，然后传一段这个字符串？ 字符串，然后就像我这边，我把这个值给你改了。 改成十，看到没有那接下来回头我这边 log 一下，log 这个 a，走，这就变成十了？ 也就是说这个 evo 的话，它的作用域就有点类似于什么？
有点类似于这个函数作用域。 你这边让你把它看作是一个函数，那这个函数里面如果没有 a 的话，它就干嘛？ 它就找它的 y 层？ 如果有的话，它就找它什么？
是不是找它自己的？ 比如这边再来看一下，把这个打开。 你这边？ 是因为你没有。
你如果有的话，比如说我这边的话，我 let 一个这个 a 等于个什么？ 等于个一百，用分号间隔一下。 OK，好，那既然这边走，那它打印出来就是什么？ 是不是打印出来就是一百？
为什么？ 因为我这个作用域里面有这个 a。 那如果你这儿没有？ 没有，我就找什么？
我就找 y 层，是不是就和的那个函数作用域很像？ 和函数作用域很像。 OK，好，然后接下来下面，严格模式下，Eve有自己的词法环境，因此这个Eve内部声明的这个函数和变量在外部是不可见的。 那这边下面分析，比如说这边举个例子，比如说这边的话，Eve，然后这边的话，挖了一个a等于个一百。
那这边的话，它就和那个函数作用域的区别就出来了。 函数作用域里面，你如果在函数里面声明了个变量，函数执行完之后，那个变量就不在了。 你外部是不是自然而然也访问不到？ 但是 eval 的话，你这边现在没有在严格模式下面。
那这边的话就是有一个字符串，字符的字符串的话，这边 a 等于个一百，声明了个变量那这样这边在外部来访问一下， console 点 log a，走，访问到没有？ 是不是就访问到了那我这边的话，我如果把它开成严格模式，比如说我这边的话 use strict，好，然后接下来这边再来走，看到没有？ 还访问得到不？ 是不是就访问不到了？
那你一旦把这个严格模式一打开，它是不是就有点类似于那个函数作用域了？ 和函数作用域基本上就一模一样？ 我在这里面声明的，一旦出了这个 if 之后，你外界的话是。 访问不到的，访问不到的。
所以这边的话就是，严格模式下有自己的司法环境。 OK，好，然后最后，你这边可以把这类这个例子再看一下，把这个例子看一下，其实就和刚才讲的是差不多的啊最后的话就是，永远不要使用依我。 可能有的说，你这依我感觉听了好像没听，为什么？ 就你讲了吧，就讲了一下基本用法。
怎么用？ 我好像现在有点会了。 但是你怎么没讲讲它具体的使用场景？ 就这个东西在哪些场景下使用？
原因很简单，因为这边的话它压根儿现就现在，压根儿就没有适用的场景了。 看到没有？ ，所以这边呢就是永远不要使用 EWO，在现代编程中，EWO 的使用是非常谨慎。
然后人们常说
Ah, evil is a this evil, is this evil? Evil is this evil, evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil. Evil is this evil 用C，用C加加，用这些语言。
 所以当时那个布兰登艾奇他在设计这门语言的时候，他就想着这门语言要足够的简单，就是非专业人士都可以用。 所以当时的话，这个JS它非常弱，很多事情就只能干嘛？
只能通过E WO来完成。 但现在的话，基本上就是没有任何的理由来使用这个E WO了。 原因很简单，这边总结了三点：首先，它非常的这个危险。 ，你容易就是，如果你用这个 EVO 运行这个字符串这个代码，容易被这个恶意方修改。
就你这边，比如说你在你的代码里面，比如你在这里面，你写在你的代码里面写了个 EVO，然后接下来的话，你这边的话，这个它是传一个字符串？ 那这个字符串我是这边传入进来的，看到没有？ 我这边，Y 个 X，这边有一段字符串，那这个字符串的话是传入到这里面来执行。 那这个字符串，比如说。
是由用户输入的，假设是由用户输入了，那这个时候用户是不是就可以输入一段什么？ 是不是输入一段恶意的代码？ ，所以它非常的危险。
然后第二个，Evo的话通常比其他替代方法更慢，因为它必须调用这个JS这个解释器啊
然后其许多其他结构的话，现许许多其他结构，现在已经就是被JS引擎已经优化了，但是Evo没有
所以经常你用这个 EWO 的话，它比你用这个普通的 JS 代码它要慢很多，啊，最后就是混乱的这个代码逻辑，所以你无论去看哪儿，告诉你都是不要使用 EWO，比如说这边把这个 MDN 打开，这边把 MDN 打开，那 MDN，然后这边找到这个 EWO，这边，把它打开。 ，咋回事儿？ 咋回事儿？ ，我这边还打不开了吗？
来个百度快照？ 百度快照应该能够打开吧？ ，百度大快照打开了。 ，这边的话，看到没有？
这里，这里是永远不要使用Evo。 看到没有？ 永远不要使用Evo！ 所以现在的话就是现代编程。
没有任何的理由再去使用这个 E WO 了，？ 所以，这个 E WO 的话也是，就是的目的就是简单介绍一下。 对你，对你的要求是什么？ 对你的要求就是知道，原来 JS 里面有这么一个东西？
不至于到时候别人提到的话，你一点儿都不知道。 第二个的话就是大致知道这个东西是干嘛的？ 它可以就是解释这个字符串，把这个字符串当做这个 JS 代码来进行一个解释执行。 当然，前提是你那个字符串就是一段 JS 代码。
如果你是一段普通的字符串，它会是原封不动的返还给你？ 就大致知道这个 evil 它怎么用的，然后它的这个作用域，或者说它的一些特点是什么就可以了。 真真实实在开发的时候，记住永远不要使用 evil，最后的话就是关于这个真题解答，下面分析，JavaScript 中 evil 方法是啥？ 一般什么场景使用？
evil 的话，它是 JS 中的一个全局函数。 它将指定的字符串计算为 JavaScript 代码，并执行它，或者说并解释它。 那什么场景下使用？ ，那你这边就可以这么回答：在现代 JS 编程中，应该尽量避免使用异物，基本上没有什么场景了。
基本上没有什么场景了。 就你以前的那些场景，以前有些场景需要使用这个异物来做，那现在的话都有更好的方式进行替代。 看到没有？ 之前所有使用异物的地方。
都有更好的方式来进行替代，所以说并不存在什么？ 并不存在某些场景必须要使用一沃才能实现，已经不存在了。 说现在的话，基本上就没什么场景使用了。 OK，这是关于这个一沃，话简单了解一下就可以了，本篇就先到这里，再见。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-javascript-master/frontend-interview-javascript-master/25. eval/eval.js`**

```javascript
"use strict"
// eval('console.log("Hello World")')

var str = `
    var a = 1;
    var b = 2;
    if(a > b) {
        console.log('a > b');
    } else {
        console.log('a<b');
    }
`;
// eval(str);

// console.log(eval('2+2'));

// console.log('2' === new String('2'));

// console.log(eval(true));
// console.log(eval(1));

// var Hello = 5;
// console.log(eval('Hello'));

// function f(){
//     let a = 1;
//     eval('console.log(a);')
// }
// f();

// let a = 1;
// eval('a = 10');
// console.log(a);


eval("var a = 100");
console.log(a);

var x = '';
eval(x)
```

## 技术图示

![ad.gif](/images/duiyi/24249318b937.jpg.jpg)

*ad.gif*

![img_01@1x.png](/images/duiyi/1fa4a9261d07.jpg.jpg)

*img_01@1x.png*

![img_01@2x.png](/images/duiyi/c2215be632ad.jpg.jpg)

*img_01@2x.png*

## 相关资料

- eval.md
- 更多知识.md
- [-js必会常用知识点.pptx](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_js%E6%94%B6%E5%AE%98%E6%89%80%E9%9C%80%E8%B5%84%E6%96%99_2-javascript%E5%BF%85%E4%BC%9A%E5%B8%B8%E7%94%A8%E7%9F%A5%E8%AF%86%E7%82%B9_-js%E5%BF%85%E4%BC%9A%E5%B8%B8%E7%94%A8%E7%9F%A5%E8%AF%86%E7%82%B9~0fdf5a4e.pptx)
- [-运动1.pptx](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_js%E6%94%B6%E5%AE%98%E6%89%80%E9%9C%80%E8%B5%84%E6%96%99_3-JavaScript%E8%BF%90%E5%8A%A8_-%E8%BF%90%E5%8A%A81~3426ad8c.pptx)

---

⬅️ 上一篇：[Node的事件循环](/2026/12/05/duiyi/1704-interview-m03-020/) ｜ 下一篇：[尺寸和位置](/2026/12/05/duiyi/1706-interview-m03-022/) ➡️ ｜ 返回模块 ｜ 所属合集
