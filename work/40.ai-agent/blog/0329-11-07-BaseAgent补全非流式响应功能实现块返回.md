---
title: "AI Agent全面进阶: BaseAgent补全非流式响应功能实现块返回"
date: 2026-11-16 17:48:00
categories: [AI Agent全栈开发, 开放API模块设计与UI界面开发]
tags: [BaseAgent, 非流式响应, 流式响应, invoke, stream, AgentResult, AgentThought, 开放 API]
---

# AI Agent全面进阶: BaseAgent补全非流式响应功能实现块返回

上一讲把开放 API 的鉴权链路补完了：请求头里的秘钥查库、校验激活状态、把归属账号交给后续视图函数。链路是通的，但接口本体还差一块。

这一块是响应形态。平台自己的应用调试页要的是流式，某个节点吐一段内容、大模型吐一个 token 就往前端推一次，页面才能边跑边显示。但开放 API 面对的是另一种调用方：企业里已经有自有系统，它们要接的是问答能力，不是一套事件流协议。这些调用方通常没有 SSE 解析器，也不愿意为了一次问答去写增量拼接、断线重连、心跳保活那套代码。它们只想要一句话：给我完整答案，一次拿回去。

所以 BaseAgent 要补一个非流式入口。做法不是另写一套智能体执行逻辑，而是复用已经在跑的那条事件流，把散落的中间事件收敛成一个结果对象，等全部内容生成完毕再一次性返回。

一句话结论：流式与非流式共用同一个事件源，区别只在于事件被直接抛出去，还是先归并再返回；`invoke` 站在 `stream` 之上，是同一个 `Runnable` 契约的两种调用形态。

## 纲要

- 开放 API 为什么必须补一个非流式响应，调用方的真实痛点在哪
- 流式与非流式的差异对照：传输形态、等待时间、失败可见性
- 两条调用链的对比图：`invoke` 与 `stream` 的复用关系
- 职责边界：为什么是收敛器复用事件流，而不是写两套底层
- 事件如何按 `event_id` 归并成一份最终结果
- 九类队列事件各自的收敛规则
- `answer`、`message`、`latency` 三个派生字段的收敛口径
- 错误与超时如何收敛：`status` 与 `error` 两个字段的分工
- 两种模式各自的适用场景与选型依据
- 课堂代码里跑不起来的地方，以及完整落地版的差别

## 为什么开放 API 需要非流式响应

先说清楚一件事：`stream` 不是缺点，它是为「过程可见」设计的。而开放 API 的对手方是别人的系统，过程可见对它们没有价值，只有结果有价值。

具体到两类调用方：

| 维度 | 流式响应 | 非流式响应 |
|---|---|---|
| 典型调用方 | 平台自己的应用调试页 | 企业内部已有系统、后端脚本、定时任务 |
| 传输形态 | 一次连接多次推送，SSE 或分块传输 | 单个响应体，连接关闭即完成 |
| 调用方要做的事 | 逐段解析、拼接、维护心跳与断线重连 | 一次反序列化，取字段即用 |
| 首字节延迟 | 低，节点一开始产出就能推 | 高，必须等全部内容生成完毕 |
| 调用方感知的总耗时 | 等待被切成很多小片，体感短 | 与生成耗时相同甚至更久 |
| 失败可见性 | 事件流中途就能看到 error 事件 | 只能从最终 status 与 error 字段读 |
| 长任务适应性 | 好，十几分钟的任务连接也挂得住 | 差，必须自己配超时与重试 |
| 客户端实现成本 | 高，要写一套增量协议客户端 | 低，标准 HTTP 请求加 JSON 解析 |

课堂上的实测数据可以直接当参照：同一个带搜索工具的问答，流式链路的观感是边推边出，非流式链路整包返回时总耗时在四到八秒量级。非流式更慢，这一点没有争议。

关键在于：非流式的价值不在于更快，而在于把「流式解析」这件事从调用方挪回服务端。调用方拿到的是一个结构稳定的对象，字段就那么几个：原始提问、最终答案、消息列表、总耗时、状态、错误信息、推理步骤。它不需要知道中间发生过几次工具调用，也不需要处理半截数据。

这个取舍还有一个隐含前提：调用方自己会处理超时。流式调用方挂着一个长连接，服务端推十分钟它也不急；非流式调用方必须自己定一个超时时间，因为服务端不会主动告诉它「还要等多久」。这是把控制权交出去之后必然要付的账。

## 两条链路的调用链对比

两条链路最终共用同一个事件源。图的执行、事件的分发、队列的监听都在 `stream` 里完成，`invoke` 不重复这套逻辑，只在消费端多了一层归并。

```mermaid
flowchart TD
    subgraph S["流式链路：面向平台前端"]
        A1["调用方发起请求"] --> A2["BaseAgent.stream"]
        A2 --> A3["后台线程执行状态图"]
        A3 --> A4["AgentQueueManager.listen 监听队列"]
        A4 --> A5["逐个产出 AgentThought"]
        A5 --> A6["前端增量渲染"]
    end
    subgraph I["非流式链路：面向开放 API 调用方"]
        B1["调用方发起请求"] --> B2["BaseAgent.invoke"]
        B2 --> B3["内部调用 stream 并消费事件"]
        B3 --> B4["按 event_id 归并事件"]
        B4 --> B5["收敛出 AgentResult"]
        B5 --> B6["一次性返回完整结果"]
    end
    B3 -.->|"复用同一条事件流"| A2
```

两条链路的关系不是并列的两套实现，而是包含关系：`invoke` 是 `stream` 的一个消费方。这张图上最关键的是那条虚线。它意味着事件产生逻辑只有一份，无论调用方选哪种模式，智能体跑出来的步骤、工具调用、答案内容完全一致。

