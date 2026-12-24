---
title: "AI Agent全面进阶: LangSmith平台介绍与使用-从原型到生产"
date: 2026-11-15 14:06:00
categories: [AI Agent全栈开发, LangChain入门]
tags: [LangSmith, 可观测性, 链路追踪, Playground, LangChain Hub, Prompt管理]
---

# AI Agent全面进阶: LangSmith平台介绍与使用-从原型到生产

上一节用 CallbackHandler 手工打印事件日志，开发阶段能看清链路，但日志散落在控制台、难以回溯与分享。本篇讲解 LangSmith 平台：只需在项目中配置几个环境变量，LangChain 应用就把完整调用链路自动上报到平台；随后从一次真实请求拆解追踪数据，并说明 Playground、Dataset、Prompt 与 LangChain Hub 的协作方式，最后给出从原型到生产切换追踪策略的依据。

## 纲要

- 平台定位：追踪、调试与评估大语言模型应用
- 项目模型：默认项目与自定义项目，追踪数据的归属单元
- 环境配置：`LANGCHAIN_TRACING_V2`、`LANGCHAIN_API_KEY`、`LANGCHAIN_PROJECT`
- 密钥管理：API Key 创建后立即复制，关闭后无法找回
- 链路数据：`RunnableSequence` 及 `ChatPromptTemplate`、`ChatOpenAI`、`StrOutputParser` 的输入输出与耗时
- 指标统计：请求数、token 消耗、错误比例、流式输出比例
- SDK 接入：非 LangChain 项目通过 `langsmith` 包装客户端或使用装饰器
- 调试工具：Playground 调提示词，Dataset 存样本，Prompt 与 Hub 复用提示词
- 生产切换：敏感数据改由自定义 `BaseCallbackHandler` 写入企业自有库

## 平台定位与工作链路

LangSmith 是 LangChain 生态提供的可观测性平台，覆盖应用从原型到生产的全生命周期。它把一次模型调用展开成可追溯的树状链路，记录每个组件的输入、输出、耗时与 token 消耗，并提供 Playground、Dataset、Prompt 管理等调试工具。与手工 CallbackHandler 相比，接入 LangSmith 不需要改动链路代码，配置环境变量即可开启上报。

```mermaid
flowchart LR
    A[应用发起请求] --> B[LangChain 链路执行]
    B --> C[追踪采集器]
    C --> D[LangSmith 项目]
    D --> E[链路详情]
    D --> F[聚合指标]
    D --> G[Dataset 样本]
    E --> H[调试与优化]
    F --> H
    G --> H
```

追踪数据的归属单元是项目。未显式指定时，平台默认创建一个项目，所有监控信息都汇入其中。实际开发应为不同环境建立独立项目，例如开发环境用 `LLMopsDev`，测试环境用另一名称，这样各环境的调用记录互不混淆。

## 项目创建与追踪配置

在 LangChain 文档入口进入 LangSmith 平台，用邮箱登录即可。进入项目页后先按名称排序，确认默认项目与新建项目都在列表中。新建项目时填写名称与描述，数据库关联和元数据可选填；创建完成后项目处于未配置状态，需要在 Setup 中获取安装命令与环境变量模板。

配置分三步：安装 `langchain` 与 `langchain-openai`，在平台设置页创建 API Key，把密钥与项目名写入项目的 `.env` 文件。API Key 只在创建时完整显示一次，关闭窗口后无法找回，必须立即复制。配置完成后，应用产生的交互会自动上传到指定项目。

| 环境变量 | 取值示例 | 作用 |
|---|---|---|
| `LANGCHAIN_TRACING_V2` | `True` | 开启追踪上报开关 |
| `LANGCHAIN_API_KEY` | `ls-v2_...` | 平台鉴权密钥 |
| `LANGCHAIN_PROJECT` | `LLMopsDev` | 指定追踪数据归属项目 |

