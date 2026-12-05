---
disableNunjucks: true
title: "组件通信总结"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "08 vue"]
---

# 组件通信总结
> **合集**：笔面试专题 ｜ **模块**：08 vue ｜ **阅读**：约 33 分钟 ｜ **篇目**：1775 / 2037


# Vue 组件通信总结

面试高频题："Vue 组件之间有哪些通信方式？"分两个层面记：**父子组件通信**（组件树上直接关系）与**跨组件通信**（祖先-后代、兄弟，甚至组件与 JS 模块）。回答时把目录说出来即可，细节不用背——大部分平时开发也用不到，是面试逼着讲的（无奈之举）。

## 一、父子组件通信（Vue 本身提供，绝大部分属于此类）

| 方式 | 说明 |
| --- | --- |
| **props** | 父传子属性（最常用） |
| **event** | 子组件 $emit 通知父组件"发生了一件事"（最常用） |
| style / class | 特殊规则：**会直接合并到子组件根元素**（与根元素已有的合并） |
| $attrs | 除 style/class 外，**未在子组件声明的属性**会附着在子组件根元素；子组件里 `this.$attrs` 可拿到这个对象（不含 style/class）。可用 `inheritAttrs: false` 禁止附着（$attrs 仍可获取） |
| .native 修饰符 | 把事件（如 click）直接**注册到子组件根元素**上（否则子组件没 $emit 它永不触发） |
| $listeners | 拿到父组件传进来的所有事件处理函数 |
| v-model | 双向绑定语法糖 = 属性 value + 事件 input |
| **.sync 修饰符** | 也是双向绑定语法糖（Vue3 中与 v-model 合并，.sync 没了）。一个组件只能有一个 v-model，要绑定多个数据就不够用——子组件触发 `update:num1` 事件传出新值，父组件监听并赋值。`.sync` 展开后就是这套代码，**要求事件名必须写成 update:xxx 格式** |
| $parent / $children | 拿父/子组件**实例**（$children 是实例数组，同组件多次使用是不同实例）。拿到实例后数据方法随便访问 |
| ref | 父组件拿子组件实例（不只是 DOM） |
| 插槽 | 也可用于通信，后面单独讲 |

## 二、跨组件通信（除第一个外，都是"借助第三者"间接通信）

- **provide / inject**：祖先组件 provide 数据，**后代组件**（不限层级）inject 声明要用的数据名即可拿到（祖先必须提供过，否则 undefined）。耦合度高（假设了必须有提供数据的祖先），常用于组件库/公共库；
- **Router**：组件改地址栏、另一个组件监听地址栏——借地址栏间接通信（router-link 与 router-view 本身就是这套机制）；
- **Vuex**：大型数据仓库，跟踪数据变化，mutation 同步 / action 异步；
- **Store 模式**：Vue 官方推荐给中小项目——一个普通 JS 模块导出**对象**（**必须写成对象保证引用一致**，写成基础类型就是值传递互不干扰了），组件把它放进 data 自动递归变响应式，谁都可以改、一处改处处变。比 Vuex 简单太多，**缺陷是无法跟踪数据变化**——组件一多、谁都改，出了问题不知道谁改的；要跟踪就得约定只能通过函数改，最终又变回 Vuex；
- **Event Bus（事件总线）**：本质是观察者模式——组件向总线监听某事件，另一组件触发它，总线通知所有监听者。可用空 Vue 实例或自己写。

## 收尾

实际开发推荐且最常用的就是 **props + event**（单向数据流：数据从父流到子，子组件发事件让父改数据再流下来）。$parent/$attrs 这类会**打破单向数据流**，不一定是好事。面试时把目录流畅说出来就合格了。


## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

