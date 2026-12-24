---
title: "AI Agent全面进阶: 实现知识库检索转LangChain工具"
date: 2026-11-16 14:36:00
categories: [AI Agent全栈开发, 应用配置与Agent审核模块功能开发]
tags: [LangChain 工具, BaseTool, args_schema, 知识库检索, EnsembleRetriever, 工具调用, Flask 应用上下文]
---

# AI Agent全面进阶: 实现知识库检索转LangChain工具

上一讲做完了调试长记忆的读取与更新接口，接下来两讲要做基于草稿配置的调试接口。调试接口绕不开一个问题：应用绑定了知识库，但不是每次提问都该去查知识库，什么时候查、拿什么去查，得由大语言模型自己判断。

解法是把已有的知识库检索能力包成一个 LangChain 工具。工具名固定，参数只有一个 query，知识库列表、检索策略、召回条数、得分阈值这些在构造工具的时候就被闭包捕获固定下来，模型看不到也改不了。

一句话结论：工具的契约由名称、描述、参数模式三件套组成，模型只负责填 query，其余检索配置在服务端闭环。

## 纲要

- 为什么已有的检索函数不能直接挂到模型上
- 工具契约的三件套：名称、描述、参数模式
- 参数映射：闭包固定的六项与模型填写的一项
- 检索策略三选一：语义、全文、混合
- 返回值裁剪：文档列表压成一段可回传的文本
- 空结果为什么不能返回空字符串
- Flask 应用上下文与依赖注入的边界
- 工具名常量与模型侧的分支判断
- 课堂版与落地版的七处差异
- 工程目录与启动方式

## 从检索能力到工具：中间缺的那一层

前面章节已经在 `RetrievalService` 里实现了 `search_in_datasets`，它接受知识库列表与一句 query，返回一个 `list[LCDocument]`。功能是通的，但形态上它只是普通的服务方法：没有名字，没有描述，没有参数模式，模型既不知道它的存在，也无从发起调用。

要把它交给模型自主决定是否使用，得补上工具这一层。工具在 LangChain 里是一个对象，对外暴露三样东西。

| 契约要素 | 从哪里来 | 模型拿它做什么 |
|---|---|---|
| 名称 | 常量 `DATASET_RETRIEVAL_TOOL_NAME`，取值 `dataset_retrieval` | 在工具调用请求里指名要调哪一个 |
| 描述 | 工具函数的 docstring | 判断这个工具该不该用、用在什么场景 |
| 参数模式 | pydantic 模型 `DatasetRetrievalInput` | 按模式生成参数的键与取值 |

这三样东西会被序列化进发给模型的请求里。模型读完描述决定调用时，就按参数模式拼出一个字典，比如 `{"query": "什么是 MOS"}`，再由框架路由回对应的工具执行。

这一步和"再写一个接口"的差别在于：接口是人调用的，契约写死；工具是模型调用的，契约给模型读。描述写得含糊，模型该用时不用、不该用时乱用，服务端写得再对也没用。

LangChain 造工具有三条路子：给普通函数加 `@tool` 装饰器并声明名称与参数模式，用构造函数显式传入名称、描述与函数，以及继承 `BaseTool` 并实现 `_run`。本讲走第一条，函数体只有十几行，参数只有一个，没有跨调用要保存的状态。

## 工具契约的三件套

参数模式定义在工厂方法的内部，作为局部类存在，作用域限定在这一个工具里。

```python
class DatasetRetrievalInput(BaseModel):
    query: str = Field(description="知识库搜索query语句，类型为字符串")
```

只声明一个字段 `query`，类型是字符串，`Field` 的 `description` 告诉模型这个字段是干什么的。描述写"知识库搜索query语句"，模型就知道该填检索词，而不是填一整句话或填成结构体。

用局部类而不是模块级类有两个好处：工具之间不会互相污染，将来再加查询工具时各自的输入结构互不影响；这份结构只在创建工具那一刻有意义，不必被别的模块导入。

工具函数本身由装饰器转成 `BaseTool`。装饰器名叫 `tool`，第一个参数是工具名 `DATASET_RETRIEVAL_TOOL_NAME`，第二个参数是参数模式 `DatasetRetrievalInput`。被装饰的函数名叫 `dataset_retrieval`，只接收一个 `query` 字符串参数，返回值类型标注为 `str`，完整写法见代码节的检索服务文件。

被装饰的函数在装饰之后就不再是普通函数了，返回值类型标注 `-> str` 也不再是给人看的约定，而是工具的输出契约：模型拿到的是一段文本，不是结构体。

docstring 那一行的措辞值得单独看。它写的是"当你觉得用户的提问超过你的知识范围时"，主语是"你"，也就是模型自己。以第二人称写就绪条件的描述，比"这是一个知识库检索工具"有效得多：后者只说明工具是什么，前者说明工具什么时候该被用起来。后面补上的输入输出说明，则让模型据此判断该填什么、期待拿到什么。

## 参数映射：模型填一项，其余六项闭包固定

工具的外部签名看起来和 `search_in_datasets` 很像，但两者的参数来源完全不同。

`search_in_datasets` 的参数全部由调用方传入。工具这边，模型能填的只有 `query` 一个，剩下的在构造工具时就被捕获进闭包。

| 参数 | 来源 | 作用 |
|---|---|---|
| `query` | 模型填写 | 检索词，模型根据用户提问生成 |
| `dataset_ids` | 构造工具时固定 | 限定检索范围，模型不可见 |
| `account_id` | 构造工具时固定 | 归属账号，用于权限校验与查询记录归属 |
| `retrieval_strategy` | 构造工具时固定 | 语义、全文还是混合检索 |
| `k` | 构造工具时固定 | 召回条数 |
| `score` | 构造工具时固定 | 相似度得分阈值 |
| `retrival_source` | 构造工具时固定 | 检索来源，写入查询记录 |

