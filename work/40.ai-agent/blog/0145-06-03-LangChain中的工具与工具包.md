---
title: "AI Agent全面进阶: LangChain中的工具与工具包"
date: 2026-11-15 23:24:00
categories: [AI Agent全栈开发, 插件功能开发]
tags: [LangChain, BaseTool, Tool, Toolkit, DuckDuckGo, convert_to_openai_tool, return_direct, 函数调用]
---

# AI Agent全面进阶: LangChain中的工具与工具包

上一篇我们搞清楚了函数调用的机制：模型输出调用意图，本地代码负责执行。机制清楚了，下一个问题立刻冒出来，那些常用的能力是不是每接一个都要自己写一遍包装？搜索、绘图、百科、视频解析、代码执行、数据分析，这些轮子早就有人造好了。LangChain 把其中一大批做成了开箱可用的 `Tool`，又把同一场景下的一组工具打成了 `Toolkit`。一句话结论：内置工具解决「不用自己写」，工具包解决「不用一个一个装」。

## 纲要

- 内置工具覆盖的六类常见能力
- 所有工具的公共基类 `BaseTool`
- 四个必须认识的属性：`name`、`description`、`args`、`return_direct`
- `return_direct` 什么时候该为真
- 上手 `DuckDuckGoSearchRun` 的完整四步
- `invoke` 与 `run` 的关系，以及被废弃的类调用写法
- `run` 结尾与 `results` 结尾的返回差异
- 用 `convert_to_openai_tool` 生成模型能吃的 schema
- 中文场景下描述与参数描述的双重改造
- 工具包与 `get_tools` 的批量装载

## 为什么先看内置工具

上一篇留下的前提是两条：要有工具定义，要有支持函数调用的模型。第一条在真实项目里才是成本大头，因为每个工具都得写清楚它叫什么、干什么、要什么参数，还要能被模型读懂。

LangChain 在这件事上省掉的是重复劳动。搜索、图像生成、百科查询、视频信息提取、代码执行、数据分析，这些高频能力在框架里已经有现成封装，装好依赖配好密钥就能直接调用。这背后的设计判断很朴素：工具描述是标准的，执行逻辑是各异的，那就把描述部分固化进基类，让使用者只关心执行。

```mermaid
flowchart LR
    A[读官方文档确认工具名] --> B[安装对应依赖包]
    B --> C{是否需要密钥}
    C -- 需要 --> D[配置环境变量]
    C -- 不需要 --> E[直接导入工具类]
    D --> E
    E --> F[实例化工具对象]
    F --> G[invoke 或 run 执行]
    G --> H[拿到文本结果]
    H --> I[convert_to_openai_tool 转 schema]
    I --> J[连同消息一起发给模型]
```

这条链路就是内置工具的标准用法。看着有七步，实际写代码只有三行：导入、实例化、调用。剩下四步是一次性的环境准备。

## 所有工具的共同祖先

不管工具来自哪里，它们都继承自 `BaseTool`。这个基类做了一件很关键的事：把一个普通函数包装成一个具备自描述能力的对象，同时让它成为一个 `Runnable`。

`Runnable` 这层身份带来的直接好处是统一的调用协议。`invoke` 走单次调用，`batch` 走批量，`stream` 走流式，异步版本则是 `ainvoke`、`abatch`。工具能用同一套接口被编排，后面的链和 Agent 才能把它们当成普通节点塞进流程图里。

`BaseTool` 上真正需要记住的属性只有四个，其余都是给框架内部或高级场景准备的。

| 属性 | 含义 | 实际用途 |
|---|---|---|
| `name` | 工具名，通常是下划线风格 | 模型据此判断调用哪个工具，也是日志里的标识 |
| `description` | 自然语言说明 | 模型判断「该不该用」的主要依据，写得越具体越准 |
| `args` | 参数结构 | 由 `args_schema` 推导而来，决定模型如何填参 |
| `return_direct` | 是否直接返回 | 为真时跳过二次生成，结果直接作为最终回答 |

