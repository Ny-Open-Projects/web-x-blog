---
title: "AI Agent全面进阶: LangChain摘要记忆组件的使用与解析"
date: 2026-11-15 16:48:00
categories: [AI Agent全栈开发, 记忆模块开发]
tags: [LangChain, ConversationSummaryBufferMemory, 摘要记忆, max_token_limit, QianfanChatEndpoint, 多模型适配]
---

# AI Agent全面进阶: LangChain摘要记忆组件的使用与解析

本篇解决的核心问题，是理解 LangChain 两种摘要记忆组件的机制，用摘要缓冲混合记忆实现带 token 阈值的多轮对话，并梳理跨模型适配时的注意事项。结论先行：摘要类组件用压缩换容量，在保留核心语义的同时控制 token；`ConversationSummaryBufferMemory` 在阈值内保留原文、超出时把旧消息总结成摘要，而默认英文摘要 prompt 与多 system 消息规则，是在中文与小众模型场景下的两个主要坑点。

## 纲要

- 缓冲记忆要么全存要么只留近期，摘要记忆折中地保留关键信息、移除冗余
- 摘要总结记忆把全部历史压成摘要，填充模板时给摘要而非原文
- 摘要缓冲混合记忆在 token 阈值内留原文，超出时把久远消息总结成摘要
- `ConversationSummaryBufferMemory` 继承 `BaseChatMemory` 与 `SummarizerMixin`
- 默认摘要 prompt 为英文，中文场景应外部传入自定义 prompt
- 摘要默认封装成 system 消息，与模板已有的 system 消息叠加可能触发模型报错
- 换用小众模型前要核查框架的封装与 token 计数依赖

## 两种摘要记忆组件

缓冲记忆要么保存全部信息，要么只保留最近信息，缺点都很明显：全存占用过多容量，只留近期又丢失重要内容。摘要记忆给出一个折中方案：保留关键信息、移除冗余噪音，只留重点记忆、去掉流水式内容。LangChain 内置两种摘要记忆组件。

| 组件 | 存储内容 | 填充模板时 | 特点 |
| :-- | :-- | :-- | :-- |
| 摘要总结记忆 | 把全部历史压成一段摘要 | 只填摘要，不填原文 | 容量小、细节丢失、需摘要模型 |
| 摘要缓冲混合记忆 | 摘要加阈值内的原文列表 | 同时填摘要与近期原文 | 近期精确、远期模糊，应用最广 |

摘要总结记忆把传递的历史对话全部总结成摘要保存，底层用大语言模型总结。它与缓冲组件的关键差别在于填充方式：缓冲组件怎么进来就怎么填回去，可以填文本也可以填消息列表；摘要组件填充模板的是摘要，而不是对话原文。它融合了质量与容量的考量，只保留核心语义，减少冗余的同时提升信息密度。运行流程是：模型根据提问生成回复，把回复、提问与旧摘要一起交给记忆模块内的模型生成新摘要；下次使用时把摘要填入模板送给主模型。

摘要缓冲混合记忆是缓冲与摘要的组合，并设置 `max_token_limit`。阈值内保存的是消息原文；当历史累加超过阈值时，把超出且较久远的部分提取出来生成摘要。下次对话时，摘要、近期原文列表与用户提问一起填进模板，模型同时看到整轮对话的总结与近期明细。之后新问答写回时，再次检查消息列表长度，超限则把旧的成组取出，与旧摘要一起交给模型生成新摘要并更新。这正是前几讲用原生代码手写过的机制。

```mermaid
flowchart TD
    A[用户提问与模型回复] --> B[写入 chat_memory 历史列表]
    B --> C{历史 token 是否超过 max_token_limit}
    C -->|未超| D[保留原文, 摘要不变]
    C -->|超出| E[从最旧开始成组取出消息]
    E --> F[predict_new_summary 生成新摘要]
    F --> G[更新 moving_summary_buffer]
    G --> D
    D --> H[load_memory_variables 组装摘要+原文]
    H --> I[填入提示模板送模型]
```

## 源码解析：摘要缓冲混合记忆

`ConversationSummaryBufferMemory` 继承 `BaseChatMemory` 与 `SummarizerMixin`，主要属性包括 `max_token_limit`（默认 2000）、`moving_summary_buffer`（摘要字符串）与 `memory_key`（默认 `history`）。因为 `memory_key` 与上一讲窗口记忆一致，链里的变量名无需改动。

