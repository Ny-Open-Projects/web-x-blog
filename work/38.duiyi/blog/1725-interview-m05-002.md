---
disableNunjucks: true
title: "资源提示关键词"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "05 浏览器"]
---

# 资源提示关键词
> **合集**：笔面试专题 ｜ **模块**：05 浏览器 ｜ **阅读**：约 28 分钟 ｜ **篇目**：1725 / 2037

**导语**：浏览器资源提示关键词——**解决资源阻塞问题、大幅提高页面加载速度**。先回顾渲染流程（**JS 阻塞 DOM 构建、CSS 可能阻塞 JS 执行且阻塞渲染、FOUC**），再讲六组关键词：**defer/async、preload、prefetch（含 DNS-prefetch）、pre-render、pre-connect**——面试至少能答出有哪些、各自作用。

## 本篇路线

- **渲染流程回顾**：字节 → 字符串 → **tokenization 标记化 → DOM 树**；**DOM 两个作用**：①形成 DOM 树 ②**作为外界接口供 JS 使用**——**JS 能操作 DOM 不是 JS 的功能，是浏览器提供接口、JS 只是调用**（千万别弄混！）
- **CSS → CSSOM**（样式规则树，与 DOM 相似、针对 CSS）
- **JS 阻塞 DOM 构建**：构建 DOM 遇到 script（外部还要先下载）→ **停止解析，下载+执行完再继续**——**JS 可通过浏览器接口增删改 DOM（document.createElement），继续构建无意义** → **建议 script 写在 body 结束标签前**
- **CSS 的影响**：①**可能阻塞 JS 执行**——JS 可访问 CSSOM，CSSOM 没生成完 JS 只能等 ②**阻塞渲染**——渲染树需要 DOM+CSSOM 都准备好
- **FOUC（Flash of Unstyled Content）无样式内容显现**——早期网络差先显示无样式页面再变好，体验差 → **尽快交付 CSS**
- **最佳实践由来**：**顶部样式、底部脚本**——CSS 尽快交付、JS 等 DOM 构建完再执行
- **资源提示关键词**：
  - **defer / async**：都表示 **JS 加载不阻塞 DOM 构建**：
    - **async 异步**：**下载与 DOM 构建并行，下载完立即执行（执行时阻塞），执行完继续解析**
    - **defer 稍后**：**下载与 DOM 构建并行，DOM 构建完毕后才执行**
  - **preload 预加载**：`<link rel="preload" href="xx.css" as="style">`——**CSS/JS 都用 link 标签 + as 指定类型（style/script/image/font/document）**；**提前异步加载但不生效**，后续页面需要时才生效；**优点**：设置资源优先级 / 确定资源类型 / 判断可重用 / 符合 CSP / 发合适 Accept 头；**CanIUse 支持度高**
  - **prefetch 预获取**：`<link rel="prefetch">`——**利用浏览器空闲时间加载将来可能用到的资源——通常是非当前页的资源，加快后续页面首屏**；**缓存至少 5 分钟；跳转时未完成的请求不会中断**；**与 preload 区别：preload=当前页、prefetch=非当前页**；**dns-prefetch**：后台提前 DNS 查找（域名转 IP）减少延迟；Safari 不支持
  - **pre-render 预渲染**：与 prefetch 很像但**更进一步——后台直接渲染整个页面**（不只收集资源）；**支持度最差（基本只有谷歌）**
  - **pre-connect 预连接**：`rel="preconnect"`——**提前建立连接**（DNS 之外还有 TCP 三次握手、TLS 协商，都耗时）；**第二页直接发请求省去建连时间**；**跨域默认不带 cookie——想带加 crossorigin 属性**；火狐反而不支持了

## 一、渲染流程回顾

**HTML 解析**：字节 → 字符串 → **tokenization 标记化 → DOM 树**。**DOM 对象两个作用**：①形成 DOM 树；②**作为外界接口供外界（JS）使用**——**JS 能修改 DOM 不是 JS 的功能！是浏览器构建好 DOM 后对外提供了接口，JS 只是调用接口**。**CSS 解析成 CSSOM**（样式规则树，与 DOM 相似、针对 CSS）。

**JS 阻塞 DOM 构建**：构建 DOM 时遇到 script 标记**必须立即停止**（外部脚本还要先下载）——**下载+执行期间 HTML 解析被阻塞，JS 执行完才继续构建**。**为什么必须停**：JS 可以通过浏览器接口对 DOM 增删改查（document.createElement 加节点），**继续构建已无意义**。**这就是建议把 script 写在 body 结束标签前的原因。**

**CSS 的影响**：CSS 不改文档不阻塞解析，但——①**JS 可以访问 CSSOM**：JS 里要用样式时，**CSSOM 没构建完就会阻塞 JS 的执行**；②**阻塞渲染**：**渲染树需要 DOM 和 CSSOM 都准备好**，缺一棵就生成不了。**早期网络差时页面先显示无样式再变好——FOUC（无样式内容显现），体验很差。**

**最佳实践的由来**：**顶部样式、底部脚本**——CSS 要尽快交付；JS 等 DOM 构建完再执行。

