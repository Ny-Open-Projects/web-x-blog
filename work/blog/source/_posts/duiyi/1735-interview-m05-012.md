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

## 一、触发条件

localStorage **每次存入/修改一个值**，都会在同源的**其他标签页**触发 `storage` 事件（注意：修改值本身的页面不触发，其他页面才触发）。

## 二、事件对象字段

| 字段 | 含义 |
|---|---|
| `key` | 被修改条目的键 |
| `newValue` | 修改后的值 |
| `oldValue` | 修改前的值 |
| `storageArea` | 事件对应的 storage 对象 |
| `url` | 触发事件的页面地址 |

## 三、两页面演示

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

## 四、应用场景

多标签页协同：购物车同步、登录态同步、主题切换联动、草稿互备。核心永远是：**写 storage = 广播，监听 storage = 接收**。

## 常见疑问

- **storage 事件的触发条件是什么？** 每次存入或修改一个值时，其他标签页会触发 `storage` 事件——但当前操作的页面自己不触发，这是关键限制。
- **事件对象有哪些字段？** `key`（变化的键）、`oldValue`/`newValue`（前后值）、`url`（触发页面的地址）；据此判断哪个数据变了、变成什么。
- **两页面怎么演示？** 页面 A 改 localStorage，页面 B 监听 storage 事件收到变化并更新——一个写、一个监听，通信就达成了。
- **应用场景是什么？** 登录状态同步、主题切换广播、购物车更新等——一个标签改了数据，其他标签跟着变，无需刷新。

## 本篇要点

- storage 事件在同源的其他标签页触发（本页不触发）
- 五字段：key / newValue / oldValue / storageArea / url
- 通信范式：写 localStorage = 广播，onstorage = 订阅
- 键值变化本身就是消息内容，无需任何库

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

---

⬅️ 上一篇：[ServiceWorker实现跨标签页通信](/2026/12/05/duiyi/1734-interview-m05-011/) ｜ 下一篇：[SharedWorker实现跨标签页通信](/2026/12/05/duiyi/1736-interview-m05-013/) ➡️ ｜ 返回模块 ｜ 所属合集
