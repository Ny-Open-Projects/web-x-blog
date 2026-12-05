---
disableNunjucks: true
title: "你不知道的computed"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "08 vue"]
---

# 你不知道的computed
> **合集**：笔面试专题 ｜ **模块**：08 vue ｜ **阅读**：约 30 分钟 ｜ **篇目**：1781 / 2037

**导语**：面试题——computed 与 methods 的区别。**标准浅答**四点（属性调用/可赋值/无参/缓存）人人会；**深入回答拿高分**：**computed 在 beforeCreate 时处理——为每个计算属性创建 watcher（lazy: true 不立即执行、value 缓存结果、dirty 标记脏值）+ 代理挂载实例；依赖变化两步走（计算 watcher 只置 dirty、组件渲染时发现脏才重算）**。

## 本篇路线

- **步骤课两目的**：①**惊艳面试官**（深入回答可能把他吓到）；②**训练思维**——精妙设计的思路融入血液，将来遇到复杂问题有启发
- **标准浅显回答（computed vs methods）**：
  1. **computed 当属性读、methods 当方法调用**
  2. **computed 有 getter/setter 可赋值**（fullName 赋值用空格分割：左边给 firstName、右边给 lastName）；**方法不能赋值**
  3. **computed 无法接收参数（getter 无参）；方法可传任意多参数**
  4. **computed 有缓存**（多处使用 getter 只运行一次）；**方法每次调用都重新执行**
- **深入回答（原理）**：
  - **methods 的处理**：**循环遍历配置 methods 的每个属性 → 函数 bind(this=组件实例) → 复制引用到组件实例**——this 始终指向组件实例
  - **computed 的处理时机**：**beforeCreate 钩子时**（处理 data 响应式等一堆事情中包含 computed）
  - **流程**：
    1. **遍历 computed 配置，为每个计算属性创建一个 watcher**——**vm._computedWatchers 里保存**（打印 vm 可见）
    2. **watcher 传入的函数 = 配置的 get 函数**——**一运行 get 就收集依赖**（firstName/lastName 记录「计算属性的 watcher 在用我」）
    3. **与渲染 watcher 的区别：计算属性 watcher 不会立即执行——创建时 lazy: true（渲染 watcher lazy 为 false 立即执行首次渲染）**；**模板（渲染函数）没用到就不执行、用到时才执行**（**实测：模板没用时 getter 不执行但 watcher 已创建**）
    4. **代理挂载**：**Object.defineProperty(vm, 'fullName', {get, set})**——读实例的 fullName 走 watcher
    5. **get 流程**：**dirty 为 true（脏值）→ 运行 watcher（=getter）→ 收集依赖 + 结果存 watcher.value + dirty=false + 返回；不脏直接返回 value（缓存！）**
    - **value**：getter 运行结果，**初始 undefined**（延迟执行）；**dirty**：value 是否过时，**初始 true**
    - **巧妙点：收集依赖时不仅收集计算属性的 watcher，还收集组件的渲染 watcher**——**依赖变化两个 watcher 都运行**
  - **依赖变化两步走**：①**计算属性 watcher 先执行——只做一件事 dirty = true**；②**组件 watcher 重新渲染 → 又读到 fullName → dirty 为 true → 重算 getter → 存 value、dirty=false → 渲染**
    - **模板用多次 fullName：第一次脏重算，后面不脏直接返回 value——get 只跑一次=缓存**
  - **setter**：**特别简单——设置计算属性直接运行配置的 set 函数**
  - **有趣实验**：**v-if="showName" 为 false 时改 firstName——getter 没运行！**（**dirty 已被置 true，但组件重渲染时模板没用 fullName → 没运行 get；value 还是旧值、dirty=true；再切回显示 → 重新渲染用到 → 发现脏 → 才重算**）
- **答题关键三属性：lazy、value、dirty**——答上必拿高分

## 正文

### 一、标准浅显回答

**computed 与 methods 的区别**（一搜一大把、十个面试官九个半都期待这几点）：

1. **computed 作为计算属性、当属性来读**；**methods 当成方法来调用**
2. **computed 带 getter/setter，可以赋值**——fullName 赋值时**用空格分割**：左边给 firstName、右边给 lastName；**方法不能赋值只能调用**
3. **computed 无法接收参数**（getter 没参数）；**方法可以传任意多个参数**
4. **computed 有缓存**——**模板里多处使用 fullName，getter 只运行一次**；**方法每次调用都重新执行**

**听不懂深入原理，至少把这几点答出来**——入门阶段就该会的。但**要惊艳面试官就得深入**。

### 二、深入：methods 与 computed 的处理

**methods 的处理特别简单**：**循环遍历配置里 methods 的每个属性 → 把函数 bind(this=组件实例) → 复制函数引用到组件实例**——函数里 this 始终指向组件实例。

**computed 在 beforeCreate 时处理**（处理 data 响应式等一堆事情中包含它）：

1. **遍历 computed 配置的每个属性，为每个计算属性创建一个 watcher**——**保存在 vm._computedWatchers**（打印组件实例能看到 fullName 对应一个 watcher）。**watcher 传入的函数就是配置的 get 函数**——**一运行 get 就收集依赖**：firstName/lastName 都记录「计算属性的 watcher 在用我」；**依赖一变重新运行 watcher**
2. **与渲染 watcher 的区别：计算属性的 watcher 不会立即执行**——**创建时配置了 lazy: true**（**渲染函数的 watcher lazy 为 false——立即执行做首次渲染**；打印对比可见）。**为什么**：**模板（就在渲染函数里）没用到它就不执行、用到时才执行**——**实测：模板没用 fullName 时 getter 不打印，但 watcher 已经创建了**
3. **代理挂载**：**Object.defineProperty(vm, 'fullName', { get, set })**——**读组件实例的 fullName 实际走 watcher**
4. **get 的流程**：**先检查 watcher.dirty 是否为 true（脏值=value 已过时）**——**脏 → 运行 watcher（=运行 getter）→ 收集依赖 + 结果存 watcher.value + dirty 置 false + 返回；不脏 → 直接返回 watcher.value（缓存！）**
   - **value**：保存 getter 的运行结果——**初始 undefined**（延迟执行还没算）；**dirty**：**初始 true**（当前值 undefined，但它应该是 firstName+lastName——有问题）

