---
disableNunjucks: true
title: "资源提示关键词"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "05 浏览器"]
---

# 资源提示关键词
> **合集**：笔面试专题 ｜ **模块**：05 浏览器 ｜ **阅读**：约 28 分钟 ｜ **篇目**：1725 / 2037

**导语**：浏览器资源提示关键词——**解决资源阻塞问题、大幅提高页面加载速度**。先回顾渲染流程（**JS 阻塞 DOM 构建、CSS 可能阻塞 JS 执行且阻塞渲染、FOUC**），再讲六组关键词：**defer/async、preload、prefetch（含 DNS-prefetch）、pre-render、pre-connect**——面试至少能答出有哪些、各自作用。

## 本篇路线

- **渲染流程回顾**：字节 → 字符串 → **tokenization 标记化 → DOM 树**；**DOM 两个作用**：①形成 DOM 树 ②**作为外界接口供 JS 使用**——**JS 能操作 DOM 不是 JS 的功能，是浏览器提供接口、JS 只是调用**（千万别弄混！）
- **CSS → CSSOM**（样式规则树，与 DOM 相似、针对 CSS）
- **JS 阻塞 DOM 构建**：构建 DOM 遇到 script（外部还要先下载）→ **停止解析，下载+执行完再继续**——**JS 可通过浏览器接口增删改 DOM（document.createElement），继续构建无意义** → **建议 script 写在 body 结束标签前**
- **CSS 的影响**：①**可能阻塞 JS 执行**——JS 可访问 CSSOM，CSSOM 没生成完 JS 只能等 ②**阻塞渲染**——渲染树需要 DOM+CSSOM 都准备好
- **FOUC（Flash of Unstyled Content）无样式内容显现**——早期网络差先显示无样式页面再变好，体验差 → **尽快交付 CSS**
- **最佳实践由来**：**顶部样式、底部脚本**——CSS 尽快交付、JS 等 DOM 构建完再执行
- **资源提示关键词**：
  - **defer / async**：都表示 **JS 加载不阻塞 DOM 构建**：
    - **async 异步**：**下载与 DOM 构建并行，下载完立即执行（执行时阻塞），执行完继续解析**
    - **defer 稍后**：**下载与 DOM 构建并行，DOM 构建完毕后才执行**
  - **preload 预加载**：`<link rel="preload" href="xx.css" as="style">`——**CSS/JS 都用 link 标签 + as 指定类型（style/script/image/font/document）**；**提前异步加载但不生效**，后续页面需要时才生效；**优点**：设置资源优先级 / 确定资源类型 / 判断可重用 / 符合 CSP / 发合适 Accept 头；**CanIUse 支持度高**
  - **prefetch 预获取**：`<link rel="prefetch">`——**利用浏览器空闲时间加载将来可能用到的资源——通常是非当前页的资源，加快后续页面首屏**；**缓存至少 5 分钟；跳转时未完成的请求不会中断**；**与 preload 区别：preload=当前页、prefetch=非当前页**；**dns-prefetch**：后台提前 DNS 查找（域名转 IP）减少延迟；Safari 不支持
  - **pre-render 预渲染**：与 prefetch 很像但**更进一步——后台直接渲染整个页面**（不只收集资源）；**支持度最差（基本只有谷歌）**
  - **pre-connect 预连接**：`rel="preconnect"`——**提前建立连接**（DNS 之外还有 TCP 三次握手、TLS 协商，都耗时）；**第二页直接发请求省去建连时间**；**跨域默认不带 cookie——想带加 crossorigin 属性**；火狐反而不支持了

## 正文

### 一、渲染流程回顾

**HTML 解析**：字节 → 字符串 → **tokenization 标记化 → DOM 树**。**DOM 对象两个作用**：①形成 DOM 树；②**作为外界接口供外界（JS）使用**——**JS 能修改 DOM 不是 JS 的功能！是浏览器构建好 DOM 后对外提供了接口，JS 只是调用接口**。**CSS 解析成 CSSOM**（样式规则树，与 DOM 相似、针对 CSS）。

**JS 阻塞 DOM 构建**：构建 DOM 时遇到 script 标记**必须立即停止**（外部脚本还要先下载）——**下载+执行期间 HTML 解析被阻塞，JS 执行完才继续构建**。**为什么必须停**：JS 可以通过浏览器接口对 DOM 增删改查（document.createElement 加节点），**继续构建已无意义**。**这就是建议把 script 写在 body 结束标签前的原因。**

**CSS 的影响**：CSS 不改文档不阻塞解析，但——①**JS 可以访问 CSSOM**：JS 里要用样式时，**CSSOM 没构建完就会阻塞 JS 的执行**；②**阻塞渲染**：**渲染树需要 DOM 和 CSSOM 都准备好**，缺一棵就生成不了。**早期网络差时页面先显示无样式再变好——FOUC（无样式内容显现），体验很差。**

**最佳实践的由来**：**顶部样式、底部脚本**——CSS 要尽快交付；JS 等 DOM 构建完再执行。

### 二、defer 与 async

现代浏览器引入的**第一组关键词**——都表示 **JS 加载不影响 DOM 构建**，区别在执行时机：

- **async（异步）**：**下载 JS 与 DOM 构建并行进行；下载完立即执行（此时阻塞），执行完继续解析**
- **defer（稍后）**：**下载 JS 与 DOM 构建并行进行；等 DOM 构建完毕后才执行**

看瀑布图就明白：绿色=HTML 解析、紫色=下载 JS、粉色=执行 JS。正常情况下载到执行全程阻塞；**async 只有执行时阻塞；defer 连执行都等 DOM 构建完**。

### 三、preload 与 prefetch

