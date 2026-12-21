---
disableNunjucks: true
title: "WebSocket"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "06 网络"]
---

# WebSocket
> **合集**：笔面试专题 ｜ **模块**：06 网络 ｜ **阅读**：约 25 分钟 ｜ **篇目**：1765 / 2037

**导语**：WebSocket 原理篇（不写代码，专攻面试）：**它从根源解决了「HTTP 服务器无法主动推送」的问题**。必背链条：实时场景 → HTTP 请求响应模式的死结 → 短轮询/长轮询的妥协与缺陷 → WebSocket 全双工 + 握手细节（**101 Switching Protocols** 是高频考点）。

## 本篇路线

- **实时场景有哪些**：股票 K 线、网页聊天、地震预警/重要通知、订票余座、抢购库存——共同点是**实时性**
- **死结**：聊天须经服务器中转；服务器响应 User1 的 HTTP 请求后，**没法主动把消息推给 User2**——User2 不知道有人给自己发消息、也不知道何时去请求
- **旧方案一 短轮询**：setInterval 每隔一小段就 AJAX 问一次「有新消息吗」——简单，但**大量无意义请求 + 频繁 TCP 三次握手四次挥手 + 定时两难**（1 秒太耗资源，1 分钟不实时）
- **旧方案二 长轮询**：发一次请求，**服务器没消息就挂起不响应**，有消息才响应，客户端立即再发下一次——请求次数大减、实时性高；**但客户端会超时**（超时后重新发）且**挂起的请求占用服务器资源**（用户一多很恐怖）
- **WebSocket**：TCP 本身不限制谁先发——是 HTTP 协议限制的；重新定义协议，**从协议上赋予服务器主动推送能力**
- **握手 ≠ TCP 握手**：先 TCP 三次握手建通道，**再进行一次 WebSocket 握手**，之后才是真正的全双工通信
- **握手细节**：ws:// / wss:// 请求 + Connection: Upgrade + Upgrade: websocket + Sec-WebSocket-Version: 13 + Sec-WebSocket-Key 对暗号 → 响应 **101 切换协议** + Sec-WebSocket-Accept

## 一、为什么 HTTP 做不到

两个用户聊天，消息一般经服务器中转：User1 发 HTTP 请求「帮我给 User2 发你好」，服务器响应「没问题」——然后卡住了：**HTTP 协议是请求响应模式，请求在前、响应在后，服务器只能被动**。User2 不请求，服务器就不能发。理论上客户端软件（如 QQ）可以点对点直连，但没有服务器中转会带来一堆问题，所以现实都是服务器转发。

## 二、过去怎么解决

**短轮询**：客户端不知道有没有新消息，就定时器每隔一段时间发 AJAX 问一次。能用，但三个缺陷：①**大量无意义请求**（问十次九次「没有」）；②**频繁打开关闭连接**，TCP 握手挥手不断进行；③**实时性取决于间隔**——K 线页面一开八小时，1 秒问一次服务器受不了，1 分钟问一次又丢实时性。

**长轮询**：客户端发一次请求，服务器**没消息就挂起（不响应）**，等有消息才响应；客户端收到后**立即发下一次**。像去银行咨询：对方忙就等着，忙完才理你。请求/响应次数骤减、没有无意义请求、实时性也高——过去用得最多。但仍有两个问题：①**客户端超时**：可能几小时没消息，AJAX 等待超时后浏览器主动断开 TCP 连接，只能在超时异常里重新发起（超时的那次请求也白发了）；②**挂起的请求占服务器资源**：用户量大时这个占用非常恐怖。

## 三、WebSocket 的破局

根源是「服务器没法主动发消息」。而 **TCP 协议本身并不要求谁先发谁后发**——建好连接后双方随意发、随意回，是 HTTP 协议搞的请求响应限制。所以要**重新定义一个协议：WebSocket**。

- **分层**：应用层用 WebSocket 替代 HTTP，**底层仍是 TCP**——每次连接还是要三次握手四次挥手，WebSocket 没有逃出 TCP
- **两个阶段**：握手阶段 + 通信阶段，先握手才能通信
- **WebSocket 握手与 TCP 握手完全不是一个东西**：TCP 三次握手之后，再进行一次 WebSocket 握手，握手完成通信通道才算真正畅通
- **全双工通信**：双方随时互发消息、互不干扰，发了也可以不用回应；**HTTP 是半双工**（必须一请求一响应有先后）

## 四、代价与取舍

WebSocket 是 **HTML5 新增协议**（RFC 6455），老浏览器不支持（兼容性）；**维持 TCP 连接要一直占着两端的内存空间**，消息量少的场景纯属浪费。所以**它不能取代 Ajax**：页面就十来个数据、点按钮才需要请求的场景，Ajax 按需请求响应更合适，WebSocket 反而要把连接维持很久。实时场景丰富的页面（聊天/K 线）必须上 WebSocket——此时可以「狠一点」把其他 HTTP 请求也改走 WebSocket 复用这条连接，但**WebSocket 的代码结构原理与 HTTP 完全不同，前后端都要写两套**，实际很少这么干。

## 五、握手细节（面试最爱）

握手阶段**用的是 HTTP 协议**：客户端发一次特殊的 HTTP 请求，内容是「接下来别用 HTTP 了，升级成 WebSocket」。

