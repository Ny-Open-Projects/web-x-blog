---
disableNunjucks: true
title: "HTTP缓存协议"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "06 网络"]
---

# HTTP缓存协议
> **合集**：笔面试专题 ｜ **模块**：06 网络 ｜ **阅读**：约 33 分钟 ｜ **篇目**：1756 / 2037


# HTTP 缓存协议

本篇的缓存与浏览器章节的缓存不同：那是**浏览器自发**的（与服务器无关）；这里是**浏览器与服务器协商**出来的。面试问"浏览器有哪些缓存"要两者都答；问"协商缓存"就是本篇内容。注意：它不是 HTTP 协议规定的，是实践中双方形成的共识。

## 为什么要缓存 & 全景流程

目的：**减轻服务器压力**——能用的东西别老来烦我。流程：

1. **首次请求**（无缓存）：正常请求 → 服务器觉得这资源很少变（JS/CSS/图片/字体等静态文件）→ 响应头带缓存指令 → 浏览器把**响应体**缓存到本地；
2. **有效期内**：请求方法和路径匹配上缓存 → **直接用缓存**（Network 里显示 **disk cache**，1~4ms，断网都能用）；
3. **过期后**：不直接删缓存（3MB 的图删了再传太亏），而是发**协商请求**问服务器"还能用吗"。

## 服务器给的四个响应头

以百度图片实测为例：

- **Cache-Control: max-age=3600**：缓存有效期（秒）。实际开发会给非常大——静态资源一年十年甚至更久（我的图床图片就是一年，不然按流量收费吃不消）；
- **ETag**：资源编号（对开发意义不大）；
- **Date**：服务器时间（GMT）——客户端时间能改，以服务器时间为准；
- **Last-Modified**：文件上一次修改时间。

浏览器收到后做三件事：缓存响应体；**标记请求方法+请求路径**（缓存与"哪个方法请求哪个路径"绑定，以后同方法同路径才命中——过去用加随机参数 123 的方式绕缓存就是这个原理）；标记缓存时长与服务器时间。这些构成一张"缓存表"。

## 协商缓存

缓存过期后，浏览器发**带缓存指令的请求**，带上两个字段：

- **If-Modified-Since**：上次的 Last-Modified——"这个时间之后文件改过吗？"
- **If-None-Match**：上次的 ETag 编号。

两个都传是为兼容（有的服务器只认其一），全程浏览器自动完成。服务器两种回应：

- **变了**：正常响应（200）新内容 + 新缓存指令，浏览器更新缓存；
- **没变**：**304 Not Modified**——**没有响应体**！只带新的缓存指令，浏览器更新标记继续用旧缓存（所以 304 特别快）。

面试能把"首次请求 → 直接用缓存 → 过期后协商 → 304 继续用/200 更新"这张图讲清楚就够了。

## Cache-Control 的其他值（扩展）

- **public / private**：标记资源是公共的还是登录后才可见的私有内容——**浏览器根本不看**，说给其他客户端/中间层听的（服务器话痨属性）；
- **no-cache**：名字有误导性！**不是不缓存**——可以缓存，但**每次使用前都要协商**（每次都来问变没变）。典型场景：新闻详情页静态化后缓存整页，万一有错别字要改，每次协商就能第一时间感知（收到 200 就更新，收到 304 继续用）；JS/CSS/图片这类永不变的不用它；
- **no-store**：彻底不缓存，每次全量重传，变动极频繁的资源用；
- **max-age=0** 等价于 no-cache。

其他：**Expires** 是 HTTP/1.0 时代的过期时间点字段（现被 max-age 取代，很多服务器为兼容仍会带上）；**Pragma: no-cache** 也是 1.0 遗留，等价于 no-cache，出现在请求中表示别考虑缓存给我新结果；**Vary**：缓存匹配还要看指定请求头——同一 URL 不同 Cookie 的用户看到不同内容时，`Vary: Cookie` 让浏览器按"路径+Cookie"匹配缓存。

## 与工程化的关系

为什么静态资源敢缓存十年？因为**Webpack 文件指纹**：内容变 → hash 变 → **路径变** → 旧缓存自然命中不了。过去没构建工具就手动改版本号（v1.0.1 → v1.0.2）。**前提：页面本身一般不缓存**——页面缓存了，里面的链接更新都轮不上；页面永远最新，页面引用的资源路径变了就走新请求。缓存的全是 JS/CSS/图片这些外部资源。

总结：服务器视角就两种请求（普通请求给 200+缓存头；协商请求给 304 继续用或 200 给新的）；浏览器视角每次请求先判断缓存（命中直接用 / 过期发协商请求 / 没缓存正常请求）。


## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

