---
disableNunjucks: true
title: "其他API"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "08 vue"]
---

# 其他API
> **合集**：笔面试专题 ｜ **模块**：08 vue ｜ **阅读**：约 26 分钟 ｜ **篇目**：1788 / 2037

**导语**：Vue 其他 API 速览——99% 的时间用不到，但要知道有这些东西。三组：**Vue.config 全局配置**（silent/optionMergeStrategies/errorHandler/ignoredElements/keyCodes…）、**全局 API**（**use 插件=运行 install(Vue, options)**、compile 需完整版、Vue.extend 是组件注册的底层）、**冷门选项与指令**（propsData/renderError/errorCaptured/inheritAttrs/v-pre/v-cloak/v-once）。

## 本篇路线

- **全局配置 Vue.config**：
  - **silent**（默认 false）：true 后不再打印日志/警告（如 props 类型不匹配）
  - **optionMergeStrategies**（混合策略）：mixin 与组件同名 created **默认钩子两个都运行**——可自定义（**钩子要求返回数组**；**mixin 没写时是 undefined 要判断**）
  - **devtools**：调试工具开关（默认 true，生产版 false）
  - **errorHandler**：**运行中所有错误都会运行它**——一般**发到服务器记日志**
  - **warnHandler**：警告信息，同理
  - **ignoredElements**：不在 Vue 元素列表的自定义标签（my-l）会被**当组件找、找不到报错**——加入列表（数组/正则）后**按自定义标签渲染不报错**
  - **keyCodes**：自定义键盘修饰符——keyCodes.v = 86 → @keydown.v
  - **performance**：devtools 性能调优开关（很少用）
  - **productionTip**：控制「当前是开发模式」提示——Vue CLI 打包自动生产模式，设 false 不显示
- **全局 API**：
  - **Vue.use(插件)**：插件=**提供 install 方法的对象**——use 时运行 install，**第一参数 Vue 构造函数、第二参数 use 时传的配置**；install 里啥都能干：**Vue.prototype.myMethod（全实例都有）、注册全局组件/混合/filter**（**注册全局要有底：影响所有组件**）
  - **Vue.compile**：模板字符串编译成 render 函数——**只在完整版可用**；**Vue CLI 预编译 → 打包结果不含编译代码（非完整版）→ 用不了**；要动态编译需 **runtimeCompiler: true**（默认 false，开了打包变大）
  - **Vue.observable**：对象深度变响应式（getter 依赖收集 / setter 派发更新）
  - **Vue.version**：版本号字符串
  - **Vue.extend**：组件配置 → **生成继承自 Vue 的构造函数**——**所有注册的组件内部都是 extend 生成的**（所以 Vue 组件和 Vue 差不多）
- **冷门选项**：
  - **propsData**：手动 new 组件构造函数（extend 场景）时传 props——**测试场景**用
  - **renderError**：render 报错时转而运行它（错误对象+h）渲染错误信息
  - **errorCaptured**：捕获**子孙组件（后代）**错误的生命周期钩子
  - **extends 与 mixin 实际一样**：mixin 可数组（使用多个）、extends 单个（继承单根性）——**都遵循混合策略**
  - **inheritAttrs**：声明了 a/b 却多传 c → **c 默认跑到根元素上做 attribute**；设 false 不去
  - **comments**：模板注释要不要编译进去（默认 false）
- **冷门指令**：
  - **v-pre**：**跳过该元素和子元素的编译**——原样显示（{{ data }} 原样输出）；提高编译效率
  - **v-cloak**：**没用 Vue CLI 预编译时**，页面先渲染 {{ }} 再替换（闪一下）——编译前加属性、编译后移除 → CSS `[v-cloak] {display: none}` 先隐藏
  - **v-once**：只渲染一次，之后视为静态内容不再对比重渲染
- 内置组件（component/transition/keep-alive/slot）之前都讲过

## 正文

### 一、全局配置 Vue.config

**silent**（默认 false）：设 true 后**控制台不再打印日志和警告**——比如 props 声明 number 却传了 string 的那些警告就没了。

**optionMergeStrategies（混合策略）**：mixin 混入与组件有同名选项时用谁的？**生命周期钩子的默认策略是两个都运行**（mixin 的 created 和组件的 created 都跑）。可以改：

```js
Vue.config.optionMergeStrategies.created = (parent, child) => {
  if (!parent) return child
  if (!child) return parent
  return [child]        // 钩子要求返回数组（依次运行）；只返回自己的就只跑自己的
}
```

**两个细节**：钩子策略**要求返回数组**；**有些组件没混入（parent 是 undefined）、有些自己没写（child 是 undefined）——都要判断**。**这是全局配置，影响所有组件**。

**errorHandler / warnHandler**：**运行过程中发生的所有错误都会运行 errorHandler**（参数：错误对象、组件、错误信息）——一般用它**把错误发送到服务器记日志**（记录用户使用时发生了什么错误）；warnHandler 处理警告，同理。

**ignoredElements**：Vue 定义了很多原生元素（div/span/a/h1…）；**不在列表的自定义标签（如 my-l）会被当成组件去找，找不到就报错**。把这个配置加入列表（**数组或正则**）——模板里用它时按**自定义标签**渲染（浏览器本身支持自定义标签），不报错。

**keyCodes**：自定义键盘事件修饰符——`Vue.config.keyCodes.v = 86` 后就能写 @keydown.v（键盘码 86 才触发）。

**productionTip**：控制「你当前运行的是开发模式，部署请用生产模式」那段提示——**Vue CLI 打包时自动变成生产模式**，设 false 不显示即可。

### 二、全局 API

**插件与 Vue.use**：插件没什么神奇——**一个提供 install 方法的对象**：

```js
const myPlugin = {
  install(Vue, options) {      // use 时运行；Vue=构造函数，options=use 时传的配置
    Vue.prototype.myMethod = () => {}   // 所有实例都有这个方法了
    // 也可注册全局组件/混合/filter——影响所有组件，心里要有底
  }
}
Vue.use(myPlugin, { /* 配置随便传 */ })
```

**Vue.compile**：把**模板字符串编译成 render 函数**——**只在完整版可用**。**Vue CLI 有预编译**：打包时组件直接编译成 render 函数，运行时没有模板、不需要编译——所以**打包结果不含编译代码（非完整版），compile 用不了**。真要运行时动态编译：vue.config.js 配 **runtimeCompiler: true**（默认 false，开了打包结果变大）。