这个划分是工具设计里最要紧的一刀。模型填 `dataset_ids` 有两个坏处：容易填错或漏填，知识库越权也成了模型能触发的面。模型填 `k` 会让召回数量不可控，为了"多给点信息"它很容易把 k 拉大。模型填 `retrieval_strategy` 更荒谬，检索策略是服务端能力的事。

把这些固定项放进闭包，模型侧就只剩一个语义明确、填错代价低的参数。工程上这等价于"暴露一个窄接口，把宽接口藏在后面"。

课堂版给的工厂方法签名是这样的：

```python
def create_langchain_tool_from_search(
    self,
    dataset_ids: list[UUID],
    account: Account,
    retrieval_strategy: str = RetrievalStrategy.SEMANTIC,
    k: int = 4,
    score: float = 0,
    retrieval_source: str = RetrievalSource.HIT_TESTING,
) -> BaseTool:
    # ... (省略中间逻辑)
    return dataset_retrieval
```

返回类型是 `BaseTool`。这个标注不是为了好看：调用方应该知道它有 `invoke` 可以直接调用，有 `name`、`description`、`args_schema` 三个属性可读，而它本身就是能直接塞进模型绑定列表的 `tools` 条目。

## 检索策略：三条分支与两个截断参数

工具内部调用的 `search_in_datasets` 是前面章节实现的，它按 `retrieval_strategy` 走三条分支。

```mermaid
graph TD
    Q["query 与 k 与 score"] --> STRAT{"retrieval_strategy"}
    STRAT -- semantic --> SEM["SemanticRetriever 向量库检索"]
    STRAT -- full_text --> FULL["FullTextRetriever 全文检索"]
    STRAT -- hybrid --> HYB["EnsembleRetriever 融合两路结果"]
    SEM --> CUT["按 k 截断"]
    FULL --> CUT
    HYB --> CUT
    CUT --> REC["写入 DatasetQuery 查询记录"]
    REC --> HIT["批量累加 Segment 命中次数"]
```

三条分支的区别在于用哪一路召回。

| 策略 | 检索器 | 依赖 | 特点 |
|---|---|---|---|
| 语义检索 | `SemanticRetriever` | 向量库与 `score_threshold` | 按向量相似度召回，对同义改写友好 |
| 全文检索 | `FullTextRetriever` | 数据库与分词服务 | 按关键词匹配，精确词命中更好 |
| 混合检索 | `EnsembleRetriever` | 上面两路 | 权重各半，融合两路排序 |

混合检索用 `EnsembleRetriever` 把语义与全文两个检索器包起来，权重各半，两路结果按权重融合排序后再统一截断。

`k` 与 `score` 的落点不同：`k` 出现两次，一次进 `search_kwargs` 作为检索器内部取数上限，一次在 `invoke` 之后对结果二次截断。`score` 只进语义检索器的 `search_kwargs`，作为 `score_threshold`；全文检索器的 `search_kwargs` 里只有 `k`，所以全文检索的得分恒为零。

检索完还有两个副作用，都在 `search_in_datasets` 里完成，不需要工具额外关心。

一是写查询记录。按命中的文档去重出知识库 id，每个知识库写一条 `DatasetQuery`，记录 query、来源和创建人；同一个知识库召回多篇文档也只写一条，否则"最近查询列表"会被同一句话刷屏。二是累加片段命中次数，用一条批量更新语句给 `Segment.hit_count` 加一。

检索策略与检索来源的枚举都定义在知识库实体里，两个枚举都继承自 `str, Enum`，成员值既是枚举成员，又可以直接当普通字符串比较。完整定义见代码节。

| 枚举 | 成员 |
|---|---|
| `RetrievalStrategy` | `full_text`、`semantic`、`hybrid` |
| `RetrievalSource` | `hit_testing`、`app` |

`RetrievalStrategy` 三个成员正好对应三条分支。`RetrievalSource` 这里只列了两个，调试场景需要第三个取值：课程在演示时补了一个 `debug`，用于区分"命中测试"与"应用正式调用"。调试接口接入时检索来源应传 `debug` 而不是 `hit_testing`，否则查询记录里的来源字段分不开。

## 返回值裁剪：文档列表压成一段文本

`search_in_datasets` 返回的是 `list[LCDocument]`，每个文档对象里有 `page_content` 和 `metadata`。模型没法直接吃这个结构，而且工具的返回值最终会作为工具消息的 `content` 传给模型，消息内容必须是字符串。

所以工具内部做一次裁剪，把文档列表合并成一段字符串：

```python
def dataset_retrieval(query: str) -> str:
    # 1. 调用search_in_datasets检索到LangChain文档列表
    documents = self.search_in_datasets(
        dataset_ids=dataset_ids,
        query=query,
        account=account,
        retrieval_strategy=retrieval_strategy,
        k=k,
        score=score,
        retrieval_source=retrieval_source,
    )
    # 2. 将LangChain文档列表转换成字符串后返回
    if len(documents) == 0:
        return "知识库没有检索到对应内容"
```

合并文档的逻辑前面章节已经写过，原本放在向量数据库服务里，本讲抽出来放到 `internal/lib/helper.py`，作为模块级函数 `combine_documents` 供两边调用。理由有两个：向量数据库服务不该被检索工具反向依赖；`combine_documents` 是纯函数没有状态，放成模块级函数更好测。

