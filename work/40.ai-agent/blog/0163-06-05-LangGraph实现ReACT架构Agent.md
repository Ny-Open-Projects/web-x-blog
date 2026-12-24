---
title: "AI Agent全面进阶: LangGraph实现ReACT架构Agent"
date: 2026-11-16 01:12:00
categories: [AI Agent全栈开发, LangGraph]
tags: [create_react_agent, 预构建组件, ToolNode, ValidationNode, InjectedState, MessagesState, AgentState, LangGraph]
---

# AI Agent全面进阶: LangGraph实现ReACT架构Agent

上一篇手写了四十多行才拼出工具调用 Agent。这一篇反过来：一行函数调用就能拿到同一个东西。LangGraph 把它封装成了 `create_react_agent`，连带把状态、路由、节点全预设好。省事，但省掉的部分恰恰是你要能自己写出来的部分，所以这一篇一半讲怎么用，一半讲它内部长什么样。一句话结论：预构建不是新能力，是把上一篇那套手写流程固化成模板，理解模板才能在该改的时候改得动。

## 纲要

- 两条建图路线：手写组件与预构建函数
- `create_react_agent` 在 0.2.8 的实际行为：ReACT 与工具调用底层是同一个函数
- 版本现实：这两个预构建函数会在 0.3.0 被调整，封装思路仍值得学
- 调用只要四行：建模型、建工具、建 agent、invoke
- 它内部就是一个上一篇写过的图
- `AgentState` 的两个字段，以及 `is_last_step` 的用处
- 路由函数返回的是 `continue` 与 `end`，靠 `path_map` 翻译成节点名
- 为什么 ReACT 现在也走函数调用，不再往提示词里塞工具描述
- 四个预构建组件：`MessagesState`、`ToolNode`、`ValidationNode`、`InjectedState`
- `ToolNode` 省掉的四十行具体是什么
- `InjectedState` 的机制，以及为什么模型看不见那个参数

## 两条建图路线

上一篇走的是路线一：自己声明状态，自己写节点函数，自己连边，最后 `compile`。好处是每一步都在掌控里，坏处是重复劳动很多，因为「模型加工具加循环」这个形状太常见了。

路线二是预构建。LangGraph 把最常见的几种智能体封装成函数，传模型和工具进去，直接返回一个编译好的图。课程里的说法是「预构建或预编译的代理」。

两条路线不是替代关系。预构建的函数内部就是用基础组件拼出来的，只是拼法固定。所以遇到预构建不够用的时候，你可以照它的结构自己搭一个，这是这一篇最重要的收获。

## 版本现实

先把这个说清楚，免得照着写却跑不起来。

课程用的 0.2.8 版本里，`create_react_agent` 和「创建工具调用智能体」的函数实际上是同一个。原因很实在：0.2.8 的 ReACT 预构建已经不用提示词驱动，而是走函数调用。

课程还提到这两个函数会在 0.3.0 被剔除，后续版本会提供更多预构建智能体。这一条属于版本计划，具体时间与替代方案以官方文档和变更日志为准，不要当成永久事实来记。

值得注意的是课程对它的态度：即便会被剔除，封装思路仍然值得借鉴。这个态度是合理的。框架会变，把「模型加工具加循环」拆成状态、节点、条件边、回边的这套方法论不会变。

## 调用只要四行

核心就三段。

```python
# 使用预构建的函数创建 ReACT 智能体
agent = create_react_agent(
    model=model,
    tools=tools
)

# 调用智能体并输出内容
print(agent.invoke({"messages": [{"human": "请帮我绘制一幅鲨鱼在天上飞的图片"}]}))
```

第一段建 agent，只有两个参数是必须的：`model` 和 `tools`。其余参数都是可选，课程提到过的有状态结构、消息修改方式、检查点、前后置断点、调试开关。

第二段调用。`agent.invoke` 传一个字典，字典里只有一个键 `messages`，值是消息列表。

第三段看返回。返回的也是状态字典，`messages` 里按顺序排着：人类消息、带 `tool_calls` 的 AI 消息、工具消息、最后一条自然语言 AI 消息。

有个格式问题要注意。账本这段写的是 `{"messages": [{"human": "..."}]}`，把角色名当成了键。可运行脚本里写的是 `("human", "...")`，一个二元组。后者才是当前版本接受的写法，前者会报格式错误。这也是本篇反复出现的一类问题：PPT 片段和真实脚本不同步，以脚本为准。

## 它内部就是一个上一篇写过的图

