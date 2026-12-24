---
disableNunjucks: true
title: "Node的事件循环"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "03 JavaScript"]
---

# Node的事件循环
> **合集**：笔面试专题 ｜ **模块**：03 JavaScript ｜ **阅读**：约 60 分钟 ｜ **篇目**：1704 / 2037


# 笔面试题（20）：Node 的事件循环（含浏览器事件循环对比）

本篇讲浏览器和 Node.js 的事件循环。偏理论、平时写代码用不到，**但面试爱问**——面试时尽量展开讲一两分钟，别一句话答完。

## 一、先搞清进程和线程

- **进程 = CPU 资源分配的最小单位**；**线程 = CPU 调度的最小单位**；
- 类比：**进程 = 工厂，线程 = 工人**——一个进程由一个或多个线程组成（一比 n）；同一进程内的线程**共享内存空间**（工人共享工厂资源）；**多个进程之间相互隔离、互不影响**；
- **多进程**：同一时间多个进程处于运行状态（开音乐 + 编辑器 + 浏览器互不影响）；**多线程**：一个进程内多个线程执行不同任务——典型就是浏览器：渲染一个网页是多线程协作的结果；
- **Chrome 的特点：一个标签页一个进程**（任务管理器可见），所以某个标签页崩了不影响别的（进程隔离是故意设计的）。

## 二、浏览器渲染进程的常驻线程

| 线程 | 职责 |
| --- | --- |
| **GUI 渲染线程** | 解析 HTML/CSS、构建 DOM 树、渲染页面 |
| **JS 引擎线程** | 执行 JS——**与 GUI 线程互斥**（JS 执行时渲染暂停：这就是"JS 阻塞页面渲染"、script 放底部的根源——防止执行中改 DOM 导致反复重渲染） |
| 定时器触发线程 | setTimeout/setInterval 的**计时**（JS 线程只有一根，不可能自己边执行代码边计时） |
| 事件触发线程 | 响应用户事件、定时器结束后的回调 |
| 异步 HTTP 请求线程 | Ajax 请求的发送与结果接收 |

**"JS 是单线程语言"的准确含义**：执行 JS 代码的只有一个线程，不是整个浏览器单线程。

## 三、浏览器事件循环：宏任务与微任务

异步任务分两类，各有自己的队列：

- **宏任务**：setTimeout、setInterval、requestAnimationFrame（⚠️ setImmediate 是 Node 独有，浏览器没有）；
- **微任务**：Promise.then（Promise 整体）、queueMicrotask 等。

**执行顺序（⭐ 核心）**：

1. 执行同步代码（script 本身算一个宏任务）；
2. 同步执行中遇到的异步任务，交给对应线程处理，**完成后**其回调进入宏/微任务队列；
3. script 执行完 → **清空整个微任务队列（注意是全部）**；
4. 取**一个**宏任务执行 → 执行中产生的微任务在**该宏任务结束后再次全部清空** → 再取下一个宏任务……**每执行完一个宏任务，都要清空一次微任务队列**；
5. 期间穿插渲染（更新页面），循环直到两个队列都空。

**做题套路**：先写出宏任务队列、微任务队列各有哪些，再按顺序推演。

```js
console.log("script start");        // 同步：script start
setTimeout(() => console.log("timeout"));       // 宏任务队列
Promise.resolve().then(() => console.log("promise1"));   // 微任务
Promise.resolve().then(() => console.log("promise2"));   // 微任务
console.log("script end");          // 同步：script end
// 输出：script start → script end → promise1 → promise2 → timeout
```

进阶题（宏任务里嵌微任务）：

```js
Promise.resolve().then(() => { console.log("promise1"); setTimeout(() => console.log("timeout2")); });
setTimeout(() => { console.log("timeout1"); Promise.resolve().then(() => console.log("promise2")); });
// 输出：promise1 → timeout1 → promise2 → timeout2
```

## 四、Node.js 的事件循环（libuv 六阶段）

**Node 架构**：V8 解析 JS → 调用 **libuv**（C++ 写的库）→ libuv 与操作系统打交道、把不同任务分配给不同线程、形成事件循环 → 结果以异步方式返回 V8 → 返回用户。

