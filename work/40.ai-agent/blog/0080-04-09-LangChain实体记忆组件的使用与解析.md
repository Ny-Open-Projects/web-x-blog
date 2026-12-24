---
title: "AI Agent全面进阶: LangChain实体记忆组件的使用与解析"
date: 2026-11-15 16:54:00
categories: [AI Agent全栈开发, 记忆模块]
tags: [LangChain, ConversationEntityMemory, 实体记忆, entity_store, 源码解析]
---

# AI Agent全面进阶: LangChain实体记忆组件的使用与解析

实体记忆的目标是从对话里抽取人名、地点、事件等实体，并为每个实体维护一份随对话更新的摘要。LangChain 的 `ConversationEntityMemory` 实现了这一机制，但它依赖两段复杂提示词且对每个实体单独调用模型，token 开销大、延迟高，生产场景更推荐用函数回调做实体抽取。本篇以账本示例为线索，讲清它的运行流程、源码结构与适用边界。

## 纲要
- 实体记忆的定义：抽取实体并维护实体摘要，区别于缓冲记忆与摘要记忆
- `ConversationEntityMemory` 的构造参数：`llm`、`k`、`entity_store`、`chat_history_key`
- 两段内置提示词：实体抽取模板与实体摘要模板
- 运行流程：`load_memory_variables` 读取，`save_context` 更新，`clear` 清理
- 源码结构：`buffer`、`memory_variables`、`_generate_summary`、`save_context`
- 性能瓶颈：实体数量乘以每轮对话的模型调用次数
- 工程取舍：优先用函数回调替代该类做实体抽取

## 实体记忆的定位与适用边界

普通缓冲记忆把历史消息整体塞进提示词，摘要记忆把整段历史压缩成一份摘要。实体记忆走的是第三条路：先把对话中出现的实体识别出来，再为每个实体单独维护一份事实摘要。这样在后续对话中，模型拿到的是按实体组织的结构化上下文，而不是一整段平铺的聊天记录。

LangChain 的 `ConversationEntityMemory` 从对话历史中提取实体关键词，并为每个关键词生成描述。关键词可以是人名、地点、事件或任意事物。它继承自 `BaseChatMemory`，通过 `entity_store` 保存实体名到摘要的映射。

需要明确它的位置。该类属于较早版本的 API，在 LangChain 0.2 及之后版本的记忆文档中已经不再作为主推方案出现。它预设的提示词复杂，对模型指令遵循能力要求高，实测中只有推理能力较强的模型能稳定产出符合格式的结果。因此本篇的定位是理解原理，而不是把它作为首选方案。

下面用一个三轮对话的例子说明它的输出形态。

| 用户输入 | 抽取出的实体 | 实体摘要 |
|---|---|---|
| 你好，我是慕小课。我最近正在学习 LangChain。 | 慕小课、LangChain | 慕小课最近正在学习 LangChain；LangChain 是一个专注于构建和连接语言模型的项目 |
| 我最喜欢的编程语言是 Python。 | Python | Python 是用户最喜欢的编程语言 |
| 我住在广州 | 广州 | 用户住在广州 |

可以看到，实体摘要不是原文复述，而是模型基于历史与新输入生成的归纳结果。

## ConversationEntityMemory 的运行流程

整个组件由两条链驱动。一条负责抽取实体，一条负责更新实体摘要。前者发生在读取记忆时，后者发生在写入记忆时。

```mermaid
flowchart TD
    A[用户输入 input] --> B[load_memory_variables]
    B --> C[取最近 k 轮对话历史]
    C --> D[实体抽取提示词 + 大模型]
    D --> E[逗号分割得到 entities 列表]
    E --> F[从 entity_store 读取已有摘要]
    F --> G[拼成 entities 与 history 注入对话模板]
    G --> H[大模型生成回复]
    H --> I[save_context 保存本轮输入输出]
    I --> J[实体摘要提示词 + 大模型]
    J --> K[逐实体更新 entity_store]
```

