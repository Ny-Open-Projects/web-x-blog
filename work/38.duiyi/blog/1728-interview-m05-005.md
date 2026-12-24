---
disableNunjucks: true
title: "WebSQL：openDatabase、事务与 SQL 增删改查全流程"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "05 浏览器"]
---

# WebSQL：openDatabase、事务与 SQL 增删改查全流程

> **合集**：笔面试专题 ｜ **模块**：05 浏览器 ｜ **阅读**：约 26 分钟

浏览器的离线存储里有一项叫 WebSQL，它让前端可以用 SQL 语句直接操作浏览器内置的数据库。这个技术如今已经基本废弃，但面试聊起浏览器存储方案时偶尔会被提到，而且它的事务、建表、增删改查这一套流程，对理解数据库操作很有帮助。本文从它的定位讲起，把三个核心方法和一套完整 CRUD 示例走一遍，最后说明它为什么被时代淘汰。

## 你将学到

- WebSQL 在浏览器离线存储五兄弟中的位置，以及它的废弃状态。
- 三个核心方法：`openDatabase`、`transaction`、`executeSql` 各自的职责。
- `openDatabase` 的五个参数分别代表什么，为什么不存在会自动新建。
- 事务的概念，以及转账例子为什么必须用事务。
- `executeSql` 的四个参数和 `results.rows` 的读取方式。
- 建表时 `unique` 的作用，插入时静态值与问号占位符两种写法。
- 为什么前一条语句失败会导致后面所有语句都不执行。
- WebSQL 被 W3C 废弃的两个官方理由。

## 一、定位：浏览器离线存储里的 WebSQL

浏览器离线存储常见的有五种：Cookie、Web Storage（localStorage 与 sessionStorage）、WebSQL、IndexedDB、File System。前面两种在前面的内容里已经展开过，本篇的主角是排在第三位的 WebSQL。

要先给一个明确的结论：WebSQL 现在已经不是 HTML5 规范的一部分了，它被单独拆出来成为一个独立规范，而且处在不再维护的状态，基本可以认定为废弃技术。那为什么还要讲它？理由很简单，为了解。别人在讨论浏览器存储方案时提到 WebSQL，你至少知道它是什么、长什么样、为什么被淘汰，不至于完全没听过这个词。

它最大的特点是用 SQL 来操作浏览器里的数据库。学过任何一款关系型数据库，比如 MySQL、SQL Server，看到它都会觉得眼熟。数据库大致分为关系型和非关系型，关系型用的查询语言就是 SQL，WebSQL 走的正是这条路。所以如果你接触过 SQL，本篇几乎没有理解门槛；就算没学过数据库，这里用到的也只是最基础的建表、插入、查询、更新、删除五条语句，跟着走一遍就能看懂。

## 二、开发工具里查看 WebSQL 数据库

在动手写代码之前，先认识一下它在哪里能看到。打开 Chrome，按 F12 进入开发者工具，切到 Application 面板，左边栏找到 Storage 这一项。

展开 Storage 之后，能看到几个分类：Local Storage 对应 localStorage，Session Storage 对应 sessionStorage，IndexedDB 是后续会讲到的另一个数据库方案，WebSQL 就是我们本篇讲的这一项。刚打开一个空白页面时，WebSQL 点开是空的，因为还没有任何代码创建过数据库。

实际项目里创建过数据库后，这里会列出数据库名，展开还能看到里面有哪些表、表里有哪些数据，甚至可以手动删除某个数据库。调试时如果发现插入的数据没生效，第一步就该来这里确认数据库和表到底有没有建出来、记录条数对不对。

需要注意的是，WebSQL 只在实现了它的浏览器里才会出现在这个面板中，比如 Chrome、Safari、Opera 都有，而 Firefox 从来没有支持过这个规范。

## 三、三个核心方法：openDatabase、transaction、executeSql

WebSQL 的整套 API 围绕三个方法展开，记住这三个就抓住了主干。

第一个是 `openDatabase`。从字面就能理解，打开一个数据库。如果传入的数据库不存在，它会顺手把数据库创建出来，这个行为和现在很多数据库一致，比如 MongoDB 里打开一个不存在的库也会自动新建。

