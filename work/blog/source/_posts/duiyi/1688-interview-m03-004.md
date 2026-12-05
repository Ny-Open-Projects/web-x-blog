---
disableNunjucks: true
title: "数据类型的转换_压缩"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "03 JavaScript"]
---

# 数据类型的转换_压缩
> **合集**：笔面试专题 ｜ **模块**：03 JavaScript ｜ **阅读**：约 43 分钟 ｜ **篇目**：1688 / 2037


# 笔面试题：JS 中如何进行数据类型转换？

JS 是**动态类型语言**——变量没有类型限制，`var i = 1` 之后 `i = "abc"` 完全合法。但不同类型的值做运算时会进行类型转换，比如 `"4" - "3"` 得到 `1`，且 `typeof` 结果是 `number`。

类型转换分两大类：**强制转换（显式转换）**和**自动转换（隐式转换）**。

## 一、强制转换：Number / String / Boolean

三个函数分别把其他类型的值转成数字、字符串、布尔值。

### Number()

将**任意类型**的值转成数值。分两种情况：

**原始类型**：

| 值 | Number 结果 |
| --- | --- |
| 数字 | 原样 |
| `true` / `false` | `1` / `0` |
| 数字字符串 `"123"` | `123` |
| 含非数字字符 `"123abc"`、`"12?"` | **NaN**（非常严格！只要有一个字符不是数字就是 NaN） |
| `""`（空字符串） | `0` |
| `null` | `0` |
| `undefined` | **NaN**（历史原因：最早只有 null，作者后来认为"定义了变量没赋值"不该和 null 混为一谈，才有了 undefined） |

对比 **parseInt**：它会**尽可能多转**——`parseInt("123abc")` 得到 123（开头能转就转），但 `parseInt("abc")`、`parseInt(null)`、`parseInt(undefined)` 都是 NaN。Number 则是"沾一点非数字就 NaN"。两者都会自动过滤字符串**前后的空白字符**（`\t` 水平制表符、`\v` 垂直制表符、`\r` 回车、`\n` 换行）。

**对象**：三步走——

1. 调用对象自身的 **valueOf()**，若返回原始类型的值 → 直接对该值用 Number，结束；
2. 若仍是对象 → 调用 **toString()**，若返回原始类型的值 → 用 Number，结束；
3. 若**仍是对象 → 报错**（TypeError，无法转换为简单数据类型）。

`valueOf` 和 `toString` 挂在 `Object.prototype` 上，任何对象都有；而且**可以自定义**：

```js
const obj = {
  valueOf() { return 2; },
  toString() { return 5; }
};
Number(obj);   // 2 —— 先调 valueOf，拿到了原始值就结束，不会走到 toString
```

**数组**走这条链：`[1,2,3]` → valueOf 仍是数组 → toString 得 `"1,2,3"`（含逗号）→ Number 得 **NaN**；`[5]` 单值数组 toString 得 `"5"` → **5**。

### String()

原始类型很简单：数值→对应字符串、`true`→`"true"`、`undefined`→`"undefined"`、`null`→`"null"`。

对象规则与 Number 基本相同，**唯一区别：先调 toString，再调 valueOf**：

```js
const obj = { a: 1 };
String(obj);          // "[object Object]" —— 第一步 toString 就拿到了字符串
obj.toString = () => "this is a test";
String(obj);          // "this is a test" —— 自定义 toString 覆盖默认行为
```

若 toString 返回对象 → 进入 valueOf 步骤；valueOf 还返回对象 → 报错。

### Boolean()

不用分原始/对象：**只有 5 个值转为 false**——`undefined`、`null`、`0`、`NaN`、`""`（含各种空字符串）。**其余全部为 true**，空对象 `{}`、空数组 `[]` 都是 true。

## 二、自动转换（隐式转换）

程序内部自动发生，**内部调的还是这三个函数**。

**自动转布尔**：预期为布尔值的地方（如 if 条件）内部调 Boolean。快速写法：**两个感叹号** `!!x`（一个 `!` 取反时顺带做了布尔转换，两个就转回来了）。

**自动转字符串**：与字符串拼接（+）时，另一边调 String 转换。注意对象走"先 toString"：

```js
"5" + {}    // "5[object Object]"
```

易错点：`obj.y = "10"` 不小心成了字符串，再 `+ 20` 得到 `"1020"` 而不是 30。

**自动转数值**：加减乘除运算时内部调 Number。逐层分析一个经典题：

```js
"5" * []      // 0
// [] 是对象：valueOf 仍是数组 → toString 得 "" → Number("") = 0 → 5 × 0 = 0

"5" * [2]     // 10
// [2] → toString "2" → Number 2 → 5 × 2 = 10

"5" * [1, 2]  // NaN
// [1,2] → toString "1,2" → Number 得 NaN → NaN × 任何值 = NaN
```

**一元运算符**（+/- 放在操作数**前面**，前面不能有其他内容，否则就成了字符串拼接）也会把操作数转成数值：`+obj` → NaN、`+"2"` → 2、`-false` → 0。

## 答题要点

1. 先分两大类：**强制转换（显式）**与**自动转换（隐式）**；
2. 强制转换三个函数：Number、String、Boolean，各自规则（尤其 Number 对象三步：valueOf → toString → 报错）；
3. 自动转换内部也是调这三个函数，但**对象有顺序**：Number 先 valueOf 后 toString，**String 先 toString 后 valueOf**。

把这一小节的知识点自己再过一遍，这道题就稳了。


## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

