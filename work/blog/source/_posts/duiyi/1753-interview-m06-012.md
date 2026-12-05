---
disableNunjucks: true
title: "输入url地址后"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "06 网络"]
---

# 输入url地址后
> **合集**：笔面试专题 ｜ **模块**：06 网络 ｜ **阅读**：约 18 分钟 ｜ **篇目**：1753 / 2037

**导语**：经典中的经典——「在地址栏输入 URL 按下回车后发生了什么」。这道题的答案深度上不封顶（可以讲三天三夜），但面试不这么考。本篇给出**难度适中、能把其他面试者按在地上摩擦**的完整流程：URL 补全与编码 → 缓存 → DNS → TCP/SSL 握手 → 发请求 → 状态码与 Content-Type → DOM/CSS/渲染树 → reflow/repaint。先建框架，细节由后续各专题课逐一填满。

## 本篇路线

- 第一步：协议端口自动补全；非网址关键字走默认搜索引擎；URL 编码（非 ASCII 必须）
- 第二步：查本地 HTTP 缓存；DNS 解析把域名翻译成 IP（网络层靠 IP 通信）
- 第三步：TCP 三次握手建通道；HTTPS 再做 SSL 握手建加密信道（HTTP2 在握手中协商）
- 发送请求与响应：cookie 附带、状态码分支、Content-Type 决定解析方式
- 渲染流程：DOM 树 + CSSOM → 渲染树 → reflow（回流/重排）→ repaint（重绘）；DOMContentLoaded 与 load

## 正文

### 一、URL 的整理：补全、搜索与编码

**第一步，自动补全协议与端口**：输入 baidu.com 回车，浏览器补全协议（http 或 https，补哪个有细则，不必深究）与端口——http 默认 80、https 默认 443。若输入的不是网址而是**关键字**，则按浏览器配置的默认搜索引擎发起搜索。**第二步，URL 编码**：URL 中不能出现非 ASCII 字符（只允许数字、字母和常见英文符号），地址栏里的中文实际已被编码成 %XX 形式；也可以用 JS 手动编码。

### 二、缓存与 DNS：找资源、找主机

**第三步，查找本地缓存**：有些响应服务器会要求浏览器缓存（缓存协议单独一节课），浏览器查本地缓存文件——命中且未过期就不发请求。注意：**页面地址一般不缓存**，缓存的多是静态资源。**第四步，DNS 解析**：域名不能直接用于网络通信——五层协议里网络层靠 **IP 地址**寻址路由，域名只是应用层层面的好记名字。所以必须先把域名"翻译"成 IP，这个过程就是 DNS 解析（细节单独一节课）。

### 三、建立连接：TCP 三次握手与 SSL 握手

拿到 IP 后还不能立刻发 HTTP 请求——**HTTP 建立在 TCP 之上**，TCP 要求通信前先建立连接通道。类比打电话：先拨号，"喂，听得到吗？""听得到。""我也听得到。"——通道才真正建立。这就是 **TCP 三次握手**（单独一节课）。若使用 **HTTPS**，通道之上还要做 **SSL 握手建立加密信道**。层次关系记清楚：

```text
HTTPS：HTTP → SSL → TCP      （多了 SSL 一层）
HTTP ：HTTP →    → TCP
```

SSL 握手时还会顺带协商 HTTP 协议版本——**HTTP2 强制要求 HTTPS**，所以握手消息里会确认"用的 HTTP2 吗"，之后请求报文格式随版本略有区别。

### 四、发请求与处理响应

一切就绪后浏览器**决定附带哪些 cookie**（cookie 命中规则，学过）、**设置好请求头**（含默认字段、协议版本、cookie），发出 GET 请求。服务器处理后返回完整 HTTP 报文（响应头 + 响应体）。浏览器拿到响应：

1. **决定 TCP 连接是否关闭**：由协议版本与响应头的 `Content-Length` 字段共同决定——类比打电话"你说完了吗？我说完了，挂了"就是四次挥手关闭；HTTP1.1 通常先保留连接一会儿；
2. **按状态码分支**：200 正常处理；403 被拒绝、404 不存在则展示错误页；301/302 重定向则按响应头跳转；
3. **按 Content-Type 决定解析方式**：这个字段告诉浏览器响应体"到底是个啥"——text/html（UTF-8）按页面解析、image/png 按图片显示、text/css 按 CSS 处理。**浏览器不是"因为它看起来是图片"就按图片显示，而是听 Content-Type 的**。

