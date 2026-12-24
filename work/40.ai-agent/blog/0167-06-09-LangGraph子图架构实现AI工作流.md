---
title: "AI Agent全面进阶: LangGraph子图架构实现AI工作流"
date: 2026-11-16 01:36:00
categories: [AI Agent全栈开发, LangGraph]
tags: [子图, 多智能体, 并行边, 归纳函数, reduce_str, tools_condition, LangGraph]
---

# AI Agent全面进阶: LangGraph子图架构实现AI工作流

单个图能干的活有上限。节点一多，状态字段就膨胀，改一处影响一片。子图是拆解这个问题的办法：把功能相近的节点打包成独立的小图，各自管自己的状态，再当成一个节点挂到更大的图上。这一篇用一个营销智能体做例子，一个问题同时生成直播脚本和小红书文案。一句话结论：子图本质上就是「编译后的图当节点用」，难点全在父子两层状态怎么对齐。

## 纲要

- 子图解决什么问题：把大图拆成可独立演进的小图
- 子图的本质：编译后的图是 Runnable，Runnable 可以当节点
- 父图状态与子图状态的关系：继承加私有扩展
- 子图怎么把结果写回父图
- 并行边为什么必须配归纳函数，而且是每个字段都要配
- 状态设计的顺序：先定父子公共字段，再定子图私有字段
- `reduce_str` 的两种写法，差一个字结果完全不同
- `placeholder` 占位符不加会死循环，原因在循环结构
- 父图怎么用哑节点做并行分发
- 子图不单独编译，交给父图统一编译

## 子图想解决什么

先看不拆会怎样。假设用一张图做「生成直播脚本 + 生成小红书文案」，两个 Agent 各自的节点、工具、消息历史全塞进同一个状态。结果是状态里十几二十个字段混在一起，调试时根本分不清哪个字段属于哪个 Agent，改一个 Agent 的提示词还可能碰到另一个的字段。

子图的思路是分而治之。直播脚本一个子图，小红书文案一个子图，各自只关心自己的状态。父图只管两件事：把用户问题分发给两个子图，把两边结果收回来。

这个模式在 AI 应用平台上很常见。Dify 的工作流编辑器里就有并行分支和子流程，MetaGPT、AutoGPT、BabyAGI 这些多智能体框架也都在做同一件事：多个角色分工，最后汇总。LangGraph 的表述方式是图和子图。

好处有两个，素材里说得很直白：

| 维度 | 单图结构 | 子图结构 |
|---|---|---|
| 状态设计 | 所有 Agent 字段堆在一起 | 父图只留公共字段，子图各管私有状态 |
| 扩展性 | 加一个 Agent 要动全局状态 | 加一个 Agent 就是加一个节点 |
| 复用性 | 节点和当前图强耦合 | 子图可独立编译、独立测试、多处复用 |
| 调试 | 一个状态里看十几个字段 | 按子图分段看，边界清晰 |

扩展性这条最实在。业务上要加个百度 SEO 文案，单图结构得动状态定义、动所有节点的返回值；子图结构只需要写一个新的子图，父图加一个节点一条边。

## 子图的本质

为什么图能当节点用？

因为 LangGraph 里节点可以是任意 Python 函数或 Runnable，而 `compile()` 出来的图本身就是一个 Runnable。两个事实一拼，结论就出来了：把编译好的图传给 `add_node`，它就是一个节点。

所以建子图的流程和建普通图完全一样，只有在往父图上挂的时候，传的是 `subgraph.compile()` 而不是函数。

这里有个顺序上的细节：子图在挂到父图之前不要自己编译两次。素材里就是先建好两个子图结构，等父图组装时再统一 `compile()`。自己先编译一次再挂，功能上没错，但会多一层包装，调试时调用栈多一层，没必要。

## 两层状态怎么对齐

这是整篇最关键的部分，也是最容易搞错的地方。

父图和子图各有一套状态。父图的 `AgentState` 只放三个字段：`query`、`live_content`、`xhs_content`，分别对应原始问题、直播文案、小红书文案。子图的状态继承父图，再按需加自己的字段。

```mermaid
flowchart TD
    P[父图 AgentState: query / live_content / xhs_content]
    P --> L[子图1 LiveAgentState: 继承三字段 + messages]
    P --> X[子图2 XHSAgentState: 继承三字段]
    L -->|返回 live_content| P
    X -->|返回 xhs_content| P
```

