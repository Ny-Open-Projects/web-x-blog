---
disableNunjucks: true
title: "session"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "06 网络"]
---

# session
> **合集**：笔面试专题 ｜ **模块**：06 网络 ｜ **阅读**：约 16 分钟 ｜ **篇目**：1755 / 2037

**导语**：网络面试题——**session**：验证码场景讲透"为什么不能把关键信息发客户端"、sessionId=保险柜钥匙、与 cookie 的四大区别、过期清除两法。

## 本篇路线

- 反面教材：验证码发进 cookie
- 正确做法：session 保险柜
- session 是什么
- cookie vs session 四区别
- 过期清除两法

## 一、反面教材：验证码发进 cookie

流程：填手机号 → 请求发送验证码 → 服务器随机生成 1036 → 短信发给手机 + **cookie 发给浏览器**。提交时 cookie 自动带上 → 比对。

看着能跑，**实则把答案告诉了客户端**——JS 能读 cookie！恶意用户填**别人的手机号**请求验证码，再从自己 cookie 里直接读出 1036 填进去——**完美绕过验证**（等于"猜硬币却把两个都给你"）。

> 教训：**需要保护的敏感信息绝不能发到客户端**——cookie/header/localStorage 都一样，给了就能拿到。

## 二、正确做法：session 保险柜

服务器生成 1036 后：**不发验证码，发一把"钥匙" sessionId**（随机唯一串，与验证码内容毫无关系）。同时在服务器端开一个**该用户专属的"保险柜"**（键值对集合），存入 `{ smsCode: "1036" }`。

提交时：cookie 带着 sessionId 过来 → 服务器**用钥匙开保险柜**取出 1036 与用户填写值比对——**客户端手里只有钥匙，永远看不到柜子里的东西**。图片验证码同理（只给图不给数据）。

## 三、session 是什么

> **session = 服务器端为每个用户保存的键值对集合。**

- 存哪都行：数据库（Redis）/ 内存；
- 与客户端唯一的关联就是 **sessionId**（一般放 cookie 里发）；
- **为什么必须有 sessionId**：一万个用户一万个柜子，请求来了不知道开谁的柜——sessionId 就是"这是谁的柜子"的凭证；只需发一次，后续请求自动带上。

## 四、cookie vs session 四区别

| 维度 | cookie | session |
|---|---|---|
| 存储位置 | 浏览器端 | **服务器端** |
| 安全/压力 | 易被获取；分担服务器存储压力 | 安全；增加服务器压力 |
| 空间 | **约 4KB** | 理论无限（给钱扩容） |
| 类型 | 只能字符串 | 可存任何类型（内存随意；入库存则受数据库类型约束） |

## 五、过期清除两法

用户走了（十多分钟没动静），session 没必要留（**session 只存临时数据，长久数据用数据库**）。但**服务器不知道客户端已下线**（HTTP 无连接状态）——两种清除策略：

1. **设过期时间**：统一 20 分钟——20 分钟内没有任何请求带这个 sessionId 过来（有请求必带 cookie），判定用户已走，删；
2. **客户端主动通知**：约定 unload 事件——用户正常关闭页面时 JS 发一个特殊请求"我下线了"，服务器收到即删对应 session。

前端视角：session 基本无感——发手机号、提交验证码就行，sessionId 自动携带。

## 本篇要点

- **敏感信息（验证码）绝不能发客户端**——cookie 方案可被绕过
- session = **服务器端键值对 + sessionId 关联**（钥匙 vs 保险柜）
- 四区别：**位置/安全/空间(4KB vs 无限)/类型**
- session 只存**临时数据**；清除靠**过期时间或 unload 通知**
- 前端对 session 无感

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

⬅️ 上一篇：[文件下载](/2026/12/05/duiyi/1754-interview-m06-013/) ｜ 下一篇：[HTTP缓存协议](/2026/12/05/duiyi/1756-interview-m06-015/) ➡️ ｜ 返回模块 ｜ 所属合集
