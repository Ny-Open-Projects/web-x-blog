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

## 正文

### 一、适用前提的判断方法

接入新项目前只需确认一件事：**浏览器请求页面的地址**与 **Ajax 请求数据的地址**，协议、域名、端口三者是否一致。

- 一致（例如页面 `https://www.example.com/xxx`，接口 `https://www.example.com/api/xxx`）→ 生产环境**不跨域**，可以放心用代理；
- 不一致 → 生产环境本身就跨域，代理只解决开发期问题，还需 JSONP、CORS 等方案配合。

实际工作中，生产环境不跨域是大多数——所以代理能覆盖大部分场景。

### 二、为什么开发环境必然跨域

开发时不可能在生产服务器上写代码，页面跑在**前端开发服务器**上（例如 Vue CLI 的 `npm run serve`，托管在 `localhost:8080`）。而数据服务由**后端团队**提供，是另一个地址（后端也有自己的开发服务器，具体地址看公司文档）。

于是：页面来自 `localhost:8080`，Ajax 打向另一个主机名——协议/域名/端口只要有一项不同就是跨域。结果是：**部署到生产没问题，开发时却拿不到数据**。

### 三、代理的原理

让前端开发服务器针对特定请求（约定以 `/api` 开头）做**转发**：

```mermaid
flowchart LR
    A["浏览器<br/>localhost:8080"] -- "请求 /api/xxx" --> B["前端开发服务器<br/>(代理)"]
    B -- "改写目标地址转发" --> C["后端开发服务器"]
    C -- "数据" --> B
    B -- "数据" --> A
```

浏览器全程只和自己的开发服务器通信（同源），跨域被绕开。转发之所以可行，是因为**同源策略只作用于浏览器**——服务器之间的请求没有任何同源限制。

### 四、实战配置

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

## 本篇要点

- 判断口径：页面地址与接口地址的协议/域名/端口是否一致
- 开发期跨域源于"前端开发服务器 ≠ 后端数据服务"
- 代理原理：同源策略只管浏览器，服务器间转发无限制
- 配置：devServer.proxy 按 `/api` 前缀转发到 target
- 生产环境若真跨域 → JSONP / CORS

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

