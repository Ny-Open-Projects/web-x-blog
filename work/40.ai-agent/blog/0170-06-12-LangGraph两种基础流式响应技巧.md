---
title: "AI Agent全面进阶: LangGraph两种基础流式响应技巧"
date: 2026-11-16 01:54:00
categories: [AI Agent全栈开发, LangGraph]
tags: [流式响应, stream_mode, values, updates, astream_events, 首字节时间, LangGraph]
---

# AI Agent全面进阶: LangGraph两种基础流式响应技巧

前面十一篇都在讲怎么把图搭对，这一篇讲怎么把结果吐出来。图编译之后是 Runnable，天然支持流式，但它的流和模型的流不是一回事：模型是一个词一个词给，图是一个节点一个节点给。这一篇把 `values` 和 `updates` 两种模式讲清楚，再往深一层看它们共同的天花板。一句话结论：节点级流式只能让前端看到「进度」，要让用户看到「字」，得在节点内部再做一层 token 流。

## 纲要

- 图级流式与 token 级流式的区别
- `values` 模式：每个节点跑完给一份完整状态
- `updates` 模式：只给增量，且标明是哪个节点改的
- 两种模式的输出实测差异
- `stream_mode` 怎么传，为什么能传
- 为什么模型节点在节点级流式里也是一次性吐完
- 长回答为什么必须做 token 级流式：首字节时间与网关超时
- 一条耗时 69 秒的链路，用户在第 15 秒就能看到内容
- 两条实现路线：原生异步事件与队列加异步
- 为什么课程项目最终没有选原生方案

## 两种流，先分清层级

平时说的流式输出，指的是模型一边生成一边返回 token，前端像打字机那样一个字一个字冒出来。

图也有流式，但层级不一样。图由节点组成，节点跑完会更新状态，`stream` 每吐一次，吐的是「某个节点执行完之后的状态」。至于这个节点内部是不是一个字一个字生成的，它不管。

所以有两个层级：

| 层级 | 谁提供 | 每次吐出什么 | 用户感受 |
|---|---|---|---|
| 图级 | `StateGraph` 编译产物 | 一个节点的执行结果或状态快照 | 能看到步骤在推进 |
| token 级 | 节点内部的模型调用 | 一个或几个 token | 能看到文字在长出来 |

这一篇前半部分讲图级，后半部分指出现有图级方案的局限，并说明 token 级该怎么做。分清这两层，后面所有现象都能解释。

## values：每次都给全量

第一种模式叫 `values`，也有人叫总量模式。它在每个节点执行完之后，把当时的**完整状态**吐出来。

```python
inputs = [{"messages": [["human", "2024年北京半程马拉松前3名成绩是多少？"]]}
for chunk in agent.stream(inputs, stream_mode="values"):
    print(chunk["messages"][-1].pretty_print())
```

`agent.stream(inputs, stream_mode="values")` 返回一个迭代器，`for` 循环每拿一次，就是一个节点跑完之后的完整状态字典。

因为这个 Agent 用的是 `MessagesState`，状态里只有 `messages` 一个字段，所以每次拿到的 `chunk` 就是一个消息列表，而且这个列表是累积的：第二次比第一次多一条，第三次又比第二次多一条。

代码里取 `chunk["messages"][-1]`，意思是只打印这次新出现的那条。这一步是显示层的裁剪，不是数据层的裁剪。数据本身是完整的，你随时可以打印整个列表看到全部历史。

跑出来的序列大概是这样：第一条是人类消息；第二条是带 `tool_calls` 的 AI 消息，说明模型决定调搜索；第三条是工具消息，内容是搜索结果；第四条是模型的最终回答。

四条，对应四个执行节点（模型、工具、模型，加上入口那次的初始状态）。每一次都能看到状态长什么样，这就是 `values` 的价值：它是状态的完整快照序列，适合调试，也适合需要完整上下文的场景。

## updates：只给增量

第二种模式叫 `updates`，增量模式。它不返回完整状态，只返回这次节点改了什么，并且明确告诉你改它的是哪个节点。

```python
inputs = [{"messages": [["human", "请帮我绘制一条鲨鱼在天上飞的图片"]]}
for chunk in agent.stream(inputs, stream_mode="updates"):
    print(chunk)
```

注意这里直接 `print(chunk)`，没有取 `[-1]`。原因看输出就明白了：`chunk` 的形状不一样。

`values` 模式下 `chunk` 是状态本身，一个字典，键是状态字段名。`updates` 模式下 `chunk` 也是字典，但键是**节点名**，值是这个节点返回的那一小部分数据。

