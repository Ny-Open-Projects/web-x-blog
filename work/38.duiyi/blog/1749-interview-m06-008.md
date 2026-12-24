---
disableNunjucks: true
title: "跨域-代理"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "06 网络"]
---

# 跨域-代理
> **合集**：笔面试专题 ｜ **模块**：06 网络 ｜ **阅读**：约 6 分钟 ｜ **篇目**：1749 / 2037

**导语**：解决跨域的第一顺位方案——**代理（proxy）**。它只适用于一种场景：生产环境不跨域、开发环境跨域。而前端开发恰恰大多处于这种场景，所以一个简单配置就能解决大部分跨域问题。

## 本篇路线

- 代理的适用前提：判断生产环境是否跨域
- 为什么开发环境必然跨域：两个开发服务器
- 代理的原理：同源策略只管浏览器，不管服务器
- 实战配置：devServer.proxy 以 /api 开头即转发
- 不满足前提时：JSONP / CORS（后续篇展开）

## 一、适用前提的判断方法

接入新项目前只需确认一件事：**浏览器请求页面的地址**与 **Ajax 请求数据的地址**，协议、域名、端口三者是否一致。

- 一致（例如页面 `https://www.example.com/xxx`，接口 `https://www.example.com/api/xxx`）→ 生产环境**不跨域**，可以放心用代理；
- 不一致 → 生产环境本身就跨域，代理只解决开发期问题，还需 JSONP、CORS 等方案配合。

实际工作中，生产环境不跨域是大多数——所以代理能覆盖大部分场景。

## 二、为什么开发环境必然跨域

开发时不可能在生产服务器上写代码，页面跑在**前端开发服务器**上（例如 Vue CLI 的 `npm run serve`，托管在 `localhost:8080`）。而数据服务由**后端团队**提供，是另一个地址（后端也有自己的开发服务器，具体地址看公司文档）。

于是：页面来自 `localhost:8080`，Ajax 打向另一个主机名——协议/域名/端口只要有一项不同就是跨域。结果是：**部署到生产没问题，开发时却拿不到数据**。

## 三、代理的原理

让前端开发服务器针对特定请求（约定以 `/api` 开头）做**转发**：

```mermaid
flowchart LR
    A["浏览器<br/>localhost:8080"] -- "请求 /api/xxx" --> B["前端开发服务器<br/>(代理)"]
    B -- "改写目标地址转发" --> C["后端开发服务器"]
    C -- "数据" --> B
    B -- "数据" --> A
```

浏览器全程只和自己的开发服务器通信（同源），跨域被绕开。转发之所以可行，是因为**同源策略只作用于浏览器**——服务器之间的请求没有任何同源限制。

## 四、实战配置

以 Vue CLI（vue.config.js）为例：

```javascript
module.exports = {
  devServer: {
    proxy: {
      // 以 /api 开头的请求全部转发到后端开发服务器
      "/api": {
        target: "http://后端开发服务器地址",
      },
    },
  },
};
```

浏览器请求 `/api/news` 时，开发服务器把它改写为 `target` 对应的地址发往后端，拿到结果再原路返回。此方案**没有任何副作用**——前提依旧是生产环境不跨域；若生产环境确实跨域，就需要 JSONP、CORS 等其他方案（后续篇详述）。

## 常见疑问

- **怎么判断代理是否适用？** 比较「浏览器请求页面的地址」和「Ajax 请求数据的地址」；若同源策略允许（同源）就不用代理，跨域才需要——这是判断前提。
- **为什么开发环境必然跨域？** 前端开发服务器（如 localhost:8080）和后端接口地址不同源，部署到生产后同源没问题，开发时却拿不到数据——所以开发期要配代理。
- **代理的原理是什么？** 开发服务器把 `/api` 请求转发到后端，浏览器看到的还是同源地址；同源策略只作用于浏览器，服务端之间的转发不受限——所以绕过跨域且无副作用。
- **实战怎么配？** webpack devServer 或 vite 里配 proxy，把 `/api` 指向后端地址并重写路径；配置只在开发期生效，上线靠 Nginx 做同样的反向代理。

## 本篇要点

- 判断口径：页面地址与接口地址的协议/域名/端口是否一致
- 开发期跨域源于"前端开发服务器 ≠ 后端数据服务"
- 代理原理：同源策略只管浏览器，服务器间转发无限制
- 配置：devServer.proxy 按 `/api` 前缀转发到 target
- 生产环境若真跨域 → JSONP / CORS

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

---

⬅️ 上一篇：[同源策略](/2026/12/05/duiyi/1748-interview-m06-007/) ｜ 下一篇：[跨域-CORS](/2026/12/05/duiyi/1750-interview-m06-009/) ➡️ ｜ 返回模块 ｜ 所属合集
