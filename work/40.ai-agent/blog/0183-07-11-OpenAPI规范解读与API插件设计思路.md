---
title: "AI Agent全面进阶: OpenAPI规范解读与API插件设计思路"
date: 2026-11-16 03:12:00
categories: [AI Agent全栈开发, Prompt引擎模块开发]
tags: [OpenAPI, API插件, LangChain Tool, 规范化描述, 多租户]
---

# AI Agent全面进阶: OpenAPI规范解读与API插件设计思路

企业要把自己已有的 API 接进 Agent 平台，最直接的做法是写一个内置插件，用 `requests` 打过去。这条路走一两个接口没问题，走二十个就会崩：每个接口一个目录、一个 Python 文件、一个 YAML，改完还得重启服务。这一篇换一条路：用 OpenAPI 规范描述接口，让一段 JSON 变成 Agent 能调用的工具，接口从此是数据而不是代码。

## 纲要

- 两条接入路线：内置插件与规范驱动，各自的天花板
- OpenAPI 是什么：与语言和实现无关的 RESTful 描述
- 四个固定字段：`openapi`、`info`、`servers`、`paths`
- 从一份 JSON 里读出五件事：地址、路径、方法、参数位置、必填与类型
- 简化策略：只留 `server`、`description`、`paths`，参数拍平
- API Tool 的形态：接 schema 进来，吐一个可调用的工具
- 四个待解问题：多路径拆分、字典转 `args_schema`、请求绑定、多用户隔离

## 两条路线的分界

先把问题摆清楚。企业有一个天气预报接口，GET 请求，需要一个 `location` 参数。要让它变成 Agent 可调用的工具，有两条路。

第一条是内置插件。在内置工具目录下建一个提供商目录，写一个 Python 文件，用 `requests` 向 URL 发请求，再写一个 YAML 描述工具元信息和参数。工具的参数就是接口的请求参数，一一对应。这条路的代码很直白，但成本结构很糟：一个接口一份配置加一份代码，新增就要重启服务，而且绝大部分企业接口无非 GET 或 POST，参数无非挂在 query 或 body 上，代码九成是重复的。

更关键的是执行者受限。走这条路必须由程序员写代码、发版、重启服务，业务同学无法自助。这与可视化编排的产品理念直接冲突。

第二条是规范驱动。不写代码，写一段描述：这个接口做什么、URL 是什么、方法是什么、有哪些参数、哪些必填、类型是什么。程序读这段描述，自己拼出请求并发出。一段程序能应对任意接口，换一段描述就换一个接口。

```mermaid
flowchart TD
    A[企业现有 API] --> B{接入方式}
    B -->|内置插件| C[提供商目录 加 Python 文件 加 YAML]
    C --> D[新增即改代码 需发版重启]
    D --> E[仅程序员可操作]
    B -->|规范驱动| F[OpenAPI 描述 JSON]
    F --> G[解析程序读取描述]
    G --> H[动态生成工具]
    H --> I[存库即可 无需发版]
    I --> J[业务可自助配置]
```

还有一个绕不开的理由：平台是多用户的。内置插件一旦加进去，所有用户都能看到、都能调用，等于把别人公司的接口地址和参数暴露在公共插件广场上。而规范驱动的方案里，描述是自己填的，工具自然只属于自己。

| 维度 | 内置插件 | 规范驱动 |
|---|---|---|
| 新增成本 | 新建目录、写代码、写 YAML | 填一段 JSON |
| 是否需发版 | 需要重启服务 | 不需要 |
| 代码复用 | 每个接口一份，大量重复 | 一份程序应对全部接口 |
| 谁能操作 | 只有开发 | 产品与运营 |
| 多用户隔离 | 天然公共，无法隔离 | 按用户存描述，天然隔离 |
| 灵活性 | 可实现任意复杂逻辑 | 受描述能力约束 |

## OpenAPI 是什么

