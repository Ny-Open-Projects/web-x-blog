---
disableNunjucks: true
title: "虚拟DOM详解"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "08 vue"]
---

# 虚拟DOM详解
> **合集**：笔面试专题 ｜ **模块**：08 vue ｜ **阅读**：约 29 分钟 ｜ **篇目**：1776 / 2037

**导语**：面试题「如何理解 Vue 的虚拟 DOM」——宽泛题，**知无不言，详细作答，别背，理解后用自己的语言**。四个方面：**①虚拟 DOM 是什么（普通 JS 对象描述视图结构，每个组件都有）②为什么需要（render 高频调用 + 真实 DOM 太贵：1000 万次 JS 对象 129ms vs div 4 秒+）③如何转成真实 DOM（首次挂载记 elm、更新走 patch 最小量更新）④模板和虚拟 DOM 的关系（模板只是字符串，编译成 render 函数；模板语法在虚拟 DOM 里不存在）**。

## 本篇路线

- **答题心法**：宽泛题就想知道你懂多少——**尽量详细**；理解后用自己的话，平时散步/通勤时回忆演练
- **①什么是虚拟 DOM**：**本质是普通 JS 对象，描述视图结构，不显示界面**；**验证：mounted 里 `console.log(this._vnode)`**（下划线开头的内部属性，别用但可以看）——树形结构：`{ tag: 'div', data: { a:1, b:2, id:'app' }, children: [...] }`
- **每个组件都有 render 函数，render 通过 h 函数创建虚拟 DOM → 每个组件都有自己的虚拟 DOM 树**（组件树 ↔ 虚拟 DOM 树一一对应）；验证：App 和 HelloWorld 各自 mounted 打印 _vnode；**组件更新只重新渲染自己的虚拟 DOM**
- **②为什么需要虚拟 DOM**：**Vue 的设计——render 在组件创建时运行一次 + 依赖数据更新时重新运行（调用非常频繁）**；render 里直接操作真实 DOM → **真实 DOM 属性巨多（对象套对象、继承链）+ 创建/更新可能触发重排重绘，效率恐怖**
- **实测**：循环 **1000 万次**——创建普通 JS 对象 **129ms**，创建真实 div **4 秒多**（**差 40 多倍，还没插入页面**）——**用虚拟 DOM 替代真实 DOM 就是解决效率问题**
- **③虚拟 DOM → 真实 DOM，两种情况**：
  - **首次渲染**：运行 render 生成虚拟 DOM 树 → **根据树创建真实 DOM**（创建少不了，只能尽量少）→ 挂载到页面合适位置 → **每个虚拟节点挂 elm 属性记录对应真实 DOM**；**首次渲染其实不如直接操作真实 DOM（多一步生成虚拟 DOM）**
  - **更新时**：数据变 → 重新 render 生成**新虚拟 DOM 树**（纯 JS 对象，速度极快——1000 万个才 129ms，实际一个组件一两百个）→ **新旧树对比（属性/子节点），找到变化点 → 只更新旧树变化的部分 = patch 算法** → 通过 elm 找到真实 DOM 只更新它 → **最小量更新**
- **④模板和虚拟 DOM 的关系**：Vue 核心模块——响应式模块 / 运行时模块 / **compile 编译模块（把模板字符串转成 render 函数）**；**模板本质就是字符串**（配置项，工具让提到顶部好看）；**只有 render 函数才能得到虚拟 DOM**——**模板只是让开发舒服（手写 render 恶心），最终要的是 render**
- **编译两步**：**模板字符串 → AST（抽象语法树，JS 树形结构描述原始代码，类似但不是虚拟 DOM）→ AST → render 函数**（可用 AST 可视化网站看）
- **编译时机**：**传统 script 引入（不用 CLI）→ 运行时编译**（组件第一次加载时编译，**降低运行时性能**）；**Vue CLI → 模板预编译**（npm run build 打包时编译，**打包结果里没有模板只有 render 函数**）——**编译（尤其转 AST）极耗性能，预编译提高运行时性能**；实测：打包结果里搜不到 h1，已变成 render 函数
- **Vue CLI 还会排除 compile 模块**（运行时不需要，减小体积；vue.config.js 的 runtimeCompiler 默认 false）
- **坑**：组件里用 template 字符串选项（写在配置里）→ 无法预编译 → 运行时报"编译器不可用，建议使用预编译"——除非迫不得已别开 runtimeCompiler
- **模板语法在虚拟 DOM 里不存在**：**{{message}} → 直接算出值；:a="message" → attrs:{a:值}；@click → on:{click:函数}；静态 class → staticClass**；手写 render 演示：`h('div', { class: 'hello', attrs: { a: this.message }, on: { click: this.handle } }, [this.message])`——**模板只是方便写代码，与手写 render 等价**
- **注意**：**Vue CLI 里 template 和 render 同时存在 → CLI 预编译覆盖（打包结果只有 render）；纯 Vue 里两者同时存在 → 认 render 不认模板**

## 正文

### 一、虚拟 DOM 是什么

**虚拟 DOM 本质就是一个普通的 JS 对象，用来描述视图界面结构——它不显示界面，只负责"描述"**。