libuv 把事件循环分为**六个阶段**：

| 阶段 | 职责 |
| --- | --- |
| **timers** | 执行 setTimeout / setInterval 的回调 |
| pending callbacks (I/O callbacks) | 处理上一轮循环少数未执行的 I/O 回调 |
| idle/prepare | Node 内部使用（想用也用不了，忽略） |
| **poll（轮询）** | ⭐ 最重要：执行 I/O 回调（文件读取、网络）；队列为空时检查 check 队列 |
| **check** | 执行 setImmediate 回调 |
| close callbacks | socket 的 close 事件回调 |

**日常只需要关心三个阶段：timers、poll、check**。异步任务的归属：setTimeout/setInterval → timers；setImmediate → check；**其余（文件 I/O、网络等）基本都进 poll**。

**poll 阶段的两件事**：①poll 队列不为空 → **同步遍历执行全部回调，直到清空或达到系统限制**（哪怕期间 timer 时间到了、回调进了 timers 队列，也不管——先把 poll 清完）；②队列为空 → 看 check 队列有没有 setImmediate，有就去执行 check；都没有就在这里**等待**新异步任务进入（这就是"轮询"的含义）。

**定时器时间不准**：

```js
const fs = require("fs");
const start = Date.now();
setTimeout(() => console.log("timeout 花费:", Date.now() - start), 200);  // 进 timers
fs.readFile("./index.js", "utf-8", () => {                                 // 进 poll
  const s = Date.now();
  while (Date.now() - s < 500) {}    // 回调里强行延时 500ms
  console.log("文件读取结束");
});
// timeout 实际花了 500+ms 而不是 200ms！
```

原因：poll 先有任务 → 同步执行读文件回调并延时 500ms，期间 timeout 的 200ms 早就到了、回调已进 timers 队列，**但 poll 不清空绝不轮到 timers** → 指定时间只是"尽快执行"的下限。再复制一份读文件的话 timeout 甚至拖到 1000+ms。

## 五、Node 中的微任务与两个注意点

**Node 里每执行完一个队列中的一个任务，就清空一次微任务队列**（浏览器是"每个宏任务后清空"；Node 是"六个队列里每个任务后清空"——这是两者的核心差异）。

**注意点 1：setTimeout(fn, 0) vs setImmediate 执行顺序不一定！** 前者进 timers、后者进 check；主模块（I/O 之外）里谁在前取决于机器状态——setTimeout(fn, 0) 实际约 1ms，若回调先入了 timers 队列就先执行 timeout，反之机器卡了一下就先走 check 执行 immediate。**但在 I/O 回调（如 fs.readFile 回调）内部调用时，一定先 setImmediate 后 setTimeout(fn, 0)**——poll 阶段执行完下一步就是 check，还没轮到下一轮的 timers。

**注意点 2：process.nextTick**：进入**微任务队列**，且**优先级高于 Promise.then**：

```js
Promise.resolve().then(() => console.log("promise1"));
process.nextTick(() => console.log("nextTick1"));
// 微任务执行顺序：nextTick1 → promise1
```

## 六、笔试总结（两句话 + 展开话术）

- **浏览器**：宏任务队列 + 微任务队列两个队列；每执行完一个宏任务清空一次微任务队列；
- **Node**：libuv 六个阶段（重点 timers/poll/check）；**每个任务队列中的每个任务执行完毕后清空微任务队列**；setImmediate 在 check、setTimeout 在 timers、nextTick 是最高优先级微任务。

笔试写结论，口头面试展开讲细节（哪些任务进哪个队列、poll 阻塞 timers 的例子、nextTick 优先级）——一个问题讲一两分钟，面试官印象分才高。本篇完。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-javascript-master/frontend-interview-javascript-master/24. Node的事件循环/Node的事件循环.js`**

```javascript
// const start = Date.now(); // 获取当前的时间戳

// setTimeout(function fn1() {
//     console.log('setTimeout', Date.now() - start);
// }, 200)

