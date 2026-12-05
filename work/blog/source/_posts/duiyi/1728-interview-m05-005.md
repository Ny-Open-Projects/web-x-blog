---
disableNunjucks: true
title: "WebSQL"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "05 浏览器"]
---

# WebSQL
> **合集**：笔面试专题 ｜ **模块**：05 浏览器 ｜ **阅读**：约 29 分钟 ｜ **篇目**：1728 / 2037

**导语**：浏览器离线存储之一——WebSQL。**先泼冷水：它已不是 HTML5 规范的一部分，是独立规范，且已基本废弃、不再维护**。本篇只为了解：**三大核心方法（openDatabase / transaction / executeSql）+ 一套 SQL 增删改查**。学过任何关系型数据库的话，本篇可以放松听。

## 本篇路线

- **地位**：浏览器离线存储常见五种——Cookie、Web Storage、**WebSQL、IndexedDB**、File System；**WebSQL 已被踢出 HTML5 规范、独立成规范、基本废弃**——讲它只为"别人提时你别没听过"
- **最大特点**：**用 SQL 操作浏览器里的数据库**——数据库分关系型/非关系型，关系型用的就是 SQL；**学过 MySQL 等任何关系型数据库 → 零难度**；Safari/Chrome/Opera 支持；控制台 → Application → Storage → WebSQL 可查看
- **三个核心方法**：
  1. **openDatabase(数据库名, 版本号, 描述, 大小, 创建后回调)**——**数据库不存在会自动新建**（和 MongoDB 一个脾气）；示例：`openDatabase('mydb', '1.0', 'test db', 2*1024*1024)` 约 2M
  2. **transaction(回调)**：创建**事务**；**事务 = 操作数据的一连串动作构成整体，要么全部成功、要么全部失败，失败回滚到最初状态**（转账例子：我扣 100 你加 100，第二步断电 → 回滚，不能我少了你没多）
  3. **executeSql(SQL 语句)**：执行具体 SQL
- **事务对象 tx**：db.transaction 的回调**自动传入 tx（SQLTransaction 对象，类似事件对象）**——后续所有操作都基于它
- **建表**：`tx.executeSql('create table if not exists stu (stu_id unique, stu_name)')`——**unique = 主键，唯一不重复**（学号唯一，姓名/年龄都可能重复）
- **插入**：`executeSql('insert into stu (stu_id, stu_name) values (1, "xx")')`；**动态值**：`executeSql('insert into stu ... values (3, ?)', [stuName])`——**第二个参数是参数数组，? 占位**
- **大坑：事务回滚连锁**——**前面语句失败（如重复插入已有主键），后面全部不执行**；实测：插 id=1、2 的老语句没注释，导致插 id=3 的李四失败——注释掉前面的再跑
- **读取**：新开事务，**executeSql 完整四个参数：SQL 语句 + 参数数组 + 成功回调(tx, results) + 失败回调**——**results（SQLResultSet 对象）.rows 包含所有数据，rows.length 条数，rows.item(i) 取第 i 条**；展示用 innerHTML（后面都是花活）
- **删除**：`delete from stu where stu_id = 1`；**修改**：`update stu set stu_name = '王羲之' where stu_id = 3`——**坑：字段名写错（name → stu_name）不报预期错误**
- **废弃的两个原因（官方说法）**：①**采用 SQLite 的 SQL 方言作为标准不可接受**（与标准 SQL 有出入）②**它更像关系型数据库，而潮流是非关系型——IndexedDB 才是 W3C 强推的方案**（下篇讲）
- 官方文档一上来就是警告：**not being maintained（不再维护）+ does not have cross browser support（无跨浏览器支持）**；MDN 文章也标注已废弃

## 正文

### 一、定位：了解即可

浏览器离线存储五兄弟里，WebSQL 已经**退出 HTML5 规范、独立成规范、基本废弃**。为什么还讲？——**别人说这个词的时候，你不至于一脸茫然**。它的最大特点：**用 SQL 操作浏览器内的数据库**。学过 MySQL/SQL Server？那本篇你闭着眼都能懂。

打开 DevTools → Application → Storage → WebSQL，就能看到浏览器里的库。

### 二、三大核心方法

```js
// ① 打开（不存在则新建），返回 db 实例
const db = openDatabase('mydb', '1.0', 'test db', 2 * 1024 * 1024);

// ② 创建事务，回调自动传入 tx（SQLTransaction 对象）
db.transaction(tx => {
  // ③ 执行 SQL
  tx.executeSql('create table if not exists stu (stu_id unique, stu_name)');
});
```

**事务**必须理解：**一连串数据库操作构成整体，要么全成功、要么全失败回滚**。经典例子——转账：我扣 100、你加 100，第二步执行时断电了？没有事务的话我少了 100 你却没多；**有事务就回滚到最初状态**。

### 三、增删改查全流程

**建表**：`stu_id unique`——unique 即主键，**学生学号唯一，姓名年龄都可能重复**。

**插入与动态值**：

```js
tx.executeSql('insert into stu (stu_id, stu_name) values (1, "张三")');
tx.executeSql('insert into stu (stu_id, stu_name) values (?, ?)', [3, stuName]);
```