### 三、依赖变化：两步走

**巧妙点**：**收集依赖时不仅收集计算属性的 watcher，还收集组件的渲染 watcher**——**依赖变化时两个都会运行**：

1. **计算属性 watcher 先执行——只做一件事：dirty = true**（其他啥都不做）
2. **组件 watcher 执行重新渲染 → 渲染又读到 fullName → 检查 dirty 为 true → 重新运行 getter 算出新值 → 存 value、dirty=false → 返回给模板**

**模板里用了很多次 fullName**：第一次发现脏值 → 算一次（收集依赖、dirty=false）；**后面发现不脏 → 直接返回 value——get 只运行了一次，这就是缓存。**

**setter 特别简单**：**设置计算属性时直接运行配置的 set 函数**——赋值 → 数据变化 → dirty=true → 组件重新渲染 → 又读到 → 重算。

### 四、有趣实验：v-if 隐藏时不重算

**模板里 v-if="showName" 控制 h1 是否显示 fullName**——**把 showName 置 false 再改 firstName：getter 没有运行！**

**分析**：①**计算属性 watcher 还是执行了——只把 dirty 置 true**；②**组件 watcher 重新渲染——但模板没生成 h1、没用到 fullName → 不运行 getter**；③**此时 value 还是旧值、dirty=true（脏了但没算）**；④**再点切换显示 → 重新渲染用到了 → 发现脏 → 重新运行 getter**（打印可见 getter 又执行、value 更新、dirty=false）。

**答题关键：一定要答出 watcher 和三个属性——lazy（延迟执行）、value（缓存结果）、dirty（脏值标记）**——这道面试题必拿高分。

## 本篇要点

- **浅答四点**：**属性调用 / getter+setter 可赋值 / 无参 / 有缓存**
- **methods**：**bind 实例后复制引用**；**computed 在 beforeCreate 处理——每属性一个 watcher（_computedWatchers）**
- **三属性**：**lazy: true（不立即执行、用到才算）/ value（缓存）/ dirty（脏值标记，初始 true）**
- **get**：**脏 → 重算+存 value+dirty=false；不脏直接返回 value**
- **依赖变化两步**：**计算 watcher 置 dirty；组件渲染发现脏才重算**——**模板没用就不算（v-if 实验）**
- **setter 直接运行配置的 set**

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

