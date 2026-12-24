---
disableNunjucks: true
title: "同源策略"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "06 网络"]
---

# 同源策略
> **合集**：笔面试专题 ｜ **模块**：06 网络 ｜ **阅读**：约 8 分钟 ｜ **篇目**：1748 / 2037

**导语**：浏览器重要安全策略——**同源策略**。跨域问题的根源；跨域只在浏览器环境产生（桌面应用/手机 App 无此烦恼）。

## 本篇路线

- 什么是源：协议+主机+端口
- 页面的源 vs 加载的源
- 限制的严格程度
- Ajax 跨域实测
- 三种解决办法与答题顺序

## 一、什么是源

源 = **协议 + 主机 + 端口**（URL 开头那三样；不写端口默认 80）。三个全相同 → 同源；有一个不同 → 跨源/跨域。

判例：

| 对比 | 结果 |
|---|---|
| 仅路径不同 | **同源**（路径不考虑） |
| 协议不同 | 跨域 |
| 端口不同 | 跨域 |
| 127.0.0.1 vs localhost | **跨域**（同一主机但写法不同） |
| www 前缀有无 | 跨域 |

## 二、页面的源 vs 加载的源

- **页面的源**：地址栏显示的源；
- **页面运行过程中加载的源**：页面里 link 的 CSS、外链 JS、图片、Ajax 请求各自的源。

二者不一致 = 跨源。所以 **Ajax 只是跨域问题的一种**——CSS/JS/图片链接同样可能跨域，只是限制宽松、平时感觉不到。

## 三、限制的严格程度

| 资源 | 限制 |
|---|---|
| CSS / JS / 图片链接 | 宽松，基本都能请求（细节限制平时无感） |
| **Ajax** | **最凶狠**——请求发出去了、服务器也响应了，**响应一到浏览器就禁止 JS 获取** |

## 四、实测

页面在百度源下 fetch 京东接口 → 没报错（京东服务器允许跨域）；fetch 淘宝 → 报错「请求已发出、已被浏览器拦截」。看到这类报错 = 跨域了，服务器没解决。平时说的跨域通常就是 **Ajax 跨域**。

## 五、解决与答题顺序

三种常见解决：**代理**（开发常用）、**CORS**（常用）、**JSONP**（过去常用，限制多）——面试问「跨域解决办法」至少答这三个。本质都是**让浏览器知道：跨域了没事，服务器允许，自家人不拦截**。

「聊聊同源策略」答题顺序：①源是什么（三要素）②同源策略定义（页面源 vs 加载源）③Ajax 限制最狠（发出/响应/拦截）④三种解决办法及各自特点。

## 本篇要点

- 源 = **协议+主机+端口**；127.0.0.1 ≠ localhost
- 跨域只在**浏览器**产生（桌面/移动原生应用没有）
- 页面源 vs **加载的源**（CSS/JS/图片/Ajax）
- Ajax 限制最狠：响应到达即被禁止读取
- 解决三法：**代理 / CORS / JSONP**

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

**`frontend-interview-network-master/frontend-interview-network-master/13. 文件下载/index.html`**

```markup
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Document</title>
  </head>
  <body>
    <a data-res="thunder" href="http://localhost:8000/download/Wallpaper1.jpg">
      下载桌面壁纸1
    </a>
    <a data-res="thunder" href="http://localhost:8000/download/Wallpaper2.jpg">
      下载桌面壁纸2
    </a>

    <script>
      const links = document.querySelectorAll('[data-res=thunder]');
      for (const link of links) {
        const base64 = btoa(`AA${link.href}ZZ`);
        const href = `thunder://${base64}`;
        link.href = href;
      }
    </script>
  </body>
</html>
```

---

⬅️ 上一篇：[jwt](/2026/12/05/duiyi/1747-interview-m06-006/) ｜ 下一篇：[跨域-代理](/2026/12/05/duiyi/1749-interview-m06-008/) ➡️ ｜ 返回模块 ｜ 所属合集
