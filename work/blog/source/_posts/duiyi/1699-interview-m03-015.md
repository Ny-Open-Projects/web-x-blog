---
disableNunjucks: true
title: "严格模式"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "03 JavaScript"]
---

# 严格模式
> **合集**：笔面试专题 ｜ **模块**：03 JavaScript ｜ **阅读**：约 18 分钟 ｜ **篇目**：1699 / 2037

**导语**：面试高频题——「use strict 是什么意思？用和不用的区别是什么？」本篇按标准答题结构组织：什么是严格模式、如何开启、它与普通模式的八个具体区别。答出框架加三四个区别，就已经超出大多数面试者。

## 本篇路线

- 定义：ES5 新增的限制性变体，让代码脱离"马虎/稀松/懒散"模式
- 设立目的四条：消除不合理语法、消除不安全运行、提高编译效率、为新版本铺垫
- 开启方式：脚本级（文件第一行）/ 函数级（函数第一行）/ IIFE 变通（利于合并）
- 八大区别逐个验证：未声明变量、delete、重复形参、重复属性、八进制、this、eval 作用域、保留字
- 答题策略：目的 + 优点 + 具体区别三层结构

## 正文

### 一、什么是严格模式

严格模式是 **ES5 开始新增**的一种方式：采用**具有限制性的 JavaScript 变体**，让代码隐式脱离"马虎模式、稀松模式、懒散模式"——不开严格模式时 JS 就处于这种松散状态（所以也俗称普通模式）。早期 JS 定位是页面小效果，写法不严谨；随着工程复杂化，ES5 推出严格模式让代码更严谨。

**设立目的**四条，答题要背：① 消除 JS 语法的不合理、不严谨之处，减少怪异行为；② 消除代码运行的不安全之处；③ 提高编译器效率、增加运行速度；④ 为未来新版本 JS 铺垫——下一代语法往往先在严格模式中可用。支持情况：IE10 及以上，其余主流浏览器均支持。

### 二、如何开启：三种方式

1. **整个脚本**：把 `"use strict"` 写在脚本文件第一行——老浏览器（IE10 之前）不认识它，会当作普通字符串**忽略**，不报错，这也是设计成字符串字面量的巧妙之处；
2. **单个函数**：函数体第一行写 `"use strict"`，仅该函数以严格模式运行；
3. **变通写法**：直接放文件第一行**不利于多文件合并**，更好的方式是包在立即执行函数里，`(function(){ "use strict"; ... })()`，合并文件时互不影响。

### 三、区别一：未声明变量不能用

普通模式 `a = 10` 隐式全局，没问题；严格模式直接报错 `a is not defined`——必须显式 var 声明。这是最经典的一条。

### 四、区别二：delete 报错（普通模式静默失败）

普通模式下删除变量、删除不可删除的属性**也会失败，但是"静默失败"**——默默失败、不给任何提示，隐藏问题、增加调错难度。严格模式下报错：

```text
"use strict";
delete i;                        // SyntaxError
delete Object.prototype;         // Cannot delete property 'prototype'
```

### 五、区别三至八：六连击

| # | 区别 | 普通模式 | 严格模式 |
|---|---|---|---|
| 3 | 函数**重复形参名** `function test(a, a)` | 允许 | 报错 Duplicate parameter name not allowed |
| 4 | 对象**重复属性名** `{name:"张三", name:"李四"}` | 允许，后者覆盖前者 | 被认为是语法错误（注：MDN 标注该问题在 ES6 已不复存在） |
| 5 | **八进制表示法** `var i = 010` | 解析为八进制 8 | 报错；现代写法用 `0o` 前缀：`0o10` 仍是 8 |
| 6 | **普通调用时函数内 this** | 指向全局对象（浏览器 window / node global） | 为 **undefined** |
| 7 | **eval 作用域** | eval 内声明变量影响全局 | eval 语句**自身成为作用域**，内部变量只在 eval 内有效，与外界互不影响 |
| 8 | **保留字**（implements、interface、public、static、let、package 等） | 可作变量名 | 用作标识符报语法错误——为将来新版本过渡 |

