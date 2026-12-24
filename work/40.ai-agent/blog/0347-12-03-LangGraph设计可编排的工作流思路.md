---
title: "AI Agent全面进阶: LangGraph设计可编排的工作流思路"
date: 2026-11-16 19:36:00
categories: [AI Agent全栈开发, LLMOps工作流模块拆解及API接口开发]
tags: [LangGraph, StateGraph, 工作流编排, 共享状态, value_selector, BaseTool, YAML图描述, 并行分支]
---

# AI Agent全面进阶: LangGraph设计可编排的工作流思路

上一讲把工作流模块的界面拆成了若干块交互，说明了用户在画布上能做的动作有哪些。本讲往下一层走，回答一个更靠后的问题：画布上那些节点和连线，凭什么能被后端还原成一段真正跑得起来的程序。

答案只有一句话：前端把画布上的动作如实记录成结构化数据，后端只按这份数据装配，不为每种业务写死一条流程。本讲用 LangGraph 的图模型把这条链路拆开，重点讲三件事：边为什么不传数据、变量为什么写来源而不是写值、并行分支为什么是整个设计里最难的一环。

一句话结论：可视化编排的本质是把描述与执行彻底分开，前端交出一份数据契约，后端据此重建图；能不能重建成功，取决于这份契约是否把节点类型、变量来源与共享状态的读写约定说清楚。

## 纲要

- 编排的边界：画布负责记录，后端负责执行，中间靠一份数据契约
- 画布动作落成两类数据：节点数据与边数据
- 用一份 YAML 描述整张图：节点字段、变量属性与边的写法
- `value_selector`：变量填的是来源而不是值
- 共享状态：所有节点读写同一份数据，以及它与管道模型的分野
- 节点与变量的数据模型：类型枚举、坐标、运行结果与校验规则
- 装配四步：建状态、建图、挂节点连边、编译
- 把图包成工具：名称、描述、参数结构三样缺一不可
- 并行分支的两条约束：等齐上游，只回结论
- 易错与要点

## 编排的边界：画布负责记录，后端负责执行

主线是「工作流：可编排的 AI 应用」。本讲在整条链路里处于设计位置，前面讲界面与交互，后面才开始逐个实现节点组件。

```mermaid
flowchart TD
    A["LLMOps 工作流模块总览"] --> B["界面与交互流程拆解"]
    B --> C["LangGraph 可编排工作流设计思路"]:::cur
    C --> D["LangGraph 工作流基础框架搭建"]
    D --> E["开始节点与结束节点设计"]
    E --> F["大语言模型节点设计"]
    F --> G["模板转换节点设计"]
    G --> H["知识库检索节点设计"]
    H --> I["Python 代码节点设计"]
    I --> J["扩展插件节点设计"]
    J --> K["HTTP 请求节点设计"]
    K --> L["并行节点的设计与优化"]
    L --> M["节点输入数据服务分离优化"]
    classDef cur fill:#ffe6cc,stroke:#d79b00,stroke-width:2px;
```

可视化编排里，前端做完的事可以归结成一句话：把用户在画布上的动作记录成结构化数据。拖节点、拉连线，这些动作本身不产生任何执行逻辑，真正让工作流跑起来的是后端拿这份记录重建出一张可执行的图。

这条分工线决定了两件事。前端不需要理解业务语义，它只需要如实记录，节点类型选什么、变量引用谁、边连向哪里，记下来就行。后端也不需要为每种业务写死流程，它只需要一份通用的装配逻辑，看到什么类型造什么组件，看到什么边连什么节点。后端一旦开始理解业务语义，可编排就退化成了又一套硬编码。

## 从画布动作到结构化记录

要完成重建，记录至少得覆盖两类数据。

**节点数据。** 每个节点要带上类型，类型不同，可配置的项不同，输入输出的结构也不同，这类节点特有的字段决定了后端实例化哪个组件、传什么参数。此外还要记录节点在画布上的位置和尺寸：它不参与执行，但缺了它，下次打开画布时节点会散落各处，编排结果在视觉上就废了。

**边数据。** 每条边只需要两样东西：起点节点 ID 和终点节点 ID，边本身另有一个自己的 ID。

