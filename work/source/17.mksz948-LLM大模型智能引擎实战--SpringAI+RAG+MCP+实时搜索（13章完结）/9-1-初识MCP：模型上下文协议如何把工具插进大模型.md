# 9-1 初识 MCP：模型上下文协议如何把工具插进大模型

前面三章里，我们给大模型接上了知识库（RAG）和联网搜索（SearXNG），但这些都是**我们自己动手**做的集成：写检索、拼提示词、调接口，每接一种能力就要写一套胶水代码。本章进入课程的另一个主角——MCP（Model Context Protocol，模型上下文协议）。它是一个 2024 年发布的开放标准，目标只有一个：**给大模型提供统一、标准化的方式，去和外部工具、外部数据源通信**。本节把"它是什么、为什么需要、长什么样"讲透，并做一次真刀真枪的实测——在本地容器里跑起课程配置声明的官方 MCP 服务，走完真实的协议握手与工具调用。

## 一、为什么需要 MCP：模型的知识有边界

课程里有一个很直观的演示：直接问大模型"今天的日期是多少？现在几点了？"——它答不上来，只能根据训练数据胡乱猜测一个日期；再问"明天江苏南京的天气预报是怎样的？"——同样无能为力。原因很简单：**大模型的能力来自训练数据，训练数据有截止时间，它对"未来"和"外部世界"天然无知**。

第 7、8 章的 RAG 和联网搜索本质上就是在"喂"它外部信息，但那是我们自己做的集成。MCP 把这件事标准化了：如果有一个查询天气的开放 API、一个提供当前时间的服务、一个能操作系统文件的本地服务——按 MCP 规范包一层，大模型就能在对话中自主决定调用它们，于是"问明天南京的天气""帮我把这段代码写成 HTML 文件写入本地"都成为可能。一句话概括课程的定义：**MCP 让普通人通过自然语言，借助大模型自动调用一整套工具链**——查 SQL、项目发布、网页分析、生成报表、发送邮件、写入本地文件、规划旅游攻略（天气/时间/交通/航班），都在射程之内。

## 二、架构：从"每把锁配一把钥匙"到统一的 USB-C

MCP 官方给出的架构图有两层含义。第一层是**客户端-服务器模式**：你的应用（宿主）内置 MCP 客户端，一个客户端可以同时连接多个 MCP 服务器，每个服务器背后是一类工具——远程服务（Slack、Gmail、Google Calendar 这类在线 API）或本地数据源（本地文件等）。第二层是官方经典的 **USB-C 比喻**：MCP 就是外部工具与大模型之间的标准化接口，就像 USB-C 统一了设备的插口——工具不关心对面是 Windows 笔记本还是 MacBook，只要符合协议规范就能插上。

为什么这个统一如此重要？看接入成本。没有 MCP 时，N 个工具要被 M 个客户端（不同的大模型应用）使用，每个客户端都要为每个工具单独开发一套对接——M×N 套定制代码，工具越多、客户端越多，连线越密：

```mermaid
flowchart LR
    subgraph withoutMCP [without MCP: M x N 定制对接]
        A1[客户端1] --- T1[工具1]
        A1 --- T2[工具2]
        A1 --- T3[工具3]
        A2[客户端2] --- T1
        A2 --- T2
        A2 --- T3
        A3[客户端3] --- T1
        A3 --- T2
        A3 --- T3
    end
```

有了 MCP，每个工具只需实现**一个** MCP 服务器，所有客户端都通过统一的 MCP 协议接入——接入成本从 M×N 降到 M+N，连线从九根变成六根，且新增任何一个客户端或工具都只增加一条线：

```mermaid
flowchart LR
    subgraph withMCP [with MCP: 统一适配器 M + N]
        A1[客户端1] --> MCP[MCP 协议]
        A2[客户端2] --> MCP
        A3[客户端3] --> MCP
        MCP --> T1[MCP Server 工具1]
        MCP --> T2[MCP Server 工具2]
        MCP --> T3[MCP Server 工具3]
    end
```

左边是多对多的乱麻，右边是星型的清爽拓扑。这就是 MCP 迅速流行的原因：**厂商只需把自己的能力封装成一个 MCP Server，就能被所有遵循协议的客户端使用**。

## 三、协议视角：换汤不换药

看名字里的那个 P——Protocol，协议。我们其实早就天天在跟协议打交道：TCP/IP 管传输，HTTP 管网页与接口。做 Java 后端的同学最熟悉不过：自己的系统调用阿里、腾讯的在线 API，本质就是发一个 HTTP 请求、遵循一套约定好的参数和响应格式。MCP 的角色完全一样——**以前是你的本地系统调用外部在线 API，现在是大模型调用外部 MCP 工具**，本质没变，只是"调用者"从写死的业务代码变成了会自主决策的大模型：它读到用户意图后，自己挑工具、自己填参数，比传统接口调用更智能、更自动化。协议还规定了能力的自动发现——客户端接入后能"问"服务器提供了哪些工具，这正是下面实测要演示的。