把 `create_react_agent` 的源码展开，去掉参数处理，剩下的结构是这样的。

```mermaid
flowchart TD
    S((START)) --> A[agent 节点: 调模型]
    A -->|should_continue| C{最后一条有 tool_calls?}
    C -->|continue| T[tools 节点: ToolNode]
    C -->|end| E((END))
    T -->|普通边, 回边| A
```

三个节点位置、两条边、一个判断，和上一篇手画的完全一致。区别只在命名：模型节点叫 `agent`，工具节点叫 `tools`，路由叫 `should_continue`。

状态也是预设的，两个字段。

```python
class AgentState(TypedDict):
    messages: Annotated[Sequence[BaseMessage], add_messages]
    is_last_step: IsLastStep
```

`messages` 挂了 `add_messages`，追加语义，和上一篇一样。`is_last_step` 是新增的，它标记「这是不是最后一步」。

这个字段解决一个具体问题。图有环，理论上可以无限转。当步数接近编译器设的上限时，`is_last_step` 变成真，模型节点会据此强制收尾，输出一个不带工具调用的回答，让路由走到 `end`。这就是预构建自带的防失控机制，比 `AgentExecutor` 那个 `max_iterations` 更平滑，后者是硬截断。

路由函数的逻辑两行：取最后一条消息，看有没有 `tool_calls`，有就返回 `continue`，没有返回 `end`。

注意这里返回的不是节点名，是语义标记。它靠 `add_conditional_edges` 的第三个参数 `path_map` 翻译成真正的节点名：`continue` 映射到 `tools`，`end` 映射到 `END`。这种「语义与拓扑解耦」的写法比直接返回节点名更好维护，改节点名时只改映射表，判断逻辑不用动。

## 三个内建决定的取舍

预构建帮你做了三个决定，每个都有代价。

第一个决定，状态是消息列表。这覆盖了九成场景，但你没法加业务字段。想按用户 ID 分库、想记录会话元数据，就得传自己的状态结构进去。`create_react_agent` 支持传 `state_schema`，但要求这个结构里必须有 `messages` 和 `is_last_step`，少了会直接抛错。

第二个决定，工具节点是 `ToolNode`。它只处理标准形状的 `tool_calls`，如果你需要自定义工具的错误处理、需要给工具加超时、需要在执行前插审计，就得自己写节点替换它。

第三个决定，路由只看 `tool_calls`。这意味着「模型决定调工具就调，不调就结束」是唯一的分流逻辑。想加第三种走向，比如「内容敏感就走审核节点」，预构建给不了，必须手写。

这三条合起来说明一件事：预构建适合标准场景，一旦业务有特殊要求，回到手写更快。判断标准很简单，看你的图里有没有第四条边。

## 为什么 ReACT 现在也用函数调用

这一点课程解释得很清楚，值得单独记。

早期 ReACT 是靠提示词驱动的。工具描述、输出格式、思考步骤全写进提示词，模型照着格式输出文本，解析器用正则抠出动作。这套方案的问题在前面的课里已经见过：解析器绑死英文关键词，换语言就要重写。

0.2.0 之后，LangGraph 的 ReACT 改成基于函数调用，不再把工具描述塞进提示词。理由是大模型变强了：现在绝大多数模型都支持函数调用，把工具 schema 写在提示词里既占上下文又不稳定，走结构化通道更好。

这个转变带来的直接后果是「ReACT 与工具调用是同一件事」。名字还叫 ReACT，内核已经是工具调用了。课程甚至直说，创建工具调用智能体的函数底层也走这个 ReACT 实现。

所以前面那种「ReACT 用正则、工具调用用字段」的对比，在 LangChain 传统组件里成立，在 LangGraph 的预构建里已经不成立了。这是个容易记混的点。

## 四个预构建组件

除了建 agent 的函数，LangGraph 还预设了四个高频组件。

| 组件 | 作用 | 替代了什么 |
|---|---|---|
| `MessagesState` | 预定义的状态结构 | 每次重复声明 `messages` 字段 |
| `ToolNode` | 执行最后一条消息里的工具调用 | 手写四十行的工具执行节点 |
| `ValidationNode` | 校验工具请求是否符合 schema | 自己写参数校验逻辑 |
| `InjectedState` | 把图状态注入工具参数 | 在工具里拿不到全局状态 |

`MessagesState` 最简单。它就是一个字典，只有一个 `messages` 字段，挂了 `add_messages`。写法和你自己声明的一模一样，区别是不用写了。需要额外字段时继承它再扩。