**preload（预加载）**——写在 link 标签里：`<link rel="preload" href="style.css" as="style">`——**无论 CSS 还是 JS 都用 link 标签 + rel="preload" + as 指定内容类型（style/script/image/font/document）**。**提前异步加载，但加载完不生效——后续页面渲染需要使用时才生效**。**优点**：允许浏览器设置资源优先级、确定资源类型、判断资源是否可重用、校验是否符合内容安全策略、按类型发送合适的 Accept 请求头。**CanIUse 支持度很高。**

**prefetch（预获取）**：**利用浏览器空闲时间，加载将来可能用到的资源——通常是其他页面（非当前页）的资源，加快后续页面首屏速度**。**缓存至少 5 分钟；页面跳转时未完成的 prefetch 请求不会中断**。**与 preload 最大区别：preload 提前加载当前页资源、prefetch 加载非当前页资源**。**dns-prefetch**：**后台提前做 DNS 查找**（域名转 IP 需要时间），从 DNS 环节减少延迟。**Safari 不支持 prefetch，火狐谷歌支持（连 IE11 都支持）。**

### 四、pre-render 与 pre-connect

**pre-render（预渲染）**：与 prefetch 很像——**也收集非当前页（用户可能用的后面页面）的资源，但更进一步：直接在后台把整个页面渲染出来**（prefetch 只收集资源）。**支持度最差：基本只有谷歌支持**。

**pre-connect（预连接）**：**重点在 connect（连接）**——HTTP 请求真正发送前要建立连接：**DNS 查找（可用 dns-prefetch 提前）之外还有 TCP 三次握手、TLS 协商**，都相当耗时。**pre-connect 让浏览器预先建立连接——要用资源时直接发请求**。**跨域请求默认不带 cookie——希望带上就添加 crossorigin 属性**。**支持度：谷歌、Safari、Opera 支持，火狐反而不支持了。**

**收尾**：回顾这六组——**defer/async、preload、prefetch、pre-render、pre-connect**——面试被问到，至少能答出有哪些资源提示词、各自的作用。

## 本篇要点

- **DOM 两个作用**（树+接口）；**JS 操作 DOM 是调用浏览器接口不是 JS 功能**
- **JS 阻塞 DOM 构建**；**CSS 可能阻塞 JS 执行 + 阻塞渲染（渲染树需 DOM+CSSOM）**；**FOUC → 顶部样式底部脚本**
- **defer/async**：**async 下载完立即执行；defer 等 DOM 构建完执行**
- **preload=提前加载当前页（不生效等使用）；prefetch=空闲时加载非当前页（缓存 5 分钟）+ dns-prefetch**
- **pre-render 后台渲染整页（支持差）；pre-connect 预建连接（TCP/TLS）+ crossorigin 带 cookie**

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