要描述接口，不必自己发明格式。市面上已有经过多年打磨的规范，用得最多的是 OpenAPI 规范。

它的定位可以用一句话概括：一种与编程语言和具体实现无关的 RESTful API 描述标准。描述载体可以是 JSON 也可以是 YAML，两者表达力等价，选哪个只看团队习惯。

一份最小可用的描述只需要四个固定字段：

| 字段 | 类型 | 作用 |
|---|---|---|
| `openapi` | 字符串 | 规范版本，例如 `3.1.0` |
| `info` | 字典 | 服务标题、描述、版本等元信息 |
| `servers` | 列表 | 服务的基础地址，可以有多个 |
| `paths` | 字典 | 服务下有哪些路径可请求 |

`info` 里常用的子字段是 `title`、`description`、`version`，还有联系方式之类的可选信息。`servers` 每项至少有个 `url`，也可以带描述和变量。真正的重头在 `paths`。

`paths` 是一个字典，键是路径字符串，值又是一个字典，键是 HTTP 方法，值是这个方法的操作对象。操作对象里最常用的几个字段是 `description`、`operationId`、`parameters`、`requestBody`、`deprecated`。

参数对象描述单个参数，字段比想象中丰富：`name` 是参数名，`in` 是参数位置（`query`、`header`、`path`、`cookie`），`required` 是否必填，`description` 描述，`schema` 里再描述类型和约束。规范还支持 `allowEmptyValue`、`deprecated`、示例值等等。

账本里给了一个完整的天气预报例子，代码节第一段就是它，可以对照着看结构。

从这份 JSON 里，人和程序都能读出同样五件事：服务基础地址是 `https://weather.example.com`；路径是 `/location`；方法是 `get`；有一个参数叫 `location`，位置在 query；该参数必填，类型是字符串。这五件事正好就是发出一次请求所需的全部信息。

这一点值得强调。规范的价值不在于字段多，而在于它把「发一次请求需要什么」拆成了机器可读的结构。人读得懂，程序也读得懂。

## 简化策略

完整规范非常庞大，还有 `links`、`headers`、`mediaType`、`requestBody`、`tags`、`xml`、版权声明等一大堆字段。全量支持既没必要也不现实。

实际需要什么？对于企业现有接口，方法绝大多数是 GET 或 POST，参数位置绝大多数是 query 或 body，鉴权靠请求头。所以只保留最关键的部分就够跑起来。

简化的思路是三层收敛：

- `servers` 数组收敛成单个 `server` 字符串，只保留基础地址
- `info` 收敛成单个 `description` 字符串，工具描述用一句话说清
- `paths` 保留结构，但把参数从嵌套的 `schema.type` 拍平成一层 `type`

第三层最关键。原始规范里参数类型写在 `parameter.schema.type` 里面，简化后直接写成 `parameter.type`，值限定在 `str`、`int`、`float`、`bool` 四种。参数位置也收敛成枚举：`path`、`query`、`header`、`cookie`、`request_body`。

为什么要拍平？因为下一步要把参数转成 Pydantic 模型的字段，字段类型必须是 Python 类型。多一层嵌套只会让转换代码更绕，而信息量并没有增加。

简化后的描述就是前端表单要填的内容：一段 JSON，服务地址一行，路径若干条，每条挂方法和参数。存进数据库，工具就有了。

按这个设计，后续要新增的目录大致是这样，与已有的内置插件目录平级，具体以实际实现为准：

```text
internal/core/tools/
├── builtin_tools/              # 内置插件，平台自持
│   ├── categories/
│   ├── providers/
│   └── entities/
└── api_tools/                  # 本篇设计的 API 插件，用户自持
    ├── __init__.py
    ├── entities/
    │   └── openapi_schema.py   # 简化规范的校验模型
    ├── provider.py             # 由单份 schema 生成的提供商
    └── tool.py                 # 由单条路径生成的工具
```

## API Tool 的形态

