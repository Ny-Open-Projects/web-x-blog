# Vue-复盘总结与强化提升
> **合集**：资料馆 ｜ **模块**：资料-保存自资料资料.pdf ｜ **阅读**：约 51 分钟 ｜ **篇目**：1926 / 2037


# Vue 六日集训营：复盘总结与强化提升

六天把大纲里的内容讲完了——用 Vue 做出电影、分页、登录那套完整系统已经没问题（以小见大，更复杂的系统同理）。但要用 Vue 找工作、进正式岗位，还有很多要深挖（UI 库 Element UI、脚手架、ES6、Webpack、Node、模块化……）。本篇两部分：回顾 + 展望。

## 一、先说学习方法

学新技术（如 Vue）遇到不理解的点：**先猜 → 猜完用代码做实验验证 → 推导出的结果不对说明猜想有问题 → 几轮之后再回去看官方文档/视频**——这时一定有新的认识。因为很多官方文档写得特别模糊、压根不讲原理，又懒得读源码时，有技术经验后"猜"都八九不离十。另外：**代码不能抄**——抄必忘，一定自己琢磨；不认同老师的写法就按自己的写，写着写着遇到问题再回头看视频，就理解了当时为什么那样写。看录播时不要一步到位地看最终代码：代码是一步一步演变成最终形态的，哪一步不理解就反复看那一段，并跟着写一遍。

## 二、Vue 本身（三大件之一）

### 1. 渐进式

Vue 只控制页面中指定的区域（el 配置 CSS 选择器，或用 $mount）——**其他区域不受影响**，jQuery、React 随便共存。所以改造旧系统可以**分区域逐步改造**：这个区域改造成 Vue、其他不变，降低成本和风险（一次性推翻重来成本高、团队对新技术不熟风险大）。

### 2. 组件化（重点）

组件是 Vue 的基本功能单元：把页面切分成一个个区域，**每个组件包含功能和界面**。核心关注点是**数据**：

- 自己的数据用 **data**（别人不知道的数据）；不知道的数据用 **props**（别人传的）；
- 事件处理写 **methods**；由 data/props 计算出来的数据写 **computed**；
- 界面体现在 **components**（用哪些子组件）和 **template**（显示什么）。

**组件是独立的功能单元**：写组件时不要想象它被谁用，只关注自己这个小区域——**管理自身状态（data）、接收外来属性（props）、对处理不了的位置抛出事件（$emit）**。典型：分页组件点击页码，页码是属性、自己无权改 → 抛出事件让使用者处理。**以后写组件：发现一件事自己处理不了，立刻抛事件，别管谁在用。**

- **组件树与单向数据流**：组件嵌套形成树（App 根组件往下）；数据自上而下通过 props 传递、绝不反向（v-model 只是语法糖，本质还是根组件传递）。好处：便于测试调试、不容易出错——这也是 props 不能改的原因；
- **事件**：子组件 $emit 抛事件通知父组件（虚线：父组件可能没注册，抛了就抛了）；事件通知不破坏单向数据流——数据依然自上而下；
- **生命周期**（每个钩子**每个组件实例各运行一次**，不是整个配置对象只运行一次——配置对象用了三次就是三个独立组件）：

| 钩子 | 次数 | 时机与用途 |
| --- | --- | --- |
| beforeCreate | 1 | 刚使用组件时；配置还没提升到实例，很少用 |
| created | 1 | 配置已提升（数据可用）；很多公司在这发 Ajax，但初学者慎用——此时页面未渲染，耗时逻辑会白屏卡住，建议彻底理解 Vue 原理（SSR）后再用 |
| beforeMount | 1 | template/render 已编译好，还没放进真实 DOM |
| **mounted** | 1 | **界面已呈现**（用户看见了）；Ajax 请求等副作用放这里 |
| beforeUpdate | 多次 | 数据已是新值、界面还没更新 |
| updated | 多次 | 紧跟 beforeUpdate，数据和界面都是最新的 |
| beforeDestroy / destroyed | 1 | 销毁前后；**组件销毁时机**：v-if 从 true 变 false 时组件销毁，触发这两个钩子——开了计时器的组件别忘了在这里清除 |

### 3. 响应式

组件状态变化或 props 更新 → 组件重新渲染。放到组件树看：**变化的根源往往是状态**——某组件状态变了 → 它重新渲染 → 传给后面的 props 变了 → 后面的组件跟着渲染；若某组件没把数据传下去，后续组件 props 没变就不渲染。**一个状态变化不一定渲染整棵树，可能只渲染其中一部分。** 原理：Vue 把配置里的状态提升到 Vue 实例并用 Object.defineProperty 监控变化；props、data、computed、methods 都会提升到组件实例（实例自带成员以 $ 开头）。

## 三、Vue Router（三大件之二）

单页应用只有一个页面，切换的其实是**组件**——根据地址切换组件。自己能手写（大长篇带写过，不复杂）。知识结构：

- **路由配置（routes）**：什么地址对应什么组件。三种配置：**静态**（路径写死）、**动态规则**（路径中一段会变化，可取名）、**自定义数据 meta**（元数据——面试问"什么是元数据"：描述数据的数据）。顺带：JS 为什么有 prototype？**因为 JS 缺少类型的元数据，prototype 充当了类型元数据的角色**——凡有类型系统的语言必有类型元数据，只是实现方式不同；
- **mode 路由模式**：hash（默认，兼容性最好，路径写在 # 后）与 history（路径正常书写）。现在用 history 会出问题是因为还不懂 devServer、babel、服务器那一套；**学了之后 mode 改成 history，其他一行代码都不用改**——路由核心知识完全一样；
- **导航**：RouterLink（全局注册的内置组件，写短横线或大驼峰都行——别学死知识）与编程式导航（注入的 $router.push / replace / go / goBack / goForward）；
- **导航守卫**：全局守卫、路由守卫、组件守卫，从整体到局部越来越精细；目前用得最多的是**全局守卫 beforeEach**（to、from、next——不调 next 不放行；next 可传路径指定跳哪），典型场景是登录控制。

## 四、Vuex（三大件之三，最难）

难在**思想**——听不懂"为什么这样做"时先记住"它就是这样做的"。它解决**复杂的共享数据**问题：把组件里的数据剥离出来形成独立模块（仓库）。**不是每个系统都要用**——复杂工程、大量共享数据才需要；小项目自己写个简易仓库就行（官方文档也这么提示过）。曾帮朋友开发小项目，完全没用 Vuex。

- **配置**：state（仓库初始状态）；**mutation**（变更状态，**且只能通过 mutation 改状态**；mutation 必须纯净——Ajax、localStorage 等与外部环境有关的副作用都不能放）；**action**（专门处理副作用，但不能直接改状态，改状态要 commit mutation）；**modules** 模块化拆分仓库（登录用户一个模块、电影数据一个模块）；**namespaced 命名空间**（开启模块化后通常开启，防止不同模块的 mutation 同名冲突；提交时要带命名空间，模块内部不用）；
- **getters**：类似组件的计算属性，根据当前状态产生派生数据，平时用得不多；
- **使用**：dispatch（分发 action，负载 payload 只能一个，多个数据放对象里——这是 **Flux 标准**：Facebook 最早把单向数据流处理形成标准，后出 Redux、Vuex）、commit（提交 mutation）、state（获取仓库数据）——**这三个就够开发大型项目了**；
- **组件里用**：配置好 Vuex 后 store 注入每个组件实例——dispatch/commit 照旧；获取状态写到**计算属性**里依赖 state，模板里用计算属性、状态一变自动更新。比 React 全家桶的 Redux 简单太多了；
- **mapState 辅助**：`Vuex.mapState("命名空间", ["属性一", "属性二"])` 返回一个对象——把每个属性名转换成 `function () { return this.$store.state.属性 }` 的函数。**不妨自己实现一遍 mapState，没什么难度**。

## 五、展望：Vue 3.0

从去年六七月就不断关注消息，吹得很牛，到现在还难产。已确定的方向：