好，在前文的话，介绍了整个浏览器它的一个渲染流程其中的话，有说到，如果这个浏览器，如果它解析的过程中遇到这个 JS 代码，那么这个 JS 代码的话，它是会干嘛？ 它是会阻塞这个页面的渲染的？ ，所以说本篇的话，就来看一些什么？ 下面分析一些这个资源提示。
关键词，通过这些资源提示关键词的话，它就可以干嘛？ 它就可以解决这个资源阻塞的一个问题。 OK，好，那本篇的话主要包含这么一些内容。
首先的话就是把这个渲染阻塞，就整个渲染流程，把它再回顾一下，再把它回顾一下，因为这个的话是一个非常重要的一个知识，明白不？
这个的话一定要搞懂。
然后其次的话就是什么？
## 其次就是一些资源提示关键词
其实挺多的？ 有 defer、async、preload、prefetch、present、preconnect，好几个这个资源提示关键词。 每一个的话，把它看一下，那一个来。 那首先的话是关于这个渲染主色的这个回顾在前面的话，在讲这个浏览器渲染流程的时候，说过，好，首先的话，拿到的是什么？
拿到的是这个字节数据？ 拿到字节数据之后，然后接下来转为字符串儿，然后接下来话再通过这个 token tokenization 把它进行一个这个 token 化？ 把它拆成这个就标记化，标记化成一个字符串的这个标记，然后最后形成什么？
## 最后形成这个 DOM 树？
这是关于这个 HTML 它的一个解析的这个流程啊构建出来的这个 DOM 对象实际上有两个作用。 哪两个作用？ ，首先的话就是形成常说的这个多姆数，这是第一个。 第二个就是什么？
第二个就是作为外界的接口，供外界使用。 比如说什么？ 比如说提供给谁？ 提供给JS。
你要注意，JS，知道JS的话，它是不是可以修改多姆？ 它修改多姆的话，这个修改多姆它并不是说是JS的功能，和JS没有任何的关系。 JS只是什么？ 只是调用的接口。
它只是调用了接口，谁给它提供的接口？ 浏览器这边给它提供的接口。 浏览器在构建好这个DOM对象之后，然后接下来它对外界提供了接口。 所以说JS的话，只是拿到这些接口，然后调用了这些接口而已。
说千万不要弄混了，明白不？ 千万不要弄混了！ JS能够修改DOM，可以操作DOM，这不是JS的功能！ JS只是调用了这个。
调用了这个接口而已啊然后接下来的话，CSS样式也会被映射为CSSOM。 这个是不是在前文可以说了的？ 就是那个样式规则数，它和这个DOM很相似，但是针对的是CSS而不是HTML。 大致的话也是这样子的，一个CSS文件通过这个解析，然后最后形成一个什么？
形成一个CSSOM，就是CSS样式的这个样式数。 ，好，然后接下来的话，下面当浏览器正在构建 DOM 的时候，如果它遇到什么？ 如果它遇到这个 script 标记，它必须立即停止。 ，如果这个脚本如果是外部的，它还必须干嘛？
必须先下载这个脚本。 这个在前文，在前文讲这个渲染流程的时候，是不是也提到过？ 它大致的话就是这个样子的。 比如这边是 HTML，这边是 JS，好，它现在开始构建、构建、构建！
这是个瀑布图，要学会看这个瀑布图这边呢开始构建、构建、构建、构建 DOM遇到什么？ 遇到 JS 标签了，并且 JS 标签是什么？ 是一个外部 JS。 那它干嘛？
它这边的话就需要，你看这边废弃 JS 就干嘛？ 是不是去下载这个 JS？ 去请求这个 JS 文件下载？ 它下载的途中这边是 blocked。
它是被阻塞了的，就是 HTML 的解析是被阻塞了的。
然后接下来的话，拿到这个 JS，拿到之后，然后 execute JS 干嘛？
执行 JS 代码，看到没有？ 整个这个过程，整个这个过程就是从你下载 JS 到执行这个 JS，的这个 HTML 构建 DOM 的这个过程都是被干嘛了的？ 都是被阻塞了的，看到没有？ Blocked 都是被阻塞了的。
直到什么？ 直到你的 JS 代码执行完毕，然后接下来接着开始构建你的 DOM，看到没有？ 所以为什么说这个 JS 它会这个阻塞这个页面的渲染啊那为什么这个解析必须要停止？ ，原因很简单，因为的 JavaScript 脚本可以改变 HTML 以及根据 HTML 生成的这个 DOM 树的这个结构？
比如说这个 JavaScript，说了。 就是你的这个浏览器给它提供了很多这个接口，那 JS 的话就可以调用这些接口？ 调用这些接口，我就可以针对你的这个 DOM 节点进行一个操作。 那进行一个操作，那无外乎就是什么？
增删改查？ 那我可以增加一个节点，可以删除一个节点，可以修改一个节点？ 所以，这边的话，脚本可以通过，比如说，这边举了个例子，比如说可以使用 document 点 create element。 来增加节点？
那你这个增加节点的话，那你的这个 DOM 结构是不是也就改了？ 所以你这边的话，你如果这边继续，如果这一块儿这一块儿你继续那个 building DOM，你没有任何意义。 你这边在 building，然后接下来这边执行了这个 JS 之后，发现这个 DOM 结构发生改变了，那你这边 building 的是不是没有任何意义？ 所以说这边的话会暂停，会暂停，等你的 JS 执行完毕之后，然后再继续开始。
building DOM，看到没有这也是为什么建议将 script 标签写在 body 元素结束标签前面的原因。 ，刚开始学习这个 HTML 的时候，刚开始学习这个 DOM 编程的时候，就开始给你讲这个 script 写在哪里，是不是写在这个 body 标签结束之前？
然后接下来你的这个 HTML 代码写在这个位置
然后最后写什么？
## 最后写你的这个 script
为什么？ 原因就是这个，原因就是这个，因为你的这个 JS 会阻塞页面的这个构建，明白吧？ OK然后接下来的话，回头来看一下 CSS。 那 CSS 它会不会阻塞这个渲染？
看上去这个 JS 它会阻止这个解析，因为它可以修改文档，这个好理解？ 那 CSS。 CSS又不能修改文档，那它应该就不会组织解析喽？ 看样子是这个样子的。
但是你这边你注意，但是如果脚本中需要获取一些尚未解析的样式信息怎么办？ 知道在那个JS里面，JS里面是不是可以获取某一个DOM节点的这个样式？ 获取这个样式之后，然后接下来的话我可以干嘛？ 可以修改这个样式，或者我这边的话。
我这边直接使用这个 JavaScript 去访问那个 CSS 那个样式规则数，看到没有？ 也就是说，这边你看这边 HTML 通过这个解析？ 是不是构建出来的是 DOM？ CSS 通过这个 CSS 解析构建出来的是不是 CSS 样式规则数？
那这个 JS 的话是两个都可以去访问的？ 无论是你的 DOM 数。 还是你的 CSSOM 数，我都可以去访问。 因此，CSS 可能会根据文档中外部样式表和脚本的顺序逐级解析。
看到没有？ 什么意思？ 也就是说，比如说你一段那个 JavaScript 里面，你在那个 JS 代码里面，你涉及到了什么？ 涉及到了访问和使用这个样式？
访问和使用这个 CSSOM。 那它就必须干嘛？ 必须等待这个 CSS 文件啊下载解析，并且生成了一个 CSSOM，也就是说这个数已经生成了，生成了，让我这个 JS 是不是才能去访问？ 那你如果这个 CSS 这就这个数，这个数还没有生成，那它就会阻塞什么？
它就会阻塞 JavaScript 的执行，明白吧？ 它就会阻塞 JavaScript 的执行。 ，所以说它不是说完全没有影响，它还是有那么一点儿影响的。 看到没有？
比如你看这张图，这张图就非常明显。 我这边的话，比如说，这边是在构建HTML？ 构建HTML，然后接下这边的话在废弃CSS，然后接下来这边是build CSSOM，也就是说构建这个CSS样式规则数，是不是到这一步？ 是不是到这儿？
是不是才构建好？ 构建好之后，然后接下来的话，我这边的话，我这个首先。 获取到这个 JS，获取到 JS，我这个 JS 里面我涉及到干嘛？ 我涉及到去访问这个 CSSOM，就访问这个样式规则树。
但是你样式规则树到这个点儿的时候，到这根线的时候，它有没有构建好？ 它是不是还没有构建好？ 还没有构建好。 那我干嘛？
它相当于就把那个 JS 的执行给阻塞了。 那我 JS 的话就只能干嘛？ ，这边在那等着，等着你这棵树，这个这棵树构建好了之后再执行。 看到没有？
再执行，然后执行完了之后，然后接下来接着干嘛？ 接着构建你的 DOM，看到没有？ ，所以说 CSS ，虽然它这边虽然的话，它这个不会阻塞 DOM 的构建，但是它会阻塞什么？ 阻塞这个 JavaScript 的执行，明白没有？
好，然后另外，虽然这个 CSS 不会阻塞 DOM 的构建，它也会阻塞渲染。 为什么？ 因为前面说过，就是这个要生成渲染树，渲染树的条件是什么？ 渲染树的条件是 DOM 树和这个 CSSOM 树，是不是都要准备好？
两棵树都准备好之后，也就是说你这边这棵树和这棵树都准这个准备好之后，是不是才会去生成你的这个渲染树？ 才会生成这个渲染树。 如果你两棵树的话，有一棵树。 ，没有准备好。
那最终的话，它这边的话就是这个渲染树，它是没办法生成的。
然后浏览器在拥有这个 DOM 和 CSSOM 之前是不会显示任何内容的，看到没有？
所以这个 CSS 的话，它也是有一定的影响的啊然后这边的话是有一个这个早期的这个的这个页面显示的这个例子。 这种情况的话，应该是见过的。 早期网络不好的时候，那个时候的话。 就是浏览器给你展示一个什么？
展示一个没有CSS的一个页面，看到没有？ 这个就是没有CSS的页面。
然后过了一会儿之后，然后突然这个页面就变好了啊
这种用户体验其实是非常差的。 它有个名称，这个名称叫做这个Flash of Unstyled Content，叫做无样式内容显现，看到没有？ 为什么？ 原因很简单，就是因为你这个刚开始的话，是不是没有样式？
没有样式是这个样子了。
然后过一会儿就有样式了，有样式，然后接下来
它这个就是正常的这个内容就显示出来了，这个叫做无样式内容显现。 那这种体验的话是相当不好的？ 相当不好的，给用户一种非常不好的用户体验。 所以说为了解决这些问题的话，两个问题哪两个问题？
第一个就是 JS 它要去访问这个 CSS？ 你如果 CSS 还没准备好的话，那我这边 JS 执行它会被阻塞。 第二个就是什么？ 你如果 CSS 不早点准备好的话，是不是会出现这个？
无样式内容显现？ 所以为了解决这个问题的话，需要干嘛？ 需要尽快的交付 CSS，所以说这就解释了为什么在写这个页面的时候，顶部样式，底部脚本。 你回想一下，是不是这个样子的？
的这个样式，特别是比如说这个，无论是外层还是内，就是无论是这个外部的 CSS。 ，还是这个内部的CSS，都是干把它干嘛？ 是放在最上面？ 放在最上面然后这个JS无论是外部的还是内部的，都把它放在什么？
是放在脚本的，就是把它放在这个页面的最下面？ 这个被称之为最佳实践。 这就解释了为什么，因为你CSS要尽快的交付，JS的话要等你的整个DOM构建完了之后再执行JS？ OK然后随着现代浏览器的普及，浏览器的话，它现在为提供了更多强大的这个武器。
这个武器是什么？ 这个武器就是这边整张文章的标题叫做资源提示关键词，提供了这个东西它提供了这个东西之后，然后你如果利用这些东西的话，它就可以干嘛？ 大幅提高页面的加载速度！ 这边让给你打个括号。
这里的话，强大的武器指的就是这边要讲的资源提示关键词。 合理的利用这些资源提示关键词，就可以大量就大幅提高的页面加载速度那这个这些这个资源提示关键词有哪些？ ，有这么一些，有这么一些。 下面分析，首先的话，diff 和 async，现代浏览器引入了 diff 和 async。
它们两个，都是表示什么？ 表示你的这个 JS 的加载不要影响我这个 DOM 的构建，不要影响我 DOM 的构建。 但是两者之间的话有一些区别，有什么区别？ 这个 async 它表示这个加载和渲染后续文档过程将和 JS 加载和执行并行进行。
然后接下来这个 defer，defer 的话是也是加载并行执行
但是在 script js 执行之前解析完成直接看这个图，这个文字表述看上去比较费劲。 这边先看这里，先看这里。 这里的话，你看是不是就是正常情况下这边 script，然后接下来这边 s r c 是不是写个这个 js 啊然后接下来你看这边加了个什么？ 是不是加了一个 async 关键字？
人家这边是加了一个什么？ 加了一个 define 关键字直接看图，直接看图，看了图你就明白了。 ，好，正常情况下，比如说没有加 async，没有加 defer，它是什么样子你看这边绿色，绿色代表 HTML 的解析，解析完了之后，然后接下来这个紫色，紫色代表下载 JS，那下载 JS 下载完了之后，然后接下来这边这个粉色代表什么？ 代表执行 JS。
那我从下载 JS 到执行 JS 整个期间，你这个 DOM 的这个构建是不是就被阻塞掉了？ 我要等你干嘛？ 要等你，就是 JS 执行完之后，我是不是再继续进行解析？ 继续进行解析然后接下来这个 async，async 就代表什么？
就是代表我这边的话，我在下载这个 JS 的时候，你 DOM 继续构建没关系，继续构建就可以了？ 没有关系，继续构建，我这边在下载。
然后接下来执行的时候，执行的时候，然后接下来这边的话，把它干嘛？
把它这个主色调。 看到没有？ 执行的时候把它阻塞掉，好，然后这样执行完了之后干嘛？ 执行完了之后继续进行解析，这就是 async，也就是说下载 JS 代码的时候，不再阻塞这个 DOM 树的构建。
我这边呢就记一下吧，也就是说，也就是说下载 JS 文件的时候不会阻塞。 这个 DOM 树，DOM 树的构建？ ，就这个意思。 通俗来讲，就这个意思，你就不用看前面那句话啊然后接下来的话，这边这个 differ， differ 的话，你看这个图是不是也很好理解你这边的话在构建的时候，这个时候遇到要干嘛？
要下载这个 JS ，没关系，你并行的下载就可以了。 你下载你的？ 你下载你的，没关系，你下载的话，然后接下来下载完了之后，到这个点儿，这个点儿是不是就下载完了？ 下载完了之后，a sync是不是下载完了之后开始执行？
然后这个时候就把那个构建 DOM，这个过程是不是就阻塞掉了？
但是我这边的话，我执不执行？ 我不执行？ 我不执行，我干嘛了？ 我等你继续的构建 DOM，构建完了之后，我在干嘛？
我是不是再来执行？ ，你看这张图，一看就明白了。 我不需要说那么多，不需要说那么多。 你看图，一看就明白。
所以，这边记一下，第一份的话表示什么？ 表示，也就是说，也就是说，和这儿一样的，下载JS文件的时候不会阻塞。 这边的话阻塞这个DOM树的构建，但是执行该JS代码会阻塞，阻塞这个DOM。 树的构建，OK，然后接下来这边，这边呢是下载JS文件的时候不会阻塞DOM树的构建，然后等待，然后等待这个DOM DOM解析完毕后，或者说DOM树构建完毕后，再干嘛？
再执行此JS。 文件？ 再来执行此 TS 文件，这个就是 async 和 defer 的区别。 defer 的话是代表是稍后？
稍后 async 代表什么？ 是不是代表异步？ ，两者之间的区别，这是第一个然后接下来第二个，第二个要介绍的这个资源提示关键词叫做 preload。 preload 好，preload 的话，顾名思义就是什么？
是不是预加载？ 预加载。 它写在哪里？ 就是这里，这里就是比如说 link 标签里面，link 标签里面，然后接下来这里有一个 rel，看到没有？
有个 rel rel 属性，属性值的话，我这边就写一个 preload，那无论你是 CSS 还是这个 JS，我都用什么？ 是不是都用 link 标签？ 你之前的话，你常见的就是 CSS 用 link 标签，JS 用什么？ JS 是不是用 script 标签？
那现在的话，你要用这个 preload。 Preload的话，那就是都是link标签。
然后接下来这边的话，rel这个属性，r e l，这个rel这个属性写上preload
那写上preload，然后接下来这边href，href写上你的这个资源，写上资源之后，然后接下来它还有一个什么？ 还有一个s属性，看到没有？ 我在这个s属性里面，我就可以写，你这个是一个style，是个样式文件； 你这个是一个script，是一个这个js脚本，看到没有？ 可以使用什么？
使用 s 来指定要加载的内容类型。 那使用这个 preload 有什么好处？ ，有什么好处？ 你看这个 preload 翻译成中文叫做预加载，预加载，预加载。
顾名思义就是干嘛？ 是不是提前加载资源？ 我会对这两个资源，就是 style 一点 css 和 main 一点 js，我会干嘛？ 我会提前来进行一个加载。
我不会等到就是你执行到这个标签的时候，我再去请求下载。 我会提前的进行一个加载，异步的。 但是，它不会干嘛？ 就是加载完了之后，它并不会生效，并不会生效，它只是把它加载了，但不会立马生效。
它是后面在随后的页面渲染中，你如果需要使用它们，它们才会这个生效。 看到没有？ 这就是 preload ，preload然后 preload 的指令有一些这个优点，下面分析，允许浏览器设置资源的优先级，从而允许这个 Web 开发人人员优化某些资源的这个交付，然后使这个浏览器能够确定资源的类型。 为什么？
你这边是不是写了这个 s？ 这边 s style s script ，还有其他的，比如 image font document？ 浏览器可以确定资源类型，然后浏览器的话，它可以自动的来判断。 有些资源是不是可以重用的？
然后通过这个 S 属性定义的内容，可呃定义的这个内容来确定请求是否符合内容安全策略啊
还有就是可以根据这个资源类型发送合适的这个 Accept，就是那个请求头，合适的这个请求头。 这是这个 Preload 它的一些这个优点。 这个的话其实蛮好用的。 现在这个支持度也很高，你可以在哪里？
你可以在这个 Can I use? ，这边 Can I use? 你可以在这边查一下，这个 Preload 的话基本上都是支持的。 看一下？
基本上是没问题的，这个支持度很高的。 ，这是这个 Preload，和 Preload 很相似的还有一个什么？ 还有一个是 Prefetch， Prefetch， Prefetch 是什么？ Pre-fetch 的话，它是利用你这个浏览器空闲时间去加载这个页面可能用到的一些资源，你注意它基本它基本上加载的是什么？
加载的是其他页面，不是说是首页。 首页的话，我通过这个 preload，通过这个 preload，我是不是已经把它加载下来了？ ，这个 pre-fetch 的话，它经常加载的就是一些其他页面要用的资源。 下面分析，pre-fetch 是一种利用浏览器空闲时间。
加载页面，然后加载的是什么？ 加载的是将来可能会用到的资源，看到没有？ 通常用于什么？ 加载非首页的其他页面所需资源？
然后接下来的话，你这个在访问其他页面的时候，那是不是它就非常的快？
非常的快！ 你看这边，以便加快后续页面的首屏速度，这是 prefetch 和 preload 两个要区分开。 ，好，然后 prefetch 加载的这个资源可以获取非当前页面的所需要资源，看到没有？ 我反复强调是非当前页面，不是当前页面，是可能就是用户会点击到下面的页面，后面的页面。
我先把它后面有可能点击页面要用到的资源，先把它干嘛？ 先把它加载了。 那加载完了之后，然后接下来的话，这边啊放入缓存至少五分钟。
然后你要注意，当页面跳转的时候
未完成的这个 prefer 这个 fetch 这个请求，它是不会被中断的。 它也就是说，它会继续的请求这个资源。
然后它的用法是和这个 preload 是一样的
你这边就是写上这个 pre fetch 就可以了，这是 pre fetch。
然后 pre fetch 的话还提供了一个什么？
还提供了一个这个 DNS pre fetch，这个是什么意思？ 下面分析DNS pre fetch 的话，它是允许浏览器。 在用户浏览页面的时候，然后在后台干嘛？ 后台进行 DNS 查找，什么意思？
知道，就是的这个发送一个请求？ 发送一个请求获取页面的话，它有个过程，是不是叫做 DNS 查找？ 它要先把你的域名转成什么？ 转成 IP 地址，这个称之为这个 DNS 查找，这个是不是也是需要花费时间的？
那我通过这个 DNS prefetching。 我就可以干嘛了？ 我就可以提前执行这个 DNS 查找，看到没有？ 也就是说，从这个 DNS 查找这个点来减少这个延迟，好，然后这个怎么做？
这个也很简单，这边这个 real 你写上什么？ 写上这个 DNS 杠 prefetch 就可以了，看到没有？ DNS prefetch，然后回头的话，用户比如说用户我在浏览这个首页，比如假设这个是个网页，我在浏览首页，然后回头的话，他这边就会提前，因为我这边都是域名。 这些都是域名，然后提前把这些域名，然后进行一个什么？
进行一个 DNS 查找。 那回头用户就是，比如说点到其他的这个页面的时候，如果要用到这个资源，要用到这个资源，他就不用再进行 DNS 查找了，因为已经找过了？ 已经找过了。 这是关于 prefetch ，它和 preload 最大的区别是，preload 的话是提前加载当前页，prefetch 的话是加载什么？
加载非当前页？ 非当前页下面分析它的这个 Can I use 它里面的这个支持的情况。 prefetch这边你看 Safari 是不支持的，看到没有？ Safari 是不支持的。
然后火狐和谷歌支持度还好？
你看连这个连 IE 都支持，连 IE 十一都支持。 这边的话 Safari 反而不支持？ ，刚才那个？ 刚才那个 Safari 应该是支持吧？
Safari 这边是不是支持了？
然后下一个，下一个的话是这个 Pre-render，这个的话和 Prefetch 很像，它也是什么？
它也是收集非当前页，就是用户可能用到的，就是后面的页面，收集那些资源。 但是它和 Prefetch 不一样，Prefetch 的话，它只是把资源收集了，收集了，然后用户比如说点击下一页。 点击下一页之后，然后这些资源是不是都收集好了？ 是不是直接使用这个 Pre Render 的话，它是直接在后台渲染整个页面，看到没有？
它不仅仅把资源给你收集好了，它还把页面给你渲染出来了，看到没有？ ，这是 Pre Render ，然后加这边用法也一样，它们用法都是一样的，看到没有？ 用法的话都是这边 R EL，然后加这边加上什么？ 加上你的这个资源提示关键词啊那看一下这个的支持度。
Presenter, this one probably supports even less. Presenter, you see, only what? Is it only Google that supports it? Right? Even this Firefly doesn't support it. This is Presenter. Okay, the last one, the last one to introduce is what?
Pre-connect. Then the focus is on what? The focus is on connect. Connect means what? Connect means connection, right? Okay, we know. 就是这边 HTTP 请求在实际发送到服务器之前，是要建立连接的。
那建立连接的话，它会经历一系列的过程，比如说 DNS 查找。 那 DNS 这个 DNS 查找，倒是可以通过什么？ 通过这个 DNS prefetch，是不是进行一个预处理？ 但是除了 DNS 查找以外，其实还有一些其他的这个事情，比如说 TCP 三次握手。
TLS 协商，就这些东西，这些都是一些涉及到网络的一些知识。 这个你学了网络的章节就知道了。 那这些的话也是相当耗时的？ 所以说这个 pre connect 的话，它就是干嘛？
它就使浏览器能够预先建立一个连接，等你要用这些资源的时候，你直接发请求就可以了。 连这个连接都已经建好了，这就是这个 pre connect。 ，你看这边有张图，这边有张图。 Without pre-connect，你看这边，这边的话就是你的这个 DNS, TCP, TLS，看到没有？
然后接下来的话，这边又是 TC, DNS, TCP, TLS，看到没有？
这边的话是不是要花时间？ 但你如果这边的话用了这个 pre-connect，它是不是提前建立连接？ 那接下来你看这边第二个部分，第二页，这个的话应该是第一页，就是你的首页。
然后接下来这个的话是你从首页里面
点击了其他某个页面，它是不是又要建立这个连接？ 建立连接，然后接下来的话是不是这边啊加载？ 但是如果你使用了这个 pre connect，你看第二页的时候，我就直接干嘛？ 是不是直接加载就可以了？
我就省去了什么？ 是不是省去了这个时间？ 省去了这个建立就是建建立连接的这个时间，看到没有这个 pre con 这个 connect。 它的使用的话也很简单，就是 R EL 这边的 preconnect。
我估计这个的话也是只有谷歌支持，目前只有谷歌支持然后上面的代码浏览器会进行以下的步骤：首先解释 href 的属性值，href 属性是不是对应的是一个这个网址？ 判断它是否是合法的 URL。 如果合法，继续判断这个 URL 协议是 HTTP 还是 HTTPS如果不合法就啊结束处理然后如如果当前页面的这个 host 不同于这个 href 属性中的 host，这个 host 是不是就是一个跨域的请求？
然后接下来它就不会带上 cookie
如果你希望带上 cookie 的话，你可以添加什么？ 添加这个 cross origin，把这个属性值添加上。 添加上之后，然后接下来它就可以把 cookie 这些带上。 ，好，总之的话，这个 pre con。
Next 的话，它就是提前建立一个连接，明白吧？ 提前建立一个连接！ 来，还是来看一下它的支持情况。 我这边的话，估摸着应该就只有谷歌支持。
走，Safari还支持？
然后加上这个 Opera 还支持，反而这个 Firefox 是不不支持？
以前是支持的，现在的话它不支持了。 ，不知道什么原因。 OK，好，这里的话就是介绍这些资源提示关键词。 你回顾一下，这边介绍了好几组。
你回顾一下，defer、async？
然后接下来这边 preload、pre-fetch，然后 pre-render 以及这个 pre-connect，介绍了这么多组，就是希望就是脑子里面有一个印象？
那回头的话，面试的时候如果被问到这一块儿，那你至少的话可以答得出来？ 稍微可以和面试官聊一下，有哪些资源提示词？ 每一个资源提示词它是什么样的作用，是不是能说得出来？ ，这就是的这个本篇的目的，本篇的目的本篇的话就先到这里，再见。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-browser-master/frontend-interview-browser-master/07. File API/File API课堂代码/index.html`**

```markup
<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Document</title>
    <style>
        .uploadImg{
            width: 150px;
            height: 150px;
            border: 1px dashed skyblue;
            border-radius: 30px;
            position: relative;
            cursor: pointer;
        }
        .cross{
            width: 30px;
            height: 30px;
            position: absolute;
            left: calc(50% - 15px);
            top: calc(50% - 15px);
        }
        .cross::before{
            content: "";
            width: 30px;
            height: 2px;
            background-color: skyblue;
            position: absolute;
            top: calc(50% - 1px);
        }
        .cross::after{
            content: "";
            width: 30px;
            height: 2px;
            background-color: skyblue;
            position: absolute;
            left: calc(50% - 15px);
            top: calc(50% - 1px);
            transform: rotate(90deg);
        }
        input[type="file"]{
            display: none;
        }
    </style>