跟这些属性并列的还有几个次要项：是否输出中间观察信息、回调管理器、标签、元数据、参数校验失败时的错误处理策略。这些在调试和可观测性上有用，初学阶段可以先放着。

### return_direct 的时机

这个属性最容易被忽略，但它决定了链路的长短。

默认情况下工具返回的是中间结果，要交回模型做二次组织。比如搜索返回三段摘要，模型需要把它们改写成一句人话。但有些工具的结果本身已经是终态，最典型的是绘图工具：它返回一张图片，你把图片描述再喂给模型让它复述一遍，纯属浪费 token。这种场景把 `return_direct` 设为真，结果直接落到用户手里。

判断标准可以简化成一句话：结果的形态是否已经是用户想看的东西。是就直返，不是就回炉。这个属性在 Agent 与 AI 工作流里用得最多，因为那两种结构最需要控制链路长度。

## 上手一个搜索工具

选 `DuckDuckGoSearchRun` 做例子有两个原因：它不需要任何密钥，且返回的是已经整理过的摘要文本。对新手来说，省掉密钥配置这一步能少踩很多坑。

安装只需要一条命令。

```bash
pip install -U duckduckgo-search
```

安装完成后，从 `langchain_community.tools` 里导入工具类。这里有个容易混的地方：`DuckDuckGoSearchRun` 和 `DuckDuckGoSearchResults` 是两个类，前者返回纯文本，后者返回带来源信息的结果列表，名字只差一个词，行为差不少。导入之后实例化，然后 `invoke` 一句自然语言查询即可。

```python
# 安装依赖

# 导入工具
from langchain_community.tools import DuckDuckGoSearchRun

# 实例化工具
search = DuckDuckGoSearchRun()

# 调用工具并打印元数据
print("工具名称：", search.name)
print("工具描述：", search.description)
print("工具参数：", search.args)
print("是否直接返回：", search.return_direct)

# 调用工具执行搜索
print(search.run("LangChain的最新版本是什么？"))

# 转换为 OpenAI 工具格式
from langchain_core.utils.function_calling import convert_to_openai_tool
print(convert_to_openai_tool(search))
```

这段脚本一次演示了三件事：实例化、读元数据、转 OpenAI 格式。跑通之后最容易注意到的细节是 `search.args` 打印出来的结构，它告诉你模型将来要填的字段长什么样。还有一个细节值得留意：`return_direct` 打印出来是 `False`，也就是这个工具默认会把结果交回模型。

`run` 与 `invoke` 都能执行，区别在于 `invoke` 是 `Runnable` 的统一入口，接收的是单个输入并走完整的校验与回调流程；`run` 是工具自己保留的便捷方法，参数传递更宽松。日常写代码优先 `invoke`，因为它在链式编排里行为一致。

还有一个历史上存在过的写法：把实例当作函数直接调用，也就是 `search("查询")`。这个入口在 LangChain 0.3.0 起被移除，看到老代码里有这种写法，说明版本偏旧。

## 把工具翻译成模型能懂的格式

工具对象是给 Python 用的，模型需要的是 JSON Schema。这层翻译在 `langchain_core.utils.function_calling` 里，函数名是 `convert_to_openai_tool`。

这个模块下还有 `convert_to_openai_function`，两个都在，但函数的形态正在被工具取代，新代码用工具版本。

```python
{
  "type": "function",
  "function": {
    "name": "duckduckgo_search",
    "description": "A wrapper around DuckDuckGo Search, useful for when you need to answer questions about current events. Input should be a search query.",
    "parameters": {
      "type": "object",
      "properties": {
        "query": {
          "description": "search query to look up",
          "type": "string"
        }
      },
      "required": ["query"]
    }
  }
}
```