这里有个容易踩的坑：`combine_documents` 是函数不是类方法，调用时不能带 `self.` 前缀。写成 `self.combine_documents(documents)` 会在运行时抛属性错误，它挂在 `VectorDatabaseService` 上，而调用方是 `RetrievalService`，两个类没有关系。

工具执行完之后，返回的这段文本会成为工具消息的内容回传给模型：

```mermaid
graph TD
    U["用户提问"] --> LLM["大语言模型"]
    LLM --> D{"是否需要检索知识库"}
    D -- 否 --> ANS["模型直接生成答案"]
    D -- 是 --> CALL["发出工具调用，参数只有 query"]
    CALL --> TOOL["dataset_retrieval 工具"]
    TOOL --> SEARCH["search_in_datasets"]
    SEARCH --> DOCS["返回 LangChain 文档列表"]
    DOCS --> COMB["combine_documents 合并成字符串"]
    COMB --> EMPTY{"文档列表是否为空"}
    EMPTY -- 是 --> TIP["返回未检索到内容的提示文本"]
    EMPTY -- 否 --> TEXT["返回检索到的内容文本"]
    TIP --> MSG["工具消息 content"]
    TEXT --> MSG
    MSG --> LLM
```

## 空结果为什么不能返回空字符串

`if len(documents) == 0` 这个分支是必须写的，而且不能返回一个空字符串。

原因是工具消息的 `content` 不允许为空。内容为空时，部分模型接口会直接报错，有的会在更深的位置抛出难以定位的异常。更麻烦的是语义损失：空内容在模型看来和"检索成功但没有内容"是一回事，模型分不清是"知识库里确实没有"还是"服务端出了问题"，只能继续编。返回一句明确的提示，模型就知道该走"告知用户没有检索到"这条路。

这个分支返回提示文本而不是抛异常，因为检索不到内容是正常业务结果。抛异常会让整个工具调用失败，模型连"没查到"都拿不到。而"一个知识库都不可用"是另一回事，那个在检索服务里抛的是 `NotFoundException`。

异常出口的清单在异常包的出口文件里：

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

工具这一侧只会遇到 `NotFoundException` 一种：传进来的知识库 id 一个都查不到，或者归属账号不匹配，检索服务直接抛"当前无知识库可执行检索"。这个异常顺着工具调用链抛到调试接口，由统一响应层转成错误响应。

## Flask 应用上下文与依赖注入的边界

工具函数体内的那段 `with flask_app.app_context():` 不是多余的。

Flask 的应用上下文跟请求上下文是两回事。数据库会话 `self.db.session` 依赖应用上下文才能工作。工具被调用时往往是模型在另一个执行路径上触发的，那条路径上不一定有活跃的请求上下文。

课堂版直接把 `self.search_in_datasets(...)` 写在函数体里，没有进上下文。一旦在请求之外执行，SQLAlchemy 就会抛"工作于应用上下文之外"这类错误，报错位置离原因很远。

落地版的做法是把 `flask_app` 作为工厂方法的第一个参数传进来，在函数体内显式开一段上下文：

```mermaid
graph LR
    REQ["HTTP 请求进来"] --> CTX["Flask 请求上下文"]
    CTX --> HAND["AppHandler 处理器"]
    HAND --> SVC["RetrievalService"]
    SVC --> BUILD["create_langchain_tool_from_search 构造工具"]
    BUILD --> TOOL["BaseTool 实例"]
    TOOL --> MODEL["绑定到模型的 tools 列表"]
    MODEL --> LLM["大语言模型决定是否调用"]
    LLM --> INVOKE["工具函数体执行"]
    INVOKE --> NEWCTX["with flask_app.app_context()"]
    NEWCTX --> SEARCH["search_in_datasets 访问数据库与向量库"]
```

传 `flask_app` 而不是用全局的 `current_app`，是因为工厂方法可能不在请求里被调用，服务层不该假设自己活在某个请求上下文中。显式传入让上下文边界写在代码里，而不是靠调用时机碰运气。

依赖注入这边，`RetrievalService` 本身用 `@inject` 加 `@dataclass` 声明，数据库会话、分词服务、向量数据库服务三个依赖由注入器装配：

```python
class RetrievalService(BaseService):
    # ... (省略中间逻辑)
    def create_langchain_tool_from_search(self, ...):
        # ... (省略中间逻辑)
        return dataset_retrieval
```

工具的调用方在应用处理器里，用同样的方式拿到检索服务并注入。调试接口的处理器因此不需要关心向量库怎么建、会话怎么开，它只负责调用工厂方法拿到工具，然后交给模型。

## 工具名常量与模型侧的分支

工具名 `dataset_retrieval` 定义在智能体实体的常量区：

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from langchain_core.language_models import BaseLanguageModel
from langchain_core.messages import AnyMessage
from langchain_core.pydantic_v1 import BaseModel, Field
from langchain_core.tools import BaseTool
from langgraph.graph import MessagesState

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
    # 智能体使用的LLM
    llm: BaseLanguageModel

    # 智能体预设提示词
    system_prompt: str = AGENT_SYSTEM_PROMPT_TEMPLATE
    preset_prompt: str = ""  # 预设prompt，默认为空，该值由前端用户在编排的时候记录，并填充到system_prompt中

    # 智能体长期记忆是否开启
    enable_long_term_memory: bool = False  # 是否开启会话信息汇总/长期记忆

    # 智能体使用的工具列表
    tools: list[BaseTool] = Field(default_factory=list)


class AgentState(MessagesState):
    """智能体状态类"""
    history: list[AnyMessage]  # 短期记忆(历史记录)
    long_term_memory: str  # 长期记忆


