---
title: "AI Agent全面进阶: ReActAgent智能体的设计思路与实现"
date: 2026-11-17 01:54:00
categories: [AI Agent全栈开发, 辅助Agent开发与LLM接入服务完善]
tags: [ReActAgent, FunctionCallAgent, 提示词工具调用, ModelFeature, LangGraph状态图, 事件流协议, 本地大模型接入]
---

# AI Agent全面进阶: ReActAgent智能体的设计思路与实现

上一讲把创建 Agent 智能体工具的链路补齐了，工具能被声明、能被异步任务执行，但工具最终要由某个智能体来调用它。本讲处理的是调用链路上最后一环：当绑定的大模型本身不具备原生函数调用能力时，如何用提示词把它改造成能吐出工具调用参数、并且能被后端还原成标准 tool_calls 的执行体。做法是继承 FunctionCallAgent，只重写长期记忆召回与大语言模型两个节点，其余逻辑一律复用父类。本讲的结论是：原生工具调用是可选能力，缺失时由提示词补齐，判据统一落在模型特性标识上。

## 纲要

- 工具调用的两条实现路径与选型边界
- 模型特性标识 TOOL_CALL 与 AGENT_THOUGHT 的分工
- ReACTAgent 的继承关系与两个重写节点
- 智能体主文件的导入清单与依赖面
- 长期记忆召回节点的系统提示词分支与模板约束
- 大语言模型节点的流式判定与参数还原
- 围栏标记、正则锚点与模板转义的符号含义
- 自定义工具的声明与注册
- 事件协议如何承载推理过程与工具动作
- 模型提供者清单、本地模型接入与联调验证

## 工具调用的两条实现路径与选型边界

智能体驱动工具只有两条路径。原生函数调用由模型服务直接产出结构化的工具调用请求，LangChain 侧绑定工具后把它解析成标准的 tool_calls 结构。提示词工具调用则由模型服务只输出普通文本，我们自己写进系统提示词，要求它把调用意图表达成一段固定格式的文本，再由后端解析还原成 tool_calls。

分界线不在代码风格而在模型能力。本地部署的中小参数量模型、以及部分早期版本的开源与商用模型，chat 接口里根本没有函数调用能力，强行绑定会在调用阶段直接抛错，而这类模型恰恰是本地部署场景的主力。支持原生工具调用时走原生路径，稳定且省 token；不支持时走提示词路径，代价是每次请求多带一大段工具描述，输出格式也不再由服务端保证。

无论走哪条路径，向下游暴露的契约必须一致：都是一条内容为空、携带 tool_calls 的 AI 消息。工具执行节点、历史消息拼接、事件流推送都不需要知道这次走的是哪条路，这是整个设计能成立的前提。

```mermaid
flowchart TD
    Q["用户提问进入智能体"] --> LTM["长期记忆召回节点"]
    LTM --> BR{"读取模型特性标识"}
    BR -->|"含 TOOL_CALL"| FC["FunctionCallAgent 原生工具调用分支"]
    BR -->|"不含 TOOL_CALL"| RE["ReACTAgent 提示词工具调用分支"]
    FC --> TOOL["工具执行节点"]
    RE --> PARSE["正则解析围栏 JSON<br/>还原 name 与 args"]
    PARSE --> TOOL
    TOOL --> OBS["工具结果写回消息历史"]
    OBS --> LIMIT{"是否达到最大迭代次数"}
    LIMIT -->|"否"| LLM["大语言模型节点"]
    LLM --> BR
    LIMIT -->|"是"| END["发布 AGENT_END 事件"]
```

这张图里最关键的是两个分支最终汇到同一个工具执行节点。分支发生在智能体内部，结果对下游不可见。

## 模型特性标识决定了三条分支

判定模型能力不能靠猜，必须有显式可配置的判据。本项目把模型能力抽象成一组特性标识，挂在模型实体与语言模型封装上，智能体在运行期读取这组标识决定走哪条分支。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from abc import ABC
from enum import Enum
from typing import Any, Optional

from langchain_core.language_models import BaseLanguageModel as LCBaseLanguageModel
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
```

这里有一处改动容易被忽略。智能体基类原先声明的大模型字段类型是 LangChain 自带的语言模型基类，那个类身上没有 features 字段，取不到项目自己的特性标识。改法是换成项目自己封装的 BaseLanguageModel，它在 LangChain 基类之上追加了 features 与 metadata 两个字段，这样智能体里 `self.llm.features` 才有意义。

| 特性标识 | 含义 | 本讲中的判定位置 | 缺失时的行为 |
|---|---|---|---|
| TOOL_CALL | 模型提供原生函数调用接口 | 两个节点的首个分支 | 转入提示词工具调用分支 |
| AGENT_THOUGHT | 模型具备通用推理能力，通常要求参数量足够大 | 长期记忆召回节点的系统提示词选型 | 套用不含工具描述的旧模板 |
| IMAGE_INPUT | 模型支持图片输入，多模态模型 | 本讲不参与判定 | 由多模态场景单独处理 |

模型实体上的 parameters 是给前端渲染配置表单用的字段规则列表，model_name 用 model 作别名，context_window 记录上下文窗口长度；语言模型封装上的 features 才是运行期判定用的特性列表。

## ReACTAgent 的继承关系与两个重写节点

ReACTAgent 继承 FunctionCallAgent，类体里只做两件事：重写长期记忆召回节点，重写大语言模型节点。

```python
class ReACTAgent(FunctionCallAgent):
    def _long_term_memory_recall_node(self, state: AgentState) -> AgentState:
        # 1. 判断是否支持工具调用
        if ModelFeature.TOOL_CALL in self.llm.features:
            return super()._long_term_memory_recall_node(state)
        # 2. 根据配置判断是否启用长期记忆
        if self.agent_config.enable_long_term_memory:
            long_term_memory = state["long_term_memory"]
            self.agent_queue_manager.publish(state["task_id"], AgentThought(
                id=uuid.uuid4(),
                task_id=state["task_id"],
                event=QueueEvent.LONG_TERM_MEMORY_RECALL,
                observation=long_term_memory
            ))
        # 3. 检测是否支持AGENT_THOUGHT
        if ModelFeature.AGENT_THOUGHT not in self.llm.features:
            ...