// const fs = require('fs');
// fs.readFile('./index.js', 'utf-8', function f2() {
//     console.log('文件读取结束');
//     const start = Date.now();
//     // 强行延时 500 毫秒
//     while (Date.now() - start < 500) { }
// })
// fs.readFile('./index.js', 'utf-8', function f2() {
//     console.log('文件读取结束2');
//     const start = Date.now();
//     // 强行延时 500 毫秒
//     while (Date.now() - start < 500) { }
// })

// timer 队列：setTimeout
// poll 队列：readFile

// check 阶段

// console.log('start');
// setTimeout(()=>{
//     console.log('timer1');
//     Promise.resolve().then(function(){
//         console.log('promise1');
//     })
// },0)
// setTimeout(()=>{
//     console.log('timer2');
//     Promise.resolve().then(function(){
//         console.log('promise2');
//     })
// },0)
// Promise.resolve().then(function(){
//     console.log('promise3');
// })
// console.log('end');

// Promise 会被放入到微任务队列
// 会先清空微任务队列，再执行其他任务队列的回调任务
// start
// end
// promise3
// timer1
// promise1
// timer2
// promise2

// timer ：
// 微任务：

// setTimeout(function timeout() {
//     console.log('timeout');
// }, 0);
// setImmediate(function immediate() {
//     console.log('immediate');
// });

// const fs = require('fs');
// fs.readFile('./index.js', 'utf-8', function () {
//     setTimeout(() => {
//         console.log('timeout');
//     }, 0)
//     setImmediate(function immediate() {
//         console.log('immediate');
//     });
// })

// setTimeout(() => {
//     console.log('timer1')
//     Promise.resolve().then(function () {
//         console.log('promise1')
//     })
// }, 0)
// process.nextTick(() => {
//     console.log('nextTick')
//     process.nextTick(() => {
//         console.log('nextTick')
//         process.nextTick(() => {
//             console.log('nextTick')
//             process.nextTick(() => {
//                 console.log('nextTick')
//             })
//         })
//     })
// })

// nextTick
// nextTick
// nextTick
// nextTick
// timer1
// promise1


// timers : setTimeout
// 微任务队列：

setTimeout(()=>{
    console.log('timer1')
    Promise.resolve().then(function() {
        console.log('promise1')
    })
    process.nextTick(() => {
        console.log('nexttick');
    })
}, 0)
setTimeout(()=>{
    console.log('timer2')
    Promise.resolve().then(function() {
        console.log('promise2')
    })
}, 0)

// 证明 nextTick 和 Promise 都是放入微任务队列
// 但是前者比后者的优先级高


// timer：setTimeout2
// 微任务：

// timer1
// nexttick
// promise1
// timer2
// promise2
```

**`frontend-interview-javascript-master/frontend-interview-javascript-master/24. Node的事件循环/Node的事件循环.html`**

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
        // 题目1:
        // console.log('script start');
        // setTimeout(function () {
        //     console.log('setTimeout');
        // }, 0);

        // Promise.resolve().then(function () {
        //     console.log('promise1');
        // }).then(function () {
        //     console.log('promise2');
        // });

        // console.log('script end');

        // script start
        // script end
        // promise1
        // promise2
        // setTimeout

        // 宏任务队列：setTimeout
        // 微任务队列：promise1、promise2

        // 题目2
        Promise.resolve().then(() => {
            console.log('Promise1')
            setTimeout(() => {
                console.log('setTimeout2')
            }, 0)
        })
        setTimeout(() => {
            console.log('setTimeout1')
            Promise.resolve().then(() => {
                console.log('Promise2')
            })
        }, 0)

        // Promise1
        // setTimeout1
        // Promise2
        // setTimeout2

        // 宏任务队列：setTimeout2
        // 微任务队列：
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

**`资料-保存自资料资料.pdf/js收官所需资料/3-JavaScript运动/code/index.html`**（共 251 行，截取前 250 行）

```vue
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>Document</title>
    <style>
        /* div {
            width: 100px;
            height: 100px;
            background: orange;
            position: absolute;
            left: 500px;
            top: 0px;
        }
        button {
            margin-top: 150px;
        }
        span {
            position: absolute;
            left: 300px;
            top: 0px;
            width: 1px;
            height: 100px;
            background: black;
        } */
        /* .wrapper {
            width: 400px;
            height: 80px;
            background: orange;
            position: absolute;
            left: -400px;
            top: 200px;
        }
        .wrapper span {
            width: 50px;
            height: 80px;
            background: red;
            position: absolute;
            right: -50px;
            top: 0px;
        } */


        div {
            position: absolute;
            left: 0px;
            width: 100px;
            height: 100px;
            background: red;
            opacity: 1;
        }
        #topDiv {
            top: 200px;
        }
        #bottomDiv {
            top: 400px;
        }
    </style>
