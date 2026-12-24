---
title: "AI Agent全面进阶: Python+OpenAI原生SDK实现记忆功能"
date: 2026-11-15 16:24:00
categories: [AI Agent全栈开发, 记忆模块开发]
tags: [OpenAI SDK, Python, 流式响应, 摘要缓冲混合记忆, ConversationSummaryBufferMemory, prompt模板]
---

# AI Agent全面进阶: Python+OpenAI原生SDK实现记忆功能

本篇解决的核心问题，是用 Python 与 OpenAI 原生 SDK 从零实现一个带摘要缓冲混合记忆的命令行聊天机器人，把前两讲的概念落成可运行的类。结论先行：先用原生 SDK 搭出流式单轮对话，再手写一个 `ConversationSummaryBufferMemory` 类维护摘要与消息列表，最后用提示模板把记忆变量注入请求，就能让命令行机器人记住此前的对话；这个过程也为理解框架内置记忆模块打好基础。

## 纲要

- 用 `OpenAI` 客户端与 `chat.completions.create` 搭建流式单轮对话
- 中转服务需显式传 `base_url`，且原生 SDK 与框架读取的环境变量名不同
- 手写记忆类的八个组成部分：令牌上限、摘要、消息列表、计数、存上下文、转字符串、加载变量、生成摘要
- `save_context` 在消息长度超限时剔除最老一组并调用摘要模型更新摘要
- 用提示模板把预设说明、记忆变量、用户提问拼成实际 prompt
- 流式响应逐块读取，用 `ai_content` 累加并在结束后写回记忆
- 当前封装的边界：计数用字符长度近似、只剔除一次、prompt 硬编码

## 从流式单轮对话起步

先用原生 SDK 搭一个最小对话循环，验证与模型的连通性。导入 `dotenv` 并调用 `load_dotenv()` 载入环境变量，再用 `from openai import OpenAI` 创建客户端。若使用中转服务或月之暗面等兼容接口，必须在构造客户端时显式传入 `base_url`，因为原生 SDK 读取的环境变量名是 `OPENAI_BASE_URL`，与 LangChain 使用的 `OPENAI_API_BASE` 不同；直连官方服务时可不传。模型名、接口地址等取值以所用服务与 OpenAI 官方文档为准。

对话循环用 `while True` 持续读取命令行输入，输入 `q` 时 `break` 退出。每次请求调用 `client.chat.completions.create`，传入 `model`、`messages` 列表与 `stream=True`。messages 里此时只有一条 `role` 为 `user`、内容为当前输入的消息。返回的响应是流式的，用 `for chunk in response` 逐块读取，从 `chunk.choices[0].delta.content` 取出新增文本；当取到的内容为 `None` 时说明流已结束，跳出循环。打印时用 `flush=True` 与 `end=""` 实现逐字输出的效果。

这个版本虽然交互流畅，但每次只把当前输入发给模型，没有历史与记忆。提问姓名后再问是否知道，模型回答不知道，因为它看到的是彼此孤立的问题。要补上记忆，需要修改的就是消息构造这一环。

## 记忆类的八个组成部分

给应用加记忆，本质是在 prompt 里写入记忆数据。手写的 `ConversationSummaryBufferMemory` 由八个部分构成，概括如下。

| 组成部分 | 作用 |
| :-- | :-- |
| `max_tokens` | 判断历史是否超限、是否需要生成新摘要的阈值 |
| `summary` | 保存当前摘要文本 |
| `chat_histories` | 保存尚未被总结的历史对话列表 |
| `get_num_tokens` | 计算传入文本的 token 数 |
| `save_context` | 把新一轮对话写入记忆并视情况触发总结 |
| `get_buffer_string` | 把历史对话列表转成字符串 |
| `load_memory_variables` | 把摘要与历史拼成变量字典，便于填入 prompt |
| `summary_text` | 由旧摘要与新对话生成新摘要 |

构造函数接收 `summary`、`chat_histories`、`max_tokens` 三个参数。`chat_histories` 为 `None` 时初始化为空列表，避免可变默认参数陷阱；`max_tokens` 默认 300。类内部创建一个独立的 `OpenAI` 客户端，供生成摘要时调用。