**大坑亲历**：表里已有 id=1、2 的记录，代码里建表+插 1+插 2+插 3 全保留——**插 1、2 因主键冲突失败，事务回滚，插 3 的也跟着不执行**。解法：把已执行过的旧语句注释掉，只插新的。

**读取**（executeSql 的完整形态）：

```js
db.transaction(tx => {
  tx.executeSql('select * from stu', [], (tx, results) => {
    console.log(results.rows.length);        // 条数
    for (let i = 0; i < results.rows.length; i++) {
      console.log(results.rows.item(i).stu_name);
    }
  }, err => { /* 失败回调 */ });
});
```

**results.rows 是所有查询结果**，item(i) 取第 i 条——后面渲染页面都是花活，核心就这一行。

**删除 / 修改**：

```js
tx.executeSql('delete from stu where stu_id = 1');
tx.executeSql("update stu set stu_name = '王羲之' where stu_id = 3");
```

（改的时候字段名写错成 name，怎么都不生效——**表里是 stu_name**。）

### 四、为什么被废弃

官方给了两个理由：①**SQLite 的 SQL 方言不足以作为标准**（与标准 SQL 有出入）；②**它本质是关系型数据库，而业界潮流是非关系型——IndexedDB 才是 W3C 强推的方案**（后续篇章讲）。官方文档开头就是警告：**已停止维护、无跨浏览器支持**。所以：**知道有这东西、知道三大方法、知道事务概念——足够了**。

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

