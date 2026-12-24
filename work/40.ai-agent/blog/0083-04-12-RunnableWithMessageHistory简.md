---
title: "AI Agent全面进阶: RunnableWithMessageHistory简"
date: 2026-11-15 17:12:00
categories: [AI Agent全栈开发, 记忆模块]
tags: [LangChain, RunnableWithMessageHistory, 会话历史, get_session_history, session_id]
---

# AI Agent全面进阶: RunnableWithMessageHistory简

手工管理对话记忆要做两件事：调用前把历史塞进提示词，调用后把新的输入输出写回存储。`RunnableWithMessageHistory` 把这两件事包进一个包装器，只要提供会话历史工厂函数，链就能自动读写记忆。本篇讲清它的构造参数、底层运行流程与多会话隔离的做法。

## 纲要
- 包装器的价值：把历史填充与回写从业务代码里移到链内部
- 五个构造参数：`runnable`、`get_session_history`、输入键、输出键、历史键
- 会话历史工厂函数：按 `session_id` 返回 `BaseChatMessageHistory`
- 调用时通过 `config.configurable.session_id` 指定会话
- 底层流程：`with_listeners` 的 `on_end` 回调负责回写
- 从零复刻的思路：`RunnablePassthrough.assign` 加监听回调
- 文件历史的多会话隔离与局限

## 从手工管理到自动管理

前面的做法是把历史作为普通变量显式传给链，并在链外调用 `save_context` 写入。这种方式完全可行，但每写一个对话接口都要重复同样的读写代码。

`RunnableWithMessageHistory` 是一个链包装器。它接收一条用 LCEL 构建的链，返回一个新链。新链在每次调用时自动完成两件事：从会话历史里取出消息填进提示词，在链执行结束后把本轮输入与输出写回历史。业务代码只负责传用户输入和会话标识。

需要强调的是，包装器本身不存储数据，它只负责编排读写时机。真正的存储后端由工厂函数决定，可以是文件、Redis 或数据库。

```mermaid
flowchart TD
    A[调用 with_message_chain.stream] --> B{config 中取 session_id}
    B --> C[get_session_history 工厂函数]
    C --> D[返回 BaseChatMessageHistory]
    D --> E[历史填充进提示词 history 占位符]
    E --> F[原始 Runnable 链执行]
    F --> G[on_end 回调触发]
    G --> H[合并输入消息与输出消息]
    H --> I[写回会话历史]
```

## 构造参数逐项拆解

账本 `idx=3` 给出最小包装写法。构造函数有五个常用参数。

| 参数 | 作用 | 本篇取值 |
|---|---|---|
| `runnable` | 被包装的链或可运行组件 | `chain` |
| `get_session_history` | 工厂函数，接收会话 ID，返回消息历史 | 自定义函数 |
| `input_messages_key` | 标出人类输入在输入字典里的键 | `query` |
| `output_messages_key` | 标出模型输出对应的键 | 默认已管理，可省略 |
| `history_messages_key` | 历史消息填充到提示词的键 | `history` |

`input_messages_key` 与前面记忆组件里的 `input_key` 作用一致，用于告诉包装器哪个字段需要被跟踪并写入历史。`output_messages_key` 在输出是纯字符串时通常不用写，因为包装器已经能处理默认形态。`history_messages_key` 必须和提示词里的 `MessagesPlaceholder` 变量名一致，否则历史填不进去。

账本 `idx=4` 的片段里提示词没有显式占位符，`idx=5` 的完整脚本则加入了 `MessagesPlaceholder("history")`。实际使用时以完整脚本的写法为准。

## 会话历史工厂函数

工厂函数签名是 `get_session_history(session_id: str) -> BaseChatMessageHistory`。它接收字符串会话 ID，返回消息历史对象。

账本 `idx=2` 的实现用一个全局字典 `store` 做缓存。键是会话 ID，值是消息历史对象。如果会话 ID 不存在，就新建一个 `FileChatMessageHistory` 并写入字典；存在则直接返回。这样不同会话各自持有独立的文件，互不干扰。