，上课之前，还是说一下。 无忧步骤这个步骤的课，主要有这么两个目的。 一个目的呢就是经验面试官，就是很多有的时候，面试官出了一个问题，这个问题，他并本身他并没有期待说你能够回答非常深入的答案，可能就是按部就班的回答就OK了。 ，但是，如果说你能够回答出来一个深入的答案的话，可能会把他吓到，有可能他自己都不会？
要提到这么一个目的，因为我希望，听了步骤的课，你是能够拿到的。 一定要去追求，有个好的起步，这是我的第一个目的。 所以说我讲的呢可能会比较深。 ，第二个点，我是希望，通过步骤的课，让呢对一个技术啊有一些深入的了解。
那么这个东西起什么作用？ 倒不是说你将来。 去用这个技术去写东西的时候，比方说你用五右写东西的时候，你会写出一些什么不一样的东西？ 有可能会，但是，大部分时候，它其实并不影响你后边的写代码，但是它会影响什么？
它会影影响你的思维，就对训练思维。 就是在五右的时候，你会看到五右在设计的时候，或者是些讲其他技术的时候，讲步骤也是类似的道理。 他在设计的时候，他会考虑到很多的问题，那么他怎么样用一个精妙的设计去解决这些问题的？ 尽管呢这些问题，你将来可能不会遇到，但是，通过这样的去去看别人的这种思路，对你会有所启发。
那么将来，它会形成你的，它会融入到你的血液里边儿。 将来如果说你遇到一些复杂的问题的时候，可能会对你有所启发，你可能会参照以前，吴又是这么做来解决这个问题的，那么我也可以用类似的方案。 那么这些东西，它是不是说一时半会能够看到效果的？ 它可能几年之后。
几个月之后，几年之后，当你突然有一天遇到某一个问题的时候，你会发现，这个问题，我以前是见过的，那么我能够想到一些方案来解决，这是起到这么一个作用。 其实最主要的作用，还是面向，这是最实用的作用。 因此，在听步骤的课的时候，我相信，我希望的不要有那么大的心理压力，轻松一点，你能够理解多少就尽量理解多少，因为我讲的本身就比较深，哪怕你步骤有这么多课。 哪怕你就对其中一两节课认真的听听懂了，那么到时候的时候，也发现有一个公司刚好没问到这个问题，那么你这个问题，就回可以回答出非常优质的答案，那么就在其他的面试中，这里边，能够脱颖而出，我希望呢能够达到成达成这么一个效果，因为毕竟是希望能够拿到一个，而不是仅仅简单的找到一个工作，？
本篇，讲这个。 Computed. Why talk about it? Actually, this, actually, this thing has nothing to do with your later development. Ah, you learn the introductory stage. Computed, you will use it. So, do you listen to this lesson? It has nothing to do with your development. But, because our interview questions have a very common problem for you, ah, is that he will ask you what is the difference between computed and methods. So, this answer, he may, ah, ten interviewers may have nine point nine. 他认为你都应该回答出这么几个点儿，那帮下面分析这几个点儿。
标准而浅显的回答，就是网上一搜到处适合的回答，就是 computed 呢作为计算属性，没设置呢当成方法来调用？ 读取 computed 的时候是把它当成属性来读的。 你看，这里呢有一个简单的例子，就是一个 first name 一个 last name 两个名字，然后呢 full name 是个计算属性，那么的它是两个名字的拼接。
然后，它知道计算属性，它也能够赋值，对它赋值
赋值的时候，我就把这个赋的值呢用空格分割，空左边的那个呢就是 first name，右边的那个就是 last name？ 非常简单，下面分析吧。 ，这是拼接出来的？ first name last name 拼接出来的。
拼接出来的话，我给他可以给他赋值。 ，赋值，赋值，赋值为啊积乘。 那么赋值的时候，他会把这个值呢用空格来分割，左边那一块呢就给 first name，右边那一块呢就给 last name。 你看。
非常简单。 那么这样一复制，它名字就变了？ 这是非常简单。 这个平时使用的时候，没有任何问题。
然后，这里有个修炼，就是否显示，它默认为 true 啊
然后，我点击这个按钮过后，可以把它变成 false，再点击一下，又会变变成 true
那么这个 h1 元素，它就会通过这个属性来决定是否要显示。 这个非常简单，就这个对于开发来讲的话，你会这些东西就 OK 了，就完全 OK 了。 因此，在回答的时候。 就是计算属性，可以当成属性来使用。
你看，是不是当成属性来使用？ 并不会有方法调用吧？ 它不会这样子写吧？ 这是这一个，第一个区别。
第二个区别，它是带有 getter setter 的，因此呢可以赋值，应该是赋值。 就对计算属性，刚才也看到，是可以对它这个 for name 来进行赋值的。 而方法的时候是不能赋值？ 方法你只能调用？
如果说 for name 注成一个方法的话，你是不能赋值？ 这是一个区别。
然后，computed，它无法接收多个参数，就是要读它的值的时候，它没有参数，getter是没有参数的，所以说你没法给没法给它传一个参数，但是方法是不是可以？
调用方法的时候就可以传任意多个参数？
然后，就是computed具有缓存，方法没有，就是说什么意思？
如果说我这里使用多个full name的话，那么这里的getter的时间实际上只运行一次，它是有缓存的，方法的话它不会有，因为方法的话。 它会每一次在这里呢调用的时候，它都会执重新执行一次？ 所以说，这是计算属性跟方法的一些显而易见的区别。 那么你如果说你回答这样的话，是肯定没有问题的。
就是说你这道这本篇听完了，你如果说实在听不懂，你至少能够回答出这么几个点，都是入门步骤就应该能够回答出来的。 但是，我还是希望呢能够去深入的回答，因为要达到一个惊艳面试官的目的。 那你要深入的回答的话，你就必须要去理解 computer 的深入的原理。 它到底是怎么回事儿？
那么我看一下下面的回答，一边给观察这个回答，一边，让理解更接近底层原理的回答。 那么这个回答里边，就会解释 computed 它到底是怎么做的，它怎么做出来的？ 其实有了前面的知识积累的过过后，你再看这个 computed ，其实并不难了。
## 首先你要回答，首先回答出来对 message 的处理，message 处理之前是不是讲过？
它特别的简单，简单的不得了。 它怎么回事儿？ 它就是。 去循环遍历的配置，你这里不是一个配置吗？
配置里边，可以配置一些 methods？ 它就循环遍历这个 methods 里边所有属性，比方说，这个方法，然后，b ，有一些参数，一些方法？ 它就循环遍历 methods 里面每一个属性，每一个属性是不是对应一个方形？ 它要做的事情特别简单，它就把这个方形啊放到哪儿？
放到这个无有实例里边去了。 你看 a b，放到实例里边去过后，然后把这个对应的方形。 使用一个方法叫 bind，知道这个方法吧？ 是绑定 this ，把这个 this 绑定为谁？
绑定为这个组件实例就完事儿了。 它没有什么别的特别的。 所以说，你先先把这个 message 的处理给它回答出来，因为对 message 的处理，跟 compute put 的处理呢是不一样的。 对 message 的处理非常简单，只要遍历它的每一个属性，将其每个属性对应的函数使用 bind 绑定当前组件实例，是不？
那么就是这样子的，函数里边的 this 始终指向当前组件实例，然后复制。 引用，复制这个函数的引用到组件实例中。 那么组件实例里边是不是可以通过这个 a 和 b 直接拿到这个方法？ 这个方法还绑定了 this 的？
这就那么这是没对这个 methods 的处理接下来就开始回答对 computed 的处理。 那么它会稍微复杂一点。 看它怎么来处理的。
## 首先回答时间，就对 computed 处 computed 的处理，是什么时候处理的？
什么时候？ 就是触发生命周期钩子函数 before create 。 之前讲生命周期是不是讲了？ Before create,过后，是不是要处理一大堆东西？
处理 data 变成响应式，还要处理那个 computed，它会做一系列的事情，其中就包含呢对 computed 的处理。 那么它到底是怎么处理的？ 下面分析，它会遍历 computed 配置中的所有属性，因为 computed 里边是不是可以配置很多的 comp 很多的计算属性？ 它会一个遍历。
那么拿到每一个属性过后，它会做什么事儿？ 对每一个属性创建一个 watch 对象。 那你看这个 watch 套字会用，watch。 那一个属性，比方说这里一个 for 类，它就对应一个 watcher。
怎么来知道这一点？ 其实可以，我这里呢打印出来了这个组件实例。 这个 Vue 实例其实本质上就是个组件实例。 你看，打印出来这个 VM，下面分析这个 VM 里边其实有东西的。
往下找，找这个 computed watchers，看到没？ 这里保存的是什么？ 保存就是每一个计算属性的 watcher。 你看 for 类里是不是一个 watcher？
还记得吗？ Watcher 用来干嘛的？ 它用来干嘛的？ 它是不是就是来传一个函数进去？
执行那个函数，收集依赖，然后只要依赖一变，是不是就会重新去执行这个函数？ 就这么简单。 这个 watcher，像之前的 render 不就是放到 watcher 里边的吗？ 它会为每一个计算属性创建一个 watcher，并且，它会传入一个函数，这个函数呢会收集依赖。
那么这个函数是什么东西？ 什么东西会传进去？ 其实就是个 getter。 就是配置这个 get 函数，就这个函数，不是 set ，set 不管，就这个 get 函数它会传进去。
有这个函，其实看它本质，就是把这个函数传到了 watcher 里边。 那么你想，一运行这个 get get 函数，是不是就会收集到依赖？ 那么就会 first name 和 last name 它们都会记录。 有一个 watcher 在用我，哪个 watcher ？
就是个计算属性的 watcher。 那么有于是有一天，当这两个属性变化的时候，是不是会重新运行这个 watcher ？ 就这么简单又来看，也继续看。 那么它继续又要怎么处理的但是这里有一点不一样了。
这个 watcher 函数非常功能非常强大。 这不分析源码的话，也不会详细的来说它。 但是，我这里介绍一下，简单介绍一下，和渲染函数不一样。 为计算属性创建的 watcher，它不会立即执行，就是它里边挂了一个什么了？
挂了一个 getter getter 函数，它不会立即执行的。 因为是 render 的函数，就是那个之前讲的那个 update components 那个函数传到 watcher 里边？ 就是更新组件的，它会立即执行来对主线进行第一次渲染，然后同时收集依赖。 但是 watcher 函数它并不会立立即执行，并不会。
有些说那不一不对？ 那我这里看到了这个 getter 函数，getter 输出一下，我这里看到 getter 不是立即执行了吗？ 那是因为。 模板里面用到了它。
如果说模板里面没有的它，你看一下它会不会执行？ 是不会执行？ 那不会执行这个 watcher 有没有创建？ 看一下，你看 watcher 是不是还是创建了？
所以这个 watcher 里面函数它不是立即执行的。 那么它到底是怎么执行的？ 马上来说，它不会立即执行，因为它要考虑到一个计算属性，那是不是在模板里面用到了？ 如果说模板里边没有用到的话，它就不会执行。
就是渲染函数里边，模板其实就在渲染函数里边？ 渲染函数里边，渲染函数里边没有用到，它就不会执行。 它是用到的时候再执行，而并不是一开始就执行一次。 这个东西是跟渲染函数不一样的。
这个点你可以把它回答出来。 它为什么没有立即执行？ 是因为它在创建 watcher 的时候，watcher 里边有一个配置叫做 lazy，lazy 是不是懒加载的意思？ 偷懒的意思，也叫做延迟。
它把它设置为 true，于是，它由于受它的影响，这个 watcher 不会立即执行。 来对比一下，的组件里边有一个 watcher。 这个就是渲染函数，你看它的 lazy， lazy， lazy， lazy， lazy， lazy 哪去了？ lazy 是 force？
渲染函数的 lazy 是 force，这就它就是渲染函数，它不是延迟执行的，它是立即执行的。 但是这个 watcher，这个 watcher ，就是计算属性里边的 watcher，你看一下 lazy 是不是为 true ？ 说明它是延迟执行的，它并不是立即执行的。 那么它什么时候执行？
不着急。 看着，好，那么接下来有两个关键点，非常关键的点。 这关键点，一开始可能不是很那么好理解。 一会儿看完了之后你就理解了。
当你把这个 lazy 设为 true 的时候，就这个 watch 的 lazy 设为 true 的时候，watch 内部啊会保存两个非常关键的属性来实现这个缓存。 也就是我现在要解释计算属性的缓存是怎么实现的，它里面会是涉及到两个核心的属性，一个是 value，一个是 dirty。 下面分析这两个属性。 value属性用来保存什么？
value属性保存就是个getter函数运行的结果。 那么由于这个计算属性一开始并没有执行这个getter？ 延迟执行，所以这个value属性一开始是什么？ 一开始是undefined，最开始是undefined。
然后，你看，演示一下
如果说没有用这个计算属性，你看一下，看一下看一下这个value，在computed里边，watcher。 它里面有个 value 属性，你看是不是 undefined？ 一开始没有值型，当然后来就有值型了。 ，一会儿再看另外一个属性叫 dirty， dirty 是什么意思？
它表示的是当前这个 value 是不是一个脏值，就是这个 value 有没有过时。 那么 dirty 现在的值是什么？ 你想一想这个道理，脏值就是过时的意思，就是跟它不是已经不是一个正确的值了，就是脏值，就是还是之前的值。 那么现在这个 y6 是不是之前的值？
是不是脏值？ 是，为什么？ 因为 y6 目前的值是 undefined，但它本来应该的值是什么？ 应该的值是什么？
First name 加上 last name，而 first name 加上 last name 应该等于什么？ 原境？ 是不是它应该的值应该是原境？ 但是，它目前的值是 undefined，是不是？
一开始的时候，default 为 true，明白意思吧？ 表示目前有问题，这个值是有问题的接下来继续看，把这两个属性理解清楚，你看它怎么来操作的。
然后，virtual创建好了之后，我又会使用代理模式，将计算属性挂载到组件实例里边
代理模式知道？ 就是一个 object define property，然后，属哪个对象？ 就是 VM ，当前对象，当前的组件实例。
然后哪个属性？
full name 这个属性。 ，当这个属性运行 get 的时候，它会怎么样？ get 的时候，它会运行什么？ 它会运行 virtual 。
运行 watcher，其实这里还要做一些事情。 那么最终肯定是要运行 watcher ，运行 watcher。 那么它到底要不要运行 watcher？ 一会儿再说当读取，那么这样子就是形成了代理？
就是访问主线实例里边这个 for line，实际上就访问到了什么？ 访问到这个 watcher 啊下面分析，当读取计算属性的时候，我又首先会检查 watcher 是否是张值。 他怎么做的？ 他就在这里 get get 的时候怎么干干？
他首先判断一下这个 watcher dirty 是不是为 true，判断这个 dirty 是不是为 true，为 true 说明什么？ 为 true 说明是目前这个计算属性目前的值是有问题的，是不是有问题 undefined？ 有问题的时候是不是要重新计算？ 因此，如果说它是脏值的话，那么就会运行这个 watcher 重新计算。
那么重新一计算，你想一下，重新一计算是不是就会运行这个 get ？ 来，下面分析这个过程。 目前这个计算属性是这个样子的，好，框架好了，然后来渲染模板。 渲染模板的时候，是不是就遇到了用到了个计算属性？
你用到这个计算属性，是不是就相当于是运行了这里的 get ？ 运行了这里的 get？ 因为的计算属性在哪里？ 在组件实例里边，就相当于运行了这里的 get。
而一运行这里的 get，就相当于就会怎么样？ ，一运行这里的 get 是不是就运一开始它是 dirty 为 true，是不是就是脏值？ 那么这个时候是不是就会执行 watcher？ 执行 watcher 是不是就是相当于是执行 getter？
而这里一执行 getter 会怎么样？ 是不是就输出 getter？
然后，使用到了属性 first name 和 last name那么这里就会发生这么几件事情：第一件事情，收集依赖
这个时候， first name 是不是运行了 getter 运行了？ 那么 getter 就会收集依赖。 ，那么看一下，first name 和 last name，他们就有两个依赖，有哪哪个有有，至少有一个依赖，哪个依赖？ 就是计算属性的 watcher？
知道，每个属性它都会收集依赖，是谁在用我？ 那么 last name 是不是会收集到一个依赖？ 就是也是计算属性的 watcher？ 会收集到这个依赖你看，这是进行依赖收集依赖收集完了过后，接下来把就把两个东西运行出来了？
两个一拼接，是不是就原镜于是，这个 y6 值就变成这个样子了，它就会重新更新这个 y6 值，变成原镜，原镜。 dirty 的就会把它设为 force，它不再是脏值了。 目前，就是已经是正确的值了，明白这意思吧那么这样子，就把这个父网那边的是不是显示这儿了？ 同时又收集好了依赖，同时呢又不再是脏值了。
这是第一次加载的时候下面分析。 你看这里我怎么说的？ ，当我当读取计算属性的时候，在哪里读取的？ 在模板里边读取的。
当然也可以在其他地方读取，只要你用到了，那么 Vue 就会检查其对应的 watcher 是否是脏值。 刚才是脏值？ 如果是，它就会运行这个 get 函数。 一运行，是不是就计算一代了？
就收集到了一代了？ 一代就收集起来了，并且得到对应的值，对应的值是不是拿到了原件？ 它会保存的，把这个。 值呢保存在 watcher 的 value 里边，同时设置 dirty 为 false，不再是脏值了。
然后把这个值返回，返回的时候计算模板里边数据看到了这个元件？
就这么个意思。 ，这里有一个巧妙的点，这个巧妙的点，我不打算详细的讲了，因为这里边要涉及到源码分析了。 它在收集依赖的时候，它其实依赖的数据，不仅会收集到计算属性的 watcher，它还会收集到组件的 watcher，组件的渲染函数的一个 watcher。 Watcher, you see, ah, he为什么要装这样做？
一会儿你就明白了。 他会涉及到两个watcher，一个是计算属性的watcher，一个是组件的watcher。 也就是说，这两个属性变化的时候，它不仅会重新运行这个watcher，还会运行这个watcher。 明白这意思吧来看。
接下来下面分析这个属性变化的时候，当属性的一代变化的时候，它会首先触发watcher的执行啊
那么，首先触发了一个计算属性的watch执行，它会触发这个watch的执行。 那么下面分析，比方说我现在给它做一件事儿，vm呃first name变化变成呃a b c，这样子一回车，是不是这个东西变了？ first name变了，那么它会首先触发这个watch的执行。 那么这个watch做的事情是什么？
做的事情特别简单。 他就把这个 dirty 设为 true，没了。 他就把这个 dirty 设为 true，其他一个一件事儿都不做。 你看，虽然说最最终界面改变了，但是，实际上它最开始的时候是只是把它 dirty 设为 truedirty 设为 true 过后，这个 watch 是不是执行完了？
就执行完了。
然后，再执行组件的 watch，组件 watch 是不是重新渲染界面？
你想一想，由于依赖的时候，它同时收集到组件的 watch，因此，组件会重新渲染。 而重新渲染的时候，又读到了计算属性。 你看，重新一渲染的时候，它是不是这里又在用计算属性了？ 而用计计算属性的时候，刚才是怎么说的？
流程是什么？ 用计算属性的时候，它会检查 watcher 是否是张值。 现在又是不是又变成张值了？ ，如果是，是不是又重新运行这个 get 函数，并得到对应的值？
又得到这个 a b c，得到对应的值。 ，计算一代又重新计算一代，当然跟一代是一样的，还是用到了 first name 和 last name。 ，比等到对应的值，然后保存在 y 六里边，然后把它设为 force，然后返回。 一返回，那么界面上是不是先渲染 a b c 进了？
它是这么来做的，它是分成两步。 第一步，计算属性的 watcher 把张直接把它张子设为 true，实际上啥都不做组件的 watcher 在用到的时候，由于发它发现已经是张子了，然后再重新计算？ ，就这么个意思那如果说组件里边用到了很多次这个 for name 的，那么你看，在组件的渲染的模板中，一开始，看最开始的情况。 最开始的情况，第一次用到这个 first 附着链，第一次用到的时候，他发现是张值，于是要算，算出来了过后，有了一代，同时，这里变成了圆径，然后变成了 force。
如果说他发现不是张值，第二次再用的时候，他发现已经不是张值了，他就不会再运行这个 get 了，不会再算了，而是直接返回它的 value，它是这么来做缓存的。 所以说这个 get ，它只运行了一次，就这个原因。 ，所以说这里，再把它写完善一点，就是，如果不是脏纸，如果 dirty 为 false，则直接返回白酒，忘写的白酒，写完吧，忘写的白酒。 OK，好，它就是这么来做的。
那么对于这个 setter ，setter 这个函数，就是计算属性里边可能也会有 setter。 set其实特别简单，简单的不得了。 它就是在读设置计算属性的时候，直接运行set就完事儿了。 也就是说，怎么了意思？
就是刚才不是一个代理模式？ define property property里边，不是有个get和set？ get函数，get函数就是刚才说的那个流程。 那么set函数，它就直接调用你配置这个set函数就完事儿了。
set函数是特别简单的，直接调用你配置的 set setter 即可。 为什么？ 因为你一旦去设置它的时候，是不是运行这个函数？ 这个函数，就相当于是给它重新赋值了。
重新一赋值，是不是一旦变化？ 一旦变化，是不是又来了？
## 首先把它设为 true？
设一设为 true 过后，先就先运行这个，把它设为 true，然后再运行组件的 watcher，那么组件重新渲染，重重新一渲染，是不是就发现它的 dirty 为 true？ 用到的时候，就把它。 更更改一个新的值了，就这么个意思再来看个例子。 其实我就讲完了。
再来看一个例子，这里有有点噪。 ，如果说我的界面是这样子写的，刚才看到这里。 那么现在，我看一下，给观察一下这个点目前运行的意思，为什么逐渐用到这个用到这个计算属性？ 用到这个曲线属性，发现它一开始是张纸，因此把它算出来了。
算出来过后，它就变成了这个，它就不再是张纸了。 这是目前的情况。
然后接下来，点击这个头狗切换显示，你会发现 get 没在运行了
get 没是不是没有运行了？ 为什么没有运行 get ？ 下面分析吧。 当切换显示的时候，那么这里，我看一下，我这里再设置一个吧，我再设置一个，逗号。
把 first name 设置为 A B C。 那你看一下现在目前这个 getter 要不要运行？ 刷新，点击，是不是还是没有运行 getter ？ ，奇了怪了！
这个依赖属依赖变化过后，它 first name 是依赖的？ 依赖变化过后，它为什么没有运行 getter ？ 你看着，它是怎么回事儿？ 一目前，最开始的时候是这个样子， delta 为 force 值呢为原径？
已经算过一次了，它你说一开始是一定是运行了 getter 的接下来，当现在把那个把这个 show name 变化变成 force，然后，这个东西不用管，这个东西会导致界面重新渲染，下面分析吧。 show name，它这里边只有一个组件的 watcher，然后呢变成 force，然后呢接下来把 force name 变成 a b c，那么现在这两个都变了，都变了过后，好，在调度器里边，它会把那个的 watcher 呢放到调度器里边执行，是一步执行的那么接下来下面分析，首先会做什么？ 修 name 变了会不会运行那个组件的 watcher 没问题？
然后， first name 的会变了会不会运行计算属性的 watcher？
是不是都会运行那么下面分析怎么运行的。 那有人说先运行这个，其实都无所谓，都一样。 下面分析吧。
首先运行的是，那么就这样子写吧，把这个 first name 写前面，就最终的结果都一样的，跟前后没关系
你看。 是不是还是不会运行？ 来看怎么回事儿。 那么首先它会运行什么计算属性的 watcher？
## 首先对这个 first name 改为 a b c 了，它会运行计算属性的 watcher
计算属性 watcher 它做了什么事儿？ 它是运行 get 吗？ 并不是，它只是把 dirty 改为 true，没了接下来会运行组件的 watcher，无论是对 first name 的改变还是对 show name 的改变，是不是都会运行组件的 watcher？ 而运行组件的 watcher 一渲染一模板，发现这里不生成 h1，它用到了什么？
用到了这个。 由于它不生成 h 一，所以它里边东西不会运行，不会运行，是不是？ 这一次依赖收集，它就没有用到，它就没有运行这个赋值链，没有运行这个赋值链，是不是就没有运行 getter ？ 是不是就没有运行 getter然后，渲染出按钮，按钮里边也没有用到赋值链，所以说这一次 get 虽然说它目前已经是张纸了，但是 getter 是没有运行的。
你看着，我打开，刷新，好，点击投稿，看一下这个微言。 就是的组件实例，你看你里边的 computing，这里边的 watcher，它的 value 等于多少？ 还是原值？ 但是，目前标记的这个 lazy，不对，这个 dirty 是不是 true ？
表示目前已经是脏值了。 刚才，计算出这个一旦数据变了，它已把它变成脏值了。 但是，目前还没有计算，还没有计算新的值，明白这意思吧然后再点击投稿，再点击投稿的时候，是不是就可以显示了？ 第一步，dirty ，dirty 的现在已经为出了，不用再设置为出了。
然后在点击通过的时候，由于重新渲染，重新渲染是不是又又用到了这个 getter ？
又用到了这个 get form name 运行 getter。 那么这一次 getter 它发现已经是张值了，它会做一计算，重新运算。 因此，看到了 getter 重新运算的 getter，然后把它设置为目前的是 a b c d ，然后呢把它设为 force，明白这意思吧？ 它是用这种方式来处理啊这是关于计算属性它的处理方式以及它为什么是为什么具有缓存。
就是你要回答的时候，关键点关键点是什么？ 一定要有有watcher，有这两，就是三个属性，一个是lazy，一个是value，一个sturdy。 你把这三个点回答上，那么这道面试题，一定能够拿到非常高的分数，？ 这是关于这个computer它的核心原理。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

