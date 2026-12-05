---
disableNunjucks: true
title: "值和引用"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "03 JavaScript"]
---

# 值和引用
> **合集**：笔面试专题 ｜ **模块**：03 JavaScript ｜ **阅读**：约 16 分钟 ｜ **篇目**：1686 / 2037

**导语**：面试真题——**基本类型 vs 引用类型**：六种基本类型、栈堆存储、**typeof null 是 object 的二进制考古**、四大区别答题模板。

## 本篇路线

- 两大类与栈堆
- typeof null 的历史 bug
- null vs undefined
- 四大区别
- 答题模板

## 正文

### 一、两大类与栈堆

- **基本类型（简单值/原始值）6 种**：string、number、boolean、undefined、null、**symbol（ES6 新增）**——不可再拆分的最小单位，存**栈区**（先进后出，函数调用 a→b→c 入栈出栈就是活例子）；
- **引用类型只有 object**（数组 typeof 出来也是 object）——可拆分成多个简单/复杂值，大小未知，存**堆区**；**栈里只存一个地址**引用堆。

### 二、typeof null 的历史 bug

`typeof null === "object"`——**第一版就有的 bug，永远不修**（修了会破坏现存所有代码）。

考古：所有数据在内存都是**二进制**，JS 判断类型看**前三位是否为 0**（0 = 对象）；null 全零 → 前三位也是 0 → 被判成 object。

### 三、null vs undefined

**先有 null 后有 undefined**（布兰登·艾克嫌"无"不该是对象 + null 自动转 0 不易发现错误，于是补造 undefined）：

- **null**：转数值 = **0**；表示"压根没有"——函数参数表示非对象、**原型链的终点**；
- **undefined**：转数值 = **NaN**；表示"有这个东西但没值"——变量声明未赋值 / 该传的参数没传 / 对象没有的属性 / 函数无返回值。

### 四、四大区别（答题核心）

1. **访问方式**：简单值**按值访问**（赋值拷贝值，互不影响）；引用值赋的是**地址**（改一个另一个跟着变）；
2. **比较方式**：简单值**比值**（10 === 10 true）；引用值**比地址**（[1,2,3] === [1,2,3] **false**——内容一样地址不同）；
3. **动态属性**：复杂值可随意加删改属性；**简单值不可以**（str.name 赋值后读出 undefined——临时包装对象，属性挂在包装对象上）；
4. **变量赋值**：简单值赋值；引用值赋**引用（地址）**。

### 五、答题模板

> 基本类型 6 种（+symbol ES6）vs 引用类型 object；基本类型存栈、引用类型存堆（栈存地址）；区别四条：**访问方式（按值/按引用）、比较方式（比值/比地址）、动态属性（不可/可）、变量赋值（值/地址）**。

## 本篇要点

