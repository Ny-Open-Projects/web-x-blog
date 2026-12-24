---
title: "AI Agent全面进阶: LangGraph工作流基础框架搭建"
date: 2026-11-16 19:42:00
categories: [AI Agent全栈开发, LLMOps工作流模块拆解及API接口开发]
tags: [LangGraph, BaseTool, StateGraph, 合并函数, PrivateAttr, 工具参数结构, 工作流编排, 节点结果]
---

# AI Agent全面进阶: LangGraph工作流基础框架搭建

上一讲把画布动作与执行逻辑做了切分，说明了后端只按描述装配、不为业务写死流程。本讲把那份描述落成代码：先把工作流做成一个合法的 LangChain 工具，再把配置、状态、节点结果三套实体补齐，最后装配出一张空图并空跑一次。

本讲只做外壳，不做流程。壳的职责是让工作流在大语言模型面前有名字、有描述、有入参、有同步与流式两个入口；里面装什么节点，是后面几篇逐个实现的事。

一句话结论：工具协议的几样东西一旦定死，后面往里塞多少节点都不改变对外的调用方式，所以外壳必须先立住；而外壳里唯一不能省的是状态字段的合并函数，并行分支能不能汇合全看它。

## 纲要

- 本篇的位置：外壳先行，节点后填
- 工具协议的几样东西，以及同步与流式两个入口的差别
- 参数结构从哪里来：变量实体、类型映射与命名校验
- 配置实体：用四个字段描述一张图
- 状态实体：三个字段与三套合并规则
- 节点结果实体：把一次执行沉淀成记录
- 装配骨架：五步走通，节点先留空
- 空跑验证：把「能跑」与「有业务」分开验
- 易错与要点

## 外壳先行：这一篇交付的是骨架

本讲在整条链路里处于实现起点。前面几讲把设计与界面讲完了，从这里开始逐个把节点组件写出来。

```mermaid
flowchart TD
    L0["概述"]
    L1["LLMOps工作流模块运行流程及拆解最近学习"]
    L2["LangGraph设计可编排的工作流思路"]
    L3["LangGraph工作流基础框架搭建"]:::cur
    L4["工作流基础节点及开始结束节点的设计"]
    L5["工作流大语言模型节点的设计与实现"]
    L6["模板转换节点的设计与实现"]
    L7["知识库检索节点的设计与实现"]
    L8["Python代码节点的设计与实现"]
    L9["扩展插件节点的设计与实现"]
    L10["HTTP请求节点的设计与实现"]
    L11["LangGraph工作流并行节点的设计优化"]
    L12["工作流节点输入数据服务分离优化"]
    L0 --> L1
    L1 --> L2
    L2 --> L3
    L3 --> L4
    L4 --> L5
    L5 --> L6
    L6 --> L7
    L7 --> L8
    L8 --> L9
    L9 --> L10
    L10 --> L11
    L11 --> L12
    classDef cur fill:#ffe6cc,stroke:#d79b00,stroke-width:2px;
```

顺序不能反过来。工作流在代码里得先成为一个合法的工具，才有资格被大语言模型看见；如果先写节点再包工具，节点的方法签名往往要跟着改一遍。

反过来，参数结构尤其麻烦，它是从开始节点的输入变量反推出来的，这条链路要等节点数据定型才成立，所以本讲先把它留空。

骨架由四块组成，职责互不重叠。

| 骨架组成 | 承载的职责 | 缺了会怎样 |
|---|---|---|
| 配置实体 | 描述一张图长什么样 | 装配时没有数据来源 |
| 状态实体 | 描述执行过程中数据存在哪里 | 节点之间没有共同的通道 |
| 节点结果实体 | 描述每个节点跑完之后留下什么痕迹 | 执行过程无法回看 |
| 工具类 | 把三者串起来，负责编译与执行 | 工作流进不了模型的工具列表 |

还有一处容易被忽略的准备工作：本讲要把八个节点目录先建出来。

| 类型值 | 节点类 | 作用 |
|---|---|---|
| `start` | StartNode | 入口节点，承载工作流的输入变量 |
| `end` | EndNode | 出口节点，产出工作流的最终结论 |
| `llm` | LLMNode | 大语言模型节点，调用模型生成内容 |
| `tool` | ToolNode | 扩展插件节点，调用外部工具 |
| `code` | CodeNode | 代码节点，执行自定义逻辑 |
| `dataset_retrieval` | DatasetRetrievalNode | 知识库检索节点，读取向量库数据 |
| `http_request` | HttpRequestNode | HTTP 请求节点，调用外部接口 |
| `template_transform` | TemplateTransformNode | 模板转换节点，套模板做字符串转换 |

先建目录不是形式主义，它逼着先回答节点怎么分类。分类定错了，后面每加一个节点都要重新想它该挂在哪。八个文件此时都是空壳。

## 工具类：继承基类并补齐两个入口

工作流类的第一步是继承 LangChain 的工具基类，然后把协议里缺的两样补上。

| 协议要素 | 来源 | 作用 | 本讲状态 |
|---|---|---|---|
| 名称 | 配置实体的名称字段 | 模型在候选工具列表里看到的标识 | 已就绪 |
| 描述 | 配置实体的描述字段 | 模型据此判断什么时候该调用它 | 已就绪 |
| 参数结构 | 开始节点的输入变量 | 决定模型怎么填参 | 留空 |
| 调用入口 | 同步执行方法 | 等全部节点跑完一次性返回 | 已就绪 |
| 流式入口 | 流式执行方法 | 逐节点吐出中间结果 | 已就绪 |

名称与描述在工具基类里没有默认值，构造时不传会卡在父类初始化那一步。

### 两个入口的差别