，下面分析解决跨域问题的其中一种方案，就是代理。 代理这种场景，它不适用于所有的场景，它适用于什么？ 它适用于生产环境不发生跨域，就是你开发完了之后，你部署到服务器了。 那么如果说部署到服务器，它没有任何的跨域问题，但是在开发环境里边会发生跨域问题，这种场景可以使用代理。
而对于前端开发者而言，很多时候都是这种场景，所以说使用代理已经可以解决大部分的跨域问题了。 但是有个前提条件，它的生产环境不发生跨域，但是开发环境发生跨域。 那如何来判断到底生产环境要不要发生跨域？ 以后，你到了公司，做一些就是上手工作之前，会给你简单的培训一下，告诉你，告诉这个公司它的服务器整个环境是什么样子。
那么你只需要关注浏览器请求页面是什么地址，然后呢请求数据就是用阿加克斯请求数据是什么地址，看这两个地址是不是一样的。 如果说是一样的，那么 OK 就不不发生跨域。 很多时候，开发服就是生产环境里边都不会发生跨域的。 你看第一张图，生产环境里边没有跨域，什么情况？
就是请求页面啊是这个地址，比方说淘宝啊首页是这个地址，其实不不关心后边的路径，路径随便无所谓。 反正就看前边儿，请求淘宝的就是协议域名和端口号是这么一个地址，然后，阿加克斯请求呢还是请求的是这种地址开头的，只不过后边路径呢是以API开头。 那么这两个路径是不发生跨域？ 他们的协议一样，主机名也一样，端口号也一样，在生产环境里边儿就真实的服务器里边儿，它是不发生跨域的。
但是这会造成一个什么问题？ 就是在开发的时候，它不开发的时候，你肯定不能在生产环境里边玩儿。 你只肯定要一个就是本地的服务器来玩儿。 那么开发环境的时候就会发生跨域。
那什么情况？ 就是的页面啊是这样的一个页面。 我这是的开发服务器？ 前端开发服务器。
比方说你用无优，是不是你 npm start 的时候，你用这个命令去打开？ npm run serve？ 用无优是不是运行这个命令？ 那么它这个时候会提示你，后边有启动完成之后，会告诉你的地址呢托管到这儿了。
八零？ 让你去访问这个地址来查看页面，这个就是开发服务器给你生成的地址。 你生你访问这个地址的时候，实际上访问的是你自己本机生成的开发服务器，这是要访问页面的地址。 那的阿加克斯？
但是阿加克斯这里边前端开发服务器它不可能给你提供阿加克斯服的就是数据服务。 的数据服务呢是由后端开发出来的，因此呢你的后端会给你提供另一个地址。 来请求数据，比方说请求新闻，请求商品。 那于是，你的阿迪克斯就会请求到另外一个地址，比方说是这么个地址。
后端，它也会有开发服务器，然后它地址呢跟前端的开发服务器就不一样。 那么你要去请求这个地址，当然具体请求什么地址，以后你看你公司的文档。 来请求拿获取数据，这样子是不是发生跨越了？ 主机名不一样，是不是发生跨越了？
这是非常常见的场景。 那这个时候，就会导致你在开发的你最后部署出来没问题，但是你开发的过程中你看不到效果，因为你拿不到这个数据，它有跨域问题。 那怎么办？ ，这个时候，你就可以使用代理来解决这个问题。
怎么来解决？ 非常简单，你只需要做一个简单的配置，让你的开发服务器，针对这种请求，就是以斜杠 API 的开始的请求，做一个转发就可以了。 那么这样子一来的话，你的浏览器。 请求页面这个地址，那你请求数据？
还是这个地址，还是通过这个地址去请求数据？ 只不过，请求数据的时候，你请求的是谁？ 你自己的开发服务器，这样子是不是可以消除跨域？ 那数据怎么来的？
当开发服务器发现你是以 API 开头的地址的时候，他会帮你进行转发，然后这个时候，他会给你改成这个地址，请求到后端开发服务器，就请求它，然后把这个数据拿到过后，然后再发给浏览器。 ，是这么一个过程，因为这个服的跨域问题是受同源策略的影响，同源策略只是作用于浏览器，它不会作用你的服务器。 其他程序呢是没有任何的同源策略的问题的，所以这里边可以正常的转发，没有任何问题？ 所以就解决了这个跨域问题。
那实际开发的时候，其实都做过。 其实这个事儿，我之前也不止一次的讲过，复习一下。 ，在实际的开发的时候，其实做一个简单的配置就行了。 那么这里就是一个典型的，比方说无右用无右做开发，那么做一个简单的配置，在无右咖啡的 JS 里边，你配置一下，配置开发服务器，让开发服务器开发服务器里边有很多配置，比方说配置的端口号，还有什么就是那个，甚至启动的时候做一些回调函数都可以做的。
只是，平时呢做开发服务器配置，只配置代理就可以了。 那么配置开发服务器，然后针对它的代理呢做一些配置。 怎么代理？ 给他写个代理规则，只要你的路径以斜杠 API 开头。
等具体情况的话，看你公司的文档。 通常情况下，就是数据请求呢一般都是以 API 开头。 以这个开头的话，那么我做一个代理。 当你请求我这个开发服务器的时候，比方说你这个东西请求过来了，以斜杠 API 开头，那么这个时候，我给你进行一个转发，转发到哪儿？
给他写个 target，转发到这儿。 ，于是，你这个地东西呢就会被改成这个东西，然后请求到后端开发服务器拿到结果过后，它再返前端服务器再返回给你。 那么这个前端开发服务器，现在呢就形成了一个代理，针对这样的一个请求进行代理？ 就完成了跨域问题的解决。
这种方案呢是没有任何副作用的，但是有个前提条件，就是你生产环境是不跨域的。 如果说你生产环境确实就是一个跨域场景，那这个方案，这样子光这样做肯定还不行。 因为你这是你现在开发服开发阶段没有跨域的，但是你最后部署出出去还是有问题，因为生产环境里边跨域。 那如果说生产环境里边都产生了跨域，该怎么解决？
那就是其他的解决办法了，比方说接成P，比方说CORS都是可以的。 后边详细。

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

⬅️ 上一篇：[同源策略](/2026/12/05/duiyi/1748-interview-m06-007/) ｜ 下一篇：[跨域-CORS](/2026/12/05/duiyi/1750-interview-m06-009/) ➡️ ｜ 返回模块 ｜ 所属合集
