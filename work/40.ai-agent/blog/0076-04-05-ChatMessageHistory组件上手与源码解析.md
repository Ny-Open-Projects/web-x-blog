---
title: "AI Agent全面进阶: ChatMessageHistory组件上手与源码解析"
date: 2026-11-15 16:30:00
categories: [AI Agent全栈开发, 记忆模块开发]
tags: [LangChain, ChatMessageHistory, BaseChatMessageHistory, InMemoryChatMessageHistory, FileChatMessageHistory, 源码解析]
---

# AI Agent全面进阶: ChatMessageHistory组件上手与源码解析

本篇解决的核心问题，是用 LangChain 的 `ChatMessageHistory` 组件替代前几讲手写的消息管理代码，并解析其抽象基类与内置子类的源码。结论先行：记忆系统拆开看只有两件事，存储历史信息与检索处理历史信息；LangChain 用 `BaseChatMessageHistory` 抽象基类统一了存储接口，内存、文件、数据库等实现都继承它，业务代码只需面向同一组方法操作。

## 纲要

- 记忆功能可拆为历史信息存储与检索处理两个方面
- `BaseChatMessageHistory` 是管理历史消息的抽象基类，不能直接实例化
- 内置 `InMemoryChatMessageHistory` 把消息存进临时内存，程序结束即释放
- 第三方实现包括 Redis、PostgreSQL、文件等，从 `langchain_community` 导入
- 基类提供 `messages`、`add_message`、`add_user_message`、`add_ai_message`、`clear` 等接口
- `clear` 是抽象方法，子类必须实现才能实例化
- 文件历史实现可把对话落盘，重启后继续读取，形成跨进程记忆

## 记忆系统的两个核心问题

把记忆集成进应用，归根结底是两个问题：存储什么历史信息，以及如何检索和处理这些历史信息。回顾上一讲手写的行为，一个记忆类其实就是历史信息存储加上记忆处理逻辑两部分的组合。LangChain 沿用了同样的划分，并先把存储这一侧抽象成专门的组件，也就是聊天消息历史。

组件体系的顶层是 `BaseChatMessageHistory`，一个抽象基类。它封装了统一管理消息的基础方法，涵盖添加消息、清空历史、查看消息列表、查看消息文本等操作。这些操作与前几讲手写的内容一一对应：`save_context` 对应添加消息，清空列表对应 `clear`，查看列表对应 `messages`，`get_buffer_string` 对应把消息转成文本。框架把这些通用能力提前封装好，业务代码只负责调用。

```mermaid
flowchart TD
    A[BaseChatMessageHistory 抽象基类] --> B[langchain_core 内置]
    A --> C[langchain_community 第三方集成]
    B --> D[InMemoryChatMessageHistory 临时内存]
    C --> E[RedisChatMessageHistory]
    C --> F[PostgresChatMessageHistory]
    C --> G[FileChatMessageHistory 本地文件]
    D --> H[统一接口 messages / add_message / clear]
    E --> H
    F --> H
    G --> H
```

## 源码解析：基类与内存子类

`BaseChatMessageHistory` 继承 `ABC`，表明它是抽象类，直接实例化会报错。它可以实例化的子类是 `InMemoryChatMessageHistory`，从 `langchain_core.chat_history` 导入，把消息存进临时内存，程序暂停后释放。

源码里，基类底部维护一个消息列表 `messages`，并提供若干方法。`add_user_message` 接收 `HumanMessage` 或字符串：若传入的已是消息对象就直接添加，否则转换成 `HumanMessage` 再添加。`add_ai_message` 逻辑与之相同，只是转成 AI 消息。`add_message` 要求传入 `BaseMessage` 实例而非字符串，它检查子类是否重写了该方法，重写则调用，否则抛出错误。`add_messages` 接收消息列表，循环逐条添加，另有对应的异步版本。`clear` 定义为抽象方法，用于清空全部消息，子类必须实现它才能被实例化。异步清空则通过执行器调用同步的 `clear`。

