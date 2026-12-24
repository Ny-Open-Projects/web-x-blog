---
title: "AI Agent全面进阶: 基于Runnable的FCAgent通用智能体实现"
date: 2026-11-16 14:54:00
categories: [AI Agent全栈开发, 应用配置与Agent审核模块功能开发]
tags: [Runnable, LangChain, LangGraph, 智能体队列管理器, FunctionCallAgent, Pydantic BaseModel, 流式输出]
---

# AI Agent全面进阶: 基于Runnable的FCAgent通用智能体实现

上一讲把应用调试接口的会话信息读取与存储补齐了，调试链路已经能跑通。但驱动它的 `FunctionCallAgent` 仍然是一个普通 Python 对象：只能被显式调用，没有统一接口，也无法作为工作流里的一个节点被复用。

本讲把这个智能体改造成 LangChain 的 Runnable 组件。改动分三层：队列管理器从一个实例一条队列改成按 task_id 分发多队列；`BaseAgent` 继承可序列化类与 `Runnable` 并实现 `invoke` 与 `stream`；`FunctionCallAgent` 在图结构里新增一个承载输入审核的前置操作节点。

一句话结论：Runnable 化不改变智能体的业务语义，它改变的是智能体对外的契约，让同一个对象既能被接口调用，也能被编排引擎当成一个节点。

## 纲要

- Runnable 化到底解决了什么：接口统一、可批量执行、可作为工作流节点
- 状态与配置的重构：task_id 与 iteration_count 为什么必须进 State
- 队列管理器的结构变化：从单队列到按 task_id 分发
- BaseAgent 如何接入 Runnable 协议：继承、私有属性与构造约束
- `invoke` 与 `stream` 的分工：一次性响应与流式响应
- 流式执行的四步：校验、初始化、子线程、监听队列
- FCAgent 图结构：前置操作节点与两条条件边
- 迭代上限、工具异常与输出审核的三层收敛
- 工程落点与模块依赖

## 从智能体对象到 Runnable 组件

上一讲的应用调试接口背后是 `FunctionCallAgent`。它是一个自带图程序、自带队列管理器的普通类，调用方要驱动它，必须知道三件事：怎么把用户输入拼成图程序需要的状态字典，图程序跑起来之后事件从哪个队列里出，队列里的事件字典有哪些字段。

这些知识原本散落在接口层的业务代码里，每接一个新的调用方就要再抄一遍。Runnable 协议把这层约定固定下来。

| 维度 | 改造前 | 改造后 |
|---|---|---|
| 调用方式 | `new` 出对象再逐个调内部方法 | `invoke` 与 `stream` 统一入口 |
| 输入形态 | 各方法参数各异，调用方自行拼装 | 统一收 `AgentState` |
| 输出形态 | 业务代码自己解析事件字典 | 逐条产出 `AgentInput` |
| 批量执行 | 需要自己写循环与结果收集 | 直接走 `batch` 语义 |
| 编排复用 | 要为它单独写一层适配 | 可以直接作为节点接入 |
| 维护成本 | 内部结构一变，调用方跟着改 | 契约由基类钉死 |

Runnable 提供的核心价值是接口形状统一。统一之后才有组合：链式调用、批量执行、作为工作流中的一个节点，都建立在「输入一个状态、输出一段结果」这个共同形状之上。

```mermaid
graph LR
    subgraph B["改造前"]
        S1["API Service"] -->|"new FunctionCallAgent"| A1["FunctionCallAgent"]
        A1 -->|"手工拼 state"| G1["LangGraph 图程序"]
        A1 -->|"手工读队列"| Q1["Queue"]
    end
    subgraph A["改造后"]
        S2["API Service"] -->|"invoke 或 stream"| B2["BaseAgent"]
        B2 --> G2["LangGraph 图程序"]
        B2 --> Q2["AgentQueueManager"]
    end
```

改造过程中有一条界线始终没越过：图结构、工具绑定、记忆召回、审核逻辑这一层业务语义一行都没动，改的只有外壳。Runnable 化是换契约，不是改业务。如果在这次重构里顺手改了审核规则或者改了工具的选择逻辑，那么一旦线上出问题就无法判断是契约变更引起的还是业务变更引起的，排查成本会成倍上升。

## 状态与配置的重构

Runnable 的输入必须是一个明确的状态对象。本讲先把 `AgentState` 补齐。

原来 `AgentState` 只承载短期记忆与长期记忆两样东西，本次执行的任务标识和迭代计数都不在里面。改造后它有四个字段。

| 字段 | 类型 | 含义 | 谁写入 |
|---|---|---|---|
| `task_id` | `UUID` | 该次执行的任务标识，每次运行独立生成 | `stream` 入口或调用方传入 |
| `iteration_count` | `int` | 当前图程序已经执行了多少轮工具调用 | 大语言模型节点自增 |
| `history` | `list[AnyMessage]` | 短期记忆，历史消息列表 | 调用方传入 |
| `long_term_memory` | `str` | 长期记忆召回的结果 | 长期记忆召回节点写入 |

`task_id` 进状态的理由很直接。队列管理器改成按 task_id 分发之后，图程序里的每一个节点在推送事件时都要带上自己的 task_id。如果 task_id 只活在队列管理器的构造函数里，节点就拿不到它，只能靠闭包、全局变量或者更隐蔽的途径绕过去。放进状态之后，图程序内部任意节点都能直接读到，事件的归属关系由状态本身承载，而不是由外部的隐式约定承载。

`iteration_count` 进状态的理由是 LangGraph 的执行模型。带工具的智能体在图里会反复回到同一个节点：模型思考一次、发起一次工具调用、工具结果回灌、模型再思考一次。节点函数在每一轮都会被重新进入，函数内的局部变量每次都是新的。跨轮次累计计数只有一个可靠位置，就是状态本身。

