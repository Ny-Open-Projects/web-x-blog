---
disableNunjucks: true
title: "web worker"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "05 浏览器"]
---

# web worker
> **合集**：笔面试专题 ｜ **模块**：05 浏览器 ｜ **阅读**：约 18 分钟 ｜ **篇目**：1741 / 2037

**导语**：浏览器面试题——**Web Worker**：单线程阻塞之痛、后台线程四特点、**new Worker / postMessage / onmessage / terminate** 快速入门、专用 vs 共享线程。

## 本篇路线

- 出现背景：同步阻塞
- 概述与特点
- 快速入门示例
- 停止与两类型
- 注意事项

## 正文

### 一、出现背景：同步阻塞

JS **单线程**：异步任务丢给异步处理模块还好，**同步代码一旦计算量巨大（while(true)）就会阻塞**——后面同步异步全部走不到，页面假死。

> **H5 的 Web Worker = 让 Web 应用具备后台处理能力、支持多线程**——把耗时计算交给另一个线程，充分利用**多核 CPU**。

### 二、概述与特点

Worker 本质是**加载一个 JS 文件**来跑复杂计算，不挂起主线程。特点：

- **postMessage / onmessage** 主线程与 worker 互发消息；
- worker 内可用 **importScripts** 加载其他脚本；
- **可用** setTimeout/setInterval/clear、ajax、navigator、JS 核心对象；
- **不能**：跨域加载 JS、**访问 DOM**（最关键限制！）；用 Worker 加载数据**不如 JSONP/ajax 高效**；
- 兼容性：连 IE10/11 都支持，一片绿。

属性方法速记：postMessage（发）、onmessage（收，事件）、**self**（本线程作用域）、importScripts（多脚本）。

### 三、快速入门示例

计数器页面（result 输出 + 开始/停止按钮）——**计数不在主线程做，交给 worker**：

```html
<script>
  let worker;
  startBtn.onclick = function () {
    worker = new Worker("worker.js");            // 创建线程（URL 可相对可绝对，同源即可）
    worker.onmessage = function (e) {            // 监听 worker 发回的消息
      document.querySelector("#result").innerHTML = e.data;
    };
  };
  stopBtn.onclick = function () {
    worker.terminate();                          // 终止线程
    worker = null;
  };
</script>
<!-- worker.js -->
let count = 0;
setInterval(() => { count++; postMessage(count); }, 1000);
```

主线程与 worker 两个线程**互不冲突**；e.data 是主要数据（事件对象还带其他信息）。

### 四、停止与两类型

- **worker.terminate()** 终止线程，引用置 null；
- **专用线程（new Worker）**：**只属于创建它的页面**，随页面关闭而结束；
- **共享线程（new SharedWorker）**：**多个页面共用一个线程**——之前讲跨标签页通信用的就是它。

### 五、注意事项

面试顺带讲的知识点；实际可做更复杂的应用（看真实需求）。核心记住：**Worker = 后台 JS 文件线程，postMessage/onmessage 通信，不能碰 DOM，terminate 终止；跨页面共享用 SharedWorker**。

## 本篇要点

- 背景：**同步大计算阻塞单线程** → Web Worker 多线程后台处理
- 特点：postMessage/onmessage、importScripts、可用定时器/ajax；**不能跨域加载 JS、不能访问 DOM**
- 入门：**new Worker("worker.js") → onmessage 收 e.data → terminate() 停**
- **专用线程随页面终结；SharedWorker 多页面共享**

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

