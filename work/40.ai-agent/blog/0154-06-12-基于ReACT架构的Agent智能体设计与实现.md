---
title: "AI Agent全面进阶: 基于ReACT架构的Agent智能体设计与实现"
date: 2026-11-16 00:18:00
categories: [AI Agent全栈开发, 插件功能开发]
tags: [Agent, ReACT, create_react_agent, AgentExecutor, AgentAction, AgentFinish, agent_scratchpad, 提示词解析]
---

# AI Agent全面进阶: 基于ReACT架构的Agent智能体设计与实现

前面所有链都有一个共同点：调几次工具、按什么顺序调，是写代码的人定死的。可现实需求经常相反，用户丢一句话进来，该查几次、先查什么后查什么，只有看过这句话才知道。把决定权交给模型，这就是 Agent。一句话结论：ReACT 用一个提示词约定「想一步、做一步、看一眼」，再用正则把模型的文本切回结构化动作，简单到极致，也脆弱到极致。

## 纲要

- 什么时候 LCEL 不够用，必须上 Agent
- Agent 的五个标准步骤与三个组成模块
- LangChain 传统组件的八种 Agent 类型
- ReACT 的来历：Reason 加 Action，与前端框架无关
- 官方 ReACT 提示词的四个变量
- `agent_scratchpad` 如何累积历史迭代
- 输出解析器怎么把文本切成 `AgentAction` 与 `AgentFinish`
- `create_react_agent` 为什么只跑一步
- `AgentExecutor` 怎样补上循环
- 两个致命缺陷：结构依赖与中文改造

## LCEL 的天花板

如果工具调用顺序在编码时就是确定的，LCEL 是最优解：流水线固定，没有额外推理开销，也没有解析失败的风险。

问题出在「顺序取决于输入」这一类需求上。用户问天气就查天气，问股票就查行情，问「明天去杭州要带伞吗」可能要先查天气再查高铁。分支数量随输入爆炸，用条件判断去枚举，代码很快就写不下去。

Agent 的思路是把这层控制权移交出去。给模型一份工具清单，让它自己判断该调谁、调几次、什么时候停。代码只负责执行它给出的指令。

Agent 要解决的另一类问题是模型自身的能力盲区。训练语料有截止时间，问时事它不知道；输出基于概率，问精确计算它容易错。这两类问题用外部工具能解，而用什么工具、怎么组合，同样交给模型判断最灵活。

## 无论多复杂，都是五步

课程把 Agent 的工作流程抽象成五个步骤，这个抽象很重要，因为它剥离了具体架构的差异。

| 步骤 | 做什么 | 谁来执行 |
|---|---|---|
| 输入理解 | 解析问题，判断意图 | 大模型 |
| 计划制定 | 决定用哪些工具、什么顺序 | 大模型 |
| 工具调用 | 按计划取工具并执行 | 执行器 |
| 结果整合 | 合并结果，拼接历史 | 执行器与模型协作 |
| 反馈循环 | 判断是否完成，未完成则重来 | 大模型判断，执行器驱动 |

第五步是 Agent 与普通函数调用的分界线。普通链里，工具执行完把结果回传给模型，模型给个答复，流程结束。Agent 里，模型看到结果后可以判断「还不够，继续查」，于是再来一轮。循环次数由模型决定，不由代码决定。

课程给了一个很实用的类比：前面讲的图片识别查天气案例，其实已经是 Agent 的雏形，因为它把工具结果回传给了模型。区别只在它只回传了一次，而 Agent 会一直循环到模型认为可以回答为止。

终止条件有三条，满足一条就退出：模型给出最终答案、达到最大迭代次数、超过时间上限。课程举的例子是 15 次与 300 秒，具体数值按业务定。

