---
disableNunjucks: true
title: "域名和DNS"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "06 网络"]
---

# 域名和DNS
> **合集**：笔面试专题 ｜ **模块**：06 网络 ｜ **阅读**：约 18 分钟 ｜ **篇目**：1762 / 2037

**导语**：网络篇——域名与 DNS。面试题问法固定：「域名解析的过程」——答**六个步骤 + 高速缓存**即满分。本篇先补齐域名分类、解析配置等背景，再从头到尾走一遍完整解析链路。

## 本篇路线

- 域名的作用：帮人记忆；网络传输认 IP 不认域名，所以必须有 DNS
- 域名层级：根域名（末尾省略的点）→ 顶级域名 → 二级域名（买的就是它）→ 三四级免费自定义
- DNS 服务器三类 + 本地域名服务器：根/顶级/权限各记什么
- 解析配置：A 记录、泛域名解析、CNAME
- 完整解析六步 + 高速缓存

## 一、域名与 DNS 的逻辑关系

域名的作用是**帮助人类记忆网站地址**——IP 是四个十进制数，不好记。但**网络传输只认 IP**（五层协议第三层网络层的 IP 协议要求传 IP），域名帮了记忆却帮不了传输，所以必须有东西把域名**翻译**成 IP——这就是 **DNS 服务器（域名解析服务器）**，翻译过程叫**域名解析**。

## 二、域名层级

- **根域名**：完整写法末尾有个点（如 `www.baidu.com.`），一般省略——像根目录一样的"根"；
- **顶级域名**：.com（公司）、.cn（中国）、.net 等。**不是所有顶级域名都能买**：.org（非营利组织）需申请，国家域名（.us 等）表示归属；
- **二级域名**：baidu.com 里的 baidu——**通常买的就是它**（几十到几百元/年，很便宜）。互联网早期有门"发财生意"：抢注短域名、明星拼音域名，等人上门回购。部分可组合：com.cn 里顶级是 .cn、二级是 .com（表示中国的公司）；京东、淘宝的域名都是二级域名；
- **三级/四级域名**：买了二级域名后**免费自定义**，如 mail.duyiedu.com 与 abc.duyiedu.com 可解析到不同 IP。教育机构（如 pku.edu.cn）买的是三级——因为 .edu 是国家认证的顶级段。

## 三、DNS 服务器的分类（答题口径：三种）

全世界认可的三类 + 实际会用到的**本地域名服务器**（不属正式分类，答题说三种）：

| 服务器 | 记录什么 |
|---|---|
| 根域名服务器 | **不记最终 IP**，只记**各顶级域名服务器的 IP**（全球约三百多台，主要集中在美国，分布不均——国内首次访问解析路径长、偏慢） |
| 顶级域名服务器 | 记录其下**二级域名对应的权限域名服务器 IP**（部分能记到三级） |
| 权限（权威）域名服务器 | **三级、四级域名全知道**，持有最终 IP；它也不知道则解析失败 |
| 本地域名服务器 | 局部小范围使用（如学校机房自建，屏蔽不让你访问的站点；家庭里通常就是**路由器**充当，电脑网络设置里自动配置的 DNS 多半指向它） |

## 四、解析配置：买了域名还要配

买了域名不解析照样用不了——去域名提供商控制台配置**解析记录**：**A 记录**把域名指向 IP（主机记录填 @ 表示不带三级前缀的裸域名）；**泛域名解析**用 * 把**所有**三级域名都指到同一 IP；**CNAME 记录**解析到的不是 IP 而是另一个域名（再由那个域名去查 IP）。国内解析还需**实名认证**。

## 五、完整解析流程（面试题答案）

以首次访问 mail.duyiedu.com 为例，六个步骤：

1. **查本机 hosts 文件**（Windows 在 C:\Windows\System32\drivers\etc\hosts）——有记录直接用，没有才继续。实验：往 hosts 写 `127.0.0.1 www.sina.com` 后，访问 www.sina.com 就到了本机服务；localhost 能访问本机也是同理；
2. **问本地域名服务器**（配置的那个，通常是路由器）：知道就直接给 IP，流程结束；
3. 本地服务器**问根域名服务器**：根不记最终 IP，返回**对应顶级域名服务器（.com）的 IP**——"你问它"；
4. **问顶级域名服务器**：它最多记到二级，返回**权限域名服务器的 IP**；
5. **问权限域名服务器**：三级四级全知道 → 返回最终 IP；**它也不知道则解析失败**；
6. IP 一路传回，**本机拿 IP 访问真实服务器**。

## 六、高速缓存

真实世界不会每次都跑完整流程——**上述每个节点都可能设高速缓存**：首次走全流程，之后本机缓存直接命中；本机过期了，上游节点的缓存还能命中。缓存让解析更快、查询节点更少。答题时在六步后补上这句即满分。

## 本篇要点

- **域名给人记，IP 给网传**；DNS 负责翻译；解析配置（A/CNAME/泛域名）是买域名后的必做动作
- 层级：**根（末尾的点）→ 顶级 → 二级（购买项）→ 三四级（免费自定义）**；.org/.edu 等特殊段需资质
- DNS 服务器**答题说三种**：根（记顶级服务器 IP）、顶级（记权限服务器 IP）、权限（记最终 IP）；外加实战中的**本地域名服务器**（常为路由器）
- 解析六步：**hosts → 本地 DNS → 根 → 顶级 → 权限 → 拿 IP 访问**；任何一步命中即短路返回
- **各节点高速缓存**加速重复解析；hosts 文件可本地劫持域名（127.0.0.1 实验）

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

**`frontend-interview-network-master/frontend-interview-network-master/25. WebSocket实战/2.html`**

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
    <script src="https://cdn.bootcdn.net/ajax/libs/socket.io/4.1.3/socket.io.min.js"></script>
    <script>
      var socket = io('ws://localhost:9528');

      socket.on('$updateUser', (users) => {
        console.log(`事件 $updateUser 触发了！`, users);
      });

      socket.on('$name', (name) => {
        console.log(`事件 $name 触发了！`, name);
      });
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

---

⬅️ 上一篇：[断点续传](/2026/12/05/duiyi/1761-interview-m06-020/) ｜ 下一篇：[SSL、TLS、HTTPS](/2026/12/05/duiyi/1763-interview-m06-022/) ➡️ ｜ 返回模块 ｜ 所属合集
