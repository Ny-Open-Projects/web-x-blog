---
disableNunjucks: true
title: "路由切换动画"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "08 vue"]
---

# 路由切换动画
> **合集**：笔面试专题 ｜ **模块**：08 vue ｜ **阅读**：约 24 分钟 ｜ **篇目**：1793 / 2037

**导语**：Vue Router 面试题——**路由切换动画**。本质没有新知识：**路由切换=组件销毁与创建 → 给 router-view 包一层 transition**。难点在两个细节：跳动修复（绝对定位）与**方向由路由顺序决定**（meta.index + 导航守卫 + Vuex）。

## 本篇路线

- **基础**：\<transition name="left"\> 包住 router-view——**leave-active**（transition .5s + opacity 0 + translateX(-50%)）旧组件左退；**enter**（translateX(50%)）新组件从右进；**忘记类名查官网「进入/离开的类名」**
- **跳动修复**：新旧组件都是常规流块盒、共存时上下排列 → **离开组件 position: absolute + width: 100% + left: 0**
- **再写 right 动画**（translateX 正负互换）；**方向需求**：导航 Home(0)→About(1)→User(2)——**路由决定 left/right**
- **数据流**：路由 → **仓库（Vuex）** → App 计算属性 name → transition name——跨组件通信用仓库
- **Vuex 模块**：switchTransition（state.direction 默认 left、mutation changeDirection）；**Vue.use(Vuex)** 忘了报「不是构造函数」
- **守卫判断**：**beforeEach((to, from, next))** 里 **from.matched[0].meta.index vs to.matched[0].meta.index**（matched 是数组——嵌套路由，取第一个）；**每个路由配 meta.index**（新路由往后排、调 index 即调顺序）；**index 大→小 = right（往回）**；store.commit("switchTransition/changeDirection", dir)

## 正文

### 一、transition 包 router-view

路由从 home 切到 about = home 组件销毁、about 组件创建——**切换就发生在 router-view 的位置**。Vue 里给组件销毁/创建做过渡 = **包 transition**：`<transition name="left"><router-view /></transition>`。样式（scoped）：**.left-leave-active**——离开全程应用：`transition: all .5s; opacity: 0; transform: translateX(-50%);`（旧组件往左消失）；**.left-enter**——新组件 DOM 插入前：`transform: translateX(50%)`（从右边 50% 处开始），插入后该类消失、配合 .5s 过渡滑回原位。**类名忘了就查 Vue 官网「进入/离开的类名」**——原理不能忘：监控组件的移除与新增，各自应用样式。

### 二、跳动与双向动画

**跳动问题**：切换时页面先上下排开再收回去——把过渡时长改成 15s 观察：**两个组件共存期间是上下排列的**（都是常规流块盒）。**修复**：离开的组件**绝对定位**（脱离文档流不影响别人）：`.left-leave-active { position: absolute; width: 100%; left: 0; }`（绝对定位后宽度变自动，手动撑满）。再补 **.right** 动画（translateX 正负互换）。**方向需求**：导航顺序 Home→About→User，从 Home 到 About 往左滑、从 User 回 Home 往右滑——**类名是动态的，由路由决定**。**推理**：这个数据是响应式的、且**只有路由有资格改它**——路由 → 数据 → App 组件渲染 = **跨组件通信 → 用仓库**。

### 三、Vuex 仓库与守卫判断

