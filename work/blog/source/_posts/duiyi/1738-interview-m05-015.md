---
disableNunjucks: true
title: "cookie实现跨标签页通信"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "05 浏览器"]
---

# cookie实现跨标签页通信
> **合集**：笔面试专题 ｜ **模块**：05 浏览器 ｜ **阅读**：约 5 分钟 ｜ **篇目**：1738 / 2037

**导语**：跨标签页通信的又一员——**cookie 方案**。规律总结：**凡是浏览器客户端存储（cookie / localStorage / IndexedDB），都能做跨标签页通信**——cookie 的实现方式是**轮询**监听变化。

## 本篇路线

- 通信家族总览
- 页面一：设置 cookie
- 页面二：轮询读取变化
- cookie vs storage 的实现差异

## 正文

### 一、家族总览

浏览器客户端存储三大方案——cookie、Web Storage（localStorage）、IndexedDB——**全部可以跨标签页通信**：存储是同源共享的，任何标签页的写入对其他页面可见。

### 二、页面一：设置 cookie

```javascript
document.cookie = "name=谢杰";
console.log("cookie 已经设置成功");
```

### 三、页面二：轮询读取

cookie **没有 storage 那样的事件**，监听变化靠**定时轮询**：

```javascript
var lastCookie = document.cookie;
setInterval(function () {
  var current = document.cookie;
  if (current !== lastCookie) {
    console.log("cookie 变化：", lastCookie, "→", current);
    lastCookie = current;
    // 根据新值做联动
  }
}, 1000);
```

### 四、与 storage 事件的差异

| | cookie | localStorage |
|---|---|---|
| 监听方式 | **轮询**（无事件） | storage 事件（自动通知） |
| 实时性 | 取决于轮询间隔 | 即时 |
| 容量 | ~4KB | ~5MB |

能用 storage 事件就优先 storage；cookie 通信是老页面/需要随请求携带数据时的选择。

## 本篇要点

- 客户端存储三兄弟都能跨标签页通信
- cookie 无事件 → setInterval 轮询 document.cookie 的变化
- localStorage 有原生 storage 事件，实时性更好
- 选型：优先 storage 事件方案，cookie 做兜底

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

接下来的话，下面分析这个 cookie ，cookie 的话也可以做这个跨标签页的通信啊
你会发现，只要凡是就是你可以做这个浏览器离线存储的，它都可以做跨标签页通信？ 无论是 cookie 也好，还是这个 Web Storage 也好，就 Local Storage 嘛，然后或者是什么？ 或者是这个 Indexed DB，这些是不是都是浏览器就是客户端存储的一些方案？ 这些方案的话都可以做跨标签页的通信？
它是肯定能够做的。 所以，这边，下面分析这个 cookie。 那 cookie 的话，这边仍然是啊一样的是通过什么？ 通过轮询的方式去监听 cookie 的这个变化，从而达到一个多标签页通信的目的。
OK，好，那这边，还是把这个例子写一下。
## 首先来到这个页面一，好，页面一的话，我这边，我就设置一下 cookie，这边
script，好，这边的话就是设置 cookie，好，那我这边呢就是 document 点这个 cookie，好等于一个这边的话 name 等于一个什么？ 等于一个，OK，好，这边的话 console 一下，console 点 log， cookie 已经设置成功，已经设置成功。 Okay,搞定保存一下，过来搂一眼。 这边是不是 cookie 设置成功然后接下来的话，在这个 index 二这边，就是第二个页面第二个页面这边的话，scripts这边的话，然后拿到当前的 cookie，cookie 等于一个 document 点这个 cookie，拿到？
拿到之后，然后接下来的话，这边 log 一下。 log一下这边，当前的cookie，当前的cookie值为什么？ ，这边呢是不是就是应该是cookie？ OK，好，那这边保存一下，保存了之后过来搂一眼，是不是拿到了拿到之后，然后接下来的话，这边开一个定时器，set interval，function。
因为你这个 cookie 是什么？ 是不是一个字符串儿？ 是一串字符串儿，所以我这边的话，我就可以去比较。 我这边呢就可以 if 你这个我重新拿 document 点 cookie 是不是获取最新的 cookie？
最新的 cookie 如果不等于我之前啊之前这一次获取到的 cookie，那说明什么？ 说明是不是东西就是这个 cookie 有更新那这边 console 一下，console 一下。 就是 cookie cookie 有更新，有更新！ 最新的值为什么？
这边用那个用字符串模板，最新的值为，这边的话是不是就是应该是 document 点 cookie然后接下来把最新的值也赋给谁一份儿？ 赋给这个 cookie 这个变量，是不是给它赋值一份儿？ ？ 这边的话，cookie，OK，好，然后像你这边的话，可以再加一句话，就是 cookie 已更新，这个不用讲，加不加都无所谓，反正这边重新赋了值就可以了保存一下下面分析好不好使。
这边，cookie 已经成功设置，然后像这边的话，是不是 name 等于谢姐然后像我这边 document 点 age 等于个十八，走。 这边的话，set interval。 ，当前的 cookie 值这边刷新一下。 ，这边怎么没有生效呢下面分析 document。
这里，这里是不是写错了？ 这里应该是 document 点 cookie。 点 cookie，然后点这个 age 等于个十八。 ，我看一下，哦错了，错了，我一下子晕了。
这边应该是 document 点什么 cookie 等于个什么，这边是不是 age？ 是应该是这样子来设置的。 好走，看到没有？ 这边 cookie 有更新，最新的值为 name 等于，age 等于十八。
看到没有？ 只要你更新这个 cookie，只要你一更新。 我看这边怎么清空？ 这样子，只要你更新，比如我这边的 document 点这个 cookie ，然后像我这边，等于个什么？
我修改这个 name 值，name 等于个什么？ 现在是？ 我改成张三，走，看到没有？ ，cookie 有更新，最新的值为 age 等于十八，然后 name 等于个张三，看到没有？
然后加这边我再来加一个 document 点 cookie。 那加一个什么？ 加一个这个 gender，gender 等于个 male，走，看到没有？ 有更新，最新的值是 age 等于十八，name 等于张三，gender 等于 male，看到没有？
这个的话就是 cookie，使用这个 cookie 也能够达到这个就是跨标签页通信的这个目的，看到没有？ 只不过你要通过这个 set interval 去这个轮询，基本上就设置每隔一秒。 每隔一秒去问一次，每隔一秒去问一次，这就是通过这个 cookie 啊 cookie 定时器轮询的方式实现跨标签页通信本篇就先到这里，再见。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