第二个是 `transaction`。翻译成中文是事务，作用是在数据库实例上创建一个事务对象。后面所有针对数据库的操作，都要放进事务的回调里，由回调自动传入一个 `SQLTransaction` 对象来完成。

第三个是 `executeSql`。字面意思是执行 SQL，它挂在事务对象上，接收一条具体的 SQL 语句并执行。建表、插入、查询、更新、删除，全部通过它发出。

三者的调用关系可以先用一段最小代码感受一下：

```js
// 第一步：打开数据库，不存在则自动创建
const db = openDatabase('mydb', '1.0', 'test db', 2 * 1024 * 1024);

// 第二步：开启一个事务，回调里自动拿到事务对象 tx
db.transaction(function (tx) {
  // 第三步：在事务里执行 SQL
  tx.executeSql('create table if not exists stu (stu_id unique, stu_name text)');
});
```

这段结构在后面所有示例里都会重复出现。打开数据库得到 `db`，在 `db` 上调用 `transaction` 得到事务 `tx`，在 `tx` 上调用 `executeSql` 发 SQL。三者一层套一层，逻辑非常直白。

## 四、数据库打开：参数含义与自动建库

重点拆一下 `openDatabase` 的参数。它最常见的写法传四个或五个参数：

```js
const db = openDatabase(
  'mydb',                  // 数据库名称
  '1.0',                   // 版本号
  'test db',               // 数据库描述
  2 * 1024 * 1024          // 数据库大小，约 2MB
);
```

第一个参数是数据库名称，比如这里的 `mydb`，今后在开发者工具里看到的就是这个名字。第二个参数是版本号，写字符串形式的 `1.0`。第三个参数是描述信息，随便写一句介绍即可，调试时方便辨认。第四个参数是数据库大小，示例里用 `2 * 1024 * 1024`，表示大约两兆字节的配额。

第五个参数可以传一个回调，在数据库创建完成后执行。它通常用于在数据库刚建好的那一刻做初始化，比如建表。

如果名字对应的数据库不存在，这个方法会直接新建一个，所以第一次运行代码之后，开发者工具的 WebSQL 列表里就会出现 `mydb`。方法会返回数据库实例，后续调用都基于这个实例展开。刷新页面时如果代码里又执行了一遍 `openDatabase`，它会打开已有的数据库，不会把数据清掉。

值得一提的是，早期在 Chrome 里打开新数据库时列表可能不会立刻出现小箭头，刷新一下页面才能看到内部结构；如果开发过程中想彻底重来，可以在开发者工具的 WebSQL 一栏里右键清除，或者点击清除网站数据，把这一项勾上之后重新运行。

## 五、事务：一连串操作要么全成要么全败

`openDatabase` 返回实例之后，接下来就要调用它的 `transaction` 方法。这个方法接收一个回调函数，回调执行时会自动传入一个 `SQLTransaction` 对象，也就是前面代码里的 `tx`。

事务是什么？一句话解释：操作数据的一连串动作构成一个整体，要么全部成功，要么全部失败。假设需要执行五步操作，这五步只要有任何一步失败，前面已经成功的步骤也要撤销，回到最开始的状态，不能出现做了一半的局面。

这个对象和事件对象有点类似，都是自动传入回调的。在它身上调用 `executeSql` 就能执行 SQL，事务内部的后续操作全部基于这个对象。打印一下 `tx` 会看到它是一个 `SQLTransaction` 类型的对象。

为什么要有事务？这里先给一个概念，下一节用转账例子把它讲透。事务的价值不在于让操作更快，而在于保证数据不会停留在「一半对一半错」的中间状态。

## 六、转账例子：为什么需要事务

设想一个最简单的场景：我给你转账一百块钱。这个动作拆开看，其实就是两步数据库操作。第一步，从我的账户里减去一百；第二步，往你的账户里加上一百。

正常情况下两步都成功，我的余额少了一百，你的余额多了一百，转账完成。现在考虑异常情况：第一步扣款成功之后，系统突然断电，或者机器故障，导致第二步加钱没有执行。