| 数据类别 | 字段 | 含义 | 在后端的作用 |
|---|---|---|---|
| 节点 | `id` | 节点唯一标识 | 边用它做 source 与 target，变量引用也靠它定位 |
| 节点 | `type` | 节点类型 | 决定实例化哪个组件 |
| 节点 | `title` | 节点标题 | 画布标签，同时进入节点说明 |
| 节点 | `description` | 节点描述 | 进入组件说明，供模型判断用途 |
| 节点 | `variables` | 输入变量列表 | 决定组件的输入结构 |
| 节点 | 位置与尺寸 | 画布坐标与外形 | 不参与执行，只用于还原视觉布局 |
| 边 | `id` | 边唯一标识 | 标识一条连线本身 |
| 边 | `source` | 起点节点 ID | 决定执行的先后顺序 |
| 边 | `target` | 终点节点 ID | 决定执行的先后顺序 |

这里有一处容易想当然的地方。在 LangGraph 里，边描述的是执行顺序，不携带数据。数据并不沿着边从上个节点流向下个节点，而是统一放在图级别的共享状态里：某个节点被调度时，从状态里读出自己需要的部分，算完再写回同一份状态。这和 LCEL 有本质差别，LCEL 的链条靠管道传值，上一个组件的输出直接成为下一个组件的输入；LangGraph 的节点之间没有管道，只有共同的上下文。

把这两点想清楚，重建路径也就定了：遍历节点清单造组件，遍历边清单连节点，最后编译。整个过程不需要理解业务，自由度来自数据，而不是后端为每种业务写死一条流程。

## 用一份 YAML 描述整张图

本文用「查询天气」做例子。图里六个节点：一个开始节点，三个并行分支（大语言模型、知识库检索、工具），一个负责汇总的大语言模型节点，一个结束节点；六条边把它们串起来。三条并行分支各自去取数据、各自产出结果，全部结束后才进入汇总节点。

每个节点对象有五个字段，含义见上一节的对照表。其中 `variables` 值得多说一句：每个变量带四个属性，`name`、`type`、`required`、`description`。这四个属性不是给界面做样子的。`required` 决定该参数是否允许留空；`description` 会随工具定义一起交给大语言模型，用来判断「这个位置该填什么、不填行不行」。写得含糊，模型就会传错值。

节点类型一共有八种，从枚举定义里能直接读到：开始、结束、大语言模型、模板转换、知识库检索、代码、工具、HTTP 请求。类型名一律是小写字符串，从界面传到后端不需要再做命名转换。

## value_selector：变量填的是来源不是值

开始节点的 `query` 和 `location` 是用户真实输入的两个值，所以这两个变量只有类型、必填和描述。到了大语言模型节点，同样叫 `query` 和 `location`，但每个变量多出一个 `value_selector` 字段，内部两项：`node_id` 指向来源节点，`node_variable` 指向那个节点上的变量名。

后端在运行时按这两个字段去共享状态里取值，填进当前节点的输入。大语言模型节点的 `query` 引用开始节点的 `query`，`location` 引用开始节点的 `location`，数据就这样接上了。

把依赖写进配置，好处是可读也可改：谁依赖谁，看配置就知道；要把某段输出改接到另一个节点，改 `value_selector` 即可，组件代码一行不用动。这条思路的取舍很清楚，引用关系写在数据里而不是写在代码里，换来的是编排的自由度，代价是运行期多一次解析，且引用写错不会在编译期被发现，只会在取值时失败。

## 共享状态：所有节点读写同一份数据

边不传数据，数据就必须有个共同的落脚点，这个落脚点就是图级别的状态。所有节点组件统一实现 `invoke`，接收的是这份状态，返回的也是这份状态。节点之间不是靠各拿一份副本来隔离，而是靠各写各的字段：谁写了哪个键，谁就能在后续被读到。

这一点直接支撑了并行：三条分支可以同时往状态里写不同的键，互不覆盖；汇总节点再把它们一起读出来。

```mermaid
flowchart LR
    IN["开始节点<br/>query 与 location"] --> S0["共享状态"]
    S0 --> B1["大语言模型节点"]
    S0 --> B2["知识库检索节点"]
    S0 --> B3["工具节点"]
    B1 --> S1["共享状态<br/>三路各写各的输出键"]
    B2 --> S1
    B3 --> S1
    S1 --> M["汇总节点<br/>一次读到三路结果"]
    M --> E["结束节点"]
```

反过来，如果按管道思路去理解，并行分支的产出就没有地方汇合：管道是一对一的，状态才是一对多的。

