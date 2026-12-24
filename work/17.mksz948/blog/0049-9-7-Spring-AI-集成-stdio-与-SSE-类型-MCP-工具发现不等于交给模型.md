---
disableNunjucks: true
title: "Spring AI 集成 stdio 与 SSE 类型 MCP：工具发现不等于交给模型"
date: 2026-11-23 10:36:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# Spring AI 集成 stdio 与 SSE 类型 MCP：工具发现不等于交给模型

Cursor 里点几下配置就能接入 MCP，Java 项目里怎么接？答案比想象中省事：**两种传输（stdio 本地、SSE 远程）在 Spring AI 里都是自动配置**：引依赖、写 yml、放一份 mcp-server.json，启动即完成握手与工具发现。但全章最重要的一个坑就藏在这一节里：MCP 客户端「发现了工具」，不代表大模型「能用上工具」。课程用了一个精准的比喻——买一堆玩具放家里，不交给熊孩子，熊孩子会玩吗？不会。按课程路径完成集成，并用一组 A/B 对照实验把这个坑真实复现、再真实修复：交给模型之后，模型真的通过 MCP 工具把文件写到了磁盘上。

## 一、两步接入：Maven 依赖与配置树

第一步，pom 里引入两个坐标（来源：仓库 `mcp-client/pom.xml`）：`spring-ai-starter-mcp-client` 提供 MCP 客户端能力（连接服务器、发现工具、调用工具），`spring-ai-mcp` 是核心协议实现。刷新 Maven 加载即可。

第二步，yml 里声明客户端与两类服务器（来源：仓库 `application.yml` 的最终结构）：

```yaml
spring:
  ai:
    mcp:
      client:
        enabled: true
        name: spring-ai-mcp-client
        type: ASYNC
        sse:
          connections:
            server1:
              url: https://mcp.amap.com
              sse-endpoint: /sse?key=你的Key
        stdio:
          servers-configuration: classpath:mcp-server.json
```

`enabled` 开启客户端模式；`type: ASYNC` 声明异步调用方式（非阻塞连接，启动也快，SYNC 亦可）；`sse.connections` 配远程服务器——`url` 是主机地址，`sse-endpoint` 是从域名后开始的路径（含 `?key=`，两段拼出完整的 SSE 地址，正是 9-6 Cursor 里那一条高德配置的 Java 形态）；`stdio.servers-configuration` 指向 classpath 下的一份 JSON，声明本地进程型工具（来源：仓库 `mcp-server.json`，课程里最初把高德也放在这里，后来 SSE 挪进了 yml，json 里只留本地工具，后续新工具在 `mcpServers` 下加逗号逐个追加）：

```json
{
  "mcpServers": {
    "filesystem": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "/你的目录"]
    }
  }
}
```

配置就位、启动应用，控制台立刻能看到握手结果：两台服务器各自回报了协议版本与能力（实测日志，服务器为自建的 stdio/SSE 双源）：

```text
i.m.client.McpAsyncClient : Server response with Protocol: 2024-11-05,
  Capabilities: ServerCapabilities[..., tools=ToolCapabilities[listChanged=null]],
  Info: Implementation[name=mini-file-server, version=1.0.0]
i.m.client.McpAsyncClient : Server response with Protocol: 2024-11-05,
  Info: Implementation[name=mksz948-time-server, version=1.0.0]
```

stdio 与 SSE 两台服务器同时接入成功，课程里讲师还在断点里验证过：ChatClient 构建完成时能看到每个连接的 ServerInfo（高德地图、FileSystem Server 0.2.0），与日志互为印证。顺带一个课程里的启动顺序经验：client 启动时会主动连接并检查各 server，所以要先起 server、再起 client，顺序反了启动阶段就会报连接失败。

## 二、关键一课：工具「被发现」不等于「交给模型」

课程在这里安排了一次精心设计的失败：集成完成后直接在网页里提问「请在目录下创建一个空的 HTML 文件，取名 abc.html」，AI 并没有调用 MCP 工具，而是回复了一堆「建议用终端命令手动创建」的步骤。工具明明已经发现了，为什么不用？

因为工具还躺在 MCP 客户端手里，没有交给大模型。这就是「买玩具」的比喻：买了玩具（MCP 客户端发现工具），还要把玩具交给熊孩子（把工具集挂到大模型的客户端上），孩子才会玩。在 Spring AI 里，「交」的动作发生在构建 ChatClient 的地方：注入 MCP 自动配置好的 `ToolCallbackProvider`，并调用 `defaultToolCallbacks`（来源：仓库 `ChatServiceImpl.java` 构造器）：

```java
// 构造器注入，自动配置方式（推荐）
public ChatServiceImpl(ChatClient.Builder chatClientBuilder, ToolCallbackProvider tools, ChatMemory chatMemory) {

    this.chatClient = chatClientBuilder
            .defaultToolCallbacks(tools)
            .defaultAdvisors(MessageChatMemoryAdvisor.builder(chatMemory).build())
            .build()
    ;
}
```

`ToolCallbackProvider` 是 MCP 客户端把发现的所有工具打包成的工具集；`defaultToolCallbacks(tools)` 把它设为 ChatClient 的默认工具——之后每次对话，模型都会拿到这份工具清单（名称、描述、参数 schema），才具备「自主选工具」的前提。`defaultAdvisors` 里的会话记忆是 9-13 的内容，此处可以先无视。补上这一行之后，课程再次提问「在目录下创建文件取名 xxx.html，内容是无锡一天旅游攻略，使用好看的 CSS+HTML 编写」，模型自己选中文件写入工具，服务器目录里真实出现了排版精美的攻略 HTML。