如果没有事务保护，最终落库的结果就是我的账户少了一百，而你的账户并没有多出一百，钱凭空消失了。这在金融场景里是绝对不能接受的。

有了事务，结果就完全不同。事务会保证这一连串操作要么同时成功，要么同时失败。第一步成功、第二步失败时，系统会触发回滚，把第一步已经生效的修改撤销，我的账户恢复到扣款之前的状态。这样数据始终是自洽的。

学过 MySQL 或者 SQL Server 的人对事务应该很熟悉。在 WebSQL 里，事务就是通过 `db.transaction` 显式开启的，回调里的所有 SQL 语句共享同一个事务边界。

## 七、executeSql 的完整四个参数

前面两次调用 `executeSql` 都只传了一个 SQL 字符串，实际上它的完整签名有四个参数。按顺序分别是：

1. SQL 语句字符串，第一条必传。
2. 参数数组，用于替换语句里的问号占位符，没有参数时传空数组。
3. 执行成功后的回调，接收事务对象和结果集对象两个参数。
4. 执行失败后的回调，接收事务对象和错误对象两个参数。

最小的建表调用只传第一个参数就够了；插入动态值时会用到第二个参数；查询时通常需要第三个参数来读取结果，也可以同时传第四个参数用于处理错误。

```js
db.transaction(function (tx) {
  tx.executeSql(
    'select * from stu where stu_name = ?',
    ['张三'],
    function (tx, results) {
      console.log('查询成功，共 ' + results.rows.length + ' 条');
    },
    function (tx, error) {
      console.log('查询失败：' + error.message);
    }
  );
});
```

这里四个参数都用上了：SQL 语句里用问号做占位，第二个参数传入具体值，第三个参数拿到结果，第四个参数在出错时打印错误。把四个位置记牢，后面所有操作的写法都是从这四个参数排列组合出来的。

## 八、建表：create table if not exists 与 unique

数据库打开之后，第一件正事是建表。关系型数据库里的数据存在二维表中，WebSQL 也是一样。建表的 SQL 写法：

```text
create table if not exists stu (stu_id unique, stu_name text)
```

逐段读一遍。`create table` 是创建表；`if not exists` 表示如果这张表不存在才创建，避免重复运行时因为表已经存在而报错，这是很实用的一句防御；`stu` 是表名，接下来括号里是字段定义。

这里定义了两个字段：`stu_id` 表示学号，后面跟了关键字 `unique`；`stu_name` 表示姓名，类型是文本。`unique` 的含义是唯一约束，这个字段在表里不允许重复，扮演主键的角色。

为什么学号要加唯一约束，姓名却不加？想一下班级里的学生就知道：学号一定是唯一的，每个学生一个号，不可能重复；姓名却可能有重名，班级里出现两个同名的人完全正常。再比如年龄这个字段，重复概率更高，也不适合做唯一约束。所以一张学生表里只需要把学号设为唯一即可，其他字段不需要。

在事务回调里写建表的代码很简单：

```js
db.transaction(function (tx) {
  tx.executeSql('create table if not exists stu (stu_id unique, stu_name text)');
});
```

执行保存之后，开发者工具的 WebSQL 里就能看到 `stu` 这张表了。刚建好的表是空的，没有任何数据。

## 九、插入数据：静态 SQL 与问号占位符

表建好之后开始插入数据。静态插入就是把值直接写进 SQL 字符串：

```js
db.transaction(function (tx) {
  tx.executeSql('insert into stu (stu_id, stu_name) values (1, "张三")');
  tx.executeSql('insert into stu (stu_id, stu_name) values (2, "李四")');
});
```

`insert into` 表示插入到某张表，后面括号里写要填的字段，`values` 后面括号里写对应的值，顺序要一一对应。这里插入了两条记录，学号分别是 1 和 2，姓名分别是张三和李四。保存后去开发者工具里看，表里就会多出这两条。

如果值来自变量，就不能直接拼字符串了，而是用问号占位符加参数数组的写法。这也是 `executeSql` 第二个参数真正发挥作用的地方：

