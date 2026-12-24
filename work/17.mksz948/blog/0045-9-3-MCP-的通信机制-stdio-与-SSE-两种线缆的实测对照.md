---
disableNunjucks: true
title: "MCP 的通信机制：stdio 与 SSE 两种线缆的实测对照"
date: 2026-11-23 10:28:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# MCP 的通信机制：stdio 与 SSE 两种线缆的实测对照

MCP 协议规定的是「说什么」：上一节实测过的 initialize、tools/list、tools/call 都是 JSON-RPC 2.0 消息，这部分内容与传输方式无关；真正区分场景的是「怎么送达」。MCP 目前有两种主要通信机制：**stdio（标准输入输出）** 与 **SSE（Server-Sent Events，服务端推送事件）**，未来还会推出 Streamable HTTP（本质上也是流式，思路与 SSE 相近）。这一节把两种线缆各自讲透，并做双路实测：同一场工具调用，分别用 stdio 和 SSE 各走一遍，线缆格式逐字节对照，SSE 这条路还顺手回答了 9-1 留下的问题：大模型怎么才能知道「现在几点」。

## 一、stdio：进程管道上的本地直连

stdio 的形态在第 9-1 节已经见过真身：`mcp-server.json` 里声明 `"command": "npx"`，客户端把 MCP 服务器**作为子进程拉起**，通过这条进程的 stdin/stdout 管道收发以换行分隔的 JSON-RPC 消息。它的适用场景是「本地」：操作本地文件、本地应用，比如让大模型生成一段 HTML 再写入你本机的某个目录（判断目录是否存在、不存在则创建、创建文件、写入内容），又如三维设计、Photoshop 这类专业软件内置的智能体，与其本地服务之间的交互走的也是 stdio。

几个关键属性值得记牢：stdio 通信走的是**单进程、单线程模式**，一次服务一个客户端。优点是场景简单：客户端与服务端在同一台机器上，**不依赖外部网络环境**，离线、单机都能跑，速度也快。缺点同样源于此：配置步骤偏复杂，得提前准备本地环境（Node.js、Python、JDK，工具是什么语言写的就得配什么运行时）；单进程决定了并发上不去，多个节点同时访问一个 stdio 服务容易出现延迟甚至卡住；进程还跑在你本地，对硬件配置与 CPU 开销有要求，配置较低的机器可能遇到性能瓶颈。

一个自然的疑问：我在本机部署一个 Java 后端、用 SSE 提供 MCP 服务，行不行？完全可以，**只要客户端和 MCP 服务在同一台机器上，stdio 与 SSE 两者皆可**，stdio 并不是本机的「专属线缆」。

## 二、SSE：为企业与远程而生的推送通道

SSE 我们并不陌生：第 6 章前后端联调用的就是它，第 8 章大模型流式回答也是它，而 MCP 只是把它用作传输层：**协议消息还是那套 JSON-RPC，只是换了一根线缆**。SSE 的一般形态是远程通信：企业部署一台专门的 MCP 服务器（或放在内网），所有 MCP 客户端都来调用它；本课程主线选择的就是 SSE，它也是目前的主流方式。

相比 stdio，SSE 的优势在工程维度：支持并发与集群、分布式部署，适合生产级应用（大量客户、同时使用）；配置反而更简单：客户端只需配一个 SSE 服务地址（一个 URL），不需要在本地安装任何工具运行时；服务端持续推送消息，客户端的响应体验也更好。而且 SSE 并不排斥本地：本地开发、本地部署、本地应用都没问题，等后续章节发布上服务器，就自然升级为基于网络的远程通信，物理机与服务机跨地域、跨网络环境都不受影响。

两种机制的选择逻辑一张图收束：

```mermaid
flowchart TD
    A[MCP 需要接入一个工具] --> B{工具运行在哪里}
    B -- 本机进程如本地文件/专业软件 --> C[stdio 子进程方式]
    C --> D[单机离线可用 速度快 但单进程低并发 需备好本地运行时]
    B -- 独立服务/企业内网/远程 --> E[SSE 服务地址方式]
    E --> F[配置简单 支持并发与集群 适合生产环境]
    D --> G{部署后形态变化}
    E --> G
    G --> H[未来还有 Streamable HTTP 流式传输]
```

## 三、实测一：stdio 线缆——换行分隔的 JSON-RPC

沿用前两节验证过的官方 filesystem MCP 服务器（node:20-alpine 一次性容器，`npx -y @modelcontextprotocol/server-filesystem /workspace`，stdio 方式）。驱动脚本把容器进程的 stdin/stdout 当作管道，逐行写入 JSON-RPC 消息。真实输出：

