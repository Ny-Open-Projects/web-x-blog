---
disableNunjucks: true
title: "导航守卫"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "08 vue"]
---

# 导航守卫
> **合集**：笔面试专题 ｜ **模块**：08 vue ｜ **阅读**：约 22 分钟 ｜ **篇目**：1794 / 2037

**导语**：Vue Router 面试题——**导航守卫**。本篇的真实主题是**如何读官方文档**：文档不举生活化例子（保概念精准）、内容求全所以繁杂；正确心态是「**有没有是一回事，用不用是另一回事**」——先知道有什么，用时再查。顺带理清全部守卫类型与执行顺序。

## 本篇路线

- **读文档心态**：不逐字抠；先扫目录知道「给了哪些东西」；**没明说的细节后面一定补**（如守卫执行顺序）
- **全局前置 beforeEach(to, from, next)**：**next 必须调用**——next() 放行 / next(false) 中断 / next(路径) 重定向 / next(Error) 触发导航错误（router.onError）
- **细节别背**：next 只能调一次（if 分支要 else）；if 单语句省大括号是不好的写法
- **四类守卫**：全局（beforeEach / beforeResolve / **afterEach 无 next 参数**）/ **路由独享 beforeEnter** / **组件内 beforeRouteEnter·Update·Leave**
- **完整执行顺序**（理解一次，用时查阅）：Leave→beforeEach→**Update（组件复用）**→beforeEnter→**解析异步组件**→Enter（无 this）→beforeResolve→导航确认→afterEach→DOM 更新→**Enter 的 next 回调**

## 正文

### 一、文档阅读方法论

很多人抵触官方文档——它不像教程：**①绝不举生活化例子**（比喻便于理解但让概念不精准，官方不敢）；**②求全所以细**，简单的东西也讲得非常深。正确心态：**它给了这么多，不代表你都要用**——家里东西一大堆，常用的就电视电脑那几样，**「有没有」是一回事，「用不用」是另一回事**。第一次看只需要有个印象：导航守卫这块它给了哪些灵活功能；**将来真遇到不够用了，再回箱子（文档）里翻**——因为看过有印象，二次查阅会很快。看的时候**不逐字抠**，大体裁量即可。

### 二、全局守卫与 next 的四种用法

**全局前置守卫 beforeEach**——代码示例一眼就认出是之前用过的：进入任何路由前运行，**三个参数**：**to**（即将进入的目标路由对象，类型标注 to: Route 表示是 Route 构造产生的对象）、**from**（离开的路由对象）、**next**（**必须调用**，否则导航进不去）：**next()** 无参=确认放行；**next(false)** 中断、回到 from；**next(字符串或对象)**=重定向到别处；**next(Error 实例)**=导航终止并触发错误——配合 **router.onError(回调)** 可在导航出错时执行逻辑。**文档里的细节别背**：① **next 在一个守卫里只能被调用一次**——常见错误是 if 里调了 next、下面又写一行 next（某些路径调两次）；正确做法是**补上 else 保证任何情况只调一次**。② 顺带一提：**if 只有一条语句时省略大括号是不好的写法**，很多公司明令禁止，一律加大括号。**beforeResolve（全局解析守卫）**：文档只说「与 beforeEach 类似、调用时机不同」——信息量少没关系，**能吸收多少吸收多少**，知道「用法一样、时机不同、名字叫 beforeResolve」就够，后续再看。**afterEach（全局后置钩子）**：**只有 to、from 两个参数，没有 next**——推理：它叫 after，导航**已经完成切换**才运行，时间不能倒流，给 next 已经不符合逻辑——文档没明说的逻辑自己推通了。

### 三、路由独享与组件内守卫、执行顺序

