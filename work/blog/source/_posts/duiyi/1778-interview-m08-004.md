---
disableNunjucks: true
title: "数据响应原理"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "08 vue"]
---

# 数据响应原理
> **合集**：笔面试专题 ｜ **模块**：08 vue ｜ **阅读**：约 59 分钟 ｜ **篇目**：1778 / 2037


# 笔面试题·Vue（4）：Vue2 数据响应原理

面试题："阐述一下 Vue2 的响应式原理"。**遇到"阐述"类题目能说多少说多少**——官方有一张简略图（数据变 getter/setter → render 收集依赖 → 数据变化通知 watcher → 重新运行 render），能把这张图讲清楚就有 80~90 分；下面是深入版，把面试官讲懵、把主动权握在自己手里（面试总时长固定，你讲得越长面试官问得越少）。

## 一、什么叫响应式（终极目标）

**对象本身变化（数组 push/splice、对象新增/删除属性）或对象属性变化时，自动触发/运行一些函数**（绝大多数是 render，也可能是 watch 回调等）。重渲染 = 重新运行 render。Vue 用四个核心部件实现：**Observer、Dep、Watcher、Scheduler**。

## 二、Observer——把普通对象变成响应式

普通对象赋值 `obj.a = 2` 没人能收到通知。Observer 的做法：**递归遍历对象的每一个属性，用 Object.defineProperty 重新定义**——每个属性变成带 getter/setter 的访问器属性，读值运行 get、赋值运行 set，Vue 就"有机会"做事情了。

- 对象套对象 → **递归深度遍历**；
- 验证：`Vue.observable(obj)`（间接使用内部的 Observer）——浏览器里每个属性显示成 `(...)`，点开提示 "Invoke property getter to see the value"（要调用 getter 才能看到值）；
- **发生在 beforeCreate 之后、created 之前**（所以 created 里数据已响应式）；
- **监测不到的情况（重点）**：defineProperty 是遍历已有属性——**一开始不存在、后来新增的属性监测不到；delete 删除属性也监测不到**（Vue2 基于 ES5，无解；Vue3 用 Proxy 才解决）→ 折中方案：**Vue.set(obj, key, val) / Vue.delete / this.$set / this.$delete**——因为走了函数，函数里可以做通知；

**数组的处理（重点）**：push/pop/sort/splice/reverse 为什么能触发更新？**浏览器原生 Array 不可能通知 Vue**（它不知道也不关心 Vue）。Vue 的做法：**自己创建一个对象**，把 push/pop/reverse/sort 等会改变数组的方法复制进去，**把数组的隐式原型（\_\_proto\_\_）指向这个对象，而这个对象的隐式原型再指向 Array.prototype**——原型链中间插了一层：

```
arr.__proto__ → Vue自定义对象（重写的7个方法） → Array.prototype
```

调 push/pop/sort 实际调用的是 Vue 重写的方法（内部先执行原方法再派发更新）；filter/map 等不改数组的方法沿原型链还能用，数组仍是真数组。
**数组的两个监测盲区**：①直接给下标赋值 `arr[0] = 100` 监测不到（数据变了界面不更新）→ 用 `Vue.set(arr, 0, 100)`；②对数组元素里**对象**的属性赋值 `arr[0].name = "Monica"` 是**可以**监测到的——对象一定被深度响应式处理，只是"对下标直接赋值"这一种监测不到。

## 三、Dep——依赖收集与派发更新

问题：setter 里要"重新运行 render"？哪个组件的 render？数据变化可能要运行 render、还可能有 3 个 watch 也用了这个数据——**到底运行哪些函数，getter/setter 自己不知道**。Dep（dependency，依赖）解决：**Vue 在把对象/属性/数组变成响应式时，为每一个属性（以及对象本身、数组本身）创建一个 Dep 实例**。Dep 做两件事：

- **记录依赖（谁在用我）**：读取属性（get 触发）时记录；
- **派发更新（我变了通知谁）**：改变属性（set 触发，set/$set/$delete/数组的 push 也一样）时通知所有依赖。

### 依赖收集的过程（模板 → render 视角）

模板本质是 render 函数。render 运行时用到 obj.a、obj.b → 依次触发 obj 及其属性的 get → 各自的 Dep 记录"render 依赖我"（Dep 是列表，可能还有别的函数也用它；同一函数不会重复记录）。事件里的代码（click 时才运行 k++）渲染时不执行 → **k 的 Dep 什么都没记录** → 改 k 数据变了但**不触发更新**（界面没用到它，提高效率）。

**坑：$set/$delete 影响面大**——给 obj 新增属性 b，触发的是 **obj 本身的 Dep**（b 之前不存在，根本没有 Dep），只要界面依赖了 obj（哪怕只用它的 a），就会重新渲染。所以**建议一开始就把属性定义出来（哪怕值为 null），以后直接赋值**——只触发 b 的更新、不牵连 obj；除非迫不得已不要随便用 $set/$delete。

## 四、Watcher——怎么知道"谁在用我"？

getter 执行时怎么知道是 render 在调用而不是别的函数？**函数自己不可能知道谁调用自己** → 巧妙的机制：

1. 不直接执行 render，而是**把 render 函数交给一个 Watcher**（每个用到响应式数据的函数对应一个 watcher；每个组件实例里都有个 \_watcher 对应它的 render——`this._watcher` 可验证）；
2. Watcher 执行函数前**设置一个全局变量（如 Dep.target = this）**，再去运行函数；
3. 函数运行中触发属性的 get → **Dep.depend() 检查全局变量**，发现有 watcher 在用 → 把它记录进依赖列表；
4. 函数运行完，清空全局变量；
5. 派发更新时，找到所有用到该属性的 watcher，逐个通知 → watcher 重新运行它持有的函数（render）→ 重新生成虚拟 DOM 树；**重新渲染会重新收集依赖**（条件渲染导致每轮依赖不同）。

## 五、Scheduler——调度器（异步批处理）

一个函数可能被很多数据依赖；一段代码改 5 个数据 → 触发 5 次更新？**太频繁**。做法：watcher 收到派发更新通知后**不立即执行**，而是**把自己交给调度器**——调度器维护一个**队列**（同一 watcher 只会出现一次），把"执行队列"的函数通过 **nextTick** 放到**微队列**中异步执行：

- **nextTick 的核心实现**：`Promise.resolve().then(fn)`（考虑兼容性会依次检查 then/MutationObserver/setImmediate/Node 的 process.nextTick，都不支持才退回 setTimeout）；
- 所以 **watcher 第一次执行是立即的，后续派发更新的执行是异步的**（同步代码跑完 → 微队列 → 执行队列里的 watcher → 重新 render → 重新收集依赖 → 循环往复）。

### nextTick 的应用（测试题）

数据变化后想**在新界面上**做 DOM 操作（如读取更新后的 innerText）：把操作放进 `this.$nextTick(fn)`，并且**写在赋值之后**——队列里已有 watcher，fn 排在它后面，先渲染再执行 fn 就能拿到新内容；写在第一个赋值之前结果一样（watcher 去重后仍先于 fn）；再套一个 setTimeout 输出的内容一定是最后（宏任务）。同一次点击里：nextTick 的 fn 先执行（微队列）→ watcher 执行 render → setTimeout 最后（宏队列）。

## 六、面试回答模板

> Vue2 用 Object.defineProperty 递归遍历把 data 的每个属性变成 getter/setter（Observer），同时为每个属性创建 Dep；组件 render 由 Watcher 包装执行，执行前设置全局变量，render 用到某属性时该属性的 Dep 记录这个 watcher（依赖收集）；数据变化时 Dep 派发更新，watcher 不立即执行而是交给 Scheduler 进入队列去重，通过 nextTick（Promise.then 微队列）异步批量执行，重新运行 render 生成新虚拟 DOM 并重新收集依赖。数组的 push/pop/sort 等通过重写原型链上的方法实现拦截；新增/删除属性和直接下标赋值监测不到，需要 $set/$delete。

**至少要把简略图讲出来**；深入部分消化不了就退而求其次。本篇完。


## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本篇的东西，不是说你一时半会就能够理解的，需要你下来不断的去消化。 本篇的问题就很简单，他就让你去阐述五U二的响应式原理。 凡是遇到什么阐述的这种话题，你能够说多少就尽量说。 这里边呢有一个链接，这是五U官方的一个阐述，不过它阐述的呢比较简单，它有一张图片给观察一下。
在这儿就这张图，我简单的说一下它什么意思。 他整篇文章都在说这个事儿。 他说什么意思？ ，如果说你在面试的时候遇到这样的问题，那么你把这张图给他阐述出来，不能说错，肯定是正确的，正确肯定是正确的，也是比较完善的。
那么分数，比方满分的是一百分的话，分数呢就是八十分九十分，那也非常不错了。 那么此处说一下这张图。 这张图啥意思？ 它就有这么几个部件。
这是五右的响应式原理。 什么叫响应式？ 就是数据变化过后，要去做一些事儿，就叫响应式。 啥意思？
它首先把的数据呢变成一个 getter 和 setter，怎么来变的？ 它是通过 objects，通过 objects，define property，它通过这种方式？ 遍历对象的每一个属性，把每一个属性呢变成一个 get 和 set 函数。 那么这样子，读取属性的时候，它就会运行 getter，给属性赋值的时候，它就会运行 setter？
它变成这么一个响应式数据。
然后，这个响应式数据，怎么来跟的界面挂钩的？
你看的组件里边不是有 render 函数？ 我模板里边写的任何东西全部会变成 render 函数，会生成虚拟结 DOM 树？ 这是之前讲过的，就这一个步骤是讲过了？ 组件的 render 函数会生成一个虚拟 DOM 树，然后，它会影响到的界面。
那么怎么样把这个 render 函数跟的响应式数据连接起来？ ，它是这样子的，你看，当运行的运行 render 函数的时候，render 函数，它里边不是会用到一些数据？ 比方说， render 函数里边用 h 函数来生成一个 h 一元素，那么这个 h 一元素的内容，它可能会用到的一些数据，比方说内容是啊 this 叫 message，你看这个 message 是不是就来自于响应式数据？ 那么用用这个 message 的时候，它是不是会运行这个 getter？
那么这个 getter ，它就会做什么事情？ 它就会记录当前有一个函数叫做 render，那么它用到了我这个属性，它就会记录下来，就是相当于是在本子小本本啊拿出来记录了一句话，有一个函数 render 它用到了我，这叫做依赖收集。 你看没有？ collects as dependency 就表示依赖收集。
它收集的是谁？ 收集的东西。 一个东西叫做 watcher，表示一个观察器，一个观察者。 那么这个 watcher ，实际上它这里不是观察者模式，实际上是发布订阅模式。
不过现在不去研究源码的话，也不用去深究，反正就是一个有一个东西 watcher，它在看，它就是说我现在呢就是有一个属性用到了 render 函数，它就记录下来了，明白意思吧？ Watcher 它会观察，将来有一天我对 this message 重新赋值，赋值一个不一样的值。 那么这个时候它就会运行这个 setter？ 对它属性重新复制，它会运行 setter。
那么 setter 它就会根据，我这个属性，以前有一个 watcher 在观察我，那么这个 watcher ，我就会去通知它，叫 notify，叫派发更新。 把它去通知这个 watcher，我现在数据变化了。 那么这个 watcher 它会做什么事情？ 它发现以前是运行 render 函数来收集的依赖，于是，它就会重新去触发 render 函数的执行。
那么这个 render 函数一重新执行，是不是又重新生成了虚拟动物数？ 那么整个过程就这样子了。 这张图，解释的是比较简单，但是呢也把这个道理呢就说明白了几个重要的部件，一个是 render 函数，一个是的响应式数据。 render 函数在运行的时候，它用到了响应式数据，于是呢收集了依赖。
当的数据变化的时候，它会通知 watcher，watcher 会重新运行这个 render 函数，整个过程就是这个样子那么如果说你把这一点呢回答出来？ 也非常的OK，但是，的度一的肯定是要追求极致的，面试效果。 也就是说，我希望，你跟他回答的尽量的详细一点，尽量的是能够回答出来，把他吓一跳，把他看，把他听懵了。 那么要怎么回答？
下来，接下来，五U里边响应式原理的一些深入的东西。 但是，我要提个醒，深入的东西，可能。 难度比较高，需要慢慢的去消化。 如果说你实在消化不了，能够理解多少理解多少！
如果实在不行的话，那你把这张图刚才我说的给他回答出来就也OK接下来此处说一下深入的东西。 什么叫响应式？ 响应式的最终目标是对象本身或者是属性变化的时候。 什么叫本身？
比方说的数组是一个对象？ 数组里边，往数组里边加一个、吐洗一个数据，那么这就是对象本身发生变化，明儿这意思吧？ 或者是有一个空对象，或者是里边有一些数据，现在呢不去改动这些属性，我而是往这个对象里边加一个属性，或者是删除一个属性，就叫做对象本身的变化，本身变化，或者是对象属性变化，那属性变化就很好理解的。 我对 a 重新赋值，就是属性变化？
无论是本身变化。 还是属性变化，那么这个时候，将会运行，将会触发啊一些行为，运行一些函数，这就是啊最常见的。 当然，这个函数就是 render 函数。 所以说重渲染指的是什么？
就是重新运行 render。 但是要把它抽象成为一个一般性的概念，它不一定是 render 函数。 比方说什么函数？ 还有什么函数？
还有比方说在配置里边的 watch？ 或者说调用 this watch 是不是讲过的？ 来观察某一个东西发生变化，变化的时候运行一个函数，那么这也是响应式。 就是一个数据变化了，它会运行，它会自动的去运行一些函数。
这个函数，不一定是render，但是绝大部分情况下，就render。 那么这叫做数据响应式。 讲明白，你会有要参考这个文档，组织成自己的语言给它阐述出去。 这是数据响应式的终终极目标。
那么为了实现这一点，Vue是怎么做的？ 它用到了几个核心部件，一个叫Observer，一个叫Dep，一个叫Watcher，一个是叫做呃Scheduler来一个看。 这每一个部件，它做的它解决一个问题。
## 首先看 observer，它解决什么问题？
因为的对象，它是这种是一个普通对象，普通对一个普通对象的赋值，比方说这个 obj a 它重新赋值，是没有任何人能够收到任何通知的。 它不没有任何一个程序能够监测到这个 a 已经被改变了。 所以说 observer 呢要解决这个问题，它怎么解决？ 它怎么解决？
它就是把一个普通的对象。 转换成响应式的对象，解决的方式呢非常简单，它就是循环遍历对象的每一个属性，这个很好做到吧？ 遍历它的每一个属性，通过 define property 重新定义这个属性。 ，一重新定义，是不是里边就可以带一个 get 方法，然后一个 set 方法？
那么就把它称之为 getter 和 setter。 那么就把它把这个属性，就变成了一个具有访问器的属性。 那么这样子一来的话，将来读这个属性的值，是不是会运行一个函数？ 将来赋给这个属性的赋值是不是运行 set 函数？
它就做这么一件事儿，访问属性或者是设置属性的时候，五右，它至少不要说，先不说它具体做什么，它至少有机会了？ 去做一些事情了，因为它会运行触发一个函数执行？ 于是，它变成这个样子，一个原始对象，经过了这个 observable，这个原始对象就变了，它里边的属性，就不再是一个普通属性了，变成了每一个属性都变成了有一个 getter 和 setter，这个图，只是简略的说明它。 具体的情况是这个样子的，就是有两个属性吧，一个A，一个B。
那么经过了这个observer，observer是个构造器。 这个构造器，用不了，它是内部使用的。 它会把它变成什么？ 变成一个这个东西。
a s a里边有一个，样子写开一点吧。 a a里边有一个get get函数，有一个set函数。
然后，b b里边有一个
get，一个set，明白的意思吧？ ，它通过什么从什么来解决的？ 通过 define property ，这我这里写的很简略。 它不是说把它变成一个对象了，它只是通过 define property 把它变成一个具有 getter 和 setter 的函数。
这样子，读它的值是不是运行一个函数，给它赋值运行个函数？ 那么就有机会做一些别的事情了。 像现在先暂时不着急说它到底做什么别的事情，来单说这个东西它怎么变的。 ，很简单，就是便利。
那如果说对象里边再套对象，那他又怎么办？ ，对象里边再套对象的话，那么他就进行递归遍历，他就做这么一件事儿。 这个函这个东西，它内是 Vue 内部的东西，用不了。 但是，可以间接的使用它。
怎么使用它？ Vue 里边，给提供了一个构造，就是静态方法叫做 observable，里边传一个对象，其实它就是间接的调调用它。 那么下面分析，这里，新建一个页面，test。 ，为了这里，因为要开这里本篇，要开发东西的不少，所以说为了简单，我就直接引用了，我就没有用脚手架，直接引用了这个东这个 VueJS，道理是一样的。
这个 Vue 这个构造函数里边有个方法叫做 observable，这个方法它里边传一个对象进去，比方说这里，一个 obj 里边就一个 a 等于一，b 等于二，然后，再来一个 c 等于一个对象，c 的对象里边 d。 ，三，e四，然后，这个f呢又是一个数组，数组里面又是一个对象，对象里边，比方说，又来一b，又来二，好，然后呢还有一些数字，我就随便写一些，就这么一个对象，我把这个对象传进去，它的作用很简单，它就把这个对象呢变成一个响应式数据来看一下，运行出来，看一下这个o b c。 你看，是不是变了？ 变成了a，是不是响应数据？
响应数据在浏览器界面里面就是这个样子。 它有个点儿，啥意思？ 它现在没有不知道什么值，要点一下过后，它告诉你。 看下面个，看下面这个就是单词，看下面这个，出来了，你倒是。
下面这个提示，叫invoke调用属性的getter，它调用那个函数，看到没？ 才能得得到。 你看它现在。 这四个属性是不是都是响应式的？
然后展开 c c d 边东西也是响应式的，也是它有一个递归的调用过程，它把你深度的去看每一个对象、每一个属性，把它变成响应式
然后再看数组，再看数组，数组里边有个一二三，而且第一个呢是一个对象，对象呢它也变成了响应式？
它是深度遍历的这就是它的调用方式。 那么这个这件事情，如果说在组件里边，它发生在什么时候？ 组件里面，都知道，它会把组件的配置这个 data 配置，它返回的数据变成响应式？ 那么这件事情发生在什么时候？
它发发生在这两个生命周期函数之间，就是在 before create 之后 create 之前，也就是 before create 的时候呢是没有数据响应式的，它完了过后呢才会有数据响应式。 这个以前也讲过那么具体来说，现在还没有完。 这个 observer 你还可以给它给面试官说一说。 那么它有的它里边还有一些细节的问题。
比方说，他的做，因为他的做法呢是循环遍历对象的属性。 那如果说对象它没有一个属性，一开始没有，后边才有，那么这种属性它是监测不到的。 你想，我有一个对象，这个对象里边呢就是有两个属性，一个 a，一个 b我把这个对象呢拿去变成数据响应式，于是呢 a 变成数据响应式的，b 变成数据响应式的。 ，将来有一天把这个对象里边加一个属性，这种情况下它能监测到吗？
它监测不到。 因为这个属性它以前没有，它就不知道以后会有这个属性，它监测不到，也没有什么能力给你它监测到。 当然，ES6过后，到了五幺三，它就使用了Proxy，那就能监测到了。 现在是监测不到的，你没法监测到？
一开始没有这个属性，那么为，如果说将来Delete OBJ A这个东西，它也监测不到，它没法监测，监测不到。 那监测不到怎么办？ 监测不到的话，那就没办法。 所以你不能用这种方式呢去给对象新增属性或者是删除属性，因为它监测不到。
以前，在 ES6之前它是没有任何办法的。 Vue 二，它是基于 ES 五的，所以说，它没有任何办法监测到。 稍等一下，那么怎么办？ 为了解决这个问题，它提供了一种折中的方案，就是说你以后呢要对这个对象新增一个属性，你要使用它提供了一个 set 方法，这个 set 方法挂载到 Vue 的实例里边去了，你可以通过这种方式。
来给它新增一个属性，比方说 OBJ C 给它加一个属性。 那么这样子，它是可以，它就可以监测到了，因为在调用函数，函数里边是不是可以做一些事情？ 那么 detect 的时候，你可以使用 this detect OBJ ， B 没问题吧？ 那么这样子是可以的，它是能监测到的。
举个例子吧，再来一个 test 二。 本篇可能时间比较长，慢慢讲。 div add，比方说这里呢就不用这种方式了。 比方说这里，有一个有些数据h一h一，它里边用到了一些数据，什么数据？
就是obj点a，然后呢obj点b，然后一个，够了，就这两个，这里输这样子写，等于。 obj.点b等于，好，我这里六一个v u，el为app，返回一个vm，不不用返回了吧，就这样。 ，这里边有一个数据，返回一个obj一个对象，对象里边目前只有一个属性a，a等于一，好，没有这个b这个属性首先来看一下，目前的效果。 所以，毕竟里边没有值接下来，使用你下面呢有有两个按钮，一个按钮呢就是 delete a，好，一个按钮呢是 add b，好，delete a 的话，来写个事件，删除一个属性 a，怎么删除？
如果说我用这种方式，这种写法 delete o b 点 a，你看一下行不行？ 刷新，点击，有效果吗？ 是不是没有效果？ 那下面分析属属性是不是删除了？
看一下，VM这个属性是不是删除了？ 看一下A O OBJ，属性没有删除，还没点击，应该是没有点击。 点击看一下VM OBJ，你看是不是没有这个A属性了？ OBJ里边是不是没有A属性了？
属性确实是删除了，但是他不知道，他这个无友他不知道被删了，因为这个东西他收不到通知。 知道吧？ 所以说，他建议你呢使用 this，当然这个模板里面就不要使用 this 了，那就直接使用 delete。 删除哪个？
删除 this 点 obj，但是这里就不用 this 了。 obj 哪个属性？ a 这个属性，这样子，它就可以收到通知了。 因为你在调用函数，就是函数是 Vue 给你提供的，它就能够知道你的你想干，你想删除 a ，它就能做出一些反应删除 a，你看现在是不是可以了？
同样的道理，添加一个 b 属性，添加一个 b 属性。 ，就是可要用使用 set，你直接添加它肯定不行的，它不知道。 直接添添加一次吧，obj b 等于啊 mass random 吧保存，添加 b，你看它实际上已经添加了。 下面分析这里，在 obj ，你看它说 b 已经添加了，它不，但是它不是一个响应式数据，看到没？
因为它不知道你这里添加了 b，它没法做出一些反应。 那它该怎么来添加？ 应该是用这种方式 set obj 。 如果说你写到一个 method 里边，你要用 this ，this 点 dollar set this 点 obj 。
我这里呢没有，好，这里 b ，它的值是什么？ 只是一个 math 点 random保存，刷新，你看现在是不是可以了？ 再来看一下这个 V1。 现在通过这个 C 字添加的属性，它就是一个响应式的。
你看 b 是不是响应式的？ 看到没？ 就这么个意思。 那么，那么如果说数组，都是对象的情况，数组它怎么变成响应式的呢下面分析数组。
数组是这个样子的，比方说这里呢有一个数组，a a r r，一二三四。 这里把数组渲染出来。 这里就用一个u l l i吧，l i v four n in。 a r r，渲染出来，我也懒得去写什么t了数组是不是出来了？
那么现在，往数组里面加一项，加一项，或者是对这个数组排序？ ，就是 resource resource 对这个数组排序，对数组排序是不是特别简单？ click 就随机排个序，怎么随机排个序？ 我就这样子吧。
我就把这个数组 arr 调它的 sort，是一个 sort 方法吧？ 数组里面是一个 sort，啊对，啊 sort 方法。
然后，排序的时候，返回一个呃 mass 点 random，这个东西我不讲了，随机排序这种方案不讲了
那么对数组重新排序，改变了这个数组，好保存。 现在来改点击 resource，是不是数组重新排序过，它也会跟着变化？ 那么它为什么能够实现这一点？ 当然对数组进行剖析。
对宿主进行删除、pop呀这些东西，它都会导致界面刷新。 但是这个push，这些像这个sort方法、push方法、pop方法，它们都是哪来的？ 都是array给提供的？ 你觉得浏览器里边这个array对象，它给提供的这些方法里边，它会通知无忧吗？
通知就见鬼了？ 他怎么知道我有有你在用无忧？ 他连无忧是啥都不知道，可能他不是不知道，他根本就不想去考虑这些问题，因为浏览器它要考虑通用性。 所以它不可能去通知无忧的。
那么无忧他怎么来收到通知的？ 你调用方法的时候，无忧他怎么知道你在改变数组？ 下面分析这个数组就明白了。 来输出一下vm点儿什么的arr，看一下这个数组。
这个数组一看上去好像不太对劲儿，比方它多了这么一个东西？ 它不太对劲儿，不是好像不像，不太像是一个普通的数组。 下面分析是怎么回事？ 它这个原型，它一个隐式原型，因为知道铺息啊这些方法都是在隐式原型上？
隐式原型，它不就不是一个数组的原型？ 本来应该是这个样子的，就是的 a r 点 proto 应该等于什么？ 应该等于 array 点 prototype， prototype？ 应该是这样子的。
但是，结果，它不是。 结果是什么？ 结果是他把他做了一个新的对象出来，他做了这个新的对象出来。 ，就是吴幼自己搞的一个对象，这个对象里边有各种各样的方法，pop、push、reverse、sort，sort看的sort都在里边，自己搞了一个对象，他把的数组的隐式原型改成他了，明白这意思吧？
于是，调用的方法实际上不是Array的方法，调用的是什么？ 吴幼自己的方法，所以说吴幼自己的方法是肯定要通知吴幼，你在更改数组？ 那么为了让的数组，但是它又是一个数组。 为了让这个东西仍然保持数组的特性，比方说你调用一些什么数组里边的一些别的方法，它不会改变数组本身的。
它比方说 filter 啊 map ？ 它仍然可以用。 所以说，它就把这个自己搞的对象的隐式原型呢 proto 指向什么？ 指向呢就是 array 点 proto type。
它做了这么延伸。 所以说用一张图，其实非常容易看得到这一点。 的数组。 它的隐式原型是无有自定定义定的对象，那么它的隐式原型是它？
以前本来是这个样子的，以前它本来是这样的，现在呢中间加了一个？ 形成了一套原型链，所以说呢数它仍然是一个数组，它仍然可以用这里边的东西。 但是如果说你用到什么 push ， pop ，用到 sorts ，它就会变成它的它里边的东西，明白这意思吧？ ，这是对于数组的处理方式。
而由于种种原因，数组呢它是监控不到数组里边的属性的。 所以说，如果说你去做这么一件事儿，change first去改变数组的第一项，你去做这么一件事儿，它是监控不到的。 a r r 零给这个某一个下标，就是给某一个元素重新赋值，它监控不到，它是监控不到的。 比方说给它变成一百，你看吧，刷新，change first变没变？
它变了。 它数据肯定是变的，数据是跑不掉的。 ，的 a r r 是不是又变了一百？ 界面不知道，它不知道你改了，因此它就是什么意思？
它就监控不到你这个下标赋值，它监控不到的。 那么，那么怎么办？ 那这个怎么办？ 那还是可以用 set set 什么 a r r 哪个属性零这个属性重新复制为啥一百？
这样子它就能监控到了先举份儿字，它就能监控到了，就这么个意思。 这就是数组。 那如果说是这种情况？ 比方说这里是个对象，对象里边，name Monica。
我能不能这样子？ 它这样子能不能监控到？ 看着，AR 零第二 name 变成 Monica，它能不能监控到？ 这样子是可以的，因为什么？
因为这个对象它是响应式的，之前演示过？ 只要遇到对象，它是一定是响应式的，它会深度遍历。 它只是监控不到啥？ 它只是监控不到直接给数组某一个下标复制，像这种它监控不到。
但是，对数组里边某一个对象的东东西复制，它仍然可以监控到。 它只是监控不到一个对一个下标直接复制，明白的意思吗刷新，先几份儿看是不是可以监控到？ 就这么个意思。 这就是 observer 它做的事情，它做的事情说来说去，这里说了那么多细节，说来说去就只有一件事儿，它把一个普通的对象。
让它的所有的属性尽量的都变成一个响应式的，读取属性、改变属性可以收到通知。 如果说你要增新增属性或者是删除属性的话，你要用它特有的方法才能完成这是针对那个 observer 就讲完了。 那么你面你可以看一下这个文档，面试的时候，你可以组织一下自己的语言，把这个意思说到，按照这个文档把这个意思说到。 你不要去背，这个文档你背不住的。
这是 observer 做的事先看下一个叫Deep，本篇呢反正是不是很好讲？ 一是不好讲，二是呢不好理解，东西我讲比较深。 Deep这个是啥？ 你看前边，他把它变成了这个东西了。
那你说他Getter的时候要做啥？ 要做啥？ 你说他要做啥？ 那Setter的时候要做啥？
要做啥？ 有人说Setter很简单，我重新运行Render，那运行哪一个组件的哪一个Render？ 来吧，来吧，来吧！ 实际上它就是一个函数。
我这里就简单写一下。 现在，现在你写来，你来填空。 这是一个设置函数，它给我传了一个新的值。 来吧，你说这里要跟你，比方你要运行 render 吧？
运行 render 函数，那你说怎么运行？ 来吧，你不可能直接写个 render 吧？ 哪个 render ？ 有这么多组件，每个组件都有 render，你要运行哪个组件哪个 render？
根本就不知道。 而且它真的是运只运行 render 吗？ 说了，响应式的，核心目标是什么？ 设置，当数据变化的时候，会运行某一些函数，它不一定是一个函数，它可能要运行多个函数。
为什么？ 比方说，我有一个 render 函数的是，就是我有一个 render 函数要用到了一个响应式数据，还有一个 watch，还有三个 watch，也用到了这个数据。 那么这个数据变化，你不得都得运行吗？ 比方说有三个 watch 都用了这个数据，那你这个数据变化是不是要运行 render？
要运行它，要运行它，要运行它，要运行一些函数？ 那到底运行哪些函数？ 你根本就不知道。 那么怎么来解决这个问题？
这个问题要靠 deep 来解决。 就是你读属性的时候到底要做啥？ 属性变化的时候到底要做啥？ 这个问题，它啊解决不了，它只是负责把它变成这种格式。
至少我能知道有知，我能做事儿了，但是做啥我不知道。 那么这个问题要靠 deep 来解决，它怎么解决？ deep 的含义叫做 dependency，表示依赖的意思。 它会，它是这个样子的。
view ，它在把它变成响应式对象的时候，就它这一步，它把它变成响应式对象的时候，它会对每一个属性、对象本身、数组本身创建一个 deep 实例。 啥意思？ 这啥意思？ ，用这种。
方式讲吧，比方说有一个对象，a为一，b为二，c呢是一个数组，数组里边一二三，数组，d呢又是一个对象，对象里边有a为一，b为二，看着，把这个对象交给observer，交给我observer之后，它是不是变成一个响应式数据了？ 编程响应式数据过后，它会不会每一个需要响应的地方添加一个 deep 对象？ deep 对象一会儿要干？ 一会儿再说。
它会添加哪几个？
首先这个对象它会有一个 deep，它会有一个 deep，这个属性它会有个 deep，都不一样的，它们都是不同的对象
然后这个属性有一个 deep，这是一个数组，数组里边就只有一个 deep，它除非它的属性是对象，那么对象里边又要有 deep，但是如果说不是对象的话，那么就是数组本身有一个 deep。 要这叫宿主本身。 那么D？ 它是一个对象，它本身有个dep。
然后，有一个属性，还有个dep，属性B有个dep
这dep是干嘛的？ 它就要它就在观察，它就在看到底是谁用到了我，就这么个意思。 它是来做依赖收集的。 它在做两件事情：一个是记录依赖，就谁在用我； 第二个是派发更新，就是我变了，我要通知谁？
它有两个事情要做。 所以说，当读取响应对象的某一个属性的时候，它就会记录依赖。 有人，这个人用到了我。 当改变某一个属性的时候，它就会派发更新。
那些用我的人听好了，我已经变了。 说 get 的时候，他在用他的用这个属性的时候，他会记录依赖； set 的时候，他会派发更新。 明白这意思吧来看一个实际的一个效果。 其实这个例子，就已经能能够很好的说明这一点了。
这个。 最终会成为什么？ 是不是成为 render ？ 是不是会成为 render 函数？
那么这个 render 函数里边是咋写的？ 这个 render 函数里边就这样子写的。 render 函数，简单写一下个伪代码。 render 函数返回什么？
返回一个 h 啊 div div 里边有啥？ ，就是你看模板也要看它的本质是啥？ 本质是不是就是 render？ div 里边有很多子元素，第一个子元素是啥？
h 。 什么 h 一 h 一里边用是啥？ 是这个用到了？ 里边是一个字符串，它的子元素是一个字符串，字符串里边叭写一大堆。
然后，这里有一个什么 obj 点 a，是不是这个东西就跑这儿来了？
那么说明是不是这个函数它用到了它？ 就这个意思。 那么它就会进入一代，谁用到了我？ 人就用到了我，明白这意思吧所以说你看这个模板，你应该怎么看？
就是我这个模板中用到了谁？ 用到了这个 a。 用到了这个b？ ，我要把模版渲染出来。
渲染这个模版的过程中，是不是要必须要有a，必须要有b？ 那么也就是说，这个render函数它用到了什么？ 用到了a，用到了b。 就认为，对于属性a，对于属性a，它记录了一个依赖，谁依赖我render函数？
对于属性b，它又记录了一个依赖，它就render函数用到了我。 那么画成这个格式的话，就是这样子。 ，看着，你看。 它会怎么来记录？
把换个行，换个行，假设这里还有一个属性，假设这里还有一个属性 k 等于三，？ ，这里的加个八分 change， change。 k，好，这里，给它注册个事件，click k加加来看吧。 的模板中用到了，这里还有个k，等于三。
在模板的渲染过程中，它要用到什么数据？ 它首先要用到obj，你看是不是读取obj？ obj的get是不是会运行？ 看，get是不是会运行？
只要get一运行，它就会记录一代，它就会记录。 ，原来这个obj里边是不是有个dep？ 对，不会记录有一个东西，谁 render，他在依赖我，依赖这个 obj那么这个 obj 里边有个一 a 等于一，他是不是在用 a？ a 是不是有 yes 也是个属性？
它里边也有个带，它会记录，有个方法 render，他在用到了我，看见没？ 他就会记录下来。 比如说 get get 运行的时候会做什么事情，就会做这件事情，他会记录谁在用我？ render 在用我那么哦这里应该在这儿，这才是代码啊那么这个 o b j b 是不是又来记录，又读到 o b j 了？
是不是又要记录 o b j ？ render 它用了 o b j， render 已经记录了，它就不会再记录了，不会重复记录。 它这里是一个列表，它不是说记录一个函数，因为有可能还有别的在用它，比方说还有个 watch ， watch 函数是不是也有可能会 watch 的时候运行一个回调函数？ 回调函数里边是不是也会也有可能会用到它？
因为它可能有很多东西依赖它，只不过最常见的是 render 。 这里就说 render接着往下看。 ，接下来这个代码是没有运行的，在渲染的时候是没有运行的，是要点击过后才运行。 渲染的时候是不会运行的，所以说这个东西不直接忽略事件里边的东西，直接忽略这里在循环 arr？
那么这个 arr 里边是不是有 depth？ ，这里换个行，这个 lr 是不是有 depth？ 那么这个 depth 里边它是不是也要记录 render那么下边？ 循环这个，这个就不说了。
循环，然后这边就全部改成数字，得了，改成数字。 把这个问题说清楚。 一，一，change first，这个不要了然后接下来继续往往继续往下看，下面那个k用到了k吗？ 有没有用到 k？
并没有用到 k，它要点击过后才会使用 k 。 渲染的时候，只看渲染的时候，渲染的时候需要 k 吗？ 不需要。 说 k ，它的 depth 呢是没有记录任何东西的。
整个过程就这样子，它变成这个样子了。 于是，将来去改变的时候，比方说我改变了调用了宿主的铺洗方法，是改动了宿主，改动了宿主，它就会重新运行 render，改动了这个 a 也会重新运行 render。 那么删除这个 a，删除这个 a 的时候，它触发的是这个。 触发的是个 OBJ OBJ，它会也因为之前记录了这个轮转，所以它也会运运行轮转？
它添加了这个 B 过后，添加了这个 B 过后，那么它触发的也是这个 OBJ 的轮依赖，那么它也会运行轮转，叫派发更新。 看，再看这张图，get 的时候记录依赖，set 的时候，它不一定是 set ，有可能是用 set ，用 delete ，或者是用数组的 push ，它都会派发更新，明白这意思吧？ 所以说才能得到，看着。 删除A，刷新。
删除A，它能收到通知，因为它重新运行了Wend。 重新运行Wend是不是就重新生成虚拟多模数？ 那么添加B是不是也会触发这个重新运行？ 当然了，如果说改动A，那毫无疑问，没问题。
比方说刷新，改动A，A等于三，也不，VMOBG，A等于三，是不是也可以？ 那么它就会触发这个Wend。 触发这个依赖，在这里触发派发更新，它也会运行render，它就这么一个意思，就它就起这么一个作用，它是用来记录的同样的，改动宿主啊resource，resource的时候是不是它触发了个宿主的render，触发这个宿主的依赖派发更新，那么就会运行render现在切几k，改变k的时候看会不会运行，改变k有没有运行，并没有运行，但是有没有改变k肯定是改变了，数据肯定是变了。 你看k是不是变成十一了？
千级 k ，再来再点了几下，也看一下 b m 点 k 是不是十五了？ 数据变了，但是，由于 k 里边它没有收集到这个依赖，就是说 render 它并不依赖这个 k，就是我的界面并并不上不用不到这个 k，所以说，它就不会触发界面更新。 那么这样子，是不是为了提高效率的？ 收集我要用到的东西，跟我无关的东西，你变化就变化了，跟我没关系。
注意，它不一定是 render 函数，它有可能是 watch，它可能是别的东西，都是这样子的
就这个函数里边用到了什么？ 只有用到的东西变了，我才会触发更新。 ，这是，这是 step 它的作用。 那么这里，我有一个小的问题，问。
这个问题，它不一定不是那么好看得到，看得到这个效果。 我就问这么一个问题：，我这里没有写这句话。 当我点击这个按钮的时候，给对象添加了添加了一个一添加了一个属性 b。 会不会重新渲染？
会不会重新渲染？ 你回答一下，会不会？ 会，注意，是会的。 有的说那就怪了，我这个界面上没有用到B，你添加一个B跟我有啥关系？
是，但是他没办法，他没有办法，为什么？ 你看，界面上虽然没有用到B，它有没有用到OBJ？ 有没有用到OBJ？ OBJ是不是有一个depth？
记录了一个 render？ 当你往一个 OBJ 加一个属性的时候，它触发的是谁？ 触发的是它的 render，触发的不是 B 的。 它出现在 B 都没存在，不存在，它根根本就不可能收集一的。
所以它触发的是啥？ 触发的是它的，明白这意思吧？ 所以说，仍然会运行。 来怎么来证明这一点？
因为我现在你也看不到？ 看不到这个效果。 我现在界面上没有 B 了，所以看不到这个效果。 那怎么来证明这一点？
看着，可以用这种方式来证明。 我讲的很细，这一块。 就希望，你了解的更加深入一点。 把它写成是轮带函数，就非常简，看得非常清楚了。
输出一个轮带，然后返回来是什么？ 返回来就是 h ，就返回一个 h 一元素吧。 ，返回还是返回一个 d i v 吧。 d i v 里边有两个子元素，第一个子元素是一个 h 一， h 里边显示啥？
显示的是 o b j o b j 点 a 等于 o b j 点 a，它只显示 a，它不显示 b。
然后，下边呢有一个
按钮 button，按钮的文字呢是 add d，然后呢给个按钮注册一个事件 on click 。 其实我就把模板的代码写到这儿来了，写一段。 点击的时候我干嘛？ 我要去给它加一个属性 b，怎么加？
this set 哪个对象？ this obj？ 从我这个对象里边加一个什么？ 加一个属性，哪个属性？
d 值是什么？ 就是一、二、三吧你看我加的属性是 b，我渲染的时候有没有用到 b？ 没用。 你看，obj 是哪地方？
这个是要 this 的 obj 啊是不是有用的？ 为什么？ 就这个原因？ 因为它虽然没有依赖 b 的，它是依赖的 obj，而你加属性的时候，它触发的是 obj 的更新？
这一块儿，所以说为什么吴优他建议你不要去随便都用这个 set 、 delete ，不要去用这些东西？ 不要去用这些东西。 那么，比方说，那么比方说是一样的道理。 如果说它有有一个属性c，那我这里把属性c删除了，它也是要也是要发生变化的。
删除属性c，虽然它没有用到属性c，删除属性c，你看是不是也有人的？ 它也要重新运行？ 但是我改变k就不会。 This k。
加加，刷新，改变k是不也没有重新运转？ 所以说我又建议你了，就不要去尽量不要，除非迫不得已，不要去用这些玩意儿。 应该，你如果说你一开始一开始没有c呃，一开始没有b，后来要有b，那一开始把b定义出来，那它变成响应式的，哪怕你该定义为大号都行？ 那至少这个属性是响应式的？
那以后往往给b赋值了，就不用用这种set方式了，就直接给它赋值？ 那么这样子，你就它就知道了。 我这个界面上有没有依赖 B？ 它只会触发 B 的更新，它就不会触发这个 OBJ 的更新了。
所以说建议不要去用这些东西，会影响效率的那么这是关于这个 D E P 它要做的事情。 你看这个是一年的，这是它是非常关联非常紧密的。 而不是 REF ，负责把它变成 Getter Setter，然后，同时就为每一个响应对象、每一个属性、每一个数组给它加上一个 D E P，都是不一样的 D E P。 那么，当他读取对象、读取属性、读取这个宿主的一些东西的时候，他就会记录，有东西在用到我。
将来我变化的时候，我就会通知这是dap。 接着看下一个，watcher。 他又是接着上面的问题，那问题又来了：dap他怎么知道是谁在用我？ 这个就是非常神奇的地方了。
他怎么知道是谁在用？ 那么，那来看吧。 那你现在写。 现在有一个，现在你在用一个就是 get getter？
你在写一个 get 函数，因为 Vue 它代码它也是人写出来的，它不是神，它也不能改变 JS 的基本逻辑。 现在有一个函数 get，请问你怎么知道谁在调用这个函数？ 换句话说，谁在使用这个属性？ 你怎么知道？
你在这个函数里边？ 换句话说，有一个函数，一个函数 method。 你在这个函数里边，你怎么知道是哪个函数在用你，在调用你？ 你怎么知道？
你怎么知道是 run 的函数在调用你？ 还是别的函数？ 因为它不一定是 run 的，有可能是别的函数。 你怎么知道？
那怎么知道？ 我也通过一个巧妙的办法叫做 watcher。 他怎么来做的事情？ 这个事情，当某个函数的执行过程中用到了响应式数据，那么响应式数据它就必须要知道是谁在用自己，是 run 在用自己，还是用别的函数在用自己？
怎么来解决这个问题？ 你就不能直接执行 render 函数，这个函数你就不能直接执行了。 比方说你一个 render 函数里边用到了这个一个属性，这个属性里边，比方说一个属性，它里边有个 get get 方法，比方说这个属性的 obj.点 a 的 get 方法。 那么比方你用到了这个 obj. a，是不是用到了这个 get 方法？
你如果说直接调用 render 函数，直接去调用它，你是不可能知道的。 这个函数里边是不可能知道是哪个函数在用自己的。 那怎么办？ 它是通过一个 watcher 东西。
你必须要把这个函数交给谁？ 交给 watcher，怎么做？ 有一个 watcher ，你把这个函数 render 函数给他，就这个意思。 让 watcher 是帮你做这件事情，不然的话你肯定是不知道的。
那他为什么 watcher 就给知道了？ 就这个 watcher 本，对于开发者而言，其实就是平时用到那个 watch 函数，就是它的内部就会创建一个 watcher ，一个观察者那它怎么是怎么来做的？ 它是这样子的。 Watcher，在执行这个函数之前，你不是给它了一个函数吗？
你给它一个 render 函数，给它 watcher，它不会立即执行。 它执行之前，会设置一个全局变量，比方说 current， watcher，它会等于 this，表示我当前这个 watcher 给一个全局变量，是全局的。 你可以认为，当然它不是在 window 里边，你可以认为它在 window 里边就是全局的，表示。
接下来再执行你，好，再执行我，然后，再去运行你给它的轮转函数，当然不一定是轮转函数，可能别的函数再去运行轮转函数
在运轮转函数的运行期间，它是不是里边就里边就会用到一些属性？ 属性里边是什么？ 属性里边就是运行 get 方法？ 会运行属属性里边的 get 方法，get 方法是不是要收集依赖？
收集一代的，它用的是什么收集的？ 用的是 dep 这个对象。 之前说过，dep 它用来收集一代的，它里边有个函数叫 depend，它通过它来收集一代的。 在这个函数里边，它是不是可以检查这个全局变量？
它一检查，原来有一个 watcher 在这儿，说明，哪个在用我，哪个在用我这个属性，是不是就是这个东西？ 它就会把这个 watcher 记录下来等到这个 render 运行完了过后，它才会把这个 watcher 清空。 ，基本逻辑是这样子。 ，清空，因为它就保证了我这个 render 函数在运，就是我给它的函数在运行的过程中，它能够收集到从哪里收集，就是通过这个全局变量收集。
所以它这个基本逻辑变成这样子了：当读取一个属性的时候，那个 depth 对象，它就能够知道是某一个 watcher 通过检查全局变量，它就知道某一个 watcher 在用我。 那个 watcher 里面就记录了某一个函数？ 比方说 render 函数要记录在里边。 等我到时候派发更新的时候，我说我变了，告诉谁？
就找到那些所有用到我的watcher，有很多，有可能有很多用都用到这个属性了，不同的函数都可能会用到这个属性。 那么就告诉这些watcher我变了，那么这个watcher，最终它就会重新运行之前那个函数。 每个watcher里边对应一个函数，一个watcher对应one render，一个watcher呢对应一些自定义的函数都有可能。 所以说，那么它就它的基本逻辑。
其实，在的组件实例里边，每一个组件，每个组件不都有一个render吗？ 每一个组件，它就有一个对应的 watcher。 怎么来证明这一点？ 下面分析，随便找个组件，随便找个组件，可以的。
可以的。 时间有点早，蒙体的输出一下 this，你看一下吧，watch，看没？ 这个 watcher 它对应到是谁？ 对应到的就是那个组件的 render 函数。
就是 render 函数，也就是说组件的 render 函数，它整个怎么一个流程？ 它会把这个 render 函数交给谁？ 交给这个 watcher。 render 函数交给谁？
交给这个 watcher，交给组件里面这个 watcher。 ，交给他，然后，由这个 watcher 去运行 render。 那么运行的过程中，是不是这个 render 里边用到了哪些属性？ 比方用到了 ob 点点 a，用 ob 点点 b，用到了一个数组。
那么这些属性里边，它是不是可以记录一下哪个 watcher 在用我？ 将来这个数据变化的时候，它就会通知这个挖圈。 这个挖圈里边是不是有个 render 函数？ 它就会重新运行 render，就这么。
它是用这种方式来处理的。 所以挖圈首先会把 render 函数运行一次来收集依赖，怎么运行就这种方式来收集依赖。
然后，于是，在那些 render 中用到的响应式数据就会记录这个挖圈
将来数据变化的时候，它就会重新渲染。 重新渲染的过程中，其实又会重新记。 重新渲染是不是要重新用到别？ 可能比方有判断。
某一个数字是奇数的时候渲染这个界面，偶数的时候渲染另外一个界面，是不是渲染？ 那有可能一开始渲染的界面一，第二个是呢渲染的些界面二，那么它会重新运行渲染，那么会重新记录依赖。 那么这些是属于非常细的东西了。 但是知道，至少知道的整体流程就是 get 的时候记录的是谁，记录的是 watcher，派发更新的时候触发的是 watcher再看 scheduler，scheduler 就叫调度器，这就是啥意思？
你看，问个问题是一年的，还有什么问题要解决？ 那你想，如果说你看，像刚才那个 render 函数，有多少的有多少东西会记录它？ 是不是有很多？ 是不是有很多东西会记录它？
哪些东西会记录它？ 之前说过了，哪些东西？ ，首先它会记录吧，它里边有个 depth，它会记录吧？ 有逮捕，C倒是没有，ARR是不是记录它？
没了？ 现在至少有三个吧。 那如果说见面多了，那肯肯定有很多东西都会都觉得这个 random 函数用到了它。 那如果说有一段代码，我可能一段代码要改改变很多数据，是不是会导致这个 random 函数触发了很多次？
我改了A，又添加了一个属性B，又往一个数组里面加了一项，然后又从数组里面删了一项，又又给数组重新排序了，又给数组然后用 reverse 来了一个反转。 是不是都每一步都会导致 render 函数重新运行？ 它派发更新？ 那这样子运行是不是太频繁了？
那怎么办？ ，看它怎么办？ 它就靠靠一个调度器。 所以它怎么来做的？
比方说你用到属性 a b c d，那么 a b c 都会进入依赖，于是，我这个代码就会触发四次更新。 那这显然是不合适的！ 我最好的是等等你弄完了过后，我再去触发更新。 那怎么办？
那就最好的做法是这样子的：那个 watcher 它收到了派发更新的通知，就是你通知的时候通知谁？ 通知 watcher。 watcher 它不是立即执行那个 run 相应的函数，比方 run 的函数不是立即执行，而是把自己当前那个 watcher 交给一个东西叫调度器的东西。 这个调度器，它里边有个队列，你可以把它想象成数组。
它里边记它就记录了我现在要运行哪些 watcher。 为什么有多个？ 是因为有可能一个数据，比方说这个数据有可能有多个 watcher 都会用它，不一定是 render 函数，每个函数一个 watcher 吧，它不一定是 render 函数，有可能是别的什么函数，自定义的函数都有可能会用到它。 所以说，当它变化的时候，那么需要去执行不同的东西。
那么每一个都是一个 watcher，它所以说会需要维护一个队列。 这个队列里边，一个 watcher 它只会出现一次。 比方说这里运行了四四个赋值，这一句话会干？ 会让 watcher 把自己添加到这个调度器的队列。
但是，这个队列里边啊一开始没有，那就加进去了，它就往这个队列里边加了一个 watcher。 有可能队列里边还有一些别的 watcher 啊，那么现在就比方说当前这个 watcher 叫 watcher 三，它会加进去。
然后，第二步呢又给 b 复制了，那么又是一个 watcher？
那还是一同一个 watcher 都是 random 函数，同一个 watcher，但是呢发现已经在了，所以它不会重复加加入这个队列，现在不运行。 那么这个队列什么时候运行？ 调度器？ 它会把这个队列的执行啊放到微队列中。
它怎么放到的？ 它是通过一个工具方法叫 next take。 next take 里边， next take 这它是一个函数，它要做的事情很简单，就是你给它传一个函数进去， next take。 你给它传一个函数进去，这个函数它会被放到微队里。
它的代码其实非常简单，我写写一个它的核心代码就行了。 它的核心代码就是你给它传一个函数，它把这个函数呢用这种方式来执行。 Promise resolve then再用这种方式来执行，是不是这个函数跑到微队列里面去了？ 当然了，不同的它为了考虑兼容性，不同的浏览器，它的做法放到微队列的做法不一样。
这里有一个链接，你可以去看一下。 它的异步更新队列，它有可能它会检查，依次检查有没有 then 有没有 promise ，有没有这个东西，有没有这个东西？ 这个是 Node.js 环境里边，现在还没有学习 Node.js 可能。 如果说这些环都不支持的话，它就不能用微队列的，它只能用谁 timeout 了，就这么个意思。
他们会它是考虑兼容性，但是，就可以认为它就是一个 promise 放到微队列里边去了。 所以说，通过 watch 执行的函数，第一次立即执行，但是后续的派发更新过后的执行，就是异步的下面一个总体流程图。
## 首先原始对象，看这一块啊
## 首先原始对象
交给 observer，他会把它变成一个响应式对象，它具有 getter and setter那么这一步就完了。 等着，突然有一天有一个函数要执行，比方说的 render 函数，有个 render 函数要执行。 ，看不清楚。 render 函数，好，它执行的时候，它会不是立，它不是直接执行，它是交给谁？
交给 watcher。 来直接来进行执行，交给 watch 来执行watch 怎么执行的？ 它就是设置一个全局变量，然后再去运行这个函数。
然后于是，执行的过程中，它就用到了这个响应式对象里边的一些属性，所以说这个属性，它就被收集进来了
颜色不好调。 这个属性它就被收集进来了？ 那么就会记录这个属性，它用到了这个 watch，另外一个属性也用到了这个 watch。 还有一些对象用到这个 watch，还有一些数组也用到这个 watch，它会记录下来这一步就完成了，好，界面就渲染出来了？
那么有一天点击按钮，或者是触发一些事情，改变了数据，数据变了，现在进入下一个步骤，现在数据变了，它就做派发更新。 刚才之前不是记录了吗？ 这个属性有有一个 watch 用到了我，它就告通知，我通知这个 watch 我变了哟，你要去搞定这件事情。 这个 watcher 怎么办的？
它不是立即执行这个函数，不然的话就会重复执行很多次，因为有可能很多数据都变，都不都要不停的变化。 它是把自己交给一个调度器，这个调度器它里边已经有了很多的 watcher 了，可能已经有一些 watcher 了。 那么调度器的作用就是把这个 watcher 啊添加到队列里边去，添加到队列里边。 而这个队列里边现在不会执行的，它会把这个队列的执行的过程呢交给这个 next tick，这个 next tick 里边也有可能一些别的函数。
那么这个 scheduler ，这个调度器，它就会把执行这个队列的，它会生成一个函数，就是执行这个队列的函数。 它把这个执行这个队列的函数，比方说这里，它就会交给 next take， next take 里边这些函数全是在微队列里边，通过 promise in 放到微队列里边去了。 因此，它会进行异步的。 将来，等你同步代码执行完了，那么它就会进入这个微队列，异步的去执行 fn 一、fn 二，按照顺序。
然后，执行这些东西，好，那么执行这个 watcher 的时候，是不是又运行了谁？
又运行了 run 函数，又回到之前了？ 执看，执行这个 watcher，又重新执行这个 watcher，重新执行 watcher，是不是又相当于是又运行了 run 函数？ 而 run 函数的运行过程中，是不是又用用到了响应式数据？ 又那么又重新收集一代，之前的依赖就取消掉了，现在重新收集一代，因为每一次渲染可能一代的东西不一样？
可能有判断，循环一代东西不一样，重新收集一代那么将来这个一代的数据又变化了，变化了又来，这时候走一个流程，循环往复，它就是这么一个过程。 如果说你能够把这样的一个详细的东西给它讲清楚的话，那你这个面试可能至少一半的时间就过完了，因为面试的时候也就差不多一个小时了，一半的时间就过完了。 那你想，你个面试总时长基本上是不变的，你能够把自己熟悉的东西、深入了解的东西、特别能够显示自己的能力的东西，你尽量说的长一点、多一点，占用的面试时间多一点。 是不是就把主动权放到自己手里边了？
面试官就没有多少时间来问你了！ 而且你把这个问题回答的这么详细，你要这么透彻，这面试官就会把直接把面试官吓到了！ 所以，我希望，还是能够尽量的底线，这是这一块。 那么这里两道题，测出题一有一个模板显示个message显示个obj a，好，这里呢一个cos加加 increase，然后呢这里一个点这个按钮，设置个对象的a等于一。
问你的是，点击这个按钮会不会导致界面渲染？ ，这数据在这儿，数据在这儿，会不会导致界面渲染？ 点这个按钮，所以不会，因为他根本就没有用到这个数据？ Call，所以它不会，它没有收集到这个依赖。
怎么来确定它会不会？ 其实我这里，我把这个模板呢给你手写成了一个 render 函数。 这样你看的更加清楚一点。 仍然还是我输出了一个 render，然后，div 两个 h 一 h 二，你看吧，h 一 h 二就手写变成了一个 button，各种事件，其实一模一样的，一模一样的，你就看这个模板就行了。
那么这里好处在于它可以会不会输出这个 render ，会不会输出 render？ 看到更加清楚一点。 那点击这个是没有这个 render 执行，因为它用的是无关的数据。 但这个就不一样了，因为模板东西是不是依赖这个 O BO B J？
是 OBJ OBJ 里边个 data 就会记录这个 render 函数。 所以说，当给这个 obj 的 a 设置一个属性一的时候，那么它是会运行的，运行扔到的，运运行扔到，没问题吧？ 那如果说我改一下这个代码，把设设置 b 为一，会不会运行扔到？ 也会。
为什么是我这里设置的是 b ？ 再看，刷新一下。 ，为什么我？ 设置 b 为一，我这里写的，我这下面 render ，其中用的是这个 render 。
设置 b 为一，是不是也会运行 render？ 尽管界面没有用到它？ 之前讲过了，当然了，一般来说，也面试的时候也不会考这么刁钻的题第二个测试题，看一下，同样的道理，我也把它写成这个 render 函数了，一模一样的，跟那个界面效果一模一样的。 H一里边有一些标题，A B CD用了A B CD四个数据，是不是都有依赖？
然后，对点击按钮调调用一个方法，这方法在做的事情，给A B CD重新赋值
但是A赋值之前，我使用了一个next tick。
注意，这个next tick，它它是暴露给开发者的，它通过这个this就是view的实例里边的一个方法叫next tick暴露给开发者
这个函数用起来非常简单，你传一个函数进去，它就把放到微队这边去执行，就这么个意思，没有什么特没有什么特别的魔法。 我干嘛？ 我通过 ID 来找到这个 H1 元素，然后，得到这个 H1 元素里边的内容。 那请问你输出啥？
点击这个按钮输出啥？ 输出啥？ 下面分析吧。 它一开始是啥？
一开始是不是一二三四？ 一二三四？ 一开始显显示是一二三四。
接下来点击这个按钮，点击这就触发这个函数？
点这个按钮的时候，干嘛？
## 首先往 V 对列里边是不是加了一个东西？
那个是 take，是不是我直接往 V 对列里边加了一个函数？ 把它叫做 f n 一。 那下面分析这个图，V 对列里边是加了一个函数 f n 一。
然后接下来干嘛？
接下来给 a 赋值，f 赋值是不是导致了数据变化？
一样的数据变化，一样的数据变化干嘛？ 它会是不是把？ watcher就要交给调度器，调度器呢就生成了一个把watcher添加到队列。 那比方说队列里边只有这个watcher，没确确实也没有别的watcher了。
然后，把这个watcher把这个队列的执行加通过next take是不是加到这个微队列里边？
所以说fn一过了，现在微队列里边又一个东西了，queue watchers。 那么这个watchers其实就是刚才那个watcher。
然后又给b赋值，b赋值的话是不是又往这里边加队列？
又往这里边加。 不好意思，这个队列里边只有一个watcher，已经有了？ 它就不会加进去了。 ，然后，给C赋值，给D赋值，好，那么都是都这些赋值，其实本质上都是往这个里边加，都是往这里边加然后，最后同步代码运行完了，接下来运行微队列，是不是FN一要先运行？
而运行FN一的时候，有没有重新渲染？ 是不是还没有执行这个watcher，还没发重，还没有重新渲染？ 因为只有执行watcher的时候，它会执行轮到重新渲染？ 所以还没有执行watcher，队列里边只有一个watcher。
还没有执行这个 watcher，所以说，它没有重渲染，所以说这个时候得到的是什么？ 得到的就是一二三四，fn一得到的就是一二三四。
然后，再去执行这个 watcher 时，那么这个时候界面才会变化，那么这个时候才会运行 render 发生界面变化？
你看一下吧，这里运行。 run dot 一开始渲染了一次？
然后千几欧，你看是不是一二三四？
然后再重新运行 run dot？
那如果说你这样的代码改一下，你代码稍微改一下，你把这个放下面了，那是不是就是得到了最新的值了？ 为什么？ 因为一开始改这几句话，是不是都会导致把 execute watchers 放到前面，放到队列前面，然后再放后边再放这个 f n 一，是不是再再放这个函数？ 那么运行的时候，是不是先运行这个 watcher？
运行 watcher 就是运行 render 重新渲染。 一渲染过后，然后再运行 fn 一，是不是就得到渲染之后的结果了？ 所以这个 next tick ，有的时候可以做什么事情？ 就是你改动了数据，你希望呢改动了数据过后得到一个按照新的界面，在新的界面上去做一些事情，比方说通过一些原生的多模操作啊去做一些事情，那么就可以用这个 next tick。
但是你一定要写到后边，你看一下，现在是不是可以了？ 那如果说写到这儿？ 写到这儿，是不是一样的？ 一样的？
第一个数据变了，加了这个 watcher，加了 watcher，是不是就加了维度的里面去了？ 加了维度的里面去了。 那么后续的这个堆叠里面已经有了，就不用再加了。 ，这加 watcher，然后呢加这个 fn，然后呢后面已经有了，它就不会加这个 watcher 了。
所以说还是一样的，是不还是一样的？ 这那个是这个。 那如果说这里，有的是面试题，为了考虑，这里。 这里再来一个 theta out 的，前面再来一个 theta out，输出一二三。
那么这个一二三是什么时候输出？ 那一定是最后，因为它是红队的？ 它是红队的，所以说一定是最后。 OK，好，那么这就是本篇的内容。
内容时间比较长，讲的也比较多，也比较深，需要慢慢下去，慢慢去消化。 如果说实在不行的话，那你至少，你要把这个东西能回答出来。 其实这个就是个简略图？ 渲染的时候用到了数据，数据的记录watcher，数据变化的时候通知watcher，watcher呢就是重新运行render，它就是个简略的图。
OK，那么这一课的内容就到这儿了。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-vue-master/frontend-interview-vue-master/04. 数据响应原理/课堂代码/test2.html`**

```markup
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Document</title>
  </head>
  <body>
    <div id="app">
      <h1>obj.a = {{obj.a}}</h1>
      <p>
        <button @click="$delete(obj, 'a')">delete a</button>
        <button @click="$set(obj, 'b', Math.random())">add b</button>
      </p>
      <ul>
        <li v-for="n in arr">{{n}}</li>
      </ul>
      <button @click="arr.sort(()=>Math.random()-0.5)">resort</button>
      <!-- <button @click="arr[0].name='莫妮卡'">change first</button> -->
      <button @click="k++">change k</button>
    </div>
    <script src="./vue.min.js"></script>
    <script>
      var vm = new Vue({
        el: "#app",
        data() {
          return {
            obj: { a: 1, c: 111 },
            arr: [1, 2, 3, 4],
            k: 3,
          };
        },
        mounted() {
          console.log(this);
        },
        render(h) {
          console.log("render");
          return h("div", [
            h("h1", `obj.a = ${this.obj.a}`),
            h(
              "button",
              {
                on: {
                  click: () => {
                    // this.$delete(this.obj, "c");
                    this.k++;
                  },
                },
              },
              "add b"
            ),
          ]);
        },
      });
    </script>
  </body>
