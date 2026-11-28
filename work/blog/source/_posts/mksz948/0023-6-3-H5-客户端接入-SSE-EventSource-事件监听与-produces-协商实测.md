---
disableNunjucks: true
title: "H5 客户端接入 SSE：EventSource 事件监听与 produces 协商实测"
date: 2026-11-23 09:44:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# H5 客户端接入 SSE：EventSource 事件监听与 produces 协商实测

服务端骨架已经就位，这一节把前端接进来。浏览器原生的 SSE 客户端 API 叫 `EventSource`，`new` 一个对象、挂几个事件监听器，就能接收服务端推送，不需要任何第三方库。这一节讲清三件事：控制器如何按 SSE 协议声明响应类型、前端如何按事件类型分发处理，以及两个实测发现：Accept 头协商失败会被直接拒绝（406）；连接刚建立时 `open` 事件其实还不会触发。理解了这两点，联调时就不会对着黑屏控制台发懵。

## 一、控制器：先「尊重 SSE 的协议」

在 6-2 的控制器骨架上补上协议声明，课程版本的完整实现如下（来源：课程源码 `SSEController.java`；另两个实验端点是前文验证用的，非课程内容）：

```java
package com.itzixi.controller;

import com.itzixi.utils.SSEServer;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@RestController
@RequestMapping("/sse")
public class SSEController {

    /**
     * 前端发送连接的请求，连接 SSE 服务
     */
    @GetMapping(path = "/connect", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter connect(@RequestParam String userId) {
        return SSEServer.connect(userId);
    }
}
```

关键就是 `produces = MediaType.TEXT_EVENT_STREAM_VALUE`。它做两件事：告诉 Spring 这个接口**只会产出** `text/event-stream` 类型的响应（SSE 的身份标识），并参与内容协商，请求方想接受别的类型，一律拒绝。自动补全有时会把 `"text/event-stream"` 直接写成字符串常量，功能一样，但用 `MediaType` 的常量更规范、不易拼错。方法参数 `@RequestParam String userId` 是连接的标识：前端连上来时带上自己的用户 ID，服务端用它在注册表里建立绑定。

## 二、前端：EventSource 三步接入

前端页面是一个极简 HTML 加一段 JS（来源：课程配套前端工程的 `sse-client.html`，下面是与课程逻辑一致的完整实现，被放进应用静态目录以便联调）：

```html
<!DOCTYPE html>
<html lang="zh">
<head>
  <meta charset="UTF-8">
  <title>SSE Client</title>
</head>
<body>
  <h3>SSE 客户端演示</h3>
  <div id="messages"></div>

  <script>
    let source = null;
    // 随机生成一个用户ID；真实项目里应传当前登录用户的真实ID
    let userId = Math.random().toString(36).substr(2, 9);

    if (window.EventSource) {
      // 与后端 /sse/connect 保持一致；页面与后端不同源时需写完整的 后端IP:端口
      source = new EventSource('/sse/connect?userId=' + userId);

      // 建立连接成功，会触发open事件
      source.addEventListener('open', function (e) {
        console.log('建立连接成功...');
      });

      // 接收消息（默认 message 类型）
      source.addEventListener('message', function (e) {
        document.getElementById('messages').innerHTML += e.data + '<br>';
      });

      // 流式追加消息（对应后端 SSEMsgType.ADD）
      source.addEventListener('add', function (e) {
        document.getElementById('messages').innerHTML += e.data;
      });

      // 自定义事件示例：事件名与后端 .name() 一致即可进入本方法
      source.addEventListener('custom_event', function (e) {
        console.log('自定义事件：', e.data);
      });

      // SSE 完成回调（对应后端 SSEMsgType.FINISH）
      source.addEventListener('finish', function (e) {
        console.log('SSE完成...');
      });

      // 连接发生错误时，会触发error事件
      source.addEventListener('error', function (e) {
        if (e.readyState == EventSource.CLOSED) {
          console.log('连接已关闭...');
        } else {
          console.log('发生错误...');
        }
      });
    } else {
      console.log('您的浏览器不支持SSE');
    }
  </script>
</body>
</html>
```

三个接入要点。**其一，userId 的来源**：演示里用 `Math.random().toString(36).substr(2, 9)` 随机生成一个 9 位串；真实项目里应把当前登录用户的真实 ID 传给后端，SSE 才能和业务身份对上。**其二，URL 与参数名必须和后端严格一致**：路径 `/sse/connect`、参数名 `userId`，改了任何一边就连不上。**其三，兼容性判断**：`window.EventSource` 不存在时给出提示，SSE 是 HTML5 API，极老式浏览器不支持。

事件监听部分就是「按类型分发」：`open` 在连接建立时触发；`message` 收所有不带自定义类型名的消息；`add`、`finish`、`custom_event` 对应后端 `SSEMsgType` 枚举里用 `.name()` 声明的类型名，名字对得上才会进入对应监听器；`error` 在出错时触发，还能通过 `e.readyState == EventSource.CLOSED` 区分「彻底关闭」和「出错但会自动重连」。整条对应关系如图：

