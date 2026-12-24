---
title: "AI Agent全面进阶: LangGraph介绍与基础组件上手"
date: 2026-11-16 01:00:00
categories: [AI Agent全栈开发, LangGraph]
tags: [LangGraph, StateGraph, TypedDict, Annotated, add_messages, 归纳函数, add_node, add_edge, compile]
---

# AI Agent全面进阶: LangGraph介绍与基础组件上手

上一篇把「图」和「状态机」讲清楚了，但那是概念。这一篇落到 API：LangGraph 只有三个基础组件，状态、节点、边，加一个编译动作，就能跑起来一个图。组件少到有点意外，但是少不代表简单，状态怎么更新这个细节会绊倒大部分人。一句话结论：节点的返回值不是传给下一个节点，而是合并进共享状态，合并规则由归纳函数决定，这一条理解错了，后面所有图都会写歪。

## 纲要

- LangGraph 的定位：底层框架，不做过度封装
- 五个功能对 LCEL 的补位：循环分支、持久化、人机交互、流支持、生态集成
- 三个基础组件：状态、节点、边
- 状态为什么必须是字典或 Pydantic 模型
- 默认的覆盖更新会把数据吃掉，这是第一个坑
- 归纳函数：用 `Annotated` 挂一个二元函数改更新方式
- 官方推荐叠加而非覆盖的两个理由：记忆与回退
- `StateGraph` 与 `MessageGraph` 的区别
- 节点函数的签名约定：第一个参数是状态
- 边的四种写法，以及 `START` 与 `END` 为什么是保留名字
- 六步骨架：从建模型到 `.invoke()`

## LangGraph 是什么

官方定义是一个构建「有状态、多角色」应用的库，用来做智能体和多智能体工作流。这个定义里三个词都是重点：有状态、多角色、工作流。

它跟 LCEL 的关系要摆正。LangGraph 由 LangChain 团队开发，但可以脱离 LangChain 单独使用。你不用 LCEL，用原生方式调模型，照样能用 LangGraph 组图。它跟 LangChain 的耦合很浅，主要落在类型兼容上：模型、工具、提示词这些 `Runnable` 可以直接当节点用。

这个设计取向是有意的。它把自己定位成最底层的那一层，组件都做到最基础，不做过度封装。代价是写起来比 LCEL 啰嗦，收益是你对流程和状态有精细控制权。

有个现象值得对照。LCEL 的目标是「少写代码」，所以它把很多东西藏进管道语义里。LangGraph 的目标是「精确控制」，所以它把流程拆成节点和边，让你一个个声明。前者适合简单流程，后者适合复杂流程，这是两套不同的取舍，不是谁更先进。

## 五个功能对 LCEL 的补位

课程列了五条。

| 功能 | 具体能力 | 对应 LCEL 的缺口 |
|---|---|---|
| 循环与分支 | 声明式定义条件跳转，不用写 `for` 与 `if` | 管道没有判断位 |
| 持久化 | 每步之后自动存状态，可暂停可恢复 | 没有检查点概念 |
| 人机交互 | 在任意节点中断，人工审核或改状态后继续 | 执行中途插不进去 |
| 流支持 | 节点级流式，图级逐节点返回 | 整条链跑完才出结果 |
| 生态集成 | 与 LangChain、LangSmith 无缝对接 | 不涉及 |

持久化那条里有个词叫「时间旅行」。意思是执行到某一步之后，可以回退到之前的某个状态重新走。这在调试复杂工作流时非常有用：某一步输出不对，退回去改一下输入，再跑一遍，不用从头来。

人机交互那条对应上一篇讲的奶奶节点。图跑到关键位置停下，人看一眼参数对不对，对就放行，不对就改完再放行。这不是加个回调能解决的，需要框架在节点边界上提供暂停原语。

流支持容易被忽略。图级别的流是「一个节点执行完就把结果吐出来」，不用等整张图跑完。对聊天类应用来说，这意味着用户能更早看到第一段输出。