**`frontend-interview-browser-master/frontend-interview-browser-master/15. cookie实现跨标签页通信/课堂代码/index.html`**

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
    <script>
        // 设置 cookie
        document.cookie = "name=xiejie";
        console.log("cookie 已经设置成功");
    </script>
</body>

</html>
```

**`frontend-interview-browser-master/frontend-interview-browser-master/14. IndexedDB实现跨标签页通信/课堂代码/index2.html`**

```markup
<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>页面二</title>
    <style>
        table{
            border: 1px solid;
            border-collapse: collapse;
        }
        table td{
            border: 1px solid;
        }
    </style>
</head>

<body>
    <h1>学生表</h1>
    <table id="tab">
        <!-- <tr>
            <td>学号</td>
            <td>姓名</td>
            <td>年龄</td>
        </tr>
        <tr>
            <td>1</td>
            <td>謝傑</td>
            <td>18</td>
        </tr>
        <tr>
            <td>2</td>
            <td>张三</td>
            <td>19</td>
        </tr> -->
    </table>
    <script src="./db.js"></script>
    <script>

        function render(arr){
            let tab = document.querySelector("#tab");
            tab.innerHTML = `
                <tr>
                    <td>学号</td>
                    <td>姓名</td>
                    <td>年龄</td>
                </tr>
            `;
            let str = arr.map(item=>{
                return `
                    <tr>
                        <td>${item.stuId}</td>
                        <td>${item.stuName}</td>
                        <td>${item.stuAge}</td>
                    </tr>
                `
            }).join("");
            tab.innerHTML += str;
        }

        async function renderTable(){
            let db = await openDB("stuDB",1);
            let stuInfo = await getDataByKey(db, "stu");
            render(stuInfo);

            setInterval(async function(){
                let stuInfo2 = await getDataByKey(db, "stu");
                if(stuInfo2.length !== stuInfo.length){
                    stuInfo = stuInfo2;
                    render(stuInfo);
                }
            }, 1000);
        }
        renderTable()
    </script>
</body>

</html>
```

**`frontend-interview-browser-master/frontend-interview-browser-master/12. storage实现跨标签页通信/课堂代码/index.html`**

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
    <script>
        localStorage.name = "谢杰";
        localStorage.age = 20;
        console.log("信息已经设置");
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
- [settings.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_frontend-interview-browser-master_frontend-interview-browser-master_15.%20cookie%E5%AE%9E%E7%8E%B0%E8%B7%A8%E6%A0%87%E7%AD%BE%E9%A1%B5%E9%80%9A%E4%BF%A1_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_.vscode_settings~1fcb61d7.json)
- 2022.07.14__浏览器和网络知识笔面试学习指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[IndexedDB实现跨标签页通信](/2026/12/05/duiyi/1737-interview-m05-014/) ｜ 下一篇：[postMessage实现跨标签页通信](/2026/12/05/duiyi/1739-interview-m05-016/) ➡️ ｜ 返回模块 ｜ 所属合集