OK，进入到 Vue 的步骤。 这个步骤讲啥？ 主要就是因为入门步骤是讲的一个贯穿示例？ 那么这个项目中，其实百分之八十的平时开发里边的功能呢都用上了。
但是，有一些东西呢没有遇到，那么在步骤里边儿给他补充一下。 我个人觉得，有可能需要知道的一些东西，但是有没有用到的东西？ 给他补充。 ，另外，就是主要讲一些面试题，包括一些深层次的原理。
包括一些常见的一些面试问题，把它拿出来讲一讲本篇，就围绕一个面试题，叫做五友组件，它们有哪些通信方式？ 其实，在入门步骤的时候，做了一个思维导图，这个思维导图里边，就总结了一下五友有有哪些组件的通信方式？ 那么本篇，我再总结一下。 ，很多东西呢已经学过了，不过，有些呢还没有学过，没有学过的讲一讲。
这里边，其实，在步骤里边，有很多的知识，平时开发呢不怎么会用得到，但是，面试的时候又要问，所以说也是一个无奈之举。 本来如果说面试的不问的话，我都懒得跟您讲了。 遇到的话，问问或者是看一下官方文档都能够解决。 但是，面试要问，要问的话，总结一下，组件之间通信，主要分为两个层面，一个是父子组件通信，这个很好理解吧？
一个组件树？ ，这个组件树里边有父组件、子组件？ 直接关系就是父子组件。 那么父子组件之间怎么通去怎么去通信？
另外一个层面，就是跨越组件怎么去通信？ 什么叫跨组件？ 就它不是父子组件，它有可能是，有可能不是，它有可能是祖先元素和后代元素，也有可能是兄弟元素，所以说，这些这种情况下，该怎么去通信？
## 总结了一下，首先下面分析父子组件，首先要知道的是
在五柚本身里边，就是你不安装其他任何插件，也不用去搞些什么幺蛾子。 那么五柚本身它这个功能里边，给你提供的通信方式绝大部分都是父子组件通信。 你想跨越父子组件，你还挺难办的。 所以说，首先看这里，你可以看到这个父子组件通信里边，绝大部分都是使用的是五柚本身给你提供的功能第一个是 prop，没什么好说的，就是属性父父组件传到子组件，学过的 event，这是什么？
子组件发送一个通知到父组件，告诉我，告诉父组件，我发生了一件事儿了，我处理不了，你去处理这是这两个。
然后，下面这个是 style 和 class 这个，它的通信呢范围比较窄，就是通就是传递样式的，也就是说什么意思？
就是父组件啊可以给跟那个子组件传递样式，啥意思？ 下面一个例子，非常简单，我都不用去写代码了。 这里边有一个父组件，它用到了一个子组件。 给它传递的那个什么？
style 和 class，注意，这里不是一个元素。 你把，你想，你把这个 style 和 class 提到这个 div 里边，很好理解？ 那你提到这个自定义组件里边啥意思？ 什么意思？
非常简单，它的意思就是说，把这个 style 啊和这个 class 呢直接传递到这个子组件的根元素。 下面分析这个子组件，这个子组件里边其实只声明了一个属性，叫 message，那么并没有声明这两个属性？ 那么按理说这两个属性是无效的。 但是，我又考虑到，有可能，你要修改一些子组件的样式，你可能会需要这个东西，所以说它给你做了这么一个规则，就是说，你可以在父组件里边虽然没有这两个属性，但是，你可以传递过去。
于是，它在子组件里边，它就会把这个属性呢传递到它的根元素。 如果说它根元素已经有这两个属性了，那么它就进行合并。 比方说这里非常简单，截个图，看一看就明白了。 ，我这里截个图，这里呢是父组件使用了这个东西。
我把放这儿，然后子组件，它的元素是这个，它并没有声明这两个属性。 放这儿，然后最终生成的 HTML 代码里边， HTML 代码是什么？ 就这个，在这儿你看一下，能理解吧？ 这个 style ，跟这边的 style 进行合并，变成这个样子了这边的 class ，跟这个 class 合并，变成这个样子了，没问题吧？
这是关于 style 和 class，它做了一个特殊的处理，下面这个这句话多余的啊接下来还有一个啊 attribute，那么这个呢也没有讲过，平时开发很少会用到，然后说一说吧，啥意思？ 就是刚才看到啊 style 和 class ，它有个特点就是子组件它没有声明这两个属性，它仍然可以传递过去。 那么除了这两个特殊的属性之外，其实其他的任何没有声明的属性，都可以传过去，传过去的把它叫做 attribute，啥意思？ ，这个 attribute 的规则，它不包括 style 和 class。
下面分析吧。 这个父组件里边，有一个用到了子组件，给它传递了两个并不存在的属性，一个是 data a，一个是 data b？ 这属子组件里面并不存在这两个属性。
然后子组件呢是这个样子，看一下吧，这是子组件的样子
子组件的里边它并没有申，它只声明了一个 message？ 这个属性是 OK 的，这两个属性并没有声明，那么这两个属性就属于 attributes，它就属于 attributes。 ，h 比如说，好，然后接下来继续看，然后植柱键它最终会生成一个什么样的 html ？ 生成渲染的结果就这个样子，你看，它就变成这个样子了。
也就是说，这两个属性，h 比如说，它就会附着在植柱键的根元素上面，就这么简单。 而且不仅如此，你还可以通过。 在子组件里边，可以通过这个属性，一个特殊的属性叫做 attributes 啊 attrs。 通过这个，可以得到一个对象。
这个对象里边就是记录了是父组件传递过来的所有 attributes。
## 首先搞清楚，attributes 是什么意思？
就是它没有生命这个属性，但是你传过来了，那就属于 attributes。 但是 style 和 class 除外。 style 如果说你这边传递的一个 style 和 class，虽然说我可以把它附着在子根元素上面，但是这里是得不到的。 通过这个属性是得不到的。
这个属性，它只能得到 attributes，就除了 style 和 class 这两个特殊的属性，其他的没有声明的东西都属于 attributes，明白这意思吧？ 像这些啊细节，说，本篇学了这么多东西，又一大堆新东西，我哪记得住？ 没有让你去记，我反复的强调，不要去背这些东西，太傻了，背东西我都记不住。 我就是上课的时候临时背一下课，写下来，要让我去记住，我都记不住啊这些细节。
没关系，因为它并不影响你开发。 那有面试的时候怎么拍面试？ 他不会问这么细的，他就问可能就大概问一下，有哪些通信方式？ 你把这些目录给他回答出来就OK了。
我这里呢只是带呢过一下，简单的过一下就OK。 这个平时开发也不怎么用得到的就是这一块。 ，然后，这里呢有一点要说明，这个行为呢是可以禁用的。 什么行为？
就是父组件的 attribute ，它会附着在子组件的根元素上。 这个行为。 它是可以禁用的，怎么禁用？ 非常简单，你只要在植株件里面去配置了一下，比方说这里你去配置一下，植株件里面配置 inherit 继承？
写错了，inherit 继继承 a t t r s 把它设为 force，那么只要一设为 force，这个东西不影响，这个东西仍然可以获取，但是，它就不会附着在根元素上边了，因为它根元素上面就没有这个东西了，理解这意思吧？ ，就这么个意思这是关于这个 h 修饰。 下面看下一个，native 修饰符这东西，就只简单了解一下就行了。 ，它什么意思？
就是说，父组件呢可以使用 native 修饰符，把事件注册到子元素的根子组件的根元素上面。 你看前面几个的都好像是这个东西，这个东西，这个东西都是影响子组件根元素的。 你看，这里有个例子，我在父组件里面注册了一个哈，使用了一个 hardware 组件，给它注册了一个事件。 但是不好意思，子组件里边根本就没有这个事件，它永远不会触发这个颗粒的事件。
下面分析子元素吧，子元素就是这个样子，连代码连JS代码都没有。 也就是说，这个子元素它能够触发这个颗粒的事件吗？ 它不是一个元素，它不是个DIV，不是一个H一标签，它只是一个组件。 那么注册事件是不是子元素要用A H去触发这个事件？
那么不然的话，这个事件永远不会触发。 但是，这里的事件注册的时候，我用了一个特别的修饰符，叫做native。 Native什么意思？ 本地的，原生的。
原于是，这个事件它就不是之前学过的那个组件自定义事件了，它是会把这个click事件啊直接放到这个根元素上面，子组件的根元素div上面，就这么简单。 于是，通过这种方式，父组件呢又多了一种可以影响到子组件根元素的行为了？ 它们之间又产生了一个通信。 于是，你看渲染的结果里边，点击这个div，点击这个子组件的div，它就会弹出，会输出一个一。
为什么之前那个主键这个事件函数就是主主一，明儿这意思吧？ ，就是类体过，了解一下就行了，不用特别去在意这个东西这个 listeners 是讲过了？ ，就是说父组件里边给他传了一些函数进来，传了一些处理函数进来。 那么子组件里边可以通过这个 listeners 获得所有的传递过来的处理函数v mode ，v mode 讲过了是做双向绑定的。
那么这里，我这里不展开讲了，因为这里边还有一些东西。 它也是容易出现面试题的地方，所以我单节打算呢单独拿一节课来讲接下来是这个 sink 修饰符，没学过？ 这个 sink 修饰符它的作用，类似于 v mode，它也是做双向绑定。 ，这个，实际上是一个设计的缺陷。
说一下，在 Vue 三里边，其实这两个东西就合并了，合并成一个了，这个 sink 修饰符就没了。 但过去，设计的时候，当时设计出来一个 v mode， v mode 来做一个双向绑定？ v mode 其实是一个语法糖。 其实，think可能它也是一个语法糖，都是来做双向绑定的。
平时写的代码是怎么写的？ 还记得吗？ 那个代码是这样子写的？ ，一个 input 元素，使用 v-model？
绑定一个数据，比方说 login id，是不是？ 当时是这样写的？ 那么这个 input 这个元素变化的时候，它会重新给它赋值。 ，然后，这个 login id 变的值变化的时候，也会重新给 input 赋值。
也就我这个数据，传递给 input，input 改变的时候，又重新影响我这个数据，是不是双向绑定？ 其实我刚刚当时跟说了，它的本质是什么？ 本质是就是一个属性，一个事件，属性的名字叫 value，事件的名字呢叫做 input？ 它本质就是这样写的，它是一个语法糖而已。
login id 复制为什么 event 啊 target 点 value。 ，对了。 v六？ 所以应该是这样子写的。
那么把它合并成一个v六的，呃v八的。 但是v八的这个，一个组件，它只能用一次，它只能绑定一个。 那如果说我要绑定多个数据，那你就不好办了。 这种需求，在普通的这种表单元素里边，倒是不会遇到。
但是如果说你是一个自定义组件的时候，有可能会遇到。 我下面呢举了一个简单的例子，比方说我这里的有个子组件，这个子组件里边把它写一写吧。 ，我这里一个空的项目，我把写个组件，叫 numbers，然后把这个代码复制一下吧。 你看一下这个子组件，这个子组件特别有意思，它有两个 p 元素，传有有要接收两个属性。
第一个 p 元素呢显示那么一，一个数字； 第二个属性，第二个 p 元素呢显示那么二，显示另一个属性？ 这个属性这个属性就是表示说，是父组件给的数据。 我这里能改吗？ 肯定不能改。
但是这个组件里边有两个按钮。 一个按钮呢是减，一个按钮是加。 那过去的做法怎么办？ 你看这里也是一样，针对两个数字有两个按钮。
现在有两个数据，我子组件呢不能去改它，因为是属性传过来的。 那我怎么办？ 按照过去的做法，是不是一定是这样子？ 触发一个事件，让父组件呢去注册这个事件。
我把一个新的值，我期望的是，点了减过后，原来的数字上减一，我就把这个减一的值呢传给你。 要不要改变这个数据？ 你自己去，你自己去弄。 也是它的整个过程是这个样子，简单画一下吧。
就是说，副组件，这是副组件，然后，这是子组件副组件呢传递给子组件两个东西？ 哪两个东西？ 一个是，那么一？ 一个是那么二。
辅助件传过来的？ 子组件是没有权利改它的，但是，子组件，它是有一个能力，它就是触发事件。 子组件是不是通过事件触发交给辅助件？ 比方说触发了一个什么事件？
触发了一个，我这里事件名字就写了一个特殊的名字，这个名字其实没什么特殊的，它也是一个事件名而已。 比方说触发一个什么事件？ 触发一个，叫做 update number 一这个事件，事件的名字叫这个，然后给它的一个新的数字，比方说 number 一之前的值呢是。 二，那么现在给它的值呢就减一了，减一了，变成一了，懂我的意思吧那么触发给副组件，那么副组件要不要处理？
那看副组件有没有，看怎么去处理。 那么假设副组件，它的处理方式就是把这个一重新复制给那么一，因为这个数据是副组件的？ 副组件是有权利更改的。 ，重新复制给那么一过后，那么接下来复制主副组件是不是就改动了这个那么一？
改动那么一是不是就可以重新渲染？ 那么重新渲染。 重新把这个纳米一传递给子组件，那么子组件就重新渲染，那么得到新的纳米一了。 它有过去是这种模式？
那么这里，我要讲的那个think这个修饰符，它并没有改变这种模式，它只是一个语法糖而已。 其实不用这个语法糖，仍然OK，仍然可以做。 比方说怎么做？ 你看一下，子副主子组件写好了，变成这个样子了。
那么再写副组件，副组件名去导入 numbers from components。 Numbers, ，注册一下吧。 Components, numbers. 好，不不用那个新知识，看怎么能弄。 这里呢就一个 div，比方说这里就直接写个 numbers， yeah。
它不是有两个属性吗？ 那两个属性我这里写两个数据。 这数据是属于父组件的。 比方说就 n 一零 n 二三，随便写个吧。
然后它有两个属性要传递，一个是 number 一？
传 n 一，然后呢一个是 number 二，传一个 n 二保存。 下面分析，现在是不是就已经传过去了？ 那么现在能改变吗？ 不能改变，为什么不能改变？
因为它抛出了事件，你并没有处理这个事件那我接下来处理这个事件吧。 它我它抛出了两个事件，一个是期望更改 n n 一的，一个是期望更改 n 二的。 那么第一个事件，它的事件名字叫做 update。 那么一，当然这个事件名字可以随便取，可以取个A、B、C都可以。
去，就用这个名字吧，Update。 那么一，当发生这个事件的时候，它是不是会传一个数据过来？ 传一个新的数据过来，我要做的是什么事情？ 我就把这个新的数据，Events是不是拿到这个事件参数，把这个新的数据复制给谁？
复制给N一，是不是完事儿了？ 你得看一下N一是不是能改变？ 是不是能改变？ 就这么简单！
用用到新知识了吗？ 没有吧？
然后接下来另外一个也是一样，num二如果触发这个事件的时候，它把我把它传过来的这个值，复制给什么？
复制给n二？ n二一改变，是不是要重新渲染这个东西？ 就这么简单！ 你看是不是都可以了？
非常简单。 但是这样子写的话，其实本质上就已经完成了。 但是写的话，我觉得就要有点麻烦，因为这个我就无非就是希望，把这个n一呢这个数据呢绑定到这个属性num一里边。
如果说属性期望变化的时候，我就简单跟一给 n 一赋值而已，赋值就是就完事儿了。 那么其实，这里可以利用一个语法糖，什么语法糖？ 把这个复制一下，我就可以不要写这两个东西了。 我在 n 一下面加一个修饰符 sync，sync 表示有什么意思？
synchronize 同步的意思。 这样子写，效果完全一样，看没？ 说效果完全一样。 因为你这样子写了过后，它展开过后就变成这个样子，一模一样的。
它只是一个语法糖而已？ 你这样子是不是可以简化一下操作？ 它展展开之后，它就变成这个样子了。 所以说，如果说你要利用这个 sink 修饰符的话，就要求你的事件触发的名字你要写成这种格式，你要写成这种格式，你自己去对比看一下吧。
因为它展因为它展开之后就变成这个样子了。 如果说你子组件没有触发这个事件的话，那个事件就监听不到。 ，就这么简单啊这是关于这个 synchronize 啊这是这个，接下来是这个 parents children 这个，用的也很少。 ，那么它是用于在组件里边附获取当前组件的父组件和子组件的实例，啥意思？
比方说我这个 APP 里边，我可以通过在 create 里边吧，这里啊把它取消掉，这里加个 HE。 ，给他写个APP在Creator里边输出一下这个this，是不是当前组件实例？ 它里面一个特殊的属性叫children，得到是什么？ 得到是当前组件里边用到了哪些子组件，不包含元素，元素它不管，它就看子组件来看一下吧。
检查，控制台，刷新。 字体是不是太小了？ 你看不清楚？ 耶，children。
这写错了吗？ 输出一下 yes ，charge ，这个时候输出的时间太早了。 Mounted, mounted，挂载了之后，挂载了之后才知道。 你看是不是两个数组长度为二？
是不是有两个支柱件？ 一个支柱件它也就是说那它们不是一个支柱件？ 他们都支柱件都是一个支柱件，但是，它的实力不一样。 就好像一个构造函数可以传递，可以创建多个对象一样？
这里也是一样，它两个实例不一样。 一个是不是一个组件实例？ 非常像一个无右这个实例一样？ ，这就是通过去右准可以拿到这个子组件的实例。
当然，拿到这个子组件的实例有什么用？ 那你爱做什么做什么。 这个实例里边包含了个组件的所有信息，包括那个数据啊这些东西都可以拿到了？ ，这是关于这个。
那么子组件里边，也可以通过。 mounted，可以通可以获取到它的父组件的信息。 parent，刷新，你看，父组件，哦对，这里输出了两次，为什么？ 因为我用了两次这个 num numbers？
两个 numbers 都会挂在，看是不是父组件的信息？ n一n二，通过这个东西呢也可以获取啊。 平时开发不怎么会用的，了解就行了，知道有这么个东西存在就OK了。 ，下面这个呢是跟插槽相关的。
这插槽相关，后边会单独拿一节课来讲插槽。 它也是可以利用它来进行组件之间通信的。 后续章节，用的也很少下面是个 ref，这个没有什么好说的，讲过的。 它是在父组件里边，可以拿到一个子组件的实例。
比方说给这个组件呢加一个 ref，啊 n，那么这样子，我在 mounty 的里边再输出一下，ref this refs 。 是不是可以拿到这个组件的实例？ 之前，只是用它来拿到一个 DOM 元素，写到 DOM 元素上面，它其实可以加载到组件上面。 那么这样子可以拿到一个组件的实例，你看，没问题吧那么这些东西，平时开发都不怎么会用得到，不用去纠结，也不用去有太多的负担。
这个，去纯粹是应付这个面试题，而且，你不用回答这么详细，你去把一个目录给他说一下就行了这是关于 ref，因为我。 不过啥都不跟你说，那你一点儿印象都没有。 说了一下，简单说一下，你至少有点印象这是父子组件通信下面看一个跨组件通信，就是它这个组件层级，它不一定是父子关系，它有可能是有可能是兄弟元素，有可能是祖先和后代元素，你说不准。 甚至，有可能是一个组件跟一个JS模块。
那么这样这个东西怎么来通信？ 是不是也学过了一些首先看第一个。 那么在跨组件通信的时候，我首先说一点。 除了这个第一个之外，第一个是不是又给你提供了功能？
它可以在跨越组件之间进行通信。 但是，兄弟元素不行，只能是祖先和后代是可以的，复制也可以，也没问题。 ，除了这个东西之外，后续的什么 Router 、 Vuex 、 Store ，还有 Event Bus 啊这些东西，都是利用一个第三方的东西，利利用一个第利用一个间接的方式来进行通信，它没法直接通信下面分析吧。
## 首先是 provide 和 inject ，这个平时开发也不怎么用的
你可能要写一些公共的库，一些组件库的时候，可能会用到。 这个用的也比较少，说一下吧。 看一个例子，这个例子非常简单。 副组件里边，是副组件的配置对象？
副组件里边，可以通过一个特殊的配置叫做 provide，表示提供一个一些数据，那么就是属性名属性值属性名属性值，你就可以提供就完事儿了。 配置个对象。 很简单吧？
然后在子组件里边，无可能是子组件，也可能是后代组件都可以
在子组件里边，可以通过这个 inject 声明我这个子组件要用到哪些提供的数据？ 那么前提条件，它的祖它的祖先元素就祖祖先组件，它必须要有提供数据。 比方说你这里写个 A B C，不好意思，之前的祖先组件它没有提供这个东西，没有提供，它只提供这么一个数据。 它没有提供 A B C，那就拿不到，明白这意思吧？
那么我这里写个父，表示说我要拿到这个祖先组件提供的这个父这个数据。 那么这样子一写，耦合度就高了！ 耦合度就是你这里要有一个假设，假设我这个组件啊必须要有哪些父组件，就是必须要提供这个数据的父组件才能使用我这个子子组件，不然的话这个数据拿不到。 那么于是，我就可以在这个子组件里边拿到使用这个数据了，得到这个八，非常简单。
那么这里边有一个详细的文档，你可以去看一下。 它还有一些比较特殊的用法，有兴趣可以看一下，简单了解一下就OK了，明白这意思吧？ 那么它是可以跨越层级的。 还是演示一下吧。
这些代码呢我就不保存了，这保存什么没有多少意义，就是简单过一下就行了，不用太大太多的去压力。 比方说，我这里呢就写这么一些组件，我就写一个写些组件。 ，没有什么好的。 小写的，再来一个 B B。
那么这个 A 组件里边用到了 B 组件，APP 呢又用到了 A，有的它形成这么一个层级关系。 APP 里边包含了 A，A 里边包含了 B。 ，我现在要让 APP 提供一些数据，在 B 里边获取，是不是跨越层跨跨越这个层级了来试一下。 ，在 APP 里边去，首先去用这个 A。
给这个组件，这些都不要了，使用这个A，然后B里边A里边呢要去使用B，直接写个B吧，弹不出来，弹不出来算了，手动导入吧，不了，叫B，啊这里注册一下，components B，好了，你看现在就形成了APP用A A里边用B。 现在 APP 里边，给他提供一个数据，叫 provide 提供一个数据。 比方说这个数据，就是 a 为一，b 为二，就这样吧接下来在 b 里边如何去获取？ 可以用 index ，要获取这个数据 a，要获取个数据 b最后， created ，来输出一下 this a 这也是 b，看能不能拿到？
刷新，这就报错了！ 他什么意思？ 这是啥意思？ 刷新一下，你这个去掉！
，什么情况？ ，这里哪哪里报错了？ 那错误提示不是很友好？ ，用到了组件A，A里边用到了组件B，我先把B去掉。
这里没问题。 ，这个不是没有一个根源说。 好了，你看是不是输出了一和二？ 是不是跨越组件通信的？
OK，这是关于这个Provide和Inject接下来是个Router，Router其实讲过的，它可以做到一个间接通信？ ，我还是举个例子吧，比方说之前其实做过这么一个效果的，哪里？ 就是有个地址栏。 现在，有一些组件，比方说有一个分页组件，有一个列表组件，它们之间可能没有什么关系，可能是兄弟元素，有可能是父子，说不准是什么关系，无所谓。
现在，情况呢就是说，分页组件呢有可能会改变地址栏，而列表组件呢在监听地址栏，它在监听地址栏。 于是地址栏分页组件当改变地址栏的时候，地址栏就会通知这个列表组件，让它做出一些改改变。 就这么个意思，非常简单。 也就他利会利用它两个组件之间没法直接通信，它是利用一个第三者？
就这么个意思啊这是 Router。 那么其实就算自己不携带，这 Router 组件的这种通信方式呢也是存在的。 比方说页面上有个超链接，这个超链接是不是 Router Link 这个组件？ 它是个组件，只不过呢是唯有 Router 给你写好的组件。
这个组件有什么作用？ 不就是改变地址栏吗？ ，改变地址栏过后，为什么可以渲染不同的页面？ 是因为这个 router u 是不是写到 APP 里边一个主这个东西？
根据地址渲染不同的组件，根据路由配置来渲染不同的组件，它就起这么一个作用。 说它在监听地址的变化，它在改变地址，其实它就已经有了这么一个间接通信了，就这么个意思啊Vuex ，不是没什么好说的，已经讲的非常多了，花了好几节课，它就是一个大型的数据仓库。 它可以跟踪数据的变化，而且，它里边用到了一些模式？ 比如这个什么 mutation，不能写异步操作，action 呢是可以写异步操作的这是关于这个 Vuex 。
下面呢是 Store 模式，这是什么玩意儿？ 这是 Vue 官方给你推荐的。 他说，如果说你做的是一些中小型的项目，其实你没有必要去用这个 Vuex，它有点太大了。 太繁琐了，太重了。
你可以非使用一种非常简单的方式来完成一个数据共享。 那么可以打造不同的组件，使用同一块数据，啥意思？ 就非常简单。 画一个图吧，简单的不得了，就是你准备好一个JS模块，一个JS模块，什么鬼？
这是？ 这是有有毒吧？ ，写写英文和数字不行？ 那可以，那为什么后边不行？
英文和数字不能夹在一起吗？ ，这什么鬼？ 这个软件有有点问题。
然后比方说就是一个普通的JS模块吧，一个普通模块然后，现在呢有一些组件
组件有还有一个组件，没法混这些，还有个组件。 那么现在我要做的事情，就是说我这里那个模块，提提供什么？ 提供共享数据，这个模块其实共享数据，共享数据模块。 它里边其实做的事情很简单，就是一个普通的借势对象。
组件A需要用那个共享数据，那你拿去用就行了，简单的不得了！ 你。 你要用什么数据，你拿去用； 组件B你要用什么数据拿去用，任何组件都可以有权利修改这个数据，任何组件啊都可以有权修改这个数据，而且这个数据一变就会通知其他组件？ 共享数据不就是要做这么一些基本的事情吗？
那下面分析吧，怎么来写这个代码？ 这就是一个仓库，一个普通的对象，接口对象，login user 啊 setting，比方说全局设置，还有一些别的什么一些数据，配置成这个配置到对象里边就行了。 当然，你这个对象你可以分成多个模块儿，把它整合成一个对象都可以，无所谓，就是个普通的界对象，没有任何的技术难度。
然后，组件A要用这个数据怎么用？
locking user把这个对象把这导入这个store？ 把这个对象呢放过来就行了，因为只只要这个对象一放过来，这个对象，因为它把它放到data里边的，所以说这个对象就会瞬间变成响应式的数据。 因为之前说过，组件里边的配置的data里边的数据呢都是响应式的，而且是递归进行响应式，它里边一个属性。 它里边是个对象，这个对象里边所有东西全部会变成响应式那么组件B要用这个东西，也是用同一个用这个setting。
如果说它要用，也要用到这个model u这儿写就完事儿了。 model u这儿，因为这样子一来的话，你就可以保证，你看组件B的这个属性和组件A的这个属性是不是用了同一个对象？ 而且这个对象是响应式的，不是你自己把它写成响应式，是你配置到data里边，它自动变成响应式的。 所以说这样子一来的话。
是不是他们用的是同一块数据？ 而且它又是响应式的，是不是就已经完了？ 不信试一下吧。 现在做一个简单的数据仓库，就写个十多表js，导出一个数据仓库，非常简单。
就写一个写个啥？ 写个login user吧，或者就写个简单的，number。 value等于一，然后，double number等于我写个啥？ 我都不知道写啥了，就写个value等于一吧，我就这样写了得了。
## 注意吧，最好把它写成对象，保证它们的地址是一样的
因为你写成你直接把它写个一的话，那么就是导致到时候传递的时候就是一个直传递了，它们就互不干扰了，有点意思吧？ 尽量让它们是一个东西，写成对象接下来，就一个简单的实动，就到这个 APP 里边去使用这个实动。 实动 from，实动。
然后这里的 APP 里边一个数数据，返回就 number 吧，等于 storm 点 number
当然这边你其实你可以把这个 storm 这个 number 呢加到哪儿？ 加到这个 Vue 的实例里边去。 我这懒得弄了，就这样子写。 它就会变成响应式的？
它是个对象，它就变成响应式的。 那这里显示的时候，就显示一个，这些东西不要了。 ，这里我写个 APP 吗？ 这边写个，这里我显示的是显示的时候，就显示这个 number 点 value你看，现在是不是显示出来那个一？
写到这上面吧，是不是显示出来个一？ 那么可以加个按钮，去改变它。 任何人都可以改变它。 完成，比方说加点加的时候，我要做的事情很简单，就是 number 加 value 加加点击你看是不是可以加？
没问题吧？ 它是响应式的组件，它一改变就会渲染这个页面A 这个组件 A 里边也可以做同样的事情。 ，组件 A 里边也可以使用个 from，它其实功能效果呢跟那个 Vuex 呢本质上是一样的。 ，它也有个数据，对称，对称，number，也是用的是这个 store 里边的啊 number在组件 A 里边，也是也用同样的做同样的事情，显示这个 number 点 value，然后呢也有一个按钮减减，click。
十多，number，好保存！ 你看这，你看它加了过后，是不是另外一个组件也会变化？ 它减了，报错了。 ，不是十多，就是number减减，number点y六减减，好，你看，看是不是？
这里也是可以，就是实现一个非常简单的数据共享。 那么这种做这种东西，就不是更加简单了？ 比Vex要简单很多了。 但是，这个缺陷在哪儿？
缺陷就在于它无法跟踪数据的变化。 如果说组件数变得复杂了，任何一个组件都有权利去改动它，而且可以随意改动。 那么到时候仓库数据一旦出了问题，你又不知道它到底是哪一个步骤出了问题，数据是怎怎么样从一个状态变成另一个状态的，你很难去跟踪。 你要去跟踪的话，你怎么办？
你又要去设计，我到时候改的时候就不能直接改了，你要调用为调用某一个函数来进行更改，最终你会设计。 你会变成 Vuex，你还不如直接去使用 Vuex这是关于 Store最后呢是个 Event Bus，这东西其实也是利用一个第三者。 你看这些跨组件通信，除了第一个之外，都是利用第三者。 ，这个组事件总线，是不是也讲过的？
就是这里呢有个，这里的事件总线，它其实就是个观察者模式？ 事件总线，这边呢是。 一个组件，这边呢又是另外一个组件这些组件，它会一开始呢会告诉事件总线，我要监听某一个事件。 比方说，我要告诉他，我要监听一个事件A，监听事件。
我这个打字真的真是神奇，这个软软件。 再再试一下，但是你一选，它就变成A了。 天哪，我不知道怎么回事。 ，监听某一个事件，然后，这边那个组件，它会触发某一个事件，它会触发，触发它触发了事件过后，事件总线就会通知那些之前监听这些事件的组件，那么让它去运行某一个函数。
事件总线，到时候自己写个代码，也可以利用这个无忧的实力，都可以完成。 好了，这是这些，就是总结了一下这个组件之间的通信方式。 ，不用去太过在意里边的很多的细节，因为这里边的东很多东西，平时也不怎么会用得到的。 其实用的最多的也就是 prop 和 events 这两个，也是非常推荐使用的。
其他的，就还用的还不一定是好事儿，像这些东西。 像这些东西用了，它不一定是好事儿，因为它打它会打破单向数据流，是不是？ 单向数据流就是数据从父组件流到子组件，子组件发生一件事儿，通知父组件，让父组件改变数据，重新往下流，这是单向数据流。 那么你要用这些东西的话，有就有可能会改变这个单向数据流，所以说不太推荐这些东西。
推荐就是入门步骤，写了个项目里边常用的这些通信方式就OK了这是关于本篇。 平时如果说面试的时候遇到的话，把这个目录给他回答出来就OK这本篇的内那内容。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