验证方式：任意组件的 mounted 里 `console.log(this._vnode)`——能看到树形结构：

```text
{
  tag: 'div',                      // 标签名
  data: { a: 1, b: 2, id: 'app' }, // 属性
  // children: [ /* img、HelloWorld 组件…… */ ]
}
```

**每个组件都有 render 函数，render 通过 h 函数创建虚拟 DOM**——所以**每个组件都有自己的虚拟 DOM 树**，与组件树一一对应。App 和 HelloWorld 分别打印 _vnode，各自一棵树；组件更新时**只重新渲染自己的虚拟 DOM**。

### 二、为什么需要虚拟 DOM

Vue 的设计：**render 在组件创建时运行一次，之后只要依赖数据变了就重新运行**——调用非常频繁。如果 render 里直接创建真实 DOM：

- **真实 DOM 属性巨多**（对象套对象、还挂着继承链），对比 _vnode 简直亲切
- **创建/更新/插入可能触发重排重绘，效率恐怖**

实测对比：

```js
// 循环 1000 万次
// 创建普通 JS 对象：129 ms
// 创建真实 div：    4 秒多   ← 差 40 多倍，且还没插入页面
```

**所以用虚拟 DOM（轻量 JS 对象）替代真实 DOM，解决的是效率问题。**

### 三、虚拟 DOM 如何变成真实 DOM

**首次渲染**：运行 render 生成虚拟 DOM 树 → **根据树创建真实 DOM**（创建这一步省不掉，只能尽量少）→ 挂到页面合适位置 → **每个虚拟节点通过 elm 属性记录自己对应的真实 DOM**。注意：**首次渲染的效率其实不如直接操作真实 DOM——多了"生成虚拟 DOM"这一步**。

**更新时**（虚拟 DOM 的真正主场）：数据变 → 重新 render 生成**新虚拟 DOM 树**（纯 JS 对象，1000 万个才 129ms，实际一个组件就一两百个，飞快）→ **新旧树对比，找出属性/子节点的变化点 → 只更新旧树里变化的部分——这个过程叫 patch** → 通过 elm 定位真实 DOM，只动它。这就是**最小量更新**。

### 四、模板与虚拟 DOM 的关系

Vue 有三个核心模块：**响应式模块、运行时模块、compile 编译模块**。**模板本质就是一个字符串**（配置项，工具只是让它提到顶部好看），**而最终能产出虚拟 DOM 的只有 render 函数**——**模板的存在只是让开发舒服（手写 render 太恶心），编译模块的任务就是把模板字符串变成 render 函数**。

**编译两步**：模板字符串 → **AST（抽象语法树：JS 树形结构描述原始代码，类似虚拟 DOM 但不是）** → render 函数。

**编译时机决定性能**：

| 引入方式 | 编译时机 | 后果 |
|---|---|---|
| 传统 script（不用 CLI） | **组件首次加载时（运行时编译）** | 降低运行时性能 |
| **Vue CLI** | **打包时（模板预编译）** | **运行时零编译开销** |

编译（尤其字符串→AST）**极其耗性能**，所以**推荐 Vue CLI**。实测：打包结果里已经搜不到 h1——全部变成了 render 函数；**CLI 还会顺手把 compile 模块从打包结果里排除**（runtimeCompiler 默认 false）。**坑**：在组件配置里写 template 字符串无法被预编译，运行时会报"编译器不可用"——除非迫不得已别开。

**模板语法在虚拟 DOM 里根本不存在**：`{{message}}` 直接算出值、`:a="message"` 变成 `attrs: { a: 值 }`、`@click` 变成 `on: { click: 函数 }`。手写等价 render：

```js
export default {
render(h) {
  return h('div',
    { class: 'hello', attrs: { a: this.message }, on: { click: this.handle } },
    [this.message]
  );
}
};
```