，啊本篇的话，就来看一下浏览器离线存储里面的一个叫做 Web SQL 的东西。 在前文的话，说过，浏览器离线存储的话，常见的有 Cookie、有 Web Storage ，然后有这个 Web SQL 、 Indexed DB、 File System。 那么前面两个就 Cookie 和 Web Storage 的话，Cookie 的话后面在网络部分，袁会讲。 Weibo Storage 的话，后面网络部分袁也会说。
但 Weibo Storage 的话，之前其实是学习过的？ ，那我这边的话就不再花时间了。 那这边的话就直接来看这个 Weibo SQL但本篇的话，你听本篇的话，其实可以完全的放松。 为什么？
因为现在的话，这个 Weibo SQL 它已经就基本上慢慢被废弃掉了。 你看我这边第一句话，Weibo SQL 数据库。 它现在已经不是什么？ 已经不是，HTML五规范的一部分了，它是一个独立的规范，它被抛出来了，但是现在的话也基本上就没有维护了，已经没有维护了，所以说就基本上已经被废弃掉了。
那既然被废弃掉了，那这边为什么还要讲？ ，这边的话其实就是让做一个简单的这个了解，不至于别人一说这个东西你听都没听过，那这个也有点说不过去。 所以你看本篇的话，你看我这个教案也很短，看到没有？ ，就简单的过一下，就是使用这个 Web SQL，如何进行一个这个数据的这个操作啊那这边下面分析，Web SQL 数据库已经不是 H 五规范的一部分，它是一个独立的规范，就已经被抛出来了，现在已经被慢慢废弃掉了。
它最大的特点是什么？ 它最大的特点是使用这个 Circle。 使用 Circle 来操作这个浏览器里面的这个一个数据库。 你如果之前你学过，就是关系型数据库的这个，就任何关系型数据库，你对这个东西都不陌生。
知道的数据库分为什么？ 分为关系型和非关系型。 那么操作这个关系型数据库的话，用的就是什么？ 用的是不是就是这个 Circle 语言？
所以你如果就是学过任何一款关系型数据库。 那么这个 Web SQL 对于你来讲的话，没有任何的这个难度，直接就上手了。 但有的话，可能就是压根就还没有学习过这个任何的这个数据库，那也没关系。 那这边，简单来看一下然后现在最新版的像 Safari 、 Chrome 、这个 Opera ，这些浏览器的话都已经支持这个 Web SQL，看到没有？
在哪里可以看到？ 在这个地方这边开了一个空白的页面，然后你这边的话点击这个检查，把这个控制台打开。 控制台打开这边是不是有这个一系列的这个选项卡？ 以前你用的多了，可能就是元素，看一下你的这个 HTML 元素，然后接下来的话这边控制台，看一下这个 JS 调一下错。
那这边它有个什么？ 有一个应用。 如果你对应的是英语的话，那这边的话应该是叫做 application，啊 application然后接下来你点击一下。 点击了之后，然后接下来你看这个位置，这个位置是不是就是有一个存储？
有一个存储，存储你看就包含了本地存储空间，这个就是什么？ 这个就是那个 local storage，然后会话存储空间，这就是 session storage然后接下来的话，这个 indexed DB ，这个后续篇章来说然后像本篇说的是什么？ 是这个 Web SQL？ 那它现在的话它是空的，你点过来。
是不是什么都没有？ 这边有一个了解详情，什么都没有。 这个了解详情的话，你可以点击去看一下。 当然，这个的话需要那个，需要这个翻墙，需要搭梯子啊，这是这个在哪里找啊然后接下来接下来的话，在这个 Weibo SQL 里面有三个核心方法，哪三个核心方法？
第一个的话叫做 open database。 你从这个单词你都知道它是什么意思？ Open是不是打开？ Database 数据库，也就是说打开数据库。
那这个方法的话，其实不光光是打开数据库。 你如果比如说你打开的数据库没有，你想都想到它应该它是个方法？ 方法你肯定要传参？ 你要打开哪个数据库？
然后你传的那个参，如果这个数据库没有，它会干嘛？
它会新建，它会新建一个。 这个的话，就和现在很多现在流行的这个数据库，比如 MongoDB 这些都是一样的，像 MongoDB 里面也是，你要打开的这个数据库没有，它就会给你新建一个； 你要打开的一张表，没有，它也会给你新建一个。 ，好，第二个，第二个是什么？ 第二个的话是这个 try 这个 transaction transaction，翻译成中文是什么？
翻译成中文是事务，事务。 ，然后可以就是让控制一个事务，以及基于这种情况执行提交或者回滚。 那么事务这个东西的话，对于学过这个 Circle 的来讲，啊是很熟悉的。 当然这边有的没有学过这个事务，那我简单介绍一下什么叫做事务。
事务的话就是指的你在操作数据，然后一连这个一连串行为。 也就是操作数据的这个一连串动作构成一个整体，看到没有？ 比如说我要操作一连串数据，分为一二三四五五个步骤，五个步骤的话，然后要么全部成功，要么全部失败。 你不能说就是第一个成功了，然后第二个失败了，不能这样子。
要么全部成功，要么全部失败。 全部成功，然后称之为这个事务，就成功了。 只要有一个失败，那它就回滚。 回滚到什么？
回滚到最初没有执行的这个状态，那这个是很重要的，很重要的。 为什么？ 那我举个最简单的例子，比如我给你转钱？ 我给你转一百块钱。
那正常的情况下的话，是不是就是转钱这个动作其实并不复杂？ 对，这个行为其实并不复杂，它就是什么？ 就是我的账户减去一百，你的账户是不是增加一百？ 那是不是就是我给你转了一百块钱？
但你想象这么一个场景，比如我在给你转钱的时候。 ，我这边扣钱，先扣钱，扣了一百。
然后接下来你在你的账户正要增加这个一百块钱的时候，那突然断电了，或者这个ATM机爆炸了？
总之的话就是后面那个操作步骤就没有成功执行。 那么这个事怎么办？ 你想想，如果没有事务这个东西的话，那是不是最终形成的结果就是我的账户少了一百块钱，但是你的账户又没有增加？ ，所以说有了这个事务，有了这个事务，它就会保证这个一连串的这个动作，要么同时成功，要么同时失败。
那像刚才的话，第一步成功了，但是第二步没有成功？ 它就会干嘛？ 它就会执行一个叫做回滚的东西，回滚就是回滚到，我给你就是我的账户扣钱之前的这个状态，看到没有？ ，这就是事务，简单介绍一下。
当学过这个MySQL，或者其他这个MySQL Server啊这些。 就是你只要学过这个 circle 这个语言？ 你只要学过这个 circle，对这个事物应该是比较熟悉的。 但这里面的话，就是后面的这个事物的话，更多的就是创建一个事物对象，在事物对象里面进行一个操作啊。
一会儿来看，一会儿来看了你就知道了那下一个下一个的话是这个 execute SQL，这个的话就是填入具体的这个 circle 语句了，就是执行。 这个具体的 Circle 语句来进行一个查询啊这是关于这个 Web SQL。
## 首先一个简单的介绍完了之后，就来简单的来看一下它的这个使用啊
放轻松，放轻松。 这本篇的话，你不用参照实操都可以，知道吧？ 你不用参照，你就看我操作，大致过一遍都行啊那这边下面分析。
## 首先第一步，第一步的话是打开数据库，用的是 Open Database
就这个方法，这个方法刚才上面是不是提到了的然后接下来这边，这边的话， open database，这边是不是传了几个参数？ 下面分析这边， my db 一点零，然后接下来 test db，然后加这边的话，这个应该是大小？ ，那接下来这边的话，这里写的有啊五个参数，首先的话，这边第一个，第一个的话是数据库名称，那我的数据库名称是不是叫做 my db？ 那第二个，第二个的话是版本号，第三个，第三个的话是这个描述文件。
就你对你的数据库一个描述，这个随便写然后接下来的话，这边第四个，第四个就是你的数据库的大小。 那我这边二乘以幺零二四乘以幺零二四，就差不多是两兆左右。
然后最后的话是一个这个回调创建之后的回调那这边呢就把这句话，把这个代码把它拿过来我刚才打开的就是这个文件，打开的就是这个文件
这个文件可以看到，现在是一个空白的。
然后接下来的话，我在这边加入 script，好，把这句话放过来，放过来之后，然后接下来这边保存一下，保存一下之后，然后接下来来到这边，你看，是不是现在就有这么一个 my db 了？
怎么还有一个 stu ？ ，我看一下，这边没对，这边没对，这边的话不应该有这个把这个删了。 删了，重新来。 这边的话，可以就是清除网站数据，把这些东西就都可以清除掉。
你可以什么？ 你可以只只打勾这个 Web SQL，把它清除掉清除了，清除了，它怎么删不掉呢再来试一次现现在可以了，现在可以了 OK，好，现在可以了可以了之后，然后接下来的话，这边干嘛了？ 这边重新刷新。 你可以看到现在这边是不是没有小箭头的？
没有小箭头然后接下来这边的话，刷新一下然后接下来这边是不是小箭头出现了？ 出现了之后，然后接下来这边来看一下，是不是有了？ ，你看现现在的话就没有那张表了。 那张表的话应该是我之前在备课的时候啊创建的现在的话是不是一个空的数据库就创建好了？
好，然后接下来的话，这边继续。 这步很简单？ ，打开数据库，如果没有的话，那就是创建然后接下来的话，下一步，下一步的话，你就可以执行什么？ 执行 database 点 transaction。
transaction 是什么？ transaction 是不是刚才说的就是控制一个事务？ 它这边呢其实就是创建一个事务，就是创建一个事务。 那事务里面装的就是什么？
装的就是你一连串。 是不是这个数对数据库的操作？ 那这边下面分析，好，这边的话，open database 返回一个这个 db，就是你数据库的实例，然后在这个数据库的实例上面调用什么？ 调用 transaction，调用这个方法，这个方法接受一个什么？
接受一个回调函数？ 接受一个回调函数，好，回调函数，然后接下来这里面的话会传入一个这个参数，好，那这样这边一步来啊那接下来的话，这边 DB DB 点什么？ Transaction？ 写对没有？
Transaction ，少个 S？ ，Transaction 好，调这个方法这个方法接收一个什么？ 接收一个回调函数。 那在这个回调函数里面，你就可以定义你一系列的这个操作。
那这边它接收一个参数，那这边的话就打印一下。 先不着急。 先打一下，看一下这玩意儿是啥然后在这边保存一下，保存了之后，然后过来搂一眼这边的话是不是就是一个 SQL transaction 对象？ 看到没有？
可以看到这个这玩意儿是一个对象。 把这边复制一下。 这边的话，TX 是一个是一个这个 SQL transaction。 对象后面的所有操作都干嘛？
都基于此对象？ 这个很好理解，这个就好比你以前你那个事件的话，是不是有个事件对象，是不是自动传入到那个事件处理函数？ 自动传入的，那这个也是一样，这个 SQL tries action 对象它是自动传入的。 那后期的话，就是在这个对象的基础上调它的各种方法。
来做一个操作啊那接下来的话，这边首先做什么？
## 首先的话，下面分析哈
回到这边，这边的话，首先创建一个表，看到没有把这个我就直接拿过来了。 这边好，把这个折起来这个也很简单，TXT X刚才看了是不是这个SQL出来是X型对象？
然后调它一个方法，这个方法叫做Execute SQL
也非常很直观，叫做什么 execute 是不是执行，SQL 是不是执行这个 circle？ 那后面的话就完全就是 circle 了，看到没有？ 这个你一旦你学过这个 My Circle ，或者 Circle Server，只要你学过那个 circle 语言，那你后面这个东西你是完全看得懂的。 但如果从来没有接触过数据库的，那你看这个的话可能稍微有点吃力。
那这边的话你看一下，其实 circle 也不难，也不难。 这边就是什么？ Create table。 ，create是不是创建table是创建一张表？
因为关系型数据库，它这边里面是一张的这个二维表。
然后if not exists就是创建一张表，如果这个表不存在，那这边，就是创建一个什么？
创建一个stu，就创建一个学生表。 那学生表的话有什么？ 学生表的话有这个stu id，就是有这个学生的这个学号。
然后还有什么？
还有这个 stu name，stu name。 OK，那这个 stu id 后面有一个什么？ 有一个这个 unique，unique 代表什么？ 代表它是一个主键，它是一个主键，也就是说它是唯一的。
你这个表里面不会有重复的？ 比如说你一个班级，班级里面有学生，那学生有什么东西是唯一的？ 有什么是唯一的？ 是不是他们的学号？
他们的学号一定是唯一的。 你说他们的名字能唯一吗？ ，你一个班上有可能有重名的？ 那你如果后面有一些其他的字段，比如说学生的年龄，那他就更不可能是唯一的了？
那这边就定义两个字段就可以了，一个学生的ID，一个学生的名字。 那学生I这个ID它是唯一的，所以这边的话把它定义成主键，unique。 OK，好，然后执行这一步之后，它就会创建一个表。 这边保存一下，保存一下之后，然后将这边。
回到这里，你看这张表是不是就有了？ stu这张表，当然这张表的话现在是空的，没有任何的数据那接下来的话就要开始插入数据了。 那这边的话就是仍然是这个对象，然后仍然是什么？ 仍然是 execute sql，然后里面就填写什么？
里面就填写你的这个 circle 语句。 这边呢就是 insert 插入到哪里？ ，insert into插入到哪里？ 插入到stu这张表里面然后接下来哪些字段？
stu id，还有一个什么字段？ stu name？ 插入这两个字段。
然后接下来的话，它的values，它的值是什么？
它的值的话，学生的学号，比如从一号开始。
然后接下来学生的姓名，比如说？
你看，你即使你没有学过这个circle，那你这里的话应该也是看得懂的？ 它就是它这个表面意思，是不是就是表面意思？ insert into插入到这个stu里面？
然后接下来这个value value是值，一插入到这个stu id，然后接下来是这个stu name？
那这边再来插入一个，好，然后接下来这边的话二，然后接下来这边的话比如说张三。 张三，OK，好，那这样这边保存一下，保存了之后，然后叫这边过来搂一眼，是不是就有了？ 看一下是不是就有了？ STU ID 一二，然后叫这边姓名，张三，这是关于这个插入数据然后接下来它插入数据的话，也可以干嘛？
也可以动态的值来这个插入，什么意思我这边直接把这个复制过来。 比如有些时候这边呢是变量，但这个变量的话，肯定就是用通过其他的方式拿到的？ 比如这边插入一个李四，李四，李四的话十九岁啊然后在这边复制一份儿，复制一份儿，然后接下来你这边再进行插入的时候，那你这边的话这个值，他没有年年龄？ 这个例子没有年龄然后看这边，这边这个学号是不是就是应该是三号？
然后接下这个名字，名字的话就应该是啥？
名字的话，这边的话你就打一个什么？ 打一个问号，打英文的问号，打一个问号然后接下这边跟上第二个参数，的这个 execute s q l，它第一个参数接收什么？ 接收一条 search 语句。 第二个参数接收什么？
接收一个参数数组。 看到没有？ 那这边的话就可以把什么？ 把这个 stu name 是把这个变量传入进去。
它这边呢就会插入这个李四你这边保存一下，保存一下，然后接着你这边的话，你过来看一下，你可以看到现在是不是没有插入？ 没有插入，为什么？ ，原因很简单，因为你这边的话，就这个表，这个表现在是不是已经有学号一和二的？ 那你这个保存了之后，它是不是重新会执行这两条数据？
这两条这个代码？ 它重新执行这两行代码的话，你一和二是不是已经有了？ 说这里的话，它会失败。 这里它会失败。
那失败的话，记不记得前面讲过这个事务？ 事务的话，只要失败，它就会干嘛？ 是不是就会回滚？ 就会回滚。
所以第三条它也就不会执行。 所以这边应该做的什么？ 应该做的就是把这两条注释掉。 看到没有？
把这两条把它注释掉！ 你不，因为你已经有这个ID为一和二的这个学生。 你如果再插入的话，它是会失败的！ 所以这边要把它注释掉。
那只插入什么？ 只插入ID为三的，好保存。 保存之后，然后在这边看一下，是不是李四就插入了？ 李四就插入了！
所以这边一定要注意哈这边给你写一下，因为是一个事务，否则不会成功，否则不会成功，因为这里是一个事务。 是一个事物，物是哪个物？ ，务实的务？ 因为这里是一个事物，前面失败了，会导致后面也不执行了，就后面也失败，后面也失败。
所以你可以看到，刚才这两条没有注释的时候，是不是这边这个？
## 最后一条的这个插入语句，它是失败了的？
OK，好，这是关于插入然后接下来下面分析这个读取。 ，读取的话，你看这边是不是打开了一个这个新的事物那这边把这个写一下，来到的这个代码这儿那接下来这边的话就把这个就把这个事物把它注释掉，这个是插入数据，现在不需要再插入数据了。 这个是插入数据，插入数据好，然后接下来这边下面分析读取数据，读取数据好，读取数据的话，这边新开一个事务，这边 DB 点 transaction transaction 然后在这边接收一个回调函数。 回调函数里面接受一个参数，这个参数是 SQL transaction。
OK，好，然后接下来这边你要读取，读取它仍然是干嘛？ 其实仍然是执行 SQL 语句，所以这边的话是一样的，就是执行这个 execute SQL。 看到没有？ 这个方法其实它接收什么？
接收四个参数。 刚才最多是什么？ 最多是不是两个参数？ 第一个参数是什么？
第一个参数是不是就是啊你的 SQL 语句？ 第二个参数是不是你要传的参？ 刚刚看到这个，这个参数传到这个问号，它还接收第三个和第四个。 第三个是什么？
第三个是你执行完这个 circle 语句后的回调。 第四个的话是你失败的这个回调。 这边在这儿看一下，我在这儿记得有看到没有？ 它完整其实完整是四个参数。
前面只用了第一次只用了一个，后面是不是用了两个？ 但其实后面还有两个参数。 ，一个是执行这个 circle 语句后的回调，另一个是什么？ 另一个是这个错误的回调，错误的回调。
好了，这边直接来一遍，直接来看一下这里的话就执行 circle 语句，那这边呢就是 select 星号 from 这个 stu ，这个的话就是代表查询出所有的数据，查询出所有的数据查询出所有的数据之后，然后加第二个参数。 第二个参数传的参数没有，没有就写个空数组然后接下来这边的话，这个方形，这是成功后的回调，然后还有失败后的回调。 失败后的回调，你这边的话没有，因为知道它肯定是成功的那这边就写第三个。 第三个的话，它这边的话接收两个参数，又是这个啊 t x，然后接下来的话这边 results，OK那接下来这边。
分别打印一下 txt 以及 results，好保存一下。 保存了之后，然后接下来过来 no year。 ，DB.点 transaction is not function，这边他说 is not function，大概率是这个单词写错了然后保存一下。 OK，好，然后第一个参数是不是就是还是你的那个 SQL transaction？
空对象第二个，第二个的话是叫做 SQL result set，看到没有？ 它也是个对象，这个对象就包含了什么？ 包含了你执行那一条 circle 语句的一个结果。
然后里面有一个什么？
里面有一个这个 rows，看到没有？ rows 里面是不是就包含了你所有的数据？ ，那你这边的话就可以直接这边点 rows，保存一下。 ，这边是不是就拿到了？
拿到这个数据了啊那这个明白了的话，那我这边写的这个代码你也就看得懂了。 在这里，你看这边的话，就是首先定义了一个变量n，n等于一个它的这个肉食，然后加这边还定一个i人家然后接下来这边的话就是单纯的写了一个这个p标签，然后里面记录什么？ 查询记录条数n，n的话是不是就是你这个resource？ 点肉食，答它的一个长度然后接下来的话，在 h term 里面新增了一个这个 div ，把这个写一下吧，写一下。
看着代码多，其实一点都不难。 这边让我新增了一个 div ，status？ 刚才的话已经看到这个肉食，肉食是什么？ 肉食是不是这个对象？
是不是这个对象？ 对，它有认识属性，看到没有？ 认识是三所以说在这边。 在这边， y 一个 y 一个 len 等于一个 results 点 those 点这个 lens ，其实这个要不要都无所谓？
这个没有必要。 那这边不要这个变量，不要这个变量，要这个变量来干嘛呢这边呢就是 msg，然后等于一个，这边就直接用这个字符串模板，好，然后这边一个 p。 一个p，好，然后接着这边查询到的数据条数一共有然后，不是这个，然后接下来的话这边是不是应该是results点rows点认识，然后条然后接下来的话这边。 document点这个 query selector，然后这边的话是井号 status，是不是拿到上面那个 div，拿到那个 div，然后接下它的什么？
它的 inner html 加等于一个 msg保存一下，保存一下，然后接下这边是不是就有了？
然后把查询到的数据把它拿出来，那这边的话就是一个 for 循环
for y 一个 i 等于零，i 小于，是不是应该是小于这个长度？ 但你这边的话就又要去获取一遍它的这个长度。 但这个时候就显示出拿一个变量来存的好处了？ 但这边的话代码又不复杂，那这边就再获取一次小于它的这个认识，然后加这边 i 加加。
过来，好过来之后，然后接下来的话这边 m s g。 这边的话就是等于，我就把这个拿过来，这个有点长，把这个拿过来，这个也不难，看到没有？ 就是找到什么？ 是不是找到它这边 result 点 rows，然后接下来这边它的这个 item i i 的话是不是现是零？
是不是就是第零项？ 第零项是不是就第一项？ 第一项，然后接下来 name，然后这个例子没有 age，把这个 age 删掉，然后叫这边的话是叫做什么？ 是 stu。
lem然后加完了之后，完了之后，然后加这边干嘛？ 这边的话，设置一下，把这个 msg 给这个 div ，给这个 div，OK，保存，是不是出来了？ 这里就出来了。 其实核心就是什么？
核心是不是就是通过 results 点 rows，是不是拿到你所有的这个查询到的这个数据？ ？ 其实就这个后面的话，都是一些花里胡哨的东西？ 只是为了让你的数据更好的展示而已。
OK，这是关于这个读取数据然后接下来的话，下一个，下一个的话是删除数据。 那删除数据的话，这边就是也是执行circle，看到没有？ 这边就是 delete from stu，然后接下来用这个 where id 等于一。 但你如果没有学过这个 circle 的，你不要着急。
后面有专门的那个 My Circle 的那个，你后面看了那个之后，你回头再来看这个，简单的很，简单的很，很简单。 ，这边的话就是执行，然后也可以干嘛？ 也可以这个动态的，那这边，来试一下。 这边的话，读就不要它读了，读就不要它读了。
这边呢就删除一个，删除操作，这个动态的我也就不演示了，是一样的那这边就是这个，这儿应该是什么？ 这儿是不是应该是 s t u i d 等于一？ 那回头的话，也就是说哪里是不是这一条线节会被删除掉？ ，那这边保存一下，保存，保存了之后，然后接着这边是不是就删除了？
就删除掉了啊然后最后是修改，修改的话也是同样是使用这个。 Circle，使用Circle这边的话就是update，更新什么？ 更新这个stu这个表，然后加这边设置这个名字，比如设置成王羲之。 Where，Where什么？
就是你要设置哪条数据？ 设置ID为三的这个数据。 我相信你即使没有学过这个Circle，你看这个其实大大就多多少少还是能够看得懂？ 应该是能够看得懂的。
好了，接下来这边来试一下更新操作这个动态的。 动态的仍然就是不演示了啊，把这个删除就注释掉这边呢更新。 OK，好，这边呢把只需要把这个把这个改成 ST UI D，它现在是什么？ 现在是李四？
现在是李四然后在这边保存一下，保存了之后，然后， ST UI D，这边怎么没有？ 我看是不是哪里写错了？ ，这里的话应该是什么？ 是不 s t u name？
因为它不存在 name 字段，它存在的是 s t u name 字段。 再来，这会儿应该就没问题了。 说王羲之？ 就修改成功了这个的话就是本篇，整个的一个内容。
本来说简单讲一下，结果还是讲了半个多小时 然后接下来最后总结一下，总结一下，就目前的话，这个 Web SQL 它已经不再是 W3C 的这个推荐规范了。 这个我今天一上课我就说过了？ 因为官方的话它已经不再维护了。 什么原因？
有两个原因。
## 首先第一个就是这里面的这个 Circle 它采用的是什么？
采用的是这个 SQLite，采用的是 SQLite 里面的 Circle。 它作为一个标准是不可接受的，就是 SQL Lite 里面的这个 circle 和的标准 circle ，可能有有一定的这个区别。 但这个的话，我本身我没有接触过，这个的话本身没有接触过。 但它既然它官方这么写了的话，那我这边的话猜测到就是这个 SQL Lite，它应该是和标准的这个 SQL 有一定的出入的，因为它写的是 SQL 方言的嘛第二个，第二个就是什么？
第二个就是。 这个 Weibo SQL，它使用的是这个 Circle，它更像是一个什么？ 更像是一个关系型数据库。 看到没有？
更像是一个关系型数据库。 那现在流行的是什么？ 现在流行的是非关系型数据库，就是像比如说 Index DB 这种。 这个的话，后续篇章来说。
这个 Index DB，它的话就更像是一个什么？ 更像是一个 Low Circle 的数据库。 它也是目前 W 三 C 强推的数据库方案。 这个在刚才的话也看到了，在这里是不是 Indexed DB？
有这个好，然后所以说这边对这个 Web SQ 这个 L 就不做过多的这个介绍了。 你如果就是有兴趣的话，我觉得你应该没有兴趣。 谁会对一个已经废弃的东西有兴趣？
然后这边的话贴就是贴了两个这个链接，一个就是刚才开的这个
就这个，这个段你看这边，首先就给你来一个 warning，看到没有？
## 首先就给你来一个警告
The Web SQL，然后这个 specification就是规范的意思，is not being maintained，已经没有被维护了。 这个 maintain 是维护的意思，and does not have这个 cross browser support，这个 support，也就是不再具有什么？ 就没有什么，跨浏览器支持，看到没有？ ，一来就给你一个警告！
然后还有个链接，还有个链接是 CSS DN 上面的一篇文章啊
我这边我也把它打开了，就这篇文章。 这篇文章的话，它就是对你的这个，就是对这个 Web SQL 啊做了一个详细的这个介绍。 但是它这边的话也给你写了，是不是已废弃？ 但它的介绍的话，其实主要是包含什么？
主要是包含这个 Circle 啊这些的话，你看它这个内容这么多？ 它其实主要是 Circle 的语法。 ，你只要学过SQL，你这些东西你都不陌生的，知道吧？ ，都不陌生的。
啊，这个就是关于这个Web SQL，就介绍这么多。 OK，好，本篇就先到这里，再见。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-browser-master/frontend-interview-browser-master/06. IndexedDB/IndexedDB课堂代码/db.js`**（共 251 行，截取前 250 行）

```javascript

