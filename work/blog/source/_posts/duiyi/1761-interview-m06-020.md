---
disableNunjucks: true
title: "断点续传"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "06 网络"]
---

# 断点续传
> **合集**：笔面试专题 ｜ **模块**：06 网络 ｜ **阅读**：约 53 分钟 ｜ **篇目**：1761 / 2037


# 笔面试题·网络（20）：断点续传（下载 + 上传）

**为什么需要断点续传**：大文件上传下载耗时长，中途可能死机/断网——传到 99% 断了，下次不想从头来（B 站 UP 主传视频就是典型场景）。**分为下载和上传两部分，基本逻辑一致**；学习重点**是原理不是代码**——面试问"断点续传怎么实现"，答原理和流程即可。

## 一、断点下载（前端基本不用做）

## 服务器支持的响应头

- 之前的下载响应头 Content-Disposition（触发下载行为）；
- **Accept-Ranges: bytes**：告诉客户端"我支持断点续传，基本单位是字节"——客户端才能按字节划分。

## 流程

1. 客户端（迅雷/浏览器等下载工具）先发 **HEAD 请求**询问文件信息——"先问价再进货"：文件名、多大（Content-Length），**HEAD 响应没有响应体**；
2. 客户端决定是否分段（文件小就直接拿了；文件大就分段）→ 发 GET 请求带 **Range: bytes=0-5000** 请求头："只要 0 到 5000 字节这一段"；
3. 服务器返回这一段，响应码 **206 Partial Content**（成功的部分内容响应，Content-Length 是这一段的长度 5001）；
4. 客户端把数据存到**临时文件**（迅雷下载时会生成的那个），再请求 5001-10000……直到全部传完，**在客户端把碎片组装成完整文件**。

## 三点说明（面试常考）

1. **服务器端**是后端的事（Node 几行就能支持）；
2. **客户端**页面 JS 做不了——**浏览器页面里的 JS 没有任何 API 能往用户电脑保存临时文件**（除非写浏览器插件，超出范畴）→ 断点下载的客户端是迅雷/百度网盘这类**桌面应用**；
3. **断点恢复原理**：临时文件里已有 0-5000，断网重启后再次下载同一文件时发现已有一部分 → 直接从 5001 开始请求。

## 二、断点上传（前端要写，重点）

**与下载对称**：下载是"服务器切割、客户端组装"；**上传是"客户端切割分片、服务器组装"**。

**为什么上传更复杂**：下载有统一标准（Accept-Ranges/Range 两个头就约好了），**上传没有统一标准**——分片怎么切、怎么告诉服务器、服务器怎么组装，全要自己定标准自己写，没有好用的现成库。

## 基本流程（自行约定标准）

1. 用户选择文件 → **客户端分片**（分片规则随意：定长 1MB、按网络状况动态调整都行）；
2. **计算 MD5**：整个文件的 MD5 + 每个分片的 MD5。**MD5 是哈希编码的一种**（Webpack 文件指纹那种哈希）：任意长度内容 → 定长字符串；**内容不变编码结果一定相同，内容变一点结果天翻地覆** → MD5 可以代表文件/分片的"身份证"；
3. **文件信息协商（handshake 接口）**：把文件 MD5、后缀名、所有分片的编号数组提交给服务器 → 服务器检查：文件完整存在（MD5 相同 = 内容相同）→ 直接返回访问地址，不用传了；传过一部分 → 返回**还缺哪些分片的编号**；全新 → 返回全部编号；
4. **分片上传接口**：FormData 三个字段——**file（分片二进制）、chunkId（该分片的 MD5）、fileId（属于哪个文件）** → 服务器保存分片并返回还缺哪些 → 循环上传，直到服务器返回"没有分片需要上传" → **服务器合并分片成完整文件**，返回访问地址（如 /upload/文件MD5.后缀）；
5. **断点恢复**：电脑重启后重新选同一个文件，分片规则不变 → 分片结果一样 → handshake 后服务器告诉你"已有 73%，只传剩下的"。