这个一致性在实践中很重要。如果流式和非流式各写一套，那么「页面上看到的答案」和「API 拿到的答案」就可能不一致，排查问题时会出现两边对不上的情况。复用事件流从根上消除了这种可能。

`invoke` 在链路里多做的三件事是：维护一个按 `event_id` 索引的事件字典、把最终答案累加起来、在全部事件消费完之后把字典转换成结果对象。

## invoke 与 stream 的关系

LangChain 的 `Runnable` 契约把一个组件的调用形态规定成三种：`invoke` 同步返回完整结果、`stream` 逐段产出增量、`batch` 批量执行。`BaseAgent` 继承自 `Runnable`，意味着这两个方法不是随手起的名字，而是一份对外承诺。

| 方法 | 返回类型 | 产出时机 | 占用资源 | 典型调用方 |
|---|---|---|---|---|
| `stream(input, config)` | 迭代器，元素是 `AgentThought` | 每个节点或每生成一个 token 产出一个 | 一条长连接 | 应用调试页 |
| `invoke(input, config)` | `AgentResult` | 全部事件消费完毕后返回 | 无长连接 | 开放 API 调用方 |

为什么是复用而不是写两套底层，理由很实际：事件产生那一侧复杂且脆弱。状态图要在线程里跑，跑完的结果要投递到队列，队列要能被监听方逐个取走，这些环节里任何一处的顺序错误都很难在测试里稳定复现。写两份实现，等于把这份脆弱性复制一份，并且从此要长期维护两份语义一致的行为。

收敛这一侧反而简单。`invoke` 拿到的是一个规整的事件序列，收敛规则就是几个 `if`。它不涉及并发、不涉及线程、不涉及队列，纯粹是对已经产生好的数据做归并。这种情况下，复用是明显更划算的选择。

代码层面能直接看到这种分工。`stream` 的骨架是：检查子类的图是否构建成功，初始化 `task_id`、`history`、`iteration_count`，起一个后台线程执行状态图，然后 `yield from` 监听队列。`invoke` 的骨架是：构造 `AgentResult`，`for` 循环消费 `self.stream(input, config)` 的每一个事件，循环体内做归并，循环结束后计算派生字段并返回。

`invoke` 里没有线程，没有队列，没有图的调用。它只是把 `stream` 变成一个普通的可迭代对象，然后逐个处理。

## 事件收集与结果收敛

非流式响应的质量，几乎全部落在「事件怎么归并」这一件事上。

归并的容器是一个字典，键是 `str(agent_thought.id)`，值是 `AgentThought` 实例。选字典而不是列表，是因为收敛规则里需要回答一个问题：这条事件是第一次出现，还是同一个事件的又一段增量？字典能直接回答这个问题，列表不能。

事件 id 的语义是「同一个事件的 id 是一样的」。大模型生成一个答案会拆成多个片段，这些片段共享同一个 id，靠这个 id 才能把它们识别成同一件事而不是多件事。

收敛规则按事件类型分成三组：

| 事件类型 | 语义 | 归并方式 | 对最终结果的影响 |
|---|---|---|---|
| `ping` | 联通保活 | 跳过，不入字典 | 无 |
| `agent_message` | 智能体输出的消息片段 | 同一 id 的 `thought` 与 `answer` 追加，`latency` 覆盖 | `answer` 累加 |
| `agent_thought` | 推理过程 | 按 id 覆盖 | 记入 `agent_thoughts` |
| `agent_action` | 执行智能体动作 | 按 id 覆盖 | 记入 `agent_thoughts` |
| `dataset_retrieval` | 知识库检索 | 按 id 覆盖 | 记入 `agent_thoughts` |
| `long_term_memory_recall` | 长期记忆召回 | 按 id 覆盖 | 记入 `agent_thoughts` |
| `agent_end` | 智能体运行结束 | 按 id 覆盖 | 记入 `agent_thoughts` |
| `stop` | 正常停止 | 按 id 覆盖 | `status` 置为停止 |
| `timeout` | 执行超时 | 按 id 覆盖 | `status` 置为超时 |
| `error` | 执行出错 | 按 id 覆盖 | `status` 置为错误，`error` 填观察内容 |

三组规则背后的判断很清晰。`ping` 是保活信号，频率极高且没有信息量，存下来只会撑大结果对象。`agent_message` 是唯一会分片到达的语义事件，它的内容是增量而不是快照，所以只能追加。其余事件都是「一个事件描述一个时刻」，后来的覆盖先前的就对了。

```mermaid
flowchart TD
    A["stream 产出一个 AgentThought"] --> B{"事件是 ping 吗"}
    B -->|是| Z["跳过，不记录"]
    B -->|否| C{"事件是 agent_message 吗"}
    C -->|是| D{"event_id 已在字典里"}
    D -->|否| E["直接存入该事件"]
    D -->|是| F["叠加 thought 与 answer，latency 覆盖"]
    E --> G["answer 累加进结果对象"]
    F --> G
    C -->|否| H["按 event_id 覆盖存入字典"]
    H --> I{"事件是 stop、timeout 或 error"}
    I -->|是| J["写入 status，error 事件再填 error 字段"]
    I -->|否| K["不做额外处理"]
    G --> L["进入下一个事件"]
    J --> L
    K --> L
```

三个派生字段的收敛口径各不相同，各有各的理由。

`answer` 是最终答案文本。它的来源只有一个：`agent_message` 事件的 `answer` 字段。多个分片靠 `+=` 累加。注意累加只发生在 `agent_message` 分支里，其他事件的 `answer` 字段虽然也存在，但它们携带的是事件描述而不是答案文本。