```text
== initialize response ==
{"result": {"protocolVersion": "2024-11-05",
            "capabilities": {"tools": {"listChanged": true}},
            "serverInfo": {"name": "secure-filesystem-server", "version": "0.2.0"}},
 "jsonrpc": "2.0", "id": 1}

== tools/list == 14 tools
read_file, read_text_file, read_media_file, read_multiple_files, write_file,
edit_file, create_directory, list_directory, list_directory_with_sizes,
directory_tree, move_file, search_files, get_file_info, list_allowed_directories

== tools/call read_text_file ==
{"result": {"content": [{"type": "text", "text": "hello mcp\n"}], ...}, "id": 3}
```

线缆特征：**一条进程管道、换行即消息边界**，请求与响应靠 `id` 字段配对。

## 四、实测二：SSE 线缆——endpoint 事件与 message 事件

SSE 这条路为了看得见线缆，这里自研了一个**遵循 MCP SSE 传输规范的最小服务器**（Python 标准库实现，端口 26095，显式标注：非官方 SDK，仅供观察协议形态），提供两个工具：`get_current_time`（返回服务器当前时间）与 `add_numbers`。MCP 的 SSE 传输握手有一个独特设计——**服务端先通过 SSE 推送一个 endpoint 事件，告诉客户端「你的消息请 POST 到这个地址」**：

```text
GET /sse  ->  200 (text/event-stream)

event: endpoint
data: /messages?sessionId=dca39f9f2397436891880249c60ff428
```

客户端收到后，所有 JSON-RPC 请求都走 `POST /messages?sessionId=...`（服务端返回 202 Accepted），响应则从同一条 SSE 流里以 `message` 事件送回。真实交互输出：

```text
POST initialize                -> HTTP 202
== initialize response（经 message 事件送达）==
{"result": {"protocolVersion": "2024-11-05",
            "capabilities": {"tools": {}},
            "serverInfo": {"name": "mksz948-time-server", "version": "1.0.0"}},
 "jsonrpc": "2.0", "id": 1}
POST notifications/initialized -> HTTP 202
POST tools/list                -> HTTP 202
== tools/list == ['get_current_time', 'add_numbers']
POST tools/call                -> HTTP 202
== tools/call get_current_time ==
2026-11-21 10:40:17
POST tools/call add_numbers(40, 2) -> HTTP 202
== 结果 == 42.0
```

`get_current_time` 返回的 `2026-11-21 10:40:17` 是**服务器当时的真实时间**：9-1 里「大模型答不上现在几点」的问题，在 MCP 侧的解法就是这样一根线缆加一个工具：模型通过客户端把 `tools/call` 发给时间服务，答案随 `message` 事件流回来。整个时序一张图：

```mermaid
sequenceDiagram
    participant C as MCP 客户端
    participant S as MCP 服务器 (SSE)

    C->>S: GET /sse (建立 SSE 连接)
    S-->>C: event: endpoint (POST 地址 + sessionId)
    C->>S: POST initialize (202)
    S-->>C: event: message (initialize 响应)
    C->>S: POST notifications/initialized (202)
    C->>S: POST tools/list (202)
    S-->>C: event: message (工具清单)
    C->>S: POST tools/call get_current_time (202)
    S-->>C: event: message (2026-11-21 10:40:17)
```

## 五、对照与选型

| 维度 | stdio | SSE |
|---|---|---|
| 部署形态 | 客户端拉起子进程，同机运行 | 独立服务，本地/内网/远程皆可 |
| 线缆格式 | 进程 stdin/stdout，换行分隔 JSON-RPC | SSE 连接 + POST 端点，message 事件回传 |
| 并发能力 | 单进程单线程，低 | 好，可集群/分布式 |
| 本地环境 | 需装 Node.js/Python/JDK 等运行时 | 客户端只需一个 URL |
| 网络依赖 | 无，离线可用，速度快 | 依赖网络（本机部署亦可） |
| 适用 | 个人本地工具、专业软件内置智能体 | 生产级、多客户端、企业内网 |

一句话选型：个人单机工具用 **stdio** 省心，要给很多人用、要上生产就用 **SSE**；同一台机器上两种都行，按工程形态挑。

## 小结

- MCP 传输层与协议层解耦：消息永远是 JSON-RPC 2.0，线缆可以是 stdio 或 SSE，未来还有 Streamable HTTP。
- stdio = 子进程管道：适合本地文件/本地应用/专业软件内置智能体；离线快跑，但单进程低并发、本地环境要备齐。
- SSE = 服务地址 + 事件流：`endpoint` 事件告知 POST 地址，请求 202 接收，响应经 `message` 事件回流；支持并发、集群、分布式，配置只有一个 URL，是课程主线与当前主流。
- 实测双线缆：stdio 侧真实完成 14 工具的握手与文件读取；SSE 侧用自研最小服务器（显式标注）走完 endpoint/202/message 全流程，`get_current_time` 返回真实时间，呼应 9-1「模型不知道现在几点」的缺口。
- 同机部署时 stdio 与 SSE 都可用；选型看并发与部署形态，不看「本地/远程」一刀切。