**`frontend-vue-ssr-master/frontend-vue-ssr-master/09. nuxt-vuex/layouts/default.vue`**

```markup
<template>
  <a-layout id="components-layout-demo-fixed">
    <a-layout-header class="layout" :style="{ position: 'fixed', zIndex: 1, width: '100%' }">
      <div class="logo" />
      <nuxt-link to="/home">首页</nuxt-link>
      <nuxt-link to="/about">关于</nuxt-link>
      <nuxt-link to="login" v-if="!isLogin">登录</nuxt-link>
    </a-layout-header>
    <a-layout-content :style="{ padding: '0 50px', marginTop: '84px', height: '80vh' }">
      <nuxt/>
    </a-layout-content>
    <a-layout-footer :style="{ textAlign: 'center' }">
      Ant Design ©2018 Created by Ant UED
    </a-layout-footer>
  </a-layout>
</template>
<script>
import {mapState} from 'vuex';
export default {
  computed: {
    ...mapState(['isLogin'])
  }
}
</script>
<style>
#components-layout-demo-fixed .logo {
  width: 120px;
  height: 31px;
  background: rgba(255, 255, 255, 0.2);
  margin: 16px 24px 16px 0;
  float: left;
}
.layout .nuxt-link-active {
  color: #fff;
}
.layout a {
  color: #40a9ff;
}
</style>
```