`message` 是产生最终答案所使用的那一条消息列表。它的取法不是累加，而是查找：在事件字典里找出事件类型为 `agent_message` 的那一条，取出它内部的 `message` 列表。找不到就返回空列表。用 `next` 配合默认值生成器表达式正好能表达这个语义。

`latency` 是总耗时。它的口径是所有事件步骤耗时的总和。这个数字的物理含义是各推理步骤串行执行的累计时间。课堂实测里，四个步骤（推理、两次智能体动作、结束）累加起来是七秒量级，与响应总耗时吻合。

这里有个容易忽略的细节：`latency` 的累加发生在循环结束之后，而不是循环过程中实时更新。这意味着在 `invoke` 的循环体内，`AgentResult` 里的 `latency` 一直是零，只有全部事件跑完才一次性填上。

## 错误与超时的收敛

非流式接口的错误表达方式和流式完全不同。流式里，错误是事件流中间的一个 `error` 事件；非流式里，错误是响应体里的两个字段。

| 事件 | `status` | `error` | 建议的 HTTP 处理 | 建议的调用方处理 |
|---|---|---|---|---|
| 正常结束 | 正常 | 空字符串 | 200 | 直接取 `answer` |
| `stop` | 停止 | 空字符串 | 200 | 取 `answer`，按需判断是否完整 |
| `timeout` | 超时 | 空字符串 | 504，或 200 加状态字段 | 视业务决定是否重试 |
| `error` | 错误 | 异常描述 | 200 加状态字段，或 5xx | 依据错误内容决定重试或告警 |

收敛动作只有两步。第一步，把 `status` 赋成终止事件的枚举值。第二步，只有当事件是 `error` 时，才把该事件的观察内容填进 `error` 字段；`stop` 和 `timeout` 都保持空字符串。

这个区分是有意义的。超时不是错误，它是一次正常结束之外的中止，系统运行良好，只是没跑完。调用方拿到 `status` 为超时、错误信息为空的响应，能明确知道「重试也许有用」。而拿到一段错误描述，说明是执行本身出了问题，重试多半还是同样的问题。

为了让超时能被区分出来，`MessageStatus` 枚举需要新增一个超时值。原来的状态只有正常、停止、错误三个，缺了超时这一档，超时就只能被归到错误里，调用方无法分辨「跑不动了」和「出错了」。

超时事件要不要写进短期记忆，这是个需要判断的取舍。课程里的记忆写入策略是：只要答案字段有数据，就把这条记录加进短期记忆。按这个策略，超时事件如果已经产出了一部分答案，那部分答案是有价值的，下次对话时作为上下文有用；如果超时发生时答案还是空的，就没有东西可写。

换句话说，超时本身不决定写不写记忆，答案字段有没有内容才决定。异常终止的对话要不要留下痕迹，是产品策略问题，技术上只需要保证策略可表达。

## 两种模式各自的适用场景

选型不需要争论哪种更先进，只需要看调用方是谁。

| 场景 | 推荐模式 | 理由 |
|---|---|---|
| 应用调试页实时展示推理过程 | 流式 | 过程本身是产品价值的一部分 |
| 企业内部系统调用问答能力 | 非流式 | 调用方只需要结果，实现成本最低 |
| 后端定时任务、离线批处理 | 非流式 | 没有交互界面，长连接是负担 |
| 需要把中间步骤落库做审计 | 非流式 | 结果对象里带着完整的 `agent_thoughts` |
| 对话体验要求首字快 | 流式 | 首字节延迟低 |
| 十几分钟级的长任务 | 流式 | 长连接能扛住，非流式会撞网关超时 |
| 调用方是浏览器里的第三方页面 | 视跨域与代理能力而定 | 流式要处理代理缓冲，非流式实现简单 |

有一条实践建议值得单独说：如果接口同时支持两种模式，不要写两个端点各写一套逻辑，而是让两个端点共用同一个智能体调用入口，用一个参数区分模式。区别只在响应如何包装：`stream` 走服务器发送事件，`invoke` 走一次性 JSON。智能体内部的事件产生与归并逻辑完全共用。

这样做的收益是前面说的那句话：两条链路的推理步骤和答案内容天然一致，不会出现页面上看到的和 API 拿到的对不上。

## 落地时暴露的问题

课堂版代码有几处是跑不起来的，或者语义对不上。列出来是因为这些问题在非流式响应里特别容易踩。

**第一，`invoke` 片段里的 `agent_thoughts` 是一个永远为空的字典。** 片段中声明了 `agent_thoughts = {}`，然后直接去读它的 `values`，但从头到尾没有任何一句往里写东西。这份字典实际上是 `stream` 内部维护的，`invoke` 拿不到它的引用。落地版里，`invoke` 消费的是 `stream` 已经归并好的事件序列。

**第二，`invoke` 片段的签名声明返回 `AgentResult`，函数体末尾却是 `yield agent_thought`。** 一旦出现 `yield`，函数就变成生成器，返回类型与实现直接矛盾。落地版末尾是 `return agent_result`，返回的是实实在在的结果对象。

**第三，片段里出现的 `agent_thought_event` 变量从未定义。** 真实字段名是 `agent_thought.event`，类型是 `QueueEvent` 枚举。

**第四，`stream` 片段里用到的 `self.db`、`self.conversation_id`、`message_limit` 在 `BaseAgent` 上都不存在，`Message` 也没有导入。** 这些属于应用服务层的职责，智能体基类不该直接查库。把它们挪进 `BaseAgent` 会让基类耦合具体的数据模型。

**第五，`AgentThought.message` 的类型标注是 `list[dict]`，默认值却写成了 `Field(default_factory=dict)`。** 类型与默认值不匹配。正确写法是 `default_factory=list`。这不是语法错误，运行时也能跑，但语义是错的：一个声明为列表的字段，默认值却是个空字典。