- 六种基本类型 + **symbol**；引用类型只有 **object**
- **栈（地址+原始值，先进后出）/ 堆（对象真身）**
- **typeof null === "object"**：前三位为 0 判对象的底层规则 + null 全零
- null（无/转 0/原型链终点）vs undefined（未赋值/转 NaN）
- 四区别：**访问/比较/动态属性/赋值**

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本篇的话，下面分析 JS 里面的值和引用。 ，这里的话有一道这个经典的面试题：JS 的基本数据类型有哪些？ 基本数据类型和引用数据类型的这个区别。 ，这是面试中比较爱问的一道题。
好，它主要就是考察什么？ 考察就是你的这个 JS 基础。 那下面分析，在的这个 JS 里面，数据类型的话，其实可以分为两大类。 哪两大类？
一个是基本类型，一个是引用类型。 基本类型的话有六种啊：string、symbol、number、boolean、undefined和这个null。
然后symbol是ES6新增加的？
然后这个引用类型，引用类型的话就只有什么？
只有object，包含你比如说什么array数组，它最终打印这个类型的时候是不是也是object？ 那两者之间有什么区别？ 下面分析。 而基本数据类型的话，它又被称之为简单值，或者原始值。
你要知道，它指的都是基本数据类型，它是这个阶式中最底层的或者最简单的形式。 它为什么被称之为简单值？ 原因很简单，就是它不可再细化了，你没办法再往下面分了。 比如你数字，数字，比如我声明一个，比如说我这边我 var 一个 i 等于一个一，那你还有没有办法把它往下分？
你没有办法没有办法把它再往下分的？ 这个就是已经是最小单位了！ 包括这个这里，比如布尔值就是 true 和 false ， now 和 undefined 就是 now 和 undefined，你没办法拆分了，不可再细化，不可再进行拆分，所以它被称之为简单值或者原始值然后的基本数据类型它是存储在哪里的？ 它是存储在内存中的占区的。
知道的内存分为这个。 站区和堆区？ 的这个基本数据类型，它就是存储在这个站区。 站区有个特点，什么特点？
就是先进后出，后进先出。 ，比如说你看，它就像这个乒乓球盒子一样，乒乓球盒子是不是只有一个出口，在这个位置那我最先放进去了这个一号球，你最先放进去，是不是最后才拿得出来？
然后，既然你最后放进去的这个五号球
你最后放进去，是不是最先就可以拿出来？ ？ 典型的就是，比如用那个，用那个函数来举例。 比如说这边 function a ，这里有一个 a 函数a 函数里面我又调用了什么？
我又调用了这个 b 函数。 ，调用 b 函数，然后 b 函数里面我又调用了什么？ 我又调用了这个 c 函数。 ，那它这边是什么样子？
它这边首先是在这个全局，有一个这个全局环境。 这边画一下，就是这边。
## 首先的话，在首先的话，在这个最底部，这个是的这个全局，全局上下文
全局上下文之后，然后加这边，它发现你这个调这个a函数，a函数呢加是不是会有一个这个函数上下文？
然后加这边会有一个这个a，这个是global哈
这个是 global，global ，我这边不太好写字，我就写慢一点。 global 好，然后这边 a a 的话，然后接下来它这边的话调用 b，调用 b 是不是又会开启一个这个 b 的这个上下文？
然后 b 里面又调用什么？
又调用 c ，这边调用一下 c这边又是 c，看到没有？ 它就是这个样子了那接下来是不是就是执行这个 c 里面的这个代码？ 挨着执行挨着执行之后，然后接下来这边执行完之后，然后接下来这个 C 它是不是就出站了？ 就弹出去了。
然后接下来来到哪里？
来到 B，来到 B，然后接下来执行这个 B 函数里面的这个代码，执行这个 B 函数里面代码，执行完之后，然后接下来这个 B 是不是也就弹出去了？ 来到这个 A，A 执行完之后，然后接下来 A 也会干？ A 是不是也会弹出去？ 你看最先进来的是不是最后才出去？
看到没有？ 这个的话就是这个栈的这个特点。 这个在讲那个后面讲那个执行上下文的时候，还会说这个事情啊把这个消除了这是关于这个栈。 的基本数据类型就是存储在栈区的然后接下来这边，这边有一些就是声明这个基本数据的一些示例。
我声明了一个字符串？
然后一个这个数字
一个布尔值，一个 now，一个 undefined这里唯独要注意什么？ 唯独要注意这个 now。 你看这边声明了一个 my now 等于一个这个 now，然后再通过这个 type of 来访问它的类型的时候，你会发现它这边打印出来的是什么？ 打印出来的是不是 object？
为什么是 object ？ ，原因很简单，这是由于历史原因遗留下来的。 ，它是从第一个版本开始的一个 bug，那具体是什么 bug ？ 就是知道所有的数据，无论你什么数据，最终它在内存里面它都是以什么来存储？
是不是都是以二进制来存储？ 那么在 JS 里面，它判断这个数据类型的时候，它是怎么来判断的？ 它是判断你的这个前三位是否为零？ 这个就是它底层判断了，判断你前三位是否为零，如果为零，它认为你就是一个。
Object,，然后接下来你的这个 now now 的话，因为是空，就没有，所以它的二进制它全部都是零，全部为零。 那全部为零的话，那自然而然它前三位是不是也是零？ 所以你这边 type of 的话，它会返回这个 object，明白没有？ ，就是因为它这个底层判断的时候，它通过判断前三位是否为零来决定你是否是对象。
结果，你这个 now。 ，全部都为零，所以前三位也是零，所以它判断出来也是一个 object。 但这个时候，有的就会说：“那你这个 bug 你为什么不修复？ ”，原因很简单，随着你的这个语言的这个发展，写的库啊这些东西越来越多，你没办法再修复了。
你一旦修复的话，你会破坏就是现有就是所有的这个代码，你现在已存在的这个多这个代码，所有代码都会被破坏掉，说没办法进行修复了。 ，所以后面的话，作者又搞出了一个什么？ 又搞出了一个这个叫做 undefined，看到没有？ 又搞出了一个这个 undefined ？
为什么？ 这里，就是九五年 JS 出生的时候，最初像这个 Java 一样，只设置了什么？ 只设置了这个 no，表示这个无。
然后这样这个 no 的话，它会被自动转为这个零
但是这个 JS 的这个设计者，就那个布兰登艾奇，他觉得这样子还不够。 ，主要就是有这么两个原因。 第一个的话就是，null像在Java里一样被当成一个对象，但是这个JS的数据类型分为原始类型和复合两大类。
然后他觉得就是表示无的值最好不要是对象，就你都是无了，那最好不要是对象啊
然后接下来的话还有就是什么？
还有就是这个JS最初版本没有这个错误处理机制，你如果这个null自动转为零，很不容易发现这个错误。 ，因此的话，它就设计了一个什么？ 设计了一个 undefined 。 你注意，是先有这个 now，后面才有的这个 undefined 。
undefined 它其实就是为了填补之前这个 now 啊它所存在的一些这个问题，主要是为了解决这个问题。 好了，具体怎么来区分？ ，比如这个 now now 的话，你注意它转成数值的时候，它会转成这个零，它是和就是之前这个 C 语言是一样的，它会转成零。
然后典型的用法，典型的用法就是首先作为函数的参数，表示该函数的参数不是对象，或者什么？
作为对象原型链的终点。 ，知道这个原型链，原型链一直往上找，一直往上找，最终找到就是谁？ 是不是就是这个 null？ null ，其实这个 null 的话，现在的话，更多的表示就是一个空，就什么都没有，就用这个 null 来表示。
而这个 undefined，undefined 的话，它转成数值，它会转成这个 NaN。 表示一个非数，它是在什么场合下用？ 它是在比如说变量声明了但是没有赋值的时候，这个时候就是等价于什么？ Undefined，就表示没有值，或者什么？
或者比如调用函数时应该提供参数但是没有提供，该参数就是一个 Undefined，或者这个对象没有赋值的属性值也是 Undefined，或者这个函数没有返回值时就是 Undefined，就是两者。 这个 now 和这个 undefined，它在这个 JS 的代码中，它的一些这个使用场景上面是有区别的。 now 它表示的就是没有，就是没有这个东西，压根就没有。 而 undefined 表示的是什么？
undefined 表示的是有这个东西，但是这个东西现在没有值。 看到没有？ 就两者它这个深层的含义它不一样啊这是关于这个简单值那下面分析这个复杂值，也就是的引用值。 在那个 JS 里面，对象它就是一个复杂值，为什么？
因为对象它可以拆。 比如说我这边的话，我这里，比如我这边挖了一个 obj 等于一个，比如 name、细节、age、十八你看这边这个对象，对象它是由什么？ 是不是由多个简单值组成的？ 我这边我还可以有其他的值，比如 score。
一百是不是还可以有其他的值？ ，那它就是由多个简单值组成的。 那由多个简单值组成，那我是不是可以给它进行一个拆分？ 拆成这个是一个字符串，这个是个数字，这个是个数字。
所以你看它和这个简单值有一个最大的区别就是什么？ 它可以拆分成多个简单值或者复杂值？ 什么意思？ 就是我这边的除了简单值，我这边还可不可以对应一个对象？
比如我这边妞。 stu，那这样我这边再来可不可以？ 比如张三，age，但我这个你不要管这个对象它这个格式？ 就合不合理？
你不要管它合不合理，我这边只是举例子，就是我这个对象是不是可以由简单值和这个复杂值组成？ 所以说这边的话，它就是可以拆分成多个简单值或者复杂值。 那么这个复杂值在内存中的这个大小它是未知的，因为它可以包含任何值。 所以复杂值它是存在哪里的？
它是存在堆区的，存在堆区的。 看图，就是像这个样子。 就的这个栈区，栈区只存一个什么？ 只存一个地址。
你注意，它只存储一个地址，只存储一个地址。
然后这个地址就会去引用什么？
引用这个堆区，堆区里面存储的是。 具体的这个数据，这边才是存储的具体的数据。 两个这个区域是不一样的。 这个的话应该也是学过的啊然后这边这个代码示例，上面的话就是简单值，下面的话就是复杂值，比如这个数组，那加这边是一个对象这是关于简单值和复杂值然后接下来来总结一下它们两者之间的区别。
那首先第一个，第一个的话就是访问方式上的区别。 简单值的话，它是按值来进行访问的。 比如我赋值的话，也是赋的是值，看到没有？ 比如这边str，它是一个hello，str二，然后这样你把这个str所赋值给str二，它是什么？
它是把这个值把这个值赋值给str二，好，赋值给这个str二之后，然后这样我改变str。 改变 str str 影不影响 str 二，影不影响？ 是没有任何影响？ 不会有任何影响，因为它是把这个值给它，所以这边你打印的时候 str 是这个 now，但是 str 二是不是还是一个 hello？
但是引用类型就不一样了。 引用类型你在赋值的时候，它赋的是一个什么？ 它赋的是一个这个引用地址，它是把地址给它。 地址给它的话，两者是不是指向同一个地址？
就好比我比如说我这边我有一个 c。
然后把 C 赋给这个 B，那其实就是把什么？
把这个地址，地址赋给他。 地址赋给他的话，那两个是不是指向？ 比如说同一个数据那这里的话就会涉及到，比如说我改一个，改一个，另外也会改。 比如说这边，obj 是个对象，然后接下来这边把这个 obj 复制给 obj 二。
你注意这边的话，其实就是把 obj 的地址复制给这个 obj 二。 好的，接下来改变这个 obj。 ，根据这个引用找到它在堆区的这个地址，那就要给它添加了一个 name 属性。 那这个 obj 二是不是也有这个 name 属性？
这是这个访问方式。 第二个，第二个就是比较方式。 比较方式的话，简单值是采用值的比较，而复杂值采用的是引用的比较。 比如说这边，举个例子，比方这边 y 一个 a 等于个，把上面注释掉比如这边 y 一个 a 等于一个十，然后接下来 y 一个 b 等于个十。
那这个时候，你比如说 log a 等等 b 的时候，它这个时候它会返回什么？ 它会返回这个 true 。 代码我就不执行了，它肯定是返回这个 true。 为什么？
因为两个都是简单值，简单值它进行的是一个值的比较。 但是你这边，你比如说 y 一个 a r 一等于个啊数组，比如一二三然后在这边，y一个 a r r 二也是 一 二 三，那你这边的话，你 log a r r 一等等 a r r 二，那这个时候它返回的是什么？ 这个时候它返回的是 false，它返回的是 false，为什么？ 原因很简单，它进行的是地址的比较，所以你两个数组里面装的元素是不是一样的？
但由于它是地址的比较，它会啊比较两个地址是否一样，那两个地址是不是肯定明显不一样？ 它相当于就是什么？ 相当于就是这边，你这里有一个这个一二三，然后像我这边又开辟了一个空间，有个一二三，然后两个是一样的，就是那个数字是一样，就里面装的内容是一样，但是地址一不一样？ 是不是地址是不一样？
但是它这边比较就是比较的是什么？ 是比较的就是地址，所以它返回的是 false。 OK，好，这是这个比较方式。 这边举了一些例子，下来可以看一下第五个，第五个就是这个动态属性。
对于复杂值来讲，可以添加属性和方法，也可以改变和删除属性和方法，但是简单值不可以。 比如这边举个例子，比如说这边，这边的话，y一个y一个obj等于一个空对象那这个。 obj 它是一个什么？ 是复杂值。
复杂值的话，我这边可以随便给它添属性，看到没有？ ，随便添。
然后加你这边呢 log 一下，log obj 点这个 name，那这边肯定是打印出什么？
打印出这个细节但是简单值就不行。 简单值，比如说我这边，我 var 一个这个 str 等于一个，比如 hello，好，然后加我这边我要给它添加一个属性，点 name 等于一个细节这个时候你再来 log log这个str点name，那这个时候他拿到的是什么？ 这边他拿到的是一个undefined。 这边可以运行一下吗？
下面分析把这个移到右边，cd desktop，然后load index，看到没有？ 是不是这个是细节，这个是undefined？ 为什么？ 因为这边的话，你这个简单值简单值它是不可以添加属性的，这个呢其实涉及到那个包装类型，就是包装对象的知识。
它这边的话会生成一个包装对象，然后接下来你这边给它挂这个属性的时候，其实是挂在包装对象上面的，当然包装对象你如果还没看的话，你可以去看一下那个包装对象那个章节，看了你就明白了。 ，就是这个，第六个，第六个关于这个变量赋值。 ，变量赋值的话，这个刚才是不是说过了？ 你这边的话，简单类型的话，它是赋的是什么？
是不是直接赋的是值？ 但是如果是这个引用类型，它赋的是什么？ 它赋的是一个引用，赋的是一个引用。 引用就是什么？
是不是赋的是一个地址？ 把赋地址赋给他啊这就是关于这个值和引用，就是什么是简单值，什么是复杂值，以及两者之间一些具体的区别。
然后你在回答的时候，你就可以，像这样子来回答
比如首先他问你基本数据类型有哪些，那这个很简单？ 这个很简单然后接下来他问你这个基本数据类型和引用数据类型的区别，那是不是就是把这几点回答出来？ 就是访问方式、比较方式、动态属性，然后变量赋值，把这些把它回答出来。 这边有个总结，你就把这个总结你把它回答出来就差不多了，这个下来可以自己再看一下本篇就到这里，再见。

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