## 三、实测：A/B 对照复现「熊孩子」，再走通全链路

为了让这一课可复现，实测搭了一个三件套验证环境（全部显式标注非官方实现）：**自写的 Java 迷你 MCP stdio 服务器**（hutool 解析 JSON-RPC，提供 write_text_file/server_info 两个工具，打成 jar 由 `java -jar` 拉起，这样 temurin 容器里没有 npx 也能跑 stdio）+ **自写的 MCP SSE 服务器**（9-3 的变体，提供 get_current_time/add_numbers）+ **能发 tool_calls 的 OpenAI 兼容 mock 大模型**。验证工程按上文配置 1:1 搭建（Spring Boot 3.5.0 + Spring AI 1.0.0 + `spring-ai-starter-mcp-client`），mcp-server.json 声明 `"command": "java", "args": ["-jar", "/mcp/mcp-stdio-mini-server.jar"]`。一个 `chat.tools.enabled` 开关控制是否调用 `defaultToolCallbacks`，跑 A/B 两组：**同一段提问**「在目录 /workspace 下创建文件 mcp-demo.txt，写入 hello from spring ai mcp client」，真实结果：

**A 组（开关关，工具未交给模型）：**

```json
{"answer": "本轮请求未携带任何工具定义，我无法调用 MCP 工具。如需在目录下创建文件，建议你在服务器上手动执行创建命令。"}
```

mock 侧日志是 `tools: 0`，请求里根本没有工具定义，模型无从选择，只能「建议手动创建」。这就是课程第一次失败演示的机制还原。

**B 组（开关开，`defaultToolCallbacks` 生效）：**

```json
{"answer": "已完成：通过 MCP 工具 write_text_file 成功写入文件。工具返回：[{\"text\":\"OK, wrote 31 chars to /workspace/mcp-demo.txt\"}]"}
```

mock 侧日志还原了完整的智能体循环：

```text
MOCK-OPENAI got: ... | tools: 4 | hasToolResult: False
MOCK-OPENAI tool names: ['spring_ai_mcp_client_server1_get_current_time',
                         'spring_ai_mcp_client_server1_add_numbers',
                         'spring_ai_mcp_client_mini_file_write_text_file',
                         'spring_ai_mcp_client_mini_file_server_info']
MOCK-OPENAI got: ... | tools: 4 | hasToolResult: True
MOCK-OPENAI replied finish_reason: stop
```

模型第一次请求拿到了 **4 个工具定义**（两台服务器的工具合并交付），发出 `tool_calls` 选中写入工具；Spring AI 经 stdio 管道把调用转给迷你服务器，文件真实写盘后把结果回传给模型，模型生成最终回答。宿主机直接读取 `/workspace/mcp-demo.txt`，内容正是 `hello from spring ai mcp client`。**「一句话创建文件」从对话变成磁盘事实**，中间没有任何一行手工对接代码。容器用完即删。

这次实测还留下一个值得记住的细节：Spring AI 给 MCP 工具自动加了前缀，工具名形如 `spring_ai_mcp_client_<连接名>_<工具名>`（如 `spring_ai_mcp_client_mini_file_write_text_file`）。多服务器工具重名时，这个命名规则天然避免冲突；调试时在工具清单里也能一眼看出工具来自哪台服务器。

整个循环一张时序图收束：

```mermaid
sequenceDiagram
    participant M as 大模型 (mock)
    participant C as ChatClient (SpringAI)
    participant S as MCP stdio服务器
    participant E as MCP SSE服务器

    C->>M: prompt + 4个工具定义
    M-->>C: tool_calls: write_text_file(path, content)
    C->>S: tools/call (stdio 管道 JSON-RPC)
    S->>S: 真实写盘 /workspace/mcp-demo.txt
    S-->>C: OK, wrote 31 chars
    C->>M: 工具结果回传
    M-->>C: 最终回答（写入成功）
```

## 小结

- Spring AI 接入 MCP 两步走：`spring-ai-starter-mcp-client` + `spring-ai-mcp` 两个坐标；yml 里 `mcp.client` 开 enabled，SSE 远程服务配 `connections`（url + sse-endpoint），本地工具配 `stdio.servers-configuration` 指向 `mcp-server.json`。
- 启动即握手：日志可见每台服务器的协议版本与能力，断点里可查 ServerInfo，发现阶段无需写任何代码。
- 全章最重要的坑：**工具发现 ≠ 工具可用**。必须把自动配置的 `ToolCallbackProvider` 通过 `defaultToolCallbacks(tools)` 挂到 ChatClient 上，模型才能拿到工具清单。实测 A/B 对照：未交付时请求里 tools 为 0、模型只会建议手动操作；交付后模型自主发起 tool_calls。
- Spring AI 自动为 MCP 工具加 `spring_ai_mcp_client_<连接>_<工具>` 前缀，多服务器场景天然防重名。
- 实测全链路：模型 tool_calls → stdio JSON-RPC → 真实写盘 → 工具结果回传 → 最终回答；宿主机文件内容逐字节验证通过。