| 维度 | 管道模型 | 图与共享状态 |
|---|---|---|
| 数据传递方式 | 上一个组件的输出直接成为下一个组件的输入 | 所有节点读写同一份图级别状态 |
| 节点之间的关系 | 一对一衔接 | 一对多汇聚 |
| 并行分支的产出 | 没有共同落脚点 | 各写各的键，互不覆盖 |
| 节点实现约定 | 组件签名各异，视组件而定 | 统一实现 `invoke`，入参与返回值都是状态 |
| 依赖表达位置 | 写死在连接代码里 | 写在配置的变量引用里 |

## 节点与变量的数据模型

数据模型分两层。节点层给出类型枚举、节点基础数据与运行结果，变量层给出类型、必填、取值来源与命名规则。

节点侧的枚举用字符串枚举，成员值就是界面上的小写类型名。节点基础数据包含唯一标识、类型、标题、描述与坐标，坐标是嵌套模型并各自带默认值，配置项里打开了按字段名赋值。运行结果包含节点数据、运行状态、输入、输出、耗时与错误信息六项，状态枚举给出运行中、成功、失败三种。

变量侧的类型枚举给出字符串、整型、浮点、布尔四种，并各配一张映射表：一张把枚举映射到 Python 类型，一张把枚举映射到默认值。变量实体的字段有名字、描述、是否必填、类型、取值与元数据。取值是一个带类型的容器，类型分引用、字面数据、生成值三种；引用类型的内容又由两段组成，来源节点 ID 与来源变量名。

这一层与前面讲的 `value_selector` 是同一件事的两种表述：配置层写 `value_selector` 的两项，实体层写成引用类型加来源节点 ID 与来源变量名。

| 变量属性 | 配置层写法 | 实体层写法 | 运行时作用 |
|---|---|---|---|
| 名字 | `name` | `name` | 成为工具参数结构的字段名 |
| 类型 | `type` | `type` | 经映射表转成 Python 类型 |
| 必填 | `required` | `required` | 决定字段是否包成可选类型 |
| 描述 | `description` | `description` | 进入工具定义，模型据此判断传什么 |
| 取值来源 | `value_selector` | 引用类型加来源节点 ID 与来源变量名 | 运行期到共享状态里取值 |
| 元数据 | 未在示例中出现 | `meta` | 存放额外信息 |

**符号基础**：变量名的校验规则写成一条正则 `^[A-Za-z_][A-Za-z0-9_]*$`，逐段拆开看。`^` 是行首锚点，要求第一个字符落进后面限定的范围；`$` 是行尾锚点，要求最后一个字符之后不再有内容；方括号是字符类，把列出的字符各取一个；`*` 是量词，表示前面的字符类可以出现零次到任意多次。合起来的直觉是：先用一个字母或下划线占住首位，再允许后面跟任意多个字母、数字或下划线，直到字符串结束。

这里的 `$` 是正则的行尾锚点，不是数学符号，代码围栏内这一处出现正是本篇要写清符号基础的原因。两个锚点缺一不可，去掉 `^` 会让 `1abc` 通过，去掉 `$` 会让 `abc!` 通过。描述长度另有一条上限规则，超出部分被截断，而描述最终会进入工具定义，所以它约束的是模型能看到多少说明。

## 实现路径总览：一条记录如何变成可执行的图

后端拿到工作流基础信息（图标、名称、描述、英文名）、节点清单和边清单之后，动作是固定的四步。

```mermaid
flowchart TD
    CFG["工作流基础信息<br/>图标、名称、描述、英文名"] --> ST["节点清单与边清单"]
    ST --> S1["第一步 建状态容器<br/>确定图级别状态结构"]
    S1 --> S2["第二步 建图<br/>以状态结构创建图对象"]
    S2 --> S3["第三步 装配<br/>按 type 查映射表造组件<br/>再按 source 与 target 连边"]
    S3 --> S4["第四步 编译<br/>检查孤立节点与走不到结束的分支"]
    S4 --> CP["CompiledStateGraph<br/>具备 invoke 与 stream 入口"]
    CP --> TL["包装成工具<br/>名称、描述、参数结构"]
    TL --> M["进入模型的可用工具列表"]
```

