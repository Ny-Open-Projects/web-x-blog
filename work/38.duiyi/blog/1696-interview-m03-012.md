---
disableNunjucks: true
title: "阻止事件默认行为"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "03 JavaScript"]
---

# 阻止事件默认行为
> **合集**：笔面试专题 ｜ **模块**：03 JavaScript ｜ **阅读**：约 8 分钟 ｜ **篇目**：1696 / 2037

**导语**：高频面试题——**如何阻止事件默认行为**。先答什么是默认行为，再给五种相关 API，最后明确：**真正能阻止的只有三个**，另两个是状态查询。

## 本篇路线

- 默认行为与阻止场景
- 五个 API 逐一过
- 三个真阻止 vs 两个状态位
- return false 的 jQuery 陷阱

## 一、默认行为

HTML 元素自带的行为：`<a href>` 点击**跳转**；`<form action>` 点提交**提交并跳转**。典型阻止场景：表单填完想用 **Ajax 异步提交**，就不要那一下提交跳转——把 form 的默认提交行为阻止掉。

## 二、五个 API

```javascript
test.onclick = function (event) {
  console.log(event.defaultPrevented);   // false（还没阻止）
  event.preventDefault();                 // 阻止
  console.log(event.defaultPrevented);   // true（已阻止）
};
```

| API | 类型 | 作用 |
|---|---|---|
| **cancelable** | 只读属性 | 该事件**是否可取消**（true/false）——**不阻止**，只告诉你能不能 |
| **preventDefault()** | 方法 | **最常用**的阻止方式，调用后不再执行默认行为 |
| **returnValue = false** | 属性赋值 | 最早在 **IE** 事件对象里，现在大多数浏览器也实现 |
| **return false** | 语句 | 写在处理函数末尾，**注意 jQuery 差异**（见下） |
| **defaultPrevented** | 只读属性 | 默认行为**是否已被阻止成功**——不阻止，只报告状态 |

## 三、return false 的 jQuery 陷阱

- **原生 JS**：只阻止**默认行为**；
- **jQuery**：同时阻止**默认行为 + 冒泡**——两个都拦！

面试提到这条是加分项。

## 四、面试答法

五个都答，并补一句分类：

> cancelable 和 defaultPrevented 是**状态查询**，不阻止；真正能阻止默认行为的是 **preventDefault()、returnValue=false、return false** 三个。

## 本篇要点

- 默认行为：a 跳转、form 提交；阻止多为 Ajax 化表单
- 三个真阻止：**preventDefault / returnValue=false / return false**
- 两个状态位：cancelable（能不能阻止）、defaultPrevented（阻止成功没）
- return false 在 jQuery 中**连冒泡一起阻止**，原生只阻默认行为
- returnValue 源自 IE，现多数浏览器支持

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-javascript-master/frontend-interview-javascript-master/14. 阻止事件的默认行为/阻止事件默认行为.html`**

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
    <a id="test" href="https://www.baidu.com">百度</a>
    <script>
        var test = document.getElementById("test");
        test.onclick = function(event){
            console.log(event.defaultPrevented);
            // console.log(event.cancelable);
            event.preventDefault();
            // event.returnValue = false;
            // return true;
            console.log(event.defaultPrevented);
        }
    </script>
</body>
</html>
```

**`frontend-interview-javascript-master/frontend-interview-javascript-master/26. 尺寸和位置/尺寸和位置.html`**

```markup
<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Document</title>
    <style>
        * {
            margin: 0;
            padding: 0;
        }

        body{
            height: 5000px;
        }

        /* .container {
            width: 200px;
            height: 200px;
            background-color: red;
            border: 5px solid;
            overflow: auto;
            padding: 10px;
            margin: 20px;
        } */
        .container {
            width: 200px;
            height: 200px;
            background-color: skyblue;
            border: 1px solid;
            overflow: auto;
            padding: 10px;
            margin: 20px;
            position: relative;
        }

        .item {
            width: 50px;
            height: 50px;
            background-color: blue;
            position: absolute;
            left: 100px;
            top: 100px;
        }
    </style>
</head>

<body>
    <div id="container" class="container" style="width:400px">Lorem ipsum dolor sit amet consectetur adipisicing elit.
        Dolores provident
        mollitia distinctio cupiditate earum, odio delectus quis sapiente! Veritatis, minus, praesentium suscipit
        adipisci impedit ipsa eos dolor amet possimus illo eum aperiam! Atque at eveniet corrupti quas non voluptate?
        Neque rerum alias numquam totam mollitia nemo nihil asperiores animi pariatur dolorum cum magni nesciunt, quasi
        eius obcaecati fugiat, officia maxime ullam ducimus quia! Perferendis unde rerum, a consequatur incidunt
        accusantium recusandae dolorum aspernatur. Suscipit ipsam inventore id. Repellendus ad vitae dolores ipsam
        quibusdam architecto ex magni illum quisquam? Sunt ullam error eum a magni architecto consequatur sed nobis
        obcaecati quo.</div>
    <!-- <div id="container" class="container">
        <div id="item" class="item"></div>
    </div> -->
    <script>
        var container = document.getElementById("container");
        console.log("clientWidth:", container.clientWidth); // 220
        console.log("clientHeight:", container.clientHeight); // 220
        // console.log("offsetWidth:", container.offsetWidth); // 230
        // console.log("offsetWidth:", container.offsetWidth); // 230
        // console.log("clientTop:", container.clientTop); // 5
        // console.log("clientLeft:", container.clientLeft); // 5

        // var item = document.getElementById('item');
        // console.log(item.offsetParent); // 100
        // console.log(item.offsetLeft); // 100
        // console.log(item.offsetTop);

        // console.log("scrollHeight:", container.scrollHeight);
        // console.log("scrollWidth:", container.scrollWidth);

        // container.onscroll = function () {
        //     console.log("scrollTop:", container.scrollTop);
        //     console.log("scrollLeft:", container.scrollLeft);
        // }

        // console.log(container.style.width);

        container.onclick = function (ev) {
            var evt = ev || event;
            console.log("clientXY::" + evt.clientX + ":" + evt.clientY);
            console.log("screenXY::" + evt.screenX + ":" + evt.screenY);
            console.log("offsetXY::" + evt.offsetX + ":" + evt.offsetY);
            console.log("pageXY::" + evt.pageX + ":" + evt.pageY);
        }
    </script>
</body>

</html>
```

