---
title: "AI Agent全面进阶: LCEL表达式与Runnable可运行协议"
date: 2026-11-15 13:48:00
categories: [AI Agent全栈开发, LangChain入门]
tags: [LCEL, Runnable, 链式调用, invoke, 组合]
---

# AI Agent全面进阶: LCEL表达式与Runnable可运行协议

把提示词、模型与解析器用 invoke 层层嵌套，能跑但难维护。本篇分析嵌套写法的缺陷，演示如何手写一个链式类把组件输出串成下一个输入，再引出 Runnable 协议与 LCEL 表达式，说明框架如何用管道符把链条构建变得平铺直观。

## 纲要

- 嵌套写法：parser.invoke(llm.invoke(prompt.invoke(...)))
- 三大缺陷：可读性差、看不到中间结果、难集成大量组件
- 共同点：组件都支持 invoke，且输出是下一个输入
- 手写链：用 steps 列表循环调用 invoke 串联组件
- Runnable 协议：统一调用接口，让组件可组合
- LCEL 表达式：用管道符连接组件构建链
- 价值：平铺表达、可观测、易扩展

## 嵌套写法的问题

前面用多个组件构建应用时，写法是层层嵌套：先让 prompt 生成提示值，传给 llm.invoke，再把结果传给 parser.invoke。功能虽然实现，但看不出这是一条链，缺陷明显：一是嵌套降低可读性与可维护性，改某个组件很困难；二是拿不到每一步的结果与执行进度，某步耗时二十秒也无法感知，出错难排查；三是组件一多就退化成一次性代码，类似前端的回调地狱。

观察可发现，prompt、model 与 parser 虽然各有 format、generate、parse 等方法，但都支持 invoke，且上一组件的输出正是下一组件的输入。这启发一种写法：把组件放进列表，循环调用 invoke，把每次输出作为下一次输入。手写的 Chain 类只有 steps 字段与 invoke 方法，就能模拟链条效果。

```mermaid
flowchart LR
    A[嵌套写法] --> B[可读性差]
    A --> C[无中间结果]
    A --> D[难扩展]
    E[共同 invoke 协议] --> F[手写链循环调用]
    F --> G[Runnable 协议]
    G --> H[LCEL 管道符]
```

| 写法 | 特点 |
|---|---|
| 嵌套 invoke | 层层包裹，难维护 |
| 手写 Chain | 列表循环，验证思路 |
| LCEL 管道符 | 框架原生，平铺直观 |

## Runnable 与 LCEL

Runnable 是 LangChain 的可运行协议，凡实现它的组件都支持 invoke、batch、stream 等统一方法，因此能被组合。LCEL（LangChain Expression Language）基于这套协议，用管道符把组件连接成链：prompt | llm | parser。它把手写 Chain 的思路固化到框架里，同时补上并行、流式、中间结果可观测等能力。

这一设计的意义在于：无论简单机器人还是集成上百工具与多模型的复杂应用，都能用同一种表达式描述。链条从命令式的嵌套调用，变成声明式的组件拼装，代码更短、结构更清晰，也更便于调试和扩展。

## 代码

以下代码逐字取自账本，未做任何改写。

```python
prompt = ChatPromptTemplate.from_template("query")
llm = ChatOpenAI(model="gpt-3.5-turbo-16k")
parser = StrOutputParser()
content = parser.invoke(llm.invoke(prompt.invoke("query")))
```

```python
class Chain:
    steps: list = []
    def __init__(self, steps: list):
        self.steps = steps
    def invoke(self, input: Any) -> Any:
        for step in self.steps:
            input = step.invoke(input)
        return input
```

```python
class AppHandler:
    def __init__(self, chain):
        self.chain = chain
    def post(self, req, resp):
        content = self.chain.invoke(req.json)
        resp.body = success_json({"content": content})
```

```python
class BasePromptTemplate(RunnableSerializable[Dict, PromptValue], ABC):
    ...
def __or__(self, other: Union[Runnable[Any, Other], Callable[[Any], Other], Callable[[Iterator[Any]], Iterator[Other]], Mapping[str, Union[Runnable[Any, Other], Callable[[Any], Other], Any]], ]):
    return RunnableSequence(*steps, coerce_to_runnable(other))
def invoke(self, input: Input, config: Optional[RunnableConfig] = None, **kwargs) -> Output:
    ...
    run_manager = callback_manager.on_chain_start(
        dump_config(self),
        input,
        run_config.get("run_name") or self.get_name(),
        run_config.pop("run_id", None),
    )
    ...
```

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
import dotenv
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from langchain_openai import ChatOpenAI

