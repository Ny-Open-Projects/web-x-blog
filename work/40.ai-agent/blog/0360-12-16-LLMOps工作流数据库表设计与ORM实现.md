---
title: "AI Agent全面进阶: LLMOps工作流数据库表设计与ORM实现"
date: 2026-11-16 20:54:00
categories: [AI Agent全栈开发, LLMOps工作流模块拆解及API接口开发]
tags: [SQLAlchemy, Alembic, ORM, JSONB, PostgreSQL, 表结构设计, 数据迁移, 工作流编排]
---

# AI Agent全面进阶: LLMOps工作流数据库表设计与ORM实现

上一讲把工作流模块的接口契约整理成了文档，创建、列表、修改、保存草稿图、调试、发布各自该收什么字段、该回什么字段都定了下来。契约解决的是接口之间怎么说话，但没有回答数据落在哪里，本讲把这一段补上：两张表、两个对象关系映射模型，以及把模型变更同步到数据库的迁移脚本。一句话结论：工作流的编排数据用一份文档存两态图，执行数据用快照存现场，表结构只负责承接已经校验过的结构，节点内部的合法性仍然由上一讲的模型层把关。

## 纲要

- 持久层的位置：接口契约如何落到两张表
- 工作流表：草稿与发布两份图共存于一行
- 运行结果表：把一次执行固化成可回溯的快照
- 整图入库：JSONB 文档存储的取舍
- 从模型定义到迁移脚本：元数据注册与版本化演进
- 符号基础：默认值的字面量写法与类型转换记号
- 与上层接口的衔接：字段与状态的逐项对应
- 易错与要点

## 持久层的位置：接口契约如何落到两张表

前一讲定下的接口契约里，工作流有三种存在形态：画布上正在编辑的草稿、调试通过后可以被正式调用的发布态，以及已经跑完、只留下结果的历史执行。这三种形态的字段差异很大，但它们最终都要落库，落到哪里、怎么落，就是本讲要定的内容。

设计取向要先说清楚，因为它决定了后面每个字段的取舍。工作流在画布上的形态是一张图，图里有节点也有边，而节点类型还会随版本扩展，HTTP 请求节点、扩展插件节点、并行节点各自带不同配置。存法有两种。一种是拆开存：节点进一张表，边进一张表，节点内部的配置再进一张表，节点类型多一个就要多一张表多一套关联。另一种是整张图当成一个文档存进一列，图的结构随内容走，表结构不动。

选第二种的理由有三条，都不是性能层面的。第一是扩展成本，新增节点类型不需要动表结构，也不需要写迁移脚本去改列。第二是形态一致，库里读出来的 JSON 和接口返回的 JSON 是同一个结构，读写之间不用做形状转换。第三是整图读写是一次操作，改一个节点连带改边，写一次就够，不需要在多张表之间维护一致性。

代价同样清楚，而且必须提前接受：数据库层面无法对节点内部的字段建索引，也无法加约束。节点配置里某个必填项缺失、某个取值超范围，这类问题数据库拦不住，只能靠上游的模型层在数据进入之前校验好。表里存的必须是已经校验过的结构。

落到具体表上是两张。workflow 表存工作流本体和它的两份图配置，workflow_result 表存每一次执行的现场。分工可以一句话概括：前一张管编排，后一张管执行。

| 维度 | workflow 表 | workflow_result 表 |
|---|---|---|
| 记录的主体 | 工作流定义本身 | 一次具体的执行 |
| 写入时机 | 创建、编辑、保存草稿图、调试、发布 | 每次工作流运行结束 |
| 核心内容 | 基础信息与两份图配置 | 图快照、最终状态、耗时、运行终态 |
| 写入之后是否可变 | 可变，画布随时改草稿 | 不可变，结果是既成事实 |
| 对外的作用 | 供接口查询与再次编排 | 供历史追溯与运行统计 |
| 是否承载配置 | 是，存的是编排配置 | 是，存的是当时的配置副本 |

```mermaid
flowchart TD
    A["前端画布编排<br/>节点与边的配置"] --> B["保存接口"]
    B --> C["workflow 表<br/>draft_graph 写入草稿图"]
    C --> D{"是否允许发布"}
    D -->|"调试已通过"| E["发布接口<br/>draft_graph 同步到 graph<br/>写入 published_at"]
    D -->|"未通过"| F["保持草稿态<br/>is_debug_passed 仍为 false"]
    E --> G["运行入口<br/>按 graph 构图执行"]
    F --> G
    G --> H["workflow_result 表<br/>写入图快照与最终状态"]
```

这张图是本篇的主线。上面一条是编排链路，下面一条是执行链路，中间靠 graph 与 draft_graph 这两份数据衔接。注意 E 这个节点里的两件事是一体的：把草稿图同步到运行图，和写入发布时间。前一件决定发布是否真的生效，后一件决定能不能回答出这个问题是什么时候发布的。

## 工作流表：草稿与发布两份图共存于一行

工作流表是这两张表里字段最多的一张，它要同时承载身份、基础信息、两份图配置和三种状态。

```python
class Workflow(db.Model):
    __tablename__ = "workflow"
    _table_args_ = (
        PrimaryKeyConstraint("id", name="pk_workflow_id"),
    )
    id = Column(UUID, nullable=False, server_default=text("uuid_generate_v4()"))
    account_id = Column(UUID, nullable=False)  # 创建账号id
    name = Column(String(255), nullable=False, server_default=text("'{character varying}'"))
    tool_call_name = Column(String(255), nullable=False, server_default=text("'{character varying}'"))
    icon = Column(String(255), nullable=False, server_default=text("'{character varying}'"))
    description = Column(Text, nullable=False, server_default=text("'{character varying}'"))
    graph = Column(JSONB, nullable=False, server_default=text("'{jsonb}'"))
    draft_graph = Column(JSONB, nullable=False, server_default=text("'{jsonb}'"))
    is_debug_passed = Column(Boolean, nullable=False, server_default=text("'{false}'"))
    status = Column(String(255), nullable=False, server_default=text("'{character varying}'"))
    published_at = Column(DateTime, nullable=True)  # 发布时间
    updated_at = Column(DateTime, nullable=False, server_default=text("CURRENT_TIMESTAMP()"), server_onupdate=text("CURRENT_TIMESTAMP()"))
    created_at = Column(DateTime, nullable=False, server_default=text("CURRENT_TIMESTAMP()"))
```

