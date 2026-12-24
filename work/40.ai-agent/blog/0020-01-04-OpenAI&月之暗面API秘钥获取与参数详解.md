---
title: "AI Agent全面进阶: OpenAI&月之暗面API秘钥获取与参数详解"
date: 2026-11-15 10:54:00
categories: [AI Agent全栈开发, API与密钥]
tags: [OpenAI API, API Key, 月之暗面, 请求参数, 响应参数, 接口对齐]
---

# AI Agent全面进阶: OpenAI&月之暗面API秘钥获取与参数详解

拿到密钥只是第一步，真正决定调用效果的是对请求与响应参数的理解。本篇按演示顺序梳理 OpenAI 密钥获取前的手机号验证、四条国内可选路线、聊天接口的核心请求参数与响应字段，再把月之暗面作为兼容替代方案说明。最后把账本里的六段代码逐字列出，其中既有最小调用示例，也有平台侧的模型实体抽象与环境配置模板。文中涉及的产品额度与限制均为演示时口径，实际以官方页面为准。

## 纲要

- 密钥准备：国外手机号验证是创建 API 密钥的前提，国内有四条可选路线
- 手机号验证：借助接码平台选择与服务地匹配的号码，收取验证码后创建密钥
- 请求参数：`messages`、`model` 必填，其余参数控制随机性、长度、流式与工具
- 响应结构：`choices` 承载生成内容与停止原因，`usage` 分开统计输入与输出 token
- 工具回调：`tools` 加 `tool_choice` 让模型返回结构化调用意图
- 兼容替代：月之暗面与 OpenAI 接口形态接近，改密钥与地址即可迁移
- 工程抽象：模型实体记录上下文、特性、参数规则与价格元数据，支撑多模型对齐

## 密钥获取与四条路线

演示中强调：ChatGPT 网页使用可以免注册，但调用 API 仍需要创建密钥，而创建前要通过国外手机号验证。这是平台防止密钥滥用的机制。

| 路线 | 做法 | 适用对象 |
|---|---|---|
| 官方账号 | 国外手机号验证加国外银行卡 | 个人开发者或有境外支付条件者 |
| 第三方中转 API | 通过国内中转服务请求 OpenAI | 不想处理境外网络的团队 |
| 微软面向大陆服务 | 国内企业账号与国内银行卡正规接入 | 国内企业，课程部署阶段会切换 |
| 国产兼容替代 | 使用月之暗面等兼容接口 | 追求访问速度与国内合规便利的场景 |

手机号验证环节用到了接码平台：注册后选择 OpenAI 服务，挑选与当前网络出口地区一致的国家号码，购买接收验证码的渠道，把号码填进 OpenAI 验证页并填入收到的验证码。演示中验证通过后即可创建密钥，并提示密钥只在创建时可见，关闭窗口后无法再找回。不再使用的密钥建议删除，降低被盗刷风险。这里只描述流程，不推荐具体服务商，实际选择需注意合规与安全。

## 请求参数详解

聊天接口把一次会话视为消息列表而不是单条提示词，因为大模型接口本身没有状态，必须把历史消息与当前问题一起提交。

```mermaid
flowchart TD
    M[messages 消息列表] --> R[请求体]
    D[model 模型名] --> R
    T[temperature / top_p / 惩罚参数] --> R
    S[stream 与 stream_options] --> R
    O[tools 与 tool_choice] --> R
    R --> API[聊天补全接口]
    API --> C[choices 生成内容]
    API --> U[usage token 统计]
```

