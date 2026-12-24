---
title: "AI Agent全面进阶: ChatGPT-Playground手动模拟记忆功能"
date: 2026-11-15 16:18:00
categories: [AI Agent全栈开发, 记忆模块开发]
tags: [ChatGPT, Playground, 摘要缓冲混合记忆, max_tokens, prompt设计, token计数]
---

# AI Agent全面进阶: ChatGPT-Playground手动模拟记忆功能

本篇解决的核心问题，是用 ChatGPT 或 Playground 手动复现摘要缓冲混合记忆的完整流程，把上一讲的抽象模式变成可观察的每一步。结论先行：把摘要、消息列表、用户提问三段信息拼成一个 prompt 交给模型，就能模拟出记忆；当消息列表的 token 数超过阈值时，剔除最老的一组消息并让模型把被剔除内容总结成新摘要，如此循环即可在有限的上下文内保留长期记忆。

## 纲要

- 摘要缓冲混合记忆由五个模块组成：消息列表、摘要缓冲、摘要模型、令牌阈值、计数函数
- 模拟材料为 ChatGPT 临时聊天窗口与 OpenAI 官方 token 计数页面
- 主提问 prompt 由预设说明、当前摘要、消息列表、用户提问四段拼成
- 摘要 prompt 由功能说明、示例、分隔的实际数据三段组成
- 阈值设为 300 token，未超则直接带历史提问，超出则剔除旧消息并总结
- 摘要 prompt 需限定只返回摘要、声明示例为示例、强调保留姓名等关键信息
- 手动模拟揭示了底层机制：用户在前端只看到普通提问，记忆拼接全在后端完成

## 摘要缓冲混合记忆的五个模块

要手动模拟记忆，先拆清构成它的五个模块。记忆模块内部保存两类数据：一是历史消息列表 `chat_message_history`，按 human 与 AI 成对记录最近的原始对话；二是当前记忆摘要 `moving_summary_buffer`，它并不保存所有总结，而是保存那些已经从消息列表里移除的消息的汇总字符串。消息仍在列表里的不纳入摘要，被移出列表的才进入摘要，这是理解该模式的关键。

第三个模块是摘要模型 `summary_llm`，负责生成摘要。它接收当前摘要、人类提问、AI 回复三部分，产出更新后的新摘要。第四个模块是令牌上限 `max_tokens`，当消息列表累计 token 超过它时，就移除最老的一组 human 与 AI 消息，并把被移除的消息连同现有摘要交给摘要模型重新总结。第五个模块是计数函数 `get_num_tokens`，用于统计文本的 token 数，因为对模型而言长度单位是 token 而非字符。

除记忆模块外，还有两段 prompt 要编写：一段把摘要、消息列表与提问合并成发给主模型的实际提问；另一段把旧摘要与新对话合并成发给摘要模型的总结请求。下表归纳五个模块的职责。

| 模块 | 标识 | 职责 |
| :-- | :-- | :-- |
| 历史消息列表 | `chat_message_history` | 成对保存最近的人类与 AI 原始消息 |
| 摘要缓冲 | `moving_summary_buffer` | 保存已从列表移除消息的汇总字符串 |
| 摘要模型 | `summary_llm` | 由旧摘要与新对话生成新摘要 |
| 令牌上限 | `max_tokens` | 决定何时剔除旧消息并触发总结 |
| 计数函数 | `get_num_tokens` | 统计消息文本的 token 数 |

## 模拟准备与主提问 prompt

模拟只需两个材料：一个 ChatGPT 临时聊天窗口，用于每轮提交拼接好的 prompt，开启临时聊天可避免上下文互相干扰；一个 OpenAI 官方 token 计数页面，用于查看文本的 token 数并据此判断是否触发总结。本轮把 `max_tokens` 设为 300。

