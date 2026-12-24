---
disableNunjucks: true
title: "Cursor 集成 MCP 服务 - 远程：SSE 线缆接入高德地图 MCP"
date: 2026-11-23 10:34:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# Cursor 集成 MCP 服务 - 远程：SSE 线缆接入高德地图 MCP

上一节接的是本机 stdio 工具，这一节把线缆换成 **SSE，接入远程 MCP 服务**：课程选的案例是高德地图 MCP Server（mcp.amap.com），当时最火的玩法就是「一句话生成旅游攻略」。先走完课程的完整接入路径（注册开发者 → 创建应用和 Key → 修改 mcp.json → 绿点亮起 → 生成北京两日游攻略页），再实测一个更有含金量的论断：**一份 mcp.json 可以同时声明本地 stdio 与远程 SSE 两类服务**，客户端一次接入、跨服务器协同调用。课程里「两种方式都集成」的收束句，实测给出了协议层的证据。

## 一、接入准备：注册、建应用、领 Key

远程服务与本地工具的第一个差别：它跑在别人的服务器上，所以**身份凭证是前置条件**。高德开放平台 MCP Server 的接入步骤：注册成为开发者（需要实名认证）→ 在控制台「应用管理」里**创建一个新应用** → 在应用里**添加一个 Key**：这个 Key 就是调用远程 MCP 服务的通行证，配置时填进 URL 的 query 参数。课程特别提醒：**Key 不要泄露**，泄露等于把你的调用配额和安全边界交了出去。

## 二、配置：在已有配置旁「追加」一个 SSE 条目

高德 MCP Server 文档提供了「快速接入」片段，Cursor 用户直接复制即可。但课程点了一个非常容易翻车的细节：`mcp.json` 里**已经有 filesystem 服务**，新服务不能整份覆盖粘贴，只能在 `mcpServers` 里**补一个逗号、追加一个条目**，保持 JSON 合法。追加后的配置如下（高德条目形如课程演示，真实使用时换成自己的 Key；本节实测的对应配置见第四节）：

```json
{
  "mcpServers": {
    "filesystem": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "/your/dir"]
    },
    "amap-amap-sse": {
      "url": "https://mcp.amap.com/sse?key=你的Key"
    }
  }
}
```

对比上一节，两处本质变化：条目的值从 `command`/`args` 变成了 **`url`**，这正是 9-3 讲的传输分野：本地进程走 stdio，远程服务走 SSE；而接入语言的骨架完全不变，还是那棵 `mcpServers` 树。保存刷新后，设置页里**两个条目同时绿点**，高德 MCP 共提供 15 个工具（地图、路径规划、天气等出行全家桶）。

## 三、Agent 实战：一句话生成北京两日游攻略页

课程的综合指令把两个服务的工具串在了一条链上：「请帮我制定一份去北京游玩的两天攻略，使用漂亮的 HTML + CSS 编写，写入到某目录，文件名为北京.html」。Agent 的执行过程：模型先用高德 MCP 的出行工具取真实信息（景点、路线），再套上自己擅长的 HTML5 + CSS 技能组织页面，调用 filesystem 的 `write_file` 落盘（Run Tool 确认），生成包含 Day 1（天安门广场 → 故宫博物院 → 王府井）与 Day 2 行程、带完整样式的 `北京.html`，浏览器打开即是一张排版精美的攻略页。课程随之给出两个延伸方向：这类页面可以直接**内嵌到小程序或 APP** 里展示；也可以再接一个数据库 MCP 工具，把攻略内容直接写进数据库。

一句话串起两种线缆、多个服务器的能力——这就是 MCP 化之后 AI 应用的日常形态。客户端同时持有两类连接、在一次任务里交叉调用的时序如下：

```mermaid
sequenceDiagram
    participant CL as 客户端 (Cursor/Agent)
    participant FS as filesystem服务器 (stdio)
    participant RM as 远程MCP服务器 (SSE)

    CL->>FS: 拉起子进程 + initialize (stdio管道)
    CL->>RM: GET /sse 收到 endpoint 事件 (SSE)
    CL->>RM: POST initialize -> message 事件返回
    CL->>RM: tools/call get_current_time
    RM-->>CL: message 事件: 2026-11-21 11:18:34
    CL->>FS: tools/call write_file (攻略含该时间戳)
    FS-->>CL: Successfully wrote to /workspace/beijing.html
    CL->>FS: tools/call read_text_file 校验
```

## 四、实测：一份配置、两种传输、跨服务器协同

课程的「两种方式都集成」值得协议级验证。实测构造了一份**同时声明两类服务的 `mcp.json`**（远程服务用自研的 MCP SSE 服务器 `time-sse` 顶替高德；显式标注：本环境无法访问外部 mcp.amap.com，但 SSE 传输协议与 Cursor 的 url 形态完全一致）：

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

验证脚本解析这份配置后按条目类型自动分流：`command` 条目走 stdio（node:20-alpine 一次性容器拉起官方 filesystem 服务器），`url` 条目走 SSE（连接 time 服务器，收到 endpoint 事件与 sessionId）。真实输出：

```text
config parsed OK, servers: ['filesystem', 'time-sse']

stdio  'filesystem' -> secure-filesystem-server 0.2.0
   tools: [read_file, read_text_file, write_file, edit_file, ...] (14 个)

SSE endpoint event -> /messages?sessionId=8e0c4f76...
sse    'time-sse' -> mksz948-time-server 1.0.0
   tools: [get_current_time, add_numbers]

get_current_time -> 2026-11-21 11:18:34
write_file -> Successfully wrote to /workspace/beijing.html
read back contains time: True
```

最后一个任务刻意做了**跨服务器数据流**：先从 SSE 服务调 `get_current_time` 拿到真实时间 `2026-11-21 11:18:34`，再把它写进 filesystem 的 `write_file` 参数，生成一份带「Generated at」时间戳的北京攻略 HTML；`read_text_file` 读回并确认时间在文中（True）。宿主机直读 `beijing.html`，内容逐字节一致。**一份配置、两种线缆、两台服务器、一次协同**：mcpServers 配置树的扩展性在这里得到了完整展示。

## 小结

- 远程 MCP 接入的前置是身份凭证：注册开发者 → 创建应用 → 添加 Key，Key 即安全边界，切勿泄露。
- Cursor 的 mcp.json 支持多服务共存：在已有条目后补逗号追加新条目即可；本地服务用 `command`/`args`（stdio），远程服务用 `url`（SSE，如高德 `https://mcp.amap.com/sse?key=...`）。
- 高德地图 MCP 提供 15 个出行类工具，与 filesystem 等本地工具可被同一个 Agent 混合编排——攻略生成（远程取数 + 本地落盘）就是典型组合。
- 实测协议级验证：一份配置双传输接入（stdio 14 工具 + SSE 2 工具），跨服务器任务「时间服务取数 → 文件服务落盘 → 回读校验」全链路真实通过。
- 课程至此完成本地与远程两种集成的对仗，下一节进入 Spring AI 编程环节，把同样的两种传输写进 Java 代码。