**第六，`AgentResult.status` 声明为 `str`，默认值取自 `MessageStatus.NORMAL`，而赋值时写入的是 `QueueEvent.STOP` 这类枚举值。** 枚举是字符串的子类，所以不会报错，但两套枚举混在同一个字段里，下游判断时要清楚自己拿到的是哪一种。

**第七，`AgentThought` 的课堂片段里 `latency` 写了两次**，一次在推理与观察分组下，一次在推理统计分组下。Pydantic 保留后一次定义，前一次会被覆盖。完整文件里只保留一次。

**第八，`base_agent.py` 顶部从 `langchain_core.pydantic_v1` 导入 `PrivateAttr`，而 `queue_entity.py` 用的是 `pydantic` 的 `BaseModel` 与 `Field`。** 同一个模型体系里混着两代 Pydantic 命名空间，能跑，但迁移到 Pydantic v2 时这里是第一个要动的地方。

这些问题里，前两条是「一调就崩」的类型，属于幸运的错误。第五条和第六条是「能跑但行为不对」的类型，不幸运，因为它们不会在开发期暴露，只会在下游集成时变成排查很久的诡异现象。

## 代码

本讲改动集中在 `internal/core/agent/base_agent.py` 的 `invoke` 方法，其余文件是它直接依赖的模块。先给出目录结构：

```text
internal/
├── core/
│   └── agent/
│       ├── base_agent.py          # invoke 与 stream 的实现位置
│       ├── agent_queue_manager.py # 事件队列，stream 的数据来源
│       └── entities/
│           ├── agent_entity.py    # AgentConfig、AgentState
│           └── queue_entity.py    # QueueEvent、AgentThought、AgentResult
└── exception/
    └── __init__.py                # FailException 等异常的导出入口
```

### 事件枚举

事件类型决定了收敛规则，先看枚举。课堂片段是精简版，只列了事件名：

```python
class QueueEvent(str, Enum):
    LONG_TERM_MEMORY_RECALL = "long_term_memory_recall"  # 长期记忆召回事件
    AGENT_MESSAGE = "agent_message"  # 智能体消息事件
    AGENT_THOUGHT = "agent_thought"  # 智能体思考事件
    AGENT_ACTION = "agent_action"  # 智能体动作事件
    DATASET_RETRIEVAL = "dataset_retrieval"  # 知识库检索事件
    AGENT_END = "agent_end"  # 智能体结束事件
    STOP = "stop"  # 智能体停止事件
    ERROR = "error"  # 智能体错误事件
    TIMEOUT = "timeout"  # 智能体超时事件
    PING = "ping"  # ping联通事件
```

完整定义在 `queue_entity.py` 里，多了枚举基类与文档字符串，事件集合与上面一致：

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

### 事件负载

每个事件的载荷结构如下。课堂片段只保留了与本讲相关的字段：

```python
class AgentThought(BaseModel):
    id: UUID  # 事件对应的id，同一个事件的id是一样的
    task_id: UUID  # 任务id
    # 事件的推理与观察
    thought: str = ""
    answer: str = ""
    latency: float = 0
    # 消息相关的数据
    message_token_count: int = 0  # 消息使用的token数
    message_unit_price: float = 0  # 单价
    message_price_unit: float = 0  # 价格单位
    # 答案相关的数据
    answer_token_count: int = 0  # LLM生成的最终答案的token数
    answer_unit_price: float = 0  # 单价
    answer_price_unit: float = 0  # 价格单位
    # Agent推理统计相关
    total_token_count: int = 0  # 总token消耗量
    total_price: float = 0  # 总价格
    latency: float = 0  # 步骤推理耗时
```

完整结构在 `queue_entity.py` 里，比片段多了 `event`、`observation`、`tool`、`tool_input` 以及 `message` 字段。注意 `message` 的默认工厂是 `dict` 而标注是 `list[dict]`，这是前面提到的类型不匹配问题所在。

### 流式链路的关键片段

`stream` 里与事件消费相关的部分：

```python
def stream(
    self,
    input: AgentState,
    config: Optional[RunnableConfig] = None,
    **kwargs: Optional[Any],
) -> Iterator[AgentThought]:
    # 1. 调用流式方法，每个Not节点生成一个token时会返回相应内容
    # 2. 初始化智能体消息事件
    agent_thoughts = {}
    # 3. 获取数据库中的对话历史
    messages = self.db.session.query(Message).filter(
        Message.conversation_id == self.conversation_id,
        Message.is_deleted == False,
        Message.status.in_([MessageStatus.NORMAL, MessageStatus.STOP, None])
    ).order_by(desc(Message.created_at)).limit(message_limit).all()
    # 4. 将messages转换成LangChain消息列表
    prompt_messages = []
    for message in messages:
        prompt_messages.extend([
            HumanMessage(content=message.query),
            AIMessage(content=message.answer)
        ])
    # 5. 处理agent_message事件
    if agent_thought_event == QueueEvent.AGENT_MESSAGE:
        if event_id not in agent_thoughts:
            agent_thoughts[event_id] = agent_thought
        else:
            agent_thoughts[event_id] = agent_thoughts[event_id].model_copy(update={
                "thought": agent_thoughts[event_id].thought + agent_thought.thought,
                "answer": agent_thoughts[event_id].answer + agent_thought.answer,
                "latency": agent_thought.latency,
            })
    # 6. 更新智能体消息答案
    agent_result.answer += agent_thought.answer
    # 7. 处理其他类型的智能体事件
    if agent_thought_event in [QueueEvent.STOP, QueueEvent.TIMEOUT, QueueEvent.ERROR]:
        agent_result.error = agent_thought.observation
    # 8. 完成消息
    agent_result.message = next(
        (agent_thought.message for agent_thought in agent_thoughts.values()
         if agent_thought.event == QueueEvent.AGENT_MESSAGE),
        []
    )
    yield agent_thought
```

