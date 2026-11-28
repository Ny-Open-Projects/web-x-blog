---
disableNunjucks: true
title: "Cursor 集成 MCP 工具 - 本地：一份 mcp.json 让 AI 动你的文件系统"
date: 2026-11-23 10:32:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# Cursor 集成 MCP 工具 - 本地：一份 mcp.json 让 AI 动你的文件系统

平台篇解决了「工具从哪找」，这一节开始真正上手接入，载体选的是 **Cursor**：一款 AI 代码编辑器，支持 macOS、Windows、Linux。下面把课程演示完整复述：从安装、选模式，到把官方 filesystem 服务器写进 `mcp.json`，再到用一句自然语言让 AI 在指定目录创建 HTML 文件。更有说服力的是实测环节：**驱动脚本直接解析上文展示的那份 `mcp.json`，按配置拉起服务器，逐字复现课程同款任务**，配置文件本身成为可执行证据。

## 一、为什么选 Cursor：VS Code 的「AI 原生版」

支持 MCP 接入的客户端不少，Claude、VS Code 的各类插件都可以，课程选 Cursor 的理由很实际：安装时它询问是否集成 VS Code，确认后**本地的插件、配置、使用习惯无缝迁移**；界面与 VS Code 同源，扩展面板、侧边栏都在熟悉的位置。默认内置 Claude 3.5 Sonnet 模型，装完即用。侧边栏的聊天面板有两种模式要分清：**Ask（问答）** 与 **Agent（智能体）**，默认是后者。关键规则只有一条：**要让 AI 操作 MCP 工具，必须用 Agent 模式**：Ask 模式只聊天不动手。

## 二、接入三步：设置页、mcp.json、绿点亮起

1. **打开配置**：右上角设置按钮 → **Tools & Integrations** → **MCP Tools** → 点击 **Add Custom MCP**，Cursor 会打开 `mcp.json` 配置文件，按 `a` 键进入编辑模式。
2. **粘贴配置**：从魔搭 MCP 广场（或官方 servers 仓库）把 filesystem 服务器的配置片段复制进来，再把授权目录改成自己的真实路径。目录参数可以配多个，课程演示删掉了桌面路径、只留一个自己的文件夹。
3. **刷新确认**：保存后回到 Tools 页面先关闭再开启、稍等片刻，服务条目旁的**小圆点变成绿色**即代表可用，展开就是它提供的全部工具。

配置文件长这样（本节实测使用的原文件，Cursor 的 `mcp.json` 格式）：

```json
{
  "mcpServers": {
    "filesystem": {
      "command": "npx",
      "args": [
        "-y",
        "@modelcontextprotocol/server-filesystem",
        "/workspace"
      ]
    }
  }
}
```

四个要素对应 9-3 学过的 stdio 传输：`command` 是拉起命令（npx，基于 Node.js 环境的工具启动器，`-y` 跳过安装确认）、`args` 是参数（服务器包名 + 授权目录）、条目名（filesystem）会成为工具名的前缀、最后一个参数是被授权操作的目录，MCP 服务器的安全边界就从这里划定。课程还顺手展示了一个排错样本：配置写坏时设置页会报 `Global mcp config: JSON syntax error: Unexpected end of JSON input`，**JSON 没写全就保存是最常见的翻车点**，报错直指「输入意外结束」，对照补全即可。

## 三、Agent 实战：一句话创建 HTML 文件

绿点亮起后，课程版本显示 filesystem 有 11 个工具可用（本节实测的最新版为 14 个，工具集随版本略有增减）。关掉旧会话、新开一个 Agent 模式对话，输入课程同款指令：「在这个目录下创建一个 html 的文件，文件的内容是 hello world」。AI 随后的行为值得逐帧看：它先规划「在指定目录下创建 Hello World 内容的 HTML 文件」，然后**自动选中 `write_file` 工具**，注意工具名带上了服务器前缀 `mcp_filesystem_write_file`，并弹出参数确认，点击 **Run Tool** 才真正执行；写入完成后它又**主动调用 `mcp_filesystem_read_file` 读回文件做校验**，最后汇报创建结果。目录里多出的 `index.html` 双击打开，完整的 HTML 结构与 helloworld 内容赫然在目。

这个过程正是 9-2 场景篇「编程智能体」的技术底座：模型读到了 tools/list 里 14 个工具的清单与参数 schema，读懂了自然语言指令，自己挑选工具、自己填路径和内容，人只需要在 Run Tool 处把关确认。Agent 的一轮执行循环如下：

```mermaid
flowchart LR
    A[用户一句自然语言指令] --> B[Agent 读取工具清单与参数schema]
    B --> C[模型自主选择工具并填参数]
    C --> D{Run Tool 人工确认}
    D -- 确认 --> E[执行 MCP 工具调用]
    E --> F[回读结果校验]
    F --> G{是否符合目标}
    G -- 否 --> C
    G -- 是 --> H[向用户汇报结果]
```

## 四、实测：让 mcp.json 自己「跑」起来

Cursor 内部做的事可以还原成一个最小客户端：**读配置 → 按配置拉起服务器 → 握手 → 发现工具 → 执行任务**。实测就照此编写了一个配置驱动的验证脚本（显式说明：模型决策环节由脚本代替，「选哪个工具、填什么参数」由任务脚本指定；协议调用全部真实）。脚本读取的正是第二节展示的那份 `mcp.json`，逐字解析 `command`/`args` 并在 node:20-alpine 一次性容器内执行（`/workspace` 挂载到宿主机目录），真实输出：

```text
config parsed OK, servers: ['filesystem']

== server 'filesystem' -> secure-filesystem-server 0.2.0 ==
tools discovered: 14
read_file, read_text_file, read_media_file, ..., get_file_info, list_allowed_directories

== tools/call write_file ==
{"content": [{"type": "text", "text": "Successfully wrote to /workspace/index.html"}]}

== tools/call read_text_file ==
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <title>helloworld</title>
</head>
<body>
    <h1>helloworld</h1>
</body>
</html>
```

任务链与课程演示完全同构：`write_file` 写入 → `read_text_file` 读回校验。文件从宿主机直接读取，内容与 MCP 工具回读的逐字节一致。**那份 `mcp.json` 里没有任何一行多余的东西**：客户端只需解析它，就能获得全部 14 个工具的调用能力。容器用完即删。

## 小结

- Cursor 接入 MCP 三步走：Tools & Integrations → Add Custom MCP → 编辑 `mcp.json`；工具必须配合 **Agent 模式**才会被模型调用，Ask 模式只答不做。
- `mcp.json` 四要素：条目名（工具名前缀）、`command`（如 npx）、`args`（包名 + 授权目录，可多个）、保存后绿点亮起才算接入成功；JSON 写坏会报 syntax error，保存前先过一遍语法。
- Agent 执行的标准动作：模型按 tools/list 的清单自主选工具（`mcp_filesystem_write_file` → `mcp_filesystem_read_file` 校验），Run Tool 处人工确认落地。
- 实测证明配置即能力：验证脚本解析同一份 `mcp.json`，按配置拉起服务器、发现 14 个工具、复现「创建 helloworld HTML」任务链，文件真实写入宿主机。
- 排错锚点：服务不亮绿灯先查 JSON 语法，再看目录授权（目录不可达时服务器会直接拒绝启动）。