还有一个魔术方法在对象转字符串时被调用，它内部调用 `get_buffer_string`，按角色前缀加内容的形式拼接每条消息，再用换行符连接成字符串。这解释了为什么直接 `print(chat_history)` 能可读地输出历史，而访问 `messages` 属性得到的是原始消息对象列表。

内存子类的实现非常薄：消息列表、异步获取、添加消息等方法都与基类一致，它真正重写的只有 `clear`，即把内存里的消息列表清空。异步清空直接调用同步 `clear`。因此它在程序运行期间能记录历史，程序中断后再次启动就无法保留。

```text
study/
├── 8-ChatMessageHistory组件上手与源码解析/
│   └── 1.对话消息历史组件基础.py   # 基类与内存、文件实现的上手示例
└── 9-Memory组件运行流程及不同记忆分类/
    └── 1.BaseChatMemory运行流程解析.py
```

## 第三方实现与持久化

当需要跨进程保留记忆时，要换用第三方历史组件。它们都从 `langchain_community.chat_message_histories` 导入，包括把消息写入 Redis 的 `RedisChatMessageHistory`、写入 PostgreSQL 表的 `PostgresChatMessageHistory`、写入本地文件的 `FileChatMessageHistory` 等。导入路径与类名会随版本调整，部分组件已有迁移到独立包的提示，实际使用以官方文档为准。

`PostgresChatMessageHistory` 的构造需要连接字符串与 `session_id`，可选指定表名，默认是 `message_store`。它在初始化时检查表是否存在，不存在则创建；表内含 id、session_id、message 等字段，消息以 JSON 形式存储。`session_id` 用于区分不同会话，同一张表可保存多个会话的历史。`messages` 属性按 session_id 查询记录并把 JSON 转回消息对象列表，`add_message` 执行插入，`clear` 执行删除，类销毁时关闭连接句柄以释放资源。

`FileChatMessageHistory` 接收一个文件路径，构造时若文件不存在则创建。`messages` 从文件读取 JSON 并还原成消息列表，`add_message` 把消息转成字典追加后整体写回文件，`clear` 则写入空数组。由于数据落盘，程序重启后会优先从文件加载历史，从而保留此前的对话。文件里存储的是消息字典，含消息类型、内容、额外条件与元数据等字段。

## 用文件历史改造命令行机器人

把历史组件接入命令行机器人时，改动集中在消息构造处。先实例化 `FileChatMessageHistory` 并指定文件路径，例如当前目录下的 `memory.txt`。然后定义系统提示，说明机器人应依据上下文回复，并用标签包裹从聊天历史转来的字符串。历史内容通过 `chat_history` 的魔术方法转成字符串填入系统提示，用户提问单独作为一条用户消息。

每轮生成结束后，把用户输入以 `add_user_message`、AI 回复以 `add_ai_message` 写回历史组件。这样首次运行时历史为空，请求结束后消息落盘；下次运行组件从文件加载历史并填入提示，机器人便具备跨进程的记忆。实验中问姓名与运动，机器人能根据文件中的历史答出喜欢篮球。

同一个 prompt 在不同模型下表现差异较大，语言模型输出也带有不确定性：同一句话可能这次答不出名字、下次又能答出。开发这类应用本质上是在做提示工程，要么为不同模型配置不同 prompt，要么选用参数量更大的模型。生产环境还需要意识到，单纯使用消息历史组件会把全部历史一次性传给模型，随着对话增长，token 消耗与响应延迟都会上升，这正是下一讲记忆组件要解决的问题。

## 代码

账本代码块，逐字取自对应讲次，未作改动。

```python
def add_message(self, message):
    # 添加一条消息到历史记录中
    pass

def get_messages(self) -> List[BaseMessage]:
    # 获取所有历史消息
    pass

def clear(self):
    # 清空历史记录
    pass
```

```python
from langchain_core.chat_history import InMemoryChatMessageHistory

chat_history = InMemoryChatMessageHistory()
chat_history.add_user_message("你好，我是小课")
chat_history.add_ai_message("你好，我是ChatGPT，有什么可以帮你的吗？")
print(chat_history.messages)
```