配置侧的 `AgentConfig` 同样做了扩充。

| 字段 | 类型 | 默认值 | 说明 |
|---|---|---|---|
| `user_id` | `UUID` | 无 | 调用者的唯一标识，用于拼接缓存键 |
| `invoke_from` | `InvokeFrom` | `InvokeFrom.WEB_APP` | 调用来源，决定缓存键前缀 |
| `review_config` | `dict` | `DefaultAppConfig` 里的审核配置 | 审核配置，审核逻辑统一在智能体侧实现 |
| `task_id` | `UUID` | 无 | 该次状态对应的任务 ID，每次运行独立 |
| `max_iteration_count` | `int` | 5 | 单次运行允许的最大迭代次数 |

有两个细节值得单独说。

第一，`review_config` 的默认值用工厂函数包了一层，而不是直接写死一个字典对象。直接赋值会得到一个所有实例共享的同一个可变对象，某次运行改了审核配置就会污染后面的运行。包一层之后每个实例拿到自己的一份，而且求值是惰性的，只有真正访问时才去读默认配置。

第二，审核配置放在 `AgentConfig` 里而不是留在服务层，意味着审核能力成为智能体自身的一部分。调用方不再需要在调用智能体之前自己跑一遍敏感词检测，也就不会出现「服务层检测了但智能体侧忘了检测」这种两边不一致的情况。审核这件事只有一个入口，就是前置操作节点。

`max_iteration_count` 默认取 5，含义是「单次运行最多允许五轮工具调用」。大模型的每一轮都可能发起工具调用，工具结果会回灌给模型再触发下一轮。没有上限时，一个陷入死循环的模型可以无限次调用工具，把额度、时间和队列都耗光。五次是一个偏保守的经验值，正常业务用不完，异常循环能被很快掐断。

## 队列管理器从单队列到按任务分发

队列管理器是这次改造里结构变化最大的一块。

改造前，`AgentQueueManager` 实例持有一条 `Queue`，`task_id` 是构造参数。这套结构隐含了一个前提：一个智能体实例同时只跑一个任务。Runnable 化之后这个前提不成立了，因为批量执行意味着同一个实例要同时驱动多次运行。

| 项 | 改造前 | 改造后 |
|---|---|---|
| 队列字段 | 单条 `q` | `queens` 字典，键为 task_id，值为队列 |
| `task_id` 位置 | 构造参数 | 每次调用的入参 |
| 队列获取 | 直接用 `self.q` | 私有方法按 task_id 取，取不到就新建 |
| Redis 客户端 | 构造参数传入 | 内部通过注入器获取 |
| `listen` | 无参 | 接收 task_id |
| `publish` | 接收事件 | 接收 task_id 与事件 |
| `publish_error` | 接收错误 | 接收 task_id 与错误 |
| `stop_listen` | 无参 | 接收 task_id |
| `_is_stopped` | 无参 | 接收 task_id |

字典是并发隔离的边界。一个智能体实例同时跑三个任务，就有三条队列，键分别是三个 task_id。事件只往自己那条队列里投，监听也只从自己那条队列里取，互不干扰。这也是批量执行能成立的前提。

新增的取队列方法逻辑是三步：先按 task_id 从字典里查，查不到就新建一条队列；新建的同时写入缓存键，表示这个任务已经开始；最后把队列塞回字典再返回。第一次执行之后，后续调用就能直接命中字典，不用重复创建。

缓存键由类方法生成，形如 `task_` 加上 task_id 的字符串形式。它的值是调用者前缀加上用户标识，前缀由 `invoke_from` 决定：来自 Web 应用或调试页面的用 `account`，来自开放 API 的用 `end-user`。缓存键有两个用途，一是标记这个任务已经开始，二是给停止调试的接口提供反查入口。

Redis 客户端改成内部获取，也是这次结构调整的直接结果。管理器现在的生命周期跟着智能体实例走，与某一次具体请求无关，构造参数越少越不容易在多处调用点传错。项目里本来就有依赖注入的入口，内部通过注入器拿到的 Redis 客户端和外部传进来的是同一个对象，差别只在于构造的位置。

事件投递侧有一个重要语义。`publish` 在把事件放进队列之后，会检查事件类型：如果落在停止、错误、超时、智能体结束这四类里，就自动调用 `stop_listen`。`stop_listen` 往队列里塞一个空值，监听生成器读到空值就跳出循环。这四类事件的共同点是「这次执行不会再有输出了」，收到它们就意味着可以收尾。

```mermaid
graph TD
    N1["前置操作节点"] -->|"AGENT_MESSAGE"| Q["queens 字典中 task_id 对应的那条队列"]
    N2["大语言模型节点"] -->|"AGENT_MESSAGE"| Q
    N3["工具节点"] -->|"AGENT_ACTION"| Q
    Q --> L["listen 按 task_id 取生成器"]
    L --> S["接口层逐条转发给前端"]
    N1 -->|"AGENT_END"| T["publish 触发 stop_listen"]
    N2 -->|"AGENT_END"| T
    T --> L
```

监听循环内部有三个固定节奏：整体超时 600 秒；每 10 秒往队列里发一次 ping 保活事件，避免上游连接被判定为空闲而断开；每一轮循环都查一次停止标记，命中就发停止事件。

## BaseAgent 如何接入 Runnable 协议

`BaseAgent` 是这次改造的中枢。它同时承担两个角色：智能体的抽象基类，以及 LangChain 的 Runnable 组件。

