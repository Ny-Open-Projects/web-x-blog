---
title: "AI Agent全面进阶: Playground快速调试Prompt与接口参数"
date: 2026-11-15 11:00:00
categories: [AI Agent全栈开发, API与密钥]
tags: [Playground, Prompt调试, 语义路由, Embeddings, 工具调用]
---

# AI Agent全面进阶: Playground快速调试Prompt与接口参数

密钥和参数都准备好之后，直接写代码验证往往代价很高。本篇说明为什么要在开发前用 Playground 跑通最小流程，介绍开放平台的项目级密钥管理、三种调试模式与助手工具调用的完整链路，并把账本中的语义路由脚本逐字列出，展示如何按问题语义选择不同的提示词模板。

## 纲要

- 项目级密钥：比账号密钥更容易做权限隔离与消费追踪
- 开放平台三块：API 引用、文档、看板，各自承担不同信息职责
- Playground 三种模式：Chat、AI 助手、文本补全
- 调试手段：编辑任意角色消息、调参、多模型对比、一键导出代码
- 助手工具调用：函数描述、模拟返回、消息拼接、多轮直到得出答案
- 文本补全已边缘化：只传 prompt，没有函数回调，模型不再更新
- 语义路由：把提示词模板嵌入成向量，按余弦相似度挑模板

## 为什么先调试再写代码

课程约定：每实现一个小功能，先用 Playground 校验提示词和流程的最小版本跑得通，再开始写代码。这样可以少写无用代码，也能提前发现模型能力或工具描述的问题。演示里的典型例子是一个能根据 IP 获取地区、查询天气、计算数学表达式的助手，先用界面模拟整条链路，确认意图识别与函数回调都正常，再进入工程实现。

## 项目级密钥与开放平台界面

上一种在账户设置里创建的密钥属于账号密钥，创建简单，但缺点是同一个账号下多个密钥没法分别看出使用情况和消费，只能看到总量。新版开放平台以项目为单位管理：创建自己的项目，在项目下创建密钥，并为密钥设置权限，例如只允许操作聊天模型、只读某些资源，其余设为 none。这样安全性更高，也便于按项目查看消费。

```mermaid
flowchart TD
    P[开放平台] --> A[API 引用: 接口请求与响应结构]
    P --> D[文档: 模型说明与实践指南]
    P --> B[看板: Playground / 助手 / 微调 / 批处理 / 存储 / 用量]
    B --> K[项目下密钥: 权限可控]
    K --> U[按项目追踪消费]
```

界面顶部是文档和 API 引用，左侧是看板功能。API 引用按服务列出音频、聊天、文本嵌入、微调、批处理、文件、图片、助手等接口，每项都有请求与响应结构解析和示例代码。文档部分介绍平台开放了哪些模型、上下文窗口、训练数据截止时间，以及哪些模型带有遗产标签。带遗产标签的模型意味着即将停用，课程建议尽量不用，避免项目某天无法运行。文档底部的提示词工程指南是官方最佳实践，写提示词时应回来看。

看板里的默认项目一般不直接使用，建议创建自己的项目，再在其下创建密钥、使用 Playground、助手、微调、批处理和存储。开发阶段可用较宽权限，生产环境应按接口逐项配置。密钥创建后同样只能看到一次，必须立即复制。

## Playground 的三种模式

| 模式 | 输入形态 | 适用场景 | 演示中的注意点 |
|---|---|---|---|
| Chat | 消息列表 | 基础对话与提示词调试 | 可编辑系统、用户、助手任意消息 |
| AI 助手 | 消息列表加函数描述 | 模拟 Agent 与工具调用 | 可挂文件搜索与代码解释器 |
| 文本补全 | 单段 prompt | 早期续写场景 | 只能追加补全，无函数回调，已带遗产标签 |

Chat 模式下，系统预设与用户输入都可以直接编辑，助手回复也能改，这正是调试平台的价值。右侧配置温度、最大输出 token、停止词、top_p、频率惩罚与存在惩罚。演示中最大 token 默认是 256。用 compare 可以选择多个模型，对同一问题比较输出差异，帮助确定实际开发用哪个模型。调好之后点 View Code，界面上的全部参数会被转换成 Python、Node.js、JSON 或 curl 形式，直接复制进工程。保存预设后，后续每次调试都可以复用，课程最后会统一整理这些预设。

AI 助手模式本质是简化的 Agent 调试台。演示里先写系统指令，再选模型，然后添加三个函数描述：根据 IP 获取地区、查询天气、计算数学表达式。这里添加的是函数描述而不是可执行函数，工具调用结果需要人工输入来模拟。文件搜索功能换个说法就是知识库，可以上传文件或关联存储；代码解释器用得不多。