有了描述，接下来是把它变成可调用的工具。形态上就是一个类，接收 schema，返回一个 LangChain 工具。

这个工具需要三个能力：知道往哪发请求（基础地址加路径）、知道用什么方法发、知道该带哪些参数。参数从哪来？从 schema 的参数描述里来，转成 `args_schema`，也就是一个 Pydantic 模型。大模型或人工调用时，按这个模型的字段填值。

伪代码层面的骨架就是这样，代码节第二段给出，里面 `xxx` 是占位，表达的意图是：工具类持有 `url` 和 `parameters` 两个属性，执行时按属性拼请求。真正的实现要复杂得多，但形状就是这个形状。

整个运行时链路是：插件描述信息（图标、名称、OpenAPI schema、请求头）一起交给解析程序，解析程序生成工具，工具被调用时按 schema 里的地址、方法、参数发请求。底层只需要 Python 原生的 `requests`，不需要任何额外框架。

```mermaid
flowchart LR
    A[插件描述 icon 名称 schema headers] --> B[解析程序]
    B --> C[服务提供商]
    C --> D[工具一 path 加 method]
    C --> E[工具二 path 加 method]
    D --> F[args_schema 由参数生成]
    E --> G[args_schema 由参数生成]
    F --> H[调用时 requests 发请求]
    G --> H
```

## 四个待解问题

形状清楚了，难点在于从描述到工具的这段转换。有四个问题必须先想清楚，否则实现到一半会推倒重来。

第一个是多路径拆分。一份 schema 的 `paths` 里可能同时有 `/location` 和 `/ip` 两条，它们代表两个不同的接口，应该是两个工具，不是一个。而前面的内置插件体系里，工具是挂在服务提供商下面的。所以合理的映射是把一整份 schema 看成一个服务提供商，`paths` 里的每条路径加方法组合看成一个工具。这样既复用了已有的提供商加工具的模型，也符合直觉：一家公司的接口集合就是一个提供商。

第二个是字典转类。工具的 `name` 和 `description` 都是字符串，直接取即可。但 `args_schema` 必须是 Pydantic 模型类，而 schema 里给的是字典。Pydantic 提供了从字典动态创建模型的能力，用 `create_model` 可以按字段名和类型现造一个类。这一步是把数据变成类型的关键，也是类型校验能生效的前提。

第三个是请求绑定。schema 是死的字典，请求是活的动作。要让不同工具向不同地址发不同请求，就得把 `server` 加 `path` 拼成完整 URL、把方法记下来、把参数按 `in` 字段分派到 query、header 或 body。这部分是把声明式的数据翻译成命令式的调用，是整个方案里代码量最大的地方。

第四个是多用户存储与隔离。平台是多用户的，每个用户可能都有一批自己的 API 插件。数据库里要能存多个用户的多个 schema，并且查询时天然带上用户维度，别人查不到。这决定了表结构里必须有用户标识，而且所有查询都必须以它为前提，不能只在应用层过滤。

这四个问题里，前三个是技术转换，第四个是数据建模。第四个如果一开始没设计好，后面所有查询都要返工，所以它其实最该先想。

```mermaid
flowchart TD
    A[OpenAPI Schema 字典] --> B[多路径拆分 提供商加工具]
    A --> C[参数转 args_schema]
    A --> D[server 加 path 加 method 绑定请求]
    A --> E[按用户存库并隔离]
    B --> F[工具集合]
    C --> F
    D --> F
    E --> F
```

## 代码

第一段是简化前的标准 OpenAPI 描述，一个完整的天气预报接口声明。注意 `parameters` 里的类型写在 `schema.type` 里，这是原规范的结构。

```json
{
  "openapi": "3.1.0",
  "info": {
    "title": "获取天气预报数据",
    "description": "检索某个位置当前的天气预报",
    "version": "v1.0.0"
  },
  "servers": [
    {
      "url": "https://weather.example.com"
    }
  ],
  "paths": {
    "/location": {
      "get": {
        "description": "获取指定位置的天气预报信息",
        "operationId": "GetCurrentWeather",
        "parameters": [
          {
            "name": "location",
            "in": "query",
            "required": true,
            "schema": {
              "type": "string"
            }
          }
        ],
        "deprecated": false
      }
    }
  }
}
```