</head>

<body>
    <label>
        <input type="file" name="" id="file">
        <div class="uploadImg">
            <div class="cross"></div>
        </div>
    </label>
    <script>
        var file = document.querySelector("#file");
        var div = document.querySelector(".uploadImg");
        var cross = document.querySelector(".cross");
        file.onchange = function(event){
            var fileHandle = event.target.files[0];
            var reader = new FileReader();
            reader.readAsDataURL(fileHandle);
            reader.onload = function(event){
                div.style.background = `url(${event.target.result}) center/cover no-repeat`;
                cross.style.opacity = 0;
            }
        }
    </script>
</body>

</html>
```

**`frontend-interview-browser-master/frontend-interview-browser-master/17. Websocket实现跨标签页通信/课堂代码/index2.html`**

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
    <script>
        // 建立 websocket 连接
        var ws = new WebSocket("ws://localhost:3000");
        var count = 1; // 用于计数
        ws.onopen = function () {
            ws.onmessage = function (event) {
                var oP = document.createElement("p");
                oP.innerHTML = `第${count}次接收到消息：${event.data}`;
                document.body.appendChild(oP);
                count++;
            }
        }
        // 关闭窗口或者窗口刷新的时候
        // 要关闭当前的 websocket 连接
        window.onbeforeunload = function () {
            ws.close();
        }
    </script>
</body>

</html>
```

