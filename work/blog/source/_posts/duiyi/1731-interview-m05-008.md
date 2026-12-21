---
disableNunjucks: true
title: "浏览器缓存"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "05 浏览器"]
---

# 浏览器缓存
> **合集**：笔面试专题 ｜ **模块**：05 浏览器 ｜ **阅读**：约 48 分钟 ｜ **篇目**：1731 / 2037


# 笔面试题·浏览器（8）：浏览器缓存

本篇偏理论，最后有一个 Node.js demo 实操。

## 一、什么是浏览器缓存

先回顾 Web 应用流程：客户端发 HTTP 请求 → 服务器向数据库发起查询请求 → 数据库返回数据 → 服务器处理 → 响应给客户端。**耗时点在两处**：①发送请求的时候（客户端请求 + 服务器查数据库都算）；②**大量计算**的时候（服务器计算 + 数据库查询匹配）。

缓存可以做的**地方很多**：数据库缓存（常见查询结果缓存起来）、CDN 缓存、代理服务器缓存、浏览器缓存、应用层缓存……都做了能大大提升 Web 应用性能。本篇只讲**和前端息息相关的浏览器缓存**。

**基本流程**：第一次请求 → 先看缓存 → 没有缓存 → 向服务器发起请求 → 服务器返回资源 → 客户端把资源**和缓存标识**存入缓存 → 下一次直接从缓存拿。**两个关键结论**：①每次发请求先到缓存找，有就直接用；②**每次拿到响应结果都会把结果和缓存标识存起来**。从两个维度展开：**缓存位置**、**缓存类型**。

## 二、按缓存位置分类（优先级从高到低）

**先找优先级高的位置，找不到再找低的；全部未命中才请求网络。**

1. **Service Worker**：运行在浏览器背后的**独立线程**（浏览器有很多线程，执行 JS 的只有一个——JS 单线程；SW 是单独的）。一般用于 **PWA**（渐进式网络应用，谷歌主推）；**必须 HTTPS**（它能做请求拦截，HTTPS 保障安全）。**它是唯一需要你自己写的**：注册 SW → 监听 install → 之后资源缓存在 SW 里，它像一个**代理服务器**（请求先经过它，没缓存就转发服务器、返回后存下来，下次直接还给你）——**Web 应用可以离线使用**（断网了图片照样显示，因为资源缓存在 SW 上）；
2. **Memory Cache（内存缓存）**：CPU 只能和内存打交道，任何操作都经过内存，所以**读取非常快**；但**容量小**、**标签页一关就释放**。Network 面板 Size 列显示 "memory cache" 就说明来自内存缓存（京东页面资源很多，第一次零零散散几个，刷新一次就一片 memory cache）。它保证**页面中两个相同的请求只发一次**；
3. **Disk Cache（硬盘缓存）**：存在硬盘上，**读取比内存慢**，但**容量和时效性大大优于 memory cache**（关标签页还在）；**覆盖面基本是所有浏览器缓存中最大的**。它根据 HTTP header 判断哪些资源缓存、哪些直接用、哪些过期重新请求——**全是浏览器自动的，不需要你设置**（需要你设置的只有 Service Worker）。持久性存储都会面临容量增长问题——浏览器会自动用算法清理最老/过时的资源；
4. **Push Cache（推送缓存）**：**HTTP/2（2015 年）新增**；优先级最低（前三种都没命中才用）；目前国内外资料少、普及度不高（有兴趣看英文文章）。几个结论：所有资源都能被推送并缓存；能推送 no-cache/no-store 的资源；**连接一旦关闭 push cache 就被释放**。

（面试能说出这四种就达到目的了，偏抽象很正常。）

## 三、按缓存类型分类（HTTP 缓存知识）

**强缓存和协商缓存**——注意：**它们都属于 Disk Cache**（HTTP cache 的一种）。

## 强缓存

**不发请求**：缓存数据库里有资源且没过期 → 直接用，**连请求都不发**。它是**提升最大的缓存策略**（直接减少请求数）。两个字段：

- **Expires（HTTP/1.0）**：**绝对时间**（Expires: Thu, 09 Nov 2017 08:45:11 GMT）。缺点：①绝对时间用户可改（可能性不大）；②**格式写法太复杂**——多一个空格少一个字母就变成非法属性导致失效；
- **Cache-Control（HTTP/1.1）**：**相对时间**——Cache-Control: max-age=10，从当前时间算起 10 秒后过期。其他值：**no-store**（不要缓存，强缓协商都不要）、**no-cache**（还是会缓存，但是否使用由协商缓存决定）、public/private 等（完整列表看 MDN）；**这些键可以混用**（Cache-Control: public, max-age=10），**冲突时优先级高的生效**（no-store vs max-age → no-store 赢）。

**总结**：HTTP/1.1 开始 Expires 逐渐被 Cache-Control 取代（相对时间不受客户端时间影响 + 可配置性强 + 优先级更高）；**实际开发中为了兼容两个字段都会设置**。

## 协商缓存

**强缓存失效后**的备用方案（实际开发中一起用）：**仍然会向服务器发请求**，但会带上**缓存标识**；服务器对比"这个资源有没有更新"——

- **没更新 → 304**（"该资源无更新"），不给资源，浏览器继续用缓存；
- **更新了 → 200 + 新资源 + 新缓存标识**，浏览器再存入缓存。