</html>
```

**`frontend-interview-vue-master/frontend-interview-vue-master/04. 数据响应原理/课堂代码/测试题2.html`**

```markup
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Document</title>
  </head>
  <body>
    <div id="app">
      <h1 id="title">{{a}}, {{b}}, {{c}}, {{d}}</h1>
      <button @click="handleChange">change all</button>
    </div>
    <script src="./vue.min.js"></script>
    <script>
      new Vue({
        el: "#app",
        data() {
          return {
            a: 1,
            b: 2,
            c: 3,
            d: 4,
          };
        },
        methods: {
          handleChange() {
            this.a = 10;

            this.$nextTick(() => {
              var app = document.getElementById("title");
              console.log(app.innerText);
            });

            this.b = 11;
            this.c = 12;
            this.d = 13;
          },
        },
        render(h) {
          console.log("render");
          return h("div", [
            h(
              "h1",
              { attrs: { id: "title" } },
              `${this.a},${this.b},${this.c},${this.d}`
            ),
            h(
              "button",
              {
                on: {
                  click: this.handleChange,
                },
              },
              "change all"
            ),
          ]);
        },
      });
    </script>
  </body>
</html>
```

**`frontend-interview-vue-master/frontend-interview-vue-master/07. 你不知道的computed/课堂代码/test.html`**

```markup
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Document</title>
  </head>
  <body>
    <div id="app">
      <h1 v-if="showName">{{fullName}}</h1>
      <button @click="firstName='abc', showName = !showName">toggle</button>
    </div>
    <script src="./vue.js"></script>
    <script>
      var vm = new Vue({
        el: "#app",
        data: {
          firstName: "yuan",
          lastName: "jin",
          showName: true,
        },
        computed: {
          fullName: {
            get() {
              console.log("getter");
              return this.firstName + this.lastName;
            },
            set(val) {
              var parts = val.split(" ");
              this.firstName = parts[0];
              this.lastName = parts[1];
            },
          },
        },
        methods: {
          a() {},
          b(...args) {},
        },
      });
      console.log(vm);
    </script>
  </body>