， 好，本篇的话，下面分析这个 Webo Worker 。 这个的话，在上就前面讲那个跨标签页通信的时候，提到过一个这个 Shared Worker？ 我当时就说这个 Shared Worker 的话，它是 Webo Worker 的一种。 所以说这边的话，就把这个 Webo Worker 来介绍一下这个 Webo Worker 它出现的背景。
是什么？ 都知道的这个 JavaScript，它是不是它是一门这个单线程执行的这个语言？ 也就是说，浏览器里面只有一个线程来执行的这个代码。 那只有一个线程的话，就会有个问题，就如果的代码，就是如果全部都是同步的代码，因为知道 JavaScript 里面代码有同步有异步？
异步都还好，异步的话，它会扔给这个异步处理模块，异步处理模块来处理，处理完了之后，然后扔到队列里面。 ，异步都还好，关键是这个同步。 同步的话，你如果同步的某一段代码，非常的就是计算量非常的大，它就会出现什么？ 它就会出现阻塞，然后后面的代码就不会什么？
就不会执行。 看到没有？ 比如我这边举个例子，我这边写个死循环，while true死循环。 那只要你写这个，好完蛋了，后面所有的同步代码。
就全部被阻塞！ 应该说后面的话，无论同步还是异步，因为你这边一被阻塞，是不是后面都走不到后面去？ ？ 所以说 HTML 五的话，他就提出了一个什么？
他就提出了一个 Web Worker，这个的话就可以解决这个问题。 它干嘛？ ，下面分析 HTML 五的 Web Worker，可以让 Web 应用具备后台处理的能力。 它支持什么？
支持多线程处理，看到没有？ ，你以前的话，你是单线程，单线程只有一个线程来解释执行这个 JS 代码，那没办法，阻塞了就阻塞了？ 阻塞了就等着，那有什么办法？ 我就只有一个线程？
但现在的话有这个 Web Worker，那我就可以干嘛？ 我就可以支持多线程。 ，我可以把这个就比如说比较耗时的一些计算啊或者代码，我把它就是交给另外一个线程来处理，看到没有？ 因此的话，可以充分利用。
多核CPU带来的优势，这就是Web Worker，它解决什么问题啊然后这边的话就把这个Web Worker来介绍一下，分为这么几个点。
## 首先是这个概述，概述的话其实上面的话就介绍的差不多了哈
那第二个，第二个的话就是来看一个Web Worker的一个使用示例。 ，第三个，第三个就是使用Web Worker实现跨标签页通信。 这个部分的话，在前面讲那个跨标签页通信的时候。 是不是已经介绍过了？
说这个部分的话可以不看。 所以说这边，主要把这两个看一下。 OK，好，那一个来。 那首先是关于 Web Worker 的这个概述。
刚才也提到了 Web Worker 的话，它是一项什么？ 它是一项后台处理技术把这段话看一下。 在此之前，JavaScript 创建 Web 应用程序中，因为所有的处理都是单线程，如果某一个啊它执行的时间太长。 那干嘛？
那的程序界面就会长时间处于停止状态，因为它要去处理那段脚本嘛？ 如果你的等待时间超出一定限度，浏览器就会进入到假死状态。 可能现在没有遇到过假死了。 我记得我最早刚开始上网的时候，有些时候进入那个网页就直接就假死了，直接就假死了，就卡来不动了。
但现在的话，慢慢遇不到了。 现在有很多优化的手段为了解决这个问题，HTML 5 的话新增了一个 Web Worker API。 那使用这个 API，用户可以很容易的创建一个什么？ 后台运行的线程，看到没有？
后台运行的线程就是你之前的话，你处理这个 JavaScript 的是不是单线程？ 只有一个线程没关系，我现在给你创建个线程，看到没有？ 我给你创建个线程。 那这个线程被称之为什么？
称之为空调。 所以说，在前面我在讲那个跨标签页通信的时候，我就说，这儿要创建个worker，创建一个worker，什么意思？ 就是创建一个线程的意思，明白吧然后将什么？ 将这个耗费时间比较长的这个处理交给后台来执行，那你对于这个前台页面来讲的话，你那些不耗时的处理是不是直接处理就可以了？
因为那些处理的话它不耗时。 直接处理就行了！ 这个就是 Web Worker下面分析 Web Worker 有哪些特点？
## 首先，通过加载一个 JS 文件，到时候是不是要创建一个 Worker？
Worker 的话，它实际上就是一个什么？ 就是一个 JS 文件。 通过加载一个 JS 文件来进行大量复杂的计算，而不挂起主线这个主进程，也就是说它不会影响你的这个执行那个 JS 代码的那个线程。 不会影响的。
然后主线程和这个线程之间可以进行通信，怎么通信？
通过 post message 和 un message 来进行一个这个通信。 这边是通信，这边字还写错了？ 通信，通信好。
然后这边的话，可以在 worker 中通过这个 import script 来加载其他的这个 js 啊 js 代码，就是其其他的 js 脚本文件
然后可以使用 set timeout, clear timeout, 然后 set interval, clear interval 这些方法，可以发这个 AJAX 请求，可以访问 Navigator ，可以使用 JavaScript 的核心对象，这是它的一些特点啊
然后接下来的话，它也有一定的局限性，比如说不能跨域加载 JS，然后不能什么？
不能访问 DOM，这一点你一定要注意，这点你一定要注意，在 Worker 里面。 在的 worker 里面，它是不能够什么？ 不能访问这个 DOM 的，这点儿一定要注意，然后还有就是什么？ 使用这个 Web Worker 加载这个数据，没有这个 JSONP 和 Ajax 加载数据高效，这是它本身的一些局限性，这个注意一下就好了然后下面的话是关于这个 Web Worker 它的一个兼容性，目前来讲的话，基本就没有太大问题了？
你看连 IE，连这个这么弱的 IE。 IE十和IE十一它都支持，那基本上就没什么问题，是不是一片绿？ 形势大好。 OK，好，然后下面的话就是关于这边使用Web这个Web Worker之前啊一些属性和方法，下面分析。
这个其实之前接触过一些了，比如什么？ 比如这个Post Message是不是这个发送消息？ On Message干？ 是不是接收消息？
它是一个什么？ 它是个事件？ 这个是个事件，这个是一个。 方法，那这个 self self 的话表示本线程范围内的作用域。
然后还有一个是这个 import scripts，这个是什么？
这个就是你在这个 worker worker 内部，你如果要加载其他脚本，那你可以使用这个方法。 这边儿它可以接收好几个参数，就你如果要加载多个外部脚本，你可以使用这个方法。 OK，这是关于这个 Web Worker 一个简单的介绍然后完事儿之后，然后这边的话，就来看一个快速入门示例。 这边来看一个快速入门示例。
首先的话要使用这个 Web Worker ，方法非常简单，干嘛？ 你 new 一个 Web Worker 就可以了。 看到没有？ new 一个 Web Worker ，然后接下来干嘛？
传入一个 JS 文件，也就是说，比如说这里，这里，你看我这边的话是不是有一个这个 HTML，然后我这边的话有一个这个。 ，把这名字改一下，改成 worker 好一点儿？ 不要叫 work，叫 worker。 ，worker 的话，它本质就是一个什么？
是不是就是一个 js 文件然后接下来在这边，你这边 script，然后你在这里的话，你就 new new 一个 web worker。 web 我看这边是什么？ new 一个 worker，new 一个 worker。 看到没有？
你有一个 worker 就可以了。 你有一个 worker，然后这里的话传入什么？ 传入就是你这个 JS 文件当前目录下面的 worker 点 js。 那你就这样子，这个样子的话，它就创建了一个这个 worker，也就是说打开了一个新的线程，明白吧？
OK，好，然后继续。 ，这里传入的这个 URL ，可以是相对，也可以是绝对。 ，只要是相同的协议、主机和端口即即可。 OK，好，然后如如果想获取 worker 进程的返回值，你可以绑一个 on message 属性，这是不是前面介绍过的？
这个是个事件，相当于监听 message 事件？ 监听 message 事件啊这边的话就是啊 worker，也就是说这里这个的话，我说它是一个线程？ 它是个线程，它你把那个一些耗时的操作就交给他来执行。 它执行完了之后，如果有些结果它要返还回来，那干嘛？
在这个 HTML 里面，绑定一个 message 事件，监听这个 message 事件就可以了。
然后 worker 那边干嘛？
你猜都猜得到。 那 worker 里面的话，它是不是就是通过这个 post message？ 通过 post message 把这个数据给你返还出来啊然后接下来这里，当后台 worker 的 post message 方法调用时。 该事件，指的就是这个 message 事件，它就会触发，看到没有？
就会触发。 OK，好，这是它的一个基本使用那接下来这边下面分析一个基本的这个例子把这个例子把它写一下HTML 我这边就拿过来了。 格式化一下，HTML 这边啊有一个这个 p，然后接下来这边呢有一个 output，这边呢是 result，那接下来这边有两个 button。 一个是开始工作，一个是停止工作。
这边下面分析，就是这样子的。 这边计数，然后接下来这边呢是空的。 这边的话是什么？ 这边是这个 output，output，只不过它现在是空的。
然后两个按钮，一个开始工作，一个停止工作
OK，好，然后接下来的话我这边干嘛？ 我这边的话先获取一下两个按钮，这边 const 一个 start button 等于一个。 document.点 get element by id.这边 start btn.好，然后接下来的话，这边 stop btn. OK，好，把这个获取到，好获取到之后，然后接下来的话，这边 let一个 worker。 这个是什么？
这个的话就是用于存储。 用于存储这个 worker 进程啊然后接下来下一步下一步的话，这边给它绑定一个按钮，不，呸，我在说啥？ 给它绑定一个事件，绑定一个这个 click 事件，等于一个 function也就是说，当用户点击这个开始工作的时候？ 点击的时候，那这样这边要做什么事情？
这边要做计数，要做计数。 有的说这个计数还不简单吗？ 创建一个变量，这个变量，然后接下来不停的这个搞一个这个 set interval？ set interval，然后接下来一直计数，计了之后，然后把这个值，然后接下来渲染到这儿，这个很简单。
但是现在要做的是什么？ 我不在我这边来计数，我干嘛？ 我让 worker 来计数，看到没有？ 我让 worker 来做，worker 做了之后，他把这个值。
返回给我，看到没有？ ，那我这边怎么办？ 那我这边的话，就首先 worker 等于个 new worker，然后把什么？ 把这个你的这个 worker worker 点 js 是不是传进去？
首先的话，创建一个这个 worker，创建一个 worker 之后，然后接下来的话，这个 worker，然后就监听什么？
监听 message。 message事件，好，然后接下来的话这边 function，好，然后接下来的话这边接收传递过来的这个内容，那这边的话也不着急，一步来，首先干嘛？ 把它打印出来？ 把它打印出来，OK，好，然后接下来的话这边创建了 worker，那接下来的话在这边 worker 这边就要写代码，好，这边的话其实就和你普通的 JS 是一样的，知道吧？
比如说我这边 let 一个，count 等于个从零开始，然后接下来的话我这边，set timeout，好，这边的话就用 set interval，set interval，然后接下来这边是你要做的事情？
然后每隔一秒钟做这个事情，那我要做什么事情？
我这边的话每隔一秒钟。 我这边的话就 i 加加一下，啊不是 i 加加 count 加加一下，加加了之后，然后接下来的话我这边调用 post message，post message 我把你的这个 count 给你传递过去，啊我把这个给你传递过去，然后接下来就会触发什么？ 是不是就会触发这个 message 事件？
然后接下来是不是到达这里？
然后我把它是不是打印出来？
看到没有然后接下来完事儿之后，然后每隔一秒，OK 就完了。 ，就完了。 Worker就做这个事情，就做这个事情然后接下来的话，我这边保存一下。 保存了之后，然后过来搂一眼啊开始工作。
看到没有？ 看到没有？ 这边data一二三四五六，看到没有？ 是不是拿到了？
Message event就拿到了。 当然，它还有一些其他的信息。 但主要什么？ 主要data？
主要data。 OK，好，拿到这个data之后，这边干嘛？ 这边就可以设置一下这边的话就是这个result？ 那这边的话就是document点query selector，然后井号result设置什么？
设置它的inner HTML等于一个events点点data保存，保存了之后，然后接下来的话这边重新来。 开始工作，看到没有？ 这边计数是不是就开始了？ 当然这个功能本身没什么，功能本身没什么。
但是这边演示的是什么？ 这边的话是把这个工作交给谁？ 是不是交给这个 worker 来做的？ 交给这个 worker 来做的。
worker 做了之后，然后接下来他把这个干嘛？ 他把这个结果通过 post message 是不是返回给的主线程？ 两个线程之间是。 不冲突的，不冲突的，明白吧？
OK，好，然后这个是开始，然后接下来还有个停止。 停止的话，然后这边的话也给它绑定一个时间。 点 on click 等于一个 function然后接下来要停止，也就是说我这边 worker ，我接下来的话我要把这个线程我要把它停掉，怎么做？ ，很简单，这边的话 worker 调一个方法。
这个方法叫做什么？ 叫做这个 terminate。 看到没有？ 调这个方法 terminate。
terminate 就是这个终止的意思。
然后接下来的话，把这个 worker 复制为 long 啊
OK，把它清空就完事儿了下面分析好不好使啊开始工作这边是不是开始计数？ 开始计数然后停止。 是不是就 OK 了？ 就 OK 了，看到没有？
这就是这个一个 Web Worker 一个快速入门的这个示例。 当然代码的话也在这边，也在这边。 OK，好，然后后面的话是使用 Web Worker 实现跨标签页通信。 这个的话，之前在讲这个跨标签页通信的时候，代码是写过的？
那这边呢就简单介绍一下，就是 Web Worker 的话，它分为两种类型。 你注意，它分为两种类型，哪两种类型？ 一个是专用线程，就刚才那个，刚才那个就是专用线程。 什么意思？
就你这边一个页面？ 一个页面你这边是不是 new 了一个 worker？ new 了一个 worker，是不是创建了个线程？ 这里不应该叫进程，这边是线程，线程。
你这边的话就是创建了个线程，那这个线程的话是我这个页面专用的，明白吧？ 我回头的话，我比如说再创建一个 html。 再创建一个 HTML，我再 new 一个 worker，那 new 出来的那个 worker 就是新的 HTML 页面专用的，就这个意思？ 就这个意思。
那它除了这个专用的，还有什么？ 还有共享线程，共享线程 shared web worker，那就是什么？ 那就是你这个几个这个页面创建出来的这个线程，他们是共用的，是共用的，就这个意思，看到没有？ 这边下面分析。
这边的话，这个专用线程，随当前页面的关闭而结束。 这意味着专用线程只能被创建它的页面访问，看到没有？ 只能被创建它的页面访问。 而这个与之相对的是这个共享线程，它是什么？
它是同时有多个页面线程连接。 你看前面做了一个跨标签页通信，那是不是就是要多个页面共享一个线程？ 那个时候肯定得创建什么？ 创建这个共享线程。
所以这边的话就不再是 new Web，就是不再是 new Worker了，而是 new 一个什么？ new 一个 shared Worker，明白吧？ new 一个 shared Worker，OK，好，然后这儿下面的代码的话，就是那个前面讲的跨标签页通信的那个代码，这个就不说了，这就是关于这个 Web Worker，但我这边的话只是简单介绍了一下而已，明白不？ 你回头的话，你完全可以使用这个 Web Worker 做一些更复杂的这个应用。
这个的话就看你这个在工作当中一个真实的需求了。 ，这边呢是因为讲面试题，啊讲面试题的话，顺带就把这个知识点讲一讲。 ，好，这就是关于这个 Web Worker，啊下来的话可以再看一看，本篇就先到这里，再见。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-browser-master/frontend-interview-browser-master/18. Web Worker/web worker课堂代码/index.html`**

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
    <p>计数：<output id="result"></output></p>
    <button id="startBtn">开始工作</button>
    <button id="stopBtn">停止工作</button>
    <script>
        const startBtn = document.getElementById("startBtn");
        const stopBtn = document.getElementById("stopBtn");
        let worker; // 用于存储 worker 线程
        startBtn.onclick = function(){
            worker = new Worker('worker.js');
            worker.onmessage = function(event){
                document.querySelector("#result").innerHTML = event.data;
            }
        }
        stopBtn.onclick = function(){
            worker.terminate();
            worker = null;
        }
    </script>
</body>

</html>
```