```

这段骨架里最要紧的是第一个分支。它不是「支持就继续、不支持就跳过」，而是支持就直接交还父类：`return super()._long_term_memory_recall_node(state)`。这意味着模型支持原生工具调用时，ReACTAgent 退化成与父类完全一致的行为，提示词工具调用那套逻辑一行都不会执行。

```mermaid
classDiagram
    class BaseAgent {
        +llm
        +agent_config
        +agent_queue_manager
        +llm_future
    }
    class FunctionCallAgent {
        +_long_term_memory_recall_node(state)
        +_llm_node(state)
    }
    class ReACTAgent {
        +_long_term_memory_recall_node(state)
        +_llm_node(state)
    }
    BaseAgent <|-- FunctionCallAgent
    FunctionCallAgent <|-- ReACTAgent
```

父子关系还有一层工程含义。两者共享同一套状态结构与事件协议：状态里装的是任务标识、迭代次数、短期历史消息与长期记忆；事件协议里装的是长期记忆召回、智能体推理、智能体消息、智能体动作、智能体结束这几类事件。差别只在「模型怎么表达工具调用意图」，所以同一份装配代码可以在两种智能体之间切换。

## 智能体主文件的导入清单与依赖面

主文件只有两百行上下，但它 import 的东西基本框定了本讲的全部依赖面。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
import json
import logging
import re
import time
import uuid

from langchain_core.messages import SystemMessage, messages_to_dict, HumanMessage, RemoveMessage, AIMessage
from langchain_core.tools import render_text_description_and_args

from internal.core.agent.entities.agent_entity import (
    AgentState,
    AGENT_SYSTEM_PROMPT_TEMPLATE,
    REACT_AGENT_SYSTEM_PROMPT_TEMPLATE, MAX_ITERATION_RESPONSE,
)
from internal.core.agent.entities.queue_entity import QueueEvent, AgentThought
from internal.core.language_model.entities.model_entity import ModelFeature
from internal.exception import FailException
from .function_call_agent import FunctionCallAgent


class ReACTAgent(FunctionCallAgent):
    """基于ReACT推理的智能体，继承FunctionCallAgent，并重写long_term_memory_node和llm_node两个节点"""

    def _long_term_memory_recall_node(self, state: AgentState) -> AgentState:
        """重写长期记忆召回节点，使用prompt实现工具调用及规范数据生成"""
        # 1.判断是否支持工具调用，如果支持工具调用，则可以直接使用工具智能体的长期记忆召回节点
        if ModelFeature.TOOL_CALL in self.llm.features:
            return super()._long_term_memory_recall_node(state)

        # 2.根据传递的智能体配置判断是否需要召回长期记忆
        long_term_memory = ""
        if self.agent_config.enable_long_term_memory:
            long_term_memory = state["long_term_memory"]
            self.agent_queue_manager.publish(state["task_id"], AgentThought(
                id=uuid.uuid4(),
                task_id=state["task_id"],
                event=QueueEvent.LONG_TERM_MEMORY_RECALL,
                observation=long_term_memory,
            ))

        # 3.检测是否支持AGENT_THOUGHT，如果不支持，则使用没有工具描述的prompt
        if ModelFeature.AGENT_THOUGHT not in self.llm.features:
            preset_messages = [
                SystemMessage(AGENT_SYSTEM_PROMPT_TEMPLATE.format(
                    preset_prompt=self.agent_config.preset_prompt,
                    long_term_memory=long_term_memory,
                ))
            ]
        else:
            # 4.支持智能体推理，则使用REACT_AGENT_SYSTEM_PROMPT_TEMPLATE并添加工具描述
            preset_messages = [
                SystemMessage(REACT_AGENT_SYSTEM_PROMPT_TEMPLATE.format(
                    preset_prompt=self.agent_config.preset_prompt,
                    long_term_memory=long_term_memory,
                    tool_description=render_text_description_and_args(self.agent_config.tools),
                ))
            ]

        # 5.将短期历史消息添加到消息列表中
        history = state["history"]
        if isinstance(history, list) and len(history) > 0:
            # 6.校验历史消息是不是复数形式，也就是[人类消息, AI消息, 人类消息, AI消息, ...]
            if len(history) % 2 != 0:
                self.agent_queue_manager.publish_error(state["task_id"], "智能体历史消息列表格式错误")
                logging.exception(
                    f"智能体历史消息列表格式错误, len(history)={len(history)}, history={json.dumps(messages_to_dict(history))}"
                )
                raise FailException("智能体历史消息列表格式错误")
            # 7.拼接历史消息
            preset_messages.extend(history)

        # 8.拼接当前用户的提问消息
        human_message = state["messages"][-1]
        preset_messages.append(HumanMessage(human_message.content))

        # 9.处理预设消息，将预设消息添加到用户消息前，先去删除用户的原始消息，然后补充一个新的代替
        return {
            "messages": [RemoveMessage(id=human_message.id), *preset_messages],
        }

    def _llm_node(self, state: AgentState) -> AgentState:
        """重写工具调用智能体的LLM节点"""
        # 1.判断当前LLM是否支持tool_call，如果是则使用FunctionCallAgent的_llm_node
        if ModelFeature.TOOL_CALL in self.llm.features:
            return super()._llm_node(state)

        # 2.检测当前Agent迭代次数是否符合需求
        if state["iteration_count"] > self.agent_config.max_iteration_count:
            self.agent_queue_manager.publish(
                state["task_id"],
                AgentThought(
                    id=uuid.uuid4(),
                    task_id=state["task_id"],
                    event=QueueEvent.AGENT_MESSAGE,
                    thought=MAX_ITERATION_RESPONSE,
                    message=messages_to_dict(state["messages"]),
                    answer=MAX_ITERATION_RESPONSE,
                    latency=0,
                ))
            self.agent_queue_manager.publish(
                state["task_id"],
                AgentThought(
                    id=uuid.uuid4(),
                    task_id=state["task_id"],
                    event=QueueEvent.AGENT_END,
                ))
            return {"messages": [AIMessage(MAX_ITERATION_RESPONSE)]}

        # 3.从智能体配置中提取大语言模型
        id = uuid.uuid4()
        start_at = time.perf_counter()
        llm = self.llm

        # 4.定义变量存储流式输出内容
        gathered = None
        is_first_chunk = True
        generation_type = ""

        # 5.流式输出调用LLM，并判断输出内容是否以"
```

