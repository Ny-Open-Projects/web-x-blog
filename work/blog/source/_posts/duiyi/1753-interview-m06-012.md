---
disableNunjucks: true
title: "输入url地址后"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "06 网络"]
---

# 输入url地址后
> **合集**：笔面试专题 ｜ **模块**：06 网络 ｜ **阅读**：约 18 分钟 ｜ **篇目**：1753 / 2037

**导语**：经典中的经典——「在地址栏输入 URL 按下回车后发生了什么」。这道题的答案深度上不封顶（可以讲三天三夜），但面试不这么考。本篇给出**难度适中、能把其他面试者按在地上摩擦**的完整流程：URL 补全与编码 → 缓存 → DNS → TCP/SSL 握手 → 发请求 → 状态码与 Content-Type → DOM/CSS/渲染树 → reflow/repaint。先建框架，细节由后续各专题课逐一填满。

## 本篇路线

- 第一步：协议端口自动补全；非网址关键字走默认搜索引擎；URL 编码（非 ASCII 必须）
- 第二步：查本地 HTTP 缓存；DNS 解析把域名翻译成 IP（网络层靠 IP 通信）
- 第三步：TCP 三次握手建通道；HTTPS 再做 SSL 握手建加密信道（HTTP2 在握手中协商）
- 发送请求与响应：cookie 附带、状态码分支、Content-Type 决定解析方式
- 渲染流程：DOM 树 + CSSOM → 渲染树 → reflow（回流/重排）→ repaint（重绘）；DOMContentLoaded 与 load

## 一、URL 的整理：补全、搜索与编码

**第一步，自动补全协议与端口**：输入 baidu.com 回车，浏览器补全协议（http 或 https，补哪个有细则，不必深究）与端口——http 默认 80、https 默认 443。若输入的不是网址而是**关键字**，则按浏览器配置的默认搜索引擎发起搜索。**第二步，URL 编码**：URL 中不能出现非 ASCII 字符（只允许数字、字母和常见英文符号），地址栏里的中文实际已被编码成 %XX 形式；也可以用 JS 手动编码。

## 二、缓存与 DNS：找资源、找主机

**第三步，查找本地缓存**：有些响应服务器会要求浏览器缓存（缓存协议单独一节课），浏览器查本地缓存文件——命中且未过期就不发请求。注意：**页面地址一般不缓存**，缓存的多是静态资源。**第四步，DNS 解析**：域名不能直接用于网络通信——五层协议里网络层靠 **IP 地址**寻址路由，域名只是应用层层面的好记名字。所以必须先把域名"翻译"成 IP，这个过程就是 DNS 解析（细节单独一节课）。

## 三、建立连接：TCP 三次握手与 SSL 握手

拿到 IP 后还不能立刻发 HTTP 请求——**HTTP 建立在 TCP 之上**，TCP 要求通信前先建立连接通道。类比打电话：先拨号，"喂，听得到吗？""听得到。""我也听得到。"——通道才真正建立。这就是 **TCP 三次握手**（单独一节课）。若使用 **HTTPS**，通道之上还要做 **SSL 握手建立加密信道**。层次关系记清楚：

```text
HTTPS：HTTP → SSL → TCP      （多了 SSL 一层）
HTTP ：HTTP →    → TCP
```

SSL 握手时还会顺带协商 HTTP 协议版本——**HTTP2 强制要求 HTTPS**，所以握手消息里会确认"用的 HTTP2 吗"，之后请求报文格式随版本略有区别。

## 四、发请求与处理响应

一切就绪后浏览器**决定附带哪些 cookie**（cookie 命中规则，学过）、**设置好请求头**（含默认字段、协议版本、cookie），发出 GET 请求。服务器处理后返回完整 HTTP 报文（响应头 + 响应体）。浏览器拿到响应：

1. **决定 TCP 连接是否关闭**：由协议版本与响应头的 `Content-Length` 字段共同决定——类比打电话"你说完了吗？我说完了，挂了"就是四次挥手关闭；HTTP1.1 通常先保留连接一会儿；
2. **按状态码分支**：200 正常处理；403 被拒绝、404 不存在则展示错误页；301/302 重定向则按响应头跳转；
3. **按 Content-Type 决定解析方式**：这个字段告诉浏览器响应体"到底是个啥"——text/html（UTF-8）按页面解析、image/png 按图片显示、text/css 按 CSS 处理。**浏览器不是"因为它看起来是图片"就按图片显示，而是听 Content-Type 的**。

## 五、解析与渲染：从 HTML 到屏幕

响应体是 HTML 时，**从上到下解析**：中途遇到 link/image/script 等外部资源就**再次发起请求**——这就是为什么明明只输入了一个地址，Network 里却出现几十个请求。解析过程中：

- **生成 DOM 树**（根节点 html；JS 里 getElementById 拿到的对象就是树上的节点）；
- 遇到 CSS **同时生成 CSS 规则树**（CSSOM，简称松树）；
- **边生成边合并**出**渲染树**（不等两棵树都完成）；
- 渲染树就绪后**计算每个节点的位置与大小**——这一步叫 **reflow（回流/重排）**；
- 最后把绘制信息交给 **GPU 绘制到屏幕**——这一步叫 **repaint（重绘）**。

解析过程中还会触发两个关键事件：**DOM 树解析完成 → DOMContentLoaded**；**所有外部资源（CSS、图片等）加载完成 → load**。整道题答到这个粒度大约七八分钟，足够把同场竞技者甩开。不要背，按流程理解，用自己的语言描述出七八成就是高分。本篇涉及的 TCP 握手、HTTPS、HTTP2、缓存、DNS 等每个细节都另有专题课，此处先立骨架。

## 本篇要点

- 前置四步：**补全协议端口（80/443）→ 关键字走搜索引擎 → URL 编码（非 ASCII 必须编码）→ 查本地缓存（页面一般不缓存）**
- **DNS 把域名翻译成 IP**——网络层靠 IP 通信；HTTP 之下是 TCP，先**三次握手**建通道；HTTPS 多一层 SSL，**握手建加密信道并顺带协商 HTTP2**
- 响应处理三看：**Content-Length/版本决定 TCP 关不关（四次挥手）**；**状态码分支**（200/301/302/403/404）；**Content-Type 决定按什么解析**
- 渲染链路：**DOM 树 + CSSOM → 渲染树 → reflow 算位置大小 → repaint GPU 绘制**；外部资源解析中再请求
- 两个事件：**DOMContentLoaded（DOM 树完成）先于 load（全部资源完成）**；答题讲流程不背细节，七八成即高分

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-network-master/frontend-interview-network-master/10. 跨域-JSONP/index.html`**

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
    <button>点击获取用户</button>
    <script>
      function callback(resp) {
        console.log(resp);
      }

      function request(url) {
        const script = document.createElement('script');
        script.src = url;
        script.onload = function () {
          script.remove();
        };
        document.body.appendChild(script);
      }

      document.querySelector('button').onclick = function () {
        request('http://localhost:8000/api/user');
      };
    </script>
  </body>
</html>
```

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

⬅️ 上一篇：[文件上传](/2026/12/05/duiyi/1752-interview-m06-011/) ｜ 下一篇：[文件下载](/2026/12/05/duiyi/1754-interview-m06-013/) ➡️ ｜ 返回模块 ｜ 所属合集
