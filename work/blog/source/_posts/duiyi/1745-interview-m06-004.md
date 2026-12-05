---
disableNunjucks: true
title: "cookie和storage"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "06 网络"]
---

# cookie和storage
> **合集**：笔面试专题 ｜ **模块**：06 网络 ｜ **阅读**：约 8 分钟 ｜ **篇目**：1745 / 2037

**导语**：高频面试题——**cookie / sessionStorage / localStorage 三者区别**。共同点：都保存在浏览器（客户端）。分两层对比：两个 storage 之间只差一点，核心差异在 storage 与 cookie 之间。

## 本篇路线

- sessionStorage vs localStorage：只差时效
- storage vs cookie 四维对比
- 浏览器默认行为与登录态
- 安全性与 CSRF 防御演进
- 实战：token 用哪种交付

## 正文

### 一、sessionStorage vs localStorage

区别**只有一点**：保存时效。

| | sessionStorage | localStorage |
|---|---|---|
| 时效 | **会话级**——浏览器一关就没 | **持久**——长期保存 |

### 二、storage vs cookie

| 维度 | cookie | localStorage / sessionStorage |
|---|---|---|
| 兼容性 | **最好**（ ancient 浏览器都支持） | HTML5 新增，2014 年前的浏览器不支持 |
| 浏览器默认行为 | **有**（自动保存、自动附带） | **无**（全靠手写代码） |
| 容量 | 受限（一般 4KB 左右，各浏览器不同） | 理论上无限制 |
| 关联维度 | **域 + 路径**（任一不同即不同 cookie） | 仅**域**，最小划分单位是一个站点 |

### 三、默认行为与登录态

浏览器对 cookie 有两大默认行为：

1. 响应头含 **Set-Cookie** 字段 → 自动保存，无需手动操作；
2. 发请求时**自动匹配并附带**对应 cookie 到请求头。

这让 cookie 长期担任**维持登录状态**的责任。storage 没有默认行为——非 Ajax 场景（如直接请求页面地址）时，JS 执行时那个请求早已结束，**拿不到响应头**，想手动保存都没地方写代码。此时只有 cookie 好用。

### 四、安全性

cookie 的默认行为也正是它的**安全软肋**，典型攻击：**CSRF**（利用浏览器对 cookie 的自动附带行为发起攻击，后续单独开篇）。防御字段的演进都是补丁：

- `secure` —— 仅 HTTPS 传输；
- `httpOnly` —— JS 不可读；
- `sameSite` —— 限制跨站附带（近年新增）。

正因如此，HTML5 新增两种本地存储：把 Ajax 场景的凭证交给前端手动存取（localStorage 持久 / sessionStorage 会话），**保存与读取的责任交还给开发者**，从根本上绕开自动附带的攻击面。

### 五、实战：token 怎么交付看接口文档

- 接口文档写 **Set-Cookie: token=...** → 服务器用 cookie 交付，**前端啥都不用做**（默认行为自动保存）；
- 响应头给 **authorization** 字段 → 前端 JS 读出，**更常见的做法是存入 localStorage**。

## 本篇要点

- sessionStorage 与 localStorage 唯一区别：会话级 vs 持久
- cookie 三大特征：兼容性最好、有默认行为（Set-Cookie 自动存/请求自动带）、容量小（约 4KB）
- cookie 关联「域+路径」，storage 只关联「域」（站点级）
- 默认行为带来登录态便利，也带来 **CSRF** 风险 → secure/httpOnly/sameSite 打补丁
- token 交付方式以接口文档为准：Set-Cookie 零操作；authorization 头手动存 localStorage

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