**路由独享守卫 beforeEnter**：直接配置在 routes 的某条路由里——**只有进入该路由时才运行**（全局是任何路由都运行）；场景：想知道「谁从哪里进的这个路由」时用它。**组件内守卫**：beforeRouteEnter / beforeRouteUpdate / beforeRouteLeave 三个钩子写在组件选项里——**有的能拿到 this、有的不能**：拿不到 this 说明**运行时机很早、组件实例还没创建**。**完整执行顺序**（第一次看理解一遍即可，不背；出问题时回来查）：**①导航被触发** → **②失活组件里 beforeRouteLeave**（实例还在，能拿 this）→ **③全局 beforeEach** → **④重用组件里 beforeRouteUpdate**——「重用」指**路由变了但组件被复用**：动态参数路径（/user/1 → /user/2，同一组件不销毁重建）或查询参数变化时才会运行 → **⑤路由配置里 beforeEnter** → **⑥解析异步路由组件**——路由配置里 `component: () => import(...)` 是远程加载，网络差时要等它 → **⑦新组件里 beforeRouteEnter**（**不能访问 this**——实例未创建）→ **⑧全局 beforeResolve**（原来「解析」是指组件解析完之后）→ **⑨导航被确认** → **⑩全局 afterEach** → **⑪触发 DOM 更新**（浏览器看到页面）→ **⑫beforeRouteEnter 传给 next 的回调**——**访问组件实例的唯一入口**：`beforeRouteEnter(to, from, next) { next(vm => {...}) }`，一切结束后运行。**面试策略**：笔试开卷——直接查官网这段流程对照题目找答案（百度不出原题没关系）；面对面聊——大方回答：「导航守卫我完整理解并试验过，流程细节多了会忘，工作中要解决时打开官网对照流程处理即可」——这个回答没有任何问题。

## 本篇要点