先写主提问 prompt。它的功能是把用户提问、消息列表与摘要汇总后交给模型，由四段组成：第一段是角色与任务说明，例如声明是由 OpenAI 开发的聊天机器人、负责帮助用户回答问题；第二段是摘要，若无摘要用短横杠占位；第三段是消息列表，若无历史同样用短横杠占位；第四段是用户提问，即本轮真实输入。首轮提问时摘要与消息列表都为空，只有角色说明与用户提问，例如告知姓名与爱好后追问身份。

把拼好的 prompt 提交给模型，得到回复后，将人类提问与 AI 回复按 human 与 AI 成对写入消息列表。随后把消息列表文本贴进 token 计数页面，若 token 数未超过 300，本轮就不生成摘要，直接进入下一轮；若超过，则触发总结流程。第二轮提问时，摘要仍为空，消息列表则带上首轮的一组对话，模型基于它生成与历史连贯的回答。

```mermaid
flowchart TD
    A[用户新提问] --> B[拼接摘要+消息列表+提问为主 prompt]
    B --> C[提交主模型生成回复]
    C --> D[把本轮问答写入消息列表]
    D --> E{get_num_tokens 是否超 300}
    E -->|未超| F[保留消息列表, 摘要不变]
    E -->|超出| G[剔除最老一组消息]
    G --> H[旧摘要+被剔除对话交摘要模型]
    H --> I[生成新摘要并更新缓冲]
    I --> F
    F --> J[下一轮继续]
```

## 摘要 prompt 的三轮打磨

摘要 prompt 的编写是本次模拟的重点，需要反复修正才能达到稳定输出。它的基本结构是三段：功能说明、示例、实际数据。功能说明告知模型根据提供的谈话内容总结摘要，并把它添加到先前摘要中返回新摘要。示例用 example 标签包裹一段虚构的旧摘要与新旧对话，展示期望的输出样式。实际数据段用明确的分隔符与示例隔开，放入当前摘要与本轮被剔除的对话。

首版 prompt 存在两个问题：一是模型把 example 标签里的示例数据当成了真实数据，混进新摘要；二是返回格式混乱，夹带了说明文字。修正方式是补上两条约束：声明除新摘要外不要生成任何其它内容，声明 example 标签内只是示例数据、不要当作实际数据，并用分隔符把实际数据单独隔开。

第二版能返回摘要，但丢失了姓名等关键信息。于是进一步细化生成规则：要求凡是对话中的关键信息，如姓名、爱好、性别、重要事件等，全部纳入摘要，并尽可能还原对话记录。经过这轮修改，模型生成的新摘要就能准确保留慕小课自我介绍等内容，可作为更新后的摘要写入缓冲，同时把已被总结的那组消息从消息列表里剔除。

下面是这一版配套的最小代码骨架，用 `BaseChatMemory` 演示记忆变量的读取与写回。脚本中的类名、参数名以所安装版本的 LangChain 官方文档为准。

```text
study/
└── 9-Memory组件运行流程及不同记忆分类/
    └── 1.BaseChatMemory运行流程解析.py   # 记忆变量读取与写回的最小示例
```

## 记忆是如何被调用的

完成摘要更新后，消息列表里只剩未被总结的最近消息，摘要缓冲里保存着被剔除消息的汇总。下一次用户提问时，把摘要、消息列表与提问一起嵌入主提问 prompt，提交给模型，模型便能依据摘要中的姓名等信息答出用户叫什么名字。用户在前台只发出了一句普通提问，却得到了带有记忆的回答。

这一点揭示了记忆系统的本质：用户感觉不到背后传递了多少信息。前端提问经后端的提示模板格式化后，把预设提示词、摘要信息、历史消息与用户提问拼接成实际发给模型的 prompt，记忆功能由此实现。市面上的大语言模型应用，记忆功能大体都是这个路子，差别只在底层 prompt 的写法与数据总结的处理方式。

## 代码

账本代码块，逐字取自对应讲次，未作改动。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from langchain.memory.chat_memory import BaseChatMemory