好了，本篇，来说一说在网络通信中的缓存。 那么本篇说的缓存，跟在浏览器章节里边的缓存呢还不太一样。 浏览器章节里边的缓存是浏览器自发的？ 不是服跟服务器没有什么关系，是浏览器自发的，自愿的把一些东西啊缓存起来。
而这里说的缓存，是跟服务器有关系，跟浏览器跟服务器两方。 他们自己协商，然后呢得到这么一个缓存。 所以说，如果说在做面试题的时候，面试题问你关于协商缓存的东西，就是本篇的内容。 如果说面试题问你，浏览器有哪些缓存？
那么你要把浏览器的缓存说出来，同时也要把本篇的内容说出来。 所以说这里说清楚。 ，那么这一个节节课，说的缓存呢是跟HTTP协议相关的。 但是，它不是 ATP 协议规定的内容，就是在实践开发中，双方形成了这么一种共识。
那么这是到底是怎么一个回事儿？
## 首先为什么要缓存？
那又缓存的主要目的，就是减轻压力？ ，我服务器呢可以给你少传一些东西，不要经常来烦我？ 你有的话你就用你缓存里边东西，是这么一个出发点。 基本原理呢其实特别简单，画一个图，大概就。
基本就明白了，比方说这是一个那个浏览器，这是呢是一个服务器，他们呢都有各自的一条时间线。 其实整个缓存过程呢还是比较简单的。
## 首先，服务器如果说它没有缓存的话，浏览器它没有缓存的话，它会问服务器，你给我一个东西吧
那服务器给了它一个东西，这个给它东西的时候，服务器觉得这个东西以后你没有必要来返我，你自己缓存吧。 于是会给他加一个特殊的消息，告诉浏览器你就把这个缓存下来吧。 于是，浏览器它就会把这个东西缓存下来。 那之后，浏览器它就不会去问服务器了。
如果说遇到同样的东西，它就会直接使用缓存里边的结果，直接用就行了。 但这个缓存，它不是一直有效的，它有一天会失效。 比方到了过期时间过后，浏览器觉得这个东西还能用吗？ 过了一年了，这个东西还能用吗？
一年前的东西了。 于是，这个时候浏览器会问一下服务器，问他啥？ 问他这个东西还能不能用？ ，服务器说这个东西你继继续用吧。
继续用，那你浏览器？ 就以后还是请求这个缓存里边的内容，直接用就完事儿了。 那又过了一段时间，他觉得还能不能用？ 又去请求服务器。
大概呢就是这么一个过程。 如果说你在面试题的时候回答的话，你可以先把这个过程呢大致干描述一下，然后呢再去说一些细节那来看这张图。 ，其实呢这一块呢就已经是刚才画的这张图了。 第一次请求的时候，服务器呢给他处理请求，然后给他一个响应。
然后客户端它就会把这个响应结果，按照服务器的要求，服务器是有要求的，加入缓存，然后后续请求的话直接从缓存里边读，就不需要再从服务器读了啊
那么一块块说，首先就是服务器到底要给它响应什么东西，浏览器才会去做这件事儿。 比方说这里，客户端发送了一个GET请求到服务器，服务器呢可能是这么想的，你请求这个资源，我将来很少去改动它。 什么资源我很少改动？ 你想一想，是不是就是那些静态文件？
JS，CSS，还包括一些什么图片、字体文件啊等等，像这些玩意儿，其实服务器很少改动，基本上是可以认为它永远不变的。 那么这种资源，服务器会告诉客户端，你这个东西你自己缓存下来吧，你以后不要来烦我了。 那他怎么告诉客户端的？ 其实又是利用的头部信息，头部信息里边可以玩出很多花样。
那么它会通过头部信息，在响应头里边加上这么一段内容，好像看上去有四个字段？ 那么来依次来描述一下这四个字段。 第一个字段呢叫 Cache Control，就是缓存控制，是浏览器告诉服务器的，浏览，服务器告诉浏览器的，说你这个就是就在这一步，就在这一步告诉服务器的，告告诉浏览器的啊这一步。 那么服务器说，你这个，我现在呢打算让你把它缓存起来，然后你缓不缓存，那就看你自己了。
所以说这个需要双方。 共同努力的，服务器说你这个东西可以缓存多久？ 后边跟跟上一个秒秒数，秒三千六百。 比方说你告诉你服务器，告诉浏览器，你这个呢就缓存一个小时吧，三千六百秒。
但实际开发中的这个值可能会非常的大，有可能会一年、十年？ 一百年都有可能，因为有些东西它确实永远不变，它就没有必要，就是写设置的很短，可以让它缓存久一点。 其实这种东西，在网站开发过程中随处可见。 随便打开一个网页，比方说就百度吧，打开一个网页，然后监控它的 network 。
然后这边，把这个禁用缓存勾上啊
这个调试的时候是可以禁用缓存的。 ，然后刷新，看一下这里边有很多的 js 文件、 png 啊图片文件。 打开一个 png 图片吧，你看，这边百度告诉我，你请求这个图片，你就把它缓存一下吧。 开启 control。
这个是多少时间？ 你自己可以算一算，反正时间还是比较长的。 ，我一般去，如果说我去搞服务器的话，像这些静态资源文件，我能跟他弄个一年、十年，瞧得起他了。 我狠一点，用一个百一百年？
他电脑坏了，他不一定，他都不一定那个缓存失效。 ，那么这就是告诉他这么一个信息，然后后边，就是这个东西呢是一个编号。 ，是个编号，它会对那些缓存你请求的资源呢做一个编号。 每个资源是比较唯一的，那么这个编号，就这个etag，其实对开发来说没有什么特别大的意义。
开发有更好的解决办法，但是这个东西，就表示一个编号，就是相当于是说你请求这个资源，我给你编个号，你那边我告诉你。 至于你那边拿拿这个编号去做啥，那我不管了，反正我把编号告诉你。 后边这个日期表示说我服这个日期，按照服务器来？ 因为。
你客户端那边是可以改时间的，时间是可以随便改的，但服务器的时间你是改不了的？ 所以说时间，我告诉你，那么此时此刻是哪一年哪一月哪一日多少时间多少分钟多少秒，当然是一个 GMT 时间，格林威治时间。 那么把时服务器的时间告诉你，那么到时候你缓存的时候，你以这个时间为准。 比方说你缓存一个小时，那么是在这个时间上加上一个小时，然后是 last modified，表示这个文件上一次修改。
的时间是多久？ ，这是一个文件修改时间？ 你的资源上一次改动是什么时候？ 他会把这些信息呢都告诉浏览器。
那么浏览器如果说不是浏览器请求的，是些别的工具请求的，他可能看到这个信息过后，直接把这什么玩意儿？ 我你都不理你？ 我下一次你让我缓存，我偏不缓存，可不可以？ 当然可以。
只不过浏览器，它是跟服务器一直就是一个非常好的搭档？ 相亲相爱的小伙伴。 所以他当浏览器看到这个东西的时候，他就会行动起来。 那么它会做做哪些事儿？
它会把你这一次资源的请求，就得到的响应体缓存到本地文件中。 你看这里，比方说请求这个图片，图片不这个图片的内容不就是个响应体？ 那么这个响应体呢会被浏览器缓存下来。 其实在浏览器的开发工具里边可以看到，有一些可以清除浏览清除浏览器数据。
那么这个清除的时候，就可以清除掉这些缓存文件？ 它会把这些东西存起来。 有的时候用一些什么电脑的，特别手机，什么电脑的一些。 ，那个叫什么电脑医生？
我是从来不用那些东西。 但是有些什么加速，这些东西小工具，它可以，它是可以帮你清除掉这些缓存的。 ，缓存有的时候缓存久了之后，浏览器里面缓存可能好好几个G啊这是第一件事儿。 第二件事儿，是它会标记这一次请求的请求方法和请求路径，就是说我这个缓存是哪来的？
我是用了什么样的请求方法？ 请求了什么样的路径？ 来得到的，也就是它缓它会标。 标记一下，这个文件，它是跟这个相关的。
有一个GET请求，请求的是这个地址，也就是它请求的是，它会把这个东西标记一下。 这是ATP二的，我看一下有没有ATP一的，好像都好了。 我看一下，找一个界？ 界是，这ATP二的，反正就它就会把这个路径、路径和这个请求方法标记一下。
这个标记的作用是什么？ 就是将来你不能说我缓存了这个文件。 比如我缓存了一张图片，以后你请求CSS我也用这张图片，那肯定不行了？ 所以说，请求CSS它肯定路径不一样，有可能请求方法也不一样，它会标记一下。
就将来如果说遇到了同样的请求方法和同样的路径的时候，我就直接使用缓存了，还是这么个意思。
然后会标记一下这个缓存的时间，那这是服务器告诉它的？
三千六百秒。
然后，会标记一下当时的服务器的响应的时间，就这个时间，它这些东西都会把它标记下来，都会把它记录下来
你认为可以就是一个表格？ 有请求方法，有请求路径，有缓存时间，有当时的服务器时间，有这资源编号，有上一次修改时间，这些信息都有。 还有就是缓存的内容，这些都有。 那么这个把它记录下来之后，后续就简单了。
如果说后续的请求只要请求方法和请求的路径匹配上，那么它就直接使用刚才的缓存内容，那么它就不会再重新询问服务器了。 那么这一点，其实在开发过程中。 在特别是网络这一块监控，可以看得非常清楚。 你看这里刷新，你看这里很多的那个就是看到哦，很多的这个就是请求。
再再刷新一次。 它有这么一个东西叫 DST Disk Cache，就是磁盘缓存？ 那么这个缓存，就是表示浏览器这个资源呢根本不用请求服务器？ 你断网了都可以，这个资源呢我就直接可以拿得到的，从缓存里边直接拿。
那这样子的时间就会非常短。 你看，只有两毫秒、四毫秒，甚至还有一毫秒？ 那么对于像这种文件的话，特别像GSI，就是除了页面之外，页面一般不缓存的。 就除了页面之外的JS CSS，是不是图片？
这些全什么视频、音频、字体文件全部可以使用这种方式，让浏览器长期把它缓存下来。 ，我这个三千六百秒，就是举个例子，实际开发中呢时间要长得多，不然的话那个流量控制不住。 像那个，你看这个 Markdown 文件里边，我这些图片啊都是上传到我自己的那个。 一个空间的，那么像这些图片，它都是有缓存的，我都是做了缓存的。
你看一下，这次我给你刷新一下。 你看这个图片，response，max age，过来一下，ctrl，你看，说设置，我这里设置的是一年的，好像是一年，我记得设置了一年的缓存期限？ 都是用了很长时间缓存的，所以说不然的话，我这个费用我肯定是吃不消的。 你看我这个那么多文档。
文档里边这么多图片！ 我的资料里面到处都是图片。 那我这个空间是要收费的，它是按流量收费的。 它每一次都从服务器拿拿这个文件的话，那我肯定是吃不消的。
这费用还是蛮庞大的。
然后有了缓存之后，你只要第只有第一次请求的时候从服务器拿拿了过后，就在你浏览器缓存下来了
缓存下来之后，我你就不需要再重新请求服务器了，就会好很多那么这是从服务器拿的这么一个情况。
接下来，下面分析客户端的
来自客户端的缓存指令，这是什么意思？ 这个其地方其实说的就是协商缓存，就是协商缓存。 那么这个地方说的是什么意思？ 来再看，客户端有了缓存之后，如果说遇到了一些请求的时候，他会先检查缓存，比方说你GET请求去请求一个JS的时候，他想，我这个缓存里边有没有？
他要判断一下。 那么他到底是如何判断的？ 它是有这么一个过程，第一步。 就去判断一个缓存中是否有匹配的请求方法和路径，因为知道之前在记录这些缓存的时候，都会标记一下它的是用哪个请求方法请求的？
用哪一个路径来请求的？ 就是这种情况，其实以前，在过去，很早的时候，也经常为了绕开缓存来去做这么一些事儿，比方说有的时候去请求一个图片吧，比方说去请求个图片吧。 那有的时候，可能希望这一次请求就不需要不要用缓存了，那怎么办？ 我会给他加上一个随机的参数，随机的参数，比方说我给他加一个一、二、三。
那么之前缓存的时候呢是没有这个路径的？ 路径里面是不包含这个的。 那么这个路径呢就匹配不上，跟这缓存就匹配不上。 那么这一次呢就必须要重新发送请求。
那下一次，我可能给他加上幺二四，用这种方式来绕开缓存。 这是过去的一种做法，现在做法肯定比过去的做法更好那么先，这里就是看一下这个缓存。 如果说找到了缓存，还要看一下这个缓存是不是在有效期内，因为每个缓存都有个有效期。 那它整个的逻辑，就是下面这张流程图，就这一部分的流程图来看一下这部分流程图。
## 首先，准备一个请求，比方说请求的是 index 点呃 in get 请求，请求这个路径
那么在请求的时候，首先看一下这个缓存那边有没有？ 有没有匹配的缓存？ ，那么如果说有缓存的，如果说没有缓存的话，那就是一个普通请求？ 重新发一个请求就行了，那就跟第一次是一样的，跟第一次请求是完全一样的了。
那么如果说没有缓存，就是我这边浏览器已经记录了这个以前请求过了，已经缓存下来了。 那么这个时候就判断一下这个缓存还有没有效。 如果说这个缓存有效，那就不去请求了？ 就那么就是你看到这种情况，就是这种情况。
在，在哪儿？ 在这，哪去？ ，这边，看这 detach？ 就这种情况那如果说缓存已经失效了，已经到了过期时间了，到了过期时间的时候，这个时候它是有一种情况，不一定的，就是它能不能抛弃这个缓存，还不能抛弃。
为啥？ 我好不容易把缓存，比方说有一个图片很大，三兆的左右，我好不容易把它缓存下来了。 那我现在删了，那服务器又要给我传，重新传三兆？ 其实，我还有抱着一点点希望。
虽然说过了一年了，那万一这个图片还没有变？ 所以说他就会去问一下这个服务器，到底这个文件这么久了变没有？ 变没变的话，我还能继续用？ 所以说他会带他会做这么一个请求，一个特殊的请求，就带缓存的请求。
那么这个请求，其实很多时候把它称之为协商请求。 所以，如果说狭义一点的话，那么协协商请求指的是这一部分； 如果广义一点的话，就整个逻辑，就整个这一个节课讲的逻辑，只是这里说清楚那么来用一张图来看，就是如果说第一次请求就是没有缓存的话，那就来一个正常请求，比方说服务器觉得这个资源可以缓存，那就会他就会给他这个消息头； 如果说他觉得这个资源不能缓存，那就他不会给这个消息头。 ，然后之后，浏览器会把它缓缓存起来，那么后续就从缓存里边拿了。 将来有一天缓存失效了，失效了怎么办？
那么它就会带一个协商请求，就把它称也可以说它是带缓存的请求，缓存确认请求，都是指的是这么一种请求，这是一种特殊的请求，好，那么具体来下面分析，如果说缓存有效，那这毫无疑问没有什么好说的，就是这一部分，直接从缓存里边读。 如果说缓存无效。 那么这个时候，它不会简单的把缓存删除，而是称之为协商请求，就是协商缓存的请求。 它会怎么来请求？
它会请求服务器的时候，带上这么两个消息字段。 那么这两个消息字段，第一个消息字段告诉服务器，你这个资源你之前服务器不是之前不让它缓存的时候，服务器不是告诉它一个文件的修改时间吗？ 那么这个就是它当时的文件修改时间，就当时服务器告诉它的文件修改时间。 他就问服务器：“自从这个时间文件被修改了之后，后续文件还有没有修改？
”那么服务器那边是不是就可以拿到这个东西，可以判断？ ，你跟我当时给你的时候是这个时间点。 那如果说服务器文件后来又动了，比方说动到二零二一年四月三十号了，那现在这个文件肯动修改的时间已经大于这个时间了，说明说你缓存那个文件版本有点老了？ 所以说那个文件可能不能用了。
那如果说服务器那边看那个时间还是没变化，那觉得服务器会觉得，这个文件还是没有变化，它就会告诉客户端，你可以继续用。 所以这个东西就是告诉服务器，我自从收到这个时间的文件之后，后来有没有更改，就这么个意思。 后边呢就是把那个文件编号带过去，那么个有有助于服务器的判定，就把它这两个信息啊告诉服务器。 那么告诉服务器过后？
那服务器那边就其实就是会成成一句话，就是问服务器：“你快说，这个资源到底变了没有？ 没变我就继续用； 变了，那么你就要重新给我传。 ”，就这么个意思。 ，那么为什么要传这两个？
其实两个传一个就可以了。 说实话，传一个就可以了，主要是为了兼容。 因为有些服务器，它只认认第一个； 有些服务器，认第二个。 所以浏览器，它会自动的给它加上这两个。
其实整个缓存过程啊都是自动的。 要动的话，只能说去动一下服务器。 服务器给它带上一个。 缓存头就这个带上这个东西，就是你客户端的话，你不需要去动，那些都自动完成的，那么这个时候，就到了服务器这边了？
服务器一看，你把情况都告诉我了，你是想问一下这个文件变没有？ 加这两个消息头，那么这个时候，服务器就可能要去判定一下，它可能有两种结果：一种就是缓存已经失效了，不能用了，这个缓存你赶快删了吧，我给你新的； 另外一个，就是缓存仍然有效。 第一种缓存失效了，就比较简单了，那就服务器给一个正常响应就完事儿了。 我给你响应一个新的内容，然后又给你带一张这个消息头，让你去缓存新的。
那么这就很简单。 关键是第二个，如果说服务器觉得它缓存仍然有效，你还可以继续用，那么它怎么来告诉？ 它就不会给它响应体了，因为你还可以继续用，我干嘛还要重新给你一遍？ 它不不给了，它就给它一个响应码，叫三零四 Not Modified。
那么如果说同有些看到一些三零四的状态码，就这么个意思。 ，就告诉浏览器，你还可以继续用。 同时，在响应头上带上新的缓存指令，那么带上这个新的，比方说你接着又可以缓存多少时间？ 它现在的就是标记是啥？
那这些东西都会告诉浏览器，浏览器就会更新，就这么个意思。 那么这样子，就相当于是你服务器告诉浏览器说，你的资源呢仍然可以用，我给你了一个新的缓存时间，你更新一下。 就可以了。 于是，客户端那边就可以继续使用缓存了。
下面分析下面这张图。 第一次请求没有缓存的时候，那就正常请求。 正常请求的话，那么服务器就给它这么一个响应头，一大堆？ 就缓存指令，那么它就会把它加入到缓存。
有效期过了之后，它就会协商缓存了。 ，你看一下这个文件从这个时间，这个编号，你看还能用吗？ ，服务器说用吧，用吧，来继续给我缓存三千六百秒。 ，三千六百秒，对，一个小时。
那么把这些信息又全部重新告诉浏览器？ 是一个三零四 not modified。 那么浏览器看，还可以继续用，那我大胆的继续用这个，就是缓存内容就行了。
## 注意，一定要注意的就是三零四这个响应结果，它是不包含响应体的
比方说你请求个图片，你本来缓存了？ 你后来时间过了，你重新请求服务器的时候，服务器觉得这个文这个图片没有变，那么它不会重新给你传一次图片内容，它只是告诉你。 就是告诉你一句话，图片没变，然后把这些标记信息重新告诉你一下，那么客户端那边更新一下就可以继续使用缓存了这是关于这一块。 ，那么这接下来，后边呢就跟面试题就没有什么关系了，就作为一个了解吧。
听一听，多学一点，也没什么好，没什么坏处。 ，能能理解的就理理解，因为它里边其实缓存里边细节还是蛮多的。 但是面试的时候，其实你说出说清楚这两个就行了。 就可服务器那边就整就相当于这张图，你把这张图给它描述清楚就可以了。
第一是怎么回事儿？
然后后边有了缓存过后怎么回事儿？
缓存失效过后又怎么回事儿？
然后三零四又是怎么回事儿？
跟他说清楚就完事儿了。 那么关键后后边细节的话，做一个扩展，扩展阅读就可以了。
首先是个开启 control 这个，就是服务器给它响应这个开 control 就是控制缓存的缓存指令
那么这一块只看到了这个 max age？ 表示的缓存的过期就是有效时间。 其实它还还可以写很多的值，比方说它可以写这个 public 和 private。 它写到这儿，比方说 public？
你看这边，我刚才那个图片好像就是这种情况。 response structure，我这里，response，这里写个 public？ 它也可以写个 private。 Public表示公共的，private表示私有的。
那么这个东西到底是啥意思？ 这个东西其实没有什么本质的作用。 其实浏览器它也不管这个东西的，它可能是给一些别的客户端，说的。 其实它就是表明，服务器表明我这个资源？
服务器是个话痨，他明明一个max a级就够了，他这个就是就是个话痨，而且特别喜欢跟跟别人交流，他要把自己的情况清清楚楚的告告诉别人。 ，这个文件是公用的，公开资源，所有的人看到的都是一样的。 private，就告诉我这个是私有的？ 你可能要登录之后你才能看得到的这些东西，它只是做个标记。
那么拿到这个标记过后，客户端那边它要做什么处理，那就完全看客户端是什么程序了。 浏览器其实是不看这个的，跟着浏览器看都不看这个，它只看那个 max-age？ 这是这两个。 ，有的时候，它这里不写 max-age，它可能写的是 no cache，这个是啥意思？
就是告诉客户端，你把这个资源呢还是缓存，no cache。 这个名字有点特别，容易造成误解，就好像是不缓存的意思，不是的。 说你还是可以把你把它缓存一下，但是，你之后不要直接用它。 你之后要用它的时候，每一次都来问一下，我便没有，是这么一个，是这么一个意思。
相当于是在这儿。 如果说他给的不是 Mac CA G，给的是那个 No Cache，那么客户端这边还是有这个东西的。 还是有缓存的，只不过它不会以后的请求的时候，它不会直接从缓存里边读，以后的每一次都是写上缓存，是这么个意思。 那么这种做法，一般常见于，一些比较变动比较它变动，你要说它频繁，它也不一定频繁，但是，你要说它不频繁，那可能它有的时候又会变动，比方说。
之前说页面是一般是不缓存的？ 但是有些页面它确实不怎么变动，像这个文章详情，你写到一篇新闻，这篇新闻可能在互联网上发出去过后，它一直就没变了。 所以说这篇新闻，一般会把它做成静态化，就是它不会随着时间变化而变化。 那么这种新闻你可以缓存的，你可以把这个页面整，我可以让你把整个页面缓存下来，是这么个意思。
那么一缓存过后，那万一有一天哪个这一一，比方说这个新闻里边有些错错误的报道。 主要写错了，错别字或者是一些用词不当，或者是引引发了一些争议，那么这个新闻可能会要变动，这个新闻可能会有有变动。 那我也说不准什么时候会有变动。 那么这个时候，他可能会这么做，就是做一个 localize。
你把这个新闻拿你去缓存吧，缓存了以后我不会给你发了，我不会给你。 你比方说新闻很多，有一万字，那么每次给发还是比较费事儿？ 我还要从数据库里面去读，去做一些处理，我给你发给你还是挺费事儿。 ，所以说你那边就存吧，存着。
但是，你不不能一直用它，万一有错了？ 你看到的是一个错误的新闻了。 所以说，你每一次想用这个新想重新看这个新闻的时候，你都来问一下我，就是协商缓存。 你问一下我，我这个东西变没变？
就这么个意思。 我一般来说我都会告诉你没变，你就可以使用这里边的东西了。 我不用把新闻给你重新传一次，可以节省这个传输的时间。 但是如果说有一天我变了，你马上就会知道？
马上就会到，因为你收不到这个三零四的，你收到的是两百，那么你就会更新你的缓存，它一般是用于这么一个作用。 像这个 JS 啊 CSS ，像图片这些的，一般都不会用它，一般就是死叫缓存吧，你就你不用来问我了，因为它不会变。
然后就是 No Store，那这个东西比较狠一点，就告诉客户端完全不要缓存，任何缓存都不要有，完全不要保存的，每一次我就全部重新传一次，这个就比较狠了啊
当然这样子做的话。 就是属于那种变动非常频繁的资源，会用这种方式。 那么其实看一下页面吧，看一下百度的页，百度的页面，它用的是啥？ 它用的它啥也没写？
啥也没写的话，每一次都还是要重新请求啊那么这个 max age ，就之前说了，不再赘述。 OK，这是关于 cache 控错。 expire 这个字段，其实是很早的一个字段了。 ，但是在响应头里边，也是之前响应头里边就是四个字段。
其实它还可以有一个 expire。 我看一下百度这里有没有？ 你看 expires，这好像少写个 s ，好像少写个 s。 这个字段，其实是一个为了支持早早期版本的 HTTP 一点零的版本。
现在基本上普遍使用的是一点一？ 一点零的版本的时候，它用来指定过期时间，就当时它不用的不是 max age，它用的是这个字段来指定那个过期时间点。 ，现在基本上用了那个，基本上都在开发控控里边用 Max Age 来指定的。 所以说现在对于大部分浏览器而言，这个字段是可以不要的，不用的。
只是很多服务器，为了支持各种版本的浏览器，它给加上也给你加上这个字段。
然后，下面这个，就是记录缓存的时的有效期，就它到底是怎么知道这个缓存有没有过期？
它这里边是有个逻辑判断的。 ，首先收到服务器的响应的时候，它看一下你有没有 Max Age。 有没有这个字段？ 你看刚才看服百度这一块是没有这个字段的？
没有这个字段的，知道了。 开放库里边是没有 max age 的？ 它有的时候有可能有，有可能没有。 如果说你有 max age 的话，那么它就会找那个有没有 date 字段。
像之前看那个服务器是不是给除了这个 max max age 之外，是不是还给了个 date 字段？ 那么有这两个字段的话，它就可以确定那个过期时间点了？ 非常简单，就是。 你这个 date 字段加上 max age，如果说你没有 date 字段，但是有 max age 的话，它就是用客户端的时间加上 max age，它就是这么一套逻辑。
如果说你连 max age 都没有的话，就像这里没有 max age 的话，那么它会去看这个 last modified 字段，就是文件的上一次修改时间。 你看这里有没有？ last modified 是有，也没有。 那如果 last modified 字段也没有的话，它就不缓存了，根本就不缓存了，是这么个意思。
如果说有这个 last modified 字段的话，那么它就会用当前时间减去 last modify，反正就是用这个做一个做个算法，来确定这个 max age，就是这么一套逻辑。 ，好，这里的有个小小的细节，就是 max age 等于零的时候，相当于是全都开启还有这个 pro pragma，这也是一点零的消息头，了解一下就行了。 ，它的作用，跟那个 low开启作用是一样的。 ，只不过现在一点一的版本里边，都是使用的是 no cache 。
你看这里，加上一个 pragma no cache。 那么跟现在的就是 cache control no cache 是一样的。 这服务器响应，就是那个请求的时候，它出现在请求中，是向服务器表达不要考虑任何缓存，你给我一个正常结果，就这么个意思vary，这个呢是，有的时候还是蛮有用的。 就是有些资源，它可能要区分请求头的，知道吧？
它跟请求路径有关系，还跟请求头有关系。 我这个瞎瞎举个例子，比方说你请求一个news，用GET请求去请求这个地址，得到的是一个新闻啊列表。 那么这个页面假设啊是可以缓存的，但是，它跟它每个人看到的新闻列表，它有可能不一样，它可能跟 cookie 有关系。 比方说 cookie 是这个用户，比方说 UI D 等于八，这个用户他看到的新闻列表还是这个请求，还是这个路径？
他看到新闻列表是这个列表。 那么另一个用户，看到新闻列表可能是另外一个列表。 那么这个时候要做缓存的话，是不是还要区分 cookie？ 你不能光从路径和 这个地方你要区分，你还要通过 cookie 来区分。
那么 vary 就是起这么一个作用的，它是用来区分指定的消息头。 因为我这里以 cookie 为例，不一定也是 cookie。 ，比如，你用 get 去请求这个地址，那么请求的 cookie 不一样，那么得到的页面也不一样。 按照之前的做法的话，它如果说只匹配请求方法和请求路径的话，哪怕你 cookie 变了，它得到的仍然是之前的页面。
那么正确的做法是什么？ 是要验证消息头中的 cookie。 比方说这里的一个逻辑。 客户端请求服务器，请求这个地址，给他带来一个 cookie，服务器呢给他一个响应结果。
那么这个时候，它就会加一个响应头。 服务器那边觉得 cookie 不一样，那也不一样，所以说要告诉浏览器你要区分 cookie 哦浏览器在记录的时候，它就会加一个 cookie 幺二三，cookie 之前请求的是幺二三？ 它就加一个这个东西。 那么将来，如果说你请求这个地址 cookie 还是幺二三，那么就命中了，那么就直接使用缓存结果。
那如果说你将来这个方法没变，但是请求路径也没变，但是 cookie 变了，那这个时候就无法命中了。 于是，它要重新从服务器发送请求，服务器又再给它一个响应。 ，那么这个时候，它就记录新的 cookie 这个路径，那么有个新的缓存了。 ，有这么个意思哈那么最后，我说一下跟开发相关的，开发相关对前端开发者而言，为什么说什么 CSS 、 JS 啊那些东西直接给缓存个十年、一百年都没问题？
难道说将来界是不会永远不会变化吗？ 不是的，是因为现在前端呢都是基于工程化来开发的，就是利用了很多个构建工具，比方说像 Wepack，那么它里边会有个文件指纹？ 每个文件呢会上带上一个哈希，只要文件内容不变，它的哈希值就不变； 文件内容一变，它的哈希值就变化了？ 是不是经常用这种做法？
那么这样做法的好就在于，这个文件我就可以让它缓存十年。 为什么？ 如果说将来文件变了，它就不再是这个文件了，它的路径就会变？ 你看这个文件变了，它的哈希值是不是变了？
哈希值一变，它的路径是请求路径是不是变了？ 那请求路径变了，它之前的缓存就自然而然啊就命中不了，它就会使用新的，所以说它不存在这样的一个问题。 过去呢没有这种工程化工具，那么过去是怎么做的？ 过去呢会用，要么就是手动，要么就是利用一些小工具，它会通过这个地也。
是让地址发生变化，比方说请求这个地址的时候，你给我缓存十年吗？ 无所谓。 那将来如果说文件变化了，我会去手动改一下这个地址，改成幺点零点幺？ 是不是地址路径变了？
请求的路径是不是变了？ 路径变了，它命中不了缓存了。 那么这里有个前提条件，就是页面一般来说不缓存，为什么？ 因为页面都缓存下来了过后，那就没得搞了？
你地址你请求地址都没法更新了，你还是用的之前的页面。 页面变成这个样子过后，你还用的是之前的缓存页面。 所以页面一般不缓存，就缓存的是外部这些资源。 那么就让页面永远都是真，就是实时的、最新的。
那么页面里边，带来的一些超链接，它有可能路径会发生变化。 比方说之前是这个路径，然后来哈希一遍变成另外一个路径了，那么它就会请求新的路径。 请求新的路径的时候，它就无法命中缓存了，就这么一个逻辑。 那么最后，要总结一下，其实也很简单了？
服务器那边，从服务器的视角来看的话，它就是有两种请求，一种就是普通请求。 没有任何的缓存指令，它就是没有这个东西，它就没有这些东西，这服务器。 那么我就给它一个正常的响应。 如果说我需要让它缓存的话，我就会给它加上开启控制，让它缓存。
如果服务器呢还有可能会收到另外一种请求，就是带有缓存指令的，就是协商缓存，就带有这个东西的。 那么服务器，它就会给它一个三零四，表示的你还接接着用缓存吗？ 我不不给你响应了。
然后，或者就是两百，那这个缓存不能再用了，我给你新的
这服务器的视角，那浏览器的视角？ 就是刚才说的，就看服务器的响，就每一次请求的时候要判断缓存，道理是普通请求还是协商请求，还是直接使用缓存，它要进行判断。 那么请求过去，服务器响应？ 它有可能给带了Cache Control，带了Cache Control，那就有缓存就更新，没有缓存就添加？
如果说是得到是三零四的话，它直接就使用那个之前的缓存了这就是一他们那个整个的逻辑，还是比较简单的。 面试的时候能够把这张图给他描述清楚。 第一次请求怎么样？
然后后续有了缓存之后怎么样？
然后缓存过期了过后又怎么样？
然后就给他描述清楚，那就OK了这是关于这个ATB里面的缓存。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-network-master/frontend-interview-network-master/20. 断点续传/upload.js`**

```javascript
var domControls = {
  /**
   * 设置进度条区域
   * @param {number} percent 百分比 0-100
   */
  setProgress(percent) {
    const inner = $('.progress').show().find('.inner');
    inner[0].clientHeight; // force reflow
    inner.css('width', `${percent}%`);
    inner.find('span').text(`${percent}%`);
  },
  /**
   * 设置上传按钮状态
   */
  setStatus() {
    const btn = $('.btn.control');
    const status = btn[0].dataset.status;
    switch (status) {
      case 'unchoose': // 未选择文件
        btn.hide();
        break;
      case 'choose': // 刚刚选择了文件
        btn.show();
        btn.text('开始上传');
        break;
      case 'uploading': // 上传中
        btn.show();
        btn.text('暂停');
        break;
      case 'pause': // 暂停中
        btn.show();
        btn.text('继续');
        break;
      case 'finish': // 已完成
        btn.hide();
        break;
    }
  },
  /**
   * 设置文件链接
   */
  setLink(link) {
    $('#link').show().find('a').prop('href', link).text(link);
  },
};