dotenv.load_dotenv()

# 1.构建组件
prompt = ChatPromptTemplate.from_template("{query}")
llm = ChatOpenAI(model="gpt-3.5-turbo-16k")
parser = StrOutputParser()

# 2.创建链
chain = prompt | llm | parser

# 3.调用链得到结果
print(chain.invoke({"query": "请讲一个程序员的冷笑话"}))
```

```bash
FLASK_DEBUG=<你的值>
FLASK_ENV=<你的值>
WTF_CSRF_ENABLED=<你的值>
SQLALCHEMY_DATABASE_URI=<你的值>
SQLALCHEMY_POOL_SIZE=<你的值>
SQLALCHEMY_POOL_RECYCLE=<你的值>
SQLALCHEMY_ECHO=<你的值>
OPENAI_API_KEY=<你的值>
```

```bash
pip install -r requirements.txt
python "study/4-LCEL表达式与Runnable可运行协议/2.LCEL表达式简化版本.py"
```

## API 速览

| 所属库 | API | 要点 | 作用 |
|---|---|---|---|
| Runnable 协议 | `invoke` | 统一调用方法 | 执行单个输入 |
| Runnable 协议 | `batch` | 批量调用 | 处理多条输入 |
| Runnable 协议 | `stream` | 流式调用 | 逐 token 返回 |
| LCEL | `\|` 管道符 | 连接组件 | 构建链 |
| Chain 类 | `steps` 列表 | 手写示例 | 循环串联组件 |

## Demo 示例

```text
4-LCEL/
└── 1.手写Chain实现简易版本.py
```

运行说明：运行手写 Chain 观察它与嵌套写法结果一致，再用管道符改写对比代码量。

技术点总结：统一 invoke 协议是组合的前提，LCEL 把组合表达标准化。

## 面试可能被问到的问题

**嵌套 invoke 写法有什么问题？**

可读性差、拿不到中间结果、出错难排查，组件多了还会变成一次性代码。

**嵌套写法为什么像回调地狱？**

因为调用层层包裹，形成三角形结构，越加组件越难维护。

**各组件的共同点是什么？**

都支持 invoke 方法，且一个组件的输出是下一个组件的输入。

**手写 Chain 的核心思路是什么？**

把组件放进 steps 列表，循环调用 invoke，把输出传给下一个组件。

**Runnable 协议是什么？**

统一组件调用方式的协议，实现后可支持 invoke、batch、stream 等方法。

**LCEL 是什么？**

LangChain 表达式语言，用管道符把组件组合成链。

**管道符写法如何表达链？**

prompt | llm | parser，顺序即执行顺序。

**为什么 LCEL 比手写链更好？**

它是框架原生实现，补齐了可观测、并行与流式等能力。

**LCEL 能构建复杂应用吗？**

能，从简单机器人到集成上百工具与多模型的应用都可用它描述。

**invoke 与 stream 在链上有什么区别？**

invoke 返回完整结果，stream 逐片段输出。

**为什么要先看手写链再学 LCEL？**

手写链揭示原理，理解后更容易掌握框架封装。

**链式写法对调试有什么帮助？**

每步都是独立组件，便于查看中间输出与定位耗时步骤。

**LCEL 是声明式还是命令式？**

声明式，用表达式描述组件关系而非逐步写出调用。

**统一协议对换组件有什么意义？**

只要符合 Runnable，就能放进链里，替换组件不影响链结构。

## 参考文档

- [LangChain LCEL 文档](https://python.langchain.com/docs/concepts/lcel/)：对应表达式语言与组合方式。
- [LangChain Runnable 文档](https://python.langchain.com/docs/concepts/runnables/)：对应统一调用协议。

## 总结

本篇围绕 LCEL，要点如下。

- **嵌套有代价**：可读性、可观测性与扩展性都差。
- **共同点是 invoke**：统一调用才能组合。
- **手写链验思路**：列表循环串起组件。
- **Runnable 定协议**：invoke、batch、stream 统一。
- **LCEL 用管道符**：声明式构建链。
- **简单复杂通用**：一套表达式覆盖各类应用。

相关度：100%。是否需要继续：否。代码是否可运行：是。