好，本篇的话，下面分析 JS 中的这个数据类型的转换。 这边有道题，就是 JS 中如何进行这个数据转换的？ 都知道，在这个 JS 里面，JS 的话它是一个这个动态类型的语言，也就是说的这个变量的话是没有这个类型限制的。 比如说举个例子，这边 var 一个 i 等于个一。
那回头的话，我这边 I 我也可以给它复制成一个什么？ 是复制成一个字符串？ 完全是合法的。 那这边的话，打印一下，然后这边是没有任何问题然后这里的话，它就会涉及到一个问题，就是你不同的这个类型在做运算的时候，它会有一些这个数据类型的这个转换。
比如说这边，你看这个四的话，它是字符串。
然后接下来这个三的话也是字符串，但是他们做了什么？
他们做了这个减法。 那做减法之后，它这边的话仍然会得到这个正确的这个结果。 它这边的话就会把这个字符串做一个转换，转成这个 number 类型。
然后接下来这个三也是会做一个这个类型转换，转成这个 number 类型啊
比如说这边下面分析，比如说这边 log，字符串的是。 减去一个这个三，然后加这边走，看到没有？ 是不是得到了这个一？ 而且你这边你可以那个可以看一下它的这个 type，有 y 一个这个 i 啊 result ，等于一个这个等于一个字符串的四减三然后像这边打印一下 result 以及这个 type of result这边下面分析，看到没有？
这边呢这个 result 得到的是一个什么？ 是不是得到是一个 number？ 说明就是在 JS 中，这是第二个，在 JS 中，在 JS 中存在什么？ 存在数据类型的转换？
刚才那个是第一个，第一个是这个 JS 是动态语言。
然后变量可以是任意类型，OK那接下来继续
那刚才已经说了，就是在JS中它存在什么？ 存在数据类型的转换。 刚才也确确实实看到了它是不是做这个数据类型转换？ 那它这边的话就是关于这个数据类型转换的一些细节问题。
那接下来就需要来看一下，那关于这个数据类型转换。 其实大体上来分的话，可以分为两类，一个叫什么？ 一个叫做强制转换，有些地方的话也被分之这个翻译为什么？ 就是显示，这个显示显显示转换。
然后接下来把这个第二类是这个自动转换，就它自己执行的啊
把这一类，然后有些地方又叫什么？ 叫做隐式转换。 ，其实说的是一个意思，影视转换，看到没有？ 就是从大类上来分的话，可以分为这两大类，显示转换和影视转换，或者强制转换、自动转换那接下来一个来看。
那首先下面分析这个强制转换，或者这个显示转换。 那强制转换的话，主要指的是什么？ 主要指的是指使用这三个函数，number。 string 和这个 boolean ，这三个函数的话，分别就会将，就是分别会将其他类型的值转成什么？
转成这个数字，比如这个 number，number 的话，它就是把其他类型转成这个数字，然后这个 string string 的话，就是把这个其他类型转成这个字符串，然后接下来这个 boolean boolean 的话，就是把其他类型转为布尔值那一个来看，首先的话，第一个是。 number，使用 number 函数可以将任意类型的值转成数值类型。
## 注意，是任意类型，任意类型，哪怕你丢一个数组或者丢一个这个对象，我都会把它转成什么？
转成这个数值类型。 那一个来看，这儿分两种情况来讨论。 一种是什么？ 一种是原始类型的值，那这种的话比较简单，这种比较简单。
另一种就是什么？ 另一种就是参数是对象。 Object,这种的话我也可以把对象转成数值，但是里面有一些具体的步骤。 那这边下面分析。
那首先第一个是原始类型，原始类型的话这边，比如 number，你如果本来就是数值，比如这边举个例子，本来就是数值，那我转出来的话是不是还是数值？ ，那把这儿写一下。 ，这是第二点然后接下来的话这边呢强制转换开始。 强制转换，好，强制转换里面，然后接下来的话，首先第一个，这个是第三点嘛三杠一，这个呢是 number，啊 number 的话，可以将任意注意任意类型的值都转为 number 类型？
然后又分成两种情况
哪两种？
## 首先，第一种是这个呃简单值、简单数据类型啊
那这边来试一下，比如说这边 log，比如这边 number 。 那本身是 number 就不看了。 这边的话，主要看一些就是其他类型的，比如说这边一二三，一二三然后加这边走，看到没有？ 这边是不是一二三？
它这个是黄色，黄色代表是数字。 你如果是字符串的话，它是。 下面分析，比如你这边的话是字符串的话，它是不是这个白色？ 啊然后接下来的话再来一个什么？
再来一个，比如说 log，比如说布尔值 number，然后 true，然后 false，然后这边走，看到没有？ true 的话转成转出来就是多少？ 是不是一？
然后接下来这边是不是就是零啊然后像这边这个字符串，字符串的话，你如果是这种字符串，数字字符串，它转出来是一二三
那如果是这种字符串，比如，那你这种的话是没办法转成数字，没办法转成数字，它得到的就是什么？ 它得到的就是 NAN，看到没有？ 那 NAN 是不是也是属于 number 类型？ 总之我给你转成 number 了？
我 NAN，你这个 NAN ，它也属于这个 number 类型？ 看到没有？ ！ 而且这个 number 它非常的这个严格，怎么个严格法？
你这边的话，哪怕你这边前面是一二三，然后接下来的话这边，我前面是不是数字？ 后面是这个，这个就是这个字符，就是字母。 那它转出来还是什么？ 转出来还是 n a n，它和 parse int 就不一样！
你注意这边，我写一下 number。 和这个 parse int 就不一样。 parse int 是什么样子？ parse int 的话，它是尽可能的会去这个多转。
parse int parse int 是会尽可能的去多转换。 就是我这边的话，比如说我这边把这个改成 parse int。 把这个改成这个 parse int，那这种的话它是可以转换出来的，得到这个一二三。 我这边为了做一些区别，我这边加一个 parse int，啊，这个加到前面。
把这个加到前面啊然后接下来这边清空一下，走，看到没有？ 它会尽可能的，你这边的话是一二三细节。 那既然我前面可以转数字，那接下来会把前面的转成数字。 那除非是哪种？
除非是这种，这种，比如说一开始就是这个啊字母，那这种它没办法转，这种没办法转，是不是得到 n a n？ 但是这个 number 就不一样，number 的话，你只要里面有这个字母，我这边的话是不是就是 n a n？ 包括比如说一些其他的字符，只要不是数字，比如说我这边的话加一个问号。 走，是不是仍然是 NAN？
只要有不是这个数字的这个字符，那就是 NAN 啊然后的基本类型还有些什么？ 是不是还有这个 Undefined？ 这边的话还有这个 Undefined，以及什么？ 是不是这个 None 啊那这边接下来这边来看一下。
undefine的话得到的是什么？ 得到的是 NaN，NaN，而这个 now now 的话得到的是零。 你注意这个区别，now 的话是得到是零，那接下来这个 undefine 得到的是这个 NaN，这个的话是有这个历史原因的。 最早的话就只有这个 now，只有这个 now 。
后来这个 JS 的作者觉得这个 now ，它应该是表示没有。 而不能像就是，比如说我定义了个变量没赋值，你不应该也是闹，所以才出现了这个 undefined 啊然后如果是 pass int 的话，这边下面分析，如果是 pass int， pass int ，这边前面还是给个标识，这边的话 pass int ，这边然后这边 parse int，好，这边下面分析，是不是少一个？ 这边的话是 no， no 是零然后像这边下面分析，好，这边呢两个就是都是什么？ 如果是 parse int 的话，这边两个都是不是 NaN？
你注意，就是 parse int 和这个 number，它在这些细节上面是有一些区别的啊回到这边。 这个是原始类型，也就是说基本类型的这个转换。 好，这里还刚才还少了一个，就是空字符串，空字符串转化出来啊是零。 比如说这边空字符串，就写的第一个，写的第一个，比如这边空字符串，它转化出来是多少？
转化出来是零。 比如说这边走，看到没有？ 是零。 ，这个的话就是这个简单值，好。
然后接下来的话，简单值看完了之后，然后接下来下面分析复杂值啊
然后这边的话还有一些其他的，就是 parse int 和 number 都会自动过滤什么？
过滤这个就是字符串前后的这个空白字符。 比如你看这边 parse int 前面是不是有这个反斜杠 t，代表什么？ 代表那个，这个叫什么来着？ 我一下子忘记名字了。
那个制表符？ 制表符。
然后反斜杠这个 v，这个是垂直制表符，这个是反斜杠 t 是水平制表符，反斜杠 v 是垂直制表符然后加这边反斜杠这个 r 是这个回车，反斜杠 n 是换行，它就都会把这些就给这个过滤掉，包括这个 number 也是会把它过滤掉，这个就不说了这是转这个基本类型接下来的话下面分析，重点的话来看一下这个
如果你要转的值是对象类型，下面分析它是怎么操作的当的参数是对象的时候，它大致有这么几个步骤。
## 首先，第一步，它会调用对象自身的 value 方法啊
如果返回原始类型的值，则直接对该值啊使用这个 number 函数，然后转成这个 number 之后，就不进行这个后续的步骤了如果这个 value of 返回的什么？ 返回的还是对象。 那接下来它会调用什么？ 调用对象的这个自身的 to string 方法。
to string 方法如果返回这个原始类型的值，原什么叫原始类型的值？ 就是上面这些，这些简单类型然后接下来的话返回的是原始类型，就简单类型。 那接下来对该值使用 number 函数，因为知道就是原始类型是不是都可以通过这个。 number类型来转换？
刚才你看这边举了这么多原始类型的这个例子，原始类型是都可以中通过这个 number 来转换的。 所以它这边，首先是调 value of，看能不能得到原始类型，能得到原始类型，OK 搞定。
然后接下来直接用 number 来转就可以了
如果不能，如果得到的还是对象，我用什么？
接下来调用 to string 方法，to string 方法，然后下面看能不能得到啊
如果能得到，OK，那搞定，使用这个 number。 函数来进行转换，不再进行这个后续步骤。 那如果这一步得到的还是对象，那就干嘛？ 那就报错，那就报错那接下来这边具体来看一下把这边注释掉接下来下面分析这个，如果是对象，就第二种对象的情况，对象的情况。
那接下来它这边分为三步，首先第一步。 第一步调用什么？ 调用这个 value of ，调 value of 好，调 value of 好。
然后接下来第二步，第二步，第二步是调什么？
调这个 to string然后现在这边如果还是这个得到的是对象，第三步，然后如果还是对象。 就报错？ 一共这么三步，首先是 value of ，如果能得到这个简单值，调用这个 number？ ，如果是对象，进入什么？
进入第二步。 是不是这样子？
然后第二步是什么？
第二步是调这个 toString 方法，然后能得到简单值。 调用什么？ 调用这个 number，因为简单值它是都可以通过 number 来转的。
然后如果仍然是对象，进入第三步
那第三步其实就是什么？ 是不是就是报错？ 第三步就是直接就报错，就这么。 三种情况，好，那接下来的话，这边下面分析。
首先的话，这个 value of 和这个 to string，这个的话是任何对象都有的，这个要说一下，value of 和这个 to string， to string 方法是任何这个对象或者这个值都有的，因为
这两个方法，这两个方法是挂在哪里的？ 挂在这个 object 点这个 portal type ，就是这个 object 的原型对象上面的？ 所以都有，都有。 这个 value of 就是得到一个这个值 value ，就得到它的值。
然后 to string，to string 的话就是得到它的这个字符串啊
这边可以举个例子。 比如这边，var 一个 obj 等于一个 name，然后比如说然后接下来的话，这边 log 一下，log 这个 obj 点这个 value of value of ，以及这个 toString然后接下来这边来执行一下。 ，你看，如果是 value，就返回它的值，就返回它值本身，是仍然是一个对象如果是 tostring，tostring 是不是就转成这种形式了？ 看到没有那接下来的话，这边来分析一下，来分析一下。
如果我针对，如果我针对这个就这个对象，我调用这个 number，把这个 obj 传进去，那它的一个步骤是什么样子的？ 来分析一下，首先第一步调用什么？ 是不是调用这个 value of？
然后得到什么？
得到，得到谁？ 是不是得到它？ 得到它，然后发现仍然是一个什么？ 是不是仍然是一个对象？
然后接下来的话进入什么？
进入第二步，第二步调用什么？ 是不是调用 to string ？ 调用 to string，调用 to string 就得到什么？ 是不是得到这个？
这个是不是一个字符串？ 你看颜色都不一样，是不是白色？ 这个就是字符串。 OK，那得到这个简单值没有？
是不是得到了？ 得到了之后，好，那接下来就干嘛？
接下来的话，我这边就相当于是不是就是直接 number number，然后接下来对这个字符串进行转换？
相当于就是对这个字符串进行转换。 那对这个字符串进行转换，那最终就得到什么？ 我这边右边写不到了，我就说就写到下面。 最终得到什么？
是NAN？ 得到NAN来验证一下是不是。 这边就简单运行一下就可以了。 看到没有？
是不是NAN？ 你这边的话，你可以把这个视频，你可以把它暂停一下，你把它暂停一下，暂停一下之后，然后这样你把这个。 好好理解，就是自己想一想，理解一下，理解一下这个步骤，然后接下来回到这边，这边的话他举了些例子，这些你就都明白了？ 为什么这个是NAN？
然后接下这个，这个为什么是NAN？
然后接下这个，这个数组如果是这个单个数值的，如果你是包含的是单个数值的，它转出来的话是这个，就是这个五，其他的话都是这个NAN。 ，那这边的话，就可以干嘛？ 是不是可以把它的这个值打印出来看一下？ 比如说这边，把这注释了，注释了然后像这边，一个这个 ARR 等于一个先来看，不是单参的？
比如一二三那就像这边 log log 这个 ARR，首先是什么？ 是 value of？ 先调这个，然后像再这个 to string。 to string，好，然后接下来这边下面分析然后你这边的话，首先 value of 得到了是不是仍然是个对象？
仍然是个对象，是不是要进入第二步？ 第二步，然后得到的是这个字符串，这个字符串里面有什么？ 是不是有这个逗号？ 逗号是不属于这个数字？
所以它最终转出来是什么？ 最终转出来是 NaN ，这边 log log 这个 number。
然后 a r r，所以它最终转出来是 n a n
那为什么单参又可以？ ，那这边下面分析，单参其实你猜都猜到了，它没有什么，是没有后面的东西，是不是没有逗号？ 它没有逗号。 这边还是写出来给观察一下。
然后这边五，我这边就不做转换了，我这边就直接把这个 value of 和 to string 我打印出来给观察一下
这边是二。 ，好，走，你看单仓的话，它是不是后面没有那个逗号？ 没有逗号，所以它转出来是什么？ 转出来就是，是这个数字的五，就这么简单啊然后这里的话，这里的话还需要干嘛？
还需要这里我看一下，这边其实还写了一些例子，就是这里就是关于这个 value of 和这个 to string，其实是什么？ 其实是可以自己定义的，看到没有？ 其实你可以自己定义的。 比如说，你看这边，把这个例子写一下，好，把这儿注释了，就是关于这个 value of 和 two string，其实是可以自己定义的。
比如说这边举个例子，我要转 number，我要转一个什么？ 我要转一个对象。 那对象里面有一个这个方法叫做这个 value of，看到没有？ 那家这边 function ，那家这边就直接 return 什么？
return 这个二然后接下来的话，我这边我打印一下，打印一下这边的话就是一样的。
## 首先的话，你这边的话
它会调什么？ 这边你是一个对象？ 对象的话，我会先开始干？ 是不是调这个 value of 方法？
value of 方法，由于你这边重新定义了这个 value of 方法，返回什么？ 返回这个二，所以最终它转出来就是什么？ 就是二。 走，看到没有？
是不是就是二？ 那接下来比如说这边再来复制一份儿，比如说我这边定义的是什么？ 定义的是这个 two string， two stringto是最，然后这样我这边的话，我返回一个五。 那它首先的话调什么？
调 value of value of 的话，它是不是会得到就是这个对象？ 就会得到这个对象。 比如说这样子吧，我把这个对象存一下，obj 等于个这个对象，等于个这个对象然后这样这边的话，我 log log obj 点这个 value of ，你这边你看一下。 看到没有？
他首先是不是得到这个对象？ 得到这个对象之后，然后接下来他发现还是个对象，然后他调什么？ 调这个 two string。 但是 two string 你干嘛了？
你是不是自己定义了？ 是不是返回这个五？ 所以它最终得到的值就是什么？ 最终得到值就是五。
看到没有？ 最终得到值就是五。
然后你也可以就是两个一起定义，比如这边，两个一起定义其实就是看它究竟是先调用 value of 还是这个
to string，比如我这边定义 to string 返回五，那接下来再把这个 value of 拿过来，那家还有个 value of 方法，value of，value of 返回什么？ 返回二。 那这个最终值得到多少？ 你想一想，这个最终值得到多少？
是不是得到是二？ 为什么？ 因为 value of 这边是不是就已经得到值了？ 已经得到值了，所以最最这个最终的话得到的是二，看到没有？
这个是关于这个 number 这个转换这个知识点，一定要注意然后接下来的话，下一个下一个的是这个 string，那 string 的话也是，它是强转的话，这边也是分两类，一个是就是基本数据类型，一个是对象。 那首先来看基本数据类型，基本数据类型的话就很简单，我这边就不写了。 这边的话就是，你如果是数值，就转成数值的字符串儿，字符串儿不变。 那接下来这边 true ，这个布尔值 true 就转成这种字符串儿的 true，false 就转成字符串儿的 false，undefined 就转成这个字符串儿的 undefined然后像这个 now 空就转成字符串儿的这个空，看到没有？
这个就不多说了主要来看一下什么？ 主要来看一下这个对象的这个转换回到这边。 OK，这是第几个强制转换三杠一？ 那三杠二，三杠二string方法转换对象那这边，下面分析，string方法背后的转换规则和number基本相同，只不过什么？
换了这个value of和to string的这个。 这个执行顺序，也就是说，它是先调用这个 to string，先调用 to string，看能不能拿到这个基本就是原始类型的值。 如果能拿到，然后接下来直接调这个 string 这个函数来进行转换，因为这儿前面已经说了，任何这个原始类型的值是不是都可以转成字符串？ 那如果不是，不是的话，然后再调用什么？
再调用这个 value of，再调用 value of，好，那你如果这个 value of 这边的话。 ，返回这个原始类型的值，那直接调这个 string 函数。 如果还不是，那就报错那接下来这边可以来试验一下。 这边来写一下步骤。
## 首先，第一步它是反着的，先调什么？
先调这个 to string，先调 to string 方法然后接下来如果能够拿到这个原始类型值，原始类型值然后下这边就直接调什么？ 是不是调这个 string，调 string 方法如果不是，如果不是的话，就调什么？ 调这个 value of，value of 方法，看是否能拿到原始类型的值？ 如果是，那就干？
是不是调这个 string 方法那接下来如果还不是，那就干嘛？ 就报错。 不错，好，那接下来这边下面分析一个例子吧。 比如说这边 y 一个这个 obj 等于一个什么？
等于一个这边 a 对应的是一个一。 OK，好，那接下来这边，把它对应的两个都打印出来。 obj 点这个什么 two string？ to string, 好，让 obj 点这个 value of, value of, 好，那接下来这边下面分析打印出来的字你看这边的话，它这边的话，这个调 to string 的时候，这里就已经是什么？
已经是不是拿到这个字符串了？
然后 value of 拿到的是这个值，说最终你这边 log 这边 string，然后这个 obj 的话，它第一步是不是就是调这个 to string？
说最终它取什么？ 是不是取这个字？ 所以它最终拿到的一定是这个字！ 下面分析，走，是不是？
看到没有？ 就是这个字啊当然的话，你这个的话也是就是可以自己定义的，也是可以自己定义的！ 比如说这边，举个例子，比如这边的话有一个 y，一个这个 object 等于个，比如 a，然后是一个一。
然后，这样我给它定义一个什么？
我给它定义一个 to string 方法。 to string 方法，to string 方法。
然后，这样我该返回一个呃，this is a test
看到没有？ 我返回的是一个什么？ 所以返回一个这个字符串。 所以接下来你这边的话，你 log log，然后这样你用这个 string，你去把这个 obj 转成字符串，那最终拿到的是什么？
拿到的是这个，因为它先调 to string 吗？ 先调 toString，你的这个 toString 是不是把它默认的 toString 是不是覆盖了？ 所以它这边一定打印出来的是 this is a test。 看到没有？
那你如果你这边还返回一个对象，还返回一个对象，包括你这边，再来定义这个 value of，value of 它这边好像本来就是返回一个对象那这边下面分析，是报错，是报错，为什么？ 因为它这边你这个 toString。 你返回了一个对象，然后它就干？ 它就进入第二步。
第二步是不是调用这个 value of？ value of 刚才看到了 value of 啦，是不是就是打印出来的是这个对象，整个这个对象？ 所以它这边就干嘛了？ 就报错，就报错。
其实包括刚才那边，就刚才上面那个也是，刚才上面那个 number 也是。 比如说这边复制一份，这边，这边一直返回什么？ 一直返回对象。 比如这个，它是先调 value value of，然后返回对象，然后像这个也返回对象。
那既然你这边来看一下，它一定是报错。 走，看到没有？ 是报错？ 它这边就是 type error ，类型错误，无法进行这个转换，把它转成这个简单数据类型啊这是关于这个 stringstring ，两种情况。
一个是转这个简单的这个数据类型，一个是转这个对象，它分那么几步？ 把这个步骤自己再看一看然后下一个下一个是这个布尔，布尔相对来讲的话就比较简单了，它就不用分了，不用分两种情况。 刚才这个 number 和 string 是不是要分两种情况？ 要分你是简单数据类型还是这个复杂数据类型？
布尔就不用，布尔的话就这些。 这五个它会转成 false，其他的全部转成 true，就这么简单！ 你哪怕你是对象，对象我就给你转成 true； 哪怕你是空对象，看到没有？ 这个我就不写了。
这边你看，这边这个布尔我传个空对象，是不是也是 true ？ 那加这边布尔，那加这边传一个空数组，是不是也是 true ？ 除了什么？ 除了这几个，就是 undefined 空，然后零，然后 NaN 空字符串。
但空字符串就包含那个那几种。 ，就这边儿，那还是写一个吧。 这边三杠三，这个 boolean boolean ，就空字符串就包含这几种 boolean 就包含这几种这种字符串，然后这种字符串，还有是不是还有？ ，还有这种字符串，就都是什么？
不都是 false ？ 看到没有？ 就都是 false 。 ，这是关于这个布尔没什么好说的这个就是强制转换，就说完了。
强制转换说完了，然后接下来来说这个自动转换。 ，有些时候在做运算的时候，不同的数据类型之间进行运算，它就会有一个这个自动转换的这个过程。 这边写一下，刚才是强制转换，上面。 上面介绍的是强制转换，也就是开发人员手动进行转换接下来的接下来要介绍的是自动转换，也就是说程序内部自动发生的。
就比如说刚才那个，刚才那个，字符串的四减去个字符串的三，我是不是没有对这两边的这个操作数进行手动的啊 number number 我没有吧？ 它程序内部自动会进行一个转换，虽然它自动进行转换，其实也是调的那个 number 那个函数。 那这边下面分析嘛这个首先这边第一种情况，不同类型的数据互相转换，比如这个是 number 类型，这个是字符串类型。 最终它会变成一个是不是字符串类型？
第二种是就是非布尔类型数据，就这边我传的是个字符串，最终它会转成什么？ 会转成这个 true，然后第三种情况是就是使用这个一元运算符，比如这种加加一个对象，它最终会转成一个这个 NaN，减一个对象也是，好，然后这边的话，下面分析这边自动转换也分三种情况。 ，自动转成布尔值，自动转成字符串，自动转成数值那一个来看。 那什么时候它会自动转成布尔值？
那就是在 JS 预期为布尔值的地方。 什么叫做预期为布尔值的地方？ 那很简单，比如说 if 语句，if 语句里面它是不是就希望你 if 就这边，就你这边 if，它是不是就是希望你这边是不是？ 给我提供一个布尔值？
那我如果我不给你提供个布尔值，我给你提供一个，比如说 A B C，那我这边是不是一个字符串儿？ 那接下来的话，它就会把这个字符串儿，它在内部自动的给你转换成布尔类型。 那它怎么转换的？ ，它怎么转换的？
它其实也是调用的，你看这边，它内部也是调用的这个布尔函数，就这个 bool 函数，看到没有？ 那既然它也是调用了 bool 函数，那就是。 这几个值是不是就是会转成 false？ 那这个这些值以外的，是不是就转成这个 true？
比如说这边的话，a b c，这边 log，比如说 hello，那你这个的话，它调这个 boolean，它就等价于什么吗？ 这里，这里等价于，就等价于这个，就等价于这个代码。 那最终它得到就是什么？ 得到就是 true，然后打印出什么？
是不 hello？ 但你如果是这个空字符串，它就是不就是 false？ ，这个是这个，转布尔，这个自动转成布尔，这个没什么好说的然后它有个快速写法，注意就是任何值，我比如说我要把它转成布尔值，有个快速写法就是什么？ 直接加两个感叹号，两个感叹号就是一个感叹号是不是取反？
那接下来这个。 比如我本来是真，然后你取一个这个感叹号，它会做一个什么？ 它会做一个这个转换，就是布尔转换，就是自动的，自动的做一个这个布尔类型的这个转换。 但是，它是取反，反着的，所以你再加一个感叹号，是不是又取回来了？
比如这边举个例子，比如这边快速转换为布尔值，比如说这边 log。 比如说这边的话，就写个什么？ 比如说 A B C，那它就快速给我转成什么？ 是不是 True ？
你一个的话，你这边取反，取反的话，它转成的是什么？ 是不是 False ？ 所以这边要写两个，写两个，它这边就快速的转成了 True，啊然后下一个，下一个的话是转这个字符串，自动转字符串，那这个也很简单，就你直接就是其他数据类型，你和这个字符串。 一拼接，它就会自动转成这个字符串。
随便你什么，比如说你这边字符串五和这个一，这个是数字类型？ 这个是布尔类型，这个是对象。 那接下来这个是这个，这个也是对象，那这个是函数？ undefine。
然后接下来这个空，好，然后接下来这边比较有意思的就是五加一个对象得到的是这个啊
这边来写一下，就这边log。 五，不，字符串的五，加上一个这个空对象，它得到的是什么？ 得到的是这个，得到的是这个来来思考一下，为什么得到的是这个首先这边是不是在做这个字符串的加法？ 这里在做字符串的加法，那就变成了什么？
说变成了，我敲个什么，就变成了是不是字符串的拼接？ 那左边是字符串，OK？ 那右边不是字符串，那么就需要调用什么？ 是不是调用这个方法？
str方法转为字符串，转为。 字符串，那就回到哪里的知识了？ 是不是回到这边强这个强制转换？ 是回到这边的知识？
你看这边，我如果传一个对象过去，交给这个 string 这个方法，得到的是什么？ 是不是得到的是这个？ 是不是得到的是这个？ 所以最终的话，你这边为什么五加上一个这个对象，拼接出来是这个五？
obj obj。 原因就在这里，它这边相当于是对这个对象调用了什么？ 调用了 string 这个函数，就是啊执行了这个 string 这个函数。 这个的话，就是刚才这边是不是显示转换？
你如果参数是一个对象的话，它这边是先干嘛？ 先调这个 to string，调调这个 to string 对象就转成这个样子了，转成这个样子了，然后接下来它已经是这个字符串形式了，那接接下来调这个 string 方法就会返回它的字符串形式。 ，好，然后转为字符串，所以，所以这个就转为了什么？ 是不转为了它？
转为了它？
然后最后两个字符串是拼接起来？
拼接起来。 ，这是关于这个自动转成字符串儿，主要是注意一下这个，其他的话就没什么好说的。 ，然后这种自动转换很容易出错，确实是，比如你这边 O B 接点 Y 十 Y 十，你不小心写成字符串了，那你加一个二十，你本来期望是得到一百二，但是它得到的是什么？ 是幺零零二零？
很容易出错最后一个就是什么？
## 最后一个就是转这个数值
就是主要是在做这个，加减运算的时候，加减乘除这些运算的时候，它就会把其他类型转成一个这个 number 类型。 系统内部仍然是自动调用什么？ 调用这个 number 函数，看到没有？ number 函数。
所以为什么先讲这个强制转换，然后再讲这个自动转换？ 就是因为你自动转换其实内部也是调的强制转换的，是不是这些方法？ 那这边来看。 这边，五五的话是不是就是强行调 number？
调这个 number 方法转成数字的五，这个转成数字的二。
然后接下来这边运算，比如这个 true true 的话，然后接下来调用这个数字，不不呸，调用这个 number number 这个函数是不是转成这个一？
这个就没什么好说的这个下面分析这个，这个是怎么回事儿？ 这个是怎么回事儿？ 这个的话，你这边首先是不是五？
然后这样空数组，这边是个数组，数组的话调用这个空数组，空数组很明显，你可以看出这边它转化成了什么？
转化成了零。 把这个看一下来到这边，把这个打印一下字符串的五，然后乘以一个这个空数组。 这边呢可以运行一下，保存，然后运行可以看到这边呢得出的是多少？ 是不是得出的是零？
那它这个的话，为什么是零？ 那首先让这边来分析。
## 首先，你这边的话是做乘法，这边首先这里是进行乘法操作？
那作为这个你做这个乘法操作的话，所以两边就都要转换为什么？ 做 number 类型。 那接下来左边和右边，啊就一个来看。 那首先的话是左边，左边的话它是一个什么？
是不是一个字符串的五？ 字符串的五，然后接下来它这边呢调用这个 number 函数，然后接下来这边这个五，那它最终转出来就是多少？ 最终转出来是不是就是应该是五？ 那接下来右边，右边，右边，右边的话，很明显的看到，就是这边的话，这个数组，就这个数组，最终，最终转换为了多少？
是转化成了零？ 它怎么转化成零的呢下面分析这边这个 number ，回到刚才那，就是这个转 number 那里。 这边 number 的话，你如果是原始值，原始值的话，那我这边呢就给你转成对应的 number 类型，是不是都可以转？ 你如果不是原始值，那比如说现在是数组，数组的话它是属于什么？
是不是它是属于对象？ 对象的话，它第一步调什么？ 第一步是不是调 view of？ 看它是否能够得到原始值！
如果能够得到原始值，然后接下来的话再调这个 number 函数那这边下面分析，下面分析这个空数组它的 view of 是什么？ cons，console 点 log ，这边的话它的点 view of，OK。 ，保存，走。 你可以看到这边的话，它的这个 view of 还是什么？
是不是还是一个数组？ 它拿到的还是一个数组，就是空数组的这个 view of 拿到的仍然是这个空数组，然后仍然是一个什么？ 是一个对象？ 仍然是一个对象，然后接下来就要干？
接下来就要进行第二步
第二步是干？ 是不是调用哪个方法？ 你看这里调用是不是 to string ？ ，所以接下来的话叫调用 to string to string 方法。
OK，好，然后接下来这边下面分析，我这个开了智能提示，它这个会谈这个智能提示哈这边 log 它然后点 to string。 OK，好，然后接下来这边保存，保存了，然后接下来这边下面分析，走，你看它得到的是一个什么？ 你这边呢它虽然没打印出来，虽然没打印出来，但是你这边你可以看到它得到的是一个什么？ 就得到的是一个空。
空字符串儿它得到的是一个空字符串儿那得到的空字符串儿的话，那现在的话，这个空字符串儿是不是原始值了？ 空字符串儿是不是就是原始值了？ 空字符串是原始值。
然后接下来的话，空字符串儿，空字符串是原始值，因此
可以干嘛？ 可以使用这个 number 转为数字。 那你回头的话，你看一下这边空字符串转数字，在这里空字符串转数字是不是转成零？ ？
空字符串转成这个数字，它最终得到的就是什么？ 最终得到的就是零。 你这边的话，你可以看一下，这边把它打印出来看一下。 ，log，好，然后这样这边保存一下，走，你看这边是不是得到零？
所以说最终的话，这个空数组最终转出来就是零，这边得到的是零，因此，因此，因此最终这个空数组转换出来就为什么？ 就为零，看到没有？ 就为零啊，那这里的话，有的说，就这边的话，空数组转出来是零。 那如果是我数组里面有元素？
有元素它转出来应该是多少？ 那有元素的话，那要取决于你这个数组里面有几个元素。 你这边你来看一下，比如说这边的话，console 点。 log，好，把上面的注释掉了，把上面这些注释掉。
OK，好，这边 console 点 log，好，比如说这边仍然是字符串的五，乘一个什么？ 乘一个这个数组，数组里面的话，这边是二，它有一个元素是二这个得到的值是多少？ ，其实刚才那个智能提示已经提示出来了，多少？ 是不是十？
这里是十来这边还是来分析一下，这边是怎么回事？ ，首先左边是这个字符串。 左边是字符串的话，左边是转成五，这个没有问题。 主要分析什么？
主要分析这个右边，主要分析右边。 那右边的话，首先的话，这个针对这个二，它调用什么？ 是不是调用 value of？ 调用这个 value of。
那这边下面分析 log，然后二 value of，这个智能提示它不见得是对的这边保存走。 你看，它得到的是什么？ 是不是得到的仍然是这个数组？ 得到的仍然是这个数组。
那得到这个仍然是这个数组之后，然后接下来那没办法了，你得到的还是一个数组，也就还是一个对象，还是一个对象的话，那这边就干嘛？ 这边的话是不是就是调 to string那接下来这边 log。
然后二 to string，好保存，走
你看，当调这个 to string 的时候，就得到什么？ 是不是得到字符串的二？ 你看这个颜色都不一样。 如果是数字的话，它是这个黄色的。
这边的话是白色，白色说明什么？ 说明是这个字符串。 所以这边呢就得到什么？ 是不是得到字符串的二？
那字符串的二调这个 number ，然后最后这个 number？
然后接下来这里面这里面的话是一个字符串的二，那就变成了多少？
是不是就变成了二？ OK，好，那你如果数组里面有多个元素？ 下面分析，如果数组里面有多个元素，比如说 console 点 log，好，仍然是字符串的五乘一个，好，我这边一、二，你看，一、二，那这个的话得出来应该是多少保存一下，你看这边的话得出来结果就不一样了，它得到得出来就是多少？ 得出来的就是 NaN，它给你转成 number 类型了，转了的。
因为 NAN 也属于什么？ 也属于 number ，它是转了的。 那为什么转出来是 NAN ？ 这不还是那样子分析？
你这边，把那两个 log 你把它打印出来看一下就可以了。 你先打一个，先打一个，先打什么？ 是不是先打这个 view of？ 先看这个 view of 它转出来是什么这边保存一下，走，转出来什么？
是不是仍然是数组？ 这边一二，仍然是数组，那没办法了，继续调什么？ 是不是调这个调这个 to string ？ 一二，然后点 to string然后接下来这边来看 to string，to string，你看这边。
它就转成什么了？ 是不是转成这种字符串了？ 转成这种字符串了。 好转成这种字符串之后，然后接下来这种字符串，你用那个 number 去转的话，它转出来的话就是什么？
是转出来就是 NAN ？ 你这边你来看一下，这边 number，然后字符串一二？ 那这种的话，它转出来就是什么？ 是不转出来最终它得到什么？
是不是它得到 NAN？ 那 NAN 和任意值做计算，是不是得到都是 NAN？ 看到没有？ 说这个的话，你一步都是可以去分析的，都是可以去分析的，？
OK，这个是，关于这边，关于这边多说，关于这边，多说了一下注意 now 的话转成数字为零，undefined 的话转成数字是 NaN，这个好像在上面有吧？ 我看一下，undefined 是 NaN，now 的话是零，这是不是写了的？ 在原始值这个地方写了的啊然后一元运算符也会把运算值，就是一个操作数，一般也称之为操作数，会把一个操作数转成什么？ 转成数值。
那么这边下面分析，你这边比如说加一个这个字符串，注意，前面没有东西，前面没有东西。 你如果前面还有东西的话，它就是什么了？ 它是不是就是字符串拼接了？ 我这边，我就是写一个什么？
就是写个加字符串，前面写个加号或者写个减号。 ，那它自动的话就会把它转成什么？ 转成数值，包括这个加一个 two ，减一个 force，看到没有？ 这边呢就转成一了，这边减一个 force，这边就转成零了。
这边下面分析，比如看第一个，好，把这个注释掉，好 log，好，然后就像这边走，你看这边是不是得到 n a n？ ？ 但你前面不能有东西。 你如果前面有东西的话，它就是什么？
所以它就是字符串拼接了，是不是就是一 a b c？ OK，好，然后其他就没什么了。 整个数据类型的转换就讲完了啊下面分析这个真题解答。 Java Script 中如何进行数据类型转换？
那你听了本篇之后，然后这样你回头再看这道题，是不是就很简单了？ 就很简单了！ 分为什么？ 分为隐式转换和显性转换。
显性其实又称之为强制转换？ 隐式转换又称之为自动转换。 OK，然后现在隐式转换这边是怎么转的？
然后显式转换这边是怎么转的？
这么几个函数，你把这几个反正把它答出来就OK了，？ ，所以本篇的话，这个数据类型转换，其主要重点就是什么？ 就是你首先要弄清楚。 在 JS 里面，它的这个类型转换首先分成两种，一个是强制转换，一个是这个自动转换，把这两个分清楚。
然后接下来的话就是什么？
强制转换这边是不是这三个函数？ Number、 String、 Boolean？
然后自动转换的时候，它其实也是去调用了什么？
是不是也是调用的是这些函数？ 只不过它有一些什么？ 是不是有一些顺序？ 比如说我自动转这个字符串。
自动转字符串，如果是，哦不，是这里是这里，这边 string string 我这边在转的时候，它有一些这个顺序，比如说我转原始值的时候，原始值还好？ 我如果是转对象的时候，转对象的时候，它就先调什么？ 是不是先调 to string，再调什么？ 是不是再调 view of？
我如果我是这个转这个 number 转 number 的话，这边的话遇到对象先调 view of，再调什么？ 是不是再调 to string？ 它是不是会有一个这样子的顺序？ ，把这个搞懂，这个搞懂之后，然后那个自动转换的话，它其实也是调的，是不是这些函数？
内部也是做的这些操作。 OK，下来的话，把这个数据类型这一小节，再把它看一看，本篇就先到这里，再见。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

