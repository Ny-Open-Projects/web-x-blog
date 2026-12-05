---
disableNunjucks: true
title: "postMessage实现跨标签页通信"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "05 浏览器"]
---

# postMessage实现跨标签页通信
> **合集**：笔面试专题 ｜ **模块**：05 浏览器 ｜ **阅读**：约 6 分钟 ｜ **篇目**：1739 / 2037

**导语**：**postMessage** 实现跨标签页通信——window.open 返回窗口引用，通过 `opener.postMessage(data, origin)` 跨源发送。支持跨源是独特优势。

## 本篇路线

- window.open 返回引用
- postMessage 发送
- message 事件接收
- 安全性

## 正文

### 一、window.open

```javascript
var opener;
popBtn.onclick = function () {
  opener = window.open("index2.html", "", "width=400,height=400");
};
```

### 二、发送

```javascript
sendBtn.onclick = function () {
  opener.postMessage(content.value, "*");
};
```

### 三、接收

```javascript
window.addEventListener("message", function (e) {
  console.log(e.data, e.origin);
});
```

### 四、安全

`"*"` 不限来源；生产应指定 origin。支持跨源通信是独特优势。

## 本篇要点

- window.open → 引用 → postMessage 跨源发送
- 接收方 message 事件
- origin 应具体化

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

接下来的话，下面分析使用这个 window 点 open 以及这个 window 点 post message ，通过这种方式来实现这个跨标签页的通信啊
首先来看一下，MDN 上面关于这个 window 点 post message 它的一个介绍
而 window 点 post message 方法可以安全的实现跨源通信。 通常对于两个不同页面的脚本。 ，只有当执行它们页面具有相同的协议端口号以及这个主机的时候，这两个脚本才能相互通信。 ，然后 m post message 方法提供了一种受控机制来规避此限制。
只要正确使用方法就很安全。 OK，这个是关于 MDN 上面的一个介绍。 ，比起这个介绍的话，直其实直接看例子要来得快一些把这个 demo 的话，把它写一写首先的话，这边仍然是两个页面，一个页面一，一个页面二然后接下来的话，首先来写页面一，这边的话一个 button，这个呢是专门负责弹出窗口的，弹出新窗口，弹出新窗口这边呢我给个 id，id 的话是一个这个 pop btn，OK然后接下来的话有一个这个 input。 这个呢是负责一会儿要进行一个通信的，一会儿在这个页面里面写一些东西，写一些东西之后，然后在这边再来一个 button，这边的话 btn ，这个呢就是负责发送数据的，发送数据发送到哪儿去？
发送到弹出的新的窗口去。 OK，好，然后接下来的话这边 script，好，首先的话先获取一下这边 const 一个 pop。 btn 等于一个 document 点 querying selector，把 DOM 元素获取一下。 这边呢就是 pop btn，好，复制两份儿，然后一个是什么？
一个是 content，另外一个是什么？ 另外一个是 btn，btn，btn，OK，先把 DOM 元素获取到获取到之后，然后接下来先做什么？ 先给这个 pop btn。 来绑定一个事件，这边 let 一个 opener，opener 等于一个让，这个是干嘛的？
这个的话用来保存，用于保存 window 点 open 打开的窗口的引用，引用。 一会儿的话要调用这个 window 点 open 方法来打开一个页面，这个页面就是的 index 二页面。 那它会给你返回一个值，这个值的话就保留着这个窗口的这个引用。 那回头的话，你就可以在这个值上面调一些方法啊那接下来这边就开始打开。
那这边的话就是 pop button 点 on click 等于一个 function ，绑定一个点击事件。 点击事件里面调 window 点 open 方法？ 打开谁？ 打开 index 二点 html。
然后接下来这边有一个这个标题，标题的话你就随便写嘛然后接下来这边呢可以设置一下它的这个窗口的宽高，比如说我这边 height 设置是一个四百，然后宽设置一个四百，好，然后接下来这边 top 设置一个比如说二十，然后这个 resize resizable 设置是一个 yes，啊就可以啊重新拖动。 改变它的这个 size，好，然后它会返回一个引用，所以我这边的话使用什么？ 使用这个 opener 来接收一下，看到没有那接下来它一会儿就会把这个 index 二把它打开那比如说我在这边我写一个，这是页面二，好，然后接下来这边全部保存，保存之后，然后来到这边，这边呢你可以看到我只打开了页面一我点击一下，弹出新窗口，走。 看到没有？
你看这边，这边的话是不是这个页面二就打开了？ 宽四百，高四百就打开了。 打开了之后，然后接下来这边的话，我想向这边我点发送数据的时候，我想向这个页面二来发送数据，那怎么做？ ，很简单。
那这边的话，你就直接，应该是给这个 btn 绑事件？ 点 on click 等于一个。 function，好，当点击的时候，然后接下来的话，这边来获取一下要发送的数据，data 等于一个这边 value，对应的是一个 content 点 value，然后接下来的话，这边通过什么？ 通过这个 opener，看到没有？
所以为什么刚才要保存这个引用？ 因为现在会用到 opener，它上面有一个叫做 post message。 post message. 好，通过 post message，然后接下来这边的话，传入这个你要发送的 data然后下第二个参数给一个星号，星号代表什么意思？ 它第二个参数其实就是你这个访问的这个来源，就是这边写一下 data，代表的是要发送的数据第二个参数是什么？
是 origin， origin 是不是就是你的这个源？ 或者说你的域，你的域，也就是说你的这个域名。 那这边的话就是使用星号，使用星号代表什么？ 是所有源，对，应该是所有域，所有域，域名，所有域啊都可以。
OK，这边就发送了这边发送了之后，然后接下来的话，在这边，在这边的话，就接收一下。 这边的话，script，然后 window 点 add event listener，绑定一个什么事件？ 绑定一个 message 事件。 message 事件里面，然后接下这边回调函数，这边有个事件对象，然后接下来的话，这边 console 点 log 拿到什么？
这边一点 data。 拿到这边传递过来的数据，这边下面分析好不好用。 全部保存，保存了之后，然后接下来这边把这个关了，重新弹出来之后，然后接下来这边检查，把控制台打开，它单独开了一个然后接下来在这边来输入一些东西，比如说走，拿到没有？ 数据拿到了？
你好。 走，是不是就拿到了？ ？ 所以说，通过这个 post message 这种方式，是不是也成功的实现了跨标签页通信？
而且这种方式的话，相比前面介绍的这个 service worker ，还介绍了个啥？ 前面这个 service worker，还有就是这个 shared worker ，比起这个的话，其实还要简单些，因为我不用去注册？ 你无论是这个 service worker，还是这个 shared worker。 是不是都得去注册一个 worker？
这个 post message ，它就直接就把数据传递给就是你打开的这个页面了，这个的话就是通过这个 window 点 post message 来实现跨标签页的通信，下来自己试一下吧。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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
- [settings.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_frontend-interview-browser-master_frontend-interview-browser-master_16.%20postMessage%E5%AE%9E%E7%8E%B0%E8%B7%A8%E6%A0%87%E7%AD%BE%E9%A1%B5%E9%80%9A%E4%BF%A1_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_.vscode_settings~083b4e9d.json)
- 2022.07.14__浏览器和网络知识笔面试学习指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[cookie实现跨标签页通信](/2026/12/05/duiyi/1738-interview-m05-015/) ｜ 下一篇：[Websocket实现跨标签页通信](/2026/12/05/duiyi/1740-interview-m05-017/) ➡️ ｜ 返回模块 ｜ 所属合集
