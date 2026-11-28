---
disableNunjucks: true
title: "Cursor集成自己的MCP服务：一个 URL 接入十个云端工具"
date: 2026-11-23 11:26:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# Cursor集成自己的MCP服务：一个 URL 接入十个云端工具

第 11 章把 MCP server 发布到了公网（8888 端口的 SSE 端点），这一章开始换一种「客户」来消费它：不再是自己写的 Spring AI MCP client，而是 **Cursor 这样的通用 AI 编辑器**。本节完成从配置到实弹的全程：在 Cursor 的 Tools & MCP 里添加自己的 SSE 服务、安全组放行、重载后发现十个工具、然后在对话里真刀真枪地调用，包括一次**通过对话改数据库记录**的写操作。文末附本机的远程 MCP 客户端实测：对一个「公网化」的 SSE 服务做完整的 JSON-RPC 会话。

## 一、接入配置：stdio 与 SSE 在配置层的分水岭

9-6 节接高德地图远程 MCP 时已经见过 Cursor 的 `mcp.json` 格式，本节只是把 url 换成自己的。两种传输方式在配置上泾渭分明（来源：课程 Cursor 配置与本仓库 9 章验证工件的真实 mcp.json）：

```json
{
  "mcpServers": {
    "filesystem": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "/workspace"]
    },
    "time-sse": {
      "url": "http://127.0.0.1:26095/sse"
    }
  }
}
```

**stdio 类型用 command + args**（Cursor 替你把子进程拉起来、通过标准输入输出通信）；**SSE 远程类型只用 url**：进程在别人的机器上跑着，Cursor 只需要知道端点在哪。本节的配置就是把 `url` 换成自己的发布地址：新建一个名字（如 `spring_ai-sse`），url 填 `http://<公网IP>:8888/sse`。注意协议是 **http 不是 https**：课程实录里特意把 https 改回 http，因为还没配证书；同时这个 URL 指向的是 **MCP server**（8888），不是 client（9090）：Cursor 直接当 MCP 客户端，不需要我们自己的 client 中转。顺带一提，没走发布流程也能这么接：把 url 换成 `http://localhost:8888/sse`（或本机局域网地址）即可，协议动作完全一样。

## 二、可达性前提：安全组放行 8888 与 9090

本机一切正常、Cursor 却一直转圈，九成是安全组没放行。MCP server 的 8888（SSE 端点）必须放行，Cursor 要对它做 GET /sse 与 POST /mcp/message；9090（client）如果也想让外部工具调用一并放行。11-2 节的三态判断在这里复用：Cursor 连不上若表现为长时间无响应，去安全组查规则；若秒报错，查 URL 端口与路径拼写。

## 三、发现工具：重载后十个工具整装列队

配置保存后，在 Cursor 的 MCP 面板对该服务做一次**关闭/开启**（重载），连接成功后会列出服务暴露的全部工具，课程实录里显示**十个**：DateTool 的时间两件套（getCurrentTime、getCurrentTimeByZoneId）、EmailTool 的发信两件套、ProductTool 的商品六件套（createNewProduct、deleteProduct、getSortEnum、getPriceCompareEnum、queryProductListByCondition、modifyProduct），2 + 2 + 6 恰好十个。这个数字就是 `MethodToolCallbackProvider.builder().toolObjects(...)` 注册的所有 @Tool 方法的总和，也再次印证 9-8 节的结论：**Schema 从服务端来，客户端只负责展示与触发**。

## 四、实弹调用：从查询到改库

课程在 Cursor 对话里做了两级实测（实录）：

- **读**：「查询所有商品」 → Cursor 面板出现 MCP 工具调用卡片（工具名与参数）→ 人工点击 **Run Tool** 确认 → 商品列表返回。Run Tool 这一步是 Cursor 的安全设计：敏感工具调用先给人类过目。
- **写**：「请把编号为 xxx 的商品修改品牌名为阿迪达斯，价格改成 399」 → modifyProduct 被选中 → Run Tool → 数据库真实更新，模型还会自动再查一次列表，结果当场刷新。一句话完成一次跨公网的数据库写操作，第 10 章在自研 client 里跑通的链路，换 Cursor 一样跑通，因为**协议是同一条 MCP**。

值得点破的架构含义：我们自己的 MCP client 与 Cursor 这类通用客户端是**平级关系**，都只说 MCP 协议。区别只在「谁按下扳机」：自研 client 里工具调用由模型在对话循环里**自动执行**（9-9 节的自动编排），Cursor 则把每次调用先呈现为卡片、等人按 Run Tool，同一个协议能力，两种人机权界。