同步入口只做三件事：把调用方传来的关键字参数包成状态里的输入字段，把这份状态交给编译后的图执行，返回执行结果。这里有一层映射要留意：工具的入参是扁平的键值对，图的入参是状态里的一个字典字段，两者之间要做一次装箱，否则图拿不到任何输入。装箱做在同步入口里，一行代码的位置，但语义上是整条链路的接缝。

流式入口做同样的事，但返回的是迭代器，逐个节点吐出中间结果。这个方法必须重写，不能靠继承。基类默认的行为是把内部执行完的结果一次性返回，前端拿到的只有最终输出，画布上没法画出执行到了第几个节点。工作流场景里过程本身就是产品的一部分，少了逐节点输出，调试界面就只剩一个转圈。

```mermaid
flowchart TD
    CFG["工作流配置<br/>名称、描述、节点清单、边清单"] --> ST["工作流状态<br/>inputs、outputs、node_results"]
    ST --> GRAPH["StateGraph 图对象"]
    CFG --> GRAPH
    GRAPH --> ASM["遍历节点造组件<br/>遍历边连节点"]
    ASM --> CP["compile 编译校验"]
    CP --> TOOL["Workflow 工具实例<br/>name、description、args_schema"]
    TOOL --> SYNC["同步入口<br/>入参装箱进 inputs"]
    TOOL --> FLOW["流式入口<br/>逐节点产出"]
    SYNC --> RES["状态字典<br/>inputs 有值<br/>outputs 与 node_results 为空"]
    FLOW --> RES
```

### 私有属性：为什么不能直接赋值

两个入口都通过私有属性访问编译后的图：一份保存工作流配置，一份保存编译后的图对象。这两个属性要用框架提供的方式声明，因为工具基类本身是 Pydantic 模型，直接给实例赋一个普通属性会被当成未知字段处理，而不会真的存下来。等到运行期再去读，读到的是空值，报错还是那种看不出所以然的类型错误。

### 参数结构从变量实体来

工具的入参结构由开始节点的输入变量生成：字段名直接用变量名，类型查一张变量类型映射表，必填为假时包成可选类型，描述作为字段说明，最后动态创建一个模型类。变量集合每张图都不一样，所以参数结构必须运行期拼出来，不能写死。

这张类型映射表、以及变量名与描述的校验规则，都定义在变量实体里。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
import re
from enum import Enum
from typing import Union, Any
from uuid import UUID

from langchain_core.pydantic_v1 import BaseModel, Field, validator

from internal.exception import ValidateErrorException


class VariableType(str, Enum):
    """变量的类型枚举"""
    STRING = "string"
    INT = "int"
    FLOAT = "float"
    BOOLEAN = "boolean"


# 变量类型与声明的映射
VARIABLE_TYPE_MAP = {
    VariableType.STRING: str,
    VariableType.INT: int,
    VariableType.FLOAT: float,
    VariableType.BOOLEAN: bool,
}

# 变量类型默认值映射
VARIABLE_TYPE_DEFAULT_VALUE_MAP = {
    VariableType.STRING: "",
    VariableType.INT: 0,
    VariableType.FLOAT: 0,
    VariableType.BOOLEAN: False,
}

# 变量名字正则匹配规则
VARIABLE_NAME_PATTERN = r'^[A-Za-z_][A-Za-z0-9_]*$'

# 描述最大长度
VARIABLE_DESCRIPTION_MAX_LENGTH = 1024


class VariableValueType(str, Enum):
    """变量内置值类型枚举"""
    REF = "ref"  # 引用类型
    LITERAL = "literal"  # 字面数据/直接输入
    GENERATED = "generated"  # 生成的值，一般用在开始节点或者output中


class VariableEntity(BaseModel):
    """变量实体信息"""

    class Value(BaseModel):
        """变量的实体值信息"""

        class Content(BaseModel):
            """变量内容实体信息，如果类型为引用，则使用content记录引用节点id+引用节点的变量名"""
            ref_node_id: UUID
            ref_var_name: str

        type: VariableValueType = VariableValueType.LITERAL
        content: Union[Content, str, int, float, bool] = ""

    name: str = ""  # 变量的名字
    description: str = ""  # 变量的描述信息
    required: bool = True  # 变量是否必填
    type: VariableType = VariableType.STRING  # 变量的类型
    value: Value = Field(default_factory=lambda: {"type": VariableValueType.LITERAL, "content": ""})  # 变量对应的值
    meta: dict[str, Any] = Field(default_factory=dict)  # 变量元数据，存储一些额外的信息

    @validator("name")
    def validate_name(cls, value: str) -> str:
        """自定义校验函数，用于校验变量名字"""
        if not re.match(VARIABLE_NAME_PATTERN, value):
            raise ValidateErrorException("变量名字仅支持字母、数字和下划线，且以字母/下划线为开头")
        return value

    @validator("description")
    def validate_description(cls, value: str) -> str:
        """自定义校验函数，用于校验描述信息，截取前1024个字符"""
        return value[:VARIABLE_DESCRIPTION_MAX_LENGTH]