第 6、7 条合起来解释了"同样代码可能不一样运行结果"：this 指向变了、eval 隔离了。想看完整清单，MDN 的严格模式条目与阮一峰早年的博客都是好资料。

### 六、答题模板

「use strict 是什么意思？使用它的区别是什么？」标准三层回答：

1. **是什么**：ES5 新增的严格运行模式，让 JS 以更严谨的限制性变体执行；
2. **目的/优点**：消除不合理语法、消除不安全运行、提高编译效率、为新版本铺垫；
3. **具体区别**：随手报出几条——未声明变量报错、delete 静默失败变报错、重复形参/属性报错、this 变 undefined、eval 自成作用域、保留字禁用。能说到第三层，这道题就稳了。

## 本篇要点

- 严格模式 = ES5 引入的**限制性变体**，脱离"马虎/懒散"模式；目的四条：**语法严谨/运行安全/编译提速/为新版铺垫**
- 开启三式：**脚本级（第一行）**、**函数级（函数第一行）**、**IIFE 包裹**（利于文件合并）；老浏览器当普通字符串忽略，天然兼容
- 八大区别速记：**未声明变量报错、delete 报错（原为静默失败）、重复形参报错、重复属性报错（ES6 已放开）、八进制要 0o、普通调用 this 为 undefined、eval 自成作用域、保留字禁用**
- 同样代码可能有不同结果，根源就在 **this 与 eval** 两条
- 答题三层：是什么 → 目的 → 具体区别；区别随手背三四条即可碾压

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

