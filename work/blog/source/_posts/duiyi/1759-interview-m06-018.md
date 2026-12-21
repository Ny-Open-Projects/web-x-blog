---
disableNunjucks: true
title: "XSS攻击"
date: 2026-12-05 09:00:00
categories: ["渡一前端大师课", "笔面试专题"]
tags: ["前端", "笔面试专题", "06 网络"]
---

# XSS攻击
> **合集**：笔面试专题 ｜ **模块**：06 网络 ｜ **阅读**：约 10 分钟 ｜ **篇目**：1759 / 2037

**导语**：Web 安全第二课——**XSS 跨站脚本攻击**：比 CSRF 更无耻——连网页都不用做，直接**利用你的网站**攻击用户。

## 本篇路线

- 定位与命名由来
- 攻击链路
- 三大危害
- 防御一：过滤
- 防御二：编码

## 一、定位

**Cross Site Scripting**（缩写本该是 CSS——让位给样式语言，改叫 XSS）：攻击者**在用户提交的内容里夹带脚本**，借正常用户浏览执行。

## 二、攻击链路

论坛/贴吧/知乎类**允许用户提交内容**的网站：

```
攻击者提交含 <script> 的内容
→ 服务器不加识别，存入数据库
→ 正常用户访问该帖 → 服务器返回脚本
→ 用户浏览器执行攻击者的 JS
```

## 三、三大危害

1. **窃取信息**：脚本发 Ajax 把当前用户 **cookie 发到攻击者服务器**；
2. **改造页面**：JS 篡改网页加**引导性链接**——用户信任贴吧 → 信任感被转移 → 引到恶意网站二次攻击；
3. 其他任意操作——**只有想不到没有做不到**。

## 四、防御一：过滤（服务器）

> 用户提交的一切都不可信任。

检查并**去掉危险标签**（script）与**危险属性**：

- **a 的 href 只许站内**——防把用户引向站外（信任感转移）；
- **自定义属性也是坑**：若网站逻辑会读取某自定义属性（如 data-url）并发 Ajax 带上身份信息——攻击者提交该属性即可把用户身份带去自己的站（他自会解决跨域）。

## 五、防御二：编码

不去掉，**HTML 实体编码**：`<script>` → `&lt;script&gt;`——不再是标签，用户在页面上看到原文但不执行。两种方式可混合。

客户端也能防：**Vue 的 mustache 插值自动编码**就是客户端防范（服务端为主、客户端为辅）。

## 六、面试答法

> XSS = 跨站脚本攻击：利用网站漏洞在表单提交中夹带恶意脚本，其他用户浏览到该内容时脚本在其实施执行，破坏页面或窃取信息。防御：服务端**过滤**（去危险标签/属性）或 **HTML 实体编码**。

## 本篇要点

- XSS = **借用户提交夹带脚本**，在受害者浏览器执行（无需自建网页）
- 危害：偷 cookie / 篡改页面引导 / 任意 JS
- 防御：**过滤**（危险标签 + 危险属性含自定义属性）/ **编码**（实体化）
- Vue mustache 自动编码 = 客户端防线
- 原则：**用户提交的一切不可信**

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

**`frontend-interview-network-master/frontend-interview-network-master/25. WebSocket实战/1.html`**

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
    <script>
      var ws = new WebSocket('ws://localhost:9527');

      ws.onopen = function () {
        console.log('连接到了服务器');
      };

      // 事件：收到服务器消息后触发
      ws.onmessage = function (e) {
        console.log(e.data); // e.data：服务器发送的消息
      };
      // 事件：连接关闭后触发
      ws.onclose = function () {
        console.log('连接关闭了');
      };
    </script>
  </body>
</html>
```

**`frontend-interview-network-master/frontend-interview-network-master/17. CSRF攻击/2.html`**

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
    <form action="https://www.baidu.com" method="post">
      <input type="text" name="to" value="11111" />
      <input type="text" name="money" value="1000000" />
    </form>

    <script>
      document.querySelector('form').submit();
    </script>
  </body>
</html>
```

---

⬅️ 上一篇：[CSRF攻击](/2026/12/05/duiyi/1758-interview-m06-017/) ｜ 下一篇：[网络性能优化](/2026/12/05/duiyi/1760-interview-m06-019/) ➡️ ｜ 返回模块 ｜ 所属合集