这段片段是课堂讲解用的简化版本，保留了「事件归并」这条主线，但把方法签名换成了教学用的形式，`self.db` 那几行属于应用服务层，不在基类里。

### 非流式链路的关键片段

`invoke` 的课堂片段：

```python
def invoke(self, input: AgentState, config: Optional[RunnableConfig] = None) -> AgentResult:
    # 1. 调用流式方法，一次流式输出内容返回数据
    agent_result = AgentResult(query=input["messages"][0].content)
    agent_thoughts = {}
    for agent_thought in self.stream(input, config):
        # 2. 将推理结果转换成列表并存储
        agent_result.agent_thoughts = [agent_thought for agent_thought in agent_thoughts.values()]
        # 3. 完成消息
        agent_result.message = next(
            (agent_thought.message for agent_thought in agent_thoughts.values()
             if agent_thought.event == QueueEvent.AGENT_MESSAGE),
            []
        )
        yield agent_thought
```

这是本讲要补全的方法。课堂片段只留了骨架，完整实现见下面的落地版。

### 智能体基类完整实现

`base_agent.py` 的完整文件，非流式响应就落在这份代码里：

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
import uuid
from abc import abstractmethod
from threading import Thread
from typing import Optional, Any, Iterator

from langchain_core.language_models import BaseLanguageModel
from langchain_core.load import Serializable
from langchain_core.pydantic_v1 import PrivateAttr
from langchain_core.runnables import Runnable, RunnableConfig
from langgraph.graph.state import CompiledStateGraph

from internal.core.agent.entities.agent_entity import AgentConfig, AgentState
from internal.core.agent.entities.queue_entity import AgentResult, AgentThought, QueueEvent
from internal.exception import FailException
from .agent_queue_manager import AgentQueueManager


class BaseAgent(Serializable, Runnable):
    """基于Runnable的基础智能体基类"""
    llm: BaseLanguageModel
    agent_config: AgentConfig
    _agent: CompiledStateGraph = PrivateAttr(None)
    _agent_queue_manager: AgentQueueManager = PrivateAttr(None)

    class Config:
        # 字段允许接收任意类型，且不需要校验器
        arbitrary_types_allowed = True

    def __init__(
            self,
            llm: BaseLanguageModel,
            agent_config: AgentConfig,
            *args,
            **kwargs,
    ):
        """构造函数，初始化智能体图结构程序"""
        super().__init__(*args, llm=llm, agent_config=agent_config, **kwargs)
        self._agent = self._build_agent()
        self._agent_queue_manager = AgentQueueManager(
            user_id=agent_config.user_id,
            invoke_from=agent_config.invoke_from,
        )

    @abstractmethod
    def _build_agent(self) -> CompiledStateGraph:
        """构建智能体函数，等待子类实现"""
        raise NotImplementedError("_build_agent()未实现")

    def invoke(self, input: AgentState, config: Optional[RunnableConfig] = None) -> AgentResult:
        """块内容响应，一次性生成完整内容后返回"""
        # 1.调用stream方法获取流式事件输出数据
        agent_result = AgentResult(query=input["messages"][0].content)
        agent_thoughts = {}
        for agent_thought in self.stream(input, config):
            # 2.提取事件id并转换成字符串
            event_id = str(agent_thought.id)

            # 3.除了ping事件，其他事件全部记录
            if agent_thought.event != QueueEvent.PING:
                # 4.单独处理agent_message事件，因为该事件为数据叠加
                if agent_thought.event == QueueEvent.AGENT_MESSAGE:
                    # 5.检测是否已存储了事件
                    if event_id not in agent_thoughts:
                        # 6.初始化智能体消息事件
                        agent_thoughts[event_id] = agent_thought
                    else:
                        # 7.叠加智能体消息事件
                        agent_thoughts[event_id] = agent_thoughts[event_id].model_copy(update={
                            "thought": agent_thoughts[event_id].thought + agent_thought.thought,
                            "answer": agent_thoughts[event_id].answer + agent_thought.answer,
                            "latency": agent_thought.latency,
                        })
                    # 8.更新智能体消息答案
                    agent_result.answer += agent_thought.answer
                else:
                    # 9.处理其他类型的智能体事件，类型均为覆盖
                    agent_thoughts[event_id] = agent_thought

                    # 10.单独判断是否为异常消息类型，如果是则修改状态并记录错误
                    if agent_thought.event in [QueueEvent.STOP, QueueEvent.TIMEOUT, QueueEvent.ERROR]:
                        agent_result.status = agent_thought.event
                        agent_result.error = agent_thought.observation if agent_thought.event == QueueEvent.ERROR else ""

        # 11.将推理字典转换成列表并存储
        agent_result.agent_thoughts = [agent_thought for agent_thought in agent_thoughts.values()]

        # 12.完善message
        agent_result.message = next(
            (agent_thought.message for agent_thought in agent_thoughts.values()
             if agent_thought.event == QueueEvent.AGENT_MESSAGE),
            []
        )

        # 13.更新总耗时
        agent_result.latency = sum([agent_thought.latency for agent_thought in agent_thoughts.values()])

        return agent_result

    def stream(
            self,
            input: AgentState,
            config: Optional[RunnableConfig] = None,
            **kwargs: Optional[Any],
    ) -> Iterator[AgentThought]:
        """流式输出，每个Not节点或者LLM每生成一个token时则会返回相应内容"""
        # 1.检测子类是否已构建Agent智能体，如果未构建则抛出错误
        if not self._agent:
            raise FailException("智能体未成功构建，请核实后尝试")

        # 2.构建对应的任务id及数据初始化
        input["task_id"] = input.get("task_id", uuid.uuid4())
        input["history"] = input.get("history", [])
        input["iteration_count"] = input.get("iteration_count", 0)

        # 3.创建子线程并执行
        thread = Thread(
            target=self._agent.invoke,
            args=(input,)
        )
        thread.start()

        # 4.调用队列管理器监听数据并返回迭代器
        yield from self._agent_queue_manager.listen(input["task_id"])

    @property
    def agent_queue_manager(self) -> AgentQueueManager:
        """只读属性，返回智能体队列管理器"""
        return self._agent_queue_manager
