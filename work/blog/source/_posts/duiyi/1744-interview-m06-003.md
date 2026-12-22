---
disableNunjucks: true
title: "cookie"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "06 网络"]
---

# cookie
> **合集**：笔面试专题 ｜ **模块**：06 网络 ｜ **阅读**：约 42 分钟 ｜ **篇目**：1744 / 2037


# Cookie 详解（面试全面版）

Cookie 与登录关系最大，但不止于登录。从一个问题出发：服务器提供"添加管理员"接口，只有登录过的管理员才有权限——**服务器怎么知道请求的人有权限？**

## 为什么需要 Cookie：HTTP 无状态

HTTP 协议是**无状态**的——请求和响应完成后连接就断开，服务器不记得上一次请求的人是谁（银行取钱："我刚才来过"——"我不记得，请重新提供账号密码"）。每次请求都附带账号密码？太麻烦。

**方案：认证不认人**。登录成功后，服务器不只告诉你"成功"，还要发给你一个**证件**（会员卡）。浏览器把证件存进"卡包"，之后每次请求把**对应的证件**带给服务器——服务器不知道你是谁，但知道这证是我发的，所以你有权限。

**这个"卡包"的要求**：能存多张不同网站的证件、能**自动出示**（访问谁就带谁的证）、能正确区分（不能把肯德基的证发给麦当劳）、能管理有效期。localStorage 做不到自动附带（H5 才有，且要手写代码）；**cookie 全部满足**——它就是一个卡包，里面每张卡片叫一个 cookie。

## 每个 cookie 的信息

- **键值对（核心）**：key=value；
- **domain（域）**：这个 cookie 属于哪个网站（肯德基的会员卡只能肯德基用）；
- **path（路径）**：同一公司不同部门发不同的证——同域下不同路径权限不同；
- **secure**：是否仅限 HTTPS 传输；
- **expires（过期时间）**：证件有效期。

## 附带规则（面试高频）

浏览器请求时，从卡包里翻出**同时满足以下条件**的 cookie 附带到请求头：

1. **未过期**；
2. **域匹配**：cookie 的域是 `.baidu.com`（前面带点=通配主域）→ www.baidu.com、tieba.baidu.com 等主域和子域都能匹配；cookie 的域是 `www.baidu.com`（具体子域）→ 只有该子域能匹配（前边可加，不能改主域部分）；**cookie 不在乎端口**；
3. **路径匹配**：path 是基路径 `/` → 任何路径都匹配；
4. **secure 匹配**：设置了 secure 的 cookie 只有 HTTPS 请求才附带。

**怎么附带？** 请求头加一个 **Cookie 字段**，多个键值对用**分号**分隔：`Cookie: a=1; b=2; c=3`（不是 & 符号！）。服务器拿到后怎么处理是后端的事。

**安全提醒**：cookie 里包含重要身份信息，**千万不要泄露**——别人拿到你的 cookie 存进他的浏览器，就能用你的身份做任何事。

## Cookie 的两种来源

**1. 服务器响应**：响应头加 **Set-Cookie** 字段（多个 cookie 就多个 Set-Cookie）：

```
Set-Cookie: token=加密串; path=/; max-age=3600; httpOnly
```

- **path 不写**：默认当前请求的路径；**domain 不写**：默认当前请求的域（最多设到主域，不可能给你设成别的公司的域）；
- **expires**（绝对，GMT 格式字符串）与 **max-age**（相对秒数）二选一；**都不写 = 会话结束（浏览器关闭）时过期**；
- **secure**：带上即只随 HTTPS 发送；
- **httpOnly**：**只能用于传输，不允许客户端 JS 读取**（网络安全常用）。

**2. 客户端自己设置**：`document.cookie = 'a=1; max-age=3600'`——赋值一次加一个，格式与 Set-Cookie 一致；不写 domain/path 就用当前页面的。**读取**：`document.cookie` 返回当前域下所有可读 cookie 的字符串（格式同请求头，分号分隔），自己 split/正则解析。**删除**：同名同域同 path 再赋值一次，**max-age=-1**（上一秒过期 = 立即失效），浏览器自动移除。**修改/删除的细节**：**域和 path 必须与原 cookie 一致**——不同域可以有同名 key（肯德基和麦当劳都有 token），同域不同 path 也可以同名（/news 和 /blogs 各有 token），**无法仅通过 key 唯一定位一个 cookie**。

## 登录流程串起来

浏览器带账号密码请求登录 → 服务器验证成功 → **Set-Cookie: token=加密串**（JWT 等，加密由服务端处理）→ 浏览器自动记录 → 后续请求自动附带 → 服务器验证编号确实是自己发的 → 认为已登录。

## 面试出题方式