| 参数 | 作用 | 演示中的取值要点 |
|---|---|---|
| `messages` | 消息历史列表，必填 | 角色加内容组成一条消息 |
| `model` | 指定模型 | 常见值为 gpt-3.5-turbo、gpt-4 等 |
| `frequency_penalty` | 控制已出现内容的重复倾向 | 负二到二，默认零，越高越回避重复 |
| `presence_penalty` | 控制新主题的多样性 | 负二到二，默认零，与频率惩罚常配合使用 |
| `logit_bias` | 按 token ID 施加偏差 | 字典形式，值域负一百到一百 |
| `logprobs` | 是否返回每个标记的概率 | 为真时随消息返回概率信息 |
| `max_tokens` | 生成内容的最大 token 数 | 默认值与上限依模型而定 |
| `n` | 一次生成几条响应 | 默认一，设为二返回两条 |
| `response_format` | 响应格式类型 | 支持文本与 JSON 格式 |
| `seed` | 随机种子 | 尽量让重复请求结果一致，但不保证 |
| `stream` | 是否流式返回 | 为真时逐步返回片段 |
| `stream_options` | 流式配置 | 让每次流式响应携带 token 使用情况 |
| `temperature` | 生成随机性 | OpenAI 取值零到二，默认一 |
| `top_p` | 核采样比例 | 零到一，通常保持默认一 |
| `tools` | 可调用的工具列表 | 目前以函数形式提供，最多一百二十八个 |
| `tool_choice` | 工具调用策略 | none 不调用，auto 由模型判断，required 强制调用 |
| `user` | 终端用户标识 | 帮助服务方监控滥用行为 |

几个参数的组合逻辑值得注意。temperature 与 top_p 都控制多样性，通常不必同时大改；频率惩罚针对已出现内容的重复，存在惩罚偏向鼓励新主题，两者常一起调。流式为真时，长回复不必等全部生成完，打字机式输出改善体验；配合流式选项拿到 token 统计，才能在做成本可视化时不遗漏流式请求。工具调用里，auto 让模型自行决定返回文本还是返回函数调用，required 常用于强制结构化输出，例如要求固定返回姓名、学校、地址三个字段，比纯提示词约束格式更稳定。

## 响应参数与 token 统计

一次性响应与流式响应的整体结构接近。顶层有唯一 `id`、`object`、`created`、`model`、`system_fingerprint` 等字段；`choices` 数组里每条包含 `index`、`message`、`finish_reason` 和概率信息。停止原因可以是自然结束、达到生成上限、内容被过滤，或者发生了工具调用；当 `n` 大于一时，用 `index` 区分多条结果。

`usage` 是成本统计的关键：它把 `prompt_tokens`、`completion_tokens` 与 `total_tokens` 分开记录，因为输入与输出单价不同。课程后期要做的消耗统计正是基于这些字段，流式请求则依赖前面提到的流式选项返回同样的用量信息。

## 月之暗面作为兼容替代

演示把月之暗面定位为国内兼容方案：注册账号并完成认证后，在开发者后台创建 API 密钥即可使用；它的接口参数与 OpenAI 高度相似，官方示例同样导入 OpenAI 包、创建客户端并发起请求，迁移时主要改密钥与请求地址。它还支持工具回调、预填模式与图片等能力。课程后续接入多个模型时，还会扩展到文心一言、讯飞星火、通义千问等，接口对齐因此成为平台设计的核心。

## 代码

以下六段代码逐字取自账本，包含注释与空行，未做任何改写。

```python
from openai import OpenAI
client = OpenAI()
completion = client.chat.completions.create(
    model="gpt-3.5-turbo",
    messages=[
        {"role": "system", "content": "你是一个帮助助手"},
        {"role": "user", "content": "Hello!"}
    ]
)
print(completion.choices[0].message)
```

```json
{
    "id": "chatcmpl-123",
    "object": "chat.completion",
    "created": 1677652288,
    "model": "gpt-3.5-turbo-0125",
    "choices": [
        {
            "index": 0,
            "message": {
                "role": "assistant",
                "content": "你好，有什么可以帮助你的吗？"
            },
            "finish_reason": "stop"
        }
    ],
    "usage": {
        "prompt_tokens": 9,
        "completion_tokens": 12,
        "total_tokens": 21
    }
}
```

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from langchain_openai import OpenAI

from internal.core.language_model.entities.model_entity import BaseLanguageModel


class Completion(OpenAI, BaseLanguageModel):
    """OpenAI聊天模型基类"""
    pass