/**
 * 
 * @param {*} dbName 数据库名称
 * @param {*} version 数据库的版本
 */
function openDB(dbName, version = 1) {
    return new Promise((resolve, reject) => {
        // var db; // 存储数据库对象
        // 打开数据库，如果没有就是创建操作
        var request = indexedDB.open(dbName, version);

        // 数据库打开或者创建成功的时候
        request.onsuccess = function (event) {
            db = event.target.result;
            console.log("数据库打开成功");
            resolve(db);
        }

        // 打开失败
        request.onerror = function () {
            console.log("数据库打开失败");
        }

        // 数据库发生更新的时候
        // 1. 版本号更新  2. 添加或者删除了表（对象仓库）的时候
        // 当我们第一次调用 open 方法时，会触发这个事件
        // 我们在这里来初始化我们的表
        request.onupgradeneeded = function (event) {
            console.log("数据库版本更新");
            db = event.target.result;
            // 创建数据仓库（表）
            var objectStore = db.createObjectStore("stu", {
                keyPath: "stuId", // 这是主键
                // autoIncrement: true // 实现自增
            });
            // 创建索引，有了索引之后，查询速度大大增快（类比新华字典）
            objectStore.createIndex("stuId", "stuId", { unique: true });
            objectStore.createIndex("stuName", "stuName", { unique: false });
            objectStore.createIndex("stuAge", "stuAge", { unique: false });
        }
    })
}