继承关系上有两个基类：一个是可序列化类，来自 `langchain_core.load`；另一个是 `Runnable`，来自 `langchain_core.runnables`。LangChain 也提供了一个把两者合在一起的 `RunnableSerializable`，语义上等价。

可序列化这一半不是可有可无的装饰。Runnable 组件如果不能序列化，就无法被保存、无法被版本化、无法在工作流定义里被引用。智能体配置在平台上是要能被存下来再还原出来的，可序列化能力就是这件事的技术前提。

构造这一层有三个必须遵守的约束，都是 pydantic `BaseModel` 带来的。

第一，重写构造函数必须转发参数。基类本质上是 `BaseModel`，它自己有一套完整的字段初始化流程。如果子类重写构造函数却不调用父类的初始化，模型的字段就根本没有被初始化，后续访问任何字段都会拿到空值或直接报错。正确写法是显式接收可变参数并原样转发给父类。

第二，公共字段必须显式传值给父类。`llm` 与 `agent_config` 这两个字段是在子类里声明的，父类的初始化流程看不到它们，必须显式交过去，父类才能把它们写进实例。

第三，私有属性必须显式声明。pydantic 会把下划线开头的名字当作私有属性处理，但不会自动把它写进实例的内部字典，子类就读不到。显式声明成私有属性描述器并给出默认值之后，子类可以正常访问，读不到未初始化值的情况也不会出现。

这个类里有两个私有属性：`_agent` 是 LangGraph 编译后的状态图程序，类型是编译后的状态图类型；`_agent_queue_manager` 是队列管理器实例。

图程序本身由抽象方法 `_build_agent` 提供。父类的实现里直接抛出未实现错误，提示 build agent 未实现，强制子类必须实现它。这样一来，基类只管协议与生命周期，图的形状完全交给子类，基类和实现之间不会互相牵扯。

还需要给模型配置打开一个开关：允许任意类型。因为 `_agent` 与队列管理器都不是 pydantic 内置认识的类型，默认的校验会直接拦下它们。打开之后字段可以接收任意类型，而且不需要校验器。这两个字段本身就是私有属性，不参与对外的序列化，打开这个开关没有副作用。

对外暴露的方法有三个。

| 方法 | 签名要点 | 返回 | 本讲状态 |
|---|---|---|---|
| `invoke` | 输入 `AgentState`，可选的 `RunnableConfig` | `AgentResult` | 占位，等开放 API 模块 |
| `stream` | 输入 `AgentState` | 生成器，逐条产出 `AgentInput` | 已实现 |
| `_build_agent` | 无参 | 编译后的状态图 | 抽象方法，由子类实现 |

`invoke` 暂时只占位是有客观原因的。一次性响应需要把审核提示、工具调用过程、答案片段全部汇总成一段最终答案，响应体的结构要跟开放 API 模块对齐，而那个模块的接口还没定。流式路径逐条产出事件，不依赖最终响应结构，所以先做流式。

顺带一个命名上的调整：`AgentQueueEvent` 改名成 `AgentInput`，语义从队列事件模型变成智能体推理与观察的输出内容。名字改完，队列管理器往上推送的东西、接口层往外转发的東西，才真正是同一种东西。

## 流式执行：子线程、队列与生成器

`stream` 的实现只有四步，但它把 Runnable 的接口契约和 LangGraph 的阻塞执行桥接了起来。

第一步，检测子类是否已经构建出智能体。私有属性 `_agent` 不存在就抛出异常，提示「智能体未成功构建，请核实后尝试」。这个检查放在最前面，因为后面每一步都要用到它，缺失时早失败比让调用方拿到一个空生成器要好。

第二步，初始化本次执行的数据。从输入状态里取 task_id，取不到就现场生成一个；取历史消息列表，取不到就当成空列表，也就是没有短期记忆；取迭代次数，取不到就是零。

第三步，创建子线程并立即启动。线程的目标是图程序自身的输入方法，参数是刚才准备好的输入状态。

第四步，调用队列管理器监听，把 task_id 交给监听方法，返回生成器。

```mermaid
sequenceDiagram
    participant C as 调用方
    participant A as BaseAgent.stream
    participant T as 子线程
    participant G as LangGraph 图程序
    participant Q as 队列管理器
    C->>A: stream 传入 AgentState
    A->>A: 校验 _agent 是否已构建
    A->>A: 补齐 task_id 与 history
    A->>T: 启动线程执行图程序
    A->>Q: listen 传入 task_id
    T->>G: 前置审核与长期记忆召回
    G->>Q: 推送 AGENT_MESSAGE
    Q-->>A: 队列出队
    A-->>C: 产出一条 AgentInput
    T->>G: 大语言模型节点与工具节点
    G->>Q: 推送 AGENT_END
    A-->>C: 产出结束事件后生成器结束
```

第四步为什么必须开线程，原因是 LangGraph 的图程序是同步阻塞的，跑完整个图才返回。而流式接口要的是过程：审核命中了要马上知道，模型吐出第一个 token 就要马上转发。子线程负责跑图，主线程负责从队列读，两条线并行。图程序在节点里往队列推事件，监听生成器逐条产出，外部拿到的就是一条真实的过程流。

这一步的收益不只是「不阻塞」。队列字典提供了并发的隔离边界，一次请求一条队列，任务之间互不干扰。这也解释了为什么 task_id 必须一路跟到底：从接口进来的请求标识，到状态，到队列，到事件，到生成器输出，每一个环节都要能对上是同一次执行。

队列管理器还会以只读属性的形式暴露给外部。外部能拿到这个引用去做停止检测，但拿不到修改入口。

## FCAgent 图结构：前置操作节点

`FunctionCallAgent` 实现 `_build_agent`，返回编译后的图程序。这次改造在图结构里新增了一个节点，并且调整了起点。