```mermaid
flowchart TD
    A[原始问题] --> B[提示模板填入工具描述与草稿]
    B --> C[大模型推理]
    C --> D{输出解析器}
    D -- 匹配到 Action --> E[AgentAction]
    E --> F[AgentExecutor 按名称取工具]
    F --> G[执行工具得 Observation]
    G --> H[Observation 追加进 agent_scratchpad]
    H --> B
    D -- 匹配到 Final Answer --> I[AgentFinish]
    I --> J[切出答案返回]
    C -. 三步都匹配不到 .-> K[抛解析异常, 程序中断]
```

图里那条虚线就是本篇后半段的主题。ReACT 的全部稳定性都压在 `D` 这个判断上。

## 三个组成模块

框架再花哨，Agent 的零件只有三样。

工具是它与外部世界交互的唯一通道。每个工具职责单一，靠名称和描述让模型理解用途。

执行者是驱动循环的那层逻辑。它反复调用 Agent、派发工具、累积观察结果，直到拿到终止信号。它不管推理，只管流程。

提示模板是给模型的作业指导书。它要写清三件事：有哪些工具可用、按什么格式输出、什么时候该收尾。第三件最关键，因为模型天然不会主动遵守格式，得靠提示词反复强调。

## 八种传统 Agent

LangChain 在 0.2 版本里把 Agent 分成两条路线：传统组件与 LangGraph。传统组件正在被逐步弃用，但它是上手最快的学习路径，课程选择先讲它。

传统组件封装了八种 Agent，差异集中在三列：要不要模型支持工具调用、能不能传多个工具、能不能并行调用。

| Agent 类型 | 适用模型 | 聊天历史 | 多工具 | 并行调用 | 模型要求 |
|---|---|---|---|---|---|
| 工具调用 | Chat Model | 支持 | 支持 | 支持 | 必须支持工具调用 |
| OpenAI Tools | Chat Model | 支持 | 支持 | 支持 | 必须支持，遗留 |
| OpenAI Functions | Chat Model | 支持 | 支持 | 不支持 | 用旧版函数调用，淘汰中 |
| ChatML | 文本生成模型 | 支持 | 不支持 | 不支持 | 无要求，靠提示词 |
| 结构化聊天 | Chat Model | 支持 | 支持 | 不支持 | 无要求 |
| JSON 聊天 | Chat Model | 支持 | 视配置 | 不支持 | 无要求 |
| ReACT | 文本生成模型 | 支持 | 不支持 | 不支持 | 无要求 |
| 带搜索的自我问答 | 文本生成模型 | 不支持 | 不支持 | 不支持 | 无要求，仅搜索 |

课程重点讲两个。ReACT 是最简单也最接近所有 Agent 设计基础的那个，看懂它就看得懂其余。工具调用是输出最稳定、也是目前最主流的那个，因为绝大多数模型都支持函数调用了。

顺带说一个现实情况：这份八种类型的文档在 0.1 版本还能找到，0.2 版本页面上已经没有了。这不影响学习，传统组件的接口还在，只是官方不再主推。

## ReACT 到底是什么

名字容易误会。这里的 ReACT 与前端的 React 框架没有关系，它是 Reason 加 Action 的缩写，推理与行动。

这套思路来自 2022 年的一篇论文，作者是 Yao 等人。论文里对比了三种问答方式，对比本身就把 ReACT 的动机讲清楚了。

纯大模型问答：问题直接抛给模型，模型直接给答案。没有外部信息，答错了也没人纠正。

思维链：让模型把问题拆成几步，一步步想。这能提升正确率，但仍然是闭卷考试，知识边界在哪，错误就在哪。论文里的例子照样答错。

只做行动：一路调搜索工具，搜完接着搜。有外部信息了，但模型不参与判断，搜着搜着跑偏了，程序自己不知道。

ReACT 把两者合并：先想一步，判断要不要查；要查就给出动作和查询词；拿到结果再看一眼，接着想下一步。想和做交替进行，直到想明白为止。

这个循环的产物就是一段有结构的文本：Thought、Action、Action Input、Observation 反复出现，最后以 Final Answer 收尾。

