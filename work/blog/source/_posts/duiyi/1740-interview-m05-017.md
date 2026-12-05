---
disableNunjucks: true
title: "Websocket实现跨标签页通信"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "05 浏览器"]
---

# Websocket实现跨标签页通信
> **合集**：笔面试专题 ｜ **模块**：05 浏览器 ｜ **阅读**：约 19 分钟 ｜ **篇目**：1740 / 2037

**导语**：跨标签页通信收官——**WebSocket 方案**：ws 库建服务器中转，页面 A 发消息、服务器推给页面 B；2008 诞生 2011 成国际标准。

## 本篇路线

- WebSocket 的主动推送
- 服务器：connection/message/close
- 客户端：new WebSocket + send
- 接收方：onmessage 渲染
- 在线人数与生命周期

## 正文

### 一、WebSocket 的主动推送

**2008 年诞生、2011 年成国际标准，现代浏览器全支持**。最大特点：**服务器可以主动向客户端推送数据**——以前只能轮询（前端反复发请求），之前几种跨标签页方案都是轮询思路。npm 装个 **ws** 包（WebSocket 简写）即可搭服务。

### 二、服务器：connection/message/close

```javascript
const WebSocketServer = require("ws").Server;
const wss = new WebSocketServer({ port: 3000 });
const clients = [];                              // 保存所有客户端连接实例

wss.on("connection", (client) => {               // 客户端连上时触发
  clients.push(client);
  console.log(`当前 ${clients.length} 个客户端在线`);
  client.on("message", (msg) => {                // 收到某客户端消息
    console.log("收到的消息为：" + msg);
    for (const c of clients) {                   // 推给其他所有客户端
      if (c !== client) c.send(msg.toString());  // 排除自己！
    }
  });
  client.on("close", () => {                     // 断开（关标签页/刷新）
    const idx = clients.indexOf(client);
    clients.splice(idx, 1);                      // 从数组移除
    console.log(`当前 ${clients.length} 个客户端在线`);
  });
});
console.log("WebSocket 服务器已启动");
// node server.js 启动
```

### 三、客户端：new WebSocket + send

index.html（发送方）：**协议不再是 http 而是 ws**：

```javascript
const ws = new WebSocket("ws://localhost:3000");
sendBtn.onclick = function () {
  if (msg.value.trim() !== "") {
    ws.send(msg.value.trim());      // 发给服务器 → 触发服务器 message
  }
};
window.onbeforeunload = () => ws.close();   // 关窗/刷新时断开连接
```

### 四、接收方：onmessage 渲染

index2.html 同样先建连接，然后：

```javascript
ws.onopen = function () { /* 连接建立成功 */ };
ws.onmessage = function (e) {         // 服务器推数据过来时触发
  const p = document.createElement("p");
  p.innerHTML = `第${count}次收到消息：${e.data}`;
  document.body.appendChild(p);
  count++;
};
window.onbeforeunload = () => ws.close();
```

实测：页面 A 发"你好"/"hello"/"123"，页面 B 逐条收到；服务器控制台同步打印（收到消息也 log）。**用它做个双标签页聊天室完全可以**。

### 五、在线人数与生命周期

刷新页面 = **断开（触发 close、数组移除、人数-1）→ 重新连接（触发 connection、人数+1）**；直接关标签页 = 只触发 close，人数减少。至此跨标签页通信系列完结——本系列 demo 只演示"用该技术实现通信"，技术本身的深入（WebSocket/Service Worker 各有专章）另讲。

## 本篇要点