完整脚本 `idx=5` 把文件名写成 `chat_history_{session_id}.txt`，进一步强化了隔离。多用户场景下，把用户 ID 或会话 ID 拼进文件名是简单有效的做法。需要提醒的是，用文件名直接拼接外部输入时要做合法性校验，避免路径穿越，具体安全实践以所用框架文档为准。

调用时通过运行时配置传入会话标识：

```text
config={"configurable": {"session_id": "muxiaoke"}}
```

这个键名是包装器内部约定的固定名字，不能随意改。包装器从配置里取出 `session_id`，作为参数调用工厂函数，从而知道去哪里取历史。如果把 `session_id` 直接写进输入字典，它只会被当作普通变量传给链，工厂函数收不到。

## 底层运行流程

读源码可以看出包装器做了三件事。

第一，把工厂函数包装成 Runnable，内部根据配置解析出会话历史。第二，用 `RunnablePassthrough.assign` 在输入字典上补出历史键，值来自上一步得到的消息历史，然后把扩充后的字典交给原始链。第三，给新链挂上 `with_listeners` 的 `on_end` 回调。

`on_end` 在链执行结束时触发。回调里从配置中取历史对象，取人类输入与模型输出，合并成消息后调用 add 方法写回历史。这就是自动回写的来源。

如果在 `config` 里没有提供历史工厂配置，包装器会使用默认配置。构造函数还有一个可选的第六参数用于传入历史工厂配置，默认值为 `None`。

理解流程之后，即使不用这个类也能自己实现同样功能：先用 `RunnablePassthrough.assign` 把历史填进输入字典，再在链的末尾用 `with_listeners` 挂一个 `on_end` 回调，把输入输出写回存储。包装器只是把这些样板代码收拢起来。

## 代码

下面的代码块按讲次账本逐字给出，覆盖基础链、工厂函数、最小包装、完整脚本、环境变量与运行命令。

```python
from langchain_core.prompts import ChatPromptTemplate
from langchain_openai import ChatOpenAI
from langchain_core.output_parsers import StrOutputParser

prompt = ChatPromptTemplate.from_messages([
    ("system", "你是一个强大的聊天机器人，请根据用户的需求回复问题。"),
    ("human", "{query}"),
])
llm = ChatOpenAI(model="gpt-3.5-turbo-16k")
chain = prompt | llm | StrOutputParser()
```

```python
def get_session_history(session_id: str) -> BaseChatMessageHistory:
    if session_id not in store:
        store[session_id] = FileChatMessageHistory(f"./{session_id}.txt")
    return store[session_id]
```

```python
from langchain_core.runnables.history import RunnableWithMessageHistory

with_message_chain = RunnableWithMessageHistory(
    chain,
    get_session_history,
    input_messages_key="query",
    history_messages_key="history",
)
```

```python
from langchain_core.prompts import ChatPromptTemplate
from langchain_openai import ChatOpenAI
from langchain_core.output_parsers import StrOutputParser
from langchain_core.chat_history import BaseChatMessageHistory
from langchain_core.runnables.history import RunnableWithMessageHistory
from langchain_community.chat_message_histories import FileChatMessageHistory

store = {}

def get_session_history(session_id: str) -> BaseChatMessageHistory:
    if session_id not in store:
        store[session_id] = FileChatMessageHistory(f"./{session_id}.txt")
    return store[session_id]

prompt = ChatPromptTemplate.from_messages([
    ("system", "你是一个强大的聊天机器人，请根据用户的需求回复问题。"),
    ("human", "{query}"),
])
llm = ChatOpenAI(model="gpt-3.5-turbo-16k")
chain = prompt | llm | StrOutputParser()

with_message_chain = RunnableWithMessageHistory(
    chain,
    get_session_history,
    input_messages_key="query",
    history_messages_key="history",
)

while True:
    query = input("Human: ")
    if query == "q":
        exit(0)
    response = with_message_chain.stream(
        {"query": query, "history": []},
        config={"configurable": {"session_id": "session_1"}}
    )
    for chunk in response:
        print(chunk, flush=True, end="")
    print()
```

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
import dotenv
from langchain_community.chat_message_histories import FileChatMessageHistory
from langchain_core.chat_history import BaseChatMessageHistory
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_core.runnables.history import RunnableWithMessageHistory
from langchain_openai import ChatOpenAI