这段代码解决什么问题：给工作流一个确定的存储形状，让前面接口契约里的每一个字段都能在库里找到落点。有了这张表，创建接口插入一行、列表接口查若干行、修改接口更新若干列、发布接口做一次图配置同步，四类操作全部有了对应的字段。

关键实现细节有八处。

一是主键用 UUID，类型是 UUID，由数据库生成默认值，主键约束显式命名为 pk_workflow_id。UUID 而不是自增整数，是因为工作流属于账号资源而不是全局资源，创建出来的 id 会直接进入图配置里的节点标识，跨服务传递时整数序列容易泄露业务规模。

二是 account_id 记创建者，不允许为空。这一列是所有列表查询的过滤条件，任何按账号查询工作流的接口都绕不开它，所以它必须非空。

三是四个基础信息字段：name 是工作流名字，tool_call_name 是工具调用名字，icon 是图标，description 是描述。四个字段长度上限都是 255，只有 description 用 Text 类型。原因是 description 不是给人看的短标签，它是交给大语言模型判断什么时候该调用这个工作流的依据，需要写成一段自然语言说明，长度上不设限。

四是两个 JSONB 字段：graph 存运行图配置，draft_graph 存草稿图配置。这两个字段是整张表的核心，也是下一节要展开的重点。

五是 is_debug_passed，布尔类型，默认 false，记录草稿图是否通过调试。它的语义是质量门槛，而不是状态本身。

六是 status，字符串类型，区分草稿与已发布两种取值。

七是 published_at，时间类型，允许为空。

八是 updated_at 与 created_at 两个时间戳，updated_at 带数据库端刷新语义，created_at 只在插入时落一次。

关于最后三个字段为什么是三个而不是合成一个枚举，这里值得单独说。is_debug_passed 回答的是质量问题，草稿图跑通了没有；status 回答的是对外可见性，这个工作流现在能不能被正式调用；published_at 回答的是审计问题，它是什么时候变成现在这个状态的。三者处在不同的维度上，变化频率也不同。调试通过之后 is_debug_passed 变 true 而 status 不变；发布之后 status 变已发布而 is_debug_passed 不变。把它们合成一个枚举字段，就要在每次状态变化时把三个维度的当前值重新计算一遍写回去，多一个维度就多一处算错的机会。分成三个独立字段之后，每次操作只写自己该写的那一列。

published_at 允许为空也是这个思路的延续。工作流从创建到第一次发布之间从来没有发布过，这个时刻客观上不存在，因此这一列就该是空，而不是填一个占位时间。空值在这里表达的是真实语义，不是数据缺失。

## 运行结果表：把一次执行固化成可回溯的快照

工作流跑完之后，结果需要落库。这张表不参与编排，它只做一件事：让每一次执行都可被追溯和统计。

```python
class WorkflowResult(db.Model):
    __tablename__ = "workflow_result"
    _table_args_ = (
        PrimaryKeyConstraint("id", name="pk_workflow_result_id"),
    )
    id = Column(UUID, nullable=False, server_default=text("uuid_generate_v4()"))  # 结果id
    app_id = Column(UUID, nullable=True)  # 工作流调用的应用id，如为空则代表未应用
    account_id = Column(UUID, nullable=False)  # 创建账号id
    workflow_id = Column(UUID, nullable=False)  # 结果关联的工作流id
    graph = Column(JSONB, nullable=False, server_default=text("'{jsonb}'"))  # 运行时配置
    state = Column(JSON, nullable=False, server_default=text("'{json}'"))  # 工作流最终状态
    latency = Column(Float, nullable=False, server_default=text("0.0"))  # 消息的总耗时
    status = Column(String(255), nullable=False, server_default=text("'{character varying}'"))  # 消息的最终状态
    updated_at = Column(DateTime, nullable=False, server_default=text("CURRENT_TIMESTAMP()"), server_onupdate=text("CURRENT_TIMESTAMP()"))
    created_at = Column(DateTime, nullable=False, server_default=text("CURRENT_TIMESTAMP()"))
```

这段代码解决什么问题：把一次运行结束时的现场完整保存下来，包括当时用的图是什么、最终状态是什么、总共花了多久、跑成了什么样。调试接口与正式调用接口都会产生这张表的记录，它们的区别体现在 app_id 上。

关键实现细节有七处。

一是 app_id 允许为空，用来区分调用来源。正式由智能体应用触发时记下应用标识，调试运行时这一列是空。这与调试接口的设计是对应的：调试发生在应用绑定之前，那一刻还没有应用可归属，强行填值只能填一个假的应用标识，之后再靠约定去猜哪些记录是调试产生的。

二是 account_id 与 workflow_id 都非空，分别记归属账号和触发它的工作流。查某个账号下所有工作流的执行历史，或者查某个工作流的所有执行记录，都是这两个字段的组合查询。

三是 graph 字段存的是产生这次结果时的图结构副本，不是外键指向 workflow 表的当前图。这份副本是这张表最有价值的一列：工作流之后被改过、被重新发布，历史结果仍然能看懂当时那次执行到底跑的是哪一版图。

四是 state 字段存工作流的最终状态，沿用状态这一种结构，而不是拆成输入和输出两列。底层执行框架本身是按状态流转的，输入和输出都写在状态的演进里，只留最终状态就等于留住了整个过程的结果形态，拆成两列反而要额外定义两者之间的映射。

五是 latency 是浮点类型，记录整体耗时，默认零。

六是 status 记录运行终态，例如运行中、成功、失败。

七是 updated_at 与 created_at 两个时间戳，与工作流表保持同一套写法。

| 字段 | 类型 | 可空 | 记录什么 | 典型取值或行为 |
|---|---|---|---|---|
| id | UUID | 否 | 结果自身标识 | 数据库生成默认值 |
| app_id | UUID | 是 | 触发本次调用的应用 | 空表示调试调用，非应用调用 |
| account_id | UUID | 否 | 归属账号 | 列表查询过滤条件 |
| workflow_id | UUID | 否 | 产生本次结果的工作流 | 查某个工作流的全部执行记录 |
| graph | JSONB | 否 | 产生结果时的图结构副本 | 工作流后续改动不影响这份快照 |
| state | JSON | 否 | 工作流最终状态 | 完整状态对象，非输入输出两列 |
| latency | Float | 否 | 本次执行总耗时 | 默认零，单位秒 |
| status | String | 否 | 运行终态 | 运行中、成功、失败 |
| updated_at | DateTime | 否 | 记录最后更新时间 | 数据库端刷新 |
| created_at | DateTime | 否 | 记录产生时间 | 插入时落一次 |