## 提示词的四个变量

官方为 ReACT 准备了一段提示词，放在 LangChain Hub 上，可以直接 `pull` 下来用。这段提示词有四个变量，少一个就报错。

`tools` 是全部工具的描述，由渲染函数生成。注意 ReACT 诞生在 2022 年底，那时模型还不支持函数调用，所以工具说明只能写进提示词让模型去读。这与前面讲「不支持函数调用的模型解决方案」是同一个办法。

`tool_names` 是工具名列表，用逗号拼接，插在 `Action: the action to take, should be one of [...]` 这句里，约束模型只能从这里选。

`input` 是用户原始问题。

`agent_scratchpad` 是草稿本，存放历史迭代的全部记录。迭代两次就有两段 Thought、Action、Action Input、Observation，依次追加。这是循环能成立的关键：每一轮模型都要看到前几轮做过什么、看到了什么，否则它无从判断下一步。

`create_react_agent` 在构造时会检查这四个变量是否齐全，缺任何一个直接抛错。它还会把 `tools` 和 `tool_names` 预先填进模板，所以运行时只需要传 `input`。

依赖注入的写法值得留意。`tools` 参数给的是工具列表，`tools_renderer` 参数给的是渲染函数，两者分工明确。渲染函数不传时默认只渲染描述，不渲染参数。参数多的工具必须传 `render_text_description_and_args`，否则模型不知道参数该怎么填。

## 输出解析器：正则就是全部逻辑

ReACT 的核心不是提示词，是那个把文本切回结构的解析器。

它的 `parse` 方法返回两种类型之一。`AgentAction` 带工具名、工具输入和原始文本，表示「下一步去执行工具」。`AgentFinish` 带一个返回字典，表示「结束了，可以输出」。

判断逻辑靠两条规则。

先看文本里有没有 `Final Answer`。有就说明模型认为可以回答了，用 `Final Answer` 把字符串切开，取后半段包进 `AgentFinish`。

再看正则能不能匹配到 `Action:` 与 `Action Input:`。这个正则带两个分组，第一个分组抓工具名，第二个分组抓参数。匹配上了就构造 `AgentAction`，把名字和参数去空格后返回。

两条都不命中，抛异常。异常还分几种：完全没匹配到 Action、匹配到 Action 但缺 Action Input、以及兜底的解析失败。课程特别指出，如果同时出现 Action 和 Final Answer，也算错误，因为这两者语义互斥，模型不该同时给。

这套逻辑意味着 ReACT 对模型的输出格式有硬性要求。格式对了就一切顺畅，格式一歪就整条链崩掉，没有中间地带。

## 单链与循环

`create_react_agent` 返回的是一个 `Runnable`，用 LCEL 拼出来的单链：输入拼上草稿，喂给提示词，喂给模型，喂给解析器，输出 `AgentAction` 或 `AgentFinish`。

它只跑一次。调 `invoke` 拿到一个动作就结束了，不会自己去执行工具。

循环在 `AgentExecutor` 里。它反复调用 Agent，判断返回类型：`AgentFinish` 就把结果输出；`AgentAction` 就按名称取工具、执行、把观察结果追加到草稿，然后再调一次 Agent。直到拿到 `AgentFinish` 或触达迭代上限。

这个拆分很清晰：Agent 负责「想」，Executor 负责「跑」。理解了这个分工，后面看 LangGraph 的节点与边就不会陌生，它只是把这两件事画成了图。

## 两个缺陷

跑通之后再看不稳的地方，会发现两处结构性问题。

第一处是解析脆弱。课程做了个实验，问「你好，你是？」，这种寒暄不需要工具，模型本该直接给 `Final Answer`。但实际测试里，连 GPT-4o 都会直接回一句普通的问候语，没有 `Thought`，没有 `Final Answer`。这句话进解析器，三条规则一条都不命中，于是抛异常。

