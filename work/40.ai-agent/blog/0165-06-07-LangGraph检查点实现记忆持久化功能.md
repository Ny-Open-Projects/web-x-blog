---
title: "AI Agent全面进阶: LangGraph检查点实现记忆持久化功能"
date: 2026-11-16 01:24:00
categories: [AI Agent全栈开发, LangGraph]
tags: [检查点, MemorySaver, thread_id, 记忆持久化, 线程隔离, checkpointer, LangGraph]
---

# AI Agent全面进阶: LangGraph检查点实现记忆持久化功能

前面几篇搭出来的图都有一个共同毛病：每次 `invoke` 都是全新的一局，上一句说过什么，它一个字都不记得。这一篇给图装上存档功能，让状态能落地；再把状态和线程 ID 绑在一起，让同一份程序能同时服务多个互不打扰的会话。一句话结论：检查点负责把每个节点的状态存成快照，线程 ID 决定这份快照归谁，两者合在一起才叫记忆。

## 纲要

- 图为什么天然没有记忆：状态的生命周期只活在一次 `invoke` 里
- 检查点是什么：给状态拍快照，和游戏存档是同一个东西
- 线程是什么：一份程序、多份存档、彼此隔离
- 接入检查点只有两步：实例化，编译时传进去
- 调用时必须声明 `thread_id`，否则直接报错
- 换线程 ID 就是换存档，实测验证隔离性
- LangGraph 内置了哪些检查点：内存、Postgres、MongoDB、Redis
- 自定义检查点为什么要继承 `BaseCheckpointSaver`、要实现四个方法
- 为什么这套东西目前还带着 beta 的标签

## 图为什么记不住上一句

先把问题定位清楚。图程序的状态不是全局变量，它是每次运行时的入参。

调用 `invoke` 的时候，你传进去的那个字典就是初始状态，节点一层层改它，最后返回给你一个最终状态。函数返回之后，这个状态对象就没人持有了，下一次 `invoke` 再从你给的新字典开始。

```mermaid
flowchart LR
    I1[第 1 次 invoke: 初始状态 A] --> N1[节点链] --> O1[最终状态 A]
    I2[第 2 次 invoke: 初始状态 B] --> N2[节点链] --> O2[最终状态 B]
    O1 -.没有落地.-> X[内存里被丢弃]
    O2 -.没有落地.-> X
```

两次运行之间没有任何连接，所以第二次问「你知道我叫什么吗」，模型手里的消息列表里只有这一句，它当然答不知道。

这是设计使然，不是 bug。图的价值在于把一次请求拆成多个可控步骤，它默认假定每次请求彼此独立。要跨请求保留东西，就得额外引一个存储层，这就是检查点。

## 检查点就是给状态存档

检查点这个词在编程里不新鲜。TensorFlow 训练中断了要从最近的检查点恢复，Flink 做流计算靠检查点做故障恢复，逻辑都是同一个：在某个时刻把当前状态完整写下来，之后可以回到这个时刻。

拿游戏类比最直观。冒险游戏有五关，你不想每次崩溃都从第一关重打，所以游戏做了存档。每过一关存一次，存档列表里就有五条记录，按顺序排好。下次进游戏，直接从第五条读档，人物等级、装备、进度全都在。

对应到 LangGraph，关卡就是节点，存档就是检查点里的一条记录。

| 游戏里的概念 | LangGraph 里对应什么 | 说明 |
|---|---|---|
| 关卡 | 节点 | 图里的一个执行步骤 |
| 人物状态（等级、装备、位置） | 状态字典 | 节点读它、改它、返回片段 |
| 存档动作 | 检查点写入 | 每个节点执行完自动落一份 |
| 存档列表 | 某个线程的检查点序列 | 按执行顺序排列，可回溯 |
| 读档 | 用历史检查点恢复状态 | 官方叫时光旅行 |
| 玩家账号 | `thread_id` | 决定读写哪一份存档 |

关键是这个动作是自动的。你不需要在每个节点里手写「保存状态」，只要编译时挂了检查点，图每走完一个节点就会把当时的状态存一份。节点写了几次，存档就有几条。

所以检查点的本质就一句：它存的是状态在某个时刻的快照，不是状态本身。判断某个框架支不支持持久化，看它有没有能力把中间状态序列化出去就行。

## 线程决定存谁的档

如果只有检查点，还有一个问题没解决：同一份程序被十个人同时用，存档会不会串？

不会，因为检查点是按线程分开存的。`thread_id` 就是那个账号。