| 步骤 | 输入 | 动作 | 产出 |
|---|---|---|---|
| 建状态容器 | 工作流状态定义 | 确定图级别共享状态的结构 | 所有节点读写数据的公共区 |
| 建图 | 状态结构 | 以状态为参数创建图对象 | 图构建器 |
| 装配 | 节点清单、边清单、类型映射表 | 遍历节点造组件挂上图，遍历边连节点 | 一张结构完整的图 |
| 编译 | 图构建器 | 校验结构并产出可执行对象 | 带执行入口的编译图 |

映射表是这套设计能扩展的关键。新增一种节点类型，只需要在表里加一项「类型到组件构造器」，遍历逻辑和装配流程都不用改。

## 从节点清单到图：装配与编译

装配环节有两处细节值得记住。

**图内节点名的拼法。** 节点挂上图时用的名字是「节点类型值加下划线加节点 ID」，边上引用的起点与终点也用同一套规则拼出来。两边规则一致，边才能找到对应的节点。带上前缀还顺带解决了一件事：不同类型的节点即便 ID 相同也不会在图里撞名。

**多上游的连边方式。** 装配边的时候不是一条一条连，而是先按终点把边分组，同一个终点的所有起点收集成一个列表，再一次性把这个列表连到该终点。这个列表形式的连边就是并行的实现：图在调度该终点之前，会等这个列表里的上游全部完成。

编译这一步不能省。编译期会检查图的结构是否成立，有没有孤立节点、有没有走不到结束的分支；编译产出的对象才具备 `invoke`、`stream` 这类执行入口。换句话说，装配阶段负责把记录拼成图，编译阶段负责判断这张图能不能跑，两件事的失败原因不同，排查时不能混。

## 把图包成工具：三个属性缺一不可

图能跑，不等于模型能调。要让大语言模型用上这个工作流，还得把它包装成一个工具，而工具必须同时具备三样东西：名称、描述、参数结构。

| 属性 | 来源 | 作用 |
|---|---|---|
| 名称 | 工作流本身的名称 | 模型在候选工具列表里看到的标识 |
| 描述 | 工作流描述 | 决定模型判断什么情况下该调它 |
| 参数结构 | 开始节点的变量列表 | 决定模型怎么填参 |

这三样都会随工具定义一起送进模型上下文，少一样，模型就没法可靠地选中并调用它。

参数结构从哪来？正是开始节点的 `variables`。开始节点是整个图的输入起点，它的变量就是工具的入参。到这里，前面那个问题就有答案了：开始节点的 `description` 之所以要写得细，是因为它最终会变成模型看到的参数说明，直接决定传参准不准。

参数结构的具体生成方式是按开始节点的变量逐项拼出一个动态模型：字段名直接用变量名，类型经映射表转换，必填为假时包成可选类型，描述作为字段说明。变量集合是运行期拼出来的，所以要用动态模型而不是写死的类。

包装完成后有两种调用形态：同步调用等所有节点跑完一次性返回结果；流式调用按节点逐个吐出中间数据，前端可以据此把执行过程画出来。

## 并行分支的两条约束

并行带来两个必须处理的细节。

其一，并行分支的下游节点要等所有并行分支都结束才能执行。下游可能读其中任意一个分支写进状态的数据，提前执行就会读到空值。前面说的多上游连边方式解决的就是这件事，但前提是边分组必须做对：同一个终点的上游如果没有被收进同一个列表，节点就会在只等到一路的情况下被调度。

其二，图跑完返回的是整份状态，而工具对外只需要结束节点那份结果。所以工具内部要做一次提取，把结束节点产出的内容挑出来再返回，不能把整份状态直接抛给模型，那既冗余，也会把内部字段暴露出去。

| 约束 | 触发时机 | 违反后的表现 | 处理方式 |
|---|---|---|---|
| 等齐所有并行上游 | 调度下游节点时 | 下游读到空值，且不一定每次复现 | 同一终点的上游合并成列表后一次连边 |
| 只回结论不回状态 | 图执行结束返回时 | 模型收到大段内部字段，参数填充质量下降 | 按结束节点的输出做一次提取 |

## 易错与要点

- 边只表执行顺序，不传数据。按管道思路去设计节点之间的数据传递，接出来的图一定跑不通。
- 开始节点的变量描述等同于工具的参数说明，写得太简略，模型就会把地址传成城市名、把查询传成空串。
- 并行分支的下游节点必须等所有分支结束。少这个约束，下游会随机读到空值，而且这种错不是每次都复现。
- 图返回的是状态，工具要的是结束节点的结果。少了提取这一步，模型会收到一大坨内部字段。
- 变量名只允许字母、数字与下划线且不能以数字开头，描述超长会被截断，这两条都是实体层的硬校验。
- 图内节点名的拼法必须与边引用的拼法保持一致，否则边找不到节点。