/**
 * 文件分片
 * @param {File} file
 * @returns
 */
async function splitFile(file) {
  return new Promise((resolve) => {
    // 分片尺寸（1M）
    const chunkSize = 1024 * 1024;
    // 分片数量
    const chunkCount = Math.ceil(file.size / chunkSize);
    // 当前chunk的下标
    let chunkIndex = 0;
    // 使用ArrayBuffer完成文件MD5编码
    const spark = new SparkMD5.ArrayBuffer();
    const fileReader = new FileReader(); // 文件读取器
    const chunks = []; // 分片信息数组
    // 读取一个分片后的回调
    fileReader.onload = function (e) {
      spark.append(e.target.result); // 分片数据追加到MD5编码器中
      // 当前分片单独的MD5
      const chunkMD5 = SparkMD5.ArrayBuffer.hash(e.target.result) + chunkIndex;
      chunkIndex++;
      chunks.push({
        id: chunkMD5,
        content: new Blob([e.target.result]),
      });
      if (chunkIndex < chunkCount) {
        loadNext(); // 继续读取下一个分片
      } else {
        // 读取完成
        const fileId = spark.end();
        resolve({
          fileId,
          ext: extname(file.name),
          chunks,
        });
      }
    };
    // 读取下一个分片
    function loadNext() {
      const start = chunkIndex * chunkSize,
        end = start + chunkSize >= file.size ? file.size : start + chunkSize;

      fileReader.readAsArrayBuffer(file.slice(start, end));
    }

    /**
     * 获取文件的后缀名
     * @param {string} filename 文件完整名称
     */
    function extname(filename) {
      const i = filename.lastIndexOf('.');
      if (i < 0) {
        return '';
      }
      return filename.substr(i);
    }

    loadNext();
  });
}