**`frontend-interview-javascript-master/frontend-interview-javascript-master/02. 值和引用/值和引用.js`**

```javascript
// function a(){
//     function b(){
//         function c(){

//         }
//         c();
//     }
//     b();
// }
// a();

// var obj = {
//     name : "xiejie",
//     age : 18,
//     score : 100,
//     newStu : {
//         name : "zhangsan",
//         age : 19
//     }
// }

// var a = 10;
// var b = 10;
// console.log(a === b); // true

// var arr1 = [1,2,3];
// var arr2 = [1,2,3];
// console.log(arr1 === arr2); // false

var obj = {};
obj.name = "xiejie";
console.log(obj.name); // xiejie

var str = "Hello";
str.name = "xiejie";
console.log(str.name); // undefinded
```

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

## 技术图示

![ad.gif](/images/duiyi/24249318b937.jpg.jpg)

*ad.gif*

![img_01@1x.png](/images/duiyi/1fa4a9261d07.jpg.jpg)

*img_01@1x.png*

![img_01@2x.png](/images/duiyi/c2215be632ad.jpg.jpg)

*img_01@2x.png*

## 相关资料

- 值和引用.md
- 更多知识.md
- 值和引用.md
- [-js必会常用知识点.pptx](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_js%E6%94%B6%E5%AE%98%E6%89%80%E9%9C%80%E8%B5%84%E6%96%99_2-javascript%E5%BF%85%E4%BC%9A%E5%B8%B8%E7%94%A8%E7%9F%A5%E8%AF%86%E7%82%B9_-js%E5%BF%85%E4%BC%9A%E5%B8%B8%E7%94%A8%E7%9F%A5%E8%AF%86%E7%82%B9~0fdf5a4e.pptx)
- [-运动1.pptx](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_js%E6%94%B6%E5%AE%98%E6%89%80%E9%9C%80%E8%B5%84%E6%96%99_3-JavaScript%E8%BF%90%E5%8A%A8_-%E8%BF%90%E5%8A%A81~3426ad8c.pptx)

---

⬅️ 上一篇：[let、var、const的区别](/2026/12/05/duiyi/1685-interview-m03-001/) ｜ 下一篇：[包装类型](/2026/12/05/duiyi/1687-interview-m03-003/) ➡️ ｜ 返回模块 ｜ 所属合集