1. **给一批 cookie（键值/域/path/httpOnly 全告诉你）+ 一个网址，问哪些会被附带**——按四条附带规则逐条匹配；
2. **为什么需要 cookie**——HTTP 无状态，需要"证件"机制；
3. **cookie 与 session 的区别**——单独一节讲。

## 常见疑问

- **为什么需要 Cookie？** HTTP 是无状态的，服务器记不住请求的人是谁；方案是「认证不认人」——服务器发个「证件」（cookie），浏览器下次自动出示，服务器凭证件识别身份。
- **一个 cookie 包含哪些信息？** 核心是键值对，还有 `domain`（域）、`path`（路径）、`secure`（仅 HTTPS）、`expires`（过期时间）、`httpOnly` 等属性——面试高频。
- **附带规则是什么？** 请求要同时满足 domain、path、secure 等条件才会带上对应 cookie；理解「什么请求带什么 cookie」是排查登录问题的关键。
- **cookie 有哪两种来源？** 服务器通过 `Set-Cookie` 响应头设置、前端用 `document.cookie` 设置；登录流程就是从服务端下发 cookie 开始，串起整个认证链条。

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-network-master/frontend-interview-network-master/11. 文件上传/index.html`**

```markup
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>文件上传</title>
    <style>
      * {
        box-sizing: border-box;
      }
      .form-container {
        width: 400px;
        margin: 0 auto;
        background: #eee;
        border-radius: 5px;
        border: 1px solid #ccc;
        padding: 30px;
      }
      .form-item {
        margin: 1.5em 0;
      }
      .title {
        height: 30px;
        line-height: 30px;
      }
      input {
        width: 100%;
        height: 30px;
        font-size: inherit;
      }
      img {
        max-width: 200px;
        max-height: 250px;
        margin-top: 1em;
        border-radius: 5px;
      }
      .submit {
        width: 100%;
        background: #0057d8;
        color: #fff;
        border: 1px solid #0141a0;
        border-radius: 5px;
        height: 40px;
        font-size: inherit;
        transition: 0.2s;
      }
      .submit:hover {
        background: #0061f3;
        border: 1px solid #0057d8;
      }
    </style>
  </head>
  <body>
    <div class="form-container">
      <div class="form-item">
        <div class="title">账号</div>
        <input type="text" id="username" />
      </div>
      <div class="form-item">
        <div class="title">密码</div>
        <input type="password" id="password" />
      </div>
      <div class="form-item">
        <div class="title">
          头像
          <button id="btnupload">上传文件</button>
          <input type="file" id="fileUploader" style="display: none" />
        </div>
        <img src="" id="avatar" alt="" />
      </div>
      <div class="form-item">
        <button class="submit">提交注册</button>
      </div>
    </div>

    <script>
      const doms = {
        username: document.querySelector('#username'),
        password: document.querySelector('#password'),
        btnUpload: document.querySelector('#btnupload'),
        fileUploader: document.querySelector('#fileUploader'),
        submit: document.querySelector('.submit'),
        avatar: document.querySelector('#avatar'),
      };

      doms.btnUpload.onclick = function () {
        doms.fileUploader.click();
      };
      doms.fileUploader.onchange = async function () {
        // 一般先会在这里对文件进行验证
        // console.log(doms.fileUploader.files);

        // 上传文件
        const formData = new FormData();
        formData.append('file', doms.fileUploader.files[0]); // 添加一个键值对

        const resp = await fetch('http://localhost:8000/api/upload', {
          method: 'POST',
          body: formData,
        }).then((resp) => resp.json());
        doms.avatar.src = resp.data;
      };

      doms.submit.onclick = async function () {
        const resp = await fetch('http://localhost:8000/api/user/reg', {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
          },
          body: JSON.stringify({
            username: doms.username.value,
            password: doms.password.value,
            avatar: doms.avatar.src,
          }),
        }).then((resp) => resp.json());
        console.log(resp);
      };
    </script>
  </body>
</html>
```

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

**`frontend-interview-network-master/frontend-interview-network-master/10. 跨域-JSONP/示例服务器/index.js`**

```javascript
const express = require('express');

const app = express();
const path = '/api/user';
const users = [
  { name: 'monica', age: 17, sex: 'female' },
  { name: '姬成', age: 27, sex: 'male' },
  { name: '邓旭明', age: 37, sex: 'male' },
];
app.get(path, (req, res) => {
  res.setHeader('content-type', 'text/javascript');
  res.send(`callback(${JSON.stringify(users)})`);
});

const port = 8000;
app.listen(port, () => {
  console.log(`server listen on ${port}`);
  console.log(`request for users: http://localhost:${port}${path}`);
});
```

---

⬅️ 上一篇：[常见请求方法](/2026/12/05/duiyi/1743-interview-m06-002/) ｜ 下一篇：[cookie和storage](/2026/12/05/duiyi/1745-interview-m06-004/) ➡️ ｜ 返回模块 ｜ 所属合集