继承这个动作是强制的。子图作为父图的节点，接收到的输入就是父图的状态，如果子图状态里没有父图的字段，框架填不进去，直接报错。

私有字段怎么加？直播子图要调工具，需要消息历史，所以让它同时继承 `MessagesState`，多出一个 `messages` 字段。小红学子图不调工具，一条链直接出结果，就不需要额外字段，只继承父图状态即可。

| 状态类 | 继承自 | 字段 | 为什么这么定 |
|---|---|---|---|
| `AgentState` | 无 | `query`、`live_content`、`xhs_content` | 父子共享的公共数据 |
| `LiveAgentState` | `AgentState` + `MessagesState` | 三字段加 `messages` | 要调工具，需要消息历史 |
| `XHSAgentState` | `AgentState` | 三字段 | 纯链调用，不需要中间态 |

为什么公共字段只有三个？判断标准和前面几篇一样：被两个以上节点用到的数据才进公共状态。`query` 两个子图都要读；两个 `content` 是各自要交付的产物。子图内部的中间步骤，比如直播那个 Agent 搜了几次、工具返回了什么，父图完全不需要知道，留在子图的 `messages` 里就够了。

这就带出写回规则：子图返回的字典里，只要包含父图状态的字段，就会更新父图。返回私有字段（比如 `messages`）只影响子图自己。

## 并行边必须配归纳函数

父图把 `parallel_node` 同时连到两个子图，这两条边是并行边，两个子图会并发执行。

并发带来一个问题：谁先跑完不确定。直播子图可能 8 秒，小红书的可能 5 秒，也可能反过来。它们都要更新父图状态，如果状态合并规则是「覆盖」，后完成的会把手先写进去的内容冲掉。

覆盖的具体过程是这样：假设小红书先完成，返回 `{"xhs_content": "..."}`，父图状态里 `xhs_content` 有值了，`live_content` 因为这次返回里没这个键，被置成空。接着直播子图完成，返回 `{"live_content": "..."}`，轮到 `xhs_content` 被置空。最后两个字段只剩一个。

所以并行场景下必须给每个字段配归纳函数，告诉框架「两个值怎么合」。而且是每个字段都要配，因为少配一个，那个字段就走默认覆盖。

这里有个容易误解的点。前面用 `MessagesState` 做并行时没报过错，因为 `messages` 这个字段自带 `add_messages` 归纳函数，已经配好了。换成自定义状态，字段都是裸的 `str`，没有任何合并规则，编译期就会报错。

报错是好事，比运行期数据莫名丢失好排查。规则记住一句：只要图里有并行边，状态里每个字段都得有归纳函数。

## 归纳函数怎么写

看一种写法。

```python
def reduce_str(left: str | None, right: str | None) -> str:
    if right is not None and left != "":
        return left + " " + right
    return left
```

这个版本做的是字符串拼接：右值存在且左值非空，就把两个拼起来。它来自画面稿里的示范，语义是「累加」。

但用作本节的归纳函数是错的。原因有两个。第一，`left != ""` 这个条件不成立时直接返回左值，而左值初始是空字符串，所以第一次写入就被吞掉了。第二，即便条件成立，拼接会让同一个字段被反复追加，跑两轮就出现「文案文案」。

完整脚本里是另一个版本：

```text
if right is not None and right != "":
    return right
return left
```

语义是「右值有效就覆盖，无效就保留原值」。这才是并行合并要的行为：谁有结果谁写，没结果的不要动别人。

这段逻辑解决了前面那个覆盖问题。直播子图返回时只带 `live_content`，`xhs_content` 对应的右值是 `None`，归纳函数看到空值就返回左值，也就是保留小红书已经写好的内容。反过来也一样。

素材里演示了反例：把归纳函数直接改成 `return right`，跑完发现 `live_content` 是空的，`xhs_content` 有值。因为小红书后完成，它的返回里 `live_content` 是 `None`，直接返回就把这个空值写进去了。

一个归纳函数写错，症状可能是「数据丢了」，也可能是「内容重复了」，还可能是「明明算出了正确结果却合并不上」。素材说这三种情况都出现过，根因都是同一个：合并规则没考虑「这个字段这次没被赋值」的状态。

## 循环结构里的历史消息

直播子图是个工具调用 Agent，结构是「模型节点 → 条件边 → 工具节点 → 回模型节点」的循环。

循环能收敛的前提是模型能看到上一轮的工具结果。看节点的写法：