```js
const stuName = '李四';

db.transaction(function (tx) {
  tx.executeSql(
    'insert into stu (stu_id, stu_name) values (?, ?)',
    [3, stuName]
  );
});
```

SQL 里的两个问号按顺序被数组里的 `3` 和 `stuName` 替换。这种写法除了方便，还能避免手动拼接字符串带来的引号转义问题和 SQL 注入风险。问号必须是英文问号，数组的元素个数要和问号个数对应，顺序也要一致。

## 十、事务回滚连锁：一条失败后面全部不执行

这里有一个实际开发中很容易踩的坑，第一次操作时几乎必然遇到。

假设代码里先插入了学号 1 和 2 两条记录并已经执行成功，表里已经有了 1 和 2。然后把这三条插入语句留在同一个事务里一起重新运行，结果是第三条插入学号 3 的李四失败了，表里没有任何新增记录。

原因要从唯一约束和事务两头看。学号 1 和 2 已经存在，重新执行前两条插入时会触发唯一约束冲突而失败。由于它们和第三条在同一个事务里，前面失败会导致整个事务回滚，后面的语句也不会继续执行，所以学号 3 那条同样没有插进去。

解决办法说出来很简单：把已经执行过的那两条旧插入语句注释掉，只保留新的一条再运行。代码注释掉之后，事务里只剩插入学号 3 这一条，它就能顺利执行，数据也进去了。

```js
db.transaction(function (tx) {
  // 学号 1 和 2 已经在表里了，重复插入会触发唯一约束失败
  // tx.executeSql('insert into stu (stu_id, stu_name) values (1, "张三")');
  // tx.executeSql('insert into stu (stu_id, stu_name) values (2, "李四")');

  tx.executeSql(
    'insert into stu (stu_id, stu_name) values (?, ?)',
    [3, '李四']
  );
});
```

这个现象背后正是事务的特性：一个事务是一个整体，任何一步出错都会让整个事务回滚，后续步骤不再执行。理解这一点后，看到「代码明明写了但数据没进去」时，第一反应就该是检查同事务里前面有没有语句失败。

## 十一、查询：按主键、按条件、遍历 rows

插入有了数据，接着是读取。读取同样通过 `executeSql` 完成，关键在成功回调里拿到结果集对象。

```js
db.transaction(function (tx) {
  tx.executeSql(
    'select * from stu',
    [],
    function (tx, results) {
      console.log('事务对象', tx);
      console.log('结果集对象', results);
      console.log('记录条数', results.rows.length);
    },
    function (tx, error) {
      console.log('查询失败：' + error.message);
    }
  );
});
```

回调的第一个参数仍然是 `SQLTransaction` 对象 `tx`，和前面遇到的一样。第二个参数是 `SQLResultSet` 对象，也就是这次查询的结果集。打印出来能看到它是个对象，展开后里面有一个 `rows` 属性。

`results.rows` 是一个类数组的行列表，包含查询返回的所有记录。`results.rows.length` 表示一共有多少条记录，取第几条用 `results.rows.item(i)`，参数是从 0 开始的索引，`item(0)` 就是第一条，`item(1)` 是第二条，以此类推。

想要加条件查询，只要改 SQL 里的 `where` 子句：

```js
db.transaction(function (tx) {
  tx.executeSql(
    'select * from stu where stu_id = ?',
    [3],
    function (tx, results) {
      if (results.rows.length > 0) {
        const row = results.rows.item(0);
        console.log(row.stu_id, row.stu_name);
      }
    }
  );
});
```

这里按学号查询，取结果的第一条，通过 `row.stu_id` 和 `row.stu_name` 访问字段。SQL 里的列名要和建表时一致，大小写不敏感但拼写必须对。

## 十二、把查询结果渲染到页面

结果集拿到之后，渲染到页面并不复杂，核心仍然只是 `results.rows` 和 `item(i)`。假设页面里有一个 id 为 status 的 div，可以在成功回调里拼出 HTML 字符串塞进去：