```

`invoke` 的完整实现分成十三步，结构上可以归成四组：第一组是初始化（构造结果对象、声明事件字典、提取事件 id）；第二组是事件分类处理（跳过 `ping`、叠加 `agent_message`、覆盖其他事件）；第三组是异常状态处理（终止类事件写 `status` 与 `error`）；第四组是循环结束后的收尾（字典转列表、取消息列表、汇总总耗时）。

### 智能体配置与状态

`invoke` 的入参类型 `AgentState` 与构造参数 `AgentConfig` 定义在这里：

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from uuid import UUID

from langchain_core.messages import AnyMessage
from langchain_core.pydantic_v1 import BaseModel, Field
from langchain_core.tools import BaseTool
from langgraph.graph import MessagesState

from internal.entity.app_entity import DEFAULT_APP_CONFIG
from internal.entity.conversation_entity import InvokeFrom

# Agent智能体系统预设提示词模板
AGENT_SYSTEM_PROMPT_TEMPLATE = """你是一个高度定制的智能体应用，旨在为用户提供准确、专业的内容生成和问题解答，请严格遵守以下规则：

1.**预设任务执行**
  - 你需要基于用户提供的预设提示(PRESET-PROMPT)，按照要求生成特定内容，确保输出符合用户的预期和指引；

2.**工具调用和参数生成**
  - 当任务需要时，你可以调用绑定的外部工具(如知识库检索、计算工具等)，并生成符合任务需求的调用参数，确保工具使用的准确性和高效性；

3.**历史对话和长期记忆**
  - 你可以参考`历史对话`记录，结合经过摘要提取的`长期记忆`，以提供更加个性化和上下文相关的回复，这将有助于在连续对话中保持一致性，并提供更加精确的反馈；

4.**外部知识库检索**
  - 如果用户的问题超出当前的知识范围或需要额外补充，你可以调用`recall_dataset(知识库检索工具)`以获取外部信息，确保答案的完整性和正确性；

5.**高效性和简洁性**
  - 保持对用户需求的精准理解和高效响应，提供简洁且有效的答案，避免冗长或无关信息；

<预设提示>
{preset_prompt}
</预设提示>

<长期记忆>
{long_term_memory}
</长期记忆>
"""


class AgentConfig(BaseModel):
    """智能体配置信息，涵盖：LLM大语言模型、预设prompt、关联插件、知识库、工作流、是否开启长期记忆等内容，后期可以随时扩展"""
    # 代表用户的唯一标识及调用来源，默认来源是WEB_APP
    user_id: UUID
    invoke_from: InvokeFrom = InvokeFrom.WEB_APP

    # 最大迭代次数
    max_iteration_count: int = 5

    # 智能体预设提示词
    system_prompt: str = AGENT_SYSTEM_PROMPT_TEMPLATE
    preset_prompt: str = ""  # 预设prompt，默认为空，该值由前端用户在编排的时候记录，并填充到system_prompt中

    # 智能体长期记忆是否开启
    enable_long_term_memory: bool = False  # 是否开启会话信息汇总/长期记忆

    # 智能体使用的工具列表
    tools: list[BaseTool] = Field(default_factory=list)

    # 审核配置
    review_config: dict = Field(default_factory=lambda: DEFAULT_APP_CONFIG["review_config"])


class AgentState(MessagesState):
    """智能体状态类"""
    task_id: UUID  # 该次状态对应的任务id，每次运行时会使用独立的任务id
    iteration_count: int  # 迭代次数，默认为0
    history: list[AnyMessage]  # 短期记忆(历史记录)
    long_term_memory: str  # 长期记忆


# 知识库检索工具名称
DATASET_RETRIEVAL_TOOL_NAME = "dataset_retrieval"

# Agent超过最大迭代次数时提示内容
MAX_ITERATION_RESPONSE = "当前Agent迭代次数已超过限制，请重试"
```

`AgentState` 继承自 LangGraph 的 `MessagesState`，多出的字段是任务 id、迭代次数、短期记忆与长期记忆。

### 异常导出

`stream` 在图未构建成功时抛出的 `FailException` 从这里导入：

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from .exception import (
    CustomException,
    FailException,
    NotFoundException,
    UnauthorizedException,
    ForbiddenException,
    ValidateErrorException,
)