1. **函数式组件**：以后写组件可能像 React 一样写函数；**明确兼容现有代码**；
2. **更好地结合 TypeScript**：Vue 2 与 TS 结合很坑——因为**理念相反**：Vue 为了让用户方便加了很多"魔法"（如 Object.defineProperty 动态加属性），而健壮系统的理念恰恰反对动态添加属性；TS 反对魔法，两者难结合。Vue3 计划**用 TS 重写 90% 的代码**（尤雨溪在知乎说的），很多地方涉及原理性变化——所以难产。注意：搜到的"Vue CLI 3.0"是脚手架，不是 Vue 核心库 3.0；
3. **生命周期会发生较大变化**（怎么变未知）——因为生命周期容易被滥用（React 15 之后也直接废掉了一些）。原理不彻底搞清楚就容易乱用，学技术最好把原理彻彻底底搞清楚；
4. **进化还是革命**未知：革命 = 推翻重来只留名字；进化 = 老代码都能用、不强推新写法。大概率是进化（Vue2 的存量系统太多了），但进化实现的难度极大。期待 Vue 3.0 解决 Vue 2 的问题。

要深挖的方向清单：**ES6（必须从头到尾彻底搞清——后面到处都是，尤其 Promise，要讲清得两三个小时）、Webpack 大家族（babel、browserslist、devServer……）、NodeJS、模块化**。学完再回头看 Vue，会明白很多。本篇完。


## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