- **读文档心态：有没有≠用不用**；不逐字抠，先建立「有什么」的索引，用时二次查阅
- **beforeEach 三参**；**next() 放行 / next(false) 中断 / next(路径) 重定向 / next(Error) + onError**
- **next 只能调一次**（if 必带 else）；**afterEach 无 next**（导航已完成，逻辑自洽）
- **守卫顺序 12 步**：Leave→beforeEach→**Update（复用）**→beforeEnter→解析异步组件→Enter（无 this）→beforeResolve→确认→**afterEach**→DOM→**Enter 的 next(vm) 回调**
- 面试答法：**理解过、忘了、用时查官网**——完全成立

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本篇，我要聊的是导航守卫，但是，我实际要聊的是如何学习官方文档。 很多对官方文档呢很抵触，因为，它确实不像是一个教程。 虽然说它给你写的是指南或者是教程，但是，看上去不像是一个教程，看不懂，东西太繁杂了，这是很多的一个反映的一个现象。 那么如何来判断带官方文档？
是因为为什么官方文档看上去这么繁杂，不太看得懂？ ，是因为你看官方文档的心态不对。 官方文档它有一个特点，它要首先它不会给你举例子，比方说我给你平时我给你举一些什么生活中的例子，官方文档一定不会做这样做，因为这样做呢失去了它的专业性。 你知道，有些比喻虽然说比喻好，可以便于你。
理解，但是，也会多多少少导致它的概念不精准。 这样一横向比喻起来，也换成另外一个场景，生活中的一些场景，它会导致它的概念呢理解起来不精准。 他说他不敢去做这么一件事儿，这是第一个。
## 第二一个 · 官方文档它要给东西啊
它一定要全，所以说它会非常的细，把一些平时可能就是简单的用一下的一些知识点，但它可以讲的非常细 就会导致官方官官方文档里边东西看起来很繁杂，因此，看待官方文档心态要放好。 就是说，他给你讲了这么多东西，你不一定用的，不是说他讲的东西就你就一定要把它用上。 应该是学到现在，应该有这种感觉了？
以前讲过好多东西，但是平时用的呢就那么一些，就好比说你家里边东西一大堆，但是平时用的就那么一些。 ，用个电视、电脑，然后手机充电器？ ，客厅里边一些茶几、椅、沙发，简单用的也就这么一些了。 但是你家里边东西多，得有。
然后你有没有是一回事儿，你用不用是另外一回事儿
那么官方文档就特别有这么一个特点，它给的东西特别多，因为它作为像像五幺这种，作为一个知名度这么高的一个框架，里边还要考虑各种各样的情况，它给的东西特别多。 但是平时用的，就那么一些，所以看官方文档，要怀着这么一种心态，就看一看你到底给我了哪哪些东西？ 我用不用是一回事儿，我看到可能就忘了，但是我心里边有个数了。 原来在导航守卫这一块，你给的东西有这么多，给了这么多灵活的啊各种各样的功能提供给了。
那用不用？ 将来，我肯定现在不用，现在我也想不到有什么好好的应用场景。 那将来我在工作中，突然有一天，我发现。 之前用那个学那个导航守卫，好像不太够用了。
那我这个时候，去查再一次去查阅一下官方文档。 我想起来了，我家里边还有一些东西，我在抽屉里边，箱子里边翻一翻，看能不能有用得上的，是这么一种感觉。 如果说你找到这么一种感觉的话，那你就觉得，原来技术原来就这么简单。 平时写熟的，不需要去查文档的，经常用的就那么一些。
有的时候发现这个解决不了问题了，我想起来了，家里边好像有个什么东西，好像能能不能用上？ 我去查一下官方文档，看它怎么说的。 ，因为之前看过，多多少少有这么一个印象。 你再去查的时候，会查得很快。
所以说，官方文档，就为什么讨厌官方文档？ 解释清楚了，那应该用什么样的心态去看待官方文档那么以后，看官方文档就没有那么大的心理压力了下面分析这个块儿导航守卫的官方文档。 本篇我告诉，我一行代码都不会写，我要教如何来看官方文档。 看官方文档的时候，不要一个字一个字的去抠。
没有什么意义。 大体上看一下，他给，就大体上他给了哪些东西？ 因为你现在很多东西可能用不到的，用不上的，所以说，你看现在看的那么细也没有什么用。 只有等到将来遇到了真的需要去用它了，在箱子里面把它翻出来，好好的研究一下这一块，能不能解决问题？
这样子的话，你就会把技术啊当成一个工具，真正的变成一个工具，用的时候去查阅，去拿出来使用。 就完事儿了下面分析导航守卫。 导航守卫这一块，看到一个子目录，说明呢它的守卫类型啊有特别多。 后边呢还会告诉，有这么多守卫，它们的完整的执行流程是什么样子？
通过这个目录，我就大概知道了。 原来导航守卫还不是一个？ 还可以有很多种。 那么这里，首先一个看吧。
它把导航守卫呢有分成第一个啊全局前置守卫，那么这就是之前你看这个代码示例？ 我都不用去阅读这个文字。 我一看这个代码示例，不就是之前用那个导航守卫吗？ 当它进入到一个路由之前，它会运行这个函数。
这个函数里边有三个参数，一个是 to，表示我即将进入的这个导航； from呢是，我离开那个导航。 那个时程呢是一个函数，这个函数呢你一定要调用，你不调用的话它就进不去。 调用的话它就进去了那么下面分析这个全局前置守卫，to。 指的是什么？
route一个route对象，那么这里表示什么意思？ 这种格式表示什么意思？ 冒号后边一个东西表示什么意思？ 它这里呢不是它的值，指啊指的是这个to这个参数，它的类型是什么？
表示它这里是写了一个string，表示什么意思？ 表示的是to这个参数呢是一个字符串，但是呢现在写的是个route，表示它是一个对象，这个对象的类型呢是一个route，可以理解为它是一个通过这个route的构造函数产生的，表示即将进入目标的路由对象。 那么回顾一下之前。 在书写代码的时候，这两个玩意儿是不是对都是一个对象？
这个 from 也是个对象那个时候呢是一个函数，他说，他一定要调这个函数，不然的话他又进不到这个路由里面去。 一定要调用这个方法来 resolve 这个钩子，就是完成这个钩子函数。 完成的意思呢就是进去这个路由。 比方说它有这么几种调法，一个是不传参数，那就直接就进入到 to 了。
导航的状态就是 confirm 的确认的，表示导航 OK 了，进去了。 而 next force ，表示中断，不进去，还是放到还是回到这个 from 这个路由啊不变。 ， next 呢呢可以传一个字符串，也可以传一个这个对象。 那么看到个字符串的对象，不就是跳转路由那个东西吗？
跳转到另外一个不同的地址，还可以传一个 error 错误对象，只要是一个 error 的实例就可以了。 那么它就会触发错误，导航错误。 那么这里呢又会提示你，原来还可以通过这种方式。 当导航发生错误的时候，可以执行某一些东西。
那么这就是另外一块知识了。 那么，如果说有兴趣的话，可以点开它，可以看一下这个 on error ，它这里有个 API 啊 on error 。 当导航错误的时候，当导导航错误的时候，这里可以传一个回调，它这里可以执行一些东西？ 这就是，就清楚了。
那么现在详细情况，就这么一些。 原来有这么多用法全局前置守卫就看完了，因为反正都是能够都是学过的吧。
然后它下边，给了你一些小的细节，就是在用的用它的时候，要避免发生问题
那么这些细节，你过一下就行了，你千万不要去记，你记不住的。 当真正出现问题的时候，你偶尔想起来了，脑袋里边，好像之前看到过，他好像说了不准怎么样，不准怎么样。
然后去回顾一下，就会发现看它是不是跟你的问题是一样的
那么这里举个例子，个例子，它这里是 bad 表示不好的，good 表示正确的。 那么这里看一下吧。 他说了，他就是只能被调一次这个 next 函数。 那你这样子写的话，它判断成功了，调一次 next 。
它这个代码，其实写的不是很规矩。 最好呢加上一个大括号，表示这个 if 里边呢有一一条语句，一个语句呢后边加了个 next 。 这里顺便说一下吧，可能有些还不知道，这是一种不好的写法。
## 首先说，就是判断里边，如果说这里边只有一条语句的话，那么是可以省略掉这个大括号的
但是这是不好的写法！ 不要用，最好不要用这种方式写。 有些很多公司都是明令禁止这样的写法的，就一定要把大括号加上。 那么，比方说后边还有一条语句，那么刚才它这里的写法，就相当于是把这个大括号去掉了。
那实际上去不去掉都是一样的。 只只有一条语句的时候，可以省略这个大括号。 那么这样子写法，就相当于是你，在判断成功了，你会调一个 next 好。 那么，如果说判断成功了，调这个 next，那下边还有一个 next，就这句话是不是又重复了？
就会调调用两次 next，在某些情况下，就会调用两次 next。 他那么他说这样子是不对的，正确的做法，就是要保证无论是哪一种情况，它只会调用一次 next。 那么这里应该加上 else 才对，？ 这就是他说的一些小的细节，你不要去记这个，反正你知道有这么一些小的细节就行了。
将来如果说犯了错，你可以查阅就完事儿了。
然后，全局解析守卫，下面就是另外一些守卫了，就是没有学过的
他说，这个全局解析守卫，它跟那个 before 一起，非常的类似，区别呢就是它调调用的时时机不一样。 他没有再详细说了那么他没有详细说的话，就先放着吧。 那么至少，现在通过这个信息，就知道了，就是说有的时候，你看官方文档，你会发现他给的信息量，有的时候很少，有的时候很多。 没关系，他只要给了信息量就行了。
你能吸收多少，吸收多少。 因为这个官方文档不是说你看一次就永远不用去看它了，你要反复的看的。 有的时候出了问题要反复的去找的。 有的时候我需要一些东西在官方文文档里面反复的去查，非常的正常。
这才是真正的开发的状态。 所以说，你第一次看的时候有多少信息吸收多少信息没关系的。 那么这里他给的信息是什么？ 给的信息就是这个 before resolve ，它也是一个全守卫。
那么这个守卫？ 它跟那个 before 一起，它有什么区别？ 好像看来看去看不懂，看不懂就看不懂，无所谓。 rotor before resolve，那么它给我的信息就是这个，它的用法呢跟那个 before 一起是一样的，它的用法是一样的。
也就是说，我要写代码的话，我如果说要用它写代码的话，就是这样写的。 这里边写东西，是不是用法一样的？ 只是这里的名字变了，懂这意思吗？ ，至少这个信息量有了。
那跟我不知道完全不知道的，那有区别了。 现在我知道有这么个东西，它的用法呢跟它一样，就它时机不一样，这个函数运行的时机不一样怎么不一样？ 后后边应该有解释。 如果说没有解释的话，先放着吧接下来继续往后看。
他说，还有一个全局后置函数叫做 after 一起。 那么这个后置函数 after ，这个单词，明显的告诉我它什么之后的？ 刚才那个有一个什么 before 什么。 Before什么？
这里呢还有一个before什么，都在什么之前的。 那么这里呢是什么之后的？ 他说，他这里边只有两个参数。 那么你通过这，他没有这个next，没有这个next。
那么你会怎么来看待这件事儿？ 会触发你什么样的想象？ 说明，这个after，很有可能就是导航已经就切过去了？ 已经就已经完成了切换。
那么这个时候，他再能他还能给你那个次函数吗？ 他就没法给你了，因为他已经完成了。 给那个次那个次函数，你现在告诉他不要完成，但时间又没法回到过去了？ 时间不能倒流，他已经完成切换了。
所以，他这个时候，他觉得给你那个次函数已经不符合逻辑了，他不给你了。 说这样子一来，这个逻辑又通了？ 就看看官方文档要这么去看，根据他的信息，你能够吸收哪些信息我现在发现了，有这么多导航，这么多钩子函数，它们可能运行的时机不一样，每这个时间点不一样。 那么它的时间点是在之后运行的，切换之后运行的。
这两这个，是在切换之前运行的。 现在就是这个时时间点，还还不清楚，不清楚算了，扔着了吧。 ，然后接下来他说，除了全局的守卫之外，它还有一些什么路由独享守卫，这又是什么玩意儿？ ，一看这个代码，原来是什么意思？
配置到路由，路由配置看到没？ 配置到那个路由 pass component ，component，然后这里边还有个 before enter，配置到这儿的，还可以在这里配置守卫看到这是不是有点晕了？ 说，这么多守卫，它的执行顺序到底是什么样子的？ 那这里是不是没有什么明，没有怎么明说，没有明说这个顺序？
那么按照一般来说，官方文档的料性，他一定会跟你说清楚的。 那么说明他现在没有明说，一定是在后边跟你说清楚了。 那你现在就不用去管顺序了，反正它有这么一个东西。 路由原来导航守卫不仅可以配置到这个路由对象里边，还可以配置到这个 route 这个配置里边，也可以写守卫。
那么可以想象一下，这个守卫什么是它跟什么相关的？ 是跟这个路由相关的，说明啥？ 只有进到这个路由的时候，它才会运行。 进到别的路由的时候是不会运行。
那么跟全局是不一样？ 全局的话，进到任何一个路由它都会运行。 那么这里，配置到这儿，它只会进到这个路由的时候它才会运行，跟路由。 绑定在一起？
这个我信息量获取到了。 那有的时候，开发中可能会遇到一些，我其他的其他的路由我不管，我就想知道是谁从是哪个从哪个地方进到这个路由的，是不是可以配置那个路由独享守卫？ 但是现在可能没有这样的需求，没有这个需求是真的？ 反正就是他给了一些东西？
大礼包全部给你了，你可能挑一些自己喜欢的来用，平时来用，其他不喜欢的放到箱子里边去。 但是你得知道有这么一些东西。 比如我小孩的玩具一大堆，有的时候，别人送了一些玩具过来，我都不知道这个玩具的，他现在能能不能玩？ 他有些玩具他就不喜欢玩，他就拿了一些喜欢玩的玩具出来，其他玩具我就扔到箱子里面去了。
有的时候，他这个玩具玩腻了，我在箱子里面找一些别的玩具出来玩就可以了，这就一样的道理。 包括这里的组件内的守卫，他发现。 现在发现，就是除了这个全局，除了这个路由，它还可以配到配置到组件里边去。 你看，这是一个这是一个组件的 template？
都是那种很传统的方式写的。 反正它是个组件，组件里边也可以配置那个三个钩子函数。 那么它在不同的时机来运行那么它的这里还有给你详细说了，在不同的函数里边，有些地方呢它是不能获取到 this 的。 有些地方呢是能获取到 this 的，也就是说它们的时机可能运运行的不一样。
那不能运不能获取 this 的时候，那么说明这个函数，它运行的时间点很早，很早，它在组件的实例都还没有创建的时候就运行了，那么它就不能获取到 this？ 这是一些时间点，但具体的时间点现在都还不清楚。 那么这里就是给你说了一大堆，看一看获取一些信息量就可以了最后，他发现有了这么一段话。 他告诉你，这个整个的这么多导航守卫，它到底是按照一个什么样的顺序运行？
等一个看，这个顺序，就把它好好看一下。 当看了过后，可能很快又忘了。 但是，至少要理解一次。 理解一次之后，之后要真的要关心顺序的时候，来查阅，发现出了问题，这个顺序好像出了问题，那么来查阅一下第一次来看，好好看一下导航被触发什么意思？
就是我点了一个导航，从A页面点到B页面了。 导航被触发了，那么这个时候，就第一步，第二步，它先运行的是什么？ 先运行的是在失活的组件，什么意思？ 导航触发是不是有一些组件就要消除掉？
销毁掉，那么这就是失活的组件。 那么这个组件里边调用什么？ 调用 before route leave，那么是调调用什么？ 调用的是组件内的守卫，调用是这个。
那么这里边是不是可以访问 this？ ，逻逻辑也说得通。 为什么？ 你这个组件不是有实力的？
有实力我才要销毁？ 那么这个时候销毁之前，那么是不是可以拿到当当前的组件实力？ 没问题吧然后再调用全局的 before each，就是 before each 不就这个吗？ 最开始用的，好，也是它的调用时间点是很早的然后继续。
然后再调用全局的，下边在重用的组件里调用 before route update，这是什么意思？
什么叫重用的组件？ 下面分析这个函数，它也是个组件内的守卫。 他说什么意思？ 他的这里有一段话，说的很明确，放大一点。
当路由改变，但是该组件被复用时调用，什么意思？ 路由改变。 这个组件它没有消失，它在复用这个组件。 那么下面举一个例子来说，什么情况下？
比方说带有一些动态参数的路径，比方说，这个地方这个地在途路由配置里边，你可以想象了，在路由的配置里边，配配置了这么一个路由。 那么它配置的组件呢是这个组件，比方说复这个组件。 那么，当访问这个地址的时候，一、二，那么这两个地址是不是都是访问到这个组件？ 说都是访问到它？
因此，当从这个地址，切换到这个地址的时候，组件这个组件它就会复用，它不会把它把之前的给销毁，又重新创建，它不会的，它会复用。 那么这个时候，它就会运行这个函数。 所以其他的时候会不会运行？ 它其他的时候就不会运行。
包那么除了这种情况之外，它可能还会包括那种参那种查询的变化，比方说，我这样子写的地址。 那么现在，我可能是这样子，q等于一，然后呢这里 q等于二，所以这样子切换的时候，它就会运行这，就是这个意思这是这一步要做的事情第五步，在路由配置里边调用那个 before enter，路由配置是不是路由独享组件现在要，比方说要从另外一个地址进到这个地址了，那么现在它会调在这里调用 before enter，然后继续解析异步路由组件。 那么这个是什么意思？ 是因为在配置那个路由的时候，它可能是这样的配置的。
之前不经常这样配置了？ 那么这个代码是不是会进行远程的加载？ 远程加载这个组件的js，所以有这么一个代码。 那么这个代码会导致一个异步加载。
那么可能如果说网络比较差的话，它可能要加载很久才能把这个组件加载进去。 那么这个时候，就等它加载，因为前面这些。 前边这些路由守卫，它那个组件都还没加载进来，就新的组件都还没加载进来。 那么，比方说跳到这个地址，它新的组件都还没有加载进来。
那么这一步才开始加载，加载完完了之后，然后运行这个 before route enter那么在新的组件里边，加载完这个组件，然后在这新的组件里边，就这个组件里边运行什么？ 组件内的守卫 before route enter。 ，那么这个时候位他告诉你，他不能使用 this，说明啥？ 说明这个是组件还没去六六国，还没去创建实例，只是把这个函数先运行一遍，然后呢再调用全局的 before resolve，就是刚才这个，就明白了，原来是在这里调用的 resolve 什么意思？
表示说解析，它是这个单词好像说的不是很好，它应该是在解析之后，它为什么写个 before resolve ？ ，那么解析，就在解析这个组件之后，把这个组件的 JS 获取到了之后，就运行这个钩子函数，然后呢再调用全局再调用导导航被确认。 那么这个时候导航，如果说你不去做特殊处理的话，比方说像那个 before before 一起里边你没有去改动它的 dex 的话，那么导航就被确认了，表示我要跳过去了。 那么这个是跳跳完了之后调用全局的 after each 后置钩子？
跳完了之后调用这个，然后呢触发 DOM 更新，于是呢浏览器看到页面了。 ，最后调用那个 before route enter，那么你说这个函数这里边调用 next 的时候，它会告诉你它还可以传一个回调，在那个时候里边可以传一个回调在这里。 在这个钩子函数里边，可以用这种方式。 那么等到它，你不是这里没法获取 yes 吗？
那如果说你要用组件实例的话，你用这种方式。 等一切结束之后，它会运行这个回调那么整个流程就完成，是不是有点绕？ ，有点多，有点绕，让你记了吗？ 没有让你记吧？
也记不住。 那么这个就是用来查阅的。 将来你工作中，如果说遇到了，要多。 要灵活的用多种类型的导航守卫，可能要涉及到一个顺序的问题。
查阅就完事儿，不要去死记硬背。 那么这一块？ 如果说面试的时候他针对这一块来出题，你该怎么办？ 比方说他就给你写好几个守卫，每个守卫里边给你输出一句话，他问这些话的输出的顺序是什么？
你该怎么办？ 那么这个时候，你就。 要如果说他是开开卷的，你可以查阅的，其实现在不少的公司，考就是笔试的时候，面试笔试的时候都可以查阅的。 但是，他可以保证你百度肯定是直接把那个那道题百度不出来的。
那么那个时候你就可以查阅官网，在这里找到这个通过这个这里的流程，然后结合题目找到一个答案。 如果说他在面试的时候就面对面跟你聊天的时候。 聊的时候问你一些关于那个导航守卫，那你就告这样告诉他。 导航守卫，我之前已经理解非，就是已经完整的理解过了。
我去自己去试验过了，只不过，这些流程呢有点多，我现在忘了。 所以到时候真正的工作中要解决这个问题，实际上是很简单的，把官网一打开，这个流程一调出来，一找到针对这个流程，去研究那一块该怎如何来处理就完事儿。 ，这个回答是没有任何问题的，没有任何问题。 好了，现在就其他的就没啥了。
这是导航首位，我反正本篇，我告诉就是，以后做前端开发，像这种情况多的很。 就平时用的时候，可能只用他们那么他的一个点儿，但是，实际上他给你提供了特别特特别多的东西。 但是我不需要去背它，知道它存在，然后，关键时候查阅就完事儿了。 ，这样子看官方文档，就不觉得官方这个技术有多么的难了。
就是，袁在看一些新的技术的时候，看官方文档，其实整个过程应该是特别愉悦的。 不管它东西有多少，我首先知道它是做什么用的，它要解决什么样的问题，然后它怎么解决的，它给了哪些东西？ 大概了解一下，剩下的事情我真的用它进行开发的时候，我自然而然再回去查就完事儿。 OK，那么这就是关于导航守卫我要讲的东西。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