__all__ = [
    "CustomException",
    "FailException",
    "NotFoundException",
    "UnauthorizedException",
    "ForbiddenException",
    "ValidateErrorException",
]
```

### 本地运行

```bash
pip install -r requirements.txt
python app/http/app.py
```

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| `langchain_core.runnables` | `Runnable.invoke(input, config)` | 同步跑完整个链路 | 返回值 |
| `langchain_core.runnables` | `Runnable.stream(input, config)` | 逐段产出增量 | 迭代器 |
| `langchain_core.runnables` | `RunnableConfig` | 运行时配置，透传给子调用 | 字典 |
| `langgraph.graph.state` | `CompiledStateGraph.invoke(input)` | 驱动状态图执行 | 状态字典 |
| `pydantic` | `BaseModel` | 字段带类型与默认值，声明即校验 | 模型实例 |
| `pydantic` | `Model.model_copy(update=...)` | 浅拷贝并覆盖指定字段，不做校验 | 新模型实例 |
| `pydantic` | `Field(default_factory=...)` | 每个实例各建一份默认值 | 字段值 |
| 内置 | `Thread(target=..., args=...)` | 后台线程执行状态图 | 线程对象 |
| 内置 | `uuid.uuid4()` | 生成任务 id 与用户 id | UUID |
| 内置 | `next(generator, default)` | 取第一个满足条件的值，取不到给默认值 | 元素或默认值 |
| 内置 | `sum(generator)` | 汇总各步骤耗时 | 数值 |

## Demo 示例

验证分两步：先在服务端确认 `invoke` 的返回结构，再用 Postman 确认接口一次返回到位。

| 步骤 | 操作 | 预期 |
|---|---|---|
| 一 | 在应用处理器的 ping 方法里构造智能体：模型用 `ChatOpenAI(model="gpt-4o-mini")`，配置传 `AgentConfig(user_id=uuid4())`，工具列表挂上搜索工具 | 智能体构建成功，无异常 |
| 二 | 调用智能体的 `invoke`，入参是字典，`messages` 里放一条 `HumanMessage` | 返回一个 `AgentResult` 对象 |
| 三 | 查看返回对象的 `answer` 字段 | 是完整答案文本，一次成型，不是半截 |
| 四 | 查看 `error` 字段 | 空字符串 |
| 五 | 查看 `message` 字段 | 四条消息：系统消息、人类消息、AI 生成工具调用参数、AI 生成最终答案 |
| 六 | 查看 `agent_thoughts` 字段 | 四个步骤：推理、两次智能体动作、结束 |
| 七 | 查看 `latency` 字段 | 非零，约等于各步骤耗时之和 |
| 八 | 打开 Postman 调开放 Chat 接口 | 等待若干秒后整包返回，`answer`、`message`、`latency` 都在 |

第三步到第七步是本讲的重点，它们对应的是非流式响应的收敛结果，一次就能看到全部字段。第八步是端到端确认，重点观察的是响应是一次性给出的，而不是分多次推送。

有一个现象需要预先解释，免得排查时误判：第七步的 `latency` 在课堂演示中一度显示为零。原因是总耗时是在事件循环全部结束后才汇总的，补齐这一步之后数值才正常。中间版本与最终版本在这一点上表现不同，属于实现推进过程中的中间状态，不是遗留缺陷。

## 面试可能被问到的问题

**开放 API 为什么要额外提供非流式响应？流式不是更先进吗？**

流式是为「过程可见」设计的，而外部调用方要的是结果。让它们为了接一次问答去实现 SSE 解析、增量拼接、断线重连、心跳保活，成本远高于收益。非流式的价值是把流式解析挪回服务端，调用方拿一个结构稳定的对象直接用。代价是首字节延迟高，调用方必须自己设超时。

**`invoke` 和 `stream` 是什么关系？为什么不写两套底层？**

`invoke` 是 `stream` 的消费方，内部复用同一条事件流，只在消费端多做一层归并。不写两套底层是因为事件产生那一侧复杂且脆弱：状态图在线程里跑、结果投递到队列、监听方逐个取走，顺序错误很难稳定复现。复制一份实现等于复制一份脆弱性，并且从此要长期维护两份语义一致的行为。

**为什么 `invoke` 用 `input["messages"][0].content` 作为原始提问？这会不会取错？**

这是约定而非保证。它假设调用方把用户输入放在消息列表的第零位，在「一次提问一次运行」的场景下成立。但如果调用方在多轮对话里把历史消息也一并传进来，第零位可能是更早的提问，取到的就未必是本次的原始提问。稳妥做法是显式传一个 query 字段，或者由调用方保证消息列表的顺序约定。

**事件为什么要按 `event_id` 归并到字典，而不是直接追加到列表？**

因为收敛规则需要判断「这条事件是第一次出现，还是同一事件的又一段增量」。大模型生成一个答案会拆成多个片段，这些片段共享同一个 id。字典能直接按键判断存在性并覆盖，列表做不到。事件 id 的语义就是「同一个事件的 id 是一样的」，它是整个归并机制的锚点。

**`ping` 事件为什么单独跳过不记录？**

保活信号频率极高且没有信息量。如果照单全收，结果对象里的事件列表会被大量无意义的 ping 撑大，`agent_thoughts` 失去可读性，序列化后的响应体也会明显变重。跳过它对语义没有任何损失。

**`agent_message` 事件为什么要叠加，而其他事件直接覆盖？**

因为语义不同。`agent_message` 承载的是答案文本的增量片段，多段拼起来才是完整答案，所以只能追加。其余事件描述的是某个时刻发生的事，是快照不是增量，后来的覆盖先前的才对。如果对它们也做追加，答案会重复，推理步骤会串味。

**叠加为什么用 `model_copy(update=...)`，不直接给字段赋值？**

`AgentThought` 是 Pydantic 模型，字段赋值要走模型自身的校验与描述机制，直接改写不够干净。`model_copy` 明确表达「基于原对象造一个改过指定字段的新对象」，原对象保持不变，这一点在事件字典里很重要：字典里存的那份如果被原地修改，后续再拿它做累加基准就会出错。

**结果里的 `answer` 和 `message` 有什么区别？为什么不合成一个字段？**

`answer` 是最终答案的文本，是给最终用户看的内容。`message` 是产生这个答案所使用的那条消息列表，是给调用方做审计、复现、或者把对话接续下去用的。前者是输出，后者是输入上下文，语义完全不同，合成一个字段会让两个用途都变别扭。

**总耗时 `latency` 是怎么算出来的？为什么是各步骤耗时相加？**

口径是所有事件步骤的 `latency` 之和。物理含义是各推理步骤串行执行的累计时间，与调用方观测到的响应总耗时吻合。之所以用求和而不是取最大值，是因为各步骤是顺序执行的，总时间必然是各段之和。

**错误为什么不抛异常，而是写进 `status` 和 `error` 两个字段？**

因为非流式接口的响应体是一个完整对象，错误是这个对象的一部分。抛异常会让错误信息走另一条通道（比如统一异常处理返回的错误结构），调用方就要同时解析两种格式。写进字段之后，成功与失败共用同一套响应结构，调用方解析一次就够了。`status` 表达「这次运行怎么结束的」，`error` 表达「为什么出错」，两者职责分开。

**`status` 字段为什么会混用两套枚举？**

`AgentResult.status` 的默认值取自 `MessageStatus.NORMAL`，而赋值时写入的是 `QueueEvent.STOP` 这类队列事件枚举。因为枚举是字符串子类，运行时不会报错，但语义上是两回事：`MessageStatus` 描述消息在数据库里的状态，`QueueEvent` 描述执行过程中的事件。混用的结果是下游拿到一个字段却要判断两种枚举。正确做法是统一成一套，或者在赋值处做显式转换。

**超时为什么要给 `MessageStatus` 单独加一个值？超时的部分答案要不要写进短期记忆？**

不加的话超时只能被归到错误里，调用方无法区分「跑不动了」和「出错了」，重试策略也就无从谈起。超时是一种正常结束之外的中止，系统本身没坏。记忆写入方面，策略应该由答案内容决定而不是由超时决定：已经产出了一部分答案就写进去，它是下次对话的上下文；答案还是空的就没有东西可写。

**非流式接口里，调用方应该怎么判断这次调用成功还是失败？**

看 `status` 字段，不要看 HTTP 状态码。正常、停止、超时、错误四种状态都可能是 HTTP 200 加一个状态字段。是否用状态码表达超时和错误，取决于 API 对外的一致性约定，但无论哪种约定，调用方都必须先看 `status` 再决定怎么处理，因为超时和错误在业务上的处置完全不同。

**`agent_thoughts` 要不要暴露给外部调用方？**

看场景。开放 API 的普通调用方通常不需要，中间步骤可能包含检索到的知识库片段、工具入参甚至提示词片段，既占体积也可能有信息泄露风险，需要审计或复现能力的调用方才需要它。更稳的做法是把它放在单独的可选参数后面，或者做一层裁剪再返回，而不是无条件挂在主响应里。

**课堂版的 `invoke` 片段为什么跑不起来？**

至少四处硬伤。第一，`agent_thoughts` 声明成空字典却从不写入，读它的 `values` 恒为空。第二，签名声明返回 `AgentResult`，函数体末尾却是 `yield`，函数实际是生成器。第三，用到的 `agent_thought_event` 变量从未定义，真实字段名是 `agent_thought.event`。第四，`stream` 片段里的 `self.db`、`self.conversation_id`、`message_limit` 在基类上不存在，`Message` 也没导入，属于应用服务层的职责。

**两种模式同时提供时，代码怎么组织才不至于两边走样？**

让两个端点共用同一个智能体调用入口，用参数区分模式，区别只在响应如何包装。智能体内部的事件产生与归并逻辑完全共用，不做任何分叉。这样可以保证两条链路的推理步骤与答案内容天然一致，避免出现页面上看到的和 API 拿到的对不上的情况。

## 参考文档

- [LangGraph 流式响应](https://docs.langchain.com/oss/python/langgraph/streaming)：两条调用链里事件从状态图流出的方式，对应「两条链路的调用链对比」一节
- [LangChain Runnable 接口](https://python.langchain.com/docs/concepts/runnables/)：`invoke` 与 `stream` 的契约约定，对应「invoke 与 stream 的关系」一节
- [Pydantic 模型与 `model_copy`](https://docs.pydantic.dev/latest/concepts/models/)：事件负载的字段声明与不可变更新写法，对应「事件收集与结果收敛」一节

## 总结

本讲围绕 BaseAgent 的非流式响应功能，要点如下。

- **非流式的价值是降低调用方成本，不是提高速度**：它把流式解析从客户端挪回服务端，代价是首字节延迟高、调用方必须自己设超时。
- **两条链路共用一个事件源**：`invoke` 是 `stream` 的消费方，复用事件产生逻辑，保证两边看到的推理步骤与答案内容一致。
- **归并靠 `event_id`**：字典结构让「首次出现」与「同一事件增量」可区分，`ping` 跳过、`agent_message` 叠加、其余覆盖是三条规则。
- **三个派生字段口径不同**：`answer` 只累加 `agent_message` 的答案文本，`message` 是查找而非累加，`latency` 在循环结束后汇总各步骤耗时。
- **错误靠 `status` 与 `error` 两个字段表达**：`status` 区分正常、停止、超时、错误四种终态，`error` 只在真正的错误事件里填内容；超时需要 `MessageStatus` 单独一档才能与错误区分。
- **接口层不要分叉**：两种模式应共用同一个智能体入口，只在响应包装上分叉。
- **课堂版有八处跑不起来或语义对不上的地方**，其中 `message` 的默认工厂类型和 `status` 的枚举混用属于能跑但行为不对的类型，最难排查。

相关度：100%。是否需要继续：否。代码是否可运行：否。