```mermaid
flowchart LR
    S[后端 SSEMsgType] --> M1["message<br>EventSource 默认事件"]
    S --> A1["add<br>addEventListener add"]
    S --> F1["finish<br>addEventListener finish"]
    S --> C1["custom_event<br>addEventListener custom_event"]
    B[浏览器内置] --> O1[open 连接建立]
    B --> E1[error 出错或关闭]
```

## 三、实测一：Accept 协商失败就是 406

验证环境：Spring Boot 3.5.0，maven 容器打包、temurin:21 容器运行，页面放进应用 `static` 目录随应用一起部署（与后端同源，先避开跨域，那是 6-5 的主题）。

**页面服务**：`GET /sse-client.html` 返回 200，Content-Type `text/html`，页面里 `new EventSource`、`addEventListener('open'`、`addEventListener('add'` 都在，静态资源与事件接线完整。

**协议协商**是本节最有价值的实测。用浏览器的方式（`Accept: text/event-stream`）请求 `/sse/connect?userId=h5user1`，后端日志立刻登记：

```text
INFO ... com.itzixi.utils.SSEServer : SSE连接创建成功，连接的用户ID为：h5user1
```

而同样的 URL，把 Accept 换成 `application/json`（相当于「我想要 JSON」），Spring 直接拒绝：

```text
HTTP 406 | {"status":406,"error":"Not Acceptable","path":"/sse/connect"}
```

这就是 `produces` 的内容协商威力：SSE 端点只服务「声明愿意收 event-stream」的请求，而浏览器 `EventSource` 发起请求时自动带上的 Accept 正是 `text/event-stream`，所以永远命中。反过来，这也解释了为什么用普通 AJAX 工具调试 SSE 端点时要显式设置这个请求头。

## 四、实测二：连接建立了，open 却还没触发

第二个实测发现更要紧：SSE 请求进入后端后，日志确认「连接创建成功」，但客户端**等了 3 秒收到的是 0 字节**：HTTP 响应头都没下来。

这不是 bug，而是 `SseEmitter` 的机制：响应头要等到**第一次 `send()`** 时才真正提交给客户端；而浏览器 `EventSource` 的 `open` 事件，要等「收到 200 状态码 + `text/event-stream` 响应头」那一刻才触发。6-2 的 0L 实验同样佐证了这一点（连接挂 40 秒，0 字节）。所以此刻前端 console 里的 `建立连接成功...` 还不会打印，课程用**后端日志**来确认连接成立，正是这个原因。完整的时间线是：

```mermaid
sequenceDiagram
    participant H as 浏览器 EventSource
    participant S as 服务端

    H->>S: GET /sse/connect Accept text/event-stream
    S->>S: connect() 登记 emitter 但响应头未提交
    Note over H: readyState=CONNECTING open 未触发
    S->>H: 第一次 send 提交响应头
    Note over H: 触发 open 建立连接成功
    S->>H: send 数据事件
    Note over H: 触发 message 或 add
```

等下一节实现 `sendMsg`，服务端一开口说话，`open`、`message`、`add` 这些事件就会真正跑起来。

## 五、联调姿势：Live Server 与内网地址

课程的前端工程用 VS Code 的 Live Server 插件打开：右键 `sse-client.html` 选 「Open with Live Server」，页面跑在 `http://内网IP:5500`，而 EventSource 里要写**后端的完整地址** `http://内网IP:9090/sse/connect?userId=...`。两个细节：其一，课程建议写内网 IP 而不是 `localhost` 或 `127.0.0.1`，联调机器和后端不在同一台机器时，localhost 指向的是前端页面自己所在的那台；其二，页面（5500）和后端（9090）端口不同就是跨源请求，SSE 的跨域需要服务端显式放行，这正是 6-5 要解决的问题，这里为验证方便把页面部署成同源，先行绕开。

## 小结

- SSE 控制器必须声明 `produces = MediaType.TEXT_EVENT_STREAM_VALUE`：既标记 SSE 协议，也参与内容协商，实测 `Accept: application/json` 的请求直接被 406 拒绝，而浏览器 EventSource 自带的 `text/event-stream` 永远命中。
- 前端三步：`window.EventSource` 兼容判断 → `new EventSource(url?userId=...)` → `addEventListener` 按类型监听；事件名与后端 `SSEMsgType` 的 `.name()` 严格对应。
- userId 演示时随机生成，真实项目传登录用户 ID；URL 路径与参数名两端必须一致。
- 实测确认：`SseEmitter` 的响应头在第一次 `send()` 前不会提交，因此连接刚建立时 `open` 不触发、客户端 0 字节，此时用后端「连接创建成功」日志验证连接，等消息推送实现后事件流才完整跑通。
- 前后端分端口联调时，EventSource 要写后端完整内网地址，跨源放行是下一节的话题。