/**
 * 关闭数据库
 * @param {object} db 数据库实例
 */
function closeDB(db) {
    db.close();
    console.log("数据库已关闭");
}

/**
* 删除数据库
* @param {object} dbName 数据库名称
*/
function deleteDBAll(dbName) {
    console.log(dbName);
    let deleteRequest = window.indexedDB.deleteDatabase(dbName);
    deleteRequest.onerror = function (event) {
        console.log("删除失败");
    };
    deleteRequest.onsuccess = function (event) {
        console.log("删除成功");
    };
}


/**
 * 
 * @param {*} db 数据库实例
 * @param {*} storeName 数据仓库实例（表）
 * @param {*} data 要添加的数据
 */
function addData(db, storeName, data) {
    var request = db.transaction([storeName], "readwrite")
        .objectStore(storeName)
        .add(data);

    request.onsuccess = function () {
        console.log("数据写入成功");
    }

    request.onerror = function () {
        console.log("数据写入失败")
    }
}

/**
 * 通过主键来读取数据
 * @param {*} db 数据库实例对象
 * @param {*} storeName 数据仓库（表）实例对象
 * @param {*} key 主键
 */
function getDataByKey(db, storeName, key) {
    return new Promise((resolve, reject) => {
        var request = db.transaction([storeName])
            .objectStore(storeName)
            .get(key);

        request.onsuccess = function () {
            resolve(request.result)
        }

        request.onerror = function () {
            console.log("数据查询失败");
        }
    })
}