**建仓库**：`npm i vuex@3.6.2`（**Vue2 项目要装旧版**——npm 上已到 4.x，不兼容；遇事不决查官网/查版本列表）。store/index.js：**createStore（createStore）+ modules: { switchTransition }**——模块只做一件事：**state: { direction: "left" }**（默认方向）+ **mutation changeDirection(state, newDirection) { state.direction = newDirection }**。**坑①**：报「不是构造函数」——**忘了 Vue.use(Vuex)**；**坑②**：调试工具里 state 空——**modules 拼错**。main.js 引入 store。App 组件：**computed name() { return this.$store.state.switchTransition.direction; }** 交给 \<transition :name="name"\>——仓库改值动画方向即变。**路由端**：判断逻辑放哪？**导航守卫 beforeEach((to, from, next))**——它天然知道「从哪来到哪去」。**怎么比？给每个路由配 meta.index**：Home=0、About=1、User=2——**扩展友好**：新路由往后排，调 index 即调导航顺序。守卫里：**from.matched[0].meta.index** 与 **to.matched[0].meta.index**（**matched 是数组**——可能匹配嵌套多层，meta 配在第一个）比较，先打印确认（user→home：1→0）；**direction = indexFrom > indexTo ? "right" : "left"**（大的变小=往回走=向右）；**store.commit("switchTransition/changeDirection", direction)**（模块要 **namespaced: true**）。验证：调试工具里 direction 随切换在 left/right 间翻转。**方法论收尾**：方向（思路）定了，中间遇到的 API 忘了查 API、版本问题解决版本——**方向找不到才是真出问题**。

## 本篇要点

- **transition 包 router-view**：**leave-active 左退 + enter 右进**；类名忘了查官网
- **跳动 = 常规流块盒共存**；**离开组件 absolute + width 100%** 修复
- **方向由路由决定 → 仓库中转**：**meta.index 标序 → beforeEach 比 matched[0].meta.index → commit 改 direction**
- **matched 是数组**（嵌套路由），meta 取第一个；**index 大→小 = right**
- **方法论**：先把「路」打通，细节问题（API/版本）都能解

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

