---
disableNunjucks: true
title: "深浅拷贝"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "03 JavaScript"]
---

# 深浅拷贝
> **合集**：笔面试专题 ｜ **模块**：03 JavaScript ｜ **阅读**：约 30 分钟 ｜ **篇目**：1702 / 2037

**导语**：高频面试题——「深拷贝和浅拷贝的区别是什么？如何实现？」。先立概念：**浅拷贝=基本类型拷值、引用类型拷地址（新旧对象共享同一块内存）；深拷贝=堆中重新分配内存，完全隔离**。浅拷贝**五种方式**、深拷贝**三种方式**（含 JSON 方式的致命缺陷与手写递归全流程）。

## 本篇路线

- **概念**：**浅拷贝**——基本类型拷值，引用类型拷**地址（指针/内存地址）**→ 新旧对象**共享同一块内存**，改一个另一个跟着变；**深拷贝**——**堆中重新分配内存**，完全隔离，互不影响
- **浅拷贝五法（面试尽量多答）**：
  1. **直接赋值** `stu2 = stu`——变量存的是地址，赋值即地址赋值；改 stu2.name 张三 → stu 也是张三（栈区变量 → 堆区对象，两个变量指同一堆）
  2. **Object.assign(目标, 源1, 源2…)**：把所有可枚举属性从源分配到目标，**同名键后面的覆盖前面的**；`stu2 = Object.assign({}, stu)`——**仍是浅拷贝**（name 拷了值，stuInfo 引用类型拷了地址：改 stu2.stuInfo.number=2 两边都变）
  3. **ES6 扩展运算符** `{...stu}`——**同样是浅拷贝**（加引用类型成员验证即穿帮）
  4. **数组 slice() / concat()**：slice 不传参=从头截到尾、concat 不传参=拼接空数组——都能快速复制数组；**数组里有对象时同样只拷地址**（改 arr2[3].name 所有副本都变）
  5. **jQuery $.extend**：**深浅两用**——**三参数版第一个参数是布尔：true=深拷贝、false/不传=浅拷贝**；第二参数目标对象、第三参数被拷贝对象（浅拷贝时省略第一个参数）
- **深拷贝三法**：
  1. **JSON.parse(JSON.stringify(stu))**——好用但**致命缺陷：函数会丢！**（JSON 是纯数据格式，不允许函数——对象里有 sayHello 方法，拷完就没了）
  2. **jQuery `$.extend(true, {}, stu)`**——方法不丢 + 引用隔离
  3. **原生 JS 手写递归 deepClone**（前提：递归这关过了）：

```js
function deepClone(target) {
  let result;
  if (typeof target === 'object') {
    if (Array.isArray(target)) {
      result = [];
      for (const i in target) {
        result.push(deepClone(target[i]));   // ← 递归！数组里套对象直接 push 还是浅拷贝
      }
    } else if (target === null) {            // null 的 typeof 也是 object
      result = null;
    } else if (target.constructor === RegExp) {
      result = target;
    } else if (target.constructor === Date) {
      result = target;
    } else {
      result = {};                           // 普通对象
      for (const i in target) {
        result[i] = deepClone(target[i]);    // ← 递归
      }
    }
  } else {
    result = target;                         // number/boolean/string 等直接赋值
  }
  return result;
}
```

- **手写步骤总结**：**先判是否对象 → 数组单独判（Array.isArray）→ null 单独判（typeof null 也是 'object'）→ 正则/Date 直接赋值 → else 遍历对象属性逐个递归 deepClone**
- **验证**：deepClone 后改 stu2.stuInfo.number=1000 → stu 不变；数组 arr2[3].name=张三 → arr 不变；**这个函数可以直接放进自己的工具库**
- **面试答法**：先答概念区别，再列浅拷贝五法、深拷贝三法

## 正文

### 一、概念

**浅拷贝**：只拷贝基本类型的值；遇到引用类型，拷贝的是**引用地址（指针）**——**新旧对象共享同一块内存**，改新对象的属性旧对象也变。

**深拷贝**：**在堆中为副本重新分配内存**，把原对象的所有属性（含嵌套）全部新建拷贝——**两个对象完全隔离**，互不影响。

### 二、浅拷贝的五种方式

**① 直接赋值**——变量背后存的是地址：

```js
const stu = { name: '细节' };
const stu2 = stu;             // 地址赋值
stu2.name = '张三';
console.log(stu.name);        // 张三 —— 一起变了
```

**② Object.assign**——把所有可枚举属性从多个源对象分配到目标对象，**同名键后者覆盖前者**：

