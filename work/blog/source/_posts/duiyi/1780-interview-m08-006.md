---
disableNunjucks: true
title: "生命周期详解"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "08 vue"]
---

# 生命周期详解
> **合集**：笔面试专题 ｜ **模块**：08 vue ｜ **阅读**：约 41 分钟 ｜ **篇目**：1780 / 2037


# Vue 面试题：生命周期详解

经典两问：**new 一个 Vue 之后发生了什么？数据变化之后又发生了什么？** 简单回答（背入门那张流程图）不会错但拿不了高分——要脱颖而出就得把**组件之间的关联**讲清楚：把编译、Diff、虚拟 DOM、数据响应式串成全局视角。以下用 Vue 实例 = 组件（本质相同）来讲。

## 一、new Vue 之后

1. **初始化**：设置私有属性（\_开头）到实例；运行 **beforeCreate**——啥都没有，连数据响应式都没有，做不了什么；
2. **注入流程**：处理 props/computed/methods/data/provide/inject，最终**用代理模式挂到实例上**。以 data 为例（伪代码）：
   - 配置里调用 data 函数得到对象（组件建议 data 用函数）→ **observe(data)** 递归变成响应式（对象递归劫持、数组改原型链——被追问就接"响应式原理"那道题）；
   - **代理**：`Object.defineProperty(this, 'a', { get() { return data.a; }, set(v) { data.a = v; } })`——循环 data 的**第一层**属性全部挂到 this 上，读 this.a 就是读 data.a；
   - props 存到私有属性 \_props（响应式对象）再代理到 this；methods 更简单：循环 `this[methodName] = fn.bind(this)`——**方法里 this 恒指实例就是 bind 出来的**；
3. 运行 **created**：响应式数据、方法、计算属性都可用了（常做异步请求等前置工作），但**拿不到真实 DOM**（还没渲染）；
4. **渲染流程**：先**编译**——vue-cli 工程里单文件组件已预编译成 render 函数；没有 render 才运行时编译模板。拿到 render 后运行 **beforeMount**；
5. **创建 Watcher**：创建一个 watcher，传入函数 **updateComponent = () => { vm.\_update(vm.\_render()) }**——render 执行期间**用到的所有响应式数据都会记录到该 watcher**（依赖收集）；依赖变化时重新运行它 → 间接重新渲染；
6. **\_update + patch**：拿 render 生成的**虚拟节点树**（当前组件的）传给 update；patch 发现**没有旧树** → 为每个普通虚拟节点创建真实 DOM（element 属性）挂载到页面；**遇到组件的虚拟节点 → 进入组件实例化流程（递归，流程相同）**，把组件实例存到 vnode 的 **componentInstance** 上以便复用，配置（传入的属性/事件监听）存到 vnode 的 **componentOptions**；
7. 全部挂载完运行 **mounted**：能拿到 ref、真实 DOM。

**组件树的创建顺序（面试亮点）**：实例 beforeCreate → created → beforeMount → render 生成 App 的虚拟节点 → patch 递归创建 **App 实例**（App beforeCreate → created → beforeMount → render → 遇到子组件 A → **A 完整走一遍创建** → A 里遇到 B → **B 完整走完** → B mounted → A mounted → App mounted → 实例 mounted）。**深度优先、由内向外依次触发 mounted**。

## 二、数据变化之后

数据变了 → 依赖它的所有 watcher 重新执行（自定义 watch 等也一样）→ updateComponent 重新运行。**注意会被调度器放进 nextTick（微队列）**——避免 A、B、C、D 几个依赖同时变化时重复渲染多次：

1. 运行 **beforeUpdate**；
2. 重新执行 updateComponent：**重新运行 render 生成新虚拟节点树**，并**重新收集依赖**（v-if 的存在使每次渲染的依赖可能不同）；旧的依赖舍弃；
3. \_update 触发 **patch**：新旧两树对比——虚拟 DOM 树直接指向新树；真实 DOM **创建/删除/移动/更新，尽量最小量更新**（被追问进 Diff 那道题）；**遇到组件节点**：新组件 → 创建流程；删旧组件 → 调用其 **$destroy**（先 beforeDestroy → 递归销毁子组件 → destroyed）；属性变了 → **重新给 componentOptions 赋值**——属性是响应式的，子组件自动进入重渲染，**父组件无需任何处理**；
4. 运行 **updated**。

**演示细节**：App 的 count++（count 通过属性传给 A，A 又传给 B）→ App beforeUpdate → patch 时 App 与 A 类型相同、key 相同（都是 undefined）→ **重用 componentInstance**，只更新属性 → 属性赋值触发 A 重渲染（A beforeUpdate → … → B beforeUpdate → B 文本更新 → B updated → A updated）→ App updated。**依赖才触发**：A 没用到 count（或没用传入的属性）就不会重渲染——watcher 只记录依赖。

**v-if 切换组件销毁/重建**：toggle 把 show 变 false → 新树里没有 A → patch 找到旧树中 A → 调用 **A 实例的 $destroy**（可手动调用）→ A beforeDestroy → 删除真实 DOM → 递归调 **B 的 $destroy** → B beforeDestroy → B 元素删除 → B destroyed → A destroyed → App updated。再切回 true → A/B 走**全新创建流程**（beforeCreate→created→beforeMount→render→mounted）。

把这条链讲清楚，Vue 渲染更新的整个体系就通了——这也是后续其他原理题的基础，是最难的部分。


## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