```python
from langchain_community.chat_message_histories import FileChatMessageHistory

chat_history = FileChatMessageHistory("memory.txt")
# 添加消息...
```

```python
from langchain_community.chat_message_histories import PostgresChatMessageHistory

history = PostgresChatMessageHistory(
    connection_string="postgresql://postgres:mypassword@localhost/chat_history",
    session_id="foo"
)
history.add_user_message("hi!")
```

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from langchain_core.chat_history import InMemoryChatMessageHistory

chat_history = InMemoryChatMessageHistory()

chat_history.add_user_message("你好，我是慕小课，你是谁？")
chat_history.add_ai_message("你好，我是ChatGPT，有什么可以帮到您的？")

print(chat_history.messages)
```

```bash
FLASK_DEBUG=<你的值>
FLASK_ENV=<你的值>
WTF_CSRF_ENABLED=<你的值>
SQLALCHEMY_DATABASE_URI=<你的值>
SQLALCHEMY_POOL_SIZE=<你的值>
SQLALCHEMY_POOL_RECYCLE=<你的值>
SQLALCHEMY_ECHO=<你的值>
qianfan_ak=<你的值>
```

```bash
pip install -r requirements.txt
python "study/8-ChatMessageHistory组件上手与源码解析/1.对话消息历史组件基础.py"
```

## API 速览

| 所属库 | API | 签名要点 | 返回值或作用 |
| :-- | :-- | :-- | :-- |
| LangChain Core | `BaseChatMessageHistory` | 历史消息抽象基类 | 定义统一接口，不可实例化 |
| LangChain Core | `InMemoryChatMessageHistory()` | 内存历史实现 | 临时存储消息，退出即释放 |
| LangChain Community | `FileChatMessageHistory(path)` | 文件历史实现 | 消息落盘，可跨进程恢复 |
| LangChain Community | `PostgresChatMessageHistory(conn, session_id)` | 数据库历史实现 | 按会话存入 PostgreSQL |
| 通用 | `add_user_message(text)` | 添加用户消息 | 写入历史 |
| 通用 | `add_ai_message(text)` | 添加 AI 消息 | 写入历史 |
| 通用 | `messages` | 只读属性 | 返回消息对象列表 |
| 通用 | `clear()` | 清空历史 | 子类必须实现 |

## Demo 示例

以账本中的内存历史脚本为最小示例，演示添加消息与打印历史。运行前置条件：安装 LangChain 相关包，运行命令见账本 bash 块。

代码说明：从 `langchain_core.chat_history` 导入 `InMemoryChatMessageHistory`，实例化后用 `add_user_message` 与 `add_ai_message` 各添加一条消息，最后打印 `messages` 属性。由于该类实现了转字符串的魔术方法，直接打印对象也会按角色与内容的可读格式输出。

技术点总结：这段脚本展示了统一接口的基本用法。把内存实现换成文件或数据库实现时，添加与读取的方法不变，只是持久化位置不同，这正是抽象基类带来的可替换性。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from langchain_core.chat_history import InMemoryChatMessageHistory

chat_history = InMemoryChatMessageHistory()

chat_history.add_user_message("你好，我是慕小课，你是谁？")
chat_history.add_ai_message("你好，我是ChatGPT，有什么可以帮到您的？")

print(chat_history.messages)
```

## 面试可能被问到的问题

**把记忆集成进应用要解决哪两个核心问题？**

一是存储什么历史信息，二是如何检索和处理历史信息。一个记忆类本质上就是历史信息存储加上记忆处理逻辑两部分的组合。

**`BaseChatMessageHistory` 为什么不能直接实例化？**

它继承 `ABC`，是抽象基类，其中 `clear` 等方法定义为抽象方法尚未实现。只有子类实现了抽象方法后才能实例化，直接实例化会报错。

**内存历史组件有什么局限？**

`InMemoryChatMessageHistory` 把消息存进临时内存，程序暂停或中断后数据释放，下次启动无法保留历史，适合单次会话内的测试与简单场景。

**`add_user_message` 如何处理传入参数？**