- **WebSocket：服务器主动推送**（替代轮询）；ws:// 协议、**ws 库**
- 服务器三事件：**connection（存实例）/ message（转发给除自己外的 clients）/ close（splice 移除）**
- 客户端：**new WebSocket("ws://…")**、**send() 发**、**onmessage 收**、**beforeunload 里 close**
- 刷新 = 断开+重连；**用它可以做双页聊天室**

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本篇的话，下面分析，通过这个 Web Socket 来实现这个跨标签页的通信Web Socket 的话，它是在 2008 年诞生，2011 年成为这个国际标准。
然后现在所有浏览器都已经支持了
那这个 Web Socket 它最大的特点是什么？ 它最大的特点就是服务器可以主动的向客户端推送这个数据，以前的话这个是做不到的。 以前的话，比如说我想实时的，就是看到一些数据的更新，比如说，最常见的就是比如股票？ 股票的话，我要看到那个股票的它的那个市值，或者说那个K线图实时的这个更新。
那以前得干嘛？ 以前的话得通过轮询的方式，我一遍的去发请求，请求服务器，然后服务器把这个更新的值然后返还回来，就像前面一样，前面介绍那个跨标签页通信的时候。 好几种方案是不是都是通过这种轮询的方式？ ？
那后面的话有了这个 WebSocket，有了 WebSocket 之后，它最大的特点就是，它可以主动的推送数据给客户端，明白吧？ ，好，这个 WebSocket 的话，后面在讲这个网络的时候，袁在讲网络的时候讲了这个 WebSocket 的，这个的话可以去看一看。 那这边呢就直接看一下这个 WebSocket 如何实现跨标签页的这个通信。 ，好，我这边的话，首先有一个项目文件夹，好，这边呢需要装一个这个库，这边先把的项目目录初始化一下，这边 npm init -y 把它初始化一下，初始化完了之后，然后接下来安装一个叫做 ws，就是 Web Socket 它的一个简写，这个是 npm 上面的一个包，把这个装一下，这个不大。
一会儿就装好了装完了之后，然后接下来下一步，下一步的话，就需要创建一个服务器文件，这边的话 server 点 js 服务器文件在这个服务器文件里面，干嘛？ 创建一个服务器。 创建一个服务器之后，然后接下来的话，其回头那个页面发送消息发送给这个服务器，那这个服务器又把消息干嘛？ 推送给其他页面。
推送给其他页面。 这边的话，新建两个文件，一个是 index.html，另外一个的话是 index 二点 html把这两个页面创建好，创建好之后，然后接下来的话，一会儿这个页面这个页面的话发这个数据就会发送给这个 server 点 js，然后这个 server 点 js 的话，它就会把数据推送给什么？ 推送给其他的页面。 Okay,好，那这边，来开始，来开始来写。
首先的话，这边，这边的话，一个 Web Socket Web Socket Server 等于一个 require WS 点这个 Server 啊先创建一个这个 Web Socket Server 类型啊
## 首先，首先获取到一个这个微波 socket 微波 socket server 实例
OK，好，获取到之后，然后接下来的话，指定监听的这个端口号，这边上应该是六六一个这个微波 socket server。 ，这个的话就是创建这个 Web Socket 这个服务器，创建 Web Socket 服务器，也就是说你这边拿出来的是一个什么？ 是一个类？ 应该是获取到一个这个类那接下来这边把它 new 一下，new 一下之后，然后接下来这边传入一个对象，这边的话这个 port port 的话给一个，你随便给。
给一个，比如说三零，给个三千然后接下来的话，这边保存一下服务器的实力，WSS保存一下完事儿之后，然后接下来的话，这边创建一个 clients 等于一个数组，这个数组用来干什么？ 这个数组用来保存，该数组用于保存所有的。 所有的这个客户端、客户端、客户端连接实例，因为一会儿是不是会有各种各样的客户端？ 这边有两个页面，这个页面会去连接这个服务器，这个页面是不是也会去连接这个服务器？
那每建立一个连接，它就会有个连接实例，那就把这个连接实例放到这个数组里面，OK然后接下来的话，下一步，下一步的话，WSS，然后接下来给它绑定一个什么事件？ 绑定一个 connection 事件，连接，连接了之后，然后接下来的话，这边 function，当这个客户端连接上的这个 Web Socket 这个 server 的时候，就会自动的触发 connection 事件我这边写一下，当客户端连接上。 微波 socket，微波 socket 这个服务器的时候，然后就会自动就会自动创建什么？ ，不是自动，就是就会触发 connection 事件，然后该客户端的实例就会。
传入此回调函数，OK那这边，就来接收一下这边 client 接收接受了之后，然后接下来的话，把它干嘛？ 把它保存到的这个数组里面，点 push client 。 这边的话就是将当前客户端连接实例。
然后保存到保存到数组里面，看到没有保存到数组里面之后，然后接下来的话，这边打印一下 console 点 log，就当前用这个吧
当前有多少个？ 是不是就是应该是 clients，它是个数组？
然后点 length
各客户端，客户端在线。 OK，这是第一步然后接下来，接下来的话，我给这个 client client 是不是这个客户端的这个连接实例然后接下来给每一个客户端的连接实例，给客户端给传入进来的客户端连接实例。 实例绑定一个什么？ 绑定一个 message 事件，绑定一个 message 事件。
那回头的话，我这边的话，我这个 Web Socket 在主动推送数据的时候，那客户端的那边，我监听这个 message 事件，是不是就可以接受到这个数据？ ，好，那这边给它绑定一下。 这边的话，on message绑定一个message事件，然后接下来的话，这边function好，然后接下来这边的话，msg就是收到的这个消息然后接下来的话，这边console点log收到的消息，收到的消息为，然后。 这边的话，加上一个 msg， OK，好，然后接下来的话，这边，收到了这个消息之后，然后下一步，下一步的话，我要把这个消息推送给其他所有的这个客户端。
接下来，接下来需要将什么？
将接收到的消息推送给其他。 所有的客户端那我接接下来这边就干嘛？ 我这边就通过 for of 来进行遍历，y 一个 c of 这个 clients，OK，好，然后接下来的话，这边的话，你要把自己排除一下，说这边的话，if c 不等于不等于这个 clients client ，不等于这个 client，因为 client 是当前传入的这个。 如果不等于这个 client，那这边的话就干嘛？
调用这个 send 的方法，send 的方法好，把这个数据把它传递过去？ 这边把它转一下，to string，把它转一下，把它传递过去。 OK，好，这个的话就是这个 message 实现。 这边，再把它看一下这边再来回顾一下，就是这边的话，是不是它会传入一个当前客户端的这个连接实例？
然后接下来给当前客户端连接实例绑定了一个什么？
绑定了一个 message 事件。 那回头我这个客户端，客户端的话可以向什么？ 向服务器，向的服务器是发送数据？ 发送数据，发送数据的话就会触发这个 message 事件，看到没有？
触发 message 事件，就拿到你这个客户端，比如这个客户端传的数据，然后接下来过来，过来的话我通过。 触发 message 事件，我就拿到了。 拿到之后，然后接下来去遍历所有的这个客户端连接，因为全部都是存在这个 clients 数组里面的？
然后去遍历，遍历的话，然后把自己排除，然后接下来给其他的这个客户端连接实例进行一个发送这个数据，就把这个数据推送过去了
看到没有？ 就推送过去了！ 这边呢就是这个 message 事件然后接下来的话，这边的话，然后还绑定了一个什么？ 还绑定了一个这个 close 事件，client 点 on，绑定了一个 close 事件然后接下来当这个用户关闭的时候，比如他把标签页关闭了，关闭了之后，然后接下来就应该把这个客户端连接从这个数组里面干嘛？
是从这个数组里面是不是删除掉？ 那接下来首先我这边找一下，把它的下标找到。 那这边呢就是 clients。 点 index of，然后这个 this？
这边，首先把这个 client client 是当前的这个连接，然后找到它在 clients 里面的这个下标，然后接下来干嘛？
接下来从这个 client 词里面，然后通过这个 splice 把它删除掉
看到没有？ 把它删除掉，删除掉之后，然后接下来这边 console 点 log。 ，当前的话有多少个在线？ 就这句话，就重新显示一下，当前有多少个在线？
看到没有？ 那这个服务器就写好了。 这边加一句话，这边加一句 console 点 log 。 这边的话，web socket web socket 服务器已经启动。
OK，这服务器就写好了。 ，好，那这边保存一下，保存了之后，然后接下来这边把这个终端打开，打开之后，然后接下来你这边你可以运行一下，这边的话 load server 点 js，看到没有？ Web Socket 服务器已启动，它就启动了启动之后，然后接下来的话在这边 index 这边，好，来写这边，这边的话就负责干嘛？ 这边就负责，说发送消息那这边，这个是的页面一，这个是页面一然后这里的话，首先写一个 input text，然后它有一个 id，id 的话是 msg，OK，这是输入这个内容的然后接下来这边 button button 的话有个 ID send这边呢是发送信息。
OK，好，然后接下来这边 script。 那首先第一步建立什么？ 建立 WebSocket 这个连接。 建立 WebSocket 连接，那怎么建立？
这边挖一个 WS 等于个什么？ New。 Web socket. New Web socket. 好，那这里的话，六了这个 Web socket。
然后接下来的话，这边的话需要传入你这个服务器的这个地址啊
你注意这边的话就不再是 HTTP 了，因为这边不是使用了 HTTP 协议，而是 Web socket。 Web socket 的话，它是 WS 啊冒号斜杠然后这边呢是 local host。 冒号，刚才是多少？ 刚才端口号是不是三千？
所以这边呢是三千。 OK，好，这边呢就创建了一个客户端和服务器端的 WebSocket 连接。 OK，好，然后接下来给这个 send，这边的话 send，首先获取一下动物节点，等于一个 query selector，然后井号 send然后给这个肾的绑定一个点击事件，等于一个 function 啊当这个点击的时候，然后接下来这边判断一下 if，好，把这个 msg 也拿一下，这边 msg msg ，拿一下，判断一下 if msg 点这个 value，然后接下来点这个 trim。
然后不等于空，那说明是不是用户输入的内容输入内容之后，那我这边就干嘛？
这边，ws 点 send 调 send 方法，然后接下来把这个 msg 点这个 value ，然后把它去一下左右的空格，把它传递过去。 传递过去，也就是说用户输入的内容就会传递到服务器端。 服务器端怎么知道有东西过来了？ 你这边是不是刚才绑定了一个 message 事件？
你那边一发消息，我这边的话 message 事件就会触发，触发之后，然后这样我这边就会收到你发送过来的消息然后接下来的话，我就会推送给其他的客户端，就除开你自己的这个连接，推送给其他的客户端连接。 OK，好，这是这个发送除此之外的话，这边我还绑定了一个。 Window点这个 on before on这个load，就是这个，你窗口关闭的时候或者刷新的时候然后接下来这边干嘛？ 这边的话，把这个Web Socket连接把它关闭掉，调这个close事件。
这边就是关闭窗口的时候，关闭窗口或者窗口刷新的时候，然后要干嘛？ 要关闭当前的这个微波 socket 连接？ 把这个微波 socket 连接把它关闭掉这个的话就是第一个 index 点 h 文件然后接下来的话，在这里，在这边，好这边的话，然后一会儿这边在 index 这边发送消息，消息的话会到这个服务器，那服务器的话会把消息又推送给 index 二。 那这边把 index 二，把它写一下这里的话就直接 script script，然后接下来首先，很多和这边是一样的。
## 首先的话，这边的话，建立 WebSocket 连接，这个呢是一样的，我就直接复制过来？
先建立连接，建立了连接之后，然后这样我这边，y 个 count 等于一，这个的话用于计数。 用于计数，用于计数完事儿之后，然后接下来这边 WS 它有一个什么？ 它有一个这个 open 方法，啊 open 这个事件。 当你这边建立了连接之后，它就会触发这个 open 事件在这个 open 事件里面，干嘛呢这边的话事件对象放在这儿然后在这里的话，写一个 message。
message事件等于一个function，好，这边event其实没有必要拿，这边event，OK，这个message什么时候会触发？ 就是你这边server的时候，你这边是不是在发送？ 你这边在send发送send发送的话，那接下来index二这边的话就会触发这个message这个事件，OK，好，触发了之后，然后接下来这边就可以拿到数据。 ！
当我这边为了更好看一点，我这边创建一个DOM节点，等于一个document点create create element，创建一个什么？ 创建一个p元素。 ，然后接下来这边o p o p就等于个什么？ o p点inner h t m l等于一个，这是，就是这是第几次？
第。 count是接收到消息，然后消息的内容是什么？ 消息的内容就是这边的话，event 点 data？
然后接下来把这个把这个 p 就这个段落，把它添加到玻璃上面，append child，把它添加上去啊
添加过去之后，然后像这边的话。 count 加加，看到没有完事儿之后，然后接下来你也要在干嘛？ 也要在这个关闭窗口或者刷新窗口的时候，把这个链接把它关闭掉。 所以这边要把这个代码复制过来。
OK，好，这边的话两个客户端连接就写好了。 写好之后，然后接下来这边啊保存，保存了之后，然后接下来这边下面分析。 ，这里的话，首先 open with live server，打开这边一打开，你看这边是不是当前有一个客户端在线把这个放到这里来，说当前有一个客户端在线那接下来这边打开第二个链接。 OK，你看当前是不是有两个客户端在线？
也就是说，两个页面，这个页面和这个页面都连接上了什么？ 都连接上了的这个 Webrtc 服务器，OK，好，然后接下来这边的话，我输入个你好。 当我点击发送信息的时候，点击发送信息的时候，这边是不是在这里？ 他这边呢就会向服务器发送这个信息。
发送这个信息的话，然后接下来的话，这边你给这个当前的客户端连接是绑了 message 实现，他是不是就会收到你的这个信息？ 收到你的信息，然后现在他就会把这个信息推送给是不是其他的客户端连接？ 就除开自己以外的其他的客户端连接。 那这边的话，这个 index 二，我这边的话就通过这个 message 绑定了 message 事件。
你服务器给我发消息的时候，我这边是不是就会触发 message 事件？ 我就收到了，我就收到了那这边来试一下，这边把它拿过来。
然后，接下来这边点击发送，看到没有？
这里是不第一次收到“你好”？
然后接下我这边“hello”，走，第二次收到是不“hello”？
一二三，一二三，发送，是收到一二三，一二三？ ，这边也打印了，这边打印是因为在哪个位置应该是打印了的？ 这里在这里是不是打印的？ 所以这里也有然后接下来一旦我把这个客户端连接，我比如说刷新，你看当前有一个客户端在线，当前有两个客户端在线，为什么就是这边又又显示了一个，又显示两个？
因为当我刷新的时候，它是不是要断开？ 它要断开，断开的话，它就会触发这个 close，然后接下来这边它就会从这个数组里面是不是把当前的这个页面的客户端连接把它删除掉？ 所以它就只剩一个了。 那后面的话，因为你是刷新，刷新的话，它相当于重新打开了这个页面。
那接下来他又会干嘛？ 是不是又会，是不是又会重新建立连接？ 建立连接的话，那接下来这边是不是又会触发 connection 事件？ 所以这边呢就是有两个客户端在线，看到没有你这边呢可以就是输入，这边是一样的那你这边，你如果把它关闭掉，比如我现在呢我把这个页面关闭了，关闭了，你看这边是不是就只有一个客户端了？
就只有这一个客户端连接了。 看到没有？ 这个的话就是一个 Web Socket 的这个示例。 通过这个 Web Socket 实现了这个跨页面的，就是跨标签页的通信。
看到没有？ 相当有意思！ 回头的话，这个你用这个 Web Socket 可以做一个这个聊天室？ 两个标签页之间，然后进行一个这个聊天，是完全可以做？
完全可以做啊这就是关于这个。 如何使用微波 socket 来实现跨标签页的通信？ ，好，那至此的话，整个这个跨标签页的这个通信就介绍完了。 这边回顾一下，首先，第一节介绍了就是什么是跨标签页通信，简单介绍了一下。
然后后面的话，是不是就是这边每一种方案都写了个 demo？
都写了个 demo 。 当我一开始讲的时候，我就说过，在写这个就是写这个 demo 的时候。 不会针对这个知识点本身进行这个太深入的这个介绍，你如果比如说你要看这个 Web Socket 相关的这个，那你就是应该是，就是你想了解这个 Web Socket 相关的这个技术，那你应该去看这个 Web Socket 相关的这个？ ，你想了解这个，比如说，比如说这个 Service Worker，那你就应该去看这个 Service Worker 相关的这个，这边的话不做这个技。
这个技术本身的具体介绍，只是使用这个技术来实现这个跨标签页的这个通信，？ OK，好，本篇的话就先到这里，好，再见。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-browser-master/frontend-interview-browser-master/17. Websocket实现跨标签页通信/课堂代码/server.js`**

```javascript