文本补全模式输入一段话，模型在这段话后面继续补全，不构造消息列表。它只更新到 GPT-3.5 一代，模型少，且没有函数回调，无法实现工具调用等复杂应用，API 引用里也被标为遗产。国内主流模型目前同样以消息列表对话为主，因此了解即可，不必深入。

## 助手工具调用的完整流程

演示中的问题是一次包含两个子任务的需求：先根据 IP 查城市，再查该城市天气。流程如下。

```mermaid
sequenceDiagram
    participant U as 用户
    participant P as Playground
    participant M as 模型
    participant T as 函数描述
    U->>P: IP 对应城市的天气怎么样
    P->>M: 用户消息加函数描述
    M->>P: 调用 get_ip_location(ip)
    P->>T: 人工模拟返回广东省广州市
    P->>M: 用户消息 + 模型输出 + 工具输出
    M->>P: 调用 get_current_weather(location)
    P->>T: 人工模拟返回天气文本
    P->>M: 五条消息重新拼接
    M->>P: 汇总天气与防暑建议
```

关键在第三步与第五步：每次拿到工具输出后，Playground 把用户原话、模型此前的调用意图、工具返回结果重新拼成新的消息列表再送给模型。模型发现还缺天气信息，就继续调用第二个函数；拿到天气后，才生成最终回答。右侧日志能看到添加了哪些消息、调用了哪些函数以及消耗了多少 token，这正是校验流程是否跑通的依据。如果没有传函数描述，同一问题可能得到无法联网的说明或胡乱回答。

平台里还有一些辅助功能：助手列表可编辑或删除；微调需要上传 JSONL 数据并选择基础模型，课程末尾会展开；批处理用 JSONL 描述批量请求；存储可上传文件并建立索引，再关联到助手开启文件搜索。演示中提醒，官方存储的检索效果与可观测性一般，切片方式和编码都是黑箱，实际项目通常会自建知识库。

## 语义路由：按问题挑提示词模板

账本里的 Python 脚本演示了另一个思路：准备物理与数学两份提示词模板，用嵌入模型把模板与用户问题映射到同一向量空间，选出最相似的模板再交给聊天模型。它把提示词选择从硬编码条件判断变成语义匹配。

$$
\cos(\theta) = \frac{A \cdot B}{\|A\| \|B\|}
$$

**符号基础**：`A` 是用户问题的嵌入向量，`B` 是某份提示词模板的嵌入向量；`A · B` 表示两个向量对应分量相乘后求和；`\|A\|` 与 `\|B\|` 是各自向量的长度；`θ` 是两向量夹角。

**为什么这样算**：夹角越小，两个向量方向越接近，余弦值越接近 1，说明问题与模板语义越相似；方向垂直时值为 0，方向相反时接近 -1。直接用点积会受到向量长度影响，除以两个长度后只保留方向信息，因此适合比较语义相似度。脚本里的 `cosine_similarity` 对多组向量求相似度后，用 `argmax()` 取最大值对应的模板。

## 代码

以下三段代码逐字取自账本，含注释与空行，未做任何改写。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
import dotenv
from langchain.utils.math import cosine_similarity
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.runnables import RunnablePassthrough, RunnableLambda
from langchain_openai import OpenAIEmbeddings, ChatOpenAI

dotenv.load_dotenv()

# 1.定义两份不同的prompt模板(物理模板、数学模板)
physics_template = """你是一位非常聪明的物理教程。
你擅长以简洁易懂的方式回答物理问题。
当你不知道问题的答案时，你会坦率承认自己不知道。

这是一个问题：
{query}"""
math_template = """你是一位非常优秀的数学家。你擅长回答数学问题。
你之所以如此优秀，是因为你能将复杂的问题分解成多个小步骤。
并且回答这些小步骤，然后将它们整合在一起回来更广泛的问题。

这是一个问题：
{query}"""

# 2.创建文本嵌入模型，并执行嵌入
embeddings = OpenAIEmbeddings(model="text-embedding-3-small")
prompt_templates = [physics_template, math_template]
prompt_embeddings = embeddings.embed_documents(prompt_templates)


def prompt_router(input) -> ChatPromptTemplate:
    """根据传递的query计算返回不同的提示模板"""
    # 1.计算传入query的嵌入向量
    query_embedding = embeddings.embed_query(input["query"])

    # 2.计算相似性
    similarity = cosine_similarity([query_embedding], prompt_embeddings)[0]
    most_similar = prompt_templates[similarity.argmax()]
    print("使用数学模板" if most_similar == math_template else "使用物理模板")

    # 3.构建提示模板
    return ChatPromptTemplate.from_template(most_similar)


