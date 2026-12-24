---
disableNunjucks: true
title: "浏览器渲染流程-水印"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "05 浏览器"]
---

# 浏览器渲染流程-水印
> **合集**：笔面试专题 ｜ **模块**：05 浏览器 ｜ **阅读**：约 62 分钟 ｜ **篇目**：1724 / 2037


# 浏览器渲染流程：从 HTML 字符串到屏幕像素的全链路

这一篇是性能优化的地基。浏览器拿到字节流之后，到像素出现在屏幕上，中间要经过一整条流水线；理解它，才能理解"为什么 transform 动画不卡""为什么改 left 会卡""为什么 script 要放底部"。

## 一、网络阶段：拿到 HTML 字符串

主线程收到字节流后先做**解码**（字节 → 字符串），然后进入 **标记化（tokenization）**：按词法规则把字符串切成一个个 token，再根据 token 之间的嵌套关系构建 **DOM 树**。

在等待主线程解析的同时，还有一个**预解析线程（preload scanner）**：快速扫描 HTML 里的外链资源（CSS、JS、图片），提前发起下载——这就是为什么"看到 script 标签就阻塞"的只是执行，下载往往早已并行开始。

## 二、CSS 与 CSSOM

CSS 会被解析成 **CSSOM 树**。CSSOM 的构建**不阻塞 HTML 解析**——DOM 该解析照常解析。但要注意：CSSOM 没好之前，页面不会渲染（首屏白屏的常见原因之一）。

## 三、JS：解析暂停，执行完才继续

遇到 `<script>` 时，HTML 解析必须**暂停，等 JS 下载并执行完毕才继续**。原因很直白：JS 可以修改 DOM 树（document.write、DOM API），如果解析和执行并行，解析结果就不可信了。这就是"script 放 body 底部"的原因。async / defer / preload 如何改变这个行为，下节课展开。

## 四、样式计算（Computed Style）

有了 DOM 树和 CSSOM，主线程为每个节点计算**最终样式**：

- **预设值 → 绝对值**：`red` → `rgb(255,0,0)`，`em` → `px`；
- **要计算所有样式属性**——哪怕你没写，浏览器也会算出每一个属性的值（继承、默认值都补齐）。

完整规则参考《CSS 属性计算过程》一文：声明值 → 层叠冲突解决 → 继承 → 使用默认值。

## 五、布局：布局树 ≠ DOM 树

布局阶段生成 **布局树（Layout Tree）**，注意它**和 DOM 树不是一一对应**的：

- `display: none` 的元素**不在布局树里**；
- **伪元素**不在 DOM 里，但在布局树里；
- 布局树还包含**匿名行盒 / 匿名块盒**等 DOM 里根本不存在的对象。

然后布局树还要**分层（Layer Tree）**：滚动条会单独成层；显式堆叠上下文、transform、will-change 都会影响分层结果。

## 六、绘制指令与合成线程

分层之后，主线程为每层生成**绘制指令集**（类比 canvas：beginPath、moveTo、fillStyle…）。**到这里主线程的工作就结束了**，后续交给**合成线程**：

1. **分块（tiling）**：把每层切成小 tile，交给**多个线程**并行处理；
2. **光栅化**：在 **GPU 进程**中把块变成位图，优先处理**视口附近**的块；
3. 合成线程收集块信息生成**块指引（quad）**，交给 GPU 绘制合成，最终上屏。

## 七、transform 高效的本质

注意整个流程：**transform 的变形发生在合成线程，与主线程无关**。主线程哪怕在死循环，合成线程照常合成上屏——这就是 transform 动画流畅的本质原因。而 left/top 的修改要经过"样式计算 → 布局 → 分层 → 绘制指令"整条主线程流水线，自然卡。

## 八、Reflow 与 Repaint

- **Reflow（重排/重布局）**：重新计算布局树。它是**异步**的——浏览器会把多次改动合并，批量做一次；但读取布局信息（offsetWidth、getBoundingClientRect 等）会**强制立即 reflow**，这是"读写交错导致性能塌陷"的根源。
- **Repaint（重绘）**：重新生成绘制指令，不影响布局。
- 关系：**reflow 必然引发 repaint**，反之不成立。

## 九、验证实验：死循环阻塞主线程

页面上放两个小球做动画，一个用 left，一个用 transform。JS 里写个死循环阻塞主线程——结果：**transform 的小球继续动**（合成线程独立工作），**left 的小球停住**（主线程被占死）。这个实验一句话解释了现代浏览器动画优化的全部逻辑。

## 十、小结

| 阶段 | 执行者 |
|---|---|
| 解析 HTML / CSSOM / 样式计算 / 布局 / 分层 / 绘制指令 | 主线程 |
| 分块、光栅化调度、生成 quad、合成上屏 | 合成线程 + GPU 进程 |

记住这张分工表：凡是"绕过主线程直达合成线程"的属性（transform、opacity），动画就流畅；凡是"要回主线程走全流程"的属性，动画就可能卡。本篇完。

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

**`frontend-interview-browser-master/frontend-interview-browser-master/01. 浏览器的渲染流程/课堂代码/index.html`**

```markup
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Document</title>
    <style>
        p{
            color:red;
        }
        .test{
            transform: translate(0,0);
            will-change: transform;
        }
    </style>
</head>
<body>
    <p>
        <span>Lorem ipsum dolor sit amet.</span>
    </p>
    <p class="test">
        <span>Lorem ipsum dolor sit amet.</span>
    </p>
    <script>
        const op = document.querySelector(".test");
        op.style.marginLeft = "100px";
        op.style.marginLeft = "150px";
        op.style.marginLeft
        op.style.marginLeft = "200px";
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

## 技术图示

![2019-12-25-13-36-47.png](/images/duiyi/d99a8aa092ce.jpg.jpg)

*2019-12-25-13-36-47.png*

![2019-12-25-13-47-01.png](/images/duiyi/773f7ae878e6.jpg.jpg)

*2019-12-25-13-47-01.png*

![2019-12-25-13-49-54.png](/images/duiyi/2cc7d09a2053.jpg.jpg)

*2019-12-25-13-49-54.png*

![2019-12-25-14-05-46.png](/images/duiyi/53890673bca7.jpg.jpg)

*2019-12-25-14-05-46.png*

![2019-12-25-14-16-35.png](/images/duiyi/8cc21d599a2e.jpg.jpg)

*2019-12-25-14-16-35.png*

![2019-12-25-14-23-57.png](/images/duiyi/d00ed6e72ce8.jpg.jpg)

*2019-12-25-14-23-57.png*

---

⬅️ 上一篇：[手写Promise-race](/2026/12/05/duiyi/1723-interview-m04-016/) ｜ 下一篇：[资源提示关键词](/2026/12/05/duiyi/1725-interview-m05-002/) ➡️ ｜ 返回模块 ｜ 所属合集
