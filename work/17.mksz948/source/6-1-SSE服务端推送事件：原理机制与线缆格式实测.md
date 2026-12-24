# 6-1 SSE 服务端推送事件：原理机制与线缆格式实测

上一章的流式输出止步于 Java 服务端——`Flux` 在 curl 或 Postman 里能看到分片，但真实产品需要浏览器逐字渲染回答。把"分片"从服务端一路推到屏幕上，靠的就是本章主角 SSE（Server-Sent Events，服务端发送事件）。这一节讲清三件事：SSE 在整条大模型调用链路里的位置、它的事件类型体系，以及它和 WebSocket 的本质区别——最后用真实抓包展示 SSE 的线缆格式长什么样。

## 一、完整链路：两对客户端与服务端

要理解 SSE 的位置，先要看清大模型对话其实是**两段流式接力**，也就出现了两对"客户端/服务端"——这对概念是相对的：

```mermaid
flowchart LR
    B[浏览器 H5 页面<br>EventSource 客户端] -->|普通 HTTP 发提问| J[Java 服务端]
    J -->|SSE 单向推送 分片| B
    J -->|流式 HTTP 请求| D[DeepSeek 模型]
    D -->|stream 分片推送| J
```

对着 DeepSeek 那一段，Java 服务端是"OpenAI 客户端"——它发起调用，模型服务端把回答一个分片一个分片地推回来（上一章的 `Flux` 干的就是这件事）。对着浏览器那一段，角色反转：Java 是服务端，H5 页面是客户端。所以整条链路是：**模型推给 Java，Java 再用 SSE 推给浏览器**。客户端不限于 H5，iOS、安卓、小程序都可以消费同一种推送，SSE 是它们通用的接收方式。

```mermaid
sequenceDiagram
    participant H as H5 客户端
    participant J as Java 服务端
    participant M as 大模型

    H->>J: POST 提问（普通 HTTP）
    J->>M: stream 请求
    M-->>J: 分片 1 分片 2 分片 3 ...
    J-->>H: SSE 推送 分片 1 分片 2 分片 3 ...
    J-->>H: SSE 推送 finish 事件
```

## 二、SSE 是什么：HTML5 的单向推送 API

SSE 是 HTML5 标准的一部分，专门用于服务器向客户端**实时推送数据流**。它跑在普通 HTTP 上：客户端发起一次请求，服务端把响应的 Content-Type 标为 `text/event-stream`，然后这个连接不再"应答完就关"，而是保持打开，服务端想推多少条就推多少条，每条消息之间用协议约定的分隔符隔开。

最重要的特性必须先说清：**SSE 是单向的**。数据只能从服务端流向客户端，客户端想给服务端发消息，走的是普通的 HTTP 请求（比如把用户的提问用 POST 发过去）——"推流"和"发消息"用的是两条独立通道。如果业务需要双向实时通信（比如聊天室里人人互聊、协同编辑），那就要换 WebSocket。对比一下：

| 维度 | SSE | WebSocket |
|---|---|---|
| 通信方向 | 单向：服务端 → 客户端 | 双向 |
| 底层协议 | 普通 HTTP | 独立协议（ws://，需握手升级） |
| 断线重连 | 浏览器 EventSource 内置自动重连 | 需自己实现 |
| 适用场景 | 推送类：AI 回答、通知、监控、大屏 | 交互类：聊天室、多人游戏、协同编辑 |

结论也很直白：只要业务是"服务端说、客户端听"，SSE 就是更轻、更简单的方案——不用额外协议、不用处理握手、断线重连白送。大模型问答恰好是典型的单向场景：用户发一次问题，之后全是服务端往外推。

## 三、事件类型：标准三种，加自定义

SSE 的每条消息都可以带一个事件类型，前端按类型分别处理。浏览器 `EventSource` API 标准内建三种事件：

- **open**：连接成功建立时触发，相当于"接通电话"；
- **message**：默认事件，服务端不带类型名的消息都进这里；
- **error**：连接出错或断开时触发。

在此之上，SSE 支持任意自定义事件名：服务端在消息里声明 `event: 事件名`，前端用 `addEventListener` 监听这个名字。本项目在服务端定义了一个枚举来规范这些类型（来源：课程源码 `com/itzixi/enums/SSEMsgType.java`）：