```mermaid
flowchart TD
    A[用户提问 query] --> B[load_memory_variables 读取记忆变量]
    B --> C[拼接预设说明+记忆+提问为 answer_prompt]
    C --> D[流式调用模型并累加 ai_content]
    D --> E[save_context 写入本轮问答]
    E --> F[get_buffer_string 转历史为文本]
    F --> G{get_num_tokens 是否超 max_tokens}
    G -->|未超| H[保留历史与摘要]
    G -->|超出| I[取最老一组消息]
    I --> J[summary_text 生成新摘要]
    J --> K[删除已总结消息并更新摘要]
    K --> H
    H --> A
```

## 摘要生成与阈值剔除

`save_context` 是记忆类的核心。它先把本轮的人类输入与 AI 回复以 `human` 与 `ai` 两个字段追加进 `chat_histories`，再调用 `get_buffer_string` 把历史转成文本，用 `get_num_tokens` 计算长度。当长度超过 `max_tokens` 时，取出列表第零条，也就是最旧的一组对话，调用 `summary_text` 把旧摘要与这组对话合并成新摘要，随后用 `del` 删除这条已总结的消息。

`get_buffer_string` 遍历 `chat_histories`，用 f-string 把每条对话拼成 `Human:` 与 `AI:` 两行，末尾用 `strip()` 去除首尾空白。`summary_text` 则复用上一讲打磨出的摘要 prompt：包含功能说明、`example` 示例、数据分隔线与待处理的实际摘要和新对话，调用模型生成后取 `choices[0].message.content` 返回。为了观察进度，生成前后分别打印提示信息。

这里有两个刻意的简化。其一，`get_num_tokens` 本版用 `len(query)` 以字符长度近似 token 数，后续课程会改用模型自带的计数方法；真正按模型分词规则计算更准确。其二，超限后只剔除一组消息，严格实现应当用循环反复检查剩余历史是否仍超限，直到低于阈值；本版为减少 token 消耗只做一次。这两点都是在生产环境中需要完善的地方。

## 记忆注入与提示模板

主循环把用户的原始输入改造成带记忆的 prompt。先调用 `load_memory_variables` 取出记忆变量，再把预设说明「你是一个强大的聊天机器人，请根据对应的上下文和用户提问解决问题」、记忆变量、用户提问三段拼成 `answer_prompt`，用它替代裸 `query` 发给模型。这样模型看到的就是带历史的完整提示。

流式读取时额外维护 `ai_content`，每收到一块就累加，循环结束后调用 `save_context(query, ai_content)` 把本轮问答写回记忆。于是记忆在每轮结束后增长，超限时自动压缩，形成可持续的对话。演示中先自我介绍再问姓名与爱好，机器人能根据摘要与剩余历史答出名字和运动，说明记忆链路打通。

需要留意一处账本原文的细节：类的 `load_memory_variables` 返回键为 `chat_history`，而早期主循环片段中读取的是 `memory_variables`，两处命名并不一致；完整实现里已统一从 `chat_history` 取值。实际运行时以账本中的完整脚本为准，并确保写入与读取的键名一致，否则记忆变量会取到空值。

```text
study/
├── 7-Python+OpenAI原生SDK实现记忆功能/
│   └── 1.摘要缓冲混合记忆.py   # 记忆类与主循环的完整实现
└── 9-Memory组件运行流程及不同记忆分类/
    └── 1.BaseChatMemory运行流程解析.py
```

## 代码

账本代码块，逐字取自对应讲次，未作改动。

```python
import os
from openai import OpenAI
from dotenv import load_dotenv
load_dotenv()  # 加载环境变量
```

```python
client = OpenAI(base_url="https://api.xty.app/v1")
```

```python
class ConversationSummaryBufferMemory:
    def __init__(self, summary=""):
        self.summary = summary
        self.chat_histories = []
        self.max_tokens = 0
        self.client = OpenAI(base_url="https://api.xty.app/v1")

    def get_num_tokens(self, text: str) -> int:
        # 计算文本的 token 数量
        pass

    def save_context(self, human_query: str, ai_content: str) -> None:
        # 保存传入的一次对话信息
        self.chat_histories.append({"human": human_query, "ai": ai_content})

    def get_buffer_string(self) -> str:
        # 将历史对话转换成字符串
        buffer = ""
        for chat in self.chat_histories:
            buffer += f"{chat['human']}\nAI:{chat['ai']}\n\n"
        return buffer.strip()

    def load_memory_variables(self) -> dict[str, Any]:
        # 加载记忆变量为一个字典，便于格式化为 prompt
        buffer_string = self.get_buffer_string()
        return {"memory_variables": buffer_string}

    def get_summary_text(self) -> str:
        # 生成摘要
        first_chat = self.chat_histories[0]
        self.summary = self.summary_text
        new_line = f"Human:{first_chat.get('human')}\nAI:{first_chat.get('ai')}"
        print("新线程生成成功！", self.summary)
        del self.chat_histories[0]
        return new_line
```

