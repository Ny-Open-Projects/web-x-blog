---
disableNunjucks: true
title: "IndexedDB实现跨标签页通信"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "05 浏览器"]
---

# IndexedDB实现跨标签页通信
> **合集**：笔面试专题 ｜ **模块**：05 浏览器 ｜ **阅读**：约 12 分钟 ｜ **篇目**：1737 / 2037

**导语**：跨标签页通信第三案——**IndexedDB + 定时器轮询**：一个页面写库，另一个页面 setInterval 不停读。

## 本篇路线

- 方案结构
- 展示页：renderTable
- 写入页：新增学生
- 轮询与更新判定
- 验证与延伸

## 一、方案结构

三文件：index.html（写入页）/ index2.html（展示页）/ **db.js**（复用离线存储章的方法：openDB 打开库、addData 添加、getDataByKey 读取）。

## 二、展示页：renderTable

```javascript
async function renderTable() {
  const db = await openDB("stuDB", 1);
  const stuInfo = await getDataByKey(db, "stu");
  render(stuInfo);
}

function render(arr) {
  tab.innerHTML = 表头HTML + arr
    .map((item) => `<tr><td>${item.stuId}</td><td>${item.stuName}</td><td>${item.stuAge}</td></tr>`)
    .join("");
}
```

## 三、写入页：新增学生

```javascript
openDB("stuDB", 1).then((db) => {
  addBtn.onclick = () => {
    addData(db, "stu", {
      stuId: stuIdInput.value,
      stuName: stuNameInput.value,
      stuAge: stuAgeInput.value,
    });
    // 清空三个输入框
  };
});
```

点击后本页无变化，**展示页要刷新才能看到**——于是上轮询。

## 四、轮询与更新判定

```javascript
setInterval(async () => {
  const stuInfo2 = await getDataByKey(db, "stu");
  if (stuInfo2.length !== stuInfo.length) {   // 长度变了 = 有更新
    render(stuInfo2);                          // 直接渲染新数据
  }
}, 1000);
```

**用长度比较判断是否有新数据**；不把 stuInfo2 回赋给 stuInfo 也行（那样 stuInfo 永远是第一次的值，判定基准不变）。

## 五、验证

写入页新增「老陈 38 岁」→ 展示页 **1 秒内自动出现**，无需刷新。IndexedDB 是离线存储章的老朋友——组合定时器就是又一招跨标签页通信。

## 本篇要点

- 方案 = **写页写库 + 读页 setInterval 轮询**
- db.js 三方法复用（openDB/addData/getDataByKey）
- **长度比较**判定数据更新
- innerHTML 拼表 + map/join 渲染
- 轮询间隔 1s，实时性一般但实现最简单

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

**`frontend-interview-browser-master/frontend-interview-browser-master/14. IndexedDB实现跨标签页通信/课堂代码/index.html`**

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
    <h1>新增学生</h1>
    <div>
        <span>学生学号：</span>
        <input type="text" name="stuId" id="stuId">
    </div>
    <div>
        <span>学生姓名：</span>
        <input type="text" name="stuName" id="stuName">
    </div>
    <div>
        <span>学生年龄：</span>
        <input type="text" name="stuAge" id="stuAge">
    </div>
    <button id="addBtn">新增学生</button>
    <script src="./db.js"></script>
    <script>
        let btn = document.querySelector("#addBtn");
        let stuId = document.querySelector("#stuId");
        let stuName = document.querySelector("#stuName");
        let stuAge = document.querySelector("#stuAge");
        openDB("stuDB", 1)
            .then((db)=>{
                btn.onclick = function(){
                    addData(db,"stu",{
                        "stuId" : stuId.value,
                        "stuName" : stuName.value,
                        "stuAge" : stuAge.value,
                    });
                    stuId.value = stuName.value = stuAge.value = "";
                }
            })
    </script>
</body>

</html>
```

**`frontend-interview-browser-master/frontend-interview-browser-master/14. IndexedDB实现跨标签页通信/课堂代码/db.js`**

```javascript
/**
 * 打开数据库
 * @param {object} dbName 数据库的名字
 * @param {string} storeName 仓库名称
 * @param {string} version 数据库的版本
 * @return {object} 该函数会返回一个数据库实例
 */
function openDB(dbName, version = 1) {
    return new Promise((resolve, reject) => {
        var db; // 存储创建的数据库
        // 打开数据库，若没有则会创建
        const request = indexedDB.open(dbName, version);

        // 数据库打开成功回调
        request.onsuccess = function (event) {
            db = event.target.result; // 存储数据库对象
            console.log("数据库打开成功");
            resolve(db);
        };

        // 数据库打开失败的回调
        request.onerror = function (event) {
            console.log("数据库打开报错");
        };

        // 数据库有更新时候的回调
        request.onupgradeneeded = function (event) {
            // 数据库创建或升级的时候会触发
            console.log("onupgradeneeded");
            db = event.target.result; // 存储数据库对象
            var objectStore;
            // 创建存储库
            objectStore = db.createObjectStore("stu", {
                keyPath: "stuId", // 这是主键
                autoIncrement: true // 实现自增
            });
            // 创建索引，在后面查询数据的时候可以根据索引查
            objectStore.createIndex("stuId", "stuId", { unique: true });
            objectStore.createIndex("stuName", "stuName", { unique: false });
            objectStore.createIndex("stuAge", "stuAge", { unique: false });
        };
    });
}