// 选择文件
$('.btn.choose').click(function () {
  $('#file').click();
});
let fileInfo;
let needs;
function setProgress() {
  const total = fileInfo.chunks.length;
  let percent = ((total - needs.length) / total) * 100;
  percent = Math.ceil(percent);
  domControls.setProgress(percent);
}
$('#file').change(async function () {
  $('.modal').show();
  fileInfo = await splitFile(this.files[0]);
  const resp = await fetch('http://localhost:8000/api/upload/handshake', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      fileId: fileInfo.fileId,
      ext: fileInfo.ext,
      chunkIds: fileInfo.chunks.map((it) => it.id),
    }),
  }).then((resp) => resp.json());
  $('.modal').hide();
  if (Array.isArray(resp.data)) {
    needs = resp.data;
    setProgress();
    $('.btn.control')[0].dataset.status = 'choose';
    domControls.setStatus();
  } else {
    needs = [];
    setProgress();
    $('.btn.control')[0].dataset.status = 'finish';
    domControls.setStatus();
    domControls.setLink(resp.data);
  }
});

$('.btn.control').click(function () {
  const status = this.dataset.status;
  switch (status) {
    case 'unchoose':
    case 'finish':
      return;
    case 'uploading':
      this.dataset.status = 'pause';
      domControls.setStatus();
      break;
    case 'choose':
    case 'pause':
      this.dataset.status = 'uploading';
      uploadPiece();
      domControls.setStatus();
      break;
  }
});

