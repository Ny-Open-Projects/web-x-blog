---
disableNunjucks: true
title: "跨标签页通信概述"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "05 浏览器"]
---

# 跨标签页通信概述
> **合集**：笔面试专题 ｜ **模块**：05 浏览器 ｜ **阅读**：约 5 分钟 ｜ **篇目**：1732 / 2037

**导语**：跨标签页通信系列开篇——**定义与方案总览**。浏览器多标签页是常态（IE 除外），同源页面间如何互传消息？本篇立框架，后续篇逐一拆解 storage / cookie 等方案。

## 本篇路线

- 什么是跨标签页通信
- 面试问法：罗列你所知的通信方式
- 方案家族预告
- 学习路径

## 一、什么是跨标签页通信

现代浏览器（IE 除外）都支持多标签页——同一个网站在多个标签页中打开时，**让这些页面之间互相传递消息、同步状态**，就是跨标签页通信。

## 二、面试问法

> "你所知道的跨标签页通信方式有哪些？"——要求罗列，考的是方案覆盖面。

## 三、方案家族（后续篇逐一展开）

```mermaid
flowchart LR
    A["跨标签页通信"] --> B["storage 事件<br/>(localStorage)"]
    A --> C["cookie 轮询"]
    A --> D["IndexedDB"]
    A --> E["SharedWorker 等"]
    B --> F["写=广播 / onstorage=接收"]
```

规律：**凡是同源共享的浏览器存储，都能承载跨标签页通信**——差异只在"有无事件通知"（storage 有事件，cookie 靠轮询）。

## 四、学习路径

每个方案配有独立示例（篇幅原因视频拆分讲解）——先建立"存储即通道"的总纲，再逐个上手示例，最后横向对比选型。

## 常见疑问

- **什么是跨标签页通信？** 让同源的多个浏览器页面之间互相传递消息、同步状态——比如一个标签登录了，其他标签也知道。
- **面试怎么问？** 常问「如何实现多个标签页之间的通信？」——要能说出多种方案并比较优劣，展示知识广度。
- **方案家族有哪些？** BroadcastChannel、storage 事件、cookie 轮询、postMessage、SharedWorker 等；凡是同源共享的浏览器存储或通道，都能承载跨标签页通信。
- **学习路径怎么走？** 先理解「同源共享」这个根本原理，再逐一学各方案的创建、收发和适用场景；本篇是概述，后续篇逐一展开。

## 本篇要点

- 跨标签页通信 = 同源多页面的消息传递
- 面试考"罗列方案"，考的是覆盖面
- 客户端存储家族（cookie/localStorage/IndexedDB）皆是通道
- 差异维度：有无事件通知、实时性、容量

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

**`frontend-interview-browser-master/frontend-interview-browser-master/10. BroadCast实现跨标签页通信/课堂代码/index.html`**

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
        const content = document.querySelector('#content');
        const btn = document.querySelector("#btn");

        // 创建一个广播频道
        const broadCastChannel = new BroadcastChannel("load");

        btn.onclick = function(){
            broadCastChannel.postMessage({
                value : content.value
            })
        }
    </script>
</body>
</html>
```

---

⬅️ 上一篇：[浏览器缓存](/2026/12/05/duiyi/1731-interview-m05-008/) ｜ 下一篇：[BroadCast实现跨标签页通信](/2026/12/05/duiyi/1733-interview-m05-010/) ➡️ ｜ 返回模块 ｜ 所属合集