**Vue.observable**：把对象变成**响应式**——深度遍历重新定义属性：**getter 里做依赖收集、setter 里做派发更新**。

**Vue.extend**：传入组件配置 → **生成一个继承自 Vue 的构造函数**。**Vue 里所有注册的组件，内部都是用 extend 生成构造函数的**——所以「Vue 组件」和 Vue 本身差不多，就是继承出来的。

### 三、冷门选项

- **propsData**：手动通过构造函数创建组件实例（extend 场景）时传 props 用——**测试场景**常用
- **renderError**：render 渲染报错时，**转而运行它**（参数：错误对象 + h）渲染错误信息
- **errorCaptured**：生命周期钩子——捕获**子孙组件（子组件或子组件的子组件）**的错误
- **extends vs mixin**：**实际上一样**（都遵循混合策略、都能改策略）；语义差别——mixin 可配数组（使用多个功能）、extends 只能单个（继承有单根性）
- **inheritAttrs**：组件声明了 a、b 两个 props，使用时多传了 c——**c 默认会跑到组件根元素上做一个 attribute**（继承 attribute）；设 false 就不去
- **comments**：模板里的注释要不要编译进产物（默认 false 不编译）

### 四、冷门指令

- **v-pre**：**跳过该元素和它的子元素的编译过程**——写啥显示啥（{{ data }} 原样输出）；能提高一点编译效率（**Vue CLI 预编译后意义不大**）
- **v-cloak**：**解决没用 Vue CLI（传统工程直接引 vue.js）时闪一下的问题**——浏览器先渲染出 {{ }}，Vue 编译挂载后才替换。**编译完成前元素带 v-cloak 属性、完成后移除** → 配 CSS `[v-cloak] { display: none }` 先隐藏，避免看到花括号
- **v-once**：**只渲染元素和组件一次**——之后的重新渲染视它为静态内容，**不再对比、不再重渲染**

## 本篇要点

- **config**：silent 关警告；**混合策略可改（钩子返回数组、undefined 要判）**；**errorHandler 发日志**；ignoredElements 放行自定义标签；keyCodes 自定义修饰符
- **插件 = install(Vue, options)**；**compile 要完整版**（CLI 预编译后不可用，runtimeCompiler 可开）；**Vue.extend 是组件注册的底层**
- **propsData 测试场景**；**errorCaptured 捕后代错误**；**inheritAttrs 多余属性落根元素**
- **v-pre 跳编译 / v-cloak 防闪烁（配 display:none）/ v-once 只渲染一次**

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