改造前的起点是长期记忆召回节点。改造后起点换成前置操作节点，理由是输入审核必须发生在长期记忆召回之前。召回意味着要把用户的输入送进检索链路，检索侧会读取这段输入，长期记忆侧也可能把它写进去。如果审核放在召回之后，违规内容已经被检索链路看见了，也已经落进长期记忆了，后面再拦就只剩下「不让它出现在回复里」这一件事，拦得不彻底。

| 节点 | 输入 | 输出 | 职责 |
|---|---|---|---|
| 前置操作节点 | `AgentState` | `AgentState` | 前置操作，涵盖输入审核、数据预处理、条件编译 |
| 长期记忆召回 | `AgentState` | `AgentState` | 取长期记忆并并入系统消息，校验历史条数 |
| 大语言模型节点 | `AgentState` | `AgentState` | 迭代上限检查、绑定工具、流式生成 |
| 工具节点 | `AgentState` | `AgentState` | 逐个执行工具调用并把结果回灌 |

图里有两条条件边，判定方式是一样的：取状态里最后一条消息，看它的类型。

前置操作节点的条件边，如果最后一条是 AI 消息，说明输入审核命中并返回了预设响应，直接结束；否则放行到长期记忆召回节点。工具节点的条件边同样看最后一条消息的类型，决定是回到大语言模型节点继续下一轮，还是结束整张图。

前置操作节点内部的逻辑分三段。

第一段取数据：从状态里的配置取出审核配置；从状态里的消息列表取最后一条消息的内容作为待检测的输入。

第二段判开关：先看审核的总开关是否打开，再看输入审核这一项是否打开。两个开关都是分层的，总开关管全局，输入开关管单项。

第三段做检测并分岔。用服务层里已经写好的敏感词检测逻辑扫一遍。命中敏感词时，从审核配置的强制响应配置里取出预设响应，往队列推一条智能体消息事件，把预设响应同时放进推理内容和答案里，耗时记零；再推一条智能体结束事件；最后把预设响应包成一条 AI 消息返回。没有命中时返回空的消息列表，条件边据此放行。

这里有一个设计选择值得说清楚：条件边靠「最后一条消息是不是 AI 消息」来判断，而不是加一个专门的标志位字段。条件边本来就要读状态里的消息，用消息类型表达「审核已经拦截」是零成本的。加标志位则要让状态多一个字段，还要在两处同步维护。

长期记忆召回节点也做了两处调整：推送出去的数据结构统一换成新的输出内容类型；历史消息条数为奇数时不再直接抛异常中断流程，而是往队列推一条错误事件，同时用日志记录「智能体历史消息列表格式错误」，错误信息里把历史消息用 JSON 序列化带上，方便事后排查。

大语言模型节点是改动最密的一个节点，逻辑分成七步：先检测当前迭代次数是否超过上限；超限就不再调用模型，直接推一条超限提示消息与一条结束事件，返回一条 AI 消息模拟模型输出；没超限则绑定工具；取出模型；检测生成的内容；判断内容的类型并据此推送事件；最后把迭代次数加一。

内容类型的判断是关键。模型输出的片段如果带工具调用信息，说明模型要调工具，这时要把工具参数推给前端，让前端能看到「模型打算干什么」；如果内容是最终消息，说明答案已经生成，这时推一条智能体结束事件，监听侧收到之后收尾。这里不需要再手动调用停止监听，因为 `publish` 对结束事件已经内建了终止处理。

工具节点的改造是一层兜底。每个工具的执行都包在异常处理里。工具内部报错时不再让整个流程崩溃，而是跳过这个工具，把它的执行结果替换成一条「工具执行出错」并附带错误信息，然后把这信息回灌给模型，由模型自己决定下一步怎么办。

输出审核放在大语言模型节点内部。当内容类型判定为最终消息时，取出审核配置，判断总开关与输出审核开关是否打开，打开则用正则把答案里的敏感词逐个替换成两个星号，匹配时忽略大小写。替换后的内容同时进入推理内容与答案两处，保证推给前端的和返回给调用方的口径一致。

```mermaid
graph TD
    P["前置操作节点 输入审核"] --> C1{"条件边 最后一条是 AI 消息?"}
    C1 -->|"是"| E1["END"]
    C1 -->|"否"| R["长期记忆召回节点"]
    R --> L["大语言模型节点"]
    L --> C2{"条件边 最后一条消息类型"}
    C2 -->|"工具调用"| T["工具节点"]
    T --> L
    C2 -->|"最终消息"| E2["END"]
```

## 迭代上限、工具异常与输出审核的三层收敛

这一讲处理的所有异常都遵循同一个原则：不中断进程，不丢上下文，把出错变成模型或调用方能读懂的一条消息。

| 失控点 | 触发条件 | 收敛动作 | 调用方看到的事件 |
|---|---|---|---|
| 无限循环 | 模型反复发起工具调用 | 迭代次数超限时不再调用模型，推送超限提示与结束事件 | 智能体消息加智能体结束 |
| 工具报错 | 工具内部抛异常 | 跳过该工具，结果替换成错误信息回灌模型 | 由模型自行决定是否重试 |
| 模型调用失败 | 模型调用抛异常 | 记录日志并推送错误事件 | 错误事件 |
| 历史格式错误 | 历史消息条数为奇数 | 记录日志并推送错误事件 | 错误事件 |
| 输出含敏感词 | 最终答案命中敏感词 | 正则替换为星号 | 已脱敏的智能体消息 |

三层收敛分别作用在不同层次。迭代上限管的是「次数」，防止失控的调用量；工具异常处理管的是「单点失败」，让一个坏工具不至于毁掉整轮推理；输出审核管的是「内容」，让不合规的答案在离开智能体之前就被改写。

