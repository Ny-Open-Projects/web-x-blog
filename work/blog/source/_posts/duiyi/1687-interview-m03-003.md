---
disableNunjucks: true
title: "包装类型"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "03 JavaScript"]
---

# 包装类型
> **合集**：笔面试专题 ｜ **模块**：03 JavaScript ｜ **阅读**：约 18 分钟 ｜ **篇目**：1687 / 2037

**导语**：JS 面试题——**包装类型**：string/number/boolean 调方法时后台自动 new 包装对象（用完即销毁）→ 挂属性无效、挂原型有效。

## 本篇路线

- 包装对象类
- 基本类型也能调方法
- 自动包装三步骤
- 挂属性为什么无效
- 正解：挂原型

## 正文

### 一、包装对象类

数据两大类：**基本类型 6 种** vs **引用类型（object 及 array/date/正则的 typeof 都是 object）**。引用类型有属性方法；undefined/null 确实啥都没有（can't read property of undefined）；但 **boolean/number/string 有对应的包装对象类**：

```javascript
const str = "hello";
const str2 = new String("hello");   // 包装对象（实例）
const i = new Number(2);            // 数字包装对象
const isPass = new Boolean(false);  // 布尔包装对象
i.toFixed(2);                       // 对象当然能调方法
```

### 二、基本类型也能调方法

**普通基本类型也能调方法/访问属性**：

```javascript
str.charAt(0);        // ✅
1..toFixed(2);        // ✅ 数字要打两个点（一个点会被当小数点）或 (1).toFixed(2)
str.length;           // ✅
```

为什么？——**使用属性/方法时，JS 内部自动生成一个临时包装对象**（相当于 `new String("hello")` / `new Number(1)`），调用发生在包装对象上。

### 三、自动包装三步骤

`str.charAt(0)` 后台执行：

1. **自动创建** String 实例（`new String("hello")` → _str 包装对象）；
2. **在包装对象上调用**指定方法，拿结果赋给 s2；
3. **销毁这个包装对象**。

读取值时也一样（内部 valueOf 取值）。

### 四、挂属性为什么无效

```javascript
let i = 1;
i.test = "hello";
console.log(i.test);   // undefined！
```

真相：赋值那行**包装对象上确实挂上了 test**——但语句一结束**包装对象即销毁**，属性随对象灰飞烟灭；下次读 i.test 又 new 一个**全新的**包装对象，自然没有 test。**直接 new Number(1) 声明的包装对象则可以挂属性**（它是真对象）。

### 五、正解：挂原型

给基本类型加方法——挂到**构造函数的 prototype** 上：

```javascript
Number.prototype.test = "hello";
const i = 1;
console.log(i.test);   // "hello"——包装对象的原型链上能访问到
```

访问时依旧生成临时包装对象，沿原型链找到 test。答题：**包装对象 = 基本类型以对象方式使用时自动生成的临时对象（用完即毁）**，用自己的话总结最好。

## 本篇要点

- **String/Number/Boolean 三个包装类**可 new 出对象
- 基本类型调方法 = **自动创建包装对象 → 调用 → 销毁**三步
- `1..toFixed(2)` 双点或 `(1).toFixed(2)` 绕开小数点歧义
- **临时包装对象挂属性 = undefined**（销毁了）；new 出来的包装对象可以
- **挂 Number.prototype** 才能给基本类型加方法

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