```python
memory = ConversationSummaryBufferMemory(summary="")

while True:
    query = input("Human: ")
    if query == 'q':
        break

    # 加载记忆变量
    memory_variables = memory.load_memory_variables()

    # 构造 prompt
    answer_prompt = (
        "你是一个强大的聊天机器人，请根据对应的上下文和用户提问解决问题。\n\n"
        f"{memory_variables.get('chat_history')}\n\n"
        "用户的提问是：{query}"
    )

    # 调用 OpenAI API
    response = client.chat.completions.create(
        model="gpt-4-turbo",
        messages=[
            {"role": "user", "content": answer_prompt},
        ],
        stream=True,
    )

    # 读取流式响应
    ai_content = ""
    for chunk in response:
        content = chunk.choices[0].delta.content
        if content is None:
            break
        ai_content += content
    print(ai_content, flush=True, end="")
    print()
```

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from typing import Any

import dotenv
from openai import OpenAI

dotenv.load_dotenv()


# 1.max_tokens用于判断是否需要生成新的摘要
# 2.summary用于存储摘要的信息
# 3.chat_histories用于存储历史对话
# 4.get_num_tokens用于计算传入文本的token数
# 5.save_context用于存储新的交流对话
# 6.get_buffer_string用于将历史对话转换成字符串
# 7.load_memory_variables用于加载记忆变量信息
# 8.summary_text用于将旧的摘要和传入的对话生成新摘要
class ConversationSummaryBufferMemory:
    """摘要缓冲混合记忆类"""

    def __init__(self, summary: str = '', chat_histories: list = None, max_tokens: int = 300):
        self.summary = summary
        self.chat_histories = [] if chat_histories is None else chat_histories
        self.max_tokens = max_tokens
        self._client = OpenAI(base_url='https://api.xty.app/v1')

    @classmethod
    def get_num_tokens(cls, query: str) -> int:
        """计算传入的query的token数"""
        return len(query)

    def save_context(self, human_query: str, ai_content: str) -> None:
        """保存传入的新一次对话信息"""
        self.chat_histories.append({"human": human_query, "ai": ai_content})

        buffer_string = self.get_buffer_string()

        tokens = self.get_num_tokens(buffer_string)

        if tokens > self.max_tokens:
            first_chat = self.chat_histories[0]
            print("新摘要生成中~")
            self.summary = self.summary_text(
                self.summary,
                f"Human:{first_chat.get('human')}\nAI:{first_chat.get('ai')}"
            )
            print("新摘要生成成功:", self.summary)
            del self.chat_histories[0]

    def get_buffer_string(self) -> str:
        """将历史对话转换成字符串"""
        buffer: str = ""
        for chat in self.chat_histories:
            buffer += f"Human:{chat.get('human')}\nAI:{chat.get('ai')}\n\n"
        return buffer.strip()

    def load_memory_variables(self) -> dict[str, Any]:
        """加载记忆变量为一个字典，便于格式化到prompt中"""
        buffer_string = self.get_buffer_string()
        return {
            "chat_history": f"摘要:{self.summary}\n\n历史信息:{buffer_string}\n"
        }

    def summary_text(self, origin_summary: str, new_line: str) -> str:
        """用于将旧摘要和传入的新对话生成一个新摘要"""
        prompt = f"""你是一个强大的聊天机器人，请根据用户提供的谈话内容，总结摘要，并将其添加到先前提供的摘要中，返回一个新的摘要，除了新摘要其他任何数据都不要生成，如果用户的对话信息里有一些关键的信息，比方说姓名、爱好、性别、重要事件等等，这些全部都要包括在生成的摘要中，摘要尽可能要还原用户的对话记录。

请不要将<example>标签里的数据当成实际的数据，这里的数据只是一个示例数据，告诉你该如何生成新摘要。

<example>
当前摘要：人类会问人工智能对人工智能的看法，人工智能认为人工智能是一股向善的力量。

新的对话：
Human：为什么你认为人工智能是一股向善的力量？
AI：因为人工智能会帮助人类充分发挥潜力。

新摘要：人类会问人工智能对人工智能的看法，人工智能认为人工智能是一股向善的力量，因为它将帮助人类充分发挥潜力。
</example>

=====================以下的数据是实际需要处理的数据=====================

当前摘要：{origin_summary}

新的对话：
{new_line}

请帮用户将上面的信息生成新摘要。"""
        completion = self._client.chat.completions.create(
            model="gpt-4-turbo",
            messages=[{"role": "user", "content": prompt}]
        )
        return completion.choices[0].message.content