**`frontend-vue-ssr-master/frontend-vue-ssr-master/08. nuxt-layout/layouts/default.vue`**

```markup
<template>
  <div id="components-layout-demo-basic">
    <a-layout>
      <a-layout-header>Header</a-layout-header>
      <a-layout-content>
        <nuxt/>
      </a-layout-content>
      <a-layout-footer>Footer</a-layout-footer>
    </a-layout>
  </div>
</template>

<script>
export default {

}
</script>

<style>
#components-layout-demo-basic {
  text-align: center;
}
#components-layout-demo-basic .ant-layout-header,
#components-layout-demo-basic .ant-layout-footer {
  background: #7dbcea;
  color: #fff;
}
#components-layout-demo-basic .ant-layout-footer {
  line-height: 1.5;
}
#components-layout-demo-basic .ant-layout-sider {
  background: #3ba0e9;
  color: #fff;
  line-height: 120px;
}
#components-layout-demo-basic .ant-layout-content {
  /* background: rgba(16, 142, 233, 1); */
  /* color: #fff; */
  min-height: 120px;
  line-height: 120px;
}
#components-layout-demo-basic > .ant-layout {
  margin-bottom: 48px;
}
#components-layout-demo-basic > .ant-layout:last-child {
  margin: 0;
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

**`frontend-element-source-master/frontend-element-source-master/2.e.测试组件/src/App.vue`**

```markup
<template>
  <div id="app">
    <h1>基础布局</h1>
    <el-row tag="h4">
      <el-col tag="p" :span="23"><div class="grid-content bg-purple-dark"></div></el-col>
    </el-row>
    <el-row>
      <el-col :span="12"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="12"><div class="grid-content bg-purple-light"></div></el-col>
    </el-row>
    <el-row>
      <el-col :span="8"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="8"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="8"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple-light"></div></el-col>
    </el-row>
    <el-row>
      <el-col :span="4"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="4"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="4"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="4"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="4"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="4"><div class="grid-content bg-purple-light"></div></el-col>
    </el-row>
    <h1>分栏间隔</h1>
    <el-row :gutter="20">
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <h1>混合布局</h1>
    <el-row :gutter="20">
      <el-col :span="16"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="8"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row :gutter="20">
      <el-col :span="8"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="8"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="4"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="4"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row :gutter="20">
      <el-col :span="4"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="16"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="4"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <h1>分栏偏移</h1>
    <el-row :gutter="20">
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6" :offset="12"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row :gutter="20">
      <el-col :span="6" :push="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6" ><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row :gutter="20">
      <el-col :span="12" :pull="6"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <h1>对齐方式</h1>
    <el-row type="flex" class="row-bg">
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row type="flex" class="row-bg" justify="center">
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row type="flex" class="row-bg" justify="end">
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row type="flex" class="row-bg" justify="space-between">
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row type="flex" class="row-bg" justify="space-around">
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <h1>响应式布局</h1>
    <el-row :gutter="10">
      <el-col :xs="8" :sm="6" :md="4" :lg="3" :xl="1">
        <div class="grid-content bg-purple"></div>
      </el-col>
      <el-col :xs="4" :sm="6" :md="8" :lg="9" :xl="11">
        <div class="grid-content bg-purple-light"></div>
      </el-col>
      <el-col :xs="4" :sm="6" :md="8" :lg="9" :xl="11">
        <div class="grid-content bg-purple"></div>
      </el-col>
      <el-col :xs="8" :sm="6" :md="4" :lg="3" :xl="1">
        <div class="grid-content bg-purple-light"></div>
      </el-col>
    </el-row>
    <h1>基于断点的隐藏类</h1>
    <el-row :gutter="10">
      <el-col class="hidden-xs-only" :xs="8" :sm="6" :md="4" :lg="3" :xl="1">
        <div class="grid-content bg-purple"></div>
      </el-col>
    </el-row>
    <br>
    <br>
    <br>
    <br>
    <br>

  </div>