这份导入清单按来源分成四组。标准库一组：json 负责事件负载的序列化与解析，logging 负责历史消息格式错误时的现场日志，re 负责围栏标记的正则解析，time 负责耗时统计，uuid 负责事件标识生成。LangChain 消息类型一组：SystemMessage 承载系统提示词，HumanMessage 承载用户提问，AIMessage 承载最终答案与工具调用请求，RemoveMessage 按标识删掉一条消息。LangChain 工具渲染函数一组：render_text_description_and_args 把工具列表渲染成纯文本填进系统提示词。项目内部实体一组：AgentState 是状态类型，两个系统提示词模板常量分别是旧模板与带工具描述的新模板，MAX_ITERATION_RESPONSE 是超过迭代上限时的固定文案，QueueEvent 与 AgentThought 是事件协议，ModelFeature 是特性标识，FailException 是统一失败异常。

把这段清单和上一节的类骨架对照着看，能得到一个更清晰的分工认知：长期记忆召回节点负责把提示词拼对，大语言模型节点负责把输出还原对。

## 长期记忆召回节点的系统提示词分支

这个节点的职责是组装发给模型的第一条消息，九条逻辑分成三段。第一段是分支：第 1 步判断模型是否原生支持工具调用，是则直接交还父类；第 3 步判断模型是否支持智能体推理，不支持就用旧模板，支持就用带工具描述的新模板；第 4 步给新模板填入工具描述。

第二段是历史消息。第 5 到第 7 步把短期历史消息接在系统消息之后，并要求消息条数必须是偶数。这个校验的语义是人机消息严格配对，奇数条说明某一轮的回答没有落库，历史链条断了一节。校验失败时先发错误事件，再打一条带完整历史内容的日志，最后抛 FailException 中断这次运行。之所以要打日志而不只是抛异常，是因为历史消息本身才是排查用的信息。

第三段是当前提问。第 8 步取状态里消息列表的最后一条作为用户提问，重新包成一条 HumanMessage。第 9 步最容易被忽略：返回的消息列表第一项是 `RemoveMessage(id=human_message.id)`，先把原始那条用户消息删掉，再把系统消息与历史消息接在后面。

| 步骤 | 做什么 | 关键实现 | 易错点 |
|---|---|---|---|
| 1 | 判断是否原生支持工具调用 | 特性标识 TOOL_CALL 命中即交还父类 | 判断写在外层 if 里会让后续步骤全部失效 |
| 2 | 按配置召回长期记忆 | 开关打开时读取长期记忆并发布召回事件 | 事件里的观察字段要放记忆正文 |
| 3 | 选系统提示词模板 | AGENT_THOUGHT 缺失时用旧模板 | 小模型套上工具描述反而会乱输出 |
| 4 | 填入工具描述 | 渲染工具列表得到工具说明文本 | 工具说明是说明书，不是本次调用参数 |
| 5 至 7 | 拼接短期历史消息 | 校验条数为偶数后整体拼接 | 奇数条不拦下会让上下文自相矛盾 |
| 8 | 拼接当前用户提问 | 取消息列表最后一条重新封装 | 取第一条会拿到上一轮的问句 |
| 9 | 替换原始用户消息 | 用 RemoveMessage 删旧再补新 | 直接追加会留下两条相同的用户消息 |

第 9 步必须删旧再补新，原因是系统消息要插在用户消息前面。状态里的消息列表是通过 LangGraph 的消息状态维护的，同一条用户消息被再次追加时不会自动合并，两条内容相同、标识不同的用户消息会一起发给模型，等于原地改写而不是追加。

## 提示词模板如何约束工具调用参数的格式

带工具描述的系统提示词模板在旧模板基础上多了一条规则，前五条与旧模板一致，第六条专门讲工具调用，内部又分三层。

第一层是工具描述的引用方式与格式说明。工具描述由渲染函数生成，每一项是工具名称、工具描述、入参说明三段，用短横线分隔，入参说明是一个字典，每个参数带标题、说明与类型。

第二层是生成参数的格式说明。模型生成的工具调用请求要写成一段围栏包裹的 JSON，围栏前缀是三个反斜杠加上 json 四个字母，收尾是三个反斜杠，中间是一个只有两个键的字典：name 是要调用的工具名称，args 是本次调用要传的参数字典，没有参数就传空字典。

第三层是四条硬约束。

| 约束 | 内容 | 违反后果 |
|---|---|---|
| 内容必须是规范 JSON | 只含 name 与 args 两个键 | 解析器取不到字段，工具调用退化为空请求 |
| 前后不得有多余内容 | 围栏前缀之前与收尾之后都不能有文字 | 正则匹配不到，后端当成普通消息 |
| 两个 args 不能混淆 | 工具描述里的 args 是说明书，生成的 args 是本次入参 | 模型把说明书原样当成入参填进去 |
| 不需要工具时正常生成 | 是否需要调用由模型自己判断 | 模型强行每次都生成调用，无限循环 |

除约束之外，模板还给了三个正确示例与四个错误示例。三个正例分别是带一个字符串参数的搜索工具、不带参数的取时间工具、带两个参数的绘图工具。四个反例分别对应四种典型翻车：围栏前缀之前多生成一句客套话、收尾之后多生成一句客套话、生成了 JSON 但没被围栏包住、把工具描述里的参数说明书原样填进了生成的入参。

正反例并置是提示词工程里性价比很高的一招。模型对格式的模仿能力远强于对抽象规则的理解能力，给三个照抄样例比写十条约束有效得多；反例针对的是模型最容易犯的四种错，专门标出来比泛泛地说「请严格按照格式」有用得多。