`ToolNode` 价值最大。上一篇那个四步节点，取调用、建映射、循环执行、包工具消息，它全包了。用法是实例化时传工具列表，然后当节点挂上去。课程演示时直接把上一篇的 `tool_executor` 换成 `ToolNode(tools)`，其余代码不动，跑出来的结果一样。

`ValidationNode` 解决的是另一类问题：模型生成的工具参数可能不符合 schema。它的用法是传一个 Pydantic 模型进去，运行时对工具请求做校验，不符合就抛异常。典型场景是结构化输出提取，比如要求模型输出一个对象，某个字段必须是特定值，不合规就中断而不是把脏数据传下去。

`InjectedState` 最偏门，但也最有意思。

## InjectedState 的机制

正常情况下，工具函数的参数就是模型要填的参数。模型看到工具的 schema，按 schema 生成参数。

但有些工具需要读图的状态，比如「根据当前对话轮数决定要不要追问」。这个信息模型给不了，因为它是运行时的。

`InjectedState` 就是解决这个的。做法是给工具函数的某个参数加类型标注，标注里带 `InjectedState`。加上之后，这个参数从工具 schema 里消失，模型看不到它，也就不会为它生成值。等工具真正执行时，框架把当前图状态塞进去。

课程里的例子很直白：定义一个工具，参数里有一个 `state`，标注成字典加 `InjectedState`。工具体里检查消息列表长度，大于二就返回某个结果，否则返回另一个。

这个机制的好处是「状态只在图里存在」。不需要在外部保存一份状态再想办法传进工具，工具直接从图里取。代码的可维护性因此提升，因为状态的唯一来源就是图。

课程也说了实话：平时用得不多。多数工具是纯函数，输入来自模型生成的参数。只有当工具需要感知「当前上下文」时才用得上。这个坦诚值得记，不是每个特性都要硬用。

## 目录结构

```text
study/
└── 67-LangGraph实现ReACT架构Agent/
    └── 1.预构建ReACT智能体.py
```

课程里讲师口述这个目录时说的是「RAG 架构智能体」，属于口误，本篇主题是 ReACT，目录名以实际文件为准。

## 代码

账本里有两段来自课件和 PPT 的片段，先用它们看整体形状，再说它们跟可运行脚本的差异。

导入部分：

```python
from langgraph.prebuilt.chat_agent_executor import create_react_agent
from langchain_community.tools import GoogleSerperRun
from langchain_community.utilities import GoogleSerperAPIWrapper
from langchain_community.utilities import OpenAIDALLImageGenerationTool
from langchain_core.pydantic_v1 import Field
from langchain_core import BaseTool
from langchain_openai import ChatOpenAI

# 加载环境变量
dotenv.load_dotenv()
```

工具与模型定义：

```python
# 定义工具
google_serper = GoogleSerperRun(
    name="google_serper",
    description="“当您需要回答有关时事的问题时，可以调用该工具。”"
)
dalle = OpenAIDALLImageGenerationTool(
    name="openai_dalle",
    api_wrapper=DallEAPIWrapper(model="dall-e-3"),
    args_schema=DallEArgsSchema,
)
tools = [google_serper, dalle]

# 创建大语言模型
model = ChatOpenAI(model="gpt-4o-mini", temperature=0)
```

这两段不能直接跑，有四处需要修正，都能和下面的完整脚本对上。

第一处，`from langchain_core import BaseTool` 的路径不对，`BaseTool` 在 `langchain_core.tools` 下。第二处，`OpenAIDALLEImageGenerationTool` 被写成了 `OpenAIDALLImageGenerationTool`，少一个 E。第三处，`dotenv` 用了但没导入。第四处，`DallEAPIWrapper` 与 `DallEArgsSchema` 都没在片段里出现。

这些都是课件片段节选时丢的，不是课程本身的错误。判断依据很简单：下面的完整脚本里这四处都是对的，说明真实代码没问题，是片段不完整。按协议逐字保留片段，实际使用以完整脚本和官方文档为准。

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| `langgraph.prebuilt` | `create_react_agent` | 必传 `model`、`tools`，可传状态结构、检查点等 | 编译后的图 |
| `langgraph.prebuilt` | `ToolNode` | 传工具列表 | 可挂载的工具节点 |
| `langgraph.prebuilt` | `ValidationNode` | 传 Pydantic 模型 | 校验节点 |
| `langgraph.prebuilt` | `InjectedState` | 作类型标注的元数据 | 标记参数从状态注入 |
| `langgraph.graph` | `MessagesState` | 无参，预定义状态 | 只含 `messages` 的状态类 |
| `langchain_openai` | `ChatOpenAI` | 传 `model`、`temperature` | 模型对象 |
| `langchain_core.messages` | `add_messages` | 二元归纳函数 | 合并后的消息列表 |