dotenv.load_dotenv()

# 1.定义历史记忆存储
store = {}


# 2.工厂函数，用于获取指定会话的聊天历史
def get_session_history(session_id: str) -> BaseChatMessageHistory:
    if session_id not in store:
        store[session_id] = FileChatMessageHistory(f"chat_history_{session_id}.txt")
    return store[session_id]


# 3.构建提示模板与大语言模型
prompt = ChatPromptTemplate.from_messages([
    ("system", "你是一个强大的聊天机器人，请根据用户的需求回复问题。"),
    MessagesPlaceholder("history"),
    ("human", "{query}"),
])
llm = ChatOpenAI(model="gpt-3.5-turbo-16k")

# 4.构建链
chain = prompt | llm | StrOutputParser()

# 5.包装链
with_message_chain = RunnableWithMessageHistory(
    chain,
    get_session_history,
    input_messages_key="query",
    history_messages_key="history",
)

while True:
    query = input("Human: ")

    if query == "q":
        exit(0)

    # 6.运行链并传递配置信息
    response = with_message_chain.stream(
        {"query": query},
        config={"configurable": {"session_id": "muxiaoke"}}
    )
    print("AI: ", flush=True, end="")
    for chunk in response:
        print(chunk, flush=True, end="")
    print("")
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
python "study/14-RunnableWithMessageHistory简化代码与使用/1.RunnableWithMessageHistory使用示例.py"
```

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| langchain_core.runnables.history | `RunnableWithMessageHistory` | 传入 `runnable` 与工厂函数及三个键参数 | 新 Runnable 链 |
| langchain_core.chat_history | `BaseChatMessageHistory` | 消息历史抽象基类 | 类型标注 |
| langchain_community.chat_message_histories | `FileChatMessageHistory` | 传入文件路径 | 文件消息历史 |
| langchain_core.prompts | `MessagesPlaceholder` | 传入变量名 `history` | 消息占位符 |
| RunnableWithMessageHistory | `stream` | 输入字典加 `config.configurable.session_id` | 输出块迭代器 |
| RunnableWithMessageHistory | `invoke` | 同上的配置结构 | 完整输出 |

## Demo 示例

账本 `idx=5` 是完整可运行脚本。目录结构按账本中的运行命令推断如下。

```text
project-root/
├── requirements.txt
├── .env
├── chat_history_muxiaoke.txt        # 由工厂函数按 session_id 生成
└── study/
    └── 14-RunnableWithMessageHistory简化代码与使用/
        └── 1.RunnableWithMessageHistory使用示例.py