```java
package com.itzixi.enums;

/**
 * @Description: 发送SSE的消息类型
 * @Author 风间影月
 */
public enum SSEMsgType {

    MESSAGE("message", "单词发送的普通类型消息"),
    ADD("add",  "消息追加，适用于流式stream推送"),
    FINISH("finish", "消息完成"),
    CUSTOM_EVENT("custom_event", "单词发送的普通类型消息"),
    DONE("done", "单词发送的普通类型消息");    // ChatGLM v4

    public final String type;
    public final String value;

    SSEMsgType(String type, String value) {
        this.type = type;
        this.value = value;
    }

}
```

一次流式对话的典型事件序列是：连接成功触发 **open** → 回答分片逐个以 **add** 类型推送（"追加"语义）→ 回答结束推一条 **finish**。前端的逻辑因此非常清晰：`add` 把文本追加到气泡里，`finish` 把按钮从"生成中"恢复成"发送"。

自定义事件的业务价值不止于对话。比如支付场景：用户下单后页面进入"等待支付"，真正等的是第三方支付平台的回调，回调结果要推给浏览器——这时就可以自定义 `order_paid`（支付成功，前端收到后跳转成功页、记录数据）和 `order_pay_error`（支付失败，走失败流程）两个事件。收到哪条就进哪条分支，页面全程无需轮询。

## 四、线缆格式实测：SSE 长什么样

协议讲完，看真实数据。验证环境与上一章一致（Spring Boot 3.5.0 + Spring AI 1.0.0，temurin:21 容器运行，OpenAI 协议兼容 mock 服务替代 DeepSeek——真实 DeepSeek 调用需 API Key，本文未做真机验证）。请求项目中一个 `produces = text/event-stream` 的流式接口，用底层 HTTP 客户端逐块读取原始字节：

```text
HTTP 200
Content-Type: text/event-stream
Transfer-Encoding: chunked

+7.05s  data:你好，
+7.05s  data:我是拉
+7.05s  data:狗狗，
  ...（中间省略数条）
+9.08s  data:问题。
```

完整的原始报文是：

```text
data:你好，

data:我是拉

data:狗狗，

data:你的智

data:能助手

data:，可以

data:随时帮

data:你解答

data:问题。

```

三个信息一目了然。**其一**，响应头是 `text/event-stream` + 分块传输（chunked），这就是 SSE 的身份标识。**其二**，模型每吐出一个分片，服务端就把它包成一条消息：`data:` 前缀 + 内容，再用一个空行（`\n\n`）作为事件边界——浏览器就是靠空行切分事件的。**其三**，分片是分批到达的：实测两批分别落在 +7.05 秒和 +9.08 秒，证明这不是"攒齐了一次返回"，而是边生成边推。如果服务端想声明自定义类型，写法就是在 `data:` 行前面加一行 `event: add`，浏览器收到后不再进 `onmessage`，而是分发给 `addEventListener('add', ...)` 的监听器——下一节的服务端代码会真正用上这一点。

## 五、SSE 适合做什么

把适用场景收敛成一句话：**凡是"服务端有新数据、客户端等着看"的需求，都可以用 SSE**。常见的有：AI 流式回答（本项目的主线）、实时监控告警推送、数据大屏的实时刷新、消息通知、充值/支付等异步结果的回推。反过来说，需要客户端持续向服务端发数据的场景（多人聊天、实时协作）就交给 WebSocket，SSE 不逞强。

## 小结

- 大模型对话链路是两段流式接力：模型 → Java（流式 HTTP），Java → 浏览器（SSE）；Java 在两段里分别是客户端和服务端。
- SSE 是 HTML5 标准 API、基于普通 HTTP 的单向推送：`text/event-stream` + 长连接 + `\n\n` 事件边界；断线重连由浏览器 EventSource 内置。
- 事件类型分标准三种（open/message/error）与自定义类型；本项目枚举定义了 add（流式追加）、finish（完成）等，前端按类型分发处理。
- 实测抓包：每条消息形如 `data:内容` + 空行，分片分批到达（+7.05s 与 +9.08s），证实边生成边推。
- 单向推送选 SSE，双向交互选 WebSocket；AI 问答、监控、大屏、支付回推都是 SSE 的主场。