**`frontend-interview-browser-master/frontend-interview-browser-master/16. postMessage实现跨标签页通信/课堂代码/index.html`**

```markup
<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>页面一</title>
</head>

<body>
    <button id="popBtn">弹出新窗口</button>
    <input type="text" id="content">
    <button id="btn">发送数据</button>
    <script>
        const popBtn = document.querySelector("#popBtn");
        const content = document.querySelector("#content");
        const btn = document.querySelector("#btn");

        let opener = null; // 用于保存 window.open 打开的窗口的引用
        popBtn.onclick = function(){
            opener = window.open("index2.html", "123123", "height=400,width=400,top=20,resizeable=yes");
        }
        btn.onclick = function(){
            let data = {
                value : content.value
            }
            // data 代表的是要发送的数据，第二个参数是 origin，使用 * 代表所有域
            opener.postMessage(data, "*")
        }
    </script>
</body>

</html>
```

**`frontend-interview-browser-master/frontend-interview-browser-master/15. cookie实现跨标签页通信/课堂代码/index2.html`**

```markup
<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>页面二</title>
</head>

<body>
    <script>
        let cookie = document.cookie;
        console.log(`当前的 cookie 值为：${cookie}`);
        setInterval(function(){
            if(document.cookie !== cookie){
                console.log(`cookie 有更新，最新的值为 ${document.cookie}`);
                cookie = document.cookie;
            }
        },1000);
    </script>
</body>

</html>
```