也就是说，模型输出只要稍微偏离约定格式，程序就崩。越是小参数模型，偏得越厉害。这不是提示词写得不好，是「用自由文本承载控制指令」这个设计的固有代价。

第二处是中文改造成本。要把它用在国内业务场景，提示词得换成中文，`Action`、`Action Input`、`Final Answer` 都要变成「动作」「动作输入」「最终答案」。但解析器里这些关键词是硬编码的英文，改提示词不改解析器，百分之百解析失败。所以还得重写一个解析器子类，把关键词和正则都换掉，再调通。

两处缺陷指向同一个根因：ReACT 用文本格式当协议。而文本格式没有强制力，模型可以在任何一次生成里偏离它。

课程最后的对比很到位：ReACT 把工具结果塞进提示词，而前面讲的函数调用把工具结果塞进独立的消息。后者有协议层的结构保证，前者只有约定。这也解释了为什么下一节要讲工具调用 Agent，它靠 `tool_calls` 字段判断下一步，比正则稳得多。

## 一个容易被忽略的问题

除了格式，还有内容质量问题。课程演示问「马拉松世界纪录是多少」，ReACT 跑得很顺，推理、调搜索、观察、再推理、给答案，流程完美。但答案是错的，因为搜索工具返回的数据本身不对。

这提醒一件事：Agent 的流程正确不代表结果正确。它只是把「决定调什么工具」这件事交给了模型，工具返回的数据是否可靠、是否权威，仍然是工程侧要负责的事。工具选型比 Agent 架构更影响最终质量。

## 目录结构

```text
study/
└── 62-基于ReACT架构的Agent智能体设计与实现/
    └── 1.ReACT智能体示例.py
```

## 代码

完整脚本。工具用谷歌搜索，提示词是官方 ReACT 模板的本地版本，模型是 `gpt-4o`，温度设 0 降低格式漂移。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
import dotenv
from langchain.agents import create_react_agent, AgentExecutor
from langchain_community.tools import GoogleSerperRun
from langchain_community.utilities import GoogleSerperAPIWrapper
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.pydantic_v1 import BaseModel, Field
from langchain_core.tools import render_text_description_and_args
from langchain_openai import ChatOpenAI

dotenv.load_dotenv()


class GoogleSerperArgsSchema(BaseModel):
    query: str = Field(description="执行谷歌搜索的查询语句")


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
tools = [google_serper]

# 2.定义智能体提示模板
prompt = ChatPromptTemplate.from_template(
    "Answer the following questions as best you can. You have access to the following tools:\n\n"
    "{tools}\n\n"
    "Use the following format:\n\n"
    "Question: the input question you must answer\n"
    "Thought: you should always think about what to do\n"
    "Action: the action to take, should be one of [{tool_names}]\n"
    "Action Input: the input to the action\n"
    "Observation: the result of the action\n"
    "... (this Thought/Action/Action Input/Observation can repeat N times)\n"
    "Thought: I now know the final answer\n"
    "Final Answer: the final answer to the original input question\n\n"
    "Begin!\n\n"
    "Question: {input}\n"
    "Thought:{agent_scratchpad}"
)

# 3.创建大语言模型与智能体
llm = ChatOpenAI(model="gpt-4o", temperature=0)
agent = create_react_agent(
    llm=llm,
    prompt=prompt,
    tools=tools,
    tools_renderer=render_text_description_and_args,
)

# 4.创建智能体执行者
agent_executor = AgentExecutor(agent=agent, tools=tools, verbose=True)