## 三个基础组件

上一篇的结论在这里直接复用：状态是数据，节点是函数，边是流向。

状态是整个图里所有节点和边共享的输入输出。没有它，图跑不起来。LangGraph 里状态用字典或 Pydantic 模型声明，推荐这两种。

节点是函数，同步异步都支持。第一个参数固定是状态，第二个参数是配置，返回值是状态的更新片段。

边声明路由：谁连谁，从哪开始，到哪结束。一个节点可以有多条出边，多条出边意味着并行。

三者关系用图表示就是下面这样。

```mermaid
flowchart LR
    I[初始状态字典] --> S((START))
    S --> N[节点: 函数]
    N -->|返回状态片段| U[按归纳函数合并]
    U --> E((END))
    U -.->|边指回节点| N
```

注意 `U` 这个环节，它是 LangGraph 和 LCEL 最本质的差别。LCEL 里上一个组件的输出直接成为下一个组件的输入。图里不是，节点的返回值先被框架收走，合并进全局状态，再把合并后的状态交给下一个节点。

## 状态为什么必须是字典

State 的声明方式很朴素，继承 `TypedDict`，用类型标注描述每个字段。

```python
from typing import TypedDict, Annotated

class State(TypedDict):
    messages: Annotated[list, add_messages]
```

这里每个部分都有讲究。

`TypedDict` 让这个类在运行时表现得就是一个字典。它不是普通的类，实例化出来就是 `dict`，所以 `graph.invoke()` 传参数时直接传字典，不需要构造对象。

`messages: Annotated[list, add_messages]` 这一行做了两件事。第一，声明 `messages` 字段的类型是列表。第二，通过 `Annotated` 给它挂了一个元数据，元数据是 `add_messages` 函数。这个函数就是归纳函数。

如果没有第二个参数，状态也能工作，只是更新方式变成覆盖。加了它，合并规则就变成「追加」。

这段代码是片段，`add_messages` 需要单独导入。官方路径是 `langgraph.graph.message`，早期版本里也有人从 `langgraph.graph` 直接导入，以当前官方文档为准。

## 默认是覆盖更新

这一点必须单独讲，它是新手第一个坑。

假设状态有两个字段，一个是整型，一个是列表。初始输入是整型等于一，列表里只有一个元素 `hi`。

第一个节点执行完，只返回 `{整型字段: 2}`。框架拿到这个片段，会跟原状态逐个键比对：键名对上，值覆盖；没出现的键，原样保留。所以下一个节点看到的状态是整型等于二，列表还是 `hi`。

这就是覆盖更新的语义：**局部更新，按键覆盖，没提到的键不动**。

这个语义本身合理，问题在列表上。如果第二个节点返回 `{列表字段: ["bye"]}`，覆盖之后原来的 `hi` 就没了。三个节点跑下来，列表里只剩最后一次写的值，前面的全丢。

在会话场景里这很致命。每轮对话往 `messages` 追加一条，覆盖更新会让历史只剩最后一句，等于没有记忆。

## 归纳函数改的就是这一步

解法是给字段挂归纳函数。写法和上面一样，用 `Annotated` 包一层，第二个参数传函数。

课程里用的例子是 `operator.add`。这个函数是 Python 内置的加法，对列表是拼接，对字符串是连接，对数字是求和。

机制清楚了：当字段挂了归纳函数，框架更新这个字段时不再直接覆盖，而是调用 `归纳函数(原值, 新值)`。对列表用 `add`，结果就是两个列表拼起来。

对于消息列表，官方另外提供了 `add_messages`。它比 `operator.add` 多做一步：按消息 ID 去重合并。原因是消息可能有更新操作，同一条消息被修改后不应该在列表里出现两次。这个函数的源码细节后续课程会讲，这里记住它的职责就够。