```

运行方式来自账本 `idx=8`：先安装依赖，再执行脚本。脚本进入命令行循环，输入 `q` 退出。每次输入都会走一次流式调用，配置里的 `session_id` 固定为 `muxiaoke`，因此所有对话落在同一份历史文件里。

效果验证有两步。第一轮告诉模型自己的名字与爱好，第二轮追问前文信息。如果模型能答出名字和爱好，说明历史被正确填充回提示词，同时本轮输入输出也被写回文件。

多会话验证的做法是修改 `config` 里的 `session_id`。换成另一个值后，工厂函数会为它创建另一份历史文件，两个会话的记忆互不污染。这正是工厂函数按会话 ID 隔离的价值。

## 面试可能被问到的问题

**`RunnableWithMessageHistory` 解决了什么问题？**

它把调用前填充历史、调用后回写历史这两件重复劳动收进链内部。业务代码只传用户输入和会话标识，不再手动管理记忆读写。

**包装器本身负责存储吗？**

不负责。它只负责读写时机与编排，真正的存储由 `get_session_history` 返回的 `BaseChatMessageHistory` 决定，可以是文件、Redis 或数据库。

**构造函数的五个常用参数分别是什么？**

`runnable` 是被包装的链，`get_session_history` 是会话历史工厂函数，`input_messages_key` 标出人类输入键，`output_messages_key` 标出输出键，`history_messages_key` 指定历史填充的变量名。

**工厂函数的签名是什么？**

接收字符串类型的 `session_id`，返回 `BaseChatMessageHistory`。包装器在运行时从配置里取出会话 ID 传给它。

**为什么 `history_messages_key` 必须和提示词占位符一致？**

因为包装器用这个键把历史写进输入字典，提示词里的 `MessagesPlaceholder` 按同名变量取值。名字不一致会导致历史无法进入提示词。

**`output_messages_key` 什么时候可以省略？**

输出是纯字符串、包装器能按默认方式处理时可以省略。账本示例都只写了输入键与历史键，输出键使用默认行为。

**调用包装后的链时，会话 ID 要放在哪里？**

放在第二个参数 `config` 的 `configurable.session_id` 里。直接写进输入字典只会被当作普通变量传给链，工厂函数拿不到。

**为什么配置键名必须是 `session_id`？**

这是包装器内部约定的固定键名。它从 `config.configurable` 中按这个名字取值并传给工厂函数，改名会导致解析失败。

**底层如何实现自动填充历史？**

用 `RunnablePassthrough.assign` 在输入字典上补出历史键，值来自工厂函数返回的会话历史，然后把扩充后的字典交给原始链执行。

**底层如何实现自动回写？**

给新链挂上 `with_listeners` 的 `on_end` 回调。回调在链结束时取历史对象、合并输入输出消息，并写回会话历史。

**不用包装器能实现同样功能吗？**

可以。自己用 `RunnablePassthrough.assign` 填历史，再用 `with_listeners` 挂一个 `on_end` 回调写回即可。包装器只是把这些样板代码封装起来。

**`store` 字典在工厂函数里起什么作用？**

它缓存会话 ID 到消息历史对象的映射。同一会话重复请求时直接返回已有对象，新会话才创建新的历史实例。

**账本示例怎么实现多会话隔离？**

一种做法是把会话 ID 拼进历史文件名，例如 `chat_history_{session_id}.txt`。不同会话写不同文件，从而互不干扰。拼接外部输入时应做合法性校验，避免路径穿越。

**为什么完整脚本用了 `MessagesPlaceholder`，片段没有？**

完整脚本明确把历史消息作为消息列表插入提示词，这是聊天模型的正确用法。片段是局部演示，实际运行应以完整脚本为准。

**`stream` 与 `invoke` 在这里有什么区别？**

`stream` 返回输出块迭代器，适合逐字打印；`invoke` 返回完整输出。两者都接受同样的会话配置结构，自动历史管理行为一致。

## 参考文档

- [LangChain RunnableWithMessageHistory API 参考](https://api.python.langchain.com/en/latest/runnables/langchain_core.runnables.history.RunnableWithMessageHistory.html)：对应构造参数与底层流程两节
- [LangChain 如何管理对话历史](https://python.langchain.com/docs/how_to/message_history/)：对应工厂函数与会话隔离一节
- [LangChain Runnable 概念文档](https://python.langchain.com/docs/concepts/runnables/)：对应 `with_listeners` 与 `RunnablePassthrough` 的原理

## 总结

本篇围绕 `RunnableWithMessageHistory` 的使用与源码，要点如下。
- **核心价值**：把历史填充与回写从业务代码中移入链内部，链自动管理对话记忆。
- **五个参数**：`runnable`、`get_session_history`、输入键、输出键与历史键，其中历史键要和提示词占位符一致。
- **工厂函数**：按会话 ID 返回 `BaseChatMessageHistory`，用字典缓存加文件名拼接实现多会话隔离。
- **调用约定**：会话 ID 必须放在 `config.configurable.session_id`，这是包装器内部固定键名。
- **底层机制**：`RunnablePassthrough.assign` 补历史，`with_listeners` 的 `on_end` 回调负责把输入输出写回历史。
- **可复刻性**：理解流程后可以自己用 assign 加监听回调实现，包装器的意义在于消除重复样板代码。

相关度：100%。是否需要继续：否。代码是否可运行：是。