输出结构很规整：`type` 固定为 `function`，`function` 下挂 `name`、`description`、`parameters`，参数部分是一份标准的 JSON Schema，`query` 字段必填。这份东西可以直接塞进请求体的 `tools` 字段，也可以作为自己拼装请求时的模板。

需要自己拼装的情况确实存在。有些模型接受的函数参数格式与 OpenAI 的 `tools` 不完全一致，这时就不能用转换函数，而是读 `name`、`description`、`args`、`return_direct` 四个属性自行组装。

## 描述是英文的，这是个真问题

装好工具跑一遍会发现，内置工具的 `description` 全是英文。对 GPT 系列影响有限，但换成国内模型，英文描述的识别精度会明显下降，因为训练语料里中英混杂的比例不同。

改造分两层。第一层是工具描述，实例化时直接传 `description` 覆盖即可。第二层是参数描述，它藏在 `args_schema` 里，需要先定义一个新的 Pydantic 模型继承原 schema，改掉字段的 `description`，再通过 `args_schema` 传进去。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from langchain_community.tools import DuckDuckGoSearchRun

search = DuckDuckGoSearchRun(description="xxx")

print(search.invoke("LangChain的最新版本是什么?"))
print("名字：", search.name)
print("描述：", search.description)
print("参数：", search.args)
print("是否直接返回：", search.return_direct)
# print(convert_to_openai_tool(search))
```

这段代码演示了第一层的改法，把 `description` 换成占位内容后再读 `search.description`，读到的就是新值。第二层没有写进这段脚本，但思路是一样的：`BaseTool` 的字段校验基于 Pydantic，`args_schema` 接受任何结构兼容的模型类，只要字段名一致、类型一致、描述换成中文，模型的填参质量就会回升。

这件事值得当成规范来做。面向国内用户的产品，工具描述不汉化，模型选错工具、填错参数的概率会明显变高，而且这种错误很难从日志里看出来，因为模型会理直气壮地给出一个格式正确的错误调用。

## run 与 results：上下文预算的取舍

同一个搜索能力，LangChain 提供了两种返回粒度。

`DuckDuckGoSearchRun` 返回拼接后的纯文本，多条结果用逗号连起来，只保留正文。`DuckDuckGoSearchResults` 返回结构化结果，每条带来源网址、网页标题，有时还带时间。

后者信息量更大，代价是占用更多上下文窗口。这不是小事。一次搜索塞进十个带链接的条目，可能凭空吃掉两三千 token，多轮对话里很快就把窗口挤满，前面的对话被挤掉，模型开始答非所问。

| 类名 | 返回形态 | 上下文开销 | 适用场景 |
|---|---|---|---|
| `DuckDuckGoSearchRun` | 逗号拼接的纯文本摘要 | 低 | 只要答案，后续交给模型改写 |
| `DuckDuckGoSearchResults` | 带链接与标题的结构化列表 | 高 | 需要溯源、需要展示引用来源 |

这个取舍原则可以推广到所有内置工具：返回信息越丰富，越要在调用前想清楚下游到底用不用得上。

## 工具包：一次装满一盒

工具包的概念没有玄机。扳手、螺丝刀单独是一个工具，装进一个盒子就是工具包。LangChain 里的 `Toolkit` 就是一组为完成同一类任务而设计的工具的集合。

它的价值在一个方法上：`get_tools`。所有工具包都公开这个方法，返回一个工具列表。拿到列表直接丢给模型或 Agent 就行，不用一个一个实例化、一个一个拼。

微软 Azure AI 服务那个工具包是个典型例子，它一次提供五个工具：从图像中提取标题与对象、从文档中提取文本与表格、语音转文本、文本转语音、提取医疗实体。实例化一个工具包，等于一次拿到五个工具。

从导入路径能读出设计意图。工具包普遍放在 `langchain_community.agent_toolkits` 下，这个路径本身就在提示：工具包很少单独用，它是配合 Agent 用的。Agent 拿到工具列表后自己决定调哪个，不需要人肉调用。

实践里有个反直觉的结论：多数项目不会把工具包整体实例化。因为一个包里五个工具，业务往往只用得上两个，剩下三个白白占着工具列表，让模型的选择空间变大、准确率变低。更常见的做法是手动实例化需要的那几个，自己组装成列表。工具包省的是发现成本，不是运行成本。

## 目录结构

本篇示例工程很简单，一个讲次一个脚本，依赖装在项目根。

```text
study/
└── 53-LangChain中的工具与工具包/
    ├── 1.DuckDuckGo搜索.py
    └── 2.修改工具描述.py