**`frontend-vue-ssr-master/frontend-vue-ssr-master/05. vue-cli3构建SSR/server/index.js`**

```javascript
const express = require('express');
const server = express();
const fs = require('fs');
const { resolve } = require('path');
const { createBundleRenderer } = require('vue-server-renderer');
const serverBundle = require('../dist/vue-ssr-server-bundle.json');
const clientManifest = require('../dist/vue-ssr-client-manifest.json');

server.use(express.static(resolve('../dist'), { index: false }));


server.get('*', async (req, res) => {
  // /demo, req.url /demo
  try {
    const url = req.url;
    // 2. 创建渲染器
    const render = createBundleRenderer(serverBundle, {
      template: fs.readFileSync('./index.ssr.html', 'utf-8'),
      clientManifest
    });
    const html = await render.renderToString({url});
    res.send(html)
    // 3. 利用渲染器将vue实例转化成html字符串
  } catch (error) {
    console.log(error);
    if (error.code == 404) {
      res.status(404).send('页面去火星了，找不到了，404啦');
      return;
    }
    res.status(500).send('服务器错误');
  }

  // res.send('hello');
});

server.listen(12306, () => console.log('server is run at 12306'));
```

**`frontend-vue-ssr-master/frontend-vue-ssr-master/04. 路由处理与数据预取/webpack/webpack.client.js`**