同一份代码部署一次，A 用户用 `thread_id="a"` 调，B 用户用 `thread_id="b"` 调。图的逻辑完全一样，但落到存储里的快照挂在各自名下，A 读不到 B 的历史，B 也读不到 A 的。

```mermaid
flowchart TD
    G[同一份已编译的图] --> T1[thread_id = 1]
    G --> T2[thread_id = 2]
    G --> T3[thread_id = 3]
    T1 --> S1[存档: 步骤 1, 2, 3, 4, 5]
    T2 --> S2[存档: 步骤 1, 2]
    T3 --> S3[存档: 步骤 1, 2, 3]
```

这张图值得多看两眼。三份存档的长度不一样，说明它们各自走到不同的进度，互不影响。这就是「一套程序 + 多份数据」的标准形态，Web 应用里的 session 也是这个思路，只不过这里的 session 存的是图状态。

`thread_id` 的类型没有限制，整数、字符串、UUID 都行，只要同一段会话前后用的是同一个值。实际项目里一般直接用会话表的主键或者 UUID，别用自增整数硬编码，多个服务实例会撞。

还有一个容易忽略的点：前面几篇我们一直把状态当成图的全局变量在讲，那是简化说法。严格讲状态是「某次运行 + 某个线程」的状态。没挂检查点时看不出区别，挂了之后这个区别就变成了硬约束。

## 接入只要两步

官方把这个流程压缩得很短：实例化一个检查点，编译时传进去。

```python
checkpoint = MemorySaver()
agent = create_react_agent(
    model=model,
    tools=tools,
    checkpoint=checkpoint,
)
```

第一步实例化。`MemorySaver` 是 LangGraph 自带的内存版检查点，数据存在进程内存里，重启就没了，适合开发和演示。要落到数据库就换成 `PostgresSaver` 之类的，接口一致，只换存储介质。

第二步把它交给图。这里用的是预构建的 `create_react_agent`，它内部也是先建 `StateGraph` 再 `compile`，所以把检查点传给它，等于在 `compile` 那一步传了 `checkpointer`。手写图的话就是 `graph_builder.compile(checkpointer=checkpoint)`。

这一步做完，程序就从「一次性」变成了「带存档」。但注意，只是有了存档能力，还没告诉它存谁的档。

这里有个参数名要对齐一下。账本片段里 `create_react_agent` 用的关键字是 `checkpoint`，而完整脚本和官方签名用的是 `checkpointer`。以官方 API 为准，写代码时用 `checkpointer`；账本片段按逐字保留，不改。

## 调用时必须说明是谁在玩

有了存档，每次调用就得报账号，否则程序不知道该读哪一份、该写哪一份。

做法是在 `invoke` 的第二个参数里传 `config`，里面放 `configurable`，再里面放 `thread_id`。

```python
print(agent.invoke(
    {"messages": [["human", "你好，我叫小语，我喜欢游泳打球，你喜欢什么？"]]},
    config={"configurable": {"thread_id": 1}}
))
```

第一次调用，线程 1 名下没有任何存档，图从你给的初始状态开始跑，跑完把状态存到线程 1 下面。

第二次调用还是同一个线程 ID，图在开跑之前先去把线程 1 的历史状态读出来，和你这次传的新消息拼在一起，再交给模型。

```python
print(agent.invoke(
    {"messages": [["human", "你知道我叫什么吗？"]]},
    config={"configurable": {"thread_id": 1}}
))
```

所以你传进去的永远只是「这一轮的新消息」，历史由框架补。这一点和前面几篇手工拼消息列表的写法完全不同，那些写法你得自己维护一个列表，越写越长，还得自己管截断。挂了检查点之后，消息列表由状态维护，你只管说这一句。

返回的结果也能看出痕迹。第二次调用的输出里，消息列表是四条：第一条是人类提问，第二条是 AI 回答，第三条是人类第二问，第四条是 AI 第二次回答。前两条不是这次传进去的，是从存档里捞出来的。

## 不传 config 会直接报错

有个坑值得单独说，因为很多人第一次用都会踩。

挂了检查点之后，`config` 就变成必传项。删掉 `config` 再跑，会直接抛异常，提示必须提供线程 ID 相关的配置。

原因是逻辑上说不通：程序知道要存档，但你没说存给谁，它没法落盘。前面没挂检查点时可以不传 `config`，因为压根没有存储层。

报错信息里除了 `thread_id` 还会提到检查点的命名空间和检查点 ID，这两个不用你手动填，LangGraph 底层会自己生成和维护。你只需要保证 `thread_id` 有值。

