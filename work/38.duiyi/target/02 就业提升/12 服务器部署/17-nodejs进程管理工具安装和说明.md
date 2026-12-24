# nodejs进程管理工具安装和说明
> **合集**：前端工程化 ｜ **模块**：12 服务器部署 ｜ **阅读**：约 5 分钟 ｜ **篇目**：1295 / 2037

**导语**：生产环境不能用 `node app.js` 裸跑服务——一报错就退出、一退出就宕机。**PM2 进程管理工具**：崩溃自动重启，保证代码一直在线。

## 本篇路线

- 裸跑的问题：一次报错就宕机
- PM2 的作用：崩溃自动重启
- 核心命令：start / stop / delete
- 进程列表解读

## 正文

### 一、裸跑的问题

开发时用 `node app.js` 运行文件没问题；但生产环境的代码是需要**长时间运行**的服务（监听用户请求）。裸跑下只要代码报错（比如用户非法输入导致崩溃），程序直接退出——**宕机**，后续用户什么都访问不到。

### 二、PM2 的作用

PM2 是 Node.js 的**进程管理工具**：

```bash
npm install pm2 -g      # 全局安装
pm2 start app.js        # 用 PM2 启动（不再用 node）
```

程序崩溃时 PM2 会**尝试自动重启**——代码始终在线，不会宕机。

### 三、进程列表解读

启动后显示的状态表：

| 字段 | 含义 |
|---|---|
| id | 进程编号（可用于操作） |
| name | 以文件名命名的进程名 |
| status | `online` = 在线 |
| ↻ | 重启次数（崩溃后被 PM2 拉起的次数） |

### 四、stop / delete

```bash
pm2 stop app        # 停止（也可用 id：pm2 stop 1）
pm2 start 1         # 再启动（id 或名字均可）
pm2 delete 1        # 从列表中删除
```

`start/stop/delete` 都接受 **id 或名字**，两种写法等价。

## 本篇要点

- 生产环境用 PM2 守护 Node 进程：崩溃自动重启，永不宕机
- `pm2 start <文件>` 启动；stop/delete 按 id 或 name 操作
- status=online 是健康判据；重启次数反映稳定性
- 这是部署链的最后一环：代码 → PM2 守护 → 持续在线

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