# 知识库检索工具名称
DATASET_RETRIEVAL_TOOL_NAME = "dataset_retrieval"
```

这个常量放在实体文件里而不是检索服务里，是因为要用它的地方不止一处：检索服务要用它命名工具，模型侧的分支逻辑也要用它判断"这次工具调用是不是知识库检索"。两边都从同一个常量取值，改名时不会出现工具叫一个名、分支认另一个名的错位。

常量名是 `DATASET_RETRIEVAL_TOOL_NAME` 而不是复数形式。函数调用分支里判断工具名等于这个常量时，对应的事件就按知识库检索处理。工具名在整个系统里必须唯一且稳定，它同时是模型看到的标识和后端分支的判据。

`AgentConfig` 里的 `tools` 字段是 `list[BaseTool]`，用 `default_factory=list` 给出默认值。这正是工厂方法的产物要放的地方：构造好工具实例往列表里一放，整个智能体配置就带上了这个能力。下一讲实现基于 Runnable 的 FCAgent 时，这些工具会被真正绑到模型上。

系统预设提示词的第四条也呼应了这个设计：

```
4.**外部知识库检索**
  - 如果用户的问题超出当前的知识范围或需要额外补充，你可以调用`recall_dataset(知识库检索工具)`以获取外部信息，确保答案的完整性和正确性；
```

这段提示词和工具函数的 docstring 是同一件事的两面：提示词从策略层面告诉模型"超出知识范围时可以检索"，工具描述从功能层面告诉模型"这个工具能检索什么"。两者都到位，模型才会稳定地在该用的时候用。

## 课堂版与落地版的七处差异

课堂版是边写边讲时的中间状态，和落地版有几处实打实的差别。这些差别不是笔误，而是"先把骨架写出来再补上下文"留下的痕迹。

| 位置 | 课堂版 | 落地版 | 影响 |
|---|---|---|---|
| 工厂方法参数 | 缺 `flask_app` | 首参为 `flask_app: Flask` | 落地版要显式拿到应用上下文 |
| 账号参数 | `account: Account` | `account_id: UUID` | 课堂版调用检索服务时传 `account=`，实参名对不上，运行时报 `TypeError` |
| 来源参数拼写 | `retrieval_source` | `retrival_source` | 两边拼写不一致，课堂版调用时实参名对不上，同样是 `TypeError` |
| 检索调用的上下文 | 直接调用 | 包在 `with flask_app.app_context():` 内 | 裸调用时数据库会话拿不到上下文 |
| 空结果提示 | 知识库没有检索到对应内容 | 知识库内没有检索到对应内容 | 仅文案差异，两处都满足 content 非空 |
| 合并函数调用 | 当作类方法调用 | 从 `internal.lib.helper` 导入的模块级函数 | 模块级函数不能带 `self.` 调用 |
| 检索来源枚举 | 只有命中测试与应用两种 | 调试场景还需一个 debug 取值 | 讲课时在枚举里补了 debug |

前四处里两处是实参名对不上。这类错误不会在导入或启动阶段暴露，只在真正调用检索服务时才抛 `TypeError: search_in_datasets() got an unexpected keyword argument`。这类错误属于幸运的错误，一调就崩；真正难查的是名字对了但值取错了那种，程序能跑，行为是错的。

第五处是文案差异，可以不管，但两处都必须非空。

## 工程目录与启动方式

本讲的代码落在检索服务里，依赖的模块在工程中的位置如下。

```text
llmops-api/
├── app/                              # 入口，python app/http/app.py 启动
├── config/                           # 配置
├── internal/
│   ├── core/
│   │   ├── agent/entities/agent_entity.py   # 工具名常量与智能体配置
│   │   └── retrievers/               # 语义检索器与全文检索器
│   ├── entity/dataset_entity.py      # 检索策略与检索来源枚举
│   ├── exception/__init__.py         # 异常包出口
│   ├── handler/app_handler.py        # 调试接口处理器，注入检索服务
│   ├── lib/helper.py                 # combine_documents 模块级函数
│   ├── model/                        # Dataset、DatasetQuery、Segment 模型
│   └── service/
│       ├── retrieval_service.py      # 检索服务与工具工厂方法
│       ├── vector_database_service.py
│       └── jieba_service.py          # 全文检索所需的分词服务
├── pkg/
│   ├── response/                     # 统一响应信封
│   └── sqlalchemy/                   # 数据库会话封装
├── test/
├── requirements.txt
├── pytest.ini
└── README.md
```

本地启动：

```bash
pip install -r requirements.txt
python app/http/app.py
```

## 本讲账本九块代码的去向

| 账本块 | 内容 | 落位 |
|---|---|---|
| idx=1 | `DatasetRetrievalInput` 参数模式 | 工具契约 |
| idx=2 | 工厂方法课堂版签名 | 参数映射 |
| idx=3 | 工具函数课堂版 | 返回值裁剪 |
| idx=4 | `RetrievalService` 骨架 | 依赖注入 |
| idx=5 | `retrieval_service.py` 完整文件 | 检索策略与上下文 |
| idx=6 | `agent_entity.py` 完整文件 | 工具名常量与模型侧分支 |
| idx=7 | `dataset_entity.py` 完整文件 | 检索策略与来源枚举 |
| idx=8 | 异常包出口 | 空结果与异常出口 |
| idx=10 | 安装与启动命令 | 工程目录与启动方式 |

## 代码

工具的输入结构，一个字段，对应模型填写的唯一参数：

```python
class DatasetRetrievalInput(BaseModel):
    query: str = Field(description="知识库搜索query语句，类型为字符串")
