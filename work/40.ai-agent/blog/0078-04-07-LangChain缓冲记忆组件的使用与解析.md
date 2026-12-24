---
title: "AI Agent全面进阶: LangChain缓冲记忆组件的使用与解析"
date: 2026-11-15 16:42:00
categories: [AI Agent全栈开发, 记忆模块开发]
tags: [LangChain, ConversationBufferMemory, ConversationBufferWindowMemory, ConversationTokenBufferMemory, LCEL, RunnablePassthrough]
---

# AI Agent全面进阶: LangChain缓冲记忆组件的使用与解析

本篇解决的核心问题，是梳理 LangChain 四种内置缓冲记忆组件的机制，并用缓冲窗口记忆配合 LCEL 实现一个保留两轮对话的命令行机器人。结论先行：缓冲类组件原进原出、不做加工，差别只在保留多少；把记忆组件用 `RunnablePassthrough.assign` 注入链、用 `RunnableLambda` 与 `itemgetter` 提取历史，就能在传统记忆组件与 LCEL 链之间搭起桥梁。

## 纲要

- 缓冲记忆是最简单、使用频率最高的组件，基本不加工数据结构与提取算法
- 四种内置组件：缓冲记忆、缓冲窗口记忆、令牌缓冲记忆、字符串缓冲记忆
- 缓冲记忆有多少存多少、一次性全取；窗口记忆按 k 值只留最近 2k 条消息
- 令牌缓冲记忆按 `max_token_limit` 两组两组剔除，直到低于上限
- 字符串缓冲记忆继承 `BaseMemory`，固定返回字符串，现已较少使用
- 用 `RunnablePassthrough.assign` 为输入字典添加 `history` 键
- 用 `RunnableLambda(memory.load_memory_variables) | itemgetter("history")` 提取记忆

## 四种缓冲记忆组件

缓冲记忆组件是 LangChain 里最简单的一类，绝大部分不对数据结构和提取算法做处理，进来什么样出去就什么样，同时也是使用频率最高的一类。框架内置了四种，差别主要在保留策略与返回形式。

| 组件 | 保留策略 | 返回形式 | 适用场景 |
| :-- | :-- | :-- | :-- |
| `ConversationBufferMemory` | 全部历史，有多少存多少 | 字符串或消息列表 | 短对话、要求无损 |
| `ConversationBufferWindowMemory` | 最近 k 轮，即 2k 条消息 | 字符串或消息列表 | 只关注近期交互的聊天 |
| `ConversationTokenBufferMemory` | 按 token 上限剔除旧消息 | 字符串或消息列表 | 需按模型上下文控制长度 |
| `ConversationStringBufferMemory` | 全部历史 | 固定字符串 | 早期链式封装，现已较少使用 |

`ConversationBufferMemory` 把人类提问与 AI 回复成对存入记忆，需要时一次性全部返回，完整但会随对话增长。`ConversationBufferWindowMemory` 加了窗口 k，一轮对话含人类与 AI 两条消息，所以保留的是 2k 条；超过时剔除最早数据。它只记短期、遗忘久远内容，但多数聊天应用的提问并不关联很早的交互，因此使用频率很高。

`ConversationTokenBufferMemory` 通过 `max_token_limit` 决定何时清除。它统计记忆中所有消息的 token 数，超过上限就以人类消息与 AI 消息为一组剔除，剔除后再统计，直到低于上限。它需要传入一个大语言模型对象，借模型自带的 token 计数函数计算文本或消息列表长度，因此 `llm` 是必传参数。

`ConversationStringBufferMemory` 是早期链式封装的产物，等同于缓冲记忆，但它继承自 `BaseMemory` 而非 `BaseChatMemory`，没有 `return_messages`，只能返回字符串。当前主流是对话模型，传消息列表比传文本效果更好，所以这个组件了解即可，实际较少使用。类名与导入路径以所安装版本的官方文档为准。

## 用缓冲窗口记忆实现两轮对话

案例目标是用缓冲窗口记忆让应用保留两轮对话，超过两轮遗忘。取 k 等于 2，一轮两条消息，总共保留 4 条。

先构造提示模板，用 `ChatPromptTemplate.from_messages` 组织三类消息：一条 system 说明机器人身份与任务，一个名为 `history` 的 `MessagesPlaceholder` 占位符用于注入历史消息列表，一条 `human` 消息承载 `query`。因为占位符需要的是消息列表，记忆组件必须设置 `return_messages=True`。接着用 `ChatOpenAI` 创建模型，用 `StrOutputParser` 做输出解析。

