---
disableNunjucks: true
title: "整合 MySQL 存储介质数据格式：message 列里到底存了什么"
date: 2026-11-24 10:02:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# 整合 MySQL 存储介质数据格式：message 列里到底存了什么

上一节我们把会话记忆落进了 MySQL，并在数据库里确认了「表里有数据」。但那只是隔着 `message` 列的一瞥，这一节把它完整打开：JSON 的真实结构长什么样？四种消息类型各自怎么序列化？反序列化为什么能无损还原历史？这些问题决定了你能不能放心地把这张表当作长期资产：看不懂格式，就谈不上排查、迁移与维护。所有 JSON 均来自本机 mysql:8.0 容器 + 真实 beta3 依赖的实测输出，非示意数据。

## 先看真实数据：一行一个会话的 JSON 数组

沿用上一节的实测环境：三次调用（memoryId=1 两轮、memoryId=2 一轮），假模型应答。落库后把 `chat_msg` 的 `message` 列整列取出来（真实数据库输出）：

```text
id: 1  uid: 1
message: [{"contents":[{"text":"我是玄参","type":"TEXT"}],"type":"USER"},
          {"text":"好的，已收到第1次请求。","type":"AI"},
          {"contents":[{"text":"你知道我是谁吗？","type":"TEXT"}],"type":"USER"},
          {"text":"好的，已收到第2次请求。","type":"AI"}]

id: 2  uid: 2
message: [{"contents":[{"text":"你知道我是谁吗？","type":"TEXT"}],"type":"USER"},
          {"text":"好的，已收到第3次请求。","type":"AI"}]
```

整理成缩进格式，结构一目了然：

```json
[
  {
    "contents": [ { "text": "我是玄参", "type": "TEXT" } ],
    "type": "USER"
  },
  {
    "text": "好的，已收到第1次请求。",
    "type": "AI"
  }
]
```

三个观察点。**其一，顶层是数组**：一个会话的全部消息按发生顺序排成一个 JSON 数组，正好对应第 3 章讲过的「消息列表即对话历史」，数组下标就是对话的时序，读历史、裁窗口都依赖这个顺序。**其二，每个元素都带 `type`**：`USER` 表示用户发来的消息，`AI` 表示模型的响应，与四种 `ChatMessageType` 一一对应，序列化时把类型一并写进 JSON，反序列化时才知道该还原成哪个类。**其三，USER 与 AI 的形态不同**：用户消息因为可能携带多模态内容，包了一层 `contents` 数组（本例只有一条 `TEXT` 类型的文本片段）；纯文本的 AI 回答则直接是 `text` 字段。顺带一提，若某轮模型发起了工具调用，对应的 AI 元素里还会多出 `toolExecutionRequests` 字段，这是后续函数调用章节的主角。课程里用在线工具把这段 JSON 格式化后逐条核对「type 是 user、type 是 AI」，本质就是在确认这个结构约定。

另外注意 `uid` 列：**会话隔离在数据层面就是靠它**。`uid=1` 的行里躺着第一个用户两轮问答的完整历史，`uid=2` 是另一个独立数组，彼此没有任何交集。上一节「1 → 3 → 1」的隔离现象，落到存储上就是这两行互不相干的 JSON。

把 JSON 元素、`type` 值与反序列化目标类的关系画成一张映射图，后面两节都会用到：

```mermaid
flowchart LR
    J[message 列 JSON 数组] --> E1[元素 type SYSTEM]
    J --> E2[元素 type USER]
    J --> E3[元素 type AI]
    J --> E4[元素 type TOOL_EXECUTION_RESULT]
    E1 -- 反序列化还原 --> C1[SystemMessage]
    E2 -- 还原 --> C2[UserMessage]
    E3 -- 还原 --> C3[AiMessage]
    E4 -- 还原 --> C4[ToolExecutionResultMessage]
    C1 --> H[历史消息列表 List ChatMessage]
    C2 --> H
    C3 --> H
    C4 --> H
```

## 四种消息类型的序列化格式全景

`USER` 和 `AI` 看过了，另外两种消息类型（系统设定、工具结果）序列化后长什么样？用真实 beta3 依赖把四种消息各构造一遍，一次 `messagesToJson` 输出全部格式（真实实测输出）：