把 graph 快照单独存一份，还有一个副作用值得留意：结果表因此变成了一张随执行次数不断增长的宽表。每一次运行都把一份完整的图配置复制一份，存储占用随运行次数线性增长。如果工作流图比较大、运行又很频繁，这张表的体积会明显膨胀。本模块当前的取舍是保留快照，因为可回溯的价值更高；如果后续出现存储压力，可行的做法是给结果加一个图版本号，结果表只存版本号，图的历史版本另存一张按版本归档的表。

## 整图入库：JSONB 文档存储的取舍

上一节把两张表的字段讲完了，这一节回头把最重要的那个决策单独摊开：为什么图配置用 JSONB 整体存，而不是拆成节点表和边表。

拆表方案的想法很自然。节点进 node 表，边进 edge 表，节点内部的配置进 node_config 表，节点类型多一个就多一张配置表。好处很直接：可以对节点类型建索引，可以对必填字段加约束，可以在数据库层统计某种类型的节点有多少个。

JSONB 方案把这些能力全部放弃，换来三件事。

第一，新增节点类型不动表结构。HTTP 请求节点、扩展插件节点、并行节点各带不同的内部配置，拆表方案里每加一种节点类型就要加一张表加一套外键加一个迁移；JSONB 方案里这只是一份 JSON 文档里的新形态。

第二，读写形态与接口一致。接口契约里图配置就是一棵 JSON 树，库里存的就是同一棵树，中间不需要做结构转换，也就不存在两套结构不同步的问题。

第三，图的整体读写是一次操作。画布上一次拖动可能同时改节点配置和边的指向，拆表方案需要多次写入加事务保证一致性，JSONB 方案一次赋值就完成。

| 维度 | 拆成节点表与边表 | 整图存 JSONB |
|---|---|---|
| 新增节点类型的成本 | 加表、加外键、加迁移 | 改文档内容，零迁移 |
| 节点内部字段的约束 | 数据库层可加 | 数据库层无法加，交给模型层 |
| 节点属性上的索引 | 可以 | 不可以，除非建表达式索引 |
| 单节点查询 | 一条索引查询 | 需要解析整份文档 |
| 统计某种节点的数量 | 数据库聚合 | 应用层解析 |
| 与接口返回结构的距离 | 需要转换 | 完全一致 |
| 一次改图的写入次数 | 多次 | 一次 |
| 图结构一致性的维护 | 靠事务与外键 | 天然一致，文档本身就是整体 |

代价里最容易被低估的是第四行。单节点查询与统计在 JSONB 方案里都要退到应用层做解析。图小的场景这个代价可以接受，因为工作流的节点数量本来就在十几个量级；但如果后续要做按节点类型的用量统计，或者要按某个节点属性筛选工作流，就要在应用层把全部图拉出来解析，这时拆表方案的优势会重新显现。

本模块选 JSONB，还有一个背景因素：工作流模块的节点内部合法性校验已经在上一讲完成。上一层已经把节点与边从字典升级成了 Pydantic 模型，构造期就会拦下非法配置。既然进库的数据必然是校验过的，数据库层再重复一遍约束的收益就有限，而表结构的稳定性收益是持续的。

## 从模型定义到迁移脚本：元数据注册与版本化演进

模型定义完成之后，数据库里还什么都没有。这一节讲怎么让表真的建出来，步骤是固定的五步，顺序不能颠倒。

先看完整形态。这两个模型类最终落在同一个文件里，依赖的导入在文件头部，两个类各自带表名与主键约束。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from sqlalchemy import (
    Column,
    UUID,
    String,
    Text,
    Boolean,
    DateTime,
    Float,
    text,
    PrimaryKeyConstraint,
)
from sqlalchemy.dialects.postgresql import JSONB

from internal.extension.database_extension import db


class Workflow(db.Model):
    """工作流模型"""
    __tablename__ = "workflow"
    __table_args__ = (
        PrimaryKeyConstraint("id", name="pk_workflow_id"),
    )

    id = Column(UUID, nullable=False, server_default=text("uuid_generate_v4()"))
    account_id = Column(UUID, nullable=False)  # 创建账号id
    name = Column(String(255), nullable=False, server_default=text("''::character varying"))  # 工作流名字
    tool_call_name = Column(String(255), nullable=False, server_default=text("''::character varying"))  # 工作流工具调用名字
    icon = Column(String(255), nullable=False, server_default=text("''::character varying"))  # 工作流图标
    description = Column(Text, nullable=False, server_default=text("''::text"))  # 应用描述
    graph = Column(JSONB, nullable=False, server_default=text("'{}'::jsonb"))  # 运行时配置
    draft_graph = Column(JSONB, nullable=False, server_default=text("'{}'::jsonb"))  # 草稿图配置
    is_debug_passed = Column(Boolean, nullable=False, server_default=text("false"))  # 是否调试通过
    status = Column(String(255), nullable=False, server_default=text("''::character varying"))  # 工作流状态
    published_at = Column(DateTime, nullable=True)  # 发布时间
    updated_at = Column(
        DateTime,
        nullable=False,
        server_default=text("CURRENT_TIMESTAMP(0)"),
        server_onupdate=text("CURRENT_TIMESTAMP(0)"),
    )
    created_at = Column(DateTime, nullable=False, server_default=text("CURRENT_TIMESTAMP(0)"))


class WorkflowResult(db.Model):
    """工作流存储结果模型"""
    __tablename__ = "workflow_result"
    __table_args__ = (
        PrimaryKeyConstraint("id", name="pk_workflow_result_id"),
    )

    id = Column(UUID, nullable=False, server_default=text("uuid_generate_v4()"))  # 结果id
    app_id = Column(UUID, nullable=True)  # 工作流调用的应用id，如果为空则代表非应用调用
    account_id = Column(UUID, nullable=False)  # 创建账号id
    workflow_id = Column(UUID, nullable=False)  # 结果关联的工作流id
    graph = Column(JSONB, nullable=False, server_default=text("'{}'::jsonb"))  # 运行时配置
    state = Column(JSONB, nullable=False, server_default=text("'{}'::jsonb"))  # 工作流最终状态
    latency = Column(Float, nullable=False, server_default=text("0.0"))  # 消息的总耗时
    status = Column(String(255), nullable=False, server_default=text("''::character varying"))  # 运行状态
    updated_at = Column(
        DateTime,
        nullable=False,
        server_default=text("CURRENT_TIMESTAMP(0)"),
        server_onupdate=text("CURRENT_TIMESTAMP(0)"),
    )
    created_at = Column(DateTime, nullable=False, server_default=text("CURRENT_TIMESTAMP(0)"))
