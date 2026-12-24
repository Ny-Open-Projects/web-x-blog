---
disableNunjucks: true
title: "WebSocket实战"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "06 网络"]
---

# WebSocket实战
> **合集**：笔面试专题 ｜ **模块**：06 网络 ｜ **阅读**：约 46 分钟 ｜ **篇目**：1766 / 2037


# 笔面试题·网络（25）：WebSocket 实战（含 Socket.IO 聊天室）

原理在之前讲过，知道原理后开发就得心应手。

## 一、原生 WebSocket API

H5 提供构造函数 **WebSocket**——new 一个对象就完成**握手**：

```js
const ws = new WebSocket("ws://localhost:9527");   // 连接地址看接口文档
```

（测试：拿示例服务器，npm i + npm start，它启动了 WebSocket 服务，端口 9527。）Network 面板切到 WS 可以看到握手：**客户端发 GET 请求 + `Connection: Upgrade` + `Sec-WebSocket-Key`（暗号）+ 协议版本，希望升级成 WebSocket**；服务器响应 **101 Switching Protocols** + 暗号回应——握手完成。握手需要时间（异步），完成前代码继续往下跑。

## 三个事件 + 两个方法 + 一个属性

```js
ws.onopen = function () { console.log("连接到服务器"); };
// 连接成功后触发，只触发一次（12 行代码先执行——异步）

ws.onmessage = function (e) { console.log(e.data); };
// 服务器发来消息时触发（可触发多次）；e.data 是消息内容
// 消息可以是文本，也可以是二进制（ArrayBuffer，发文件时）；这里只考虑文本
// 注意：这不是响应！WebSocket 已经不是 HTTP，没有请求头响应头，任何一端任何时候都可以随便发消息

ws.onclose = function () { console.log("连接关闭"); };
// 关闭时触发——服务器主动关、客户端主动关、浏览器被关都会触发

ws.send("你好");       // 给服务器发消息；不返回任何结果（undefined）
ws.close();            // 主动关闭连接（服务器同时关闭 TCP）
console.log(ws.readyState);   // 0 连接中 / 1 已连接 / 2 正在关闭 / 3 已关闭
```

**彩蛋**：Live Server 的自动刷新就是用 WebSocket 实现的——它在本地搭的服务器里有个 WebSocket 服务，网页里注入的那段 JS 连上它，代码一变就推送消息 → 客户端收到就刷新浏览器。以前说"Network 里那个不用管"，现在知道为什么了。

测试服务器的行为：每隔 3 秒主动推一条消息（Message 列能看到，不是 Response）；客户端每发一条消息它回应一条——**但回不回完全由服务器决定**，它完全可能不甩你（存起来不回）。onmessage 收到的"回应"就是这个事件收的，不存在"响应"。

## 二、原生 API 的痛点：消息无法区分

实际开发不太用原生 API（功能齐全但麻烦）。场景：页面**同时有实时聊天和 K 线**——服务器推送的消息可能有：聊天室成员更新、新聊天内容、K 线最新价格、有人退出（重新推送成员列表）……**全部在 onmessage 里统一接收，分不清是什么消息**。

HTTP 时代怎么区分的？——**靠路径**（/login、/news）。但 WebSocket 脱离了 HTTP，**握手之后没有路径、没有头**，全是消息。怎么办？

**自行约定消息格式**：发消息必须发对象 `{ type: "xxx", ...数据 }`，双方约定 type 有哪些；JSON.stringify 发字符串、那边 JSON.parse。可行但麻烦。

**更简单的方案：Socket.IO**——有名的 WebSocket 第三方库（官网全英文）。它解决的核心问题：**把不同的消息放到不同的事件里**：

- **客户端负责监听事件**（on）：`socket.on("成员更新", handler)`——约定好有哪些事件；
- **服务器负责触发事件**（emit）：发消息时附带事件类型 → 客户端对应事件的回调自动运行；
- **双方地位完全一样**：客户端也可以 emit 发消息（触发事件），服务器监听——**监听就是收，触发就是发**。

**注意事项**：

1. 有些事件名是**内置保留的**：message、connect、disconnect、error 等（对应 WebSocket 原生概念），自定义事件别撞名——一般加前缀（如 `$xxx`）；
2. **双方必须都用 Socket.IO**——它对消息格式做了特殊处理，一方用它另一方用原生的理论上可以但要解析它复杂的消息格式，太麻烦；
3. 它支持服务器和客户端，**还兼容旧浏览器**——发现浏览器不支持 WebSocket 时自动降级为**长轮询**，API 不变不用改代码；
4. 还有其他高级功能，参阅官方文档。

## 三、聊天室接口事件（示例）

握手地址在接口文档里。服务器触发、客户端监听的事件（文档里约定好）：

- **updateUser**：有新用户进入/老用户退出/自己进入时触发 → 传**整个聊天室的用户数组**；
- **name**：自己进入时，服务器分配一个用户名 → 传字符串；
- **history**：进入时传历史消息数组（谁、说了什么、什么时间）；
- **message**：别人发消息时传单个消息对象。