chain = (
        {"query": RunnablePassthrough()}
        | RunnableLambda(prompt_router)
        | ChatOpenAI(model="gpt-3.5-turbo-16k")
        | StrOutputParser()
)

print(chain.invoke("黑洞是什么?"))
print("======================")
print(chain.invoke("能介绍下余弦计算公式么？"))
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
python "study/47-使用语义路由选择不同的 Prompt 模板/1.语义路由选择不同的Prompt模板.py"
```

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| dotenv | `load_dotenv` | 无参调用，加载环境配置 | 脚本用它读取密钥等配置 |
| langchain_openai | `OpenAIEmbeddings` | 传入 `model="text-embedding-3-small"` | 赋给 `embeddings` 的嵌入模型实例 |
| OpenAIEmbeddings | `embed_documents` | 接收模板文本列表 | 赋给 `prompt_embeddings` 的向量列表 |
| OpenAIEmbeddings | `embed_query` | 接收单条查询文本 | 赋给 `query_embedding` 的向量 |
| langchain.utils.math | `cosine_similarity` | 接收两组向量 | 相似度数组，取 `[0]` 后求 `argmax()` |
| langchain_core.prompts | `ChatPromptTemplate.from_template` | 接收选中的模板字符串 | 聊天提示模板对象 |
| langchain_core.runnables | `RunnablePassthrough`、`RunnableLambda` | 前者透传输入，后者包装 `prompt_router` | 可组合的 Runnable |
| langchain_openai | `ChatOpenAI` | 传入 `model="gpt-3.5-turbo-16k"` | 聊天模型 Runnable |
| langchain_core.output_parsers | `StrOutputParser` | 置于链尾 | 把模型输出解析为字符串 |
| 组合链 | `chain.invoke` | 接收问题字符串 | 打印选中模板对应的回答 |

表中要点均来自账本代码，没有补充未出现的参数。

## Demo 示例

账本中的语义路由脚本是可直接运行的完整示例，这里重复列出以便对照阅读。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
import dotenv
from langchain.utils.math import cosine_similarity
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.runnables import RunnablePassthrough, RunnableLambda
from langchain_openai import OpenAIEmbeddings, ChatOpenAI

dotenv.load_dotenv()

# 1.定义两份不同的prompt模板(物理模板、数学模板)
physics_template = """你是一位非常聪明的物理教程。
你擅长以简洁易懂的方式回答物理问题。
当你不知道问题的答案时，你会坦率承认自己不知道。

这是一个问题：
{query}"""
math_template = """你是一位非常优秀的数学家。你擅长回答数学问题。
你之所以如此优秀，是因为你能将复杂的问题分解成多个小步骤。
并且回答这些小步骤，然后将它们整合在一起回来更广泛的问题。

这是一个问题：
{query}"""

# 2.创建文本嵌入模型，并执行嵌入
embeddings = OpenAIEmbeddings(model="text-embedding-3-small")
prompt_templates = [physics_template, math_template]
prompt_embeddings = embeddings.embed_documents(prompt_templates)


def prompt_router(input) -> ChatPromptTemplate:
    """根据传递的query计算返回不同的提示模板"""
    # 1.计算传入query的嵌入向量
    query_embedding = embeddings.embed_query(input["query"])

    # 2.计算相似性
    similarity = cosine_similarity([query_embedding], prompt_embeddings)[0]
    most_similar = prompt_templates[similarity.argmax()]
    print("使用数学模板" if most_similar == math_template else "使用物理模板")

    # 3.构建提示模板
    return ChatPromptTemplate.from_template(most_similar)


chain = (
        {"query": RunnablePassthrough()}
        | RunnableLambda(prompt_router)
        | ChatOpenAI(model="gpt-3.5-turbo-16k")
        | StrOutputParser()
)

print(chain.invoke("黑洞是什么?"))
print("======================")
print(chain.invoke("能介绍下余弦计算公式么？"))
```

```text
study/
└── 47-使用语义路由选择不同的 Prompt 模板/
    └── 1.语义路由选择不同的Prompt模板.py
```

运行说明：先按账本中的环境变量模板填好配置，安装依赖，再执行账本给出的启动命令。脚本会分别提问黑洞与余弦计算公式，控制台先打印选中了哪份模板，再打印模型回答。第二个 bash 块是环境模板，值需自行填写；第三个 bash 块给出依赖安装与脚本启动方式。

