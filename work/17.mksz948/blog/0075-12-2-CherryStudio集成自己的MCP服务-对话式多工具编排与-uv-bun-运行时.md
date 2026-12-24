---
disableNunjucks: true
title: "CherryStudio集成自己的MCP服务：对话式多工具编排与 uv/bun 运行时"
date: 2026-11-23 11:28:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# CherryStudio集成自己的MCP服务：对话式多工具编排与 uv/bun 运行时

Cursor 之外，本节把同一个 MCP 服务接入第二款通用客户端：**CherryStudio**：一款本地化 AI 桌面应用（内置多模型聊天 + MCP 管理），课程的日常主力工具。本节看点有三：MCP 服务器的**三种类型**（stdio / SSE / Streamable HTTP）、本地 stdio 工具赖以运行的 **uv 与 bun 双运行时**，以及一次教科书式的**对话内多工具编排**：「查询所有产品并以列表发邮件」一句话触发三步工具链。文末以本机对远程 MCP 服务的多工具会话实测佐证编排语义。

## 一、CherryStudio 的底座：先配模型，再谈 MCP

CherryStudio 的聊天能力来自**外部大模型**：设置面板里预置了硅基流动、OpenAI、DeepSeek 等一众服务商，填入各自密钥即可切换（课程演示用 DeepSeek 做主力对话模型）。这个形态与 5-6 节的 OpenAI 兼容接入完全同构：桌面应用管对话编排，模型管生成，工具管执行。话题（topic）机制则负责隔离上下文，每个话题独立保存历史。

MCP 服务器页还藏着两个易被忽略的按钮：**更多 MCP** 与一个感叹号提示，点开是 **uv 与 bun 的一键安装**。这两个运行时是本地 stdio 工具的生命线：MCP 社区的服务器分两类实现，Python 系的通过 `uvx` 启动、TypeScript/Node 系的通过 `bunx`/`npx` 启动（9-5 节的 filesystem 服务器就是 `npx -y @modelcontextprotocol/server-filesystem`）。CherryStudio 把 uv（Astral 出品的 Python 包管理与运行器）和 bun（一体化 JS 运行时）内置为「点一下就装」，省去了命令行配环境的门槛：**不装它们，所有本地 stdio 类型的 MCP 服务器都无法启动**；远程 SSE 类型则不依赖这两个运行时，本节接入自己的服务恰好只需要 URL。MCP 列表里默认带了几个内置示例服务，用不上可以先删掉，工具面板会清爽不少；如果添加后工具不显示，依次核对运行时是否已装、URL 是否正确、保存后是否刷新。

## 二、三种服务器类型：stdio、SSE 与 Streamable HTTP

添加服务器时有「快速创建」与「JSON 编辑」两种方式，类型下拉里有三个选项：

- **stdio**：标准输入输出，本地子进程，客户端拉起进程、经管道通信，9-5 节的 filesystem 即此类；
- **SSE**：服务端推送事件，本节选它，URL 填 `http://<公网IP>:8888/sse`，与 Cursor 12-1 的配置同源；
- **Streamable HTTP**：MCP 协议的后续演进方向，用一条普通 HTTP 流取代 SSE 的双通道设计（不再需要「先 GET 端点拿 sessionId、再 POST 消息」的两段式），对无状态部署和网关代理更友好，课程判断它「未来会更流行」是准确的：MCP 规范 2025-03-26 版本已把它列为推荐传输，SSE 转为兼容保留。

保存后提示 「MCP 更新成功」，服务器的**工具面板**随即列出服务端暴露的工具，与 Cursor 一样，列表内容完全由服务端 Schema 决定。

## 三、编排实测：一句话，三步工具链

使用 MCP 有个容易漏掉的动作：在**对话内点亮 MCP 服务器的开关**。CherryStudio 按会话粒度决定哪些 MCP 可用，不开就调不到。课程实测指令：「查询所有产品，并且使用列表的形式发送到我的邮箱」。一句话触发的工具链（实录）：

1. **查询商品** → ProductTool 的 queryProductListByCondition（穿到云上 MySQL）；
2. **组织邮件内容** → 把查询结果格式化为列表；
3. **发送邮件** → EmailTool 的发信工具，收件箱随后收到商品列表邮件。

这三步在协议层就是**同一个 SSE 会话里的多次 tools/call**。本机对远程 MCP 服务的会话实测佐证了这种多步编排的真实形态（Spring AI MCP 服务，输出真实原文）：

```text
POST tools/list -> HTTP 200
- name=getCurrentTime | description=获得当前时间
- name=getCurrentTimeByZoneId | description=根据城市所在的时区id来获得当前的时间

POST tools/call getCurrentTime -> HTTP 200
"当前的时间是 2026-11-21 08:15:54"
POST tools/call getCurrentTimeByZoneId(cityName=Tokyo, zoneId=Asia/Tokyo) -> HTTP 200
"当前的时间是 2026-11-21 17:15:55"
```

同一会话内两次 tools/call、两次结果返回，与 CherryStudio 那句「三步」完全同构：编排决策（调谁、传什么、结果怎么接给下一步）由模型做出，客户端只负责执行与回填。东京时区 17:15 对服务器 UTC 08:15 的 9 小时偏移，连参数传导的正确性都可验证。

## 四、定位再认清：CherryStudio 就是我们的 client 的「成熟版」

课程在本节结尾点破了一个贯穿全课的定位问题：**CherryStudio 的角色与自研 MCP client 完全等价**：都是 MCP 客户端，都内置大模型调用（CherryStudio 配服务商密钥，我们的 client 配 spring.ai.openai + .env），都做「模型 ↔ 工具」的桥接。区别只在产品形态：CherryStudio 把对话编排、密钥管理、话题历史、多 MCP 并存做成了现成产品；自研 client 则把这一切写成 Spring Boot 代码，换来完全可控的业务集成。理解了这个等价关系，第 13 章的「智能体应用」就不再是新事物：**任何带模型与工具循环的宿主，都是 MCP client**。

```mermaid
flowchart LR
    U[用户一句话 查商品并发邮件] --> CS[CherryStudio MCP客户端 内置DeepSeek]
    CS -->|tools/call 1| Q[queryProductListByCondition]
    CS -->|tools/call 2| F[结果格式化为列表]
    CS -->|tools/call 3| E[EmailTool 发送]
    Q & E --> S[(云端 MCP server 8888)]
    E --> M[收件箱收到商品列表]
```

## 小结

- CherryStudio = 多模型聊天 + MCP 管理的本地桌面客户端；先配模型密钥，再接 MCP；对话按话题隔离上下文。
- 三种服务器类型：stdio（本地子进程，依赖 uv/bun 运行时）、SSE（本节接入方式，URL 即配置）、Streamable HTTP（演进方向，单流取代双通道）。
- uv 管 Python 系 stdio 工具、bun 管 TS 系，本地 stdio 服务器没有它们起不来；远程 SSE 不依赖。
- 编排实测：一句话三步工具链（查商品 → 格式化 → 发邮件），协议层即同一 SSE 会话内的多次 tools/call，本机双工具会话输出与之同构。
- 定位等价：CherryStudio ≈ 自研 MCP client 的成熟产品版，模型 ↔ 工具的桥接逻辑完全相同，差异只在产品化程度。