```

**解决什么问题**：把变量从「配置里的一堆随意的字段」约束成可校验的结构。变量名有命名规则，描述有长度上限，类型有枚举和默认值，这些规则是参数结构能稳定生成的前提。

**关键实现细节**：类型枚举继承自字符串枚举，成员值就是界面上的小写类型名，序列化出去直接得到字符串。类型枚举配两张映射表，一张把枚举映射到 Python 类型，供参数结构生成时查表；一张把枚举映射到默认值，供变量未赋值时兜底。取值是一个带类型的容器，类型分引用、字面数据、生成值三种；引用类型的内容由来源节点标识与来源变量名两项组成，正好对应上一讲讲的引用字段。描述有一个上限常量，超出部分被静默截断。

**易错点**：变量名不允许中文、不允许连字符、不能以数字开头，这是硬校验，不通过会直接抛项目自定义的异常；描述超长会被截断，模型看到的是截断之后的说明，所以要紧的信息要写在前面；取值容器的内容是联合类型，读取时要先判断类型再取值，不能直接当成字符串用。

**符号基础**：变量名的校验规则是一条正则，形如 `^[A-Za-z_][A-Za-z0-9_]*$`，逐段拆开看。`^` 是行首锚点，含义是匹配必须从字符串开头开始；`$` 是行尾锚点，含义是匹配必须一直吃到字符串末尾，中间不能夹带多余字符；`[A-Za-z_]` 是字符类，方括号里列出允许的字符集合，这一段约束首位只能是字母或下划线；`[A-Za-z0-9_]*` 是第二段字符类加量词，`*` 表示前面的元素可以重复零次到任意多次。合起来的直觉是：先用一个字母或下划线占住首位，再允许后面跟任意多个字母、数字或下划线，直到字符串结束。

这里的 `$` 是正则的行尾锚点，不是数学符号，它出现在代码围栏内的变量名规则里，正是本篇要补一段符号基础的原因。两个锚点缺一不可，去掉 `^` 会让 `1abc` 通过校验，去掉 `$` 会让 `abc-` 通过校验。变量名最终会成为工具参数的字段名，放任非法字符进去，模型传参时就会撞上填不进去的字段。

## 配置实体：用四个字段描述一张图

配置类只放四样东西。

```python
from langchain_core.pydantic_v1 import BaseModel, Field

class WorkflowConfig(BaseModel):
    name: str = "工作流名称"
    description: str = "工作流描述"
    nodes: List[dict[str, Any]] = Field(default_factory=list)
    edges: List[dict[str, Any]] = Field(default_factory=list)
```

| 字段 | 类型 | 用途 |
|---|---|---|
| `name` | 字符串 | 工具名，模型在候选列表里看到的就是它 |
| `description` | 字符串 | 工具说明，模型据此判断何时调用 |
| `nodes` | 字典列表 | 节点清单，装配时逐个实例化 |
| `edges` | 字典列表 | 边清单，装配时用来连线 |

**解决什么问题**：给整张图一个搬运用的容器。图长什么样、怎么连，全部以清单的形式放在这里，装配阶段照单执行，不需要为每种业务写死流程。

**关键实现细节**：两个列表字段都用工厂函数给出空列表作为默认值，而不是直接写一个空列表字面量。默认值在类定义时求值一次，直接写字面量会让所有实例共享同一个列表对象。

**易错点**：名称与描述的默认值都是空字符串，但空字符串不代表可以留空。名称是给模型读的，必须是英文，且在同一账号内唯一，否则模型面对两个同名工具无法选择。描述同理，写一句「工作流组件」等于没写，模型没有任何依据判断何时调用它。节点和边在这里刻意保持成字典列表而不是强类型模型，理由是这一层只负责搬运，某个节点具体有哪些字段由各节点自己的数据类去校验；代价是这一层查不出节点数据里的错误，校验被推迟到实例化那一刻。

## 状态实体：三个字段与三套合并规则

图状态有三个字段，每个字段都配了自己的合并函数。

```python
from typing import Any, TypedDict

class WorkflowState(TypedDict):
    inputs: Annotated[dict[str, Any], ...]
```

这一行里的第二个参数位就是合并函数的位置，账本片段以省略号占位，本讲按三种语义分别给出对应实现。

| 字段 | 类型 | 合并语义 | 用途 |
|---|---|---|---|
| `inputs` | 字典 | 按键覆盖，两侧空值按空字典参与 | 工具调用方传进来的参数，整张图的入口数据 |
| `outputs` | 字典 | 按键覆盖，两侧空值按空字典参与 | 最终要返回给调用方的结果 |
| `node_results` | 列表 | 两侧空值按空列表参与，然后直接相加 | 按执行顺序累积每个节点的运行结果 |

**解决什么问题**：给图一个统一的共享数据区。每个节点被调度时从这份状态里读出自己需要的部分，算完再写回同一份状态；并行分支的产出也有一个共同的落脚点可以汇合。

**关键实现细节**：三者都要配合并函数，原因只有一个：并行。只要图里存在并行分支，就会有两个节点同时返回状态片段，框架拿到的不是完整状态而是若干碎片，必须知道怎么合。字典的合并函数要处理空值：任意一侧为 None 时按空字典参与，再展开两个字典覆盖出结果。列表的合并函数更简单，两侧为 None 时按空列表处理，然后直接相加；列表相加在 Python 里就是拼接，刚好符合「追加节点结果」的语义。

状态里放整份节点结果是有意的取舍：一次执行的每一步都可回放，代价是状态体积随节点数线性增长，长链路会把所有中间产物留在内存里。

```mermaid
flowchart LR
    IN["开始节点"] --> A["分支 A"]
    IN --> B["分支 B"]
    A --> SA["状态片段 A<br/>字典"]
    B --> SB["状态片段 B<br/>字典"]
    SA --> M["合并函数<br/>字典按键覆盖"]
    SB --> M
    M --> OUT["合并后的完整状态<br/>下游节点才能读到两路结果"]
```

## 节点结果实体：把一次执行沉淀成记录

`node_results` 里的每一项是一个节点结果对象，记录节点自身的数据、运行状态、输入、输出、耗时与错误信息。

运行状态是一个枚举，三种取值。

```python
from enum import Enum

class NodeStatus(str, Enum):
    RUNNING = "running"
    SUCCEEDED = "succeeded"
    FAILED = "failed"
```

节点结果对象本身则是一个数据模型。

```python
class NodeResult(BaseModel):
    node_data: BaseNodeData
    status: NodeStatus
    inputs: dict[str, Any]
    outputs: dict[str, Any]
