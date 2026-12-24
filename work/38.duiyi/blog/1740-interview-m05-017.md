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

## 一、WebSocket 的主动推送

**2008 年诞生、2011 年成国际标准，现代浏览器全支持**。最大特点：**服务器可以主动向客户端推送数据**——以前只能轮询（前端反复发请求），之前几种跨标签页方案都是轮询思路。npm 装个 **ws** 包（WebSocket 简写）即可搭服务。

## 二、服务器：connection/message/close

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

## 三、客户端：new WebSocket + send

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

## 四、接收方：onmessage 渲染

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

## 五、在线人数与生命周期

刷新页面 = **断开（触发 close、数组移除、人数-1）→ 重新连接（触发 connection、人数+1）**；直接关标签页 = 只触发 close，人数减少。至此跨标签页通信系列完结——本系列 demo 只演示"用该技术实现通信"，技术本身的深入（WebSocket/Service Worker 各有专章）另讲。

## 本篇要点

- **WebSocket：服务器主动推送**（替代轮询）；ws:// 协议、**ws 库**
- 服务器三事件：**connection（存实例）/ message（转发给除自己外的 clients）/ close（splice 移除）**
- 客户端：**new WebSocket("ws://…")**、**send() 发**、**onmessage 收**、**beforeunload 里 close**
- 刷新 = 断开+重连；**用它可以做双页聊天室**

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

---

⬅️ 上一篇：[postMessage实现跨标签页通信](/2026/12/05/duiyi/1739-interview-m05-016/) ｜ 下一篇：[web worker](/2026/12/05/duiyi/1741-interview-m05-018/) ➡️ ｜ 返回模块 ｜ 所属合集