</template>

<script>

export default {
  name: 'app',
  components: {
  },
};
</script>

<style lang="scss">
.el-row {
    margin-bottom: 20px;
    &:last-child {
      margin-bottom: 0;
    }
  }
  .el-col {
    border-radius: 4px;
  }
  .bg-purple-dark {
    background: #99a9bf;
  }
  .bg-purple {
    background: #d3dce6;
  }
  .bg-purple-light {
    background: #e5e9f2;
  }
  .grid-content {
    border-radius: 4px;
    min-height: 36px;
  }
  .row-bg {
    padding: 10px 0;
    background-color: #f9fafc;
  }

</style>
```

**`frontend-element-source-master/frontend-element-source-master/2.d.重写scss--col组件/src/App.vue`**

```markup
<template>
  <div id="app">
    <h1>基础布局</h1>
    <el-row tag="h4">
      <el-col tag="p" :span="23"><div class="grid-content bg-purple-dark"></div></el-col>
    </el-row>
    <el-row>
      <el-col :span="12"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="12"><div class="grid-content bg-purple-light"></div></el-col>
    </el-row>
    <el-row>
      <el-col :span="8"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="8"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="8"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple-light"></div></el-col>
    </el-row>
    <el-row>
      <el-col :span="4"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="4"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="4"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="4"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="4"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="4"><div class="grid-content bg-purple-light"></div></el-col>
    </el-row>
    <h1>分栏间隔</h1>
    <el-row :gutter="20">
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <h1>混合布局</h1>
    <el-row :gutter="20">
      <el-col :span="16"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="8"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row :gutter="20">
      <el-col :span="8"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="8"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="4"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="4"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row :gutter="20">
      <el-col :span="4"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="16"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="4"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <h1>分栏偏移</h1>
    <el-row :gutter="20">
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6" :offset="12"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row :gutter="20">
      <el-col :span="6" :push="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6" ><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row :gutter="20">
      <el-col :span="12" :pull="6"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <h1>对齐方式</h1>
    <el-row type="flex" class="row-bg">
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row type="flex" class="row-bg" justify="center">
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row type="flex" class="row-bg" justify="end">
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row type="flex" class="row-bg" justify="space-between">
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row type="flex" class="row-bg" justify="space-around">
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <h1>响应式布局</h1>
    <el-row :gutter="10">
      <el-col :xs="8" :sm="6" :md="4" :lg="3" :xl="1">
        <div class="grid-content bg-purple"></div>
      </el-col>
      <el-col :xs="4" :sm="6" :md="8" :lg="9" :xl="11">
        <div class="grid-content bg-purple-light"></div>
      </el-col>
      <el-col :xs="4" :sm="6" :md="8" :lg="9" :xl="11">
        <div class="grid-content bg-purple"></div>
      </el-col>
      <el-col :xs="8" :sm="6" :md="4" :lg="3" :xl="1">
        <div class="grid-content bg-purple-light"></div>
      </el-col>
    </el-row>
    <h1>基于断点的隐藏类</h1>
    <el-row :gutter="10">
      <el-col class="hidden-xs-only" :xs="8" :sm="6" :md="4" :lg="3" :xl="1">
        <div class="grid-content bg-purple"></div>
      </el-col>
    </el-row>
    <br>
    <br>
    <br>
    <br>
    <br>

  </div>