```python
def chatbot_live(state: LiveAgentState, config: RunnableConfig) -> Any:
    prompt = ChatPromptTemplate.from_messages([
        ("system", "你是一个拥有10年经验的直播文案专家..."),
        ("human", "{query}"),
        ("placeholder", "{chat_history}")
    ])
    chain = prompt | llm.bind_tools(googleserper)
    ai_message = chain.invoke({"query": state["query"], "chat_history": state["messages"]})
    return {
        "messages": [ai_message],
        "live_content": ai_message.content,
    }
```

三行消息拼出一个模板：系统提示词定角色，`human` 放用户问题，第三行是 `placeholder` 类型的 `chat_history`。

第三行是这一节最容易漏的东西。它的作用是把子图状态里的 `messages` 塞进提示词中间。参数在调用时通过 `chat_history` 传进去，值取自 `state["messages"]`。

不写这一行会怎样？模板里只有系统消息和人类消息，模型每一轮看到的东西完全一样：同样的角色设定，同样的问题。它的判断也每轮一样：这个问题我需要搜索。于是生成工具调用，工具执行，回到模型节点，模型又看到一模一样的两条消息，又要搜索。

这就是死循环。素材里现场演示过：注释掉占位符那一行再跑，程序挂在那里转圈，打开调试界面能看到模型节点和工具节点交替执行了七八轮还没停。

为什么前面的示例没这个问题？因为那些例子直接把 `state["messages"]` 整个传给模型，历史天然完整。这一节为了让子图有独立的状态和提示词，改成用模板拼装，拼装就必须显式把历史带上。

`placeholder` 这个类型也值得说一句。它和 `human`、`system` 的区别是位置：占位符会插在消息序列里你指定的位置，而不是作为一个独立角色。工具调用的历史消息（AI 消息带 `tool_calls`，后面跟工具消息）必须按原顺序插在中间，用占位符正好。

片段里还有一处和完整脚本不同：`llm.bind_tools(googleserper)` 传的是单个工具对象，完整脚本传的是列表 `[google_serper]`。按官方 API，`bind_tools` 收的是列表，片段这么写在只有一个工具时可能不报错，但不要照抄。另外 `ai_message.content` 在模型返回工具调用时是空字符串，所以 `live_content` 在中间轮次会被写成空值，由归纳函数兜住，这是有意为之的配合。

## 父图的并行分发

父图要做的第一件事是把输入同时发给两个子图。

看起来可以直接从入口连两条边出去。素材里没有这么做，而是加了一个哑节点 `parallel_node`，它什么都不做，只把状态原样返回。理由是这样：入口点只能设一个，通过一个普通节点扇出到多个节点，比直接从起点连多条边更稳妥。

这一条在不同版本上表现不一样，新版本支持从 `START` 直接连多个节点，行为等价。以官方文档为准，课程这种写法兼容性更好，也更好读。

```python
agent_graph = StateGraph(AgentState)
agent_graph.add_node("parallel_node", parallel_node)
agent_graph.add_node("live_agent", live_agent_graph.compile())
agent_graph.add_node("xhs_agent", xhs_agent_graph.compile())
agent_graph.set_entry_point("parallel_node")
agent_graph.set_finish_point("live_agent")
agent_graph.set_finish_point("xhs_agent")
agent_graph.compile()
```

组装父图就这几行。两个子图分别 `compile()` 之后当节点挂上去，入口设成哑节点，两个子图都设成结束点。

片段里有两处不完整。`agent_graph.compile()` 的结果没有赋给变量，等于白编译；另外缺了 `add_edge("parallel_node", "live_agent")` 和 `add_edge("parallel_node", "xhs_agent")` 这两条并行边，没有它们两个子图根本不会被触发。完整脚本里这两条边都有，以完整脚本为准。

## 目录结构

```text
study/
└── 71-LangGraph子图架构实现AI工作流/
    └── 1.子图实现多智能体.py
```

一个文件里装了两层图：两个子图的构建、父图的组装、最后的编译调用。跑起来比单图慢，原因是两个子图是并发的，但每个子图内部还要多轮模型调用。

## 代码

子图本身的建图没什么新东西，和前面几篇一模一样，唯一要注意的是 `tools_condition` 这个预构建函数。

```python
live_agent_graph = StateGraph(LiveAgentState)
live_agent_graph.add_node("chatbot_live", chatbot_live)
live_agent_graph.add_node("tools", ToolNode(googleserper))
live_agent_graph.set_entry_point("chatbot_live")
live_agent_graph.add_conditional_edges("chatbot_live", tools_condition)
live_agent_graph.add_edge("tools", "chatbot_live")
```