，本篇的话，下面分析这个 JS 里面的这个包装类型，包装对象。 那首先的话，还是从一套从一道这个真这个真实的这个面试题入手。 这个面试题问的也很直白，就直接问你是否了解 JavaScript 中的包装类型。 那么来看一下什么是包装类型的。
都知道，在这个 JS 里面，的数据。 可以分为两大类，哪两大类？ 一个是基本数据类型，基本数据类型； 一个是引用类型。 那么根据这个 ES 的这个标准的话，基本数据类型包含什么？
包含这个 undefined、null，然后 boolean、number、symbol 和这个 string。
然后引用类型，引用类型其实就一个，是不 object，只不过从这个引引这个引用类型又延伸出这个 array、date
再加上这个正则这些，你去打印它们的这个类型的时候，它们返回的其实都是 object然后基本数据类型和引用类型，它们有一个最大的区别，就是的这个引用类型，它是因为它是这个对象，所以它是可以调用属性和方法的？ 它有一些就是自己内置的方法，然后呢也可以调用方法。 那么这里的话就是有一个问题。 那么的这个基本数据类型，它就不能调方法吗？
其实严格来讲的话，其实也不是这个样子的。 你对于部分基本数据类型来讲，它是不能调方法的。 比如说这个 undefined，now，这两个是不是最明显？ 这个它确实是没有属性和方法，你调不了？
经常你遇到的错误，什么 can't read property of undefined，说明这个 undefined 的话，它是没有这个属性和方法的。 但是对于部分基本数据类型来讲，部分是指什么？ 是指的是这个，就是 boolean、number 和这个 string，它们其实对应的什么？ 对应的就是相应的这个包装对象内，就是这个大写的 boolean、number 和这个 string，看到没有？
你可以通过这种包装，就是这三个构造函数。 来创建这个对应的这个 boolean number 和 string 类型的这个对象。 我举个例子，举个例子，比如说这边的话，挖一个这个挖一个什么？ 挖一个这个 true ，挖一个就是写个 str 吧，等于一个比如 hello。
你看，平时创建一个字符串是不是都是这样子创建的？ 那你这边它还给你提供了一种方式。 str二等于一个 new string，然后你这边呢传一个传一个这个字符串进去。 你看这个是不是就典型的这个面向对象里面的？
new 一个这个 string 是不是创建这个实例？ 这个 string 的话，一看就是一个类，或者说它是一个构造函数。
然后既然我 new 一下它，new 一下它，是不是创建一个它的这个实例对象出来？
看到没有？ 不仅是这个哟。 ，包括比如说我这边 y 一个 i 等于一个一，平时这边创建一个这个存储整数的这个变量，是不是很简单？ 那你这边的话也可以通过什么？
也可以通过这种方式，比如说等于一个 new number， new number，然后加这边的话二，看到没有？ ，包括那个就是包括这个布尔值也是，比如这边 true。 那你这边的话可以这个样子，is pass 等于一个 new boolean ，这边传一个这个 false 进去，也就是说，这个 string，然后接下来 number 和这个 boolean ，它们都有对应的什么？ 都有对应的这个包装对象类。
你通过这个包装对象类的话，你就可以创建出对应的这个对象出来。 也就是说，这边 str 二它是个对象，你注意。 这个接是个对象，这个 is pass 是一个对象。 那接下来是对象，我就可以干嘛？
我是不是就可以调方法？ 比如说以这个 number 为例，比如说我这边我写一个三点一四一五九二六写个长一点的然后接下来这边的话，我就可以调方法，调什么？ 接点 to fixed，看到没有？
然后我保留两位啊
然后这边，来执行一下
走，看到没有？ 所以很明显，你看这里，我是不是在调方法？ 在调用方法这就是首先第一个，什么是这个包装对象？ 每一就是你的这个 string、string、number 和 boolean，它们都有自己对应的包装对象类。
你可以通过这个包装对象类来实例化出对应类型的这个包装对象出来。 有了这个包装对象，你就可以干嘛？ 你是不是就可以？ 调方法了，看到没有？
这是第一点然后接下来继续往后面看。 ，有三个是 ES 提供了对应的特殊引用类型，包装类型就是 Boolean、Number、String，这个刚才是不是已经说了啊然后基本包装类型和其他引用类型一样，拥有这个内置的方法，可以对数据进行额外操作。 这个刚才是不是也看了？ ？
你看，比如说这边，这边就是这边这个接。 接的话，你看这边是不是就直接调方法了？ 但是这边要思考一个问题，什么问题？ 就是我这边的话，我的这个 i，i 的话，我是不是普通数据类型 number？
那么它的话，它就真的不能够调方法了吗？ 它就不能够调方法了吗？ 包括这个，这个是不是普通的数据类型 boolean？ 这个是不是普通的数据类型 string？
它就不能调方法了吗？ ，比如说这边 log 一下。 console 点 log str，来调一下它的这个方法，比如说就调我那儿里面的那个例子 char int，有零，你看我这个 str 明明是一个什么？ 是不是一个普通数据类型？
这个啊 string，但是下面分析这边调这个方法能不能成功？ 能不能成功？ 是不是可以成功？ 包括这个，包括这个 i ，这边来看一下 console 点 log 一点。
有 two fixed，这边没有，好像是要两个，fixed，好，比如说这边的话，二，是不是出来了？ 成功没有？ 是不是成功了？ ，有可能会觉得这边为什么要打两个点？
打两个点是这样子的，你如果打一个点的话，他可能会以为你这个是小数点？ ，因为这个小数点是不是也有一个点？ 那既然你打两个点的话，他就会知道你这边是要调方法。 ，所以这边呢它是OK的。
你打一个点，它就会报错，看到没有？ 它就会报错。 这边的话要打两个点，或者什么？ 或者还有一种方式就是，把这个括起来，括起来你就可以打一个点了。
因为括起来的话，这个点就肯定不是小数点，而是什么？ 是不是调用方法的那个点？ OK，好，那现在的话就很明显的看到什么？ ，我这边写一下，就是通过上面，通过。
通过上面第什么？ 第十一行、十二行、十三行代码，惊讶的发现，发现什么是普通数据类型也可以普通数据类型也可以调用方法，或者访问这个属性。 你这边，比如说你打印这个。 ，str点认识那肯定也是可以把它的认识打印出来的，也可以这个访问属性。
我这边就是就写可以使用属性方法，？ 也可以使用属性方法。 那为什么？ ，这边要思考为什么？
就你这边的话，你比如说针对str二，针对这个接，针对这个，这边is pass应该是二，针对这个is pass二。 你使用这个属性和方法，这个我是不是好理解？ 这个我很好理解，为什么？ 因为你这边是 new 的 string、 new 的 number、 new 的 boolean，它是一个对象。
但是你这个 str、你的这个 i、你的这个 is parse，它是不是普通数据类型？ 普通数据类型它竟然也可以使用属性和方法，为什么？ 原因很简单，因为，因为当使用属性和 方法的时候，JS内部会自动进行一个转换。 进行什么转换？
会自动生成一个包装对象。 看到没有？ 就这么简单。 因为它内部的话，它生成了一个对应的包装对象。
比如说你这边str？
然后接下来内部的话，我给你new了一个str
你这边是 i？ i 是等于一，那这样我给你 new 了一个 number ，这边相当于就是什么？ 相当于我就是给你 new 了一个 number，然后加这边的话是一，看到没有？ 当我在调用这个方法的时候，调用方法或者使用属性的时候，它其实内部有一个这么一个这个操作，包括这边也是，我这边写一下，当使用属性方法时，内部。
内部调用什么？ 这个 new number，然后生成一个临时的包装对象，看到没有？ 它其实是这个样子的。
然后加这边也是一样，这边也是一样，这边就是调用什么？
string，然后加这边呢是传了一个？ hello，看到没有？ ，下面我这个就不写了。 ，它其实有这么一个。
步骤，看到没有这边回到的这个资料，回到的资料上面的 string 是一个基本类型，把这个代码看一下。 这边的话，str 等于一个这个 hello，是不是基本类型？
然后加这边是不是在调用方法？
看到没有？ 这个其实就是刚才代码里面所说的，它也是可以调用方法的。 为什么？ 原因很简单，就是在执行第二行代码的时候，它后台其实做了这三个步骤。
哪三个步骤？ 一个来看。
## 首先，自动创建 String 类型的一个实例
注意，它和基本类型的值不同，它是一个包装对象的值，就是相当于 new 了个 String ，就相当于 new String然后接下来调用这个包装对象上面的指定的这个方法，然后接下来注意，它还会销毁这个包装对象，看到没有？ ，然后这样解释下来的话，其实就是这个样子的。
首先，你这边是不是 String hello然后注意你这边第二行代码，第二行代码你这边是不是在调用这个 char ant 了？
然后接下来它后台其实就会执行这三个步骤，那相当于什么？
## 首先它 new 一个 string，看到没有？
new 一个 string，然后加值为什么？ 值为 hello，然后加这个下划线 str，下划线 str 是不是它是一个包装对象？ 它是个包装对象，那么它自然而然就可以干嘛？ 是不是调用属性和方法然后像我这边调用什么？
调用这个 char ant，这 char 这儿写错了，这边少一个 r。 ，这边我调用这个 char ant，是不是调用这个方法？ 调用这个方法然后这样拿到结果，拿到结果然后给谁？ 是不是给这个 s 二？
给了之后，注意还有最后一步，这个下划线 s t 二就是生成的对应的包装对象，它会干？ 是会被销毁掉，看到没有？ 它会被销毁掉！ 对应的其实就是这三个步骤。
明白没有？ ，好，下面这边，这边继续来看吧。 基本类项的值虽然没有方法可以调用，但是后台临时创建的包装对象上有内置方法可以让调用方法，是不是就刚才所说的？ 它会创建一个啊包装对象，因此可以进行更多的操作这个不说了。
然后什么时候后台会自动创建这个包装对象？
这个的话是后台它自动完成的。 自动完成的！ 当你使用就是属性或者调用方法的时候，它就会创建啊然后还有一个，还有一个是什么？ 就是这边下面分析这个代码，挖了一个这个 test，这个是一个字符串然后接下来的话，这边再打印它的这个值，打印它的值，然后接下来这边的话，它是在获取它的值，获取它的值的时候，它这边也会创建一个包装对象类型，看到没有？
有时候你这边的话，其实你在读取它的这个值的时候，它也是创建一个包装对象，然后接下来从这个包装对象上面，然后接下来调用这个方法，比如说 value of，然后把这个值给你啊然后还有一个，这个其实是我重点要说的，就是的这个普通数据类型。 你看，普通数据类型和引用数据类型有个最大的区别就是什么？ 你这边的话没有办法。 给它添加属性和方法，什么意思？
比如说这边，举个例子，上面呢我就注释掉吧。 比如这边就把它注释掉。 比如这边，一个 taste 等于一个对象。 那对象的话，我这边是不是上面随便添加东西？
比如 name 等于一个细节我再给它添加一个这个方法，taste 点，比如 say hello。 等于一个 function log，好，然后接着这边，比如说 hello，那我这边的话，引用数据类型，我是不是随便给它填属性和方法？ 比如这边的 log 一下， log 一下 test 点 name，然后接着这边调用一下 test 点 say hello这边，来运行一下，是不 OK 了？ 但是你普通数据类型类这个普通数据类型就不行。
比如说这边，画一个这个 i 等于一个一，看到没有？
然后接下来这边，我给这个 i 添加一个这个 test 等于一个 hello 啊
然后接下来的话，这边 log 一下，log 一下 i 点 test，你会发现这边得到的是什么？
得到的是 undefined，得到是 undefined，为什么？ ，为什么它会得到是 undefined ？ ，就是因为的这个 I 的话，它是一个普通数据类型，普通数据类型你是没办法给它添加属性和方法的。 那究其它这个背后其实是发生了什么？
下面分析，它背后的话其实是这个样子的，是这样子的。 比如说这边，这个 STR 等于一个这个 Hello？ ，这个是一个普通类型的字符串。 那既然我这边给它添加一个 Number 等于个这个十，那它背后其实发生了什么事情？
背后，当你这边你要给这个 STR 添加东西的时候，它后台的话，它这边首先会生成一个包装对象，看到没有？ 它会生成对应的这个包装对象，然后你的这个属性或者你的方法其实是挂在哪儿上面的？ 其实是挂在哪儿上面的？ 其实是挂在这个包装对象上面的，看到没有？
其实是挂在这个包装对象上面的。 所以说，然后最后你因为最后一步，最后一步这个包装对象是不是又会被销毁掉？ 明白没有？ ，所以说你最终的话，你访问了它就是一个 undefined ，也就是说，回到的这边代码，也就是说，当执行二十九行代码的时候，好，这边写一下，当当执行二十九行代码的时候，实际上后台。
执行了以下的操作，以下的操作什么操作？ 它首先是个挂了一个下划线i等于一个这个new number，然后加这边是一？
然后接下来的话，你的这个下划线i下划线i，然后既然你是不是给它挂了一个这个test等于个hello
然后接下来的话，它最后一步，它的这个对应的包装的这个对象，它是会被销毁的，说最终它这个等于一个这个空，所以你最后在访问这个 i 的时候，这个 test 它肯定就是一个 undefined，看到没有？
肯定就是一个 undefined 。 那当然，这个时候有的就会又又会要问了，那我如果直接就是一个包装对象，那行不行？ ，那肯定可以。 你如果直接是一个包装对象，那肯定是没有问题的。
比如这边可以来测试一下，比如我这边 y 一个 i 等于的这个 new number，比如一，那它现在的话是不是就是你直接声明，其实它就是一个对象那你现在的话是没有问题的。 比如这边的话，hello，然后接下来的话这边 log i 点 test，走，是不是可以了？ ，你这样子是可以的，为什么？ 因为它就是个包装对象，它和你这个不一样，你这个是。
是一个基本数据类型。 基本数据类型，你往上面挂属性的时候，它背后其实是挂在它的包装对象上面的，明白没有？ ，这边写一下。 如果直接声明的时候就是包装对象类型，那么是可以添加属性方法的，因为。
是一个对象？ 你包装对象，最终它也是一个对象？ 明白没有？ ，好，那接下来最后一个知识点，最后一个知识点是什么？
## 最后一个知识点就是，那如何给这个基本类型添加方法和属性？
比如说我现在的话，我有一个，比如刚才这个一？ 啊一，然后现在我要给它添加一个这个 taste，那接下来这边如何给它添加呢那很简单，那就是把你的属性或者方法。 添加到哪里？ 添加到原型上面。
通过这个构造函数点这个 prototype，是不是可以访问到它的这个原型？ 那这边，可以添加到它的这个原型上面。 比如说这边的话，就可以首先 number 是的构造函数，然后加这边 prototype 点什么点 test 等于一个 hello，看到没有？ 那这个时候你就可以了。
比如这边 log。 那接着这边 i. Test ，它这边的话，当你这个访问的时候，它仍然这边会生成一个什么？ 是不是会生成一个这个包装对象？ 生成个包装对象，然后加这边访问这个 test。
由于你的 test 的属性是挂在这个圆形上面的，它是可以访问得到的。 是不是打印出来？ i ，这边你要声明一下。 ，一个 i 等于个一然后接着这边重新来，是不是 OK 了？
看到没有？ OK的，只要你把它挂在它的圆形上面，挂在圆形上面就OK了这是关于的这个包装对象类型然后接下下面，下面是这个这道题的参考答案。 是否了解Java Script中的包装类型那其实就是上面所讲的？ 你把上面所讲的你自己最好用你自己的话把它总结一下。
虽然我这边的话有这个参考。 有这个参考，包装对象就是以基本类型以就是基本类型以对象的方式去使用，它会生成一个对应的包装类型，相当于new一个对象。 这边的话有一些这个参考的话，但是你最好就是什么？ 把上面讲的东西你自己理解了，理解了之后，然后将你用你自己的话你把它概括出来，这样子是最好的，这样子你的记忆也是最深的？
，好，本篇就先到这里，拜拜。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-javascript-master/frontend-interview-javascript-master/03. 包装类型/包装类型.js`**

```javascript
// var str = "Hello"; // 当使用属性方法时，内部调用 new String("Hello") 生成一个临时的包装对象
// var str2 = new String("World");