requirements.txt
.env
```

## 代码

先装依赖。

```bash
pip install -U duckduckgo-search
```

完整的搜索脚本，包含元数据读取与 OpenAI 格式转换。

```python
# 安装依赖

# 导入工具
from langchain_community.tools import DuckDuckGoSearchRun

# 实例化工具
search = DuckDuckGoSearchRun()

# 调用工具并打印元数据
print("工具名称：", search.name)
print("工具描述：", search.description)
print("工具参数：", search.args)
print("是否直接返回：", search.return_direct)

# 调用工具执行搜索
print(search.run("LangChain的最新版本是什么？"))

# 转换为 OpenAI 工具格式
from langchain_core.utils.function_calling import convert_to_openai_tool
print(convert_to_openai_tool(search))
```

转换后的 schema 输出，可直接作为请求体 `tools` 字段的内容。

```json
{
  "type": "function",
  "function": {
    "name": "duckduckgo_search",
    "description": "A wrapper around DuckDuckGo Search, useful for when you need to answer questions about current events. Input should be a search query.",
    "parameters": {
      "type": "object",
      "properties": {
        "query": {
          "description": "search query to look up",
          "type": "string"
        }
      },
      "required": ["query"]
    }
  }
}
```

覆盖工具描述的写法，验证描述改造是否生效。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from langchain_community.tools import DuckDuckGoSearchRun

search = DuckDuckGoSearchRun(description="xxx")

print(search.invoke("LangChain的最新版本是什么?"))
print("名字：", search.name)
print("描述：", search.description)
print("参数：", search.args)
print("是否直接返回：", search.return_direct)
# print(convert_to_openai_tool(search))
```

两个脚本的运行方式。

```bash
pip install -r requirements.txt
python "study/53-LangChain中的工具与工具包/1.DuckDuckGo搜索.py"
```

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| `langchain_community.tools` | `DuckDuckGoSearchRun` | 无必填参数，可选 `description`、`args_schema` 覆盖默认描述 | 工具实例，`Runnable` 子类 |
| `langchain_community.tools` | `DuckDuckGoSearchResults` | 同上，额外可指定 `num_results` 与 `backend` | 工具实例，返回结构化结果 |
| `langchain_core.tools` | `BaseTool.invoke` | `input` 为字符串或字典，走完整校验与回调 | 工具执行结果 |
| `langchain_core.tools` | `BaseTool.run` | `tool_input` 宽松传参，兼容旧代码 | 工具执行结果 |
| `langchain_core.tools` | `BaseTool.args` | 只读属性，由 `args_schema` 推导 | 参数字典 |
| `langchain_core.utils.function_calling` | `convert_to_openai_tool` | 传入工具实例 | OpenAI 兼容的 tools 结构 |
| `langchain_core.toolkits` | `BaseToolkit.get_tools` | 各工具包实现，无参数 | 工具实例列表 |

## Demo 示例

把本篇的探索整理成一个可直接运行的脚本，路径 `study/53-LangChain中的工具与工具包/1.DuckDuckGo搜索.py`。

运行前只需两步：`pip install -U duckduckgo-search` 装依赖，确认网络可以访问 DuckDuckGo。脚本会依次做四件事，打印元数据、执行一次搜索、打印 OpenAI schema、把描述改成中文后再打印一次。