```

工厂方法签名，课堂版：

```python
def create_langchain_tool_from_search(
    self,
    dataset_ids: list[UUID],
    account: Account,
    retrieval_strategy: str = RetrievalStrategy.SEMANTIC,
    k: int = 4,
    score: float = 0,
    retrieval_source: str = RetrievalSource.HIT_TESTING,
) -> BaseTool:
    # ... (省略中间逻辑)
    return dataset_retrieval
```

工具函数体，课堂版：

```python
def dataset_retrieval(query: str) -> str:
    # 1. 调用search_in_datasets检索到LangChain文档列表
    documents = self.search_in_datasets(
        dataset_ids=dataset_ids,
        query=query,
        account=account,
        retrieval_strategy=retrieval_strategy,
        k=k,
        score=score,
        retrieval_source=retrieval_source,
    )
    # 2. 将LangChain文档列表转换成字符串后返回
    if len(documents) == 0:
        return "知识库没有检索到对应内容"
    return combined_documents(documents)
```

服务骨架，工具工厂方法挂在检索服务上：

```python
class RetrievalService(BaseService):
    # ... (省略中间逻辑)
    def create_langchain_tool_from_search(self, ...):
        # ... (省略中间逻辑)
        return dataset_retrieval
```

检索服务完整文件，含检索实现与工具工厂方法：

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from dataclasses import dataclass
from uuid import UUID

from flask import Flask
from injector import inject
from langchain.retrievers import EnsembleRetriever
from langchain_core.documents import Document as LCDocument
from langchain_core.pydantic_v1 import BaseModel, Field
from langchain_core.tools import BaseTool, tool
from sqlalchemy import update

from internal.core.agent.entities.agent_entity import DATASET_RETRIEVAL_TOOL_NAME
from internal.entity.dataset_entity import RetrievalStrategy, RetrievalSource
from internal.exception import NotFoundException
from internal.lib.helper import combine_documents
from internal.model import Dataset, DatasetQuery, Segment
from pkg.sqlalchemy import SQLAlchemy
from .base_service import BaseService
from .jieba_service import JiebaService
from .vector_database_service import VectorDatabaseService


@inject
@dataclass
class RetrievalService(BaseService):
    """检索服务"""
    db: SQLAlchemy
    jieba_service: JiebaService
    vector_database_service: VectorDatabaseService

    def search_in_datasets(
            self,
            dataset_ids: list[UUID],
            query: str,
            account_id: UUID,
            retrieval_strategy: str = RetrievalStrategy.SEMANTIC,
            k: int = 4,
            score: float = 0,
            retrival_source: str = RetrievalSource.HIT_TESTING,
    ) -> list[LCDocument]:
        """根据传递的query+知识库列表执行检索，并返回检索的文档+得分数据（如果检索策略为全文检索，则得分为0）"""
        # 1.提取知识库列表并校验权限同时更新知识库id
        datasets = self.db.session.query(Dataset).filter(
            Dataset.id.in_(dataset_ids),
            Dataset.account_id == account_id
        ).all()
        if datasets is None or len(datasets) == 0:
            raise NotFoundException("当前无知识库可执行检索")
        dataset_ids = [dataset.id for dataset in datasets]

        # 2.构建不同种类的检索器
        from internal.core.retrievers import SemanticRetriever, FullTextRetriever
        semantic_retriever = SemanticRetriever(
            dataset_ids=dataset_ids,
            vector_store=self.vector_database_service.vector_store,
            search_kwargs={
                "k": k,
                "score_threshold": score,
            },
        )
        full_text_retriever = FullTextRetriever(
            db=self.db,
            dataset_ids=dataset_ids,
            jieba_service=self.jieba_service,
            search_kwargs={
                "k": k
            },
        )
        hybrid_retriever = EnsembleRetriever(
            retrievers=[semantic_retriever, full_text_retriever],
            weights=[0.5, 0.5],
        )

        # 3.根据不同的检索策略执行检索
        if retrieval_strategy == RetrievalStrategy.SEMANTIC:
            lc_documents = semantic_retriever.invoke(query)[:k]
        elif retrieval_strategy == RetrievalStrategy.FULL_TEXT:
            lc_documents = full_text_retriever.invoke(query)[:k]
        else:
            lc_documents = hybrid_retriever.invoke(query)[:k]

        # 4.添加知识库查询记录（只存储唯一记录，也就是一个知识库如果检索了多篇文档，也只存储一条）
        unique_dataset_ids = list(set(str(lc_document.metadata["dataset_id"]) for lc_document in lc_documents))
        for dataset_id in unique_dataset_ids:
            self.create(
                DatasetQuery,
                dataset_id=dataset_id,
                query=query,
                source=retrival_source,
                # todo:等待APP配置模块完成后进行调整
                source_app_id=None,
                created_by=account_id,
            )

        # 5.批量更新片段的命中次数，召回次数，涵盖了构建+执行语句
        with self.db.auto_commit():
            stmt = (
                update(Segment)
                .where(Segment.id.in_([lc_document.metadata["segment_id"] for lc_document in lc_documents]))
                .values(hit_count=Segment.hit_count + 1)
            )
            self.db.session.execute(stmt)

        return lc_documents

    def create_langchain_tool_from_search(
            self,
            flask_app: Flask,
            dataset_ids: list[UUID],
            account_id: UUID,
            retrieval_strategy: str = RetrievalStrategy.SEMANTIC,
            k: int = 4,
            score: float = 0,
            retrival_source: str = RetrievalSource.HIT_TESTING,
    ) -> BaseTool:
        """根据传递的参数构建一个LangChain知识库搜索工具"""

        class DatasetRetrievalInput(BaseModel):
            """知识库检索工具输入结构"""
            query: str = Field(description="知识库搜索query语句，类型为字符串")

        @tool(DATASET_RETRIEVAL_TOOL_NAME, args_schema=DatasetRetrievalInput)
        def dataset_retrieval(query: str) -> str:
            """如果需要搜索扩展的知识库内容，当你觉得用户的提问超过你的知识范围时，可以尝试调用该工具，输入为搜索query语句，返回数据为检索内容字符串"""
            # 1.调用search_in_datasets检索得到LangChain文档列表
            with flask_app.app_context():
                documents = self.search_in_datasets(
                    dataset_ids=dataset_ids,
                    query=query,
                    account_id=account_id,
                    retrieval_strategy=retrieval_strategy,
                    k=k,
                    score=score,
                    retrival_source=retrival_source,
                )

            # 2.将LangChain文档列表转换成字符串后返回
            if len(documents) == 0:
                return "知识库内没有检索到对应内容"

            return combine_documents(documents)

        return dataset_retrieval
```

