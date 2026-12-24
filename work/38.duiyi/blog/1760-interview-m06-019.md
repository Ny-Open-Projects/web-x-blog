---
disableNunjucks: true
title: "网络性能优化"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "06 网络"]
---

# 网络性能优化
> **合集**：笔面试专题 ｜ **模块**：06 网络 ｜ **阅读**：约 19 分钟 ｜ **篇目**：1760 / 2037

**导语**：网络性能优化方案总览。目标两个方向：**让传输更快**或**让部分东西干脆不传**。本篇汇总七大手段——打包体积优化、多目标打包、GZIP、CDN、HTTP/2、雪碧图、defer/async/prefetch/preload/多域名——细节分散在各专题课，此处立全景图。

## 本篇路线

- 优化打包体积：压缩混淆减重 → GZIP 再压（传输体积 ≠ 打包体积）
- 多目标打包：兼容代码只为低版本浏览器买单（modern 命令）
- CDN：就近访问 + 分担源站 + 长缓存；公共 CDN 还有**跨站缓存**红利
- HTTP/2 与雪碧图的多米诺：HTTP2 免雪碧图；兼容旧浏览器仍需
- 加载时机三件套：defer/async、prefetch/preload、多静态资源域破六连接限制

## 一、打包体积：压缩与多目标

**第一优先级永远是减体积**：构建工具自动完成代码压缩（去换行/空格）、混淆（长变量名变短）——一条 npm run build 的事。传输层再叠 **GZIP**：原理是"不存原文，存字符+出现位置"（ASCII 字符一字节 vs 记位置几个数字），浏览器自动解压。打包 500KB 的 JS 传输可能只要一百多 KB——**打包体积与传输体积是两回事**。这些多由**运维**在部署时完成。

**多目标打包**：体积大很大程度是**兼容性代码**撑的（Babel 降级 + Promise 之类 API polyfill），而高版本浏览器根本不需要。Vue CLI 的 **modern 模式**一次产出两份：旧浏览器版 + 现代浏览器版（后者省掉全部兼容代码）。

## 二、CDN：就近 + 分担 + 缓存

问题：全世界都打一台源服务器，带宽被打满、响应不及时。**CDN = 在世界各地部署边缘服务器**：用户按**就近原则**从最近的 CDN 拿资源（路径更短 + 分担源站压力）；CDN 定期从源站同步内容（代价：源站更新后有一段同步延迟）。CDN 通常自带**长缓存**（静态资源十年不变），用户首次之后全走浏览器缓存。**公共 CDN（如 bootcdn）的隐藏福利——跨站缓存**：用户在别的网站已经下载过同一份 Vue/jQuery/Echarts，到你的网站直接命中缓存，连下载都省了。

## 三、HTTP/2 与雪碧图的联动

**HTTP/2**（运维开启，需浏览器支持）：**多路复用 + 头部压缩**——外部资源多的页面（几百张图、十几个 JS）响应时间大幅缩短。**雪碧图**：HTTP/1.1 下 1000 张 1KB 的小图 = 1000 次请求（每次都有 TCP 握手挥手开销），合成一张雪碧图只传一个文件——总量差不多甚至更大（透明通道），但**快在请求数而非字节数**。多米诺：**上了 HTTP/2 就可以不用雪碧图**（1000 个文件与 1 个文件一样快）；但要**兼容旧浏览器（HTTP/1.1）就还得用**——所以雪碧图还会存在很久。

## 四、加载时机与多域名

- **defer / async**：让 JS 尽早加载且不阻塞 DOM 解析——**加载速度没变，只是加载时机提前**，用户感知更快；
- **prefetch**：页面**空闲时预下载其他页面**可能用到的资源（逛首页时偷偷下好新闻页的资源）；**preload**：预下载**本页**必要资源（图/CSS/JS）——两者区别是面试常客；
- **多静态资源域**：HTTP/1.1 下浏览器**对同一域名最多开 6 个 TCP 连接**（连接内请求必须按序），资源一多排队就慢。**限制按域名算**——把静态资源分散到多个域名（如 img.xxx.com），连接数立刻翻倍并行下载（DevTools 的 Connection ID 相同即同一 TCP 连接，可现场观察）。同样是运维的活。

## 常见疑问

- **网络性能优化的两个方向是什么？** 让传输更快、让部分东西干脆不传；第一优先级永远是减体积——打包体积和传输体积是两回事，GZIP 压缩的是后者。
- **CDN 的作用是什么？** 在世界各地部署边缘服务器，就近原则让资源从离用户最近的节点返回；还能分担源站压力、做长缓存和跨站缓存——三合一收益。
- **HTTP/2 和雪碧图有什么联动？** HTTP/2 多路复用让小文件请求不再昂贵，雪碧图（合并小图减少请求）的必要性下降——技术演进会改变优化策略的适用性。
- **加载时机和多域名怎么考虑？** 关键资源用 preload 尽早加载、非关键延迟加载；多域名能突破连接数限制但增多 DNS 开销，HTTP/2 下反而倾向单域名——要按协议选择。

## 本篇要点

- 七大手段全景：**压缩混淆 / GZIP / 多目标打包（modern）/ CDN / HTTP2 / 雪碧图 / defer-async-prefetch-preload-多域名**
- **打包体积 ≠ 传输体积**；GZIP 的本质是"字符 + 位置表"；这些多是**运维**的活
- **CDN 三利**：就近、分担源站、长缓存；**公共 CDN 跨站缓存**（通用库白嫖别人的下载）
- **HTTP/2（多路复用+头压缩）→ 雪碧图可退役**；兼容 HTTP/1.1 仍需；**6 连接限制按域名计**——多域名破限
- prefetch（别的页面）/preload（本页面）之别是高频面试点

## 配套源码

> 以下代码来自与本文对应的课堂实战资料仓库，可直接复制运行。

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

⬅️ 上一篇：[XSS攻击](/2026/12/05/duiyi/1759-interview-m06-018/) ｜ 下一篇：[断点续传](/2026/12/05/duiyi/1761-interview-m06-020/) ➡️ ｜ 返回模块 ｜ 所属合集