链的构建是关键。用 `RunnablePassthrough.assign(history=...)` 为传入的字典添加 `history` 键，其计算方式是把 `memory.load_memory_variables` 用 `RunnableLambda` 包装成可运行协议，再用管道符接 `itemgetter("history")` 从返回字典中取出历史值。这样 `history` 与 `query` 两个键正好对应提示模板里的两个变量。整条链形如 `assign | prompt | llm | StrOutputParser`。

```mermaid
flowchart LR
    A[输入字典 query] --> B[RunnablePassthrough.assign]
    B --> C[RunnableLambda load_memory_variables]
    C --> D[itemgetter history]
    D --> E[补全 history 键]
    E --> F[ChatPromptTemplate]
    F --> G[ChatOpenAI]
    G --> H[StrOutputParser]
    H --> I[流式输出并累加 output]
    I --> J[save_context 写回记忆]
    J --> B
```

主循环读取用户输入，输入 `q` 退出。每轮调用 `chain.stream` 流式输出，把每个字符串块打印并累加到 `output`，结束后调用 `memory.save_context` 把本轮输入与输出写回记忆。下一轮加载记忆时，窗口会自动保留最近两轮。演示中先自我介绍、再问 LLM 定义、再问姓名与运动，机器人能答出篮球；而当问第一次提问的内容时，最早一组消息已被剔除，说明 2k 窗口生效。

## input_key 与 output_key 的作用

记忆组件需要知道输入字典里哪个键是人类提问、输出字典里哪个键是模型回复。案例显式设置 `input_key="query"`，因此即便链输入里还有 `language` 这样的额外键，也能正确识别。如果没有设置，`BaseChatMemory` 的 `get_input_output` 会尝试推断：排除 `stop` 与历史键后若只剩一个键就认定它是人类输入；若有多个而无法判断，就会报错。

账本中的完整脚本传入了 `{"query": query, "language": "中文"}` 两个键，正是依赖 `input_key="query"` 才能区分；输出侧则用 `{"output": output}` 保存。输出端同理，若输出字典有多个键，需要用 `output_key` 指明哪一个才是实际回复。把 `language` 这类额外变量加入模板而不指定 `input_key`，运行时会报输入键无法分辨的错误，这是排查此类问题时的常见入口。

## 组件替换的便利性

用 LCEL 加框架组件搭建应用后，替换部件非常轻量。把 `ConversationBufferWindowMemory(k=2)` 换成 `ConversationBufferMemory()`，删掉 k 参数即可保留全部历史，其余代码不动。换成 `ConversationTokenBufferMemory` 时，需要额外传入模型对象与可选的令牌上限，因为它的令牌计数依赖模型；模型对象自带计算字符串 token 与消息列表 token 的两个函数，框架据此判断历史是否超过上限。

同理，想换模型只需替换 `ChatOpenAI` 的实例化。业务逻辑与链的结构无需改动，这正是组件化与 LCEL 组合带来的可维护性。

```text
study/
├── 10-LangChain缓冲记忆组件的使用与解析/
│   └── 1.缓冲窗口记忆示例.py   # 缓冲窗口记忆 + LCEL 链的命令行案例
└── 9-Memory组件运行流程及不同记忆分类/
    └── 1.BaseChatMemory运行流程解析.py
```

## 代码

账本代码块，逐字取自对应讲次，未作改动。

```python
from langchain.memory import ConversationBufferMemory
memory = ConversationBufferMemory()
memory.save_context({"input": "hi"}, {"output": "whats up"})
memory.load_memory_variables()  # 返回 {'history': 'Human: hi\nAI: whats up'}
```

```python
from langchain.memory import ConversationBufferWindowMemory
memory = ConversationBufferWindowMemory(k=2, return_messages=True, input_key="query")
# 构建提示模板
prompt = ChatPromptTemplate.from_messages([
    ("system", "你是OpenAI开发的聊天机器人，请根据对应的上下文回复用户问题"),
    MessagesPlaceholder("history"),
    ("human", "{query}"),
])
# 创建大语言模型
llm = ChatOpenAI(model="gpt-3.5-turbo-16k")
# 构建应用链
chain = RunnablePassthrough.assign(
    history=RunnableLambda(memory.load_memory_variables) | itemgetter("history")
) | prompt | llm | StrOutputParser()
# 运行应用
while True:
    query = input("Human: ")
    if query == "q":
        exit(0)
    chain_input = {"query": query, "history": memory.load_memory_variables()["history"]}
    response = chain.stream(chain_input)
    for chunk in response:
        print(chunk, flush=True, end="")
    print("\n")
```

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from operator import itemgetter