智能体实体完整文件，含工具名常量与智能体配置：

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from langchain_core.language_models import BaseLanguageModel
from langchain_core.messages import AnyMessage
from langchain_core.pydantic_v1 import BaseModel, Field
from langchain_core.tools import BaseTool
from langgraph.graph import MessagesState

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
    # 智能体使用的LLM
    llm: BaseLanguageModel

    # 智能体预设提示词
    system_prompt: str = AGENT_SYSTEM_PROMPT_TEMPLATE
    preset_prompt: str = ""  # 预设prompt，默认为空，该值由前端用户在编排的时候记录，并填充到system_prompt中

    # 智能体长期记忆是否开启
    enable_long_term_memory: bool = False  # 是否开启会话信息汇总/长期记忆

    # 智能体使用的工具列表
    tools: list[BaseTool] = Field(default_factory=list)


class AgentState(MessagesState):
    """智能体状态类"""
    history: list[AnyMessage]  # 短期记忆(历史记录)
    long_term_memory: str  # 长期记忆


# 知识库检索工具名称
DATASET_RETRIEVAL_TOOL_NAME = "dataset_retrieval"
```

知识库实体完整文件，含检索策略与检索来源枚举：

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from enum import Enum

# 默认知识库描述格式化文本
DEFAULT_DATASET_DESCRIPTION_FORMATTER = "当你需要回答管理《{name}》的时候可以引用该知识库。"


class ProcessType(str, Enum):
    """文档处理规则类型枚举"""
    AUTOMATIC = "automatic"
    CUSTOM = "custom"


# 默认的处理规则
DEFAULT_PROCESS_RULE = {
    "mode": "custom",
    "rule": {
        "pre_process_rules": [
            {"id": "remove_extra_space", "enabled": True},
            {"id": "remove_url_and_email", "enabled": True},
        ],
        "segment": {
            "separators": [
                "\n\n",
                "\n",
                "。|！|？",
                "\.\s|\!\s|\?\s",  # 英文标点符号后面通常需要加空格
                "；|;\s",
                "，|,\s",
                " ",
                ""
            ],
            "chunk_size": 500,
            "chunk_overlap": 50,
        }
    }
}


class DocumentStatus(str, Enum):
    """文档状态类型枚举"""
    WAITING = "waiting"
    PARSING = "parsing"
    SPLITTING = "splitting"
    INDEXING = "indexing"
    COMPLETED = "completed"
    ERROR = "error"


class SegmentStatus(str, Enum):
    """片段状态类型枚举"""
    WAITING = "waiting"
    INDEXING = "indexing"
    COMPLETED = "completed"
    ERROR = "error"


class RetrievalStrategy(str, Enum):
    """检索策略类型枚举"""
    FULL_TEXT = "full_text"
    SEMANTIC = "semantic"
    HYBRID = "hybrid"


class RetrievalSource(str, Enum):
    """检索来源"""
    HIT_TESTING = "hit_testing"
    APP = "app"
```

异常包出口：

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

本地启动命令：

```bash
pip install -r requirements.txt
python app/http/app.py
```

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| `langchain_core.tools` | `tool(name, args_schema=)` | 把普通函数包装成工具，描述取自 docstring | `BaseTool` 实例 |
| `langchain_core.tools` | `BaseTool` 与 `BaseTool.invoke(input)` | 基类需实现 `_run`；`invoke` 入参是字典，键与参数模式一致 | 工具的文本输出 |
| `langchain_core.tools` | `BaseTool.name` | 工具标识，模型据此指名调用 | `str` |
| `langchain_core.tools` | `BaseTool.description` | 工具用途说明，供模型判断是否调用 | `str` |
| `langchain_core.tools` | `BaseTool.args_schema` | 参数模式，模型据此生成参数 | pydantic 模型类 |
| `langchain_core.pydantic_v1` | `BaseModel` | 参数结构基类 | 模型类 |
| `langchain_core.pydantic_v1` | `Field(description=)` | 字段用途说明，直接影响模型填参质量 | 字段信息 |
| `langchain_core.documents` | `Document` | 检索结果载体，含 `page_content` 与 `metadata` | 文档对象 |
| `langchain.retrievers` | `EnsembleRetriever(retrievers, weights)` | 融合多路检索结果后统一排序 | 检索器 |
| `langchain.retrievers` | `Retriever.invoke(query)` | 执行检索 | `list[Document]` |
| `flask` | `Flask.app_context()` | 显式进入应用上下文，工具内访问数据库的前提 | 上下文管理器 |
| `injector` | `@inject` 加 `@dataclass` | 按类型注解装配服务依赖 | 装饰器 |