/**
 * 通过主键来读取数据
 * @param {*} db 数据库实例对象
 * @param {*} storeName 数据仓库（表）实例对象
 */
function getAllData(db, storeName) {
    return new Promise((resolve, reject) => {
        var request = db.transaction([storeName])
            .objectStore(storeName)
            .getAll();

        request.onsuccess = function () {
            resolve(request.result)
        }

        request.onerror = function () {
            console.log("数据查询失败");
        }
    })
}

/**
 * 通过游标（指针）来查询所有的数据
 * @param {*} db 
 * @param {*} storeName 
 */
function cursorGetData(db, storeName) {
    return new Promise((resolve, reject) => {
        // var list = []; // 用于存放所有的数据
        var request = db.transaction([storeName], "readwrite")
            .objectStore(storeName)
            // .openCursor(); // 创建一个指针（游标）

        request.onsuccess = function (event) {
            var cursor = event.target.result;
            // 查看游标（指针）有没有返回一条数据
            if (cursor) {
                list.push(cursor.value);
                // cursor.continue(); // 移动到下一条数据
            } else {
                resolve(list)
            }
        }
    })
}

/**
 * 根据索引来查询数据（只会返回一条）
 * @param {*} db 
 * @param {*} storeName 
 * @param {*} indexName 索引名称
 * @param {*} indexValue 索引值
 */