Prompt 约束不可能百分之百可靠，所以后端还备了三条兜底策略：解析失败时把这段内容当成普通消息直接返回；解析失败时把错误信息重新抛回给模型让它再生成一次；或者直接换一个模型来生成。三条策略对应不同的业务容忍度。

## 大语言模型节点的流式判定与参数还原

大语言模型节点是本讲技术含量最高的一段，完整流程有十四步，核心难点有三个。

第一个难点是流式输出下如何判断生成类型。模型是逐块吐字回来的，第一块可能只有几个字符，此时无论它是想调用工具还是直接回答都看不出来。做法是设置一个长度阈值，等累积内容去掉首尾空白后的长度达到 7 个字符，也就是围栏前缀本身的长度，再判断它是否以围栏前缀开头。是则把生成类型记为思维型，否则记为消息型。

第二个难点是首屏内容的补发。在类型判定完成之前，累积到的内容从来没有作为消息事件推送过，如果模型生成的是普通回答，这段前缀就会丢失。所以在判定为消息型的那一刻，要额外把已经累积的全部内容再发一次消息事件，把前缀补回来。

第三个难点是把模型输出还原成标准的工具调用请求，分三步。第一步用正则从整段输出里把围栏之间的 JSON 摘出来；第二步用 JSON 解析器把这段文本变成字典，从里面取工具名与参数；第三步把两者组装成一条工具调用列表，每个元素带调用标识、调用类型、工具名称与参数字典，然后构造一条内容为空、携带这组工具调用的 AI 消息返回给状态。

**符号基础**：这段代码里出现了几个容易看错的符号。行首锚点写作 `^`，行尾锚点写作 `$`，两者是一对定位符，把匹配范围钉死在整段输出的两端；非贪婪捕获组写作 `(.*?)`，问号让匹配尽可能短，只取最短的合法内容，正是这个特性保证了多段围栏时只取第一段；`re.DOTALL` 让圆点能够匹配换行符，否则多行 JSON 在没有 DOTALL 的情况下根本匹配不出来。围栏前缀本身是三个反斜杠加上 json 四个字母，合计 7 个字符，这就是前面那个长度阈值的来源，阈值不是经验值而是前缀的字符长度。提示词模板里的 `{{` 与 `}}` 是转义写法，模板引擎格式化时会还原成单层大括号，用来保护 JSON 示例里的花括号不被当成模板占位符；模板里真正的占位符是 `{preset_prompt}`、`{long_term_memory}` 与 `{tool_description}` 三个，与格式化时传入的关键字参数一一对应，少传一个就会直接抛 KeyError。

| 生成类型 | 判定依据 | 后续动作 | 对外表现 |
|---|---|---|---|
| 空 | 尚未判定 | 继续累积内容，等长度达到阈值 | 无输出 |
| 消息型 | 去掉首尾空白后不以围栏前缀开头 | 逐块推送消息事件，结束时发布结束事件 | 用户看到逐字输出的回答 |
| 思维型 | 去掉首尾空白后以围栏前缀开头 | 循环结束后解析 JSON，还原工具调用并发布推理事件 | 用户看到即将调用的工具与参数 |

还原出来的工具调用列表被挂到一条内容为空字符串的 AI 消息上，写回消息历史进入下一轮迭代。节点末尾还有两个收尾动作：最终类型是消息型时发布结束事件让前端停止监听；返回状态时把迭代次数加一，这个计数是超过最大迭代次数判断的依据。

## 自定义工具的声明与注册

工具本身的声明非常薄，一个类就够了。

```python
class CurrentTimeTool(BaseTool):
    name = "current_time"
    description = "一个用于获取当前时间的工具"
    args_schema: Type = None

    def _run(self, *args, **kwargs) -> Any:
        return datetime.now().strftime("%Y-%m-%d %H:%M:%S")
```

三个字段各管一件事。name 是工具在提示词与工具调用请求里被引用的标识，必须唯一。description 是模型判断什么时候该用它、怎么用它的唯一依据。args_schema 是入参模型。

这行 `args_schema: Type = None` 是这段代码里唯一需要解释的地方。LangChain 的工具基类在没有显式声明入参模型时，会去解析执行方法的函数签名，把签名里的参数当成工具的入参。这段工具的执行方法用了可变参数写法，一旦被当成入参模型，模型就会去填一个莫名其妙的参数。显式置为 None，等于告诉框架这个工具没有任何入参。

| 字段 | 作用 | 本讲的取值 | 写错的典型后果 |
|---|---|---|---|
| name | 工具在提示词与调用请求中的标识 | current_time | 与其他工具重名，模型选错工具 |
| description | 模型判断调用时机的依据 | 一句用途说明 | 描述含糊，模型该调用时不调用 |
| args_schema | 工具入参模型 | 显式置为 None | 未置空时框架会去解析函数签名 |

工具声明好之后要注册进智能体，注册的位置是智能体配置里的工具列表。注册之后有两个用途：渲染函数把整个列表转成文本填进系统提示词，让模型知道有哪些工具可用；工具执行节点从同一份列表里按名称找到对应的工具实例并执行。两条路径用的是同一份配置，不会出现「模型看得见的工具执行时找不到」这种不一致。

## 事件协议如何承载推理过程与工具动作

提示词工具调用路径比原生路径多出一类事件：模型已经产生了调用意图，但工具还没执行。这个意图需要一个载体，否则前端只能看到一段 JSON 文本。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from enum import Enum
from uuid import UUID

from pydantic import BaseModel, Field

from internal.entity.conversation_entity import MessageStatus


class QueueEvent(str, Enum):
    """队列事件枚举类型"""
    LONG_TERM_MEMORY_RECALL = "long_term_memory_recall"  # 长期记忆召回事件
    AGENT_THOUGHT = "agent_thought"  # 智能体观察事件
    AGENT_MESSAGE = "agent_message"  # 智能体消息事件
    AGENT_ACTION = "agent_action"  # 智能体动作
    DATASET_RETRIEVAL = "dataset_retrieval"  # 知识库检索事件
    AGENT_END = "agent_end"  # 智能体结束事件
    STOP = "stop"  # 智能体停止事件
    ERROR = "error"  # 智能体错误事件
    TIMEOUT = "timeout"  # 智能体超时事件
    PING = "ping"  # ping联通事件