，本篇的话，下面分析这个严格模式，这也是在面试中问的比较多的一个问题。 他会怎么问？ 他就问你，比如说 use strict 是什么意思？ 使用它和不使用它有什么样的这个区别？
那这边的话，首先从这么几个点来看。 那首先的话就是介绍一下什么是严格模式，这玩意儿究竟是什么？ 第二个就是什么？ 如何开启？
严格模式，其实就其实就这个了，问题都已经告诉你了，就这个 use strict那接下来就是开了这个严格模式和不开，不开的话叫做普通模式。 那这两者之间有什么样的这个区别啊那一个来看。 那首先第一个，什么是严格模式？ 这边来看，就是本篇偏理论要多一些。
严格模式是这个 ES5 开始新增的一种方式。 它是采用什么？ 采用这个具有限制性的 JavaScript 的变体的一种方式，从而使这个代码隐式的脱离这个马虎模式、稀松模式、这个懒散模式。 也就是说，你没有开这个严格模式，以前你的那个模式叫做什么？
叫做马虎模式、稀松模式、懒散模式。 当然，你也可以称之为它为这个普通模式？
然后接下来你开启了严格模式之后，它就更加的严格了
更加严格，就对你的代码的这个要求啊非常严格。 知道以前那个用普通模式来写这个JS代码的时候，然后接下来有各种各样的这种写法？ 比如说我不声明这个变量就直接使用啊之类的，各种花里胡哨的这个写法都有。 为什么？
就是因为最早的话，这个JS它是处于一种这种马虎模式，就这种，一一般也就称之为普通模式，就写法就很不严谨。 那后面的话，为了让就是写这个 JS 代码更加严谨一些，说从 ES 五开始新增了这个严格模式下面分析设立这个严格模式的目的，主要有这么几个：消除 JS 语法的一些不合理、不严谨之处，减少一些怪异的行为。 那一会儿看那个就是严格模式和普通模式区别的时候，就会看到，究竟它消除了哪些东西？
然后接下来的话
消除代码运行的一些不安全之处，让你的代码更加的安全，然后提高编译器的这个效率，增加这个运行速度，然后为这个未来新版本的这个JS做好这个铺垫。 就很多，很多比如说这个下一代的这个JS的这个语法，往往就是先是在这个严格模式里面可以使用，在严格模式里面可以使用，然后接下来在严格模式里面出现了一些这个语法。 往往就代表的是这个未来新版本 JS 中啊会新增的这个语法啊严格模式体现了这个 JS 啊更合理、更安全、更严谨，其实主要就是严谨，更严谨的这个发展方向。 支持严格模式的这个浏览器，有这些 IE 的话是从 IE 十开始支持的，然后其他浏览器它的一些支持情况然后在严格模式下。
注意，同样的代码可能会有不一样的运行结果，这个一会儿看这个严格模式和普通模式区别的时候，就会看到，有可能普通模式运行出来的结果是这样子的，那严格模式，它和它不一样，然后一些在正常模式下可运行的语句，在严格模式下将不能这个运行，因为它更加严格了，不允许你以前那种就是不严谨的写法，这个一会儿在这个看区别的时候，也会看得到掌握这些内容有助于更细致深入的理解 JS ，让你成为一个更好的程序员啊
这是首先第一个介绍什么是严格模式。 其实说了这么多，就一句话，让你的这个代码就给你提供了一个更加严格的环境？ 让你来书写代码。
然后接下来你把这些也能够打出来，就差不多了第二个，第二个的话，那就是我如何开启这个严格模式？
那开启怎么开启？ ，其实就是使用的是这个。 看到没有？ Use strict这个字符串，当你在你的这个最顶端代码最顶端使用了这个字符串之后，标志着什么？
标志着进入严格模式。 但如果是老版本这个老版本的这个浏览器，它不认识这个，因为刚才说了，就是支持严格模式的这个浏览器。 你看IE是从IE十是不是才开始支持的？ 那也就是说IE十之前的话，不支持，不支持的，它会怎么办？
他就把它当做一行普通的字符串，就忽略了，好，然后这个严格模式一般来讲的话有两种使用方法，一种是什么？ 一种是针对你的整个脚本，那既然是针对你整个脚本，那你就把这就是这个 use strict，这个这句话放在你脚本文件的第一行，看到没有？ 就放在第一行，然后加后面，然后书写你的代码。 比如我这边有一个这个 script， script，然后加我就把这个。
放在第一行，然后后面书写我的代码。 比如说我这边 index，然后这样我在这边，在这边就 use strict？ 代表我进入严格模式。
然后这样后面的话就书写我的代码啊
你就按照之前的这个编码，然后这样写就可以了。 这是第一种第二种是什么？ 第二种是针对单个函数。 比如说你看我这边，我这边是不是有个这个 function？
function，然后加这边第一行 use strict。 那这个严格模式的话，也就是说我的这个函数里面，就整个函数它是以严格模式运行的。 比如说就像这个样子，就像这个样子。 比如我这边的话，这个 function，比如说我这边的话，log这个的话是不是在普通模式，或者你说那个稀疏这个稀疏模式、马虎模式那像我这边，有一个这个函数，比如 test在这里面我干嘛？
我这边 use strict ，后面的话是我的这个后后续的这个代码。 那也就是说，在我的整个这个函数里面，这个函数里面它采用什么？ 是采用严格模式来运行？ ，这是这个开启严格模式的两种方式，一个是针对整个脚本，一个是针对单个函数啊然后脚本文件的变通写法。
因为第一种调用方法不利于文件合并。 更好的方法是像这个样子，就写在一个立即执行函数里面啊然后重点来看一下什么？
## 重点来看一下严格模式和普通模式它们之间的一个区别啊
既然说严格模式你更加的干嘛？ 是不是更加的严格？ 那你究竟你严格在哪里？ 那现在下面分析，当然我这边没有列举完。
我列举了一些常见的区别。 这边下面分析，首先第一个，没有使用var声明的变量，它是不能够使用的。 比如说以前，以前比如说这边直接a等于个十？
然后加这边log log一个a，以前这种代码是不是OK的？
看到没有？ OK的。 但是你现在的话，你把这个严格模式一打开然后这样这边走，是不是报错了？ 看到没有？
A is not defend. ，我看这个严格模式能不能注释掉？ 可以注释。 你看，不开严格模式可以的，但是一旦开启严格模式，一旦开启严格模式，对不起， A is not defend，是不是就更加严格了？ 可以看到它确确实实就更加严格了啊然后就是第一个点，第一个点没有声明的变量不能使用。
这一点就看到了哈注释掉接下来第二点，第二点是什么？ 删除变量和不存在的属性会报错。 普通模式下删删除这个变量。 或者不存在的属性，虽然也会失败，但是，它是什么？
它是叫做静默失败。 什么叫做静默失败？ 就是我默默的失败了，我也不给你任何提示，反正我确实是失败了，但是，我也不好意思说？ 有点内向，不好意思说，就有点类似于这个意思。
那这样的话就会产生很多隐藏的问题，也给程序员的错，就是调错带来难度来看一下。 那比如说我这边。 ，就是删除变量和这个和不存在的属性会报错。 当我这边我的注释写的都是开启严格模式后，包括这边是开启严格模式后会有这样的这个现象。
这边是开启严格模式后，这个会报错啊那既然这边先不开，不开这边哇一个这个i等于个十。
然后像这边 delete i 是不是删除变量？
然后接下来再 y 一个 obj 等于个空，好，然后接下来这边的话再 delete obj 点 name，对不然后接下来这边走一个，是不是没问题？
那接下来把这个严格模式打开，走，看到没有？ 你是不是这个 delete i 这边给你报错了？ 这边它是不允许的 syntax error。 语法错误啊那这样我把这个注释掉。
那再看下面的代码。 ，delete，我看一下，删除变量或者不存在的这个属性。 delete，我看一下这里这边的话，来到这个MDN。 ，把这个 MDN 打开，MDN 这边它有一个这个严格模式。
这边下面分析，MDN 这边删除属性，这里在严格模式下试图删除不可删除的属性时会抛出异常。 之前这种操作不会有任何影响，也就是说这边它举了个例子，比如 Object 点 Prototype 这个是不允许删除的。 这边来试一下。 回到这边儿，比如说这边删除这个，然后走，是不是报错了？
Cannot delete property ，prototype。
然后我如果把这个注释掉，是没有任何的报错那把这边笔记改一下：删除变量或者不允许不允许删除的属性，虽然也会失败，但是静默失败
好，这是下面下一点，函数中相同的这个形参名会报错。 OK，好，这边下面分析，这边是第三个，相同的这个形参名会报错。 比如以前这边 function，然后 test，好，这边接收两个参数，两个都叫 a，看到没有然后接下来这边走是没有任何问题然后把严格模式打开，走，是报错了。 Duplicate parameter name not allowed in this context，也就是在这个模式下面不允许你什么，duplicate parameter就是相同的这个参数，看到没有？
这边是这个然后对象不能有重名的这个属性，这边对象不能有重名的属性，所以你看。 你可以看到它确实就是什么？ 是不是更加严格了？ 对的这个语法要求是不是更高了？
以前的话你确实就是比较松散。 比如这边，下面分析，比如哇一个 OBJ 等于一个好，两个都是 name name，再来一个 name，然后张三。 现在的话是严格模式，严格模式，然后接下来这边走。
我看一下是不是这儿写错了？ ，P P 正常模式多个后面呢会覆盖那个字，严格模式下语法错误。 那我这边对的，我看一下，我用它这个呢严格模式开了的，走。 ，没报错？
那我反问一下，这边 log。 O 点 P，这边它也是个覆盖看一下这点是不是没有了？ 到这个 MDN，在这边，来找一下。 ，这里写的有的？
这里写的有。 这个问题，我看一下，第四，在这个三四，它要求对象所有属性名必须是唯一的。 ，正常模式下重名属性允许，最后一个重名决定属性值。 ，在严格模式下，重名属性被认为是语法错误。
那这个问题在ES6已不复存在。 ，这边报了一个这个bug。 OK，啊行，那这个就不管它吧。 这边MDN这边都写了，写了，结果他又这边好像有这个存在一个这个bug。
好，那行，那这个就不管它那接下来下一个。 禁止这个八进制表示法。 就八进制的话，以前是可以通过零来表示的。 比如举个例子，这个就不管它。
这个根据它那个 MDN，根据 MDN 的说法， ES6已经不存在此问题。
然后有一个
这个 bug 的提案有一个 bug 的提案，好，这个就不管它然后接下来下面分析一点，第五点，第五点刚才是啥来着？ ，八进制？ ，八进制，就以前可以使用什么？ 使用零作为八进制的前缀。
比如这边举个例子，把这个先注释掉。 比如我这边的话，y一个这个i等于个什么？ 等于个零幺零，零幺零。 那这个是什么？
这个的话就是一个八进制。 那我这边的话，我打印一下log这个i，你看它这边实际的值是多少？ 是不是八？ 但是后面的话，这个零，这个零，它建议就是不要使用零作为前缀，使用什么？
使用那个，我记得是o。 ，我记得是O，啊是这个，下面分析，O不对，是啥来着？ 啊我看一下，八进制的那个前缀，我找一下。 就现在的话它换了，我看一下，这边的话基础语法，然后数值，数值类型，进制。
精度范围表示方法禁止现在使用这个零欧，看到没有？ 使用零欧来表示，就不要光使用一个零了。 这边的话，使用什么？ 使用零欧这样子来做前缀。
走，是不仍然是八那你如果使用这个零的话，它在严格模式下面它就会报错。 那这边下面分析，走，看到没有？ ，这边？ Are not allowed in this script mode.是不允许，就是不被允许的，在严格模式下面，看到没有？
这个是这个然后接下下一个，函数内部的这个 this 值为 undefined知道在普通模式下，你这个比如说这样子，this 它是指向什么？ 是指向这个全局对象。 你如果是浏览器环境，就是 window； 如果是 node 环境，它就是这个 global 这个对象这边下面分析，这边有第六个，第六个函数中的 this this 为什么？ Undefined。
比如说，有这边 function function test 好，然后接下来这边直接 log this ，那调用一下，调用一下。 好，把这个先注释掉。 注释掉之后，都知道这个是指向什么？ 是全局对象？
走，看到没有？ 是不 global 对象，是不是？ 但你如果你把这个严格模式打开，它这边就是什么？ 它这边就是 undefined ，undefined。
OK，就是这个哈 this 的区别。
然后下一个
下一个就是这个 I/O ，I/O 倒是单独就是拿一节课来讲。 这个 I/O 就正常模式下面的话， JS 的语言有两种这个变量作用域，全局和函数。 严格模式下创建了什么？ 创建了这个 I/O 。
然后正常模式下 I/O 语句的作用域取决于它处于全局作用域还是函数作用域
但是严格模式下 I/O 语句本身就是一个作用域。 不能再生成全局变量了！ 它所生成的变量只能用在什么？ 只能用在 evil 内部，也就是说，我这个 evil 的话，它自己有个作用域。
然后我声明的变量就全部在我这个 evil 作用域里面啊
比如这边，下面分析这个这段代码。 比如说这边的话，先把严格模式，先把严格模式先注释掉。 这边第七个 evil 作用域比如说这里，这里的话，我现在是没有开启严格模式，这边没有开启严格模式，没有开启严格模式。
然后接下来这边的话，var了一个x，然后加这边是不是ywo ywo，然后接下来这边是不是声明了个y x等于五？
那它这里这个的话，它就没有自己的作用域，那这个的话，它就会声明在哪里？ 声明在全局，声明在全局那这样我这边的话，我打印这个x。 打印出五，那像这里的话，打印出也是什么？ 也是五，为什么？
因为它会影响到全局作用域的 x这边走，看到没有？ 是不是两个都是五？ 但是我开启严格模式就不一样了。 当我开启严格模式之后，我的这个 evil 的话，它会有一个自己的作用域。
所以我这边我声明了一个 x 等于个五，这个五和这个就这个 x 和这个 x 是互不影响的。 因为它们作用域不一样，就好比你一个函数作用域里面的x和全局作用域的x，是不是两个是不影这个不影响的？ 所以这个打印出五，那这个x取哪个？ ，取这个，所以还是打印出二。
这边下面分析，走，是不是五和二？ ，你看这边，关于这个if它也有区别。 这个其实就是刚才所说到的，在这边所说到的。 在严格模式下，同样的代码可能会有是不一样的运行结果。
你看这边是不是？
然后最后一个，最后一个就是保留字啊
为了向将来揭示新版本过渡，严格模式新增了一些保留字，比如这些这些保留字，这些词将如果作为变量名的话将会报错。 比如说这边挖一个 public 。 就是第八个，不能使用不能使用保留字作为这标识符？ 比如说这边 y 一个 public 等于一个这个 hello world。
那在这个非严格模式下面，那这个就是 OK 的？ 我这边可以使用，比如 log log public然后下这边走，是不OK但是我这边的话，我一旦把这个严格模式一打开，打开之后，然后下这边走，是报错了，看到没有？ 在严格模式中，这边不能使用这个，它报的是语法错误。 ，这是这个第八点然后其他的话，这边，我没有全部列举完，我就没有就是像记流水账一样，挨着全部把它列举出来。
我列举了几个比较就是明显的这个区别。 你如果要就是看更多的这个区别的话，你可以参阅就是这个，MDN。
## 首先就是这个MDN，刚才是不是也在MDN上面是不是找找到这个？
这边删除不可删除的属性以及这个，好，然后这边的话会就是MDN里面会对这个严格模式有更多的这个介绍，你可以把它看一下。 还有一个是什么？ 还有一个就是这个阮一峰的他的这个写了一篇这个博客，就这个。 ，比较早了，都快十年了，是不是快十年了？
这边这个严格模式，可以把这个阮一峰的这个，也可以看一下。 OK，好，然后其他的话，use strict是什么意思？ 使用它区别是什么？ 那你现在回答这个问题是不是就很简单了？
use strict是什么？ 是不是代表开启严格模式？ 使用它的区别是什么？ ，区别的话是不是就这四点？
你把这四点是不是答出来就可以？ 就是设立它的目的，主要就是，等一下，区别这边的话，区别，这里是答的是优点，优点，然后这样你下面的话就可以答一些就是具体的区别。 ，因为我这个还没办法，这边是优点。 ，区别，然后你就可以回答一些具体的严格模式下和普通模式之间的区别。
那刚才是不是就是这里？ 这一点你就总结一下嘛我这边就不挨着总结了，你自己总结。 OK，好，这是关于这个严格模式。 下来的话，自己把它看一下本篇就先到这里，再见。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-javascript-master/frontend-interview-javascript-master/19. 严格模式/严格模式.js`**

```text
"use strict"

