---
disableNunjucks: true
title: "HTTP缓存协议"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "06 网络"]
---

# HTTP缓存协议
> **合集**：笔面试专题 ｜ **模块**：06 网络 ｜ **阅读**：约 33 分钟 ｜ **篇目**：1756 / 2037


# HTTP 缓存协议

本篇的缓存与浏览器章节的缓存不同：那是**浏览器自发**的（与服务器无关）；这里是**浏览器与服务器协商**出来的。面试问"浏览器有哪些缓存"要两者都答；问"协商缓存"就是本篇内容。注意：它不是 HTTP 协议规定的，是实践中双方形成的共识。

## 为什么要缓存 & 全景流程

目的：**减轻服务器压力**——能用的东西别老来烦我。流程：

1. **首次请求**（无缓存）：正常请求 → 服务器觉得这资源很少变（JS/CSS/图片/字体等静态文件）→ 响应头带缓存指令 → 浏览器把**响应体**缓存到本地；
2. **有效期内**：请求方法和路径匹配上缓存 → **直接用缓存**（Network 里显示 **disk cache**，1~4ms，断网都能用）；
3. **过期后**：不直接删缓存（3MB 的图删了再传太亏），而是发**协商请求**问服务器"还能用吗"。

## 服务器给的四个响应头

以百度图片实测为例：

- **Cache-Control: max-age=3600**：缓存有效期（秒）。实际开发会给非常大——静态资源一年十年甚至更久（我的图床图片就是一年，不然按流量收费吃不消）；
- **ETag**：资源编号（对开发意义不大）；
- **Date**：服务器时间（GMT）——客户端时间能改，以服务器时间为准；
- **Last-Modified**：文件上一次修改时间。

浏览器收到后做三件事：缓存响应体；**标记请求方法+请求路径**（缓存与"哪个方法请求哪个路径"绑定，以后同方法同路径才命中——过去用加随机参数 123 的方式绕缓存就是这个原理）；标记缓存时长与服务器时间。这些构成一张"缓存表"。

## 协商缓存

缓存过期后，浏览器发**带缓存指令的请求**，带上两个字段：

- **If-Modified-Since**：上次的 Last-Modified——"这个时间之后文件改过吗？"
- **If-None-Match**：上次的 ETag 编号。

两个都传是为兼容（有的服务器只认其一），全程浏览器自动完成。服务器两种回应：

- **变了**：正常响应（200）新内容 + 新缓存指令，浏览器更新缓存；
- **没变**：**304 Not Modified**——**没有响应体**！只带新的缓存指令，浏览器更新标记继续用旧缓存（所以 304 特别快）。

面试能把"首次请求 → 直接用缓存 → 过期后协商 → 304 继续用/200 更新"这张图讲清楚就够了。

## Cache-Control 的其他值（扩展）

- **public / private**：标记资源是公共的还是登录后才可见的私有内容——**浏览器根本不看**，说给其他客户端/中间层听的（服务器话痨属性）；
- **no-cache**：名字有误导性！**不是不缓存**——可以缓存，但**每次使用前都要协商**（每次都来问变没变）。典型场景：新闻详情页静态化后缓存整页，万一有错别字要改，每次协商就能第一时间感知（收到 200 就更新，收到 304 继续用）；JS/CSS/图片这类永不变的不用它；
- **no-store**：彻底不缓存，每次全量重传，变动极频繁的资源用；
- **max-age=0** 等价于 no-cache。

其他：**Expires** 是 HTTP/1.0 时代的过期时间点字段（现被 max-age 取代，很多服务器为兼容仍会带上）；**Pragma: no-cache** 也是 1.0 遗留，等价于 no-cache，出现在请求中表示别考虑缓存给我新结果；**Vary**：缓存匹配还要看指定请求头——同一 URL 不同 Cookie 的用户看到不同内容时，`Vary: Cookie` 让浏览器按"路径+Cookie"匹配缓存。

## 与工程化的关系

为什么静态资源敢缓存十年？因为**Webpack 文件指纹**：内容变 → hash 变 → **路径变** → 旧缓存自然命中不了。过去没构建工具就手动改版本号（v1.0.1 → v1.0.2）。**前提：页面本身一般不缓存**——页面缓存了，里面的链接更新都轮不上；页面永远最新，页面引用的资源路径变了就走新请求。缓存的全是 JS/CSS/图片这些外部资源。