**`frontend-interview-browser-master/frontend-interview-browser-master/13. SharedWorker实现跨标签页通信/课堂代码/index.html`**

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
    <input type="text" name="" id="content">
    <button id="btn">发送信息</button>
    <script>
        const content = document.querySelector('#content');
        const btn = document.querySelector('#btn');

        // 创建一个 worker
        const worker = new SharedWorker('worker.js');

        btn.onclick = function(){
            worker.port.postMessage(content.value);
        }
    </script>
</body>

</html>
```

**`frontend-interview-browser-master/frontend-interview-browser-master/11. ServiceWorker实现跨标签页通信/课堂代码/index.html`**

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
    <input type="text" name="" id="content">
    <button id="btn">发送数据</button>
    <script>

        const conetnt = document.querySelector("#content");

        // 注册 service worker
        navigator.serviceWorker.register('sw.js')
            .then(()=>{
                console.log("service worker 注册成功");
            });
        btn.onclick = function(){
            navigator.serviceWorker.controller.postMessage({
                value : content.value
            })
        }
    </script>
</body>

</html>
```

**`frontend-interview-browser-master/frontend-interview-browser-master/13. SharedWorker实现跨标签页通信/课堂代码/index2.html`**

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
        const worker = new SharedWorker("worker.js");
        worker.port.start();
        worker.port.onmessage = function(e){
            if(e.data){
                console.log(`来自 worker 的数据：`,e.data);
            }
        }
        setInterval(function(){
            worker.port.postMessage("get");
        },1000)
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

