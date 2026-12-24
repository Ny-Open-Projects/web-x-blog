---
disableNunjucks: true
title: "web worker"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "05 浏览器"]
---

# web worker
> **合集**：笔面试专题 ｜ **模块**：05 浏览器 ｜ **阅读**：约 18 分钟 ｜ **篇目**：1741 / 2037

**导语**：浏览器面试题——**Web Worker**：单线程阻塞之痛、后台线程四特点、**new Worker / postMessage / onmessage / terminate** 快速入门、专用 vs 共享线程。

## 本篇路线

- 出现背景：同步阻塞
- 概述与特点
- 快速入门示例
- 停止与两类型
- 注意事项

## 一、出现背景：同步阻塞

JS **单线程**：异步任务丢给异步处理模块还好，**同步代码一旦计算量巨大（while(true)）就会阻塞**——后面同步异步全部走不到，页面假死。

> **H5 的 Web Worker = 让 Web 应用具备后台处理能力、支持多线程**——把耗时计算交给另一个线程，充分利用**多核 CPU**。

## 二、概述与特点

Worker 本质是**加载一个 JS 文件**来跑复杂计算，不挂起主线程。特点：

- **postMessage / onmessage** 主线程与 worker 互发消息；
- worker 内可用 **importScripts** 加载其他脚本；
- **可用** setTimeout/setInterval/clear、ajax、navigator、JS 核心对象；
- **不能**：跨域加载 JS、**访问 DOM**（最关键限制！）；用 Worker 加载数据**不如 JSONP/ajax 高效**；
- 兼容性：连 IE10/11 都支持，一片绿。

属性方法速记：postMessage（发）、onmessage（收，事件）、**self**（本线程作用域）、importScripts（多脚本）。

## 三、快速入门示例

计数器页面（result 输出 + 开始/停止按钮）——**计数不在主线程做，交给 worker**：

```html
<script>
  let worker;
  startBtn.onclick = function () {
    worker = new Worker("worker.js");            // 创建线程（URL 可相对可绝对，同源即可）
    worker.onmessage = function (e) {            // 监听 worker 发回的消息
      document.querySelector("#result").innerHTML = e.data;
    };
  };
  stopBtn.onclick = function () {
    worker.terminate();                          // 终止线程
    worker = null;
  };
</script>
<!-- worker.js -->
let count = 0;
setInterval(() => { count++; postMessage(count); }, 1000);
```

主线程与 worker 两个线程**互不冲突**；e.data 是主要数据（事件对象还带其他信息）。

## 四、停止与两类型

- **worker.terminate()** 终止线程，引用置 null；
- **专用线程（new Worker）**：**只属于创建它的页面**，随页面关闭而结束；
- **共享线程（new SharedWorker）**：**多个页面共用一个线程**——之前讲跨标签页通信用的就是它。

## 五、注意事项

面试顺带讲的知识点；实际可做更复杂的应用（看真实需求）。核心记住：**Worker = 后台 JS 文件线程，postMessage/onmessage 通信，不能碰 DOM，terminate 终止；跨页面共享用 SharedWorker**。

## 本篇要点

- 背景：**同步大计算阻塞单线程** → Web Worker 多线程后台处理
- 特点：postMessage/onmessage、importScripts、可用定时器/ajax；**不能跨域加载 JS、不能访问 DOM**
- 入门：**new Worker("worker.js") → onmessage 收 e.data → terminate() 停**
- **专用线程随页面终结；SharedWorker 多页面共享**

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-browser-master/frontend-interview-browser-master/18. Web Worker/web worker课堂代码/index.html`**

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
    <p>计数：<output id="result"></output></p>
    <button id="startBtn">开始工作</button>
    <button id="stopBtn">停止工作</button>
    <script>
        const startBtn = document.getElementById("startBtn");
        const stopBtn = document.getElementById("stopBtn");
        let worker; // 用于存储 worker 线程
        startBtn.onclick = function(){
            worker = new Worker('worker.js');
            worker.onmessage = function(event){
                document.querySelector("#result").innerHTML = event.data;
            }
        }
        stopBtn.onclick = function(){
            worker.terminate();
            worker = null;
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

⬅️ 上一篇：[Websocket实现跨标签页通信](/2026/12/05/duiyi/1740-interview-m05-017/) ｜ 下一篇：[五层网络模型](/2026/12/05/duiyi/1742-interview-m06-001/) ➡️ ｜ 返回模块 ｜ 所属合集
