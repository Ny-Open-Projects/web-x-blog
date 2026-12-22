---
disableNunjucks: true
title: "文件上传"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "06 网络"]
---

# 文件上传
> **合集**：笔面试专题 ｜ **模块**：06 网络 ｜ **阅读**：约 34 分钟 ｜ **篇目**：1752 / 2037


# 文件上传：消息格式与原生 JS 实现

以前做文件上传都是用现成的库或框架组件，功能是实现了，但到了公司会遇到千奇百怪的上传场景。要应付所有场景，必须搞懂**文件上传到底发生了什么、消息长什么样**。本篇聊底层：消息格式 + 原生 JS 实现。

## 一、上传的消息格式

HTTP 协议**并没有规定**文件上传必须用什么消息格式，`multipart/form-data` 是实践中形成的共识——因为上传的数据量大，这种格式适合分割数据。

请求用 POST（别的也能做，只是惯例用 POST），请求行的路径是接口文档给的统一上传接口。关键在请求头和请求体：

- 请求头声明 `Content-Type: multipart/form-data; boundary=----WebKitFormBoundaryxxxx`；
- **boundary（定界符）**是浏览器自动生成的随机字符串，用来**分割请求体**；
- 请求体被定界符切成一个个区域，每个区域就是一个数据块，本质还是键值对：

```
------WebKitFormBoundaryxxxx
Content-Disposition: form-data; name="username"

用户名
------WebKitFormBoundaryxxxx
Content-Disposition: form-data; name="password"

密码
------WebKitFormBoundaryxxxx
Content-Disposition: form-data; name="file"; filename="小仙女儿.png"
Content-Type: image/jpeg

（文件的二进制数据）
------WebKitFormBoundaryxxxx--
```

要点：

1. 普通数据（账号、密码）也能放这种格式里，只是太啰嗦，普通提交用 application/json 更省；
2. **文件字段名由接口文档规定**（示例里是 file 或 avatar），不能瞎写；
3. 文件的值就是**二进制数据**；
4. 文件区域还带两个额外信息：**filename**（文件在客户端的名字，供服务器参考）和 **Content-Type**（文件的 MIME 类型）；
5. **服务器不会直接用客户端的文件名保存**——张三李四都传"小仙女儿.png"就冲突了，服务器会重新生成唯一名字（这个改名逻辑是服务器端的事）。

## 二、用 Postman 走一遍完整流程

启动示例后端服务器（8000 端口）。测试接口完全可以脱离浏览器——任何软件都能发 HTTP 请求。Postman 按接口文档来：

1. 方法 POST，路径 `http://localhost:8000/api/uploader`；
2. Body 选 **form-data**（除非文档特别说明用 JSON——那就要把文件 base64 编码后当字符串放 JSON 里，遇到过但少见）；
3. 加一行键值对：key 按文档写 `file`，类型切到 File，选择本地文件；
4. 注意文档里的**尺寸限制**（不超过 1 兆）和**支持的后缀名**，不满足会失败。

发送成功，服务器响应 JSON：`code: 0` 表示无错误，`data` 里给出**文件的访问路径**——注意路径里的文件名已经变成一长串随机字符串，就是为了避免重名，浏览器可以直接访问这个地址看到图片。故意传个 1.5 兆的文件或不受支持的后缀，会收到"文件大小超过限制""无效的文件类型"这样的错误。

在 Postman 里查看原始报文可以验证：Content-Type 带 boundary，文件二进制数据夹在两个定界符之间——和第一部分讲的一模一样。

## 三、常见的页面交互模式

现在页面上传的典型流程：

1. 填账号密码，点"上传头像"按钮弹文件选择框，**选完文件的这一刻就发 AJAX 把文件传到服务器**（不是最后提交时才传）；
2. 服务器响应文件访问地址，浏览器拿到地址后**立刻生成 img 元素显示出来**；
3. 最后点"提交注册"——**这一步和上传无关**，只是把账号、密码和之前拿到的文件地址一起提交，服务器记录"这个用户的头像是这个地址"。

## 四、原生 JS 实现

**弹文件选择框**：用 `<input type="file">` 可以弹出选择框，但它在不同操作系统上长相不一样，体验差。做法是自己做一个统一样式的按钮，把 input 隐藏，点按钮时**程序化地"替它点一下"**：

```js
const doms = {
  username: document.querySelector('#username'),
  password: document.querySelector('#password'),
  fileUploader: document.querySelector('#fileUploader'),
  submit: document.querySelector('#submit'),
  avatar: document.querySelector('#avatar'),
};
doms.upload.addEventListener('click', () => {
  doms.fileUploader.click();   // 隐藏的 input 被触发，弹出选择框
});
```