第二段是 API Tool 的伪代码骨架，说明工具类需要持有 URL 与参数描述，执行体按这两样拼请求。占位符保留原样。

```python
class ApiTool(BaseTool):
    url: xxx
    parameters: xxx

    def __run(self, xxx):
        xxx
```

第三段是简化后规范的结构化校验模型，它把「简化到什么程度」用代码固定了下来：`server` 和 `description` 不能为空，`paths` 必须是字典，每个路径下的方法只接受 `get` 和 `post`，`operationId` 必须全局唯一，参数的五项字段逐个校验类型。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from enum import Enum

from pydantic import BaseModel, Field, field_validator

from internal.exception import ValidateErrorException


class ParameterType(str, Enum):
    """参数支持的类型"""
    STR: str = "str"
    INT: str = "int"
    FLOAT: str = "float"
    BOOL: str = "bool"


ParameterTypeMap = {
    ParameterType.STR: str,
    ParameterType.INT: int,
    ParameterType.FLOAT: float,
    ParameterType.BOOL: bool,
}


class ParameterIn(str, Enum):
    """参数支持存放的位置"""
    PATH: str = "path"
    QUERY: str = "query"
    HEADER: str = "header"
    COOKIE: str = "cookie"
    REQUEST_BODY: str = "request_body"


class OpenAPISchema(BaseModel):
    """OpenAPI规范的数据结构"""
    server: str = Field(default="", validate_default=True, description="工具提供者的服务基础地址")
    description: str = Field(default="", validate_default=True, description="工具提供者的描述信息")
    paths: dict[str, dict] = Field(default_factory=dict, validate_default=True, description="工具提供者的路径参数字典")

    @field_validator("server", mode="before")
    def validate_server(cls, server: str) -> str:
        """校验server数据"""
        if server is None or server == "":
            raise ValidateErrorException("server不能为空且为字符串")
        return server

    @field_validator("description", mode="before")
    def validate_description(cls, description: str) -> str:
        """校验description信息"""
        if description is None or description == "":
            raise ValidateErrorException("description不能为空且为字符串")
        return description

    @field_validator("paths", mode="before")
    def validate_paths(cls, paths: dict[str, dict]) -> dict[str, dict]:
        """校验paths信息，涵盖：方法提取、operationId唯一标识，parameters校验"""
        # 1.paths不能为空且类型为字典
        if not paths or not isinstance(paths, dict):
            raise ValidateErrorException("openapi_schema中的paths不能为空且必须为字典")

        # 2.提取paths里的每一个元素，并获取元素下的get/post方法对应的值
        methods = ["get", "post"]
        interfaces = []
        extra_paths = {}
        for path, path_item in paths.items():
            for method in methods:
                # 3.检测是否存在特定的方法并提取信息
                if method in path_item:
                    interfaces.append({
                        "path": path,
                        "method": method,
                        "operation": path_item[method],
                    })

        # 4.遍历提取到的所有接口并校验信息，涵盖operationId唯一标识，parameters参数
        operation_ids = []
        for interface in interfaces:
            # 5.校验description/operationId/parameters字段
            if not isinstance(interface["operation"].get("description"), str):
                raise ValidateErrorException("description不能为空且为字符串")
            if not isinstance(interface["operation"].get("operationId"), str):
                raise ValidateErrorException("operationId不能为空且为字符串")
            if not isinstance(interface["operation"].get("parameters", []), list):
                raise ValidateErrorException("parameters必须是列表或者为空")

            # 6.检测operationId是否是唯一的
            if interface["operation"]["operationId"] in operation_ids:
                raise ValidateErrorException(f"operationId必须唯一，{interface['operation']['operationId']}出现重复")
            operation_ids.append(interface["operation"]["operationId"])

            # 7.校验parameters参数格式是否正确
            for parameter in interface["operation"].get("parameters", []):
                # 8.校验name/in/description/required/type参数是否存在，并且类型正确
                if not isinstance(parameter.get("name"), str):
                    raise ValidateErrorException("parameter.name参数必须为字符串且不为空")
                if not isinstance(parameter.get("description"), str):
                    raise ValidateErrorException("parameter.description参数必须为字符串且不为空")
                if not isinstance(parameter.get("required"), bool):
                    raise ValidateErrorException("parameter.required参数必须为布尔值且不为空")
                if (
                        not isinstance(parameter.get("in"), str)
                        or parameter.get("in") not in ParameterIn.__members__.values()
                ):
                    raise ValidateErrorException(
                        f"parameter.in参数必须为{'/'.join([item.value for item in ParameterIn])}"
                    )
                if (
                        not isinstance(parameter.get("type"), str)
                        or parameter.get("type") not in ParameterType.__members__.values()
                ):
                    raise ValidateErrorException(
                        f"parameter.type参数必须为{'/'.join([item.value for item in ParameterType])}"
                    )

            # 9.组装数据并更新
            extra_paths[interface["path"]] = {
                interface["method"]: {
                    "description": interface["operation"]["description"],
                    "operationId": interface["operation"]["operationId"],
                    "parameters": [{
                        "name": parameter.get("name"),
                        "in": parameter.get("in"),
                        "description": parameter.get("description"),
                        "required": parameter.get("required"),
                        "type": parameter.get("type"),
                    } for parameter in interface["operation"].get("parameters", [])]
                }
            }

        return extra_paths