总结：服务器视角就两种请求（普通请求给 200+缓存头；协商请求给 304 继续用或 200 给新的）；浏览器视角每次请求先判断缓存（命中直接用 / 过期发协商请求 / 没缓存正常请求）。

## 常见疑问

- **缓存分哪两类？** 浏览器自发缓存：有效期内直接用本地副本，不再问服务器；协商缓存：过期后带标记去问服务器，确认没变就继续用本地的。两者都为了减轻服务器压力、加快二次访问。
- **服务器给的四个响应头是什么？** 本篇围绕 `Cache-Control`、`ETag`、`Last-Modified`、`Date` 展开；前两个控制策略与标识，后两个描述时间。
- **disk cache 是什么？** 浏览器把响应体存到磁盘，命中时直接从本地读取，不产生网络请求；这也是"有效期内直接用缓存"的具体表现。
- **协商请求带什么？** 带上此前响应里的 `ETag` 或 `Last-Modified`，服务器比对后返回 304 表示没变；浏览器收到 304 就用本地副本。
- **缓存标记的范围是什么？** 缓存按"请求方法 + 请求路径"标记，方法或路径不同就是不同条目；理解这点才不会在工程化改造后遇到诡异的命中失败。

## 本篇自测

1. 自发缓存和协商缓存的区别是什么？
2. 四个关键响应头分别提供什么信息？
3. disk cache 命中时会产生网络请求吗？
4. 协商缓存用什么标识去问服务器？
5. 缓存条目按什么维度区分？

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-network-master/frontend-interview-network-master/20. 断点续传/upload.js`**

```javascript
var domControls = {
  /**
   * 设置进度条区域
   * @param {number} percent 百分比 0-100
   */
  setProgress(percent) {
    const inner = $('.progress').show().find('.inner');
    inner[0].clientHeight; // force reflow
    inner.css('width', `${percent}%`);
    inner.find('span').text(`${percent}%`);
  },
  /**
   * 设置上传按钮状态
   */
  setStatus() {
    const btn = $('.btn.control');
    const status = btn[0].dataset.status;
    switch (status) {
      case 'unchoose': // 未选择文件
        btn.hide();
        break;
      case 'choose': // 刚刚选择了文件
        btn.show();
        btn.text('开始上传');
        break;
      case 'uploading': // 上传中
        btn.show();
        btn.text('暂停');
        break;
      case 'pause': // 暂停中
        btn.show();
        btn.text('继续');
        break;
      case 'finish': // 已完成
        btn.hide();
        break;
    }
  },
  /**
   * 设置文件链接
   */
  setLink(link) {
    $('#link').show().find('a').prop('href', link).text(link);
  },
};

/**
 * 文件分片
 * @param {File} file
 * @returns
 */
async function splitFile(file) {
  return new Promise((resolve) => {
    // 分片尺寸（1M）
    const chunkSize = 1024 * 1024;
    // 分片数量
    const chunkCount = Math.ceil(file.size / chunkSize);
    // 当前chunk的下标
    let chunkIndex = 0;
    // 使用ArrayBuffer完成文件MD5编码
    const spark = new SparkMD5.ArrayBuffer();
    const fileReader = new FileReader(); // 文件读取器
    const chunks = []; // 分片信息数组
    // 读取一个分片后的回调
    fileReader.onload = function (e) {
      spark.append(e.target.result); // 分片数据追加到MD5编码器中
      // 当前分片单独的MD5
      const chunkMD5 = SparkMD5.ArrayBuffer.hash(e.target.result) + chunkIndex;
      chunkIndex++;
      chunks.push({
        id: chunkMD5,
        content: new Blob([e.target.result]),
      });
      if (chunkIndex < chunkCount) {
        loadNext(); // 继续读取下一个分片
      } else {
        // 读取完成
        const fileId = spark.end();
        resolve({
          fileId,
          ext: extname(file.name),
          chunks,
        });
      }
    };
    // 读取下一个分片
    function loadNext() {
      const start = chunkIndex * chunkSize,
        end = start + chunkSize >= file.size ? file.size : start + chunkSize;

      fileReader.readAsArrayBuffer(file.slice(start, end));
    }

    /**
     * 获取文件的后缀名
     * @param {string} filename 文件完整名称
     */
    function extname(filename) {
      const i = filename.lastIndexOf('.');
      if (i < 0) {
        return '';
      }
      return filename.substr(i);
    }

    loadNext();
  });
}