</head>
<body>
    <!-- <div></div>
    <span></span>
    <button id='btn'>run</button> -->


    <!-- <div class="wrapper">
        <span></span>
    </div> -->
<!-- 
    <div id='demo'></div> -->

    <!-- <div></div>
    <div></div>
    <div></div>
    <div></div> -->

    <div id='topDiv'></div>
    <div id="bottomDiv"></div>
    <script>
        // js div
        // width -> 100 400   height 100 400   left 0 200  top 200 300 opacity 1 0.5
        // {width: 400, height: 400, left: 200, top: 300, opacity: 50}

        var oTopDiv = document.getElementById('topDiv');
        var oBottomDiv = document.getElementById('bottomDiv');
        oTopDiv.onclick = function () {
            startMove(this, {width: 400, height: 400, left: 200, top: 300, opacity: 50}, function () {
                startMove(oBottomDiv, {width: 400, height: 400, left: 200, top: 300, opacity: 50}, function () {
                    alert('over');
                })
            })
        }
        function getStyle (dom, attr) {
            if (window.getComputedStyle) {
                return window.getComputedStyle(dom, null)[attr];
            }else {
                return dom.currentStyle[attr];
            }
        }

        function startMove (dom, attrObj, callback) {
            clearInterval(dom.timer);
            var iSpeed = null, iCur = null;
            dom.timer = setInterval(function () {
                var bStop = true;
                for (var attr in attrObj) {
                    // 'width' 'height' 
                    if (attr == 'opacity') {
                        iCur = parseFloat( getStyle(dom, attr) ) * 100;
                    }else {
                        iCur = parseInt( getStyle(dom, attr) );
                    }
                    iSpeed = (attrObj[attr] - iCur) / 7;
                    iSpeed = iSpeed > 0 ? Math.ceil(iSpeed) : Math.floor(iSpeed);
                    if (attr == 'opacity') {
                       dom.style.opacity = (iCur + iSpeed) / 100; 
                    }else {
                       dom.style[attr] = iCur + iSpeed + 'px';
                    }
                    if (iCur != attrObj[attr]) {
                        bStop = false;
                    }
                }
                if (bStop) {
                    clearInterval(dom.timer);
                    typeof callback == 'function' && callback();
                }
            }, 30);
        }

        // var timer = null;
        // var oDivArray = document.getElementsByTagName('div');

        // oDivArray[0].onclick = function () {
        //     startMove(this, 'width', 400);
        // }

        // oDivArray[1].onclick = function () {
        //     startMove(this, 'height', 400);
        // }
        // oDivArray[2].onclick = function () {
        //     startMove(this, 'borderWidth', 20);
        // }

        // oDivArray[3].onclick = function () {
        //     startMove(this, 'opacity', 50);
        // }

        // function startMove (dom, attr, target) {
        //     clearInterval(dom.timer);
        //     var iSpeed = null, iCur = null;
        //     dom.timer = setInterval(function () {
        //         if (attr == 'opacity') {
        //             iCur = parseFloat( getStyle(dom, attr) ) * 100;
        //         }else {
        //             iCur = parseInt( getStyle(dom, attr) );
        //         }
        //         iSpeed = (target - iCur) / 7;
        //         iSpeed = iSpeed > 0 ? Math.ceil(iSpeed) : Math.floor(iSpeed);
        //         if (iCur == target) {
        //             clearInterval(dom.timer);
        //         }
        //         if (attr == 'opacity') {
        //             dom.style.opacity = ( iCur + iSpeed ) / 100;
        //         }else {
        //             dom.style[attr] = iCur + iSpeed + 'px';
        //         }   
        //     }, 30)
        // }


        // for (var i = 0; i < oDivArray.length; i++) {
        //     oDivArray[i].onmouseenter = function () {
        //         startMove(this, 400);
        //     }
        //     oDivArray[i].onmouseleave = function () {
        //         startMove(this, 100);
        //     }
        // }
        // var oDiv = document.getElementById('demo');
        // var oDiv = document.getElementsByClassName('wrapper')[0];
        // oDiv.onmouseenter = function () {
        //     startMove(this, 0);
        // }
        // oDiv.onmouseleave = function () {
        //     startMove(this, -400);
        // }

        // oDiv.onclick = function () {
        //     startMove(this, 50);
        // }

        //  function startMove (dom, target) {
        //     clearInterval(dom.timer);
        //     var iSpeed = null, iCur = null;
        //     dom.timer = setInterval(function () {
        //         iCur = parseInt( getStyle(dom, 'width') );
        //         iSpeed = ( target - iCur ) / 7;
        //         // .... 
        //         iSpeed = iSpeed > 0 ? Math.ceil(iSpeed) : Math.floor(iSpeed);
        //         if (iCur == target) {
        //             clearInterval(dom.timer);
        //         }else {
        //             dom.style.width = iCur + iSpeed + 'px';
        //         }
        //     }, 30);
        // }       


        // function startMove (dom, target) {
        //     clearInterval(timer);
        //     var iSpeed = null, iCur = null;
        //     timer = setInterval(function () {
        //         iCur = parseFloat( getStyle(dom, 'opacity') ) * 100;
        //         iSpeed = (target - iCur) / 7;
        //         iSpeed = iSpeed > 0 ? Math.ceil(iSpeed) : Math.floor(iSpeed);
        //         if (iCur == target) {
        //             clearInterval(timer);
        //         }else {
        //             // 0 - 1    iCur * 100 target * 100 iSpeed * 100  iCur + iSpeed 0 - 100 /  100
        //             dom.style.opacity = (iCur + iSpeed) / 100;
        //         }
        //     }, 30)
        // }


        // var oDiv = document.getElementsByTagName('div')[0];
        // var oBtn = document.getElementById('btn');
        // oBtn.onclick = function () {
        //     // s = vt t s
        //     startMove(oDiv, 300);
        // }
        // 物体的速度 距离目标点越近 就越小 当到达目标点时 速度减小为0
        // function startMove (dom, target) {
        //     clearInterval(timer);
        //     var iSpeed = null;
        //     timer = setInterval(function () {
        //         iSpeed = (target - oDiv.offsetLeft) / 7;
        //         // .... 