**Vue CLI 里 template 和 render 同时存在时，预编译结果会覆盖你手写的 render**；纯 Vue 里则**认 render 不认模板**——分清这两个行为。

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本篇讲讲一个面试题。 面试题，就是说问你如何去理解无用的虚拟洞。 那你看这种面试题又是一个非常宽泛的面试题。 他问你理解，那你理解的话就是怎么回答？
知无不言，言无不尽。 你把你能够想到的跟它相关的全部回答出来，稍微组织一下语言，全部回答出来。 因为像这种比较宽泛的问题，他就想知道你到底理解了多少。 如果说你简非常简要的给他回答了，他认为你只知道这么多，所以说你尽量的回答详细一点。
那么这里，准备这道面试题，一是呢说一下这个面试题怎么去回答，不要去背，一定要去理解了过后，用自己的语言描述出来。 平时没事儿的时候，比方说散步的时候，在公交地铁上的时候，就可以回忆一下。 如果说问到这样的问题，我用自己的语言组织一下怎么去回答。 所以说，前条件你得理解，这是一第一个，我要讲这个面试题，第二个呢是。
我希望通过这个面试题，加深对无忧的理解那么这个具体到面试题里边，你怎么回答？ 你可以从这个四个方面去回答。 第一个，什么到底什么是东西是虚拟东？ 虚拟东的本质上，就是一个普通的接触对象。
这个笔记里边有些图，你在面试的时候肯定是没法画图的。 那么这个图的目的，主要是为了便便于此处，跟你，把你让你更加理解聚力洞本质上就是个普通的介视对象，这是以前说过的？ 那么这个介视对象在哪里可以看得到？ 在哪里可以看得到？
可以在每个组件里边，可以写上这么一个生命周期函数，叫蒙体的。 在蒙体的里边，输出一下这个this，看一下吧，是不是得到这个组件？ ，得到这个组件的实例？ 这个是见过的吧？
得到组件实例，这个组件实例里边有很多属性，多了开头的你可以用，下发线开头的你不要用。 这里边呢有一个属性叫做下划线 v node，这就是这个组件它生成出来的虚拟 DOM，所以说你可以通过这种方式啊来看到这个组件生成的虚拟 DOM。 但是它是一个树形结构啊，你看是不是一个 div？ 是不是一个普通的JS对象？
是个普通的JS对象？
然后这个它描述了什么？
描述的是这个东西，div。
然后，div 里边有两个子元素，一个是 image，你看是不是 image？
一个是什么？ Hello World 是个另外一个组件，另外一个组件比较特殊你看，就是不是形成这么一种结构了？ 一个树形结构，就这么个意思。 本质上就是个普通的解释对象，它用来描述什么？
描述视图的界面结构。 它描述说我这个界面上有什么，有什么东西，它的结构应该是什么样子？ 它并不显示界面，虚动它并不显示界面，它只是用来进行描述的。 它描述说我这个 DIV ，你看吧，简单看一下，简单的看一下就行了。
它是一个构造函数，通过 V L 的创建的。 ，它的标签名呢是 div，在哪里？ 在这儿。 太标签名是 div，然后，它的父父元素，父元素不用管。
这里，它的 data 表示这个 div 的哪些属性？ div 哪些数数据？ 有一些属性，a 为一，b 为二，id 为 app。 你看，a 为一，b 为二，id 为 app，看没问题吧，然后，它有哪些子元素？
children？ 一个数组，有个枚举，枚举里边有哪些？ 属性？ 你看有 out，有 src。
你看 out src，没问题吧？ ，它通过这种方式来描述，因为普通的界数对象来描述界面上应该有哪些东西，它并不生成界面，就这么个意思接下来再看，再往下看，在 Vue 中，每一个组件是不是都有一个 render 函数？ 之前学过的这个 render 函数是用来干嘛的？ 就用来创建虚拟DOM的，还记得吗？
当时学过，在很早的时候入门的时候？ 学过这个 render 函数，这个 render 函数是不是创建虚拟 DOM 的？ 通过这个 h 函数啊来创建这个虚拟 DOM。 比方说 div 它里边的内容是 a b c，是不是就创建了这么一个虚拟 DOM？
没问题吧于是呢就意味着，你看这个逻辑，每个组件都是不是有 render 函数？ 每个 render 函数是不是都会返回一个虚拟 DOM 数？ ，有说不是虚拟 DOM 数，是一个虚拟 DOM，那你可以没有给它写树形结构？ 那你看吧，我给它一个数组？
它的所有子元素。 这是第一个子第一个子元素，是一个 h 一，通过是不是通过 h 函数来创建 h 一的内容？ 是 title 一，是不是一个去一个子元素了？
然后再来一个 h 二，title 二啊二，那我现在把个模板去掉，你看现在是不是创建这么一种虚拟 DOM 的结构了？
你看 title 一 title 二？
然后再来看目前的虚拟 DOM div 里边 children 是不是有两个 h 一 h 二？
也就它就这个虚拟DOM，最终是通过这个 render 函数来创建的，通过它来创建的？ 所以说这就意味着每一个组件它都有自己的虚拟DOM树，它形成这么一种关系。 这是的组件树，父组件、子组件、子组件、子组件。 每一个组件它都有一个 render 函数，通过这个 render 函数它会产生一个虚拟DOM树。
那么可以怎么来验证这一点？ 你看我在 APP 这个组件里边输出一下自己的虚拟DOM树，然后在 Hello World 这个组件里边也可以做同样的事情，mounted。 输出一下 this v load，好保存。 ，做个标记吧。
这里，是 hello world 组件，这个呢是 app 组件。 好保存，刷新。 你看 hello world 组件是不是有自己的？ ，看一下是 app 组件？
刚才看到过。 div 里边有两个元素。 ，这里的 image 还有一个组件，这个组件那就是对应到它了。 那么这棵虚拟树木，也就是。
div里边有八个元素，h一p h三，你看吧，啊h一p h三？ ，它就形成这么一种结构了。 那么将来，如果说组件更新了，更新了过后，它只管渲染。 比方这个组件更新了，它只管渲染这个，它自己的重新渲染它自己的虚拟DOM就OK了。
这是解释清楚了，什么叫虚拟DOM？ 以它跟组件之间的关系第二个问题，为什么需要虚拟DOM？ 为什么？ 这是因为主。
这声音由这个 Vue 的框架它的结构所决定的。 Vue 框架是怎么来处理界面更新的事情？ 你看，一开始要渲染一个组件，是不是得运行一次 render 函数？ 这主这是 Vue 的设计。
那之后，还有什么情况下会运行 render 函数？ 它不仅发生在组件创建的时候，同时发生在试图依赖的数据更新的时候。 这啥意思？ 这句话就是一开始组件一开始会得到一个，得到就是运行 render 函数来渲染界面。
还有什么情况？ 还有就是界面中依赖的数据，你看这个界面中是不是用到了用到了这个数据用到了这个数据，就表示这个界面依赖这个数据，就试图就是界面依赖这个数据。 那么如果说这个数据更新了，界面就会重新渲染，就是重新运行 render，重新运行这个组件的 render 函数，就这么个意思。 后边讲响应式数据的时候，还会详细来说这个问题。
那如果说你看这个 render 函数是不是调用的非常频繁？ 一开始要调用一次，后来数数据任何变化，只要一代的数据变化了，它都会重新调用。 由于它运行的比较频繁，如果说在 render 函数里边直接创建真实的洞，那会怎么样？ 真实洞的创建、更新、插入，它有很多的问题。
一是它的属性非常多，有些觉得，这个 v node 的属性好多，你就觉得这个东东西多了。 那下面分析真实洞，dir。 documents，创建一个真实动物吧。 div，你看一下它的属性是多少？
你看，这是真实动物的属性，属性里面还套属性？ ，你看这些东西，然后，还没完，下边还有它的，它是一个继承结构，它的父元素，你看这些属性。
然后你看到这些东西过后，再来看的虚拟动物，是不是就感觉舒服多了？
把这个children折起来，是不是亲切多了？ 而且它只是一个JS对象，而真正恐怖的还不仅是它的数属性很多，还因为创建它，把它往页面上更新，去改动它的属性，是不是有可能会导致页面的重排重绘？ 那么那个效率是非常恐怖的！ 这里，我有一个简单的例子，就对比JS对象和真实DOM对象，给观察一下，非常简单。
我这里呢定义了一个次数一千万次，我这里边计时开始，这里计时结束。 中间，我就循环一千万次，创建了一个普通的JS对象，创建了一千万次，看记录一下时间然后，这里我又重新计时开始，这是个计时标记，又循环一千万次。 这里呢不一样了，我创建的不是普通对象了，创建的是一个普通的元素DIV。 我这里还没有把它加到页面上去，加到页面上去更加恐怖！
我只是创建了一个对象而已？ 这里还没有引起什么重排、重绘等等这些事情于是，这里，时间结束。 下面分析他们的用时情况。 你看转呀转，转呀转。
其实这里，主要等待的时间是哪儿？ 就是创建 A HTML 元素。 真实动，看一下控制台 JS 创建的时间一千万次只用了一百二十九毫秒，而真实动来创建呢用了四秒多，这差距特别大，差多少倍？ 差了四十多倍所以说，为什么需要虚动？
主要是考虑到效率问题。 如果说你 run 的函数里边老去操作真实动物，那效率的是惨不忍睹的！ 因此，为了解决效率问题，它会使用虚拟动物来替代真实动物这是这个问题要回答清楚。 接着下面这个点，光有虚拟动物不够！
你界面咋显示？ 那你就在家里弄的倒是挺嗨的。 比方说这么这里有这么一个对象，这个对象里边是不是就类似于一个虚拟动物？ 它进入了我这个界面上应该有啥？
应该有个 DIV，它的文本呢应该是 A B C。 假设，有这么一个虚拟动，那界面上有反应吗？ 没有任何反应？ 它看不见，用户看不见。
我最终还是得把它生成到真实动。 那这个时候又怎么办？ 就涉及到虚拟动如何来转换为真实动？ 这里要分成两种情况来说：一种是第一种第一个一开始的时候，就组件最开始创建的时候，然后我要用到这个组件了？
创建个组件实例，那我要渲染这个组件吧，它要运行 render 函数。 因为这个组件的 render 函数第一次被运行的时候，界面上没东西，那怎么办？ 它首先创建出虚拟 DOM 树，它要运行 render 吧，只要运行 render，它一定生成一个虚拟 DOM 树。
然后，它会根据这个虚拟 DOM 树，它会根据这个东西，比方说 hello 的这个组件，它会根据的虚拟 DOM 树，这里边记录了我界面上应该有啥，然后，一个来去创建真实 DOM，因为这创建真实 DOM 的操作是少不了的啊
它只能说尽量的去少创建，一开始会都要创建出来创建出来过后，它会把这个真实 DOM 呀挂载到页面合适的位置，比方说 Hello World 这个组件，它在通过父组件的位置确定位置应该在哪个地方，比方说它应该在父组件的 DIV ，在这个第一密集下面。
然后于是，它就把这个组件呢挂载到这个那个相应的位置，把这个组件的生成的呃真实 DOM 挂载到了里那里
而且，它生成了真实 DOM 之后。 它每一个虚拟动物都会对应一个真实动物，啥意思？ 你看，最终呢这个 hello world 这个组件，hello world 这个组件，你看创第一次 render 的时候生成了 v六的？ ，它是一个 div，那么 div 是不是对应一个元素？
你看这里，它对应一个真实动物，这是个真实动物元素，你看是不是真实动物元素？ ，没问题吧？ 那么对应到这儿，好，那么它的子元素有 h一，这是个虚拟动物，这个 h一元素，h一的虚拟动物，它又对应一个真实动物。 是不是 H 一？
它创建好真实 DOM 后，它会跟那个虚拟 DOM 把它放到作作为一个属性挂放进去。 那么这样子，形成一个对应关系，虚哪个虚拟 DOM 对应哪个真实 DOM。 所以说第一次，其实就是如果说的界面只需要渲染一次，后边不需要重新渲染，数据变化不需要重新渲染，其实，无忧的效率是更加低的。 发现没？
因为它比直接操作真实 DOM 呢还要多一个步骤，就是生成虚拟 DOM，因为它最终还是要生成真实 DOM 的。 第一次它效率还是不高的，但是后续的就不有有不一样了，因为后续界面要变化，那么这个时候就不一样了。 后边如果说一个组件受到响应式数据的变化的影响，比方说某一个一旦数据变了，要重新运行 render，那这个时候就不一样了，重新调用 render 函数，那么它这个时候会创建一个新的虚拟 DOM 树，因为它是 JS 普通的 JS 对象，它并不会效率并不会差很多，而且效率非常快。 刚才看到了一千万次，创建一个阶一千万个 JS 对象也就用一百多毫秒。
其实一个主线哪有那么多解释对象，并没有那么多？ 有个一两百个都不得了，所以说它这个效率很高的，生成一个新的虚拟动母树，然后，这个时候它不会去动真实动物，它会用新的那个虚拟动母树和旧的虚拟动母树来进行对比，看一下它里边儿，这个结对比里边这个它们属性有没有什么变化？ 它们的子节点有没有什么变化？ 找到了变化点，比方说这个东西发现属性变了，找到变化点。
然后只去更新旧树的那个变化的东西，它只去更新这个东西
其实这个过程呢叫做 patch ，后边会讲这个算法，讲个 patch ，这过程就是 patch 对比更新。 那么发现我这个虚拟节点其他都一样，只发只有这个东西发生变化了，那么只更新这一块儿。 由于之前那棵树里边是不是有一个 elm？ 是不是有一个对应的真实 DOM？
那么这个时候，它发现这个节点变了，它只会去更新这个节点的真实动。 所以说，而且更新的时候，它会按照什么变化了？ 比方属性变化了，那我就更新它的属性？ ，那么它会追用一个方式叫做最小量更新，就是说我尽量少的去更新，只更新必要的东西，来达到尽量少的真实动门的变化。
所以说，五又的渲染，它第一次效率其实还不如真实动直接用真实动，因为它会多一个步骤，真实人虚拟动。 但是后续的效率就很高了。 后续的效率，它尽量少的去更更改真实动，这里边还有不少的细节，后边还会去详细的说，就这么个意思。 虚拟动词怎么如何来转换成真实动的，就这么个就这么一个做法这是第三个点第四个点，你可以回答一下模板和虚拟动词的关系。
其实这个东西，也不一定说不不一定说面试的时候需要回答，这主要是为了讲清楚，有些分不清楚。 就是这里写的这个模板，跟的虚拟动物到底是一个什么多大关系？ 这里跟详细说一下。 无忧框架里边，它有很多的核心模块，比方有响应式数据的模块，有处理这个运行时的模块，有那个 compile 模块，叫做编译模块。
它的任务是什么？ 它的主要的任务就是把这个模板，注意，写的模板，别看这个样，别看着这个界面花里胡哨的，其实这个模板本质上就是一个字符串。 还记得吗？ 之前说过，它配置的模板就是一个字符串儿，就这么一个东西，就这个东西就全在这个 template 里边，明白这意思吧？
只是，开发的时候，为了有些工具，为了让开发的好看，可以让你提到这儿，它最终还是会形成一个字符串儿。 它的任务是什么？ 它的任务是把这个模板字符串儿啊转换成一个 render 函数。 最终要渲染虚拟 DOM，一定是 render 函数，没有别的了。
所以说，你如果说但是 render 函数自己写的话，很恶心。 所以说，五一五，为了让你开发方便，给你搞出一个模版这么一个东西，只是为了让你开发方便，最终还是会形成 render 函数，因为只有通过 render 函数才能得到虚拟 DOM，得到虚拟 DOM 树。 那么编译的模块它是负责什么？ 负责将这个字符串变成 render 函数。
那么你可以说一下它怎么来变的？ 这个东西呢就涉及到源码分析了。 这里简单的说就提两个点，它的编译过程呢分为两个步骤，第一个步骤呢是把模版字符串呢转换成 AST，什么叫 AST ？ 叫做抽象语法树，抽象语法树这个是什么？
它就是用一种 JS 树形结构来描述原始的代码，它有点像那个虚拟动模树，但是还不是，还不是，还有很多事情要做后边。 ，那么它先做第一个转换，可以给观察一下吧，这个东西了解就行了。 有一个网站，专门来看一下来分析那个 ST 的来看这里，左边有一个 HTML 文档。 那么右边，它就生成了一个抽象语法树，就类似于这么一种结构。
可以用接上来看一下吧。 你看，的这个节点，name是什么？ HTML，看是不是这个节点？ 这个节点有一些子节点，你看子节点里边有body，body有HTML值，因为这东东西不够看。
然后呢有个子节点h一，h的children，它的value值呢是my first heading，看到没？ 这就形成这么一种用。 用一个对象的结构来描述出来，界面上到底写的是啥？ 这抽象语法树，非常类似于那个，有点类似于序列动模，但是还不一样，还不一样。
这里的由于不涉及到，目前还不涉及到源码分析，所以说，点到机制，首先把它转换成抽象语法树，然后呢再将抽象语法树呢转换成render函数，它分为这么两个过程，最终目标就一个生成render函数那么下面呢还可以再详细说一下。 如果使用传统的引入方式，什么叫传统的引入方式？ 就是用使用 Quipz 元素，src，然后什么，vue. js，就是通过原始的这种方式来引入 Vue 啊。 那么如果说用这种方式来引入 Vue 的话，或者是，Vue 颗粒的配置中开启了 runtime compiler，啥意思？
就是我 Vue 颗粒里边不是有一个配置文件吗？ 叫做 Vue config. fig. js？ 是不是有这个？ 在配置文件里边，如果说开启了 runtime compiler，就这种情况和用传统的方式引入的情况下，那么会发生什么事儿？
编译的时间发生在组件第一次加载时。 这里，这里是其实说法还不准，不是很准确。 ，这样说吧。 不用这个维，不用这个货了！
如果是用传统的引入方式，就最早的时候在入门步骤前练前几节课的时候那种方式，不用 Vue CLI。 那么这个时候，编译的时间发生在组件第一次加载的时候。 就我要渲染这个组件，渲染这个组件它有模板，模板是什么？ 模板本质上就是个字符串，它就是个配置。
模板本质上就不就是一个玩意儿吗？ 是不是一个配置，一个字符串？ 它会把这个字符串，模板里面这个字符串，这里边有什么 D EI V 啊这些东西乱七八糟的。 ，把这个字不串，编译成为 render 函数，它会发生在这儿，这个时候，这就称之为运行时编译。
在运行的时候，渲染这个组件，发现它就只有模板，没有 render 函数，那进行编译那么如果说你用的是 Vue CLI ，那就不一样了。 ，编译发生在打包的时候，就是用 npm run build 打包到生成结果的时候，那你说打包的时候，它自动就把这个模板变成了 render 函数。 也就打包结果里边，它并存没有模板了，它只有 render 函数，明白这意思吧？ 那么这称之为模板预编译，在运行之前，我打包的时候给你编译好，编译成 render 函数。
所以为什么建议用无忧颗粒，不要用那种传统的方式引入？ 那传统的方式，就这个原因，因为传统的方式，运行的时候再编译，那么是不是会降低运行是性能？ 而这个用无忧颗粒，是打包的时候编译，那么称之为模板预编译，那么这个时候运行的时候就不需要编译了。 性能就提高了，因为编译，它是一个极其耗费性能的操作，非常耗费性能。
主要的性能损失在这儿，转换成抽象语法树，这个非常非非性能的。 因此，通过预编译的方式，可以有效的提高运行时的性能。 就运行的时候你不需要编译了，本身就是已已经是源代码函数了，明白这意思吧？ 其实可以看一下，像这些东西，它的编译结果里边其实已经不存在了。
下面分析吧。 现在，打个包，npm run build。 打包，其实这个打包，不仅是在运运行那个 build 的时候会打包，运行那个 run server 的时候也会打包，只是它没有形成文件结文件而已，在内存里边打包下面分析，主要看一下打包结果里边还存不存在这个 h1 ？ 复制一下，看一下打包结果里边 js ，里边有没有生成一个 h1 元素？
有吗？ 没有吧？ 另外一个 js 文件，你看没有吧？ 是没有了，变成了什么？
变成了。 虚拟多模了，变成了 render 函数了！ 它变成了 render 函数了。 你看，生成一个 render 函数，生成 render 函数，它变成 render 函数了，是这么个意思。
所以说，它就叫做做预编译。 预那于是，它运行的时候还需要编译吗？ 不需要了，它本身就是 render 函数了。 编译的目标不就生成于 render 函数吗？
而且，无右颗粒，它还还会做一件事儿。 由于运行的时候已经不需要编译了，所以说无右颗粒，在打包的时候会排除掉无右中的 compile 模块。 编译模块已经不需要了，后面不需要编译了，以减少打包体积。 那么这个行为是通通过什么控制的？
才是通过这个东西控制的。 这个就是控制打包结果里边要不要包含这个运行时编译，要不要包含，默认是不包含的。 你不需要编译模块了。 那么如果说你不包含的话，就会有的时候呢就会遇到像这么一个问题，也不说不算是问题吧，就是如果说你要这么写的话就是不行的。
你不要这个 template ，我在这里写个 template，那就不行。 比方说吧，这里呢写上个 template ，用个字符串的形式。 因为如果说你写到这儿的话，它就没法进行预编译了。 预编译只是单文件组件，它你必须把它写到这儿，它才会进行预编译。
你把它写到这儿，它就没法进行预编译了，它就是运行时编译了。 比方说这里写个吧，随便写一个。 ，现在呢不要运行时编译，默认情况下它没有运行时编译下面分析现在会不会出问题？ npm 安装是，no no刷新。
你看，他告诉你，你现在仅用的是什么？ ，反正说了一大堆。 他说，就是个编译器呢不可用，所以说，你现在没有运行时编译，建议你呢使用预编译。 建议你使用预编译，也就是说啥意思？
你不要用这种方式来写模板，你还是老老实实把模板写到上边，就这么个意思。 写到上边，它就会进行预编译，运行时编译目前是没有的。 那如果说你一定要有的时候，你一定要一个运行时编译。 那怎么办？
你就把这个加上，但是我不太建议，除非迫不得已，某些特殊情况迫不得已，否则的话不要去动这个东西。 那么这样子，打包结果里边会不会多一个？ 它就会把编译器呢也会打包到打包结果里边。 那么这个样子就具备了运行时编译了。
那现在目前就可以了。 ，我要重新运行啊现在加上运行时编译，改动配置文件后要重新运行。 你看现在是不是可以了？ 但是，不建议这样去做这个地方，说一下。
好，接着继续看。 模板的存在，它的目的是什么？ 刚才说了，它只是为了让开发人员呢方便的书写界面代码，让你舒写的舒服一点。 因为你去写这个 render 函数写的恶心？
但是，我又在运行的时候，最终是需要的是 render 函数，而不是模板。 它要不要模板无所谓，我要的就是这个 render 函数。 模板的存在只是为了方便。 ，因此，模板中的各种语法，什么大胡子语法，还有什么那些指令的特殊语法，在虚拟动物里面根本就不存在，它都会变成虚拟动物的配置。
那么这点这一点怎么去理解？ 我给观察一下吧。 随便写一点给观察一下。 这个 hello world ，我稍微去做一些改动，这些东西都不要了，就乱七八糟的玩意儿都不要了。
写一个，这里写一个 message 吧。 你看这是不是模板语法？
然后，我再来用个属性绑定
你看，属性绑定就绑定个啥？ 绑定个m，我就随便绑定一个。 message，也绑定个message。
然后就这样就写了啊
然后我给他注册一个事件，click事件，写个啥玩意儿？
写个handle吧？ 写个啥？ 点击过后message变成a b c。 就这么一个点点东西，然后输出这个虚拟洞。
你看一下，这些模板语法，它在虚拟洞里面到底是个啥？ 还有没有这些？ 还有没有这些冒号？ 这些东西还有没有？
根本就不存在了，这里，去掉啊来看 "Hello World" 这虚拟节点。 你看，这个 div 里边，看一下，的 div 里边是不是一个 class？ ，class 是静态的。 的 class 会变成啥？
会变成这个 class 跑哪去了？ ，这里变成个 static class hello。
然后这个 a 会变成啥？
会变成 attrs a，是不是直接算出来了？ 结果是什么？ 就是个 message 的值。 message 的值是什么？
传过来就是这个 welcome to your view 点 a app。 看没？
然后的 click 会变成啥？
click 会变成这个 on， click 变成一个函数？ 明白这个意思吧？
然后的内容，还这个组件内容， child view load ，也是个文本节点
内容是什么？ 内容就直接算出来了。 We'll come to your优点JS。 所以说这个玩意就是这就是它生成的最终结果，根本就没有这些东西了。
运行的时候根本就不存在这些冒号这些乱七八糟的东西。 所以说这样子写？ 跟自己手动写 render 是一样的。 那么现在自动自己手动写一个？
不要这个？ 我怎么去注释？ 好像不好注释。 直接写一个吧，render。
在无忧颗粒里边，我再说一下。 如果说你这个 template 和 render 同时存在的话，它是这样操作的。 这不是无忧的功能，是无忧颗粒的功能。 无忧颗粒它打包的时候会进行一个预编译，它发现你有模板，它就会把模板生成一个 render 函数给你配置到组件里边。
哪怕你自己写的 render 函数，它也会给你覆盖。 这是无有颗粒的功能！ 我要跟你说清楚，在无有里边不是这样子。 无有里边，如果说你有模板，同时又有 render，它一定是先认 render 不认模板的。
但是无有颗粒，它有一个打包过程，它打包的时候会把这个东西生成 render 给你覆盖过来，也就是说打包结果里边它只有 render 了。 所以说打包结果给无有在运行的话，它发现只有 render，那就给它就直接运行 render ，是这么一个逻辑，搞清楚。 那么现在有个模板，先把那个写出来吧。 我这个模板里边它不是有一个 h 函数？
当然函数名字你可以随便命名，你比方说 create elements 也可以。 这个没有，这是只是一个形状而已，随便命名。 还是惯例用 h 吧。 h 函数标签名？
div然后，标那个它的属性，第二个参数可以配置。 属性呢有什么？ 有 class。 为什么？
Hello。 还有什么属性？ 还有 a 这个属性。 那么这里，是不是要配置到 attrs 里边？
也是一个不，它也是一个就是自定义的属性。 A 为什么？ message message 是什么？ message 就是不是 this 点 message然后呢还有什么 click？
那么就用 on 来配置事件，事件就是 click 点击的时候，这些东西不用去记忆，也不用去理，不用去学怎么去生成用这个 h 函数，那个不重要。 给观察一下虚拟动物到底是长什么样子的。 点击的时候，变成什么？ 变成一个函数。
这个函数要做的事情，就是 this 点 message 生生为 a b c。 它变成这个样子了。
然后它里边的那值，只是什么？
它的子子元素，子元素呢就是 this 点 message。 你看，模板不要了。 你看，使用 render 函数自己来写，生成一个啊 render刷新，点击，是什么？ ，这是不能直接改属性，无所谓无所谓，反正懂这个意思就行了。
我怎么去直接改属性？ 你看生成的 class 看没有？ attrs ，那么为什么刚才是 static class，现在是个 class ？ 这个东西不用去管。
那么看一下元素，我看一下这个 div，class，你看是不是加进去了？ 那么这就是它本质上应该是一个 render 函数返回的东西。 模板只是方便写代码的，这样的代码太恶心了，你自己写的，明白这意思吧？ 是这么个意思啊这是关于这个虚拟动物和模板的关系。
那么本篇我就讲到这儿了，把这个虚拟动物的啊跟它相紧密相关的东西，说说清楚。 这个虚拟动物后边还会反复的去用到，为了其他概念的时候还会反复的看。 先把这个概念了，好了，本篇就到这了。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-vue-master/frontend-interview-vue-master/02. 虚拟DOM详解/课堂代码/对比js对象和真实dom对象.html`**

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
    <script>
      var times = 10000000;
      console.time(`js object`);
      for (var i = 0; i < times; i++) {
        var obj = {};
      }
      console.timeEnd("js object");
      console.time(`dom object`);
      for (var i = 0; i < times; i++) {
        var obj = document.createElement("div");
      }
      console.timeEnd("dom object");
    </script>
  </body>
</html>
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

**`frontend-element-source-master/frontend-element-source-master/8.c.测试Link组件/index.html`**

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

**`frontend-element-source-master/frontend-element-source-master/7.g.默认聚焦-原生type属性-点击事件/index.html`**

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
    <el-button autofocus type="primary">按钮</el-button>
    <el-button @click="handleClick" type="primary">按钮</el-button>
    <el-button native-type="reset" type="primary">按钮</el-button>

  </div>

  <script>
    const vm = new Vue({
      el: '#app',
      methods: {
        handleClick () {
          console.log('xxxx');
        }
      }
    })
  </script>
</body>
</html>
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
- README.md
- 响应系统.md
- 响应系统.md
- 响应系统.md
- [package-lock.json](../../materials/frontend-interview-vue-master_frontend-interview-vue-master_02.%20%E8%99%9A%E6%8B%9FDOM%E8%AF%A6%E8%A7%A3_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_demo_package-lock~f2983eb9.json)
- [package.json](../../materials/frontend-interview-vue-master_frontend-interview-vue-master_02.%20%E8%99%9A%E6%8B%9FDOM%E8%AF%A6%E8%A7%A3_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_demo_package~197a9b77.json)
- [package-lock.json](../../materials/frontend-interview-vue-master_frontend-interview-vue-master_11.%20%E4%BC%98%E5%8C%96_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_2.%20%E4%BD%BF%E7%94%A8%E5%87%BD%E6%95%B0%E5%BC%8F%E7%BB%84%E4%BB%B6_package-lock~17d1f3dd.json)
- [package.json](../../materials/frontend-interview-vue-master_frontend-interview-vue-master_11.%20%E4%BC%98%E5%8C%96_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_2.%20%E4%BD%BF%E7%94%A8%E5%87%BD%E6%95%B0%E5%BC%8F%E7%BB%84%E4%BB%B6_package~6a1a2efd.json)
- [package-lock.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20Vue%E5%85%A5%E9%97%A8%E5%88%B0%E5%AE%9E%E6%88%98%E6%9D%83%E5%A8%81%E5%BC%80%E5%8F%91%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E6%BA%90%E7%A0%81_19.%20%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2_news-app_package-lock~2b1faea6.json)
- [package.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20Vue%E5%85%A5%E9%97%A8%E5%88%B0%E5%AE%9E%E6%88%98%E6%9D%83%E5%A8%81%E5%BC%80%E5%8F%91%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E6%BA%90%E7%A0%81_19.%20%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2_news-app_package~2e05907a.json)
- 2022.08.05__vue笔面试学习指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[组件通信总结](/2026/12/05/duiyi/1775-interview-m08-001/) ｜ 下一篇：[v-model](/2026/12/05/duiyi/1777-interview-m08-003/) ➡️ ｜ 返回模块 ｜ 所属合集
