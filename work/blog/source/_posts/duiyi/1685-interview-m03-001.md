---
disableNunjucks: true
title: "let、var、const的区别"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "03 JavaScript"]
---

# let、var、const的区别
> **合集**：笔面试专题 ｜ **模块**：03 JavaScript ｜ **阅读**：约 17 分钟 ｜ **篇目**：1685 / 2037

**导语**：高频面试题——**let/var/const 区别**：var 六特点 vs let 四特点 vs const 两差异 + 暂时性死区 + 块级作用域。

## 本篇路线

- 作用域铺垫
- var 六特点
- let 四特点
- 暂时性死区
- const 两差异

## 正文

### 一、作用域铺垫

ES5 只有**全局作用域**（整个脚本可用）和**函数作用域**（函数内声明函数外访问报 not defined）；ES6 新增**块级作用域**——**一对大括号包裹**（if/for 等）。实测：块内 `var i` 块外可访问；**块内 let i 块外报 not defined**。（作用域与作用域链是另一高频考点，另设专章。）

### 二、var 六特点

1. **没有块级作用域**（块内声明块外可用）；
2. **有全局/函数作用域**——函数内未声明的变量沿作用域链向外找；函数执行完毕内部成员销毁（外部访问 b 报 not defined）；
3. **不初始化值为 undefined**；
4. **存在变量提升**——**声明部分提升到当前作用域顶部**（`console.log(a); var a = 10;` 等价于声明在上、打印 undefined、再赋值）；
5. **全局 var 挂载到 window**（window.i = 10；**let 不挂**，window.j 为 undefined）；
6. **允许重复声明**（后面的覆盖前面的）。

### 三、let 四特点

1. **有块级作用域**（大括号内声明块外报 not defined）；
2. **不存在变量提升**——严格说是提升但不可访问；
3. **暂时性死区**——见下；
4. **不允许重复声明**（let 与 let、let 与 var 同名都报 *has already been declared*）。

### 四、暂时性死区

`console.log(j); let j = 10;` 报的不是 not defined，而是 **ReferenceError: Cannot access 'j' before initialization**——变量**已创建但未声明（赋值）前不可访问**，这段区域就是死区。ES6 原文：变量在其词法环境实例化时创建，但可能无法被访问。简单理解：**let 底层也是 var 实现的语法糖，只是强行规定声明之前不许用**。

### 五、const 两差异

const 与 let 几乎一样（块级作用域/无提升/死区/不可重复声明），只差两点：

1. **必须立即初始化**（声明不赋值直接报错）；
2. **声明的是常量**——再赋值报 **TypeError: Assignment to constant variable**。

答题模板：var 六特点 → let 相反四条 + **暂时性死区**（声明前锁死不可用）→ const 两差异 → 块级作用域 = 大括号包裹的区域。

## 本篇要点