```javascript
const HtmlWebpackPlugin = require("html-webpack-plugin");
const { default: merge } = require("webpack-merge");
const base = require('./webpack.base.js');
const { resolve } = require('path');
const VueSSRClientPlugin = require('vue-server-renderer/client-plugin');

module.exports = merge(base, {
  entry: {
    'client': './src/entry/client.entry.js'
  },
  plugins: [
    new VueSSRClientPlugin(),
    new HtmlWebpackPlugin({
      filename: 'index.html',
      template: resolve('./public/index.html')
    })
  ]
});
```

**`frontend-vue-ssr-master/frontend-vue-ssr-master/04. 路由处理与数据预取/webpack.config.js`**

```javascript
const HtmlWebpackPlugin = require('html-webpack-plugin');
const { resolve } = require('path');
const { VueLoaderPlugin } = require('vue-loader');

module.exports = {
  entry: './src/main.js',
  output: {
    filename: 'bundle.js',
    path: resolve('./dist')
  },
  module: {
    rules: [
      {
        test: /.vue$/,
        use: 'vue-loader',
      },
      {
        test: /.js$/,
        use: {
          loader: 'babel-loader',
          options: {
            presets: ['@babel/preset-env']
          }
        },
        exclude: /node_modules/
      },
      {
        test: /.css$/,
        use: ['vue-style-loader', 'css-loader']
      }
    ]
  },
  plugins: [
    new VueLoaderPlugin(),
    new HtmlWebpackPlugin({
      filename: 'index.html',
      template: resolve('./public/index.html')
    })
  ]
}
```