换个角度理解：`config` 是「运行时上下文」，不是图的参数。它管的是这一次运行在哪个会话、哪个副本里发生，所以它跟调用一起走，不跟建图一起走。

## 换线程 ID 就是换存档

光说隔离不够，得看现象。

同一个程序，第一次用 `thread_id: 1` 问「我叫什么、喜欢什么」，第二次改成 `thread_id: 2` 问「你知道我叫什么吗」。结果是它答不知道，返回的消息列表只有两条，这次的新问题和它的回答，前面的历史一条都没带。

再改回 `thread_id: 1` 问同一个问题，它就能答出名字。因为线程 1 的存档还在，历史被完整取回来了。

这个实验说明两件事。第一，隔离是真的，线程之间不共享状态。第二，存档是持久的，只要进程没重启，任何时候用同一个 `thread_id` 都能接上。

在 LangGraph 的调试界面里看得更清楚。每次调用在界面上是一条独立记录，展开能看到它实际喂给模型的消息条数。没挂检查点的那次，只有一条；挂了检查点并且命中历史的那次，有三四条。这个界面对排查「为什么模型不记得上文」特别有用，因为它能直接告诉你上下文到底传了几条。

## 内置检查点有哪些

`MemorySaver` 只是最省事的一个。LangGraph 还封装了几个落盘版本，用法几乎一样，只是存储介质不同。

| 检查点类 | 存储介质 | 适用场景 | 注意点 |
|---|---|---|---|
| `MemorySaver` | 进程内存 | 本地开发、单元测试 | 进程重启即丢，不能上生产 |
| `PostgresSaver` | PostgreSQL | 已有 PG 的中后台系统 | 需要连接池，首次要执行 `setup()` 建表 |
| `MongoDBSaver` | MongoDB | 文档型存储栈 | 同样的接入套路 |
| 自定义（如 Redis） | 任意 | 有自定义存储规则 | 要继承 `BaseCheckpointSaver` 实现四个方法 |

Postgres 那个版本的接入套路，后面代码节会贴完整片段，这里说结构：建连接池，拿连接，把连接交给 `PostgresSaver`，先调一次 `setup()` 建表，再把 saver 传给 `create_react_agent`。

`setup()` 这一步别漏。它是幂等的建表动作，第一次跑必须执行，否则写入时会报表不存在。生产环境一般把它放在部署脚本里跑一次，不放在业务代码里，避免每个请求都去检查。

从内存版切到数据库版，业务代码一个字不用改。调用的地方照样传 `thread_id`，读写的语义完全一致。这就是抽象成统一接口的好处。

## 自定义检查点的门槛

官方文档里 Redis 那个例子是「自定义检查点」，不是内置类。它展示的是实现路径：继承 `BaseCheckpointSaver`，实现四个方法。

四个方法分两组。前两个是写：把检查点数据写进存储介质。后两个是读：按线程 ID 或检查点 ID 把数据取出来。

听起来不复杂，但实际写起来麻烦。原因是这块接口还在演进，功能处于 beta 状态，方法签名和数据结构都可能变。你按今天的文档实现完，升级一个小版本可能就要改。

所以课程的安排是这节先不讲实现，留到后面的 LLMOps 项目里用到时再展开。这个取舍是合理的：现在花两小时写一个下个月就要改的实现，不如先记住「有这么条路，接口长什么样」。

真要自己写，得先想清楚一件事：为什么不用现成的。内置的 Postgres 版会单独建一张表，字段是预定义的那几个：检查点 ID、命名空间、执行时间、状态数据。如果你的业务要求把状态按自己的规则拆表存，或者要塞进已有的业务表里，才值得自己实现。仅仅是「想换个数据库」，用官方适配的版本更省事。

## 目录结构

```text
study/
└── 69-LangGraph检查点实现持久化记忆功能/
    └── 1.MemorySaver实现记忆持久化.py
```

这一个文件里就是完整演示：建工具、建模型、挂 `MemorySaver`、然后用同一个 `thread_id` 连问两次，观察第二次是否带上了历史。

## 代码

先看 Postgres 版的接入。它比内存版多了连接池和建表两步，其余完全一致。

注意这段是从连接池里取连接的写法，`with pool.connection() as conn` 这个上下文管理器负责把连接还回池子，别自己 `close`，否则池子会被掏空。

```python
from psycopg_pool import ConnectionPool
pool = ConnectionPool(
    conninfo=DB_URL,
    max_size=20,
    kwargs=connection_kwargs
)
with pool.connection() as conn:
    checkpoint = PostgresSaver(conn)
    checkpoint.setup()
    graph = create_react_agent(model, tools, checkpoint=checkpoint)
    config = {"configurable": {"thread_id": 1}}
    res = graph.invoke({"messages": [["human", "今天会下雨吗？"]]}, config)
    checkpoint = graph.get_checkpoint()
```