```

上面两段是最小形态，账本里的完整实体文件把它们和节点数据基类放在一起。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from enum import Enum
from typing import Any
from uuid import UUID

from langchain_core.pydantic_v1 import BaseModel, Field


class NodeType(str, Enum):
    """节点类型枚举"""
    START = "start"
    LLM = "llm"
    TOOL = "tool"
    CODE = "code"
    DATASET_RETRIEVAL = "dataset_retrieval"
    HTTP_REQUEST = "http_request"
    TEMPLATE_TRANSFORM = "template_transform"
    END = "end"


class BaseNodeData(BaseModel):
    """基础节点数据"""

    class Position(BaseModel):
        """节点坐标基础模型"""
        x: float = 0
        y: float = 0

    class Config:
        allow_population_by_field_name = True  # 允许通过字段名进行赋值

    id: UUID  # 节点id，数值必须唯一
    node_type: NodeType  # 节点类型
    title: str = ""  # 节点标题，数据也必须唯一
    description: str = ""  # 节点描述信息
    position: Position = Field(default_factory=lambda: {"x": 0, "y": 0})  # 节点对应的坐标信息


class NodeStatus(str, Enum):
    """节点状态"""
    RUNNING = "running"
    SUCCEEDED = "succeeded"
    FAILED = "failed"


class NodeResult(BaseModel):
    """节点运行结果"""
    node_data: BaseNodeData  # 节点基础数据
    status: NodeStatus = NodeStatus.RUNNING  # 节点运行状态
    inputs: dict[str, Any] = Field(default_factory=dict)  # 节点的输入数据
    outputs: dict[str, Any] = Field(default_factory=dict)  # 节点的输出数据
    latency: float = 0  # 节点响应耗时
    error: str = ""  # 节点运行错误信息
```

| 字段 | 类型 | 含义 |
|---|---|---|
| `node_data` | 节点基础数据 | 这个节点是谁、是什么类型、在画布哪里 |
| `status` | 状态枚举 | 运行中、成功、失败，默认运行中 |
| `inputs` | 字典 | 节点本次执行的输入数据 |
| `outputs` | 字典 | 节点本次执行的输出数据 |
| `latency` | 浮点 | 节点响应耗时 |
| `error` | 字符串 | 节点运行错误信息 |

**解决什么问题**：把一次执行留成可回看的记录。没有它，编排界面只能显示一个转圈和一句执行失败，出错时连坏在哪个节点都定位不了。

**关键实现细节**：运行状态枚举继承自字符串枚举，成员值分别是运行中、成功、失败，默认值是运行中。这个默认值不是随手定的，它让「卡住的节点」和「还没跑到的节点」在数据上可区分：如果一条记录长时间停在运行中，那就是真的卡住了，而不是排队等待。节点基础数据把坐标做成嵌套模型并各自带默认值，配置项里打开了按字段名赋值，允许用别名写入。

**易错点**：耗时和错误信息此时还用不上，但先留着，后面做调试接口时前者定位慢在哪一步，后者把异常透出到前端。节点数据基类只放四样：标识、类型、标题、描述，再加一个画布坐标。坐标不参与执行，但必须持久化，否则下次打开画布时节点会挤在原点。标识和标题都要求唯一，标识用于边引用，标题用于人识别。

## 装配骨架：节点先留空，链路要通

构建方法一开始只做五件事：建状态容器、取节点和边、遍历节点建组件、遍历边连线、编译。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from typing import Any, Optional, Iterator

from flask import current_app
from langchain_core.pydantic_v1 import PrivateAttr, BaseModel, Field, create_model
from langchain_core.runnables import RunnableConfig
from langchain_core.runnables.utils import Input, Output
from langchain_core.tools import BaseTool
from langgraph.graph import StateGraph
from langgraph.graph.state import CompiledStateGraph

from internal.exception import ValidateErrorException
from .entities.node_entity import NodeType
from .entities.variable_entity import VARIABLE_TYPE_MAP
from .entities.workflow_entity import WorkflowConfig, WorkflowState
from .nodes import (
    StartNode,
    LLMNode,
    TemplateTransformNode,
    DatasetRetrievalNode,
    CodeNode,
    ToolNode,
    HttpRequestNode,
    EndNode,
)

# 节点类映射
NodeClasses = {
    NodeType.START: StartNode,
    NodeType.END: EndNode,
    NodeType.LLM: LLMNode,
    NodeType.TEMPLATE_TRANSFORM: TemplateTransformNode,
    NodeType.DATASET_RETRIEVAL: DatasetRetrievalNode,
    NodeType.CODE: CodeNode,
    NodeType.TOOL: ToolNode,
    NodeType.HTTP_REQUEST: HttpRequestNode,
}