```js
const stu2 = Object.assign({}, stu);        // 拷贝了一份
stu2.stuInfo.number = 2;                    // 但引用类型拷的是地址
// stu.stuInfo.number 也变成 2 —— 浅拷贝！
```

**③ ES6 扩展运算符**——`{...stu}` 展开可迭代成员；**加个 stuInfo 引用类型成员再改，同样两边一起变——也是浅拷贝**。

**④ 数组的 slice() 与 concat()**——slice 不传参从头截到尾、concat 不传参等于拼了个空数组，都能快速复制数组；**数组里存对象时同样只拷地址**（改 arr2[3].name，所有副本的第三项都变）。

**⑤ jQuery $.extend**——**深浅两用的存在**：

```js
$.extend(true, {}, stu)   // 三参数：true=深拷贝
$.extend({}, stu)         // 不传 true = 浅拷贝
```

面试时**能多答一点就多答一点**。

### 三、深拷贝的三种方式

**① JSON.parse(JSON.stringify(stu))**——序列化再反序列化，引用完全隔离。**但缺陷致命：函数会丢**——JSON 是纯数据格式不允许函数，对象里的 sayHello 方法拷完就消失了。

**② jQuery $.extend(true, {}, stu)**——方法保留、引用隔离，一步到位。

**③ 原生 JS 手写递归**（完整代码见上方要点）。**核心就两层判断**：

- **数组用 Array.isArray 单独判**（数组的 typeof 也是 object），逐项 `push(deepClone(item))`——**必须递归，直接 push 套在里面的对象还是浅拷贝**
- **null 单独判**（`typeof null === 'object'`），正则和 Date（constructor 判断）直接赋值
- 普通对象遍历属性逐个 `deepClone` 递归；基本类型直接赋值

验证：`deepClone` 之后改副本的 stuInfo.number=1000、改 arr2[3].name=张三——**原对象纹丝不动**。这个函数可以直接收进自己的工具库。

**面试总结**：概念区别一句话 + 浅拷贝五种 + 深拷贝三种（记得提 JSON 方式丢函数的缺陷）——这道题就闭环了。

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