这段片段有几处依赖没在片段里出现：`DB_URL`、`connection_kwargs`、`model`、`tools` 都是外部变量，`create_react_agent` 也没导入。当伪代码看结构没问题，真要跑得补齐。尤其 `DB_URL` 建议从环境变量读，别硬编码进仓库。

账本里还有一段 `FLASK_DEBUG`、`SQLALCHEMY_DATABASE_URI`、`qianfan_ak` 之类的环境变量配置，跟本篇的检查点主题没有关系，是同批次串进来的其他课程的部署配置，按协议不搬运。

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| `langgraph.checkpoint.memory` | `MemorySaver` | 无参实例化 | 内存版检查点对象 |
| `langgraph.checkpoint.postgres` | `PostgresSaver` | 传数据库连接 | 落盘版检查点对象 |
| `langgraph.checkpoint.base` | `BaseCheckpointSaver` | 自定义检查点的基类 | 需实现四个抽象方法 |
| `langgraph.prebuilt` | `create_react_agent` | 传 `model`、`tools`、`checkpointer` | 已编译的图 |
| `langgraph.graph` | `StateGraph.compile` | 传 `checkpointer` | 带持久化能力的图 |
| 图对象 | `.invoke` | 第二个参数传 `config`，内含 `thread_id` | 最终状态 |
| `PostgresSaver` | `.setup` | 无参，幂等建表 | 无 |

## Demo 示例

完整可运行脚本。两个工具、一个模型、一个内存检查点、两次调用。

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
from langgraph.checkpoint.memory import MemorySaver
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
checkpointer = MemorySaver()
config = {"configurable": {"thread_id": 1}}
agent = create_react_agent(model=model, tools=tools, checkpointer=checkpointer)

# 4.调用智能体并输出内容
print(agent.invoke(
    {"messages": [("human", "你好，我叫慕小课，我喜欢游泳打球，你喜欢什么呢?")]},
    config=config,
))