```js
db.transaction(function (tx) {
  tx.executeSql('select * from stu', [], function (tx, results) {
    const len = results.rows.length;
    let msg = '<p>查询到的数据条数一共有 ' + len + ' 条</p>';

    for (let i = 0; i < len; i++) {
      const row = results.rows.item(i);
      msg += '<div>学号：' + row.stu_id + '，姓名：' + row.stu_name + '</div>';
    }

    document.querySelector('#status').innerHTML += msg;
  });
});
```

这段代码先把条数拼到一段提示里，然后用 for 循环从 0 遍历到 `len - 1`，每一项调用 `results.rows.item(i)` 取出整行，再取 `stu_id` 和 `stu_name` 拼进字符串，最后一次性写入页面的容器。

真正和数据库相关的只有 `executeSql` 和读取 `results.rows` 那几句，其余都是字符串拼接和 DOM 操作，习惯之后就是普通的页面渲染逻辑。把条数存进变量 `len` 再循环，比每次判断都重新读取 `results.rows.length` 更清晰，也避免了重复取值。

对应的 HTML 结构只需要一个容器：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>WebSQL 读取示例</title>
</head>
<body>
  <h1>学生表</h1>
  <div id="status"></div>
  <script src="./websql-demo.js"></script>
</body>
</html>
```

## 十三、删除与更新：where 条件与字段名

删除记录同样是一条 SQL，条件写在 `where` 后面。想删掉学号为 1 的学生：

```js
db.transaction(function (tx) {
  tx.executeSql('delete from stu where stu_id = 1');
});
```

执行后表里学号 1 那条记录就消失了。`delete from 表名 where 条件` 是标准写法，如果不写 `where`，整张表的数据都会被删掉，这一点和所有关系型数据库一样危险，写的时候一定要确认条件带上。

更新记录用 `update`：

```js
db.transaction(function (tx) {
  tx.executeSql("update stu set stu_name = '王羲之' where stu_id = 3");
});
```

意思是把 `stu` 表里学号为 3 的那条记录的 `stu_name` 字段改成「王羲之」。当时表里学号 3 的姓名是李四，执行后名字就更新了。

这里有个小坑值得单独提一句：改名字时如果把字段写成 `name`，语句不会报你预期的错，而是悄无声息地不生效，因为表里的字段名明明是 `stu_name`，不存在 `name` 这个字段。遇到更新没反应，第一件事就是核对 `set` 后面的列名有没有拼错。动态值同样可以用问号占位：

```js
const newName = '王羲之';

db.transaction(function (tx) {
  tx.executeSql(
    'update stu set stu_name = ? where stu_id = ?',
    [newName, 3]
  );
});
```

## 十四、为什么被废弃：官方警告与两条理由

功能看起来挺完整，为什么 WebSQL 会被淘汰？官方文档一上来就给了一段警告，大意是这个规范已经不再被维护，并且不具备跨浏览器支持。MDN 上的介绍文章也明确标注它处于废弃状态。也就是说，浏览器厂商不再打算继续投入，Firefox 从未支持过它，其他浏览器虽然实现过，但也只是维持现状。

官方给出的废弃原因主要有两条。第一条，WebSQL 采用的是 SQLite 的 SQL 方言，把它直接作为 Web 标准不可接受，因为 SQLite 方言和标准 SQL 之间存在出入，标准不应该绑定到某一个具体实现上。第二条，WebSQL 本质上是一个关系型数据库，而行业潮流正在往非关系型数据库靠，标准组织希望推动的是 IndexedDB 那种更贴近键值模型和对象存储的方案。IndexedDB 上支持事务、下支持海量数据，被视为更合适的浏览器端数据库。

历史也验证了这个选择。WebSQL 停留在实验和遗留地位，不再出现在新的规划里；IndexedDB 成为浏览器端存储结构化数据的标准方案，得到主流浏览器的一致支持。对学习者来说，结论很清晰：知道 WebSQL 是什么、知道它三个方法和事务的概念就够了，新项目不要选它。

顺便说一句，它的 API 设计对理解后面的 IndexedDB 也有帮助。两者都围绕事务展开，差别在于 WebSQL 用 SQL 字符串操作表格，IndexedDB 用对象仓库、索引和游标操作对象。

## 十五、完整示例：一个学生管理页面

把前面所有片段合到一个可运行页面里，方便对照。页面包含建表、插入、查询渲染、删除、更新五个动作的按钮，每一步都是独立的事务，方便单独测试。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>WebSQL 学生管理</title>
  <style>
    button { margin-right: 8px; }
    #status { margin-top: 12px; line-height: 1.8; }
  </style>
</head>
<body>
  <h1>学生表</h1>
  <button id="btnCreate">建表</button>
  <button id="btnInsert">插入一条</button>
  <button id="btnQuery">查询全部</button>
  <button id="btnDelete">删除学号1</button>
  <button id="btnUpdate">改名学号3</button>
  <div id="status"></div>
  <script src="./websql-demo.js"></script>
</body>
</html>
```

