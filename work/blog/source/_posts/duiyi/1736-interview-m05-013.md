---
disableNunjucks: true
title: "SharedWorker实现跨标签页通信"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "05 浏览器"]
---

# SharedWorker实现跨标签页通信
> **合集**：笔面试专题 ｜ **模块**：05 浏览器 ｜ **阅读**：约 10 分钟 ｜ **篇目**：1736 / 2037

**导语**：跨标签页通信方案之一——**SharedWorker + 轮询**。SharedWorker 与 Web Worker 的最大区别：**多个页面共享同一个 worker**（页面须同源）。

## 本篇路线

- SharedWorker 是什么
- 页面一：发送存储
- worker.js：if/else 分流
- 页面二：轮询取数
- 收尾清空与原理

## 正文

### 一、SharedWorker

Web Worker 的一种，最大区别：**几个页面可以共享一个 worker**（MDN：可连接多个页面，页面必须**同源**）。两个页面 `new SharedWorker("worker.js")`——背后是**同一个独立线程**。

### 二、页面一：发送

```javascript
const worker = new SharedWorker("worker.js");
btn.onclick = () => {
  worker.port.postMessage(content.value);   // 发给 worker
};
```

注意操作的是 **worker.port**（端口对象），不是 worker 本体。

### 三、worker.js：分流

```javascript
let data = "";                    // 存储消息
onconnect = function (e) {
  const port = e.ports[0];        // 连接事件里取 port
  port.onmessage = function (e) {
    if (e.data === "get") {
      port.postMessage(data);     // 取数据 → 返回
      data = "";                  // 取完清空（见下）
    } else {
      data = e.data;              // 存数据
    }
  };
};
```

**if/else 协议**：收到 `"get"` 就把 data 返回；收到其他内容就存进 data。

### 四、页面二：轮询取

```javascript
const worker = new SharedWorker("worker.js");
worker.port.start();                       // 启动
setInterval(() => {
  worker.port.postMessage("get");          // 每秒要一次数据
}, 1000);
worker.port.onmessage = function (e) {
  if (e.data) console.log("来自worker的数据", e.data);
};
```

### 五、两个调试点

1. **无消息也一直打印**：空字符串也返回了——页面二加 `if (e.data)` 再打印；
2. **同一条消息反复打印**：每秒的 "get" 都让 worker 返回旧 data——worker 返回后 **`data = ""` 清空**，下次 get 不再返回旧值。

### 六、原理总结

两个页面注册**同一个** SharedWorker → 共享一个线程与 data → 页面一写、页面二轮询读，跨标签页通信达成。后续篇章还有其他方案与 Web Worker 专讲。

## 本篇要点

