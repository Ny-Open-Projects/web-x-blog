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

## 一、sessionStorage vs localStorage

区别**只有一点**：保存时效。

| | sessionStorage | localStorage |
|---|---|---|
| 时效 | **会话级**——浏览器一关就没 | **持久**——长期保存 |

## 二、storage vs cookie

| 维度 | cookie | localStorage / sessionStorage |
|---|---|---|
| 兼容性 | **最好**（ ancient 浏览器都支持） | HTML5 新增，2014 年前的浏览器不支持 |
| 浏览器默认行为 | **有**（自动保存、自动附带） | **无**（全靠手写代码） |
| 容量 | 受限（一般 4KB 左右，各浏览器不同） | 理论上无限制 |
| 关联维度 | **域 + 路径**（任一不同即不同 cookie） | 仅**域**，最小划分单位是一个站点 |

## 三、默认行为与登录态

浏览器对 cookie 有两大默认行为：

1. 响应头含 **Set-Cookie** 字段 → 自动保存，无需手动操作；
2. 发请求时**自动匹配并附带**对应 cookie 到请求头。

这让 cookie 长期担任**维持登录状态**的责任。storage 没有默认行为——非 Ajax 场景（如直接请求页面地址）时，JS 执行时那个请求早已结束，**拿不到响应头**，想手动保存都没地方写代码。此时只有 cookie 好用。

## 四、安全性

cookie 的默认行为也正是它的**安全软肋**，典型攻击：**CSRF**（利用浏览器对 cookie 的自动附带行为发起攻击，后续单独开篇）。防御字段的演进都是补丁：

- `secure` —— 仅 HTTPS 传输；
- `httpOnly` —— JS 不可读；
- `sameSite` —— 限制跨站附带（近年新增）。

正因如此，HTML5 新增两种本地存储：把 Ajax 场景的凭证交给前端手动存取（localStorage 持久 / sessionStorage 会话），**保存与读取的责任交还给开发者**，从根本上绕开自动附带的攻击面。

## 五、实战：token 怎么交付看接口文档

- 接口文档写 **Set-Cookie: token=...** → 服务器用 cookie 交付，**前端啥都不用做**（默认行为自动保存）；
- 响应头给 **authorization** 字段 → 前端 JS 读出，**更常见的做法是存入 localStorage**。

## 本篇要点

- sessionStorage 与 localStorage 唯一区别：会话级 vs 持久
- cookie 三大特征：兼容性最好、有默认行为（Set-Cookie 自动存/请求自动带）、容量小（约 4KB）
- cookie 关联「域+路径」，storage 只关联「域」（站点级）
- 默认行为带来登录态便利，也带来 **CSRF** 风险 → secure/httpOnly/sameSite 打补丁
- token 交付方式以接口文档为准：Set-Cookie 零操作；authorization 头手动存 localStorage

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

---

⬅️ 上一篇：[cookie](/2026/12/05/duiyi/1744-interview-m06-003/) ｜ 下一篇：[加密](/2026/12/05/duiyi/1746-interview-m06-005/) ➡️ ｜ 返回模块 ｜ 所属合集
