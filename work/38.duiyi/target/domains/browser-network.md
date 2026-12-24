# 浏览器原理与网络协议：渲染管线、HTTP、鉴权与缓存

> 共 18 篇实录 ｜ [返回首页](../README.md)

前端代码跑在浏览器里，请求走的是网络，所以两个「环境本身」必须当成知识来学。浏览器侧的主线是**渲染管线**：解析 HTML 构建 DOM，解析 CSS 构建 CSSOM，两者合成渲染树，再经过布局（Layout）、绘制（Paint）、合成（Composite）输出到屏幕。重排（reflow）与重绘（repaint）的开销差异、script 标签为什么会阻塞解析、async/defer 的区别，都能在这条管线上找到确定的位置。

网络侧的主线是 **HTTP 的演进**：HTTP/1.1 的队头阻塞与 keep-alive、HTTPS 的 TLS 握手与证书校验、HTTP/2 的二进制分帧与多路复用、强缓存（Expires/Cache-Control）与协商缓存（Last-Modified/ETag）的两级策略。缓存是「每次刷新页面都发生」的过程，把两级缓存的判定顺序画成流程图，八股题就变成了工程常识。

鉴权部分覆盖 Cookie/Session、Token 与 JWT、OAuth2 的四种授权模式（重点是授权码模式）以及跨域问题：同源策略限制什么、CORS 的简单请求与预检请求（OPTIONS）如何判定、JSONP 为什么是历史方案。这些内容与安全议题（XSS/CSRF 的成因与防御）天然连在一起，合集里都有对应精讲。

浏览器还提供了一套事件与生命周期机制：事件捕获-目标-冒泡三阶段与事件委托、DOMContentLoaded 与 load 的时序、页面可见性 API。这部分与 JavaScript 域的异步主题互为表里——一边讲机制，一边讲语言层面的使用。

## 精选必读（入门先看这 6 篇）

- [概述](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/08%20%E7%BD%91%E7%BB%9C%E5%92%8Cgit%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC/01.%20%E6%A6%82%E8%BF%B0.md)（08 网络和git学习指导）
- [基本概念-客户端和服务器](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/08%20%E7%BD%91%E7%BB%9C%E5%92%8Cgit%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC/02.%20%E5%9F%BA%E6%9C%AC%E6%A6%82%E5%BF%B5-%E5%AE%A2%E6%88%B7%E7%AB%AF%E5%92%8C%E6%9C%8D%E5%8A%A1%E5%99%A8.md)（08 网络和git学习指导）
- [基本概念-url](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/08%20%E7%BD%91%E7%BB%9C%E5%92%8Cgit%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC/03.%20%E5%9F%BA%E6%9C%AC%E6%A6%82%E5%BF%B5-url.md)（08 网络和git学习指导）
- [PostMan安装和使用](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/08%20%E7%BD%91%E7%BB%9C%E5%92%8Cgit%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC/04.%20PostMan%E5%AE%89%E8%A3%85%E5%92%8C%E4%BD%BF%E7%94%A8.md)（08 网络和git学习指导）
- [基本概念-http-part1](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/08%20%E7%BD%91%E7%BB%9C%E5%92%8Cgit%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC/05.%20%E5%9F%BA%E6%9C%AC%E6%A6%82%E5%BF%B5-http-part1.md)（08 网络和git学习指导）
- [基本概念-http-part2](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/08%20%E7%BD%91%E7%BB%9C%E5%92%8Cgit%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC/06.%20%E5%9F%BA%E6%9C%AC%E6%A6%82%E5%BF%B5-http-part2.md)（08 网络和git学习指导）

## 学习路径

```mermaid
flowchart LR
    A["输入 URL 之后"] --> B["DNS / TCP / TLS"]
    B --> C["HTTP 报文与方法"]
    C --> D["强缓存与协商缓存"]
    D --> E["解析与渲染管线"]
    E --> F["重排重绘与合成"]
    F --> G["同源策略与 CORS"]
    G --> H["Cookie / Token / OAuth2"]
```

## 知识全景

```mermaid
mindmap
  root((浏览器与网络))
    网络
      HTTP 方法与状态码
      HTTPS 握手
      HTTP/2 多路复用
      强缓存与协商缓存
    渲染
      DOM 与 CSSOM
      渲染树
      回流与重绘
      script async defer
    安全
      同源策略
      XSS 与 CSRF
      CORS 预检
      JWT
    鉴权
      Cookie Session
      Token
      OAuth2 授权码
    事件
      捕获与冒泡
      事件委托
      页面生命周期
```

## 代表性示例（http，可直接运行）

```http
# 一次完整的协商缓存往返（浏览器第二次请求同一资源）

# ── 第一次响应（服务器）──────────────────────────────
HTTP/1.1 200 OK
Cache-Control: no-cache          # 每次都需向服务器验证
ETag: "abc123"                   # 资源指纹
Content-Type: text/css

body { color: #333; }

# ── 第二次请求（浏览器带上指纹）──────────────────────
GET /style.css HTTP/1.1
If-None-Match: "abc123"

# ── 资源未变：服务器返回 304，无响应体 ────────────────
HTTP/1.1 304 Not Modified
ETag: "abc123"

# 判定顺序：先查内存/磁盘缓存是否过期（强缓存），
# 过期后再发 If-None-Match / If-Modified-Since 做协商；
# 304 则复用本地副本，200 则替换并更新指纹。
```

## 学完本合集，你应该能回答