class Workflow(BaseTool):
    """工作流LangChain工具类"""
    _workflow_config: WorkflowConfig = PrivateAttr(None)
    _workflow: CompiledStateGraph = PrivateAttr(None)

    def __init__(self, workflow_config: WorkflowConfig, **kwargs: Any):
        """构造函数，完成工作流函数的初始化"""
        # 1.调用父类构造函数完成基础数据初始化
        super().__init__(
            name=workflow_config.name,
            description=workflow_config.description,
            args_schema=self._build_args_schema(workflow_config),
            **kwargs
        )

        # 2.完善工作流配置与工作流图结构程序的初始化
        self._workflow_config = workflow_config
        self._workflow = self._build_workflow()

    @classmethod
    def _build_args_schema(cls, workflow_config: WorkflowConfig) -> type[BaseModel]:
        """构建输入参数结构体"""
        # 1.提取开始节点的输入参数信息
        fields = {}
        inputs = next(
            (node.inputs for node in workflow_config.nodes if node.node_type == NodeType.START),
            []
        )

        # 2.循环遍历所有输入信息并创建字段映射
        for input in inputs:
            field_name = input.name
            field_type = VARIABLE_TYPE_MAP.get(input.type, str)
            field_required = input.required
            field_description = input.description

            fields[field_name] = (
                field_type if field_required else Optional[field_type],
                Field(description=field_description),
            )

        # 3.调用create_model创建一个BaseModel类，并使用上述分析好的字段
        return create_model("DynamicModel", **fields)

    def _build_workflow(self) -> CompiledStateGraph:
        """构建编译后的工作流图程序"""
        # 1.创建graph图程序结构
        graph = StateGraph(WorkflowState)

        # 2.提取nodes和edges信息
        nodes = self._workflow_config.nodes
        edges = self._workflow_config.edges

        # 3.循环遍历nodes节点信息添加节点
        for node in nodes:
            node_flag = f"{node.node_type.value}_{node.id}"
            if node.node_type == NodeType.START:
                graph.add_node(
                    node_flag,
                    NodeClasses[NodeType.START](node_data=node),
                )
            elif node.node_type == NodeType.LLM:
                graph.add_node(
                    node_flag,
                    NodeClasses[NodeType.LLM](node_data=node),
                )
            elif node.node_type == NodeType.TEMPLATE_TRANSFORM:
                graph.add_node(
                    node_flag,
                    NodeClasses[NodeType.TEMPLATE_TRANSFORM](node_data=node),
                )
            elif node.node_type == NodeType.DATASET_RETRIEVAL:
                graph.add_node(
                    node_flag,
                    NodeClasses[NodeType.DATASET_RETRIEVAL](
                        flask_app=current_app._get_current_object(),
                        account_id=self._workflow_config.account_id,
                        node_data=node,
                    ),
                )
            elif node.node_type == NodeType.CODE:
                graph.add_node(
                    node_flag,
                    NodeClasses[NodeType.CODE](node_data=node),
                )
            elif node.node_type == NodeType.TOOL:
                graph.add_node(
                    node_flag,
                    NodeClasses[NodeType.TOOL](node_data=node),
                )
            elif node.node_type == NodeType.HTTP_REQUEST:
                graph.add_node(
                    node_flag,
                    NodeClasses[NodeType.HTTP_REQUEST](node_data=node),
                )
            elif node.node_type == NodeType.END:
                graph.add_node(
                    node_flag,
                    NodeClasses[NodeType.END](node_data=node),
                )
            else:
                raise ValidateErrorException("工作流节点类型错误，请核实后重试")

        # 4.循环遍历edges信息添加边
        parallel_edges = {}  # key:终点，value:起点列表
        start_node = ""
        end_node = ""
        for edge in edges:
            # 5.计算并获取并行边
            source_node = f"{edge.source_type.value}_{edge.source}"
            target_node = f"{edge.target_type.value}_{edge.target}"
            if target_node not in parallel_edges:
                parallel_edges[target_node] = [source_node]
            else:
                parallel_edges[target_node].append(source_node)

            # 6.检测特殊节点（开始节点、结束节点），需要写成两个if的格式，避免只有一条边的情况识别失败
            if edge.source_type == NodeType.START:
                start_node = f"{edge.source_type.value}_{edge.source}"
            if edge.target_type == NodeType.END:
                end_node = f"{edge.target_type.value}_{edge.target}"

        # 7.设置开始和终点
        graph.set_entry_point(start_node)
        graph.set_finish_point(end_node)

        # 8.循环遍历合并边
        for target_node, source_nodes in parallel_edges.items():
            graph.add_edge(source_nodes, target_node)

        # 7.构建图程序并编译
        return graph.compile()

    def _run(self, *args: Any, **kwargs: Any) -> Any:
        """工作流组件基础run方法"""
        return self._workflow.invoke({"inputs": kwargs})

    def stream(
            self,
            input: Input,
            config: Optional[RunnableConfig] = None,
            **kwargs: Optional[Any],
    ) -> Iterator[Output]:
        """工作流流式输出每个节点对应的结果"""
        return self._workflow.stream({"inputs": input})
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

**解决什么问题**：把一份描述变成一张能编译、能执行的图，并且把图包成一个模型能调的工具。这一步不含任何业务判断，看到什么类型造什么组件，看到什么边连什么节点。

**关键实现细节**：构造函数分两步，先把名称、描述、参数结构交给父类完成初始化，再保存配置并构建图。私有属性用框架提供的私有属性声明方式定义，默认值都是空。节点名在装配时不是随便起的，用「类型值加节点 ID」而不是纯标识，是为了让报错和追踪可读：纯标识在一屏日志里几乎无法辨认，带上类型前缀至少能看出这是哪一类节点出了问题。遍历边的时候不一条一条连，而是先按终点把边分组，同一个终点的所有起点收集成一个列表，再一次性把这个列表连到该终点，这个列表形式的连边就是并行的实现。识别开始节点与结束节点的两个判断写成了两个独立的条件，而不是互斥分支。

**易错点**：识别入口与结束的两个判断必须各自独立，写成互斥分支会在「开始节点直连结束节点」这种图上漏掉其中一个，图跑不起来。遇到未知节点类型要直接抛项目自定义的异常，不能静默跳过，新增异常类还要在异常包的导出清单里补上名字，否则别的模块从包这一层导入时直接报错。知识库检索节点那一支还要额外传入当前应用对象和账号标识，检索要落到当前账号的数据上；最小化的配置实体只留四个字段，实际配置还得带上账号维度，否则这一支装配不上。

编译这一步不能省。图对象编译之后才具备执行入口，编译期还会做一轮结构校验：入口点没设、有节点连不上，都会在这一步暴露，而不是等到运行时才报一个看不懂的错。

| 装配步骤 | 输入 | 动作 | 产出 |
|---|---|---|---|
| 建状态容器 | 状态定义 | 确定图级别共享状态的结构 | 节点之间共同的读写区 |
| 取节点与边 | 工作流配置 | 取出两份清单 | 装配的输入 |
| 遍历节点 | 节点清单、类型映射表 | 按类型查表造组件并挂上图 | 图上的一批节点 |
| 遍历边 | 边清单 | 按终点分组后一次性连边，含并行边 | 图上的一批连线与入口出口 |
| 编译 | 图对象 | 校验结构并产出可执行对象 | 带执行入口的编译图 |