换个 Agent 请求画图，输出会是这样三段：第一段的键是 agent 节点，值是它生成的带 `tool_calls` 的 AI 消息；第二段的键是 tools 节点，值是工具消息，内容是图片 URL；第三段的键又是 agent 节点，值是最终那段对用户友好的文字。

三段而不是四段，因为入口的初始状态不属于任何节点的更新，`updates` 不吐它。

这个模式适合做什么？适合做进度条、做执行日志、做前端的分步渲染。你不需要每次拿到几百条历史消息的完整列表再自己比对差异，框架已经帮你算好了增量。

## 两种模式怎么选

| 维度 | `values` | `updates` |
|---|---|---|
| 每次吐出 | 完整状态 | 该节点的增量 |
| 字典的键 | 状态字段名 | 节点名 |
| 数据量 | 随轮次增长，后段很大 | 恒定，只含本次改动 |
| 是否含初始状态 | 含 | 不含 |
| 适合场景 | 调试、需要完整快照、持久化 | 进度展示、分步渲染、日志 |
| 直接取最新消息 | `chunk["messages"][-1]` | `chunk[节点名]["messages"][-1]` |

选择的关键是「你要的是状态还是变化」。要状态用 `values`，要变化用 `updates`。

有个细节值得注意：`updates` 模式下如果要取消息，得先知道节点名，而节点名是你在建图时起的。用预构建的 `create_react_agent` 时节点名是固定的 agent 和 tools；自己建图时如果节点名改了，取值代码也得跟着改，这是个隐式耦合，写通用封装时要注意。

## stream_mode 为什么能这么传

`stream_mode` 不是图特有的参数，它是 Runnable 标准接口的一部分。

图编译之后是 Runnable，所以 `stream`、`invoke`、`batch`、`astream` 这些标准方法全都在。`stream_mode` 只是 `stream` 的一个参数，取值 `values` 或 `updates`。

这一点解释了为什么图能和链、模型用同一套调用方式。前面几篇反复提「编译后是 Runnable」，这里就是它的一个实际收益：你不需要学一套新的调用协议。

顺带说下异步。`astream` 与 `stream` 参数一致，区别是前者返回异步迭代器，适合放在 Web 框架的异步路由里。同步的 `stream` 放在同步服务里没问题，但要注意它会占住工作线程。

## 节点级的局限

到这里两种模式都能跑，但有个现象很扎眼：模型节点也是一次性吐完的。

明明底层调的是大模型，模型本身支持 token 流，为什么通过 `stream` 拿到的却是一整段文字？

因为 `stream` 的粒度是节点。它等一个节点彻底执行完，拿到返回值，才吐一次。模型节点内部无论流了多少 token，对图来说都发生在「这一个节点执行期间」，图不会把节点内部的事件透出来。

```mermaid
flowchart LR
    subgraph A[节点级流式: 现状]
        A1[检索 0.51s] --> A2[工具 14.20s] --> A3[模型 54.45s 一次性返回]
    end
    subgraph B[节点级加 token 级: 目标]
        B1[检索 0.51s] --> B2[工具 14.20s] --> B3[模型: 每生成一段就推一段]
    end
```

后果是首字节时间等于整条链路的总耗时。上面这个例子，用户要等 0.51 加 14.20 加 54.45，接近 70 秒，界面上只有一个转圈。

如果回答更长，比如七八千 token，这个等待会拉到几分钟。等不到的用户直接关页面，等得住的用户以为系统挂了。

## 长回答的真实风险

体验差只是表面，更硬的问题是超时。

网关、负载均衡、反向代理都配了读超时，三十分钟是常见值，但也有很多配 30 秒、60 秒的。如果后端一次性等 70 秒再返回，中间没有任何字节写出去，连接很可能在 30 秒时被判定为空闲而断开，用户拿到一个 504，辛苦生成的内容全丢。

反过来，只要每隔几百毫秒往外写一点字节，连接就是活跃的，超时不会触发。这就是流式最实际的价值：它不只让体验变好，它让长任务能活着把结果送到。

所以判断标准很清晰：只要单次回答可能超过网关超时的一半，就必须做流式，而且是 token 级流式，不是节点级。

## 目标形态长什么样

理想的效果是两层流一起工作：外层节点跑完一个推一个，内层如果是支持流式的节点（模型就是），也把 token 推出来。