超限的处理方式值得单独强调。它不是抛异常，也不是静默截断，而是用一条预设的提示文案模拟一次模型输出，然后把结束事件推出去。这样前端收到的仍然是一条正常的消息加一个正常的结束标记，整个会话在界面上是完整闭合的，用户看到的只是一条「迭代次数已超过限制，请重试」的回答，而不是一个红色报错框。

## 工程落点

这次改造涉及的模块按职责分成四层。实体层放状态、配置与事件模型；智能体层放基类与具体实现，基类负责 Runnable 协议与生命周期，具体实现负责图的形状；服务层提供敏感词检测这类可复用的业务逻辑；注入层提供依赖注入入口。

依赖方向是单向的：智能体层依赖实体层与服务层，服务层不反向依赖智能体层；注入层只被智能体层使用，用来在运行时取 Redis 客户端。

## 代码

模块在工程中的位置：

```text
llmops-api/
├── app/
│   └── http/
│       └── modules.py                     # injector 依赖注入入口
├── internal/
│   ├── core/
│   │   └── agent/
│   │       ├── agents/
│   │       │   ├── base_agent.py          # BaseAgent，继承可序列化类与 Runnable
│   │       │   └── function_call_agent.py # FCAgent，实现 _build_agent 与四个节点
│   │       └── entities/
│   │           ├── agent_entity.py        # AgentState 与 AgentConfig
│   │           └── queue_entity.py        # QueueEvent 与 AgentQueueEvent
│   ├── entity/
│   │   └── conversation_entity.py         # InvokeFrom 等会话实体
│   └── service/
│       └── app_service.py                 # 敏感词检测逻辑的来源
└── config.py                              # DefaultAppConfig，审核配置的默认值
```

状态结构，本讲扩充了任务标识与迭代计数：

```python
class AgentState:
    task_id: UUID
    iteration_count: int
    history: list[AnyMessage]
    long_term_memory: str
```

任务缓存键的生成规则，改造后由 task_id 决定而不是由构造时的固定值决定：

```python
def generate_task_belong_cache_key(cls, task_id: UUID) -> str:
    return f"task_{task_id}"
```

基类的骨架，构造参数、协议方法与抽象方法的分工都在这里：

```python
class BaseAgent(ABC):
    def __init__(self, llm: BaseLanguageModel, agent_config: AgentConfig, *args, **kwargs):
        ...
    def invoke(self, input: AgentState, config: Optional[RunnableConfig] = None) -> AgentResult:
        ...
```

大语言模型节点的骨架，流式生成与工具绑定都在这个节点里：

```python
def llm_node(self, state: AgentState) -> AgentState:
    ...
    for chunk in llm.stream(state["messages"]):
        ...
```

队列管理器的完整实现，是本讲结构改动最集中的一个文件：

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
import queue
import time
import uuid
from queue import Queue
from typing import Generator
from uuid import UUID

from redis import Redis

from internal.core.agent.entities.queue_entity import AgentQueueEvent, QueueEvent
from internal.entity.conversation_entity import InvokeFrom


class AgentQueueManager:
    """智能体队列管理器"""
    q: Queue
    user_id: UUID
    task_id: UUID
    invoke_from: InvokeFrom
    redis_client: Redis

    def __init__(
            self,
            user_id: UUID,
            task_id: UUID,
            invoke_from: InvokeFrom,
            redis_client: Redis,
    ) -> None:
        """构造函数，初始化智能体队列管理器"""
        # 1.初始化数据
        self.q = Queue()
        self.user_id = user_id
        self.task_id = task_id
        self.invoke_from = invoke_from
        self.redis_client = redis_client

        # 2.判断用户的类型生成不同的缓存键前缀(debugger/app/service_api)
        user_prefix = "account" if invoke_from in [InvokeFrom.WEB_APP, InvokeFrom.DEBUGGER] else "end-user"

        # 3.设置任务对应的缓存键，代表这次任务已经开始了
        self.redis_client.setex(
            self.generate_task_belong_cache_key(task_id),
            1800,
            f"{user_prefix}-{str(user_id)}",
        )

    def listen(self) -> Generator:
        """监听队列返回的生成式数据"""
        # 1.定义基础数据记录超时时间、开始时间、最后一次ping通时间
        listen_timeout = 600
        start_time = time.time()
        last_ping_time = 0

        # 2.创建循环队列执行死循环读取数据，直到超时或者数据读取完毕
        while True:
            try:
                # 3.从队列中提取数据并检测数据是否存在，如果存在则使用yield关键字返回
                item = self.q.get(timeout=1)
                if item is None:
                    break
                yield item
            except queue.Empty:
                continue
            finally:
                # 4.计算获取数据的总耗时
                elapsed_time = time.time() - start_time

                # 5.每10秒发起一个ping请求
                if elapsed_time // 10 > last_ping_time:
                    self.publish(AgentQueueEvent(
                        id=uuid.uuid4(),
                        task_id=self.task_id,
                        event=QueueEvent.PING,
                    ))
                    last_ping_time = elapsed_time // 10

                # 6.判断总耗时是否超时，如果超时则往队列中添加超时事件
                if elapsed_time >= listen_timeout:
                    self.publish(AgentQueueEvent(
                        id=uuid.uuid4(),
                        task_id=self.task_id,
                        event=QueueEvent.TIMEOUT,
                    ))

                # 7.检测是否停止，如果已经停止则添加停止事件
                if self._is_stopped():
                    self.publish(AgentQueueEvent(
                        id=uuid.uuid4(),
                        task_id=self.task_id,
                        event=QueueEvent.STOP,
                    ))

    def stop_listen(self) -> None:
        """停止监听队列信息"""
        self.q.put(None)

    def publish(self, agent_queue_event: AgentQueueEvent) -> None:
        """发布事件信息到队列"""
        # 1.将事件添加到队列中
        self.q.put(agent_queue_event)

        # 2.检测事件类型是否为需要停止的类型，涵盖STOP、ERROR、TIMEOUT、AGENT_END
        if agent_queue_event.event in [QueueEvent.STOP, QueueEvent.ERROR, QueueEvent.TIMEOUT, QueueEvent.AGENT_END]:
            self.stop_listen()

    def publish_error(self, error) -> None:
        """发布错误信息到队列"""
        self.publish(AgentQueueEvent(
            id=uuid.uuid4(),
            task_id=self.task_id,
            event=QueueEvent.ERROR,
            observation=str(error),
        ))

    def _is_stopped(self) -> bool:
        """检测任务是否停止"""
        task_stopped_cache_key = self.generate_task_stopped_cache_key(self.task_id)
        result = self.redis_client.get(task_stopped_cache_key)

        if result is not None:
            return True
        return False

    @classmethod
    def generate_task_belong_cache_key(cls, task_id: UUID) -> str:
        """生成任务专属的缓存键"""
        return f"generate_task_belong:{str(task_id)}"

    @classmethod
    def generate_task_stopped_cache_key(cls, task_id: UUID) -> str:
        """生成任务已停止的缓存键"""
        return f"generate_task_stopped:{str(task_id)}"