## Demo 示例

本讲的验证不依赖模型，先用调试接口把工具跑通，再谈绑定。

| 步骤 | 操作 | 预期 |
|---|---|---|
| 一 | 启动服务 | 控制台无启动异常，注入器装配成功 |
| 二 | 调调试工具测试接口，不传工具调用 | 返回工具名称、描述与参数结构三样 |
| 三 | 同一接口带上 query 触发一次工具调用 | 返回一段拼接好的检索文本，内容来自目标知识库 |
| 四 | 换一个知识库 id 重复第三步 | 返回内容随知识库变化，说明闭包里的 id 生效 |
| 五 | 传一个不存在或不属于当前账号的知识库 id | 返回"当前无知识库可执行检索"对应的错误响应 |
| 六 | 调获取指定知识库的最近查询列表 | 出现第三步那条 query 记录，来源字段是检索时传的值 |
| 七 | 把检索来源换成 debug 重跑第三步 | 查询记录的来源字段变为 debug，与命中测试区分开 |

第二步和第三步要分开看。第二步只读工具的元信息，不触发检索，可以确认名称、描述、参数模式都被正确填上了；如果这一步就报属性错误，说明工具没被 `@tool` 装饰成 `BaseTool`，返回的还是普通函数。第三步是核心验证，工具被 `invoke` 调用，入参是字典，键为 `query`，返回的文本应当是知识库文档的实际内容而不是提示语；返回提示语说明检索没命中，去查知识库 id 和权限。

第五步验证异常路径。传一个别的账号的知识库 id，检索服务第一步就抛 `NotFoundException`，这顺带确认了权限隔离生效：模型无法通过工具访问不属于自己的知识库。第六步验证副作用，查询列表里出现刚才那条记录，说明检索确实走到了数据库。

第七步是本讲留下的一处缺口：知识库实体的枚举原本只有命中测试与应用两种来源，调试场景需要补一个 debug 取值，否则调试调用写进查询记录的来源会和正式调用混在一起。

后面把工具绑定到模型上时，只需把工厂方法的产物放进 `AgentConfig` 的 `tools` 列表。模型判断需要检索时发起工具调用，返回的文本作为工具消息回传，模型据此生成最终答案，整个链路就通了。

## 面试可能被问到的问题

**为什么要把知识库检索包成工具，而不是每次提问都直接检索一次？**

直接每次检索有三个问题。一是浪费，没绑知识库或问闲聊也要走一遍向量库。二是噪声，无关文档塞进上下文会稀释模型注意力。三是不可控，检索策略、召回条数这些本该由服务端定的参数会被绕到模型手上。做成工具之后，检索变成模型按需触发的动作，时机与理由都写在描述里。

**工具的名称、描述、参数模式分别起什么作用？**

名称是标识，模型在工具调用请求里靠它指名，模型侧的分支逻辑也靠它判断这次调用属于哪类事件，两边必须一致。描述是使用条件，模型读它决定该不该调用。参数模式是接口形状，模型按它生成参数的键和类型，字段的 `description` 还影响填参质量。

**为什么模型只能填 `query` 一个参数？**

知识库列表、账号、策略、k 值、得分阈值都是服务端配置。模型填这些：一是容易填错，模型不知道当前应用绑了哪些知识库；二是越权风险，模型可能被诱导填入别人的知识库 id；三是不可控，为了让答案更全会把 k 拉大，token 成本和延迟都上去了。放进闭包，模型侧只剩一个语义清晰、填错代价低的参数。

**工具函数的 docstring 为什么那么重要？**

因为它就是模型看到的工具描述。写"这是一个知识库检索工具"只说明工具是什么，模型不一定知道什么时候该用；写"当用户的提问超过你的知识范围时可以尝试调用该工具"说明的是使用条件。再补上输入与输出说明，模型才知道该填什么、期待拿到什么。描述写不好，服务端实现再正确，模型也不会用。

**工具的返回值为什么必须是字符串？**

工具返回值会作为工具消息的 `content` 回传给模型，消息内容是文本。检索服务返回的是 `list[LCDocument]`，得先合并成一段文本。代价是丢掉了片段 id 与得分这类结构化元数据，换来的是模型能直接消费。

**检索不到内容时为什么返回提示文本而不是抛异常？空字符串返回又有什么风险？**

检索不到是正常业务结果，不是错误。抛异常会让整个工具调用失败，模型连"没查到"都拿不到，只能凭已有上下文猜。返回一句明确的提示，模型就能转向"告知用户没有检索到"这条路径。提示不能是空串：部分模型接口直接拒绝空的内容，有的会在更深的位置抛出难以定位的异常；语义上也有损失，空内容在模型看来和"检索成功但没内容"无法区分。

**那什么时候该抛异常？**

当连一个可用的知识库都没有时，检索服务抛 `NotFoundException`，消息是"当前无知识库可执行检索"。这属于配置或权限错误，工具没法正常完成工作，隐藏起来只会让问题更难查。判断标准很简单：结果为空但流程正常走完了，返回提示；流程本身断了，抛异常。

**`combine_documents` 为什么要从向量数据库服务里抽出来？**

一是依赖方向：检索工具在检索服务里，合并逻辑若留在向量数据库服务里，检索服务就得反向依赖它。二是职责：合并文档是纯函数没有状态，放成模块级函数更好测。它跟向量库无关，检索结果来自全文检索时同样要合并。

**为什么工具函数里要开一段 Flask 应用上下文？**