来吧，重新聊一聊那个生命周期。 实际上，以前说什么生命周期这些东西，都是指的是单个组件或者是无有实例。 什么叫无有实例？ 就是六一个无有组件，都知道，是内部创建出来的？
其实它们本质都是一样的。 那么平时都说的是单个，那如果说无有实例里边用到了组件，组件里边又套了组件，那么它们的生命周期又是什么样子？ ，我相信，有些，肯定。 有这样的一个疑问，其实这里呢对应到面试题，这个面试题呢就问你，无有又一个无有之后发生了什么事情，而数据变化之后呢又发生了什么事情？
那么这是两个问题。 其实这两个问题呢要把回答清楚还是不简单的。 ，这个问题呢其实你可以简单回答，也可以把它回答的更加详细一点。 简单回答就是入门步骤学的这个图？
实例创建，然后经过哪些过程？
然后呢数据改变过后呢又经过了哪些过程？
你把这些生命周期的触发给它回答清楚？ 也至少不会错，但是，这样子呢也要拿高分，或者是要脱颖而出，因为都知道这样子回答。 如果说你这样子回答的话，你很难脱颖而出。 所以说，步骤的课课，就还不仅仅是为了让你找到工作，找到工作太其实太容易了，而是希望能够拿一个。
那么希望，还是能够详细的回答一下。 这详细的回答，就是肯定要说一道组件之间的关联。 其实本篇，就是把之前学习的各种各样的乱七八糟的原理，什么编译。 ，什么def？
什么vdo的，这东西，什么数据响应式，其实把它串起来了。 看一下整个过程是什么样子，从一个全局的角度来看首先来说六一个无右之后，他做了什么事情首先，他创建了一个无右实例和创建，其实主创建无右实例和组件的基本流程呢都是一样的。 他首先会做一些初始化操作，主要去设置一些什么私有属性啊到实例中，就是有一些以下划线开头的，就会到这里边去。
然后，它还有一些以 $ 开头的啊
然后，它会运行生命周期钩子函数 before create
那么这个钩子函数它会运行的时间很早，这个时候有啥？ 啥都没有，其实啥都没有。 这个时候你能做的事情你也做不了什么事情，连数据响应是都没有接下来继续看，进入第三步。 那么这个时候它会进入注入流程，它会这里会处理属性，因为它如果说一个普通组件的话，它就会有属性？
无用实例是没有属性的。 其实组件跟实例呢还是有一点点差别，不过，可以把它当成统一的东西来处理，处理一些属性。 属性如果它会把它变成一个响应式，还会还有 computed，还有什么 methods，data？ provide，inject，这些东西呢都会在这个注入流程里边进行处理。
然后，最终呢会使用代理模式把它们挂在到实例里边，因为知道，像这个比方说一个 data 为例，以这个 data 呢它是写到配置里边的？
这是的配置。 配置里边有一个data？ 它可能是个函数，也可能直接是个对象。 但是组件里边，建议啊都使用函数。
如果说函数的话，它会调用这个函数，是不是得到一个对象？ 拿到个对象过后，之前学过响应式，它会怎么样？ 它会用 observe，observe ，知道有一个 observe？ 来把这个对象传进去，来观察这个对象，是把它变成响应式的？
但是它只是把这个对象变成响应式，那要在 Vue 实例里边去访问，怎么访问？ 那就它就是用了一个代理模式。 它怎么来做的？ ，它其实做的是方方法非常简单。
比方说这个响应式对象，它拿到一个的东西叫 state， state 是一个响应式对象。 它比方说，我觉得写个伪代码，的 data 等于什么？ 等于 op 形式。 它从配置里边去拿什么调用这个 data 方法，是不是拿到个 data？
然后， observe data？
现在，正在这是一个构造函数里边，又一个 view，这构造函这是构造函数里边写个伪代码，写还是等在这里边写伪代码吧。 ，为代码，为了帮那个理清楚，就是比方说那个构造函数无u，这个函数里边要做好多事情。 那么其中一件事情，就是拿到这个obs形式，这里要传个参数进来？ obs形式里边不有data吗？
它是不是调用那个data拿到什么？ 拿到data，然后接下来它会调用一个函数，叫做observe函数，就是观察，这是之前讲过的数据响应式。 把对象传进去，是不是把它变成响应式，变成响应式数据？ 那么它会变递归来进行处理，观察它的每一个属性。
然后，如果说还是对象的话，然后递归处理； 然后数组的话，那么改变它的原型链？
之前说过的。 那么如果说讲到这儿，你回答到这儿的时候，面试官也想让你详细说一下，那你就进入到之前的那个面试题，就是响应式是怎么实现的变成个响应式数据过后，但是？ 这个实例里边没有，像那个数据，比方说数据里边有一个 a 有个 b，那么通过这个 a，是不是通过 this 也能得到？ 它怎么通过 this 的得到？
它其实做了个非常简单的代理。 它具体的做法，比方说，它就这样做的，几个伪代码啊： define property this 属性 a，当获取属性 a 的时候，拿的实际上是啥？ 拿的其实拿的就是啊 data. a，就这么简单。 当然它是循环这个 data 里边所有的属性。
去不是递归，它这里不需要递归，它就喜欢第一层就行了。 那么把它把这些属性挂到 this 里边去。 那么当时从 this 里边读 a 的时候，是不是就读到了一个 data，相当于是不是读到 data 里边的 a？ 做了个非常简单的代理。
那当然是设置它的值的时候，所以设置的是 data 里边的 a？ 就这么简单，做一个非常简单的代理。 那么通过这种代理的方式，把这个 data 里边的所有东西呢是挂到实例里边去了。 那么它通过类似的做法。
它对 computed 也做类似的处理，对属性也做类似的处理。 实际上，它属性保存在哪儿？ 保存到一个私有属性叫做下划线 props 里边的。 它是个响应式对象，它里边的都属性都是响应式的。
它就放到这里边的。
然后，它还是要把它把这个东西挂在到那个 this 里边？
没设置就更加简单了，没设置它就没设置的话，它直接赋值了。 它就是，比方说有一个，它得从一个从那个 options 里边得到没设置，没设置。 options，所以message是一个配置？ ，拿到个拿到这个配置，然后干嘛？
循环，所以每一次循环，循环它的所有的属性，循环它的所有的属性，就可以用objects、个keys啊或者是entries啊这些东西。 总之，拿到它每一个message，是一个属性名，message，就拿了一个属性名，然后？ 有一个属性值？ 再用for一起，有一个属有一个属性名，method name，一个是方形？
然后拿到每一个每一个就是方法的名字和方法的函数，要做的事情，就是把它定义到this里面去啊
this的方法名啊等于什么？ 等于它的函数，函数呢它会绑定一个啊bind this，保证的。 所以说为什么？ 在方这个方法里边儿，那个函数里边，this始终指向的是无忧的实例，就这个原因。
它用了bind的方式来绑定的，基本上就这样做的，其实非常简单，并不复杂，总之把这些东西，它的目标就是把这东西全部放到这个实例里边去，在注入这个流程，这是之前入门步骤也这样说过的那么这件事情做完了过后，它会运行一个生命周期钩子函数叫create的，所以在create的里边，已经可以拿到各种各样的详细式数据了，也可以在实例里边，无忧实例里边拿到各种方法。 ，computing的，就是计算属性啊这些东西都可以拿到了，所以query的一个函数，经常用，在这里呢可以做一些，比方说一步处理，一些前置的前置的事情。 但是，这里是能不能获取到真实多米元素的？ 为什么？
因为它现在还没有渲染那么接下来要进入渲染流程了。 渲染流程，它首先要做的一件事情就是编译，因为像用五六颗粒来创建的工程，它里边你这件事情是不要做不用做的，因为它从模板里边单单文件组件里边直接就给你生成render函数了。 但是如果说你没有 render 函数，那么它就要从模板里边去找了。 就是最早的时候，通过在页面上直接引用 Vue 的时候，那么这个时候模板是一些那个字符串里边的？
它需要通过运行时编译，这是讲过了。 那么把模板编译成 render，就是这一步，它一定要拿到 render 函数。 拿到了 render 函数过后，它会运行一个生命周期钩子函数的 before mount，运行这个生命周期钩子函数运行完了过后就是你自己配置了，然后接下来。 它会做做渲染流程了，这件事情比较复杂，就是之前讲的，如何来生成vload，如何来进行对付，都是在这个流程里面做的。
它会创建一个watcher，之前写过这个尾代码？ 这尾代码咋写的？ 是不是生成一个update component这个函数？ 这个函数要做的事情特别简单，就是this update，然后呢this render？
它会调用render，然后把render生成的组件呢放到这个update里边，然后把这个update component函数呢放到watcher里边。 因为知道有了个 watcher 过后，它就变成响应式的，就是这个函数的运行期间，这个函数里边要做很多事情。 你别看只有一行代码，在这里边做做的事情很多，这里边做的事情也很多，就是它从模板编译过得来的。 那么无论怎么样，它生成，它是运行期间，无论运行套了多少层函数里边调函数都无所谓，只要你运行期间用到了响应式数据，都会记在有一个 watcher，它用到了我这个 watcher，它用到了我，这明白这意思吧？
说，当那个响应输出变化过后，它会重新运行这个 watcher，然后运重新运行这个 watcher，它就间接的重新运行了这个函数，就这么个意思。 说这一步怎么回答？ 它会创建一个 watcher，传入一个函数叫做 update component，传入一个函数。
然后该函数呢会运行 render，你看该函数是不是运行 render 得到一个虚拟节点？
那么其实就是个虚拟 DOM 树，当然是当前这个组件的。 再把得到了 v node 的传到 update 函数里边去执行，传到这个这里边去执行在执行 render 函数的过程中，它会收集所有的依赖，将来依赖变化时会重新运行 update components 函数。 啥意思？ 就是之前讲过的，响应式原理这一块。
当 render 函数的运行过程中，是不是会用到一些数据，用到一些属性？ 这些都是依赖。 那么这些依赖变化的时候，它知道有一个 watcher 在观察它，那么它就会重新运行这个 watcher，就这么个意思那么又进入那个 update 函数的执行过程。 update函数，它接收一个参数，就是vnode，就是这个树的根节点？
那么它会去对比，看一下有没有旧树，它里边会触发那个patch函数。 patch函数会发现，目前没有旧树，没有旧树就很非常简单，直接为当前的虚拟DOM树每一个普通节点生成element属性？ 真实的element属性，那么即真实DOM为每一个虚拟节点生成一个真实DOM，而且把这个真实DOM的挂载到页面上，那就显显示出来了。 那么这个过程中，有可能会遇到。
创建的是不是一个普通的节点，是一个组件的VLO的。 那么这个时候就会进入组件的实例化流程。 那么组件的实例化流程跟这个流程就是相当于是D规在做这个事儿了。 那么各个流程基本上相同。
那么它最终呢会把这个组件的东西呢挂到VLO的components instance属性里边儿，一边复用。 这件事情做完了过后，其实页面上就已经能看到东西了看到东西了过后，在运行这边都是跟钩子函数mount的，所以在mount的里边，你就可以得拿到很多东西了。 就可以拿到，通过 Riff 的东西，还有通过那个 Riff 也是在这一步完成的。 所以说在 Monkey 的里边可以拿到通过 Riff 的东西，还有就是真实 DOM 的都可以拿到了。
这是第一个，创新件的时候它的流程。 那么这里，我有个例子，详细的解释了一下。 ，这个例子呢非常简单，就是我这个 Media JS 里边，你看每有写了很多的生命周期函数，因为这也是一个无有实例？ 跟组件的本质呢其实差不多的。
生命周期函数，然后他做的事情，他就直接写的 render，他渲染了一个虚拟节点。 这虚拟节点呢是一个组件那么这个组件里边呢也非常简单，有没就写了很多的生命周期函数？ 我这里呢做了一一点点东西，有两个属性，一个是 show，一个是 count，count 就是一个数字。 用到的组件 a，那么一个 h ，这个不没什么好说的。
a 那它要不要显示？ 取决于这个 show，为 true 的时候就显示，为 false 就不显示。
然后把 count 传给他啊
这里一个按钮，点击过后增加这个 count。 这里，一个按钮的点击过后，切换这个显示方式。 那么这个东西是我一会儿要演示的，现在可以暂时不管它。 ，然后 B ， A 里边其实很简单，A 里边就显示一个东西，把 cos 显示出来，然后把 cos 来传给 B，啊 A 里边也有生命周期钩子函数，每个都注册了的，以后可以观察一下。
然后 B ，非常简单，就显示出来就完事儿了，cos 显示出来就完事儿了啊
那么把它画成一个组件树的话，就这个样子。 Vue 实例里边有什么？ 有那个 APP， APP 里边组件树。 不是虚拟组件数，APP里边有什么？
有A，A里边有什么？ 有B，是不是形成这样的一个组件数？ APP里边传了一个属性 count 给A，A又把这个属性传给B？ 就变成这样子了那下面分析整个它的流程，来帮助理解。
## 首先new一个无U的时候，new一个无U的时候，是不是创建了一个无U实例？
这是一个对象，这边是个对象，就通过构造函数创建出来的。 其实你可以把组件呢也想象成想象成构建构造函数创建出来的然后有个实例了？ 那么这个实例里边，这个实例里边是不是要开始运行生命周期钩钩子函数了？ 先运行啥？
先运行 before ，这是无有实例的，无有实例 before create，然后再再运行无有实例的，无有实例的，然后是 create created？ 现在有响应式数据了，然后呢再运行无有实例的 before mounted接下来该该干干嘛了？ 你看一下刚才的流程，before mounting到什么时候运行的？ 是不是render函数有了过后就开始运行？
然后接下来进入这个update component了，就是更新组件了啊
实体其实本质上也是个组件，要更新组件了那么更新组件的时候，你看，更新组件的时候它会怎么样？ 它会创，它会运行它的render函数？ 生成虚拟节点，好，运行render函数，render函数是。 认证函数得到什么虚拟节点？
是不是就是一个 APP？ 生成一个虚拟节点 APP，这个是个组件配置对象，是个非常普通的，就是这么一个东西，就这么一个东西，就是组件配置对象，它不是组件实例，它是个配置。
然后，根据这个配置对象来创创建一个虚拟节点，注意，不是组件实例，创建的虚虚拟节点，这是个虚拟节点，用蓝色来表示，它是个虚拟节点 V Node，那么而现在像它有可能会向这个组件传入一些属性，当然我这里没有传
它可以向它传入属性吗？ 当然可以。 于是，它这个 V Load 里边有个 Component Object 形式，有个这个东西。 其实可以看得非常清楚。
在这里，就在蒙体的里边吧，输出一个 This，输出个 This，就是无无有实例。 下面分析页面上，看一下它的组件结构就知道了。 其他它不用管。 看一下这里？
蒙体的一个无有实例，这个无有实例里边，你看，它的 V Load。 这个这个东西才是那个 V Load 的，它不是组件实例，是 V Load 的 V Load 里边有个什么 Component Op 形式，啥意思？ 是我向这个组件用这个组件的时候传入的一些属性，传入的一些 Listener ，传入的一些什么监听函数？ 事件注册的监听函数，等等，那么这些东西是传进去了？
于是，也就是说什么？ 意思，他会给它一个 Component Op 形式，表示我向这个组件用这个组件的时候，用这个这是个虚拟节点，用这个组件的时候传入的一些配置。 没问题吧没问题。
然后？
现在进入派起一看对比？ ，这是目前生成的虚拟节点就一个哈 app，但是一对比的话，没有旧，所以没有一个旧的数，没有旧的数怎么办？ 那我是不是要新建？ ，知道之前知道真实多么的新建非常简单，它 documents create elements 就完事儿了。
但是组件的新建它会怎么样？ 它会通过构造函数再去 new 一个，把这个配置对象传进去，相当于是这样子，相当于是这样子。 遇到组件的时候，它又会 new 一个 new。 把这个组件的，就是把那个 v load 的 components options 传进去，相当于是这样子，但具体的源码有所不同。
把这个 v load 的 components options 传进去，是不是创建了一个什么 app？ 创建个 app，然后，它会设置这个关系。 它里边的 children 里边，它的组件树里边 children 里边有个 app。 你看每一个组件它有都有一个 children。
你看，children这个children，不是说虚拟节点的，它指的是组件树里边的。 它有哪些子组件？ 它有一个子组件，不有？ 能不能这？
这是app组件。 那么设置好关系，它里边有这么一个东西然后，会到像像这个v六的里边添加一个属性叫做component instance，组件实例。 那么个组件实例实际上就指向它，明白这意思吧？ 这个就这个就指向它，这是个组件实例，这个实例是可以重复使用的，放到v六的里边去了那你看，现在的生命周期是不是运行到这个？
但是现在运行蒙体的没还没完，还没完，这是个递归的过程。 它去创建虚拟节点，发现它了，然后经过派起算法，发现没有救赎，没有救赎，我就新建一个实例，是不是新建了一个实例？ 那这也就是说它的这个它的这个函数还没完，它这个就是 update components 的函数，还没完，所以它俩还在继续，因为它是个递归的过程。 于是它是不是被创建了？
它创建的时候，它就会运行 app 组件的。 什么 before created 也会运行 app 组件的 created ，也会运行 app 组件的 before 盲体的那么现在 app 组件的 render 函数已经出来了？ 已经出来了，出来了过后，接下来干嘛？
接下来是不是要生成 app 组件的虚拟多姆树？
那么生成。 那目前的虚拟多姆树？ ，我看一下，app 组件的虚拟多姆树。
然后这些东西我就不看了，就列过了
那么它里面有个 h 一有个 a？ a 一开始是显示的，于是。 是不是生成一个虚拟动物数了那么接下来它是不是要对比旧数？ 旧数里边有东西吗？
没东西，创建动物元素，放到这个虚拟节点里边？ 一个 element 属性？ element 属性，创建动物元素生成出来那么这个时候其实页面上你一如果说这里代码可以停止的话，其实页面上还没有，页面上最终要最终才会挂载上去。 不过没关系，它只实际上动物元素已经创建出来了，但是又遇到一个 a 看没？
这 app 组件里边是不是一个 a？ 这是一个子组件于是遇到了子组件了。 有刚才 Vue 实例还没完，它等待这个东西创建好。 那么这个东西创建就运行的过程中又遇到 A，它需要创建 A？
要创建 A，那么创建 A 的过创建 A 的过程，跟创建 App 的过程实际上是一样的。 同样的这个 A A 呢也有两个属性，有这两个属性那么创建一个 A，这是虚拟节点，这是普通的虚拟节点，这是组件的虚拟节点。 这边是实例，组件实例通过 Vue 创建出来的那么创建一个 a，好，那么创建 a 的过程中， a 是不是又要来一次？ 是不是又要来一次？
你看一下 a，现在又运行 a 的 before create，然后又运行 a 的 created，又运行 a 的 before mounted，明白这意思吧然后， a 里边，刚刚它给它传递了一些属性，往 a 里边传的一些属性，比方说 count，那么都放到这里边的。 而且创建 a 的过程中，是不是把属性变成响应式的？ 属性变化了，它里边又要重新渲染。 好，比方说吧，那么现在，传传递了a a又是什么？
a又是个div h一又有一个b。 那么也就是说a是这个样子的div h一一个b？ 那么这些东西是不是由于没有救赎，所以说创建了相应的真实dom，然后遇到一个b b怎么办？ 又去创建一个b的实例。
那么这个东西会指向b，这是一个递归的过程啊于是呢又运行了什么？ b的 before created，又运行了b的 created，又运行了b的 before mounted？ 那么b的结构？ 看一下b的结构。
b的结构非常简单，一个它往b里边传了一个属性，又是只有一个div h一。 当然里边的文本节点其实也是一个节点，只只我这里没画出来了，为了简单。 那么b里边就比较简单一点了。 当然b里边它的它里边一个v do的属性，这些都有一个v do的属性指向它的根节点。
明白意思吧？ 这就是为什么要单根，多根就搞不定这件事情！ 你看，h一，dvh一变这样子了。 好了，那么b终于是不是把b创建完了b创建完了，b创建完了过后，那么就是运行了b的盲体的b的盲体的运行完了，所以这一块终于完了a是又回到a了，发现，终于完了，那我这边也完了，那么又运行a的盲体的a那边完了过后又回到app了，app过后。
看一下，A弄完了，看一下还没有其他节点？ 都没有其他节点了。 但是如果说有的话，还要继续创建。 比方说，还要用了别的组件，又要深度去创建，低位去创建。
但是没了，那所以说运行那个 app app 的蒙体的，然后又回到这个无有实例，又运行无有实例的啊蒙体的，它就是这么一个过程。 那么完成整个组件每一个组件，以此来创建它的动虚拟总份数。 于是看到这个生命周期，连起来就是这样子。 你看吧，无有实例，然后？
app，然后？ ，这到 before create 就等着了。 以后要递归创建 b，好，把 b 终于创建完了，然后呢又回到，又回到 app，又回到五九十里？ 这是最开始的情况，明白这意思吧？
OK，好，下面看一下后边的，重新渲染就是什么时候重新渲染？ 就它依赖的东西变了，最常见的就是什么改变 data。 有些说要改变属性，那改变属性是怎么来的？ 还不是通过改变 data 来的？
你把 data 作为一个属性传到传进去了，通过改变 data。 ，改改变数据，然后，导致了它的属性重新被传递？ 最终还是会落落实到改变data，重渲染。 那么就会就是改变数据过后又发生了什么？
就是进入重渲染的流程。 怎么重渲染的？ 因为之前在渲染的时候，是不是运行那个函数？ 一个非常重要的函数叫update component函数。
这个函数，就是它会放到watcher里边，所以说这个函数的运行期间，凡是用到的数据只要有变化，它会通知这个watcher重新运行，它会自动完成的？ 这是响应式数据的。 这种非常巧妙的结构完成的，在数据变化后，所有依赖该数据的 watcher 都会重新执行。 当然不一定是一这个函数，还有一些别的函数，可以自定义函数，比方说自己写的 watch watch 函数，你别的函数都会重新执行。
但这里，不用去管别的，只管这个 update components 函数它对应的 watcher。 比方说数据变了，那么需要运行这个函数。 这个函数其实就是重新生成虚拟节点，然后重新调用这个 update那么它执行的时候，你可以一定要回答到。 而且会被调度器放到 next tick 中运行。
讲过的？ 就是微队列中这样做，是为了避免如果说多个一代的数据 A B CD 同时一次改变，那么不至于从运行四次，不至于多次执行，所以它把它放到微队列里边。 那么这个时候，它会首先运行 before update，运行这个函数。 先看完，以后再再来演练一遍。
运行这个函数，这是生命周期钩子函数。
接下来
就是重新执行了 update component 函数重新执行，那么重新执行的时候，其实跟之前的流程是一样的。
然后运行 render 函数，运行 render 函数，之前的依赖就不要了，重新收集所有依赖，因为每一次渲染都时候，它依赖的数据可能不一样，因为毕竟要考虑为 if 的存在？
每个为 if 块里边的用的数据可能不一样，所以它要重新收集依赖。 将来依赖变化的时候，会又会重新运行这个函数，然后呢执行 update 函数，触发 patch。 那 patch ，现在是不是有旧树了？ 它会跟新旧两棵树进行对比。
那如果说不是普通 HTML 节点的话，之前说过了，那么真它会导致，因为它直接就使用新数，它不会去改变那个虚拟动物数的，它会直接让它 V L 的这个属性，它会直接让个 V L 的属性指向新数？
然后，只只去改变真实节点，哪些真实节点需要创建，哪些真实节点需要删除、移动、更新，都去依次做，而且，尽量用最小量的更新
这个东西，就回到什么 Diff 的流程了？ 所以 Diff 的那一块，如果说他要详细的问的话，你就进入那个面试题去给他回答。
然后组件的节点，所以面试的时候，像这东西，你要回答详细的会越来越多，可能一两个小时都说不完
你看我讲课用用了多久了？ 有的就觉得面试的时候遇到这些问题，可能一两句话就完了，那说明理解的啊不够全面。 就像这些知识点都是相互关联的，你要回答的话会扯很远。
然后组件的节点对，如果说是组件对比，那么组件它也会导到遭到创建？
比方说之前没有这个组件，现在有VIF的存在，可能会用到这个组件。
然后，我有可能会删除这个组件，有可能会移动，有可能会更新
比方说，组件的属性变了，那么这个组件又怎么回事？ 当新组件需要创建的时候，比方之前它主没有这个组件，现在有这个组件了，那么是不是要进入创建流程？ 那是不是进入这个流程了？ 会进入创建流程。
当旧组件需要删除的时候，会调用旧组件的什么 destroy 方法？ 比方一个之前一个组件不要了，现在用以前用没现在没用到了，那么删除这个组件，那么这个方法？ 它的具体做法是会先触发生命周期钩子函数 before destroy，然后第一归调用子组件的 destroy 方法，然后再触发生命周期钩子函数 destroy。 以后详细说。
当组件属性需要更新的时候，相当于是组件的 update component 函数被重新处触发执行。 因为组件更新是什么意思？ 就属性变化？ 属性变化的时候，属性是响应式的，而组件里面用到了这个响应式数据，你把这个响应式数据一变，是不是导致了它进入重直接导致它重新进入重渲染流程？
你基本上不不用做任何处理，你只需要把它的属性给它改了就行了。 在副组件里边把属性传递给它改了，那么它就自动进入重渲染流程了那么这些事情做完了过后，运行生命周期是钩子函数 update 的那么来演示一下吧，看一下它具体的怎么做的，免得觉得有点飘，听这个东西。 这里的非常简单的， increase 调用这个 increase 增加这个数据。 你看一下这里是怎么弄的？
increase 在哪？ 数据在哪？ 在 app 组件里边，是不是 app 组件里边的数据？ 这是个响应式数据？
那么 app 组件里边有没有用到这个数据？ 实际上用到的，你看在模板里边是不是用到这个数据？ 把这个数据传递给子组件？ 你说这个数据呢是被这个啊组件所依赖的，然后传递给他来吧。
下面分析，在App组件里面把数据传给他。 所以，这里调用了这个点这个按钮，调用了cos加加，是不是改变了这个响应式数据？ 因此导致了什么？ 导致这个App组件是不是要被重渲染？
要被重渲染？ 于是乎，它会怎么样？ 它会生成一颗新的虚拟DOM树，它会生成一颗新的DOM树。 这个新增导母数？
当然，八寸那边我就没画了，也是一个 h 一，有个 d i v 一个 h 一，然后这里是不是也是一个组件？ 当然，现在目前还没涉及到这个东西？ ，那么也是这个组件，那么这个组件，给它传入一些属性，那么这个属性是不是变化了？ 之前这个属性里边传的数据是什么？
传的数据是零，这里就简单写一下，这个属性里边是这个东西里边还有对象，还有属性里边，就不用管了，现在是一了？ 那么对比，这个东西是一样，一样就不动它，h一样？ 真实元素不动。 那么这个东西，这两个首先这两个节点一不一样？
一样，它们类型是什么？ 都是h组件？ 它们的key值也一样，key值都是on demand的，所以说它会重用这个component instance。 这个component instance，它会重用，它不会重新去创建一个新的实例，它会重用，明白意思吧？
会重用，它们两个指向都指向的是它，但是它的什么属性变化了？ 是不是属性变化了？ 属性从零变成一了，于是它会怎么样？ 它会重新给它的配置赋值。
它做的事情特别简单，就重新给它的配置赋值，就属性赋值就行了。 一赋值，因为它是响应式数据，而这个a是不是依赖这个东西？ 而重新一给它赋值，就导致了a重新渲染。 ，所以说它的具体流程，它首先运行的是app的什么before update？
那么现在进行进入update流程，update流程还没完，要等着。 它也又又是个递归的过程。 你看，我这个给它一重新赋值，你看，刷新，increase，你看是不是运行了？ Before update，一重新赋值吧那么接下来，由于它重新赋值了过后，到这边来，导致了这边的响应是这边的数据发生变化，它通知了这个组件的 watcher，这个组件的 watcher 自动开始执行。
于是，它又开始重新渲染了，过程都一样。 它又开始重渲染，它一重渲染的时候，你看，它是不是又要生成一个新的数？ 道理是一样的，又要生成一个新的数这个新的数，这个新的数这些东西都一样。 你看，都一样。
这个地方有变化，文本有变化，文本有变化我就不管了。 文本一般它实际上还有一个文本节点下面，文本节点它自己去更新就完事儿了。 一对比发现不一样，更新就完事儿了。 ，然后这边有个组件B，组件B，像这些东西都一样？
元素本身都一样，就是那里边的文本变了，变了就变了，它是会更新相应的真实的节点然后B B的属性，你看之前这个属性用的是什么？ 用的是零？ 来自于之前属性的值，它把之前的属性传递到这儿了，传递到这儿了。
然后现在这个B的属性呢又变成一了？
传递给B的属性是不是响应式的？ 也是响应式的。 于是，这里是不是有变化？ 但是它这两个东西是同一个东西，它们是相同的？
都是同一个类型，而且，key值有一样，所以说，这个实例呢也是直接拿过来。 我这里的就不画这个线了。 其实它们两个是一个实例，用的是一个东西。 我就这样吧，他们用的是一个实例。
然后要做的事情就是把这个东西改一下，把之前的这个东把这个东西传递过去的东西改一下
这个东西一改，一改是不是响应式数据？ ，响应式数据是不是导致了B又重新渲染？ 这是一，所以说这个时候运行A的，A before update，之前运行，然后比比较，要重新渲染B，A还没完，又又进入B的渲染流程？ B的渲染流程，那么B渲染过后，就只有一个文本节点不一样？
H里边的文本节点不一样，文本节点不一样，把文本一改，那就完成了那么现在就进入B。 B，首先运行 before update，然后进入这个重渲染，生成虚拟动，然后呢对比，对比旧数，旧数好像一样的，只有个文本不一样，把文本一改那么B是不是完了？ B完了过后，它就会调用这个 update 的生命周期钩子函数那么B完了过后，一看，还有没有别的？ 还有别的其他节点没有？
好像没有了。 那我这个数据也编辑完了，所以说，运行 update那么 A 完了过后，再看回到 A App App 看一下，还有没别的节点？ 好像 App 里边也没了。 那么运行 App 的 Update 的，就完事儿了，没别的东西了。
跟他有关系吗？ 跟他没关系，因为从这里是从这里开始的，改变了它的数据，从这里从渲染开始的，就导致 A 和 B 重新渲染。 那有说，那如果说我 A 里面 A 里边没有用到这个数据，那 A 还会渲还会不会渲染？ 他就不会，他就不会渲染，他只会渲染它。
比方这个 Cost 数据。 ，里面没不要？ 没有通过属性传过去？ 或者说传过去了，但是我模板里面根本没用，用都没用这个数据，那就不是它的依赖数据。
不依赖它的话，个数据变了过后，跟它没关系。 它不会触发它的 watcher，因为 watcher 只记录依赖，明白这意思吧？ 那就整个串起来了。 ，那么旧数当然后边就不用了，因为它直接指向新数了，旧数呢它就会被垃圾回收掉？
那么现在这个东西变成了它目前的数了，变成一，它目前的数了，这个就是它目前的数。 这些东西后来就没了，被垃圾回收掉了，就变成这样子了，明白这意思吧？ ，好，然后，再看一下组件销毁的情况。 看一下刚才这个运行的，before a b b a app？
是不是这个流程然后再看组件销毁的情况。 组件销毁就是偷狗。 点击偷狗狗偷狗的时候，它是不是运触发的是什么这个东西的变化？ 又来了，又来一遍，你看吧。
把这个秀点一下，秀变成true，true变成false，false变成true？ toggle，切换。
然后这个有个v if？
v if它会影响生成的什么虚拟动数？ 这个东西要不要生成？ 生成一个节点，它会影响这个来看一下，v秀的话，它就始终会生成这个节点； v if的话，它有可能不生成下面分析，这是之前的旧数，现在是新数。 现在又来，把这个东西生成。
## 首先是它重新渲染，它重新渲染是不是它它要运行什么？
app的 before update，只要运行这个，然后生成一棵新的树？ 这个新的树里边，现在之前是true，现在变成false了。 变成false的话，是不是只有一个h一了，就没有这个东西了？ 看没？
是没有这个东西了没有这个东西，之前的旧树有，现在没有，该干？ 是不是找到这个旧树？ 找到这个旧树，然后，调用它的实例里边组件实例，组件实例是不是拿到之前那个实例？ 调用它的什么？
调用它的destroy方法。 ，有时候调用这个实例的，destroy，这个destroy方法其实可以手动调用的，在组件里边可以用this destroy把它消销毁掉，是可以的调调用这个方法过后，那就会进入destroy流程。 destroy流程是什么？ 是首先a运行before destroy，它运行这个它运行这个过后，a destroy过后，运行这个，然后它接下来该干嘛？
接下来它会看一下
我这个东西元素，比方说它的元素，递归删除，首先把它就把直接把它删删除掉，真实都删除掉。
然后，还会运行这个B的component instance它的destroy，运行B的destroy，好，运行B的destroy，然后B又会运行before destroy啊
现在不更不是更新了，是destroy，好before d B的destroy就是把这些元素全部删除掉，根元素删除掉B没了，然后再回到A这里，A看一下还有没有别的？ B B就完了，完了B运行完了过后，没有别的节点了，那就B就会运行destroyed，destroyed，好，那么B终于完了，所有的事情干完了，那B没了那么这里，这个instance呢肯定也没了，instance也没了。 那么下面看BA那边看还有没有别的节点？ 好像没有别的节点了。
总总之A那边东西就全部没了。 那么A里边没有别的节点了，A又会调用displayA没了，那么就剩下一个App？ ，那么App？ 看一下还有没有别的节点需要处理的？
没有，那么App更新完成，updated。 所以说当切换显示的时候，它是这样子输出的：APP D before display，A before display，BD B B display的，A display的，然后APP updated更新完成，看没那么现在又切换成显示？ 又来看。 现在虚拟动物是这样子的，这是旧的数切换成显示，是不是又点一下这个按钮？
点一下按钮是不是触发了 i app 组件的数据变化？ 数据变化是不是要重渲染重渲染是不是要执行那个 update 啊 update component 函数？ update component 函数是不是要执行 update 函数？ update 函数是不是要执行 render 函数？
render 函数是不是要生成一个新的数？ 那个新的数里边是不是就又有又多了一个节点了？ 又多了个节点了，是不是多多了个A节点A？
然后传入了一些属性啊
目前那个数据，数字呢是一，我就这样写吧。 这个一写，现在个一跟现在也没什么关系了，写不写都无所谓。 总之有这么一个组件，然后，是不是对对比新旧两数？ ，新发现一个新数里边，新数里边没有这个节点，那么我这里是不是只能新建？
如果说有的话，是不是直接把那个实例拿过来？ 但是现在没有，没有的话是不是只能新建？ 新建那个那么新建的话，是不是会触发 A 的新建流程、创建流程？ 怎么创建的？
是创建一个实例 A？
然后 A 运行啥？
created，before，before created，create，然后 A 又运行啊 created，然后 A 又运行 before mount，然后 A 又接下来接下来开始啊运行 render 了？ ，不能再画了，不能再写了！ ，开始运行 render 了，render 过程又比较又是个递归的过程。 它会首先生成什么？
生成一个，那么这个地方是不是有个 instance ？ instance ，实例。
然后，它 s 生成过程是不是又来一次？
生成 render ，里边有个 b？ 是不是要创建 b来吧，又创建 b，道理是一样的。 创建 b，b 里边很简单，b 里边只有这两个。 这是A，这是B，是不是B又又要运行？
Before，就把复制一下吧。 B要运行这三个B这边是不是创建完了，显示出来了？ 显示出来了过后，B是不是要运行蒙体的那么B完了过后，A的节点这个节点搞定的，看一下A还有没有别的节点？ ，没有了，没有了，好，A也蒙体的了那么A处理完了，然后看一下A App？
App还有没有别的节点要对比呢没有了。 那么，app，不对的。 所以说，重新toggle的时候，你看一下，对比一下，是不是一样的？ 所以说，这个就是当有个组件树的时候，它到底是怎么一个完成更新的？
就是这么一个逻辑。 那么，这篇文档呢就已经写的很完善了。 那你在我当然我这里是讲了那么多，是为了跟你讲跟你讲清楚，让你自己理解。 那回答的时候，你可以用自己的语言组织一下，把整个过程呢给他描述出来。
，你可以参考我这个文档，怎么是一个什么样的步骤？ OK，那么至此，你对五U的整个组件渲染它是如何更新的，其实就有了一个比较深刻的认识。 后边很多一些，一一些别的东西讲的时候就非常好讲。 其实最难的部分，你就已经OK了，后边其实都不难了。
OK，那么这是本篇的内容。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-vue-master/frontend-interview-vue-master/06. 生命周期详解/课堂代码/伪代码.js`**

```javascript
function Vue(options) {
  var data = options.data();
  observe(data); // 变成响应式数据
  var methods = options.methods;
  Object.defineProperty(this, "a", {
    get() {
      return data.a;
    },
    set(val) {
      data.a = val;
    },
  });

  Object.entries(methods).forEach(([methodName, fn]) => {
    this[methodName] = fn.bind(this);
  });

  var updateComponent = () => {
    this._update(this._render());
  };

  new Watcher(updateComponent);
}