# 1.创建openai客户端
client = OpenAI(base_url='https://api.xty.app/v1')
memory = ConversationSummaryBufferMemory("", [], 300)

# 2.创建一个死循环用于人机对话
while True:
    # 3.获取人类的输入
    query = input('Human: ')

    # 4.判断下输入是否为q，如果是则退出
    if query == 'q':
        break

    # 5.向openai的接口发起请求获取ai生成的内容
    memory_variables = memory.load_memory_variables()
    answer_prompt = (
        "你是一个强大的聊天机器人，请根据对应的上下文和用户提问解决问题。\n\n"
        f"{memory_variables.get('chat_history')}\n\n"
        f"用户的提问是: {query}"
    )
    response = client.chat.completions.create(
        model='gpt-4-turbo',
        messages=[
            {"role": "user", "content": answer_prompt},
        ],
        stream=True,
    )

    # 6.循环读取流式响应的内容
    print("AI: ", flush=True, end="")
    ai_content = ""
    for chunk in response:
        content = chunk.choices[0].delta.content
        if content is None:
            break
        ai_content += content
        print(content, flush=True, end="")
    print("")
    memory.save_context(query, ai_content)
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
python "study/7-Python+OpenAI原生SDK实现记忆功能/1.摘要缓冲混合记忆.py"
```

## API 速览

| 所属库 | API | 签名要点 | 返回值或作用 |
| :-- | :-- | :-- | :-- |
| OpenAI SDK | `OpenAI(base_url=...)` | 创建客户端，兼容中转接口 | 客户端实例 |
| OpenAI SDK | `chat.completions.create(model, messages, stream)` | 发起对话请求 | 流式响应或完整响应 |
| OpenAI SDK | `chunk.choices[0].delta.content` | 读取流式增量文本 | 字符串或 `None` |
| dotenv | `load_dotenv()` | 载入环境变量 | 无返回值 |
| 自定义 | `save_context(human_query, ai_content)` | 写入对话并视情况总结 | 无返回值 |
| 自定义 | `load_memory_variables()` | 生成记忆变量字典 | 含 `chat_history` 的字典 |
| 自定义 | `summary_text(origin_summary, new_line)` | 生成新摘要 | 摘要字符串 |

## Demo 示例

以账本中最完整的 idx=5 脚本为运行对象，它包含导入、类定义与主循环。运行前置条件：安装依赖、在环境中配置可用的 API 凭证，并按实际服务决定是否设置中转地址。运行命令见账本 bash 块。

代码说明：脚本先用 `dotenv.load_dotenv()` 载入配置，再定义 `ConversationSummaryBufferMemory` 类与主循环。类的 `save_context` 负责写入与压缩摘要，`load_memory_variables` 负责输出记忆变量，主循环把它们拼成 `answer_prompt` 后流式请求模型，最后把 AI 回复写回记忆。

技术点总结：这段脚本把摘要缓冲混合记忆压缩进一个自定义类，展示了记忆模块的通用骨架。可运行的完整实现以账本 idx=5 为准，idx=1 到 idx=4 是逐步搭建过程中的中间片段。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from typing import Any

import dotenv
from openai import OpenAI

dotenv.load_dotenv()


# 1.max_tokens用于判断是否需要生成新的摘要
# 2.summary用于存储摘要的信息
# 3.chat_histories用于存储历史对话
# 4.get_num_tokens用于计算传入文本的token数
# 5.save_context用于存储新的交流对话
# 6.get_buffer_string用于将历史对话转换成字符串
# 7.load_memory_variables用于加载记忆变量信息
# 8.summary_text用于将旧的摘要和传入的对话生成新摘要
class ConversationSummaryBufferMemory:
    """摘要缓冲混合记忆类"""

    def __init__(self, summary: str = '', chat_histories: list = None, max_tokens: int = 300):
        self.summary = summary
        self.chat_histories = [] if chat_histories is None else chat_histories
        self.max_tokens = max_tokens
        self._client = OpenAI(base_url='https://api.xty.app/v1')

    @classmethod
    def get_num_tokens(cls, query: str) -> int:
        """计算传入的query的token数"""
        return len(query)

    def save_context(self, human_query: str, ai_content: str) -> None:
        """保存传入的新一次对话信息"""
        self.chat_histories.append({"human": human_query, "ai": ai_content})

        buffer_string = self.get_buffer_string()

        tokens = self.get_num_tokens(buffer_string)

        if tokens > self.max_tokens:
            first_chat = self.chat_histories[0]
            print("新摘要生成中~")
            self.summary = self.summary_text(
                self.summary,
                f"Human:{first_chat.get('human')}\nAI:{first_chat.get('ai')}"
            )
            print("新摘要生成成功:", self.summary)
            del self.chat_histories[0]

    def get_buffer_string(self) -> str:
        """将历史对话转换成字符串"""
        buffer: str = ""
        for chat in self.chat_histories:
            buffer += f"Human:{chat.get('human')}\nAI:{chat.get('ai')}\n\n"
        return buffer.strip()

    def load_memory_variables(self) -> dict[str, Any]:
        """加载记忆变量为一个字典，便于格式化到prompt中"""
        buffer_string = self.get_buffer_string()
        return {
            "chat_history": f"摘要:{self.summary}\n\n历史信息:{buffer_string}\n"
        }

    def summary_text(self, origin_summary: str, new_line: str) -> str:
        """用于将旧摘要和传入的新对话生成一个新摘要"""
        prompt = f"""你是一个强大的聊天机器人，请根据用户提供的谈话内容，总结摘要，并将其添加到先前提供的摘要中，返回一个新的摘要，除了新摘要其他任何数据都不要生成，如果用户的对话信息里有一些关键的信息，比方说姓名、爱好、性别、重要事件等等，这些全部都要包括在生成的摘要中，摘要尽可能要还原用户的对话记录。

请不要将<example>标签里的数据当成实际的数据，这里的数据只是一个示例数据，告诉你该如何生成新摘要。

<example>
当前摘要：人类会问人工智能对人工智能的看法，人工智能认为人工智能是一股向善的力量。

新的对话：
Human：为什么你认为人工智能是一股向善的力量？
AI：因为人工智能会帮助人类充分发挥潜力。

新摘要：人类会问人工智能对人工智能的看法，人工智能认为人工智能是一股向善的力量，因为它将帮助人类充分发挥潜力。
</example>

=====================以下的数据是实际需要处理的数据=====================

当前摘要：{origin_summary}

新的对话：
{new_line}

请帮用户将上面的信息生成新摘要。"""
        completion = self._client.chat.completions.create(
            model="gpt-4-turbo",
            messages=[{"role": "user", "content": prompt}]
        )
        return completion.choices[0].message.content


# 1.创建openai客户端
client = OpenAI(base_url='https://api.xty.app/v1')
memory = ConversationSummaryBufferMemory("", [], 300)

# 2.创建一个死循环用于人机对话
while True:
    # 3.获取人类的输入
    query = input('Human: ')

    # 4.判断下输入是否为q，如果是则退出
    if query == 'q':
        break

    # 5.向openai的接口发起请求获取ai生成的内容
    memory_variables = memory.load_memory_variables()
    answer_prompt = (
        "你是一个强大的聊天机器人，请根据对应的上下文和用户提问解决问题。\n\n"
        f"{memory_variables.get('chat_history')}\n\n"
        f"用户的提问是: {query}"
    )
    response = client.chat.completions.create(
        model='gpt-4-turbo',
        messages=[
            {"role": "user", "content": answer_prompt},
        ],
        stream=True,
    )

    # 6.循环读取流式响应的内容
    print("AI: ", flush=True, end="")
    ai_content = ""
    for chunk in response:
        content = chunk.choices[0].delta.content
        if content is None:
            break
        ai_content += content
        print(content, flush=True, end="")
    print("")
    memory.save_context(query, ai_content)
```