**`frontend-interview-javascript-master/frontend-interview-javascript-master/05. 运算符/运算符.js`**

```javascript
// 加法运算符

// console.log(1 + 2); // 3

// 非数值（非字符串）会被转换为数值
// console.log(true + true); // 2

// 如果有一个操作数是字符串，那么就是进行字符串的拼接
// console.log('3' + 4 + 5); // '345'

// 如果是对象，会先将对象转为数值类型（Number）
// 对象转 Number 会先调用 valueOf，如果得到的还是对象
// 那么就会调用 toString，如果 toString 都还是对象，那就报错
// console.log([] + 1); // '1'

// var obj = {
//     name : "xiejie",
//     valueOf(){
//         return 2;
//     },
//     toString(){
//         return 3;
//     }
// }

// console.log(obj + 1); // '[object Object]1'

// console.log([].valueOf());
// console.log([].toString());

// console.log({}.valueOf());
// console.log({}.toString());

// var d = new Date();
// d.toString = function(){
//     return 2;
// }
// d.valueOf = function(){
//     return 3;
// }
// console.log(d + 1);

// 四则运算中的 -、*、/ 都是转成数值进行运算即可
// 如果无法转为数值，那么最终得到的就是 NaN
// console.log('5' - '2');
// console.log('5' - true);
// console.log({} - '2');

// 余数
// console.log(5 % 2);

// 在做取余运算时，小数对大数取余，直接得到这个小数
// console.log(3 % 100);
// console.log(1 % -2);

// 自增自减
// 需要注意的就是运算符在前和在后的区别
// 在前：先做自增或者自减，然后再参与运算
// 在后：先做运算，然后再自增或者自减

// var i = 1;
// ++i;
// var j = i + 5;
// console.log(i);
// console.log(j);

// 数值运算符
// console.log(+5);
// console.log(-5);

// console.log(-true);
// console.log(-[]);
// console.log(-{});
// 之所以 [] 转出来是 0，是因为空数组在转为字符串的时候得到的是空字符串
// 空字符串转为数字就是 0

// 而 {} 转字符串得到的是 [object Object]

// console.log(Number([1]));

// 指数运算符

// console.log(Math.pow(2, 3));
// console.log(2 ** 3);

// 比较运算符

// console.log(5 > 3);

// NaN 在做比较的时候一定得到的是 false
// NaN 在做计算的时候得到的是 NaN
// console.log(5 > NaN);
// console.log(5 < NaN);
// console.log(5 + NaN);
// console.log(5 - NaN);
// console.log(5 * NaN);
// console.log(5 / NaN);
// console.log(NaN === NaN);

// 会先将 '3' 转为数值
// 当遇到不是数值的操作数，会先将其转为数值
// console.log(5 > '3');
// console.log(5 > true);
// console.log(5 > []);
// console.log(5 > {});

// 如果两边都是字符串，那么这个比较规则就又变化了
// 比较的是字符的编码大小

// 如果是一个字符串，那么就取出字符串的每一个字符来进行比较
// console.log('a' > 'A');
// console.log('cat' > 'coyfriend');
// console.log('cat' > 'cata');
// console.log('大' > '小');

// 严格相等
// console.log(5 === '5');

// 相等运算符
// console.log(5 == '5');


// console.log(3 === 0b11);

// 对象在比较的时候，比较的就不是值了
// 而是比较的地址
// console.log([] > []);

// var arr = [];
// var arr2 = arr;
// console.log(arr === arr2);

// 严格不想等

// console.log(5 !== '5');

// 相等运算符
// console.log('123' > 1);

// console.log(5 != '5');

// console.log(Boolean(undefined));
// console.log(Boolean(null));
// console.log(Boolean(''));
// console.log(Boolean(0));
// console.log(Boolean([]));

// 快速将一个值转为布尔值
// console.log(!!54);
// console.log(!!undefined);

// && 运算符
// 有一个为假就都为假，全部为真最终才会得到真
// 注意短路现象

// console.log(1 && 2 && 0 && 4 && 5);

// || 运算符
// 有一个是真值，就为真，如果全部都为假最终就是假
// console.log(0 || '' || null || null || undefined)

// 位运算符
// console.log(~5);

// console.log(12 & 10);
// console.log(12 | 10);
// console.log(12 ^ 10);

// console.log(10 >> 3);
// 等价于乘以 2 的 3 次方

var a = {
    i: 1,
    toString() {
        return a.i++;
    }
}
// Number ----> valueOf ----> toString
if (a == 1 && a == 2 && a == 3) {
    console.log('1');
}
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

## 技术图示

![ad.gif](/images/duiyi/24249318b937.jpg.jpg)

*ad.gif*

![img_01@1x.png](/images/duiyi/1fa4a9261d07.jpg.jpg)

*img_01@1x.png*

![img_01@2x.png](/images/duiyi/c2215be632ad.jpg.jpg)

*img_01@2x.png*

## 相关资料

- 数据类型的转换.md
- 更多知识.md
- 数据类型的转换.md
- [-js必会常用知识点.pptx](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_js%E6%94%B6%E5%AE%98%E6%89%80%E9%9C%80%E8%B5%84%E6%96%99_2-javascript%E5%BF%85%E4%BC%9A%E5%B8%B8%E7%94%A8%E7%9F%A5%E8%AF%86%E7%82%B9_-js%E5%BF%85%E4%BC%9A%E5%B8%B8%E7%94%A8%E7%9F%A5%E8%AF%86%E7%82%B9~0fdf5a4e.pptx)
- [-运动1.pptx](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_js%E6%94%B6%E5%AE%98%E6%89%80%E9%9C%80%E8%B5%84%E6%96%99_3-JavaScript%E8%BF%90%E5%8A%A8_-%E8%BF%90%E5%8A%A81~3426ad8c.pptx)

---

⬅️ 上一篇：[包装类型](/2026/12/05/duiyi/1687-interview-m03-003/) ｜ 下一篇：[运算符](/2026/12/05/duiyi/1689-interview-m03-005/) ➡️ ｜ 返回模块 ｜ 所属合集