### 五、解析与渲染：从 HTML 到屏幕

响应体是 HTML 时，**从上到下解析**：中途遇到 link/image/script 等外部资源就**再次发起请求**——这就是为什么明明只输入了一个地址，Network 里却出现几十个请求。解析过程中：

- **生成 DOM 树**（根节点 html；JS 里 getElementById 拿到的对象就是树上的节点）；
- 遇到 CSS **同时生成 CSS 规则树**（CSSOM，简称松树）；
- **边生成边合并**出**渲染树**（不等两棵树都完成）；
- 渲染树就绪后**计算每个节点的位置与大小**——这一步叫 **reflow（回流/重排）**；
- 最后把绘制信息交给 **GPU 绘制到屏幕**——这一步叫 **repaint（重绘）**。

解析过程中还会触发两个关键事件：**DOM 树解析完成 → DOMContentLoaded**；**所有外部资源（CSS、图片等）加载完成 → load**。整道题答到这个粒度大约七八分钟，足够把同场竞技者甩开。不要背，按流程理解，用自己的语言描述出七八成就是高分。本篇涉及的 TCP 握手、HTTPS、HTTP2、缓存、DNS 等每个细节都另有专题课，此处先立骨架。

## 本篇要点

- 前置四步：**补全协议端口（80/443）→ 关键字走搜索引擎 → URL 编码（非 ASCII 必须编码）→ 查本地缓存（页面一般不缓存）**
- **DNS 把域名翻译成 IP**——网络层靠 IP 通信；HTTP 之下是 TCP，先**三次握手**建通道；HTTPS 多一层 SSL，**握手建加密信道并顺带协商 HTTP2**
- 响应处理三看：**Content-Length/版本决定 TCP 关不关（四次挥手）**；**状态码分支**（200/301/302/403/404）；**Content-Type 决定按什么解析**
- 渲染链路：**DOM 树 + CSSOM → 渲染树 → reflow 算位置大小 → repaint GPU 绘制**；外部资源解析中再请求
- 两个事件：**DOMContentLoaded（DOM 树完成）先于 load（全部资源完成）**；答题讲流程不背细节，七八成即高分

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