内置：connect（已连接）、disconnect（关闭）、error。

```js
const socket = io("ws://localhost:9527");      // 握手（CDN 引 socket.io 或 npm i socket.io-client）
socket.on("updateUser", (users) => console.log(users));   // 多开页面：游客4、游客5/* … */ 每个客户端都收到
socket.on("name", (name) => console.log(name));           // "游客4"——服务器分配的名字
socket.on("history", (list) => { /* … */ });                  // 历史消息数组
socket.on("message", (msg) => { history.push(msg); });    // 别人的新消息
socket.disconnect();  // 客户端主动断开（connect 自动重连一般不关）

socket.emit("message", msg.content);   // 客户端发消息：触发 message 事件，只传字符串
```

## 四、Vue 实战：聊天室

用 Vue（vue create chat，干净预设）+ 做好的展示组件 ChatWindow（纯布局组件，**没有任何 socket 逻辑**）：

```jsx
<ChatWindow
  :name="name"          // 我是谁（服务器分配，服务端告诉你；真实场景是注册时自己填的）
  :users="users"        // 当前聊天室成员（数组）
  :history="history"    // 历史消息（数组，可不断增加）
  @chat="handleChat"    // 组件事件：输入内容回车后触发，传出消息对象 { content, name, time }
/>
```

```js
export default {
data() { return { name: "", users: [], history: [], socket: null }; },
created() {
  this.socket = io("ws://localhost:9527");   // 组件一创建就握手
  this.socket.on("updateUser", (users) => (this.users = users));
  this.socket.on("name", (name) => (this.name = name));
  this.socket.on("history", (list) => (this.history = list));
  this.socket.on("message", (msg) => this.history.push(msg));
},
beforeDestroy() {
  this.socket.disconnect();   // 组件销毁关闭连接（不关浏览器关掉也会关，但最好显式关）
},
methods: {
  handleChat(msg) {
    // 组件事件传出的消息对象只取 content（接口要求只传字符串）
    this.socket.emit("message", msg.content);
  }
}
};
```

多开几个浏览器窗口实测：发消息各窗口同步出现；关掉一个窗口，其他窗口成员列表立刻更新。

**为什么发消息不用告诉服务器"我是谁"？**——HTTP 是请求响应，每次请求服务器都不知道你是谁，必须带 cookie/token/参数；**WebSocket 是持久性连接**：连接建立时服务器给你分配了"张三"，**你的消息走的是这条没断的通道，服务器看通道就知道你是谁**——还能减少消息量。这就是 HTTP 每次请求都要完整信息、Socket 不用的原因。

**举一反三**：K 线图等实时场景——看接口文档连哪、它推送什么事件（如 updatePrice），监听事件 → 新数据来了更新图表就完事。这就是 WebSocket 和 Socket.IO。

## 常见疑问

- **WebSocket 握手过程是什么？** 客户端发带升级头的 HTTP 请求，服务器响应确认后连接才升级为 WebSocket；服务器回不回、怎么回完全由它决定，这是面试里的彩蛋点。
- **原生 API 由哪几部分组成？** 三个事件（`open`、`message`、`close` 等）、两个方法（发消息与关闭）、一个属性（连接状态）；记住这个结构就够上手。
- **原生的痛点是什么？** 消息无法区分：握手之后没有路径也没有头，同一个连接上聊天消息和 K 线数据混在一起，只能自行约定消息格式来分辨。
- **聊天室怎么区分不同消息？** 靠自定义事件名：客户端监听事件，服务器触发事件，把不同业务放到不同事件里；双方地位完全对等。
- **Socket.IO 简化在哪里？** 它把事件机制封装好，不用自己设计消息格式和心跳重连；`socket.on('事件名', handler)` 直接监听，比原生 API 省事得多。

## 本篇自测

1. WebSocket 握手由谁决定升级成功？
2. 原生 API 的三个事件、两个方法、一个属性是什么？
3. 为什么说握手后消息无法区分？
4. 自定义事件怎么解决消息区分问题？
5. Socket.IO 相比原生 API 简化了什么？

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

**`frontend-interview-network-master/frontend-interview-network-master/25. WebSocket实战/2.html`**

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
    <script src="https://cdn.bootcdn.net/ajax/libs/socket.io/4.1.3/socket.io.min.js"></script>
    <script>
      var socket = io('ws://localhost:9528');

      socket.on('$updateUser', (users) => {
        console.log(`事件 $updateUser 触发了！`, users);
      });

      socket.on('$name', (name) => {
        console.log(`事件 $name 触发了！`, name);
      });
    </script>
  </body>
</html>
```

---

⬅️ 上一篇：[WebSocket](/2026/12/05/duiyi/1765-interview-m06-024/) ｜ 下一篇：[CMJ和ESM](/2026/12/05/duiyi/1767-interview-m07-001/) ➡️ ｜ 返回模块 ｜ 所属合集