1. 从输入 URL 到页面呈现，中间经过哪些阶段？
2. 强缓存与协商缓存的判定顺序？ETag 与 Last-Modified 谁优先？
3. 浏览器哪些操作会触发重排，哪些只触发重绘？
4. CORS 预检请求在什么条件下触发？
5. JWT 存在哪里各有什么风险（localStorage vs Cookie）？
6. OAuth2 授权码模式为什么要中间换一次 code？

## 合集目录

### 08 网络和git学习指导（13 篇）

- [概述](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/08%20%E7%BD%91%E7%BB%9C%E5%92%8Cgit%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC/01.%20%E6%A6%82%E8%BF%B0.md)
- [基本概念-客户端和服务器](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/08%20%E7%BD%91%E7%BB%9C%E5%92%8Cgit%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC/02.%20%E5%9F%BA%E6%9C%AC%E6%A6%82%E5%BF%B5-%E5%AE%A2%E6%88%B7%E7%AB%AF%E5%92%8C%E6%9C%8D%E5%8A%A1%E5%99%A8.md)
- [基本概念-url](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/08%20%E7%BD%91%E7%BB%9C%E5%92%8Cgit%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC/03.%20%E5%9F%BA%E6%9C%AC%E6%A6%82%E5%BF%B5-url.md)
- [PostMan安装和使用](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/08%20%E7%BD%91%E7%BB%9C%E5%92%8Cgit%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC/04.%20PostMan%E5%AE%89%E8%A3%85%E5%92%8C%E4%BD%BF%E7%94%A8.md)
- [基本概念-http-part1](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/08%20%E7%BD%91%E7%BB%9C%E5%92%8Cgit%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC/05.%20%E5%9F%BA%E6%9C%AC%E6%A6%82%E5%BF%B5-http-part1.md)
- [基本概念-http-part2](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/08%20%E7%BD%91%E7%BB%9C%E5%92%8Cgit%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC/06.%20%E5%9F%BA%E6%9C%AC%E6%A6%82%E5%BF%B5-http-part2.md)
- [关于 Apifox 的使用](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/08%20%E7%BD%91%E7%BB%9C%E5%92%8Cgit%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC/07.%E5%85%B3%E4%BA%8E%20Apifox%20%E7%9A%84%E4%BD%BF%E7%94%A8.md)
- [浏览器页面处理流程](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/08%20%E7%BD%91%E7%BB%9C%E5%92%8Cgit%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC/08.%20%E6%B5%8F%E8%A7%88%E5%99%A8%E9%A1%B5%E9%9D%A2%E5%A4%84%E7%90%86%E6%B5%81%E7%A8%8B.md)
- [AJAX](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/08%20%E7%BD%91%E7%BB%9C%E5%92%8Cgit%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC/09.%20AJAX.md)
- [聊天机器人-接口封装](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/08%20%E7%BD%91%E7%BB%9C%E5%92%8Cgit%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC/10.%20%E8%81%8A%E5%A4%A9%E6%9C%BA%E5%99%A8%E4%BA%BA-%E6%8E%A5%E5%8F%A3%E5%B0%81%E8%A3%85.md)
- [聊天机器人-登录和注册](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/08%20%E7%BD%91%E7%BB%9C%E5%92%8Cgit%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC/11.%20%E8%81%8A%E5%A4%A9%E6%9C%BA%E5%99%A8%E4%BA%BA-%E7%99%BB%E5%BD%95%E5%92%8C%E6%B3%A8%E5%86%8C.md)
- [聊天机器人-首页](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/08%20%E7%BD%91%E7%BB%9C%E5%92%8Cgit%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC/12.%20%E8%81%8A%E5%A4%A9%E6%9C%BA%E5%99%A8%E4%BA%BA-%E9%A6%96%E9%A1%B5.md)
- [常见问题](../01%20%E6%8A%80%E6%9C%AF%E6%8F%90%E5%8D%87/08%20%E7%BD%91%E7%BB%9C%E5%92%8Cgit%E5%AD%A6%E4%B9%A0%E6%8C%87%E5%AF%BC/13.%20%E5%B8%B8%E8%A7%81%E9%97%AE%E9%A2%98.md)

### 13 oauth2（5 篇）

- [认识OAuth2](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/13%20oauth2/01.%20%E8%AE%A4%E8%AF%86OAuth2.md)
- [获取令牌的四种方式](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/13%20oauth2/02.%20%E8%8E%B7%E5%8F%96%E4%BB%A4%E7%89%8C%E7%9A%84%E5%9B%9B%E7%A7%8D%E6%96%B9%E5%BC%8F.md)
- [三方应用实现github授权](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/13%20oauth2/03.%20%E4%B8%89%E6%96%B9%E5%BA%94%E7%94%A8%E5%AE%9E%E7%8E%B0github%E6%8E%88%E6%9D%83.md)
- [三方应用登录实现](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/13%20oauth2/04.%20%E5%BE%AE%E4%BF%A1%E4%B8%89%E6%96%B9%E5%BA%94%E7%94%A8%E7%99%BB%E5%BD%95%E5%AE%9E%E7%8E%B0.md)
- [支付宝支付功能-沙箱测试](../02%20%E5%B0%B1%E4%B8%9A%E6%8F%90%E5%8D%87/13%20oauth2/05.%20%E6%94%AF%E4%BB%98%E5%AE%9D%E6%94%AF%E4%BB%98%E5%8A%9F%E8%83%BD-%E6%B2%99%E7%AE%B1%E6%B5%8B%E8%AF%95.md)