/**
 * 新增数据
 * @param {object} db 数据库实例
 * @param {string} storeName 仓库名称
 * @param {string} data 数据
 */
function addData(db, storeName, data) {
    var request = db
        .transaction([storeName], "readwrite") // 事务对象 指定表格名称和操作模式（"只读"或"读写"）
        .objectStore(storeName) // 仓库对象
        .add(data);

    request.onsuccess = function (event) {
        console.log("数据写入成功");
    };

    request.onerror = function (event) {
        console.log("数据写入失败");
    };
}

/**
 * 通过主键读取数据
 * @param {object} db 数据库实例
 * @param {string} storeName 仓库名称
 * @param {string} key 主键值
 */
function getDataByKey(db, storeName, key) {
    return new Promise((resolve, reject) => {
        var transaction = db.transaction([storeName]); // 事务
        var objectStore = transaction.objectStore(storeName); // 仓库对象
        var request = objectStore.getAll(); // 通过主键获取数据

        request.onerror = function (event) {
            console.log("事务失败");
        };

        request.onsuccess = function (event) {
            // console.log("主键查询结果: ", request.result);
            resolve(request.result);
        };
    });
}
```

**`frontend-interview-browser-master/frontend-interview-browser-master/06. IndexedDB/IndexedDB课堂代码/index.html`**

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
    <script src="./db.js"></script>
    <script>
        openDB("stuDB", 1)
            .then((db)=>{
                // 调用添加数据方法
                // addData(db, "stu", { "stuId": 4, "stuName": "谢杰", "stuAge": 18 });
                // addData(db, "stu", { "stuId": 5, "stuName": "张三", "stuAge": 23 });
                // addData(db, "stu", { "stuId": 6, "stuName": "李四", "stuAge": 24 });
                // addData(db, "stu", { "stuId": 7, "stuName": "王武", "stuAge": 32 });
                // addData(db, "stu", { "stuId": 8, "stuName": "刘德华", "stuAge": 34 });
                // addData(db, "stu", { "stuId": 9, "stuName": "张学友", "stuAge": 28 });
                // addData(db, "stu", { "stuId": 10, "stuName": "郭富城", "stuAge": 27 });
                // addData(db, "stu", { "stuId": 11, "stuName": "黎明", "stuAge": 17 });
                // addData(db, "stu", { "stuId": 12, "stuName": "邓超", "stuAge": 19 });
                // addData(db, "stu", { "stuId": 13, "stuName": "刘翔", "stuAge": 15 });
                // addData(db, "stu", { "stuId": 14, "stuName": "洋洋", "stuAge": 12 });
                // addData(db, "stu", { "stuId": 15, "stuName": "林佳音", "stuAge": 14 });
                // addData(db, "stu", { "stuId": 16, "stuName": "袁进", "stuAge": 34 });
                // addData(db, "stu", { "stuId": 17, "stuName": "老闫", "stuAge": 36 });
                // addData(db, "stu", { "stuId": 18, "stuName": "沈爷", "stuAge": 34 });

                // 调用根据主键来查询的方法
                // return getDataByKey(db, "stu", 3);

                // 根据游标查询所有数据
                // return cursorGetData(db, "stu");

                // 根据索引来查询某一条数据
                // 只是通过索引来查询的话，只会返回满足条件的第一条数据
                // return getDataByIndex(db, "stu", "stuAge", 18);

                // 根据索引和游标来进行查询
                // return getDataByIndex(db, "stu", "stuAge", 20);

                // 测试分页查询
                // return cursorGetDataByIndexAndPage(db, "stu", "", "", 2, 5);

                // 修改数据
                // return updateDB(db, "stu",  { "stuId": 4, "stuName": "谢杰2", "stuAge": 28 });

                // 删除数据
                // return deleteDB(db, "stu", 4);

                // 删除多条指定条件的数据
                return cursorDelete(db, "stu", "stuAge", 34);
            }).then((stuInfo)=>{
                console.log(stuInfo);
            })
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

⬅️ 上一篇：[SharedWorker实现跨标签页通信](/2026/12/05/duiyi/1736-interview-m05-013/) ｜ 下一篇：[cookie实现跨标签页通信](/2026/12/05/duiyi/1738-interview-m05-015/) ➡️ ｜ 返回模块 ｜ 所属合集