async function uploadPiece() {
  if (!needs) {
    return;
  }
  if (needs.length === 0) {
    // 上传完成
    setProgress();
    $('.btn.control')[0].dataset.status = 'finish';
    domControls.setStatus();
    domControls.setLink(
      `http://localhost:8000/upload/${fileInfo.fileId}${fileInfo.ext}`
    );
    return;
  }
  const status = $('.btn.control')[0].dataset.status;
  if (status !== 'uploading') {
    return;
  }
  const nextChunkId = needs[0];
  const file = fileInfo.chunks.find((it) => it.id === nextChunkId).content;
  const formData = new FormData();
  formData.append('file', file);
  formData.append('chunkId', nextChunkId);
  formData.append('fileId', fileInfo.fileId);
  const resp = await fetch('http://localhost:8000/api/upload', {
    method: 'POST',
    body: formData,
  }).then((resp) => resp.json());
  needs = resp.data;
  setProgress();
  uploadPiece();
}
```

**`frontend-interview-network-master/frontend-interview-network-master/20. 断点续传/upload.html`**

```markup
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>断点续传-示例</title>
    <link rel="stylesheet" href="./upload.css" />
  </head>
  <body>
    <div class="container">
      <div class="item">
        <button class="btn choose">选择文件</button>
        <input type="file" id="file" style="display: none" />
        <div class="progress" style="display: none">
          <div class="wrapper">
            <div class="inner">
              <span>0%</span>
            </div>
          </div>
        </div>
        <button
          class="btn control"
          data-status="unchoose"
          style="display: none"
        >
          开始上传
        </button>
      </div>
      <div class="item" id="link" style="display: none">
        <span>文件访问地址：</span>
        <p>
          <a href=""></a>
        </p>
      </div>
    </div>
    <div class="modal" style="display: none">
      <div class="center">处理中, 请稍后...</div>
    </div>
    <script src="https://cdn.bootcdn.net/ajax/libs/spark-md5/3.0.0/spark-md5.js"></script>
    <script src="https://cdn.bootcdn.net/ajax/libs/jquery/3.6.0/jquery.js"></script>
    <script src="./upload.js"></script>
  </body>