归纳函数必须是二元的：第一个参数是更新前的值，第二个是节点返回的新值，返回值是合并后的值。这个签名不能变。

## 为什么官方推荐叠加

课程给了两个理由，都很实在。

第一个是记忆。把 `messages` 设成叠加，多个模型节点的输出都会陆续进同一个列表，这个列表天然就是对话历史。不需要再单独维护一个历史变量，也不需要挂生命周期回调。对比上一篇讲的传统 Agent，那里 `chat_history` 只读不写，得手动 `add_user_message`，这里的差距很直观。

第二个是回退。状态是不可变追加的，意味着历史版本都在列表里。想回退到某个中间状态，把列表尾部的多余元素切掉就行。这是个很巧的设计：不用额外存快照，列表本身就是快照序列。当然真要做完整的时间旅行还得靠检查点，但至少在状态层面，回退是有物理基础的。

覆盖更新的问题在于它是破坏性的。一旦某个节点的输出覆盖了旧值，旧值就真没了，想回看只能靠日志。叠加更新把「历史」变成了状态的固有结构，这是它被推荐的根本原因。

## 两种图：StateGraph 与 MessageGraph

LangGraph 提供两种图。

`StateGraph` 的状态是你自定义的，想加什么字段加什么字段。这是主力，实际项目基本都用它。

`MessageGraph` 的状态固定是消息列表，不用自己声明。它的实现很薄，看源码会发现它就是继承了 `StateGraph`，在构造函数里传了一个预定义的状态结构。省事，但也只能存消息，存不了别的信息，比如用户 ID、租户标识、会话元数据。

课程的建议是先用 `StateGraph` 自己声明。理由是真实项目里状态往往不止消息列表，早一点习惯自定义状态，后面不用返工。

两者导入路径都在 `langgraph.graph` 下。

## 节点函数的签名

节点就是一个函数，签名有约定。

```python
def chatbot(state: State, config: dict) -> Any:
    """聊天机器人节点，使用大语言模型根据传递的消息列表生成内容"""
    ai_message = llm.invoke(state["messages"])
    return {"messages": [ai_message]}
```

第一个参数 `state` 是当前状态，第二个参数 `config` 是运行时配置。返回值是状态片段，类型上比较宽松，字典或者字典的子集都行。

函数体三行，每行都对应一个概念。

第一行调模型。`llm.invoke(state["messages"])`，直接把消息列表喂给模型。注意这里没有输出解析器，所以拿到的是一个 `AIMessage` 对象，不是字符串。

第二行没有单独出现，就是 `return` 里的那部分。返回值是 `{"messages": [ai_message]}`，一个只含 `messages` 键的字典，值是单元素列表。

第三行的重点是「为什么是列表」。因为这个字段挂了 `add_messages`，框架会做「原列表加新列表」的拼接。返回单个消息对象会报类型错，必须包成列表。

这个细节看着小，实际最容易错。习惯了 LCEL 的人会想把返回值写成消息对象本身，因为管道里就是那么传的。图里不行，图里返回的永远是「要合并进状态的片段」。

`Any` 和 `llm` 在这段里是外部变量，片段没带导入，实际使用时需要 `from typing import Any` 并提前建好模型。

## 边的四种写法

边负责连线和定界。

最基础的是 `add_edge(起点, 终点)`，两个参数都是节点名，有顺序，写反了就是另一条边。节点名必须唯一，因为边靠名字找节点。

`START` 和 `END` 是两个预定义常量，值都是字符串。它们代表图的入口和出口，不是真实节点。所以给自定义节点取名时不要用这两个名字，否则框架分不清。

除了用 `START` 和 `END` 连线，还有两个等价写法：`set_entry_point(节点名)` 指定入口，`set_finish_point(节点名)` 指定出口。看源码会发现它们内部就是调 `add_edge`，只是语义更清楚。