```

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| Pydantic | `BaseModel` | 字段声明加 `Field` 描述 | 可校验的数据模型 |
| Pydantic | `Field(default="", validate_default=True)` | `validate_default` 让默认值也走校验 | 字段定义 |
| Pydantic | `field_validator` | `mode="before"` 在类型转换前介入 | 校验装饰器 |
| Pydantic | `create_model` | 按字段名与类型动态创建模型类 | 模型类，可用于 `args_schema` |
| 标准库 | `Enum` | 用 `str` 混入让枚举值与字符串可直接比较 | 枚举类 |
| requests | `requests.get` / `requests.post` | 传 URL 与 `params`、`json`、`headers` | 响应对象 |
| LangChain | `BaseTool` | 子类需实现 `_run`，可挂 `args_schema` | 工具实例 |

## Demo 示例

本地把项目拉起来验证后续实现：

```bash
pip install -r requirements.txt
python app/http/app.py
```

运行说明：先装依赖，再启动 Flask 应用。这一讲是设计课，没有新的可调用接口，启动只是为了确认环境可用，下一讲才会真正落地转换程序。

账本里还有一份环境变量配置块，包含 `FLASK_ENV`、`SQLALCHEMY_DATABASE_URI`、`qianfan_ak` 等键，属于应用部署的通用配置，与本篇设计内容无直接关系，且在多个讲次被重复串入，本篇不搬运，实际配置以项目根目录的示例环境文件为准。另有异常包的导出文件，作用是集中暴露六个异常类，属工程细节，不单独搬运。

读上面那段校验模型时要注意三处与完整实现的差距，账本按原样保留，以实际实现与官方文档为准：

- `ParameterType` 与 `ParameterIn` 用 `str` 混入枚举，枚举成员声明成 `STR: str = "str"` 这样的形式，成员值仍是字符串，可以直接参与 `in` 判断
- `paths` 的校验函数在读参数时取的是 `parameter.get("type")`，也就是说它假设输入已经是简化后的扁平结构，不是原始 OpenAPI 的 `schema.type` 嵌套写法
- 组装结果时按路径写入 `extra_paths[path]`，如果同一路径下同时有 `get` 和 `post`，后写入的会覆盖先写入的，真实实现需要按方法分开存

最后一条是这类转换代码最容易埋的坑：路径和方法是两个维度，只用路径做键就会互相覆盖。

技术点收一下：这一篇没有新算法，全部是结构设计。把接口变成数据，需要一份表达能力够用的规范、一层把规范转成类型的转换、一层把类型转成请求的执行，以及一层按用户隔离的存储。

## 面试可能被问到的问题

**为什么内置插件不适合接入企业现有 API？**

三个原因叠加。成本上，一个接口一份代码加一份 YAML，新增就要发版重启，边际成本不下降。能力上，几乎所有企业接口都是 GET 或 POST 加 query 或 body，代码九成重复，写完一堆才发现只有 URL 不同。权限上，内置插件是全局的，所有用户都能看到和调用，等于把别人的接口地址暴露在公共广场上。

**OpenAPI 规范的本质是什么？**

它是一种语言无关的 RESTful 接口描述标准，用 JSON 或 YAML 表达。本质是把「发一次请求需要知道什么」结构化：地址在哪、路径是什么、方法是什么、有哪些参数、参数在哪、是否必填、什么类型。人读得懂，程序也读得懂，所以能同时充当文档和配置。

**一份最小可用的 OpenAPI 描述需要哪几个字段？**

四个：`openapi` 声明版本，`info` 描述服务元信息，`servers` 给基础地址，`paths` 列出可请求的路径与方法。前三个提供上下文，`paths` 提供真正的调用信息。缺了 `paths` 就无法发起任何请求，缺了 `servers` 就不知道往哪发。

**为什么要把标准规范简化？简化掉了什么？**

因为完整规范有大量字段在实际调用中根本用不到，比如 `links`、`xml`、`callbacks`、版权声明。全量支持会让校验和转换代码膨胀数倍。简化保留了三个核心：单个 `server` 地址、单个 `description`、结构化的 `paths`，并把参数类型从嵌套的 `schema.type` 拍平成一层 `type`，把类型收敛到四种基础类型。

**参数类型为什么要拍平？**

因为下一步要把参数转成 Pydantic 模型字段，字段类型必须是 Python 类型对象。原始规范里类型藏在 `parameter.schema.type` 里，还可能带 `format`、`enum`、`minimum` 等约束，多一层嵌套只会让转换代码更绕而信息量不增。拍平后一眼能看出参数名、位置、是否必填、类型，转换就是一次直接的字典遍历。

**参数位置枚举为什么只留五个值？**

因为 HTTP 请求携带数据的实际位置就这几个：路径、查询串、请求头、Cookie、请求体。少一个就有一类接口描述不了，比如只支持 query 就描述不了 POST JSON 的接口。多一个则是臆造，规范里也没有对应位置，执行时无处安放。

**一份 schema 里有多个 paths，应该映射成几个工具？**

映射成多个工具，一整份 schema 映射成一个服务提供商。因为每条路径加方法的组合都是一个独立可调用的接口，语义上就是一个工具。合并成一个工具会让参数表混乱，大模型也无法区分该调哪个接口。按提供商加工具的两层结构映射，正好复用已有的插件体系。

**字典怎么变成 args_schema 要求的 Pydantic 模型类？**

用 Pydantic 的 `create_model` 动态创建。它接受模型名和字段定义，字段定义是字段名到类型与默认值的映射，返回一个真正的模型类，可以赋给工具的 `args_schema`。这一步是把运行时数据变成运行时类型，也是参数校验和模型生成参数能生效的前提。

**怎么保证不同工具向不同地址发请求？**

在生成工具时把 `server` 和 `path` 拼成完整 URL 存进工具实例，方法也一并存下。执行时按存下的方法和 URL 发请求，参数按 `in` 字段分派：`query` 进 `params`，`header` 进 `headers`，`request_body` 进 `json`。声明式的数据在这一步被翻译成命令式的调用。

**operationId 为什么必须唯一？**

因为它是工具的标识。工具名、数据库里的记录、前端展示都靠它区分。如果两份接口用同一个 `operationId`，生成工具时就会撞名，调用时无法确定该执行哪一个。规范里它本来就是设计为唯一标识的，校验时必须显式检查重复。

**按路径作为键组装结果会有什么问题？**

同一路径下可能有多个方法，比如既有 `get` 又有 `post`，用路径做键会让后写入的覆盖先写入的，工具集合里就少一个。正确做法是把路径和方法组成复合键，或者把值做成以方法为键的字典。这类维度压缩错误在多维数据转换里非常常见。

**多用户场景下存储设计要注意什么？**

表结构必须带用户标识，并且所有查询都以它为前提条件，不能只在应用层过滤。接口层也要做归属校验，防止有人拿别人的工具 ID 直接调用。隔离要做在数据访问的最底层，因为在应用层散落判断，总会漏掉某条查询路径。

**为什么这一步只做校验不做执行？**

因为校验决定了什么数据是合法的，这是所有后续逻辑的前提。如果先把执行写完再回头补校验，会发现执行代码里到处要防御非法数据，逻辑被切得很碎。先把 schema 的合法边界用模型钉死，执行层就可以假定输入一定合法，代码会干净很多。

**这个方案相比内置插件，能力上有什么损失？**

损失的是任意逻辑的表达能力。内置插件是代码，可以处理签名、重试、分页、复杂响应解析、多步调用。规范驱动只描述单次 HTTP 请求，遇到需要拼接多次请求或者按响应内容决定下一步的接口就无能为力。所以两者不是替代关系，规范驱动覆盖八成标准接口，剩下两成仍然要写代码。

**如果企业接口需要鉴权，这个方案怎么支持？**

把鉴权信息作为插件描述的一部分随 schema 一起传入，通常是请求头。生成工具时把这些头原样带上，每次请求都附带。密钥类信息必须加密存储，并且只在执行时解密、不回传给前端。这也是为什么插件描述里除了 schema 还要单独存一份请求头的原因。

## 参考文档

- [OpenAPI Specification](https://spec.openapis.org/oas/latest.html)：本篇解读的 `openapi`、`info`、`servers`、`paths` 四个字段与参数对象的官方定义
- [Pydantic Models](https://docs.pydantic.dev/latest/concepts/models/)：`Field`、`validate_default` 与动态模型的用法
- [Pydantic Validators](https://docs.pydantic.dev/latest/concepts/validators/)：`field_validator` 的 `mode` 参数与执行时机

## 总结

本篇围绕 OpenAPI 规范与 API 插件的设计思路，要点如下。

- **内置插件的天花板在成本结构**：一接口一份代码加 YAML、新增即发版重启、代码高度重复，且只能由程序员操作，违背可视化编排的产品方向。
- **规范驱动的核心是接口即数据**：一段程序应对任意接口，换描述就换工具，描述可以存库，新增插件不需要发版。
- **OpenAPI 是语言无关的描述标准**：JSON 或 YAML 皆可，最小可用只需 `openapi`、`info`、`servers`、`paths` 四个字段。
- **五件事决定一次请求**：基础地址、路径、方法、参数位置、是否必填与类型，规范把这五件事拆成机器可读的结构。
- **简化到能跑为止**：`servers` 收敛成单字符串、`info` 收敛成一句描述、参数类型从 `schema.type` 拍平成一层 `type`，类型只留四种基础类型。
- **映射关系定死两层结构**：一份 schema 是一个服务提供商，每条路径加方法是一个工具，正好复用既有的提供商加工具模型。
- **四个问题要先想清楚**：多路径拆分、字典转 `args_schema`、请求绑定、多用户存储隔离，其中存储隔离最该先设计，因为它决定所有查询的形态。

相关度：100%。是否需要继续：否。代码是否可运行：否。