</html>
```

**`frontend-interview-network-master/frontend-interview-network-master/11. 文件上传/静态页面.html`**

```markup
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>文件上传</title>
    <style>
      * {
        box-sizing: border-box;
      }
      .form-container {
        width: 400px;
        margin: 0 auto;
        background: #eee;
        border-radius: 5px;
        border: 1px solid #ccc;
        padding: 30px;
      }
      .form-item {
        margin: 1.5em 0;
      }
      .title {
        height: 30px;
        line-height: 30px;
      }
      input {
        width: 100%;
        height: 30px;
        font-size: inherit;
      }
      img {
        max-width: 200px;
        max-height: 250px;
        margin-top: 1em;
        border-radius: 5px;
      }
      .submit {
        width: 100%;
        background: #0057d8;
        color: #fff;
        border: 1px solid #0141a0;
        border-radius: 5px;
        height: 40px;
        font-size: inherit;
        transition: 0.2s;
      }
      .submit:hover {
        background: #0061f3;
        border: 1px solid #0057d8;
      }
    </style>
  </head>
  <body>
    <div class="form-container">
      <div class="form-item">
        <div class="title">账号</div>
        <input type="text" id="username" />
      </div>
      <div class="form-item">
        <div class="title">密码</div>
        <input type="password" id="password" />
      </div>
      <div class="form-item">
        <div class="title">
          头像
          <button id="btnupload">上传文件</button>
        </div>
        <img src="" id="avatar" alt="" />
      </div>
      <div class="form-item">
        <button class="submit">提交注册</button>
      </div>
    </div>
  </body>