## 代码

本讲取六块代码：一份完整的图配置、装配与编译的主文件、异常出口、节点实体、变量实体，以及本地启动命令。顺序与前面的叙述一致，先看配置长什么样，再看装配怎么走，最后看两个实体把配置约束成什么。

先看工程结构。下面目录树里与本讲相关的部分，工作流相关的代码全部在 `internal/core/workflow` 包内。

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
│           │   ├── variable_entity.py      # 变量类型、取值来源与校验规则
│           │   └── workflow_entity.py      # 工作流配置与工作流状态定义
│           └── nodes/                      # 各类型节点组件，统一实现 invoke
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
| idx 1 | yaml | 一份图配置示例 | 用一份 YAML 描述整张图 | 定义节点与边长什么样 |
| idx 2 | python | 工作流工具类主文件 | 从节点清单到图：装配与编译 | 把配置装配成图并包成工具 |
| idx 3 | python | 异常包出口 | 节点与变量的数据模型 | 统一项目内的异常出口 |
| idx 4 | python | 节点实体 | 节点与变量的数据模型 | 定义节点类型与节点数据 |
| idx 5 | python | 变量实体 | 节点与变量的数据模型 | 定义变量类型、取值来源与校验 |
| idx 7 | bash | 启动命令 | 实现路径总览 | 装依赖并拉起服务 |

第一块是一份完整的图配置，也就是前面讲的 YAML 示例。

```yaml
nodes:
  - id: 1733324745243
    type: start
    title: 开始
    description: variable
    variables:
      - type: string
        name: query
        required: true
        description: 用户输入查询的query
      - type: string
        name: location
        required: true
        description: 地址信息，例如广州
  - id: 1733324745244
    type: llm
    title: 大语言模型
    description: 大语言模型节点
    variables:
      - type: string
        name: query
        required: true
        description: 用户输入查询的query
        value_selector:
          node_id: 1733324745243
          node_variable: query
      - type: string
        name: location
        required: true
        description: 地址信息，例如广州
        value_selector:
          node_id: 1733324745243
          node_variable: location
edges:
  - id: 1733324741234
    source: 1733324745243
    target: 1733324745244
```

**解决什么问题**：把「节点与边要记录什么」从口头描述变成一份可读的数据。这份配置里有开始节点与大语言模型节点两个节点，两个节点的变量都叫 `query` 与 `location`，但只有大语言模型节点的变量带 `value_selector`。

**关键实现细节**：开始节点的变量是用户直接输入的值，所以只有类型、必填、描述三项；大语言模型节点同名变量的取值来自开始节点，于是多出引用字段。引用字段内部两项分别是来源节点 ID 与来源变量名。末尾的边只给了 ID、起点与终点三项，没有数据流向。

**易错点**：节点 ID 必须全局唯一，否则边会指向错误的节点；引用字段的两项必须成对出现，只给变量名会在多个节点存在同名字段时取错来源。

第二块是工作流工具类的主文件，装配与编译都在这里。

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

**解决什么问题**：把一份配置变成一个模型能调用的工具。这段代码解决的是装配问题，不含任何业务判断，遍历清单、按类型造组件、按边连节点、编译出可执行对象。

**关键实现细节**：工具类继承自 LangChain 的工具基类，两个私有属性分别保存工作流配置与编译后的图。构造函数分两步，先把名称、描述、参数结构交给父类完成初始化，再去构建图。参数结构从开始节点的输入变量生成，字段名用变量名，类型查映射表，必填为假时包成可选类型，描述作为字段说明，最后动态创建一个模型类。装配阶段先以状态定义创建图对象，遍历节点时按类型分支实例化对应组件并挂上图，遍历边时按终点把起点收集成列表再一次性连边，同时识别入口与结束节点，最后编译。

**易错点**：识别入口与结束节点的两个判断必须各自独立，不能写成互斥分支，否则一条边同时是开始节点的出边和结束节点的入边时会漏掉其中一个；遇到未知节点类型要直接抛项目自定义的异常，不能静默跳过；运行入口返回的是整份状态而不是结论，工具对外还要再做一次提取。

