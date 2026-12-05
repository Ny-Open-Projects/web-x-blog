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

## 正文

### 一、方案结构

三文件：index.html（写入页）/ index2.html（展示页）/ **db.js**（复用离线存储章的方法：openDB 打开库、addData 添加、getDataByKey 读取）。

### 二、展示页：renderTable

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

### 三、写入页：新增学生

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

### 四、轮询与更新判定

```javascript
setInterval(async () => {
  const stuInfo2 = await getDataByKey(db, "stu");
  if (stuInfo2.length !== stuInfo.length) {   // 长度变了 = 有更新
    render(stuInfo2);                          // 直接渲染新数据
  }
}, 1000);
```

**用长度比较判断是否有新数据**；不把 stuInfo2 回赋给 stuInfo 也行（那样 stuInfo 永远是第一次的值，判定基准不变）。

### 五、验证

写入页新增「老陈 38 岁」→ 展示页 **1 秒内自动出现**，无需刷新。IndexedDB 是离线存储章的老朋友——组合定时器就是又一招跨标签页通信。

## 本篇要点

- 方案 = **写页写库 + 读页 setInterval 轮询**
- db.js 三方法复用（openDB/addData/getDataByKey）
- **长度比较**判定数据更新
- innerHTML 拼表 + map/join 渲染
- 轮询间隔 1s，实时性一般但实现最简单

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