**`frontend-interview-javascript-master/frontend-interview-javascript-master/20. 函数防抖和节流/函数防抖和节流.html`**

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
    <input type="text" name="" id="txt">
    <script>
        var txt = document.getElementById("txt");

        /**
         * func：一定时间后要执行的函数
         * wait：等待的时间，单位是毫秒
         */
        // function debounce(func, wait){
        //     var timeId = null; // 存储 setTimeout 返回的 id
        //     return function(...args){
        //         if(timeId){
        //             // 进入此 if，说明目前处于等待当中，但是由于又调用了，所以需要重新开始计时
        //             clearTimeout(timeId);
        //         }
        //         timeId = setTimeout(function(){
        //             func(...args);
        //         },wait)
        //     }
        // }

        // 该函数是一个通过函数，它的作用是将另外一个函数变成防抖函数
        // 该函数接收两个参数 1. 要将哪一个函数变成发抖的函数 2. 要隔的时间
        // 该函数会返回一个新的函数
        // var debounceHandle = debounce(function(event){
        //     console.log(event.target.value);
        // }, 500)


        // 函数节流
        // 1. 时间戳的形式来实现

        /*
         * func ： 要执行的函数
         * wait： 间隔的时间
         */

        // function throttle(func, wait) {
        //     var pre = 0; // 上一次时间，只不过一开始的时候为 0 
        //     return function(...args){
        //         var now = new Date(); // 获取最新的时间戳
        //         if(now - pre > wait){
        //             // 进入此 if，说明时间已经到了等待时间那么长，可以执行一次
        //             func(...args);
        //             // 更新上一次的时间
        //             pre = now;
        //         }
        //     }
        // }

        // 2. 使用定时器来实现
        function throttle(func, wait) {
            var timeId = null;
            return function(...args){
                if(!timeId){
                    func(...args);
                    timeId = setTimeout(function(){
                        timeId = null;
                    },wait);
                }
            }
        }

        var throttleHandle = throttle(function(event){
            console.log(event.target.value);
        }, 2000)


        txt.onkeyup = function (event) {
            throttleHandle(event);
        }

    </script>
</body>

</html>
```

**`资料-保存自资料资料.pdf/js收官所需资料/2-javascript必会常用知识点/index.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>Document</title>
    <style>
        /* div {
            border: 1px solid black;
            width: 200px;
            height: 100px;;
        } */

        body {
            height: 3000px;
        }

        #wrapper {
            position: absolute;
            top: 1500px;
        }
    </style>