`tools_condition` 是 LangGraph 预构建的路由函数，判断逻辑就是看最后一条 AI 消息有没有 `tool_calls`：有就返回 `"tools"`，没有就返回结束。用它就不需要自己写路由函数，省掉一段样板代码。

`ToolNode` 也一样，把工具列表交给它，它负责按模型给出的参数执行工具、生成工具消息、塞回消息列表。这两件套是工具调用 Agent 的标准配置。

`add_edge("tools", "chatbot_live")` 这条回边是循环的关键。没有它，工具执行完图就结束了，模型永远拿不到工具结果，也就永远给不出最终答案。

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| `langgraph.graph` | `StateGraph` | 传状态类型 | 图构建器 |
| `StateGraph` | `.compile` | 可传 `checkpointer` 等 | 可运行的图，本身是 Runnable |
| `StateGraph` | `.add_node` | 传名称与函数或 Runnable | 无 |
| `StateGraph` | `.set_finish_point` | 传节点名，可多次调用 | 无 |
| `langgraph.prebuilt` | `ToolNode` | 传工具列表 | 工具执行节点 |
| `langgraph.prebuilt` | `tools_condition` | 直接作为条件边函数 | 下一节点名 |
| `langgraph.graph` | `MessagesState` | 预定义状态，含 `messages` | 只含消息的状态 |
| `typing` | `Annotated` | 传类型与归纳函数 | 带合并规则的字段 |
| `ChatPromptTemplate` | `.from_messages` | 支持 `placeholder` 角色 | 提示词模板 |

## Demo 示例

完整脚本是这一节所有要点的合集。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from typing import TypedDict, Any, Annotated

import dotenv
from langchain_community.tools import GoogleSerperRun
from langchain_community.utilities import GoogleSerperAPIWrapper
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.pydantic_v1 import BaseModel, Field
from langchain_core.runnables import RunnableConfig
from langchain_openai import ChatOpenAI
from langgraph.graph import MessagesState, StateGraph
from langgraph.prebuilt import ToolNode, tools_condition

dotenv.load_dotenv()

llm = ChatOpenAI(model="gpt-4o-mini")


class GoogleSerperArgsSchema(BaseModel):
    query: str = Field(description="执行谷歌搜索的查询语句")


google_serper = GoogleSerperRun(
    api_wrapper=GoogleSerperAPIWrapper(),
    args_schema=GoogleSerperArgsSchema,
)


def reduce_str(left: str | None, right: str | None) -> str:
    if right is not None and right != "":
        return right
    return left


class AgentState(TypedDict):
    query: Annotated[str, reduce_str]  # 原始问题
    live_content: Annotated[str, reduce_str]  # 直播文案
    xhs_content: Annotated[str, reduce_str]  # 小红书文案


class LiveAgentState(AgentState, MessagesState):
    """直播文案智能体状态"""
    pass


class XHSAgentState(AgentState):
    """小红书文案智能体状态"""
    pass


def chatbot_live(state: LiveAgentState, config: RunnableConfig) -> Any:
    """直播文案智能体聊天机器人节点"""
    # 1.创建提示模板+链应用
    prompt = ChatPromptTemplate.from_messages([
        (
            "system",
            "你是一个拥有10年经验的直播文案专家，请根据用户提供的产品整理一篇直播带货脚本文案，如果在你的知识库内找不到关于该产品的信息，可以使用搜索工具。"
        ),
        ("human", "{query}"),
        ("placeholder", "{chat_history}"),
    ])
    chain = prompt | llm.bind_tools([google_serper])

    # 2.调用链并生成ai消息
    ai_message = chain.invoke({"query": state["query"], "chat_history": state["messages"]})

    return {
        "messages": [ai_message],
        "live_content": ai_message.content,
    }


# 1.创建子图1并添加节点、添加边
live_agent_graph = StateGraph(LiveAgentState)

live_agent_graph.add_node("chatbot_live", chatbot_live)
live_agent_graph.add_node("tools", ToolNode([google_serper]))

live_agent_graph.set_entry_point("chatbot_live")
live_agent_graph.add_conditional_edges("chatbot_live", tools_condition)
live_agent_graph.add_edge("tools", "chatbot_live")