本篇的话，下面分析这个 index 的 DB，通过什么？ 通过这个定时器轮询的方式，来实现这个跨标签页的通信。 ，这个 index DB 的话，在前面讲这个离线存储的时候，是不是已经讲过了？ ，所以说这边的话，就看一下这个通过 index DB 如何来实现这个跨标签页通信。
其实也很简单，就是另外一个页面是不停的去读取 index DB 的内容。 一个页面的话用来改改这个 index DB 的这个内容，另外一个页面的话不停的，通过这个 set interval 这种定时器不停的去读啊那我这边的话，下面分析的项目目录。 项目目录的话有这么三个，一个是 index.html，一个是 index 二点 html，一会儿的话要实现这两个标签页的通信然后这个 DB 点 JS 这里面的话，就把之前的一些方法，我就直接。 拿过来了！
这边有一个这个 Open DB，有一个这个是打开数据库的，然后有一个这个新增 and data，这个是添加数据的，然后这个是 get data by key，通过这个组件来获取数据的。 OK，好，那这边的话，一个来。
## 首先干嘛？
## 首先先来写 index 二，在 index 二里面，把这个学生的这个数据
把它渲染出来我这边我这边的话写一个 h 一，这边的话一个学生表然后接下来的话，我这边给一个 table table 的话给一个 id id 的话 tab ，一会儿的话设置一下样式，这会儿就设置。 这边的话 style，然后接下来的话这边 table table 的话给了一个 border ，但我这个样式不会设置的太好看，我这里的话只是为了做效果，最简单的看上去像一个表格。 啊就可以了，这边的话这个 border border，然后这个，然后啊设置一下，然后接下来的话设置一下 table 下面的这个 td table 下面 td，然后给一个这个 border 一 px 收力的，OK 好，然后接下来的话在这个 table 里面 table 里面的话，这边的话就可以设置 tr，然后接下来这边啊就用 td 。 TD，好，有什么？
是不是有学号？ 过来看一眼，过来看一眼，在这里，Application，然后马上我把这个放大。 这个的话在 Index DB 这个这个表，是不是有这个学号，有这个姓名，然后有这个年龄？ 有这三个，所以说这边回到这边，这边的话有学号。
有姓名，有姓名，然后有，然后有年龄，OK，好，然后先写一个，先写一个死的数据，学号的话是一号，然后接下来这边比如说，然后年龄十八岁，再写一个，比如说二号，二号的话，这个的话，比如说是张三，张三十九岁，好，保存一下。 保存一下之后，然后接下来这边来看一下这边，这边呢是不是就出来了？ 这个一个简简单单的表格就出来了出来之后，然后接下来的话，下一步这个的话肯定是要注释掉的。 一会儿的话，通过这个 JS 来生成然后这个 Table 有了，Table 有了之后，然后接下来的话，这边引入什么？
引入 DB 点 JS，那是不是就有这三个方法？ ，这边打开数据库的方法，然后新增数据的方法，然后读取数据的方法，有这么三个然后接下来的话，在这边 script 这里，这里的话，我首先的话，我封装一个方法，这边的话 function function 一个叫做 render render table 渲染这个表格，这个的话是一个异步方法，这边。 async，四个异步方法然后接下来这边回头的话，一会儿调用一下这个方法 render table在这里面，这里面我干嘛？ 这里面的话，我就一步来做。
## 首先的话，这边 db 等于个 await，然后 open open db？
然后的数据库，数据库的话叫做 stu db，然后传一个这个版本号一
是不是得到一个数据库对象数据库对象，然后接下来的话，这边，await，await 调什么？ 调一个这个 get，get 这个 data，然后 by 这个 key，获取所有的数据，然后把的这个 db 对象把它传进去，然后接下来把的表名，表名的话是啥来着？ 表名，stu 然后下次边 ST U，好得到什么？ 得到的数据 ST U infer，得到这个数据得到这个数据之后，然后现在把它渲染一下。
这边再封装一个函数，然后把它扔到这个封装的这个函数里面那然后接下来在这边，这边的话就把这个函数来写一下这边呢 function render？
然后接收一个什么？
接收一个是数组，你拿到的数据最终是不是应该是数组？ 数组里面是不是一个的对象然后接下来这边 let 一个 tab 等于一个 document 点 query selector，拿到什么？ 拿到那个表格？ 这表格有一个这个 id tab，拿到它，拿到它之后，然后接下来的话这边 tab 点这个 inner html，它就应该是等于什么？
先把这一块儿，这一块儿先把它拿过来，先把拿过来。 ，这个是的表头完事儿了之后，然后干嘛？
然后这边 let 一个 s t r 等于个你传入了 a r r，我通过这个 map 去遍历，然后接下来是不是拿到每一项？
拿到每一项之后，然后我返回，返回什么？ 返回是不是就是应该是这个？ 这一块儿，然后这里面这里面的话就应该是，一个来。 这边的话是就是 item 点 stu id？
然后 stu name，stu name，然后还有什么？
还有 stu 是不是 age然后完事儿，完事儿之后，这边的话，然后把这个 STR 这边的话，join一下，因为它这个 map 返回的是一个数组，这边 join 一下，join 完了之后，然后接下来这边 table 点 inner HTM 是加等于个这个 STR？ OK，好，这里的话就是写完了，写完了之后保存一下，下面分析这边你看这边的话，是不是就是从我本地仓库？ 拉的数据，看到没有？ 是不是就都出来了？
OK，都出来了都出来了之后，然后接下来的话回到哪里？ 回到的这个 index.html，回到这边的话就是来新增学生。 ，这边的话新增学生这边呢写一个 div，这里的话有一个 span，学生学号。 ，当然，这个学号的话，理你就是理论上来讲的话，应该是不是它自增？
这里不应该是输入。 当然，这边，只是为了演示这个跨标签页通信，这个问题不大然后接下来这边的话，stu id，好，然后这样复制两份儿然后一个是什么？ 一个是学生是不是姓名？ 学生姓名。
这边呢是 stu name，好，然后 stu name，这个的话是学生年龄，年龄，这个是 stu age， OK，好，然后接下来下面的话，然后给一个按钮 button，这个的话就是新增学生。 给个 ID，ID 的话这边 and btn，啊这边驼峰，OK 好，然后接下这边的话也把那个数据库把它引进来。 这边的话就是啊当前目录？ db. js，好，然后接下来在这里的话我就干嘛？
## 首先你第一步仍然是要打开 open db，打开，好这边呢就是 stu db
然后在这边版本号完了之后，它返回一个 Promise 啊
那这边的话，then，然后拿到一个 DB然后接下来这边干嘛？ 这边的话，首先这边获取一下，let 一个 btn 等于一个 document，document。 ，这边的话是 document， document 点这个 query selector。 ，这边的话井号 and btn。
OK，好，然后接下来在这边，这边的话给 btn 绑一个点击事件。 ，那这个点击事件里面就做什么事情？ 在点击事件里面，是不是就是调 and data？ 这个方法？
然后，接下来第一个参数是你的 DB，第二个参数是你的表明，好，第三个参数，第三个参数是不是就是应该是个对象？
那这边的话就是 ST UI D 对应的值就是 ST UI D，就这里。 这里的话，理论上来讲，你是不是应该是一个去获取一下这边获取一下吧，获取一下。 ，这边的话 ST UI D 等于一个 Document 点 Query。 Selector，这边的话井号stu id，复制两份。
这个的话是 name，这里 name，这个的话是 age，然后这里 age那接下来这边呢就是应该是 stu id dot value，复制两份这边呢就是应该是 name，这里呢就是应该是。 Name,好，然后接下来这里的话就应该是 age，然后 age？ 调这个方法，好，调完这个方法之后，然后接下来干嘛？
接下来把这三项把它清空
这边点 value 等于个 stu name 点 value 等于个 stu age 点 value，把它清空，等于个空，OK保存一下保存了之后，然后叫这边来看一下，是不是就有了？ 有了之后，然后接下来这边此处，新增一个学生。 那学生的话，现在学号应该是十八号了？ 新增一个，叫，年龄十八，新增当我点击新增的时候，你可以看到这儿没变？
但是这儿变了，你注意这儿变了。 那我这边的话，我刷新一下，刷新一下，你看这边的话是不是就进去了？ 看到没有？ 这边，这边这个数据就过来了。
这边的话，它前面好像是数字？ 前面的 ID 是数字，这个是字符串啊这边就过来了那我如何做到什么？ 如何做到就是我这边点击新增学生之后，然后接下来这边发生一个变化？ 实时的发生一个变化？
很简单。 那我这边是干嘛？ 我添加一个轮询，来到 index 二。 来到这边，这边的话，你这里的话是不是第一次渲染？
渲染完了之后，然后接下来的话，我这边我就定就是写一个定时器，定时器，然后接下来这边的话是一个异步的函数，function ，每隔一秒执行在这个异步的函数里面，做什么？ 这边的话重新获取所有的数据。 看到没有？ 重新获取所有的数据，只不过这边，我给什么？
给成这个stu二，这边s这个stu infer二复制给这个变量然后接下来的话，这边两个进行一个比较，就是stu infer 二它的这个lens如果不等于stu infer 点lens。 那说明什么？ 说明你的数据是不是有更新？ 因为我这边呢是实时的，每隔一秒我就会去重新取一下所有的数据。
那你的数据如果没有更新的话，取出来长度是不是应该是一样的？ 那现在如果长度不一样，说明更新了更新了之后，那我这边呢就直接 stu infer 等于一个最新的 stu infer 二，然后接下来这边重新调 render 方法 stu infer。 看到没有？ 或者这边？
其实不用赋值也可以？ 直接就是调 render 方法，把这个 stu infer 二是不是传进来？ 是不是也可以？ 就不需要赋值。
这样不需要赋值的话，那你这个 stu infer 始终就是第一次的值？ 没有得到及时的更新。 但这个无所谓然后这边保存一下。 此处看一下好不好使啊把这个关了吧这边学号添加一个十九号，添加一个谁？
添加一个，比如说啊老戴，比如老陈，老陈今年的话三十八岁，OK，好点击新增学生，看到没有？ 这边是不是就OK了？ ，这边的话再添加一个，有二十，比如说老刘，老刘的话今年四十岁，新增是不是就OK了？ 就OK了。
所以说，你看这边的话，就通过什么？ 通过这个 Index DB ，就这里，通过 Index DB，然后通过定时器轮询的方式，也可以实现跨标签页的通信，也可以实现这个通信。 下来的话，可以把这个例子啊自己写一写，？ Index DB 的话，在那个离线存储才学了的？
好，本篇就先到这里。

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
- [settings.json](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_frontend-interview-browser-master_frontend-interview-browser-master_14.%20IndexedDB%E5%AE%9E%E7%8E%B0%E8%B7%A8%E6%A0%87%E7%AD%BE%E9%A1%B5%E9%80%9A%E4%BF%A1_%E8%AF%BE%E5%A0%82%E4%BB%A3%E7%A0%81_.vscode_settings~5b920912.json)
- 2022.07.14__浏览器和网络知识笔面试学习指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[SharedWorker实现跨标签页通信](/2026/12/05/duiyi/1736-interview-m05-013/) ｜ 下一篇：[cookie实现跨标签页通信](/2026/12/05/duiyi/1738-interview-m05-015/) ➡️ ｜ 返回模块 ｜ 所属合集