// var i = 1; // 当使用属性方法时，内部调用 new Number(1) 生成一个临时的包装对象
// var j = new Number(3.1415926);

// var isPass = true;
// var isPass2 = new Boolean(false);

// console.log(j.toFixed(2));
// console.log(str.charAt(0));
// console.log((1).toFixed(2));

// 通过上面第 11、12、13 行代码，我们惊讶的发现普通数据类型也可以使用属性方法
// 因为当我们使用属性和方法的时候，JS 内部会自动进行一个转换
// 会自动生成一个包装对象


// var test = {};
// test.name = "xiejie";
// test.sayHello = function(){
//     console.log("Hello");
// }
// console.log(test.name);
// test.sayHello();

// var i = 1;
// i.test = "Hello";
// console.log(i.test);

// 当执行 29 行代码的时候，实际上后台执行了以下的操作：
// var _i = new Number(1);
// _i.test = "Hello";
// _i.test = null;

// 如果直接声明的时候就是包装对象类型
// 那么是可以添加属性方法的，因为是一个对象
// var i = new Number(1);
// i.test = "Hello";
// console.log(i.test);

var i = 1;
Number.prototype.test = "Hello";
console.log(i.test);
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

**`frontend-interview-javascript-master/frontend-interview-javascript-master/04. 数据类型的转换/数据类型的转换.js`**