第三块是异常包的出口文件。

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

**解决什么问题**：给工作流模块的各类失败一个统一的出口。装配阶段遇到未知节点类型要报错，变量实体校验变量名不合法要报错，这两处都需要一个项目内自定义的异常类型，接口层才能把它们统一转成响应。

**关键实现细节**：文件把六类自定义异常一次性导入，并用 `__all__` 明确列出对外可见的名字，导入方从包这一层取，而不是深入模块内部路径。

**易错点**：新增异常类之后必须在这里补上导出，否则别的模块从包导入时直接报错；抛错要用项目自己的异常基类，用框架自带异常会让接口层无法统一处理。

第四块是节点实体。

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

**解决什么问题**：给节点一个统一的类型标识与统一的数据结构，让装配逻辑能只凭类型字段决定造哪个组件，让运行结果有地方记录状态、输入、输出、耗时与错误。

**关键实现细节**：类型枚举继承自字符串枚举，成员值就是界面上的小写类型名，序列化出去直接得到字符串。节点基础数据把坐标做成嵌套模型并各自带默认值，配置项打开按字段名赋值，允许用别名写入。

**易错点**：节点唯一标识是 UUID 类型，不能随手填一个整数；坐标不参与执行但不能省掉，省掉之后画布每次打开节点都会散落。

第五块是变量实体。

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

**解决什么问题**：统一变量的类型、必填、取值来源与命名规则，把配置层那些看着随意的字段约束成可校验的结构。

**关键实现细节**：类型枚举配两张映射表，一张转 Python 类型，一张给默认值。变量名用一条正则校验，形如 `^[A-Za-z_][A-Za-z0-9_]*$`，含义见前面的符号基础一段。描述长度有上限，超出部分截断。取值是一个带类型的容器，引用类型的内容由来源节点 ID 与来源变量名两项组成，正好对应配置层的引用字段。

**易错点**：变量名不允许中文、不允许连字符、不能以数字开头，这是硬校验；描述超长会被静默截断，模型看到的是截断后的说明，描述必须写在前面；取值容器的内容是联合类型，读取时要先判断类型再取值。

第六块是本地启动命令。

```bash
pip install -r requirements.txt
python app/http/app.py
```

**解决什么问题**：把工作流跑起来的最短路径固定下来：先装齐依赖，再从应用入口启动服务。

**易错点**：入口文件在 `app/http/app.py`，不是仓库根目录；依赖没装齐会在导入阶段就失败，而不是在用到某个节点组件时才失败。

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| LangGraph | `StateGraph(state_schema)` | 以图级别状态结构为参数创建图对象 | 图构建器 |
| LangGraph | `graph.add_node(name, component)` | 用字符串标识挂载一个节点组件 | 无返回值，直接修改图 |
| LangGraph | `graph.add_edge(source, target)` | source 可以是单个节点名或节点名列表，列表形式表示多上游汇聚 | 无返回值，直接修改图 |
| LangGraph | `graph.set_entry_point(name)` | 指定入口节点名 | 无返回值，直接修改图 |
| LangGraph | `graph.set_finish_point(name)` | 指定结束节点名 | 无返回值，直接修改图 |
| LangGraph | `graph.compile()` | 校验结构并产出可执行对象 | 编译后的图对象 |
| LangGraph | `compiled.invoke(input)` | 同步执行整张图，返回最终状态 | 状态字典 |
| LangGraph | `compiled.stream(input)` | 按节点逐步产出中间状态 | 状态迭代器 |
| LangChain Core | `BaseTool` | 工具基类，名称、描述、参数结构三样必填 | 工具实例 |
| LangChain Core | `create_model(name, **fields)` | 按字段字典动态生成一个模型类 | 模型类 |
| LangChain Core | `Field(description=...)` | 为字段附加说明，会序列化进工具参数结构 | 字段信息 |
| LangChain Core | `PrivateAttr(default)` | 声明不参与序列化的私有属性 | 属性默认值 |
| Pydantic | `validator("name")` | 字段级自定义校验，失败时抛错 | 校验后的值 |
| Flask | `current_app._get_current_object()` | 取出当前应用上下文中的真实应用实例 | Flask 应用对象 |
| Python | `re.match(pattern, value)` | 从字符串开头匹配正则 | 匹配对象或 None |

## Demo 示例