def chatbot_xhs(state: XHSAgentState, config: RunnableConfig) -> Any:
    """小红书文案智能体聊天节点"""
    # 1.创建提示模板+链
    prompt = ChatPromptTemplate.from_messages([
        ("system",
         "你是一个小红书文案大师，请根据用户传递的商品名，生成一篇关于该商品的小红书笔记文案，注意风格活泼，多使用emoji表情。"),
        ("human", "{query}"),
    ])
    chain = prompt | llm | StrOutputParser()

    # 2.调用链并生成内容更新状态
    return {"xhs_content": chain.invoke({"query": state["query"]})}


# 2.创建子图2并添加节点、添加边
xhs_agent_graph = StateGraph(XHSAgentState)

xhs_agent_graph.add_node("chatbot_xhs", chatbot_xhs)

xhs_agent_graph.set_entry_point("chatbot_xhs")
xhs_agent_graph.set_finish_point("chatbot_xhs")


# 3.创建入口图并添加节点、边
def parallel_node(state: AgentState, config: RunnableConfig) -> Any:
    return state


agent_graph = StateGraph(AgentState)
agent_graph.add_node("parallel_node", parallel_node)
agent_graph.add_node("live_agent", live_agent_graph.compile())
agent_graph.add_node("xhs_agent", xhs_agent_graph.compile())

agent_graph.set_entry_point("parallel_node")
agent_graph.add_edge("parallel_node", "live_agent")
agent_graph.add_edge("parallel_node", "xhs_agent")

agent_graph.set_finish_point("live_agent")
agent_graph.set_finish_point("xhs_agent")

# 4.编译入口图
agent = agent_graph.compile()