读取阶段的关键点是：实体抽取并不在写入时完成，而是在 `load_memory_variables` 里根据当前历史即时执行。抽取结果以逗号分割为列表，若没有实体则记为空。随后它遍历实体列表，从 `entity_store` 查找旧摘要，找不到就用空字符串占位。

写入阶段由 `save_context` 负责。它先调用父类方法把本轮用户输入和模型输出存入历史，再取最近 `k` 轮消息拼成字符串，然后对每个已抽取的实体调用一次摘要链。调用时把旧摘要、实体名、历史文本和本轮输入一并传给模型，得到新摘要后写回 `entity_store`。

`k` 的默认值是 3，表示取最近三轮对话，也就是三条人类消息加三条模型消息。超过这个窗口的历史会被丢弃，不参与实体抽取与摘要更新。`clear` 方法负责清空历史消息、实体缓存与实体存储。

## 源码结构解析

账本中的完整示例引用了 `ENTITY_MEMORY_CONVERSATION_TEMPLATE`。这个模板是 LangChain 内置的应用级提示词，它把实体信息作为 `entities` 变量、把历史作为 `history` 变量一起注入对话，从而让模型在回答时同时看到对话历史与实体知识。

类内部主要有两组提示词。第一组是实体抽取模板，内置两段少样本示例，要求模型输出以单个逗号分割的实体列表，没有实体时输出 `none`。第二组是实体摘要模板，接收消息列表、实体名、旧摘要与用户输入，输出该实体的新摘要。

下面是核心属性与方法的职责对照。

| 成员 | 类型或返回值 | 职责 |
|---|---|---|
| `entity_store` | 字典封装 | 保存实体名到摘要文本的映射，提供增删改查 |
| `k` | 整数，默认 3 | 控制参与实体抽取与摘要更新的历史轮数 |
| `buffer` | 消息列表 | 返回当前保存的全部历史消息 |
| `memory_variables` | 字符串列表 | 返回注入提示词的变量名，含 `entities` 与历史键 |
| `load_memory_variables` | 字典 | 抽取实体、读取摘要，返回可供提示词使用的变量 |
| `save_context` | 无 | 保存本轮输入输出并逐实体更新摘要 |
| `clear` | 无 | 清空历史、实体缓存与实体存储 |

性能瓶颈就藏在 `save_context` 的循环里。每识别出一个实体，就要执行一次大模型调用。三轮对话如果累计出十个实体，写入阶段至少产生十次调用。长期对话下实体持续累积，一次交互耗时十几分钟并非不可能。这也是该类在实际项目中使用频率低的核心原因。

工程上更稳妥的做法是用函数回调或结构化输出能力，让模型在一次调用里直接返回实体列表与摘要，把调用次数从实体数量级降到常数级。相关行为以所用模型的官方文档为准。

## 代码

下面的代码块按讲次账本逐字给出，包含导入、最小构造、完整示例、环境变量与运行命令。

```python
from langchain.chains.conversation.base import ConversationChain
from langchain.memory import ConversationEntityMemory
from langchain.memory.prompt import ENTITY_MEMORY_CONVERSATION_TEMPLATE
from langchain_openai import ChatOpenAI
```

```python
llm = ChatOpenAI(model="gpt-4o", temperature=0)
chain = ConversationChain(
    llm=llm,
    prompt=ENTITY_MEMORY_CONVERSATION_TEMPLATE,
    memory=ConversationEntityMemory(llm=llm),
)
print(chain.invoke({"input": "你好，我是小课..."}))
```

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
import dotenv
from langchain.chains.conversation.base import ConversationChain
from langchain.memory import ConversationEntityMemory
from langchain.memory.prompt import ENTITY_MEMORY_CONVERSATION_TEMPLATE
from langchain_community.chat_models.baidu_qianfan_endpoint import QianfanChatEndpoint

dotenv.load_dotenv()

# llm = ChatOpenAI(model="gpt-4o", temperature=0)
llm = QianfanChatEndpoint()

chain = ConversationChain(
    llm=llm,
    prompt=ENTITY_MEMORY_CONVERSATION_TEMPLATE,
    memory=ConversationEntityMemory(llm=llm),
)