，除了前面学习的东西，五U里边还有一些额外的API，这些API，就放松心情，看一看，过一过就OK了。 平时我估计，百分之九十九的情况你都遇不到的，看一下吧，快速的过一下。 找到这个五U的官方网站，进入它的API这个列表。
## 首先，看到它这里边，五U的文档实实际上是写的非常好的啊
它的 API 里边它是分门别类的给你罗列出来了，一个是全局配置，全局配置呢就是告诉你的，是无异物里边有一个 config 这么一个对象，这个对象里边有很多的配置，这里都是它的配置随便看一些吧。 一个是 silent，啥意思？ 安静，单词是安静的意思。 它的默认值呢是 force，就不安静，不安静会怎么样？
它会在控制台里边给打印一些日志、警告？ 像有的时候在 写一个无语组件的时候，不是有些属性吗？ 这些属性是可能会给它一些约束，比方说这个属性是一个 number 类型，但是你给它传一个 string，那么就会收到一个警告？ 就是这么一些警告的东西。
它默认呢是会打印出来的。 如果说你把它设为去了过后，它就不会打印了，就这么简单。 看一下吧。
然后，还有一个就是 option merges strategies ，这是叫做什么？
叫做配置混合策略，这啥意思？ 就是在无忧里边，有可能会用到一些混合。 你看，像这种，比方说的无忧一个组件叫 comp，它里边混合了别的配置，comp config 一，config 二，可能混合了一些别的配置。 那么在混合的时候，如果说遇到了两个混合一样的，啥意思？
就比方说这两个里边儿，比方说它和它都有一个配置叫做 created ，假设，都有一个配置叫 created，那么到底用哪一个？ 用我自己组件的，还是用它的？ ，这里边，无用，它有一些默认的策略。 这个默认的策略，可以参见这里。
自定义选项的默认混入策略是它默认的情况。 ，像这对这种生命周期钩子函数，它的策略是两个都用。 你说你这个要也会运行里边的 create 也会运行，组件里边的 create 呢也会运行。 但是，这种情况，你是可以修改的。
怎么修改？ 其实非常简单，你就可以用它这个东西叫做混合策略。 你可以改它，比方说随便改一改吧，这些东西都无所谓，因为，平时也不怎么会去改它。 比方说这里呢有一个配置，那我这里就不写模块了，就直接写到这儿了。
有一个配置，比方说这里边有个created啊，这里输出一下，config created，好，有这么一个东西。
然后，我在组件里边呢去混合一下mixins，config，那么自自然而然，这个created呢肯定会运行
然后组件里边呢也有一个create的，这里输出一下，app create，好了，那么现在是两个都有create的，那么都要运行的，下面分析吧
这里可以看到，这里边是不是两个都运行了？ ，那如果说我这里边我不希望，我不希望我的组件里边在混入的时候，是像这种create这个这种生命周期钩子函数，我希望它只运行一个。 比方说，就运行组件里边写的，不运行别的，那怎么办？ 就可以使用这种方式，来去改写它的混合策略。
比方说，这里的复制过来，拷贝过来，这是一个全局配置，它会影响所有的组件，注意这边，给它写上。 在混合这个 create 的时候，你按照这个函数定义的方式来进行混合，它会给你传这么一些东西。 第三个参数实际上用不到的，给你传两个东西，一个是。 你的配置里边的可以的，就这个函数它会给你传进来。
把它分割一下，也就是它这边，它会这样子，它会把这个给你传到这儿来，然后，把这个你自己组建的，传到这儿来，明白这意思吧？ 就这么个意思。 所以说你然后这两个函数，看你用哪一个，你返回就完事儿了。 ，实际上这里返回了，它有个要求。
我这里就顺便说一些细节，像那种生命周期构造函数，它要求你返回一个数组，这个数组里边的函数，它会一依次运行比方说我这里该该怎么来写？ 这可以这样子写，因为这是一个全局的，你要考虑到有些组件它并没有混合，并没有混合，它就是这个就是 undefined。 有些组件，它自己没有写这个 create 的，那么这个就是 undefined。 所以说，我这里，你这里，应该去判断一下。
如果说你没有这个 parents 的，那我就。 return love, 不，return child，那我就返回自己的。 如果说你没也没有自己的，有有就是有他，但是没有他，那我就返回 parent？ 你自己控制一下就完事儿了。
如果说两个都有的话，默认情况是怎么样？ 默认情况是这样子的？ 它两个都会运行。 看一下吧，保存，默认情况是不是两个都会运行？
那如果说你只希望运行一个，两个都有的时候只运行自己的，那么就返回一个保存。 你看一下，刷新是不是只运行了自己？ 这个东西是可以控制的，就这么个意思这里说一下就完事儿了。 下面这个配置呢是一个布尔值，表示呢什么意思？
它默认是开启的。 生产版呢就是打包过后它默认变成force了，这什么意思？ 它这个就是控制这个的，就这个东西，就是Dev Tools。 不是有些调试工具？
在开发的时候，一般会把它开启，其实也不用管它，默认就是开启的。
然后这下面这个 error handler，这做错误处理的
就 Vue 里边，在运行的过程中，凡是发生的所有的错误，它都会运行这个钩子函数。 那么这边在你这里边，你可能会去做一些事儿，比方说把错误对象传进来，哪个组件啊出了错误？ 那么这里边还有一些特定的错误信息，你可以在这个函数里边去输出看一下，就非常简单。 那这里边如果说你要用它的话，一般来说可以用它像服务器。
利用一个 API 向服务器呢发送一个错误，比方说我这个客户端遇到一个错误了，服务器那边做个日志记录，记录一下，将来呢可以去看一下，这些用户在用的网站的时候，他那边发生了什么错误？ 要把发发送到服务器，就是起这么一个作用。 OK，那么下面这个 Warm Handler 就是一些警告，警告信息。 刚上面是错误，下面是警告，那警告信息呢也可以用类似的方式啊发送到服务器下面这个 Ignore 的。
elements 表示什么意思？ 表示忽略的一忽略一些元素。 就是五幺五，它里边它是其实定义了很多元素，比方说像像什么div，像什么span，像什么a，像什么那个h一h二h三等等，它定义了很多元素。 这些元素，它默认就会把它当成element元素，它不会把它当成组件。
但是如果说你不在这些元素列表之列的，比方说你自己写了一个东西，叫做。 My l，比方你是自己写了这么一个东西，那么这个东西，view，它发现它不在这个列表里边，因此，它会把它当成一个组件来处理，它就会去找这个组件。 如果说它在发现这个组件没有注册，找不到，那就会它就会给你报一个错误信息？ 就这么个意思。
那么这个 ignore element 什么意思？ 其实非常简单，它就意意思就是把这个添加到这个表里表，就是个列表里边。 ，你看，它告诉你可以这样子写，给他一个数组，或者是给他一个正则表达式。 都可以，它会把满足这个条件的东西，就加入到列表里边。
将来，如果说你在页面、你在模板里边使用它的时候，它发现它并不是一个组件，而且，它在那个列表里边，因此，它不会报错，它就会它渲染出来就是这个东西，它就会渲染这个东西出来。 因为浏览器本身就是支持自定义标签儿，所以说它就会一个自定义标签的形式，给你渲渲染出来，就这么一个意思。 ，然后下面这个 key codes。 表示的键盘，这个什么意思？
就是说，无用里边它不是有一个键盘事件，一个指令？ 在模板里边有一个指令叫键盘事件，比方说这里，给它给个DIV，给它注册一个点，一个键盘鼠标就是按键事件，可以这样注册，K down，键盘按一下，可以有些修修饰符，什么修饰符？ 比方说可以加Enter？ 是不是？
只有当回车键按下的时候，它会运行里边的函数。 就这么个意思。 ，那么这个东西能不能自定义？ 它就可以通过这个配置来自定义。
Key codes，比方说这里给它加上个加上一个 V，八十六，那么这里就可以写 V 了。 那么就是当键盘码为八十六的时候，它才会运行这个 handler，就这么个意思，非常简单。 ，下面，performance 是那个这个地方，这个就是 Dev Tools 里边控制 Dev Tools 里边一个性能调优的。 其实这个东西，我也没怎么用。
一般来说，我要看性能的话，我就会用那个浏览器原生的这个 performance 。 将来有机会的话，讲一讲这个 performance performance ，还给你提供了一些 API ，可以在程序里边去使用。 将来有机会讲一讲吧，这个都是一些非常进阶的知识了。 ，下面这个，production type 这个，其实是让每一次新建的通过 Vue 颗粒啊新建的工程里边都有，就这个，这个实际上啥？
这个非常简单，就一句话。 它就是一句话，你把它，它默认是给关，它这里给它关闭了，它默认是开启的，你把它设为 true ，或者注释掉，注释掉过后你会看到有一句话？ 默认就是 true，它告诉你，你目前这个无忧呢运行的模式呢是开发模式，希望呢你，在部署的时候呢把它变成那个 production ，就是生产环境模式。 其实这个玩意呢你都不用关心，因为你在用无忧颗粒打包的时候，它已经把它自动变成生产模式了。
它就是给你提示这么一段话。 通过这个属性，你可以控制这个段话到底显不显示，就这么简单。 把它设为 false 过后，它就不显示啊，就这么。 因为你用了 Vue CLI 过后，这些东西都是 Vue CLI 自动管理的，你可以不用显示它了下一些，下边呢就是配置就完了。
然后就是一些全局的 API，什么叫全局 API ？
就是通过 Vue 构造函数的 API，你看这个什么 Vue set ？ ，delete？ ，然后还有什么注册全局指令，注册全局的过滤器，注册全局的组件，使用无忧的插件？ ，然后，使用混合。
其实插件很简单，下面分析插件吧。 有觉得插件可能很神奇，其实插件很简单，就是如果说你要使用一个你要写一个自定义插件的话，你就给它写一个对象，比方说非常简单，就写个对象 my plugin然后这个对象里边提供一个函数叫 install，这么一个函数。 这个函数，它会给你传入一些参数进来。 第一个参数呢就是无有实例，就整个无有 的构造函数。
第二个参数呢是一些配置。 这个配置呢来自于哪儿？ 来自于使用插件的时候传入的配置。 比方说你这里使用，到时候你用那个无有 use my plugin，然后给他传了一些配置进来。
那么这个配置呢就会传到这儿？ 你自己爱传什么配置，传什么配置，随便你。 那么在 install 里边，它就会运行这个函数。 当当你使用插件的时候，它就会运行这个函数。
这个函数里边，你可以做任何事情，比方说你可以往 Vue 的 prototype 里边加一个，加一个方法，my method。 那么从此以后，所有的 Vue 实例不就都有这个方法了吗？ ？ 放心，就这么个意思。
你可以在这里边做任何事情，明儿的意思吧？ 你可以在这里边通过 Vue 这个构造函数，去注册一些全局的组件，全局的。 混合全局的 filter，当然你注册全局的时候，你一定要心里边要有个底，就是你这个全局的会影响到所有组件，就做这么一些事情，你爱做啥？ 这就非常简单，就是插件。
所以说这个 use ，它就是使用一个插件，它就会运行这个插件的 install 方法。 OK，然后，下面就是 mixin 全局混合，这里有一个函数叫做 compile，给了它一个模板，这个模板就是一个字符串，它是一个工具函数。 这个工具函数，可以把，因为知道模 无忧里边儿它有一个编译？ 模板编译，它可以把一个字符串模板字符串编译成为一个 render 函数，这是之前说过的。
render 函数都是通过编译过来的？ 平时写的都东西都通过编译过来的。 但是有个前提条件，必须要在完整版可用。 什么叫完整版可用？
因为学过无忧可立，它有个预编译，它会把这个组件呢这里边的东西，就这里边写的东西，直接就可以编译成 render 函数，生成了打包结果。 所以说你真真正在运行的时候，实际上是没有模板的，不需要编译的，只有一个 render 函数。 由于无忧颗粒它这么做了，所以说无忧颗粒，它觉得我在打包的时候，在打包结果里边就没有必要有那些编译代码了，那些编译的运行时编译的那些代码我就不会进入到打包结果。 也就无忧颗粒打包之后，它不是一个完整版，它没有编译的，没有编译这个代码的。
所以说你这个函数，你是用不了的。 如果说你要在运行的过程中用这个函数，动态的去编译一些东西的话，尽管这种情况遇不到，基本上遇不到。 如果说你需要这样子做的话，那么你可以啊在 WU 里边开启运行时编译，之前讲过了？ 在 WU 可立里边怎么开启？
就是写一个配置文件，写个配置文件，配置文件里边加上一个叫做什么 runtime，跑哪去？ 叫什么 runtime compiler？ 把它默认是 force，就是运行时编译要不要用？ 它默认是不用，不用的话，打包结果就会小一些，没有编译代码。
那么，如果说你把它开启过后，它就会把编译代码呢加到这个打包解包里边。 那么你就可以使用这个方法了，在动态的去编译一些东西，就这么个意思。 它会把编编译成render函数。 你看，编译一个对象，对象里边有个render函数？
你复制给他，OK。 ，这个observable好像以前说过了？ 它就是做响应式的，它会把一个对象呢变成一个响应式对象，遍历这个对象，深度遍历这个对象所有东西，然后呢一个重新去定义它的属性。 把它变成有一个 getter，有个 setter？
getter 里边，setter 里边，getter 里边有一代收集，setter 里边呢有派发更新version 这个就是当前的无忧版本，它返回一个字符串。 如果说你需要用的话，那就去用吧下面是选项和数据，就是你在创建一个无忧，创建一个组件的时候，这个我说一下，这个上面前面个上面个全局 API 里边还有一个 view extend。 这个是什么意思？ 这个是做继承的，就是你给它传入一些组件配置，组件配置就写到中间。
你看，这是组件配置写到这儿，那么它会生成一个构造函数，它会给你一个构造函数。 这个构造函数继承自无忧。 为什么我要单独说一下这个？ 这个平时也不会用的。
这个为什么要说单独说一下？ 这是因为无忧里边所有的注册注注册组件，实际上它内部呢都是使用这种方式给你生成的一个构造函数。 因此，说。 那个 Vue 组件，跟那个 Vue 差不多。
你就因为这个 Vue Component 跟那个 Vue 其实就差不多。 为什么差不多？ 因为它就是继承它的，它就是继承它的。 怎么继承的？
就是通过一个天子来出来的，就这么个意思。 简单说一下就完事儿下面是选项和数据，就是你在做一个组件的时候，不是有些配置？ 有哪些配置？ Data 可以配置为一个 Object，可以配置为方形。
当然，组件里边呢最好就全部用方块，props，这个呢就是配置这个组件里边有哪些属性，这个没什么好说的吧？
然后 props data，这个平时也不怎么会去用，它一般用在什么情况？
用在 extend 的情况，就是说如果说你要手动的去产生一个组件的构造函数，那么这个时候如果说你要手动的去创建，通过创建构造函数的方式来创建一个 Vue 组件实例，那么你可以要传，如果说你要给它传一些 props 的话，传一些属性的话，要用 props data。 这样子方式给它传递，就这么个意思，就是不通过模板，我通过新建一个组件实例的方式，来这样子创建一个实组件。 这种情况，在一些非常特别的情况可能会用到，可能是一些测试场景吧，一些测试场景呢可能会用到。 将来会单独出一个测试的课，那么就会说到这个东西。
computing的，这个真没什么好说的，都学过的？
然后，还有就是组件实例里边儿
组件十不还是选项，还是选项。 上面是选项的是数据方面的选项？ 下面是DOM方面的选项，一个是EL。 这个EL，一般是用在这个六五U的时候，六一个五U的时候，在这里，所以可以配置一个EL？
这最早的时候是不是可以这样做的？ ，就这个东西都学过了？ Template是没什么好说的，就是模板。 Render函数，Render Error是什么意思？
这个是在组件里边，如果说组件遇到错误了。 那么，如果说你配置了它的话，它会按照这个函数定义的东西，你看吧，变成 error ，会它会给它会运行这个函数。 如果说组件运就是渲染的过程中发生了错误，那么比方说这个渲染过程中发生了个错误，它会把这个错误对象传到这儿，然后呢把这个创建虚拟结动物的传到这儿，你就可以渲渲染一些错误的信息，就这么个意思，就是运行它报错了，转而运行它。
然后生命周期钩子函数，这些都是学过的啊
像这两个也是学过的？ 这是跟那个 keep life 相关的。
然后就这一个这个， error capture 就是又是一个错误跟错误相关的，就是当的组件的，就是或自己啊不捕获一个来自子孙组件，它的子组件或者是子组件的子组件，就是后代组件，它如果说有错误的话，当前组件呢可以通过这个生命周期钩子函数能够捕获它
就这么个意思。 ，然后，就是组件内部的一些注册指令，注册指令，注册那个组件内部的局部注册一些 filter ，过滤器，局部注册一些别的组件，学过了？
然后还有啥？
parent，这是，就是通过这个 this 点 daughter parents 可以访问父组件的实例。 ，之前讲组件通信的时候，是不是讲过 parents 一个 children？ 可以动态的访问当前组件是哪个组件在用它，哪个副组件用它，当前组件用到了哪些子组件？ ，Mixin 配置那个混合的，extends 的这个，其实跟那个 Mixin 一样的，实际上是一样的。
我觉得它这里应该是设计上设计上的一些原因吧，我不知道。 ，这两个实际上是一样的，Mixin，它不过它，它是可以配置为一个数组，就是混合一个数组，这个呢只能是。 混合一个，配置单个。 从含义上来，从语义上来讲的话，确实有些区别。
语义上的话，它是继承，继承有单根性，就一个子类只能有一个父类？ 它是继承。 ，混合，就是使用混合的含义是使用，我要使用一些功能，所以说它可以有多个？ 是一样的，它们都是遵循那个混合策略。
有混合策略都是可以改的。
然后上面下面这个 project provide inject ，这个以前也是讲过的啊
其实没什么的，还有一个 name 的，就是组件的名字，有的时候有用？ 特别是 keep live 的时候，或者是组件在自我递归的时候，那么？ 看允许模板递归的调用自身，那么这个时候，可以用这个名字。 之前做那个树形目录的时候，是不是用到过它这个 delimiters 表示分割符，就是的模板里边，一般是通过两个左括号、两个右括号来表示一个分割符，里边就是 JS 代码。
那么这个东西实际上是可以改的，你比方你比方它改成这个样子的。 那么之后，在模板里边就是以这个开头，以这个结尾，有点像 ES6的模板字符串了？ 就改变它的就是分割的风格。 这玩意也没必要去改它。
讲过了？ 这个玩意是做那个函数组件的。 这个玩意呢是在做那个微末的绑定的时候，指定默认的情况下，这个 prop 呢是 value，event 呢是 input，啊来做双向绑定的，一个语法糖。 那么这个玩意是可以改的这个玩意也好像也是讲过的。
它默认情况下，如果说你没有一个组件里面没有声明一些属性，像这种。 一个组件里边，我属性呢可能只声明了一个两个，A和B。 结果，你给我传了一些别的玩意进来。 我在使用汤姆的时候，可能传了一些C。
那么这个C会跑到哪儿去？ 会跑到这个组件的根元素上面去。
然后根元素是个DIV，那么这个C就跑到根元素做一个属性传过去了，这叫做继承 attribute ，inherit attribute
那么这个，你可以把它设为 force。 设为 false 过后，这个就不会到那黑面双塔上面去了，它是这里其实跟你说的很详细，然后 comments ，这个是因为你在模板里边可能会写一些注释，那么在编译的时候，要不要编译到编就把那个注释编译进去，默认是 false 就不要编译注释了，就生成出来就没有注释了，这个，如果说你需要那个注释的话，你把它开启完事儿，然后让一个组件实例里边，可以通过一些多勒符号，访问到一些。 信息，这边你可以看一下吧，你自己去看一下。 我懒得去讲了，其实也没啥说的了。
下面一些指令，大部分都学过。 说一下这个指令吧，说一下这个指这两个这两个指令，一个是 V pre，啥意思？ ，这个呢是就是你可以把它加到一个模板的标签里边，做一个指令。 那么它的意义就是跳过这个元素。
和它的，比方说它里边还有一些子元素，它里边的子元素和这个元素，就跳过它的编译过程。 那么这里边，它就会把它原封不动的显示出来，明白这意思吧？ ，就这么个意思。 跳过它的编译过程，那么它就会把它原封不动的显示出来。
比方说，随便来一个吧，这里边再显示一个，这里写个DIV。 这里边，再来一个，再来个H二。 显示个啥？ 显示个 data 吧，开头是这些的吧？
默认情况下这个肯定是要编译的？ 肯定是要编译的。 你看，那么如果说你把它写个 v pre，那么它就不编译了，它是啥样就显示啥样，就这么简单，就这么简单。 其实再看一下它的，把打印出 this，看它的虚拟字母节点。
在当前 V Node 里边，DIV 里边有两个节点，一个是 H 一、H 二。 那么 H 二里边它就是它会生成虚拟 DOM 节点，这个没问题。 只是，它里边的东西呢就不会再经过编译了，就是这个东西它就不会再去解析了，就这么个意思。 就里边写的是啥，就跟那个 Pre 元素是一样的，差不多的？
写的是啥我就显示啥，就这么个东西。 如果说需要的话，你就写上。 ，它可以提它可以提高一点编译，提高一点编译效率。 不过这个，为什么没有讲到那个效率优化那一块？
因为真通过无忧颗粒打包出来的东西，都完全都是编译好了过后，是编译好的东西，都完全编译好了。 ，然后这个 clock ，这啥意思？ 因为这个东西其实跟没什么关系，因为用了无忧颗粒过后，它有个预编译，编译完了过后直接是 render 函数了，所以说都不存在这样的问题了。 就是说，如果说没有使用无忧颗粒，或者是。
可能没有预编译的情况下，没有预编译的情况下，它就会出现一个问题，就是的模板，可能比方说这里，它可能页面上它就会一开始出现这个东西，它一开始会出现这个东西，显示这个东西，然后再经过编译变成虚拟多母节点，然后再替换掉，明白这意思吧？ 它一般就会闪一下，它就会先出现这个，一般就会先出现这个，然后，编译结束过后变变成虚拟多母节点，然后再经过挂载，再替换掉这些元素。
然后在最终显示出来所看到的正确内容，就会闪一下
那这个主要是解决这个问题的。 不过，有了无忧颗粒过后，这个东西就没什么用了。 它主要是在没有使用无忧颗粒，就是在非常传统的工程里边，你直接引用了一个无忧js，你把那个你把无忧的东西就在最早的时候，把无忧东西是不是直接写到这里边了？ 它一开始浏览器会把它渲染出来，你写啥渲染啥。
然后，再经过无忧编译，编译完了过后再把它替换
所以说你会看到闪一下。 那么这个就起这么一个作用。 ，加上一个v，clock，你把它写到这儿。 写到这儿的目的是什么？
目的，它就是，当它还没有编译，就是Vue还没有编译完成之前，那么它就会给这个div呢加上这么一个加上这么一个属性，因为这个属性浏览器本身是可以在元素里面加任任何属性的。 于是，你就可以使用一个style源，你就可以使用一个这个东西，v，clock。 因为这个元素它本身一开始就有这个属性？ 我又不会去动它，然后，就把它设为 display none ，就这么简单。
把它设为 display none，选用属性选择器？ 选中有这个属性的元素，是不是选中了它？ 先把它隐藏，所以一开始它里边的东西再多，你看不见的。
然后我又编译完成过后，它会自动的把这个指令把这个东西给它去掉，把这个指定属性给它去掉，就这么简单，就避免了闪一下？
避免了它里边有些东西一开始浏览器渲染出来。 看到一些全是花括号，两个大括号的东西，然后，五友编译完了过后一挂载，才把它替换成正确的内容，就避免闪一下，就起这么一个作用。 我用五友颗粒没什么用。 v one，这个我都忘了，看一下吧。
只渲染元素和组件一次，那么也就是说后边的重新渲染，它就会被视为静态内容，就之前显示啥，现在就显示啥。 有这个动这个动的，它就不再对比了，明白意思吧？ 它就不会再进行重渲染了，就这么个意思。 ，就唯唯望万事，还有啥？
没啥东西了，没啥东西了。 下面一些内置组件全部都讲完了？ Component是做一些动态组件的，用意思来表示它最终生成什么元素。
然后，Transition这两个这两个呢是做动画效果的
Taper Life讲过了，Slot是插槽，讲过的？ 一看 Vue API 也就这么些东西，好了吧？ 那么这样子，我就把这个 Vue 的东西呢就讲完了。 ，后边呢会简陆续的讲一讲 Vue Router 啊 Vue 是一些进阶知识本篇就到这了。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-vue-master/frontend-interview-vue-master/10. 过渡和动画/课堂代码/test.html`**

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
    <ul>
      <li>title 1</li>
      <li>title 2</li>
    </ul>
    <button>交换</button>

    <script>
      var btn = document.querySelector("button");

      // 当浏览器下一次渲染之后，调用回调
      function raf(callback) {
        requestAnimationFrame(() => {
          requestAnimationFrame(callback);
        });
      }

      function getY(dom) {
        return dom.getBoundingClientRect().top;
      }

      function applyTransition(dom, initY) {
        var curY = getY(dom); //记录变化后的位置
        var dis = initY - curY; //计算位置的差值
        dom.style.transform = `translateY(${dis}px)`;
        // 渲染之后
        raf(() => {
          dom.style.transition = ".5s";
          dom.style.transform = "none";
          dom.addEventListener(
            "transitionend",
            () => {
              dom.style.transition = "none";
            },
            {
              once: true,
            }
          );
        });
      }

      btn.onclick = function () {
        var ul = document.querySelector("ul");
        var li1 = document.querySelector("ul li:nth-child(1)");
        var li1Y = getY(li1); // 拿到li1的初始位置
        var li2 = document.querySelector("ul li:nth-child(2)");
        var li2Y = getY(li2); // 拿到li2的初始位置
        ul.insertBefore(li2, li1); // 没有任何过渡效果的变化

        applyTransition(li1, li1Y);
        applyTransition(li2, li2Y);
      };
    </script>
  </body>
</html>
```