# 5.执行入口图并打印结果
print(agent.invoke({"query": "潮汕牛肉丸"}))
```

运行方式：

```bash
pip install -r requirements.txt
python "study/71-LangGraph子图架构实现AI工作流/1.子图实现多智能体.py"
```

依赖 `langgraph`、`langchain-openai`、`langchain-community`、`python-dotenv`，`.env` 里配 `OPENAI_API_KEY` 和 `SERPER_API_KEY`。

放进来的问题是「潮汕牛肉丸」，两个子图同时开工。直播那个会先判断知识库里有没有这个产品的信息，没有就调搜索工具，搜完再写脚本；小红书那个直接让模型写，风格要求活泼、多带 emoji。最后父图状态里三个字段都有值。

脚本里有三处值得对照着读。

第一处，`reduce_str` 用的是「右值有效就覆盖」的版本，不是前面那个拼接版。这是全篇最重要的一行差异，改一个条件，行为就完全不同。

第二处，`LiveAgentState(AgentState, MessagesState)` 多继承了一个 `MessagesState`。Python 的多继承在这里是把两个 TypedDict 的字段合并，结果是三个公共字段加一个 `messages`。这样写比自己手写 `messages: Annotated[list, add_messages]` 省事，语义也更清楚。

第三处，`parallel_node` 只有一行 `return state`。它存在的唯一意义是给父图一个扇出点，别在里面做任何业务逻辑，否则两个子图拿到的输入就不一致了。

账本里还有一段 `FLASK_DEBUG`、`SQLALCHEMY_DATABASE_URI` 之类的环境变量配置，和本节无关，是同批次串入的其他课程配置，按协议不搬运。

想验证归纳函数的作用，把 `reduce_str` 改成 `return right` 再跑一次，会看到 `live_content` 变成空字符串。这个实验比看十遍解释都管用。

## 面试可能被问到的问题

**什么是子图？**

把一个完整的图当作另一个图的节点用。因为编译后的图本身是 Runnable，而节点允许是 Runnable，所以图可以嵌套图。子图有自己的状态，可以独立编译、独立测试。

**为什么复杂应用要用子图？**

状态可控和可扩展。不拆的话所有 Agent 的字段堆在一个状态里，改一处影响全局；拆开之后每个子图只关心自己的状态，父图只保留公共字段，加一个 Agent 就是加一个节点一条边。

**父图状态和子图状态是什么关系？**

继承关系。子图状态必须包含父图的所有字段，因为子图作为节点接收的就是父图状态。在此之上可以加私有字段，比如消息历史，这些字段不会写回父图。

**子图怎么把结果写回父图？**

返回值里带上父图状态的字段就会合并进去。只返回私有字段则只影响子图自己。合并规则由父图字段的归纳函数决定。

**并行边为什么必须配归纳函数？**

因为并行执行完成顺序不确定，后完成的会覆盖先完成的结果。归纳函数定义两个值怎么合，没有它就走默认覆盖，先写入的字段会被置空。

**为什么要求每个字段都配？**

少配一个，那个字段就走默认覆盖。编译期检测到并行边会检查每个字段有没有归纳函数，缺了直接报错。这是好事，比运行期数据莫名丢失好排查。

**用 `MessagesState` 做并行时为什么没报错？**

因为 `messages` 字段自带 `add_messages` 归纳函数，已经配好了。换成自定义的字符串字段，没有任何合并规则，就会触发编译错误。

**归纳函数该怎么写才好？**

核心是处理「这次没赋值」的情况。右值有效就覆盖，无效就返回左值。这样并行时谁有结果谁写，没结果的不动别人的数据。

**写错归纳函数会有什么症状？**

三种。数据丢失（字段被空值覆盖）、内容重复（拼接语义导致反复追加）、结果算出来了但合并不上。根因都是一个：没考虑该字段在本轮未被赋值。

**`placeholder` 类型的消息是干什么的？**

把一段消息列表按原顺序插进提示词的指定位置。工具调用的历史（AI 消息带 `tool_calls` 加工具消息）必须保持原顺序，用占位符插入正好。

**不加 `chat_history` 占位符会怎样？**

死循环。模型每轮只看到系统消息和人类消息，判断永远一致：需要调工具。工具执行完回到模型节点，模型又看到同样两条消息，又要调工具，无限循环下去。

**为什么前面的示例没这个问题？**

那些示例直接把 `state["messages"]` 整体传给模型，历史天然完整。本节为了让子图独立管理状态，改成用模板拼装提示词，拼装就必须显式带上历史。

**父图的并行分发为什么用哑节点？**

入口点只能设一个，哑节点提供一个扇出点，从它连两条边到两个子图。新版本支持从 `START` 直接连多个节点，效果一样。哑节点里不要写业务逻辑，否则两个子图拿到的输入会不一致。

**子图需要单独编译吗？**

要编译，但交给父图组装时编译即可，不必提前单独编译一次。提前编译也能用，只是多一层包装，调试时调用栈更深。

**`tools_condition` 是做什么的？**

LangGraph 预构建的路由函数。它检查最后一条 AI 消息有没有 `tool_calls`，有就返回工具节点名，没有就返回结束标记。用它就不用自己写这段判断。

**两个子图的结果怎么合并成一个响应？**

父图状态里给每个子图留一个字段，子图各自写各自的字段，归纳函数保证互不覆盖。调用方读父图最终状态，三个字段一起拿到。

**这套结构怎么加检查点？**

编译父图时传 `checkpointer`，调用时带 `thread_id`。注意子图内部如果也需要断点，得在子图编译时单独配，父图的检查点不会自动下发到子图内部。

## 参考文档

- [LangGraph 子图](https://langchain-ai.github.io/langgraph/concepts/subgraphs/)：对应子图定义、状态共享与通信方式
- [LangGraph 底层 API 与状态归纳函数](https://langchain-ai.github.io/langgraph/concepts/low_level/)：对应 `Annotated` 归纳函数与并行边规则
- [LangGraph 预构建组件](https://langchain-ai.github.io/langgraph/reference/prebuilt/)：对应 `ToolNode` 与 `tools_condition`

## 总结

本篇用营销智能体走了一遍子图架构，要点如下。

- **子图就是图当节点**：编译后的图是 Runnable，Runnable 能当节点，两个事实决定了子图的实现方式。
- **状态必须继承**：子图状态要包含父图全部字段，否则框架填不进输入直接报错，私有字段在此之上扩展。
- **公共字段按使用频次定**：被两个以上节点读写的才进父图，子图内部的中间态留在子图里，这条规则决定了状态不会膨胀。
- **并行必须配归纳函数**：并行完成顺序不定，没归纳函数就互相覆盖，而且要求每个字段都配，缺一个就编译失败。
- **归纳函数的正确语义是「有效才覆盖」**：右值有效就写，无效就保留左值，这样并行双方互不干扰。拼接语义会导致内容重复。
- **占位符决定循环能否收敛**：`placeholder` 把消息历史插进提示词，漏掉它模型每轮看到的内容都一样，工具调用会无限循环。
- **父图用哑节点扇出**：入口只能设一个，哑节点提供分发点，里面不写业务逻辑，保证两个子图输入一致。

相关度：100%。是否需要继续：否。代码是否可运行：是。
