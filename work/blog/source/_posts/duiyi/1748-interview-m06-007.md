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

## 正文

### 一、什么是源

源 = **协议 + 主机 + 端口**（URL 开头那三样；不写端口默认 80）。三个全相同 → 同源；有一个不同 → 跨源/跨域。

判例：

| 对比 | 结果 |
|---|---|
| 仅路径不同 | **同源**（路径不考虑） |
| 协议不同 | 跨域 |
| 端口不同 | 跨域 |
| 127.0.0.1 vs localhost | **跨域**（同一主机但写法不同） |
| www 前缀有无 | 跨域 |

### 二、页面的源 vs 加载的源

- **页面的源**：地址栏显示的源；
- **页面运行过程中加载的源**：页面里 link 的 CSS、外链 JS、图片、Ajax 请求各自的源。

二者不一致 = 跨源。所以 **Ajax 只是跨域问题的一种**——CSS/JS/图片链接同样可能跨域，只是限制宽松、平时感觉不到。

### 三、限制的严格程度

| 资源 | 限制 |
|---|---|
| CSS / JS / 图片链接 | 宽松，基本都能请求（细节限制平时无感） |
| **Ajax** | **最凶狠**——请求发出去了、服务器也响应了，**响应一到浏览器就禁止 JS 获取** |

### 四、实测

页面在百度源下 fetch 京东接口 → 没报错（京东服务器允许跨域）；fetch 淘宝 → 报错「请求已发出、已被浏览器拦截」。看到这类报错 = 跨域了，服务器没解决。平时说的跨域通常就是 **Ajax 跨域**。

### 五、解决与答题顺序

三种常见解决：**代理**（开发常用）、**CORS**（常用）、**JSONP**（过去常用，限制多）——面试问「跨域解决办法」至少答这三个。本质都是**让浏览器知道：跨域了没事，服务器允许，自家人不拦截**。

「聊聊同源策略」答题顺序：①源是什么（三要素）②同源策略定义（页面源 vs 加载源）③Ajax 限制最狠（发出/响应/拦截）④三种解决办法及各自特点。

## 本篇要点

- 源 = **协议+主机+端口**；127.0.0.1 ≠ localhost
- 跨域只在**浏览器**产生（桌面/移动原生应用没有）
- 页面源 vs **加载的源**（CSS/JS/图片/Ajax）
- Ajax 限制最狠：响应到达即被禁止读取
- 解决三法：**代理 / CORS / JSONP**

## 实录原文

> 以下为净化后的课堂实录，保留全部原始细节，供对照阅读。