**`资料-保存自资料资料.pdf/领跑课堂/2021.03.16__js第一课《只用js在浏览器中完成三角形》/day-5/demo1.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Document</title>
  <style>
    body {
      width: 500px;
      /* border: 2px solid #fac; */
    }
    body > div {
      float: left;
    }
  </style>
</head>
<body>
  <script>
    // 利用js实现在页面中插入5个 100*100 红色的div

      
    for(var i=0;i<5; i++) {
      var div = document.createElement('div');
    // 2. 添加样式
      div.style.color="#fff";
      div.style.width = '100px';
      div.style.height = '100px';
      div.style.backgroundColor = 'red';
      div.style.marginBottom = '10px';
    // 新的：给元素添加内容
      div.innerHTML = '123';
    // 3.添加到body中
      document.body.appendChild(div);
    }
    // 1. 创建元素
    // var div = document.createElement('div');
    // // 2. 添加样式
    //   div.style.color="#fff";
    //   div.style.width = '100px';
    //   div.style.height = '100px';
    //   div.style.backgroundColor = 'red';
    //   div.style.marginBottom = '10px';
    // // 新的：给元素添加内容
    //   div.innerHTML = '123';
    // // 3.添加到body中
    //   document.body.appendChild(div);

      function create(val) {
        var div = document.createElement('div');
      // 2. 添加样式
        div.style.width = '100px';
        div.style.height = '100px';
        div.style.backgroundColor = 'red';
        div.style.marginBottom = '10px';
        div.innerHTML = val;
      // 3.添加到body中
        document.body.appendChild(div);
      }
      
  </script>
</body>
</html>
```