…（原文过长，此处省略）
```

**`frontend-node-master/frontend-node-master/1-12. node生命周期/面试题2.js`**

```javascript
async function async1() {
  console.log("async1 start");
  await async2();
  console.log("async1 end");
}
async function async2() {
  console.log("async2");
}
console.log("script start");
setTimeout(function() {
  console.log("setTimeout0");
}, 0);
setTimeout(function() {
  console.log("setTimeout3");
}, 3);
setImmediate(() => console.log("setImmediate"));
process.nextTick(() => console.log("nextTick"));
async1();
new Promise(function(resolve) {
  console.log("promise1");
  resolve();
  console.log("promise2");
}).then(function() {
  console.log("promise3");
});
console.log("script end");
```

**`frontend-node-master/frontend-node-master/1-7. 文件流/readStream.js`**

```javascript
const fs = require("fs");
const path = require("path");

const filename = path.resolve(__dirname, "./abc.txt");
const rs = fs.createReadStream(filename, {
  encoding: "utf-8",
  highWaterMark: 1,
  autoClose: true //读完后会自动完毕，默认为true
});

rs.on("open", () => {
  console.log("文件被打开了");
});

rs.on("error", () => {
  console.log("出错了！！");
});

rs.on("close", () => {
  console.log("文件关闭了");
});
rs.on("data", chunk => {
  console.log("读到了一部分数据：", chunk);
  rs.pause(); //暂停
});