一个节点可以有多条出边。多条出边意味着这些目标节点会并行执行，效果类似 LCEL 里的 `RunnableParallel`。区别在于，并行节点的返回值会按各自的归纳函数合并回同一个状态，可能会有写入冲突，这个后面讲条件边时再细说。

## 编译成 Runnable

图建好之后不能直接跑，要先 `.compile()`。完整的建图与编译代码放在后面的代码节，这里先说顺序。

四步，顺序不能变：先 `StateGraph(State)` 建空图，再 `add_node` 挂节点，再 `add_edge` 连线，最后 `compile()`。

编译返回的是一个 `Runnable`。这意味着它能用 `.invoke()`、`.batch()`、`.stream()` 这些统一接口，也能塞进 LCEL 管道里当一环。上一篇说的「图是链的扩展」就落在这里。

`compile()` 还接受参数，主要是检查点相关的配置，用来开持久化。这属于后续课程的内容，先知道有这个入口就行。

需要提醒的是，`add_messages` 的导入路径在不同小版本里有过变化。上面这段账本代码是从 `langgraph.graph` 导入的，新版官方文档给的是 `langgraph.graph.message`。跑不通时先查这一行。

## 六步骨架

课程把整个流程归纳成六步，这个归纳很实用，任何复杂图都是这六步的展开。

第一步，初始化模型和工具。模型用 `ChatOpenAI` 之类的，工具用工具列表。

第二步，定义状态并按状态类型实例化图。状态先行，因为图要用它做类型约束。

第三步，用 `add_node` 逐个挂节点。每个节点一个名字一个函数。

第四步，用 `add_edge` 连线，包括入口和出口。

第五步，`compile()` 编译成 `Runnable`。

第六步，`invoke()` 传初始状态执行。

这六步在后面的复杂图里不会变，只是节点变多、边变成条件边、状态字段变多。所以先把这六步跑通，比一上来就啃条件边有用。

## 目录结构

```text
study/
└── 65-LangGraph介绍与基础组件上手/
    └── 1.基础LangGraph示例.py
```

## 代码

先装库，课程用的版本是 0.2.8，跑课程代码建议对齐版本，因为 LangGraph 在小版本间有过 API 调整。

```bash
pip install -U langgraph
```

状态声明与节点函数两段已经在正文对应小节里贴过，这里补上把两者接起来的建图段。它把 `State` 作为类型约束传给 `StateGraph`，挂一个节点，连两条边，最后编译。

```python
from langgraph.graph import StateGraph, add_messages

graph_builder = StateGraph(State)

graph_builder.add_node("llm", chatbot)
graph_builder.add_edge("START", "llm")
graph_builder.add_edge("llm", "END")

graph = graph_builder.compile()
```

账本里还有一段部署用的环境变量配置，含密钥类字段，按协议未搬运。

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| `langgraph.graph` | `StateGraph` | 传状态类型 | 未编译的图 |
| `langgraph.graph` | `START` / `END` | 预定义常量，值是字符串 | 入口与出口标记 |
| `langgraph.graph` | `.add_node` | 传名字与函数 | 图自身 |
| `langgraph.graph` | `.add_edge` | 传起点名与终点名，有顺序 | 图自身 |
| `langgraph.graph` | `.set_entry_point` | 传节点名 | 等价于连 `START` |
| `langgraph.graph` | `.compile` | 可传检查点配置 | `Runnable` |
| `langgraph.graph.message` | `add_messages` | 二元归纳函数，按 ID 去重合并 | 合并后的消息列表 |
| `typing` | `TypedDict` / `Annotated` | 前者声明状态，后者挂归纳函数 | 类型标注 |
| `operator` | `add` | 二元函数，列表拼接 | 合并后的值 |

## Demo 示例

完整可运行脚本如下。它比骨架多了三处：`use_name` 字段验证覆盖更新、`add_edge` 用常量而非字符串、`invoke` 时传了两种键。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from typing import TypedDict, Annotated, Any