**`资料-保存自资料资料.pdf/领跑课堂/2021.03.16__js第一课《只用js在浏览器中完成三角形》/day-5/demo.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Document</title>
  <style>
    p {
      width: 0px;
      height: 0px;
      /* border: 100px solid #fac; */
      /* border是复合属性 */
      /* border-top, border-left, border-bottom border-right */
      border-top: 100px solid transparent;
      border-left: 100px solid transparent;
      border-bottom: 100px solid #acf;
      border-right: 100px solid transparent;
    }
    .item {

    }

    #app {

    }
    /* 选择页面中 div 元素， 给他添加下面的这些属性 */

    /* 基础前端，如何利用一个元素画一个三角形 */
  </style>
</head>
<body>
  <!-- 画三角形 -->
  <!-- <div></div> -->

  <script>
    // 利用js选择页面中的元素，给他们添加样式。
    // DOM document OBject Model 文本对象模型
    // html中的元素到js中，变成 DOM对象

    // 利用js操作html元素，

    // tagName 标签名字，根据标签名获取元素，返回结果有一个，有多个 采取类数组（类似数组的数据结构）的方式进行存储。
    // var divs = document.getElementsByTagName('div');
    // var div = divs[0];
    //1. 把页面中的第一个div元素取出来了
     
    // 1. 创建一个div元素
    // 根据标签名创建元素
    var div = document.createElement('div');
    // 2.给div设置样式。

    // div.style.width = '100px';
    // div.style.height = '100px';
    // div.style.backgroundColor="#fac";
      div.style.width = '0px';
      div.style.height = '0px';
      div.style.borderTop = '100px solid transparent'; //border-top  borderTop
      div.style.borderLeft = '100px solid transparent';
      div.style.borderBottom = '100px solid #acf';
      div.style.borderRight = '100px solid transparent';
    // background-color 变成 backgroundColor 小驼峰

    // 3.把这个div元素放到页面中, 把div放到页面当中
    document.body.appendChild(div);
    // console.log(document.getElementsByTagName('body')[0]);
    // 


    // 队伍，12345

    // var arr = [1,2,3]
    // var a = arr[0]
    // document.getElementById();
    // document.getElementsByClassName();
    // console.log(divs);

    

    // var obj = {
    //   imgURL: 'xxx.jpg',
    //   price: '123',
    //   title: '睡衣',
    //   desc: '冬冷夏热的睡衣',
    //   addr: '有医保的线上'
    // }
    // obj.imgURL;
    // obj.price;
    // obj.desc;
    // obj.addr;

  </script>
</body>
</html>
```