**`frontend-mvvm-master/frontend-mvvm-master/test/Due.js`**

```javascript
const arrayProto = Array.prototype // 获取Array的原型

function defArrayFunc (obj, func, prop) {
    var vueObj = this;
    Object.defineProperty(obj, func, {
        enumerable: true,
        configurable: true,
        value: function(...args) {
            let original = arrayProto[func];
            const result = original.apply(this, args);
            var virtualDomList = vueObj.templateMapping["{{" + prop + "}}"];
            if (virtualDomList) {
                for (var virtualDom of virtualDomList) {
                    renderDom.call(vueObj, virtualDom);
                }
            }
            return result;
        }
    });
}

function proxyArr(arr, prop) {
    let obj = {
        eleType: "Array",
        toString: function() {
            var result = "";
            for (var i = 0 ; i < arr.length ; i ++) {
                result += arr[i] + ", "
            }
            return result.substring(0, result.length - 2);
        },
        push() {},
        pop() {},
        shift() {},
        unshift() {}
    }
    defArrayFunc.call(this, obj, 'push', prop);
    defArrayFunc.call(this, obj, 'pop', prop);
    defArrayFunc.call(this, obj, 'shift', prop);
    defArrayFunc.call(this, obj, 'unshift', prop);
    arr.__proto__ = obj;
    return arr;
}

function constructProxy(obj) {
    let vueObj = this;
    var proxyObj = {};
    for(let prop in obj) {
        if (obj[prop] instanceof Array) {
            proxyObj[prop] = proxyArr.call(vueObj, obj[prop], prop);
        }
        Object.defineProperty(proxyObj, prop, {
            configurable: true,
            get: function () {
                return obj[prop];
            },
            set: function (value) {
                obj[prop] = value;
                var virtualDomList = vueObj.templateMapping["{{" + prop + "}}"];
                if (virtualDomList) {
                    for (var virtualDom of virtualDomList) {
                        renderDom.call(vueObj, virtualDom);
                    }
                }
            }
        });
    };
    return proxyObj;
}

function VirtualDom(dom, childs, vueObj) {
    this.realDom = dom;
    this.childs = childs;
    this.nodeType = dom.nodeType;
    this.contentStr = "";
    this.templates = [];
    if (this.nodeType == 3) {
        this.contentStr = dom.nodeValue;
    }
    if (this.nodeType == 1 && dom.getAttribute("v-model")) {
        if (dom.localName == "input") {
            dom.oninput = function () {
                console.log(vueObj,dom.value);
                vueObj.data[dom.getAttribute("v-model")] = dom.value;
            }
        }
    }
}

function analysisVirtualDomTree(dom) {
    var childs = [];
    for (var node of dom.childNodes){
        let tempChild = analysisVirtualDomTree.call(this, node);
        childs.push(tempChild);
    }
    var result = new VirtualDom(dom, childs, this);
    return result;
}

function analysisTemplate(virtualDom, templateMapping) {
    if (virtualDom.nodeType == 3) {
        var templates = virtualDom.realDom.nodeValue.match(/{{[a-zA-Z0-9_]+}}/g);
        if (templates && templates.length > 0) {
            virtualDom.templates = templates;
            for (var temp of templates) {
                if (!templateMapping[temp]) {
                    templateMapping[temp] = [];
                }
                templateMapping[temp].push(virtualDom);
            }
        }
    }
    for (var vDom of virtualDom.childs) {
        analysisTemplate(vDom, templateMapping);
    }
}

function renderDom(virtualDom) {
    if (virtualDom.nodeType == 3) {
        var result = virtualDom.contentStr;
        for (var template of virtualDom.templates) {
            var data = this.data[template.substring(2, template.length - 2)];
            if (data != null) {
                result = result.replace(template, data);
            }
        }
        virtualDom.realDom.nodeValue = result;
    } else {
        for (var vDom of virtualDom.childs) {
            renderDom.call(this, vDom);
        }
    }
}

function render() {
    renderDom.call(this, this.virtualDomRoot);
}

function Due(options) {
    this.el = document.getElementById(options.el);
    this.virtualDomRoot = analysisVirtualDomTree.call(this, this.el);
    this.templateMapping = {};
    analysisTemplate(this.virtualDomRoot, this.templateMapping);
    this.data = constructProxy.call(this, options.data, renderDom);
    render.call(this);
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

- README.md
- 响应系统.md
- 响应系统.md
- 响应系统.md
- [package-lock.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20Vue%E5%85%A5%E9%97%A8%E5%88%B0%E5%AE%9E%E6%88%98%E6%9D%83%E5%A8%81%E5%BC%80%E5%8F%91%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E6%BA%90%E7%A0%81_19.%20%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2_news-app_package-lock~2b1faea6.json)
- [package.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20Vue%E5%85%A5%E9%97%A8%E5%88%B0%E5%AE%9E%E6%88%98%E6%9D%83%E5%A8%81%E5%BC%80%E5%8F%91%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E6%BA%90%E7%A0%81_19.%20%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2_news-app_package~2e05907a.json)
- 2022.08.05__vue笔面试学习指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[路由切换动画](/2026/12/05/duiyi/1793-interview-m08-019/) ｜ 下一篇：[React人事管理系统学前必读](/2026/12/05/duiyi/1795-project-m01-001/) ➡️ ｜ 返回模块 ｜ 所属合集