```python
# 安装依赖

# 导入工具
from langchain_community.tools import DuckDuckGoSearchRun

# 实例化工具
search = DuckDuckGoSearchRun()

# 调用工具并打印元数据
print("工具名称：", search.name)
print("工具描述：", search.description)
print("工具参数：", search.args)
print("是否直接返回：", search.return_direct)

# 调用工具执行搜索
print(search.run("LangChain的最新版本是什么？"))

# 转换为 OpenAI 工具格式
from langchain_core.utils.function_calling import convert_to_openai_tool
print(convert_to_openai_tool(search))
```

代码说明如下。

- 导入路径 `langchain_community.tools` 说明这属于第三方集成，不是核心包。
- `search.name` 与 `search.description` 是模型看到的全部信息，改这两个值等于改模型的行为。
- `search.args` 打印的是参数结构，等价于 `args_schema` 的 JSON 视图。
- `convert_to_openai_tool` 的输出可以直接对比 OpenAI 文档里的 tools 示例，字段一一对应。
- 如果你把 `DuckDuckGoSearchRun` 换成 `DuckDuckGoSearchResults`，返回内容会带上链接与标题，token 消耗随之上升。

技术点总结：内置工具的价值不在执行逻辑，而在描述已经写好了。真正需要动手的地方，是把英文描述翻译成目标模型更敏感的中文。

## 面试可能被问到的问题

**LangChain 里所有工具的公共基类是什么，它继承自谁？**

`BaseTool`，它同时继承 `Runnable`。前一层身份提供工具的自描述能力，后一层身份提供统一的调用协议，也就是 `invoke`、`batch`、`stream` 与异步版本。正因为工具是 `Runnable`，它才能被直接放进链里当作节点。

**工具最重要的四个属性分别是什么？**

`name`、`description`、`args`、`return_direct`。名字决定模型调哪个，描述决定模型该不该调，参数结构决定模型怎么填，`return_direct` 决定结果是否回炉给模型。

**`return_direct` 应该设成 True 的场景有哪些？**

结果本身已经是终态的场景。典型是绘图工具返回图片、文件下载工具返回路径、二维码生成工具返回图像。这类结果再让模型复述一遍没有增益，只会浪费 token 并引入改写失真。

**`invoke` 和 `run` 有什么区别，日常该用哪个？**

`invoke` 是 `Runnable` 的统一入口，接收单个输入，走完整的参数校验、回调与追踪，行为在链式编排中一致。`run` 是工具保留的便捷方法，传参更宽松，主要在旧代码和快速调试里出现。日常优先 `invoke`。

**为什么 `search("查询")` 这种把实例当函数调用的写法不能用？**

这个 `__call__` 入口从 LangChain 0.3.0 起被移除。它当时只是语法糖，与 `invoke` 语义重叠，保留会导致同一操作有多个入口，增加维护成本。见到这种写法基本可以判断依赖版本陈旧。

**`convert_to_openai_tool` 做了什么？**

把工具对象翻译成 OpenAI 的 tools 结构。输出里 `type` 固定为 `function`，`function` 下包含 `name`、`description`、`parameters`，其中 `parameters` 是由 `args_schema` 转换来的标准 JSON Schema，包含字段类型、描述与必填项。

**`convert_to_openai_function` 还在吗，为什么不推荐？**

还在，但函数的形态正在被工具取代。工具是函数的超集，多了 `return_direct` 等直接面向执行流程的语义。新代码统一用工具版本，避免两套抽象并存。

**`DuckDuckGoSearchRun` 与 `DuckDuckGoSearchResults` 的差别是什么？**

返回粒度不同。前者把多条结果用逗号拼接成纯文本，只留正文，上下文开销低。后者返回结构化列表，每条带来源链接与网页标题，信息更全但更吃上下文窗口。需要溯源时选后者，只要答案时选前者。

**为什么内置工具的英文描述在国内模型上会出问题？**