</html>
```

**`frontend-interview-vue-master/frontend-interview-vue-master/05. diff/课堂代码/demo1.html`**

```markup
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Document</title>
  </head>
  <body>
    <div id="app">
      <ul>
        <li v-for="n in numbers" :key="n">{{n}}</li>
      </ul>
      <button @click="numbers.reverse()">翻转数组</button>
      <button @click="numbers.unshift(100)">头部插入</button>
    </div>
    <script src="./vue.js"></script>
    <script>
      new Vue({
        el: "#app",
        data: {
          numbers: [1, 2, 3, 4, 5],
        },
      });
    </script>
  </body>
</html>
```

**`frontend-vue-ssr-master/frontend-vue-ssr-master/09. nuxt-vuex/pages/login.vue`**

```markup
<template>
  <a-form
    id="components-form-demo-normal-login"
    :form="form"
    class="login-form"
    @submit="handleSubmit"
  >
    <a-form-item>
      <a-input
        v-decorator="[
          'userName',
          { rules: [{ required: true, message: 'Please input your username!' }] },
        ]"
        placeholder="Username"
      >
        <a-icon slot="prefix" type="user" style="color: rgba(0,0,0,.25)" />
      </a-input>
    </a-form-item>
    <a-form-item>
      <a-input
        v-decorator="[
          'password',
          { rules: [{ required: true, message: 'Please input your Password!' }] },
        ]"
        type="password"
        placeholder="Password"
      >
        <a-icon slot="prefix" type="lock" style="color: rgba(0,0,0,.25)" />
      </a-input>
    </a-form-item>
    <a-form-item>
      <a-checkbox
        v-decorator="[
          'remember',
          {
            valuePropName: 'checked',
            initialValue: true,
          },
        ]"
      >
        Remember me
      </a-checkbox>
      <a class="login-form-forgot" href="">
        Forgot password
      </a>
      <a-button type="primary" html-type="submit" class="login-form-button">
        Log in
      </a-button>
      Or
      <a href="">
        register now!
      </a>
    </a-form-item>
  </a-form>