来讲一讲这个路由的切换动画。 其实之前讲这个无右的时候讲过关于这个动效动画的使用？ 如何应用动画，如何应用过渡效果到那个无右的页面里边去。 那么的路由，其实它也是组件的切换。
比方说从 home 切换到 about，什么意思？ 这个 home 组件销毁掉。
然后？
about组件生成不就是在做这个事儿吗？ 在哪儿？ 在这儿，在这儿，这个位置不就是来替换掉匹配到的组件？ 匹配到组件在哪儿？
就在这儿？ about home由这儿，其实，在这个位置就会发生组件的销毁以及呢组件的创建，而之前学过的 Vue 里边如何来实现一个那个过渡效果？ 就非常简单吗？ 就是在组件销毁和组件创建的地方给它包一个什么包一个transition，所以本篇啊其实没有什么新知识，就过去学过的知识就完全能够搞定。
只不过，我不讲，可能呢想不到包一个transition不就完了吗？ 那么这里边的组件销毁和组件切换的时候，不就会不不就会运用这个样式？ 那么样式，给它取一个名字，随便来一个吧。 比方说要做一个动画，切换组件的时候，就切换这一块组件的时候，销毁的组件往左边退出，然后，新生成的组件呢往右边进来，那么都是一个往左边滑动的效果。
那这样子，给它取个名字叫 left，表示往左边滑动。 那行了，接下来就给它写一些那样式就完事儿了，然后给它写一个 sc，style scoped。 ，要加上一个 scoped 啊那么什么内样式？
## 首先销毁的组件的内样式
那这里，如果说你忘记了，比方说袁，就这里就忘记了，其实我真忘了。
然后，就查一查五月的官网，在教程里边，然后找到那个列表过渡，你看一下官网这里边写的内样式啊
知道，原来在这儿。
## 首先离开的时候呢
它会应用全程会应用这个样式？ 那行了，我就把这个样式呢写上去。 你离开的时候应用的是什么？ 这里写上换替换成什么？
替换成 left，它就会应用这个类类样式。 那么这个类样式，我就让这个这里边的组件啊往右往左边消失。 那怎么消失？
## 首先给它加上一个 transition ，表示一个过渡效果，零点五秒吧
然后，再加上一个
加了个啥？ ，加上一个 opacity 零？ 慢慢消失。
然后，再往左边滑动，然后加上一个 transform，translate x，你看 x，负的百分之五十吧
行了，再来切换看看一下，就这么简单home，你看是不是往左边跑了？ ，但是，跑的时候。 那右边的东西就是新创建的，就是消失的组件，搞定了？ 往左边飞出了。
那么新生成的组件？ 新生成的组件应该往右边滑入？ 所以说，对新生成的组件，来查一下内样式，就是 enter 。 最开始的时候，就是把这个新生成的组件的 DOM 插入到页面的时候，插入到页面之前，那么我先让它呢再往左边靠一点，就是 left enter。
就是插入这个，这个玩意我不不多解释了。 你只要就是你可以忘记这些内样式，但是，你它原基本原理你不能忘。 ，就是这个动元素还没有插入到页面的时候，我先让它再往左边去一点，那么就是 transform，translate x 百分之五十。 那么这样子，这个组件在最开始的时候，它本来应该在中间的？
，它是不是本来应该在中间的？
然后，往左、右边跑百分之五十，就这么个意思呃，然后，等它真正的应加入进来之后，动木元素插入到页面之后，我再把它的，因为这个类样式就消失了
插入到动木插入到那个页面之后，这个类样式就消失了。 ，消失了之后，再给它应用 transition。 零点五秒，然后回到正常的状态，就完事儿了，完事儿了过来看一下，Home，你看是不是这样子就滑动过来了？ 其实本质上，并没有什么复杂的，就是利用过渡效果里边监控组件的移除和新增，移除的呢利用一些样式，新增的呢又应用一些样式，就把这个事情就搞定了，一个transition。
套一个 rotate 搞定。 那么现在，还有一些小的细节，一些细节处理起来就不是那么容易了。 就跟软件里边八零二零原则是一样的，就是百分之八十的功能，百分之二十的代码就可以解决。 那么剩下的百分之二十的功能就比较麻烦了，可能要写更多的代码。
然后比方说这里，切换的时候，有一个小问题，它有点跳动
那么它为什么会有跳动？ 把时间改长一点，比方十五秒钟。 因为在这十五秒以内，来切换一下，你看是不是两个组件是共存的？ 这个组件还没有消失，这个组件，还没有正在进入，那么是不是两个组件共存等它十五秒之后，滑动完了之后，那么这个组件消失，消失了过后，那么它自然就漂跑上去了。
根本原因，是因为这两个元素呢都是常规流的快核，所以它们两个元素共存的时候呢是上下排列的。 那么这样子？ 你知道原因之后，那就很简单了。 你只要把这个，比方退出这个，变成一个绝对定位，变成绝对定位之后，那么它的是不影响它的位置了？
跟它的位置跟它就没有关系了。 那么现在，把这个离开的组件呢变成一个绝对定位，好，然后设置，因为绝对定位之后，它的宽度变成自动的了。 我要保持它的宽度仍然是撑满整个包含块的，所以该宽度呢设为百分之百。 好试一下啊这样子一来，下面分析。
现在呢倒是没有影响它的位置，那它位置为什么跑到右边去了？ 这个再设设置一个 naps 零吧再来刷新啊没问题了？ ，就搞定了！ 这样子就滑动过来了把时间再调回去，零点五秒零点五秒再试一下，刷新。
Home，你看，是不是就有这个效果了有这个效果之后，还有一些事，得考虑进去。 ，比方说这里，是往左边滑动的。 那么如果说我要往右边滑动怎么办呢来再写一个。 比方说如果说要往右边滑动，那么是不是很简单？
把这个代码复制一下，然后稍微修修改改也就完事儿了。 ，right, left. 那么就是往右边跑了，就是百分之五十？ 其他都一样的。 ，然后，这个 left 呢是负的百分之五十，就没了，就是变成 right？
如果说你要往右边滑动，就这样子完事儿再看一下，右边滑动是完事儿了那么接下来，如果说我有这么一个需求，听好，看能不能能不能发挥自己的想象力把这个事情搞定。 我有这么一个需求。 就是，我这里不有一个导航吗？ 它的顺序是 Home About User ，首页、关于以及用户中心。
那么如果说我要往左边还是往右边滑动，取决于这个导航的位置。 那怎么办？ 比方说我要从这个 Home 到 About 的时候，那么是往左边去的。 这个时候，是往左边跑的。
那么现在我是往右边跑？ 那么从二八号层呢回到洞 home ，又是往右边跑的，就它到底是往左边跑还是往右边跑，那是不一定的。 也就是再换句话说，就这里的类名，它是不一定的，它是动态的，懂的意思吧？ 我如何来实现这么一个点？
可以暂停视频，好好想一想，都是学过的知识。 那如何来实现？ 那如何实现？ 那我这里一个思路。
其实本质上，这里肯定是动态的，这毫无疑问的。 你不能写死。 那这里要写动态的？ 那么你这个数据应该是响应式的数据，所以这个数据，肯定毫无疑问的来自于一个响应式的东西。
那么关键是个数据，谁能改变它？ 谁有权利改变它？ 是这个组件有权利改变它吗？ 并不是。
谁有能力改变这个数据？ 应该是路由。 你想想这个道理是不是？ 比方说这里，访问这个 home，一开始在 home，不，一开始在首页。
然后，现在到到 about，比方说那个切路由切换到 about 的时候，那么应该是从 home 滑到 about？
切换到 about 的时候，是和从 home 滑到 about，应该是往左边滑动。
然后，从 about 滑到 user 的时候？
路由切换到 user 的时候，那么应该是也是往左边滑动； 反之，从 user 切换到 appos，从 user 切换到 home，那么应该往右边滑动。 所以说，到底应该是向左还是向右，是由路由的变化决定的。 此处画一个图，把这个打开。 ，我他妈又出问题了，这玩意儿。
这玩意儿老出问题了。 ，好了，现在下面分析，画一个图。 比方说，这个是路由，路由决定了什么？ 决定了到底应该是向左，left，向左边滑动，还是说应该是向右边滑动？
就到底应该是向左还是向右，是由谁决定的？ 是由路由来决定的。 比方说，这里是 router，它来决定到底应该向左还是向右。 那么向左到底应该是向左还是向右？
这个数据，又会影响到 APP 这个组件里边的。 这里是 APP 组件，APP 的 Vue。 ，刚才写了个组件，就是 APP 的 Vue 这个组件的根组件。 这个数据，它又会重导致重新渲染这个 APP 的 Vue。
那么渲染它的时候，它就会确定刚才看到的一个地方，就会确定这个地这个位置的值。 所以说，再看这个图。 这个位置的值实际上来自于哪？ 来自于这儿，而这里的值变化它会影响到这儿，而这里的值呢又由路由来决定。
那么你可以琢磨一下，这个这个值是啥啥玩意儿？ 路由可以影响这个数据，这个数据呢又会影响这个组件，所以明显是一个跨越组件的通信？ 那么这一块，就是应该是一个作为一个仓库。 那么你可以使用 Vuex。
也可以使用，你自己定一个，就是用那个仓储模式。 之前写过的一个简单的仓库模式，也可以搬到。 反正，就是这个数据，这个数据得是响应式的，它改变它，改变它了过后，它就会影响这个组件的渲染。 那么，比方说，我用 VUX 来做吧来试一下。
那么这里，我需要安装一个 VUX，停止安装 VUX，然后，在。 ！ ，写错了！ mi vix，人找不到了吗？
vix我都我都有点忘了那个。 我找一下，万事遇事不决，查官网。 以后你看袁连那个都忘了，不知道那无所谓的。 对，的，是这个 NPM I VX。
我看一下到底什么情况导致安装失败？ ，应该是版本，应该是版本。 ，我安装一个旧版本吧，安装一个 VX 的旧版本。 ，因为，这个项目，我是用的之前的派一点杰森，它的无忧的版本，可能在二点几的版本，可能有点旧了，所以说无忧x，它不支持这个版本。
那么我这里，去查询一下吧，查询一下npm无忧，无忧x，看它的版本有哪些，看它目前更新到哪个版本了。 ，发现目前已经到四点版本了，之前用的是三点几的版本行嘞，那我就安装单独安装一下。 VUX的三十个版本，好看一下，排点节省。 那么这样子，安装成功，三点六点二，那行了？
就用这个版本吧那么VUX安装成功了之后，在的工程里边去新建一个文件夹，叫做Stone。 ，其实这里边没有写，没写多少东西。
然后这里边我就写一些基本代码，然后导入这个VUX from
views，然后这边的 export default ，直接导出六一个 views ，然后，这里写上一个配置，配置里边，写上一个 module ，就是要使用模块的方式？
然后这里去新建一个模块，这个模块，要就做一件事儿，确定那个路由的方向，确定动画的方向
把它叫做 switch switch transition，表示切换的时候，它的一些相关的数据。 那么这里边 data 里边啊 state 里边只需要写一个数据就行了，就 direction ，就是方向。 默认的方向，该写个默认的方向吧。 默认的方向是 left，向左边切切换，随便写个默认方向。
然后，给它写了一个 mutation mutation可以改变方向，change direction给它写个 new direction
那么这样，这里我要做的事情，这还有一个 state。 要做的事情很简单，就是给这个 state 的 direction 呢重新赋值，赋值为 new state new direction。 完事儿了。
然后这边把模块导入进来，import，这些呢基本操作我就不讲了啊
switch tracing from 那个 switch tracing，行了。
然后，这就创建了一个 Vuex，创建好了 Vuex 之后，还要把这个 Vuex 导出的这个仓库啊应用到的 MediaJS 里面去，import store from
from，stone里边index，把这个写进去仓库也有了，仓库也有了。 行了，把它运行出来。 这一块，先大暂时打个问号吧。 npm run so现在有一个仓库了。
这个仓库其实做的很简单，就一个模块。 当然，在实际开发中，还有一些别的仓库模块儿？ 我这里就写了这个关于动画切换的方向这个模块儿，它里边就提供了一个字符串儿，字符串呢就是往左边滑动。 其实，如果说你在项目里边只有这么一个仓库的话，甚至根本就不需要 Vuex ，一个简单的仓库就模式就可以搞定了。
这里应该是报错了，看一下报了什么错误。 ，他说我这个。 我这个仓库里边的一个代码，它不是一个构造函数。 我看一下，应该是这个，好出来了他，他说我没有使用这个无用use啊啊这些事情，有段时间没有碰无用了。
这个课呢是我后边补充的，所以呢好多地地方都忘了，忘了都很正常，忘了就忘了。
然后这里无用use
使用插件，Windows妥了。 那么现在通过VUE这个调试工调试栏？ ，叫什么？ Skip，在这里边也可以看到的仓库，仓库。
我看一下仓库？ ，在这儿，仓库。 那么目前，数据呢是空的，啥都没有。 ，然后，现在也不对，现在的数据为什么是空的？
应该是这，应该是 modules 这单词写错了。 好了，磕磕绊绊的，好把这个解决了。 那目前的仓库里边，你看 state 里边有个 switch transition 有个对象，对象里边有个属性 device 型。 那么这个是不是就是刚才的数据？
数据是这儿？ 它有可能是 left，有可能是 right？ 那么它会影响 Vue 的组件。 那么现在 Vue 的组件里边，只需要做一件事儿，把这个数据放到哪儿？
放到组件的这个位置，就完事儿了。 那放，直接放。 ，这里就直接写上一个，也不去搞一些花里胡胡哨的了，就直接写一个 export。 Default.，这里边写个 computed 吧，一个数一个计算属性就是方向，这边就行。
方向来自于哪儿？ 来自于 this store 的 state。 要不然打打印一下，打印一下吧。 Created. Created.再输出一下。
有段时间没碰了，这种玩意儿玩意儿都忘得差不多了。 Stone，好保存，看一下，刷新。 ，return，这里还要return一个value，行吧，我就return一个value吧Stone里边呢有一个仓库，里边有一个在哪儿？ 就是整整个的全部数据，全部数据在哪儿？
a state，就是 state，state里边，明白了那么这里返回的就是 this state a state，然后，switch direction direct a transition transition direction就把这个数据呢放到哪？ 放到这儿？ 仓库里边的数据变化是不是会导致这个计算属性发生变化？ 计算属性的发生变化，就会导致这个地方的刷新完事儿了！
刷新。 那么你看，目前的仓库里边的数据是什么？ 仓库里边的数据是 left，所以说，它是往左边滑动的。 那有一天把仓库的数据变了，比方说我这里变了，别把它变成 right，你看不能改吗？
在这里不能改吗？ right，我这里要个保存！ ，不能改吗？ 那在这里改了。
Right. 好，保存。 现在我刷新。 那么现在就是往右边滑动的。 那么现在我，也就是说这条路是不是打通了？
这边到这边的这条路是不是就打通了？ 你建立一个仓库，里边有个字符串，然后这个字符串的值，就决定了这个组件它应该是向哪边滑动。 那剩下的就是最后一件事了，就是从这边打通这边到这边路由切换的时候。 我要能够重新设置这个值，那么这个玩意又怎么做？
那么要到路由那边去了到路由那边去啊路由这边，设置了三个路由，一个是 Home，一个是 About，一个是 User。 那么不将来可能还有更多的导航？ 还可能有十来个都有可能。 那么如果说在这里强行判断的话，也不是很好判断，也不知道在把代码写到哪个地方。
所以说，这里首先要考考虑第一个点就是，要把这个逻辑判断的代码写到哪儿？ 那写到哪儿？ 你想来想去的话，你只能写到导航守卫里边去了。 为什么？
导航守卫在做什么事儿？ 当从一个路由切换到另一个路由的时候，是不是会经过一段代码？ 那段代码是不是就可以判断它到底是从哪一个路由切换到哪一个路由于是，在这里，写上一个，给它插入一个路由导导航守卫，好，在这里导航守卫，好，router这里是一个 before each？ 它里边传一个回调 to 到哪个路由？
from 从哪个路路由来的？ next 是一个函数，这个函数来决定它要不要切换过去。 那这里肯定最终还是要切换过去，只是，在切换的过程中。 ，在切换的过程中，我要判断你是从哪一个路由到哪一个路由，因为这里就涉及到一个问题，我到底要决定？
我到底是从 left 是使用 left ，还是使用 right？ 要去改变仓库，这里要做一件事儿，更改仓库中中的 direction 那个方向，要做这么一件事儿。 那要做这件事儿，就必须要知道我从到底是从哪一个路由跳到哪一个路由的。 那么这里把 from。
和 two 都打印出来，打印出来一看就明白了。 这忘记 API 了，完完全不可怕。 我这些玩意儿都忘的差不多了，忘的很干净的，这个 stone 是好像是我之前打印的？ 把它去掉，把它去掉保存，刷新。
然后看一下，这是 from 从哪一个路由来的？
这里还没有切换，切换一下，现在是 U 字儿，切换到 home下面分析。 一开始打印的是什么？ 打印的是，一开始打印的是这个 from，从哪个路由来的？ 从 user 这个路由来的？
它匹配到了哪儿？ 匹配到了这个路由配置？ 匹配到了这个路由配置就匹配到了这儿，matches ，表示匹配了路由配置。 它匹配到的是这个路由配置，那么到哪一个路由？
到这个路由，是不是到当前这个 home 这个路由？ 它匹配到了哪儿？ 匹配到的是。 ，就这个路路由配置？
那么如何通过这两个对象来判断到底应该是 left 还是 right ？ 你会发现，即便是做到了这一步，仍然不好判断，仍然不知道到底应该是 left 还是 right。 其实这里，需要一点想象力。 其实这里怎么来处理？
就这样处理。 我给每一个路由配置，它不是有个 meta 吗？ 可以写一些自定义的数数据在里边。 那么我给每一个路由呢加一个 meta 数据，一个元数据，给它标明一个索引，就哪个在前边儿，哪个在后边儿。
比方说这个 home 我给它设置一个 index 等于零，然后呢这个 robots 呢我给它设置一个 index 等于一，u 上的 index 等于二。 你看这样子将来是很好扩展的，将来新来一个路由。 那么我往后放，给它改变 index 就行了。 那如果说有一天而 about 要放到 right 后边，我要做的事情很简单，更改这个 index 的顺序就完事儿了？
那么这边它就可以根据这个 index 值来判断到底是 left 还是 right。 再来看一下，保存之后，从 home 切换到 about，那看一下这边，它匹配到了这个路由配置里边，是不是有个 meta？ meta 里边是不是 index 零？ 从哪里切换过来的？
从 index 零这个位置切换过来的？ 我就不用 care 它到底是从 home 还是从什么页面，无所谓的，反正你的 index 是零，从零切换到哪儿？ 切换到这个配置里边的 index 等于一？ 切换到这儿了，所以说从零到一，那么就是从前边到右，从左边到右边，那么怎么来怎么来滑动？
往这边滑动？ 你把个逻辑理清楚就可以的，就可以非常容易的理清楚了。 因此，这里首先经过一个判断， matches。 ，matches，叫啥？
叫这个 matched ，匹配的匹配的一个数组。 为什么是个数组？ 它因为它有可能是有那个嵌套路由，它可能匹配多个路由。 比方说，U 的里边还有一些子页面、子路由，那么这里呢可能会匹配多个，所以说只看第一个。
这里因为配置的 meta 都在第一个matches。
## 首先，这个路由的长度要大于零，匹配到的长度要大于零，你不能啥都没匹配到
from的match是length的要大于零。 这种情况下，要获取到左边和右边来获取一下，从左边的index，index一，或者是from从哪里来的？ from matches零点meta点index那么to呢是一样的。 ，这里是 two，好，来输出一下，index from ，以及呢 to from，好保存啊一开始没有输出，因为一开始它没有跳转过来路由。
然后来开始切换，而 boss 到 home，你看是从一切换到零，home 到 user 是从零到二，user 到二 boss 呢是从二到一？
然后二 boss 到 user 是从一到二
那么现在就是两个数字之间的比较，是不是很简单了？ 那方向是什么？ 方向就是一个三目运算符就可以了。 如果说 index from 大于了 to from？
这怎么写的？ index to index to，说明什么？ 说明大的变小了？ 是从这边点，从这边点到这边，大的变小了，由这儿到什么 home。
大的变小，大到小，那么这个时候是应该往右边滑？ 是不是应该往右边滑？ 那么这个时候，就应该是 right，否则的话就应该是 left，就完事儿了。 那么把这个表达式的值复制给谁？
复制给那个仓库。 那么现在要导入仓库了，import stone from stone仓库里边不有一个什么 stone 叫什么 dispatch？ ，是 dispatch 吧？ dispatch 是 X 吗？
叫 commit ，提交更改。 ，类型呢是有一个 switch transition。 ，我这里还要加个命名空间，namespaced namespaced true然后呢斜杠这个靠，这个没听叫啥？ 前进对 direction然后，给他一个数据，就是这个表达式，把这个表达式的数据扔进去，就完事儿了保存，看一下。
再关注一下仓库的变化。 ，一开始是 right，然后，点击 about，你看是不是变成 left 了？ 是变 left 了？ 它值变了。
现在这个调试工具更新了？ 调试工具更新了之后，我在哪里去看那个看那个列表？ ，这个我下来还得熟悉一下这个调试工这个调试工具，它的界面好像更新了，跟以前不太一样了。 ，我在哪里去看那个提交的数据列表？
那之后再说吧。 你看变 left 了？ 从这边变 left，然后切过来，它又变 right？ 就道理，就这么个道理。
原理，你只要做一件事儿，你只要把原理。 他怎么去做？ 方向搞定了，那么你就往这个方向走。 遇到什么样的问题？
什么API忘记了查API？ 版本出问题了，搞定版本。 那么本篇，就是一个很好的例子。 袁只知道这个方向，把方向确定了之后，管他中间遇到什么问题都是能解决的，而且还是很容易就能解决的。
但是你方向找不到的话，那就会出问题了。 你根本有这么多知识，你都不知道怎么去用它。 好了，就完事儿了！ 把这条路打通，把这条路打通就完事儿了。
OK，这就是本篇，讲这个路由切换的动效。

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