`SummarizerMixin` 预设人类前缀与 AI 前缀，并要求传入用于生成摘要的模型。`predict_new_summary` 先把消息列表转成文本，取出前缀，用摘要 prompt 构造链，调用 `chain.predict` 传入旧摘要与新文本，得到新摘要。内置摘要 prompt 由框架封装，内容是逐步总结对话、在旧总结基础上追加新总结，并附示例；它是英文的，不传自定义 prompt 时生成的摘要也是英文。

`buffer` 只读属性通过 `load_memory_variables` 取值。`load_memory_variables` 从聊天历史取消息，若摘要非空，就按 `summary_message_class` 创建一个 system 消息，默认类就是系统消息，把它放在消息列表最前，再拼接其余历史；若摘要为空则直接用消息列表。最后按 `return_messages` 决定返回消息列表还是字符串，装进以 `memory_key` 为键的字典。

`save_context` 保存本轮问答后调用压缩判断：用模型提供的消息列表 token 计数函数计算历史长度，超过上限就进入死循环，每次取最旧一条，重新计算剩余长度，直到低于上限；取出的消息交给 `predict_new_summary` 与旧摘要合并成新摘要。`clear` 分两步，先调用父类清空对话历史，再把摘要置为空字符串。整体逻辑与原生实现高度对应。

## 案例与跨模型注意事项

案例沿用上一讲的链，只需替换记忆组件：导入 `ConversationSummaryBufferMemory`，设置 `max_token_limit=300`、`return_messages=True`、`input_key="query"`，并传入用于摘要的模型，其余代码不动。演示中短对话不触发摘要，历史里只有 human 与 AI 消息；长回复超过 300 token 后出现一条 system 消息，即生成的摘要。中文提问姓名与爱好时，机器人能结合摘要与原文答出篮球。

有两个注意事项。第一，默认的英文摘要 prompt 在中文场景效果有限，且小参数模型对复杂英文 prompt 更不敏感，可能把数据原样返回。做法是外部传入自定义中文 prompt，或换用更大的模型。第二，摘要默认封装成 system 消息，而提示模板顶部通常已有一条 system 消息，叠加后某些模型会报错。OpenAI 模型允许多条 system 消息，但部分模型不允许。即便框架对某些模型做了封装，例如把 system 消息合并进独立字段，也不是所有集成模型都完成了适配。

因此换用小众模型前要做两项核查：一是框架是否已对该模型的消息格式做封装，二是 token 计数依赖是否可用。案例中切到千帆模型时，摘要环节的 token 计数依赖额外安装包，未安装会直接报错。模型名、依赖包与参数以官方文档为准。

```text
study/
├── 11-LangChain摘要记忆组件的使用与解析/
│   └── 1.摘要缓冲混合记忆示例.py   # 摘要缓冲混合记忆 + LCEL 链案例
└── 9-Memory组件运行流程及不同记忆分类/
    └── 1.BaseChatMemory运行流程解析.py
```

## 代码

账本代码块，逐字取自对应讲次，未作改动。

```python
class ConversationSummaryBufferMemory(BaseChatMemory, SummarizerMixin):
    max_token_limit: int = 2000
    moving_summary_buffer: str = ""
    memory_key: str = "history"
```

```python
def predict_new_summary(
    self, messages: List[BaseMessage], existing_summary: str
) -> str:
    new_lines = get_buffer_string(messages)
    human_prefix = self.human_prefix
    ai_prefix = self.ai_prefix
    chain = LLMChain(llm=self.llm, prompt=self.prompt)
    return chain.predict(summary=existing_summary, new_lines=new_lines)
```

```python
chain = RunnablePassthrough.assign(
    history=RunnableLambda(memory.load_memory_variables) | itemgetter("history")
) | prompt | llm | StrOutputParser()
```

```python
memory = ConversationSummaryBufferMemory(
    max_token_limit=300,
    return_messages=True,
    input_key="query",
    llm=QianfanChatEndpoint()
)
```

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from operator import itemgetter

