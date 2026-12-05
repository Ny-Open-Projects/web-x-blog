---
disableNunjucks: true
title: "ServiceWorker实现跨标签页通信"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "05 浏览器"]
---

# ServiceWorker实现跨标签页通信
> **合集**：笔面试专题 ｜ **模块**：05 浏览器 ｜ **阅读**：约 7 分钟 ｜ **篇目**：1734 / 2037

**导语**：Service Worker 实现**跨标签页通信**——SW 充当**中转站**：页面一 postMessage 发给 SW，SW 遍历所有 clients 转发。运行在浏览器后台，不受页面刷新影响。

## 本篇路线

- Service Worker 的角色：中转站
- 注册 SW
- 页面一：postMessage 发送
- SW：转发给所有 clients
- 页面二：监听接收

## 正文

### 一、SW 的角色

Service Worker 运行于**浏览器后台**，不受页面刷新影响（PWA 核心技术）。在跨标签页通信中充当**中转站**：页面一发消息给 SW → SW 转发给所有客户端 → 页面二接收。

### 二、注册 SW

```javascript
navigator.serviceWorker.register("sw.js")
  .then(() => console.log("SW 注册成功"));
```

### 三、页面一发送

```javascript
btn.onclick = function () {
  navigator.serviceWorker.controller.postMessage({
    value: content.value
  });
};
```

消息发送到 **sw.js**（中转站）。

### 四、SW 转发（sw.js）

```javascript
self.addEventListener("message", async function (e) {
  const clients = await self.clients.matchAll();   // 获取所有客户端
  clients.forEach(function (client) {
    client.postMessage(e.data);                     // 转发给每个客户端
  });
});
```

### 五、页面二接收

```javascript
navigator.serviceWorker.onmessage = function (e) {
  console.log("收到：", e.data);   // 消息由 SW 触发，非直发
};
```

### 六、与 BroadcastChannel 的区别

BroadcastChannel 页面直发页面；SW 方案经过**中转站**——SW 可在转发时做额外处理（过滤、日志等），更灵活但链路更长。

## 本篇要点