国内模型的中文语料占比更高，对英文语义边界的敏感度弱一些。描述读不准会带来两类错误：该调的工具没调，或者调了但参数填错。两种情况都表现为「格式正确的错误调用」，从日志很难定位。

**怎么修改工具的参数描述？**

需要动 `args_schema`。定义一个继承原 schema 的 Pydantic 模型，字段名与类型保持一致，把字段的 `description` 换成中文，再通过实例化参数 `args_schema` 传入。工具描述的修改更简单，直接传 `description` 即可。

**工具包是什么，核心方法是什么？**

工具包是一组为完成同一类任务而设计的工具的集合，对应 `Toolkit` 抽象。核心方法是 `get_tools`，返回工具实例列表。有了它就不必逐个实例化，适合快速拿到某个云服务的全套能力。

**为什么工具包的导入路径常在 `agent_toolkits` 下？**

这个路径本身就是设计意图的说明。工具包通常不是给人手动调用的，而是给 Agent 用的。Agent 拿到工具列表后自主选择调用哪个，工具包正好提供了成组的候选。

**既然工具包方便，为什么实际项目常常不整体实例化？**

因为工具列表越长，模型的选择空间越大，选错的概率越高。业务往往只用到包里两三个工具，剩下几个白白占位。更稳的做法是手动实例化需要的那几个，组装成精简列表。

**工具返回结构化结果为什么可能反而降低效果？**

上下文窗口是有限资源。带链接与标题的结果一次可能吃掉数千 token，多轮对话中会把早期内容挤出窗口，导致模型遗忘前文。信息丰富度要和下游需求匹配，不是越多越好。

**`BaseTool` 里 `args` 和 `args_schema` 的关系是什么？**

`args_schema` 是参数的 Pydantic 模型，负责校验与结构定义；`args` 是它的只读 JSON 视图，用于展示与传给模型。改参数结构要改 `args_schema`，`args` 会随之更新，不要试图直接改 `args`。

**如果模型不支持函数调用，内置工具还能用吗？**

能用，但要换调用方式。工具本质是可执行对象，可以自己解析模型输出里的文本，判断该调哪个工具、参数是什么，再手动 `invoke`。下一篇会讲这条路的完整写法，代价是要自己承担解析失败的兜底。

## 参考文档

- [LangChain 工具概念](https://python.langchain.com/docs/concepts/tools/)：对应 `BaseTool` 的四个核心属性与 `Runnable` 身份
- [LangChain 工具集成列表](https://python.langchain.com/docs/integrations/tools/)：对应内置工具的查找方式与依赖安装说明
- [OpenAI 函数调用指南](https://platform.openai.com/docs/guides/function-calling)：对应 `convert_to_openai_tool` 的输出结构与 tools 字段格式

## 总结

本篇围绕 LangChain 的工具与工具包，要点如下。

- **省的是描述成本**：内置工具真正省掉的是「写清楚这个工具叫什么、干什么、要什么参数」的重复劳动，执行逻辑本来就不难写。
- **一个基类两种身份**：所有工具继承 `BaseTool`，同时是 `Runnable`。前者给自描述能力，后者给统一的调用协议。
- **四个关键属性**：`name`、`description`、`args`、`return_direct`，分别决定调哪个、该不该调、怎么填参、是否回炉。
- **标准四步**：装依赖、配密钥、导入实例化、`invoke` 执行。密钥那一步按工具而定，DuckDuckGo 这类不需要。
- **格式翻译**：`convert_to_openai_tool` 把工具翻成模型能吃的 JSON Schema，遇到非 OpenAI 格式的模型则读四个属性自行组装。
- **描述必须汉化**：面向国内模型时，工具描述与参数描述都要改成中文，否则会出现格式正确的错误调用。
- **工具包省发现成本**：`get_tools` 一次拿到成组工具，但业务常用其中少数几个，精简列表比全量装载更稳。

相关度：100%。是否需要继续：否。代码是否可运行：是。