技术点总结：提示词模板先被嵌入成向量，查询再做同样的嵌入，两者用余弦相似度比较；选中的模板交给 `ChatPromptTemplate.from_template`，再接入聊天模型与字符串解析；整条链用管道符组合，`RunnablePassthrough` 保留输入，`RunnableLambda` 承载自定义路由逻辑。这正是把 Playground 里手动选择的提示词策略搬到代码中的方式。

## 面试可能被问到的问题

**为什么要先用 Playground 调试再写代码？**

因为可以在不写工程代码的情况下验证提示词、参数与工具调用流程的最小版本，跑通后再实现，减少无用代码。

**账号密钥相比项目级密钥有什么缺点？**

同一账号下多个密钥的使用情况与消费无法分别查看，只能看到总量；项目级密钥可以单独配置权限并按项目追踪消费。

**项目级密钥的权限可以怎样设置？**

可以只允许操作某个模型、只读某些资源、其余设为 none。开发中可用较宽权限，生产环境建议按接口逐项配置。

**开放平台的 API 引用、文档和看板分别看什么？**

API 引用看接口的请求与响应结构，文档看模型列表、上下文与最佳实践，看板用 Playground、助手、微调、批处理、存储和用量等功能。

**文档里的遗产标签是什么意思？**

表示相关模型即将被停用，应尽量避免在新项目中使用，以免将来接口不可用时影响项目。

**Chat 模式为什么适合调试提示词？**

系统、用户、助手三类消息都可以编辑，右侧可调温度、最大 token、停止词等参数，还能多模型对比并一键导出代码。

**View Code 有什么用？**

把界面上的完整参数转换成 Python、Node.js、JSON 或 curl 形式，直接复制进工程，避免手工转写参数时出错。

**三种 Playground 模式分别是什么？**

Chat 聊天机器人、AI 助手、Completion 文本补全。前两者基于消息列表，后者输入单段 prompt。

**AI 助手模式中的文件搜索到底是什么？**

它相当于知识库，可以上传文件或关联存储，让助手在回答时检索相关内容；代码解释器是另一类工具，演示中用得不多。

**演示中的三个函数描述为什么不能直接执行？**

因为它们只是添加到助手里的函数描述，告诉模型有哪些工具及参数要求；实际调用结果需要人工输入模拟，真实工程中由程序执行。

**助手调用工具的完整消息流程是什么？**

用户提问加函数描述送给模型，模型返回函数名与参数；工具结果被拼成新消息列表再送回模型；如此循环，直到信息足够生成最终回答。

**为什么文本补全模式接近淘汰？**

它只传单段 prompt 而不是消息列表，没有函数回调，模型只更新到 GPT-3.5 一代，API 里也被标为遗产，难以支撑复杂应用。

**语义路由解决了什么问题？**

它根据问题的语义自动选择最合适的提示词模板，避免用一堆条件判断写死路由规则。

**账本脚本如何让模型与模板进入同一比较空间？**

用 `OpenAIEmbeddings(model="text-embedding-3-small")` 对模板执行 `embed_documents`，对查询执行 `embed_query`，两者都得到向量后再计算余弦相似度。

**为什么用余弦相似度而不是直接比点积？**

点积会受向量长度影响，余弦相似度除以向量长度，只保留方向信息；方向越接近说明语义越相似。

**脚本中的链是怎么组合的？**

用管道符把 `RunnablePassthrough`、包装路由函数的 `RunnableLambda`、`ChatOpenAI` 和 `StrOutputParser` 串起来，调用 `invoke` 输入问题即可。

## 参考文档

- [OpenAI API 参考](https://platform.openai.com/docs/api-reference)：对应开放平台接口结构与 Playground 调试的参数来源。
- [LangChain RAG 教程](https://python.langchain.com/docs/tutorials/rag/)：对应助手文件搜索与语义路由中的嵌入检索背景。
- [LangChain Embeddings 概念](https://python.langchain.com/docs/concepts/embedding_models/)：对应账本脚本中模板与查询的嵌入步骤。

## 总结

本篇围绕 Playground 调试与语义路由，要点如下。

- **先验证再实现**：用 Playground 跑通最小流程，能显著减少返工。
- **项目级管理**：密钥按项目创建并配权限，消费与使用情况才能单独追踪。
- **三种模式**：Chat 调消息与参数，助手调工具流程，文本补全已边缘化。
- **一键导出**：View Code 把界面配置转成代码，预设可保存复用。
- **工具调用靠消息拼接**：每次工具输出都要并回消息列表，模型据此决定下一步。
- **遗产模型慎用**：带遗产标签的模型与文本补全接口不应进入新项目。
- **语义路由落地**：模板与查询做嵌入后比余弦相似度，按结果选模板再交给模型。

相关度：100%。是否需要继续：否。代码是否可运行：是。