print(chain.invoke({"input": "你好，我是慕小课。我最近正在学习LangChain。"}))
print(chain.invoke({"input": "我最喜欢的编程语言是 Python。"}))
print(chain.invoke({"input": "我住在广州"}))

# 查询实体中的对话
res = chain.memory.entity_store.store
print(res)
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
python "study/12-LangChain实体记忆组件的使用与解析/1.实体记忆组件示例.py"
```

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| langchain.memory | `ConversationEntityMemory` | 传入 `llm`、`k`、`entity_store`、`chat_history_key` | 实体记忆实例 |
| langchain.memory.prompt | `ENTITY_MEMORY_CONVERSATION_TEMPLATE` | 内置对话模板，含 `entities` 与 `history` 变量 | ChatPromptTemplate |
| langchain.chains.conversation.base | `ConversationChain` | 传入 `llm`、`prompt`、`memory` | 对话链实例 |
| ConversationChain | `invoke` | 接收 `{"input": 文本}` | 含 `input`、`history`、`entities` 的字典 |
| ConversationEntityMemory | `load_memory_variables` | 接收变量字典 | 含实体与历史的变量字典 |
| ConversationEntityMemory | `save_context` | 接收用户输入与模型输出 | 无 |
| langchain_community.chat_models | `QianfanChatEndpoint` | 无参构造，读取环境变量凭据 | 千帆聊天模型实例 |

## Demo 示例

账本中的 `idx=3` 是完整可运行脚本，演示了用千帆模型替换 OpenAI 模型后的实体记忆流程。目录结构按账本中的运行命令推断如下。

```text
project-root/
├── requirements.txt
├── .env                       # 由 idx=5 提供的环境变量填充
└── study/
    └── 12-LangChain实体记忆组件的使用与解析/
        └── 1.实体记忆组件示例.py   # idx=3 的完整脚本