**`frontend-interview-vue-master/frontend-interview-vue-master/05. diff/课堂代码/一些伪代码.js`**

```javascript
function update(vnode) {
  // vnode: 新
  // this._vnode: 旧
  var oldVnode = this._vnode;
  this._vnode = vnode;
  // 对比的目的：更新真实dom

  if (!oldVnode) {
    this.__patch__(this.$el, vnode);
  }
}

/**
 * 什么叫「相同」是指两个虚拟节点的标签类型、`key`值均相同，但`input`元素还要看`type`属性
 *
 * <h1>asdfdf</h1>        <h1>asdfasfdf</h1>
 *
 * <h1 key="1">adsfasdf</h1>   <h1 key="2">fdgdf</h1>
 *
 * <input type="text" />    <input type="radio" />
 *
 * abc        bcd
 *
 * {
 *  tag: undefined,
 *  key: undefined,
 *  text: "abc"
 * }
 *
 * {
 *  tag: undefined,
 *  key: undefined,
 *  text: "bcd"
 * }
 *
 *
 */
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

**`frontend-vue-ssr-master/frontend-vue-ssr-master/09. nuxt-vuex/middleware/auth.js`**

```javascript
export default function ({ store, redirect, route }) {
  if (!store.state.user) {
    redirect({ path: '/login', query: { url: route.path } })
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
- 笔记.md
- README.md
- 资料.md
- README.md
- 响应系统.md
- 响应系统.md
- 响应系统.md
- [package-lock.json](../../materials/frontend-interview-vue-master_frontend-interview-vue-master_01.%20%E7%BB%84%E4%BB%B6%E9%80%9A%E4%BF%A1%E6%80%BB%E7%BB%93_demo_package-lock~6ded9bdd.json)
- [package.json](../../materials/frontend-interview-vue-master_frontend-interview-vue-master_01.%20%E7%BB%84%E4%BB%B6%E9%80%9A%E4%BF%A1%E6%80%BB%E7%BB%93_demo_package~2a682731.json)
- [package-lock.json](../../materials/frontend-interview-vue-master_frontend-interview-vue-master_11.%20%E4%BC%98%E5%8C%96_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_1.%20%E4%BD%BF%E7%94%A8%E5%86%BB%E7%BB%93%E5%AF%B9%E8%B1%A1_package-lock~bf17996e.json)
- [package.json](../../materials/frontend-interview-vue-master_frontend-interview-vue-master_11.%20%E4%BC%98%E5%8C%96_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_1.%20%E4%BD%BF%E7%94%A8%E5%86%BB%E7%BB%93%E5%AF%B9%E8%B1%A1_package~759b794e.json)
- [package-lock.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20Vue%E5%85%A5%E9%97%A8%E5%88%B0%E5%AE%9E%E6%88%98%E6%9D%83%E5%A8%81%E5%BC%80%E5%8F%91%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E6%BA%90%E7%A0%81_19.%20%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2_news-app_package-lock~2b1faea6.json)
- [package.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_%E8%B5%84%E6%96%99_%E8%A2%81%20%E3%80%8A2020%20Vue%E5%85%A5%E9%97%A8%E5%88%B0%E5%AE%9E%E6%88%98%E6%9D%83%E5%A8%81%E5%BC%80%E5%8F%91%E5%AE%9D%E5%85%B8%E3%80%8B%E4%BB%A3%E7%A0%81%E6%96%87%E4%BB%B6_%E6%BA%90%E7%A0%81_19.%20%E5%8F%97%E4%BF%9D%E6%8A%A4%E7%9A%84%E9%A1%B5%E9%9D%A2_news-app_package~2e05907a.json)
- 2022.08.05__vue笔面试学习指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[模块联邦](/2026/12/05/duiyi/1774-interview-m07-008/) ｜ 下一篇：[虚拟DOM详解](/2026/12/05/duiyi/1776-interview-m08-002/) ➡️ ｜ 返回模块 ｜ 所属合集