// 选择文件
$('.btn.choose').click(function () {
  $('#file').click();
});
let fileInfo;
let needs;
function setProgress() {
  const total = fileInfo.chunks.length;
  let percent = ((total - needs.length) / total) * 100;
  percent = Math.ceil(percent);
  domControls.setProgress(percent);
}
$('#file').change(async function () {
  $('.modal').show();
  fileInfo = await splitFile(this.files[0]);
  const resp = await fetch('http://localhost:8000/api/upload/handshake', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      fileId: fileInfo.fileId,
      ext: fileInfo.ext,
      chunkIds: fileInfo.chunks.map((it) => it.id),
    }),
  }).then((resp) => resp.json());
  $('.modal').hide();
  if (Array.isArray(resp.data)) {
    needs = resp.data;
    setProgress();
    $('.btn.control')[0].dataset.status = 'choose';
    domControls.setStatus();
  } else {
    needs = [];
    setProgress();
    $('.btn.control')[0].dataset.status = 'finish';
    domControls.setStatus();
    domControls.setLink(resp.data);
  }
});

$('.btn.control').click(function () {
  const status = this.dataset.status;
  switch (status) {
    case 'unchoose':
    case 'finish':
      return;
    case 'uploading':
      this.dataset.status = 'pause';
      domControls.setStatus();
      break;
    case 'choose':
    case 'pause':
      this.dataset.status = 'uploading';
      uploadPiece();
      domControls.setStatus();
      break;
  }
});

async function uploadPiece() {
  if (!needs) {
    return;
  }
  if (needs.length === 0) {
    // 上传完成
    setProgress();
    $('.btn.control')[0].dataset.status = 'finish';
    domControls.setStatus();
    domControls.setLink(
      `http://localhost:8000/upload/${fileInfo.fileId}${fileInfo.ext}`
    );
    return;
  }
  const status = $('.btn.control')[0].dataset.status;
  if (status !== 'uploading') {
    return;
  }
  const nextChunkId = needs[0];
  const file = fileInfo.chunks.find((it) => it.id === nextChunkId).content;
  const formData = new FormData();
  formData.append('file', file);
  formData.append('chunkId', nextChunkId);
  formData.append('fileId', fileInfo.fileId);
  const resp = await fetch('http://localhost:8000/api/upload', {
    method: 'POST',
    body: formData,
  }).then((resp) => resp.json());
  needs = resp.data;
  setProgress();
  uploadPiece();
}
```

**`frontend-interview-network-master/frontend-interview-network-master/20. 断点续传/upload.html`**

```markup
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>断点续传-示例</title>
    <link rel="stylesheet" href="./upload.css" />
  </head>
  <body>
    <div class="container">
      <div class="item">
        <button class="btn choose">选择文件</button>
        <input type="file" id="file" style="display: none" />
        <div class="progress" style="display: none">
          <div class="wrapper">
            <div class="inner">
              <span>0%</span>
            </div>
          </div>
        </div>
        <button
          class="btn control"
          data-status="unchoose"
          style="display: none"
        >
          开始上传
        </button>
      </div>
      <div class="item" id="link" style="display: none">
        <span>文件访问地址：</span>
        <p>
          <a href=""></a>
        </p>
      </div>
    </div>
    <div class="modal" style="display: none">
      <div class="center">处理中, 请稍后...</div>
    </div>
    <script src="https://cdn.bootcdn.net/ajax/libs/spark-md5/3.0.0/spark-md5.js"></script>
    <script src="https://cdn.bootcdn.net/ajax/libs/jquery/3.6.0/jquery.js"></script>
    <script src="./upload.js"></script>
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

---

⬅️ 上一篇：[session](/2026/12/05/duiyi/1755-interview-m06-014/) ｜ 下一篇：[TCP协议](/2026/12/05/duiyi/1757-interview-m06-016/) ➡️ ｜ 返回模块 ｜ 所属合集