new Vue(vnode.componentOptions);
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

**`frontend-element-source-master/frontend-element-source-master/8.c.测试Link组件/src/App.vue`**

```markup
<template>
  <div id="app">
    <div>
      <el-link @click="handleClick" href="https://element.eleme.io" target="_blank">默认链接</el-link>
      <el-link @click="handleClick" type="primary">主要链接</el-link>
      <el-link type="success">成功链接</el-link>
      <el-link type="warning">警告链接</el-link>
      <el-link type="danger">危险链接</el-link>
      <el-link type="info">信息链接</el-link>
    </div>
    <div>
      <el-link disabled>默认链接</el-link>
      <el-link @click="handleClick" type="primary" disabled>主要链接</el-link>
      <el-link type="success" disabled>成功链接</el-link>
      <el-link type="warning" disabled>警告链接</el-link>
      <el-link type="danger" disabled>危险链接</el-link>
      <el-link type="info" disabled>信息链接</el-link>
    </div>
    <div>
      <el-link :underline="false">无下划线</el-link>
      <el-link>有下划线</el-link>
    </div>
    <div>
      <el-link icon="el-icon-edit">编辑</el-link>
      <el-link>查看<i class="el-icon-view el-icon--right"></i> </el-link>
    </div>
  </div>
</template>

<script>

export default {
  name: 'app',
  methods: {
    handleClick() {
      console.log('xxx');
    },
  },
};
</script>

<style>
  .el-link {
    margin-right: 10px;
  }
</style>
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
- README.md
- 响应系统.md
- 响应系统.md
- 响应系统.md
- [package-lock.json](../../materials/frontend-interview-vue-master_frontend-interview-vue-master_06.%20%E7%94%9F%E5%91%BD%E5%91%A8%E6%9C%9F%E8%AF%A6%E8%A7%A3_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_demo_package-lock~7aa51e31.json)
- [package.json](../../materials/frontend-interview-vue-master_frontend-interview-vue-master_06.%20%E7%94%9F%E5%91%BD%E5%91%A8%E6%9C%9F%E8%AF%A6%E8%A7%A3_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_demo_package~981852c3.json)
- [package-lock.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20Vue%E5%85%A5%E9%97%A8%E5%88%B0%E5%AE%9E%E6%88%98%E6%9D%83%E5%A8%81%E5%BC%80%E5%8F%91%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E6%BA%90%E7%A0%81_19.%20%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2_news-app_package-lock~2b1faea6.json)
- [package.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20Vue%E5%85%A5%E9%97%A8%E5%88%B0%E5%AE%9E%E6%88%98%E6%9D%83%E5%A8%81%E5%BC%80%E5%8F%91%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E6%BA%90%E7%A0%81_19.%20%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2_news-app_package~2e05907a.json)
- 2022.08.05__vue笔面试学习指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[diff](/2026/12/05/duiyi/1779-interview-m08-005/) ｜ 下一篇：[你不知道的computed](/2026/12/05/duiyi/1781-interview-m08-007/) ➡️ ｜ 返回模块 ｜ 所属合集