本讲没有独立的可运行脚本，验证要放进项目环境里做。验证的重点在两侧：一侧是配置能不能被正确装配成图，另一侧是装配失败时能不能给出清晰错误。

| 步骤 | 操作 | 期望 |
|---|---|---|
| 1 | 按配置里的节点与边手工画一遍图 | 六个节点六条边，三条并行分支汇入汇总节点再进结束节点 |
| 2 | 启动服务，确认工作流工具出现在工具列表里 | 名称取自工作流名称，描述可读 |
| 3 | 用工具入参只传必填变量 | 参数结构由开始节点变量生成，缺必填参数会被拦下 |
| 4 | 把引用字段的来源节点 ID 改成不存在的值 | 运行期取值失败，错误指向来源节点 |
| 5 | 只填来源变量名不填来源节点 ID | 取值失败或取到空值，说明两项必须成对出现 |
| 6 | 删掉一条边后重新装配 | 编译期报错，说明孤立节点或走不到结束的分支会被检查 |
| 7 | 把某个节点的类型改成一个不存在的值 | 装配阶段抛异常并提示工作流节点类型错误 |
| 8 | 把开始节点的变量描述写得太简略 | 模型传参质量下降，地址被传成城市名一类的错误增加 |
| 9 | 触发并行分支，观察汇总节点拿到的数据 | 三路产出都在状态里，汇总节点一次就能读到 |
| 10 | 用流式调用跑一遍 | 每个节点的中间结果按顺序产出，前端可据此画执行过程 |
| 11 | 用同步调用跑一遍 | 等所有节点跑完一次性返回 |
| 12 | 观察工具的返回值 | 返回的是整份状态，结论需要按结束节点的输出再取一次 |

第 4 步与第 5 步是破坏性验证，做完要把配置改回来。第 10 步与第 11 步要连着做，才能看清两种调用形态的差别。

## 面试可能被问到的问题

**可视化编排里，前端交出的是界面状态还是执行计划？**

交出的是一份描述，不是计划。节点清单和边清单只说明图长什么样，不包含任何执行顺序的推演、不包含条件分支的判断逻辑、不包含运行时该调哪个模型。前端的价值在于把用户的画布动作如实录下来，后端拿到这份记录后自己推演出执行顺序。这条分工的意义在于，后端不为每种业务写死流程，自由度来自数据。

**为什么边只需要记录起点与终点，不需要记录数据流向？**

因为在 LangGraph 里边表达的是执行顺序，不承载数据。数据统一放在图级别的共享状态里，节点被调度时自己从状态里读需要的字段，算完写回同一份状态。按管道思路设计节点之间的数据传递，节点签名就会各不相同，共享状态这套机制也就用不上了。

**LangGraph 的共享状态和管道传值有什么本质区别？**

管道模型里上一个组件的输出直接成为下一个组件的输入，节点之间是一对一衔接；图与共享状态里所有节点读写同一份状态，节点之间是一对多汇聚。落到实现上就是：管道模型的组件签名各异，共享状态模型的组件统一实现 `invoke`，入参和返回值都是状态。并行分支能不能汇合，全看状态这个公共落脚点在不在。

**引用字段里为什么要同时给来源节点 ID 和来源变量名？**

因为变量名只在来源节点内部唯一，不同节点完全可以有同名字段。只给变量名，取值时无法确定该去哪个节点上取，结果就是取错或者取空。两项一起给，定位就是完整的。

**开始节点的变量最终会变成什么？为什么描述要写细？**

它会变成工具的参数结构，也就是模型看到的入参定义。描述会作为字段说明随工具定义一起进入模型上下文，模型据此判断这个位置该填什么、能不能不填。写得含糊，模型就会把地址传成城市名、把查询传成空串。

**工具的名称、描述、参数结构分别起什么作用？**

名称是模型在候选工具列表里看到的标识，取自工作流本身的名称；描述决定模型判断什么情况下该调它；参数结构决定模型怎么填参。三样都会随工具定义一起进入模型上下文，少一样，模型就没法可靠地选中并调用这个工具。

**工具的参数结构是怎么生成的，为什么用动态模型？**

从开始节点的变量集合生成：逐项取变量名当字段名，类型查映射表，必填为假时包成可选类型，描述作为字段说明，最后动态创建模型类。之所以要动态创建，是因为变量集合是配置里来的，每张图都不一样，写死的类没法覆盖。