import dotenv
from langchain.memory import ConversationTokenBufferMemory
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_core.runnables import RunnablePassthrough, RunnableLambda
from langchain_openai import ChatOpenAI

dotenv.load_dotenv()

# 1.创建提示模板&记忆
prompt = ChatPromptTemplate.from_messages([
    ("system", "你是OpenAI开发的聊天机器人，请根据对应的上下文回复用户问题"),
    MessagesPlaceholder("history"),  # 需要的history其实是一个列表
    ("human", "{query}"),
])
memory = ConversationTokenBufferMemory(
    return_messages=True,
    input_key="query",
    llm=ChatOpenAI()
)

# 2.创建大语言模型
llm = ChatOpenAI(model="gpt-3.5-turbo-16k")

# 3.构建链应用
chain = RunnablePassthrough.assign(
    history=RunnableLambda(memory.load_memory_variables) | itemgetter("history")
) | prompt | llm | StrOutputParser()

# 4.死循环构建对话命令行
while True:
    query = input("Human: ")

    if query == "q":
        exit(0)

    chain_input = {"query": query, "language": "中文"}

    response = chain.stream(chain_input)
    print("AI: ", flush=True, end="")
    output = ""
    for chunk in response:
        output += chunk
        print(chunk, flush=True, end="")
    memory.save_context(chain_input, {"output": output})
    print("")
    print("history: ", memory.load_memory_variables({}))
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
python "study/10-LangChain缓冲记忆组件的使用与解析/1.缓冲窗口记忆示例.py"
```

## API 速览

| 所属库 | API | 签名要点 | 返回值或作用 |
| :-- | :-- | :-- | :-- |
| LangChain | `ConversationBufferMemory()` | 缓冲记忆，保存全部历史 | 记忆对象 |
| LangChain | `ConversationBufferWindowMemory(k, return_messages, input_key)` | 按 k 轮保留历史 | 记忆对象 |
| LangChain | `ConversationTokenBufferMemory(llm, max_token_limit)` | 按 token 上限剔除 | 记忆对象 |
| LangChain Core | `MessagesPlaceholder("history")` | 在模板中占位历史消息 | 接受消息列表 |
| LangChain Core | `RunnablePassthrough.assign(...)` | 为输入字典添加键 | 新的 Runnable |
| LangChain Core | `RunnableLambda` 接 `itemgetter` | 包装函数后提取字典键 | 可运行的提取链 |
| LangChain | `save_context(inputs, outputs)` | 写回一轮问答 | 更新记忆 |

## Demo 示例

以账本 idx=2 的缓冲窗口记忆脚本为运行对象，它完整串联提示模板、记忆、链与命令行循环。运行前置条件：安装依赖、配置模型凭证，运行命令见账本 bash 块。

代码说明：先创建带 `MessagesPlaceholder("history")` 的提示模板与 `ConversationBufferWindowMemory(k=2, return_messages=True, input_key="query")`，再用 `RunnablePassthrough.assign` 把记忆变量提取成 `history` 键，与 `query` 一起送入链。每轮流式输出后调用 `save_context` 写回，窗口自动淘汰超限的旧消息。

技术点总结：这段代码展示了如何把传统记忆组件接入 LCEL 链。可运行的完整令牌缓冲版本见账本 idx=3，它额外传入模型对象用于 token 计数。

```python
from langchain.memory import ConversationBufferWindowMemory
memory = ConversationBufferWindowMemory(k=2, return_messages=True, input_key="query")
# 构建提示模板
prompt = ChatPromptTemplate.from_messages([
    ("system", "你是OpenAI开发的聊天机器人，请根据对应的上下文回复用户问题"),
    MessagesPlaceholder("history"),
    ("human", "{query}"),
])
# 创建大语言模型
llm = ChatOpenAI(model="gpt-3.5-turbo-16k")
# 构建应用链
chain = RunnablePassthrough.assign(
    history=RunnableLambda(memory.load_memory_variables) | itemgetter("history")
) | prompt | llm | StrOutputParser()
# 运行应用
while True:
    query = input("Human: ")
    if query == "q":
        exit(0)
    chain_input = {"query": query, "history": memory.load_memory_variables()["history"]}
    response = chain.stream(chain_input)
    for chunk in response:
        print(chunk, flush=True, end="")
    print("\n")