，这是一道经典的题，也是面试的时候特别容易考的题。 就是这道题，如果说你了解的知识越多，那你回答的就越详细。 可以详细到什么程度？ 可以详细到三天三夜说不完的程度。
但是，不能这样子讲，这样子讲的话，你疯了，我也疯了，都疯了，面试官也疯了。 就是讲面试题，讲到一个什么程度？ 为适宜，其实我的要求很简单，我的原则就是，杜一的学生出去面试的时候，你回答面试题，只要能够把其他的面试者按在地上摩擦就可以了，我就不要求再多了？ 你比其他人强就可以了。
所以，这里呢难度适中，然后比其他面试者强，就到这么一个程度就可以了。 再回答题，回答这道题，一步说，但是有一些步骤，可能现在知识呢还没有学，我就简单的说一下。 先有这么一个印象，面试的时候，也可以这么回答。
然后之后，因为面试整个面试课，就是笔面试题的这个，知识是分了层次的？
有些是必学的，有些呢是选学的，有些呢是以后慢慢去了解的，提高自己竞争力的。 所以，有些课有些知识，是以之后的才会学习。 ，这里，先说了，第一步就是地址栏里边输入一个地址，你按下回车。 发生哪些事儿？
第一步，先自动补全协议端口，这是啥意思？ 比方说你在这里呢输入一个百度，你写协议没有？ 你写了协议没有？ 你写端口没有？
是不是没有写？ 没有写一回车，那不得给你补全吗？ ，其实，补全协议到底补全HTTP协议还是HTTPS协议？ 这里呢还有一些细则，还有一些细则。
这里呢就不多扯了，也没有必要，因为这些细则。 我可以肯定的告诉你，其他原始都不知道，而且比较深，不用去管这些东西。 反正，他会给你补全就完事儿了。 有些呢是给你补全成 HTTP，有些是给你补全成 HTTPS 。
然后端口号没有的话，那么这个东西比较好确定？ 如果说说你是 HTTP 协议的话，就是八零端口； 如果说是那个 HTTPS 的话，就是四四三端口。 这个没有什么好说的。 那么这里呢就是补全，然后还有一种还有一种情况，什么情况？
就是你写的不是网站，写的是一个关键字。 那么这种情况，它就会给你进行搜索。 那么它就会按照浏览器的配置，如果说你配置的默认搜索引擎是百度，它就搜索百度； 如果说配没配配置的是谷歌，它就搜索谷歌？ 或者是其他的，根据你的配置。
总之，也要完成一个 URL 地址的协议和端口补全。 OK，这是第一步。 第二步，你它还要完成 A URL 编码，这是什么意思？ 比方说你写的地址，它可能里边有一些，比方说百度吧，里边有一些。
文字呢是中文，比方说，这里呢写一个叫什么名字来的？ 百度，百度那个搜索关键词叫啥？ 来搜一下，SWD。 比方说这里呢搜索的是那个，搜索是那个巫师，一回车。
那么这个地址里边是不是有中文？ 那么有中文的时候，虽然它显示出来啊是中文，但是，实际上，它给你。 变成了这个样子，叫做这叫做 URL 编码？ 因为 URL 这个地址里边是不能出现非 ASCII 字符的。
ASCII 字符，它只只能是数字、字母和一些常见的英文符号，它不能出现其他字符。 那出现其他字符的时候，它会进行给你执行自动编码。 当然，这个，也可以利用 JS 啊进行手动编码，也是可以的。 OK，这是第二步，进行编码。
然后第三步，当然这个顺有些顺序，它不一定是严格按照这个顺序啊
有些事事情呢可能是同时进行的。 我这里呢列的顺序呢只是它都会做这些事儿。
然后接下来，浏览器呢会根据 URL 地址呢查找本地缓存
那么这里呢要涉及到缓存协议了。 缓存协议呢是单独的一节课，这里先了解一下。 缓存什么意思？ 就是有一些请求，服务器说你这个东西我给你一次，你以后就不要问我了，你直接用你的缓存，就浏览器把它保存下来了。
那么就不会再请求服务器了，是这么一种情况。 那么这个缓存的时候，你的里边呢有一些规则，比方说缓存的过期时间？ 缓存里边要那个对应的地址？ 一个地址就是一个缓存。
那么浏览器，它是相当于是缓存到浏览器的一个小文件里边，一些缓存文件里边。 那么它会查查看一下，有没有本地缓存？ 如果说有缓存的话，并且命中了缓存的时候，它就不会发送请求了，直接使用缓存。 这里呢有一点说一下。
虽然说有缓存可以提高的一些效率，有些请求，不需要通过网络去拿了，直接从缓存里边取就完事儿了。 但是一般来说，的页面地址都不会缓存的，都不会进行缓存，一般来说，当然黑要缓存也可以这是关于这个第三点，在缓存 HTTP 缓存协议那一块儿啊会详细的说。 这个通过 DNS 解析找到服务器的 IP 地址是什么意思？ 就是这里写的是一个域名？
其实，在网络中，域名是不能通信的，不能通过域名通信的。 网络通信，是要通过IP地址。 学过那个，的七层协，就五层协议？ 计算机的五层协议。
那么第一层是什么？ 应用层。 第二层是什么？ 那个传输层。
第三层就是网络层，网络层里边就规定了每一个主机，它需要有一个IP地址。 那么到时候通信的时候，你要通过这个IP地址，此处找到我应该通过哪一网络中有这么多节点？ 有这么多路由器，我要通过哪一条路径能够到达对方那里去？ 所以说，IP地址呢是第三层的协议，而域名这个东西，可以认为是运应用层的协议？
所以光光知道域名是没有办法进行通信的，所以它必须要得到IP。 那么这里就涉及到一个翻译的问题，要根据这个域名啊来得到IP。 那么这个过程，其实要分为很多个步骤。 那我这里呢就写一个步骤了，因为这会进入到另外一块知识了，就是 DNS 解析。
单有一节单独的讲这个 DNS 解析，反正要经过这一步拿到 IP 地址拿到 IP 地址过后就可以通信了。 但是在通信之前，因为 HTTP 协议啊是建立在 TCP 协议之上的，这是应用层的 HTTP，下边就是 TCP ，它用的是 TCP 协议。 那么 TCP 协议要求呢是每一次通信之前要进行。 连接通道的建立，有了这个连接通道之后，才能进行通信。
就好比说，我要打电话？ TCP协议就是我要先拨号，拨完号之后，我要先说话，喂，你在吗？ 能听到吗？ 对方说，我能听到。
然后你能听到吗？
说我也能听到那么这个时候连接才真正的建立之后你再说啥，那就是应用层的协议了。 如果说你要给他发一封发一个说一个文件内容，那就是FTP协议，发文件。 你要给他说一些我要一个网页了，就是HTTP协议？ ，总之，就是要建立连接之后才能玩剩下的事情。
因此，现在还没有请求，还只是在建立连接，建立连接。 那么这要经过三次握手。 关于这个TCP三次握手，也是单独的一节课哈接下来，有可能你使用了HTTPS协议，使用HTTPS协议的话，要那么就要进行加密传输了。 那么HTTPS协议如何来进行加密传输，又是一节课，又是单独的一节课来讲。
那么这个还，如果说你使用 HTTPS 协议，它会进行 SSL 握手。 那么这个是什么意思？ 就主要是来建立加密信道，主要是起这么一个作用。 那么 SSL 是什么意思？
它是这么一个关系，就是 HTTP，上边是 HTTP？ 那么下边是 TCP，这是目前的情况。 那如果说你要加密传输的话，那就是 HTTPS，下边是 SSL 协议，然后再最，然后剩下的再是 TCP 协议。 就通道建立之后，通道建立之后还要进行 SSL 的三次握，就不是三次握手，就是 SSL 的握手建立加密信道，然后再传输 ATP 的内容，它就多了一个过程了。
所以这里是建立加密信道这么一个这么一个步骤。 ，如果说你使用的 A PS 协议的话，在握手的时候，它还会确定你到底使用的是哪一个版本，就是 ATP 的版本。 如果说你使用了 ATP 二，因为 ATP 二的话。 是一个新版本的协议，也是单独的一节课来讲。
ATP二，就是本篇其实涉及到知识很多！ 操，这道题面试题涉及到的知识也特别多。 你会哪些？ 你会的少，那你回答出来就很少； 你会的越多，回答出来就越多！
它是这么一个逻辑。 ，因为ATP二这个新版本，它要求你必须要使用HTTPS协议，所以说呃HTTPS协议呢又必须要进行这个握手，所以它在握手的时候，它就会。 带一个消息，他问你：“，使用的是 HTTP 二这个协议吗？ ”，他握手的时候，他就会顺带把这个情况确定了。
那如果说你使用的是 HTTP 二的话，之后发送请求就发送的是这个协议的这个版本的请求，格式呢会有一点区别再下一步，浏览器决定要附带哪些 cookie 到请求头，这个是不是学过的？ cookie 的命中，哪些 cookie 这一次会自动附带过去把这个决定好接下来，所一切都准备就绪了，就浏览器会自动设置好请求头，这个时候才发送请求。 连接通道也有了，加密信道也有了，然后，cookie这些东西都确定好了，那么设置自动设置好请求头，请求头里边还会包含一些啊一些默认的字段，然后的协议版本使用哪一个协议，ATP 一点一还是 ATP 二，然后，cookie这些东西都设置好，然后发送一个GET请求到服务器。 那么服务器怎么发过去的？
那就不管了，那就涉及到第三层了。 像是学前端的，了解到第二层就行了。 的，的应用层，然后呢是传输层，到这儿这就行了。 这了解一些，还不不会了解全，了解一些就可以了。
那么后边的网络层、数据链路、物理层，那就更不要去了解了。 那个东西就越来越多了东西这里的请求反正就发过去了。 中间经过了哪些步骤？ 发过去了，不管了。
那么发过去了，发过去之后，就该服务器处理了。 服务器处理，就是后端的处理流程了。 就不是前端需要关心的了。 总之，它后面会处理，处理完了之后，他会给你一个响应，把一个 HTTP 报文，就是响应头加上响应体这么一个完整的 HTTP 报文发给浏览器浏览器收到这个报文之后，它就会，还有一件事情，它首先要看一下，就是我这里要不要关闭 TCP 连接，这个连接要不要关闭？
那么要不要关闭？ 它取取决于 HTTP 协议的版本以及。 头里边有个“Content-Length”字段，就这个字段，下面分析吧这边看一下“Network”刷新，就看第一个网页。 第一个网页，你看响应的时候是不是加了一个“Content-Length”？
然后看请求，请求的时候是不是也加了一个“Content-Length”？
这个字段有什么用？ 那是不是本篇的内容？ ，是后边单单独的一节课，就是HTTP版本那一节课来讲的事情。 就这些可能内容，很多东西还可能还没有学到，没关系，先大概的了解一下。
你只要面试的时候能够把这些八九不离十的回答出来，那就已经可以拿非常高的分数了，知道吧？ 已经可以把其他面试来按在地上摩擦了。 所以说这里，有些东西没学，大概的了解一下就行了。 这个字段起是一个什么样的作用？
主要的作用就是那个 TCP 连接通道要不要关？ 啥意思？ 就好比说你打电话，打电话怎么连接通道的建立是？ 喂，你好，你听得到吗？
我听得到，你？ ，我也听得到，通道建连接通道建立了。 那么最后，关关闭连接是什么？ 就把电话挂了，就关闭连接。
就你说完了吗？ ，我说完了，那你也说完了吗？ ，我也说完了，那就可以挂电话了。 那么就是关闭连接。
那么之后要再拿数据，比方说再去发送请求的话，又重新建立连接，重新拨号，是这么个意思。 那么这个地方就是确定要不要关，要不要把这个连接关了，就这个字段的作用就是起这么一个作用。 ，当然还有个，还一个东西跟协议的版本也有关系，都有关系。 那么决定他们两个共同决定要不要保留TCP连接？
现在的浏览器，一般来说HTTP一点一协议的话，在一时半会儿它不会关这个连接，一时半会儿不会关，要留一会儿，就是没有那么着急去挂电话。 如果要关的话，那就是经过TCP的四次挥手关闭，四次挥手，后边会讲，以后会讲然后接下来下一步，那么服务器给你的东西？ 那接下，接下来你首先要根据你服务器的状态码？ 决定如何来处理这一次响应。
比方说服务器状态码是两百，那就OK，那就啥也没有问题没有。
然后如果说服务器的状态码是四零三，那就说明服务器给你拒绝了？
你不允许你访问，那你就可能要显示一个错误页面了。 比方说服务器的状态码四零四，那也是一个错误。 包括服务器的状态码是三零二。 重定向三零幺三零二重定向，那里浏览器就会根据响应头来进行跳转？
那要根据这个状态码来确定如何来处理那么比方说是两百，那接下来，就是服务器，浏览器要根据响应头中的 Content Type，那响应的时候它会有一个字段，叫 Content Type，服务器会告诉你，我这一块给你发了一些一一堆东西，给你发了一堆东西，这个东西到底是个啥？ ，它就会通过这个字段告诉你，那告诉你它是一个 HTML 文档，字符编码格式 UTF-杠八。 那么它就会通过这个字段告诉你。 那么再看一下图片，图片，服务器会告诉你，我这里呢给你发了东西，就后边响应体里边给你发的东西呢是一张图片，是PNG的图片。
那比方说再看一下这个字体，那么服务器呢会告诉你它是一个啊一个那个恶行之流。
然后，再看一下呃一些什么CSS吧，服务器会告诉通通过这个字段告诉你它是一个CSS
总之。 浏览器它看到这个东西，它就知道了。 你给后边给我的响应体那边的东西到底是个啥？ 你是一个图片，那我就给你用一个图片来显示。
所以说，浏览器要怎么来显示，不是因为它是一个图片，而是因为通过这个字段来告诉你它到底是什么东西那么，是图片我就按图片来显示，是CSS我就按CSS显示，是页面我就按页面的解析。 那么这里的大部分情况下都是页面？ 你在浏览器地址栏那边输入了一个地址，一回车，那肯定是页面。 大部分都是页面。
那么对于响应的提的内容，进行 HTML 解析，否则的话，如果说其他类型的东西就做其他处理接下来浏览器会根据响应头的其他内容完成缓存，那么这是缓存协议了，这是另外一节课的这种东西。 还有 Cookie？ 服我这个讲过了，它有一个字段叫 Set Cookie。 我看一下这个百度有没有，应该是有的。
你看是不是有 Set Cookie？ 那么浏览器会把 Cookie 加上接下来那么就。 这些东西都搞定了之后，头头部搞定了之后，那接下来就是响应体了，就这个东西了，响应体这里边东西了，是不是 HTML 文档？ 那么这个响应体，它会进行从上到下进行解析，听没有？
然后如果说中途遇到了外部资源，比方说一个 link 元素或者是一个 image 元素，那么再进一步请求这些资源
如果说页面上有这个什么 link ，链接一个 CSS，或者是 image 连接一个图片，或者是 scripts 连接一个 JS，那么它都会去。 重新发送请求，这就是为什么页面上你看到这个完整的页面，它一开始只是请求一个网页，结果请求这么多，它的原因就在这儿，还有冲突，在解析的过程中会发送这些请求然后在解析整个 HTML 的过程中，它会生成一个 DOM 树，像 JS 里边获取的什么 document ，get element 百什么那些都是 DOM 对象？ 那么 DOM 对象都是 DOM 树里边的一个的节点，它会生成一个 DOM 树。 当然，个 DOM 树的根节点就是什么？
根节点就是个 HTML。 就是个 HTML，它会生成个 DOM 树。 除了 DOM 树之外，在解析过程中，如果说遇到了 CSS，它还会生成 CSS 树，叫松树，就有的时候简称松树。 ，那么这个 CSS 叫做规则数，也叫做样式规则数。
那么它会决定，我这里写了哪些样式，那么选中了哪些节点？ 那么就是通过这个来决定的 CSS 代码。
然后，一边生成 DOM 树，一边生成 CSS 树，然后
同时，不是说生成完了之后再做这个事儿，应该是同时把这个DOM树和CSS树呢合并成为为一个渲染树。 渲染树里边那就记录了每一个节点，这是都是浏览器的渲染过程了。 其实网络通信已经结束了，进入到浏览器的渲染过程了。 那么浏览器在渲染的时候，会生成渲染树，渲染树呢就决定了每一个节点它应该有哪些样式，各种各样的CSS样式有哪些。
那么生成渲染树之后，它还要开始计算每一个节点的位置和大小。 那么这一步叫做 reflow，这是不是不是很熟悉了？ 叫做回流或者是重排然后，计算出每一个节点的位置和大小，就可以开始绘制了，就可以把它画到屏幕上了。 那么它最后，把一些信息发送到 GPU，然后让 GPU 把它们绘制到屏幕，这个叫做 repaint，叫做渲染。
OK，那么这是。 这个步骤，最后，在解析的过程中，还会触发一些事件。 当DOM树解析完成之后，它会触发DOMContentLoaded的事件。 当所有的资源，包括的外部的CSS，包括图片这些都加载完成之后，会触发load事件这就是整个的过程。
大概你要把它说清楚的话，大概就是七八分钟、十分钟左右。 ，这个东西不要去背，就按照我刚才袁刚才说的那个流程，自己去理解。 有些东西现在还没有学，你可以。 比较模糊都没关系，只是大概知道这一步有这么一个步骤就行了。
那么你说的时候，你按照这个过程，慢慢的，按你自己用你自己的语言把它描述出来就行了。 有可能你描述不到百分之百，描述能不描述百分之七八十也非常不错了。 OK，这就是关于这一块的知识。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-network-master/frontend-interview-network-master/10. 跨域-JSONP/index.html`**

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
    <button>点击获取用户</button>
    <script>
      function callback(resp) {
        console.log(resp);
      }

      function request(url) {
        const script = document.createElement('script');
        script.src = url;
        script.onload = function () {
          script.remove();
        };
        document.body.appendChild(script);
      }

      document.querySelector('button').onclick = function () {
        request('http://localhost:8000/api/user');
      };
    </script>
  </body>
</html>
```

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

**`frontend-interview-network-master/frontend-interview-network-master/13. 文件下载/index.html`**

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
    <a data-res="thunder" href="http://localhost:8000/download/Wallpaper1.jpg">
      下载桌面壁纸1
    </a>
    <a data-res="thunder" href="http://localhost:8000/download/Wallpaper2.jpg">
      下载桌面壁纸2
    </a>

    <script>
      const links = document.querySelectorAll('[data-res=thunder]');
      for (const link of links) {
        const base64 = btoa(`AA${link.href}ZZ`);
        const href = `thunder://${base64}`;
        link.href = href;
      }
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

⬅️ 上一篇：[文件上传](/2026/12/05/duiyi/1752-interview-m06-011/) ｜ 下一篇：[文件下载](/2026/12/05/duiyi/1754-interview-m06-013/) ➡️ ｜ 返回模块 ｜ 所属合集