- SharedWorker：**多页面共享**（须同源），操作走 **port**
- worker.js 靠 **onconnect** 取 ports[0] 建 onmessage
- 协议：`"get"` 返回并**清空 data**；其他值存入
- 页面二 `port.start()` + setInterval 轮询 + e.data 判空
- 通信本质：共享线程中的同一个 data 变量

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本篇的话，下面分析，通过这个 shared worker ，然后定时器轮询的方式，来实现这个跨标签页的这个通信。 这个 shared worker 的话，它是 web worker 的一种，它和 web worker 最大的区别就是什么？ 最大的区别就是它就是几个页面可以共享一个 worker 。 这边来看一下这个 MDN 对 sh 这个 shared worker 的一个说明，它代表一种特定类型的 worker。
看到没有？
然后使用这个 worker 的话，可以连接到什么？
连接到多个不同的页面，这些页面必须是什么？ 必须是同源的。 OK，好，那这边，仍然是直接通过示例啊来看。 那这边，我创建好了两个页面，页面一和页面二。
那首先的话，这个页面一，页面一的话，这边仍然是写一个 input，写一个 input，然后接下来这边，给个 id，id 的话给一个 content然后接下来这边给一个 button然后在这边呢是发送信息，OK然后在 script 里面，先把这两个 DOM 元素，先把它拿到，一个是 document 点 query selector 句号 content，好，一个是这个按钮 btn btn然后接下来下一步，下一步的话，就要干嘛？ 要创建一个 worker。 创建一个 worker ，这个 worker 的话就是回头要帮帮做事情的，它是一个独立的这个线程。 这个的话，在后续，就是把这个跨标签页通信讲完之后，讲一下这个 Web Worker 。
那这边，先就直接看示例，这边呢创建一个这个 worker，这边的话就 const 一个这个 worker。 等于什么？ 等于一个这边你要 new 一个什么？ new 一个 shared worker，shared worker，看到没有？
然后接下来这里的话需要传入你的这个 worker 这个 js 文件
那 js 文件我这边是不是创建好了？ 一个空的，这个一会儿来写这里的话就是 worker 点 js创建了这个 worker 之后，然后回头就通过这个 worker 来进行一个这个消息的发送。 ，那这边，给这个按钮绑定一个点击事件，click 等于一个 function。 OK，好，在这里，在这里干嘛？
就通过这个 worker，worker 是不是刚才创建好的？
然后它有一个什么？
它有一个这个 port，port，然后有一个方法叫做 post message。 ，那这边的话，就在这个地方把的这个要发送的信息。 要发送的信息是什么？ 是不是 content 点 value？
把这个进行一个发送。 那这个信息会发送到哪里去？ 这个信息的话，它就会发送给这个 worker，就是的这个 worker 点 js，所以来到这边，来到这边，首先挖一个这个 data 等于一个空字符串，这个是干嘛？ 这个是存储，存储。
这个用户发送过来的信息，存储好。
然后接下来的话，这边 on connect 等于一个 function好，关于这个方法的话，你可以在这个 MDN 上面看到，在这个位置看到没有？
这边 example 就是这个，就是这个。 下面分析，the connecting port can be referenced。 Through the event object,就是它有一个这个事件对象，然后它有一个这个 ports 这个参数，看到没有？ ports 这个参数。
This this reference can have an这个 on message handler，就是它可以监听一个什么？ 监听一个 on message 事件，看到没有那这边，把这个拿过来，把这一块拿过来，然后来到的代码里面。 这边，需要有个 e。 ，然后接下来这边监听一个什么？
监听一个 on message 事件。
然后接下来在这里，在这里要做的事情就不一样了
在这里要做的事情是什么？ 这边的话，我给个 if 判断，if 一点 data 全等于一个什么？ 全等一个 get，那说明什么？ 说明要把这个数据返回给客户端。
说明要将接收到。 的数据返回给客户端？ 那这边怎么返回？ 那这边，就是还是通过这个 port port，它有一个 post post message，看到没有？
仍然是通过 post message。 那你猜都猜得到，一会儿在页面里面是不是会 on message？ 监听 message 事件，好，把什么？ 把这个 data 返回回去，data 就是这里？
然后，否则进 else，进 else 的话，那这边呢就直接把这个接收到的数据，接收到数据就是一点 data，给谁？
给这个 data，看到没有？ ，这边呢做了一个 if else 判断。 那这边下面分析页面一，页面一的话，这边是不是 post message 发送的是这么一段数据？ 那这么一段数据它是进 if 还是进 else ？
是不是很明显是进 else ？ 进 else，把你这边输入的这个数据给谁？ 给这个 data， OK，好，然后接下来在这个 in 这个 index 二这边， index 二，好这边的话，就可以来获取我这边，啊给了一个 button，好这边的话可以获取。 ，我这边的话，或者我就直接通过轮询的方式。
我把这儿删了，不要这个 button，我直接通过轮询的方式我这边的话，我首先还是 const 一个 worker，这边在 script 里面，script 里面，const 一个 worker 等于一个这个 new shared shared worker，好，把这个 worker 传进去。 OK，好，然后接下来的话，下一步下一步的话，这边 worker 点 port 点 port 点 start。 ，启动，启动完了之后，然后接下来的话，我这边就 set interval，好，然后每隔一秒去这个执行这个函数。 那这个函数里面要干嘛？
这个函数里面就是要往这个 worker 发送数据，发送数据仍然是什么？ 仍然是通过这个 port 点这个 post message，看到没有？ 和这边是一样的。 这边的话，是不是也是在向 worker 发送数据？
只不过发送的是什么？ 发送的是不是这一块？ 而这边，这边的话发送的是什么？ 这边就发送 get，看到没有那接下来的话，在你 worker 这边，worker 这边就会针对接收到的数据是不是做不同的处理？
如果是 get，他就把这个 data 是不是给你返回？ 如果是接收到的不是 get，是其他的数据，那就把这个数据存储在是不是 data 里面？ OK，好，那接下来这边的话，如果返回数据，那在这边。 就可以干嘛？
这边的话就可以 worker 点这个 port，然后接下来这边添加一个什么？ 这边 on message 等于一个 function ，接收就是监听这个 message 事件然后接下来这边的话来拿这个接收到的数据把这个数据把它打印出来就可以了。 console 点 log 来自。 worker 的数据，那这个数据的话就是一点 data， OK，好，那这边，下面分析好不好使？
全部保存，保存了之后，然后接下来来到这边儿，这边的话还没有发消息，它是不是这边就一直在？ 是不是就一直在来自 worker 的数据？ ，为什么？ 下面分析为什么？
这边的话，因为它这边给了个 get get，然后来到这边 get get 的话。 这样进来，进来的话，它这边的话是往里面往这边post？ 那这边的话稍微做一下处理。 来到这边，这边呢做一个判断，if 一点data，然后是不是才打印？
保存好，然后接下来到这边来看，比如说这边输入个你好，发送，啊这边是不是来了？ 来了，但是这边的话也是一直在打印。 ，为什么？ 因为你这边的话，是不是现在这个 data data 里面是有数据的？
有数据，然后接下来的话，你这边的话，每隔一秒你要向 worker 发一个这个 get，然后 worker 这边是不是就会进 if 进 if，然后接下来它就会一直把这个 data 是发送给你？ 所以这边怎么办？ 这边把这个 data 发送一次之后，把它清空，看到没有？ 清空了之后，然后像下一次它是不是就不会进这个 if 了？
那这边保存一下。 保存之后，然后在这边再来发送一个，比如说你好，发送，是不是来了？
然后 hello，发送，看到没有？
这边的话就是 shared worker 通过轮询的方式来就是实现这个跨标签页的一个这个通信，？ ，基本上的话也不难，也不难，就是两个页面注册一个相同的 worker。 无论是 index 还是 index 二，注册一个相同的这个 worker ，因为你这边的话是你 new 的是一个 shared worker，它是一个可以共享的一个 worker ，所以说两个页面的话其实是共享这一个 worker，所以说两个页面之间就可以实现什么？ 实现这个数据之间的这个交换，明白吧？
OK，好，这个就是关于这个使用 shared worker 来实现挂这个跨标签页通信。 本篇就先到这里。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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
- [settings.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_frontend-interview-browser-master_frontend-interview-browser-master_13.%20SharedWorker%E5%AE%9E%E7%8E%B0%E8%B7%A8%E6%A0%87%E7%AD%BE%E9%A1%B5%E9%80%9A%E4%BF%A1_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_.vscode_settings~12cd0c55.json)
- 2022.07.14__浏览器和网络知识笔面试学习指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[storage实现跨标签页通信](/2026/12/05/duiyi/1735-interview-m05-012/) ｜ 下一篇：[IndexedDB实现跨标签页通信](/2026/12/05/duiyi/1737-interview-m05-014/) ➡️ ｜ 返回模块 ｜ 所属合集