rs.on("pause", () => {
  console.log("暂停了");
  setTimeout(() => {
    rs.resume();
  }, 1000);
});

rs.on("resume", () => {
  console.log("恢复了");
});

rs.on("end", () => {
  console.log("全部数据读取完毕");
});
```

**`frontend-node-master/frontend-node-master/1-7. 文件流/copy.js`**

```javascript
const fs = require("fs");
const path = require("path");

//方式1
async function method1() {
  const from = path.resolve(__dirname, "./temp/abc.txt");
  const to = path.resolve(__dirname, "./temp/abc2.txt");
  console.time("方式1");
  const content = await fs.promises.readFile(from);
  await fs.promises.writeFile(to, content);
  console.timeEnd("方式1");
  console.log("复制完成");
}

//方式2
async function method2() {
  const from = path.resolve(__dirname, "./temp/abc.txt");
  const to = path.resolve(__dirname, "./temp/abc2.txt");
  console.time("方式2");

  const rs = fs.createReadStream(from);
  const ws = fs.createWriteStream(to);
  rs.on("data", chunk => {
    //读到一部分数据
    const flag = ws.write(chunk);
    if (!flag) {
      //表示下一次写入，会造成背压
      rs.pause(); //暂停读取
    }
  });

  ws.on("drain", () => {
    //可以继续写了
    rs.resume();
  });

  rs.on("close", () => {
    //写完了
    ws.end(); //完毕写入流
    console.timeEnd("方式2");
    console.log("复制完成");
  });
}

method2();
```

**`frontend-node-master/frontend-node-master/1-6. 文件IO/index.js`**

```javascript
const fs = require("fs");
const path = require("path");

class File {
  constructor(filename, name, ext, isFile, size, createTime, updateTime) {
    this.filename = filename;
    this.name = name;
    this.ext = ext;
    this.isFile = isFile;
    this.size = size;
    this.createTime = createTime;
    this.updateTime = updateTime;
  }

  async getContent(isBuffer = false) {
    if (this.isFile) {
      if (isBuffer) {
        return await fs.promises.readFile(this.filename);
      } else {
        return await fs.promises.readFile(this.filename, "utf-8");
      }
    }
    return null;
  }

  async getChildren() {
    if (this.isFile) {
      //文件不可能有子文件
      return [];
    }
    let children = await fs.promises.readdir(this.filename);
    children = children.map(name => {
      const result = path.resolve(this.filename, name);
      return File.getFile(result);
    });
    return Promise.all(children);
  }

  static async getFile(filename) {
    const stat = await fs.promises.stat(filename);
    const name = path.basename(filename);
    const ext = path.extname(filename);
    const isFile = stat.isFile();
    const size = stat.size;
    const createTime = new Date(stat.birthtime);
    const updateTime = new Date(stat.mtime);
    return new File(filename, name, ext, isFile, size, createTime, updateTime);
  }
}

async function readDir(dirname) {
  const file = await File.getFile(dirname);
  return await file.getChildren();
}

async function test() {
  const dirname = path.resolve(__dirname, "./myfiles");
  const result = await readDir(dirname);
  const datas = await result[0].getChildren();
  console.log(datas);
}

test();
```

## 技术图示

![ad.gif](/images/duiyi/24249318b937.jpg.jpg)

*ad.gif*

![img_01@1x.png](/images/duiyi/1fa4a9261d07.jpg.jpg)

*img_01@1x.png*

![img_01@2x.png](/images/duiyi/c2215be632ad.jpg.jpg)

*img_01@2x.png*

---

⬅️ 上一篇：[函数柯里化](/2026/12/05/duiyi/1703-interview-m03-019/) ｜ 下一篇：[eval](/2026/12/05/duiyi/1705-interview-m03-021/) ➡️ ｜ 返回模块 ｜ 所属合集