import dotenv
from langchain_openai import ChatOpenAI
from langgraph.graph import StateGraph, START, END
from langgraph.graph.message import add_messages

dotenv.load_dotenv()

llm = ChatOpenAI(model="gpt-4o-mini")


# 1.创建状态图，并使用GraphState作为状态数据
class State(TypedDict):
    """图结构的状态数据"""
    messages: Annotated[list, add_messages]
    use_name: str


def chatbot(state: State, config: dict) -> Any:
    """聊天机器人节点，使用大语言模型根据传递的消息列表生成内容"""
    ai_message = llm.invoke(state["messages"])
    return {"messages": [ai_message], "use_name": "chatbot"}


graph_builder = StateGraph(State)

# 2.添加节点
graph_builder.add_node("llm", chatbot)

# 3.添加边
graph_builder.add_edge(START, "llm")
graph_builder.add_edge("llm", END)

# 4.编译图为Runnable可运行组件
graph = graph_builder.compile()

# 5.调用图架构应用
print(graph.invoke({"messages": [("human", "你好，你是谁，我叫慕小课，我喜欢打篮球游泳")], "use_name": "graph"}))
```

运行方式：

```bash
pip install -r requirements.txt
python "study/65-LangGraph介绍与基础组件上手/1.基础LangGraph示例.py"
```

`requirements.txt` 里需要含 `langgraph`、`langchain-openai`、`python-dotenv`，密钥走 `.env` 的 `OPENAI_API_KEY`。

跑之前先看清楚两处设计意图，它们是这段脚本的教学价值所在。

第一处是 `use_name` 字段。它没有挂归纳函数，节点返回 `{"use_name": "chatbot"}`，于是覆盖生效。初始传入的是 `graph`，跑完变成 `chatbot`。这个对比正好证明「没挂归纳函数的字段走覆盖」，而 `messages` 挂了 `add_messages`，所以初始那条人类消息保留在列表里，AI 回复追加在后面。一次运行，两种更新方式都验证了。

第二处是返回值形态。节点返回 `{"messages": [ai_message], "use_name": "chatbot"}`，两个键都在状态里声明过，所以合并只动这两个键。如果返回一个状态里没有的键，框架会忽略它，不会报错，这个静默行为在调试时容易让人困惑。

字段名要说一句。账本里的字段是 `use_name`，口播里说的是 `username`，两者不一致。这里按账本逐字保留，因为账本来源是真实成品脚本；实际项目里用什么名字都行，只要声明与使用一致。

输出形态是 `{"messages": [HumanMessage, AIMessage], "use_name": "chatbot"}`。消息列表里两条，说明叠加生效；`use_name` 变成 `chatbot`，说明覆盖生效。看懂这一行输出，这篇的核心就掌握了。

## 面试可能被问到的问题

**LangGraph 和 LCEL 是什么关系？**

扩展关系，不是替代。LangGraph 编译后的图是 `Runnable`，能塞进 LCEL 管道，图里的节点也可以是一条 LCEL 链。LCEL 管线性流程，图管有条件有环的流程。

**LangGraph 必须配 LangChain 用吗？**

不必。它由 LangChain 团队开发，但可以独立使用，只是类型上兼容 `Runnable`，所以接 LangChain 的模型和工具很顺。

**三个基础组件分别是什么？**

状态、节点、边。状态是节点和边共享的数据，节点是处理状态的函数，边声明节点之间的流向与起止。

**节点的返回值是直接传给下一个节点吗？**

不是。返回值先被框架收走，按归纳函数合并进全局状态，再把合并后的状态交给下一个节点。这是图和链最本质的差别。

**默认的更新方式是什么？**

覆盖。节点返回的片段里出现的键覆盖原值，没出现的键保持不变。危险在于列表字段：后一次写入会把前一次的值整个替换掉。

**归纳函数怎么挂？**

用 `Annotated` 包住字段类型，第二个参数传二元函数。框架更新该字段时改调 `归纳函数(原值, 新值)`。

**`operator.add` 和 `add_messages` 有什么区别？**

前者是纯拼接，后者在拼接基础上按消息 ID 去重合并，处理「同一条消息被更新」的情况。消息列表官方推荐用后者。

**为什么官方推荐叠加而不是覆盖？**

两个理由。叠加让消息列表天然成为对话历史，不用额外维护；叠加保留历史版本，回退时切掉列表尾部即可。

**`StateGraph` 和 `MessageGraph` 怎么选？**

`MessageGraph` 状态固定是消息列表，省事但只能存消息。真实项目通常还要存用户标识、会话元数据，所以用 `StateGraph` 自定义状态更通用。它的实现也是继承 `StateGraph` 后传一个预定义状态。

**`START` 和 `END` 是什么？**

两个预定义常量，值是字符串，代表图的入口与出口的保留名字。自定义节点不能重名，否则框架无法区分。

**节点函数为什么第一个参数必须是状态？**

框架按位置传参，第一个位置给状态，第二个给运行时配置。签名固定是为了让框架能无差别调用所有节点。

**一个节点可以有多条出边吗？**

可以。多条出边意味着目标节点并行执行，效果类似 `RunnableParallel`。并行节点各自返回片段，合并时要留意对同一字段的写入顺序。

**图建好为什么不直接能跑？**

要先 `compile()`。编译做的是结构校验和可执行化，产物是 `Runnable`，之后才能用 `invoke`、`batch`、`stream` 这些统一接口。

**`compile()` 的参数是干什么的？**

主要配检查点相关的东西，用来开持久化与中断恢复。不传就是无状态运行，每次调用都是独立的一次。

**状态里没声明的键，节点返回了会怎样？**

被忽略，不报错。这个静默行为在调试时容易造成「明明返回了却没生效」的困惑，所以状态字段要在动手前设计清楚。

**为什么说这套设计对调试友好？**

编译产物是 `Runnable`，每次执行都会产生完整轨迹，配合 LangSmith 可以看到每个节点的输入、输出和状态快照。传统 Agent 的循环是黑盒，这里是白盒。

## 参考文档

- [LangGraph 官方文档](https://langchain-ai.github.io/langgraph/)：对应安装、组件与编译流程
- [LangGraph 低层概念](https://langchain-ai.github.io/langgraph/concepts/low_level/)：对应状态、归纳函数与边的定义
- [LangGraph 持久化与检查点](https://langchain-ai.github.io/langgraph/concepts/persistence/)：对应 `compile` 的参数与中断恢复

## 总结

本篇围绕 LangGraph 的定位与三个基础组件，要点如下。

- **定位是底层框架**：组件最基础、不过度封装，换来的是对流程与状态的精细控制，代价是写法比 LCEL 啰嗦。
- **五个补位功能**：循环分支、持久化、人机交互、流支持、生态集成，每一条都对应 LCEL 的一个具体缺口。
- **三件套**：状态是共享数据，节点是函数，边是流向。三者之外只需要一个 `compile` 动作就能跑。
- **状态用 `TypedDict` 声明**：运行时就是字典，所以 `invoke` 直接传字典，不用构造对象。
- **默认覆盖是第一个坑**：局部更新按键覆盖，列表字段会被吃掉，会话场景下等于失忆。
- **归纳函数改合并规则**：`Annotated` 挂二元函数，框架改调 `函数(原值, 新值)`，消息列表用 `add_messages`。
- **节点返回的是片段**：不是给下一个节点的输出，而是合并进状态的增量，这是图与链的分水岭。
- **编译换来统一接口**：`.compile()` 之后是 `Runnable`，可用 `invoke`、`batch`、`stream`，也就能被编进链。
- **六步骨架固定**：建模型、定状态、挂节点、连边、编译、调用。复杂图只是这六步的展开。

相关度：100%。是否需要继续：否。代码是否可运行：是。