</template>

<script>

export default {
  name: 'app',
  components: {
  },
};
</script>

<style lang="scss">
.el-row {
    margin-bottom: 20px;
    &:last-child {
      margin-bottom: 0;
    }
  }
  .el-col {
    border-radius: 4px;
  }
  .bg-purple-dark {
    background: #99a9bf;
  }
  .bg-purple {
    background: #d3dce6;
  }
  .bg-purple-light {
    background: #e5e9f2;
  }
  .grid-content {
    border-radius: 4px;
    min-height: 36px;
  }
  .row-bg {
    padding: 10px 0;
    background-color: #f9fafc;
  }

</style>
```

**`frontend-element-source-master/frontend-element-source-master/2.c.重写scss--row组件/src/App.vue`**

```markup
<template>
  <div id="app">
    <h1>基础布局</h1>
    <el-row tag="h4">
      <el-col tag="p" :span="23"><div class="grid-content bg-purple-dark"></div></el-col>
    </el-row>
    <el-row>
      <el-col :span="12"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="12"><div class="grid-content bg-purple-light"></div></el-col>
    </el-row>
    <el-row>
      <el-col :span="8"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="8"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="8"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple-light"></div></el-col>
    </el-row>
    <el-row>
      <el-col :span="4"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="4"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="4"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="4"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="4"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="4"><div class="grid-content bg-purple-light"></div></el-col>
    </el-row>
    <h1>分栏间隔</h1>
    <el-row :gutter="20">
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <h1>混合布局</h1>
    <el-row :gutter="20">
      <el-col :span="16"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="8"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row :gutter="20">
      <el-col :span="8"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="8"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="4"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="4"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row :gutter="20">
      <el-col :span="4"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="16"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="4"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <h1>分栏偏移</h1>
    <el-row :gutter="20">
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6" :offset="12"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row :gutter="20">
      <el-col :span="6" :push="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6" ><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row :gutter="20">
      <el-col :span="12" :pull="6"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <h1>对齐方式</h1>
    <el-row type="flex" class="row-bg">
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row type="flex" class="row-bg" justify="center">
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row type="flex" class="row-bg" justify="end">
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row type="flex" class="row-bg" justify="space-between">
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <el-row type="flex" class="row-bg" justify="space-around">
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple-light"></div></el-col>
      <el-col :span="6"><div class="grid-content bg-purple"></div></el-col>
    </el-row>
    <h1>响应式布局</h1>
    <el-row :gutter="10">
      <el-col :xs="8" :sm="6" :md="4" :lg="3" :xl="1">
        <div class="grid-content bg-purple"></div>
      </el-col>
      <el-col :xs="4" :sm="6" :md="8" :lg="9" :xl="11">
        <div class="grid-content bg-purple-light"></div>
      </el-col>
      <el-col :xs="4" :sm="6" :md="8" :lg="9" :xl="11">
        <div class="grid-content bg-purple"></div>
      </el-col>
      <el-col :xs="8" :sm="6" :md="4" :lg="3" :xl="1">
        <div class="grid-content bg-purple-light"></div>
      </el-col>
    </el-row>
    <h1>基于断点的隐藏类</h1>
    <el-row :gutter="10">
      <el-col class="hidden-xs-only" :xs="8" :sm="6" :md="4" :lg="3" :xl="1">
        <div class="grid-content bg-purple"></div>
      </el-col>
    </el-row>
    <br>
    <br>
    <br>
    <br>
    <br>

  </div>