好的，那刚才，已经安装好了 Node.js，那现在就意味着可以直接用 Node.js 去运行某些文件了。 那这边，我先创建一个 JS 文件出来，touch 一个什么？ 比如说叫 app 点 js 出来，app 点 js，OK。
## 然后，给它里面写句代码，vm app 点 js，这是编辑的意思，v vm 是个编辑器，vim
## 然后，我给它里面写句代码，console 点 log，console 写错了
console.log，然后，来个一，或者说常见的 hello world，来一个 hello world 吧，hello world，OK。
## 然后，接下来把这个文件保存退出那么要执行这个文件其实特别简单
之前都知道，node，然后呢跟上一个文件名 app.js，然后就发现 hello world 就打印出来了。 但是在实际生产环境当中，不会这么做的。 这是在开发过程当中去运行一个文件的做法。 但是这种做法有什么问题？
就是如果你的代码是一个一直运行的代码，就是需要长时间运行的，可能是一个死循环之类的，要监听用户输入的等等的一些东东西。 那么一旦代码报错，那么这个程序就直接退出了。 后续的用户在访问的时候，就啥都访问不到了，因为宕机了，相当于是。 那需要用到一个什么？
用到一个进程管理工具，叫 PM 二。 那么这个 PM 二有什么作用？ 就是一旦你的 Node.js 程序报错。 它会尝试给你把这个程序重启，尝试重启。
那么它可以保证代码一直在线，一直在线，不会说是出现宕机的情况。 那怎么去用它？
## 首先先得安装，那么是 NPM install，然后呢加上一个 PM二杠七，全局安装一个 PM二，这个进程管理工具啊
但这个是通过 NPM 来安装的，特别简单。 稍等一下，好，我这边已经装好了。 那么装好之后，要启动这个a p p点c s，就不是用node来启动了，而是用什么？ 用p m二，然后呢start，start，start，然后呢a p p点c s，OK回车。
那么这时候，它就帮你启动了。 ，启动之后，这边会显示，当然这边呢还有另外一个它自己应该自己存在的，没关系，这对没影响，就看自己的。
## 首先，ID 是一，然后，name 就是 APP，它是以你的文件名字作为这个 name 了
## 然后，光看 status 就可以了
status 呢就是 online，就是它这个东西是在线的。
## 然后，这个包管理工具呢就会在你代码出错，比如说有的用户去使用它的时候，有一些非法输入导致它崩溃了
崩溃之后，它会帮你去重启，而且重启的次数，这边也会发现，就是它有个刷新的次数，比如说这边重启了二三次，当然这不是代码，是别人代码。 那如果说我要把它停掉，怎么停？ 也很简单。 p m二，然后，stop，a p p点j s来看一下，那a p p这个j s就被停停止了。
当然，你用这个a p p点j s也行，你也可以用这个名字，就是a p p或者用这个i d都可以，没问题。 就是p m二stop，你用加上一个一是可以的。 比如说重新start一下，给观察一下，就是start和stop的时候，你都可以使用这个i d或者名字都没问题。 比如start一。
你会发现是不是 IDV 一的元素被启动了？ ，所以这是所说的这个 start 和 stop 的一个用法。 那如果说是我想把它从这列列表里面干掉，怎么干掉？ 其实也很简单，PM2，然后呢 delete，然后，比如说就更改 ID 一，你会发现第一个已经不见了。
把这个第零个也给它删掉，你发现现在它里面啥也没有了。 所以就是用这个 PM2 启动项目特别简单，PM2 start 加上你的文件名字就 OK 了。 所以这边做个笔记。 就是使用 p m二启动 node js 项目，怎么启动？
就是 p m二 start，然后呢 node js，当然不是 node js，是文件名字，文件名儿。
## 然后如果你要停止，就是停止就是 p m二，然后呢 stop 加上文件名，或者说是你的 i d
都行，文件名，文件名儿或者 ID， OK。
## 然后你要删除它也一样，删除
这个删除的意思是从那个 PM 的 PM 二的管理列表里面删除，就是从 PM 二的管理列表从删除，就是 PM 二，然后呢 delete，然后呢文件名或者 ID。 要注意，它是只是从它管理列表里面删除，文件还在的，它不会影响你项目的，这个要注意。 所以，这是安装完 Note CSS 之后，后续可能会用到的一个命令，注意一下那把这个视频先停一下。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-node-master/frontend-node-master/5-7. 进程和线程/index copy.js`**

```javascript
// nodejs 中开启子进程
const childProcess = require("child_process"); // 导入内置模块

childProcess.exec(`ls`, (err, out, stdErr) => {
  console.log(out);
  // 回调函数中可以获取子进程的标准输出，这种数据交互是通过IPC完成的，nodejs已经帮你完成了处理
  // err：开启进程过程中发生的错误
  // out: 子进程输出的正常内容
  // stdErr: 子进程输出的错误内容
  // 子进程发生任何的错误，绝不会影响到父进程，它们的内存空间是完全隔离的
});

// 过去，nodejs没有提供给用户创建线程的接口，只能使用进程的方式
// 过去，nodejs还提供了cluster模块，通过另一种模式来创建进程
// 现在，nodejs已经提供了线程模块，对进程的操作已经很少使用了
```

**`frontend-node-master/frontend-node-master/1-5. 基本内置模块/about url.js`**

```javascript
const URL = require("url");

// const url = URL.parse("https://nodejs.org:80/a/b/c?t=3&u=5#abc");
// console.log(url);
// console.log(url.searchParams.has("a"));
// console.log(url.searchParams.has("t"));
// console.log(url.searchParams.get("t"));

const obj = {
  href: "https://nodejs.org:80/a/b/c?t=3&u=5#abc",
  origin: "https://nodejs.org:80",
  protocol: "https:",
  username: "",
  password: "",
  host: "nodejs.org:80",
  hostname: "nodejs.org",
  port: "80",
  pathname: "/a/b/c",
  search: "?t=3&u=5",
  hash: "#abc"
};

const url = URL.format(obj);
console.log(url);
```

**`frontend-node-master/frontend-node-master/1-3. Node的模块化细节/index.js`**

```javascript
// function require(modulePath) {
//   //1. 将modulePath转换为绝对路径：D:\repository\NodeJS\源码\myModule.js
//   //2. 判断是否该模块已有缓存
//   // if(require.cache["D:\\repository\\NodeJS\\源码\\myModule.js"]){
//   //   return require.cache["D:\\repository\\NodeJS\\源码\\myModule.js"].result;
//   // }

//   //3. 读取文件内容
//   //4. 包裹到一个函数中