对应的脚本文件 `websql-demo.js` 如下，所有操作都基于同一个数据库实例，打开一次即可：

```js
const db = openDatabase('mydb', '1.0', 'student demo', 2 * 1024 * 1024);
const statusEl = document.querySelector('#status');

document.querySelector('#btnCreate').onclick = function () {
  db.transaction(function (tx) {
    tx.executeSql('create table if not exists stu (stu_id unique, stu_name text)');
    statusEl.innerHTML += '<p>建表完成</p>';
  });
};

document.querySelector('#btnInsert').onclick = function () {
  db.transaction(function (tx) {
    tx.executeSql(
      'insert into stu (stu_id, stu_name) values (?, ?)',
      [Date.now() % 100000, '王五']
    );
    statusEl.innerHTML += '<p>插入完成</p>';
  });
};

document.querySelector('#btnQuery').onclick = function () {
  db.transaction(function (tx) {
    tx.executeSql('select * from stu', [], function (tx, results) {
      let msg = '<p>共 ' + results.rows.length + ' 条记录</p>';
      for (let i = 0; i < results.rows.length; i++) {
        const row = results.rows.item(i);
        msg += '<div>' + row.stu_id + '：' + row.stu_name + '</div>';
      }
      statusEl.innerHTML += msg;
    });
  });
};

document.querySelector('#btnDelete').onclick = function () {
  db.transaction(function (tx) {
    tx.executeSql('delete from stu where stu_id = 1');
    statusEl.innerHTML += '<p>删除完成</p>';
  });
};

document.querySelector('#btnUpdate').onclick = function () {
  db.transaction(function (tx) {
    tx.executeSql("update stu set stu_name = '王羲之' where stu_id = 3");
    statusEl.innerHTML += '<p>更新完成</p>';
  });
};
```

这段示例把五个动作拆开成五个事务，这样每个按钮单独测试时不会互相牵连，也不会因为前面某条重复插入失败而把后面的操作一起回滚。实际业务里如果多个步骤需要原子性，就应该放在同一个事务里，并处理好失败场景。

## 十六、WebSQL 与后来者的简单对比

把 WebSQL 放到浏览器存储的版图里看，它和后来的 IndexedDB 有几个清晰的差别：

| 对比维度 | WebSQL | IndexedDB |
|---|---|---|
| 数据模型 | 关系型二维表，用 SQL 操作 | 对象仓库，存键值对和对象 |
| 查询方式 | 写 SQL 语句 | 主键、索引、游标、范围查询 |
| 事务 | 有，通过 transaction 开启 | 有，通过 transaction 开启并指定仓库与模式 |
| 同步还是异步 | 异步回调 | 异步请求与事件回调 |
| 跨浏览器支持 | 只有部分浏览器实现 | 主流浏览器统一支持 |
| 标准状态 | 已废弃、不再维护 | 标准的浏览器本地数据库方案 |

从表里能看到，两者的异步回调和事务模型是一脉相承的，差别主要集中在数据模型上。WebSQL 的写法对会 SQL 的开发者更顺手，但它把一个具体的数据库方言绑进浏览器，标准化的阻力太大，最终让位给了 IndexedDB。