// 首先获取到一个 WebSocketServer 类
var WebSocketServer = require("ws").Server;

// 创建 WebSocket 服务器
var wss = new WebSocketServer({
    port : 3000
})

// 该数组用于保存所有的客户端连接实例
var clients = [];

// 当客户端连接上 WebSocket 服务器的时候
// 就会触发 connection 事件，该客户端的实例就会传入此回调函数
wss.on("connection", function(client){
    // 将当前客户端连接实例保存到数组里面
    clients.push(client);
    console.log(`当前有${clients.length}个客户端在线...`);

    // 给传入进来的客户端连接实例绑定一个 message 事件
    client.on('message', function(msg){
        console.log("收到的消息为：" + msg);
        // 接下来需要将接收到的消息推送给其他所有的客户端
        for(var c of clients){
            if(c !== client){
                c.send(msg.toString());
            }
        }
    })

    client.on('close',function(){
        var index = clients.indexOf(this);
        clients.splice(index, 1);
        console.log(`当前有${clients.length}个客户端在线...`);
    })
})

console.log("Web Socket 服务器已经启动....");
```

**`frontend-interview-browser-master/frontend-interview-browser-master/17. Websocket实现跨标签页通信/课堂代码/index.html`**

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
    <input type="text" name="" id="msg">
    <button id="send">发送信息</button>
    <script>
        // 建立 websocket 连接
        var ws = new WebSocket("ws://localhost:3000");
        var send = document.querySelector("#send");
        var msg = document.querySelector("#msg");
        send.onclick = function(){
            if(msg.value.trim() !== ""){
                ws.send(msg.value.trim());
            }
        }
        // 关闭窗口或者窗口刷新的时候
        // 要关闭当前的 websocket 连接
        window.onbeforeunload = function(){
            ws.close();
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
- 浏览器的组成部分.md
- 浏览器离线存储概述.md
- 浏览器缓存.md
- 跨标签页通信.md
- 笔记.md
- [settings.json](../../materials/frontend-interview-browser-master_frontend-interview-browser-master_08.%20%E6%B5%8F%E8%A7%88%E5%99%A8%E7%9A%84%E7%BC%93%E5%AD%98_%E6%B5%8F%E8%A7%88%E5%99%A8%E7%BC%93%E5%AD%98Demo_.vscode_settings~d73a1d61.json)
- [settings.json](../../materials/frontend-interview-browser-master_frontend-interview-browser-master_08.%20%E6%B5%8F%E8%A7%88%E5%99%A8%E7%9A%84%E7%BC%93%E5%AD%98_%E6%B5%8F%E8%A7%88%E5%99%A8%E7%BC%93%E5%AD%98Demo_.vscode_settings~d73a1d61.json)
- [settings.json](../../materials/frontend-interview-browser-master_frontend-interview-browser-master_10.%20BroadCast%E5%AE%9E%E7%8E%B0%E8%B7%A8%E6%A0%87%E7%AD%BE%E9%A1%B5%E9%80%9A%E4%BF%A1_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_.vscode_settings~2758c938.json)
- [settings.json](../../materials/frontend-interview-browser-master_frontend-interview-browser-master_11.%20ServiceWorker%E5%AE%9E%E7%8E%B0%E8%B7%A8%E6%A0%87%E7%AD%BE%E9%A1%B5%E9%80%9A%E4%BF%A1_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_.vscode_settings~15a20ca7.json)
- [settings.json](../../materials/frontend-interview-browser-master_frontend-interview-browser-master_12.%20storage%E5%AE%9E%E7%8E%B0%E8%B7%A8%E6%A0%87%E7%AD%BE%E9%A1%B5%E9%80%9A%E4%BF%A1_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_.vscode_settings~e37b3116.json)
- [settings.json](../../materials/frontend-interview-browser-master_frontend-interview-browser-master_13.%20SharedWorker%E5%AE%9E%E7%8E%B0%E8%B7%A8%E6%A0%87%E7%AD%BE%E9%A1%B5%E9%80%9A%E4%BF%A1_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_.vscode_settings~cfcf976e.json)
- [settings.json](../../materials/frontend-interview-browser-master_frontend-interview-browser-master_14.%20IndexedDB%E5%AE%9E%E7%8E%B0%E8%B7%A8%E6%A0%87%E7%AD%BE%E9%A1%B5%E9%80%9A%E4%BF%A1_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_.vscode_settings~42431ec3.json)
- [settings.json](../../materials/frontend-interview-browser-master_frontend-interview-browser-master_15.%20cookie%E5%AE%9E%E7%8E%B0%E8%B7%A8%E6%A0%87%E7%AD%BE%E9%A1%B5%E9%80%9A%E4%BF%A1_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_.vscode_settings~f9bf5a60.json)
- [settings.json](../../materials/frontend-interview-browser-master_frontend-interview-browser-master_16.%20postMessage%E5%AE%9E%E7%8E%B0%E8%B7%A8%E6%A0%87%E7%AD%BE%E9%A1%B5%E9%80%9A%E4%BF%A1_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_.vscode_settings~deed8b70.json)
- [settings.json](../../materials/frontend-interview-browser-master_frontend-interview-browser-master_17.%20Websocket%E5%AE%9E%E7%8E%B0%E8%B7%A8%E6%A0%87%E7%AD%BE%E9%A1%B5%E9%80%9A%E4%BF%A1_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_.vscode_settings~d9c26ec7.json)
- [package-lock.json](../../materials/frontend-interview-browser-master_frontend-interview-browser-master_17.%20Websocket%E5%AE%9E%E7%8E%B0%E8%B7%A8%E6%A0%87%E7%AD%BE%E9%A1%B5%E9%80%9A%E4%BF%A1_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_package-lock~ad8afb24.json)
- [package.json](../../materials/frontend-interview-browser-master_frontend-interview-browser-master_17.%20Websocket%E5%AE%9E%E7%8E%B0%E8%B7%A8%E6%A0%87%E7%AD%BE%E9%A1%B5%E9%80%9A%E4%BF%A1_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_package~a27b6c2b.json)
- [settings.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_frontend-interview-browser-master_frontend-interview-browser-master_17.%20Websocket%E5%AE%9E%E7%8E%B0%E8%B7%A8%E6%A0%87%E7%AD%BE%E9%A1%B5%E9%80%9A%E4%BF%A1_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_.vscode_settings~b7dfadf6.json)
- [package-lock.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_frontend-interview-browser-master_frontend-interview-browser-master_17.%20Websocket%E5%AE%9E%E7%8E%B0%E8%B7%A8%E6%A0%87%E7%AD%BE%E9%A1%B5%E9%80%9A%E4%BF%A1_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_package-lock~fa19261a.json)
- [package.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_frontend-interview-browser-master_frontend-interview-browser-master_17.%20Websocket%E5%AE%9E%E7%8E%B0%E8%B7%A8%E6%A0%87%E7%AD%BE%E9%A1%B5%E9%80%9A%E4%BF%A1_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_package~fbe25b82.json)
- 2022.07.14__浏览器和网络知识笔面试学习指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[postMessage实现跨标签页通信](/2026/12/05/duiyi/1739-interview-m05-016/) ｜ 下一篇：[web worker](/2026/12/05/duiyi/1741-interview-m05-018/) ➡️ ｜ 返回模块 ｜ 所属合集