## 二、defer 与 async

现代浏览器引入的**第一组关键词**——都表示 **JS 加载不影响 DOM 构建**，区别在执行时机：

- **async（异步）**：**下载 JS 与 DOM 构建并行进行；下载完立即执行（此时阻塞），执行完继续解析**
- **defer（稍后）**：**下载 JS 与 DOM 构建并行进行；等 DOM 构建完毕后才执行**

看瀑布图就明白：绿色=HTML 解析、紫色=下载 JS、粉色=执行 JS。正常情况下载到执行全程阻塞；**async 只有执行时阻塞；defer 连执行都等 DOM 构建完**。

## 三、preload 与 prefetch

**preload（预加载）**——写在 link 标签里：`<link rel="preload" href="style.css" as="style">`——**无论 CSS 还是 JS 都用 link 标签 + rel="preload" + as 指定内容类型（style/script/image/font/document）**。**提前异步加载，但加载完不生效——后续页面渲染需要使用时才生效**。**优点**：允许浏览器设置资源优先级、确定资源类型、判断资源是否可重用、校验是否符合内容安全策略、按类型发送合适的 Accept 请求头。**CanIUse 支持度很高。**

**prefetch（预获取）**：**利用浏览器空闲时间，加载将来可能用到的资源——通常是其他页面（非当前页）的资源，加快后续页面首屏速度**。**缓存至少 5 分钟；页面跳转时未完成的 prefetch 请求不会中断**。**与 preload 最大区别：preload 提前加载当前页资源、prefetch 加载非当前页资源**。**dns-prefetch**：**后台提前做 DNS 查找**（域名转 IP 需要时间），从 DNS 环节减少延迟。**Safari 不支持 prefetch，火狐谷歌支持（连 IE11 都支持）。**

## 四、pre-render 与 pre-connect

**pre-render（预渲染）**：与 prefetch 很像——**也收集非当前页（用户可能用的后面页面）的资源，但更进一步：直接在后台把整个页面渲染出来**（prefetch 只收集资源）。**支持度最差：基本只有谷歌支持**。

**pre-connect（预连接）**：**重点在 connect（连接）**——HTTP 请求真正发送前要建立连接：**DNS 查找（可用 dns-prefetch 提前）之外还有 TCP 三次握手、TLS 协商**，都相当耗时。**pre-connect 让浏览器预先建立连接——要用资源时直接发请求**。**跨域请求默认不带 cookie——希望带上就添加 crossorigin 属性**。**支持度：谷歌、Safari、Opera 支持，火狐反而不支持了。**

**收尾**：回顾这六组——**defer/async、preload、prefetch、pre-render、pre-connect**——面试被问到，至少能答出有哪些资源提示词、各自的作用。

## 常见疑问

- **`defer` 和 `async` 有什么区别？** 都让脚本异步加载不阻塞解析；`defer` 在文档解析完按顺序执行，`async` 下载完立即执行、不保证顺序——需要顺序用 defer，独立脚本用 async。
- **`preload` 和 `prefetch` 怎么区分？** `preload` 提前加载当前页马上要用的关键资源、优先级高；`prefetch` 预判下一页可能用的资源、空闲时加载——一个管当下、一个管未来。
- **`pre-render` 和 `pre-connect` 做什么？** `dns-prefetch`/`preconnect` 提前完成 DNS 解析和 TCP 连接，减少后续请求延迟；`prerender` 提前渲染整个页面（消耗大、谨慎用）。
- **为什么要先回顾渲染流程？** 理解 tokenization → DOM 树、CSSOM、JS 阻塞 DOM 构建等机制，才知道这些关键词解决的是哪个阻塞点——先懂原理，再记关键词。

## 本篇要点

- **DOM 两个作用**（树+接口）；**JS 操作 DOM 是调用浏览器接口不是 JS 功能**
- **JS 阻塞 DOM 构建**；**CSS 可能阻塞 JS 执行 + 阻塞渲染（渲染树需 DOM+CSSOM）**；**FOUC → 顶部样式底部脚本**
- **defer/async**：**async 下载完立即执行；defer 等 DOM 构建完执行**
- **preload=提前加载当前页（不生效等使用）；prefetch=空闲时加载非当前页（缓存 5 分钟）+ dns-prefetch**
- **pre-render 后台渲染整页（支持差）；pre-connect 预建连接（TCP/TLS）+ crossorigin 带 cookie**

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

**`frontend-interview-browser-master/frontend-interview-browser-master/15. cookie实现跨标签页通信/课堂代码/index2.html`**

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
        let cookie = document.cookie;
        console.log(`当前的 cookie 值为：${cookie}`);
        setInterval(function(){
            if(document.cookie !== cookie){
                console.log(`cookie 有更新，最新的值为 ${document.cookie}`);
                cookie = document.cookie;
            }
        },1000);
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

---

⬅️ 上一篇：[浏览器渲染流程-水印](/2026/12/05/duiyi/1724-interview-m05-001/) ｜ 下一篇：[浏览器的组成部分](/2026/12/05/duiyi/1726-interview-m05-003/) ➡️ ｜ 返回模块 ｜ 所属合集