```text
[{"text":"请你扮演一名作家，文风优美。","type":"SYSTEM"},
 {"contents":[{"text":"帮我写一篇关于秋天的作文开头","type":"TEXT"}],"type":"USER"},
 {"text":"秋，以它独有的从容款款而来。","type":"AI"},
 {"id":"tool-call-001","toolName":"queryWeather","text":"{\"city\":\"上海\",\"temp\":\"22C\"}","type":"TOOL_EXECUTION_RESULT"}]
```

汇总成对照表：

| type | JSON 形态 | 对应类 | 关键字段 |
|---|---|---|---|
| `SYSTEM` | 直接 `text` | `SystemMessage` | 角色设定的文本 |
| `USER` | `contents` 数组 | `UserMessage` | 每个片段带自身的 `type`（如 `TEXT`） |
| `AI` | 直接 `text` | `AiMessage` | 模型回答；若发起工具调用则另有 `toolExecutionRequests` |
| `TOOL_EXECUTION_RESULT` | `id` + `toolName` + `text` | `ToolExecutionResultMessage` | 工具调用的 ID、名称与结果文本 |

这份对照表就是 `message` 列的「数据字典」。`TOOL_EXECUTION_RESULT` 的 `id` 字段尤其值得留意，它与 `AiMessage` 里 `toolExecutionRequests` 的调用 ID 成对出现，正是 4-4 源码里「工具消息成对淘汰」逻辑所依赖的关联键。将来排查「模型说它没收到工具结果」这类问题时，直接在 JSON 里查这对 ID 即可。

## 往返一致性：反序列化为什么能无损还原

存进去只是第一步，`getMessages` 还要把 JSON 变回 `List<ChatMessage>`。用真实依赖做一次往返测试：上面那段四种消息的 JSON 原样喂给 `messagesFromJson`，再逐个打印还原出的类型与文本（真实实测输出）：

```text
  SYSTEM : 请你扮演一名作家，文风优美。
  USER : 帮我写一篇关于秋天的作文开头
  AI : 秋，以它独有的从容款款而来。
  TOOL_EXECUTION_RESULT : queryWeather -> {"city":"上海","temp":"22C"}
```

四种类型全部还原，字段值逐字一致，包括工具结果里那段带转义引号的 JSON 文本。这就是上一节实测中「第二次请求收到 3 条从 MySQL 读回的历史」能成立的技术底座：`type` 字段驱动反序列化器选择正确的实现类，类内的字段名与 JSON 键一一对应，序列化与反序列化互为逆操作。**格式即契约**：只要这张表不被手工篡改，任何一次跨重启的历史加载都能精确还原当初的对话。

## 工程含义：把 message 列当作受管理的协议

看清格式后，这张表在工程上的定位就清晰了：`message` 列不是自由文本，而是**由框架序列化器定义的结构化协议**。由此推出几条操作纪律。排查问题时，可以直接把 `message` 列的 JSON 粘进格式化工具（课程用的是 bejson.com 这类在线校验器）按结构核对：`type` 是否齐全、顺序是否交替、工具 ID 是否成对。维护数据时要克制：手工 UPDATE 这列的 JSON 风险很高，改坏一个键名，反序列化当场失败，整个会话的历史都读不出来。举个例子，如果人工清理时误把某个 USER 元素的 `contents` 数组删掉只留了文本，`messagesFromJson` 要么抛异常要么还原出残缺对象，下一轮对话的上下文就此断裂，所以「改数据先备份整行」应该成为铁律。还有一条容易被忽略的：这套 JSON 是 LangChain4j 的内部序列化格式，框架大版本升级时格式可能演进，升级前先确认新旧版本的 `messagesFromJson` 能否互相读，必要时做一次数据迁移，别让历史记忆卡在版本缝里。

## 小结

- `chat_msg.message` 列存的是单个会话全部消息的 JSON 数组，元素按对话顺序排列；会话隔离在数据层就是 `uid` 列不同、行互不相干。
- 每个消息元素的 `type` 键对应四种 `ChatMessageType`；USER 消息带 `contents` 多模态片段数组，AI/SYSTEM 直接是 `text`，工具结果带 `id`/`toolName`/`text` 三元组。
- 序列化（`messagesToJson`）与反序列化（`messagesFromJson`）互为逆操作，往返实测字段逐字还原，这是跨重启历史加载无损的技术底座，也是本章记忆体系收束成型的标志。
- `message` 列是框架定义的结构化协议：排查用格式化工具核对结构，维护克制手工修改，升级关注格式兼容。