**`frontend-interview-vue-master/frontend-interview-vue-master/05. diff/课堂代码/demo2.html`**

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
    <div id="app" style="width: 500px; margin: 0 auto; line-height: 3">
      <div>
        <a href="" @click.prevent="accoutLogin=true">账号登录</a>
        <span>|</span>
        <a href="" @click.prevent="accoutLogin=false">手机号登录</a>
      </div>
      <div v-if="accoutLogin" key="1">
        <label>账号</label>
        <input type="text" />
      </div>
      <div v-else key="2">
        <label>手机号</label>
        <input type="text" />
      </div>
    </div>
    <script src="./vue.js"></script>
    <script>
      new Vue({
        el: "#app",
        data: {
          accoutLogin: true,
        },
      });
    </script>
  </body>
</html>
```

**`frontend-vue-ssr-master/frontend-vue-ssr-master/05. vue-cli3构建SSR/.eslintrc.js`**

```javascript
module.exports = {
  root: true,
  env: {
    node: true
  },
  'extends': [
    'plugin:vue/essential',
    'eslint:recommended'
  ],
  parserOptions: {
    parser: 'babel-eslint'
  },
  rules: {
    'no-console': process.env.NODE_ENV === 'production' ? 'warn' : 'off',
    'no-debugger': process.env.NODE_ENV === 'production' ? 'warn' : 'off'
  }
}
```

**`frontend-vue-ssr-master/frontend-vue-ssr-master/10. nuxt-generate/components/Tutorial.vue`**

```markup
<!-- Please remove this file from your project -->
<template>
  <div class="relative flex items-top justify-center min-h-screen bg-gray-100 sm:items-center sm:pt-0">
    <link href="https://cdn.jsdelivr.net/npm/tailwindcss@2.1.2/dist/tailwind.min.css" rel="stylesheet">
    <div class="max-w-4xl mx-auto sm:px-6 lg:px-8">
      <a class="flex justify-center pt-8 sm:pt-0" href="https://nuxtjs.org" target="_blank">
        <svg width="218" height="45" viewBox="0 0 159 30" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M55.5017 6.81866H60.1727L70.0719 22.9912V6.81866H74.3837V29.7345H69.7446L59.8135 13.5955V29.7345H55.5017V6.81866Z" fill="#003543" /> <path d="M93.657 29.7344H89.6389V27.1747C88.7241 28.9761 86.8628 29.9904 84.5113 29.9904C80.7869 29.9904 78.3684 27.3059 78.3684 23.4423V13.2339H82.3865V22.5976C82.3865 24.8566 83.7594 26.4276 85.8171 26.4276C88.0712 26.4276 89.6389 24.6598 89.6389 22.2377V13.2339H93.657V29.7344Z" fill="#003543" /> <path d="M107.64 29.7344L103.784 24.2342L99.9291 29.7344H95.6492L101.596 21.1242L96.1074 13.2339H100.485L103.784 17.9821L107.051 13.2339H111.461L105.94 21.1242L111.886 29.7344H107.64Z" fill="#003543" /> <path d="M120.053 8.25848V13.2339H124.627V16.6063H120.053V24.7974C120.053 25.0725 120.162 25.3363 120.356 25.531C120.55 25.7257 120.813 25.8353 121.087 25.8357H124.627V29.728H121.98C118.386 29.728 116.035 27.6323 116.035 23.9687V16.6095H112.801V13.2339H114.83C115.776 13.2339 116.327 12.6692 116.327 11.7349V8.25848H120.053Z" fill="#003543" /> <path d="M134.756 24.5446V6.81866H139.066V23.1864C139.066 27.6067 136.943 29.7345 133.349 29.7345H128.332V25.8421H133.461C133.804 25.8421 134.134 25.7054 134.377 25.4621C134.619 25.2188 134.756 24.8888 134.756 24.5446Z" fill="#003543" /> <path d="M141.649 22.0409H145.799C146.029 24.6006 147.728 26.2308 150.472 26.2308C152.923 26.2308 154.623 25.2501 154.623 23.2199C154.623 18.3085 142.331 21.7129 142.331 12.9395C142.334 9.17515 145.568 6.55945 150.215 6.55945C155.05 6.55945 158.317 9.34153 158.516 13.6306H154.388C154.193 11.6341 152.632 10.2918 150.207 10.2918C147.953 10.2918 146.548 11.3397 146.548 12.9427C146.548 18.0173 159 14.2226 159 23.1576C159 27.4131 155.504 30 150.474 30C145.279 30 141.882 26.8563 141.654 22.0441" fill="#003543" /> <path d="M24.7203 29.704H41.1008C41.6211 29.7041 42.1322 29.5669 42.5828 29.3061C43.0334 29.0454 43.4075 28.6704 43.6675 28.2188C43.9275 27.7672 44.0643 27.2549 44.0641 26.7335C44.0639 26.2121 43.9266 25.6999 43.6662 25.2485L32.6655 6.15312C32.4055 5.70162 32.0315 5.32667 31.581 5.06598C31.1305 4.8053 30.6195 4.66805 30.0994 4.66805C29.5792 4.66805 29.0682 4.8053 28.6177 5.06598C28.1672 5.32667 27.7932 5.70162 27.5332 6.15312L24.7203 11.039L19.2208 1.48485C18.9606 1.03338 18.5864 0.658493 18.1358 0.397853C17.6852 0.137213 17.1741 0 16.6538 0C16.1336 0 15.6225 0.137213 15.1719 0.397853C14.7213 0.658493 14.3471 1.03338 14.0868 1.48485L0.397874 25.2485C0.137452 25.6999 0.000226653 26.2121 2.8053e-07 26.7335C-0.000226092 27.2549 0.136554 27.7672 0.396584 28.2188C0.656614 28.6704 1.03072 29.0454 1.48129 29.3061C1.93185 29.5669 2.44298 29.7041 2.96326 29.704H13.2456C17.3195 29.704 20.3239 27.9106 22.3912 24.4118L27.4102 15.7008L30.0986 11.039L38.1667 25.0422H27.4102L24.7203 29.704ZM13.0779 25.0374L5.9022 25.0358L16.6586 6.36589L22.0257 15.7008L18.4322 21.9401C17.0593 24.2103 15.4996 25.0374 13.0779 25.0374Z" fill="#00DC82" /></svg>
      </a>
      <div class="mt-8 bg-white overflow-hidden shadow sm:rounded-lg p-6">
        <h2 class="text-2xl leading-7 font-semibold">
          Welcome to your Nuxt Application
        </h2>
        <p class="mt-3 text-gray-600">
          We recommend you take a look at the <a href="https://nuxtjs.org" target="_blank" class="text-green-500 hover:underline">Nuxt documentation</a>, whether you are new or have previous experience with the framework.<br>
        </p>
        <p class="mt-4 pt-4 text-gray-800 border-t border-dashed">
          To get started, remove <code class="bg-gray-100 text-sm p-1 rounded border">components/Tutorial.vue</code> and start coding in <code class="bg-gray-100 text-sm p-1 rounded border">pages/index.vue</code>. Have fun!
        </p>
      </div>
      <div class="flex justify-center pt-4 space-x-2">
        <a href="https://github.com/nuxt/nuxt.js" target="_blank"><svg
          class="w-6 h-6 text-gray-600 hover:text-gray-800"
          xmlns="http://www.w3.org/2000/svg"
          xmlns:xlink="http://www.w3.org/1999/xlink"
          aria-hidden="true"
          role="img"
          width="32"
          height="32"
          preserveAspectRatio="xMidYMid meet"
          viewBox="0 0 24 24"
        ><path d="M12 2.247a10 10 0 0 0-3.162 19.487c.5.088.687-.212.687-.475c0-.237-.012-1.025-.012-1.862c-2.513.462-3.163-.613-3.363-1.175a3.636 3.636 0 0 0-1.025-1.413c-.35-.187-.85-.65-.013-.662a2.001 2.001 0 0 1 1.538 1.025a2.137 2.137 0 0 0 2.912.825a2.104 2.104 0 0 1 .638-1.338c-2.225-.25-4.55-1.112-4.55-4.937a3.892 3.892 0 0 1 1.025-2.688a3.594 3.594 0 0 1 .1-2.65s.837-.262 2.75 1.025a9.427 9.427 0 0 1 5 0c1.912-1.3 2.75-1.025 2.75-1.025a3.593 3.593 0 0 1 .1 2.65a3.869 3.869 0 0 1 1.025 2.688c0 3.837-2.338 4.687-4.563 4.937a2.368 2.368 0 0 1 .675 1.85c0 1.338-.012 2.413-.012 2.75c0 .263.187.575.687.475A10.005 10.005 0 0 0 12 2.247z" fill="currentColor" /></svg></a>
        <a href="https://twitter.com/nuxt_js" target="_blank"><svg
          class="w-6 h-6 text-gray-600 hover:text-gray-800"
          xmlns="http://www.w3.org/2000/svg"
          xmlns:xlink="http://www.w3.org/1999/xlink"
          aria-hidden="true"
          role="img"
          width="32"
          height="32"
          preserveAspectRatio="xMidYMid meet"
          viewBox="0 0 24 24"
        ><path d="M22.46 6c-.77.35-1.6.58-2.46.69c.88-.53 1.56-1.37 1.88-2.38c-.83.5-1.75.85-2.72 1.05C18.37 4.5 17.26 4 16 4c-2.35 0-4.27 1.92-4.27 4.29c0 .34.04.67.11.98C8.28 9.09 5.11 7.38 3 4.79c-.37.63-.58 1.37-.58 2.15c0 1.49.75 2.81 1.91 3.56c-.71 0-1.37-.2-1.95-.5v.03c0 2.08 1.48 3.82 3.44 4.21a4.22 4.22 0 0 1-1.93.07a4.28 4.28 0 0 0 4 2.98a8.521 8.521 0 0 1-5.33 1.84c-.34 0-.68-.02-1.02-.06C3.44 20.29 5.7 21 8.12 21C16 21 20.33 14.46 20.33 8.79c0-.19 0-.37-.01-.56c.84-.6 1.56-1.36 2.14-2.23z" fill="currentColor" /></svg></a>
      </div>
    </div>
  </div>