function getDataByIndex(db, storeName, indexName, indexValue) {
    return new Promise((resolve, reject) => {
        var request = db.transaction([storeName], "readwrite")
            .objectStore(storeName)
            .index(indexName)
            .get(indexValue);

        request.onsuccess = function (event) {
            resolve(event.target.result);
        }
    })
}

/**
 * 根据索引和游标来查询数据
 * @param {*} db 
 * @param {*} storeName 
 * @param {*} indexName 索引名称
 * @param {*} indexValue 索引值
 */
function getDataByIndex(db, storeName, indexName, indexValue) {
    return new Promise((resolve, reject) => {
        // var list = []; // 存储所有满足条件的数据
        var request = db.transaction([storeName], "readwrite")
            .objectStore(storeName)
            .index(indexName)
            .openCursor(IDBKeyRange.lowerBound(indexValue));

        request.onsuccess = function (event) {
            var cursor = event.target.result;
            if (cursor) {
                list.push(cursor.value);
                cursor.continue();
            } else {
                resolve(list);
            }
        }
    })
}

/**
 * 通过索引和游标分页查询记录
 * @param {object} db 数据库实例
 * @param {string} storeName 仓库名称
 * @param {string} indexName 索引名称
 * @param {string} indexValue 索引值
 * @param {number} page 页码
 * @param {number} pageSize 查询条数
 */