//   function __temp(module, exports, require,  __dirname, __filename) {
//     console.log("当前模块路径：", __dirname);
//     console.log("当前模块文件：", __filename);
//     exports.c = 3;
//     module.exports = {
//       a: 1,
//       b: 2
//     };
//     this.m = 5;
//   }

//   //6. 创建module对象
//   module.exports = {};
//   const exports = module.exports;

//   __temp.call(module.exports, module, exports, require, module.path, module.filename)
    // return module.exports;
// }

// require.cache = {};

const result = require("./myModule");
console.log(result);
```

**`frontend-node-master/frontend-node-master/1-3. Node的模块化细节/index copy.js`**

```javascript
// require("D:\\repository\\NodeJS\\源码\\a.js");
// const result = require("./ab");
// console.log(result);

// require("abc");

// require("./src");

// require("abc/index")

// require("./src");

require("./src")
```

## 技术图示

![2019-12-02-10-57-23.png](../../assets/img/32bb3f900c75.jpg.jpg)

*2019-12-02-10-57-23.png*

![2019-12-02-10-59-43.png](../../assets/img/a37892533c8e.jpg.jpg)

*2019-12-02-10-59-43.png*

## 相关资料

- [JWT原理详解.md](../../materials/frontend-node-master_frontend-node-master_4-14.%20%E7%99%BB%E5%BD%95%E5%92%8C%E8%AE%A4%E8%AF%81-%E6%9C%8D%E5%8A%A1%E5%99%A8%E5%BC%80%E5%8F%91_JWT%E5%8E%9F%E7%90%86%E8%AF%A6%E8%A7%A3~6c5e3e0a.md)
- [readme.md](../../materials/frontend-node-master_frontend-node-master_4-14.%20%E7%99%BB%E5%BD%95%E5%92%8C%E8%AE%A4%E8%AF%81-%E6%9C%8D%E5%8A%A1%E5%99%A8%E5%BC%80%E5%8F%91_client_readme~296efa13.md)
- [readme.md](../../materials/frontend-node-master_frontend-node-master_4-14.%20%E7%99%BB%E5%BD%95%E5%92%8C%E8%AE%A4%E8%AF%81-%E6%9C%8D%E5%8A%A1%E5%99%A8%E5%BC%80%E5%8F%91_readme~70ad299e.md)
- [笔记.md](../../materials/%E8%B5%84%E6%96%99-%E4%BF%9D%E5%AD%98%E8%87%AA%E8%B5%84%E6%96%99%E8%B5%84%E6%96%99.pdf_frontend-module-particular-master_frontend-module-particular-master_2.%20CommonJS_2-1.%20%E5%AE%89%E8%A3%85nodejs_%E7%AC%94%E8%AE%B0~17047962.md)
- [launch.json](../../materials/frontend-node-master_frontend-node-master_4-14.%20%E7%99%BB%E5%BD%95%E5%92%8C%E8%AE%A4%E8%AF%81-%E6%9C%8D%E5%8A%A1%E5%99%A8%E5%BC%80%E5%8F%91_.vscode_launch~f5a4c3d7.json)
- [nodemon.json](../../materials/frontend-node-master_frontend-node-master_4-14.%20%E7%99%BB%E5%BD%95%E5%92%8C%E8%AE%A4%E8%AF%81-%E6%9C%8D%E5%8A%A1%E5%99%A8%E5%BC%80%E5%8F%91_nodemon~e9105512.json)
- [package-lock.json](../../materials/frontend-node-master_frontend-node-master_4-14.%20%E7%99%BB%E5%BD%95%E5%92%8C%E8%AE%A4%E8%AF%81-%E6%9C%8D%E5%8A%A1%E5%99%A8%E5%BC%80%E5%8F%91_package-lock~4eac140b.json)
- [package.json](../../materials/frontend-node-master_frontend-node-master_4-14.%20%E7%99%BB%E5%BD%95%E5%92%8C%E8%AE%A4%E8%AF%81-%E6%9C%8D%E5%8A%A1%E5%99%A8%E5%BC%80%E5%8F%91_package~2a87debb.json)

---

⬅️ 上一篇：[安装node.js](16-%E5%AE%89%E8%A3%85node.js.md) ｜ 下一篇：[安装mysql并且修改默认密码](18-%E5%AE%89%E8%A3%85mysql%E5%B9%B6%E4%B8%94%E4%BF%AE%E6%94%B9%E9%BB%98%E8%AE%A4%E5%AF%86%E7%A0%81.md) ➡️ ｜ [返回模块](README.md) ｜ [所属合集](../../domains/engineering.md)