，本篇的话，下面分析这个深浅拷贝。 这里的话有一道题：深拷贝和浅拷贝它们的区别是什么？
然后如何实现？
也就是说，深拷贝有哪些方式？ 浅拷贝有哪些方式那首先的话，在介绍就是深拷贝和浅拷贝各自有哪些方式之前，先把这个深浅拷贝的这个概念。 把它明确一下，好，什么叫做浅拷贝？ 浅拷贝顾名思义就是它拷贝的是什么？
拷贝的是值，就是这边看一下，只是拷贝了基本类型的这个数据，就比如说如果你是基本数据，这个基本类型的数据，我拷贝数据，那你如果是引用类型，引用类型我拷贝的是什么？ 我拷贝的就是你的地址，就这个引用地址，其实专业一点叫做什么？ 叫做指针，就我拷贝它的。 内存地址，也就是说，你无论是新对象还是旧对象，它们其实是什么？
其实是共享同一块儿内存的。 那既然共享同一块内存，那我比如说我修改新对象的某一个属性，那旧的对象是不是也会跟着修改？ ？ 因为他们指向同一个地址，这就是所谓的浅拷贝。
那什么叫做深拷贝？ 深拷贝就是指的是，你看。 在堆中会重新分配内存，看到没有？ ，我会重新分配内存，也就是说新对象和旧对象他们是完全什么？
完全隔离开的，完全隔离开的！ 也就是说不会共享同一个这个地址。 那既然不会共享同一个地址的话，那你修改新对象，它对这个旧的对象是没有任何的影响。 看到没有？
这里，这边看一下，把原对象所有属性都进行新建拷贝，以保证深拷贝的对象的引用。 ，引用图不包含任何原有对象或对象图上的任何对象，也就是说两个是完全隔离开的，？ ，这就是关于这个深拷贝和浅拷贝的这个概念完了之后，接下来就来看一下关于这个浅拷贝有哪些方法。 那首先第一个，第一个的话是最常见的，就是什么？
就是直接复制，直接复制。 比如说这边，来举个例子。 比如这边 y 一个 s t u 等于一个这边的话 name，好，那接下来这边 y 一个 s t u 二等于一个 s t u，那这里的话它就是把什么？ 把这个 s t u 这个对象，因为这个变量背后其实存储的是一个地址，它就把这个地址赋值给这个 s t u 二，那这两个对象哈其实指向的是同一个内存空间。
然后接下来你这边你修改这个 s t u 二点
name 等于个这个张三，那接下来的话，两个就都改了。 这个需要我画个图，好，还是画个图吧。 可能有的搞不清楚这个，就是的内存地址的话，比如说这边它分为栈和堆？ 有这个栈区，这个的话是栈。
稍微等一下，我这样子写字稍微有点慢，这个叫做栈那这样还有个什么？ 是不是还有一个堆？ 还有一个对应好，比如说这边 ST U，比如说这边 ST U？ 它这里存储的是什么？
存储的是这边的一个地址。 比如说这边有个这个 name，这个 name ，这个画图简直 name 对应的是什么？ 对应的，对应的是不是那个细节？ 我就简写了。
x j 对应了这个，那它是不是会有一个这个内存地址？
然后它的话就指向这个地址，看到没有？
然后你这边赋值的话，相当于就是什么？
这边赋值把 s t u s t u 它有一个地址，然后这样把这个地址赋给了这个 s t u 二，把这个地址赋给了 s t u 二，所以说 s t u 二干嘛？ 也指向这个地址？ 所以说你这边的话，你比如说。 你打印，比如这边 log log 这个 s t u 点 name，你会发现这个 s t u 也就变成张三了。
改明明改的是什么？ 是 s t u 二？ ，这边刷新一下，说他也变成张三了？ ，把这个，这是首先第一种方式，前拷贝的第一种方式，直接复制然后接下来的话，这边下面分析第二种。
第二种的话是通过这个 object 这个 object 点 assign 方法。 这个方法的话就是什么？
## 首先来看一下这个方法是干什么的
该方法用于将所有可枚举属性的值从一个或多个源对象分配到目标对象。 这个什么意思？ 也就是说，你看我这边，我这边 object 点 assign 这边的话就是这个是我的目标对象，stu。
然后接下来的话，它这边的话
这后面是不是也是对象？ 这个是第二个对象，这个是第三个对象。 那既然这些对象它们的这个属性值就会被分配到它上面？ 比如说这边，来举个例子嘛我把这个注释了。
这里是第一个，这个是浅拷贝，浅拷贝。 ，浅拷贝的第一个，浅拷贝的第一个就是直接复制然后接着这边第二个，第二个的话是使用 object 点 assign 方法先来看一下这个方法的这个基本使用，方法的基本使用怎么用？ 这边的话，我这边 object。 点 assign，点 assign，好接收。
首先第一个参数是你的目标对象，比如我这个目标对象上面就一个属性，性别然后接下来这边我再接收一些其他的对象，比如说我这边的话 age，十八然后接下来这边的话有 gender，然后 male，看到没有？
那回头，它就会把后面这些对象它的属性值合并到你的。 目标对象上面，比如这边接收一下，var一个这个obj等于好，然后接下来这边log一下obj，好，这边来看一下，刷新，看到没有？ 是不是合并进去了？ 合并进去了。
那如果比如说遇到同名的这个键值对，下面分析，比如我这边的话，我已经有一个edge了，edge的话，然后比如说是一个二十，那它是做一个什么样的处理？ ，这边刷新。 你会发现，它是后面对象的值会把前面的给覆盖掉？ 比如说这边的话，这个 age 这边，这边的话其实也已经有一个 gender 的，gender 的话，比如说是一个比如 female，female ，但是你后面的话，你合并的这个对象是不是有这个 male？
它就会把它给覆盖掉，所以这边是不是还是 male？ OK，好，这是它的基本使用这个方法的话，可以干嘛？ 可以实现一个对象的拷贝？ 怎么拷贝？
那很简单，来到的这个代码里面，好，使用这个方法，这个方法实现对象的拷贝怎么拷贝？ ，比如说我这边有个对象stu等于一个。 name，age，十八？ 好了，那接下来要对它进行拷贝，怎么拷贝？
那很简单，我这边的话就直接 var 一个 stu2 等于一个 object 点 assign然后接下来这边放一个新对象，这个是不是个新对象然后接下来的话这边 stu 看到没有？ ，那接下来这边，打印一下 stu，stu2。 这边的话，刷新，是不是出来了？ 是不是拷贝了一份？
但是你要注意，这种拷贝形式虽然能够拷贝，但是，它拷贝的是一个什么？ 它这边的话其实是一个浅拷贝，它是个浅拷贝。 好看这个例子，看这个例子，比如说这边，把这儿注释掉。 ，这边第三个，我先把这个放在这儿，格式化一下就是使用这个 object assign 方法，是一个浅拷贝，它是个浅拷贝，它会对这个值，比如这边是不是有个 name 值？
name 值，它会对这个值啊进行一个拷贝，对这个进行一个拷贝。 但是如果遇到你的值里面又是一个引用类型的话，它拷贝的也是什么？ 也是这个地址这边来证明一下，这边的话，挖一个。 ，就还是这句话？
还是这句话stu二好，然后接下来这边 log 一下，log 一下 stu，stu二。
## 首先 log 一下，好，刷新，两个是不是出来了？
两个出来了之后，然后接下来的话，你去改值，改值的话它没有影响。 比如说我这边的话，我对这个 stu二，stu二点 name。 我让它等于个什么？ 等于个张三然后接下来这边一刷新，这个第一个它是细节，第二个的话是张三，这个没影响。
为什么？ 因为你这边的话，它是对这个值进行一个拷贝，但是这里你注意，这里的话它是对这个 ST U Infer 这个对象的地址进行拷贝。 所以说你比如说我这边，比如说我这边 ST U 二点 ST U Infer，然后点这个 number。 我给它改成什么？
改成二，那你就会发现两个就都变了。 比如说这边展开，看到没有？ 是不是这个也变成二了？ 说它其实是一个什么？
它其实是一个浅拷贝，这点的话一定要注意，一定要注意。 object 点 assign 它是一个浅拷贝，与这个 object 点 assign 类似的还有一个是什么？ 还有一个是这个 ES6 的扩展运算符。 ，这个的话，还是先看一下它如何来使用的。
来到的这个代码里面，这是第三个，把这个注释掉。 第三个，好，ES6 的扩展运算符。 这扩展运算符怎么用？ 扩展运算符是这个ES6提供的一个新的这种语法，它就是可以把你就是可迭代的这个元素。
全部给你展开！ 比如说，这边举个例子，挖一个这个 a r r 等于一个等于一个一、二、三，这是不是有个数组啊那这样这边再挖一个 a r r 二，等于个什么？ 比如三五三四五六然后接下来这边点点 a r r，看到没有？ 点点 a r r，它就会干嘛？
它就会去把这里面的每一项取出来，把一取出来，把二取出来，把三取出来那接下来回头你这边你 log 一下 ar2，你就会发现它这边的话 ar2 就是什么？ 是不三四五六一二三？ 看到没有？ 啊，这是这个 ES6 的扩展运算符。
那使用这个扩展运算符的话，也可以实现什么？ 也可以实现对象的拷贝。 比如举个例子。 举个例子，好，使用扩展运算符也可以实现对象的拷贝来举个例子，比如说哇一个还是stu，等于一个，有没有写好的？
就它吧，懒得敲了 好，这边的话有这么一个对象然后现在我要进行一个拷贝，stu二等于它等于一个新对象。
然后接下来这边点点stu，看到没有？
这边它就会做什么事情？ 它这边就会把这个stu里面每一项取出来放到我的这个新对象里面。 那回头这边打印一下stu二，stu二，好，然后接下来这边刷新。 出来没有？
是不是出来了然后接下来的话，这边稍微变一下。 这边首先打印两个，stu和stu二。 但是，我这边stu二点这个name，我把它变这个变一下，变成张三然后接下来这边下面分析，刷新。 ，你看这边的话，拷贝成功了，然后加这边改这个名字，是不是感觉上没有影响？
但是这里的话，我要告诉你，它其实也是一个浅拷贝。 但是，但是使用这个扩展运算符，实际上也是什么？ 也是浅拷贝。 那我怎么证明？
是不是和上面的方式是一样的？ 我把这个复制一份，复制一份我怎么来证明？ 是不是和上面一样？ 我加一个什么？
是不是加一个这种对象类型？ number是一个一，就加一个就可以了然后接下来的话，我这边 stu二点stu infer点这个number等于个二然后回头这边下面分析，刷新，看到没有？ 是不是跟着一起变了？ 跟着一起变了，说明它在展开的时候也是对什么？
它在展开的时候是不是也是对这个的值？ 这个的值，然后加这个，这个对应的值是一个地址，就直接把地址是不是拷贝了一份？ 所以说这个扩展运算符它也是什么？ 也是一个浅拷贝，一定要注意然后接下来下面下一个下一个的话就是关于这个数组，数组的这个 slice 和 concat 这两个方法应该是学过的？
一个是 slice，slice 是截取。
然后 concatenate concatenate 是拼接
那这两个方法的话，都可以干嘛？ 都可以，就是我用来复，就是快速的拷贝一个数组。 我使用这个 concatenate 可以快速的拷贝一个数组，使用 slice 也可以快速的拷贝一个数组来来试一试。 比如说这边，这是第几个？
第四个，第四个。 使用这个数组的这个 slice 和 concat 方法来快速的复制一份数组，但前提是你要知道这两个方法。 如果你不知道这两个方法的话，我建议你把视频暂停一下，你去那个 MDN 查一下这两个方法是怎么用的。 你首先要知道，好，这边 y 个 arr 等于一个一二三，OK那使用 slice，slice 怎么复制？
很简单，我这边的话，arr 等于一个 arr 点 slice，就直接我不给它传参，不给它传参，它是不是就是从前第一个截取到最后一个那这样这边可以 log 一下 log arr 以及 arr，好，然后这样这边刷新。 ，是不是两个数组？ 两个数组，然后既然我对其中一个进行一个修改，比如 a r r 二，然后零等于个一百，好，然后接下来这边刷新，这边可以看到是不是变成一百了？ 变成一百了然后既然这边再使用那个，再使用这个 concat a r r 三等于个 a r r 那 concat 的话也是直接调这个 concat，它本意是拼接这个数组。
但是我不给他传任何的数组，那他拿到的是不是就是只是这个原来的这个数组？ 没有任何的数组和它拼接，那他就是重新复制一份儿，给这个 ARR 三。 那这边打印一下 ARR 三，好，刷新，是不是出来了？ 出来了。
然后接下来这边的话，把这个 ARR 三的这个第零项修改成一千，好，然后接着这边刷新
是不是看上去没问题？ 我不仅对你的这个数组进行复制，观察上去也没有影响。 但是，它也是一个浅复制。 这边写一下。
但是这两个方法也是就是浅拷贝，那怎么证明？ 是不是仍然加一个那个引用类型，是不是就知道了？ 把这个复制一份儿，把这个复制一份儿，然后把它注释掉然后接下来这边做一件什么事情？ 这边的话，给它加一个引用类型，比如说加个什么？
加一个对象，加一个对象。
然后加 name ，细节
OK，好，然后加这边 ARR，然后这里的话是零一二三。 那接下来这边给这个三三，然后点 name。 复值复成张三，复成张三然后加这边刷新，好展开看一下，你会发现是所有的都变成张三了，看到没有然后比如说我这边的话，然后这里点 name ，比如再来一个，再来个属性，比如 age 十八然后接下来这边的话也是。 第三个元素点 age，改成这个二十八然后接下来的话，这边刷新，你看是不是所有的数组是不是都变成了二十八？
说明什么？ 说明它这边在拷贝数组的时候，也是如果你这个是一个引用类型，也就是说是一个对象，它也是拷贝的是什么？ 是不是拷贝的是这个对象的什么？ 是不是地址？
拷贝的是这个对象的地址，所以说这边的话，说明他们也是什么？ 是不是也是浅拷贝？ OK，这是第四个啊第五个，第五个，第五个是什么？ 第五个就是这个 jQuery，jQuery 中有一个叫做这个 donor 点 extend。
extend 的方法可以实现深浅拷贝。
## 注意，它既可以就是浅拷贝，也可以深拷贝，所以它可以实现深浅拷贝
那比如说这边，举个例子，首先引入这个 jQuery ，找个 jQuery，这边的话 boot CDN，来到这边，找到 jQuery，然后。 引入一个，来到这边最上面，把 jQuery 引入之后，然后接下来这边，还是写个对象，就找一个那个，找一个这种，既有简单类型，有复杂类型的，就里面既有简单值也有引用值的然后这边，然后我用这个 jQuery 来进行一个这个拷贝，那这里的话就是直接调什么？ dollar。 到那儿点这个 extend，调这个方法调这个方法，然后首先传入就是传入一个，比如空对象。
然后接下来传入什么？
传入你要拷贝的这个对象。 要拷贝的对象是不是就是 stu？ 我这边的话最好这个样子，挖一个这个 clone clone obj 等于一个空对象。
然后一会儿好打印这个
这样子好，然后接下来这边 log 一下，log 一下 obj 以及这个 chrome obj这边刷新。 obj is not defined。 ，这边是 stu 这边刷新，是不是出来了？ 拷贝成功没有？
成功了？ 成功了成功了的话，它这边的话其实。 还接收什么？ 还接收就是第三个参数，就是你这边的话可以给他传这个第三个参数。
第三个参数，如果你传的是这个true，它就是什么？ 第一个参数，sorry，第一个参数。 就这边的话，第一个参数它是接收三个参数，该方法接收三个参数，三个参数。
然后第一个，第一个就是呃是一个布尔值
布尔值，然后 true 代表深拷贝，然后 false 代表浅拷贝。 浅拷贝，好，然后如果不传，不传，默认就是浅拷贝。
然后接下来第二个，第二个就是什么？
目标对象，就是你要拷贝？ 你要拷贝到哪个对象上面？ 称之为目标对象那接下来第三个，第三个就是被拷贝的。 被拷贝的对象，那这边被拷贝的是不是就是这个 stu ？
所以，这边，第一个参数其实是省略了的，看到没有？ 其实是省略的怎么证明它是前拷贝？ 那简单的很，那就是按照刚才的，是不是直接 clone obj 点 stu info 点这个 number 给设置成个一百？
然后接，拿到前面来，前面来设置，设置完了之后再打印
如果两个一样，说明是不是就是浅拷贝？ 是不是一百？ 说明就是什么？ 是浅拷贝啊这里的话就是总结的，所有的这个浅拷贝的这个方法大致就这么多，一二三四五，一共五个。
你在面试的时候能把这个，尽量就是能多答一点就多答一点啊这是浅拷贝那接下来下面分析这个深拷贝。
接下来来看深拷贝
那深拷贝的话，刚才已经说了，什么叫做深拷贝？ 深拷贝的话，是不是它会重新创建一个内存地址？ 就是新拷贝的对象不会去影响这个旧的对象。 下面分析有哪些方式？
这边总结起来大致有这些方式。
首先就是使用这个 JSON 点 parse JSON 点这个 stringify，使用这种方式啊
这种方式这边下面分析。 比如说，拿个这个，就它？ ，这边第一种，第一种的话是这个 Json 点 Parse，然后 Json 点 String，然后 I F Y 这种方式首先你还是要知道这两个方法是干嘛的。 可视化一下。
首先你还是需要知道这两个方法是干嘛的。 这个 JSON 点 string 是不是把一个对象转成字符串？ 转成字符串之后，然后接下来的话，我这边又把它干嘛？ 是转回来，看到没有那接下来这边来踹一踹，这边 y 一个这个，比如说 stu 二等于一个 JSON 点 parse，好，然后接下来这边 JSON 点 string i f y，然后把什么传进去？
是把 stu 传进去那接下来这边 log 一下，看好不好使？ stu stu 二，搞替换一下然后接着这边刷新，是不是？ 拷贝成功了，拷贝成功了。
然后接下来的话，这边，这边干嘛？
来改一下 s t u 点 s t u infer 点 number 等于一个一百，一千嘛都可以改一下，好，刷新这边，这边是变成一千了，但是这边是没有任何变化？ 没有任何变化，那说明。 这两个就是 ST U Infer 这两个，它是不是这个同一个地址？ 说很明显不是？
那你这边的话就实现了一个什么？ 实现了一个深拷贝。 这种方式看上去是不是很好用，也很简单？ 但是，这种方式有缺陷。
但是这种方式有缺陷，什么缺陷？ 就这个 JSON 点 parse。 本来就本意上，本意上是用来处理什么？ JSON 数据的。
那它本来是用来处理 JSON 数据的。 JSON 数据是不允许有这个函数的？ 因为 JSON 它是一段这个数据，它是一段数据，数据呢它是不允许有这个函数的。 那比如说我这边稍微改一下。
我把这复制一下，我把这注释掉这边我稍微改一下，比如说我这边有一个方法，比如说叫做 say hello这边的话 log 一下，log 表 hello，OK那接下来这边来刷新一下，刷新，你会发现什么？ 你新拷贝的对象什么丢了？ 是不是这个 say hello 这个方法丢了？ 你看这个是旧的对象，旧的对象这边有这个 say hello 这个方法。
但是你通过这个 JSON parse 这种方式去拷贝的话，你的这个方法是不是全部丢完了？ 就没了！ 所以这个的话是这种方式的这个缺陷这个一定要知道，这个一定要知道然后接下来的话，第二种方式，我这儿笔记也写的有第二种。 第二种就是使用这个 jQuery，使用 jQuery 。
这边来试一下 jQuery，刚才是不是已经说过了？ ，那现在这边下面分析。 这边第二种，使用这个 jQuery 中的这个 donor extend 来拷贝，那就是刚才是不是没有传那个第一个参数？ 你把第一个参数传一下就可以了。
我把刚才那个代码拿过来，就这个？ 就这个代码，好，把它拿过来，拿过来放到这里，把注释打开。 注释打开，还是加个方法吧。 ，把这个放到这儿，然后还是加个方法，加个这个方法，然后放到这里，放到这里格式化一下，格式化一下之后，然后接下来这边的话传入第一个参数，第一个参数是 q，代表我是要深拷贝啊然后像这边刷新一下。
首先方法是不是没丢？ 这个这一点很好然后接下来这边这个是一，这个是一百，看到没有？ 是不是实现了一个深拷贝？ ，这里就实现了一个深拷贝。
所以说，如果你是用这个 jQuery 的话，那你就可以使用这个 dollar 点 extend，这个方法可以快速的实现深浅拷贝。 但这个时候，有的会说，就是我，比如说我是用的原生 JS，我原生 JS 我这边我不会用到 jQuery，那我这边要深拷贝怎么办？ 你刚才说的那个 JSON Pointers，它又有缺陷？ 方法它拷贝不到，那怎么办？
那如果是原生 JS，那你就只有老老实实写递归了。 ，这边第三个，第三个，如果是使用原生 JS，不用这个 jQuery，那么要实现这个。 对象的深拷贝就只有老老实实的写这个递归，就只有老老实实写递归了。 那前提是就是你要把这个把这个知识点递归，你要就是这一关要过了？
你这会儿你告诉我，我都不知道什么叫递归，那你先去把递归搞懂，搞懂了，然后接下来再接着来看啊那我这边让此处写一下这边，假设有这么一个函数，就它，就它。 Ctrl C，然后拿过来然后接下来的话，这边要拷贝，要拷贝的话，然后这里的话，就是它会返回一个，比如说y一个，stu二等于，比如说写一个叫做。 deep clone，然后要传入什么？ 传入你要拷贝的对象。
那回头这个函数它就会给我返回一个什么？ 返回一个拷贝的这个对象，那接下来就要开始书写什么？ 是不是书写这个的实现？ 那接下来这边来写。
那这里的话，首先 function deep clone，接收一个什么？ 是不是接收一个这个参数？ target， target，好，把它删一下这里，好，target， target就是什么？ target就是要克隆的，要克隆的对象。
OK，好，然后接下来的话，我这边首先。 我先画一个 result，啊 result，这个的话是什么？ 这个的话是最终克隆的对象，克隆的新的对象。 那也就是说，最终的话要干嘛？
最终是不是要把这个对象返回的？ 你要返回给外部。 这边，return result，OK那接下来这边就要做，就是一步的判断了。 If type of this target, because target is to clone, right?
If it is equal to a this object, if it is equal to object, then we here is not to do some processing, right? If not, else else else means that you here is not this object, then it is ordinary, such as number or boolean, right? Ah, enter. 进入此分支，说明当前的这个 target 是是什么？ 是诸如有 number ，然后 boolean？
然后还有啥？
还有这个比如说 string 之类的这个类型。 OK，那这些的话是简单数据类型。 那简单数据类型的话，这边干？ 是不是直接 result 等于一个这个 target，也就是说把这个 target 复制给这个 result，是不是就完事儿了那接下来如果进 if 进 if 的话，这边就要需要各种判断了。
如果进入到 if，那么就需要啊各种判断啊需要各种判断。 那首先我这边 if。 我判断什么？ 判断它是否是数组。
这边 array，它有一个方法叫做 is array，然后这样把这个 target 传进去。 传进去的话，然后这样，如果进入 if，那说明你这边的话，现在的这个值是一个什么？ 是不是个数组？ 是个数组，那接下来的话，我这边这个 result，我声明成一个什么？
是不是新的数组？ 新的数组，然后接下来去遍历你的这个 target。 y一个i，然后in这个 target 去遍历它的每一项，然后接下来把每一项推入到哪里去？ 是不是推入到我的这个 result 里面？
推入到这个 result 里面然后这里的话，你注意，这里有个处理。 这里的话是直接写这个 target i 吗？ 直接写 target i 吗？ ，你考虑一个场景，那假设比如说我要克隆的对象是这个样子的？
就我这个是个数组？ 本身是个数组，然后里面是一个的对象，你怎么搞？ 那对象的话，你这样子直接推入进去，那是不是它还是浅拷贝？ 它还是浅拷贝，拷贝的是一个地址。
说接下来这边就需要递归调用，再来什么？ 调用这个 deep clone，然后把这个传进去，把数组的每一项传进去。 所以这边的话就形成了一个递归，看到没有？ 所以你前提是你的递归一定这里这个逻辑，你要搞得清楚啊然后这个是判断，如果是数组，然后 l is if l is if l is if什么？
你的这个 target 如果是全等于这个空，因为空的话，它 type of 是不是也是那个也是那个 object那这个的话很简单，这个就直接 result 等于个。 这个空好，然后接下来这边 else if 你的这个 target 点这个 constructor constructor 就它的构造器，如果是一个什么？ 如果是一个这个 reg exp，如果是一个这个正则，那正则的话这边也是什么？ 也是直接赋值等于一个 target ，包括什么？
包括这是那个 date。 或者等于一个 date，等于 date，那它就是干嘛？ 它就是直接赋值。
然后否则进 else，进 else，好，否则的话说明什么？
是说明是个对象进入此分支，说明是一个对象。 那是一个对象，我就需要干嘛？ 我是不是这个 result，我就需要让它是一个什么？ 是不是个对象？
是个对象之后，然后接下来的话去遍历每一项，其实就和这儿的逻辑是一样的了。 ，去遍历你的这个 target，就是每个属性然后接下来这边什么？ ，这边就不是 push 了，因为只有数组才有 push。 那这边，就是这个 result，这个 i。
然后等于一个这个 deep clone，然后 target，看到没有？
就是通过这种递归的形式啊来进行一个这个深拷贝，这个就写完了。 你下来的话，你自己把这看一下，其实就分为这么几步：首先判断它是否是数组，你要单独判断？
然后判断它是否是这个 now，因为 now 也是 object ，是不是这个正则或者这个 date？
然后接下来这边，这边的话是，那进入 else，说明是一个这个对象。 那对象的话，我就要去遍历它的每一个这个属性？ 把它的这个可迭代的属性拿出来，拿出来之后挨着 deep clone？ ，好，这边来测试一下。
这边遍历了，遍啊不是，这边这个克隆了，克隆了之后，然后接下来这边来试一下。 克隆之后。
然后 stu2 点 stu info 点这个 number 等于一个，比如说一千然后加这边 log 一下 stu stu2然后加这边刷新
首先克隆是不是已经成功了？
然后加这边这个是一，这个是一千，看到没有？
是不是就搞定了？ ，这里就搞定了。 ，你这边？ 你那个数组也可以测试，比如说再来一个测试，比如说拿到那个数组，前面讲前拷贝的时候，这里，这里这个数组，好，复制一份儿，好，拿到这边下面，好，然后接下来这个 a r 二 a r 二是不是就是应该是等于一个这个 deep。
clone，然后 a r r然后像这边 log 一下，log 这个 a r r 以及 a r r这边的话刷新，是不是？
首先这个克隆是成功的，成功之后，然后像这边修改一个，比如说 a r r 二，a r r 二，然后第几个？
第零一二三？ 第三个点 name 等于一个张三。 格式化一下，好，然后接下来这边的话，刷新、张三，是不是OK了？ OK了！
你回头的话，你也可以直接把这个把这个函数，就是放到你的这个函数库里面，这里的话就是介绍一下这个关于深浅拷贝然后最后的话，那个面试题。 生前拷贝的区别如何实现？ 那这个是不是就很简单了？ 你回答一下什么是前拷贝，什么是生拷贝，然后把这个前拷贝常见的方法有哪些，生拷贝常见的方法有哪些？
把它总结出来就可以了啊本篇就先到这里吧。 下来把这个知识点再看一看啊再见。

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

- 深浅拷贝.md
- 更多知识.md
- [-js必会常用知识点.pptx](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_js%E6%94%B6%E5%AE%98%E6%89%80%E9%9C%80%E8%B5%84%E6%96%99_2-javascript%E5%BF%85%E4%BC%9A%E5%B8%B8%E7%94%A8%E7%9F%A5%E8%AF%86%E7%82%B9_-js%E5%BF%85%E4%BC%9A%E5%B8%B8%E7%94%A8%E7%9F%A5%E8%AF%86%E7%82%B9~0fdf5a4e.pptx)
- [-运动1.pptx](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_js%E6%94%B6%E5%AE%98%E6%89%80%E9%9C%80%E8%B5%84%E6%96%99_3-JavaScript%E8%BF%90%E5%8A%A8_-%E8%BF%90%E5%8A%A81~3426ad8c.pptx)

---

⬅️ 上一篇：[WeakSet 和 WeakMap](/2026/12/05/duiyi/1701-interview-m03-017/) ｜ 下一篇：[函数柯里化](/2026/12/05/duiyi/1703-interview-m03-019/) ➡️ ｜ 返回模块 ｜ 所属合集
