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

## 正文

### 一、默认行为

HTML 元素自带的行为：`<a href>` 点击**跳转**；`<form action>` 点提交**提交并跳转**。典型阻止场景：表单填完想用 **Ajax 异步提交**，就不要那一下提交跳转——把 form 的默认提交行为阻止掉。

### 二、五个 API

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

### 三、return false 的 jQuery 陷阱

- **原生 JS**：只阻止**默认行为**；
- **jQuery**：同时阻止**默认行为 + 冒泡**——两个都拦！

面试提到这条是加分项。

### 四、面试答法

五个都答，并补一句分类：

> cancelable 和 defaultPrevented 是**状态查询**，不阻止；真正能阻止默认行为的是 **preventDefault()、returnValue=false、return false** 三个。

## 本篇要点

- 默认行为：a 跳转、form 提交；阻止多为 Ajax 化表单
- 三个真阻止：**preventDefault / returnValue=false / return false**
- 两个状态位：cancelable（能不能阻止）、defaultPrevented（阻止成功没）
- return false 在 jQuery 中**连冒泡一起阻止**，原生只阻默认行为
- returnValue 源自 IE，现多数浏览器支持

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

，本篇的话，下面分析如何阻止这个事件默认行为。 这里的话，这道面试题，它其实就是问你如何阻止这个事件的这个默认行为。 那首先第一个你要搞清楚是什么？ 就是什么是默认行为？
那这个什么是默认行为？ 就是的有一些 HTML 元素它是自带行为的。 比如说，你看我这边举了个例子，比如你的一个 A 元素，那 A 元素的话，你这样子写。
然后把这个 href 一加，它的默认行为就是什么？
是不是就是跳转？ 你点击这个 a 标签之后，它就会跳转到这个这边写的这个百度。 再比如说表单，表单是不是会有一个这个 action 属性？ ，有这么一个 action 属性的话，然后接下来，你往这里面写了值，那当你一点击提交按钮的时候，它就会进行一个这个提交跳转的这个操作。
那这些的话就是什么？ 这些就是的这个 HTML 元素中的默认行为。 那有些时候这些默认行为是要阻止的，比如什么？ 比如说，比如说用的最多的就是这个表单。
表单，比如说用户在填完这个表单，然后接下来点击提交之后，然后这边想要使用这个 Ajax 来异步的把这个用户填写的信息发送到服务器，而不要就是做这个提交跳转这个行为。 那就会干嘛？ 就会把这个 form。 它这个默认的这个提交跳转的行为，会给它阻止掉，所以说这就是默认行为，以及为什么要阻止这个默认行为。
那阻止默认行为的这个方式有很多，这边简单来做一个这个总结，首先第一个，第一个叫做这个 cancelable，它是一个属性，这个属性来源于什么？ 来源于这个 event 对象，表示什么？ 表示这个事件是否可以取消。 ，是否可以取消？
它是一个只读属性，返回 true 表示可以取消，否则表示什么？ 表示这个不可取消。 好了，这边来做这么一个操作，来试一试。 按出了 C，把这个粘过来。
现在的话是不是有一个 A 标签跳转到这个百度？ ，这边，来把这个拿到，paste 等于个 document 点 get element by id，来掉这边把这个 A 标签拿到。 拿到之后，然后接下来这边就直接 log 一下，log 一下。 ，我看，我看，它是通过事件对象拿到的？
那这边给 test 绑定一个点击事件 function然后接下来的话，这边是 event这边，就打印一下 log event 点这个 cancelable cancel。 cancelable是这样子吧？ 看一下，CA N，对的然后这样这边来揣一揣，把这个打开之后，然后接下来的话，这边下面分析，这边cancel，然后这样这边点击，你看这边是不是去了？ 但一下子就没有了，为什么？
因为跳转到百度了，跳转到百度了，但是刚才。 是不是看到了的？ 再来看一下，注意，注意它跳转了，它就没了。
## 注意这边，点击看到没有？
是不是打印出了这个区？ 说明什么？ 说明就是，你的这个 a 标签这个元素，它的这个默认行为是不是可以阻止？ 它其实它的这个 cancelable 就是什么？
就是告诉你能不能阻止，能返回 true，不能返回 false，就这么简单。 但是它并不会。 去阻止，这是第一个然后接下来第二个，第二个的话是这个 prevent default，这其实是就是最常见的一种阻止默认行为的这个方式，也是用的最多的。 它也是来源于哪里？
它也是来源于，把这个阻止掉。 它也是来源于这个 event 对象，就是的事件对象。
然后接下来这边的话是 prevent prevent default
看到没有那这样这边来试一下，刷新，好，点击，点击，你看是不是就不会跳转了？ 为什么？ 因为这个 a 标签它默认行为就是这个链接跳转已经被已经被阻止掉了。 看到没有？
已经阻止掉了。 你现在点击的话，它就是无法再跳转了。 这就是第二种方式，prevent default 。 但这种方式也非常常见。
非常常见，应该知道第三种方式，第三种方式就是用的人就比较少了，知道的人也比较少。 这个属性最早是在 IE 的这个事件对象里面，但是现在的话，大多数浏览器也实现了。 它就是什么？ 它是就是给这个 event，event 是的事件对象？
给它有个属性叫做 return value， return value， return value 给它设置为。 False. We刚才是什么？ 刚才是在这个 event 事件对象上面，是不是调用 preventDefault 方法？ 调用这个对象的这个方法，这个是什么？
这个是给它的属性一个叫做 return value 的这个属性设置，设置为 false这边下面分析嘛把这个注释掉，这边然后下这边来踹一踹，刷新，刷新，走。 你看，是不是也是 OK 的？ 看到没有，也是 OK 的。 这边的话就是关于这个 return value然后下一个，下一个是这个 return false。
这个其实用的人也很多，经常就很多人图简便就直接写一个这个 return false。 它的话也可以阻止什么？ 也可以阻止这个默认行为。 但是这里有个注意点，这个注意点你一定要注意，就是这条语句，如果你是写在 jQuery 里面。
就学过一个库叫做这个 jQuery？ 如果是写在 jQuery 里面，它是同时阻止默认行为以及冒泡。
## 注意，它会阻止两个东西，它既会阻止默认行为，也会阻止冒泡
但是如果是原生 JS，比如说现在写的是不是就是原生 JS ？ 它只会干嘛？ 只会阻止默认行为。 看到没有？
这边来试一下，把这个注释掉，然后加这边的话 return。 False. 好，然后下这边刷新，你看点击，是不是也没用？ 也没有用。 但有说，那我 return true ？
那 return true ，肯定就可以了。 ，比如这边刷新，点击，你 return true，肯定是不是就可以了？ 就跳过去了。 ，这是关于这个 return false最后一个，最后一个是这个 default。
Prevented. This的话，它也不是啊用来阻止这个事件默认行为的，而是什么？ 而是表示这个默认行为有没有被阻止成功。 就你有没有被阻止到？ 阻止如果阻止成功了，它返回 true； 如果就是没有阻止成功，它返回什么？
返回 false。 ，比如说这边来踹一踹，比如这边就用这种，就用这种。 这边 event 点 prevent default 是不是阻止？ 阻止了之后，然后叫这边来 log 一下 event event 点这个什么来着？
这个？ default prevented 好，它是一个属性，代表什么？ 代表你的默认事件啊是否已经阻止这边刷新一下，点击看到没有？ 这边是不是返回的是 true？
为什么？ 因为我上面的话是不是已经？ 阻止了，好，我如果把这个的话，在上面打印，在上面打印，好，然后加这边刷新，走，是不是刚开始是 false？ 为什么？
因为刚开始你是不是没有阻止默认行为？
然后后面你阻止了，阻止了之后它打印出什么？
是不是打印出 true？ ，所以说这边哈 prevent，啊不不，这个 default prevented，好，这边总共的话就总结了这么五个。 ，所以你这边在回答的时候，你就可以把这五个都答都可以。 但是这五个的话，有两个其实不是哪两个？
一个是这个 cancelable，它是不是它表示是不是默认事件是否能够阻止？ 它并不会去阻止。 还有一个就是最后一个，最后一个是什么？ 是就是否已经阻止？
它是不是也不会去阻止？ 所以能够阻止的话就有三个，就是这个 prevent default return value。 设置为 false，然后加这边 return false，就这三个，所以这边如何阻止默认事件，你就把这三个，你把它答出来就可以了啊本篇就到这里，再见。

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

## 相关资料

- 阻止事件默认行为.md
- 更多知识.md
- 资料.md
- [-js必会常用知识点.pptx](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_js%E6%94%B6%E5%AE%98%E6%89%80%E9%9C%80%E8%B5%84%E6%96%99_2-javascript%E5%BF%85%E4%BC%9A%E5%B8%B8%E7%94%A8%E7%9F%A5%E8%AF%86%E7%82%B9_-js%E5%BF%85%E4%BC%9A%E5%B8%B8%E7%94%A8%E7%9F%A5%E8%AF%86%E7%82%B9~0fdf5a4e.pptx)
- [-运动1.pptx](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_js%E6%94%B6%E5%AE%98%E6%89%80%E9%9C%80%E8%B5%84%E6%96%99_3-JavaScript%E8%BF%90%E5%8A%A8_-%E8%BF%90%E5%8A%A81~3426ad8c.pptx)

---

⬅️ 上一篇：[DOM 事件的传播机制](/2026/12/05/duiyi/1695-interview-m03-011/) ｜ 下一篇：[递归](/2026/12/05/duiyi/1697-interview-m03-013/) ➡️ ｜ 返回模块 ｜ 所属合集