## 空跑验证：确认外壳链路本身可用

骨架搭完之后要做一次最小验证：构造一个只有名称和描述、没有节点也没有边的配置，实例化工作流，调用同步入口并把结果返回出去。

| 步骤 | 操作 | 期望 |
|---|---|---|
| 1 | 装依赖并拉起服务 | 导入链不报错，服务正常起来 |
| 2 | 构造只有名称与描述的配置，不传节点与边 | 配置对象创建成功 |
| 3 | 用这份配置实例化工作流 | 图编译成功，配置与编译图两个私有属性都挂上了 |
| 4 | 调用同步入口，传入几个键值参数 | 返回状态里 `inputs` 装进了这几个参数 |
| 5 | 检查返回状态里的 `outputs` 与 `node_results` | 两者都是空 |
| 6 | 改用流式入口跑一遍 | 产出的是空迭代器，不抛异常 |
| 7 | 把某个节点的类型改成一个不存在的值 | 装配阶段抛异常，提示工作流节点类型错误 |
| 8 | 把识别开始节点与结束节点的两个条件改成互斥分支 | 开始节点直连结束节点时入口或结束识别失败 |
| 9 | 把节点名改成纯标识 | 日志里只剩一串标识符，定位不到是哪一类节点出的问题 |

启动服务的命令是固定的：

```bash
pip install -r requirements.txt
python app/http/app.py
```

返回结果里能看到输入字段被正确装进了状态，输出和节点结果都是空的。这个结果恰好说明两件事：工具外壳、参数装箱、状态初始化、编译执行这条链路是通的；业务为空是因为图里确实没有节点，不是链路断了。

把「能跑」和「有业务」分开验证，是个值得保留的习惯。后面填节点时，如果结果不对，可以直接判断问题出在节点逻辑，而不是先怀疑框架。这一步还剩一个缺口：参数结构此时还没有生成，工具给模型的入参说明是空的，要等开始节点定型、能反推字段之后再补。

## 易错与要点

- 流式入口不重写就退化成一次性返回，因为基类默认只回最终结果，逐节点的中间输出拿不到。
- 状态字段不配合并函数，并行分支同时写同一个键时先写的那份会静默丢失，只在并行场景下暴露。
- 工具基类的名称和描述没有默认值，构造时不传会卡在父类初始化上，报错位置和「配置没填」这件事隔着一层。
- 实例属性不用框架方式声明成私有属性，直接赋值会被当成未知字段处理，编译后的图存不下来。
- 空图也能编译通过，调用返回的输出是空的。把编译成功当成链路验证通过，后面填节点时会误以为问题出在节点上。
- 节点名用纯标识，报错和追踪里全是标识串，定位不到是哪一类节点出的问题。
- 列表字段的默认值要用工厂函数给出，直接写字面量会让所有实例共享同一个列表对象。

## 代码

本讲取九块代码：工作流主文件、配置实体、状态定义、节点实体、变量实体、异常包出口与启动命令，顺序与前面的叙述一致。

下面是工程目录树，工作流相关的代码全部在 `internal/core/workflow` 包内。

```text
app/
├── http/
│   └── app.py                              # 启动入口
├── internal/
│   ├── exception/
│   │   ├── __init__.py                     # 异常出口，统一导出六类自定义异常
│   │   └── exception.py                    # 异常类定义
│   └── core/
│       └── workflow/
│           ├── workflow.py                 # 工作流工具类，装配、编译与执行的主文件
│           ├── entities/
│           │   ├── node_entity.py          # 节点类型枚举、节点基础数据与运行结果
│           │   ├── variable_entity.py      # 变量类型、取值来源与命名校验
│           │   └── workflow_entity.py      # 工作流配置与工作流状态定义
│           └── nodes/                      # 八类节点组件，本讲先建空壳
├── pkg/
├── config/
├── test/
├── .gitattributes
├── .gitignore
├── pytest.ini
├── README.md
└── requirements.txt
```

| 账本块 | 语言 | 内容 | 落在哪一节 | 一句话职责 |
|---|---|---|---|---|
| idx 8 | python | 变量实体文件 | 工具类：继承基类并补齐两个入口 | 定义变量类型映射与命名校验 |
| idx 1 | python | 工作流配置实体 | 配置实体：用四个字段描述一张图 | 描述一张图长什么样 |
| idx 2 | python | 工作流状态定义 | 状态实体：三个字段与三套合并规则 | 定义图级别的共享状态 |
| idx 3 | python | 节点状态枚举 | 节点结果实体 | 三种运行状态 |
| idx 4 | python | 节点运行结果 | 节点结果实体 | 一次节点执行的记录 |
| idx 7 | python | 节点实体文件 | 节点结果实体 | 节点类型、节点基础数据与结果实体 |
| idx 5 | python | 工作流主文件 | 装配骨架：节点先留空，链路要通 | 装配、编译与两个执行入口 |
| idx 6 | python | 异常包出口 | 装配骨架：节点先留空，链路要通 | 统一项目内的异常出口 |
| idx 10 | bash | 启动命令 | 空跑验证 | 装依赖并拉起服务 |