**`frontend-vue-ssr-master/frontend-vue-ssr-master/07. nuxt-router/nuxt.config.js`**

```javascript
export default {
  // Global page headers: https://go.nuxtjs.dev/config-head
  head: {
    title: 'nuxt-router',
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
    'element-ui/lib/theme-chalk/index.css'
  ],

  // Plugins to run before rendering page: https://go.nuxtjs.dev/config-plugins
  plugins: [
    '@/plugins/element-ui'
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

**`frontend-vue-ssr-master/frontend-vue-ssr-master/06. nuxt基本介绍/nuxt.config.js`**

```javascript
export default {
  // Global page headers: https://go.nuxtjs.dev/config-head
  head: {
    title: 'nuxt-demo',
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
    // https://go.nuxtjs.dev/axios
    '@nuxtjs/axios',
  ],

  // Axios module configuration: https://go.nuxtjs.dev/config-axios
  axios: {},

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

- README.md
- README.md
- README.md
- 响应系统.md
- 响应系统.md
- 响应系统.md
- [package-lock.json](../../materials/frontend-interview-vue-master_frontend-interview-vue-master_19.%20%E8%B7%AF%E7%94%B1%E5%88%87%E6%8D%A2%E5%8A%A8%E7%94%BB_%E8%B5%84%E6%96%99_demo_package-lock~59adecd2.json)
- [package.json](../../materials/frontend-interview-vue-master_frontend-interview-vue-master_19.%20%E8%B7%AF%E7%94%B1%E5%88%87%E6%8D%A2%E5%8A%A8%E7%94%BB_%E8%B5%84%E6%96%99_demo_package~32f4adc6.json)
- [package-lock.json](../../materials/frontend-interview-vue-master_frontend-interview-vue-master_19.%20%E8%B7%AF%E7%94%B1%E5%88%87%E6%8D%A2%E5%8A%A8%E7%94%BB_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_demo_package-lock~20c14eb4.json)
- [package.json](../../materials/frontend-interview-vue-master_frontend-interview-vue-master_19.%20%E8%B7%AF%E7%94%B1%E5%88%87%E6%8D%A2%E5%8A%A8%E7%94%BB_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_demo_package~22ac82d6.json)
- [package-lock.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20Vue%E5%85%A5%E9%97%A8%E5%88%B0%E5%AE%9E%E6%88%98%E6%9D%83%E5%A8%81%E5%BC%80%E5%8F%91%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E6%BA%90%E7%A0%81_19.%20%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2_news-app_package-lock~2b1faea6.json)
- [package.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20Vue%E5%85%A5%E9%97%A8%E5%88%B0%E5%AE%9E%E6%88%98%E6%9D%83%E5%A8%81%E5%BC%80%E5%8F%91%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E6%BA%90%E7%A0%81_19.%20%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2_news-app_package~2e05907a.json)
- 2022.08.05__vue笔面试学习指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[嵌套路由](/2026/12/05/duiyi/1792-interview-m08-018/) ｜ 下一篇：[导航守卫](/2026/12/05/duiyi/1794-interview-m08-020/) ➡️ ｜ 返回模块 ｜ 所属合集