## 面试可能被问到的问题

**原生 SDK 搭建流式单轮对话的关键步骤是什么？**

先创建 `OpenAI` 客户端并配置凭证与可选的 `base_url`，再用 `chat.completions.create` 发起带 `stream=True` 的请求，遍历响应从 `chunk.choices[0].delta.content` 取出增量文本，遇到 `None` 时结束。

**为什么使用中转服务时要显式传 `base_url`？**

原生 SDK 通过 `OPENAI_BASE_URL` 读取地址，而 LangChain 读取的是 `OPENAI_API_BASE`，两者不一致。使用中转或兼容接口时如果不显式传入，客户端会指向默认地址导致请求失败。

**手写记忆类为什么需要 `get_num_tokens`？**

因为模型按 token 计量长度，判断是否压缩摘要需要 token 数。本版用字符长度近似，生产实现应改用模型自带的计数方法，以贴近真实分词规则。

**`save_context` 的完整流程是什么？**

先把本轮问答追加进消息列表，再把历史转成字符串并计算长度；若超过 `max_tokens`，取最旧一组消息生成新摘要，删除该消息并更新摘要，否则保留历史不变。

**为什么只剔除一组消息是简化处理？**

严格实现应在剔除后用循环反复检查剩余历史是否仍超限，直到低于阈值。本版为减少 token 消耗只剔除一次，因此消息列表可能仍略超阈值，这是已知简化点。