</template>
```

**`frontend-vue-ssr-master/frontend-vue-ssr-master/10. nuxt-generate/components/NuxtLogo.vue`**

```markup
<template>
  <svg class="nuxt-logo" viewBox="0 0 45 30" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M24.7203 29.704H41.1008C41.6211 29.7041 42.1322 29.5669 42.5828 29.3061C43.0334 29.0454 43.4075 28.6704 43.6675 28.2188C43.9275 27.7672 44.0643 27.2549 44.0641 26.7335C44.0639 26.2121 43.9266 25.6999 43.6662 25.2485L32.6655 6.15312C32.4055 5.70162 32.0315 5.32667 31.581 5.06598C31.1305 4.8053 30.6195 4.66805 30.0994 4.66805C29.5792 4.66805 29.0682 4.8053 28.6177 5.06598C28.1672 5.32667 27.7932 5.70162 27.5332 6.15312L24.7203 11.039L19.2208 1.48485C18.9606 1.03338 18.5864 0.658493 18.1358 0.397853C17.6852 0.137213 17.1741 0 16.6538 0C16.1336 0 15.6225 0.137213 15.1719 0.397853C14.7213 0.658493 14.3471 1.03338 14.0868 1.48485L0.397874 25.2485C0.137452 25.6999 0.000226653 26.2121 2.8053e-07 26.7335C-0.000226092 27.2549 0.136554 27.7672 0.396584 28.2188C0.656614 28.6704 1.03072 29.0454 1.48129 29.3061C1.93185 29.5669 2.44298 29.7041 2.96326 29.704H13.2456C17.3195 29.704 20.3239 27.9106 22.3912 24.4118L27.4102 15.7008L30.0986 11.039L38.1667 25.0422H27.4102L24.7203 29.704ZM13.0779 25.0374L5.9022 25.0358L16.6586 6.36589L22.0257 15.7008L18.4322 21.9401C17.0593 24.2103 15.4996 25.0374 13.0779 25.0374Z" fill="#00DC82" />
  </svg>