## Demo 示例

完整可运行脚本。相比前面的片段，它的导入路径正确，工具带 `args_schema`，模型带温度参数，调用用二元组格式。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
import dotenv
from langchain_community.tools import GoogleSerperRun
from langchain_community.tools.openai_dalle_image_generation import OpenAIDALLEImageGenerationTool
from langchain_community.utilities import GoogleSerperAPIWrapper
from langchain_community.utilities.dalle_image_generator import DallEAPIWrapper
from langchain_core.pydantic_v1 import BaseModel, Field
from langchain_openai import ChatOpenAI
from langgraph.prebuilt import create_react_agent

dotenv.load_dotenv()


class GoogleSerperArgsSchema(BaseModel):
    query: str = Field(description="执行谷歌搜索的查询语句")


class DallEArgsSchema(BaseModel):
    query: str = Field(description="输入应该是生成图像的文本提示(prompt)")


# 1.定义工具与工具列表
google_serper = GoogleSerperRun(
    name="google_serper",
    description=(
        "一个低成本的谷歌搜索API。"
        "当你需要回答有关时事的问题时，可以调用该工具。"
        "该工具的输入是搜索查询语句。"
    ),
    args_schema=GoogleSerperArgsSchema,
    api_wrapper=GoogleSerperAPIWrapper(),
)
dalle = OpenAIDALLEImageGenerationTool(
    name="openai_dalle",
    api_wrapper=DallEAPIWrapper(model="dall-e-3"),
    args_schema=DallEArgsSchema,
)
tools = [google_serper, dalle]

# 2.创建大语言模型
model = ChatOpenAI(model="gpt-4o-mini", temperature=0)

# 3.使用预构建的函数创建ReACT智能体
agent = create_react_agent(model=model, tools=tools)