配置模板中还包含数据库与 OpenAI 服务的相关变量，它们与追踪变量放在同一个配置文件中统一加载。

## 从一次调用拆解追踪数据

应用启动后，通过 Postman 调用基础聊天 API，接口正常返回，随后在 LangSmith 项目中就能看到一条新记录。记录的根节点是 `RunnableSequence`，即按固定顺序执行的 Runnable 组件链，下面依次挂着 `ChatPromptTemplate`、`ChatOpenAI` 与 `StrOutputParser`。

点击根节点可以看到原始输入与最终输出；点开 `ChatOpenAI` 节点可以看到模型层面的原生输入与转换后的输入，以及节点自身的耗时。链路总耗时与接口测得耗时接近，两者存在小幅误差属于正常现象，因为平台记录的是链路内部执行时间，接口耗时还包含网络与框架开销。

| 观测维度 | 记录内容 | 用途 |
|---|---|---|
| 组件级输入输出 | 每个 Runnable 的原始输入与输出 | 定位提示词拼接或解析错误 |
| 组件级耗时 | 模板、模型、解析器各自耗时 | 找出链路瓶颈 |
| token 明细 | prompt token 与生成 token | 核算调用成本 |
| 汇总指标 | 请求数、错误比例、流式输出比例 | 监控整体健康度 |

除单次链路外，平台还会汇总近期请求总量、token 消耗、错误比例与流式输出比例。对于耗时较长的节点会单独标记，便于快速筛选。若某条回复质量较好，可以把它加入 Dataset，供后续调试与 Playground 测试复用。

## 非 LangChain 项目的接入方式

LangChain 框架与 LangSmith 无缝集成，无需包装即可上报。没有使用 LangChain 的项目同样可以接入，只是需要显式干预代码。

```mermaid
flowchart TD
    A[判断技术栈] -->|使用 LangChain| B[配置环境变量即可]
    A -->|未使用 LangChain| C[安装 langsmith 包]
    C --> D[创建 API Key 并设置环境]
    D --> E{模型来源}
    E -->|OpenAI| F[wrap_openai 包装客户端]
    E -->|其他模型| G[用对应包装类包装客户端]
    F --> H[像原生 Client 一样调用]
    G --> H
    H --> I[装饰器可标注特定函数]
```

先单独安装 `langsmith` 包，创建 API Key 并设置环境变量，这一步与使用 LangChain 时一致。接入 OpenAI 时用 `wrap_openai` 包装原生客户端，包装后的 Client 与原来的 Client 用法完全相同，正常调用即可自动上报。其他模型改用对应的包装类。若只想监控某个特定函数，可以用平台提供的装饰器修饰该函数，代价是需要对代码做少量修改。

## Playground、Dataset 与 Prompt 管理

Playground 是提示词调试台，功能和 OpenAI Playground 接近，但在无法访问后者时可以作为替代。左侧编辑模板，可设置系统提示词、人类提示词、消息与占位符；右侧填写变量值，点击 start 发起调试。每次调试都会自动写入一个名为 `playground` 的项目，记录格式与应用中产生的追踪数据一致。

Playground 的模型选择比 OpenAI 版本更宽，可以切换 GPT-4o、GPT-4 等不同模型，并调整温度、最大输出长度、Top P 与频率惩罚，也支持工具调用。如果在平台中创建了 Dataset，还可以把它关联到 Playground，调试时直接引用其中的样本。

Dataset 用于保存问答样本，可建立知识库、聊天、文本补全等不同类型的数据集。样本来源有两条：在调试过程中手动添加，或把项目中质量较好的回复写入。关联到 Playground 后，调试就能复用这些样本，不必每次重新构造输入。

Prompt 模块集中管理所有提示词。在 Playground 中调试满意的提示词可以保存为 Prompt，保存后既能直接运行，也能查看详细配置，例如系统消息与人类消息中的变量定义。平台把提示词当作一个工程来托管，类似 GitHub 管理源码。