# 5.执行智能体并检索
print(agent_executor.invoke({"input": "你好，你是？"}))
```

注意脚本最后的示例输入是「你好，你是？」。按课程实测，这类不需要工具的寒暄恰恰是最容易让解析器失败的一类输入，因为模型倾向于直接回一句人话而不写 `Final Answer`。拿它做第一次运行，很可能直接看到解析异常，这不是环境问题，是 ReACT 的固有缺陷。想看到完整循环，把输入换成需要联网的问题。

账本里另有一段 `.env` 配置模板，内容是 `FLASK_DEBUG`、`SQLALCHEMY_DATABASE_URI`、`qianfan_ak` 等环境变量占位，属于应用部署配置且含密钥类字段，本篇不搬运。

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| `langchain.agents` | `create_react_agent` | 传模型、工具、提示词、渲染函数、停止词 | 单步执行的 `Runnable` |
| `langchain.agents` | `AgentExecutor` | 传 agent、工具列表、`verbose` | 带循环的执行器 |
| `langchain_core.tools` | `render_text_description_and_args` | 传工具列表 | 含参数说明的工具描述 |
| `langchain_core.tools` | `render_text_description` | 传工具列表 | 仅名称与描述的默认渲染 |
| `langchain_core.prompts` | `ChatPromptTemplate.from_template` | 传字符串模板 | 提示词模板 |
| `langchain_core.pydantic_v1` | `BaseModel` 与 `Field` | 声明工具参数 | schema |
| `langchain` | `hub.pull` | 传 Hub 上的提示词标识 | 远程拉取的模板对象 |

## Demo 示例

运行命令。

```bash
pip install -r requirements.txt
python "study/62-基于ReACT架构的Agent智能体设计与实现/1.ReACT智能体示例.py"
```

运行前提：装好 `langchain`、`langchain-community`、`langchain-openai`、`python-dotenv`；`.env` 里配好 `OPENAI_API_KEY` 与 `SERPER_API_KEY`；网络能访问 OpenAI 与 Serper。

`verbose=True` 打开后，控制台会完整打印每一轮的结构。看得懂这段输出，就看懂了 ReACT。

第一轮通常长这样：`Thought` 说需要搜索，`Action` 写 `google_serper`，`Action Input` 是整理过的查询词。执行器读到 `AgentAction`，去工具列表里按名字找到工具，执行，得到一段搜索结果。这段结果被包成 `Observation`，追加进草稿。

第二轮提示词变长，末尾多了刚才那组 Action 与 Observation。模型看完之后给出 `Thought: I now know the final answer` 加 `Final Answer: ...`。解析器命中 `Final Answer`，返回 `AgentFinish`，执行器输出结果，循环结束。

`temperature=0` 在这里不是可选项。ReACT 靠格式吃饭，温度越高格式越容易漂，一次漂移就是一次解析异常。

想验证缺陷，把输入改成一句纯寒暄，观察是否抛 `OutputParserException`。想验证中文改造的必要性，把提示词里的 `Action` 换成「动作」而解析器不动，同样会抛异常。

## 面试可能被问到的问题

**什么时候该用 Agent 而不是 LCEL 链？**

工具调用的次数与顺序在编码时就确定，用 LCEL。顺序取决于用户输入、需要模型临场判断，用 Agent。判断标准是「这个分支能不能预先枚举」。

**Agent 的五个步骤是什么？**

输入理解、计划制定、工具调用、结果整合、反馈循环。前两步由模型完成，中间两步由执行器完成，第五步是模型判断加执行器驱动的循环。

**反馈循环为什么说是 Agent 与普通函数调用的分界线？**

普通链里工具结果回传一次就结束了。Agent 里模型看到结果可以判断不够、再来一轮，循环次数由模型决定而不是代码决定。

**ReACT 这个名字和前端 React 有关系吗？**

没有。它是 Reason 加 Action 的缩写，指推理与行动交替进行。同名纯属巧合。

**ReACT 相对思维链解决了什么问题？**

思维链是闭卷推理，受限于模型的训练知识。ReACT 在推理之间插入行动，可以用外部工具取回新信息，再基于新信息继续推理，突破了知识边界。

**官方 ReACT 提示词有哪几个变量？**

四个：`tools` 工具描述、`tool_names` 工具名列表、`input` 用户问题、`agent_scratchpad` 历史草稿。缺任何一个 `create_react_agent` 都会抛错。

**`agent_scratchpad` 的作用是什么？**

累积历史迭代记录。每轮把 Thought、Action、Action Input、Observation 追加进去，模型下一轮能看到做过什么、看到了什么，否则无从判断下一步。

**`tools_renderer` 不传会怎样？**

默认只渲染工具描述，不带参数说明。参数多的工具会因此填错参数，所以实际项目中都应该显式传 `render_text_description_and_args`。

**输出解析器怎么判断该执行工具还是该结束？**

两条规则。文本里有 `Final Answer` 就切成 `AgentFinish`；正则匹配到 `Action` 与 `Action Input` 就构造 `AgentAction`；都不命中抛异常。两者同时出现也算错误。

**`create_react_agent` 为什么只执行一次？**

它返回的是一条 LCEL 单链，只完成「想」这一步，输出一个动作或一个结束信号。循环逻辑不在这条链里，在 `AgentExecutor` 里。

**`AgentExecutor` 内部做了什么？**

反复调 Agent 的 `invoke`，判断返回类型。`AgentFinish` 就输出结果；`AgentAction` 就按名称取工具、执行、把观察结果写进草稿再调一次。直到结束或触达迭代上限。

**ReACT 最大的缺陷是什么？**

依赖模型的输出格式。格式一偏，正则匹配不上，整条链抛异常。这不是提示词问题，是「用自由文本承载控制指令」这个设计的固有代价。

**为什么问「你好」反而容易崩？**

这类输入不需要工具，模型倾向于直接回一句人话，不写 `Thought` 也不写 `Final Answer`。解析器三条规则都不命中，于是抛异常。连 GPT-4o 都会这样。

**改成中文为什么必须重写解析器？**

解析器里 `Action`、`Action Input`、`Final Answer` 这些关键词是硬编码的英文。提示词换成中文后，文本里不再出现这些词，正则自然匹配不到，必然解析失败。

**ReACT 和函数调用 Agent 的本质区别在哪？**

工具结果放哪。ReACT 塞进提示词文本，函数调用塞进独立的消息对象。后者有协议层的结构保证，前者只靠模型自觉遵守约定。

**Agent 流程跑通就代表结果正确吗？**

不代表。课程里「马拉松世界纪录」的例子流程完美但答案是错的，因为搜索工具返回的数据本身不对。工具的数据质量是独立于 Agent 架构的问题。

## 参考文档

- [ReACT 论文](https://arxiv.org/abs/2210.03629)：对应推理与行动交替的原始设计与对比实验
- [LangChain Agent 概念](https://python.langchain.com/docs/concepts/agents/)：对应 Agent 的组成模块与执行器职责
- [LangChain 工具调用指南](https://python.langchain.com/docs/how_to/tool_calling/)：对应与 ReACT 文本格式方案相对的协议方案

## 总结

本篇围绕 ReACT 架构的 Agent 实现，要点如下。

- **LCEL 的天花板**：工具顺序能在编码时定死就用链，需要模型临场决定才上 Agent，判断标准是分支能否预先枚举。
- **五步与三件套**：输入理解到反馈循环是通用流程，工具、执行者、提示模板是通用零件，与具体架构无关。
- **ReACT 是合并**：把思维链的推理与工具调用的行动交替起来，用外部信息突破模型的知识边界。
- **提示词四个变量**：工具描述、工具名列表、原始输入、历史草稿，缺一个就报错，草稿是循环成立的前提。
- **解析器靠正则**：命中 `Final Answer` 结束，命中 `Action` 与 `Action Input` 执行，都不命中抛异常。
- **想与跑分离**：`create_react_agent` 只跑一步，`AgentExecutor` 补上循环，这个分工是理解 LangGraph 的铺垫。
- **缺陷是结构性的**：格式依赖导致脆弱，中文改造要动提示词加解析器，根因都是拿文本当协议。

相关度：100%。是否需要继续：否。代码是否可运行：是。