</template>

<script>
export default {
  middleware: 'login',
  beforeCreate() {
    this.form = this.$form.createForm(this, { name: 'normal_login' });
  },
  methods: {
    handleSubmit(e) {
      e.preventDefault();
      this.form.validateFields(async (err, values) => {
        if (!err) {
          // console.log('Received values of form: ', values);
          const {userName, password} = values;
          try {
            const val = await this.$axios.post('/login', {userName, password});
            this.$message.success(val.msg);
            this.$store.commit('setUser', val.name);
            this.$store.commit('setLogin', true);
            const url = this.$route.query.url || '/home';
            this.$router.push(url);
            // console.log(val);
          } catch (error) {
            this.$message.error(error.msg);
          }
        }
      });
    },
  },
};
</script>
<style>
.login-form {
  max-width: 300px;
  margin: 0 auto;
}
.login-form-forgot {
  float: right;
}
.login-form-button {
  width: 100%;
}
</style>
```

**`frontend-vue-ssr-master/frontend-vue-ssr-master/10. nuxt-generate/nuxt.config.js`**

```javascript
export default {
  // Global page headers: https://go.nuxtjs.dev/config-head
  head: {
    title: 'nuxt-generate',
    htmlAttrs: {
      lang: 'en'
    },
    meta: [
      { charset: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { hid: 'description', name: 'description', content: '' },
      { name: 'format-detection', content: 'telephone=no' }
    ],
    link: [
      { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' }
    ]
  },

  // Global CSS: https://go.nuxtjs.dev/config-css
  css: [
  ],

  // Plugins to run before rendering page: https://go.nuxtjs.dev/config-plugins
  plugins: [
  ],

  // Auto import components: https://go.nuxtjs.dev/config-components
  components: true,

  // Modules for dev and build (recommended): https://go.nuxtjs.dev/config-modules
  buildModules: [
  ],

  // Modules: https://go.nuxtjs.dev/config-modules
  modules: [
  ],

  // Build Configuration: https://go.nuxtjs.dev/config-build
  build: {
  }
}
```

**`frontend-vue-ssr-master/frontend-vue-ssr-master/09. nuxt-vuex/nuxt.config.js`**

```javascript
export default {
  // Global page headers: https://go.nuxtjs.dev/config-head
  head: {
    title: 'nuxt-vuex',
    htmlAttrs: {
      lang: 'en'
    },
    meta: [
      { charset: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { hid: 'description', name: 'description', content: '' },
      { name: 'format-detection', content: 'telephone=no' }
    ],
    link: [
      { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' }
    ]
  },

  // Global CSS: https://go.nuxtjs.dev/config-css
  css: [
    'ant-design-vue/dist/antd.css'
  ],

  // Plugins to run before rendering page: https://go.nuxtjs.dev/config-plugins
  plugins: [
    '@/plugins/antd-ui',
    '@/plugins/axios'
  ],

  // Auto import components: https://go.nuxtjs.dev/config-components
  components: true,

  // Modules for dev and build (recommended): https://go.nuxtjs.dev/config-modules
  buildModules: [
  ],

  // Modules: https://go.nuxtjs.dev/config-modules
  modules: [
    // https://go.nuxtjs.dev/axios
    '@nuxtjs/axios',
    '@nuxtjs/proxy',
  ],

  // Axios module configuration: https://go.nuxtjs.dev/config-axios
  axios: {
    baseURL: 'http://localhost:3000/api'
  },
  proxy: {
    '/api/': {
      target: 'http://127.0.0.1:8080/',
      pathRewrite: {
        '^/api/': ''
      }
    }
  },

  // Build Configuration: https://go.nuxtjs.dev/config-build
  build: {
  },
  router: {
    middleware: 'init'
  }
}
```

**`frontend-vue-ssr-master/frontend-vue-ssr-master/08. nuxt-layout/nuxt.config.js`**

```javascript
export default {
  // Global page headers: https://go.nuxtjs.dev/config-head
  head: {
    title: 'nuxt-layout',
    htmlAttrs: {
      lang: 'en'
    },
    meta: [
      { charset: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { hid: 'description', name: 'description', content: '' },
      { name: 'format-detection', content: 'telephone=no' }
    ],
    link: [
      { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' }
    ]
  },

  // Global CSS: https://go.nuxtjs.dev/config-css
  css: [
    'ant-design-vue/dist/antd.css'
  ],

  // Plugins to run before rendering page: https://go.nuxtjs.dev/config-plugins
  plugins: [
    '@/plugins/antd-ui'
  ],

  // Auto import components: https://go.nuxtjs.dev/config-components
  components: true,

  // Modules for dev and build (recommended): https://go.nuxtjs.dev/config-modules
  buildModules: [
  ],

  // Modules: https://go.nuxtjs.dev/config-modules
  modules: [
  ],

  // Build Configuration: https://go.nuxtjs.dev/config-build
  build: {
  }
}
```

## 技术图示

![前端学习主线.png](/images/duiyi/0e5af1dc3ba1fbdd1826f4f047f5d0f3.jpg)

*前端学习主线.png*

![页面引导示意图.jpg](/images/duiyi/621e23aab1b7cf59f58672d4d63e9049.jpg)

*页面引导示意图.jpg*

![404.gif](/images/duiyi/3c4c2d3dd085.jpg.jpg)

*404.gif*

![页面引导示意图.jpg](/images/duiyi/c15934183eb5.jpg.jpg)

*页面引导示意图.jpg*

![前端学习主线.png](/images/duiyi/983916c540aa.jpg.jpg)

*前端学习主线.png*

## 相关资料

- 笔记.md
- README.md
- 笔记.md
- 笔记.md
- README.md
- README.md
- README.md
- README.md
- README.md
- README.md
- README.md
- 响应系统.md
- 响应系统.md
- 响应系统.md
- [package-lock.json](../../materials/frontend-interview-vue-master_frontend-interview-vue-master_11.%20%E4%BC%98%E5%8C%96_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_4.%20%E4%BF%9D%E6%8C%81%E5%AF%B9%E8%B1%A1%E5%BC%95%E7%94%A8%E7%A8%B3%E5%AE%9A_package-lock~ea205459.json)
- [package.json](../../materials/frontend-interview-vue-master_frontend-interview-vue-master_11.%20%E4%BC%98%E5%8C%96_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_4.%20%E4%BF%9D%E6%8C%81%E5%AF%B9%E8%B1%A1%E5%BC%95%E7%94%A8%E7%A8%B3%E5%AE%9A_package~30b138e7.json)
- [package-lock.json](../../materials/frontend-vue3-main_frontend-vue3-main_2.%20%E5%B0%B1%E4%B8%9A_03.%20API%E5%92%8C%E6%95%B0%E6%8D%AE%E5%93%8D%E5%BA%94%E5%BC%8F%E7%9A%84%E5%8F%98%E5%8C%96_vue3-app_package-lock~79ffe879.json)
- [package.json](../../materials/frontend-vue3-main_frontend-vue3-main_2.%20%E5%B0%B1%E4%B8%9A_03.%20API%E5%92%8C%E6%95%B0%E6%8D%AE%E5%93%8D%E5%BA%94%E5%BC%8F%E7%9A%84%E5%8F%98%E5%8C%96_vue3-app_package~a9c308eb.json)
- [package-lock.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_4%E6%97%A5%E6%8E%A2%E7%B4%A2vue%E5%8E%9F%E7%90%86%E5%AE%9E%E6%88%98%E8%AF%BE_%E8%B5%84%E6%96%99_2021.03.29_%E6%80%A7%E8%83%BD%E4%BC%98%E5%8C%96_4.%20vue%E7%9A%84%E6%80%A7%E8%83%BD%E4%BC%98%E5%8C%96_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_1.%20%E4%BD%BF%E7%94%A8%E5%86%BB%E7%BB%93%E5%AF%B9%E8%B1%A1_package-lock~9edfaaae.json)
- [package.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_4%E6%97%A5%E6%8E%A2%E7%B4%A2vue%E5%8E%9F%E7%90%86%E5%AE%9E%E6%88%98%E8%AF%BE_%E8%B5%84%E6%96%99_2021.03.29_%E6%80%A7%E8%83%BD%E4%BC%98%E5%8C%96_4.%20vue%E7%9A%84%E6%80%A7%E8%83%BD%E4%BC%98%E5%8C%96_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_1.%20%E4%BD%BF%E7%94%A8%E5%86%BB%E7%BB%93%E5%AF%B9%E8%B1%A1_package~3f9f0081.json)
- [package-lock.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_4%E6%97%A5%E6%8E%A2%E7%B4%A2vue%E5%8E%9F%E7%90%86%E5%AE%9E%E6%88%98%E8%AF%BE_%E8%B5%84%E6%96%99_2021.03.29_%E6%80%A7%E8%83%BD%E4%BC%98%E5%8C%96_4.%20vue%E7%9A%84%E6%80%A7%E8%83%BD%E4%BC%98%E5%8C%96_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_2.%20%E4%BD%BF%E7%94%A8%E5%87%BD%E6%95%B0%E5%BC%8F%E7%BB%84%E4%BB%B6_package-lock~5027e68c.json)
- [package.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_4%E6%97%A5%E6%8E%A2%E7%B4%A2vue%E5%8E%9F%E7%90%86%E5%AE%9E%E6%88%98%E8%AF%BE_%E8%B5%84%E6%96%99_2021.03.29_%E6%80%A7%E8%83%BD%E4%BC%98%E5%8C%96_4.%20vue%E7%9A%84%E6%80%A7%E8%83%BD%E4%BC%98%E5%8C%96_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_2.%20%E4%BD%BF%E7%94%A8%E5%87%BD%E6%95%B0%E5%BC%8F%E7%BB%84%E4%BB%B6_package~6090d984.json)
- [package-lock.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_4%E6%97%A5%E6%8E%A2%E7%B4%A2vue%E5%8E%9F%E7%90%86%E5%AE%9E%E6%88%98%E8%AF%BE_%E8%B5%84%E6%96%99_2021.03.29_%E6%80%A7%E8%83%BD%E4%BC%98%E5%8C%96_4.%20vue%E7%9A%84%E6%80%A7%E8%83%BD%E4%BC%98%E5%8C%96_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_3.%20%E9%9D%9E%E5%AE%9E%E6%97%B6%E7%BB%91%E5%AE%9A%E7%9A%84%E8%A1%A8%E5%8D%95%E9%A1%B9_package-lock~a13fe60f.json)
- [package.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_4%E6%97%A5%E6%8E%A2%E7%B4%A2vue%E5%8E%9F%E7%90%86%E5%AE%9E%E6%88%98%E8%AF%BE_%E8%B5%84%E6%96%99_2021.03.29_%E6%80%A7%E8%83%BD%E4%BC%98%E5%8C%96_4.%20vue%E7%9A%84%E6%80%A7%E8%83%BD%E4%BC%98%E5%8C%96_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_3.%20%E9%9D%9E%E5%AE%9E%E6%97%B6%E7%BB%91%E5%AE%9A%E7%9A%84%E8%A1%A8%E5%8D%95%E9%A1%B9_package~4a3c66e3.json)
- [package-lock.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_4%E6%97%A5%E6%8E%A2%E7%B4%A2vue%E5%8E%9F%E7%90%86%E5%AE%9E%E6%88%98%E8%AF%BE_%E8%B5%84%E6%96%99_2021.03.29_%E6%80%A7%E8%83%BD%E4%BC%98%E5%8C%96_4.%20vue%E7%9A%84%E6%80%A7%E8%83%BD%E4%BC%98%E5%8C%96_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_4.%20%E4%BF%9D%E6%8C%81%E5%AF%B9%E8%B1%A1%E5%BC%95%E7%94%A8%E7%A8%B3%E5%AE%9A_package-lock~e4fdd4b0.json)
- [package.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_4%E6%97%A5%E6%8E%A2%E7%B4%A2vue%E5%8E%9F%E7%90%86%E5%AE%9E%E6%88%98%E8%AF%BE_%E8%B5%84%E6%96%99_2021.03.29_%E6%80%A7%E8%83%BD%E4%BC%98%E5%8C%96_4.%20vue%E7%9A%84%E6%80%A7%E8%83%BD%E4%BC%98%E5%8C%96_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_4.%20%E4%BF%9D%E6%8C%81%E5%AF%B9%E8%B1%A1%E5%BC%95%E7%94%A8%E7%A8%B3%E5%AE%9A_package~2e69a04f.json)
- [package-lock.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_4%E6%97%A5%E6%8E%A2%E7%B4%A2vue%E5%8E%9F%E7%90%86%E5%AE%9E%E6%88%98%E8%AF%BE_%E8%B5%84%E6%96%99_2021.03.29_%E6%80%A7%E8%83%BD%E4%BC%98%E5%8C%96_4.%20vue%E7%9A%84%E6%80%A7%E8%83%BD%E4%BC%98%E5%8C%96_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_5.%20%E5%BB%B6%E8%BF%9F%E8%A3%85%E8%BD%BD_package-lock~af9771ff.json)
- [package.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_4%E6%97%A5%E6%8E%A2%E7%B4%A2vue%E5%8E%9F%E7%90%86%E5%AE%9E%E6%88%98%E8%AF%BE_%E8%B5%84%E6%96%99_2021.03.29_%E6%80%A7%E8%83%BD%E4%BC%98%E5%8C%96_4.%20vue%E7%9A%84%E6%80%A7%E8%83%BD%E4%BC%98%E5%8C%96_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_5.%20%E5%BB%B6%E8%BF%9F%E8%A3%85%E8%BD%BD_package~76c3aabb.json)
- [package-lock.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_4%E6%97%A5%E6%8E%A2%E7%B4%A2vue%E5%8E%9F%E7%90%86%E5%AE%9E%E6%88%98%E8%AF%BE_%E8%B5%84%E6%96%99_2021.03.29_%E6%80%A7%E8%83%BD%E4%BC%98%E5%8C%96_4.%20vue%E7%9A%84%E6%80%A7%E8%83%BD%E4%BC%98%E5%8C%96_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_demo_package-lock~3dc62a2b.json)
- [package.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_4%E6%97%A5%E6%8E%A2%E7%B4%A2vue%E5%8E%9F%E7%90%86%E5%AE%9E%E6%88%98%E8%AF%BE_%E8%B5%84%E6%96%99_2021.03.29_%E6%80%A7%E8%83%BD%E4%BC%98%E5%8C%96_4.%20vue%E7%9A%84%E6%80%A7%E8%83%BD%E4%BC%98%E5%8C%96_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_demo_package~ed02cd19.json)
- [package-lock.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20Vue%E5%85%A5%E9%97%A8%E5%88%B0%E5%AE%9E%E6%88%98%E6%9D%83%E5%A8%81%E5%BC%80%E5%8F%91%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E6%BA%90%E7%A0%81_19.%20%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2_news-app_package-lock~2b1faea6.json)
- [package.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20Vue%E5%85%A5%E9%97%A8%E5%88%B0%E5%AE%9E%E6%88%98%E6%9D%83%E5%A8%81%E5%BC%80%E5%8F%91%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E6%BA%90%E7%A0%81_19.%20%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2_news-app_package~2e05907a.json)
- 2022.08.05__vue笔面试学习指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[v-model](/2026/12/05/duiyi/1777-interview-m08-003/) ｜ 下一篇：[diff](/2026/12/05/duiyi/1779-interview-m08-005/) ➡️ ｜ 返回模块 ｜ 所属合集