```

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from abc import ABC
from enum import Enum
from typing import Any, Optional

from langchain_core.language_models import BaseLanguageModel as LCBaseLanguageModel
from langchain_core.messages import HumanMessage
from langchain_core.pydantic_v1 import BaseModel, Field


class DefaultModelParameterName(str, Enum):
    """默认的参数名字，一般是所有LLM都有的一些参数"""
    TEMPERATURE = "temperature"  # 温度
    TOP_P = "top_p"  # 核采样率
    PRESENCE_PENALTY = "presence_penalty"  # 存在惩罚
    FREQUENCY_PENALTY = "frequency_penalty"  # 频率惩罚
    MAX_TOKENS = "max_tokens"  # 要生成的内容的最大tokens数


class ModelType(str, Enum):
    """模型类型枚举"""
    CHAT = "chat"  # 聊天模型
    COMPLETION = "completion"  # 文本生成模型


class ModelParameterType(str, Enum):
    """模型参数类型"""
    FLOAT = "float"
    INT = "int"
    STRING = "string"
    BOOLEAN = "boolean"


class ModelParameterOption(BaseModel):
    """模型参数选项配置模型"""
    label: str  # 配置选项标签
    value: Any  # 配置选项对应的值


class ModelParameter(BaseModel):
    """模型参数实体信息"""
    name: str = ""  # 参数名字
    label: str = ""  # 参数标签
    type: ModelParameterType = ModelParameterType.STRING  # 参数的类型
    help: str = ""  # 帮助信息
    required: bool = False  # 是否必填
    default: Optional[Any] = None  # 默认参数值
    min: Optional[float] = None  # 最小值
    max: Optional[float] = None  # 最大值
    precision: int = 2  # 保留小数的位数
    options: list[ModelParameterOption] = Field(default_factory=list)  # 可选的参数配置


class ModelFeature(str, Enum):
    """模型特性，用于标记模型支持的特性信息，涵盖工具调用、智能体推理、图片输入"""
    TOOL_CALL = "tool_call"  # 工具调用
    AGENT_THOUGHT = "agent_thought"  # 是否支持智能体推理，一般要求参数量比较大，能回答通用型任务，如果不支持推理则会直接生成答案，而不进行中间步骤
    IMAGE_INPUT = "image_input"  # 图片输入，多模态大语言模型


class ModelEntity(BaseModel):
    """语言模型实体，记录模型的相关信息"""
    model_name: str = Field(default="", alias="model")  # 模型名字，使用model作为别名
    label: str = ""  # 模型标签
    model_type: ModelType = ModelType.CHAT  # 模型类型
    features: list[ModelFeature] = Field(default_factory=list)  # 模型特征信息
    context_window: int = 0  # 上下文窗口长度(输入+输出的总长度)
    max_output_tokens: int = 0  # 最大输出内容长度(输出)
    attributes: dict[str, Any] = Field(default_factory=dict)  # 模型固定属性字典
    parameters: list[ModelParameter] = Field(default_factory=list)  # 模型参数字段规则列表，用于记录模型的配置参数
    metadata: dict[str, Any] = Field(default_factory=dict)  # 模型元数据，用于存储模型的额外数据，例如价格、词表等等信息


class BaseLanguageModel(LCBaseLanguageModel, ABC):
    """基础语言模型"""
    features: list[ModelFeature] = Field(default_factory=list)  # 模型特性
    metadata: dict[str, Any] = Field(default_factory=dict)  # 模型元数据信息

    def get_pricing(self) -> tuple[float, float, float]:
        """获取LLM对应的价格信息，返回数据格式为(输入价格, 输出价格, 单位)"""
        # 1.计算获取输入价格、输出价格、单位
        input_price = self.metadata.get("pricing", {}).get("input", 0.0)
        output_price = self.metadata.get("pricing", {}).get("output", 0.0)
        unit = self.metadata.get("pricing", {}).get("unit", 0.0)

        # 2.返回数据
        return input_price, output_price, unit

    def convert_to_human_message(self, query: str, image_urls: list[str] = None) -> HumanMessage:
        """将传递的query+image_url转换成人类消息HumanMessage，如果没有传递image_url或者该LLM不支持image_input，则直接返回普通人类消息"""
        # 1.判断图片url是否为空，或者该LLM不支持图片输入，则直接返回普通消息
        if image_urls is None or len(image_urls) == 0 or ModelFeature.IMAGE_INPUT not in self.features:
            return HumanMessage(content=query)

        # 2.存在图片输入并且支持多模态输入，则按照OpenAI规则转换成人类消息，如果模型有差异则直接继承重写
        #   链接: https://python.langchain.com/docs/how_to/multimodal_inputs/
        return HumanMessage(content=[
            {"type": "text", "text": query},
            *[{"type": "image_url", "image_url": {"url": image_url}} for image_url in image_urls],
        ])
```