昨天上的确实有点晚了，有点晚了。 但好了，那地方，是要把我这门课的大纲里边涉及到的东西，都讲完了。 莫里卡，小宝贝儿，一会儿我上完课，我上完课拿来，因为他昨天有事儿，所以说加上我前几天，因为这门课，不光有技术知识，还要介绍很多的问题。 的一些指导，所以，我前几天你懂得了，耽耽搁了不少的时间，所以说他那边的东西呢还没有讲完，所以说我这里的时间啊已经没啥东西可以讲了，以后我会给他到说，我要到底要讲什么在晚上，然后呢我讲完之后，把主要的时间留给莫妮卡，她还有很多的心里话想给你说。
感冒好了，好了。 你看昨天那个状态，我就知道我感冒好了。 测试，你有测试题吗？ 现在，先测试题拿到了吗？
还没有？ ，早晚会发给你的，会发给你的。 ，具体怎么发，你就看群里边的消息了。 我这个测试题写写了的，没几道，都是选择题。
慢慢消化吧，因为这个毕竟是那个程，所以说程，我迎来呢是要照顾到那个新手，还有呢我还要照顾一下已经有一些基础的，要把有基础的呢给喂足，所以说呢这个呢大纲呢我就是之前是我跟其他。 设置大纲，就是这么一些内容。 晚上花了三个小时？ 把讲完了，慢慢消化吧，慢慢消化。
你就是看看视频的时候跟他说怎么看？ 你看视频的时候，就是你看那个录播的时候，因为直播的话你没法暂停，你没法调这个速度。 你看录播的时候，你这样子看，你不是不理解吗？ 那最终的代码不是一步到了最终的代码的？
他不是一下到头追踪代码的，它是一步形成的。 所以你每看一步的话，那一步有问题，你好好琢磨，你就反复看了一段。 他为什么从这个代码就演变成了另外一个代码并且，你要跟着写一遍，你要跟着写一遍。 ，而且，我告诉怎么去学习，怎么去学习这个技术。
再说我的我的学习方式吧，我把我的学习方式给告诉，不一定对，不一定是最有效的，但是，我习惯了用这种学习方式了。 其实我有的时候，也会在学习新的东西，因为技术这个行业是永远学不完的。 ，我在学习一个新的东西的时候，什么玩意儿？ 等一下，我在学习一个新的东西的时候，比方说，就学习无忧嘛，就学习无忧。
我在拿到无忧这个东西的时候，我没有接触过它，它用这种方式来开发，一开始我理解了，突然有一个点我不理解，不理解怎么办？ 不理解我就猜。 我一边猜，一边去写代码做实验，看一下我猜的。 因为我猜那东西，就是我认为它这个东西是这么回事儿，那么我就可以通过这种理论呢来推导出一些东西？
它是可以推导的。 那么我看一下推导出来的东西，就是此处用代码来进行验证。 ，发现有问题的话，说明我的之前的猜想可能就有问题。
## 然后，猜了几次过后，再回去看他的，比方说看官方文档，或者是你看我的视频，再看他的
这个时候，跟你直接看。 你会发现，有了很大的区别了。 可能，你还没有完全了解，但是，你通过自己去琢磨了这么一段时间之后再来看，你一定有新的认识。 ，通过这种方式，我想，我觉得可能会大对有所帮助。
就是你去猜，我觉得很多时候有的，因为我为什么去养成这种习惯？ 很多时候官方文档写的特别模糊，或者说他压根儿就没提。 没有提它的原理性的东西，我又懒得去看它的源代码，那怎么办？ 我就猜，当然最好是能看，能够阅读它的源代码，比方说我要上一个课，一些课的时候做源码分析的时候，肯定要把它源代码要看一遍，但是有的时候，你如果说自己去学一些东西的时候，你懒得去看它的源代码，那你就猜，其实你有了一些技术经验之后，你猜的话都八九不离十了，你猜都错，猜出来的结果都它八九不离十了。
我是这样子去学的，我学东西就这样子学的。 ，不是，你要到 Git Git Hub 上面去找它的源代码，那个东西是打我跟大跟那个 Vue.js 是打包之后的，它只是只有一个文件，谁会把所有代码全部写到一个文件？ 但是，你要看现在很多的前端框架的源代码的话，你会发现他们都是用 Webpack 写的，都是用了构建工具的。 都是用了这个东西的。
目前最流行的就是微派的，所以说你这个东西是非常，也不算基础吧，应该说非常重要的一块知识。 你这个东西必须要搞清楚，你不然的话，你看源代码都看得恼火。 ，你不能抄，你抄视频的代码那肯定是要忘的，因为你抄的话没有印象，一定是自己琢磨出来的。 你写了过后，你要理解它的原理，他为什么要这样子写？
如果说你不认同的写法，可以没问题你按自己的写法写。 你后面写着，你会发现一些问题，再回过头来看的视频，你就理解了当时为什么这样子写。 就是很多理解性的东西，你需要反复的去想，反复的去练，好吧差不多了，时间八点五分开始上课。 ，已经没有新的技术内容了。
实际上，经过这么几天的学习，应该感觉到。 你要说用 Vue 呢来做出一个效果出来，就像之前做的那个电影？ 还有分页，还有登录，都做的那一套东西出来，它是能够做出来东西的，做出来个一个完整的系统。 用目前学习的过的知识就已经能够做出一个啊一个应用系统出来了。
只不过做的呢比较简单，因为时间有限。 其实做以小见大的话，做一些更加复杂、更复杂的系统，比刚之前做那个更加复杂的系统的话，也是类似的道理。 ，不过，这几天的学习下来，应该感觉到，其实五柚里边呢还有很多的新知识，还有很多的知识。 我在这六天的里边呢是没有讲的，因为六天的，设计的就是让，的能够用五柚来写代码了，能够做东西了，是怀了这么一个目的，所以说设计的这么六天的。
但是，你要说如果要你要打算用五柚去找工作，进入一个正式的岗位，或者说你要用。 找到一个更好的工作，一个非常满意的工作，或者说进大厂，那也还有很多东西需要去深挖。 其实我在讲的过程中，也提到了？ ，对，还有这个 UI 库？
那个东西倒是蛮简单的，UI 库，Elements UI ，还有一个 UI 库，就是他给你做了很多的组件，已经做好了一些组件了，你可以直接使用。 那么晚上干嘛？ 晚上是一个最容易一个收尾的。 这个收尾的，取个名字叫做复盘总结与强化提升。
我写了这么一个PPT，写这么一个PPT，我把这个东西放过去了，或者把放小一点吧。 啊，写了这么一个PPT，在这个PPT里边，其实就是一是，对之前学习过的知识做一个总结，另外一个呢是要重点强调之前那几天学习过的一些重点内容，不然的话，有些刚才说了，学了就忘了，学了就忘了。 其实你忘了可以看录播，但是录播，它可能知识点比较散，比较细。 那么通过这么一节课，对它进行强化总结，让知道哪些是重点，哪些是必须要掌握的。
好吧，我这里写了个PPT，晚上，让见识一下，我的PPT制作的能力。 其实我这个PPT做的蛮简单的，时间比较仓促，看一下吧。 ，首先，把这个整个过程呢分为两个部分。 这个时候我就看不到你的评论了。
一个是关于回顾，回顾之前学过的知识，然后，我会强调一些重点。 另外一个部分呢是展望，就展望五友未来的东西。
## 重点是在回顾这里，因为五友未来的东西，我一会儿会说到，还有很多的未知数这里，首先回顾学习的知识里边，其实就有三大件，一个是五友本身，一个是五友 router 路由，一个呢是五友 X ，也就是数据处理首先看五友，学过哪些东西，哪些是重点？
## 第一个 · 介绍五友的时候呢
介绍了五友的一些特点？ 其中有一个特点，就是叫做渐进式。 ，什么是渐进式？ 当时也解释过了，它可以改造，特别是改造旧系统的时候，可以一步的进行改造。
那么为什么它具有渐进式？ 就是因为无U里边，它只会影响页面的某一个区域。 你看一下，我把这个东西调出来，指针选项，激光笔。 你看这里，在无U里边，是不是要配置这个L？
是，就是要影响的页，就是把页面中哪一个区域？ 这里写的是一个 CSS 选择器，把页面中哪一个区域让 Vue 来控制？ 当然，当当时讲了啊一些细节。 除了用这种方式之外，是不是还可以用它的内置方法 Mount？
可以用内置方法 Mount，也可以达到同样的效果。 那么它会怎这样子？ Vue 它就会找到页面中对应的区域来控制这个区域，它只会影响这个区域，对其他区域不会产生任何影响。 这就是无右渐进式的原因，它为什么可以具有渐进式？
因为它只会影响无右的某一个区域，由于它仅控制页面中指定的区域，那么其他区域，它就不会受到无右影响。 而其他区域你用 jQuery 你用，其他区域你用 React 你用其他什么玩意儿随便用。 于是，在改造旧系统的时候，可以分区域的改造工程。 把这个区域改造成无右，其他区域呢不先不变，这样子呢可以降低成本和风险。
如果说你一下子推翻重来的话，一是成本过高。 ，就开发时间过长，另外一个呢风险也挺高，你也不清楚团队里边啊无忧掌握的熟不熟练，因为毕竟以前用的是旧方式开发，现在要用新方式开发了？ 风险也挺大的，这是无忧的第一个特点，渐进式第二个，无忧的特点呢是组件化？ 这也是其实整个无忧的，就是围绕这三个点的。
第二是组件化这一块是无忧的重点内容。 那么首先，讲到了无组件是什么？ 组件是无忧里边的一个基本的功能单元。 这个基本的功能单元里边，就是一个页面，你可以把它切分、切分、切分，就像切分那个界面一样，DIV套DIV。
但是，以前HTML和CSS的时候，只是切分静态页面。 那么在VU里边，它就是把每一个区域呢当成一个组件了，每一个组件呢它包含的是功能和界面。 那么这一张，这里看一下，一个组件它里边有功能也有界面，功能是怎么来做的？ 功能实际上你就是对组件的数据，组件里边不是有各种各样的数据吗？
你对它数据进行处理。 所以说在主用组件的时候，特别明显的一点就是操控的是数据，很多时候操控的就是数据。 那么数据怎么来操控？ 一般是通过配置来实现的。
配置啥？ 配置data，我自己的数据用data？ ，别不知道的数据呢就用别人给我就是props。 当发生一件事儿的时候，要做些处理？
要把数据让数据发生变化，一般会写method。 如果说有一些数据呢是根据data或者是props计算出来的，就写computed。 从始终呢关注点，核心的关注点是它的数据，有它的功能有了数据之后，可以根据数据呢来渲染界面。 界面实际上是一个什么？
界面其实就是组件要展示给用户看的一个什么东西。 在具体的代码里边，它表现在配置什么？ 配置 components，就是我这个组件里边要能用到哪些别的组件？ 另外一个，体现在 templates 里边，最主要的是体体现在 templates 里边。
就是我要显示什么东西，全在模板里边？ 这就组件两大块儿，一个是功能，一个是界面，这里就顺便回顾了组件里边的一些配置了然后看组件的另外一个，组件呢是一个独立的功能单元，也就是说写组件的时候，我一再跟强调，不要去想象这个组件呢要被谁用，它可能会被任何一个人使用，会被任何一个其他组件使用，就是你要尽量的把它做的更加具有通用性。 ，所以它是一个独立的功能单元。 你写这个组件的时候，只关注这个组件本身，只关注这个小的区域本身，不要去考虑页面上其他的区域，这样子才是拆分吧？
不然的话，你写这个区域，你老是去考虑页面其他区域，那也不叫拆分了。 你这个思维逻辑的话，也更加复杂了那么它可以做什么？ 它可以管理自身的状态，接收外来的属性，对需要外部处理的位置，使用事件你看一下。 组件？
把画成图了，一个组件画成图就应该是这种这么一种结构，就是说它有自己的数据，这个数据呢是它自组件自己的，别人看不见，别人也看不见这个数据，它是它自己维护的。 那么这个数据，把它叫做组件状态配置在哪儿的？ 是不是配置在 data 里边的？ 是一个函数，返回的一个对象。
组件这里，它还如果说它不知道有些数据它是不知道的，有些数据不知道的，那么它可以来自于 props，通过使用这个组件的人。 给它传递进来，就像当时做的分页组件一样。 ，当前页码是多少？ ，页容量是多少？
我不知道，你传给我。 它就是属性，一个组件的数据，只能来自于这两个地方，一个是属性，一个是状态？ 这组件的数据，状态是外来的，属状态是自己的，属性是别人的。 当然了，这里，当时也反复强调了，状状态呢是可以自行更改的，性的。
在主对于这个组件而言，它的属性是不能更改的，因为来来它的数据是来自于别人的，数据属于谁，谁就能更改当组件在运行的过程中发生了一些事情，这个组件自身处理不了，典型的例子是什么？ 典型的例子就是当时那个，当时那个分页组件，当用户点击页码的时候，组件要做什么？ 它做做不了，它本来想去改变页码的。 但是，由于这个页码它是从通过属性传进来的，所以它没有权利改变，所以它什么都不能做。
但是有这件事情又确实发生了，又应该去做一些事儿，所以说它怎么样？ 它就抛出事件，用这种方式来抛出一些事件。 你要传递给这个事件里边传递什么信息，你就去传递？ 那么使用这个组件的人是不是可以注册事件了？
就当你发生什么事的时候，我去做什么，是靠使用这个组件的人来去完成的，组件自己，它只管抛出事件。 你以后在编写组件过程中，你知道，你肯定知道它发生了一件事儿。 但是，你突然发发现它你处理不了这件事情，你仔细一想，我这个组件你处我处理不了，所以说你怎么办？ 马上抛出事件，你都不用去管谁在用这个组件，你把直接把事件抛出去完事儿了。
以后你写组件就这样写。 比方说你写一个分页组件，你知道这里点击了分页，肯定有一件事儿发生了，你肯定要处理。 但是你处理不了，你抛出事件，让别人来管搞定这件事情？ 这是关于一个组件，从。
通过一个组件的角度来看待这个东西，帮帮梳理一下这个思路。 ，另外，在开发的过程中，肯定不只写一个组件，组件里边呢可能要用到别的组件，别的组件里边呢又可能要用到别的组件，它就会形成一种嵌套关系。 A组件使用B组件，B组件里边套了C组件，C组件套了D组件，那么这种依赖关系，它就会形成一种树形结构。 比方说之前写的代码项目里边，是不是有个根组件？
就是App？ APP，根组件。 那么它是直接渲染出去的。 那么根组件里边是用了别的组件，别的组件又用到了别的组件，它就会形成这么一棵组件树。
那么在这棵组件树里边，的数据它是自上而下进行传递的，把它叫做单向数据流。 比方说根组件有些数据它怎么传递过去的？ ，它通过 props 传递给下面的组件，下面的组件需要一些数据，来自于根组件它里边又要用到其他组件？ 有可能会用到其他组件。
那么它在使用其他组件的时候，又需要一些数据，它又把数据传给它。 这样子从上到下一层传递过去了，这叫单向数据流。 数据从组件的就从副组件一直传递到子组件，而不是反向的，它不会反向。 虽然说有微模的，但是解释了，微模的它只是一个语法糖，最终它是通过根组件来传递的，它不会反向传递。
单向数据流，它的好处在于它可以非常方便的去测试、去调试，而且呢不太容易出错这是关于这个数据流，单向的。 当时特别调强调了，这也是为什么说组件里面不能改这个 props 的原因那么接下来，组件里面学到了事件，当的子组件发生一件事儿的时候，它处理不了，它就会扔出一个事件，通过什么？ 通过 emit 来扔出事件。 那么这个扔扔出的事件是不是父组件会知道？
父组件就知道，你这个时候发生了一件事儿，我要进行处理。 比方说父组件它改了数据，是不是又重新传递的数据？ 它就会扔出事件。 我这里呢画了一个虚线，为什么画虚线？
因为副组件它可能没有管这个事件，可能没有注册这个事件。 那这个事件发生了就发生了，什么都没有运行，是这么个意思，啊这是这就是组件的事件。 但是，这个它并没有破坏单向数据流，因为数据还是从上到下的，只是呢在事件里边，在事件里边，我告我对副组件呢进行了通知，我告诉你发生了一件事儿。 如果说你要给我传别的数据的话，你就传； 不传的话，拉倒。
它是这么一种逻辑然后，又讲到了组件的生命周期。 一个组件，它从诞生到销毁，它会经历很多的步骤，会经历很多的很多的步骤。 当时，重点讲了什么？ 前就是其实每个都说到了，每个都说到了。
## 重点讲的就是 mounted来过一次啊
一个是 before created， before create 它执行一次，当时都记到笔记了？ 那么什么时候执行？ 就是这个组件刚刚使用的时候执行。
## 注意，这里说的执行一次指的是什么？
指的是一个组件执行一次。 你使用了一个组件，这个组件执行一次这个 before create 什么意思？ 就是说，就到这儿。 比方说这里呢有一个有一个组件，写了一个组件叫做 comp 啊组件。
那么用的时候怎么用的？ 是不是这样子用的？ 是不是这样子用的？ ？
是这样子用的，它是不是可以用很多次？ 是不是可以用很多次？ 这里，要消除这个误解。 它可以用很多次。
这里呢写的只是什么？ 写的只是组件配置对象？ 写的只是一个组件配置对象。 真正的组件是什么？
就是平时说习惯了。 这其实有的时候把它叫做组件配组件，但是它实际上是一个组件配置对象。 真正的组件是什么？ 是这个东西。
你在用的时候才会产生一个组件。 那你这里用了三次，是不是每一个组件它会运行一次它的 before create？ 不是说这用了三次，它只运运行一次 before create，不是这个意思。 是你每用一个组件，它就会运行一次 before create 。
后面的函数是一样的道理。 每个组件是相互独立的，明白这意思吗那么这个 before create ，通常呢不太会用，不太会用，因为这个时候，连那个配置里边提升都没有？ 说过，组件里面的配置，很多配置，它会提升到组件的实力里边，但是它这个时候提升都没有提升，所以说你这个地方，很多东西都获取不到。 所以一般，不太会使用这个生命周期函数。
那么第二个，created，这个执行一次，这个时候，组件它已经提升了数据了，把配置里边很多东西都提升到 created 里边来。 ，当然我知道目前的很多公司里边做开发的时候，喜欢把阿加克斯请求呢写到 created 里边，写到这里边。 但是，我觉得对于初学者，这样子不是很好，因为之前也解释过了，created 里边。 如果说你要用的话，那么你最好呢是把无右的执行原理彻底搞清楚之后，特别是关于无右的 SSR，就是服务端渲染，服务端渲染也是很多，比较欠缺的一块儿，都是很后面的高高阶知高阶的知识了。
你了解了服务端渲染过后，你才能完全把控这个 Creator，否则的话你这一块容易出问题，容易出问题。 ，最容最最容易出的问题就是这一块，由于它还没有渲染页面。 ，用户还没有看见东西。 如果说你在这里边去写了很多的，需要很长一段时间才能计算出来的一些的东西的话，那么会导致界面卡住，会导致白屏，一直卡在那里。
所以说这里个东西，慎用，慎用。 当你掌握了五右原理之后再用这个东西也不迟下面这个，before mounted，它是做这个时候怎么发生的？ 它也是执行一次。 这个时候，组件呢已经把给它配置的什么 template 。
或者是配置的 render ，就是已经编译好了，已经编译好了。 那么这个时候，只是还没有把它放到真实的 DOM 里边去，就是页面里边去，还没有反映到页面里边去，用户还没有看到东西。 所以说有什么事情，你可以在这里去去处理下一个 mounted，mounted ，在的这个里边用的比较多？ ，这个，这个函数，它是什么时候执行？
这个时候界面已经呈现出来了，就用户已经看到东西了。 ，那么这个时候，你去做一些事情是不会注册页面的。 用户已经看见东西了，那么 mounted 里边，在的里边，这里放置了什么？ 是不是放置 AJAX 请求？
或者是一些其他的副作用代码下一个，这个呢是 before updated updated ，它执行多次，因为它每一次组件更新，它都会使用这个函数，它都会运行这个函数。 那么这个时候，只不过，这个时候数据更新了，比方说你给数据是响应是什么？ ，你给数据重新赋值了，数据已经是新的值了，但是，它的界面还没有更新。 是这个函数下面这个，updated，那么这个呢也是执行多次，它是紧接着 before updated，然后，哦这里写错了，应该是 before update，啊等一下，这里写错了，卡住了，这里是 before update。
这个 before update ，它执行完了之后，它马上就会执行 updated，它也是紧接着它上面执行了，执行多次。 这个时候，数学界面都已经是最新的了后边两个呢就是销毁，一个是销毁之前，一个是销毁之后。 一般来说的话，如果说你组件里边开启了什么计时器的话，你要不要忘记了这个组件销毁的时候，你要去啊把这个计时器消除一下。 ，可能很多还不清楚组件什么时候销毁，组件什么时候销毁？
组件在这个时候，比方说你用这个 comp 组件，你写了一个 v-if，它啥，这个 v-if ，它一开始是 true，比方说它一开始是 true，那么一开始这个组件是不是要经过一些生命周期？ 经过前面的生命周期那么这个时候，你把它设为 false 了，把它设为 false，这个组件是不显示了？ 不显示是不是要销毁？ 那么对于这个组件而言，它就会运行什么？
运行 before destroy，或者是和 destroy 的，就会运行这两个这是关于这个组件的生命周期下一个，下一个是讲了 Vue 里边的组件里边的第三个特点，叫做响应式。 响应式，也是 Vue 里边的非常显著的一个特点。 当时，看到了非常神奇的效果？ 在第一节就讲了，就是给数据赋值的时候，它界面会自动变化，这是响应式。
那么它怎么来完成这个响？ 就是看这个图，当的组件的状态发生变化，这个组件本身会重新渲染。 另外，当这个组件的 props ，当这个组件的 props 更新的时候，它这个组件呢也会重新渲染。 就对于一个单个组件而言，无论是状态变化还是属性变化，它的组件都会重新渲染。
那么如果说把它放到一个组件树里边来看，因为最终是一个组件树的？ 又有很多的组件，那么组件的重新渲染，就从一个更高的角度来看的话，那么组件的重新渲染是从某个组件出发。 ，因为这个组件状态变了？ 状态变了，然后依次影响到后续组件。
因为说一个说一，因为对于单个组件而言，它的属属性变了，它也会重新渲染。 但是对一个整个组件数而言，你属性是不是最终还是来自于上面那个组件的状态？ 还是来自于上面那个组件给它传递的东西？ 往往是来自于状态。
所以说组件里边变化，往往都是最根本的原因是状态变化。 比方说在这个组件数里边。 每个组件都有自己的状态，都有自己的状态。 只不过有些组件状态为可能为空，没有写。
比方说，对于这个组件，它的状态发生了变化，那会导致什么？ 导致这个组件重新渲染了。 而它一重新渲染，由于它后边的组件是不是依赖它的数据？ 它把它的数据给后边的组件传递过去了。
当然，如果说这个组件它没有给后边的组件传递。 数据，因为后边的组件它接收到的数据并没有变化，那么这个组件呢是不会重新渲染的。 那往往的情况是，它的状态一变，它会导致自己重新渲染，而自己重渲染的过程中会导致给后边的组件的属性发生了变化。 那么属性一变化，后边的组件是不是也在重新渲染？
后边的组件一渲染一重新渲染，又会导致它后边的组件属性发生变化，那么后边的组件也会重新渲染。 但是如果说没有变化，它就不会重新渲染，明白这意思吗？ ？ 那么也就是说，当一个状态变化的时候，它不一定是渲染整个组件树，它可能只渲染其中一部分。
比方说这个状态变了，它可能只渲染这个组件的其中一部分，渲染这么一部分，明白这意思吗？ ，这是关于这一块儿。
## 然后接下来，后来，我讲了，就是一开始也讲了，Vue的为什么它能够实现响应式，是因为它有一个提升，它把你的状态啊提升到了哪儿？
提升到了Vue实例里边。 并且，让这个状态的变化呢是可以被监控的。 怎么处理的？ 它是用 objects define property？
用这种方式来监控的那么在这里，有个例，就是当时随便举个例子，就是的配置里边有哪些东西会提到组件实例里边？ 有 props，有 data，有 computed，有什么 methods？ 这些东西配置的成员，这里边配置的成员会全部提到组件实例里边来。 而组件实例里边，它有一些自身的成员，自身的成员都见过的，使用的是多少开头的？
这是关于这一块儿，就它为什么能够获得响应式这是关于主五U的这么几个特点后来，讲了，讲完了五U之后，又讲到了五U Router。 那么为什么要五U Router？ ，它是一个叫做五U路由，是因为页面中，要开发一个单页应用程序，就整个应用呢只有一个页面，但是，又要实现一个页面切换的效果，其实切换的是啥？ ，切换的是组件。
因此，这里就需要根据不同的地址，根据不同的访问路径，然后来切换部件这件事儿，自己能不能手写？ 能手写，在你大长哥的里边，完完整整的带带手写了一遍。 其实它你会发现它并不复杂，并不复杂，但是还是需要一段时间学习。 ，那么在 VU Router 里边，它提供了这么一些内容，一个是路由配置，就是在创建一个 VU Router 的时候，这一块呢都不涉及到代码，从一个更高的层面来理解这些知识。
其实很多时候，你听不懂，是因为你对这个知识本身没有理解，而不是你代码看不懂。 当你对这个知识本身有所理理解的深刻了之后，代码自然而然就看懂了。 ，总之做开发，还有其实还分几个层面的。 所以初级的层，最初级的层面就是什么？
现在代码里边啊出不来，始终在就是写就是查一些API，就觉得API这个东西是不是很高端？ 别人不知道这个API，我知道这个API，是很高端。 其实真正程序的价值根本就不在 API 里边，API 是给谁开发的？ 是给 IT 民工开发的！
你听过这个词儿吗？ IT 民工，他就老实实按照上面的设计的程序，按设计的就是设计的框架来写就完事儿了。 他只需要去查阅 API 文档就行了。 就 API ，其实在程序开发里边是最不重要的。
当然它也有也重要，也重要。 ，只不过，相对于其他内容的话，它没有那么的重要。 所以真正重要的是什么？ 是思想。
和对整个结构的理解，对这个技术的理解是这个是最重要的。 比如说你玩游戏，玩游戏最重要的是操作吗？ 我觉得不是。 我以我玩了多年的游戏经验的话，我觉得是对游戏的理解。
就是说，你话说手速的话，年轻人的手速都快？ 都快。 但是，为什么你就成不了职业选手？ 因为你对游戏的理解是不够的，你不知道什么时候该去做正确的事情。
你哪怕去看一些高手的录像，你也不知道他为什么要去这样做？ 你看了过了就过了。 所以说为什么说弹幕大神多了？ 因为他对这个游戏，对这个东东西，他的理解呢比较肤浅。
他认为这个东西很简单。 ，路由呢配置，第一个路由配置，路由配置做什么？ 它是通过route来配置的。 配置的是什么？
就是什么地址配置，就是对应什么组件。 你访问这个地址，我就对应这个组件； 你访问另外一个地址，我对应另外一个组件。 你看他怎么配？ 配置的，当时是不是这样的配置的？
三种配置方式其实都差不多，一种是静态配置，就是路径是写死的，你访问这个路径，我一定是渲染 home 组件。 另外一种是动态规则，动态规则的话，就是路径里边有一个部分，它可能会变化，我也不知道它是啥，它可能会变化。 那么无论它怎么变，它都能匹配到这个组件，并且还可以取个名字？ 可以取个名字另外一种，还有一种就是后边要讲的，在本篇程里边讲的，叫做自定义数据。
自定义数据里边就是可以通过 meta ，它这就叫做元数据。 元数据知道啥叫元数据吗？ ，问一下，知道啥叫元数据吗？ 如果说面试的面试的时候问你什么叫元数据，知道啥叫元数据吗？
元数据它是描述数据的数据，就是描述数据的数据，就是数据本身，它还有一些信息。 ，对，数据的数据，它是本身还有一些信息，通可以通过元数据来描述。 ，我之前记得，之前我有一次的时候讲了，说了这么一句话。 这句话，可能你要有个几年开发经验之后，你慢慢就能理解这句话了。
我当时是怎么说的？ 还记得吗？ 就我说的，为什么他要用 prototype ？ prototype 为什么他要有这个东西？
JS 里面为什么要用它？ 是因为 JS 缺少元数据，缺少类型的元数据，元数据。 ，因为 prototype ，就实际上是充当了这个类型的元数据这么一个角色。 每个语言它都一个只要有只要有类型系统的语言，有些语言是没有类型系统的，只要有类型系统的语言，它一定有一定要有类型的元数据。
它只是实现的方式不一样，JS 它是用了这种方式来写实现的这是配置这个路由的额外信息。 这里都把它理解成自定义数据就得了。 就是什么，就是你要一些附加信息，就写到这儿，随便写啥都可以。 ，另外一个配置，是提到，是通过 mode 来配置路由模式。
路由有两种模式，一种是哈希模式，这是默认的，这种兼容性最好。 在这个工程里边，使用的是哈希模式，因为遇到了一些困难，不然的话用 history 模式的话要出一些问题。 但是，你以后呢学习了 view 的脚手架之后，学习了 webpack，学习了构建工具，学了 dev server，学习了 babel，学上乱七八糟模块化。 一大堆东西，学习了 Node.js，学习了 JavaScript 开发，一大堆东西学习了之后，还学习了服务器，服务器开发。
那么学习了这些东西过后，你就彻底理解了，其实现在为什么要出问题？ 所以说我这里没法给你解释一解释，要解释一大堆东西。 ，那么现在， History 模式呢还用不了，History 模式呢还有一些兼容性问题，但现在呢还好啊还好，因为要特别老的浏览器才不兼容了。 就是以后，在真实的开发里边，实际上用的是 History 模式。
但是，其实没关系，因为的路由核心知识全部一样的。 你到时候，只需要把 mode 改成 history，其他完全一样，一点儿区别都没有。 ，你看它的路径在地址里边的路径变化就在这儿。 哈希模式呢是写到井号后边的，你的访问路径是写到井号后边的。
history 模式呢是写直接在路径来书写的，在这儿的，就是一个看上去一个正常比较正常的路径，这是两种模式。 ，到时候，你知道了 history 模式怎么回事了之后，利用现在的知识，你只需要把 mode 一改改成 history，其他完全一样，一句代码都不用改。 ，真的，我不别骗你，一句代码都不用改这是路由的配置。 另外一部分， Vue Router 里边，还学习过导航，就是怎么来跳转页面，怎么来跳转页面？
这里，一个是链接导航，一个超链接，来进行跳转。 通过什么？ 通过它的一个内置组件，就是 Vue Router 里边它给提供了一个组件叫 Router View ， Router Link ， Router Link，它通过这个东西给提供了组件，它是全局注册的。 ，因为可以直接用？
它就是全局注册的。 ，好，那我现在问一个问题，这个组件能不能这样子写？ Router Link 能不能这样子写？ ，能不能用这种格式写？
是不是可以？ ，就是千万不要去学死知识，死死知识是最没有意义的。 因为讲过这个东西，这个无非就是个组件名称，在用的时候既可以短横线，也可以。 大驼峰？
都可以那么下面的另外一种，就是编程式导航，就是代码写着，比方说登录成功了，要跳转页面？ 写着突然要跳转页面了，比方说一个按钮事件里边要跳转页面，或者是什么情况什么情况下？ 发现你没有登录，要跳转页面？ 总之，在某些情况下要跳转页面怎么办？
使用，在注入的 router 这个属性里边，因为配置好了 Vue Router 之后，它会往 Vue 实例里边每一个 Vue 实例里边都会注入一个 router注入这个 router 属性里边提供了 push 函数，来跳转页面。 当时还讲过，这里边其实还有很多函数？ replace ， go go back ， go forward这是关于导航后来，讲了导航守卫，其实导航守卫呢还有三种，还有很多。 ，一个是全局导航守卫，一个是路由导航守卫，一个是组件导航守卫。
它们的控制呢是从整体到局部越来越精细，精细到最精细的就是组件导航守卫了。 只不过目前，要能够用的，要用的就需要用一个全局导航守卫就够了。 因为这一部分呢是进阶知识，所以这个里面本来是不涉及的。 但是我想到登录这一块，发现这个地方不用导航守卫也确实蛮不好做，麻烦。
所以说这里，学习了个全局导航守卫 before 一起。 其实你以后开发的话，用的可能比较多的也就是登录这一块的全局导航守卫，也就是这一块，可能用的比较多一点。 ，这是其中一个全局导航守卫。 全局导航守卫什么意思？
就是无论你怎么跳转，它都会经过这个函数。 这里边有三个参数，当时我还写错了？ 写反了！ 第一个是 to 到哪儿去，from 从哪里来的，从哪个页面跳到哪个页面？
这每个是个对象，每个是个对象。
## 然后 next 是个函数，如果说你不调用这个函数，它是不会跳转的，相当于是个守卫，它不通过
如果说你通过的话，你就去调那个函数？ 我当时还写的代码的时候，这个函数里边还可以传参？ 传一个路径，你可以指定它跳转到哪个页面？ 这是关于导航守卫。
那么五 U router 就这么一些知识了下一个，就是五 UX ，就是最难的这一部分。 为什么这样这里难？ 因为它这里涉及到了很多思想，这些思想它不是一句两句话能解释清楚的，它需要大量的知识，需要大量的前置知识，一步你才能理解这里的思想。 所以我当时说，这一块的知识，你听不懂，就是你听不懂为什么他要这样做，你就记住他就是这样做的，他就是这样做的。
总之他解决的是什么问题？ 他是来处理。 复杂的共享数据的，他把这些复杂的共享数据存到仓库里边。 所以你以后，你不是说每一个系统都要用都要用这个东西来处理数据。
其实这个东西相当于把组件里边的数据是剥离出去了，形成了一个全新的模块。 之前，把组数据呢是放到组件里边的？ 作为组件的状态，让组件来进行管理。 但那现在的数据呢是单独用了一个模块来处理，但是，不是所有的工程都需要这个东西。
不要去滥用。 什么工程需要这个东西？ 什么工程？ ，就是那种复杂的工程，而且，它有很多共享数据的工程需要这个东西。
实际上，我之前开发帮一个朋友，帮一个朋友开发了一个小的项目，我当时也完全没有用这个 Vue X ，当时用 Vue Vue 写的，啊就完全没有用这个 Vue X。 那我用的是什么？ 我自己熟悉了一个简单的 Vue X ，就熟悉了一个简单的。 因为根本就用不到它那么多功能，根本用不到。
其实当时无忧的官方文档里边也在提示你，如果说你小系统里边需要数据管理，又需要把它抽象成一个模块，你根你可以不用无忧 X，你自己他还给你告诉你的，用怎么样用一个简易的方式来写一个啊类似的东西。 当然他说的比较简洁，用一两句话就也说了这里是这个啊下一个就是配置。 无忧 X 里边创建一个无忧 X 就创建一个仓库，不是要配置很多东西？ 只有一个仓库，一个是状态，就仓库里边状态 state 配置啥？
配置的仓库里边初始状态。 mutation 配置啥？ 配置多个函数？ 每一个是个每一个是个 mutation， mutation 什么意思？
就是更改的意思，变化的意思，可变的意思那么这个东西可以变，说什么？ 它是可以改变状态的，而且只能用 mutation 来改变状态，而且呢 mutation 是不能有副作用的，像什么 ajax 请求， local storage。 ，跟外部环境有关的东西都不能在 ma ma tation 里边用，它必须要保持纯净。 后边，就讲了，如果说你有副作用怎么办？
那么配置到 x 型里边，x 型，它专门来用于处理各种副作用。 但是 x 型它是不能直接改变状态的，你要改变状态是干要干？ 是不是要提交 ma tation？ ，的仓库如果说共享数据非常多，那我全部把它写到这个配置里边也挺烦人的，不利于分割代码。
所以说，它提供了这个 ma just。 可以模块化来配置仓库，可以把每一个数据，比方说登录的用户的处理放到一个文件里边，形成一个模块儿；，电影数据的处理形放到一个文件，形成一个模块儿。
## 然后最终在创建仓库的时候，通过把就是配置把它合并起来，啊那么下面这个 namespace 这个东西，是跟模块化相关的啊
你如果说启用了模块化，同时又开启了命名空间，那么为了防止。 你的 mutation 和 action 它里边的名称发生冲突，因为电影处理，比方说有个 add mutation，有个 add 添加一个电影，用户处理里边有也有个 mutation add 添加一个用户，是不是名字冲突了？ 到时候你触发你去提交一个 mutation ，用 commit 去提交一个 mutation 的时候，给他写个 add，是不是两个都监控到了？ 两个 mutation 都监听到了，这不太合理。
所以说，为为了保证 mutation 的唯一，通常。 开启了模块化之后，都会开启这个命名空间，以防止多个模块名称冲突。 那么你之后？ 你在提交的时候是不是要把命名空间加上？
但是在模块内部是不用加的啊后边其实还有一个叫 getters 啊 getters 它有点类似于组件里面的计算属性，这东西也是配置在仓库里边的。 它是根据当前的状态来产生的一些啊计算属性，你可以这样去理解。 这部分平时都不怎么用得到这关于配置。 那么这个仓库怎么使用了？
你看到目前为止，我讲到什么配置和使用这一块儿，跟无用有没有关系？ 实际上是没有任何关系的，一毛钱关系都没有，跟组件没有任何关系。 怎么用？ 没有组件都能用？
你看，要去分发一个 action，就是处理一个副作用。 ，这怎么写 dispatch ？ 找到这个仓库对象，然后用 dispatch 触发一个，就分发一个 action ，把命名空间加上，然后后边写 action 名称，然后负载是什么？ 就是额外的信息，只能有一个。
多个数据的话放到对象里边，这个东西叫做什么？ 这个东西叫做 Flux 标准。 Flux 标准， Flux 是最早的成将那个单向数据流的数单向数据流的数据处理形成一种形成成功的标准的啊这么一种标准。 最早呢是 Facebook 搞出来的，后边呢又出基于这种标准呢又出现了 Redux。
又出现了什么五UX？ ，其实最终，对他们的根源呢是 Flux 标准。 它的负载呢必须单个的东西，它叫做 Payload这里 Commit Commit 呢是提交 Mutation，就是你要直接改变仓库里边的东西，那么你要提交 Mutation，你不能直接改，你只能提交 Mutation，好，把负载传进去如果说你要获取仓库里的数据，你用 State 这个属性，只有获取到仓库里边整个状态了，就这么简单，使用非常简单，你学会这三个就够了，就真的是。 我觉得开发一个大型项目都够了，我觉得都够了，好，最后呢是最后才讲了跟无右连接在一起？
在无右组件里边怎么用？ 其实呢就跟刚才那个使用方式差不多，差不多，就是要触发 action 触发那个 mutation，其实跟刚才是一样的。 因为无右你配置好了之后，它会把这个 store 呢仓库对象放到无右的实例里边去。 每一个实例里边，每个组件实例里边，它都有这么一个属性，能拿到仓库对象。
那你要触发 dispatch。 你要那个要分发一个新提示 patch，你要提交 mutation？ commit？ 如果说你要获取状态的话，那么它你这里要写到计算属性里边，让这个计算属性呢依赖这个状态？
依赖这个状态。 那么在那个模板里边使用这个属性，是不是就相当于是使用了状态里边的这个东西？ 而且状态里边这个东西一变，这个东西是不是也会跟着变？ ，这是关于。
在无主要是关于在无有组件里边怎么去使用仓库里边的数据，就这样使用就完事儿了。 这个玩意儿你觉得复杂？ 它比那个 React 里边的，就是 Redux 里边，React 它全家桶里边 Redux 就相当于是 Vuex ，它比这个玩意儿要简单太多了，要简单太多了。 那个东西用着更加恶心！
当然你习惯了过后也觉得不恶心了，吐啊吐就习惯了？ 后来又讲到这么一个东西，就是某些时候，可以通过 Vuex 里边的 Map State。 可以简化操作！ 当时怎么写的？
就是 Vuex map state？ 这里写个命名空间，后边写上一个中括号，就是两一个数组。 这里边写属性一、属性二。 你这样子一写，它会返回一个对象，什么对象？
你看下边，我这样子一写的话，一对照是应该是不是应该明白了？ 你这个的代码，因为调用这个函数过后，它会返回这么一个对象？ 是不是返回这么一个对象？ ，你属这里写的属性一，它会把它转换成一个函数，return什么这么个东西？
属性二。 所以写一个函数，写上这么一个东西？ 它就相当于是这么一个意思。 就这个东西没有多多神奇，就是它通过这么一你调用这个函数，它帮你做了这件事儿。
其实你仔细想想，你下来仔细想一下。 我这里不写了，下来仔细想想，这个东西让你自己来实现，就不不实现别的，就这样子实现，实现这么一个效果。 你自己写个 maps data，你看一下你能不能实现？ 我觉得没有什么难度，我觉得没有什么难度。
这个实现起来应该是很简单的，应该是很简单的，没问题吧这是这一块，不过，这个 Maps Dataset ，它里边用法还有很多，还有很多用法，比如常用的就这样用，常用的就是这种用法这是关于五 UX？ 就这三大套件，那么就了。 五 U 最核心最核心的全家桶里边最核心最核心的内容就了，但是五 U 全家桶结束了吗？ 其实还没有，还有很多的知识。
就像讲的时候，说到最多的就是什么 V V Pack ，还有什么 ES 六，特别是。 就昨天里边，应该很多不不太明白了，是不是？ 看到这个地方开始晕了，是不是？ 看到这个地方？
还有什么 promise？ 我当时告还还告诉，你看不懂就不要看？ 是不是看到这个地方还要开始晕的？ 这个东西其实是 ES 六的里边，我估摸着， ES 六我后边会，都已经有这个课，我后边会把这个 ES 六呢重新讲一遍，重新讲一遍，特别是关于这一块，这一块我估计我要把它讲清楚的话，得花两三个小时。
至少得花两三个小时把它完完全讲清楚。 我可能还不止，这里面东西可多了。 ，这里面你要把你要去在前端，你要去学习其他技术的话，我建议你 ES 六这个东西，不要这不要这样说。 ES 六你从头到尾彻彻底底的搞清楚，因为后边基本上到处都是 ES 六的知识，特别是这么一个玩意儿多得很，到处都是。
所以这个东西你一定要了解清楚。 还包括什么 VPack ，还有什么 VPack 大家族里边什么 Bible ？ BrowserList 啊这些东西，还有 DevServer ，SystemLoader ，这乱七八糟一大堆，这是 VPack 大家族里边的东西。 还包括什么？
还包括 NodeJS？ 这些东东西，全部了后，你再来看这个，再去深入去理解 Vue 的时候，你会发现有很多的感触，你就明白了很多地方你就明明白怎么回事儿。 当然了，还包括模块化，模块化也是 ES6 提出的那么第一部分，总结就到此结束了。
## 第二部分，简单说一下这个展望
展望的话，主要是说一下个五G三点零。 我从去年年终的时候，去年六六七月份的时候，就不断的去看这个关于五G三点零的一些消息。 我觉得，当时吹的那么牛，可能今年二零一九年年初就应该出来了，结果到现在都还难产。 ，确实。
我当时也挺期待五幺三点零的，我包括我现在啊也非常期待五幺三点零。 我不知道他，我真的是不知道他到时，他里边怎么去解决目前遇到的这些问题？ 五幺其实你看上去好像是没有什么问题的，最多你就觉得哈好像不好用。 我告诉你，五幺其实已经最好用的了，已经是最好用的了。
只不过，五幺里边它还是有本身的一些问题。 ，来看一下，五幺三点零它打算干？
## 第一个 · 它想使用函数式组件
它像是使用函数式组件。 现在是不是函数式组件？ 不是？ 是写的组件是一个对象？
那以后？ 你写组件的时候，可能就是跟 React 差不多了。 你写的是一个函数。 但是 Vue 三.点零也明确说到了，兼容目前的代码，就是你现在学习的知识仍然是可以用的，目前代码仍然可以用。
而且 Vue 三.点零都不知道何年何月才出得来，因为这里面问题太多了。 它为什么要支持函数式语言？ 这跟函数式编程越来越火爆也有很大的关系。 ，然后，第二个点，也是一个非常重要的一个点，就是 Vue ，目前呢 2.0 的版本里边，虽然用的目前公司里边用的很多，但是，目前呢 Vue 2.0 呢跟这个 TS 呢就 TypeScript 这门技术，它不能很好的结合，不能很好的结合。
有过一些第三方库来帮助去结合 Vue 来使用，但是，你会发现坑很多。 有非常多的问题，为什么是这样子？ 因为无忧目前的思想理念跟那个 TS 是相反的。 无忧的思想理念是什么？
让用户用起来非常方便。 所以说，我给的它的无忧里边加了很多的魔法，其中一个魔法，就是 objects define 啊 define property ，它通过这个都是不是动态的为。 ，为什么无有实力添加了属性？ 是不是无有实力添加了动态的添加了属性？
而在一个就是一个怎么说，一个健壮的系统里边，动态添加属性是尽量避免的。 所以说，在 TS 里边，它的理念是你不要去这样搞，不要去动态添加一些乱七八糟的东西。 但他也没有完全限制你。 TS是没有完全限制的。
他说，从一个语言的角度来出发，从一个合格的系统的角度来出发，你不要去这样搞。 但是 Vue 道数是这样搞，它还有其他一些很多的魔法，这里边把它称之为魔法，就是已经打破了常规的编程模式了。 它为了让你用着方便，所以这一切呢都是让它为了让开发对开发者更加友好，所以它这里边加了很多的魔法。 而 TS 是反对魔法的，它就造成了这个问题，两者很难结合，会出很多问题。
所以说，为了让跟 TS 结结合好更的更好，可能在新版本里边儿，它会减少大量的魔法，而减少。 但是无忧它很多地方它的核心原理很多地方都是要用用到这些魔法的，怎么办？ 当时，无忧的创始人刘玉溪，他当时说的，我在知乎里边看到他的回回答是，当时无忧三角零里边它的代码呢百分之九十啊都会用 TS 全部重新写一遍。 而且很多地方会涉及到原理性的变化，会涉及到原理性的变化，没办法。
但是所以说这里边有很多的困难，要升级到三点零，三点零现在还没有出来。 有的时候，你在网百度里面去搜到什么五又三点零，他说的是什么五又啊五又c l i三点零，这个东西早就出来了，都是个脚手架，就是脚手架三点零，五又本身它的核心库三点零还没有出来，还没有出来。 目前，社群。 ，还在激烈的争论，有很多的提案。
其中一个比较几，我就说了几个比较确定性的东西，这几个是确定的，一个是函数组件，现在目前已经确定下来，一定是有这个东西。 另外一个跟 TS 更好的结合，第三个呢是组件的生命周期会发生，到底怎么变化我也不知道，它只是说会发生比较大的变化。 这个呢跟那个 React 差不多，到了 React 十五一个版本之后，它的生命周期也发生了很多变化，因为生命周期，其实这个东西跟那个开发的。 实战有关系，就是说它一个技术出来之后，它一开始不是很成熟，可能呢官方文章呢也没有写的那么详细，社区呢也没有那么发达。
那么它出来了一些技术过后，可能有一些人在乱用，在乱用。 对，就比方说刚才说的那个 Creative 和蒙蒂的，你去百度，我放你去百度吧，发现很多人，所以我教你不要去相信百度了。 你发现很多人都往把它往那个 Creative 里边写，而他对无忧的理解是非常肤浅的。 所以说。
就很多人去滥用它的生命周期函数，包括 React，React 真的是把它逼急了！ 他直接把一些生命周期函数直接标记为不可用了，不让你去用这个生命周期函数了，直接给你干掉了！ 就是有些人不太了解它的原理，又又跑去滥用。 所以学技术，最好是把原理彻彻底底搞清楚。
因此，它的生命周期呢可能会因可能会因为这个原因啊发生了一些变化。 到底具体怎么变，那么拭目以待吧！ 我也不知道它怎么到底怎么变。
## 最后一个，我也是一个
不太确定的地方，它到底是一个进化还是革命？ 什么叫革革命？ 就是把之前的全部推翻重来，完全以之前只是沿用了这个名字而已，基本上是一个新框架了，这是革命。 那么进什么字进化？
进化，就是说之前的所有东西，我基本上让你都能用，都能用，而且呢不强推让你用新的方式，这是进化。 它到底用哪种模式来开发这个五六三零零？ 我也不知道，我也不知道，可能大概率是进化。 因为之前用五幺写的系统太多了，他一下子呢把它全部推翻重来，我估估计有点困难，有点困难。
但是，要进化的话，他要开发这个东西就很麻烦了，这里边很多困难，这里边可能涉及到很多五幺的核心、核心、核心那个原理，所以这里的我也不展开。 但是我能想象到这里边有多困难，非常恼火。 我也不知道他怎么去解决。 我分分担，我分目前呢非常期待能够看到五幺三点零，它能解决五幺二点里面的很多问题。
好吧，这就是我晚上啊介绍了一些东西那这就差不多了，差不多了。 ，因为前几天刚才说了，前几天，占占用了太多的时间。 这里呢还有很多的知识，还有莫莉卡还没介绍，我怕时间不够。 那么接下来，我就把这个时间呢交给莫莉卡，好吧？
结束了，结束了。 有什么不明白的地方，在群里面问，然后。 也有那个视频课，就是程，所以说这一块，的知识是已经是讲完了，已经是讲完了。 但是无忧的知识肯定是没有结束的，你要想无忧里边还有这么多东西，你肯定还要花费大量的时间来学习。
欢乐的时光总是过得太快，还有很多课的，就是的知识也非常的重要。 我希望认认真真地听一下，不要到时候你的时候，又遇到的麻烦，那到时候又听不到了啊我希望以后呢还有机会能够上这样的课吧，我也挺喜欢上这样课的，好吧？ 那么现在把时间交给莫里卡。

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