## 十七、回调嵌套的写法与 Promise 封装

WebSQL 的 API 全部走回调。查一次数据要在 `transaction` 的回调里再套 `executeSql` 的成功回调，如果需要按结果做下一步操作，回调就会继续往里嵌。步骤一多，代码缩进越来越深，就变成了常说的回调地狱。

可以把常用操作封装成返回 Promise 的函数，调用端用 async 与 await 拉平：

```js
function queryAll(db, sql, args) {
  return new Promise(function (resolve, reject) {
    db.transaction(
      function (tx) {
        tx.executeSql(
          sql,
          args || [],
          function (tx, results) {
            const rows = [];
            for (let i = 0; i < results.rows.length; i++) {
              rows.push(results.rows.item(i));
            }
            resolve(rows);
          },
          function (tx, error) {
            reject(error);
          }
        );
      },
      function (error) {
        reject(error);
      }
    );
  });
}

async function renderStudents(db) {
  const rows = await queryAll(db, 'select * from stu', []);
  let msg = '<p>共 ' + rows.length + ' 条</p>';
  for (let i = 0; i < rows.length; i++) {
    msg += '<div>' + rows[i].stu_id + '：' + rows[i].stu_name + '</div>';
  }
  document.querySelector('#status').innerHTML = msg;
}
```

封装后的 `queryAll` 把结果集里的行逐个取出来放进普通数组再 resolve，调用方拿到的不再是那个需要 `item(i)` 的 `SQLResultSetRowList`，而是真正能直接遍历的数组。执行失败时通过 reject 把错误抛出来，配合 `try / catch` 就能处理。

这种封装思路在后面学习 IndexedDB 时同样适用。IndexedDB 的请求对象也是事件回调模型，社区里也有不少把它包成 Promise 的工具库，这正是回调转 Promise 这条路的延伸。

## 十八、现代项目里该用什么

把视角拉回现在。如果新项目需要在浏览器本地存结构化数据，首选是 IndexedDB，或者基于它的封装库；如果只是存少量键值对，localStorage 与 sessionStorage 就够了；对容量要求不大、只是临时缓存，还可以考虑 Cache Storage 这类方案。

WebSQL 的正确位置是历史知识点和面试谈资。知道它是浏览器端用 SQL 操作数据库的探索，知道它的三个方法和事务模型，知道它因为 SQLite 方言绑定和关系型模型而被标准放弃，就足够了。它和 IndexedDB 在事务、异步回调上的相似之处还可以作为过渡，帮助理解后来的键值仓库与游标模型。

## 常见坑

- **重复执行插入语句**：唯一列的值已经存在时，再插一次会触发约束失败，而且会连带整个事务回滚，后面的语句也不执行。要么注释掉旧语句，要么用新的主键值。
- **字段名写错**：更新时把 `stu_name` 写成 `name`，不会给出明显报错，但更新不生效。改之前先核对建表时的列名。
- **忘记 `where` 条件**：删除和更新语句没有 `where` 会作用于整张表，实测时务必先把条件写清楚。
- **问号写成了中文全角**：占位符必须是英文 `?`，否则不会被识别成参数位置。
- **参数数组与问号数量不匹配**：两个问号就传两个元素，顺序按 SQL 中问号出现的顺序对应。
- **把整个应用的数据都放在一个事务里**：前半段一条语句失败会导致整批操作回滚，调试时先把各操作拆开成独立事务逐个验证。
- **以为它还在被维护**：官方文档明确写着不再维护且没有跨浏览器支持，新项目不要选用 WebSQL。

## 面试官会问什么

**问：WebSQL 是什么？现在还常用吗？**

答：WebSQL 是曾经出现在浏览器端的一类本地数据库 API，可以用 SQL 语句操作浏览器内置数据库。它如今已经不属于 HTML5 规范，成为一个独立的、不再维护的规范，基本可以认为废弃。Firefox 从未支持，Chrome、Safari、Opera 实现过。现在浏览器端结构化存储的标准方案是 IndexedDB。

**问：WebSQL 的三个核心方法是什么？**