**节点组件的 `invoke` 为什么要统一成接收状态、返回状态？**

因为状态是所有节点共享的数据通道，也是并行分支能汇合的前提。签名一旦不统一，有的节点返回纯文本、有的返回字典，图就没法在节点之间传递数据，装配阶段也过不了编译校验。

**并行分支的下游节点是怎么做到等齐所有分支的？**

装配边时先按终点分组，同一个终点的所有起点收成一个列表，再用列表形式一次性连过去。图在调度该终点之前会等这个列表里的上游全部完成。前提是分组必须做对，上游没收进同一个列表，节点就会在只等到一路的情况下被调度。

**编译这一步为什么不能省，它到底检查了什么？**

装配阶段只负责把记录拼成图，编译阶段负责判断这张图是不是一张能跑的图，检查是否存在孤立节点、是否存在走不到结束节点的分支。编译产出的对象才具备 `invoke` 与 `stream` 这些执行入口。少了编译，问题会推迟到运行期才暴露，而且报错位置离真正的原因很远。

**图内节点名为什么用「类型加节点 ID」这种拼法？**

两个原因。一是边引用节点时用的是同一套拼法，两边规则一致才能连上；二是不同类型的节点即便 ID 相同也不会在图里撞名。代价是拼出来的名字比裸 ID 长一点，换来的是定位稳定。

**识别入口节点和结束节点时，为什么要用两个独立的判断而不能写成互斥分支？**

因为一条边有可能同时满足两个条件，例如开始节点直连结束节点，这时这条边既是入口节点的出边，也是结束节点的入边。写成互斥分支只会命中其中一个，入口与结束就会漏识别，图跑不起来。

**图执行完返回的是状态，工具对外应该返回什么？**

应该返回结束节点那一份结论。状态是整张图的中间产物，既冗余又把内部字段暴露给了模型。工具内部要做一次提取，把结束节点产出的内容挑出来再返回。

**节点类型枚举为什么继承字符串？**

为了让成员值本身就是界面上的小写类型名，序列化出去直接得到字符串，前端拿到的类型名和后端判断类型用的是同一个值，中间不需要再做一次命名转换。

**变量名的正则校验和描述长度截断，分别在防什么？**

正则校验防的是名字不可用：不允许中文与连字符，不允许以数字开头，不允许空串。变量名最终是工具参数的字段名，规则越严，传参与取值越不容易出岔子。描述截断防的是单个字段无限膨胀，描述要进入模型上下文，超长既占位置也会稀释关键信息，所以截断到上限，代价是写在后面的说明会丢。

## 参考文档

- [LangGraph Graph API](https://docs.langchain.com/oss/python/langgraph/graph-api)：对应「共享状态」与「从节点清单到图」两节，讲清状态、节点、边与编译的定义
- [LangChain Tools](https://docs.langchain.com/oss/python/langchain/tools)：对应「把图包成工具」一节，讲清工具的名称、描述与参数结构如何生成并传给模型
- [LangGraph Overview](https://docs.langchain.com/oss/python/langgraph/overview)：对应「编排的边界」与「实现路径总览」两节，讲清图与智能体框架的分工

## 总结

本讲把可视化编排从界面动作一路拆到可执行对象，要点如下。

- **描述与执行分离**：前端如实记录节点与边，后端只按记录装配，可编排这个能力成立的前提是自由度来自数据而不是来自硬编码。
- **边只表顺序不传数据**：数据统一落在图级别的共享状态里，节点统一实现 `invoke` 接收状态返回状态，一对多的汇合能力由状态提供而不是由管道提供。
- **变量填来源不填值**：引用字段给出来源节点与来源变量名两项，改接输出只改配置不动组件代码，但引用写错只在运行期暴露。
- **参数结构来自开始节点**：工具的入参就是开始节点的变量，描述随工具定义进入模型上下文，所以开始节点的描述写得越细，传参越准。
- **装配四步加一张映射表**：建状态、建图、装配、编译，新增节点类型只需扩映射表，编译负责把关结构是否成立。
- **工具三属性缺一不可**：名称、描述、参数结构同时进入模型上下文，包装成工具之后工作流才真正能被模型调用。
- **并行的两条约束**：下游必须等齐所有上游分支，工具对外只回结束节点的结论而不能把整份状态抛出去。

相关度：100%。是否需要继续：否。代码是否可运行：否。