好了，本篇，来聊一聊浏览器的一个重要的安全策略，叫做同源策略。 平时说的跨域问题，其实就是因为同源策略造成的。 所以说，因为这个同源策略呢是浏览器的策略，所以说跨域问题呢也只有在浏览器的环境里边才会产生。 如果说你些一些桌面应用程序，比方说你像桌面上安装的QQ，那像这种东西，它就不会产生任何的跨域问题，因为它不是浏览器？
比方说你将来开发一些手机端的 App 应用，那么像这种东西，它也不会产生跨域。 跨域呢是浏览器产生的，所以说只有在浏览器范围里边儿才会有跨域问题。 这个要一定要记住。 那为什么要会产生跨域？
是因为浏览器它有从同源策略。 那么本篇呢就在学习浏览器同源策略，它到底是一个什么样的东西？ 那么至于浏览器它为什么要去设置这个浏览策同源策略？ 将来有机会的话，我开一节课来讲，因为那一块呢可能会。
讲的比较多，比较深。
## 最后，就来了解浏览器的同源策略到底是什么
那么，首先，就要了解源到底是什么，同源？ 同一个源，那个源到底是啥？ 其实非常简单，源的话就三个东西，一个是协议，一个是主机，一个是端口？ 平时写 URL 地址里边最开始写的不就是协议吗？
然后是主机？
然后是这种端口号，没有写端口号的话就是默认的，比方说八零 如果这三个东西都相等，那么就认为它是同源的
如果说这三个东西有一个不同，就认为它是不同源，就称之为跨源或者是跨域。 说的跨域跟跨源是一个意思。 这平时说的话，比较倾向于说这个跨域比相比方说举一些例子。 这里有两个圆，看它们到底是不是同源？
## 首先第一个圆呢和第二个圆，它们是不是同源？
它们只有路径不一样？ 路径完全不考虑，只看。 协议相同，主机名相同，端口号默认都是八零相同，于是它们就同源。 那下边的？
看看一下不同源的。 你看这个协议不一样？ 不同源。 第三个，端口号不一样，不同源。
然后第四个，主机名不一样，也就是说那个幺二七点零点幺和那个 localhost 不是同一个主机吗？
是同一个主机，但它们写出来不一样，那也是不同源，也是跨源的。 ，那么这里，就是最后一个，就是也是主机名不一样？ 一个是三w点百度点com，只要有一点儿不同的不行。 那么它也是不同源，这就是同源的概念。
那么了解了源的概念过后，再来看同源策略它到底是怎么回事儿。 那么下边有一段话，这段话呢可能比较抽象，我慢慢解释。 同源策略是啥意思？ 如果说一个页面的源和页面运行过程中加载的源，它们不一致。
他们跨源了，那么出于安全考虑，浏览器会对这些资源呢做一些限制。 啥意思？
## 首先来看什么叫页面的源
页面的源非常简单，就是你打开一个页面，这个地址栏上它显示的源就是页面的源，非常简单？ 那什么叫页面运行过程中加载的源？ 这啥意思？ 是你渲染一个页面，页面中是不是有很多资源？
比方说音频、图片。 还有什么？ 还有一些 CSS 外部的 CSS 连接？ 还有 JS 的链接，是这些都是外部资源加载的源。
那么这些源，如果说跟页面的源不一致，就产生了跨源。 所以，很多时候，觉得跨域问题，好像就只有 Ajax 会产生。 Ajax ，只是跨域问题的一种，其他的地方呢也会产生跨域问题。 只不过，再慢慢的解释吧。
一个是比方说像这里这个页面中有一些 link 元素？ link 的去链接了一些 CSS，你看这些 CSS。 ，如果说是这样的一个地址，那么它的源呢就跟的浏页面的源是不一致的，这有什么？ 这有跨域问题。
那这里 JS，你看这里也是链接了一个外部的 JS，这个 JS 如果说它的源跟的页面的源不一致，它也会产生跨域问题。 那比方说图片，图片这里也是一样，也有跨域问题。 那么比较常见的就是阿加克斯，阿加克斯，比方说你淘宝去请求了京东的一个接口，那么这个时候呢就会产生一个跨域问题。 浏览器会对这些跨域的地方，都做出一些限制，只不过，对每一种资源，它限制的，严格程度不一样。
比方说像对一些对这些 CSS 的链接、 JS 的链接、图片链接，它就比较宽松一点，你基本上都可以请求得到。 ，只不过，它的限制，现在不去单独去讲这种，它是有一点点不一样的地方。 不过平时感觉不到，觉得都可以访问。
## 重点研究的是这个阿特克斯
就是你在页面的运行过程中，你用阿杰克斯去请求的地址跟页面的地址它不一样。 那么这个时候，它限制的是非常凶狠的。 那它到底是怎么限制的？ 下面分析面这张图。
比方说淘宝的请求过程中去请求了京东，去请求了京东。 那么这个时候，有没有发出请求？ 它实际上有发出请求，服务器呢也有响应。 但是响应一旦到了浏览器，浏览器马上给你禁止了，不准你js。
在获取到这个响应，那么这就是它的策略，不允许阿加克斯访问跨域资源。 比方说，我举个例子，我现在呢去百度，百度的现在目前的源是什么？ 目前页面的源是什么？ 是不是百度？
页面的源是只看这个地址。
接下来，我去请求用face啊去请求那个京东，或者请求淘淘宝吧
试一下京东，你看，它这里没有报错，没有报错说明什么？ 说明京东它是允许跨域的。 这个没想到，这个确实没想到。
然后，再去请求淘宝吧
你看是不是发发生了问题？ 它给你报了一个错，请求发出了，然后呢请求回来了，但是浏览器禁止你继续操作，也就你获取不到这个请求结果，于是发生了这样一个错误。 如果说将来你看到这样的一个错误，类似于这样说，巴拉说了一大堆。 那么就是他说了，就是现在发生跨域了！
你的服务器那边跨域有没有去解决这个跨域问题？ 所以说导致了这个错误，它不允许你继续访问了，就这么个意思。 凡是看到出个错误，说明呢发生了跨域问题？ ，由于呢浏览器对阿加克斯的限制是非常凶狠的，非常暴力的，就不准不准你访问。
那么所以说平时说的跨域问题，通常呢都指的是阿加克斯这一块发生的跨域。 ，实际上，真实的跨域呢还可以存在于别的地方，但是，平时说的就说的是阿加克斯。 那么这个跨域问题产生了，但是有的时候，确实需要跨域去访问资源。 那么这个时候怎么办？
就需要解决跨域问题。 通常的解决的方式呢有这么三种，一种是代理，非常常见的，使用无又去开发一个程序？ 应用程序是不是都要去配置一下请求接口那一块的代理？ 之前做那个人博客项目，是不是也这样做的？
然后，CORS也是比较常用的，这个可能没学习过，之后再进行
然后，JSP这个呢是过去比较常用的，在现在呢基本上很少使用了，它有很多的限制。 不过，作为过去的一种常用方式，可能面试题里面也会出现。 他会问你，跨域问题有哪些常见的解决办法？ 那么你都要把这至少要回答出这三个，把这三个回答出来就OK了。
其实还有一些别的解决办法，那些解决办法，由于太过于古老，而而且限制。 和问题特别多，所以说就不过多去涉及了。 其实无论你使用哪一种方式，都是要让浏览器知道。 虽然说我跨域了，跨域了没事儿，但是，都是自家人。
服务器那边也允许我跨域，就刚像刚才京东那样子？ 我去请求京东，它没有发生跨域问题，说明服务器允许跨域。 那么都是自己人了，所以说就不要拦截了，是这么个意思。 这三种方式，后边单独的去开课来进行。
本篇，就学习。 同源策略，有的时候面试题会直接问你说：“你来聊一聊同源策略吧。 ”那你怎么去聊？
## 首先你要聊源到底是什么东西，就这三个加起来？
什么叫同源？ 什么叫跨跨源跨域？
然后，你再聊同源策略是什么样的一种和策略？
就是页面的源和页面运行过程中的加载的源它不一致，那就发发生了跨域。 那么这个时候，浏览器会做出一些限制。 只不过它限制的最严重的呢是阿迪克斯。 所以说，你聊一聊阿加克斯是怎么限制的？
它不允许你访问跨域资源？
然后再聊一聊解决办法有哪些？
三种代理、CORS和JSONP。 那么这三种，后边有单独的课，来详详细的。
然后你再把你可以继续说，如果说你觉得它允许你，让继续说一下这个每一个方式有什么样的一个特点，那么你就可以用后边课的知识，给他详细的阐述
OK，这就是同源策略。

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

⬅️ 上一篇：[jwt](/2026/12/05/duiyi/1747-interview-m06-006/) ｜ 下一篇：[跨域-代理](/2026/12/05/duiyi/1749-interview-m06-008/) ➡️ ｜ 返回模块 ｜ 所属合集