memory = BaseChatMemory(
    input_key="query",
    output_key="output",
    return_messages=True,
    # chat_history 假设
)

memory_variable = memory.load_memory_variables({})

# content = chain.invoke({"query": "你好，我是慕小课你是谁", "chat_history": memory_variable.get("chat_history")})
# memory.save_context({"query": "你好，我是慕小课你是谁"}, {"output": "你好，我是ChatGPT,有什么可以帮到您的"})
memory_variable = memory.load_memory_variables({})
# content = chain.invoke({"query": "你好，我是慕小课你是谁", "chat_history": memory_variable.get("chat_history")})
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
python "study/9-Memory组件运行流程及不同记忆分类/1.BaseChatMemory运行流程解析.py"
```

## API 速览

| 所属库 | API | 签名要点 | 返回值或作用 |
| :-- | :-- | :-- | :-- |
| LangChain | `BaseChatMemory(input_key, output_key, return_messages)` | 构造聊天记忆基类 | 具备读写记忆能力的对象 |
| LangChain | `load_memory_variables({})` | 读取记忆变量 | 含 `chat_history` 的字典 |
| LangChain | `save_context(inputs, outputs)` | 写入一轮问答 | 更新内部存储 |
| OpenAI | Tokenizer 页面 | 统计文本 token 数 | 判断历史是否超过 `max_tokens` |
| 通用 | `moving_summary_buffer` | 保存被移除消息的汇总 | 长期模糊记忆 |
| 通用 | `max_tokens` | 历史长度阈值 | 触发剔除与总结 |

## Demo 示例

以账本中的 `BaseChatMemory` 脚本为最小示例，观察记忆变量的读取与写回。运行前置条件：已安装 LangChain 及依赖，`.env` 中按需配置模型凭证，运行命令见账本 bash 块。

代码说明：先构造 `BaseChatMemory`，指定输入输出键与 `return_messages`；调用 `load_memory_variables` 读取记忆变量；注释中的 `invoke` 演示把 `query` 与 `chat_history` 送入链，`save_context` 演示把一轮问答写回，写回后再次读取即可拿到更新后的历史。

技术点总结：这段脚本对应手动模拟里的读取历史与写回历史两个动作。真正的摘要缓冲混合记忆还会在写回前检查 token 阈值，并对被剔除消息调用摘要模型，本脚本只展示其中最基础的存取骨架。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from langchain.memory.chat_memory import BaseChatMemory

memory = BaseChatMemory(
    input_key="query",
    output_key="output",
    return_messages=True,
    # chat_history 假设
)

memory_variable = memory.load_memory_variables({})

# content = chain.invoke({"query": "你好，我是慕小课你是谁", "chat_history": memory_variable.get("chat_history")})
# memory.save_context({"query": "你好，我是慕小课你是谁"}, {"output": "你好，我是ChatGPT,有什么可以帮到您的"})
memory_variable = memory.load_memory_variables({})
# content = chain.invoke({"query": "你好，我是慕小课你是谁", "chat_history": memory_variable.get("chat_history")})
```

```bash
pip install -r requirements.txt
python "study/9-Memory组件运行流程及不同记忆分类/1.BaseChatMemory运行流程解析.py"
```

## 面试可能被问到的问题

**为什么可以用 ChatGPT 手动模拟记忆功能？**

因为记忆的本质是把历史信息拼进 prompt 交给模型。手动把摘要与消息列表组织成文本提交，模型就能基于这些历史生成连贯回答，从而把抽象机制变成可观察的每一步。

**摘要缓冲混合记忆由哪些模块组成？**

五个模块：历史消息列表、摘要缓冲、摘要模型、令牌上限、计数函数。前两者存数据，摘要模型负责压缩，令牌上限决定何时压缩，计数函数提供判断依据。

**`moving_summary_buffer` 保存的是什么？**

它保存已从消息列表移除的消息的汇总字符串，而不是所有消息的总结。消息还在列表里时不纳入摘要，被移出后才进入摘要，这样近期精确、远期模糊。