数据库会话依赖应用上下文才能工作。工具可能被模型在请求处理之外的路径上触发，那条路径上不保证有活跃上下文。显式 `with flask_app.app_context():` 把边界写在代码里，不靠调用时机碰运气。传 `flask_app` 而不是用全局 `current_app`，是因为服务层不该假设自己活在某个请求里。

**混合检索的权重是怎么定的？**

课程里语义检索和全文检索各占一半。语义强在同义改写，全文强在精确词匹配，权重反映的是这两路各自在当前业务里的可信度。权重不是固定不变的，语料以精确术语为主时可以把全文那路调高，语料以口语化表述为主时反过来。调权重要用同一批问题对比两路的排序差异。

**`k` 与 `score` 在检索流程里分别落在哪几处？**

`k` 出现两次，一次进 `search_kwargs` 作为检索器内部的取数上限，一次在 `invoke` 之后对结果做二次截断。混合检索尤其需要后者，融合之后要统一截断到 k，才能保证返回给模型的条数可控。`score` 只落一次，进的是语义检索器的 `search_kwargs`，作为相似度阈值。全文检索按关键词匹配，不产出相似度分，给阈值进去没有意义，所以它的 `search_kwargs` 里只有 `k`，结果得分为零也不是 bug。

**工具名常量为什么要放在智能体实体文件里？**

因为要用它的地方不止一处：检索服务命名工具要用，模型侧判断"这次调用是不是知识库检索"也要用。两边都从同一个常量取值，改名时不会出现工具叫一个名、分支认另一个名的错位。工具名同时是模型看到的标识和后端分支的判据，必须全局唯一且稳定。

**`RetrievalSource` 枚举为什么在调试场景下不够用？**

它原本只有命中测试和应用两种取值。调试接口调用工具时，如果继续用命中测试，查询记录里的来源就和正式调用混在一起，事后没法按来源统计知识库的使用情况。补一个 debug 取值是这类场景的常规做法。

**落地版和课堂版比，多了几个上下文相关的处理？**

三处。一是工厂方法多一个 `flask_app` 参数；二是工具体内用 `with flask_app.app_context():` 包住检索调用；三是 `combine_documents` 作为模块级函数导入调用而不是当类方法用。另有两处实参名对不上，`account` 与 `retrieval_source` 在落地版里分别叫 `account_id` 与 `retrival_source`，这类错误要到运行到那一步才暴露。

**这个工具被模型调用时，检索到的那段文本是怎么回到对话里的？**

工具返回值作为工具消息的 `content` 回传，模型在拿到工具消息后继续生成最终答案。这就是为什么返回值必须是字符串、且不能为空。下一讲把它绑到基于 Runnable 的 FCAgent 上时，这段链路才真正跑通。

**LangChain 造工具有哪几种方式，各自适合什么？**

装饰器路线最轻，给普通函数加 `@tool` 并声明参数模式，适合逻辑短、参数简单的工具，本讲的检索工具就是这种。结构化工具路线用构造函数显式传名称、描述与函数，适合描述需要动态生成的情况。继承 `BaseTool` 的路线最重，要实现 `_run`，适合工具要维护状态或复用基类逻辑。

**怎么确认这个工具真的能被模型用起来？**

先按 Demo 的顺序把工具单独跑通：元信息能读出、调用能返回内容、异常路径能抛出、查询记录能落库。再绑定到模型，用一个明显超出知识范围的问题触发一次，检查模型是否发起了工具调用、工具消息内容是否被正确回传。工具单独可用只是必要条件，模型主动发起调用才是完整验证。

## 参考文档

- [LangChain 自定义工具指南](https://python.langchain.com/docs/how_to/custom_tools/)：对应「工具契约的三件套」一节，`@tool` 装饰器与参数模式的写法
- [LangChain 工具概念文档](https://python.langchain.com/docs/concepts/tools/)：对应「从检索能力到工具」一节，工具的组成要素与模型调用流程
- [LangChain 检索器 API 参考](https://python.langchain.com/api_reference/core/retrievers/langchain_core.retrievers.EnsembleRetriever.html)：对应「检索策略」一节，融合权重与检索器调用方式

## 总结

本讲围绕把知识库检索封装成 LangChain 工具，要点如下。

- **工具是三件套**：名称、描述、参数模式。描述决定模型何时调用，参数模式决定模型怎么填，名称保证模型与后端分支认的是同一个工具。
- **模型只填 query**：知识库列表、账号、策略、k 值、得分阈值在构造工具时进闭包，模型不可见也改不了，既防越权也防参数失控。
- **描述写成就绪条件**：用第二人称写"当你觉得用户的提问超过你的知识范围时"比写功能说明有效，模型读的是使用条件而不是名词解释。
- **返回值必须是非空字符串**：文档列表先合并成文本，空结果返回明确提示而不是空串；检索不到是业务结果，只有流程断了才抛异常。
- **检索策略三选一**：语义、全文、混合三条分支，`k` 在检索器内部与结果截断两处生效，`score` 只对语义检索有意义。
- **上下文边界写在代码里**：工具体内显式开 Flask 应用上下文，不依赖调用时机；`combine_documents` 抽成模块级函数，理顺依赖方向。
- **工具名常量全局唯一**：`DATASET_RETRIEVAL_TOOL_NAME` 同时用于命名工具和模型侧分支判断，改名必须两边同步。
- **调试场景要补来源枚举**：`RetrievalSource` 原本只有命中测试与应用，调试调用需要第三个取值，否则查询记录分不开来源。

相关度：100%。是否需要继续：否。代码是否可运行：否。