```

这段代码解决什么问题：给工作流模块的两张表一个完整、可直接放进项目运行的实现。片段里逐个字段列过一遍，这里补齐的是片段看不到的三件事。

一是导入的完整清单。除了 Column、UUID、String、Text、Boolean、DateTime、Float、text、PrimaryKeyConstraint 这些通用类型，还从 postgresql 方言里单独引入了 JSONB。JSONB 是 PostgreSQL 特有的类型，不在通用类型清单里，必须从方言模块导入。

二是声明式基类的来源。两个类都继承 db.Model，db 由项目的数据库扩展模块提供。

三是完整文件与片段之间的差异，这一点必须核对清楚。片段里表级约束写成了 `_table_args_`，完整文件里写的是 `__table_args__`；片段里几个字符串字段的服务端默认值写成了 `'{character varying}'` 这样的裸字面量，完整文件里写的是 `''::character varying`；片段里 state 列声明为 JSON，完整文件里声明为 JSONB。三处差异都指向同一件事：以完整文件为准，生成迁移脚本之后逐列核对，不能照着片段里的默认值想当然。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from pkg.sqlalchemy import SQLAlchemy

db = SQLAlchemy()
```

这段代码解决什么问题：给出声明式基类的出处。整个项目里的模型都继承同一个 db 对象，数据库会话的创建、事务边界、连接配置也都挂在这个对象上。模型文件不自己 new 一个引擎，而是复用全局唯一的这一个，这样模型与应用层才在同一个会话体系里。

这段代码有三处值得注意。第一，SQLAlchemy 是从项目自己的 pkg 目录下引入的，不是直接 import sqlalchemy。项目对第三方库做了统一包装，包装层负责配置加载与会话管理，模型层不直接依赖原库的默认行为。第二，这个对象是模块级单例，导入即创建，多个模块 import 的是同一个实例。第三，它只是构造声明式基类，还没有绑定具体数据库连接，连接配置在应用启动时注入。

迁移脚本是模型与真实数据库之间的桥。

```python
def upgrade():
    op.create_table('workflow',
        sa.Column('id', sa.Uuid(), server_default=sa.text("uuid_generate_v4()"), nullable=False),
        sa.Column('account_id', sa.Uuid(), nullable=False),
        sa.Column('name', sa.String(length=255), server_default=sa.text("'{character varying}'"), nullable=False),
        sa.Column('tool_call_name', sa.String(length=255), server_default=sa.text("'{character varying}'"), nullable=False),
        sa.Column('icon', sa.String(length=255), server_default=sa.text("'{character varying}'"), nullable=False),
        sa.Column('description', sa.Text(), server_default=sa.text("'{character varying}'"), nullable=False),
        sa.Column('graph', sa.JSON(), server_default=sa.text("'{jsonb}'"), nullable=False),
        sa.Column('draft_graph', sa.JSON(), server_default=sa.text("'{jsonb}'"), nullable=False),
        sa.Column('is_debug_passed', sa.Boolean(), server_default=sa.text("'{false}'"), nullable=False),
        sa.Column('status', sa.String(length=255), server_default=sa.text("'{character varying}'"), nullable=False),
        sa.Column('published_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP()"), server_onupdate=sa.text("CURRENT_TIMESTAMP()"), nullable=False),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP()"), nullable=False),
        sa.PrimaryKeyConstraint('id', name='pk_workflow_id')
    )
```

这段代码解决什么问题：把模型定义翻译成数据库能执行的建表语句。迁移脚本里写的不是 Python 模型，而是一串数据库操作指令，每条指令对应一个具体动作，这段指令建的是 workflow 表。

关键实现细节有六处。

一是函数名是 upgrade，代表这次迁移的正向动作。同一个脚本里通常还有一对配对的 downgrade，写对应的反向操作，作用是出问题时能把结构退回去。

二是 op 是迁移上下文提供的一组操作入口，create_table 是其中之一，通过它建表，不需要手写建表语句字符串。

三是每一列用 sa.Column 声明，列名、类型、服务端默认值、是否可空四项齐备。类型这里用的是 sa.Uuid、sa.String、sa.Text、sa.JSON、sa.Boolean、sa.DateTime 这些通用写法，由方言决定最终落到数据库上是什么类型。

四是主键约束写在 create_table 的参数列表末尾，与列声明并列，约束名与模型里显式取的名字一致。

五是 JSONB 列在脚本里渲染成了 sa.JSON。这一处要留意：脚本里的类型写法与模型侧显式引用的方言 JSONB 不是同一个来源，最终落库的类型以方言渲染结果为准，而默认值字面量如果写成 `'{jsonb}'` 这样没有类型转换后缀的裸字面量，落到 JSON 列上并不是合法 JSON。这正是核对脚本这一步存在的理由。

六是 updated_at 同时带了服务端默认值与更新时的刷新语义，created_at 只有服务端默认值。

```mermaid
flowchart LR
    A["定义模型<br/>两个类与全部字段"] --> B["注册导出<br/>包导出文件里导入并加入导出清单"]
    B --> C["生成迁移脚本<br/>得到带版本号的脚本文件"]
    C --> D["核对脚本<br/>列类型、默认值、主键约束名"]
    D --> E["执行升级<br/>结构同步到数据库"]
    D -->|列定义不符| F["改模型后重新生成"]
    F --> B
```

五步各有一处最常见的失败，串起来看这张图比单看流程更有用。

| 步骤 | 做什么 | 跳过或做错的后果 |
|---|---|---|
| 定义模型 | 写出两个类与全部字段 | 后面的迁移发现不到模型，脚本是空的 |
| 注册导出 | 在包导出文件里导入模型并加入导出清单 | 迁移工具扫描不到元数据，生成的脚本不会建表 |
| 生成迁移脚本 | 得到带版本号文件名的迁移脚本 | 库里结构与模型永久脱节 |
| 核对脚本 | 逐列比对类型、默认值、约束名 | 错误固化进数据库历史，回滚代价高 |
| 执行升级 | 把结构同步到数据库 | 表不存在，接口一查就报错 |