</template>

<script>
// import ElRow from '@element/Row.js';
// import ElCol from '@element/Col.js';

export default {
  name: 'app',
  components: {
    // ElRow,
    // ElCol,
  },
};
</script>

<style lang="scss">
.el-row {
    margin-bottom: 20px;
    &:last-child {
      margin-bottom: 0;
    }
  }
  .el-col {
    border-radius: 4px;
  }
  .bg-purple-dark {
    background: #99a9bf;
  }
  .bg-purple {
    background: #d3dce6;
  }
  .bg-purple-light {
    background: #e5e9f2;
  }
  .grid-content {
    border-radius: 4px;
    min-height: 36px;
  }
  .row-bg {
    padding: 10px 0;
    background-color: #f9fafc;
  }

</style>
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
- [你不知道的JavaScript  (下卷).pdf](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E6%8E%A8%E8%8D%90%E9%98%85%E8%AF%BB%E4%B9%A6%E7%B1%8D_%E4%BD%A0%E4%B8%8D%E7%9F%A5%E9%81%93%E7%9A%84JavaScript%20%20%28%E4%B8%8B%E5%8D%B7%29~5fd03e47.pdf)
- [你不知道的JavaScript（上卷）.pdf](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E6%8E%A8%E8%8D%90%E9%98%85%E8%AF%BB%E4%B9%A6%E7%B1%8D_%E4%BD%A0%E4%B8%8D%E7%9F%A5%E9%81%93%E7%9A%84JavaScript%EF%BC%88%E4%B8%8A%E5%8D%B7%EF%BC%89~6e9880bf.pdf)
- [你不知道的JavaScript（中卷）.pdf](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E6%8E%A8%E8%8D%90%E9%98%85%E8%AF%BB%E4%B9%A6%E7%B1%8D_%E4%BD%A0%E4%B8%8D%E7%9F%A5%E9%81%93%E7%9A%84JavaScript%EF%BC%88%E4%B8%AD%E5%8D%B7%EF%BC%89~57a9475b.pdf)
- 响应系统.md
- 响应系统.md
- 响应系统.md
- [package-lock.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20Vue%E5%85%A5%E9%97%A8%E5%88%B0%E5%AE%9E%E6%88%98%E6%9D%83%E5%A8%81%E5%BC%80%E5%8F%91%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E6%BA%90%E7%A0%81_19.%20%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2_news-app_package-lock~2b1faea6.json)
- [package.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20Vue%E5%85%A5%E9%97%A8%E5%88%B0%E5%AE%9E%E6%88%98%E6%9D%83%E5%A8%81%E5%BC%80%E5%8F%91%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E6%BA%90%E7%A0%81_19.%20%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2_news-app_package~2e05907a.json)
- 2022.08.05__vue笔面试学习指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[生命周期详解](/2026/12/05/duiyi/1780-interview-m08-006/) ｜ 下一篇：[filter过滤器](/2026/12/05/duiyi/1782-interview-m08-008/) ➡️ ｜ 返回模块 ｜ 所属合集