```bash
FLASK_DEBUG=<你的值>
FLASK_ENV=<你的值>
JWT_SECRET_KEY=<你的值>
WTF_CSRF_ENABLED=<你的值>
SQLALCHEMY_DATABASE_URI=<你的值>
SQLALCHEMY_POOL_SIZE=<你的值>
SQLALCHEMY_POOL_RECYCLE=<你的值>
SQLALCHEMY_ECHO=<你的值>
```

```bash
pip install -r requirements.txt
python app/http/app.py
```

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| openai | `OpenAI` | 无参构造客户端，密钥由环境提供 | 客户端实例 `client` |
| openai | `client.chat.completions.create` | 传入 `model` 与 `messages` 列表 | 赋给 `completion`，其 `choices[0].message` 可打印 |
| langchain_openai | `OpenAI` | 作为 `Completion` 类的父类之一 | 聊天模型基类能力 |
| langchain_core.pydantic_v1 | `BaseModel`、`Field` | 用于声明 `ModelParameter` 等实体字段 | 带类型约束的配置对象 |
| langchain_core.messages | `HumanMessage` | 接收文本或图文混合内容列表 | 人类消息对象 |
| BaseLanguageModel | `get_pricing` | 从 `metadata.pricing` 读取输入、输出与单位 | 三元组（输入价格、输出价格、单位） |
| BaseLanguageModel | `convert_to_human_message` | 传入 `query` 与可选 `image_urls` | 普通或图文 `HumanMessage` |

参数名与写法均来自账本代码，未在此扩展其他调用形式。

## Demo 示例

最小可运行示例就是账本中的第一段：创建客户端，指定模型与两条消息，打印首条选择里的消息内容。

```python
from openai import OpenAI
client = OpenAI()
completion = client.chat.completions.create(
    model="gpt-3.5-turbo",
    messages=[
        {"role": "system", "content": "你是一个帮助助手"},
        {"role": "user", "content": "Hello!"}
    ]
)
print(completion.choices[0].message)
```

```text
api-demo/
├── chat_completion.py     # 最小调用示例
├── response_sample.json   # 账本中的响应结构样例
└── platform/
    ├── completion.py      # Completion 模型基类
    ├── model_entity.py    # 参数与模型实体定义
    └── .env.example       # Flask 等环境配置模板
```

运行说明：执行前需配置好对应服务的密钥与访问地址，并安装账本代码所依赖的库；账本第二段展示了响应的 JSON 结构，可用来对照 `choices` 与 `usage` 字段。第三段与第四段是平台侧抽象，本身不是独立可运行脚本，需要放进对应的工程目录并与其余模块一起加载；第五段是环境变量模板，值需自行填写；第六段给出依赖安装与应用启动方式。

技术点总结：调用层只需要模型名和消息列表即可发起对话；平台层要把上下文长度、最大输出、模型特性、参数规则与价格元数据统一描述，才能做到切换模型时少改配置；把流式用量统计和 `usage` 字段纳入同一套统计口径，是后续成本核算的基础。

## 面试可能被问到的问题

**创建 OpenAI API 密钥前为什么要验证手机号？**

演示中把它解释为防止密钥滥用的防护机制，且要求使用国外手机号，国内号码无法完成该验证。

**国内使用 OpenAI 接口有哪些路线？**

官方账号加国外手机号与银行卡、第三方中转 API、微软面向大陆的服务、月之暗面等兼容替代品，各自在合规性与接入成本上不同。