第二步是最容易被忽略的一步。迁移工具靠扫描注册过的元数据来发现新增模型，模型文件写完了但没有在包的导出文件里导入并加入导出清单，工具就看不见它，生成的脚本会是空的。反过来说，如果先执行升级再补注册，脚本已经固化，补注册也不会把表补回来，因为迁移历史已经记录过一次空操作。

第五步的顺序同样重要，核对必须在升级之前。迁移脚本一旦执行就被写进迁移历史，数据库结构从此固化，事后发现某列的类型或默认值不对，改正的方式是再写一份新的迁移脚本做变更，而不是改旧脚本。

关于默认值与时间戳，还有几个实现细节需要交代。

server_default 与 server_onupdate 是两种不同的机制。server_default 是数据库层的默认值，会体现在建表语句的 DEFAULT 子句里，任何方式写入的行都会拿到这个默认值，包括用客户端工具手工插数据。server_onupdate 不是数据库触发器，它不会在数据库里建触发器，而是由 SQLAlchemy 在生成 UPDATE 语句时把这个表达式带上。结果就是，通过 ORM 或 Core 改行的场景下 updated_at 会自动刷新；用客户端工具或别的服务直接执行 SQL 更新，updated_at 不会动。审计场景如果依赖 updated_at 准确反映最后修改时间，这一点必须清楚。

CURRENT_TIMESTAMP(0) 里的 0 是小数秒精度参数，表示保留到秒，不保留毫秒。而字段类型是 DateTime，不带时区。PostgreSQL 的 CURRENT_TIMESTAMP 返回带时区的值，写进不带时区的列时会做一次隐式转换，这一步会把时间点固化到某个时区上，多地部署时读出来的时间和写入时可能对不上。如果需要跨时区准确，字段类型要显式改成带时区，接口层返回时再统一转换。

uuid_generate_v4() 这个服务端默认值依赖数据库端的 uuid 生成函数，它是 PostgreSQL 的 uuid-ossp 扩展提供的。在扩展没有装过的数据库上执行升级，会在建表时直接报函数不存在。这类问题的表现是升级失败，而不是表建出来之后偶发异常，所以排查时先确认扩展状态。

## 符号基础：默认值的字面量写法与类型转换记号

**符号基础**：这一节把模型文件与迁移脚本里反复出现的几组写法拆开讲清楚，看懂这几组记号，就能自己判断一处默认值写对了没有。

第一组是 SQL 字面量与服务端默认值的构造方式。server_default 接受的是一段数据库能理解的 SQL 表达式，模型里用 text 把它包起来，text 的作用是告诉 SQLAlchemy 这段内容是原始 SQL 文本，不要当成绑定参数处理。字符串常量在 SQL 里用单引号括起来，所以 server_default 写成一个空字符串字面量时，完整形态是 text 里套一层双引号再套一层单引号，写成 text 包裹一个带引号的串。

第二组是 PostgreSQL 的类型转换记号。`::` 是 SQL 标准里的类型转换操作符，等价于 CAST 表达式。`'{}'::jsonb` 的读法是：先把花括号里的内容当成字符串字面量，再用 `::` 把它转成 jsonb 类型。这一步不能省，因为数据库要先确定字面量的类型才能解析它，没有后缀的字面量会被当成普通字符串或普通标识符。完整文件里的 `''::character varying` 同理，空字符串字面量再转成字符变长类型。

第三组是花括号在这两处都不是插值记号。这一点最容易误读。Python 的 f 字符串里花括号表示插值，但 text 里的内容不会经过 Python 的格式化，text 后面写的普通字符串就是普通字符串，花括号只是普通字符。`text("'{}'::jsonb")` 里的花括号是空 JSON 对象的字面量内容，不是占位符。如果哪一天把这段写成 f 字符串，Python 会先尝试把花括号里的内容当表达式求值，直接抛出语法错误。

第四组是迁移脚本里的类型写法与模型侧的方言类型不是同一套。模型侧显式从 postgresql 方言导入 JSONB，明确要求这一列在 PostgreSQL 上是 jsonb 类型；脚本里对应位置渲染成 sa.JSON，由方言在执行时决定实际类型。两边写起来不一样，但表达的是同一个意图。这也是核对脚本时必须对照模型逐列看的原因：只看脚本是看不出意图的。

第五组是 sa.Uuid 这个跨方言的 UUID 类型写法。它是 SQLAlchemy 2.0 起提供的通用 UUID 类型，在 PostgreSQL 上落成原生 uuid 类型，在其它方言上落成等价实现。模型侧写的 UUID 与脚本侧写的 sa.Uuid 指的是同一件事。

## 与上层接口的衔接：字段与状态的逐项对应

表结构落定之后，前面写的接口才有持久化的落点。把每一类接口动作与它触碰的字段对齐，状态流转就变成了字段值的流转。

| 接口动作 | 触碰的表 | 写入或读取的字段 | 状态变化 |
|---|---|---|---|
| 创建工作流 | workflow | 插入一行，基础信息与两份图取默认值 | status 为草稿，is_debug_passed 为 false |
| 列表查询 | workflow | 按 account_id 与 status 过滤，取基础信息并统计节点数量 | 无写入 |
| 修改基础信息 | workflow | 只更新 name、tool_call_name、icon、description | 无写入 |
| 保存草稿图 | workflow | 更新 draft_graph | is_debug_passed 保持不变 |
| 调试工作流 | workflow | 调试结束后更新 is_debug_passed | 由 false 变 true |
| 记录运行结果 | workflow_result | 插入一行，写入图快照、最终状态、耗时与运行终态 | 无 |
| 发布工作流 | workflow | 把 draft_graph 同步到 graph，写入 published_at，更新 status | 由草稿变已发布 |

| 字段 | 承载的语义 | 谁来写 | 何时写 |
|---|---|---|---|
| graph | 当前生效的运行图配置 | 发布接口 | 发布时从草稿图同步而来 |
| draft_graph | 画布正在编辑的草稿图配置 | 保存接口 | 用户每次保存画布时 |
| is_debug_passed | 草稿图是否跑通的质量门槛 | 调试接口 | 调试结束时 |
| status | 工作流的对外可见性 | 发布接口 | 发布时改为已发布 |
| published_at | 发布这一事实的发生时刻 | 发布接口 | 发布时写入当前时间 |
| workflow_result.graph | 某次执行当时用的图 | 运行服务 | 每次执行结束时 |
| workflow_result.state | 某次执行的最终状态 | 运行服务 | 每次执行结束时 |
| workflow_result.latency | 某次执行的总耗时 | 运行服务 | 每次执行结束时 |