// 1. 没有声明的变量不能使用
// a = 10;
// console.log(a);

// 2. 删除变量和不存在的属性会报错

// var i = 10;
// delete i;

// delete Object.prototype;

// 3. 函数中相同的形参名会报错

// function test(a, a){

// }

// 4. 对象不能有重名的属性(根据 MDN 的说法ES6已经不存在此问题，有一个 bug 的提案)

// var o = {
//     p: 1,
//     p: 2
// };
// console.log(o.p);

// 5. 八进制
// 以前可以使用 0作为八进制的前缀
// var i = 010;
// console.log(i);


// 6. 函数中的 this 为 undefined
// function test(){
//     console.log(this);
// }
// test();

// 7. eval 作用域

// var x = 2;
// console.info(eval("var x = 5; x")); // 5
// console.info(x); // 2

// 8. 不能使用保留字作为标识符

var public = "hello world";
console.log(public);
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

- 严格模式.md
- 更多知识.md
- [-js必会常用知识点.pptx](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_js%E6%94%B6%E5%AE%98%E6%89%80%E9%9C%80%E8%B5%84%E6%96%99_2-javascript%E5%BF%85%E4%BC%9A%E5%B8%B8%E7%94%A8%E7%9F%A5%E8%AF%86%E7%82%B9_-js%E5%BF%85%E4%BC%9A%E5%B8%B8%E7%94%A8%E7%9F%A5%E8%AF%86%E7%82%B9~0fdf5a4e.pptx)
- [-运动1.pptx](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_js%E6%94%B6%E5%AE%98%E6%89%80%E9%9C%80%E8%B5%84%E6%96%99_3-JavaScript%E8%BF%90%E5%8A%A8_-%E8%BF%90%E5%8A%A81~3426ad8c.pptx)

---

⬅️ 上一篇：[浮点数精度问题](/2026/12/05/duiyi/1698-interview-m03-014/) ｜ 下一篇：[垃圾回收与内存泄漏](/2026/12/05/duiyi/1700-interview-m03-016/) ➡️ ｜ 返回模块 ｜ 所属合集