- ES5 两作用域 + ES6 **块级作用域**（大括号）
- var：无块级域/提升/挂 window/可重复声明
- let：块级域/无提升/**死区**（Cannot access before initialization）/不可重复
- const：**必须初始化 + 值不可变**，其余同 let
- 提升=**声明**上移，赋值不动

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

， 好，本篇的话，下面分析这个面试题里面经常爱问的，关于这个 let、var 和 const 它们三者的这个区别。 ，首先的话，这边有一道这个真题，let、const、var 的区别，然后还顺便问你什么是块级作用域，如何用？ 其实主要就是考察的这三个关键字它的区别知道在的 JS 里面。 声明这个变量，它的这个关键字有三种，哪三种？
一个是 var，然后 let，const。 ，为什么会有三种？ 之所以有三种，这个其实是由历史原因造成的。 知道最早的，就是最早的时候只有什么？
最早的时候是不是只有 var？
然后到了 ES6 之后，然后给提供了什么？
给提供了 let 和这个 const。 那既然提供了，就是新的。 声明变量的方式，那它一定是为了解决就是旧的，就是这个 var 它的这个声明方式它的一些缺陷，所以才会添加了这两种，好，那接下来就来看一下它们的区别。 那在正式讲区别之前的话，这边首先有个东西要看一下，就是关于作用域。
什么是作用域？ 在这个 ES6 之前，也就是说 ES5，作用域的话有两种，一种是全局作用域。 一种是函数作用域，但其实还有一种，还有一种叫做依我作用域，但依我的话用的很少。 什么叫全局作用域？
全局作用域就是，比如说我这边此处写个代码，就 var 一个 i 等于一个一，OK，那我这个 i 就是在我整个这一段 JS 脚本里面啊都可以使用的，就说它是在全局作用域里面。
然后还有一个是什么？
还有一个是这个。 函数作用域，函数作用域，比如说我这边写一个 function function test，var 一个这个 j 等于个二，那么我的这个 j 的话，这个 j j 的这个变量的话，它能生效的地方就只有什么？ 就只有在这个函数里面。 一旦出了这个函数，你是不是就不能使用这个 j 了？
比如说这边来 log 一下 log 这个 j ，然后这样这边下面分析。 ，刷新，重新到这边来，重新刷新。 看到没有？ 说 J is not defined，为什么？
因为这边，因为这边的话，这个 J 是在这个函数里面声明的。 那在这个函数里面声明的话，它就只能在这个函数里面用，它的作用域就在这个函数里面。 说最早的话，在这个。 e s五里面就只有全局作用域、函数作用域啊到了e s六就新增了什么？
新增了块作用域。 什么叫做块作用域？ 块作用域就是由一对大括号来进行这个包裹，包括你的这个if if语句是不是有这个大括号？ 包括这个for，for是不是也是有大括号？
它就新增了块作用域。 什么意思？ 演示。 就比如说这边儿，比如以前，我这边写一个这个大括号，然后我 y 一个 i 等于一个一，好，然后以前是不存在快作用域的。
这个的话在其他语言都是有的，比如什么 C 语言、啊 Java 呀这些都是有的。 比如我这边 console 点 log i，好，下面分析，刷新，你看是不是能够访问得到？ 能够访问到。
然后，它那个 ES6出现之后，然后现在
比如这边用这个 let 来声明这个变量的话，它这边的话就存在了这个快作用域。 比如这边重新刷新，你看，然后把这个，好，把这些关了哈这边刷新，你看这边是不是 I is not defined？ I is not defined，为什么？ 究其原因就是这里它有快作用域。
你这边这个 i 是使用这个 late 声明的。 late 声明的话，它就只它起作用就只在什么？ 只在这对大括号里面？ ，就只在这个大括号里面啊这是关于这个作用域。
但作用域的话，其实不止这点内容。 作用域的话，关于这个作用域更多的内容，专门有个章节叫做作用域和作用域链，你可以去把那一小节。 看一下，专门有这么一个章节。 这个作用域和作用域链也是特别爱考的一个知识点，然后接下来的话，就来看三种关键字。
那首先最早的话，也是最熟悉的，使用什么？ 使用这个“哇”“哇”关键字。 这个关键字的话，首先第一个就是没有会计作用域的概念。 这个刚才是不是已经演示了？
这个的话就是刚才演示的这个例子，这个就不说了然后接下第二个，有全局作用域和函数作用域的概念。 比如你看我这边在全局声明了一个十，那既然我这边是不是有个函数？ 函数我在函数里面声明了一个二十。 那既然我访问这个 a，a 的话，在我这个函数里面有没有？
在这个函数里面有没有？ 是不是没有声明 a？ 没有声明 a 的话，它就会顺到什么？ 顺着它的作用域链一层去找，那就要把这个全局作用域的 a。
找到，所以最终输出十，然后就这个 b b 的话，在我的这个作用域里面是不是有？ 所以打印出二十。
然后接下来，整个这个函数执行完毕之后，我这边的话，在全局作用域里面 console 点 log b，那这个时候它能不能找到这个 b？
能不能？ 是不能。 当整个这个函数执行完毕之后，它里面的所有东西是不是就会被销毁掉？ ，那销毁掉之后，然后接下来的话，你这边再去打印这个 B，它是找不到的。
这边可以来试一下，拿到这边来，格式化一下这边刷新，看到没有？ 说 B is not defined，和我那边的结果是一样的然后第三个不初始化的话，值它就默认为这个 undefined。 ，比如这边挖了一个 a，那既然你这个时候你没有给它初始化值，你直接去使用，那么这个时候它的值就为什么？ 这个时候它的值就为 undefined，就为 undefined，这个知识点应该都是知道的啊下一个，下一个的话是存在这个变量提升。
什么叫做变量提升？ 所谓变量提升，它指的是什么？ 是把声明提升？ 比如举个例子，这边来举个例子。
比如说我这边 log log 这个 a ，我现在直接打印输出这个 a，那么你这个时候肯定是会报错的。 我这边刷新，说 a is not defined那我这边的话，我把这个代码稍微改一下。 我这边的话，然后把这个 y 这个 a 写到下面，我把这个写到下面。 那这个时候的话，它还会不会报错？
这个时候它就不会报错了。 那不会报错，然后接下来它这里它输出多少？ ，有的可能会觉得，那他就输出十，因为你这边给了十，但其实不一样，就不是他这边会输出一个 undefined，看到没有？ 为什么？
因为它这边的话存在一个变量提升的现象，这里存在一个变量提升的现象。 什么叫做变量提升？ 所谓变量提升，就是将。 这个变量的声明部分，声明部分提升到当前作用，注意，是当前作用域的最顶分，看到没有？
所以说上面的代码，上面的代码就等价于等价于等价于什么？ 等价于你这样子在写，挖了一个a。
## 首先，你var了一个a，就是声明？
把声明提升到当前作用域的最上面。
然后接下来你这边的话，console点log这个a，然后接下来最后才是给a这个赋值
看到没有？ 就上面这两行代码其实等价于这三行代码，它会把声明部分，这个是不是称之为变量的声明？ ，把声明部分提升到当前作用域的最顶端。 看到没有？
它这边就是这个样子的，搁说话去。 OK，好，然后这边哈存在这个变量声明，包括这里，包括这里，这里是不是有一个这个函数？ 有一个函数，那接下来你这边的话直接console，这边的话，他会把这个是不是提升到上面？ 会把这个声明提升到上面，所以这边打印这个a。
也是 undefined ，这里的 a 和这里的 a 不会冲突，因为这边是不是又是另外一个函数作用域了？ ，好，下一个全局作用域用 var 声明的变量会挂载到这个 window 对象这个下面，这个的话也是 var 的一个特点。 比如说这边，来举个例子，比如这边 var 一个 i 等于个十。 那你这边的话，你可以直接什么？
你可以直接打印 window 点 i，那你会发就是会发现这边打印出来就是多少？ 这边刷新，是不是就是十？ 那说明什么？ 说明这边用 var 声明的变量，它是不是成为了这个 window 对象的一个属性？
但是 let 就不会。 你注意，比如说我这边我再来一个 let 一个 j 等于个二十，好，然后接下来这边的话，我访问这个 j然后像这边刷新，你看这边？ 返回的是 undefined？ 为什么？
因为你这边访访问了它没有的属性，它倒不会报错。 你访问了它没有的属性，它就会给你报一个 undefined，这是这个下一个就是在同一作用域中允许什么？ 允许重复声明。 比如下面分析这里，比如 var 了一个 a 等于十，然后像我这边的话又 var 了一个 a 等于二十。
那这是不是就是典型的重复声明？ 你看我这边声明了两个 a，那它会不会报错？ 它不会报错，它就是你后面的这个声明会把前面的声明把它覆盖掉，所以最终的话它打印出来的是二十，打印出来是二十。
然后像这边也是一样的，这边我是不在这个呃函数作用域里面声明了两个 b，声明了两个 b 之后，然后像后面的就会把前面的就给覆盖掉
但 late 就不行。 比如这边，来试一下。 ，这个，这个是重复声明，重复声明。 这个是就是 var 声明的变量会成为 window 对象的一个属性。
那接下来这边下面分析重复声明，比如 y 一个 i 等于个十，复制一份儿，然后接下来这个等于个二十，好，然后接下来这边来打印一下，好，这边刷新，这没问题？ 完全没问题。 但你如果用这个 let 就不行，比如说这边， let 一个 j 等于个十，然后接下来再来 j 等于二十，我都不需要打印的，我现在就这样子写声明两个 j。 它这边就会报错，看到没有？
这个标志符接 has already been declared，是不是已经声明了？ 已经声明了啊这是这个关于 var 啊 var 的特点，基本上就这一些，就总结完了那既然这边，下面分析这个 let，let 关键字说了，let 的话是 ES6 新推出的。 那既然它是新推出的，它肯定是要解决这个 var。 它所存在的一些问题？
那首先第一个就是通过let，包括const也是，然后它就是什么？ 它就有块级作用域的概念。 就你这边有这个大括号之后，它这边就会形成一个块级作用域。 那你在这个块级作用域以外，你访问这个，比如这边声明的这个变量a，它是访问不到的。
它这边会报什么？ 会报这个a is not defined，看到没有？ ，这个刚才是不是也示例了？ 第二个，第二个就是不存在这个变量提升，比如这里，比如这里，下面分析。
let 声明的变量不存在这个变量提升，其实严格的来讲，这边完整的是叫做什么？ 这变量声明提升？ 它提升的是这个变量的声明这边来试一下，比如这边的话，log。 log一个这个j，好，然后接下来在干嘛？
我干这边再j等于个十那这边下面分析，刷新，是不是这边的话是不是无法访问j，在什么？ 在它初始化之前，看到没有？ 它你注意，它这边报的是一个引用错误，这个错误，reference error，不能引不能这个就是访问这个j，在它这个初始化之前，看到没有？ 报的是这个错。
它不是说这个接没有定义，你注意，注意，这个细小的区别。 之前是报的是这个接 is not defined，是没有定义？ 但是这边的话，它不是说接没定义，它定义还是定义了。 但是，就是你还没有进行初始化，你没有进行初始化之前，你是不能够访问的，这点儿一定要注意，这点儿一定要注意为什么？
其实就引出下一个知识点，叫做暂时性死区。 ，下面分析什么叫做暂时性死区。 ，这边举了一些例子，比如我这边的话是先打印这个 a，然后接下来这边才声明变量这个 a，这报的就是刚才那个错误？ ，包括这边，这边都是啊一样的例子。
为什么？ 之所以会这样，就是存在一个叫做暂时性死区。 什么叫做暂时性死区下面分析这个 ES6中对这个暂时性死区的这个解释。 The variables are created when their这个containing这个什么lexical environment啊is instated, but may not be这个accessed.就是它这边的话，你看在它的词法环境里面，它已经被建立了，但是，它还不能被什么，是不能被访问？
May not be accessed。 它这边，这边直接看简单理解。 简单理解就是什么？ 简单理解就是。
你在这个代码块内，你在这个使用这个 let const 命令声明变量之前，该变量都是不可使用的。 其实应该是说是赋值之前，赋值之前，就是我这边的话是没有进行初始化？ 就是你在对这个值进行初始化之前，你都是不能使用的。 ，不，就是声明之前。
不是初始化之前，是声明之前，因为你这边的话，比如说我这样子，比如说我这边我 let 一个 j ，然后接下来后面才进行初始化，这样子是可以的？ 我这边的话没有进行初始化，但我这边使用可不可以？ 可以的，它打印出什么？ 它打印出这个 undefined？
那就是这个声明之前，对的，就是你这边的话，在使用这个命令声明变量之前，该变量都是不可用的，在这个语法上。 称之为暂时性死区，其实这个也很好理解？ 你深度还没声明变量，你怎么能去使用它？ 虽然它最后它最终它的这个 net，它最后的话其实也是通过这个 var 来创建，它其实也是一个语法糖，最终还是通过这个 var，这个不可避免？
就是你的这个，就是你这样子，你比如说这边儿，这边儿。 你这个样子，这个样子，其实最终这个 let 的话，它其实还是通过什么？ 还是通过这个 var 来创建的。 但创建的话，然后以前的话是不是就是？
你可以直接使用。 那它现在就强行给你规定不行？ 你在这个声明之前，你就是不能用，就这么简单。 但是，你这个变量存不存在？
其实已经存在了。 所以说它报的错都不是那个 is not defined，而是什么？ 你无法访问？ 刚才反复强调的，报的错是这个 cannot。
Access，你无法访问，而不是像以前的话没有的话是直接报的是 is not defined然后接下来的话，第四个，第四个就是不允许重复声明。 比如你无论是就是使用 let 也好，还是 var 也好，你这边的话，只要比如说你 var 声明了一个 a，但是你这边 let 也有 a，它会认为是重复声明。 包括这边也是，这边也是，看到没有？
然后两个 let 就更不用说了，反正只要就是
你用 let 声明的话，它不允许你和其他变量这个是重复的，就这么简单。 但是如果两个是 var 的话是不可以？ ，这是关于这个 let 它的特点然后接下来的话，这个 const const 的话，基本上大致和这个 let 很相似。 它和这个 let 的话，然后有几个区别。
## 首先第一个就是 const 的话，它是必须立即初始化啊
比如你不能这样子写。 看到没有？ 你 const const 一个这个 a 这个变量，然后像我不给它初始化，不给它初始值，这个是不行的。 const 它要求你，你声明的时候就必须初始化，不然它就会报这个错啊第二个就是什么？
const 它声明的是常量。 什么叫做常量？ 常量就是不可改变的。 比如你看这边 const 一个这个 a 等于十，然后接下来那这个 a 它就永远等于十。
你不能再对它进行改变了，比如我这边再对它进行赋值，它这边就会报错，看到没有？ Type error，它是一个这个类型错误。 Assignment to this constant variable就不能给这个常量进行赋值，看到没有？ 这是这个 const。
其他的话，然后 const 的特点就和 let 是一样的，包括它就是不允许重复声明，然后有这个块级作用域，这些都是相同的啊然后最后总结了一下特点，这边是这个 var 关键字的特点，没有会计作用域，然后有全局作用域、函数作用域，不初始化默认值为 undefined 。 其实 let let 不初始化是不是也是 undefined？
然后 const 是必须要初始化，然后存在变量提升，然后全局作用域这个 var 的声明会挂在 window 对象上面，然后允许
重复声明，然后 late late 基本上就和它是不是相反的？
然后你回答的时候，你要把这个回答上
暂时性死区，什么叫暂时性死区？ 就是你在声明变量之前不允许用这个变量，它会把它锁死，称之为一个暂时性死区。 ，然后其他的就和上面的是反的，比如上面允许重复声明，它这边就不允许。
然后，这条没有，OK，好，然后接下来的话，这边 const const 的话，然后和 late 特性基本上是一样，然后就两个差别，一个是你必须立即初始化，另外一个就是常量的值是不变的啊下面的话关于这个真题的这个解答，其实就是上面的这个总结了？
你把这个上面的总结，你把它答出来。 ，然后什么是会计作用域？ 会计作用域是不是就是使用这个大括号？ 包括这个 if 语句和 for 循环这个大括号，是不是也是属于会计作用域啊其他的话就没什么了啊本篇就先到这里，再见。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

**`frontend-interview-javascript-master/frontend-interview-javascript-master/21. WeakSet和WeakMap/WeakSet 和 WeakMap.js`**

```javascript
// 创建普通对象，添加属性
// var obj = {}; // ===>  new Object();
// obj.name = "zhangsan";

// var m = new Map();
// console.log(m);
// 添加键
// m.set("name", "xiejie");
// console.log(m);
// m.set("name","zhangsan");
// console.log(m);

// 通过一个二维数组，可以快速的初始化一个 map
// var arr = [
//     [true,"zhangsan"],
//     [1,18],
//     [function(){},"male"],
// ];
// var m2 = new Map(arr);
// console.log(m2);
// console.log(m2.size);
// console.log(m2.get('name'));

// 使用 has 方法查询某个键是否存在
// console.log(m.has("name"));

// var obj = {
//     name : "zhangsan",
//     age : 18,
//     gender : "male"
// }

// for(var i in obj){
//     console.log(obj[i]);
// }

// console.log(m2);
// for(var i of m2){
//     console.log(i);
// }


// var wm = new WeakMap();
// wm.set({"name":"xiejie"},2);
// // console.log(wm);
// wm.forEach((item)=>{
//     console.log(item);
// })

// const map = new Map();
// map.set('name', 'john');
// map.set('phone', 'iPhone');
// map.forEach(item=>{
//     console.log(item);
// })
// // john
// // iPhone


// set 基本用法
// var s = new Set();
// console.log(s);
// s.add(123);
// console.log(s);

// set 不允许添加相同的值

// s.add(123);
// console.log(s);

// var arr = [1,2,3,4,5,6,7];
// var s = new Set(arr);
// console.log(s);

// 利用 set 快速来为数组去重
// var arr = [1,2,2,4,3,3,5,2,1,4,5,2,6]
// arr = [...new Set(arr)];

// var arr = [1,2,3,4,5,6,7];
// var s = new Set(arr);
// console.log(s.delete(1));
// console.log(s);
// s.clear();
// console.log(s);

// 并集
// var arr1 = [1, 2, 3]
// var arr2 = [2, 3, 4]
// var newArr = [...new Set([...arr1, ...arr2])]
// console.log(newArr);

// 交集
var arr1 = [1, 2, 3]
var arr2 = [2, 3, 4]
var set1 = new Set(arr1)
var set2 = new Set(arr2)
var newArr = []
set1.forEach(item => {
    set2.has(item) ? newArr.push(item) : ''
})
console.log(newArr)
```

**`frontend-interview-javascript-master/frontend-interview-javascript-master/01. let、var、const的区别/let、var、const的区别.html`**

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
    <script>
        // console.log(a);
        // var a = 10;
        // 这里存在一个变量提升的现象
        // 所谓变量提升，就是将变量的声明部分提升到当前作用域的最顶端
        // 上面的代码就等价于：
        //    var a;
        //    console.log(a);
        //    a = 10;

        // var 声明的变量会成为 window 对象的一个属性
        // var i = 10;
        // let j = 20;
        // console.log(window.i);
        // console.log(window.j);

        // 重复声明
        // var i = 10;
        // var i = 20;
        // console.log(20);
        // let j = 10;
        // let j = 20;

        // let 声明的变量不存在变量（声明）提升
        console.log(j);
        let j = 10;
    </script>
</body>

</html>
```

**`frontend-interview-javascript-master/frontend-interview-javascript-master/17. Class和普通构造器的区别/class 和构造函数区别.js`**

```javascript
// // 电脑类
// // 通过 ES6 的 class 语法来创建一个类
// class Computer1{
//     // 构造器
//     constructor(name, price){
//         // 实例属性
//         this.name = name;
//         this.price = price;
//     }
//     // 实例方法
//     showPrice(){
//         console.log(`这台${this.name}电脑的价格为${this.price}元。`);
//     }
//     // 静态方法
//     static staticFunc(){
//         console.log("这是 Computer1 类的静态方法");
//     }
// }
// // var apple = new Computer("苹果", 15000);
// // console.log(apple.name); // 苹果
// // console.log(apple.price); // 15000
// // apple.showPrice();
// // Computer.staticFunc();


// // 使用 ES5 的构造函数的方法来创建
// function Computer2(name, price){
//     this.name = name;
//     this.price = price;
// }
// Computer2.prototype.showPrice = function(){
//     console.log(`这台${this.name}电脑的价格为${this.price}元。`);
// }
// Computer2.staticFunc = function(){
//     console.log("这是 Computer2 类的静态方法");
// }



// var apple = new Computer1("苹果", 15000);
// // new apple.showPrice()

// var huawei = new Computer2("华为", 12000);
// console.log(new huawei.showPrice());


"use strict";
// 核对 class 类的调用方法，如果是以普通函数的形式调用的，就会抛出错误
function _classCallCheck(instance, Constructor) {
    if (!(instance instanceof Constructor)) {
        throw new TypeError("Cannot call a class as a function");
    }
}

// 对原型和静态方法做特殊处理，设置其特性
function _defineProperties(target, props) {

    // console.log("target:::",target);
    // console.log("props:::",props);
    // target::: {}
    // props::: [ { key: 'showSth', value: [Function: showSth] } ]
    // target::: [Function: Computer]
    // props::: [ { key: 'comStruct', value: [Function: comStruct] } ]

    // 遍历原型方法和静态方法
    for (var i = 0; i < props.length; i++) {
        var descriptor = props[i];
        descriptor.enumerable = descriptor.enumerable || false;
        descriptor.configurable = true;
        if ("value" in descriptor)
            descriptor.writable = true;
        Object.defineProperty(target, descriptor.key, descriptor);
    }
}

// 调用前面的函数，对原型方法和静态方法进行特性设置
function _createClass(Constructor, protoProps, staticProps) {

    console.log("Constructor:::",Constructor);
    console.log("protoProps:::",protoProps);
    console.log("staticProps:::",staticProps);
    // Constructor::: [Function: Computer]
    // protoProps::: [ { key: 'showSth', value: [Function: showSth] } ]
    // staticProps::: [ { key: 'comStruct', value: [Function: comStruct] } ]

    if (protoProps)
        _defineProperties(Constructor.prototype, protoProps);
    if (staticProps)
        _defineProperties(Constructor, staticProps);
    return Constructor;
}

var Computer = /*#__PURE__*/function () {
    // 构造器
    function Computer(name, price) {
        // 1. 核对你是如何进行调用的
        _classCallCheck(this, Computer);

        this.name = name;
        this.price = price;
    } 


    _createClass(Computer, [{
        key: "showSth",
        value: function showSth() {
            console.log("\u8FD9\u662F\u4E00\u53F0".concat(this.name, "\u7535\u8111"));
        } // 原型方法

    }], [{
        key: "comStruct",
        value: function comStruct() {
            console.log("电脑由显示器，主机，键鼠组成");
        } // 静态方法
    }]);

    return Computer;
}();


var apple = new Computer("苹果",15000);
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

- let、var、const的区别.md
- class 和构造函数区别.md
- 更多知识.md
- let、var、const的区别.md
- [-js必会常用知识点.pptx](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_js%E6%94%B6%E5%AE%98%E6%89%80%E9%9C%80%E8%B5%84%E6%96%99_2-javascript%E5%BF%85%E4%BC%9A%E5%B8%B8%E7%94%A8%E7%9F%A5%E8%AF%86%E7%82%B9_-js%E5%BF%85%E4%BC%9A%E5%B8%B8%E7%94%A8%E7%9F%A5%E8%AF%86%E7%82%B9~0fdf5a4e.pptx)
- [-运动1.pptx](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_js%E6%94%B6%E5%AE%98%E6%89%80%E9%9C%80%E8%B5%84%E6%96%99_3-JavaScript%E8%BF%90%E5%8A%A8_-%E8%BF%90%E5%8A%A81~3426ad8c.pptx)

---

⬅️ 上一篇：[CSS3 遮罩](/2026/12/05/duiyi/1684-interview-m02-018/) ｜ 下一篇：[值和引用](/2026/12/05/duiyi/1686-interview-m03-002/) ➡️ ｜ 返回模块 ｜ 所属合集