**选择完成后立刻上传**：监听 input 的 **change 事件**——选择的文件变了就触发。上传用浏览器提供的 **FormData**，它就是 multipart/form-data 的对象化表示：

```js
doms.fileUploader.addEventListener('change', async (e) => {
  // 前端预校验（见下文），通过后再上传
  const fd = new FormData();
  fd.append('file', doms.fileUploader.files[0]);  // append(键名, 值)
  const resp = await fetch('http://localhost:8000/api/uploader', {
    method: 'POST',
    body: fd,   // 不用写 Content-Type，浏览器发现是 FormData 会自动设置格式和 boundary
  });
  const result = await resp.json();
  doms.avatar.src = result.data;   // 用响应的文件地址显示图片
});
```

`append` 的键名必须按接口文档写。`files` 是一个数组（input 允许多选），这里取第一个。**不要手动设置 Content-Type**——body 给了 FormData，浏览器自动生成完整的消息格式，boundary 也是自动的。

**最后提交注册**：和上传无关的普通 POST，`Content-Type` 用 application/json：

```js
doms.submit.addEventListener('click', async () => {
  // 提交前先做基本校验（见下文）
  await fetch('http://localhost:8000/api/user/reg', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      username: doms.username.value,
      password: doms.password.value,
      avatar: doms.avatar.src,   // 之前响应的文件地址
    }),
  });
});
```

## 五、为什么前端也要验证

服务器**绝对会**验证文件尺寸和后缀——不是不信任前端开发者，而是 HTTP 请求谁都能发（比如 Postman 直接发），服务器不能假定请求是合规的。

那前端为什么还要再验证一遍？两个原因：**减少服务器压力**、**提高用户体验**。明显的错误（文件没选、尺寸超了、后缀不对、账号密码没填）在前端直接拦下，不用白白跑一趟服务器再等结果。验证的数据都在 `fileUploader.files` 里：数组长度为 0 说明没选文件；每个文件对象上有 **name**（名字，可取后缀）、**size**（字节，1024 进制换算 KB/兆）、**type**（MIME 类型）、**lastModified**（修改时间戳），够前端做全套预校验了。

**一句话总结**：文件上传的本质就是向服务器发一个 multipart/form-data 格式的消息；什么时候发、在什么操作后发，具体情况具体分析。抓住本质，所有上传场景都能拆解处理。

## 常见疑问

- **文件上传的请求体长什么样？** 用 `multipart/form-data`，靠 `boundary`（定界符）把请求体切成多段；每段带自己的 `Content-Disposition`，声明字段名和 `filename`。
- **字段名从哪来？** 由接口文档规定，前端表单项的 `name` 要和后端约定一致；改了名字后端就取不到文件。
- **服务器会直接用客户端文件名保存吗？** 不会。文件名不可信，服务端通常重命名并放到指定目录，只把可访问路径返回给前端。
- **前端为什么要验证？** 限制尺寸和后缀名，能挡掉明显的错误请求、减少无谓上传；但真正的校验必须在服务端做，前端验证只是体验优化。
- **什么时候上传？** 两种模式：选完文件就发 AJAX 传，或等用户点提交再传；前者反馈快但可能传了最终没用的文件，要按产品需求选。

## 本篇自测

1. `boundary` 在上传请求里起什么作用？
2. 文件字段名由谁规定？
3. 为什么服务端不直接使用客户端文件名？
4. 前端验证尺寸和后缀的意义是什么？
5. 两种上传时机各有什么取舍？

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

**`frontend-interview-network-master/frontend-interview-network-master/11. 文件上传/静态页面.html`**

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
        </div>
        <img src="" id="avatar" alt="" />
      </div>
      <div class="form-item">
        <button class="submit">提交注册</button>
      </div>
    </div>
  </body>
</html>
```

**`frontend-interview-network-master/frontend-interview-network-master/11. 文件上传/后端服务器/user.js`**

```javascript
const express = require('express');
const router = express.Router();
const users = [];
router.post('/reg', (req, res) => {
  users.push(req.body);
  res.send({
    code: 0,
    msg: '',
    data: {
      username: req.body.username,
      avatar: req.body.avatar,
    },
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

⬅️ 上一篇：[跨域-JSONP](/2026/12/05/duiyi/1751-interview-m06-010/) ｜ 下一篇：[输入url地址后](/2026/12/05/duiyi/1753-interview-m06-012/) ➡️ ｜ 返回模块 ｜ 所属合集