**`frontend-vue-ssr-master/frontend-vue-ssr-master/04. 路由处理与数据预取/src/router.js`**

```javascript
import Vue from 'vue';
import VueRouter from 'vue-router';

Vue.use(VueRouter);

export default function () {
  const router = new VueRouter({
    mode: 'history',
    routes: [
      {
        path: '/',
        component: () => import('./components/home.vue')
      },
      {
        path: '/demo',
        component: () => import('./components/demo.vue')
      }
    ]
  });
  return router;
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

**`frontend-element-source-master/frontend-element-source-master/2.a.编写组件功能/src/App.vue`**

```markup
<template>
  <div id="app">
    <h1>基础布局</h1>
    <el-row>
      <el-col :span="23"><div class="grid-content bg-purple-dark"></div></el-col>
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
import ElRow from '@element/Row.vue';
import ElCol from '@element/Col.vue';

export default {
  name: 'app',
  components: {
    ElRow,
    ElCol,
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

**`frontend-element-source-master/frontend-element-source-master/9.a.准备工作/jest.config.js`**

```javascript
module.exports = {
  moduleFileExtensions: [
    'js',
    'jsx',
    'json',
    'vue',
  ],
  transform: {
    '^.+\\.vue$': 'vue-jest',
    '.+\\.(css|styl|less|sass|scss|svg|png|jpg|ttf|woff|woff2)$': 'jest-transform-stub',
    '^.+\\.jsx?$': 'babel-jest',
  },
  transformIgnorePatterns: [
    '/node_modules/',
  ],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@element/(.*)$': '<rootDir>/src/components/element/$1',
  },
  snapshotSerializers: [
    'jest-serializer-vue',
  ],
  testMatch: [
    '**/tests/unit/**/*.spec.(js|jsx|ts|tsx)|**/__tests__/*.(js|jsx|ts|tsx)',
  ],
  testURL: 'http://localhost/',
  watchPlugins: [
    'jest-watch-typeahead/filename',
    'jest-watch-typeahead/testname',
  ],
};
```

**`frontend-element-source-master/frontend-element-source-master/9.a.准备工作/index.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="ie=edge">
  <title>Document</title>
  <link rel="stylesheet" href="https://unpkg.com/element-ui/lib/theme-chalk/index.css">
  <script src="https://unpkg.com/vue/dist/vue.js"></script>
  <script src="https://unpkg.com/element-ui/lib/index.js"></script>
</head>
<body>
  <div id="app">
    <el-link disabled @click="handleClick">链接</el-link>
    <el-link href="https://www.baidu.com/" @click="handleClick">链接</el-link>

  </div>

  <script>
    const vm = new Vue({
      el: '#app',

      methods: {
        handleClick () {
          console.log('xxx');
        }
      }
    })
  </script>
</body>
</html>
```

**`frontend-element-source-master/frontend-element-source-master/8.c.测试Link组件/jest.config.js`**

```javascript
module.exports = {
  moduleFileExtensions: [
    'js',
    'jsx',
    'json',
    'vue',
  ],
  transform: {
    '^.+\\.vue$': 'vue-jest',
    '.+\\.(css|styl|less|sass|scss|svg|png|jpg|ttf|woff|woff2)$': 'jest-transform-stub',
    '^.+\\.jsx?$': 'babel-jest',
  },
  transformIgnorePatterns: [
    '/node_modules/',
  ],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@element/(.*)$': '<rootDir>/src/components/element/$1',
  },
  snapshotSerializers: [
    'jest-serializer-vue',
  ],
  testMatch: [
    '**/tests/unit/**/*.spec.(js|jsx|ts|tsx)|**/__tests__/*.(js|jsx|ts|tsx)',
  ],
  testURL: 'http://localhost/',
  watchPlugins: [
    'jest-watch-typeahead/filename',
    'jest-watch-typeahead/testname',
  ],
};
```

## 相关资料

- [README.md](../../materials/frontend-vue3-main_frontend-vue3-main_1.%20%E5%85%A5%E9%97%A8_01.%20%E6%90%AD%E5%BB%BA%E5%B7%A5%E7%A8%8B_vue3-app-vue-cli_README~0b063cba.md)
- [package-lock.json](../../materials/frontend-vue3-main_frontend-vue3-main_1.%20%E5%85%A5%E9%97%A8_01.%20%E6%90%AD%E5%BB%BA%E5%B7%A5%E7%A8%8B_vue3-app-vue-cli_package-lock~1cc45b88.json)
- [package.json](../../materials/frontend-vue3-main_frontend-vue3-main_1.%20%E5%85%A5%E9%97%A8_01.%20%E6%90%AD%E5%BB%BA%E5%B7%A5%E7%A8%8B_vue3-app-vue-cli_package~a8ed09f1.json)
- VUE-企业级的解决方案.mp4（音视频，未随站发布）
- Vue-复盘总结与强化提升.mp4（音视频，未随站发布）
- Vue-组件化的开发体验.mp4（音视频，未随站发布）
- Vue-组件间的数据通信.mp4（音视频，未随站发布）
- Vue-综合性的项目实战.mp4（音视频，未随站发布）
- Vue-颠覆式的开发方式.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[VUE-企业级的解决方案](VUE-%E4%BC%81%E4%B8%9A%E7%BA%A7%E7%9A%84%E8%A7%A3%E5%86%B3%E6%96%B9%E6%A1%88.md) ｜ 下一篇：[Vue-组件化的开发体验](Vue-%E7%BB%84%E4%BB%B6%E5%8C%96%E7%9A%84%E5%BC%80%E5%8F%91%E4%BD%93%E9%AA%8C.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/reference.md)