class AgentThought(BaseModel):
    """智能体推理观察输出内容"""
    id: UUID  # 事件对应的id，同一个事件的id是一样的
    task_id: UUID  # 任务id

    # 事件的推理与观察
    event: QueueEvent
    thought: str = ""  # LLM推理内容
    observation: str = ""  # 观察内容

    # 工具相关的字段
    tool: str = ""  # 调用工具的名字
    tool_input: dict = Field(default_factory=dict)  # 工具的输入

    # 消息相关的数据
    message: list[dict] = Field(default_factory=dict)  # 推理使用的消息列表
    message_token_count: int = 0  # 消息花费的token数
    message_unit_price: float = 0  # 单价
    message_price_unit: float = 0  # 价格单位

    # 答案相关的数据
    answer: str = ""  # LLM生成的最终答案
    answer_token_count: int = 0  # LLM生成答案的token数
    answer_unit_price: float = 0  # 单价
    answer_price_unit: float = 0  # 价格单位

    # Agent推理统计相关
    total_token_count: int = 0  # 总token消耗数量
    total_price: float = 0  # 总价格
    latency: float = 0  # 步骤推理耗时


class AgentResult(BaseModel):
    """智能体推理观察最终结果"""
    query: str = ""  # 原始用户提问

    message: list[dict] = Field(default_factory=list)  # 产生最终答案的消息列表
    message_token_count: int = 0  # 消息花费的token数
    message_unit_price: float = 0  # 单价
    message_price_unit: float = 0  # 价格单位

    answer: str = ""  # Agent产生的最终答案
    answer_token_count: int = 0  # LLM生成答案的token数
    answer_unit_price: float = 0  # 单价
    answer_price_unit: float = 0  # 价格单位

    total_token_count: int = 0  # 总token消耗数量
    total_price: float = 0  # 总价格
    latency: float = 0  # 总耗时

    status: str = MessageStatus.NORMAL  # 消息的状态
    error: str = ""  # 错误信息

    agent_thoughts: list[AgentThought] = Field(default_factory=list)  # 产生答案的推理步骤
```

事件负载的设计有两个要点。第一是事件标识的生命周期：大语言模型节点在进入流式循环之前生成一个标识，整个循环里的所有消息事件都复用它，因为这些事件属于同一次模型调用，是同一条回答的流式切片；工具调用事件与结束事件各自生成新的标识。第二是观测内容与工具字段的分工：观测内容放的是长期记忆召回的结果这类读到了什么，工具字段放的是工具名与工具入参这类要做什么。在提示词工具调用路径上，工具调用事件的思考内容里放的是序列化之后的工具调用列表。

| 事件 | 本讲中的触发点 | 载荷重点 | 前端表现 |
|---|---|---|---|
| 长期记忆召回 | 长期记忆召回节点完成召回 | 观测内容为记忆正文 | 显示召回到的记忆 |
| 智能体推理 | 提示词工具调用解析成功 | 思考内容为序列化后的工具调用列表 | 显示即将调用的工具与参数 |
| 智能体消息 | 生成类型判定为消息型 | 思考内容与答案为本次输出片段 | 逐字输出回答 |
| 智能体动作 | 工具执行节点 | 工具名与工具入参 | 显示动作执行 |
| 智能体结束 | 拿到最终答案 | 无 | 结束流式响应 |
| 错误与超时 | 各节点异常分支 | 错误信息 | 提示失败原因 |

## 模型提供者清单与本地模型接入

模型提供者的元信息集中在一份 YAML 清单里，每个条目描述一个提供者的展示信息与它支持的模型类型。

```yaml
- name: tongyi
  label: 通义千问
  description: 通义千问提供的模型，例如千问-max、千问-plus等。
  icon: icon.png
  background: "#FFFFFF"
  supported_model_types:
    - chat
- name: ollama
  label: Ollama
  description: Ollama提供的本地大语言模型，例如qwen2.5-7b等。
  icon: icon.svg
  background: "#FFAFAF"
  supported_model_types:
    - chat
