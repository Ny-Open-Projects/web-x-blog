---
disableNunjucks: true
title: "storage实现跨标签页通信"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "05 浏览器"]
---

# storage实现跨标签页通信
> **合集**：笔面试专题 ｜ **模块**：05 浏览器 ｜ **阅读**：约 5 分钟 ｜ **篇目**：1735 / 2037

**导语**：跨标签页通信最轻量的方案——**storage 事件**：页面一修改 localStorage，页面二立即收到通知。事件对象携带 key/newValue/oldValue/storageArea/url 五个信息。

## 本篇路线

- 触发条件：storage 变化即触发
- 事件对象的五个字段
- 两页面演示
- 应用场景

## 正文

### 一、触发条件

localStorage **每次存入/修改一个值**，都会在同源的**其他标签页**触发 `storage` 事件（注意：修改值本身的页面不触发，其他页面才触发）。

### 二、事件对象字段

| 字段 | 含义 |
|---|---|
| `key` | 被修改条目的键 |
| `newValue` | 修改后的值 |
| `oldValue` | 修改前的值 |
| `storageArea` | 事件对应的 storage 对象 |
| `url` | 触发事件的页面地址 |

### 三、两页面演示

页面一（写入方）：

```javascript
localStorage.name = "细节";
localStorage.age = 20;
// 任意时刻修改：localStorage.age = 30;
```

页面二（监听方）：

```javascript
window.onstorage = function (e) {
  console.log("修改的键为", e.key);
  console.log("之前的值为", e.oldValue);
  console.log("修改后的值为", e.newValue);
  console.log(e.storageArea, e.url);
  // 根据 e.newValue 做任何联动：更新视图、改主题……
};
```

页面一把 age 从 20 改成 30，页面二立刻打印出完整的变更信息——**跨标签页通信达成**。

### 四、应用场景

多标签页协同：购物车同步、登录态同步、主题切换联动、草稿互备。核心永远是：**写 storage = 广播，监听 storage = 接收**。

## 本篇要点

- storage 事件在同源的其他标签页触发（本页不触发）
- 五字段：key / newValue / oldValue / storageArea / url
- 通信范式：写 localStorage = 广播，onstorage = 订阅
- 键值变化本身就是消息内容，无需任何库

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

接下来的话，下面分析，通过这个 storage，啊 storage 它有一个事件叫做 storage 事件，通过这个来实现这个跨标签页的通信
这个 Web Storage 前面是学过的？ 学过的，这边呢就不介绍这个知识了。 这边来看一下，当就是 local storage， local storage 是不是可以本地存储这个值？ 当存储，然后如果存储是修改一个已有的值。
那它就会触发什么？ 触发一个 storage 事件，等一下我看一下，这里好像是应该是每次将一个值存储到本地时，就会触发一个 storage 事件这个事件里面，它的这个事件回调函数里面有这么几个参数，一个是 key，就告诉被修改条目的键，然后 new value 就是修改后的值，old value 这个 old value 修改前的值，然后这个 storage area。 就是指向事件监听对应的 storage 对象，然后还有一个 URL，就是对应的触发 storage 事件的那个网页的地址。 OK，好，那这边把这个写一下，写一下你就明白了啊那接下来到这边，仍然是建好了两个页面那接下来这边 script，这边干嘛？
这边首先 local storage 点 name，我这边啊等于一个，比如细节。 Okay,那再来一个 local storage 点这个 age 等于个二十。 Okay,好，然后接下来这边 log 一下信息，信息已经设置好，保存一下，保存了之后，然后来到这边，这边是不是信息已经设置啊那这边进这个 application 看一下，在 storage 这边是不是有了？ 有了之后，然后接下来的话，在这个页面二，页面二，页面二，干嘛？
页面二的话，这边的话绑定一个 storage 事件 script这边的话 window window 点这个 on storage on storage 等于一个 function，看到没有然后接下这边接收一个事件对象事件对象上面就有这么一些值，下面分析有哪些。 是这边 key new value？
然后 old value，然后还有就是这个 storage area URL那这边来试一下
这边呢做的事情啊也很简单，这边就干嘛？ 把它打印出来。 一点 key 就是你修改的是哪个？
然后下面一点 old value old value
这边前面加点话吧。 修改的键为好，然后接下来这边呢是之前的值为，然后接下来修改后修改后的值为，这边就应该是什么 new value？
然后还有这个 log 一点这个 storage storage 这个 area storage area 我看一下是啥？
指向事件监听对应的 storage 对象。 一会儿打印出来看了就知道了。
然后接下来还有一个什么？
还有一个 url？ 一点 url， OK，好。
然后接下来，在页面二就绑定了这么一个事件
啊, storage时间好，那接下来怎么用？ ，很简单，来到这边，这边的话就只需要修改的这个 local storage，这个 local storage 的值就可以了。 就比如说，我看一下我这边有没有演示？ 这边好像没有？
我记得这边的话，修改值就是直接是 local storage，然后点，比如说 age，对对，直接赋值就可以了。 比如说改成一个，刚才设置的是多少？ 是二十？ 我改成三十，走，看到没有？
是不是这边的话就触发了？ 修改的键为 age，之前的值是二十，修改之后是三十。 这个是不是那个 storage 对象？ 就是 storage 对象。
然后加这边是你这个修改的这个页面它的 URL，你看这里是不是也是实现了一个跨标签页通信？
那我完全可以干嘛？ 完全可以在这个这个页面二，我这边监听 storage 事件。
然后，既然你如果修改了的话，然后我根据你新的值，那接下来这边做点其他的事情之类的，只不过我这边没写而已？
我这边没写而已。 你这边的话可以做点其他的事情，修改一下舵模啊之类的，是不是也实现了一个两个页面之间的这个通信？ OK，这个的话就是关于这个使用这个 storage。 来进行跨标签页通信，核心就是使用什么？
核心就是使用 storage 事件，本篇就先到这里，可以下来练一练。 我每每次讲一个小那个小例子，你下来自己敲一下，不要着急，就把下一个视频点开。 听完一个，然后自己敲一下，然后再听下一个，本篇就到这里。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-browser-master/frontend-interview-browser-master/12. storage实现跨标签页通信/课堂代码/index2.html`**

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
        window.onstorage = function(e){
            console.log("修改的键为：",e.key);
            console.log("之前的值为：",e.oldValue);
            console.log("修改后的值为：",e.newValue);
            console.log(e.storageArea);
            console.log(e.url);
        }
    </script>
</body>

</html>
```

**`frontend-interview-browser-master/frontend-interview-browser-master/12. storage实现跨标签页通信/课堂代码/index.html`**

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
    <script>
        localStorage.name = "谢杰";
        localStorage.age = 20;
        console.log("信息已经设置");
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
- [settings.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_frontend-interview-browser-master_frontend-interview-browser-master_12.%20storage%E5%AE%9E%E7%8E%B0%E8%B7%A8%E6%A0%87%E7%AD%BE%E9%A1%B5%E9%80%9A%E4%BF%A1_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_.vscode_settings~501b2741.json)
- 2022.07.14__浏览器和网络知识笔面试学习指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[ServiceWorker实现跨标签页通信](/2026/12/05/duiyi/1734-interview-m05-011/) ｜ 下一篇：[SharedWorker实现跨标签页通信](/2026/12/05/duiyi/1736-interview-m05-013/) ➡️ ｜ 返回模块 ｜ 所属合集