## 四点五、接不上时的排障清单与协议细节

URL 配完先做一个零成本的**健康检查**：浏览器或 curl 直接访问 SSE 端点，健康的响应是这样的（本机实测原文）：

```text
$ curl -N http://<公网IP>:8888/sse
event: endpoint
data: /mcp/message?sessionId=3322373c-9427-4040-b8d1-d3ef5ebb4702
```

`-N` 禁用缓冲，看到 `event: endpoint` + 带 sessionId 的消息端点即服务活着且协议正确；这一帧之后连接会保持挂起（SSE 的常态），客户端后续所有 JSON-RPC 请求都 POST 到这个一次性端点上。若 curl 得到的是连接超时，回安全组；若得到 HTTP 错误页，回 URL 路径；若 TCP 通了却没有 event 帧，查服务端是否真的以 SSE 模式启动（`spring.ai.mcp.server` 配置）。

另两个协议细节写代码前值得知道：**每次 GET /sse 都会产生新 sessionId**，端点 URL 是会话私有的，不要复用到第二个连接；Cursor 面板的关闭/开启等效于断开 SSE 并重新走一遍握手，工具列表变化（服务端增删工具）靠这个动作刷新：改了 ProductTool 之后看不到新工具，先重载面板再怀疑代码。若健康检查与面板状态都正常、对话里却不触发工具，再检查 Cursor 自身是否处于 Agent 模式（Ask 模式不调工具）；手写 mcp.json 时留意逗号与引号，它是严格 JSON，保存后等连接点变绿再测。

## 五、实测：远程 SSE MCP 的完整 JSON-RPC 会话

本机把第 9 章验证用的 Spring AI MCP SSE 服务（DateTool，temurin:21 容器）当作「已发布到公网」的服务，从外部客户端走完整协议流程（输出全部真实）：

```text
GET /sse -> HTTP 200, Content-Type: text/event-stream;charset=UTF-8
event:endpoint
data:/mcp/message?sessionId=3322373c-9427-4040-b8d1-d3ef5ebb4702

POST initialize -> HTTP 200
POST notifications/initialized -> HTTP 200
POST tools/list -> HTTP 200
- name=getCurrentTimeByZoneId | description=根据城市所在的时区id来获得当前的时间
  | inputSchema.required=["cityName", "zoneId"]
- name=getCurrentTime | description=获得当前时间 | inputSchema.required=[]

POST tools/call getCurrentTime -> HTTP 200
"当前的时间是 2026-11-21 08:15:54"
POST tools/call getCurrentTimeByZoneId(cityName=Tokyo, zoneId=Asia/Tokyo) -> HTTP 200
"当前的时间是 2026-11-21 17:15:55"
```

SSE 建连 → endpoint 事件下发会话端点 → initialize 握手 → tools/list 列出工具与必填参数 → tools/call 拿到结果，Cursor 在幕后做的正是这套动作。东京时区的返回值（17:15）与服务器时区（08:15 UTC）相差 9 小时，参数里的 zoneId 真实生效，工具结果的正确性连时区都可验证。

```mermaid
sequenceDiagram
    participant C as Cursor / 通用MCP客户端
    participant S as 云端 MCP server 8888
    C->>S: GET /sse (Accept: text/event-stream)
    S-->>C: event:endpoint + sessionId
    C->>S: POST initialize / notifications/initialized
    C->>S: POST tools/list
    S-->>C: 10 个工具的名称/描述/参数Schema
    C->>S: POST tools/call (Run Tool 后触发)
    S-->>C: 工具结果 → 模型组织回答
```

## 小结

- Cursor 接入自己的 MCP 服务只需一条配置：SSE 类型用 `url: http://公网IP:8888/sse`（stdio 才需要 command/args）；协议写 http，指向 server 而非 client。
- 可达性三件套：安全组放行 8888/9090、URL 端口拼写核对、面板关闭/开启重载。
- 十个工具 = DateTool 2 + EmailTool 2 + ProductTool 6，数量即 toolObjects 注册的全部 @Tool 方法。
- Run Tool 人工确认是通用客户端的安全闸门；读（查询商品）与写（改品牌价格）操作都真实落库，自研 client 与 Cursor 是平级的 MCP 客户端，服务端一次开发两头即插即用。
- 实测闭环：远程 SSE 会话全流程（endpoint/initialize/tools/list/tools/call），工具结果连时区偏移都验证无误。