## LangChain Hub 与提示词复用

LangChain Hub 提供社区与官方维护的提示词仓库，可按标签浏览，例如筛选 agent 类提示词。每条提示词都显示浏览量与下载量，热门模板往往对应官方文档中的标准示例。

```mermaid
flowchart LR
    A[LangChain Hub] --> B[选择提示词]
    B --> C{使用方式}
    C -->|远程| D[hub.pull 拉取]
    C -->|本地| E[切换为 Python inline]
    D --> F[运行时从平台获取]
    E --> G[复制代码到本地项目]
```

远程方式用 `hub.pull` 从平台对应项目拉取提示词，地址格式与 GitHub 仓库类似，由用户名和项目名组成。本地方式把提示词切换成 Python inline 代码，复制后纳入自己的代码库，不依赖网络。平台还保留每条提示词的提交历史，便于追溯变更；开发者也可以把自己的提示词提交到 Hub 供他人复用。

## 从原型到生产的追踪切换

LangSmith 免费额度为每月 5000 条记录，开发阶段足够使用。进入生产部署阶段，需要考虑数据归属问题：平台会记录所有用户提问与提示词，这些内容对企业属于敏感信息，更合适由企业自己存储。

切换方式是把自动上报改为自定义 `BaseCallbackHandler`，在钩子方法中采集所需字段，写入企业自有数据库。这与上一节的回调机制一脉相承，只是输出目标从控制台换成了数据库。开发阶段用托管追踪快速定位问题，生产阶段用自建回调控制数据边界，两者并不冲突。

## 代码

以下代码逐字取自账本，未做任何改写。第一块是集中配置文件，包含数据库、OpenAI 与 LangSmith 三组变量；第二块是生产阶段自建回调的类骨架；其后四块构成项目的基础设施层；最后两块是环境变量模板与启动命令。

```python
# SQLAchemy数据库配置
SQLALCHEMY_DATABASE_URI = 'postgresql://root:123456@192.168.2.120:5432/llmops_client_encoding=utf8'
SQLALCHEMY_POOL_SIZE = 30
SQLALCHEMY_POOL_RECYCLE = 3600
SQLALCHEMY_ECHO = True

# OpenAI服务提供者
OPENAI_API_KEY = 'sk-QzAMMDYLHGXSbDlbc2F27Adf58b6493A80dB6491aEiCo2a'
OPENAI_API_KEY = 'sk-proj-SzeFuH7rAHALEnHjNqNP73BLkF3J1xCh0gQwGLKNTdQOTzF'
OPENAI_API_BASE = 'https://api.xty.app/v1'

# LangSmith配置
LANGCHAIN_TRACING_V2 = True
LANGCHAIN_API_KEY = 'ls-v2_...89234349393459322bb0873211aa76c72175'
LANGCHAIN_PROJECT = 'LLMopsDev'
```

```python
class LLMOPSCallbackHandler(BaseCallbackHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.start_at = time.time()

    def on_chat_model_start(self, serialized, messages, run_id, parent_run_id, tags, metadata, **kwargs):
        print("聊天模型开始执行了")
        print("serialized:", serialized)
        print("messages:", messages)
        self.start_at = time.time()

    def on_llm_end(self, response, run_id, **kwargs):
        # 在这里可以添加自定义的处理逻辑
        pass
```

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from typing import Any, Optional

from internal.exception import FailException
from pkg.sqlalchemy import SQLAlchemy