</html>
```

**`frontend-interview-network-master/frontend-interview-network-master/11. 文件上传/index.html`**

```markup
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>文件上传</title>
    <style>
      * {
        box-sizing: border-box;
      }
      .form-container {
        width: 400px;
        margin: 0 auto;
        background: #eee;
        border-radius: 5px;
        border: 1px solid #ccc;
        padding: 30px;
      }
      .form-item {
        margin: 1.5em 0;
      }
      .title {
        height: 30px;
        line-height: 30px;
      }
      input {
        width: 100%;
        height: 30px;
        font-size: inherit;
      }
      img {
        max-width: 200px;
        max-height: 250px;
        margin-top: 1em;
        border-radius: 5px;
      }
      .submit {
        width: 100%;
        background: #0057d8;
        color: #fff;
        border: 1px solid #0141a0;
        border-radius: 5px;
        height: 40px;
        font-size: inherit;
        transition: 0.2s;
      }
      .submit:hover {
        background: #0061f3;
        border: 1px solid #0057d8;
      }
    </style>
  </head>
  <body>
    <div class="form-container">
      <div class="form-item">
        <div class="title">账号</div>
        <input type="text" id="username" />
      </div>
      <div class="form-item">
        <div class="title">密码</div>
        <input type="password" id="password" />
      </div>
      <div class="form-item">
        <div class="title">
          头像
          <button id="btnupload">上传文件</button>
          <input type="file" id="fileUploader" style="display: none" />
        </div>
        <img src="" id="avatar" alt="" />
      </div>
      <div class="form-item">
        <button class="submit">提交注册</button>
      </div>
    </div>

    <script>
      const doms = {
        username: document.querySelector('#username'),
        password: document.querySelector('#password'),
        btnUpload: document.querySelector('#btnupload'),
        fileUploader: document.querySelector('#fileUploader'),
        submit: document.querySelector('.submit'),
        avatar: document.querySelector('#avatar'),
      };

      doms.btnUpload.onclick = function () {
        doms.fileUploader.click();
      };
      doms.fileUploader.onchange = async function () {
        // 一般先会在这里对文件进行验证
        // console.log(doms.fileUploader.files);

        // 上传文件
        const formData = new FormData();
        formData.append('file', doms.fileUploader.files[0]); // 添加一个键值对

        const resp = await fetch('http://localhost:8000/api/upload', {
          method: 'POST',
          body: formData,
        }).then((resp) => resp.json());
        doms.avatar.src = resp.data;
      };

      doms.submit.onclick = async function () {
        const resp = await fetch('http://localhost:8000/api/user/reg', {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
          },
          body: JSON.stringify({
            username: doms.username.value,
            password: doms.password.value,
            avatar: doms.avatar.src,
          }),
        }).then((resp) => resp.json());
        console.log(resp);
      };
    </script>
  </body>
</html>
```

## 相关资料

- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 2022.07.14__浏览器和网络知识笔面试学习指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[session](/2026/12/05/duiyi/1755-interview-m06-014/) ｜ 下一篇：[TCP协议](/2026/12/05/duiyi/1757-interview-m06-016/) ➡️ ｜ 返回模块 ｜ 所属合集