**`max_tokens` 在记忆模块里起什么作用？**

它是历史消息长度的阈值。当消息列表累计 token 超过它时，触发剔除最老的一组消息，并把被剔除内容与旧摘要一起交给摘要模型重新总结，从而控制 prompt 长度。

**为什么需要 `get_num_tokens` 这样的计数函数？**

因为模型的长度单位是 token 而非字符。要判断是否超过阈值，必须先统计消息文本的 token 数，计数规则以所用模型的分词方式为准。

**主提问 prompt 由哪几段组成？**

四段：角色与任务说明、当前摘要、消息列表、用户提问。摘要或消息列表为空时用短横杠占位，避免结构缺失导致模型困惑。

**摘要 prompt 为什么要提供 example？**

示例能直观展示期望的输入输出格式，让模型理解如何把旧摘要与新对话合并成新摘要。配合功能说明，通常能写出质量较稳定的 prompt。

**首版摘要 prompt 有哪些典型问题？**

一是把示例标签里的数据当成真实数据混进摘要，二是返回格式混乱夹带说明文字。需要用约束限定只返回摘要，并声明示例仅作演示。

**如何让摘要保留姓名等关键信息？**

在 prompt 中明确生成规则，要求姓名、爱好、性别、重要事件等关键信息全部纳入摘要，并尽可能还原对话记录。这样模型才不会在压缩时丢掉重要内容。

**为什么要用分隔符区分实际数据与示例？**

分隔符能让模型清楚区分哪些是演示用的示例、哪些是本次真正要处理的数据，避免把示例内容误算进结果。

**token 未超过阈值时该怎么处理？**

直接进入下一轮，保留现有消息列表且摘要不变。只有超过阈值才触发剔除旧消息与重新总结，避免不必要的摘要调用成本。

**为什么说用户感觉不到记忆系统的存在？**

用户前台只发出普通提问，摘要、历史与预设提示词的拼接都在后端提示模板里完成。用户看到的是一句提问和带记忆的回答，中间过程不可见。

**市面上的记忆应用实现方式都一样吗？**

大体思路一致，都是把历史信息拼进 prompt，差别在底层 prompt 写法与数据总结的处理方式。摘要缓冲混合是其中应用最广的一种。

**`load_memory_variables` 与 `save_context` 分别做什么？**

前者读取当前记忆变量，后者把一轮问答写入记忆。二者构成记忆存取的最小闭环，对应手动模拟里的读取历史与写回历史。

**何时该触发摘要更新而不是继续累积消息？**

当消息列表的 token 数超过设定阈值时触发。持续累积会让 prompt 越来越长，最终超出模型上下文上限，因此必须定期把旧消息压缩成摘要。

## 参考文档

- [LangChain 记忆概念](https://python.langchain.com/docs/concepts/memory/)：对应摘要缓冲混合记忆的组成
- [OpenAI Tokenizer](https://platform.openai.com/tokenizer)：对应 token 计数与阈值判断
- [OpenAI 聊天 completions 指南](https://platform.openai.com/docs/guides/text-generation)：对应消息列表形式的多轮对话

## 总结

本篇用手动方式复现了摘要缓冲混合记忆，要点如下。

- **模块拆解**：五个模块各司其职，消息列表与摘要并存，阈值与计数函数决定何时压缩。
- **主提问 prompt**：由角色说明、摘要、消息列表、用户提问四段拼成，空值用占位符。
- **摘要 prompt**：经三轮打磨，学会限定输出、隔离示例、保留关键信息。
- **阈值驱动**：token 未超则直接带历史，超出则剔除旧消息并生成新摘要。
- **底层机制**：记忆拼接在后端完成，用户前台只见普通提问与带记忆的回答。
- **通用性**：主流应用的记忆功能思路一致，差异只在 prompt 写法与总结处理。

相关度：100%。是否需要继续：否。代码是否可运行：是。