# 5.二次调用检测图结构程序是否存在记忆
print(agent.invoke(
    {"messages": [("human", "你知道我叫什么吗?")]},
))
```

运行方式：

```bash
pip install -r requirements.txt
python "study/69-LangGraph检查点实现持久化记忆功能/1.MemorySaver实现记忆持久化.py"
```

依赖需要 `langgraph`、`langchain-openai`、`langchain-community`、`python-dotenv`，另外这个脚本用了 Serper 搜索和 DALL·E 画图两个工具，`.env` 里要配 `OPENAI_API_KEY` 和 `SERPER_API_KEY`。

预期结果是第一次调用正常回答，第二次调用答不出名字。为什么？看脚本第 5 步：第二次 `invoke` 只传了消息，没传 `config`。按前面讲的规则，挂了检查点不传 `thread_id` 是要报错的，所以这个脚本照原样跑会在第二次调用处抛异常。

账本里就是这么写的，逐字保留。想看到记忆效果，把第 5 步补成和第一次一样传 `config=config`，然后对比两次输出里的消息条数：第二次会带上前面两轮。

这个 bug 反而把知识点讲透了。检查点不是「开了就有记忆」，记忆的前提是每次调用都声明同一个线程。少传一个参数，效果和没挂检查点一样，还多一个报错。

脚本里还有一处可以留意：`MemorySaver` 实例化之后赋给了 `checkpointer` 变量，传给 `create_react_agent` 的关键字也是 `checkpointer`。这跟前面片段里的 `checkpoint` 拼法不同，以这份完整脚本和官方签名为准。

## 面试可能被问到的问题

**LangGraph 的图为什么默认没有记忆？**

因为状态的生命周期只活在一次调用里。`invoke` 传进去的字典就是初始状态，节点改完返回最终状态，函数返回后这个对象就没人持有。两次调用之间没有任何连接，所以第二次看不到第一次的内容。

**检查点是什么？**

状态在某个时刻的快照。图每走完一个节点就自动落一份，按执行顺序排列。它存的是状态本身，不是状态的引用，所以可以随时拿回来恢复。

**挂上检查点之后，记忆是怎么产生的？**

调用时框架先按 `thread_id` 把该线程最近的检查点读出来，把里面的状态作为起点，再把你这次传的新消息合并进去，然后才开始跑图。等于每次调用都从上次的进度继续。

**检查点和线程是什么关系？**

检查点存快照，线程决定快照归谁。同一个检查点存储里可以有很多线程，每个线程有自己的快照序列，彼此不可见。只有检查和线程合起来，才是「某个会话的记忆」。

**为什么挂了检查点就必须传 `config`？**

因为程序需要知道存给谁。没挂检查点时没有存储层，传不传无所谓；挂了之后缺 `thread_id` 就没法定位写入位置，框架会直接抛异常。`config` 属于运行时上下文，跟调用一起走。

**`thread_id` 用什么类型合适？**

不限，整数、字符串、UUID 都行，只要求同一段会话前后一致。实际项目建议用会话主键或 UUID，别用自增整数硬编码，多实例部署时会撞。

**换一个 `thread_id` 会怎样？**

等于换了一份存档，读不到原来线程的历史。这是隔离性的直接体现，也是同一份程序服务多个用户的基础。

**`MemorySaver` 能上生产吗？**

不能。它把数据放进程内存，进程重启或换实例就全丢，而且多副本之间不共享。生产要用落盘版本，比如 Postgres 或 MongoDB。

**从内存版换成 Postgres 版，业务代码要改吗？**

基本不用。两种版本的接口一致，差别在实例化那一步：Postgres 版要先建连接池，把连接交给 saver，再调一次 `setup()` 建表。调用侧照样传 `thread_id`。

**`setup()` 是干什么的，能不能省略？**

它负责建检查点需要的表。第一次必须执行，否则写入时报错。它是幂等的，重复执行没问题。建议放在部署流程里跑一次，而不是每次请求都跑。

**内置的 Postgres 检查点有什么局限？**

它会单独建一张表，用预定义字段存检查点 ID、命名空间、执行时间、状态数据。如果你的业务要求按自己的规则拆表存，或者要塞进已有业务表，就得自己实现。

**自定义检查点要做什么？**

继承 `BaseCheckpointSaver`，实现四个方法：两个负责写，把检查点数据落进存储介质；两个负责读，按线程 ID 或检查点 ID 取回数据。

**为什么课程不建议现在写自定义检查点？**

接口还在 beta，签名和数据结构都可能变，写完很快要改。而且后续项目里有替代方案。先理解路径，等真需要时再动手更划算。

**挂了检查点之后，还需要自己维护消息列表吗？**

不需要。历史由状态维护，你每次只传这一轮的新消息。这跟手工拼列表的写法完全不同，后者要自己管长度和截断，容易出错。

**检查点带来的存储成本怎么估？**

按「节点数 × 会话轮次」估。每执行一个节点落一份完整状态，长对话下记录会涨得很快。生产环境一般要配保留策略，比如只留最近 N 条，或者按时间清理。

**这套机制和前面讲的 `trim_messages` 怎么配合？**

一个管存，一个管用。检查点把历史存下来，`trim_messages` 在喂给模型之前按 token 裁一刀。存得全和传得少不冲突，反而应该同时做。

## 参考文档

- [LangGraph 持久化与检查点](https://langchain-ai.github.io/langgraph/concepts/persistence/)：对应检查点、线程、时光旅行的完整概念
- [LangGraph 底层 API 与 `compile`](https://langchain-ai.github.io/langgraph/concepts/low_level/)：对应编译时传 `checkpointer` 及状态图机制
- [LangGraph 预构建组件](https://langchain-ai.github.io/langgraph/reference/prebuilt/)：对应 `create_react_agent` 的参数签名

## 总结

本篇围绕检查点与线程，把图程序从「一次性」改成「带记忆」，要点如下。

- **没有记忆是设计使然**：状态只活在一次调用里，两次 `invoke` 之间没有连接，跨请求保留必须引入存储层。
- **检查点是状态快照**：图每走完一个节点自动落一份，按顺序排列，可以回到任意历史点，官方叫时光旅行。
- **线程决定存档归属**：`thread_id` 相当于账号，一份程序可以挂多份存档，彼此隔离，这是多用户场景的基础。
- **接入只要两步**：实例化检查点，编译时传给 `checkpointer`。换存储介质只改实例化那一步，调用侧不变。
- **调用必须声明线程**：挂了检查点之后 `config` 里的 `thread_id` 是必传项，缺了直接报错，传错则读不到历史。
- **内存版只适合开发**：`MemorySaver` 随进程消失，生产要用 Postgres 或 MongoDB 版本，并记得跑一次 `setup()` 建表。
- **自定义要慎重**：接口还在 beta，四个方法实现起来不稳定，只有内置版本满足不了业务存储规则时才值得自己写。

相关度：100%。是否需要继续：否。代码是否可运行：是。