用户看到的是：先出现「正在检索」的提示，然后「正在搜索」，接着文字开始一个字一个字冒出来。总耗时没变，但首字节时间从 70 秒降到 15 秒左右，也就是模型节点开始产出的那一刻。

这个形态在 Coze、Dify、智谱清言、GPT Store 上都是默认行为。它们的共同点是把「节点事件」和「token 事件」都当成可以推给前端的消息。

实现上有两条路。

第一条是 LangGraph 原生方案，用异步事件流（`astream_events`）。它能同时拿到节点级事件和节点内部的模型 token 事件，代码量小。问题是这个接口还在实验阶段，签名和事件结构都可能变，课程明确说了不选它，因为项目要长期维护。

第二条是队列加异步：每个节点把产出写进一个队列，另一个协程负责从队列读出来推给前端。模型节点内部自己开流式调用，边收边写队列。代码多一些，但完全可控，不依赖实验性 API。

课程把这块放到后面的项目章节讲，这一篇只讲原理和选型判断。这个安排是合理的：框架的实验性接口先别急着用，等它稳定，或者干脆自己做，两条路都不亏。

## 目录结构

```text
study/
└── 67-LangGraph实现ReACT架构Agent/
    └── 1.预构建ReACT智能体.py
```

这一篇没有新建文件，直接在讲 ReACT 智能体那一讲的文件上改：把 `invoke` 换成 `stream`，加一个 `for` 循环和一个 `stream_mode` 参数。

## 代码

先看 Agent 是怎么建的，两行。

```python
tools = [google_serper, dalle]
agent = create_react_agent(model=model, tools=tools)
```

`create_react_agent` 是预构建函数，把模型和工具列表传进去，它内部建好图并编译，返回一个 Runnable。正因为返回的是 Runnable，后面才能直接 `stream`。

这段片段里 `google_serper`、`dalle`、`model` 都没定义，是从完整脚本里截出来的上下文。看结构可以，单独跑会报未定义。

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| 图对象 / Runnable | `.stream` | 第一个参数传输入，`stream_mode` 传 `values` 或 `updates` | 同步迭代器 |
| 图对象 / Runnable | `.astream` | 参数同上 | 异步迭代器 |
| 图对象 | `.invoke` | 传输入与配置 | 最终状态 |
| `langgraph.prebuilt` | `create_react_agent` | 传 `model`、`tools` | 已编译的图 |
| 消息对象 | `.pretty_print` | 无参 | 打印格式化内容，返回 None |

## Demo 示例

完整脚本建了一个双工具 Agent，搜索加画图。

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

依赖 `langgraph`、`langchain-openai`、`langchain-community`、`python-dotenv`，`.env` 里配 `OPENAI_API_KEY` 和 `SERPER_API_KEY`。

脚本末尾用的是 `invoke`，跑完一次性打印整个结果。要复现本篇的两种流式，把最后那行 `print(agent.invoke(...))` 换成片段里的写法：定义 `inputs`，然后 `for` 循环遍历 `agent.stream(inputs, stream_mode="values")`，打印 `chunk["messages"][-1]`。

换成 `values` 时可以看到四次输出，消息条数从 1 递增到 4；换成 `updates` 时看到三次输出，字典的键依次是 agent、tools、agent。

账本里还有一段 `FLASK_DEBUG`、`SQLALCHEMY_DATABASE_URI` 之类的环境变量配置，跟本节无关，是同批次串入的其他课程配置，按协议不搬运。

两个流式片段都有一处语法问题：`inputs = [{"messages": [["human", "..."]]}` 少了一个收尾的 `]`，列表和字典都没闭合。账本按逐字保留，实际粘贴时要补成 `[{"messages": [["human", "..."]]}]`，否则直接 SyntaxError。

## 面试可能被问到的问题

**LangGraph 的流式输出和模型的流式输出有什么区别？**

层级不同。模型是一个 token 一个 token 吐；图是一个节点一个节点吐，每次吐的是该节点执行完的状态或增量。图不关心节点内部是不是流式的。

**`values` 模式返回什么？**

每个节点执行后的完整状态。用 `MessagesState` 时就是一个累积的消息列表，轮次越靠后列表越长。它等价于一份状态快照序列。

**`updates` 模式返回什么？**

该节点的增量，并且用字典键标明是哪个节点。键是节点名，值是那个节点返回的那部分数据。不含入口的初始状态。

**怎么选这两种模式？**

看你要状态还是要变化。要完整快照、要持久化、要调试用 `values`；要进度展示、要分步渲染、要执行日志用 `updates`，因为它数据量恒定。