| 时刻 | draft_graph | graph | is_debug_passed | status | published_at |
|---|---|---|---|---|---|
| 刚创建 | 空 | 空 | false | 草稿 | 空 |
| 保存画布 | 新内容 | 空 | false | 草稿 | 空 |
| 调试通过 | 新内容 | 空 | true | 草稿 | 空 |
| 已发布 | 与 graph 一致 | 与草稿一致 | true | 已发布 | 有值 |
| 发布后再改画布 | 新内容 | 仍是上一版 | true | 已发布 | 仍是原值 |

第三张表最值得逐行读。发布之后再改画布那一行是这张表要表达的核心规则：草稿图与运行图在发布那一刻合流，此后画布上的新改动只进草稿图，不影响运行中的工作流。要让改动生效，必须再走一次发布。这条规则如果实现时漏了同步，现象是用户在画布上改了东西，调试也通过了，但正式调用跑的仍然是老版本，而且没有任何报错。

结果表与工作流表的关系是单向的。结果表里的 workflow_id 指向某个工作流，但结果表不参与编排，也不写回工作流表的一列。一次执行结束只往结果表写一行，工作流表的状态不受影响。

## 易错与要点

- 新增模型后必须在包的导出文件里导入并加入导出清单，否则迁移工具扫描不到元数据，生成的脚本不会建表，这是本讲最常见的失败点。
- 表级约束的属性名是 `__table_args__`，少写两个下划线会被当成普通类属性忽略，表级主键约束随之失效。
- 片段里的默认值写法和完整文件里不一致，生成迁移脚本之后必须逐列核对类型、默认值与约束名，以完整文件为准。
- 图结构用 JSONB 整图存储，数据库层无法约束节点内部字段也建不了索引，合法性校验必须在上游模型层完成。
- `draft_graph` 与 `graph` 是两套状态，发布时忘记同步会让画布改动永远不生效，而且全程不报错。
- `published_at` 允许为空是草稿态的正常表现，不是数据缺失，不要在清洗或补值逻辑里把它填成占位时间。
- 调试结果的 `app_id` 为空是预期行为，调试发生在应用绑定之前，不要为了数据整齐强行填值。
- `server_onupdate` 不是数据库触发器，只在 SQLAlchemy 生成的更新语句里生效，外部直接执行 SQL 更新不会刷新 `updated_at`。
- `uuid_generate_v4()` 依赖数据库端的 uuid 扩展，扩展缺失时升级会在建表阶段直接失败。
- 迁移脚本执行前先核对列定义，脚本一旦执行就写进迁移历史，事后修正需要另写一份变更脚本。
- 结果表每次执行都复制一份完整图快照，存储随执行次数线性增长，图体积大且运行频繁时要留意。
- 本节只负责表的定义与同步，不涉及查询优化与索引设计，节点内部的合法性校验由上一讲的模型层承担。

## 代码

本讲共六块代码：工作流模型类、运行结果模型类、迁移脚本的建表函数、包含两个模型的完整文件、数据库扩展模块，以及把工程跑起来的两条命令。完整文件是本篇的主干，其余几块是它的两个模型视图、迁移产物与运行依赖。

下面目录树里与本讲相关的部分，都在后端项目根目录下。

```text
.
├── app/
│   └── http/app.py                       # 服务入口
├── config/                               # 配置目录
├── internal/
│   ├── model/
│   │   ├── workflow.py                   # 工作流与运行结果两个模型
│   │   └── __init__.py                   # 模型导出清单，注册后才能被迁移工具发现
│   └── extension/
│       └── database_extension.py         # 声明式基类 db 的出处
├── pkg/
│   └── sqlalchemy/                       # 数据库会话封装
├── test/
├── .gitattributes
├── .gitignore
├── pytest.ini
├── README.md
└── requirements.txt
```

六块代码与正文各节的对应关系如下，每一块都在它最相关的小节里逐项讲过，这里只给一张索引表方便回查。

| 账本 idx | 语言 | 内容 | 对应小节 |
|---|---|---|---|
| 1 | python | 工作流模型的字段定义 | 工作流表：草稿与发布两份图共存于一行 |
| 2 | python | 运行结果模型的字段定义 | 运行结果表：把一次执行固化成可回溯的快照 |
| 4 | python | 两个模型的完整文件与依赖导入 | 从模型定义到迁移脚本：元数据注册与版本化演进 |
| 5 | python | 数据库扩展模块，声明式基类的出处 | 从模型定义到迁移脚本：元数据注册与版本化演进 |
| 3 | python | 迁移脚本的建表函数 | 从模型定义到迁移脚本：元数据注册与版本化演进 |
| 7 | bash | 依赖安装与服务启动两条命令 | Demo 示例 |

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| sqlalchemy | `Column(type, nullable, server_default)` | 列声明三要素，类型与可空性必填 | 列对象 |
| sqlalchemy | `text(sql)` | 把一段字符串标记为原始 SQL 表达式 | 文本表达式对象 |
| sqlalchemy | `PrimaryKeyConstraint(name, ...)` | 表级主键约束，名字可显式指定 | 约束对象 |
| sqlalchemy | `UUID` 与 `sa.Uuid()` | 跨方言 UUID 类型，模型侧与脚本侧写法不同 | 类型对象 |
| sqlalchemy | `server_default` 与 `server_onupdate` | 前者是数据库默认值，后者由 SQLAlchemy 在更新语句里带上 | 列属性取值 |
| sqlalchemy.dialects.postgresql | `JSONB` | PostgreSQL 专有的二进制 JSON 类型 | 类型对象 |
| sqlalchemy | `SQLAlchemy()` | 项目包装层的入口，构造声明式基类与会话工厂 | 数据库扩展实例 |
| internal.extension.database_extension | `db.Model` | 声明式基类，所有模型的继承来源 | 基类 |
| alembic | `op.create_table(name, *columns)` | 在迁移脚本里建表，参数是列与约束 | 无返回值 |
| alembic | `alembic revision --autogenerate` | 扫描已注册元数据并生成迁移脚本 | 版本号文件路径 |