- SW = 浏览器后台代理服务器，不受刷新影响
- 流程：页面 → SW（中转站）→ 所有 clients
- SW 中 `clients.matchAll()` 获取全部客户端并逐个转发
- 页面二通过 `navigator.serviceWorker.onmessage` 接收

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本篇的话，下面分析这个通过 Service Worker 来实现这个跨标签页的这个通信。 Service Worker 的话，它是这个浏览器和服务器之间，你可以把它看作是一个代理服务器。 它最大的特点就是在页面中你要注册，然后安装，安装成功之后，它就是运行于浏览器的这个后台，不受这个页面刷新的影响。 这 Service Worker 的话，最早的话是和那个 P W，就是融入到这个 PWA 里面的。
有一个这个，有一个这个微博应用开发方式叫做 PWA，里面的话就是使用到了这个 Service Worker。 ，当这边的话也是不展开讲，这边呢就是看一下如何使用这个 Service Worker 来实现这个，跨标签页通信那我这边的话已经创建好了页面一和页面二，看到没有那页面一的话，就还是一样，这边的话写一个 input text。 i d给一个 content，好，然后接下来这里的话给一个 button， button 给一个这个 b t n，然后加这边的话是发送数据，o k，好，然后接下来的话这边 script，好，首先第一步第一步的话需要干嘛？ 需要注册这个 service worker。
注册怎么注册？ 你需要有这么一个 service worker 的这个文件，它是一个 js 文件那这边在这儿创建一个，比如 sw 点 js，这个的话就是这个 service worker 的这个文件当然这里面写什么先不管。 那在这里来进行一个注册。 那这个 service worker 的话，它是挂在这个 navigator，就 Windows 是不是有个 navigator 这个属性？
它也是个对象。 挂在这儿上面的，然后你这边点 Service Worker，看到没有？
然后接下来它有一个方法叫做这个 Register，有这么一个方法这个方法，然后接下来要注册什么？
我注册 S W 点 JS，就是这个 JS 文件。 ，然后接下来它是会返回一个 Promise，所以说这边呢就可以点 Then。 认方法，认方法里面的话，也不需要做什么。 这边就简单说一下，log一下这个 service worker 注册成功。
这边是一个字符串，service service worker 注册成功，注册成功。 OK，好，下一步，下一步的话，这边给的这个 BTN。 绑定一个什么？ 绑定一个点击事件，click，等于一个function。
当它点击的时候要干嘛呢那接下来这边就是 navigator 点这个 service worker 点这个 controller 控制器，然后接下来也是使用 post message，其实和刚才那个是不是很像？ post message，然后接下来的话，这边要发送一个这个信息过去？ 这边就发送一个这个对象。 就一样的，这边 value，value，然后接下来这边呢就是 content 点 value 。
但你这边让你获取一下，这边，const，const 一个 content 等于一个 document 点 query selector，这边井号 content 把它获取一下这边呢是不是就是 content value？ ，获取就是发送这么一个数据过去那这个数据就会被发送到哪里去？ 它这边的话就会发送到的这个 Service Worker 这个 S W 点 JS。 刚才注册的是不是这个 JS 文件？
消息就会到达这儿。 所以说这边的话，消息，消息就会到达，到达。 到达这里，注册的 s w 点 g s 好，然后接下来的话，这边 self self，然后就要给它绑定一个事件 and event listener，绑定一个什么事件？ 绑定一个 message 事件，看到没有？
这边的话是 post message，那这边的话就监听 message 事件。
然后接下来的话，这边
event，好，这边这写了一个异步函数，好，然后在这边event，event，然后接下来的话，下一步，这里的话，首先获取到所有注册了这个注册了这个 service worker 的客户端，首先获取到所有注册了 service worker 的客户端，先把这个获取到。 怎么获取呢这边的话就是可以通过这个 self self，它有一个什么？ 有一个这个 clients clients，然后它有一个什么？ 有一个 match all match all，有这么一个方法。
这个方法的话就可以获取到所有注册了 service worker 的客户端。 当然，它是一个异步的方法，所以这边的话需要等待一下。 所以为什么这里的话写的是 async 异步方法然后接下来的话，这边 const 一个 clients。 把这个所有的注册了 service worker 的拿到，拿到之后，然后接下来的话进行一个遍历。
他拿到的是个数组，数组的话，当然这边啊可以调什么？ 调 for each， for each，然后接下来的话这边，方行这边啊是不是拿到每一个客户端？ 拿到每一个客户端，然后接下来的话这边调每一个客户端调什么？ 调这个 post message。
调 message 方法，好把什么？ 把这个 event event 点 data 把它传递过去。 当这边 event 点 data 是一个是不是对象？ 你这边的话就可以继继续点什么 value？
把它传递过去。 OK，好，然后接下来这边来到的 index 二这个页面，好这个页面这个页面的话，这边 script 那首先的话是一样的，首先要注册。 说这边的话，把这个拿过来注册？ 先把 service worker 注册了，注册了之后，然后接下来的话，这边 navigator 点这个 service worker，它就干嘛？
这边 on message 监听 message 事件，它监听 message 事件是谁发过来的？
## 注意和刚才的那个 broadcast 不一样
broadcast 的话，是不是就直接是由这个页面发给这个页面的？ 但是这里不是。 这里的话是这个页面，这个页面它发消息发给谁？ 发给他。
这个的话相当于是的一个中转站，明白吧？ 相当于是个中转站，它接收了消息，接收了消息之后，然后接下来再由它发送给他，明白吧？ ，所以它这边的话监听 message 事件，它的 message 事件是由这个这个 s w 点 j s 由它来触发的，啊然后接下来这边的话，function，好，这边的话解构拿到data，拿到data之后，然后现在这边，来打印一下log，log data，OK，好，整个这个就写完了这边保存一下保存了之后，这边来看一下好，把这个关了这边两边的话是不是都是注册成功？ 注册成功然后现在我这边发送数据，比如说你好。
发送，看到没有？ 这边是不是拿到了？ ，然后现在这边，hello，发送，是不是拿到了？ ，这边就拿到了。
OK，这个的话就是通过 Service Worker 来进行跨标签页通信，本篇就先到这里，再见。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

**`frontend-interview-browser-master/frontend-interview-browser-master/11. ServiceWorker实现跨标签页通信/课堂代码/sw.js`**

```javascript
// 消息就会到达这里
self.addEventListener("message", async event=>{
    // 首先获取到所有注册了 service worker 的客户端
    const clients = await self.clients.matchAll();
    clients.forEach(function(client){
        client.postMessage(event.data.value);
    })
})
```

**`frontend-interview-browser-master/frontend-interview-browser-master/11. ServiceWorker实现跨标签页通信/课堂代码/index2.html`**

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
        // 注册 service worker
        navigator.serviceWorker.register('sw.js')
            .then(()=>{
                console.log("service worker 注册成功");
            });
        navigator.serviceWorker.onmessage = function({data}){
            console.log(data);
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
- [settings.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_frontend-interview-browser-master_frontend-interview-browser-master_11.%20ServiceWorker%E5%AE%9E%E7%8E%B0%E8%B7%A8%E6%A0%87%E7%AD%BE%E9%A1%B5%E9%80%9A%E4%BF%A1_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_.vscode_settings~e0749e0a.json)
- 2022.07.14__浏览器和网络知识笔面试学习指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[BroadCast实现跨标签页通信](/2026/12/05/duiyi/1733-interview-m05-010/) ｜ 下一篇：[storage实现跨标签页通信](/2026/12/05/duiyi/1735-interview-m05-012/) ➡️ ｜ 返回模块 ｜ 所属合集