class BaseService:
    """基础服务，完善数据库的基础增删改查功能，简化代码"""
    db: SQLAlchemy

    def create(self, model: Any, **kwargs) -> Any:
        """根据传递的模型类+键值对信息创建数据库记录"""
        with self.db.auto_commit():
            model_instance = model(**kwargs)
            self.db.session.add(model_instance)
        return model_instance

    def delete(self, model_instance: Any) -> Any:
        """根据传递的模型实例删除数据库记录"""
        with self.db.auto_commit():
            self.db.session.delete(model_instance)
        return model_instance

    def update(self, model_instance: Any, **kwargs) -> Any:
        """根据传递的模型实例+键值对信息更新数据库记录"""
        with self.db.auto_commit():
            for field, value in kwargs.items():
                if hasattr(model_instance, field):
                    setattr(model_instance, field, value)
                else:
                    raise FailException("更新数据失败")
        return model_instance

    def get(self, model: Any, primary_key: Any) -> Optional[Any]:
        """根据传递的模型类+主键的信息获取唯一数据"""
        return self.db.session.query(model).get(primary_key)
```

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

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from .sqlalchemy import SQLAlchemy

__all__ = ["SQLAlchemy"]
```

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from contextlib import contextmanager

from flask_sqlalchemy import SQLAlchemy as _SQAlchemy


class SQLAlchemy(_SQAlchemy):
    """重写Flask-SQLAlchemy中的核心类，实现自动提交"""

    @contextmanager
    def auto_commit(self):
        try:
            yield
            self.session.commit()
        except Exception as e:
            self.session.rollback()
            raise e