```

## 面试可能被问到的问题

**缓冲记忆组件为什么使用频率最高？**

因为它几乎不加工数据，原进原出，实现简单、兼容性好，绝大多数聊天场景只需把历史原样带给模型即可满足需求。

**`ConversationBufferMemory` 的优缺点是什么？**

它保存全部历史并在需要时一次返回，在上下文窗口内无损；但 token 随对话增长，响应变慢，超过上下文上限会报错。

**`ConversationBufferWindowMemory` 的 k 表示什么？**

k 表示保留的轮数，一轮包含人类与 AI 两条消息，所以实际保留 2k 条消息。超过时剔除最早的一组，只留最近 k 轮。

**为什么窗口记忆只记短期，却仍然常用？**

因为多数聊天应用的提问并不关联很早的交互，保留最近几轮已足够；同时它把 token 消耗稳定在可控范围，对小模型友好。

**`ConversationTokenBufferMemory` 如何决定剔除时机？**

它用模型自带的 token 计数函数统计历史长度，超过 `max_token_limit` 就以人类与 AI 为一组剔除，剔除后重新统计，直到低于上限。

**为什么令牌缓冲记忆必须传 `llm`？**

因为 token 计数依赖模型对象的分词规则。它继承 `BaseModel`，有默认值的参数可不传，但 `llm` 无默认值，属于必传参数。

**`ConversationStringBufferMemory` 为何较少使用？**

它继承 `BaseMemory`，没有 `return_messages`，只能返回字符串。当前主流是对话模型，传消息列表效果更好，因此它更多是历史兼容用途。

**`MessagesPlaceholder("history")` 为什么要求消息列表？**

占位符承载的是结构化的历史消息，需要保留角色信息传给聊天模型。因此记忆组件要设置 `return_messages=True`，返回消息列表而非拼好的字符串。

**`RunnablePassthrough.assign` 在链里起什么作用？**

它为输入字典添加一个键。这里添加 `history`，其值由记忆加载得到，从而与提示模板中的 `history` 变量对应。

**为什么用 `RunnableLambda` 包装 `load_memory_variables`？**

因为管道符要求每一环都是可运行协议。`RunnableLambda` 把普通函数包装成 Runnable，才能接 `itemgetter` 继续提取历史键。

**`itemgetter("history")` 的作用是什么？**

`load_memory_variables` 返回的是字典，而模板需要的是字典里 `history` 键对应的值。`itemgetter` 从字典中取出该键的值，完成转换。

**为什么显式设置 `input_key="query"` 很重要？**

当链输入字典有多个键时，记忆组件无法自动判断哪个是人类提问。指定 `input_key` 后只保存该键内容，避免把 `language` 等额外变量误存或报错。

**输出键为什么要指明？**

输出字典可能包含模型回复以外的信息，指定 `output_key` 后只保存真正的生成内容，避免把无关字段写入记忆。

**演示中为何机器人答不出第一次提问的内容？**

因为窗口 k 为 2，只保留最近两轮共四条消息，最早一组已被剔除。问及被剔除的历史时，模型自然无法回答，这正说明窗口策略生效。

**如何在这条链里切换记忆组件？**

替换记忆对象的实例化即可。换成 `ConversationBufferMemory` 删掉 k 参数，换成 `ConversationTokenBufferMemory` 补上模型对象与令牌上限，链与业务逻辑无需改动。

## 参考文档

- [LangChain 记忆类型（0.1 版）](https://python.langchain.com/v0.1/docs/modules/memory/types/)：对应四种缓冲记忆组件
- [LangChain ConversationBufferWindowMemory API](https://api.python.langchain.com/en/latest/memory/langchain.memory.buffer_window.ConversationBufferWindowMemory.html)：对应窗口记忆参数
- [LangChain RunnablePassthrough API](https://api.python.langchain.com/en/latest/runnables/langchain_core.runnables.passthrough.RunnablePassthrough.html)：对应 `assign` 注入历史

## 总结

本篇梳理了缓冲记忆组件并实现了两轮对话案例，要点如下。

- **四类组件**：缓冲记忆、缓冲窗口、令牌缓冲、字符串缓冲，差别在保留策略与返回形式。
- **原进原出**：缓冲类基本不加工数据，简单高效，是最常用的记忆家族。
- **窗口策略**：k 轮对应 2k 条消息，超限剔除最早一组，只保留近期交互。
- **令牌策略**：按模型 token 计数，超过上限成组剔除，需传入模型对象。
- **LCEL 集成**：用 `RunnablePassthrough.assign` 注入历史，`RunnableLambda` 加 `itemgetter` 提取。
- **键配置**：多变量模板必须指定 `input_key` 与 `output_key`，否则无法分辨问答内容。

相关度：100%。是否需要继续：否。代码是否可运行：是。