清楚了 cookie 的原理之后，下面分析一道面试题。 这个面试题，也是出现的几率还是比较大的。 他会问你 cookie session storage 和 local local storage 这几个的区别，因为这几个都，它们有个共同点，都是保存在浏览器，也就保存在客户端那边的？ 但它们之间肯定是有区别的。
首先是这个 session storage 和 local storage ，这两个的区别，其实就只有一点
就是保存的时效性，你 session storage 里边保存的数据呢是在会话数据，也就是说浏览器一关闭它就没了。 local storage 呢是可以长久的保存的，就这么这两个，它们之间只有这么个区别。 那么剩下的事情就是这两个 storage 和 cookie 之间的区别，它们都可以在浏览器端保存数据。 那么它们之间有什么区别呢一个来说。
## 首先是兼容性，cookie 的兼容性肯定是最好的，它甚至可以兼容两千年以前的
不是，是二零年以前的，二零年以前的浏览器的都可以兼容，因为他们都是能够，能够使用cookie的，就浏览器都支持，兼容性最好。 而local storage和session storage，因为它是H五的，所以，如果说是二零一四年、一三年、一四年这个时间点出之前的浏览器呢就不支持了。 不过现在的浏览器呢都是支持的，local storage、session storage他们都支持，但是。 早一期的浏览器不支持了，所以说兼容性的方面 cookie 最好。
另外，就是浏览器的默认行为方面，针对 cookie 浏览器是有很多的默认行为的。 比方说，像如果说响应头里边包含了 set cookie 字段？ 就表示告诉浏览器，你给我添加一个 cookie 。 那浏览器它就会自动的保存 cookie 的值，就你不用去手动操作，自动完成。
然后再比如浏览器在发送请求的时候？
它会去匹配。 ，哪些 cookie 要带带过去？ 他会把匹配到了 cookie ，都附带到请求头里边儿，给他带到服务器？ 前文就是 cookie 本篇是讲的很清楚的。
那么这些默认行为，使得 cookie 呢就长久以来就担任着维持登录状态的责任。 这些事儿 local storage、session storage 能不能做？ 能做，但是，浏览器不会针对它们有默认行为。 你要保存到 session storage、local storage，是不是自己要手动的去写代码？
而要自己手动写代码的话，那肯定是，比方说服务器响应一个东西过来，在响应头里边包含了一些，相当于是证件。 那么要手动的去在浏览器的响应头里边把那个证件信息读出来，然后自己手动的保存到 local storage 里边。 这往往发生在什么时候？
往往发生在 Ajax 请求的时候。 当使用 Ajax 请求的时候，是不是可以有个回调函数？ 当它请求响应完成的时候，可以做一些处理，可以把响应头拿出来，然后保存到 local storage 里边。 那这是可以写代码的地方，但是，如果说一些不是阿加克斯的场景，比方说直接去请求一个，直接去请求一个首页，这个时候有阿加克斯吗？
没有。 你这个时候怎么去写代码？ 怎么去获取这个地址的响应头？ 你获取不到？
所以，这个时候，就，如果说访问这个地址，访问一些页面地址，像像服务器直接访问页面地址，那么这个页面访问页面地址的时候，需要写一些东西到浏览器。 这个时候，local storage呢就不是那么好用了，因为浏览器它没它对local storage和session storage它都没有默认行为，没有自动的完成。 你这个时候你写代码也没法写，因为你写代码的时候，JS执行的时候，这个页面早就请求结束了，你拿不到之前那个请求的头，所以说你也不好写。 这个时候，cookie就比较好用了。
但是，也有坏处，坏处是什么？ 正是因为浏览器，就是如果说只有好处的话，这两个东西就没有必要出来了？ 它也有一些不好的地方，不好的地方在于什么？ 就是安全性问题。
Cookie有比较严重的安全性问题，它漏洞呢补来补去，修修补了好多年了，但是，还是有个漏洞，还是容易造成攻击。 那么其中一种非常典型的攻击方式就是CSRF攻击，这个攻击方式，会单独的去开一节课来讲，现在只需要知道就行了。 那么，它会利用这个cookie的浏览器针对cookie的默认行为来产对的网站产生攻击。 虽然说后来cookie增加了很多字段，比方说像secure，像http only？
都是后来增加的。 像最近这两年又增加了一个same site，等等方式吧，都是为了去防御这些攻击。 正是因为它有这些安全漏洞，所以说H五呢新增了两种本地保存，特别是针对阿加克斯，希望阿加克斯的一些数一些。 那证件数据？
你就可以保存到 local storage 和 session storage 里边。 那么前者用于保存会话级别的，后者用于保存更持久的。 浏览器针对这两个没有任何的默认行为，它不会自动给你保存的，也全要手动写代码。 ，这样一来，把保存数据呢和读取数据的工作交给了前端开发者，可以很大程度上避免啊这种攻击。
然后其他的就是一些细枝末节的了，比方说 cookie 的大小是有限制的，浏览器限制 cookie 大小？ ，一般来说，这个每个浏览器不一定的。 一般来说，同一个域下的cookie，总量会限制到四兆，超过这个值，浏览器它就不认了。 而C K C型storage型和local storage型，是理论上是没有限制的，理论上是没有限制。
另外，就是cookie它会与两者关联？ 一个是域，一个是路径，是不是讲过的？ 会与这两者关联，这两者有任何一个不一样，那么这个cookie呢都不一样，哪怕它键值对是完全一样的，那么它们都是不一样的cookie。 A session storage, local storage，只有与读与域相关联，它没有跟那个路径关联。
所以说，session storage和local storage，指它的最最小划分单位就是一个站点。 这个站点下面所有的页面都是使用的是同一个session storage和local storage。 ，这是关于他们的一个区别。 ，其实对于平时开发来说，这个cookie，什么时候用cookie，什么时候用session storage，什么时候用local storage？
这个，你就看那个。 看那个什么接口文档，你看之前那个味儿，以后到公司也是这样子。 它有个接口文档，接口文档里边，特别是登录那一块儿。 比方说这里的项目登录这一块儿，他会告诉你，就是他给你发了个证件，比方一个token。
那么他会以什么方方式给你？ 他如果说他是以cookie的方式给你，那么他就不会这样，他就不会这样子写了，他会给你写成啊使用cookie的方式给你响应。 总之他会告诉你，或者在响应头里边给你写写成这个这种格式。 ，就是 set cookie ，然后呢就是 token 等于啥，他会用这种格式告诉你他到底是用什么方式给你响应。
如果说他一个普通的响应头，比方说像这个 authorization，用这种响应头给你响应的话，那么你可以在客户端用 js 把这个东西读出来？ 添加到添加到啥？ 添加到 cookie 里边儿。 更常见的做法呢是把这个读出来，添加到 local storage。
如果说他告诉你他直接是用 cookie 给你响应的，那你啥都不用做。 因为 cookie 浏览器有默认行为，它自动帮你添加了，但是，它同样会带来一些安全性的问题啊这就是这个关于这个 cookie 和这个几个 storage 的一些区别。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-network-master/frontend-interview-network-master/20. 断点续传/示例服务器/uploader.js`**

```javascript
const express = require('express');
const router = express.Router();
const file = require('./file');
const config = {
  fieldName: 'file',
  port: require('./config').port,
};
const multer = require('multer');
const storage = multer.memoryStorage();