**`get_buffer_string` 为什么要把列表转成字符串？**

因为 prompt 需要文本形式的记忆内容。该函数按 `Human:` 与 `AI:` 两行拼接每条对话，返回去除首尾空白的字符串，便于填入提示模板。

**`load_memory_variables` 的作用是什么？**

它把摘要与历史文本拼成一个字典返回，供提示模板按 `chat_history` 键取出并格式化进实际 prompt，是记忆与提示之间的接口。

**账本中 `chat_history` 与 `memory_variables` 命名不一致会有什么问题？**

若类写入 `chat_history` 而主循环读取 `memory_variables`，取值会是空，记忆无法进入 prompt。完整实现已统一为 `chat_history`，实际应确保写入与读取键名一致。

**`summary_text` 的 prompt 为什么要包含 example？**

示例展示期望的输入输出格式，并配合规则强调保留姓名等关键信息、只返回摘要，使模型稳定地把旧摘要与新对话合并成新摘要。

**为什么把客户端作为类的内部属性？**

让记忆类生成摘要时能独立调用模型，不依赖外部客户端变量，封装更完整，便于在不同上下文中复用。

**流式响应为什么用 `ai_content` 累加？**

因为内容分块返回，需要在循环中逐块拼接成完整回复，循环结束后才能把整段 AI 内容写回记忆，保证记忆保存的是完整答案。

**这个命令行机器人具备真正的上下文记忆吗？**

具备基于摘要与消息列表的上下文记忆。prompt 中注入了历史与摘要，模型能据此回答姓名等问题，但它停留在单会话内存层面，尚未持久化到数据库。

**本版实现有哪些工程化缺口？**

计数用字符长度近似、超限只剔除一次、prompt 硬编码在代码里、记忆不持久化。后续可改用模型计数、循环剔除、外部传入模板、写入数据库等方式完善。

**为什么说手写这个记忆类有助于学习框架？**

它把记忆模块拆成存取、计数、转字符串、生成摘要等基本动作。框架内置记忆模块都是在这套骨架上扩展，理解了手写实现再学框架会更轻松。

**`print(content, flush=True, end="")` 起了什么作用？**

它让每个流式块立即输出且不换行，形成逐字显示的效果。`flush=True` 强制刷新缓冲区，`end=""` 避免每块之间插入换行。

## 参考文档

- [OpenAI API 参考：创建 chat completion](https://platform.openai.com/docs/api-reference/chat/create)：对应 `chat.completions.create` 与流式参数
- [OpenAI Python SDK](https://github.com/openai/openai-python)：对应客户端创建与响应对象结构
- [LangChain ConversationSummaryBufferMemory](https://api.python.langchain.com/en/latest/memory/langchain.memory.summary_buffer.ConversationSummaryBufferMemory.html)：对照手写类的功能定位

## 总结

本篇用原生 SDK 从零实现了带摘要缓冲混合记忆的命令行机器人，要点如下。

- **连通性**：用 `OpenAI` 客户端与 `stream=True` 搭出流式单轮对话，中转服务需显式传 `base_url`。
- **类设计**：记忆类由令牌上限、摘要、消息列表、计数、存上下文、转字符串、加载变量、生成摘要八部分组成。
- **压缩逻辑**：消息长度超限时剔除最老一组，用摘要模型合并旧摘要与对话，更新摘要。
- **记忆注入**：提示模板把预设说明、记忆变量与用户提问拼成实际 prompt，回复结束后写回记忆。
- **已知简化**：字符长度近似 token、只剔除一次、prompt 硬编码、记忆未持久化。
- **学习价值**：手写实现揭示了记忆模块的通用骨架，为学习框架内置记忆组件打下基础。

相关度：100%。是否需要继续：否。代码是否可运行：是。