**注意：协商缓存在请求数上和没有缓存一致**（请求真实到达服务器），**优化体现在响应体体积上**（304 只返回状态码，没有文件内容，传输时间很短）。**有总比没有好。**

两组标识：

1. **Last-Modified / If-Modified-Since**：服务器响应带 Last-Modified（资源最后一次修改时间）→ 客户端下次请求头里带 If-Modified-Since（之前记录的时间）→ 服务器和最新修改时间对比：相等（昨天下午 5 点 = 现在 5 点）→ 304；不相等（现在改成了 7 点）→ 200 新资源。**缺陷**：①**资源更新速度是秒以下单位时不能用**（时间最低单位是秒）；②**文件是服务器动态生成的**，更新时间永远是生成时间——起不到缓存作用。所以才出现了第二组（就像强缓存 Expires 有问题出了 Cache-Control）；
2. **ETag / If-None-Match（HTTP/1.1）**：**ETag 是资源的哈希值**（资源一变哈希就变）→ 客户端下次把 ETag 带在 If-None-Match 里 → 服务器比对两个哈希值：不一样说明改了 → 200 新资源；一样 → 304。流程和 Last-Modified 完全一样，只是把时间换成了哈希。

**对比**：①**精度**：ETag 优（和时间无关，Last-Modified 最低秒）；②**性能**：ETag 稍低（哈希值要服务器生成，但生成很快）；③**优先级**：ETag 高。**实际开发中两个一起用**。

## 四、缓存读取规则与浏览器行为

读取顺序：**Service Worker（前提是你设置了）→ memory cache → disk cache（细分强缓存/协商缓存）→ 都没命中 → 发网络请求**；响应内容存入 disk cache（要看 HTTP 响应头有没有配）、**引用**存入 memory cache，设置了 SW 就再存一份——**全是自动的**。流程图：有缓存且没过期 → 走强缓存直接读；过期 → 发请求 → 没更新 304 仍读缓存；更新了 → 200 新资源 + 新标识 → 存缓存。

**浏览器行为**（刷新时会不会读缓存）：

- **地址栏输入网址**：从 disk cache 找（没过期就用）；
- **F5 刷新**：标签页没关 memory cache 可用，**优先 memory cache，其次 disk cache**；
- **Ctrl+F5 强制刷新**：不用缓存。

## 五、实操示例与最佳实践

用 Node 写了个返回静态资源的服务器，响应头设置 `Cache-Control: max-age=10` 和 ETag（哈希）：

1. **第一次请求**：正式请求 200；
2. **马上刷新**：memory cache（10 秒没过），Size 是 0；
3. **过 10 秒再刷新**：资源没更新 → **304**，请求头带 If-None-Match（ETag 值），响应不返回内容；
4. **坑（这个 demo 的设计意图）**：修改服务器的静态资源（标题 color 改 red）刷新**没有效果**——因为 demo 没做"内容变 → 哈希变"。**这告诉你：静态资源构建打包时文件名后面为什么要带一串哈希值**——文件内容一变 → 新文件名（新哈希）→ 页面引用的 URL 变了 → **缓存自动更新**。

**最佳实践**：

- **频繁变动的资源**：Cache-Control: no-cache + ETag 验证资源有效性——不能减少请求数，但能**减少响应数据的大小**（没更新就只给 304）；
- **不常变化的资源**：设置很大的 max-age（一年），**每次都命中强缓存**；万一服务器变了怎么办？——**文件名（URL）后加哈希值或版本号**，版本更新时改这个动态字符即可。

缓存主要由服务器返回配置，**但作为前端必须了解**——别人一说强缓存协商缓存你得知道是什么意思。下来把文档自己好好看一下。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-browser-master/frontend-interview-browser-master/08. 浏览器的缓存/浏览器缓存Demo/server.js`**

```javascript
const http = require('http');
const path = require('path');
const fs = require('fs');

var hashStr = "A hash string.";
var hash = require("crypto").createHash('sha1').update(hashStr).digest('base64');

http.createServer(function (req, res) {
    const url = req.url; // 获取到请求的路径
    let fullPath; // 用于拼接完整的路径
    if (req.headers['if-none-match'] == hash) {
        res.writeHead(304);
        res.end();
        return;
    }
    if (url === '/') {
        // 代表请求的是主页
        fullPath = path.join(__dirname, 'static/html') + '/index.html';
    } else {
        fullPath = path.join(__dirname, "static", url);
        res.writeHead(200, {
            'Cache-Control': 'max-age=10',
            "Etag": hash
        });
    }
    // 根据完整的路径 使用fs模块来进行文件内容的读取 读取内容后将内容返回
    fs.readFile(fullPath, function (err, data) {
        if (err) {
            res.end(err.message);
        } else {
            // 读取文件成功，返回读取的内容，让浏览器进行解析
            res.end(data);
        }
    });
}).listen(3000, function () {
    console.log("服务器已启动，监听 3000 端口...");
})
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

---

⬅️ 上一篇：[File API](/2026/12/05/duiyi/1730-interview-m05-007/) ｜ 下一篇：[跨标签页通信概述](/2026/12/05/duiyi/1732-interview-m05-009/) ➡️ ｜ 返回模块 ｜ 所属合集