const upload = multer({
  storage,
}).single(config.fieldName);

router.post('/', upload, async (req, res) => {
  if (!req.body.chunkId) {
    res.send({
      code: 403,
      msg: '请携带分片编号',
      data: null,
    });
    return;
  }
  if (!req.body.fileId) {
    res.send({
      code: 403,
      msg: '请携带文件编号',
      data: null,
    });
    return;
  }
  try {
    const needs = await file.handleChunk(
      req.body.chunkId,
      req.body.fileId,
      req.file.buffer
    );
    res.send({
      code: 0,
      msg: '',
      data: needs,
    });
  } catch (err) {
    res.send({
      code: 403,
      msg: err.message,
      data: null,
    });
  }
});

router.post('/handshake', async (req, res) => {
  if (!req.body.fileId) {
    res.send({
      code: 403,
      msg: '请携带文件编号',
      data: null,
    });
    return;
  }
  if (!req.body.ext) {
    res.send({
      code: 403,
      msg: '请携带文件后缀，例如 .mp4',
      data: null,
    });
    return;
  }
  if (!req.body.chunkIds) {
    res.send({
      code: 403,
      msg: '请按顺序设置文件的分片编号数组',
      data: null,
    });
    return;
  }
  const result = await file.getFileInfo(req.body.fileId, req.body.ext);
  if (result === true) {
    // 不用上传了
    res.send({
      code: 0,
      msg: '',
      data: `${req.protocol}://${req.hostname}:${config.port}/upload/${req.body.fileId}${req.body.ext}`,
    });
    return;
  }
  if (result) {
    // 已经有文件了
    res.send({
      code: 0,
      msg: '',
      data: result.needs,
    });
    return;
  }

  const info = await file.createFileInfo(
    req.body.fileId,
    req.body.ext,
    req.body.chunkIds
  );
  res.send({
    code: 0,
    msg: '',
    data: info.needs,
  });
});

module.exports = router;
```

**`frontend-interview-network-master/frontend-interview-network-master/11. 文件上传/后端服务器/upload-handler.js`**

```javascript
const express = require('express');
const router = express.Router();
const path = require('path');
const config = {
  fieldName: 'file',
  sizeLimit: 1 * 1024 * 1024,
  extends: ['.jpg', '.jpeg', '.gif', '.png', '.bmp', '.webp'],
  saveDir: path.resolve(__dirname, './public/upload'),
  createFilename(ext) {
    if (!ext.startsWith('.')) {
      ext = '.' + ext;
    }
    const rad = Math.random().toString(36).substr(2);
    const time = new Date().getTime().toString(36);
    return rad + time + ext;
  },
};

const multer = require('multer');
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, config.saveDir);
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname);
    cb(null, config.createFilename(ext));
  },
});
class ExtendNameError extends Error {}
const upload = multer({
  storage,
  fileFilter(req, file, cb) {
    const ext = path.extname(file.originalname);
    if (config.extends.includes(ext)) {
      cb(null, true);
    } else {
      cb(new ExtendNameError('无效的文件类型'));
    }
  },
  limits: {
    fileSize: config.sizeLimit,
  },
}).single(config.fieldName);

router.post('/', (req, res) => {
  upload(req, res, function (err) {
    if (err) {
      let msg;
      switch (err.message) {
        case 'File too large':
          msg = '文件大小超过了限制';
          break;
        case 'Unexpected field':
          msg = `无法找到${fieldName}字段`;
          break;
      }
      if (err instanceof ExtendNameError) {
        msg = err.message;
      }
      res.send({
        code: 403,
        msg,
        data: null,
      });
    } else {
      res.send({
        code: 0,
        msg: '',
        data: `${req.protocol}://${req.hostname}:${
          require('./config').port
        }/upload/${req.file.filename}`,
      });
    }
  });
});

module.exports = router;
```

## 相关资料

- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 资料.md
- 2022.07.14__浏览器和网络知识笔面试学习指导.mp4（音视频，未随站发布）

---

⬅️ 上一篇：[cookie](/2026/12/05/duiyi/1744-interview-m06-003/) ｜ 下一篇：[加密](/2026/12/05/duiyi/1746-interview-m06-005/) ➡️ ｜ 返回模块 ｜ 所属合集