```

| 字段 | 作用 | 取值约束 |
|---|---|---|
| name | 提供者的内部标识，用于查找与配置 | 全局唯一 |
| label 与 description | 前端展示名称与能力说明 | 中文可读，列出典型模型 |
| icon 与 background | 前端图标路径与背景色 | 与静态资源目录对应 |
| supported_model_types | 该提供者支持的模型类型 | 聊天型或文本生成型 |

这份清单里同时出现了通义千问与 Ollama，本身就说明了本讲要解决的问题：接入本地模型之后，工具调用能力不再由服务端保证。同一个智能体可以在不同模型之间切换，切换时走的可能是完全不同的工具调用路径，而上层代码不需要任何改动。

联调时的做法是把 Ollama 上的某个模型（示例用千问二点五的七 b 参数版本）的 TOOL_CALL 特性标识注释掉，智能体在运行期读到特性列表，判断出该模型不支持原生工具调用，自动转入提示词路径。控制面板上把提供者改成 Ollama、模型改成对应名称并发布之后，重新提问就能看到完整的事件序列：先是长期记忆召回，然后是智能体推理，再是工具调用，最后是智能体消息。

查看模型的调用记录会看到一件有意思的事：这个模型的输入里只有系统消息与人类消息，没有任何绑定工具的痕迹。工具没有绑在模型上，而是被写进了系统提示词，这正是提示词工具调用路径与原生路径最直观的差别。

还有一个需要留意的现实问题。由于百度文心一言接口发生更新，当前对接的三个模型与 LangChain 不兼容，在调用大语言模型的指定方法时会抛出错误。稳妥的做法是先把文心一言的三个模型从提供者配置里注释掉，等 LangChain 团队修复这个缺陷之后再恢复。

## 启动前置条件与联调验证

工程的环境变量与启动方式沿用同一套模板。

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

环境变量模板里的键位分三组：服务运行模式一组，安全配置一组，数据库连接一组。启动之后进入控制面板改模型配置，再回到浏览器提问验证，是这一讲的标准验证路径。验证时重点看三处，而不是看回答对不对：事件序列是否完整、模型调用记录里的输入消息构成、以及有没有正常停止。

## 易错清单

- **分支写在外层 if 里**：长期记忆召回节点里「支持就交还父类」这个判断如果写在了外层，后面所有步骤都会被跳过，模型既没有工具描述也没有历史消息。
- **提示词模板里的花括号没转义**：JSON 示例里的花括号会被模板引擎当成占位符，格式化时直接抛 KeyError。
- **工具描述的入参与生成的入参混淆**：模型把参数说明书原样填进调用请求，工具拿到的是 title、description、type 这种说明性字段。
- **围栏前后多生成内容**：模型很爱在正文前后加一句客套话，正则匹配不到就退化成普通消息，工具静默不执行。
- **生成类型判定过早**：用第一个分块就下结论，遇到前缀是空格或换行的模型就会把工具调用误判成普通回答。
- **事件标识在循环里重新生成**：每个分块生成一个新标识，前端无法把多次调用归并成一轮推理，推理步骤会碎成上百条。
- **迭代上限没有生效**：超过上限时应当发布消息事件与结束事件并返回固定文案，漏掉结束事件会让前端一直转圈。

## 代码

本讲涉及的文件集中在智能体实现包、智能体实体、队列实体、模型实体与工具模块这几处。账本代码块共 8 块，已经在前文小节逐块出现，这里不重复贴出，只标注位置与作用。工程根目录结构如下，展开的是本讲涉及的部分。

```text
project-root/
├── app/
│   └── http/
│       └── app.py                     # HTTP 服务入口
├── config/
├── docs/
├── internal/
│   ├── core/
│   │   ├── agent/
│   │   │   ├── agents/
│   │   │   │   ├── function_call_agent.py  # 支持原生工具调用的基类
│   │   │   │   └── react_agent.py         # 本讲主角，提示词工具调用实现
│   │   │   └── entities/
│   │   │       ├── agent_entity.py        # 系统提示词模板、智能体配置与状态
│   │   │       └── queue_entity.py        # 事件枚举与事件负载
│   │   ├── language_model/
│   │   │   ├── entities/
│   │   │   │   └── model_entity.py       # 模型特性标识与基础语言模型封装
│   │   │   └── providers/
│   │   │       └── providers.yaml        # 模型提供者清单
│   │   └── tool/
│   │       └── current_time.py           # 自定义工具示例
│   ├── entity/
│   │   └── conversation_entity.py        # 消息状态与调用来源枚举
│   ├── exception/
│   │   └── __init__.py                  # 失败异常等统一异常类型
│   ├── model/
│   ├── schema/
│   ├── service/
│   │   └── app_service.py               # 智能体装配点，选择使用哪种智能体
│   └── task/
├── pkg/
├── storage/
├── test/
├── .env.example                         # 环境变量模板
├── .gitattributes
├── .gitignore
├── pytest.ini
├── README.md
└── requirements.txt
```

| 账本块 | 语言 | 所在小节 | 作用 |
|---|---|---|---|
| idx=1 | python | ReACTAgent 的继承关系与两个重写节点 | 类骨架与长期记忆召回节点的前三步 |
| idx=2 | python | 自定义工具的声明与注册 | 取当前时间工具的完整声明 |
| idx=3 | yaml | 模型提供者清单与本地模型接入 | 通义千问与 Ollama 两个提供者条目 |
| idx=4 | python | 智能体主文件的导入清单与依赖面 | 智能体主文件，含导入清单与两个节点的上半段 |
| idx=13 | python | 事件协议如何承载推理过程与工具动作 | 事件枚举、事件负载与最终结果结构 |
| idx=14 | python | 模型特性标识决定了三条分支 | 特性标识枚举与基础语言模型封装 |
| idx=16 | bash | 启动前置条件与联调验证 | 环境变量键位模板 |
| idx=17 | bash | 启动前置条件与联调验证 | 依赖安装与服务启动命令 |

建议的阅读顺序是：先看 idx=14，它给出了全部判据的来源；再看 idx=1，它是本讲改动最集中的地方，两个被重写的节点一目了然；然后是 idx=4，这是主文件的实际形态；接着 idx=13 与 idx=2，一个讲事件如何承载推理过程，一个讲工具如何声明与注册；最后 idx=3、idx=16、idx=17 是配置与启动层面的落地件。

需要注意的是，idx=4 虽然是智能体主文件的实际内容，但账本快照只覆盖到该文件大语言模型节点的流式判定前半段，后续的围栏解析、工具调用还原与结束事件发布在快照之外；idx=16 是需要逐项填值的模板；idx=17 是两条启动命令。本讲没有给出一份把全部链路实现完成的可运行脚本，因此结尾的代码是否可运行标为否。

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| internal/core/agent/agents/react_agent.py | ReACTAgent._long_term_memory_recall_node | 入参 AgentState，返回只含消息键的字典 | 状态字典 |
| internal/core/agent/agents/react_agent.py | ReACTAgent._llm_node | 入参 AgentState，返回消息键与迭代次数字典 | 状态字典 |
| internal/core/agent/agents/function_call_agent.py | FunctionCallAgent._llm_node | 父类实现，模型支持原生工具调用时直接调用 | 状态字典 |
| internal/core/language_model/entities/model_entity.py | ModelFeature | 字符串枚举，成员含 TOOL_CALL、AGENT_THOUGHT、IMAGE_INPUT | 枚举成员 |
| internal/core/language_model/entities/model_entity.py | BaseLanguageModel | 抽象基类，在 LangChain 基类上追加特性与元数据字段 | 语言模型实例 |
| internal/core/agent/entities/agent_entity.py | AgentState | 继承消息状态，追加任务标识、迭代次数、历史与长期记忆 | 状态对象 |
| internal/core/agent/entities/agent_entity.py | REACT_AGENT_SYSTEM_PROMPT_TEMPLATE | 含预设提示、长期记忆、工具描述三个占位符的系统提示词模板 | 模板字符串 |
| internal/core/agent/entities/agent_entity.py | MAX_ITERATION_RESPONSE | 超过最大迭代次数时给用户的固定文案 | 常量字符串 |
| internal/core/agent/entities/queue_entity.py | QueueEvent | 字符串枚举，成员含长期记忆召回、智能体推理、智能体消息、智能体结束 | 枚举成员 |
| internal/core/agent/entities/queue_entity.py | AgentThought | 事件负载，字段含事件标识、任务标识、事件类型、思考内容与耗时 | 事件对象 |
| internal/core/agent/entities/queue_entity.py | AgentResult | 最终结果，字段含原始提问、答案、状态与推理步骤列表 | 结果对象 |
| LangChain | BaseTool | 工具基类，声明工具名、描述与入参模型 | 工具对象 |
| LangChain | render_text_description_and_args | 入参为工具列表，渲染工具名、描述与入参说明 | 工具描述文本 |
| LangChain | messages_to_dict 与 RemoveMessage | 消息列表转字典，按标识删除消息 | 消息字典或消息对象 |
| LangChain | AIMessage | 入参为内容与工具调用列表 | AI 消息对象 |
| Python 标准库 | re.findall | 入参为正则模式、被匹配文本与标志位 | 捕获组列表 |
| Python 标准库 | json.loads 与 json.dumps | 字符串与字典的互转 | 字典或字符串 |

## Demo 示例

本讲的验证重点有三条：提示词工具调用路径能不能跑通、模型输出能不能被还原成标准工具调用、流式响应能不能正常结束。

| 步骤 | 操作 | 期望 |
|---|---|---|
| 1 | 按模板填好环境变量，安装依赖，启动 HTTP 服务 | 服务正常起来，接口可访问 |
| 2 | 控制面板把提供者改成 Ollama、模型改成千问二点五的七 b 参数版本并发布 | 配置保存成功 |
| 3 | 在模型配置里注释掉该模型的 TOOL_CALL 特性标识 | 特性列表里不再有工具调用标识 |
| 4 | 浏览器提问「帮我搜索一下 2024 年北京马拉松的前三名成绩是多少」 | 收到流式响应 |
| 5 | 观察事件序列 | 依次出现长期记忆召回、智能体推理、工具调用、智能体消息 |
| 6 | 查看该模型的调用记录 | 输入里只有系统消息与人类消息，没有绑定工具的痕迹 |
| 7 | 展开系统消息，查看工具描述段 | 能看到搜索、天气、绘图、知识库检索等工具的名称与入参说明 |
| 8 | 查看助手消息 | 有一条内容为空、携带工具调用请求的 AI 消息，工具名与入参正确 |
| 9 | 提问「你知道什么是 LLM 吗」 | 回答正常，且流式响应能正常结束 |
| 10 | 控制面板把提供者改成 OpenAI、模型改成 gpt-4o-mini 并发布 | 配置保存成功 |
| 11 | 提问「如果我想了解 LLM，有什么资料值得推荐吗，请帮我搜索一下网络」 | 事件序列完整，响应正常结束 |
| 12 | 刷新页面 | 数据同步进数据库，历史会话可见 |

第 3 步是本讲验证的前提，不做这一步就走的是原生路径，看到的是绑定工具后的调用记录，而不是提示词路径的效果。第 6 步与第 7 步是一组对照：前者确认工具没有绑在模型上，后者确认工具信息确实进了系统提示词，两处都对了才能说明提示词路径真的在起作用。

第 9 步验证的是结束事件。这一步曾经因为判断语句缩进错误而失败，表现为回答正常但流式响应一直不结束：判断语句写在 if 内部时，父类分支永远命中不了，结束事件发布不出去，前端就一直等。

## 面试可能被问到的问题

**ReACTAgent 继承 FunctionCallAgent 之后重写了哪两个节点，为什么偏偏是这两个？**

重写的是长期记忆召回节点与大语言模型节点。前者负责组装发给模型的第一条消息，工具描述必须写进系统提示词才能被模型看见；后者负责判定模型输出是工具调用还是普通回答，并把前者还原成标准的工具调用请求。其余节点全部可复用父类，因为两条路径向它们暴露的契约完全一致。

**ModelFeature 里的 TOOL_CALL 与 AGENT_THOUGHT 分别控制什么行为？两个都没有会怎样？**

TOOL_CALL 控制走原生工具调用还是提示词工具调用，命中就直接交还父类。AGENT_THOUGHT 控制系统提示词选哪一套模板，缺失时用不含工具描述的旧模板。两个都没有意味着模型既不支持原生工具调用也不具备推理能力，智能体退化成一个普通的对话模型。

**为什么长期记忆召回节点里要对历史消息做奇偶校验，校验失败应该怎么处理？**

历史消息必须严格人机配对，奇数条说明某一轮的回答没有落库，链条断了一节。处理方式是三步：先发布错误事件让前端知道这次运行挂了，再打一条包含完整历史内容的日志用于事后排查，最后抛 FailException 中断运行。

**系统提示词里拼接当前用户提问时，为什么要用 RemoveMessage 删掉原来那条再补一条新的？**

因为系统消息要插在用户消息前面，而状态里的消息列表是用消息标识维护的，直接追加会留下两条内容相同、标识不同的用户消息，模型看到连续两条相同提问要么重复回答要么当成追问。用 RemoveMessage 精确删除原来那条再补一条封装过的，等于原地改写而不是追加。

**render_text_description_and_args 渲染出来的内容在提示词里扮演什么角色？为什么它替代不了原生工具绑定？**

它渲染出来的是工具说明书：工具名、工具描述、入参的标题与类型。这段文字只能让模型知道有哪些工具、该传什么参数，真正决定输出格式的仍然是提示词里的格式约束与后端解析。原生工具绑定由服务端保证输出结构，不需要正则去还原。

**提示词模板里为什么所有字面大括号都要写成双层？**

模板用的是字符串格式化，所有单层花括号都会被当成占位符。JSON 示例里的花括号如果不转义，格式化时会被解析成占位符名字，找不到对应参数就抛 KeyError。双层写法格式化后会还原成单层，既保住 JSON 结构又不与真正的占位符冲突。

**生成类型为什么要等累积长度达到 7 个字符才能判定？**

判定依据是「是否以围栏前缀开头」，围栏前缀是三个反斜杠加上 json 四个字母，合计 7 个字符。长度不足 7 时内容还没成形，提前判定必然出错，7 是能够做出区分的最小长度。

**流式输出里 gathered 与 is_first_chunk 这两个变量各自解决什么问题？**

gathered 存放到目前为止累积的全部内容，用来在循环结束后做整体解析，也用来在判定为普通回答时补发前缀。is_first_chunk 标记当前是不是第一块，用来区分赋值与累加两种操作，两者合起来解决的是消息对象的构造问题。

**模型返回的内容以围栏前缀开头但 JSON 解析失败，应该怎么处理？**

捕获异常，把生成类型改回消息型，把这段内容当成普通消息推给用户，同时发布消息事件。模型输出不可控，一个格式错误不应该让整条链路崩掉。更强的兜底还可以把错误信息回传给模型让它重新生成，或者换一个模型来生成。

**从围栏内容还原出的工具调用结构包含哪些字段，为什么要构造一条内容为空的 AI 消息？**

结构包含调用标识、调用类型、工具名称与参数字典四个字段。构造内容为空的 AI 消息，是因为下游工具执行节点只认「一条携带工具调用的 AI 消息」这一种形态，内容字段在这条消息里没有意义。挂上去之后与原生路径产出的消息在下游完全等价。

**工具描述里的入参说明和模型生成的入参有什么区别，混淆了会怎样？**

工具描述里的入参说明是工具作者的说明书，包含参数的标题、描述与类型声明，作用是告诉模型该填什么。模型生成的入参是本次调用的真实取值。混淆的后果是工具收到 title、description、type 这种说明性字段，执行必然出错。

**取当前时间的工具为什么要把入参模型显式置为 None？**

因为框架在没有显式入参模型时会去解析执行方法的函数签名，把签名里的参数当成工具入参。这个工具的执行方法用了可变参数写法，一旦被解析成入参，模型就会去填一个莫名其妙的参数。显式置为 None 等于声明这个工具没有任何入参。

**一次模型调用期间产生的事件标识是怎么处理的，为什么不能每个分块生成一个新的？**

标识在进入流式循环之前生成一次，整个循环里的所有消息事件复用它，因为这些事件属于同一次模型调用。工具调用事件与结束事件各自生成新标识。前端靠标识把多次调用的事件归并成一轮推理步骤，逐块生成新标识会让界面上出现上百条碎片。

**提供者清单里的 supported_model_types 字段有什么用，联调时为什么还要注释掉某个模型的工具调用特性？**

supported_model_types 声明这个提供者提供哪类模型，聊天型还是文本生成型，前端据此决定它能不能用于对话场景。联调时注释掉工具调用特性标识，是为了让智能体在运行期判定出该模型不支持原生工具调用，从而走提示词路径。

**智能体一直不结束，响应转圈不停，可能的原因有哪些，怎么排查？**

最常见的原因是结束事件的发布语句缩进错了，缩进了某个条件分支导致永远进不去；次要的原因是生成类型没有被判定为消息型，末尾的结束事件分支进不去。排查方式是看事件流里有没有结束事件，再回到代码确认那几行发布语句的缩进层级。

**超过最大迭代次数时节点做了什么，为什么一定要有这个上限？**

节点会发布一条携带固定文案的消息事件，再发布结束事件，然后返回一条只含该文案的状态字典，不再继续调用模型。上限的作用是防止工具调用与模型调用互相触发形成死循环，在模型输出不稳定或者工具持续失败时给整条链路一个确定的收口。

## 参考文档

- [LangChain 工具概念文档](https://python.langchain.com/docs/concepts/tools/)：对应「自定义工具的声明与注册」与「长期记忆召回节点的系统提示词分支」两节，讲清工具的声明方式、工具名的作用以及入参模型缺省时的行为。
- [LangGraph 官方文档](https://docs.langchain.com/oss/python/langgraph/overview.md)：对应「大语言模型节点的流式判定与参数还原」与「ReACTAgent 的继承关系与两个重写节点」两节，讲清状态图、节点方法与消息状态的组织方式。
- [Pydantic Models 文档](https://docs.pydantic.dev/latest/concepts/models/)：对应「模型特性标识决定了三条分支」与「事件协议如何承载推理过程与工具动作」两节，讲清模型字段、字段说明与枚举类型的写法。

## 总结

本讲把智能体的工具调用能力从「模型原生支持」推进到「模型不支持也能用」，要点如下。

- **两条路径一条契约**：原生函数调用与提示词工具调用向下游暴露的都是一条内容为空、携带工具调用的 AI 消息，工具执行节点与事件流不需要感知差异。
- **能力判据要显式**：用特性标识把模型能力写进配置而不是写死在代码里，TOOL_CALL 决定走哪条路径，AGENT_THOUGHT 决定用哪套系统提示词。
- **继承优于重写**：ReACTAgent 只重写长期记忆召回与大语言模型两个节点，其余全部复用父类，父类分支用交还父类的方式短路。
- **提示词工具调用是三段工程**：拼对提示词、判对类型、还原对参数，缺一段整条链路就不成立。
- **格式约束靠正反例**：三个正例加四个反例比十条抽象约束有效，四个反例针对的是模型最常犯的四种错。
- **正则与转义是硬约束**：围栏前缀决定生成类型的判定，长度阈值取前缀长度 7；模板里的字面大括号必须双层转义。
- **兜底策略按业务选**：解析失败降级成普通消息、把错误回传给模型、换一个模型重来，在延迟与稳定性之间取舍。
- **联调要改配置再验证**：注释掉目标模型的工具调用特性标识，在控制面板切换提供者与模型发布，从事件序列、模型调用记录、结束事件三处交叉确认。

相关度：100%。是否需要继续：否。代码是否可运行：否。