## Demo 示例

这一讲的验证重点是四件事：模型定义能不能被迁移工具发现，迁移脚本的内容与模型是否一致，两张表最终能不能建出来，以及接口写进去的数据与表里的字段是不是一一对应。验证必须按顺序做，中间任何一步失败都会让后面的步骤失去意义。

| 步骤 | 操作 | 期望 |
|---|---|---|
| 1 | 在工程根目录执行依赖安装与服务启动命令 | 服务正常起来，无导入缺失报错 |
| 2 | 在模型文件里写好两个类，并在包导出文件里导入并加入导出清单 | 无报错，导出清单里能看到两个模型 |
| 3 | 执行生成迁移脚本的命令 | migrations 目录下生成一个带版本号的脚本文件 |
| 4 | 打开迁移脚本逐列核对 | 两张表的列、类型、默认值与主键约束名与模型一致 |
| 5 | 执行升级命令 | 命令成功返回，没有函数不存在的报错 |
| 6 | 在数据库客户端里查看表结构 | 出现 workflow 与 workflow_result 两张表，字段与脚本一致 |
| 7 | 手工插入一条工作流记录 | 两份图字段是空字典，is_debug_passed 为 false，published_at 为空 |
| 8 | 通过接口保存草稿图并发布 | draft_graph 与 graph 内容一致，published_at 有值，status 变为已发布 |
| 9 | 发布之后再改一次画布并保存 | 只有 draft_graph 变化，graph 保持发布时那一版 |
| 10 | 触发一次工作流执行 | 结果表新增一行，图快照与当时生效的图一致，app_id 为空表示调试 |
| 11 | 在结果表里核对图快照 | 快照内容是执行当时的图，不是工作流表里当前那一版 |

启动命令放在下面。第一条命令用清单化安装保证不同机器的环境一致；第二条命令是服务入口，它按相对路径加载配置，所以执行目录必须是工程根目录。

```bash
pip install -r requirements.txt
python app/http/app.py
```

第 4 步与第 9 步最值得做。第 4 步验证的是生成产物与模型之间的一致性，列类型或默认值写错在脚本里往往不显眼，等到接口第一次写数据才暴露；第 9 步验证的是草稿与运行两态图的核心规则，如果发布时没有同步，第 9 步会看到 draft_graph 已经变了而 graph 还停在旧版本，此时正式调用跑出来的仍是老逻辑，而且不会有任何报错提示。第 7 步则用来确认默认值真的落到位，两份图字段是空字典而不是空值或缺失，is_debug_passed 为 false，published_at 为空，这三个默认值各自代表一件在后面会被用到的事实。

## 面试可能被问到的问题

**为什么把工作流的图配置整体存成 JSONB，而不是拆成节点表和边表？**

核心原因是表结构的稳定性。节点类型会随版本扩展，拆表方案里每加一种节点类型就要加表、加外键、加迁移；JSONB 方案里这只是一份文档内容的变化，表结构完全不动。附带的好处是读写形态与接口返回一致，少一层结构转换，也少一处两套结构不同步的可能。代价是数据库层无法对节点内部字段建索引和加约束，节点配置里的合法性只能由上游模型层把关。

**graph 与 draft_graph 这两个字段分别承担什么职责，发布动作具体做了哪几件事？**

graph 是当前生效的运行图配置，draft_graph 是画布正在编辑的草稿图配置。发布动作有三件事：把草稿图的内容同步到 graph，把 status 改成已发布，写入 published_at。同步必须做，否则画布改动永远不生效，而且这类失效全程不报错，只表现为正式调用跑出来的还是老版本。

**is_debug_passed、status、published_at 三个字段为什么分成三个，而不是合成一个枚举？**

三者处在不同维度。is_debug_passed 是质量门槛，回答草稿图跑通了没有；status 是对外可见性，回答现在能不能被正式调用；published_at 是审计信息，回答什么时候变的。合成一个枚举就意味着每次状态变化都要把三个维度的当前值重新计算后写回，多一个维度就多一处算错的机会。分成独立字段之后，每次操作只写自己该写的那一列。

**published_at 允许为空代表什么，为什么不应该在数据清洗时把它补成默认值？**

它代表这个工作流从未发布过，草稿态是它的正常状态，这个时刻客观上不存在，所以在数据库里就是空值而不是占位时间。如果清洗逻辑把它补成一个时间，数据上看起来整齐了，但语义被改坏了：查询发布过的工作流时会把从未发布过的工作流也算进去，按发布时间排序的结果也会失真。

**运行结果表的 app_id 为什么允许为空，怎么区分调试调用和正式应用调用？**

app_id 为空表示这次调用没有应用归属，也就是调试运行。调试发生在应用绑定之前，那一刻还没有应用可记录，强行填值只能填一个假标识，之后再靠约定去猜哪些记录是调试产生的。把这个区分放在可空列上，查询时一个条件就够了，不需要额外的标记字段。

**运行结果表里为什么要再存一份 graph 快照，直接引用工作流表当前的 graph 行不行？**

不行。工作流之后会被改、会被重新发布，如果结果表只存 workflow_id，回看历史结果时拿到的是工作流当前那一版图，已经不是当时跑的那一版了。存一份快照才是这次执行真正的现场。代价是结果表体积随执行次数增长，图大且运行频繁时要考虑改成图版本号加归档表的方案。

**state 字段为什么保留完整的最终状态，而不是拆成输入和输出两列？**

因为底层执行框架是按状态流转的，输入和输出都写在状态的演进里。保留最终状态这个结构，等于完整留下了那次执行的输入输出形态；拆成两列反而要额外定义两列之间的映射关系，写起来更多，还容易在状态里存在中间量时丢信息。

**新增一个 ORM 模型之后，生成的迁移脚本里没有建表语句，最可能的原因是什么？**

模型没有在包的导出文件里导入并加入导出清单。迁移工具靠扫描注册过的元数据来发现模型，模型文件写完但没注册，工具就看不见它，生成的脚本会是空的。修法是先补注册再重新生成脚本，已经执行过的空迁移要另写一份补建表的脚本。

**server_default 与 server_onupdate 有什么区别，server_onupdate 能保证外部直接执行 SQL 更新时 updated_at 也刷新吗？**