## 客户端实现要点（示例代码抛砖引玉）

- **splitFile(file) 返回 Promise**（MD5 计算耗时，异步行为）：
  - 分片尺寸定长 1MB（1024×1024 字节）；chunkCount = `Math.ceil(file.size / chunkSize)`；
  - 用 **SparkMD5** 库（文件是二进制，要用 ArrayBuffer）：**FileReader** 读文件（slice(start, end) 截取一段 → readAsArrayBuffer → **onload 事件**里拿到该分片二进制）；
  - 每读一片：start = index × chunkSize、end = min(start + size, file.size)；**spark.append(buffer)** 累加到整体 → 单独算该分片 MD5（sparkMD5.ArrayBuffer.hash(buffer) + index 下标——防止内容相同的分片 MD5 重复，本例没做分片复用）→ 存入 chunks 数组 `{ id, content: new Blob([buffer]) }`（上传接口要求 File 或 Blob 对象）；
  - 全部读完 → spark.end() 得到**整个文件的 MD5** → resolve({ fileId, suffix, chunks })；
- **分片内容相同的坑**："ab cd ab c" 按两字切分时第 1、3 片内容相同 MD5 相同 → 服务端分片对照会混乱；可以制定"分片复用"标准，示例里用加下标的方式保证唯一；
- **上传控制**：按钮状态机（choose → uploading/暂停 → 继续 → 完成）；uploadChunk() 递归：取待传列表第一个分片 → FormData 上传 → 服务器返回剩余列表 → 更新进度条 → 继续递归（暂停状态就不再传）；全部传完设置访问链接；
- 实际开发还要考虑：分片**乱序到达**、**并发上传**（多线程同时传几个分片提高速度）、多用户并发等——按公司自己的标准来。

## 三、面试回答模板

> 断点续传分下载和上传。**下载**：服务器响应 Accept-Ranges: bytes 表示支持；客户端先发 HEAD 请求拿文件信息，再用 Range 请求头分段下载（206 Partial Content），片段存临时文件，全部到齐后客户端组装——服务器切割、客户端组装，页面 JS 保存不了临时文件所以由桌面下载工具完成。**上传**：客户端按规则分片，计算文件和每个分片的 MD5，把信息提交给服务器协商（服务器返回还需要上传哪些分片），逐个/并发上传分片直到服务器告知完成，服务器合并分片返回访问地址——客户端切割、服务器组装。断点恢复靠 MD5 对照已传部分，从中断处继续。

本篇完。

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

**`frontend-interview-network-master/frontend-interview-network-master/20. 断点续传/示例服务器/test.js`**

```javascript
const md5 = require('md5');
const _ = require('lodash');
const txt = `滚滚长江东逝水，浪花淘尽英雄。
是非成败转头空。
青山依旧在，几度夕阳红。
白发渔樵江渚上，惯看秋月春风。
一壶浊酒喜相逢。
古今多少事，都付笑谈中。`;

const buffer = Buffer.from(txt, 'utf8');
const segment = 10;
const fileId = md5(buffer);
console.log(fileId);
// const ext = '.txt';
// const chunks = _.chunk(buffer, segment).map((it, i) => ({
//   id: md5(it) + i,
//   content: Buffer.from(it),
// }));
// const chunkIds = chunks.map((it) => it.id);

// const file = require('./file');

// file.getFileInfo(fileId, ext).then((info) => {
//   console.log(info);
// });

// // file.createFileInfo(fileId, ext, chunkIds).then((resp) => {
// //   console.log(resp);
// // });
// // (async function () {
// //   for (const chunk of chunks) {
// //     await file.handleChunk(chunk.id, fileId, chunk.content);
// //   }
// //   console.log('ok');
// // })();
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

---

⬅️ 上一篇：[网络性能优化](/2026/12/05/duiyi/1760-interview-m06-019/) ｜ 下一篇：[域名和DNS](/2026/12/05/duiyi/1762-interview-m06-021/) ➡️ ｜ 返回模块 ｜ 所属合集
