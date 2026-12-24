---
disableNunjucks: true
title: "浏览器的组成部分"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "05 浏览器"]
---

# 浏览器的组成部分
> **合集**：笔面试专题 ｜ **模块**：05 浏览器 ｜ **阅读**：约 15 分钟 ｜ **篇目**：1726 / 2037

**导语**：浏览器面试题——**七大组成部分**：用户界面/浏览器引擎/渲染引擎/网络/JS 解释器/UI 后端/数据存储。不影响写代码，但答出来加分。

## 本篇路线

- 浏览器是干嘛的
- 七大组件总览
- 渲染引擎与关键渲染路径
- JS 解释器各家引擎
- UI 后端与数据存储

## 一、浏览器是干嘛的

显示**从服务器检索到的 Web 资源**——不只是网页，PDF/图片/音视频都是 Web 资源。内部由一组结构良好的组件协作完成显示。

## 二、七大组件总览

1. **用户界面**：地址栏/前进后退/书签/菜单等窗口部件；
2. **浏览器引擎**：UI 与渲染引擎之间的**桥梁**——接收 UI 输入，操作渲染引擎显示资源；
3. **渲染引擎**：解析 HTML/CSS 并渲染（各家不同：Firefox=Gecko、Safari=WebKit、Chrome/Opera15+=Blink、IE=Trident）；
4. **网络**：处理各种网络通信（页面显示后仍有 ajax 与服务器通信）；
5. **JS 解释器**：执行 JS 脚本（执行时**会阻塞 DOM 树构建**——旧知识）；
6. **UI 后端**：绘制基础部件（下拉框/文本框/按钮）；
7. **数据存储（持久层）**：cookie/localStorage/IndexedDB 等。

## 三、渲染引擎与关键渲染路径

渲染流程（关键渲染路径，第一节知识的复习）：

> 字节数据 → 字符串 → **标记化**（把标签逐个提出）→ **DOM 节点 → DOM 树**；
> CSS 同理 → **CSSOM 样式规则树**；
> 两树**合并 → 渲染树** → **布局**（确定每盒的盒模型）→ **重绘（确定像素）→ 绘制** → 显示。

## 四、JS 解释器各家引擎

Chrome=**V8**（Node.js 就建在 V8 上，最值得研究）、Mozilla=**SpiderMonkey**（蜘蛛猴）、Edge=Chakra、Safari=JavaScriptCore（Nitro/WebKit 系）——每个浏览器必有 JS 解释器，只是实现不同。

## 五、UI 后端与数据存储

- **UI 后端**：中间商角色——向下调**操作系统接口**绘制单选框/下拉列表等部件，向上封装给用户界面。**你页面里的 checkbox 是操作系统画的，不是浏览器画的**；
- **数据存储**：持久层，cookie/localStorage/IndexedDB——下一课讲离线存储。

面试话术：这问题不影响写代码，但答出来显得爱钻研；答不出也不代表编程能力差。**通读一遍记住七个名字即可**。

## 本篇要点

- 七大件：**UI / 浏览器引擎（桥梁）/ 渲染引擎 / 网络 / JS 解释器 / UI 后端 / 数据存储**
- 渲染路径：**DOM 树 + CSSOM 树 → 渲染树 → 布局 → 重绘 → 绘制**
- 渲染引擎：Gecko/WebKit/Blink/Trident；JS 引擎：**V8**/SpiderMonkey/Chakra
- **UI 部件是操作系统提供的**（UI 后端做中间商）
- JS 执行会**阻塞 DOM 构建**

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-browser-master/frontend-interview-browser-master/07. File API/File API课堂代码/index.html`**

```markup
<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Document</title>
    <style>
        .uploadImg{
            width: 150px;
            height: 150px;
            border: 1px dashed skyblue;
            border-radius: 30px;
            position: relative;
            cursor: pointer;
        }
        .cross{
            width: 30px;
            height: 30px;
            position: absolute;
            left: calc(50% - 15px);
            top: calc(50% - 15px);
        }
        .cross::before{
            content: "";
            width: 30px;
            height: 2px;
            background-color: skyblue;
            position: absolute;
            top: calc(50% - 1px);
        }
        .cross::after{
            content: "";
            width: 30px;
            height: 2px;
            background-color: skyblue;
            position: absolute;
            left: calc(50% - 15px);
            top: calc(50% - 1px);
            transform: rotate(90deg);
        }
        input[type="file"]{
            display: none;
        }
    </style>
</head>

<body>
    <label>
        <input type="file" name="" id="file">
        <div class="uploadImg">
            <div class="cross"></div>
        </div>
    </label>
    <script>
        var file = document.querySelector("#file");
        var div = document.querySelector(".uploadImg");
        var cross = document.querySelector(".cross");
        file.onchange = function(event){
            var fileHandle = event.target.files[0];
            var reader = new FileReader();
            reader.readAsDataURL(fileHandle);
            reader.onload = function(event){
                div.style.background = `url(${event.target.result}) center/cover no-repeat`;
                cross.style.opacity = 0;
            }
        }
    </script>
</body>

</html>
```

**`frontend-interview-browser-master/frontend-interview-browser-master/01. 浏览器的渲染流程/课堂代码/动画.html`**

```markup
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Document</title>

    <style>
      .ball {
        width: 100px;
        height: 100px;
        background: #f40;
        border-radius: 50%;
        margin: 30px;
      }
      .ball1 {
        animation: move1 1s alternate infinite ease-in-out;
      }
      .ball2 {
        position: fixed;
        left: 0;
        animation: move2 1s alternate infinite ease-in-out;
      }
      @keyframes move1 {
        to {
          transform: translate(100px);
        }
      }
      @keyframes move2 {
        to {
          left: 100px;
        }
      }
    </style>
  </head>
  <body>
    <button id="btn">死循环</button>
    <div class="ball ball1"></div>
    <div class="ball ball2"></div>
    <script>
      function delay(duration) {
        var start = Date.now();
        while (Date.now() - start < duration) {}
      }
      btn.onclick = function () {
        delay(5000);
      };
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

---

⬅️ 上一篇：[资源提示关键词](/2026/12/05/duiyi/1725-interview-m05-002/) ｜ 下一篇：[浏览器离线存储概述](/2026/12/05/duiyi/1727-interview-m05-004/) ➡️ ｜ 返回模块 ｜ 所属合集