不能。server_default 是数据库层的默认值，体现在建表语句的 DEFAULT 子句里，任何写入方式都会拿到它。server_onupdate 不是数据库触发器，它由 SQLAlchemy 在生成更新语句时把这个表达式带上，因此只有走 ORM 或 Core 的更新才会刷新 updated_at。用客户端工具或别的服务直接执行 SQL 更新，updated_at 不会变。审计场景依赖 updated_at 时必须清楚这个边界。

**为什么主键约束要显式命名 pk_workflow_id，用默认名不行吗？**

显式命名有三个好处。一是迁移脚本里表级约束的名字与模型一致，核对脚本时能一眼对上是哪一个约束，生成的 downgrade 脚本里的约束名也是确定的。二是跨环境一致，PostgreSQL 自动生成的约束名会带表名和序号，环境之间可能不一致，显式命名后所有环境的约束名相同，排障时对得上。三是避免后续加约束时的命名冲突。可以补一句，默认行为下主键约束的名字是随机的、可读的，跨环境一致性的问题比命名冲突更常见。

**把表级约束的属性名 __table_args__ 误写成 _table_args__ 会发生什么？**

SQLAlchemy 识别的属性名是前后各两个下划线的 __table_args__。写成 _table_args__ 会被当成普通类属性，声明式基类不会读取它，于是表级主键约束不生效。结果是这一列既没有声明 primary_key 也不是任何约束的组成部分，插入数据时数据库会因为找不到主键而报错，而报错信息指向的是数据而不是配置，很难一眼看出是这里拼错了。

**uuid_generate_v4() 这个默认值依赖什么，换一种主键生成方式要注意什么？**

它依赖数据库端的 uuid 生成函数，在 PostgreSQL 上由 uuid-ossp 扩展提供，扩展没有装过的话执行升级会在建表阶段直接报函数不存在。换成应用侧生成 UUID 也是一个可行选择，好处是不依赖扩展、跨数据库更通用，代价是默认值语义从数据库端移到应用端，绕过应用层直接插入数据的场景拿不到默认值，需要改成允许为空并在应用层补齐。

**JSONB 方案牺牲了哪些能力，哪些校验因此必须上移到应用层？**

牺牲的是索引与约束能力。节点内部字段没法建索引，没法加唯一约束或非空约束，也没法在数据库层统计某种节点的个数。相应地，节点配置里的必填项、取值范围、类型合法性这些校验必须上移到应用层，在数据进入库之前由模型层的构造期校验拦下。本模块之所以能接受这个代价，是因为上一讲已经把节点与边从字典升级成了 Pydantic 模型，构造期就会拒绝非法配置。

**PostgreSQL 里的 JSON 和 JSONB 有什么区别，为什么这里选 JSONB？**

JSON 类型存的是原始文本，保留输入时的键顺序与空白，解析时每次都要重新解析；JSONB 类型存的是解析后的二进制形式，键会被排序去重，重复的键只保留最后一个，解析开销固定，并且支持通过表达式索引与包含查询。两者的功能集合基本一致，差别主要在存储形式与索引能力。工作流图会被频繁读取、解析和整体替换，选 JSONB 更合适。需要注意 JSONB 不保留键顺序，前端如果依赖节点在文档里的出现顺序来渲染画布，就要把顺序信息显式存成字段。

**CURRENT_TIMESTAMP(0) 里的 0 是什么，和 CURRENT_TIMESTAMP 有什么区别，跟 DateTime 字段配合要注意什么？**

0 是小数秒精度参数，表示时间保留到秒、不保留毫秒，不写参数则保留到微秒。它与字段类型 DateTime 配合时要留意时区：PostgreSQL 的 CURRENT_TIMESTAMP 返回带时区的值，写进不带时区的列会做一次隐式转换，把时间点固化到某个时区上，多地部署时读出来的时间和写入时可能对不上。需要跨时区准确的场景，字段类型要显式改成带时区，接口层返回时再统一转换。

**迁移脚本生成之后为什么要先核对再执行，执行之后发现列定义不对怎么办？**

因为脚本一旦执行就写进迁移历史，数据库结构随之固化，事后想改只能另写一份变更脚本做迁移，成本和风险都高于执行前核对。核对要看三样东西：列类型是否与模型一致，默认值字面量本身是否合法，主键约束名是否与模型里显式取的名字一致。这三处正是最容易出现偏差的地方。

## 参考文档

- [SQLAlchemy ORM 快速上手](https://docs.sqlalchemy.org/en/20/orm/quickstart.html)：对应「工作流表」与「运行结果表」两节，讲清声明式模型定义、列声明与主键约束的写法。
- [Alembic 教程](https://alembic.sqlalchemy.org/en/latest/tutorial.html)：对应「从模型定义到迁移脚本」一节，讲清自动生成迁移脚本、执行升级与迁移历史的关系。
- [PostgreSQL 的 JSON 类型文档](https://www.postgresql.org/docs/current/datatype-json.html)：对应「整图入库」一节，讲清 JSON 与 JSONB 在存储形式、键顺序与索引能力上的差别。

## 总结

本讲把工作流模块的持久层补齐，要点如下。

- **两张表分工明确**：workflow 表管编排，存基础信息与草稿、发布两份图配置；workflow_result 表管执行，存图快照、最终状态、耗时与运行终态。
- **两份图配置是设计的核心**：graph 是运行图，draft_graph 是草稿图，发布动作把两者合流，之后画布改动只进草稿，实现层漏同步就会静默失效。
- **状态拆成三个字段**：is_debug_passed 是质量门槛，status 是对外可见性，published_at 是审计事实，各自独立更新，互不牵连。
- **整图存 JSONB 换来结构稳定**：新增节点类型不动表结构，读写形态与接口一致；代价是数据库层不约束也不索引节点内部字段，校验上移到模型层。
- **结果表保留图快照**：工作流后续被改被发布之后，历史结果仍然能还原当时那一版执行现场；代价是体积随执行次数增长。
- **迁移五步不能颠倒**：定义模型、注册导出、生成脚本、核对脚本、执行升级，注册决定能否发现模型，核对决定结构是否忠实，两者都做对，表才会真的建出来。
- **边界留在后续**：本讲只负责表的定义与同步，不涉及索引设计与查询优化，发布与取消发布的字段回写安排在后续接口讲次，节点与边的交互逻辑则由下一讲接手。

相关度：100%。是否需要继续：否。代码是否可运行：否。
