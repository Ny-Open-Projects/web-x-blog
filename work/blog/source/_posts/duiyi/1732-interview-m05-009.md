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

## 正文

### 一、什么是跨标签页通信

现代浏览器（IE 除外）都支持多标签页——同一个网站在多个标签页中打开时，**让这些页面之间互相传递消息、同步状态**，就是跨标签页通信。

### 二、面试问法

> "你所知道的跨标签页通信方式有哪些？"——要求罗列，考的是方案覆盖面。

### 三、方案家族（后续篇逐一展开）

```mermaid
flowchart LR
    A["跨标签页通信"] --> B["storage 事件<br/>(localStorage)"]
    A --> C["cookie 轮询"]
    A --> D["IndexedDB"]
    A --> E["SharedWorker 等"]
    B --> F["写=广播 / onstorage=接收"]
```

规律：**凡是同源共享的浏览器存储，都能承载跨标签页通信**——差异只在"有无事件通知"（storage 有事件，cookie 靠轮询）。

### 四、学习路径

每个方案配有独立示例（篇幅原因视频拆分讲解）——先建立"存储即通道"的总纲，再逐个上手示例，最后横向对比选型。

## 本篇要点

- 跨标签页通信 = 同源多页面的消息传递
- 面试考"罗列方案"，考的是覆盖面
- 客户端存储家族（cookie/localStorage/IndexedDB）皆是通道
- 差异维度：有无事件通知、实时性、容量

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

， 好，本篇的话，下面分析这个跨标签页通信。 这个的话也是面试的时候经常会被问到的一个问题，就是他会问你，你知道就是你所知道的跨标签页的通信方式有哪些，让你自己罗列一下。 所以说把这个问题的话，单独把它拎出来说一下。 那我这边的话，通过这么两个方面来讲。
首先第一个就是介绍什么是跨标签页通信，就本篇先介绍，然后后面的话就是什么？ 后面就是一些常见的跨标签页通信的一个方案。 那这个每一个的话，我都准备了一个示例。 但这个每一个这个方案准备的这个示例，那我就把它拆开，就不在这个视频里面讲了。
如果在这个视频里面讲的话，这个视频就显得非常的长？ ，那这边，本篇的话，就先来看一下。 什么是跨标签页通信？ ，这个的话其实也比较简单。
这边下面分析，面试的时候经常会被问到一个问题，就是关于浏览器的问题。 浏览器中如何实现跨标签页通信？ 经常会被问到。 这个的话，在就是整理的那个浏览器面试题汇总里面也有这道题，也有这道题。
那么要回答这个问题的话，你首先要搞懂什么是跨标签通信。 这个概念其实我觉得是不难的？ 非常好理解的，因为现在的话，基本上所有的浏览器，基本上所有，你把那个 IE 抛开不看，基本上所有的浏览器都是支持多标签页的。 你看我这边有个这个截图，这个截图的话是那个谷歌浏览器的？
你看这个的话就是一个标签页？
然后接下来这个就是一个标签页，那在一个浏览器里面，是可以打开多个标签页的
那这边？ 看一下，比如说，火狐，我看一下我火狐在哪里？ 比如火狐，这些的话，基本的这个浏览器都是可以的。 看到没有？
这边是不是标签页？ 那这样我这边可以新开一个，是不是可以新开一个？ 比如这边百度，看到没有？ ，那包括这个 Safari，看一下 Safari，Safari，Safari 在这里？
Safari，好，把 Safari 打开。 ，难道说 Safari 不行吗？ 下面分析，不应该，不应该。 这边百度，这边是不是可以？

然后像这边的话，淘宝，走，是不是 OK？
这边这个是百度，这个是淘宝，是不是也是可以实现这个多标签页？ OK ，所以现在的话，基本上所有的浏览器都是支持这个多标签页的。 那这个什么叫做跨标签页通信？
所谓跨标签页通信，就是比如说我在这个标签页，这个标签页啊发送一些数据，然后接下来这个标签页接收到，也就是说两个标签页之间进行一个数据的这个交换，看到没有？ 简单来讲，就是一个标签页能够发送信息给另一个标签页，那这个的话就称之为跨标签页通信。 那常见的这个跨标签页通信有哪些方案？ 其实蛮多的，其实蛮多的。
你看我这边列举的有这个 Broadcast Channel，啊 Service Worker，Local Storage，然后这个 Shared Worker，啊 Indexed DB，Indexed DB 是不是才学的？
然后还有这个 Cookie，然后 Window 点 Post Message，Web Socket，你看我这边就罗列了这么几个常见的这个方案啊
当然可能还有一些，还有一些这个比较冷门的。 我没有罗列到，但是常见的话，我基本上罗列完了，看到没有？ 常见的就罗列完了。 那这一章的话，就后面的视频的话，我就会针对这些方案，每一个方案我会干嘛？
每一个方案我会写一个小小的这个 demo ，下面分析，通过这种方案是否能够实现跨标签页的这个通信？ 但是你要注意，就是后面的话，我不会针对每一个方案的知识点本身。 进行详细介绍，什么意思？ 比如说 Web Socket，我讲这个 Web Socket 跨标签页通信，那我讲这个示例的话，那就是快速的使用 Web Socket 的知识来进行一个跨标签页通信。
但是我不会就是介绍啊 Web Socket 是什么，诞生于什么时候？ 这个不会，这个的话，到时候你就是比如说你去学习 Web Socket 的时候，你去参阅就相关的 Web Socket 相关的章节？ 比如说我这边我讲这个 Index DB。 Index DB是不是前面讲过？
那我这边的话，我就不会再讲Index DB是什么？ 如果如何添加数据、如何删除数据这些，我就不会介绍了。 我只会干嘛？
只会讲这个，使用这个知识点本身，就使用这个知识点如何实现跨标签页通信？ 这个方案的这个技术点的本身相关知识，我在这个视频里面我就不介绍了，？ OK，这就是关于这个跨标签页通信，这边开个头。 ，那后续篇章开始的话，就把这些方案一个的把它过一遍。
OK，好，本篇就先到这里。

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

## 相关资料

- 浏览器的渲染流程.md
- 浏览器的组成部分.md
- 浏览器离线存储概述.md
- 浏览器缓存.md
- 跨标签页通信.md
- 笔记.md
- 跨标签页通信.md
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
- 2022.07.14__浏览器和网络知识笔面试学习指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[浏览器缓存](/2026/12/05/duiyi/1731-interview-m05-008/) ｜ 下一篇：[BroadCast实现跨标签页通信](/2026/12/05/duiyi/1733-interview-m05-010/) ➡️ ｜ 返回模块 ｜ 所属合集