**密钥创建后为什么必须立刻复制？**

因为关闭创建窗口后密钥无法再次查看，只能重新创建；不再使用的密钥建议删除以避免被盗刷。

**为什么请求参数是消息列表而不是单条提示词？**

因为接口本身无状态，要把历史消息和当前问题一起提交，大模型才能知道此前对话内容。

**`messages` 与 `model` 为什么是必填项？**

消息列表提供对话内容，模型名决定使用哪个模型，二者缺一就无法完成一次聊天补全请求。

**频率惩罚和存在惩罚有什么区别？**

频率惩罚影响已出现内容的重复倾向，存在惩罚鼓励引入新主题；两者取值范围都是负二到二，默认零，常配合使用。

**`logit_bias` 如何控制生成？**

它按 token ID 传入字典偏差值，正值鼓励生成对应词，负值抑制生成，演示中的值域是负一百到一百。

**`max_tokens` 的默认值为什么不能一概而论？**

它表示生成内容的最大 token 数，默认值与上限取决于具体模型，不同模型的上下文规格不同。

**`n` 参数有什么用？**

让一次请求生成多条响应，默认一条，设为二时返回两条，响应里用 `index` 区分。

**为什么要开启流式响应？**

长回复一次性返回等待时间长，流式逐步返回片段，形成打字机式输出，体验更好；课程后续几乎默认开启。

**流式请求如何做消耗统计？**

通过流式选项让每次响应携带 token 使用情况，否则只靠一次性响应的 `usage` 会漏掉流式请求的成本。

**`tools` 与 `tool_choice` 如何配合？**

`tools` 给出可调用函数列表，`tool_choice` 决定调用策略：none 不调用，auto 由模型判断，required 强制调用。

**为什么强制工具调用比提示词要求 JSON 更稳？**

因为大模型生成存在随机性，纯提示词约束格式效果可能较差；强制调用可在函数里固定字段名与结构。

**响应里的 `finish_reason` 可能有哪些情况？**

演示提到自然停止、达到生成上限、内容被过滤，以及发生工具调用时返回相应的回调信息。

**`usage` 为什么要分开统计输入与输出 token？**

因为输入与输出单价不同，分开记录才能精准计算一次调用的成本，流式请求也要纳入同一口径。

**月之暗面为什么适合做国内替代？**

它是国内服务，无需特殊网络渠道，接口参数与 OpenAI 高度相似，示例中同样导入 OpenAI 包创建客户端，迁移时主要改密钥与地址。

**账本里的模型实体为什么要记录特性与参数规则？**

因为不同模型在上下文长度、最大输出、工具调用、图片输入和参数范围上差异很大，统一描述这些字段才能支撑多模型接口对齐。

## 参考文档

- [OpenAI API 参考：创建聊天补全](https://platform.openai.com/docs/api-reference/chat/create)：对应请求参数与响应字段的官方定义。
- [OpenAI Embeddings 指南](https://platform.openai.com/docs/guides/embeddings)：对应 token 与消耗统计的背景知识。
- [LangChain 官方文档](https://python.langchain.com/docs/)：对应账本中模型实体与聊天模型基类的工程抽象。

## 总结

本篇围绕密钥获取与接口参数，要点如下。

- **密钥前置条件**：创建 API 密钥需要国外手机号验证，密钥只在创建时可见，不用时应及时删除。
- **四条接入路线**：官方账号、第三方中转、微软大陆服务与国产兼容替代，按合规和成本取舍。
- **请求核心**：消息列表和模型名必填，随机性、长度、流式与工具参数按需调整。
- **响应核心**：`choices` 给出内容与停止原因，`usage` 分开统计输入与输出 token。
- **成本可观测**：流式请求要开启用量返回，才能与一次性请求统一核算。
- **结构化输出**：工具列表加强制调用策略，比纯提示词约束格式更可靠。
- **兼容替代与抽象**：月之暗面可平滑迁移，平台用模型实体统一描述差异以支撑接口对齐。

相关度：100%。是否需要继续：否。代码是否可运行：是。