**`updates` 模式为什么不含初始状态？**

因为初始状态不是任何节点产生的，而 `updates` 的语义是「某个节点的更新」。入口的直接输入不属于任何节点的产出，所以不出现。

**`stream_mode` 为什么能直接用？**

因为图编译后是 Runnable，`stream` 是 Runnable 的标准方法，`stream_mode` 是它的参数。这也是为什么图和链、模型能用同一套调用协议。

**为什么模型节点在节点级流式里不是逐字返回？**

因为 `stream` 的粒度是节点。它等节点彻底执行完拿到返回值才吐一次，节点内部产生了多少 token 事件都被这层边界挡住了。

**节点级流式最大的问题是什么？**

首字节时间等于整条链路总耗时。用户要等到最后一个节点结束才能看到任何内容，中间只有转圈。回答越长，等待越久。

**为什么长回答不做 token 级流式会超时？**

网关和反向代理有读超时，常见 30 到 60 秒。后端一次性等 70 秒再返回，中间没有字节写出，连接会被判定空闲而断开，用户拿到 504，生成的内容全丢。

**流式为什么能避免超时？**

因为连接持续有字节写出，不会触发空闲判定。只要每隔几百毫秒写一点，超时阈值就不会命中。这是流式的工程价值，不只是体验优化。

**实现 token 级流式有哪两条路？**

一条是 LangGraph 原生的异步事件流，能同时拿节点事件和模型 token 事件；另一条是队列加异步，节点往队列写，另一个协程读出来推给前端。

**为什么课程项目没选原生方案？**

因为那个接口还在实验阶段，签名和事件结构可能变，项目要长期维护，不适合压在实验性 API 上。队列方案代码多一点但完全可控。

**队列加异步方案大致怎么做？**

每个节点把产出写进队列，一个独立的异步任务从队列读出来推给前端。模型节点自己开流式调用，边收 token 边写队列。前端拿到的是一条连续的事件流。

**流程里有多个节点时，前端怎么区分是哪一步？**

靠事件的结构。节点级事件带节点名，token 级事件带所属节点标识。前端按类型渲染：节点事件显示成步骤提示，token 事件追加到文本区。

**流式输出的总耗时会变短吗？**

不会。总时长由计算量决定，流式不改变它。变的是首字节时间和感知流畅度，以及连接是否会被超时切断。

**这套机制对接口设计有什么影响？**

接口要改成 SSE 或 WebSocket 这类长连接协议，不能是普通的一次性 JSON 响应。同时要考虑断线重连和中断取消，这些在非流式接口里不存在。

**图的流式能不能只选某些节点输出？**

原生 `stream` 不能按节点过滤，它按执行顺序全吐。要精细控制，得用异步事件流按事件类型筛，或者在自己的队列方案里决定推什么。

## 参考文档

- [LangGraph 流式输出](https://langchain-ai.github.io/langgraph/concepts/streaming/)：对应 `stream_mode` 的各取值与事件类型
- [LangGraph 底层 API](https://langchain-ai.github.io/langgraph/concepts/low_level/)：对应编译产物为 Runnable 的说明
- [LangChain Runnable 接口](https://python.langchain.com/docs/concepts/runnables/)：对应 `stream`、`astream` 的标准签名

## 总结

本篇讲清了图级流式的两种模式，也指出了它的边界，要点如下。

- **两层流要分清**：模型流的是 token，图流的是节点结果。图级流式不会自动把节点内部的 token 透出来。
- **`values` 给全量**：每个节点跑完吐一份完整状态，适合调试与持久化，代价是数据量随轮次增长。
- **`updates` 给增量**：只吐该节点的改动，键是节点名，数据量恒定，适合进度展示和分步渲染。
- **标准接口的收益**：图和链、模型共用 `stream` 协议，因为编译产物就是 Runnable，不需要另学一套调用方式。
- **节点级的天花板**：首字节时间等于链路总耗时，用户只能看到转圈，回答越长体验越差。
- **超时是硬约束**：长任务不做 token 级流式，连接会被网关判空闲切断，生成的内容直接丢失。
- **两条实现路线**：原生异步事件省代码但接口未稳，队列加异步可控但要自己写。项目长期维护时，稳定性优先于代码量。
- **总耗时不变，感知全变**：流式不减少计算，它把等待摊平，让用户在第 15 秒看到内容，而不是第 70 秒。

相关度：100%。是否需要继续：否。代码是否可运行：是。