九块代码在前面各节的叙述里已经逐块讲过，这里不再重复贴一遍，只标出它们各自的职责。

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| LangChain Core | `BaseTool` | 工具基类，名称与描述必填，参数结构由子类生成 | 工具实例 |
| LangChain Core | `BaseTool._run(**kwargs)` | 同步执行钩子，参数是扁平的键值对 | 执行结果 |
| LangChain Core | `BaseTool.stream(input, config)` | 流式执行钩子，默认只给最终结果，需要重写 | 迭代器 |
| LangChain Core | `PrivateAttr(default)` | 声明不参与序列化的私有属性 | 属性默认值 |
| LangChain Core | `create_model(name, **fields)` | 按字段字典动态生成一个模型类 | 模型类 |
| LangChain Core | `Field(default_factory=...)` | 字段默认值由工厂函数产生，避免共享同一个对象 | 字段信息 |
| LangChain Core | `Field(description=...)` | 为字段附加说明，会序列化进工具参数结构 | 字段信息 |
| LangGraph | `StateGraph(state_schema)` | 以图级别状态结构为参数创建图对象 | 图构建器 |
| LangGraph | `graph.add_node(name, component)` | 用字符串标识挂载一个节点组件 | 无返回值，直接修改图 |
| LangGraph | `graph.add_edge(source, target)` | source 可以是单个节点名或节点名列表，列表形式表示多上游汇聚 | 无返回值，直接修改图 |
| LangGraph | `graph.set_entry_point(name)` | 指定入口节点名 | 无返回值，直接修改图 |
| LangGraph | `graph.set_finish_point(name)` | 指定结束节点名 | 无返回值，直接修改图 |
| LangGraph | `graph.compile()` | 校验结构并产出可执行对象 | 编译后的图对象 |
| LangGraph | `compiled.invoke(input)` | 同步执行整张图，返回最终状态 | 状态字典 |
| LangGraph | `compiled.stream(input)` | 按节点逐步产出中间状态 | 状态迭代器 |
| Pydantic | `Annotated[T, reducer]` | 为状态字段指定合并函数 | 类型标注 |
| Pydantic | `validator("field")` | 字段级自定义校验，失败时抛错 | 校验后的值 |
| Python | `re.match(pattern, value)` | 从字符串开头匹配正则 | 匹配对象或 None |
| Flask | `current_app._get_current_object()` | 取出当前应用上下文中的真实应用实例 | Flask 应用对象 |

## Demo 示例

本讲没有独立的可运行脚本，验证要放进项目环境里做。验证的重点在两侧：一侧是空图能不能走通全链路，另一侧是走不通时能不能给出清晰错误。

| 步骤 | 操作 | 期望 |
|---|---|---|
| 1 | 按启动命令装依赖并拉起服务 | 服务起来，导入链不报错 |
| 2 | 构造只有名称与描述的配置 | 配置对象创建成功 |
| 3 | 用配置实例化工作流 | 图编译成功，两个私有属性都挂上 |
| 4 | 调用同步入口并传入两个键值参数 | 状态里 `inputs` 装进了这两个参数 |
| 5 | 检查 `outputs` 与 `node_results` | 两者均为空，说明业务为空而非链路断了 |
| 6 | 改用流式入口跑一遍 | 产出空迭代器，不抛异常 |
| 7 | 观察工具给模型的入参说明 | 此时参数结构还是空的，开始节点定型后再补 |
| 8 | 把某个节点的类型改成一个不存在的值 | 装配阶段抛异常并提示工作流节点类型错误 |
| 9 | 把识别开始节点与结束节点的两个条件改成互斥分支 | 开始节点直连结束节点时图跑不起来 |
| 10 | 把节点名改成纯标识后触发异常 | 日志里只剩一串标识符，定位困难 |
| 11 | 用一个变量名带连字符的配置装配 | 变量名校验抛错，提示命名规则 |
| 12 | 填一条超过上限的变量描述 | 描述被静默截断，模型看到的是截断后的说明 |

第 8 步到第 10 步是破坏性验证，做完要把配置改回来。第 4 步与第 6 步要连着做，才能看清两种调用形态的差别。

## 面试可能被问到的问题

**为什么工作流要先做成工具，而不是直接写成一个 LangGraph 图？**

因为工作流要能被大语言模型调用，而模型调用的是工具。做成工具之后，工作流才会出现在候选工具列表里，模型才能看到它的名称、描述和入参结构。只写成一个图，它只能被代码内部直接执行。工具这层同时也是对外契约的固定点：契约定下来之后，内部装多少节点都不会改变调用方式。

**工具的名称与描述为什么没有默认值，不传会怎样？**

这两个字段在工具基类里是必填的，不传会卡在父类初始化那一步，报错位置离「配置没填」这件事隔着一层，看起来像框架的问题，其实是调用方漏给了。名称必须是英文且在同一账号内唯一，否则模型面对两个同名工具无法选择；描述要写清用途，写一句「工作流组件」等于没写，模型没有依据判断何时调用。

**工具的入参是扁平的，图状态里的输入字段是一个字典，两者之间为什么要装箱？**

因为两边的形状不一样。工具协议约定入参是扁平的键值对，模型按这个形状填参；图级别的状态是结构化的，输入整体放在一个字典字段里。中间必须做一次映射，否则图拿到的输入是空的。装箱就做在同步入口里，把关键字参数整个塞进状态的那个字典字段。

**为什么流式入口必须重写？基类的默认行为是什么？**

基类默认把内部执行完的结果一次性返回，前端拿到的只有最终输出。画布上要画出执行到了第几个节点、要显示每个节点的中间结果，就必须逐节点产出，所以这个方法只能重写，不能靠继承。工作流场景里过程本身就是产品的一部分。

**为什么私有属性要用框架提供的声明方式，直接赋值会发生什么？**

因为工具基类本身是 Pydantic 模型，直接给实例赋一个普通属性会被当成未知字段处理，不会真的存下来。等到运行期再读，读到的是空值，报出来的是看不出所以然的类型错误。这类坑排查成本很高，表面现象离原因很远。

**图状态的字段为什么要配合并函数？不配会在什么场景出问题，表现是什么？**