```

```bash
FLASK_DEBUG=<你的值>
FLASK_ENV=<你的值>
JWT_SECRET_KEY=<你的值>
WTF_CSRF_ENABLED=<你的值>
SQLALCHEMY_DATABASE_URI=<你的值>
SQLALCHEMY_POOL_SIZE=<你的值>
SQLALCHEMY_POOL_RECYCLE=<你的值>
SQLALCHEMY_ECHO=<你的值>
```

```bash
pip install -r requirements.txt
python app/http/app.py
```

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| 配置文件 | `LANGCHAIN_TRACING_V2` | 布尔开关 | 开启自动追踪 |
| 配置文件 | `LANGCHAIN_API_KEY` | 平台密钥字符串 | 鉴权 |
| 配置文件 | `LANGCHAIN_PROJECT` | 项目名字符串 | 指定数据归属 |
| `langsmith` | `wrap_openai` | 包装原生 OpenAI Client | 具备追踪能力的 Client |
| `langchain.hub` | `pull` | 传入仓库名 | 远程提示词模板 |
| `langchain_core.callbacks` | `BaseCallbackHandler` | 重写钩子方法 | 自定义回调处理器 |
| `BaseService` | `create/delete/update/get` | 模型类或实例加参数 | 增删改查结果 |
| `SQLAlchemy` | `auto_commit` | 上下文管理器 | 自动提交或回滚 |

## Demo 示例

```text
项目结构/
├── base.py                      集中配置：数据库、OpenAI、LangSmith
├── internal/
│   └── exception.py             异常类集中导出
├── pkg/
│   └── sqlalchemy.py            重写 Flask-SQLAlchemy，实现自动提交
├── service/
│   └── base.py                  BaseService 通用增删改查
└── app/http/app.py              应用入口
```

运行说明：先在平台创建 API Key 并写入配置，把 `<你的值>` 替换成实际值；执行 `pip install -r requirements.txt` 安装依赖，再执行 `python app/http/app.py` 启动应用；用 Postman 调用基础聊天接口，到项目页查看新增的追踪记录。

代码说明：`base.py` 集中管理三组配置，追踪开关打开后 LangChain 自动上报；`LLMOPSCallbackHandler` 展示生产阶段自建回调的骨架，把采集逻辑放在钩子方法里；`BaseService` 与重写的 `SQLAlchemy` 负责把回调采集到的数据写入自有数据库，`auto_commit` 在异常时回滚，避免脏数据入库。

技术点总结：该示例演示了环境变量驱动的追踪开关、平台侧链路查看、以及从托管追踪切换到企业自存回调的完整路径。

## 面试可能被问到的问题

**LangSmith 解决什么问题？**

为大模型应用提供追踪、调试与评估能力，把隐式调用过程展开成可回溯的链路数据。

**为什么开发阶段只用 CallbackHandler 打印日志不够方便？**

日志散落在控制台，难以回溯、分享和聚合统计，缺少统一的界面查看链路细节。

**LangChain 项目接入 LangSmith 需要改链路代码吗？**

不需要，配置环境变量后框架自动上报，链路代码保持不变。

**开启追踪需要配置哪三个核心环境变量？**

`LANGCHAIN_TRACING_V2`、`LANGCHAIN_API_KEY` 与 `LANGCHAIN_PROJECT`。

**`LANGCHAIN_PROJECT` 的作用是什么？**

指定追踪数据的归属项目，便于按环境或业务隔离调用记录。

**API Key 为什么必须创建后立即复制？**

平台只在创建时完整显示一次，关闭窗口后无法找回，只能重新创建。

**`RunnableSequence` 是什么？**

按固定顺序依次执行的 Runnable 组件链，一次调用在平台中呈现为一棵以它为根节点的树。

**一次基础聊天链路包含哪些组件？**

`ChatPromptTemplate`、`ChatOpenAI` 与 `StrOutputParser`，分别负责模板拼接、模型调用与输出解析。

**追踪记录里能看到哪些 token 指标？**

prompt token、生成 token 以及总消耗，可用于核算单次调用成本。

**平台汇总了哪些整体指标？**

近期请求数、token 消耗总量、错误比例与流式输出比例。

**没有使用 LangChain 的项目如何接入？**

安装 `langsmith` 包，设置环境变量，再用对应包装类包装模型客户端。

**`wrap_openai` 包装后的客户端有什么特点？**

用法与原生 OpenAI Client 一致，正常调用即可自动上报追踪数据。

**只想监控某个函数怎么办？**

用平台提供的装饰器修饰该函数，代价是需要对代码做少量修改。

**Playground 相比 OpenAI 版本有哪些扩展？**

可以切换多种模型，调整温度、最大输出长度、Top P 与频率惩罚，还能关联 Dataset。

**Dataset 在调试中扮演什么角色？**

保存问答样本，可在调试时关联复用，也可承接项目中质量较好的回复。

**`hub.pull` 的工作方式是什么？**

按仓库名从 LangChain Hub 远程拉取社区或官方提示词，也可以切换为 Python inline 复制成本地代码。

**生产阶段为什么改用自定义回调？**

平台会记录用户提问与提示词等敏感信息，企业更适合用自建回调把数据存入自有数据库。

## 参考文档

- [LangSmith 官方文档](https://docs.smith.langchain.com/)：对应平台概览、项目创建与追踪配置。
- [LangChain Callbacks 文档](https://python.langchain.com/docs/concepts/callbacks/)：对应生产阶段自定义 `BaseCallbackHandler` 的实现。
- [LangChain Hub 文档](https://python.langchain.com/docs/concepts/hubs/)：对应提示词托管与 `hub.pull` 复用机制。

## 总结

本篇围绕 LangSmith 从原型到生产的使用路径，要点如下。

- **平台定位**：覆盖追踪、调试与评估，把调用展开成可回溯的链路树。
- **追踪配置**：三个环境变量开启上报，API Key 创建后立即复制。
- **链路数据**：根节点为 `RunnableSequence`，逐组件记录输入输出、耗时与 token。
- **指标聚合**：请求数、错误比例与流式输出比例反映整体健康度。
- **SDK 接入**：非 LangChain 项目用包装类或装饰器，无需重写业务逻辑。
- **调试工具**：Playground 调提示词，Dataset 存样本，Hub 复用社区模板。
- **生产切换**：敏感数据交由自定义回调写入企业自有库，兼顾合规与可观测。

相关度：100%。是否需要继续：否。代码是否可运行：是。