**`资料-保存自资料资料.pdf/领跑课堂/2021.03.16__js第一课《只用js在浏览器中完成三角形》/day-5/index.html`**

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
  <!-- js 第一堂 -->
  <script>
      // 原始值，与引用值。

      // 引用值的特点： 大小可变，引用的地址。
      // 原始值： 大小不变

      // 引用值：对象（{}, [],)
      // 原始值：1, '123', null, undefined, true,
      // 栈内存操作。
      var a = '123';  // 0x00001  '123'
      a = 1;  // 0x00002 1

      var b = {};  // 0x00003 {}
      //     b.name = '小丁'// 0x0004 name: '小丁'

      // js: 万物皆对象
      // null, undefined。

      // undefined 对应是原始值的空
      // null      对应的是引用值的空
     
      // console.log(typeof null); // object
      
      // 3600 除以 3600 得到的商 是小时 
      // 秒，不够一小时的秒， 秒 / 3600 = 整数（小时） 。。。。余数（不够一小时的秒）
      // 取余运算。timer 对 3600 取余
      var timer = 3932;   // 这个代表秒数
      var hour = parseInt(timer/3600);    // 根据上面的timer  求出 小时
      // 4/5=0....4  4%5
      // 不够一小时的秒，看看够多少分钟
      // 332
      var minute = parseInt((timer % 3600) / 60);   // 根据上面的timer  求出 分钟
      // 不够一小时，并且不够一分钟，
      var second = timer%60; // 根据上面的timer 求出 秒
      console.log(hour + "小时" + minute + "分" + second + "秒"); // 这里输出（1小时5分32秒

  </script>
</body>
</html>
```

**`资料-保存自资料资料.pdf/领跑课堂/2021.03.16__js第一课《只用js在浏览器中完成三角形》/day-5/demo2.html`**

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
  <script>
    for(var i=0; i<10; i++) {
      console.log(i*100+10000);
    }
  </script>
</body>
</html>
```

## 相关资料

- 浏览器的渲染流程.md
- 资源提示关键词.md
- 浏览器的组成部分.md
- 浏览器离线存储概述.md
- 浏览器缓存.md
- 笔记.md
- 资源提示关键词.md
- [settings.json](../../materials/frontend-interview-browser-master_frontend-interview-browser-master_08.%20%E6%B5%8F%E8%A7%88%E5%99%A8%E7%9A%84%E7%BC%93%E5%AD%98_%E6%B5%8F%E8%A7%88%E5%99%A8%E7%BC%93%E5%AD%98Demo_.vscode_settings~d73a1d61.json)
- [settings.json](../../materials/frontend-interview-browser-master_frontend-interview-browser-master_08.%20%E6%B5%8F%E8%A7%88%E5%99%A8%E7%9A%84%E7%BC%93%E5%AD%98_%E6%B5%8F%E8%A7%88%E5%99%A8%E7%BC%93%E5%AD%98Demo_.vscode_settings~d73a1d61.json)
- 2022.07.14__浏览器和网络知识笔面试学习指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[浏览器渲染流程-水印](/2026/12/05/duiyi/1724-interview-m05-001/) ｜ 下一篇：[浏览器的组成部分](/2026/12/05/duiyi/1726-interview-m05-003/) ➡️ ｜ 返回模块 ｜ 所属合集