```

队列事件模型，事件类型枚举与事件载荷都在这里：

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from enum import Enum
from uuid import UUID

from pydantic import BaseModel, Field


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


class AgentQueueEvent(BaseModel):
    """智能体队列事件模型"""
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
```

会话实体，被队列管理器用来区分调用来源：

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from enum import Enum

from langchain_core.pydantic_v1 import BaseModel, Field

# 摘要汇总模板
SUMMARIZER_TEMPLATE = """逐步总结提供的对话内容，在之前的总结基础上继续添加并返回一个新的总结。

EXAMPLE
当前总结:
人类询问 AI 对人工智能的看法。AI 认为人工智能是一股向善的力量。

新的会话:
Human: 为什么你认为人工智能是一股向善的力量？
AI: 因为人工智能将帮助人类发挥他们全部的潜力。

新的总结:
人类询问AI对人工智能的看法，AI认为人工智能是一股向善的力量，因为它将帮助人类发挥全部潜力。
END OF EXAMPLE

当前总结:
{summary}

新的会话:
{new_lines}

新的总结:"""

# 会话名字提示模板
CONVERSATION_NAME_TEMPLATE = "请从用户传递的内容中提取出对应的主题"


class ConversationInfo(BaseModel):
    """你需要将用户的输入分解为“主题”和“意图”，以便准确识别用户输入的类型。
    注意：用户的语言可能是多样性的，可以是英文、中文、日语、法语等。
    确保你的输出与用户的语言尽可能一致并简短！

    示例1：
    用户输入: hi, my name is LiHua.
    {
        "language_type": "用户的输入是纯英文",
        "reasoning": "输出语言必须是英文",
        "subject": "Users greet me"
    }

    示例2:
    用户输入: hello
    {
        "language_type": "用户的输入是纯英文",
        "reasoning": "输出语言必须是英文",
        "subject": "Greeting myself"
    }

    示例3:
    用户输入: www.imooc.com讲了什么
    {
        "language_type": "用户输入是中英文混合",
        "reasoning": "英文部分是URL，主要意图还是使用中文表达的，所以输出语言必须是中文",
        "subject": "询问网站www.imooc.com"
    }

    示例4:
    用户输入: why小红的年龄is老than小明?
    {
        "language_type": "用户输入是中英文混合",
        "reasoning": "英文部分是口语化输入，主要意图是中文，且中文占据更大的实际意义，所以输出语言必须是中文",
        "subject": "询问小红和小明的年龄"
    }

    示例5:
    用户输入: yo, 你今天怎么样?
    {
        "language_type": "用户输入是中英文混合",
        "reasoning": "英文部分是口语化输入，主要意图是中文，所以输出语言必须是中文",
        "subject": "询问我今天的状态"
    }"""
    language_type: str = Field(description="用户输入语言的语言类型声明")
    reasoning: str = Field(description="对用户输入的文本进行语言判断的推理过程，类型为字符串")
    subject: str = Field(description=(
        "对用户的输入进行简短的总结，提取输入的“意图”和“主题”，"
        "输出语言必须和输入语言保持一致，尽可能简单明了，"
        "尤其是用户问题针对模型本身时，可以通过适当的方式加入趣味性。"
    ))


# 建议问题提示词模板
SUGGESTED_QUESTIONS_TEMPLATE = "请根据传递的历史信息预测人类最后可能会问的三个问题"


class SuggestedQuestions(BaseModel):
    """请帮我预测人类最可能会问的三个问题，并且每个问题都保持在50个字符以内。
    生成的内容必须是指定模式的JSON格式数组: ["问题1", "问题2", "问题3"]"""
    questions: list[str] = Field(description="建议问题列表，类型为字符串数组")


class InvokeFrom(str, Enum):
    """会话调用来源"""
    SERVICE_API = "service_api"  # 开放api服务调用
    WEB_APP = "web_app"  # web应用
    DEBUGGER = "debugger"  # 调试页面


class MessageStatus(str, Enum):
    """会话状态"""
    NORMAL = "normal"  # 正常
    STOP = "stop"  # 停止
    ERROR = "error"  # 出错