## 相关资料

- 浏览器的渲染流程.md
- 浏览器的组成部分.md
- 浏览器离线存储概述.md
- 浏览器缓存.md
- web worker.md
- 笔记.md
- web worker.md
- [settings.json](../../materials/frontend-interview-browser-master_frontend-interview-browser-master_08.%20%E6%B5%8F%E8%A7%88%E5%99%A8%E7%9A%84%E7%BC%93%E5%AD%98_%E6%B5%8F%E8%A7%88%E5%99%A8%E7%BC%93%E5%AD%98Demo_.vscode_settings~d73a1d61.json)
- [settings.json](../../materials/frontend-interview-browser-master_frontend-interview-browser-master_08.%20%E6%B5%8F%E8%A7%88%E5%99%A8%E7%9A%84%E7%BC%93%E5%AD%98_%E6%B5%8F%E8%A7%88%E5%99%A8%E7%BC%93%E5%AD%98Demo_.vscode_settings~d73a1d61.json)
- [settings.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_frontend-interview-browser-master_frontend-interview-browser-master_18.%20Web%20Worker_web%20worker%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_.vscode_settings~523378a6.json)
- 2022.07.14__浏览器和网络知识笔面试学习指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[Websocket实现跨标签页通信](/2026/12/05/duiyi/1740-interview-m05-017/) ｜ 下一篇：[五层网络模型](/2026/12/05/duiyi/1742-interview-m06-001/) ➡️ ｜ 返回模块 ｜ 所属合集