import dotenv
from langchain.memory import ConversationSummaryBufferMemory
from langchain_community.chat_models.baidu_qianfan_endpoint import QianfanChatEndpoint
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_core.runnables import RunnablePassthrough, RunnableLambda

dotenv.load_dotenv()

# 1.创建提示模板&记忆
prompt = ChatPromptTemplate.from_messages([
    ("system", "你是OpenAI开发的聊天机器人，请根据对应的上下文回复用户问题"),
    MessagesPlaceholder("history"),  # 需要的history其实是一个列表
    ("human", "{query}"),
])
memory = ConversationSummaryBufferMemory(
    max_token_limit=300,
    return_messages=True,
    input_key="query",
    llm=QianfanChatEndpoint(),
    # llm=ChatOpenAI(model="gpt-3.5-turbo-16k"),
)

# 2.创建大语言模型
# llm = ChatOpenAI(model="gpt-3.5-turbo-16k")
llm = QianfanChatEndpoint()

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
python "study/11-LangChain摘要记忆组件的使用与解析/1.摘要缓冲混合记忆示例.py"
```

## API 速览

| 所属库 | API | 签名要点 | 返回值或作用 |
| :-- | :-- | :-- | :-- |
| LangChain | `ConversationSummaryBufferMemory(max_token_limit, llm, return_messages, input_key)` | 摘要缓冲混合记忆 | 记忆对象 |
| LangChain | `predict_new_summary(messages, existing_summary)` | 由旧摘要与消息生成新摘要 | 摘要字符串 |
| LangChain | `moving_summary_buffer` | 保存当前摘要 | 字符串 |
| LangChain | `summary_message_class` | 摘要封装的消息类型 | 默认系统消息 |
| LangChain Community | `QianfanChatEndpoint()` | 百度千帆聊天模型 | 模型对象 |
| LangChain Core | `RunnableLambda` 接 `itemgetter` | 提取历史变量 | 可运行的提取链 |
| LangChain | `clear()` | 清空历史并重置摘要 | 无返回值 |

## Demo 示例

以账本 idx=5 的完整脚本为运行对象，它把上一讲窗口记忆替换为摘要缓冲混合记忆，并切到千帆模型。运行前置条件：安装依赖与模型所需的额外包、配置对应密钥，运行命令见账本 bash 块。

代码说明：创建带 `MessagesPlaceholder("history")` 的模板，实例化 `ConversationSummaryBufferMemory` 并设置阈值 300、传入摘要模型，用 `RunnablePassthrough.assign` 注入历史，流式输出后调用 `save_context` 写回，最后打印历史观察摘要是否生成。

技术点总结：脚本展示了记忆组件的可替换性与摘要生成的触发条件。可运行的完整实现以账本 idx=5 为准，idx=1 到 idx=4 是源码片段与关键参数示意。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from operator import itemgetter

import dotenv
from langchain.memory import ConversationSummaryBufferMemory
from langchain_community.chat_models.baidu_qianfan_endpoint import QianfanChatEndpoint
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_core.runnables import RunnablePassthrough, RunnableLambda

dotenv.load_dotenv()

# 1.创建提示模板&记忆
prompt = ChatPromptTemplate.from_messages([
    ("system", "你是OpenAI开发的聊天机器人，请根据对应的上下文回复用户问题"),
    MessagesPlaceholder("history"),  # 需要的history其实是一个列表
    ("human", "{query}"),
])
memory = ConversationSummaryBufferMemory(
    max_token_limit=300,
    return_messages=True,
    input_key="query",
    llm=QianfanChatEndpoint(),
    # llm=ChatOpenAI(model="gpt-3.5-turbo-16k"),
)

# 2.创建大语言模型
# llm = ChatOpenAI(model="gpt-3.5-turbo-16k")
llm = QianfanChatEndpoint()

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

## 面试可能被问到的问题

**摘要记忆组件解决什么问题？**

缓冲记忆全存占容量、只留近期丢信息。摘要记忆折中地保留关键信息、移除冗余，用压缩后的语义表示在有限 token 内保留更多历史。

**摘要总结记忆与缓冲组件的填充差别是什么？**

缓冲组件数据怎么进来就怎么填回去，可填文本或消息列表；摘要总结记忆填充模板的是摘要而非原文，因此信息更紧凑但细节有损。

**摘要缓冲混合记忆如何工作？**

在 `max_token_limit` 内保存消息原文，超过时把较早的消息成组取出，与旧摘要一起交给模型生成新摘要；下次把摘要与近期原文一起填入模板。

**`ConversationSummaryBufferMemory` 继承了哪些类？**

它继承 `BaseChatMemory` 与 `SummarizerMixin`。前者提供对话记忆接口，后者提供摘要前缀、摘要消息类型与生成摘要的公共逻辑。

**`predict_new_summary` 做了什么？**

它把消息列表转成文本，取出人类与 AI 前缀，用摘要 prompt 构造链，调用 `chain.predict` 传入旧摘要和新文本，返回生成的新摘要。

**为什么摘要默认封装成 system 消息？**

`summary_message_class` 默认是系统消息类，`load_memory_variables` 在摘要非空时创建一条 system 消息放在历史最前。这样摘要作为背景上下文先于对话被模型读取。

**摘要为空时加载记忆会怎样？**

不创建摘要消息，直接用消息列表作为历史，并按 `return_messages` 决定返回消息列表还是字符串，避免插入空的系统消息。

**`save_context` 中的压缩循环如何结束？**

它用模型的 token 计数函数计算历史长度，超限就从最旧一条开始取出并重新计算，直到低于上限；取出的消息再与旧摘要合并生成新摘要。

**`clear` 与其他记忆组件有何不同？**

它除调用父类清空对话历史外，还把 `moving_summary_buffer` 置为空字符串，确保摘要与原文同时被清除。

**为什么默认摘要 prompt 在中文场景效果有限？**

框架内置的摘要 prompt 是英文的，小参数模型对复杂英文 prompt 更不敏感，可能把数据原样返回。中文场景应传入自定义 prompt 或换用更大模型。

**多条 system 消息为什么可能报错？**

提示模板顶部通常已有一条 system 消息，摘要又被封装成 system 消息，叠加后部分模型不接受多条系统消息。OpenAI 模型允许，但其他模型不一定。

**换用第三方模型前要核查什么？**

核查框架是否对该模型的消息格式做了封装，以及 token 计数依赖是否可用。缺少封装或依赖时，直接替换模型容易在消息组装或摘要环节报错。

**案例中切换到千帆后为何需要额外安装包？**

摘要生成需要计算历史消息的 token 数，而千帆模型的 token 计数依赖特定包。未安装时框架无法完成计数，运行时会报错要求安装。

**为什么同一 prompt 在不同模型上表现差异大？**

模型参数量与指令遵循能力不同，小模型更容易遗漏关键信息或误解复杂 prompt。实践中应为不同模型分别调试 prompt，或选用更强的模型。

**把窗口记忆换成摘要缓冲混合记忆要改多少代码？**

只需替换记忆对象的导入与实例化，设置 `max_token_limit` 并传入摘要模型。`memory_key` 与链结构保持一致，业务逻辑无需改动。

## 参考文档

- [LangChain ConversationSummaryBufferMemory API](https://api.python.langchain.com/en/latest/memory/langchain.memory.summary_buffer.ConversationSummaryBufferMemory.html)：对应属性与摘要逻辑
- [LangChain 记忆类型（0.1 版）](https://python.langchain.com/v0.1/docs/modules/memory/types/)：对应摘要记忆分类
- [LangChain 千帆集成](https://python.langchain.com/docs/integrations/chat/baidu_qianfan_endpoint/)：对应 `QianfanChatEndpoint` 用法

## 总结

本篇解析了摘要记忆组件并实现了阈值化多轮对话，要点如下。

- **设计动机**：摘要记忆保留关键信息、移除冗余，平衡容量与记忆质量。
- **两类组件**：摘要总结只存摘要，摘要缓冲混合并存摘要与近期原文。
- **源码机制**：继承对话记忆基类与摘要混入，摘要默认封装为 system 消息置于历史前。
- **压缩流程**：历史 token 超限后成组取出旧消息，与旧摘要合并生成新摘要并更新。
- **中文适配**：默认摘要 prompt 为英文，中文或小模型场景应传入自定义 prompt。
- **跨模型坑点**：多 system 消息规则、token 计数依赖与框架封装需在切换模型前逐一核查。

相关度：100%。是否需要继续：否。代码是否可运行：是。