在 Java 侧，MCP 早期 SDK 用起来比较繁琐，而 Spring AI 已经完全集成了 MCP，这也是本课程选择 Spring AI 落地的原因。MCP 官方 SDK 目前支持 Python、TypeScript、Java 三种语言，官方文档在 modelcontextprotocol.io。

## 四、客户端接入长什么样：课程仓库的真实配置

"插上工具"在工程里的形态就是一段配置。课程仓库 `mcp-client` 模块的 `application.yml` 里有一棵 MCP 客户端配置树（来源：仓库 `application.yml`）：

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
              sse-endpoint: /sse?key=****（密钥已脱敏）
            server2:
              url: http://localhost:9060
              sse-endpoint: /sse
        stdio:
          servers-configuration: classpath:mcp-server.json
```

两种接入方式已经能看到 MCP 架构的影子：`sse` 方式连远程 MCP 服务器（高德地图的在线工具、本机的另一个服务），`stdio` 方式通过一份 `mcp-server.json` 声明本地进程型工具（来源：仓库 `mcp-server.json`）：

```json
{
  "mcpServers": {
    "filesystem": {
      "command": "npx",
      "args": [
        "-y",
        "@modelcontextprotocol/server-filesystem",
        "/Volumes/lee/docker"
      ]
    }
  }
}
```

这份配置的含义：启动时用 `npx` 拉起官方的 filesystem MCP 服务器，把某个本地目录授权给它操作——一个"本地文件服务"就这么声明好了，后续章节会让大模型真正调用它。

## 五、实测：跑一个真实的 MCP 服务，走一遍协议握手

概念课最怕空对空，所以本节做了一次真实验证：在一个 node:20-alpine 一次性容器里，用课程配置里那条命令（`npx -y @modelcontextprotocol/server-filesystem /workspace`，实际使用 npmmirror 镜像源加速下载）把官方 filesystem MCP 服务器跑起来，再用一个小型驱动脚本以 **stdio 方式与它进行 JSON-RPC 2.0 通信**——这就是 MCP 协议的真实线缆格式。三步交互的真实输出：

**第一步 initialize 握手**，客户端报上协议版本与名字，服务器返回自己的能力：

```json
{"result": {"protocolVersion": "2024-11-05",
  "capabilities": {"tools": {"listChanged": true}},
  "serverInfo": {"name": "secure-filesystem-server", "version": "0.2.0"}},
 "jsonrpc": "2.0", "id": 1}
```

**第二步 tools/list 能力发现**，一次拿到全部 14 个工具：

```text
read_file, read_text_file, read_media_file, read_multiple_files,
write_file, edit_file, create_directory, list_directory,
list_directory_with_sizes, directory_tree, move_file,
search_files, get_file_info, list_allowed_directories
```

**第三步 tools/call 真实调用**，让这个 MCP 工具读取容器内 `/workspace/demo.txt`（事先放入 "hello mcp"）：

```json
{"result": {"content": [{"type": "text", "text": "hello mcp\n"}], ...},
 "jsonrpc": "2.0", "id": 3}
```

一个刚"插上"的工具服务，不需要任何定制对接代码，客户端就能自动发现它的 14 个能力并直接调用——**M×N 到 M+N 的架构承诺，在线缆层面得到了验证**。容器用完即删，不留常驻服务。这也预告了后续章节的形态：9-3 讲 stdio/SSE 两种通信机制，9-7 用 Spring AI 接入这两类服务器，9-8 起自己动手开发 MCP 工具。

## 小结

- MCP（Model Context Protocol）是 2024 年发布的开放标准：为大模型提供统一、标准化的外部工具与数据源交互方式，官方支持 Python/TypeScript/Java SDK，Java 侧经 Spring AI 集成后接入成本很低。
- 动机源于模型的知识边界：训练数据有截止时间，模型不知道"现在几点""明天天气"，需要外部工具补足。
- 架构上是客户端-服务器模式 + USB-C 式统一接口：没有 MCP 时 M×N 套定制对接，有 MCP 后降为 M+N，星型拓扑。
- 与 TCP/IP、HTTP 同类的"协议"思维：以前自己系统调外部 API，现在大模型调 MCP 工具——换汤不换药，且模型自主选工具、填参数，更智能。
- 接入形态就是配置：SSE 连远程服务器、stdio 挂本地工具进程（`mcp-server.json`）。
- 实测真实 MCP 服务器：initialize 握手、tools/list 发现 14 个工具、tools/call 读文件成功——协议契约与工具自动发现均成立。