# 4.调用智能体并输出内容
print(agent.invoke({"messages": [("human", "请帮我绘制一幅鲨鱼在天上飞的图片")]}))
```

运行方式：

```bash
pip install -r requirements.txt
python "study/67-LangGraph实现ReACT架构Agent/1.预构建ReACT智能体.py"
```

`requirements.txt` 需含 `langgraph`、`langchain-openai`、`langchain-community`、`python-dotenv`，`.env` 里配 `OPENAI_API_KEY` 与 `SERPER_API_KEY`。

跑通后输出值得逐段看一遍。第一条是人类消息，第二条是带 `tool_calls` 的 AI 消息（内容通常为空字符串），第三条是工具消息，内容是绘图工具返回的图片链接，第四条是模型写的自然语言收尾，通常带一段 Markdown 图片语法。

这里能看出预构建和手写的产出完全一致，因为它们本来就是同一个结构。课程用一句话总结过：预构建就是帮你封装好的，直接用就行。补一句：出问题时能对着结构拆开看，才是真的会用。

还有一处提醒。绘图工具的提示词写得比较简单，生成的图片质量一般。这跟 Agent 无关，是提示词工程的问题。分不清这两者，会把提示词问题误判成编排问题，然后在图上白找半天。

## 面试可能被问到的问题

**`create_react_agent` 内部是什么结构？**

一个三节点的图：`agent` 模型节点、`tools` 工具节点、`START` 与 `END`，加上一条从 `agent` 出发的条件边和一条从 `tools` 回到 `agent` 的普通边。和手写方案形状完全一致。

**它的状态有哪些字段？**

`messages` 和 `is_last_step`。前者挂 `add_messages`，追加语义；后者标记是否已到步数上限，用于强制收尾。自定义状态结构时这两个字段必须有，缺了会报错。

**`is_last_step` 解决什么问题？**

防止环无限转。接近上限时它变真，模型节点据此输出不带工具调用的回答，路由走到 `end`。相比硬截断，这种收尾更平滑，答案质量更好。

**路由函数为什么要返回 `continue` 和 `end` 而不是节点名？**

为了把语义和拓扑解耦。真正的节点名靠 `path_map` 映射，改节点名时只改映射表，判断逻辑不动。

**为什么 0.2.8 的 ReACT 也走函数调用？**

因为多数模型已支持工具调用，把工具描述塞进提示词既占上下文又不稳定。改成结构化通道后，ReACT 和工具调用在内核上合成了一个实现。

**`ToolNode` 替代了哪些代码？**

把手写工具执行节点那四步全包了：取最后一条消息的 `tool_calls`、建工具名映射、循环执行、包成 `ToolMessage` 写回状态。

**`ValidationNode` 用在哪？**

校验模型生成的工具请求是否符合 schema。传一个 Pydantic 模型进去，不符合就抛异常。典型场景是结构化输出提取，宁可中断也不要让脏数据流入下一步。

**`InjectedState` 的原理是什么？**

给工具函数的某个参数加类型标注，元数据里带 `InjectedState`。这个参数会从工具 schema 中移除，模型看不到它，执行时由框架填入当前图状态。

**为什么注入的参数模型看不见？**

因为它不是模型要生成的东西，是运行时上下文。如果留在 schema 里，模型会尝试为它生成值，结果必然是错的。

**什么时候才需要 `InjectedState`？**

工具需要感知当前上下文时。比如按对话轮数决定行为、按已有结果决定是否重试。多数工具是纯函数，用不上。

**预构建和手写怎么选？**

看你的图里有没有第四条边。标准形状用预构建，省时且不易错；一旦需要额外的分支、自定义错误处理、审计节点，回到手写更快。

**预构建的状态能扩展吗？**

能，传 `state_schema` 进去。但必须包含 `messages` 与 `is_last_step`，其余字段自由加。只加字段不改语义的话，成本很低。

**课件片段和可运行脚本为什么不一致？**

片段是节选，丢了导入和部分定义。判断哪份可信的方法是看能否运行：完整脚本导入路径正确、参数齐全，它就是事实源。

**这个 Agent 输出质量差，可能是哪几类原因？**

三类。模型能力不够，选不出合适的工具；工具描述写得模糊，模型不知道何时该用；工具本身返回的数据不准。前两类改提示词与描述，第三类换数据源，都跟图结构无关。

**预构建函数的封装思路，手写时怎么借鉴？**

把「模型加工具加循环」拆成固定四件：状态只放消息、模型节点负责决策、工具节点负责执行、条件边负责分流。照这四件套搭，任何 Agent 都能落地。

**这篇的知识点在版本升级后还有效吗？**

方法论有效，API 可能会变。课程提到这两个预构建函数会在 0.3.0 调整，具体以官方变更日志为准。节点、边、状态这套原语不会变，会变的是封装层的名字和参数。

## 参考文档

- [LangGraph 预构建 Agent](https://langchain-ai.github.io/langgraph/how-tos/create-react-agent/)：对应 `create_react_agent` 的参数与用法
- [LangGraph 低层概念](https://langchain-ai.github.io/langgraph/concepts/low_level/)：对应 `AgentState`、条件边与 `path_map`
- [LangChain 工具调用](https://python.langchain.com/docs/how_to/tool_calling/)：对应 `tool_calls` 结构与工具绑定

## 总结

本篇围绕预构建方式实现 ReACT Agent，要点如下。

- **两条路线同源**：预构建内部就是手写的那套结构，学会拆解才能在它不够用时自己改。
- **一行建出整张图**：`create_react_agent` 只需 `model` 与 `tools`，其余参数可选，返回的是编译好的图。
- **内部三个节点两条边**：`agent` 调模型，`tools` 执行工具，条件边判 `tool_calls`，工具节点回边到模型，和上一篇完全同构。
- **状态两个字段**：`messages` 追加消息，`is_last_step` 防环失控，自定义状态时这两个不能少。
- **语义与拓扑解耦**：路由返回 `continue` 与 `end`，靠 `path_map` 映射成节点名，改名字不动逻辑。
- **ReACT 已转向函数调用**：0.2.0 之后不再往提示词塞工具描述，ReACT 与工具调用在内核上合一。
- **`ToolNode` 最实用**：省掉手写工具执行节点的四十行，换上它其余代码不用动。
- **`ValidationNode` 管校验**：按 schema 检查工具请求，不合规就抛异常，适合结构化输出场景。
- **`InjectedState` 是旁路**：把图状态注入工具参数且对模型隐藏，适合需要感知上下文的工具，多数场景用不到。
- **选型看第四条边**：图里只有标准三节点就用预构建，一旦要加分支或审计，手写更省事。

相关度：100%。是否需要继续：否。代码是否可运行：是。