```

启动命令：

```bash
pip install -r requirements.txt
python app/http/app.py
```

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| `langchain_core.runnables` | `Runnable` | 约定 `invoke` 与 `stream` 的统一接口 | 抽象基类 |
| `langchain_core.runnables` | `RunnableSerializable` | 组合 Runnable 与可序列化能力 | 抽象基类 |
| `langchain_core.runnables` | `RunnableConfig` | 运行时配置，`invoke` 的可选参数 | 配置对象 |
| `langchain_core.load` | `Serializable` | 可序列化基类，提供转储与还原能力 | 抽象基类 |
| `langchain_core.language_models` | `BaseLanguageModel` | 大模型统一类型，支持绑定工具与流式输出 | 模型实例 |
| `langgraph.graph.state` | `CompiledStateGraph` | 编译后的状态图，节点的执行单元 | 编译结果 |
| `pydantic` | `BaseModel` | 字段声明与校验的基类 | 模型实例 |
| `pydantic` | `PrivateAttr` | 声明不参与序列化的私有属性并给默认值 | 属性描述器 |
| `pydantic` | `ConfigDict` | `arbitrary_types_allowed` 放开自定义类型的校验 | 配置字典 |
| `threading` | `Thread(target=, args=)` | 把阻塞的图执行挪到子线程 | 线程对象 |
| `uuid` | `uuid4()` | 生成一次执行的任务标识 | `UUID` |
| `injector` | `injector.get(Redis)` | 从依赖注入容器取实例 | Redis 客户端 |
| `redis` | `setex(key, ttl, value)` | 写入带过期时间的任务标记 | 布尔值 |
| `redis` | `get(key)` | 读取任务的停止标记 | 字节串或 `None` |

## Demo 示例

整条链路的验证按下面的顺序走一遍，每一步都能观察到对应的事件。

| 步骤 | 操作 | 预期 |
|---|---|---|
| 一 | 安装依赖并启动服务 | 服务起来，Redis 连接正常 |
| 二 | 在应用调试页发一条普通消息 | 前端逐条收到智能体消息事件，最后收到智能体结束事件 |
| 三 | 同一会话再发一条 | 历史消息以人机成对的结构进入长期记忆召回节点，不报格式错误 |
| 四 | 输入含敏感词的文本 | 不调用大模型，直接收到预设响应事件与结束事件 |
| 五 | 让模型调用一个会抛异常的工具 | 工具报错被捕获，模型收到工具执行出错的信息后自行决定下一步 |
| 六 | 让模型连续发起工具调用超过五轮 | 第六轮不再调用模型，返回超限提示与结束事件 |
| 七 | 同一智能体并发跑两个任务 | 两个任务的事件互不串台，各自进入自己的队列 |
| 八 | 调用停止调试接口后继续发消息 | 任务收到停止事件，监听生成器正常结束 |

第四步是本讲改动最直接的体现。改造前，敏感词检测在接口层完成，检测到违规就直接返回；改造后检测下沉到前置操作节点，接口层不再重复实现一遍规则。验证时如果输入违规文本之后仍然看到大模型被调用，说明前置操作节点没有挂到起点上，或者条件边的判定写反了。

第五步验证的是容错而不是拦截。工具报错之后流程不中断，模型会拿到一条错误信息作为工具结果，可能换一条路走，也可能直接给出答案。无论哪种情况，前端都不会看到一个未捕获的异常。

第七步验证并发隔离。如果两个任务的事件串台，说明队列字典的键没有按 task_id 取，或者推送事件时漏传了 task_id。这是本次改造最容易出错的地方，因为漏传 task_id 不会报错，只会让事件进错队列。

第八步验证的是终止链路。停止接口在 Redis 里写入停止标记，监听循环下一轮读到标记后推送停止事件，`publish` 收到停止事件自动停止监听，生成器结束。

## 面试可能被问到的问题

**把智能体改成 Runnable 之后，业务逻辑有变化吗？**

没有。Runnable 化改的是对外契约，图结构、工具绑定、记忆召回、审核规则这一层业务语义一行未动，改动全部集中在基类的继承关系、构造函数、状态字段和队列管理器的方法签名上。这也是本次重构刻意守住的边界：契约变更和业务变更如果混在一起，线上出问题时无法判断根因。

**为什么 BaseAgent 要同时继承可序列化类和 Runnable？**

Runnable 提供统一的可调用接口，序列化能力提供转储与还原。智能体配置在平台上要能被存下来再还原出来，没有序列化能力就做不到。两者的组合在 LangChain 里也有对应的 `RunnableSerializable`。

**重写 BaseModel 的构造函数时，为什么必须把可变参数转发给父类？**

因为基类本身就是 `BaseModel`，它有一整套字段初始化流程。子类不调用父类初始化，模型的字段就根本没有被初始化，后续访问任何字段都会拿到空值或直接报错。转发参数是唯一正确的做法。

**为什么 `_agent` 这类私有属性要用 PrivateAttr 显式声明？**

pydantic 会把下划线开头的名字当作私有属性处理，但不会自动写进实例的内部字典，子类读不到。显式声明成私有属性描述器并给默认值之后，子类可以正常访问，也不会出现读取未初始化值的情况。

**模型配置里打开允许任意类型，是为了解决什么问题？**

`_agent` 是编译后的状态图，队列管理器是自定义类，这些都不是 pydantic 内置认识的类型，默认校验会直接拦下。打开之后字段可以接收任意类型且不需要校验器。这两个字段是私有属性，不参与对外序列化，打开开关没有副作用。

**队列管理器为什么要按 task_id 建字典，而不是一个实例一条队列？**

Runnable 化的一个直接收益是批量执行，同一个实例要能同时驱动多次运行。单队列加构造期固定的 task_id 做不到，并发的两个任务会互相消费对方的事件。字典以 task_id 为键，天然提供了隔离边界。

**缓存键里为什么要区分 account 与 end-user 两种前缀？**

调用来源不同，缓存的语义不同。来自 Web 应用和调试页面的调用带账号信息，开放 API 的调用可能是终端用户。两种前缀混在一起会导致停止标记查错或者串号。按来源分段是最简单的隔离手段。

**`publish` 为什么要把停止、错误、超时、智能体结束这四类事件当成终止信号？**

这四类事件的共同语义是「这次执行不会再有输出了」。收到它们就意味着可以收尾，没必要继续空等队列直到超时。自动停止监听让收尾逻辑集中在一处，不用在每个发布点各写一遍。

**Redis 客户端为什么改成内部获取，而不是继续由构造函数传入？**

改造后管理器的生命周期跟着智能体实例走，与某一次具体请求无关，构造参数越少越不容易在多处调用点传错。项目里本来就有依赖注入入口，内部获取和外部传入拿到的是同一个对象。

**`invoke` 与 `stream` 为什么要分成两个方法？**

两者的响应形状完全不同。流式逐条产出事件，不依赖最终响应体结构；一次性响应需要把审核提示、工具过程、答案片段汇总成一段最终答案，依赖开放 API 模块的响应体定义，那个模块还没定。所以流式先实现，一次性留占位。

**为什么流式执行要开一个子线程？**

LangGraph 的图程序是同步阻塞的，跑完整个图才返回。流式要的是过程，模型吐出第一个 token 就要转发出去。子线程跑图，主线程读队列，两条线并行才能拿到真正的过程流。

**前置操作节点为什么必须放在长期记忆召回节点之前？**

召回意味着把用户输入送进检索链路，长期记忆侧也可能把它写进去。审核放在召回之后，违规内容已经被检索链路看见、也已经落进长期记忆，拦不干净。审核必须前置。

**条件边为什么靠最后一条消息的类型判断走向，而不是加一个标志位？**

条件边本来就要读状态里的消息，用消息类型表达「审核已拦截」是零成本的。加标志位会让状态多一个字段，还要在写标志位的节点和读标志位的条件边两处同步维护，容易出现状态不一致。

**`iteration_count` 为什么要放进状态，而不是放进配置？**

配置是这次运行的边界条件，状态是这次运行的累计数据。带工具的智能体会反复重新进入同一个节点，函数内的局部变量每次都是新的，跨轮次累计只能落在状态上。放进配置会导致每一轮都读回初值，上限永远触发不了。

**工具执行抛异常时，为什么不直接打断流程，而是把错误信息回灌给模型？**

模型是有能力自己绕开坏工具的。回灌错误信息之后，模型可能换一条路、可能换一个参数重试、也可能直接给出答案，容错空间比直接中断大得多。直接中断则等于一个次要工具的故障毁掉整轮推理。

**历史消息条数为奇数时，为什么改成推送错误事件而不是直接抛异常？**

抛异常会中断流程，用户看到的是一次硬失败。推送错误事件则把「历史格式不对」这个事实如实告诉调用方，同时用日志把完整的上下文记下来，方便修复会话数据。会话数据是持久化的，坏了可以修；一次正在跑的推理没必要陪葬。

**输出审核为什么放在大语言模型节点里，而不是在接口返回前统一处理？**

模型节点里能拿到完整的原始内容，包括推理内容与最终答案，两处可以同时改写，保证口径一致。放到接口返回前处理只能改最终答案，推理内容里的敏感词会漏出去。越靠近生成点的审核覆盖越完整。

## 参考文档

- [LangChain Runnable 概念文档](https://python.langchain.com/docs/concepts/runnables/)：`invoke` 与 `stream` 的统一接口约定以及组件组合方式，对应「从智能体对象到 Runnable 组件」与「BaseAgent 如何接入 Runnable 协议」两节
- [LangChain 流式输出文档](https://python.langchain.com/docs/concepts/streaming/)：流式接口的调用方式与迭代器语义，对应「流式执行：子线程、队列与生成器」一节
- [LangGraph 官方文档](https://langchain-ai.github.io/langgraph/)：状态图、节点、条件边与编译后的图程序，对应「FCAgent 图结构：前置操作节点」一节

## 总结

本讲围绕把智能体改造成 Runnable 组件展开，要点如下。

- **Runnable 化只换契约不改业务**：图结构、工具绑定、记忆召回、审核规则一行未动，改动集中在基类继承、构造函数、状态字段与队列管理器签名。
- **状态里必须承载 task_id 与迭代计数**：task_id 让图内任意节点都能给事件标注归属，迭代计数是跨轮次累计的唯一可靠位置，两者的根源都是节点会被反复重新进入。
- **队列按 task_id 建字典**：单队列加固定 task_id 撑不起批量执行，字典是并发的隔离边界；`publish` 对停止、错误、超时、结束四类事件自动收尾。
- **BaseModel 带来三条构造约束**：可变参数转发给父类、公共字段显式传值、私有属性用 PrivateAttr 显式声明，再打开允许任意类型才能装下自定义类。
- **流式靠线程加队列加生成器**：子线程跑图，主线程读队列，队列字典保证并发隔离，task_id 一路贯穿到事件与输出。
- **输入审核必须前置**：审核放在长期记忆召回之前，才能在内容进入检索链路与长期记忆之前就拦下来。
- **三层收敛不做硬失败**：迭代上限用预设提示模拟输出，工具异常回灌模型自行决策，输出审核在节点内脱敏，三者都不中断流程也不丢上下文；`invoke` 因最终响应结构未定而留占位，先落地不依赖最终结构的流式路径。

相关度：100%。是否需要继续：否。代码是否可运行：否。