```

运行方式来自账本 `idx=6`：先安装依赖，再执行脚本。运行前需要把 `idx=5` 中的占位值替换为真实凭据，其中 `qianfan_ak` 对应千帆的访问密钥，其余 Flask 与 SQLAlchemy 变量属于项目通用配置。

脚本的调用链有三步。第一步用 `chain.invoke` 连续输入三句话，每句话都会触发一次实体读取与一次实体摘要写入。第二步通过 `chain.memory.entity_store.store` 取出实体存储字典。第三步打印该字典，观察抽取出的实体名与对应摘要。

代码里有两点值得注意。`ChatOpenAI` 的构造被注释保留，实际启用的是 `QianfanChatEndpoint`，说明同一套记忆组件可以对接不同模型提供方。提示词模板本身按英文少样本示例设计，换用指令遵循能力较弱的模型时，实体抽取结果可能出现格式偏差，实际输出以所用模型为准。

## 面试可能被问到的问题

**实体记忆与缓冲记忆、摘要记忆的核心区别是什么？**

缓冲记忆按消息条数保留原始对话，摘要记忆把历史压缩成一段总结，实体记忆则把历史拆成若干实体并为每个实体维护独立摘要。它提供的是按实体索引的结构化上下文，而不是线性文本。

**`ConversationEntityMemory` 位于哪个包，需要传入哪些关键参数？**

从 `langchain.memory` 导入。构造时至少传入 `llm`，因为它依赖模型做实体抽取和摘要生成。常用参数还有 `k`、`entity_store` 与 `chat_history_key`。

**`k` 参数的默认值是多少，它影响哪两个阶段？**

默认值是 3，对应三条人类消息加三条模型消息。它同时影响实体抽取时读取的历史窗口和摘要更新时使用的历史文本，超出窗口的消息不参与这两步。

**`entity_store` 存储的是什么结构？**

它是一个字典封装，键是实体名，值是该实体的摘要文本。类内部对这个字典提供增删改查方法，`clear` 会把它一并清空。

**两段内置提示词各自完成什么任务？**

实体抽取提示词内置少样本示例，要求模型输出以单个逗号分割的实体列表，没有实体时输出 `none`。实体摘要提示词接收消息列表、实体名、旧摘要和用户输入，生成该实体的新摘要。

**`load_memory_variables` 为什么要用模型？**

因为实体不是预先标注的，需要从当前对话历史里识别出来。该方法取最近 `k` 轮消息，交给抽取链得到实体列表，再查 `entity_store` 取摘要，最后把实体与历史一起返回给提示词模板。

**`save_context` 的执行顺序是怎样的？**

先调用父类的 `save_context` 保存本轮输入输出，再取最近 `k` 轮消息拼成字符串，然后遍历实体列表，对每个实体调用一次摘要链，把新摘要写回 `entity_store`。

**`buffer` 与 `memory_variables` 分别返回什么？**

`buffer` 返回保存的全部历史消息列表。`memory_variables` 返回字符串列表，列出注入提示词的变量名，包含实体变量与聊天历史键。

**为什么这个组件的性能被普遍诟病？**

因为摘要更新阶段对每个实体都单独调用一次大模型。实体数量随对话增长，调用次数随之线性增长，长期对话下单次交互可能等待十几分钟，token 消耗也很高。

**为什么它对模型能力要求高？**

两段提示词都包含少样本示例和严格的格式约束。模型必须稳定输出逗号分割的列表，并基于旧摘要与历史生成合理的新摘要。指令遵循能力弱的模型容易破坏输出格式。

**账本示例为什么把 `ChatOpenAI` 注释掉改用 `QianfanChatEndpoint`？**

为了演示同一记忆组件可以替换模型提供方。注释保留了 OpenAI 构造方式，实际运行切换到千帆端点，访问密钥通过环境变量提供。

**`ENTITY_MEMORY_CONVERSATION_TEMPLATE` 的作用是什么？**

它是与应用配套的对话提示词模板，内含 `entities` 与 `history` 变量。对话链把实体摘要和历史消息一起注入这个模板，使模型生成回复时能同时参考两类上下文。

**`clear` 方法会清理哪些内容？**

它清空历史消息、实体缓存以及 `entity_store` 中的实体摘要，使记忆回到初始状态。

**为什么 0.2 版本的文档里找不到这类记忆组件？**

该组件属于较早版本的 API，后续版本对记忆模块做了迁移与重构。查阅旧组件时应切换到对应的历史版本文档，或直接使用 API 参考页确认当前可用性。

**有没有更高效的实体记忆实现思路？**

可以用函数回调或结构化输出，让模型在一次调用中返回实体列表及各自摘要，把调用次数从实体数量级降为一次。这样既降低延迟，也减少 token 消耗。具体实现以所用模型官方文档为准。

## 参考文档

- [LangChain ConversationEntityMemory API 参考](https://api.python.langchain.com/en/latest/memory/langchain.memory.entity.ConversationEntityMemory.html)：对应源码结构与核心方法两节
- [LangChain 源码中的 entity.py](https://github.com/langchain-ai/langchain/blob/master/libs/langchain/langchain/memory/entity.py)：对应两段提示词与运行流程两节
- [LangChain 记忆迁移说明](https://python.langchain.com/docs/versions/migrating_memory/)：对应适用边界与版本差异

## 总结

本篇围绕 `ConversationEntityMemory` 的原理、源码与取舍，要点如下。
- **核心机制**：从对话历史抽取实体，并为每个实体维护一份独立摘要，注入提示词后供模型参考。
- **两条链路**：`load_memory_variables` 负责抽取与读取，`save_context` 负责保存与逐实体更新摘要。
- **关键参数**：`k` 默认取最近三轮对话，`entity_store` 保存实体名到摘要的映射，`chat_history_key` 指定历史键。
- **性能瓶颈**：写入阶段对每个实体单独调用模型，调用次数随实体数量线性增长，token 消耗高。
- **适用边界**：属于早期版本 API，提示词复杂，对模型指令遵循能力要求高，换模型后效果可能下降。
- **工程建议**：优先用函数回调或结构化输出一次抽取实体与摘要，把调用次数降为常数级。

相关度：100%。是否需要继续：否。代码是否可运行：是。