```javascript
// 1. js 是动态语言，变量可以是任意类型
// var i = 1;
// i = "xiejie";
// console.log(i);

// 2. 在 js 中存在数据类型的转换
// var result = '4' - '3';
// console.log(result, typeof result);


// 3. 强制转换

// 3-1 Number() 可以将任意类型的值都转为 number 类型
// （1）简单值
// console.log(Number('')); // 0
// console.log(Number('123')); // 123
// console.log(Number('xiejie')); // NaN
// console.log(Number('123?')); // NaN
// // Number() 和 parseInt 就不一样
// // parseInt 是会尽可能的去多转换
// console.log('parseInt:::',parseInt('123xiejie')); // NaN
// console.log('parseInt:::',parseInt('xiejie123')); // NaN
// console.log(Number(true)); // 1
// console.log(Number(false)); // 0

// console.log(Number(undefined)); // NaN
// console.log(Number(null)); // 0
// console.log("parseInt::",parseInt(undefined)); // NaN
// console.log("parseInt::",parseInt(null)); // NaN

// (2) 对象的情况
// 第一步 valueOf 能得到简单值，调用 Number()，如果是对象，进入第二步
// 第二步 toString 能得到简单值，调用 Number()，如果仍然是对象，进入第三步
// 第三步 如果还是对象，就报错

// valueOf 和 toString 方法是任何对象或者值都有的，因为这两个方法是挂在 Object.prototype 上面的
// var obj= {
//     name : 'xiejie'
// };
// console.log(obj.valueOf());
// console.log(obj.toString());

// console.log(Number(obj));

// 1. valueOf ----> { name: 'xiejie' }
// 2. toString ----> [object Object] ----> Number('[object Object]')
// 3. 最终得到 NaN

// var arr = [1,2,3];
// console.log(arr.valueOf());
// console.log(arr.toString());
// console.log(Number(arr));

// var arr2 = [5];
// console.log(arr2.valueOf());
// console.log(arr2.toString());

// 关于 valueOf 和 toString 其实是可以自己定义的
// console.log(Number({
//     valueOf:function(){
//         return 2;
//     }
// }));

// var obj = {
//     toString:function(){
//         return 5;
//     }
// }
// console.log(obj.valueOf());

// console.log(Number({
//     toString:function(){
//         return 5;
//     }
// }));

// console.log(Number({
//     valueOf: function () {
//         return 2;
//     },
//     toString: function () {
//         return 5;
//     }
// }));

// console.log(Number({
//     valueOf: function () {
//         return {};
//     },
//     toString: function () {
//         return {};
//     }
// }));

// 3-2 String() 转换对象

// 1. toString() ---> 原始类型值 ---> String()
// 2. valueOf() ---> 原始类型的值 ----> String()
// 3. 报错

// var obj = {a : 1};
// console.log(obj.toString());
// console.log(obj.valueOf());
// console.log(String(obj)); // [object Object]

// var obj = {
//     a : 1,
//     toString(){
//         return {}
//     },
// }
// console.log(String(obj));

// 3-3 Boolean

// console.log(Boolean(''));
// console.log(Boolean(""));
// console.log(Boolean(``));

// 上面介绍的是强制转换，也就是我们开发人员手动进行转换
// 接下来要介绍的是自动转换，程序内部自动发生

// console.log('4' - '3');
// 这里等价于 Boolean('abc')
// if('abc'){
//     console.log('Hello');
// }

// 快速转换为布尔值
// console.log(!!'abc'); // true


// console.log('5' + {}); // 5[object Object]
// 这里在做字符串的加法，那就变成了字符串的拼接
// 左边是字符串 OK
// 右边不是字符串，那么就需要调用 String() 转为字符串，所以 {} 就转为了 [object Object]
// 最后两个字符串拼接起来

// console.log('5' * []); // 0

// 首先这里是进行乘法操作，所以两边就都要转换为 number 类型

// 左边：Number('5') ----> 5
// 右边：[] 最终转换为了 0
// console.log([].valueOf()) // []
// [] 的 valueOf 拿到的仍然是 []，仍然是一个对象，接下来就要进行第二步
// 调用 toString 方法
// console.log([].toString()); // [] 得到的是一个空字符串
// 空字符串是原始值，因此可以使用 Number 转为数字
// console.log(Number('')); // 0
// 因此最终 [] 转换出来就为 0

// console.log('5' * [2]) // 10
// 右边：[2].valueOf()
// console.log([2].valueOf()); // [2]
// console.log([2].toString()); // 字符串的 2
// 最后 Number("2") 就变成了 2

// console.log("5" * [1,2]) // NaN
// console.log([1,2].valueOf()); // [ 1, 2 ] 仍然是数组
// console.log([1,2].toString()); // "1,2"
// console.log(Number("1,2")) // NaN

console.log(+'abc');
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

- 包装类型.md
- 更多知识.md
- 包装类型.md
- [-js必会常用知识点.pptx](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_js%E6%94%B6%E5%AE%98%E6%89%80%E9%9C%80%E8%B5%84%E6%96%99_2-javascript%E5%BF%85%E4%BC%9A%E5%B8%B8%E7%94%A8%E7%9F%A5%E8%AF%86%E7%82%B9_-js%E5%BF%85%E4%BC%9A%E5%B8%B8%E7%94%A8%E7%9F%A5%E8%AF%86%E7%82%B9~0fdf5a4e.pptx)
- [-运动1.pptx](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_js%E6%94%B6%E5%AE%98%E6%89%80%E9%9C%80%E8%B5%84%E6%96%99_3-JavaScript%E8%BF%90%E5%8A%A8_-%E8%BF%90%E5%8A%A81~3426ad8c.pptx)

---

⬅️ 上一篇：[值和引用](/2026/12/05/duiyi/1686-interview-m03-002/) ｜ 下一篇：[数据类型的转换_压缩](/2026/12/05/duiyi/1688-interview-m03-004/) ➡️ ｜ 返回模块 ｜ 所属合集