</head>
<body>
    <!-- <p>
        <label for="demo">username:</label>
        <input type="text" id='demo'>
    </p>

    <input type="text" value='ccc' id='demo2'>
    <input type="checkbox" checked='checked' id='demo3'>

    <div id='wrapper'></div> -->

    <div class="wrapper" id='ow'>
        <p class='    demo   active   box    '>
            <span class='   active   '></span>
            <span class='demo  box'></span>
        </p>
        <p class='demo'>
            <span class='   demo    active'></span>
        </p>
    </div>
    <script>

  

        //一. 要说 DOCTYPE 渲染模式，其和最后页面被展示的效果有关系，那我们深入浅出一下吧

        // 浏览器请求页面大致经历了哪些过程
        // 1. 发送url，DNS查询，请求IP地址
        // 2. TCP三次握手
        // 3. 服务器响应内容
        // 4. 按照成哥讲的js时间线理解js解析执行的过程就好
        // 5. 渲染页面： DOM树 CSSDOM树，生成RENDER树，布局，渲染
        // 6. TCP四次挥手


        // 这一过程有很多部分参与，说一下浏览器的组成，和组成部分的功能。
        // 这里着重说一下渲染页面这部分，有渲染引擎主要参与
        // 细化一下来说其渲染的过程：.... 


        // 在布局这块 是由不同渲染模式来定义不同的规则的
        // 拿一个举例子  IE6怪异模式盒子模型 和 标准模式盒子模型    IE6怪异模式和标准模式的margin: 100 auto 0;
        // 总结一下: 渲染的最后效果，由于采取模式的不同而产生了不同的效果
        // 我们能大概了解了渲染模式是什么意思有什么样的作用。

        // IE6怪异模式其实现在主流浏览器都已经不然兼容了（不去迎合了，被废弃掉了）但我们可以见到了解一下历史以及上述的过程吗。

        // 为什么要有怪异模式和标准模式的区别-》向前兼容

        // 如何控制显示页面的浏览器采取什么样的模式来渲染  DOCTYPE


        // 二.

        // Label 标签

        // var oLabel = document.getElementsByTagName('label')[0];
        // oLabel.onclick = function () {
        //     console.log(this);
        // }
        // var oInput = document.getElementById('demo');
        // oInput.onclick = function () {
        //     console.log(this);
        // }
    

        // 属性特性
        // 特性天生就可以具有的如 id type class value checked  有映射关系 js对象->html标签
        // 属性包含特性  非特性的属性 data cst log times等等    无映射关系 js对象->html标签
        // setAttribute getAttribute 是属性就能赋值
        // jq源码  attr prop底层原理就是这个


        // 图片预加载 有充裕的能力时可以这么做
        // 加载图片一点点出现，用户体验比较差

        // var oImage = new Image();
        // oImage.src = 'https://ss3.bdstatic.com/70cFv8Sh_Q1YnxGkpoWK1HF6hhy/it/u=2187922730,604631233&fm=27&gp=0.jpg';
        // oImage.onload = function () {
        //     document.body.appendChild(this);
        // }

        // 图片懒加载
        // BOM中说了

        // 淘宝 图片预加载+懒加载

        // HTMLDivElement.prototype.checkSelf = function () {
        //     if (!this.lock) {
        //         if(this.offsetTop < window.innerHeight + window.pageYOffset) {
        //             console.log('start')
        //             this.lock = true;
        //             var iSpeed = 0.01;
        //             // var self = this;
        //             setTimeout(function () {
        //                 var oImage = new Image();
        //                 oImage.src = 'https://ss3.bdstatic.com/70cFv8Sh_Q1YnxGkpoWK1HF6hhy/it/u=2187922730,604631233&fm=27&gp=0.jpg';
        //                 oImage.onload = function () {
        //                     wrapper.appendChild(this);
        //                 }
        //             }, 1500);

        //         }
        //     }

        // }

        // window.onscroll = function () {
        //     wrapper.checkSelf();
        // }


        // Math.random() [0, 1)

        //  12-36     36-12=24   24 * Math.random() -> [0, 24)  再加 12    12 + 24 * Math.random() -> [12, 36)

        // var n = Math.random() * 100;
        // if (n <= 1) {
        //     console.log('one')
        // }else if (n <= 10) {
        //     console.log('two');
        // }else if (n < 50) {
        //     console.log('three');
        // }else {
        //     console.log('thank you')
        // }

        // 文档碎片
        // docuemnt.createDocumentFragment();
        
        // 集中操作减少布局计算（重排）和绘制次数（重绘）
        // 理想很丰满显示很骨干
        // 其实可以采用字符串拼接的方式
        // 操作DOM成本高，所以可以采用虚拟DOM来搞定
        // 虚拟DOM简单原理


        // 断点调试


        // 封装className 
        // document.getElementsByClassName()
        document.getElementsByClassName = undefined;
        Element.prototype.getElementsByClassName = Document.prototype.getElementsByClassName = document.getElementsByClassName || function (_className) {
            // this DOM
            // 如果 children不兼容的话这里也要通过childNodes来做一下兼容
            var allDomArray = [].slice.call(document.getElementsByTagName('*'), 0);
            var newDomArray = [];
            function trimClassName (dom) {
                var reg = /\s+/g;
                // 把所有的空格变成一个先
                var newClassStr = dom.className.replace(reg, ' ');
                return newClassStr;
            }

            allDomArray.forEach(function (ele, index) {
                var newClassStr = trimClassName(ele).trim();
                var classNameArray = newClassStr.split(' ');
                classNameArray.forEach(function (className, index) {
                    if (className == _className) {
                        newDomArray.push(ele);
                    }
                })
            });
            return newDomArray;
        }


    


    </script>

</body>
</html>
```

## 技术图示

![ad.gif](/images/duiyi/24249318b937.jpg.jpg)

*ad.gif*

![img_01@1x.png](/images/duiyi/1fa4a9261d07.jpg.jpg)

*img_01@1x.png*

![img_01@2x.png](/images/duiyi/c2215be632ad.jpg.jpg)

*img_01@2x.png*

---

⬅️ 上一篇：[DOM 事件的传播机制](/2026/12/05/duiyi/1695-interview-m03-011/) ｜ 下一篇：[递归](/2026/12/05/duiyi/1697-interview-m03-013/) ➡️ ｜ 返回模块 ｜ 所属合集