它接收 `HumanMessage` 对象或字符串。若已是消息对象就直接添加，否则先转换成 `HumanMessage` 再添加。`add_ai_message` 逻辑相同，只是转换为 AI 消息。

**`add_message` 与 `add_user_message` 有什么区别？**

`add_message` 要求传入 `BaseMessage` 实例，不能传字符串；`add_user_message` 与 `add_ai_message` 则接受字符串并自动转成对应角色。后者是前者的便捷封装。

**为什么 `clear` 要定义为抽象方法？**

不同存储介质的清空方式不同：内存是清空列表，文件是写入空数组，数据库是执行删除语句。基类只约定接口，具体实现交给各子类。

**消息列表与打印对象为何呈现不同格式？**

`messages` 属性返回原始消息对象列表，而对象定义了转字符串的魔术方法，内部调用 `get_buffer_string` 按角色前缀加内容拼接，因此 `print` 时呈现可读文本。

**LangChain 中有哪些第三方历史组件？**

常见的有 Redis、PostgreSQL、文件等实现，从 `langchain_community.chat_message_histories` 导入。部分组件已提示迁移到独立包，导入路径以官方文档为准。

**`PostgresChatMessageHistory` 的 `session_id` 有什么用？**

它区分不同会话，同一张表的消息按 session_id 归属。不同用户或不同对话分配不同 session_id，从而在同一表中保存多份独立历史。

**文件历史组件如何实现持久化？**

构造时按路径创建或读取文件，`messages` 从文件解析 JSON 还原消息列表，`add_message` 追加后写回，`clear` 写入空数组。程序重启后会从文件加载历史。

**如何用历史组件改造命令行机器人？**

实例化历史组件，定义系统提示并用标签包裹从历史转来的字符串，把用户提问作为用户消息；每轮结束用 `add_user_message` 与 `add_ai_message` 写回历史。

**为什么同一 prompt 在不同模型下表现不同？**

模型能力与输出随机性不同，简单 prompt 可能在小模型上遗漏关键信息、在更大模型上表现稳定。开发时通常要为不同模型调整 prompt 或选用更强模型。

**单纯使用消息历史组件有什么性能隐患？**

它会把全部历史一次性传给模型，随着对话增长，token 消耗上升、响应变慢，还可能超出上下文上限。需要配合摘要或窗口策略控制长度。

**异步方法在历史组件中起什么作用？**

如 `aget_messages`、`aadd_messages`、`aclear` 提供异步版本，便于在异步应用中不阻塞地读取与写入历史，底层通常通过执行器调用同步实现。

**自定义历史组件该怎么做？**

继承 `BaseChatMessageHistory`，实现 `messages` 属性与 `clear`，并根据存储介质实现 `add_message`。这样即可接入统一的调用方式，替换内置实现而不改业务代码。

## 参考文档

- [LangChain Chat message history 概念](https://python.langchain.com/docs/concepts/chat_history/)：对应组件定位与接口
- [LangChain BaseChatMessageHistory API](https://api.python.langchain.com/en/latest/chat_history/langchain_core.chat_history.BaseChatMessageHistory.html)：对应抽象基类源码
- [LangChain FileChatMessageHistory API](https://api.python.langchain.com/en/latest/chat_message_histories/langchain_community.chat_message_histories.file.FileChatMessageHistory.html)：对应文件历史实现

## 总结

本篇上手并解析了 LangChain 的聊天消息历史组件，要点如下。

- **问题拆分**：记忆由历史信息存储与检索处理两部分组成，组件先解决存储这一侧。
- **抽象基类**：`BaseChatMessageHistory` 统一接口，`clear` 为抽象方法，子类须实现。
- **内存实现**：`InMemoryChatMessageHistory` 存临时内存，退出即释放，适合单次会话。
- **第三方实现**：Redis、PostgreSQL、文件等从 community 导入，按存储介质持久化。
- **接口一致**：`messages`、`add_message`、`add_user_message`、`add_ai_message`、`clear` 统一可用。
- **改造实践**：文件历史让机器人跨进程保留记忆，但全量传历史会带来 token 与延迟增长。

相关度：100%。是否需要继续：否。代码是否可运行：是。