- **请求地址以 ws:// 开头**（对应 http），加密是 **wss://**（对应 https，下层 TLS/SSL 再 TCP）；具体地址由服务器接口文档提供
- **固定请求头**：`Connection: Upgrade`（升级）、`Upgrade: websocket`（升级成什么）、`Sec-WebSocket-Version: 13`（协议版本）、`Sec-WebSocket-Key`——**随机字符串 base64 编码，类似对暗号**。为什么要对暗号：市面上海量的普通 HTTP 服务器可能写了莫名其妙的代码「莫名同意」，用暗号防误判。**每次暗号都不一样**
- **服务器同意则响应状态码 101——Switching Protocols（切换协议）**，头部带 Upgrade: websocket 和 **Sec-WebSocket-Accept**（根据 key 用统一算法算出来的「下一句暗号」）
- **握手完成后不再有请求响应的概念**：客户端发的叫发消息（服务器可以不理），服务器也随时主动发——彻底自由

## 六、面试题速答

- **简述 WebSocket**：HTML5 带来的新协议；**持久连接**（连接一直不销毁，除非主动关闭挥手）；**握手阶段用 HTTP 完成**，之后通过 TCP 通道发消息；**可实现服务器主动推送**
- **与传统 HTTP 相比的优势**：先聊短轮询、长轮询的模型与缺点——**响应必须在请求之后，服务器被动、无法主动推送，且不断请求占用大量资源**；WebSocket 服务器主动推送、精准实时、资源占用最少
- **前端如何实现即时通信**：**短轮询、长轮询、WebSocket 三种**

## 本篇要点

- **实时场景**：K 线/聊天/预警/余座/库存；**HTTP 请求响应模式导致服务器无法主动推送**
- **短轮询**：定时问，简单但无意义请求多、握手挥手频繁、间隔两难
- **长轮询**：服务器挂起到有消息才响应，实时性好；**超时重发 + 挂起占资源**
- **WebSocket**：应用层新协议替代 HTTP、底层 TCP；**TCP 握手后再做 WebSocket 握手**；**全双工**
- **代价**：兼容性（HTML5）+ 维持连接耗资源；**不能取代 Ajax**（按需请求场景 Ajax 更优）
- **握手**：ws/wss + Upgrade 头 + 版本 13 + **Sec-WebSocket-Key 暗号** → **101 Switching Protocols** + Accept

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-network-master/frontend-interview-network-master/25. WebSocket实战/server/ws.js`**

```javascript
const { WebSocketServer } = require('ws');

function createServer(port) {
  return new Promise(function (resolve) {
    const wss = new WebSocketServer(
      {
        port,
      },
      () => {
        resolve(wss);
      }
    );
  });
}

let count = 0;

async function init(port) {
  const wss = await createServer(port);
  console.log(`支持原生 WebSocket 的服务器已启动，端口号：${port}`);
  wss.on('connection', (socket) => {
    // console.log(`有一个小伙伴已经和我完成了握手，可以随意的发消息了！`);
    socket.on('message', (message) => {
      // console.log(`收到小伙伴的消息：${message}`);
      socket.send('你说的真好！很棒棒哦！');
    });
  });
  const timer = setInterval(() => {
    count++;
    wss.clients.forEach((ws) => {
      ws.send(`来自服务器的消息：${count}`);
    });
  }, 3000);
  wss.on('close', () => {
    clearInterval(timer);
  });
}

init(9527);
```

**`frontend-interview-network-master/frontend-interview-network-master/25. WebSocket实战/1.html`**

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
      var ws = new WebSocket('ws://localhost:9527');

      ws.onopen = function () {
        console.log('连接到了服务器');
      };

      // 事件：收到服务器消息后触发
      ws.onmessage = function (e) {
        console.log(e.data); // e.data：服务器发送的消息
      };
      // 事件：连接关闭后触发
      ws.onclose = function () {
        console.log('连接关闭了');
      };
    </script>
  </body>
</html>
```

**`frontend-interview-network-master/frontend-interview-network-master/25. WebSocket实战/server/chat.js`**

```javascript
const { Server } = require('socket.io');

const history = []; // 聊天历史记录 {name:string, content:string, date: number}
let nextId = 1; // 下一个用户的id
const users = new Set(); // 用户数组

const io = new Server({
  path: '/',
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

io.on('connection', (socket) => {
  // 分配用户名
  const username = `游客${nextId++}`;
  users.add(username);
  // 广播通知所有用户（含自己)
  io.emit('$updateUser', [...users]);
  // 发送聊天记录
  socket.emit('$history', history);
  // 告知用户名
  socket.emit('$name', username);

  // 监听聊天消息
  socket.on('$message', (content) => {
    const msg = {
      name: username,
      content,
      date: Date.now(),
    };
    history.push(msg);
    // 广播消息
    socket.broadcast.emit('$message', msg);
  });

  socket.on('disconnect', () => {
    // 清除用户
    users.delete(username);
    // 广播通知所有用户
    socket.broadcast.emit('$updateUser', [...users]);
  });
});

io.listen(9528);
console.log(`Socket.io 聊天室已启动，端口号：9528`);
```

---

⬅️ 上一篇：[HTTP各版本差异](/2026/12/05/duiyi/1764-interview-m06-023/) ｜ 下一篇：[WebSocket实战](/2026/12/05/duiyi/1766-interview-m06-025/) ➡️ ｜ 返回模块 ｜ 所属合集