答：`openDatabase` 打开数据库，数据库不存在时自动创建并返回数据库实例；`transaction` 在实例上开启一个事务，回调会自动传入 `SQLTransaction` 对象；`executeSql` 是事务对象上的方法，接收 SQL 语句、参数数组、成功回调和失败回调，用来执行具体的 SQL。

**问：什么是事务？为什么 WebSQL 一定要在事务里执行 SQL？**

答：事务是把一连串数据库操作打包成一个整体，要么全部成功，要么全部失败，失败就回滚到执行前的状态。转账就是典型例子：扣款成功但加钱失败时，如果没有事务，钱就丢了；有事务就会把扣款回滚。WebSQL 的所有 SQL 都挂在事务对象上执行，保证一组操作的一致性。

**问：`executeSql` 的四个参数分别是什么？查询结果怎么取？**

答：第一个是 SQL 字符串，第二个是替换问号占位符的参数数组，第三个是成功回调，第四个是失败回调。成功回调接收 `(tx, results)`，`results` 是 `SQLResultSet` 对象，`results.rows.length` 是总条数，`results.rows.item(i)` 按索引取第 i 条记录。

**问：什么情况下前面一条 SQL 失败会让后面的语句也不执行？**

答：同在一个事务里的语句是一个整体。比如前面插入的学号已经存在，触发唯一约束失败，事务就会失败并回滚，后面同一事务里的语句不会执行。排查时看同事务里的前序语句是否失败，把已经执行过的语句注释掉或者拆到单独事务里。

**问：WebSQL 为什么被废弃？**

答：官方给出的原因有两个。一是它使用 SQLite 的 SQL 方言，把这个方言当作 Web 标准不可接受，和标准 SQL 有出入；二是它本质是关系型数据库，而行业趋势更偏向非关系型，标准组织推动的是 IndexedDB。官方文档也直接标注不再维护、缺乏跨浏览器支持。

**问：移动端项目里遇到旧代码用 WebSQL，迁移时要注意什么？**

答：先确认它在哪些端还在运行，主流移动端内核大多仍保留兼容实现，但不能再指望它继续演进。迁移方向是 IndexedDB，可以把表映射成对象仓库，唯一约束映射成 keyPath 或者唯一索引，SQL 条件查询改写成索引加游标。迁移期间保留读写兼容层，等数据全部迁过去再下掉旧代码。

**问：WebSQL 和 IndexedDB 有什么共同点？**

答：两者都提供事务，都是一组操作要么全部成功要么全部回滚；都是异步 API，不会阻塞页面主线程；都受同源限制，每个源只能访问自己创建的数据库；都支持存储较大的数据量，容量远超 Cookie 和 localStorage。差别主要在数据模型和查询语言上，WebSQL 用 SQL 操作二维表，IndexedDB 用对象仓库、索引和游标操作对象。

## 总结

WebSQL 的内容可以浓缩成一条流水线：`openDatabase` 打开数据库，`transaction` 开启事务并拿到 `tx`，`executeSql` 在事务里执行 SQL。建表用 `create table if not exists` 并给学号加 `unique`，插入用 `insert into`，查询用 `select` 并通过 `results.rows.length` 和 `item(i)` 读取，更新用 `update ... set ... where ...`，删除用 `delete from ... where ...`。

贯穿始终的规则是事务：同一条流水线里的操作是一个整体，任何一步失败都会回滚，后续语句不再执行。静态值可以直接写进 SQL，动态值用问号占位符加参数数组传入。掌握这套用法，再去理解 IndexedDB 的键值仓库、索引和游标，会顺利很多。

最后再强调一次它的历史定位：WebSQL 是浏览器端数据库的一次早期探索，代码写起来像在写后端，但标准化的困难让它停在半路。把它当作理解事务和异步回调的教具，而不是一个可以选型的技术。

---

⬅️ 上一篇：[浏览器离线存储概述](/2026/12/05/duiyi/1727-interview-m05-004/) ｜ 下一篇：[IndexedDB](/2026/12/05/duiyi/1729-interview-m05-006/) ➡️ ｜ 返回模块 ｜ 所属合集