function cursorGetDataByIndexAndPage(
    db,
    storeName,
    indexName,
    indexValue,
    page,
    pageSize
) {
    return new Promise((resolve, reject) => {
        // var list = []; // 用于存储当前页的分页数据
        // var counter = 0; // 创建一个计数器
        // var isPass = true; // 是否要跳过数据
        var request = db.transaction([storeName], "readwrite")
            .objectStore(storeName)
            // .openCursor(); // 创建一个指针（游标）对象（目前是指向第一条数据）
        request.onsuccess = function (event) {
            var cursor = event.target.result;
            // 接下来有一个很重要的判断，判断是否要跳过一些数据
            if (page > 1 && isPass) {
                isPass = false;
                // cursor.advance((page - 1) * pageSize); // 跳过数据
                return;
            }
            if (cursor) {
                list.push(cursor.value);
                counter++;
                if (counter < pageSize) {
                    cursor.continue();
                } else {
                    cursor = null;
                    resolve(list);
                }
            } else {
                resolve(list)
            }
        }
    })
// …（原文过长，此处省略）
}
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
- WebSQL.md
- 浏览器缓存.md
- 笔记.md
- WebSQL.md
- [settings.json](../../materials/frontend-interview-browser-master_frontend-interview-browser-master_08.%20%E6%B5%8F%E8%A7%88%E5%99%A8%E7%9A%84%E7%BC%93%E5%AD%98_%E6%B5%8F%E8%A7%88%E5%99%A8%E7%BC%93%E5%AD%98Demo_.vscode_settings~d73a1d61.json)
- [settings.json](../../materials/frontend-interview-browser-master_frontend-interview-browser-master_08.%20%E6%B5%8F%E8%A7%88%E5%99%A8%E7%9A%84%E7%BC%93%E5%AD%98_%E6%B5%8F%E8%A7%88%E5%99%A8%E7%BC%93%E5%AD%98Demo_.vscode_settings~d73a1d61.json)
- 2022.07.14__浏览器和网络知识笔面试学习指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[浏览器离线存储概述](/2026/12/05/duiyi/1727-interview-m05-004/) ｜ 下一篇：[IndexedDB](/2026/12/05/duiyi/1729-interview-m05-006/) ➡️ ｜ 返回模块 ｜ 所属合集