</template>

<style>
.nuxt-logo {
  height: 180px;
}
</style>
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

**`frontend-element-source-master/frontend-element-source-master/1.b.关于css/BEM.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="ie=edge">
  <title>Document</title>
  <style>
    .box {
      display: flex;
      margin-bottom: 20px;
      padding: 20px ;
    }

    .box--red {
      background-color: red;
    }

    .box--yellow {
      background-color: yellow;
    }

    .box .box__input {
      width: 400px;
      height: 30px;
      border-color: #ccc;
      border-width: 1px;
      outline: none;
    }

    .box .box__btn {
      width: 100px;
      background-color: #38f;
      color: #fff;
      border: none;
      outline: none;
    }
  </style>
</head>
<body>
  <div class="box">
    <input type="text" class="box__input">
    <button class="box__btn">百度一下</button>
  </div>

  <div class="box box--red">
    <input type="text" class="box__input">
    <button class="box__btn">百度一下</button>
  </div>

  <div class="box box--yellow">
    <input type="text" class="box__input">
    <button class="box__btn">百度一下</button>
  </div>
</body>
</html>
```

**`frontend-element-source-master/frontend-element-source-master/9.a.准备工作/.eslintrc.js`**

```javascript
module.exports = {
  root: true,
  env: {
    node: true,
  },
  extends: [
    'plugin:vue/essential',
    '@vue/airbnb',
  ],
  rules: {
    'no-console': process.env.NODE_ENV === 'production' ? 'error' : 'off',
    'no-debugger': process.env.NODE_ENV === 'production' ? 'error' : 'off',
  },
  parserOptions: {
    parser: 'babel-eslint',
  },
};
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
- README.md
- 响应系统.md
- 响应系统.md
- 响应系统.md
- [package-lock.json](../../materials/frontend-interview-vue-master_frontend-interview-vue-master_14.%20%E5%85%B6%E4%BB%96API_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_demo_package-lock~146b3ec1.json)
- [package.json](../../materials/frontend-interview-vue-master_frontend-interview-vue-master_14.%20%E5%85%B6%E4%BB%96API_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_demo_package~4c4d2426.json)
- [package-lock.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20Vue%E5%85%A5%E9%97%A8%E5%88%B0%E5%AE%9E%E6%88%98%E6%9D%83%E5%A8%81%E5%BC%80%E5%8F%91%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E6%BA%90%E7%A0%81_19.%20%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2_news-app_package-lock~2b1faea6.json)
- [package.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20Vue%E5%85%A5%E9%97%A8%E5%88%B0%E5%AE%9E%E6%88%98%E6%9D%83%E5%A8%81%E5%BC%80%E5%8F%91%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E6%BA%90%E7%A0%81_19.%20%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2_news-app_package~2e05907a.json)
- 2022.08.05__vue笔面试学习指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[长列表优化](/2026/12/05/duiyi/1787-interview-m08-013/) ｜ 下一篇：[模式和环境变量](/2026/12/05/duiyi/1789-interview-m08-015/) ➡️ ｜ 返回模块 ｜ 所属合集