并行分支同时返回状态片段时，框架拿到的不是完整状态而是若干碎片，必须知道怎么合。某个字段不配合并函数，并行时就由写入顺序决定谁赢，先写的那份数据会静默丢失：不报错、不告警，只是少了。这种错只在并行场景下暴露，平时根本看不出来。

**字典合并与列表合并的语义差在哪里？为什么不能用同一套规则？**

字典是按键覆盖，同名键后者盖前者；列表是追加，两边拼起来。节点结果这类字段要保留全部历史，所以用拼接；输入输出这类字段关心的是最新值，所以用覆盖。语义不同，规则就不能统一。

**节点结果里状态字段的默认值为什么是运行中？**

为了让「卡住的节点」和「还没跑到的节点」在数据上可区分。如果默认值是成功，那么一个压根没调度到的节点看上去也是成功的，排查时会得出完全相反的结论。默认运行中加上超时判断，才分得清是没跑到还是卡住了。

**节点坐标不参与执行，为什么还要持久化？**

因为它决定画布的视觉还原。不持久化的话，下次打开画布所有节点都会挤在原点，编排结果在视觉上就废了，用户根本认不出自己排的是什么。节点基础数据里的坐标做成嵌套模型并各自带默认值，就是为了在缺少坐标时也有一个确定的位置可落。

**配置实体为什么把节点和边留成字典列表，而不是强类型模型？**

因为这一层只负责搬运，某个节点具体有哪些字段由各节点自己的数据类去校验。如果在配置层就把结构定死，每加一种节点类型都要回来改配置类，扩展成本会转移到最不该动的地方。代价是这一层查不出节点数据里的错误，校验被推迟到实例化那一刻，问题暴露得更晚一点。

**节点名为什么用「类型值加节点标识」这种拼法？**

两个原因。一是边引用节点时用的是同一套拼法，两边规则一致才能连上；二是不同类型的节点即便标识相同也不会在图里撞名。对追踪的价值在于，纯标识在一屏日志里几乎无法辨认，带上类型前缀至少能看出是哪一类节点出了问题。

**装配时为什么要把同一个终点的多条边合并成一个列表再连？**

这个列表形式的连边就是并行的实现。图在调度该终点之前，会等这个列表里的上游全部完成。如果一条一条分开连，下游节点可能只等到其中一路就被调度，读到另一个分支还没写进状态的数据，而且这种错不一定每次复现。

**识别开始节点与结束节点时，为什么必须写两个独立的判断而不能用互斥分支？**

因为一条边有可能同时满足两个条件，例如开始节点直连结束节点，这时这条边既是入口节点的出边，也是结束节点的入边。写成互斥分支只会命中其中一个，入口与结束就会漏识别，图跑不起来。

**编译这一步检查了什么？为什么不能省？**

编译期会做一轮结构校验，入口点没设、有节点连不上，都在这一步暴露。编译产出的对象才具备执行入口。少了编译，问题会推迟到运行期才爆出来，而且报错位置离真正的原因很远，因为那时候报的是执行错误，不是结构错误。

**空图也能编译通过、调用返回空输出，怎样区分「链路没通」和「图里没有业务」？**

看返回状态里输入字段有没有被正确装进去。输入装进去了、输出与节点结果为空，说明装箱、状态初始化、编译执行这条链路是通的，业务为空只是因为图里确实没有节点。反过来，如果输入都没进去，问题在外壳而不在节点逻辑。这个区分值得在骨架阶段就建立，后面填节点时能省掉大量无效排查。

**参数结构在开始节点定型之前为什么留空？留空会带来什么后果？**

因为参数结构要从开始节点的输入变量反推，变量字段还没定型的时候推不出可靠的入参结构。留空的直接后果是工具给模型的入参说明是空的，模型看不到该传什么参数，只影响模型调用时的填参质量，不影响外壳本身跑通。

**变量名的正则校验和描述长度截断，分别在防什么？**

正则校验防的是名字不可用：不允许中文与连字符，不允许以数字开头，不允许空串。变量名最终是工具参数的字段名，规则越严，传参与取值越不容易出岔子。描述截断防的是单个字段无限膨胀，描述要进入模型上下文，超长既占位置也会稀释关键信息，所以截到上限，代价是写在后面的说明会丢。

## 参考文档

- [LangGraph Graph API](https://docs.langchain.com/oss/python/langgraph/graph-api)：对应「状态实体」与「装配骨架」两节，讲清状态、节点、边与编译的定义
- [LangChain Tools](https://docs.langchain.com/oss/python/langchain/tools)：对应「工具类」一节，讲清工具的名称、描述、参数结构与执行入口
- [Pydantic Models](https://docs.pydantic.dev/latest/concepts/models/)：对应「配置实体」与「节点结果实体」两节，讲清字段声明、默认值工厂与私有属性的写法

## 总结

本讲把工作流的外壳从无到有搭了起来，要点如下。

- **外壳先行**：工具协议一旦定死，往里塞多少节点都不改变对外的调用方式，所以先写节点再包工具会让签名反复改。
- **骨架四块**：配置实体描述图、状态实体描述数据、节点结果实体描述痕迹、工具类负责编译与执行，职责不重叠。
- **状态字段必须配合并函数**：并行分支能不能汇合全看它，缺一个就会出现先写的数据静默丢失，而且只在并行场景下暴露。
- **两个入口的差别**：同步入口把扁平的入参装箱进状态里的字典字段，流式入口必须重写，否则前端只能拿到最终输出。
- **私有属性按框架方式声明**：工具基类是 Pydantic 模型，普通赋值存不下来，运行期读到的是空值。
- **配置层保持搬运职责**：节点与边留成字典列表，校验推迟到各节点自己的数据类，扩展成本才不会转移。
- **空跑验证的价值**：把「能跑」与「有业务」分开验，后面填节点时能直接判断问题在框架还是在节点逻辑。

相关度：100%。是否需要继续：否。代码是否可运行：否。
