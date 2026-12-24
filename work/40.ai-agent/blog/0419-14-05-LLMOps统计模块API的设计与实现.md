---
title: "AI Agent全面进阶: LLMOps统计模块API的设计与实现"
date: 2026-11-17 02:48:00
categories: [AI Agent全栈开发, 统计模块开发-快速了解成本与使用信息]
tags: [LLMOps, AnalysisService, 依赖注入, Redis缓存, 环比计算, 趋势分析, SQLAlchemy, Flask]
---

# AI Agent全面进阶: LLMOps统计模块API的设计与实现

上一讲把统计面板的接口契约写清楚了：一条 GET 接口，响应体里是五个概览指标字典加四组趋势字典。更靠前的一讲则补齐了 token 与价格字段的落库链路，让消息表和智能体推理表里真正有了可统计的数据。本讲把这两件事合起来，落到一段可运行的代码上：用 `analysis_service.py` 实现 `get_app_analysis`，把取数、指标计算、环比、趋势与缓存串成一条完整链路。核心结论是统计服务的复杂度几乎全部来自口径而非算法，四个纯函数加一个编排方法就足以支撑整个面板。

## 纲要

- 从接口契约到服务实现的边界划分
- 处理器的接线方式与路由注册
- 依赖注入驱动的服务骨架
- 时间窗口的对齐方式与缓存键设计
- 窄列投影的取数查询
- 五个概览指标的口径与判零
- 环比的相邻周期对比
- 趋势的逐日切分与时间戳横轴
- 讲解片段与完整实现的差异
- 模型层依赖与运行前置

## 从接口契约到服务实现的边界

前一讲定下的响应结构是：顶层平铺九个键，其中五个是概览指标键，每个的值是只含 `data` 与 `pop` 两个成员的字典；另外四个是概览指标名加 `_trend` 后缀的键，每个的值是只含 `x_axis` 与 `y_axis` 两个成员的字典。数据结构定下来之后，实现要回答的就不是"返回什么字段"，而是"每个字段按什么口径算出来"。

实现落在三层上，职责边界如下。

| 层次 | 载体 | 职责 | 不负责 |
|---|---|---|---|
| 协议层 | `internal/handler/analysis_handle.py` | 解析路径参数、取出当前登录账号、调用服务、用统一响应结构包装 | 任何指标算术 |
| 业务层 | `internal/service/analysis_service.py` | 权限校验、时间窗口切分、取数、指标计算、环比、趋势、缓存 | HTTP 细节 |
| 模型层 | `internal/model/` | 账号、应用、消息的实体定义与关系 | 聚合与统计 |

分层的好处在调试时最明显。接口返回的数字不对时，可以先看协议层有没有把 `app_id` 和账号传对，再看业务层的窗口切分对不对，最后才怀疑数据库里的数据本身。把算术集中在业务层还有一个附带好处：这套算术不依赖 Flask 上下文，理论上可以直接写成单元测试跑在服务对象上。

统计服务的整体主线如下。

```mermaid
flowchart TD
    C["GET /analysis/{app_id}"] --> H["analysis_handle.get_app_analysis"]
    H --> S["AnalysisService.get_app_analysis"]
    S --> P["app_service.get_app 校验归属"]
    S --> K{"Redis 命中当天缓存"}
    K -->|"命中"| R["返回反序列化后的分析字典"]
    K -->|"未命中"| Q["取两个窗口的消息行"]
    Q --> I["两个窗口各算一遍概览指标"]
    I --> POP["环比：当期对相邻周期"]
    I --> TR["七日趋势：逐日切分"]
    POP --> AS["组装分析字典"]
    TR --> AS
    AS --> W["setex 写缓存 过期 24 小时"]
    W --> R
```

这条链路上真正有难度的只有三处：窗口怎么切、指标怎么算、缓存怎么兜。其余都是常规的胶水代码。

## 处理器的接线方式与路由注册

处理器文件叫 `analysis_handle.py`，放在工程既有的 handler 目录下。它用 `@dataclass` 与 `@inject` 装饰，声明一个接收 `app_id: UUID` 的方法 `get_app_analysis`，注释写明"根据传递的应用 id 获取应用的统计信息"。方法体本身只有一次服务调用。

路由注册写在路由文件的末尾，属于接口文档里的第十四条应用统计模块。路径是 `/analysis/<uuid:app_id>`，方法 GET，视图函数指向上面那个处理器的 `get_app_analysis`。把路径参数直接声明成 UUID 类型，非法格式的标识会在进入业务层之前就被框架挡掉，比在服务里手动解析字符串更省事。

处理器拿到 `app_id` 之后还要拿到当前登录账号，从 `flask_login` 的 `current_user` 取。这里是整条链路上的安全边界：服务方法 `get_app_analysis` 的签名里同时有 `app_id` 与 `account` 两个参数，缺了账号就没法判断应用归属。协议层负责把身份传下去，业务层负责判断这个身份能不能看这个应用的数据。

服务返回的是一个字典，处理器用统一的 `success` 包装成响应信封再交给框架序列化。序列化这一步也刻意留在协议层：业务层返回的是 Python 原生类型，不认识 `Response` 对象，也不认识 HTTP 状态码。

## 依赖注入驱动的服务骨架

服务类继承工程里的 `BaseService`，用 `@inject` 加 `@dataclass` 两个装饰器声明三个依赖。

```python
from injector import inject
from pkg.sqlalchemy import SQLAlchemy
from .app_service import AppService
from .base_service import BaseService
from redis import Redis

@inject
@dataclass
class AnalysisService(BaseService):
    db: SQLAlchemy
    redis_client: Redis
    app_service: AppService
```

三个依赖分别是数据库句柄、Redis 客户端与应用服务。数据库句柄的类型是工程自封装的 `SQLAlchemy`，Redis 客户端用官方 `redis` 包导出的 `Redis`，应用服务则是同目录下的 `AppService`。

| 依赖 | 类型 | 在统计服务里的用途 |
|---|---|---|
| `db` | `SQLAlchemy` | 查询消息表 |
| `redis_client` | `Redis` | 读写按天缓存 |
| `app_service` | `AppService` | 校验应用存在性与归属 |

用依赖注入而不是在 `__init__` 里自己 new 连接，好处集中在三点。第一，服务类的构造函数是空的，实例化时不需要知道数据库地址和 Redis 地址，这些由容器在启动时注入。第二，测试时可以把 `redis_client` 换成内存实现，把 `db` 换成假会话，不需要改服务类本身。第三，连接的生命周期归容器管，一个请求内多次调用服务拿到的是同一个客户端，不会每次查询都新建连接。

`@inject` 与 `@dataclass` 的顺序也有讲究。`@dataclass` 负责把类里的注解变成带注解的字段，`@inject` 负责把这些字段的类型作为注入依据。装饰器自下而上生效，所以 `@inject` 写在 `@dataclass` 上面时，注入器看到的是 dataclass 处理之后的类。

## 时间窗口的对齐方式与缓存键设计

窗口计算在 `get_app_analysis` 的开头完成，一共四个时间点。

```python
def get_app_analysis(self, app_id: UUID, account: Account):
    # 1. 获取应用权限
    app = self.app_service.get_app(app_id, account)

    # 2. 计算时间范围
    today = datetime.now()
    today_midnight = datetime.combine(today, time.min)
    seven_days_ago = today_midnight - timedelta(days=7)
    fourteen_days_ago = today_midnight - timedelta(days=14)

    # 3. 计算缓存键
    cache_key = f"{today.strftime('%Y_%m_%d')}:{str(app_id)}"

    # 4. 从缓存中读取
    try:
        if self.redis_client.exists(cache_key):
            app_analysis = self.redis_client.get(cache_key)
            return json.loads(app_analysis)
    except Exception:
        pass  # 错误不处理，重算

    # 5. 查询消息数据
    seven_days_messages = self.get_messages_by_time_range(app, seven_days_ago, today_midnight)
    fourteen_days_messages = self.get_messages_by_time_range(app, fourteen_days_ago, today_midnight)

    # 6. 计算指标
    seven_overview_indicators = self.calculate_overview_indicators_by_messages(seven_days_messages)
    fourteen_overview_indicators = self.calculate_overview_indicators_by_messages(fourteen_days_messages)

    # 7. 计算环比增长
    trend = self.calculate_pop_by_overview_indicators(seven_overview_indicators, fourteen_overview_indicators)

    # 8. 计算趋势
    trend = self.calculate_trend_by_messages(seven_days_messages, fourteen_days_messages, 7)

    # 9. 组装返回数据
    app_analysis = {
        "data": seven_overview_indicators,
        "pop": pop,
        "trend": trend
    }

    # 10. 写入缓存
    self.redis_client.setex(cache_key, 24 * 60 * 60, json.dumps(app_analysis))

    return app_analysis
```

第一行取当前时间 `today`，第二行把当前日期与当天的最小时间合并，得到 `today_midnight`，也就是今天零点。第三行减七天得到 `seven_days_ago`，第四行减十四天得到 `fourteen_days_ago`。

对齐到零点而不是直接用 `datetime.now()`，是这套统计口径的地基。原因有两个。一是环比要求两个周期等长且相邻，如果窗口右端跟着当前时刻走，同一天里十点调用和十一点调用得到的窗口长度就不一样，环比的分母跟着变，没法比较。二是趋势要按自然日切片，一天必须是零点到零点的一个完整区间，右端随时刻漂移会导致当天那一段永远算不满。

| 时间点 | 含义 | 参与计算的窗口 |
|---|---|---|
| `today_midnight` | 今天零点 | 两个窗口的公共右端 |
| `seven_days_ago` | 七天前零点 | 当前周期的左端，也是环比基准窗口的右端 |
| `fourteen_days_ago` | 十四天前零点 | 环比基准窗口的左端 |

多取一个十四天前的时间点，正是为了算环比。环比是当前周期与紧邻的上一个等长周期之比，也就是七天前到今天这一段，对比七天前到十四天前那一段。两段窗口等长且首尾相接，共享 `seven_days_ago` 这个边界点，所以查询时可以写成左闭右开的区间，前一段的右端与后一段的左端取同一时刻，不重不漏。

缓存键由日期和应用标识拼成，格式是 `年_月_日:应用标识`，例如 `2026_12_10:0a2f...`。日期进键的作用是让缓存天然按天失效：过了零点，键名变了，旧数据自然不再被命中，即使还没到过期时间。

读缓存的逻辑放在 try 块里，先用 `exists` 判断存在性，存在就取出值并反序列化返回。except 分支里只有一个 `pass`，注释写明"错误不处理，重算"。这是一个明确的降级选择：缓存不可用时，接口退化成全量实时计算，结果依然正确，只是慢一点。如果这里把异常抛出去，Redis 一抖动整个统计面板就不可用，而这份数据本来就能实时算出来，不值得为缓存可用性牺牲接口可用性。

## 取数：窄列投影与答案非空过滤

取数由 `get_messages_by_time_range` 完成，签名是应用对象、开始时间、结束时间，返回消息行列表。查询本身有两层讲究。

第一层是列投影。消息表字段很多，而统计只需要其中七列，所以用 `with_entities` 显式列出需要的字段，而不是把整个实体查出来。取哪七列是：消息标识、会话标识、创建者、响应耗时、总 token 数、总价格、创建时间。指标计算用到的每一个量都能在这七列里找到，没有多余列被拉进内存。

第二层是过滤条件，一共四个：应用标识匹配、创建时间大于等于开始时间、创建时间小于结束时间、答案非空。

时间条件是左闭右开的区间 `[start_at, end_at)`。写成左闭右开而不是两端都闭有一个具体好处：相邻的两个窗口拼接时不会重复也不会漏。一条恰好落在零点整的消息，它属于前一天的窗口而不属于后一天的，边界只有一个归属方。

答案非空这一条最容易被忽略。消息表里同时保存用户提问与 AI 回答两类记录，统计的是完成了一次有效交互的消息。如果不加上这条过滤，一次一问一答会被算成两条消息，全部会话数直接翻倍，后面的平均会话互动数也跟着偏。

查询返回的不是完整的 ORM 实体，而是投影出来的行对象。行对象按列名支持属性访问，所以后面写 `message.latency`、`message.total_token_count` 这样的代码不需要额外解包。这也是必须使用 `with_entities` 的另一个原因：如果返回完整实体，属性访问成立但每次访问都会触发一次惰性加载，把省下来的 IO 又还回去。

## 五个概览指标的口径

概览指标由一个类方法计算，入参是消息行列表，返回一个字典。

```python
@classmethod
def calculate_overview_indicators_by_messages(cls, messages: list[Message]) -> dict[str, Any]:
    total_messages = len(messages)
    active_accounts = len(set(message.app_id for message in messages))
    conversation_count = len([m for m in messages if m.message_conversation_id])
    avg_of_conversation_messages = conversation_count / active_accounts if active_accounts > 0 else 0
    token_output_rate = sum(m.message_token_count for m in messages) / total_messages if total_messages > 0 else 0
    cost_consumption = sum(m.message_cost for m in messages) / total_messages if total_messages > 0 else 0

    return {
        "total_messages": total_messages,
        "active_accounts": active_accounts,
        "avg_of_conversation_messages": avg_of_conversation_messages,
        "token_output_rate": token_output_rate,
        "cost_consumption": cost_consumption
    }
```

这个片段是讲解用的简化版，完整实现的口径与之有出入，后文会逐条对照。这里先讲清楚五个指标各自的业务含义。

| 指标键 | 含义 | 计算方式 | 除零保护 |
|---|---|---|---|
| `total_messages` | 全部会话数 | 消息条数 | 不涉及除法 |
| `active_accounts` | 激活用户数 | 发起者去重计数 | 不涉及除法 |
| `avg_of_conversation_messages` | 平均会话互动数 | 消息条数除以会话数 | 会话数为零时取零 |
| `token_output_rate` | 文本输出速度 | 总 token 数除以总耗时 | 总耗时为零时取零 |
| `cost_consumption` | 费用消耗 | 总价格求和 | 不涉及除法 |

两个除法型指标都必须判零，这不是防御性编程的洁癖。新应用刚接入还没有任何有效对话时，会话数就是零，除法会直接抛异常，接口返回 500。这是这条接口上线后最先会被触发的路径，必须在指标函数内部就处理好，而不是指望调用方先过滤一遍空数据。

输出速度的分母是所有消息的耗时之和，分子是所有消息的 token 数之和，两个都是先求和再相除。写成"平均每条消息的 token 数除以平均每条消息的耗时"在数值上等价，但后者的写法要求每条消息的耗时都非零，遇到耗时为零的记录就会出错。

费用消耗是直接求和，没有除法。这里有一个实现细节容易漏：小数型结果在返回前统一用 `float` 强制转换。原因是 Python 在除法结果极小时会得到科学计数法表示，直接返回给前端会变成字符串形态，展示层拿到的是一个没法直接参与运算的字符串。显式转成 float 之后，JSON 序列化得到的是规整的小数表示。

## 环比：相邻周期的相对变化

环比由另一个类方法计算，入参是当期指标字典与上一周期指标字典。

```python
def calculate_pop_by_overview_indicators(
    self, current_data: dict[str, Any], previous_data: dict[str, Any]
) -> dict[str, Any]:
    pop = {}
    fields = [
        "total_messages",
        "active_accounts",
        "avg_of_conversation_messages",
        "token_output_rate",
        "cost_consumption"
    ]
    for field in fields:
        current_value = current_data.get(field, 0)
        previous_value = previous_data.get(field, 0)
        if previous_value == 0:
            pop[field] = 0
        else:
            pop[field] = (current_value - previous_value) / previous_value * 100
    return pop
```

实现方式是遍历固定的五个字段名，从两个字典里各取一次当前值与上期值，然后做差再除以上期值。上期值为零时直接写零，不做除法。

上期为零有两种来源：上一周期根本没有数据，或者上一周期有数据但该指标算出来是零。两种情况环比都无法定义，统一写零是把这两种"不可计算"折叠成同一个中性值。零在前端有两种可能的解释，"没有变化"和"无法计算"，这也是前一讲在接口文档里专门写明这条口径的原因。

**符号基础**

本讲涉及的符号集中定义如下，后面所有公式都基于这套记号。

- `M_c` 是当前周期的消息集合，即创建时间落在 `[七天前零点, 今天零点)` 这一段内的消息行。
- `M_p` 是上一周期的消息集合，即 `[十四天前零点, 七天前零点)` 这一段内的消息行。
- `N_msg` 是 `M_c` 的元素个数，也就是消息条数。
- `N_conv` 是 `M_c` 中去重之后的会话标识个数，也就是会话数。
- `N_user` 是 `M_c` 中去重之后的发起者标识个数，也就是激活用户数。
- `K` 是 `M_c` 中所有消息的总 token 数之和。
- `T` 是 `M_c` 中所有消息的响应耗时之和。
- `C` 是 `M_c` 中所有消息的总价格之和。
- `cur` 与 `prev` 是同一个指标函数分别作用在 `M_c` 与 `M_p` 上的取值。

| 公式 | 表达式 | 零值语义 |
|---|---|---|
| 全部会话数 | `$N_msg$` | 恒为整数，无除零问题 |
| 激活用户数 | `$N_user$` | 恒为整数，无除零问题 |
| 平均会话互动数 | `$N_msg / N_conv$` | `N_conv` 为零时取零 |
| 文本输出速度 | `$K / T$` | `T` 为零时取零 |
| 费用消耗 | `$C$` | 恒为非负数 |
| 环比 | `$(cur - prev) / prev$` | `prev` 为零时取零 |

这里要标出一处片段与完整实现的差异：片段里环比最后乘了 100，完整实现里没有乘。前者输出的是百分数，后者输出的是比值，例如 0.25 与 25 的区别。这不是笔误，而是两套不同的展示约定。接口契约里写的是相对变化量，实现以完整文件为准，前端如果按百分比渲染需要自己乘 100。跨讲沟通时这一点必须说清，否则同一个字段在文档、接口和页面上会呈现三个不同的量级。

## 趋势：逐日切分与时间戳横轴

趋势由第三个类方法计算，签名是结束时间、回退天数与消息行列表。它与概览指标的关系是：概览是七天窗口的聚合，趋势是同七天窗口的逐日拆分。

方法内部先把结束时间重新折算成当天零点，然后准备四个趋势字典，分别对应全部会话数、激活用户数、平均会话互动数与费用消耗，每个字典预置两个空列表 `x_axis` 与 `y_axis`。文本输出速度没有趋势视图，这个集合与五个概览指标并不是一一对应。

随后按天循环。循环变量从零到 `days_ago` 减一，每个迭代计算出一对边界：起点是结束时间减去 `days_ago - day` 天，终点是再往后推一天。因为 `day` 递增而回退天数递减，实际的区间是从最远的一天逐步推向最近的一天，横轴的时间戳因此是递增的。音频讲解里"时间是从小到大的，所以要倒序算"说的就是这件事。

```mermaid
flowchart LR
    D0["day 0 区间 (零点减 7 天, 零点减 6 天)"] --> D1["day 1 区间 (零点减 6 天, 零点减 5 天)"]
    D1 --> D2["day 2 区间 (零点减 5 天, 零点减 4 天)"]
    D2 --> D3["day 3 ..."] --> D6["day 6 区间 (零点减 1 天, 零点)"]
```

每个指标在区间内的取值方式与概览一致：会话数是落在区间内的消息计数，激活用户数是落在区间内的发起者去重计数，平均会话互动数是区间内消息数除以区间内会话数，费用消耗是区间内价格求和。区别在于这里每个指标都要独立地对整个消息列表做一次筛选，七天乘四个指标就是二十八次遍历。

横轴放的是每个区间起点的秒级时间戳，取整后追加到 `x_axis`；纵轴放的是该区间的指标值，追加到 `y_axis`。两个列表长度相同且一一对应，前端图表组件可以直接按位置配对。

放起点而不是终点是有讲究的。统计窗口是左闭右开区间，一个数据点代表"从该时间戳起的那一天"。把终点写进横轴，前端把时间戳格式化成日期时会显示成次日，整条曲线错位一天。

## 完整实现与讲解片段的差异

上面三段片段是逐行讲解时用到的简化版本，账本里还有一份完整的 `analysis_service.py`，是项目里真正生效的那份。两者在若干处口径不同，实现以完整文件为准。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
import json
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Any
from uuid import UUID

from injector import inject
from redis import Redis

from internal.model import Account, App, Message
from pkg.sqlalchemy import SQLAlchemy
from .app_service import AppService
from .base_service import BaseService


@inject
@dataclass
class AnalysisService(BaseService):
    """统计分析服务"""
    db: SQLAlchemy
    redis_client: Redis
    app_service: AppService

    def get_app_analysis(self, app_id: UUID, account: Account) -> dict[str, Any]:
        """根据传递的应用id+账号获取指定应用的分析信息"""
        # 1.根据传递的应用id获取应用信息并校验权限
        app = self.app_service.get_app(app_id, account)

        # 2.获取当前时间、午夜时间、7天前时间、14天前的时间
        today = datetime.now()
        today_midnight = datetime.combine(today, datetime.min.time())
        seven_days_ago = today_midnight - timedelta(days=7)
        fourteen_days_ago = today_midnight - timedelta(days=14)

        # 3.计算统计分析数据的缓存键
        cache_key = f"{today.strftime('%Y_%m_%d')}:{str(app.id)}"

        # 4.从缓存中获取指定的结果，如果存在则直接返回
        try:
            if self.redis_client.exists(cache_key):
                # 5.解析数据并将数据返回
                app_analysis = self.redis_client.get(cache_key)
                return json.loads(app_analysis)
        except Exception:
            # 6.如果出错则什么都不处理，重新计算数据并更新缓存
            pass

        # 7.查询消息表最近7天，以及最近14-7天的数据（数据要求答案非空、并且只要需要计算的数据）
        seven_days_messages = self.get_messages_by_time_range(app, seven_days_ago, today_midnight)
        fourteen_days_messages = self.get_messages_by_time_range(app, fourteen_days_ago, seven_days_ago)

        # 8.计算5个概念指标，涵盖：全部会话数、激活用户数、平均会话互动数、Token输出速度、费用消耗
        seven_overview_indicators = self.calculate_overview_indicators_by_messages(seven_days_messages)
        fourteen_overview_indicators = self.calculate_overview_indicators_by_messages(fourteen_days_messages)

        # 9.统计环比数据
        pop = self.calculate_pop_by_overview_indicators(seven_overview_indicators, fourteen_overview_indicators)

        # 10.计算4个指标对应的趋势
        trend = self.calculate_trend_by_messages(today_midnight, 7, seven_days_messages)

        # 11.定义5个指标字段名称
        fields = [
            "total_messages", "active_accounts", "avg_of_conversation_messages",
            "token_output_rate", "cost_consumption",
        ]

        # 12.构建应用分析字典
        app_analysis = {
            **trend,
            **{
                field: {
                    "data": seven_overview_indicators.get(field),
                    "pop": pop.get(field),
                } for field in fields
            }
        }

        # 13.将数据存储到redis缓存中，并设置过期时间为1天
        self.redis_client.setex(cache_key, 24 * 60 * 60, json.dumps(app_analysis))

        return app_analysis

    def get_messages_by_time_range(self, app: App, start_at: datetime, end_at: datetime) -> list[Message]:
        """根据传递的时间段获取指定应用的消息会话数据"""
        return self.db.session.query(Message).with_entities(
            Message.id, Message.conversation_id, Message.created_by,
            Message.latency, Message.total_token_count, Message.total_price,
            Message.created_at,
        ).filter(
            Message.app_id == app.id,
            Message.created_at >= start_at,
            Message.created_at < end_at,
            Message.answer != "",
        ).all()

    @classmethod
    def calculate_overview_indicators_by_messages(cls, messages: list[Message]) -> dict[str, Any]:
        """根据传递的消息列表计算概览指标，涵盖全部会话数、激活用户数、平均会话互动数、Token输出速度、费用消耗"""
        # 1.计算全部会话数，使用消息总数来计算
        total_messages = len(messages)

        # 2.计算激活用户数，使用唯一用户数判断
        active_accounts = len({message.created_by for message in messages})

        # 3.平均会话互动数，使用消息总数/会话总数，涉及除法要做/0判断
        avg_of_conversation_messages = 0
        conversation_count = len({message.conversation_id for message in messages})
        if conversation_count != 0:
            avg_of_conversation_messages = total_messages / conversation_count

        # 4.Token输出速度，使用总token数/总耗时，涉及除法要做/0判断
        token_output_rate = 0
        latency_sum = sum(message.latency for message in messages)
        if latency_sum != 0:
            token_output_rate = sum(message.total_token_count for message in messages) / latency_sum

        # 5.计算费用消耗，使用总花费进行求和
        cost_consumption = sum(message.total_price for message in messages)

        # 6.返回数据，并且对于小数型数据，如果数值过小，需要转换成float，避免Python使用科学计数法进行展示
        return {
            "total_messages": total_messages,
            "active_accounts": active_accounts,
            "avg_of_conversation_messages": float(avg_of_conversation_messages),
            "token_output_rate": float(token_output_rate),
            "cost_consumption": float(cost_consumption),
        }

    @classmethod
    def calculate_pop_by_overview_indicators(
            cls, current_data: dict[str, Any], previous_data: dict[str, Any]
    ) -> dict[str, Any]:
        """根据传递的当前数据+相邻时期的数据计算环比增长"""
        # 1.初始化环比字典
        pop = {}

        # 2.定义需要计算环比的字段
        fields = [
            "total_messages", "active_accounts", "avg_of_conversation_messages",
            "token_output_rate", "cost_consumption",
        ]

        # 3.循环遍历字段计算环比增长
        for field in fields:
            current_value = current_data.get(field)
            previous_value = previous_data.get(field)

            # 4.确保上一时期的数据不为0，避免/0错误
            if previous_value != 0:
                pop[field] = (current_value - previous_value) / previous_value
            else:
                # 5.如果前一期数据为0，则直接设置环比为0
                pop[field] = 0

        return pop

    @classmethod
    def calculate_trend_by_messages(
            cls, end_at: datetime, days_ago: int, messages: list[Message],
    ) -> dict[str, Any]:
        """根据传递的结束时间、回退天数、消息列表计算对应指标的趋势数据"""
        # 1.重新计算end_at为午夜时间
        end_at = datetime.combine(end_at, datetime.min.time())

        # 2.定义初始数据
        total_messages_trend = {"x_axis": [], "y_axis": []}
        active_accounts_trend = {"x_axis": [], "y_axis": []}
        avg_of_conversation_messages_trend = {"x_axis": [], "y_axis": []}
        cost_consumption_trend = {"x_axis": [], "y_axis": []}

        # 3.循环遍历计算并提取数据
        for day in range(days_ago):
            # 4.计算起点和终点时间
            trend_start_at = end_at - timedelta(days_ago - day)
            trend_end_at = end_at - timedelta(days_ago - day - 1)

            # 5.计算全部会话趋势
            total_messages_trend_y_axis = len([
                message for message in messages
                if trend_start_at <= message.created_at < trend_end_at
            ])
            total_messages_trend["x_axis"].append(int(trend_start_at.timestamp()))
            total_messages_trend["y_axis"].append(total_messages_trend_y_axis)

            # 6.计算激活用户趋势数据
            active_accounts_trend_y_axis = len({
                message.created_by for message in messages
                if trend_start_at <= message.created_at < trend_end_at
            })
            active_accounts_trend["x_axis"].append(int(trend_start_at.timestamp()))
            active_accounts_trend["y_axis"].append(active_accounts_trend_y_axis)

            # 7.计算平均会话互动趋势
            avg_of_conversation_messages_trend_y_axis = 0
            conversation_count = len({
                message.conversation_id for message in messages
                if trend_start_at <= message.created_at < trend_end_at
            })
            if conversation_count != 0:
                avg_of_conversation_messages_trend_y_axis = total_messages_trend_y_axis / conversation_count
            avg_of_conversation_messages_trend["x_axis"].append(int(trend_start_at.timestamp()))
            avg_of_conversation_messages_trend["y_axis"].append(avg_of_conversation_messages_trend_y_axis)

            # 8.计算费用消耗趋势
            cost_consumption_trend_y_axis = sum(
                message.total_price for message in messages
                if trend_start_at <= message.created_at < trend_end_at
            )
            cost_consumption_trend["x_axis"].append(int(trend_start_at.timestamp()))
            cost_consumption_trend["y_axis"].append(cost_consumption_trend_y_axis)

        # 9.返回数据
        return {
            "total_messages_trend": total_messages_trend,
            "active_accounts_trend": active_accounts_trend,
            "avg_of_conversation_messages_trend": avg_of_conversation_messages_trend,
            "cost_consumption_trend": cost_consumption_trend,
        }
```

逐条对照如下。

| 对照点 | 讲解片段 | 完整实现 | 差异影响 |
|---|---|---|---|
| 激活用户数去重字段 | `app_id` | `created_by` | 片段里对应用自身标识去重，结果恒为一，正确口径是发起者去重 |
| 会话数统计方式 | 有会话标识的非空行计数 | 会话标识去重计数 | 片段会把同一会话里的多条消息重复计入会话数 |
| 平均会话互动数 | 会话数除以激活用户数 | 消息数除以会话数 | 分母与分子的含义完全不同，两者是不同指标 |
| 文本输出速度 | 总 token 数除以消息条数 | 总 token 数除以总耗时 | 片段算出的是单条消息的平均 token 数，不是单位时间产出量 |
| 费用消耗 | 总价格除以消息条数 | 总价格求和 | 片段算出的是均价，与成本看板的口径不符 |
| 环比结果 | 乘以 100 输出百分数 | 不乘，输出比值 | 同一字段量级差一百倍 |
| 指标取值默认值 | `get(field, 0)` | `get(field)` | 完整实现依赖上游一定给出全部五个键 |
| 上一周期查询右端 | `today_midnight` | `seven_days_ago` | 片段的第二段查询覆盖了整整十四天，环比基准窗口算错 |
| 趋势调用签名 | 传两个消息列表与天数 | 传结束时间、天数与消息列表 | 片段的调用方式与函数签名不匹配 |
| 响应组装结构 | 嵌套 `data`/`pop`/`trend` 三键 | 顶层平铺指标键与趋势键 | 片段与前一讲定下的契约不一致 |
| 时间零点取法 | `time.min` | `datetime.min.time()` | 前者要求额外导入 `time` 模块 |

这组差异说明一件事：讲解片段是讲清思路的草稿，完整实现才是落地的代码，两者不能混着用。真正判断一份实现对不对，要对着完整文件看，而不是对着讲解时的简化行看。

## 模型层依赖

统计服务用到的模型都从 `internal/model/__init__.py` 统一导出，服务层只依赖这一个入口。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from .account import Account, AccountOAuth
from .api_key import ApiKey
from .api_tool import ApiTool, ApiToolProvider
from .app import App, AppDatasetJoin, AppConfig, AppConfigVersion
from .conversation import Conversation, Message, MessageAgentThought
from .dataset import Dataset, Document, Segment, KeywordTable, DatasetQuery, ProcessRule
from .end_user import EndUser
from .upload_file import UploadFile
from .workflow import Workflow, WorkflowResult

__all__ = [
    "App", "AppDatasetJoin", "AppConfig", "AppConfigVersion",
    "ApiTool", "ApiToolProvider",
    "UploadFile",
    "Dataset", "Document", "Segment", "KeywordTable", "DatasetQuery", "ProcessRule",
    "Conversation", "Message", "MessageAgentThought",
    "Account", "AccountOAuth",
    "ApiKey", "EndUser",
    "Workflow", "WorkflowResult",
]
```

这个导出文件覆盖整个平台的模型集合，从账号、应用、配置、知识库、消息一直到工作流。统计服务从中取 Account、App、Message 三项。集中导出的好处是模型清单变动时只改一处，服务层的 import 语句不会因为模型文件拆分而变动。

账号模型是鉴权链路的落点。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from flask import current_app
from flask_login import UserMixin
from sqlalchemy import (
    Column,
    UUID,
    String,
    DateTime,
    text,
    PrimaryKeyConstraint,
)

from internal.extension.database_extension import db
from .conversation import Conversation
from ..entity.conversation_entity import InvokeFrom


class Account(UserMixin, db.Model):
    """账号模型"""
    __tablename__ = "account"
    __table_args__ = (
        PrimaryKeyConstraint("id", name="pk_account_id"),
    )

    id = Column(UUID, nullable=False, server_default=text("uuid_generate_v4()"))
    name = Column(String(255), nullable=False, server_default=text("''::character varying"))
    email = Column(String(255), nullable=False, server_default=text("''::character varying"))
    avatar = Column(String(255), nullable=False, server_default=text("''::character varying"))
    password = Column(String(255), nullable=True, server_default=text("''::character varying"))
    password_salt = Column(String(255), nullable=True, server_default=text("''::character varying"))
    assistant_agent_conversation_id = Column(UUID, nullable=True)  # 辅助智能体会话id
    last_login_at = Column(DateTime, nullable=False, server_default=text("CURRENT_TIMESTAMP(0)"))
    last_login_ip = Column(String(255), nullable=False, server_default=text("''::character varying"))
    updated_at = Column(
        DateTime,
        nullable=False,
        server_default=text("CURRENT_TIMESTAMP(0)"),
        server_onupdate=text("CURRENT_TIMESTAMP(0)"),
    )
    created_at = Column(DateTime, nullable=False, server_default=text("CURRENT_TIMESTAMP(0)"))

    @property
    def is_password_set(self) -> bool:
        """只读属性，获取当前账号的密码是否设置"""
        return self.password is not None and self.password != ""

    @property
    def assistant_agent_conversation(self) -> "Conversation":
        """只读属性，返回当前账号的辅助Agent会话"""
        # 1.获取辅助Agent应用id
        assistant_agent_id = current_app.config.get("ASSISTANT_AGENT_ID")
        conversation = db.session.query(Conversation).get(
            self.assistant_agent_conversation_id
        ) if self.assistant_agent_conversation_id else None

        # 2.判断会话信息是否存在，如果不存在则创建一个空会话
        if not self.assistant_agent_conversation_id or not conversation:
            # 3.开启自动提交上下文
            with db.auto_commit():
                # 4.创建辅助Agent会话
                conversation = Conversation(
                    app_id=assistant_agent_id,
                    name="New Conversation",
                    invoke_from=InvokeFrom.ASSISTANT_AGENT,
                    created_by=self.id,
                )
                db.session.add(conversation)
                db.session.flush()

                # 5.更新当前账号的辅助Agent会话id
                self.assistant_agent_conversation_id = conversation.id

        return conversation


class AccountOAuth(db.Model):
    """账号与第三方授权认证记录表"""
    __tablename__ = "account_oauth"
    __table_args__ = (
        PrimaryKeyConstraint("id", name="pk_account_oauth_id"),
    )

    id = Column(UUID, nullable=False, server_default=text("uuid_generate_v4()"))
    account_id = Column(UUID, nullable=False)
    provider = Column(String(255), nullable=False, server_default=text("''::character varying"))
    openid = Column(String(255), nullable=False, server_default=text("''::character varying"))
    encrypted_token = Column(String(255), nullable=False, server_default=text("''::character varying"))
    updated_at = Column(
        DateTime,
        nullable=False,
        server_default=text("CURRENT_TIMESTAMP(0)"),
        server_onupdate=text("CURRENT_TIMESTAMP(0)"),
    )
    created_at = Column(DateTime, nullable=False, server_default=text("CURRENT_TIMESTAMP(0)"))
```

Account 表主键是 UUID，由数据库端的 `uuid_generate_v4()` 默认生成。除了身份字段之外，表中有一个 `assistant_agent_conversation_id`，记录当前账号的辅助智能体会话标识。类里定义了 `is_password_set` 与 `assistant_agent_conversation` 两个只读属性，前者判断密码是否已设置，后者用懒加载的方式在首次访问时创建辅助会话并回写标识。

这个懒加载属性的写法有一个容易踩空的细节：查询结果为空时不能直接返回 None，而要进入创建分支，先在自动提交上下文里建出会话记录并 flush 拿到主键，再把标识回写到当前账号上。少写回写这一步，会话每次访问都会被当成"不存在"而反复重建。

应用模型承载统计接口要校验的目标对象。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from sqlalchemy import (
    Column,
    UUID,
    String,
    Text,
    Integer,
    DateTime,
    PrimaryKeyConstraint,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB

from internal.entity.app_entity import AppConfigType, DEFAULT_APP_CONFIG
from internal.entity.conversation_entity import InvokeFrom
from internal.extension.database_extension import db
from .conversation import Conversation


class App(db.Model):
    """AI应用基础模型类"""
    __tablename__ = "app"
    __table_args__ = (
        PrimaryKeyConstraint("id", name="pk_app_id"),
    )

    id = Column(UUID, nullable=False, server_default=text("uuid_generate_v4()"))
    account_id = Column(UUID, nullable=False)  # 创建账号id
    app_config_id = Column(UUID, nullable=True)  # 发布配置id，当值为空时代表没有发布
    draft_app_config_id = Column(UUID, nullable=True)  # 关联的草稿配置id
    debug_conversation_id = Column(UUID, nullable=True)  # 应用调试会话id，为None则代表没有会话信息
    name = Column(String(255), nullable=False, server_default=text("''::character varying"))  # 应用名字
    icon = Column(String(255), nullable=False, server_default=text("''::character varying"))  # 应用图标
    description = Column(Text, nullable=False, server_default=text("''::text"))  # 应用描述
    status = Column(String(255), nullable=False, server_default=text("''::character varying"))  # 应用状态
    updated_at = Column(
        DateTime,
        nullable=False,
        server_default=text("CURRENT_TIMESTAMP(0)"),
        server_onupdate=text("CURRENT_TIMESTAMP(0)"),
    )
    created_at = Column(DateTime, nullable=False, server_default=text("CURRENT_TIMESTAMP(0)"))

    @property
    def app_config(self) -> "AppConfig":
        """只读属性，返回当前应用的运行配置"""
        if not self.app_config_id:
            return None
        return db.session.query(AppConfig).get(self.app_config_id)

    @property
    def draft_app_config(self) -> "AppConfigVersion":
        """只读属性，返回当前应用的草稿配置"""
        # 1.获取当前应用的草稿配置
        app_config_version = db.session.query(AppConfigVersion).filter(
            AppConfigVersion.app_id == self.id,
            AppConfigVersion.config_type == AppConfigType.DRAFT,
        ).one_or_none()

        # 2.检测配置是否存在，如果不存在则创建一个默认值
        if not app_config_version:
            app_config_version = AppConfigVersion(
                app_id=self.id,
                version=0,
                config_type=AppConfigType.DRAFT,
                **DEFAULT_APP_CONFIG
            )
            db.session.add(app_config_version)
            db.session.commit()

        return app_config_version

    @property
    def debug_conversation(self) -> "Conversation":
        """获取应用的调试会话记录"""
        # 1.根据debug_conversation_id获取调试会话记录
        debug_conversation = None
        if self.debug_conversation_id is not None:
            debug_conversation = db.session.query(Conversation).filter(
                Conversation.id == self.debug_conversation_id,
                Conversation.invoke_from == InvokeFrom.DEBUGGER,
            ).one_or_none()

        # 2.检测数据是否存在，如果不存在则创建
        if not self.debug_conversation_id or not debug_conversation:
            # 3.开启数据库自动提交上下文
            with db.auto_commit():
                # 4.创建应用调试会话记录并刷新获取会话id
                debug_conversation = Conversation(
                    app_id=self.id,
                    name="New Conversation",
                    invoke_from=InvokeFrom.DEBUGGER,
                    created_by=self.account_id,
                )
                db.session.add(debug_conversation)
                db.session.flush()

                # 5.更新当前记录的debug_conversation_id
                self.debug_conversation_id = debug_conversation.id

        return debug_conversation


class AppConfig(db.Model):
    """应用配置模型"""
    __tablename__ = "app_config"
    __table_args__ = (
        PrimaryKeyConstraint("id", name="pk_app_config_id"),
    )

    id = Column(UUID, nullable=False, server_default=text("uuid_generate_v4()"))  # 配置id
    app_id = Column(UUID, nullable=False)  # 关联应用id
    model_config = Column(JSONB, nullable=False, server_default=text("'{}'::jsonb"))  # 模型配置
    dialog_round = Column(Integer, nullable=False, server_default=text("0"))  # 鞋带上下文轮数
    preset_prompt = Column(Text, nullable=False, server_default=text("''::text"))  # 预设prompt
    tools = Column(JSONB, nullable=False, server_default=text("'[]'::jsonb"))  # 应用关联工具列表
    workflows = Column(JSONB, nullable=False, server_default=text("'[]'::jsonb"))  # 应用关联的工作流列表
    retrieval_config = Column(JSONB, nullable=False, server_default=text("'[]'::jsonb"))  # 检索配置
    long_term_memory = Column(JSONB, nullable=False, server_default=text("'{}'::jsonb"))  # 长期记忆配置
    opening_statement = Column(Text, nullable=False, server_default=text("''::text"))  # 开场白文案
    opening_questions = Column(JSONB, nullable=False, server_default=text("'[]'::jsonb"))  # 开场白建议问题列表
    speech_to_text = Column(JSONB, nullable=False, server_default=text("'{}'::jsonb"))  # 语音转文本配置
    text_to_speech = Column(JSONB, nullable=False, server_default=text("'{}'::jsonb"))  # 文本转语音配置
    suggested_after_answer = Column(
        JSONB,
        nullable=False,
        server_default=text("'{\"enable\": true}'::jsonb"),
    )  # 回答后生成建议问题
    review_config = Column(JSONB, nullable=False, server_default=text("'{}'::jsonb"))  # 审核配置
    updated_at = Column(
        DateTime,
        nullable=False,
        server_default=text("CURRENT_TIMESTAMP(0)"),
        server_onupdate=text("CURRENT_TIMESTAMP(0)"),
    )
    created_at = Column(DateTime, nullable=False, server_default=text("CURRENT_TIMESTAMP(0)"))

    @property
    def app_dataset_joins(self) -> list["AppDatasetJoin"]:
        """只读属性，获取配置的知识库关联记录"""
        return (
            db.session.query(AppDatasetJoin).filter(
                AppDatasetJoin.app_id == self.app_id
            ).all()
        )


class AppConfigVersion(db.Model):
    """应用配置版本历史表，用于存储草稿配置+历史发布配置"""
    __tablename__ = "app_config_version"
    __table_args__ = (
        PrimaryKeyConstraint("id", name="pk_app_config_version_id"),
    )

    id = Column(UUID, nullable=False, server_default=text("uuid_generate_v4()"))  # 配置id
    app_id = Column(UUID, nullable=False)  # 关联应用id
    model_config = Column(JSONB, nullable=False, server_default=text("'{}'::jsonb"))  # 模型配置
    dialog_round = Column(Integer, nullable=False, server_default=text("0"))  # 鞋带上下文轮数
    preset_prompt = Column(Text, nullable=False, server_default=text("''::text"))  # 人设与回复逻辑
    tools = Column(JSONB, nullable=False, server_default=text("'[]'::jsonb"))  # 应用关联的工具列表
    workflows = Column(JSONB, nullable=False, server_default=text("'[]'::jsonb"))  # 应用关联的工作流列表
    datasets = Column(JSONB, nullable=False, server_default=text("'[]'::jsonb"))  # 应用关联的知识库列表
    retrieval_config = Column(JSONB, nullable=False, server_default=text("'{}'::jsonb"))  # 检索配置
    long_term_memory = Column(JSONB, nullable=False, server_default=text("'{}'::jsonb"))  # 长期记忆配置
    opening_statement = Column(Text, nullable=False, server_default=text("''::text"))  # 开场白文案
    opening_questions = Column(JSONB, nullable=False, server_default=text("'[]'::jsonb"))  # 开场白建议问题列表
    speech_to_text = Column(JSONB, nullable=False, server_default=text("'{}'::jsonb"))  # 语音转文本配置
    text_to_speech = Column(JSONB, nullable=False, server_default=text("'{}'::jsonb"))  # 文本转语音配置
    suggested_after_answer = Column(
        JSONB,
        nullable=False,
        server_default=text("'{\"enable\": true}'::jsonb"),
    )  # 回答后生成建议问题
    review_config = Column(JSONB, nullable=False, server_default=text("'{}'::jsonb"))  # 审核配置
    version = Column(Integer, nullable=False, server_default=text("0"))  # 发布版本号
    config_type = Column(String(255), nullable=False, server_default=text("''::character varying"))  # 配置类型
    updated_at = Column(
        DateTime,
        nullable=False,
        server_default=text("CURRENT_TIMESTAMP(0)"),
        server_onupdate=text("CURRENT_TIMESTAMP(0)"),
    )
    created_at = Column(DateTime, nullable=False, server_default=text("CURRENT_TIMESTAMP(0)"))


class AppDatasetJoin(db.Model):
    """应用知识库关联表模型"""
    __tablename__ = "app_dataset_join"
    __table_args__ = (
        PrimaryKeyConstraint("id", name="pk_app_dataset_join_id"),
    )

    id = Column(UUID, nullable=False, server_default=text("uuid_generate_v4()"))
    app_id = Column(UUID, nullable=False)
    dataset_id = Column(UUID, nullable=False)
    updated_at = Column(
        DateTime,
        nullable=False,
        server_default=text("CURRENT_TIMESTAMP(0)"),
        server_onupdate=text("CURRENT_TIMESTAMP(0)"),
    )
    created_at = Column(DateTime, nullable=False, server_default=text("CURRENT_TIMESTAMP(0)"))
```

App 表的主键同样是 UUID。除了基础字段，表中还有几个指向其他表的标识：`app_config_id` 指向已发布配置，为空表示尚未发布；`draft_app_config_id` 指向草稿配置；`debug_conversation_id` 指向应用的调试会话。类里定义的三个只读属性分别返回运行配置、草稿配置与调试会话。

调试会话属性的懒加载逻辑与账号模型里的辅助会话属性是同一套套路：先按标识查，查不到就进入自动提交上下文创建一条 `invoke_from` 为调试来源的会话记录，flush 之后把新标识写回当前应用。这套写法在项目里出现多次，记住模式比记代码更有用。

值得注意的是，统计接口并不以发布状态为过滤条件。应用是否发布不影响统计口径，调试阶段产生的调用同样落在消息表里，一并计入。

## 对话链路的 token 与成本回写

统计能不能算得准，取决于消息表里的数据是否完整。本讲在对话服务里补上了这条回写链路，让统计所依赖的字段真正落库。

回写分两组。第一组是消息相关字段：消息 token 数取智能体输入的 token 计数，单位价格取对应的价格单价，价格单位取计价单位。第二组是答案相关字段：答案 token 数与答案侧的价格单位。智能体推理的统计相关字段同样要补全，总 token 数取智能体推理路由上的总 token 数，总价格与之对应。

补全之后，消息表与智能体推理表两张表里都存有对应的统计数据。统计服务的取数只认消息表，智能体推理表提供的是推理链路的细分数据。

这条回写链路是整个统计模块的地基。前面讲的所有指标公式，分子与分母最终都落在 `total_token_count`、`total_price`、`latency` 这几个字段上。字段没回写，统计服务算出来的全是零，而且不会报错，这是最难排查的一类问题。

## 运行前置与工程结构

后端工程启动需要两步。环境变量从工程根目录的 `.env.example` 复制并逐项填成自己的值。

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

这八项里，`SQLALCHEMY_DATABASE_URI` 决定连到哪个 Postgres 实例，统计服务要从这张库里读消息表。`JWT_SECRET_KEY` 与鉴权相关，因为统计接口需要授权。`SQLALCHEMY_POOL_SIZE` 与 `SQLALCHEMY_POOL_RECYCLE` 影响连接池行为，长连接下定期回收可以避免数据库侧主动断开导致的取数失败，而取数失败会直接让统计接口返回错误。`SQLALCHEMY_ECHO` 打开后会把执行的 SQL 打出来，调试统计口径时很有用，尤其是核对时间窗口的边界条件。

装依赖并启动服务。

```bash
pip install -r requirements.txt
python app/http/app.py
```

第一条命令按 `requirements.txt` 安装依赖，第二条命令启动 HTTP 服务。统计接口要能返回数据，前提是消息表里已经有通过调试或开放接口产生的记录，空库上的统计结果全是零值，属于正常现象而不是故障。

## 代码

工程根目录的结构与本讲涉及文件在其中的位置如下。

```text
backend-project-root/
├── app/
│   └── http/
│       └── app.py
├── config/
├── docs/
├── internal/
│   ├── handler/
│   │   └── analysis_handle.py
│   ├── model/
│   │   ├── __init__.py
│   │   ├── Account.py
│   │   └── App.py
│   └── service/
│       ├── app_service.py
│       ├── base_service.py
│       └── analysis_service.py
├── pkg/
│   └── sqlalchemy/
├── storage/
├── test/
├── .env.example
├── .gitattributes
├── .gitignore
├── pytest.ini
├── README.md
└── requirements.txt
```

账本里的代码块在正文各小节中的落点与作用如下。

| 账本块 | 语言 | 所在小节 | 作用 |
|---|---|---|---|
| idx=1 | python | 依赖注入驱动的服务骨架 | 服务类声明与三个依赖 |
| idx=2 | python | 时间窗口的对齐方式与缓存键设计 | 编排方法片段，窗口计算与缓存读 |
| idx=3 | python | 五个概览指标的口径与判零 | 概览指标计算片段 |
| idx=4 | python | 环比：相邻周期的相对变化 | 环比计算片段 |
| idx=5 | python | 完整实现与讲解片段的差异 | 完整的 `analysis_service.py`，项目里真正生效的版本 |
| idx=6 | python | 模型层依赖 | 模型统一导出入口 |
| idx=7 | python | 模型层依赖 | 账号模型与第三方授权表 |
| idx=8 | python | 模型层依赖 | 应用模型、发布配置与调试会话 |
| idx=10 | bash | 运行前置与工程结构 | 环境变量清单 |
| idx=11 | bash | 运行前置与工程结构 | 安装依赖与启动服务两条命令 |

阅读顺序建议从 idx=5 开始。前面关于口径、窗口、环比与缓存的讨论都要回到这份完整文件才能确认实现细节，而且它同时是讲解片段的对照基准。接着看 idx=2，它是编排方法的骨架，能对着 idx=5 里对应的段落核对时间计算与缓存读写。idx=3 与 idx=4 是两个纯计算函数，独立可读。idx=6、idx=7、idx=8 是模型层参考资料，按需查阅。最后用 idx=10 与 idx=11 把工程跑起来。

需要说明的是，idx=5 是完整的统计服务文件，依赖项目内的 `internal.model`、`pkg.sqlalchemy` 与注入器容器，单独拿出来跑不起来；idx=1 到 idx=4 是它的片段，只用于说明思路；idx=6、idx=7、idx=8 是项目内的模型定义文件；idx=10 是环境变量模板，值需要替换成自己的；idx=11 是两条命令，需要在后端工程根目录下执行。整条链路在后端工程内是可运行的。

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| Flask | GET /analysis/{app_id} | UUID 路径参数，需要授权 | 响应信封，data 内含五个概览指标字典与四组趋势字典 |
| Flask | current_user | flask_login 提供的当前登录账号 | 账号对象，传入服务层做归属校验 |
| Flask | success | 统一响应信封构造函数 | 可直接序列化的响应体 |
| 内部服务 | AnalysisService.get_app_analysis | 应用标识与账号，校验归属后取数计算 | 分析字典，概览指标与趋势平铺在同一层 |
| 内部服务 | AnalysisService.get_messages_by_time_range | 应用、开始时间、结束时间，返回投影行 | 消息行列表，七列投影加四个过滤条件 |
| 内部服务 | AnalysisService.calculate_overview_indicators_by_messages | 消息行列表，返回五个概览指标原始值 | 指标字典 |
| 内部服务 | AnalysisService.calculate_pop_by_overview_indicators | 当期与上期两组指标值 | 环比字典，上期为零时取零 |
| 内部服务 | AnalysisService.calculate_trend_by_messages | 结束时间、回退天数与消息行列表 | 四组横纵轴字典 |
| SQLAlchemy | db.session.query(Message).with_entities | 显式列投影加四个过滤条件 | 消息行列表 |
| Redis | exists 与 get | 先判断存在再取值 | 缓存值字节串，反序列化为分析字典 |
| Redis | setex | 写缓存并设置 24 小时过期时间 | 写入状态 |
| Python | datetime.combine 与 datetime.min.time | 把当前时间折算到当天零点 | 零点时刻的 datetime 对象 |
| Python | json.loads 与 json.dumps | 缓存值的序列化与反序列化 | 字典与字符串互转 |

## Demo 示例

本讲的验证分三层：路由与权限是否通、口径是否对、缓存与降级是否按预期工作。

| 步骤 | 操作 | 期望 |
|---|---|---|
| 1 | 复制 `.env.example` 并填好数据库与 Redis 地址 | 八项配置全部替换成自己的值 |
| 2 | 按 `requirements.txt` 装依赖并启动服务 | 服务正常监听端口，无依赖导入报错 |
| 3 | 用有效应用标识调 GET /analysis/{app_id} | 返回成功信封，data 内是九个顶层键 |
| 4 | 核对顶层键 | 五个概览指标键与四组 `_trend` 键齐全，没有多余键 |
| 5 | 打开任一概览指标字典 | 成员固定为 `data` 与 `pop` 两个 |
| 6 | 打开任一趋势字典 | 成员固定为 `x_axis` 与 `y_axis` 两个 |
| 7 | 数 `x_axis` 与 `y_axis` 的长度 | 各为七，一一对应 |
| 8 | 把 `x_axis` 的时间戳转成日期 | 七个连续自然日，最后一个是今天 |
| 9 | 换成一个不属于当前账号的应用标识 | 请求被拒绝，不返回任何统计数据 |
| 10 | 传一个非法格式的应用标识 | 在进入业务层之前就被路由参数校验挡下 |
| 11 | 在空库的新应用上调接口 | 概览指标全为零，趋势为七个零值点，不报错 |
| 12 | 造一条只有提问没有答案的记录后调接口 | 该记录不计入会话数，会话数与口径一致 |
| 13 | 造一条创建时间恰好在零点整的记录 | 它只属于前一天的窗口，不被重复计入 |
| 14 | 同一应用当天再调一次接口 | 响应内容与首次一致，命中缓存 |
| 15 | 查 Redis 中该应用的键 | 键名由日期加应用标识组成，存活期不超过一天 |
| 16 | 停掉 Redis 后再调接口 | 接口仍然返回数据，只是变为实时计算 |
| 17 | 改 `SQLALCHEMY_ECHO` 为真并调接口 | 控制台打印出带时间边界条件的 SQL |

第 11 步验证的是零值路径，这是新应用最先触发的场景，也是两个除法指标判零逻辑的入口。第 13 步验证的是窗口边界，边界条件写错时这个场景最容易暴露。第 16 步验证的是降级路径，缓存不可用时接口的正确性不能受影响。

在一份有真实数据的应用上，接口响应的量级大致如下，可以用来核对口径有没有算偏。

| 响应字段 | 实测值 | 对应口径 |
|---|---|---|
| `active_accounts.data` | 1 | 时间窗内去重后的发起者数 |
| `avg_of_conversation_messages.data` | 1.72 | 消息数除以会话数 |
| `cost_consumption.data` | 2（单位：元） | 时间窗内总价格求和 |
| `token_output_rate.data` | 4.79（单位：token 每秒） | 总 token 数除以总耗时 |
| `total_messages.data` | 69 | 时间窗内消息条数 |

## 面试可能被问到的问题

**统计服务为什么用依赖注入，而不是在 `__init__` 里自己创建数据库连接和 Redis 客户端？**

用依赖注入之后，服务类的构造函数是空的，实例化时不需要知道数据库地址和 Redis 地址，这些由容器在启动时注入。实际收益有三个：测试时可以把 Redis 客户端换成内存实现、把数据库换成假会话，不需要改服务类本身；连接的生命周期归容器管，一个请求内多次调用服务拿到的是同一个客户端，不会每次查询都新建连接；依赖关系写在类声明的注解里，读代码的人一眼能看出这个服务依赖什么。

**缓存键里为什么要拼日期？只用应用标识会怎样？**

因为统计口径按天变化，缓存也必须按天失效。键里拼上日期之后，过了零点键名自然改变，旧数据不再被命中，即使它还没到过期时间。如果只用应用标识，缓存会一直返回昨天算出来的数字，前端看到的趋势图停在昨天，而接口返回 200，排查起来非常费时间。

**读缓存为什么用 try 包住并把异常吞掉，而不是抛出去或重试？**

这是一个降级选择。缓存里的数据是冗余数据，实时算一遍也能得到同样的结果，所以缓存故障不应该让接口整体不可用。把异常吞掉之后，接口退化成全量实时计算，结果依然正确，只是慢一点。如果直接抛错，Redis 一抖动整个统计面板就打不开了。这里不做重试也是同一个理由：重试只会把一次快速降级变成一次慢速降级。

**为什么时间窗口要对齐到零点，而不是直接用当前时刻？**

两个原因。环比要求两个周期等长且相邻，窗口右端跟着当前时刻走的话，同一天里两次调用得到的窗口长度不同，环比的分母跟着变，数据没法比较。趋势要按自然日切片，一天必须是零点到零点的完整区间，右端漂移会让当天那一段永远算不满。

**为什么需要多取一个十四天前的时间点？**

为了算环比。环比是当前周期与紧邻的上一个等长周期之比，也就是七天前到今天这一段，对比七天前到十四天前那一段。两段窗口等长且首尾相接，共享七天前零点这个边界，所以查询写成左闭右开的区间时前后两段不重不漏。

**`get_messages_by_time_range` 为什么要用 `with_entities` 显式投影，而不是查完整实体？**

消息表字段很多，统计只需要七列。显式投影有两个收益：内存里只留下用得到的列，避免无谓的网络传输；返回的是行对象而不是完整实体，属性访问不会触发惰性加载，不会把省下来的 IO 又还回去。

**过滤条件里的"答案非空"是防什么？**

消息表同时保存用户提问与 AI 回答两类记录，统计的是完成了一次有效交互的消息。不加这条过滤，一次一问一答会被算成两条消息，全部会话数直接翻倍，平均会话互动数也跟着偏。

**查询返回的是行对象而不是 Message 实例，代码里 `message.latency` 这种属性访问为什么还能用？**

因为 `with_entities` 投影出来的每一列都带有列名，行对象按列名提供属性访问。这一点是使用投影的前提，投影里漏掉的列后面就访问不到，所以七列的清单必须和指标计算用到的量严格对齐。

**平均会话互动数的分母为什么必须判零？**

因为新应用刚接入还没有任何有效对话时，会话数就是零，除法会直接抛异常，接口返回 500。这是这条接口上线后最先会被触发的路径，必须在指标函数内部处理，不能指望调用方先过滤一遍空数据。

**为什么指标结果要显式转成 float？**

Python 在除法结果极小时会得到科学计数法表示，直接返回给前端会变成字符串形态，展示层拿到的是一个没法直接参与运算的字符串。显式转成 float 之后，JSON 序列化得到的是规整的小数表示。

**环比里上一周期值为零时为什么返回零，而不是抛异常或者返回空值？**

上期为零有两种来源：上一周期根本没有数据，或者上一周期有数据但该指标算出来是零。两种情况环比都无法定义，返回零是把这两种"不可计算"折叠成同一个中性值，前端只要判断零值并显示占位即可，不需要区分两来源。

**讲解片段里的环比乘了 100，完整实现里没有乘，这属于什么性质的问题？**

属于两套不同的展示约定，不是笔误。片段输出百分数，完整实现输出比值，差一百倍。以完整实现为准，前端要按百分比渲染需要自己乘 100。这件事说明实现对齐时不能对着讲解时的简化行核对，必须对着项目里真正生效的完整文件核对，否则同一个字段在文档、接口和页面上会呈现三个不同的量级。

**趋势的横轴为什么放时间戳而不是日期字符串，为什么取区间起点而不是终点？**

放时间戳，前端可以直接交给图表组件的时间轴格式化逻辑，不必在页面里再做一次字符串到日期的解析，坐标轴语义在响应体里也是自解释的。取区间起点是因为统计窗口是左闭右开区间，一个点代表从该时间戳起的那一天；放终点的话，前端格式化后会显示成次日，整条曲线错位一天。

**趋势循环里终点是结束时间减去 `days_ago - day` 再减一天，这样写会不会算错？**

不会。这个写法保证每个区间都是完整的自然日，且循环变量递增时区间从最远的一天逐步推向最近的一天，横轴时间戳因此是递增的。如果改成正向减一天，前几轮会算出零长或负长的区间，趋势图的时间轴就会倒着走。

**为什么缓存过期时间写成 24 小时乘 60 分钟乘 60 秒，而不是直接写一天？**

这是把时间单位统一到秒的结果，`24 * 60 * 60` 与一天等价，写成表达式比硬编码 86400 更能让人一眼看出意图。真正值得注意的是这个过期时间与统计窗口长度并不一致：缓存活一天，窗口是七天。缓存保存的是"以今天零点为右端的七天窗口"的聚合结果，每天重新算一次，所以一天的生命周期正好对应一个完整的自然日。

**处理器为什么不做任何指标算术，全部交给服务层？**

协议层只处理协议相关的事：解析路径参数、取出登录账号、调用服务、用统一响应结构包装返回值。把算术集中在业务层有两个好处：接口返回的数字不对时，可以先排查协议层有没有把参数传对，再排查业务层的窗口与口径，排查路径是单一的；业务层返回 Python 原生类型，不认识 HTTP 状态码也不认识 Response 对象，因此可以脱离 Flask 上下文直接写成单元测试。

**对话服务里的 token 与价格字段回写为什么必须落到消息表？**

因为统计服务的所有指标公式，分子与分母最终都落在 `total_token_count`、`total_price`、`latency` 这几个字段上。字段没回写，统计服务算出来的全是零，而且不会抛任何异常，是最难排查的一类问题。这条回写链路是整个统计模块的地基。

## 参考文档

- [Flask 官方文档（中文）](https://flask.palletsprojects.com/zh-cn/stable/)：对应「处理器的接线方式与路由注册」与「运行前置与工程结构」两节，用于确认路径参数声明、依赖注入容器与服务启动方式。
- [Redis 命令文档](https://redis.io/docs/latest/commands/setex/)：对应「时间窗口的对齐方式与缓存键设计」一节，用于确认带过期时间的写入命令与键过期机制。
- [SQLAlchemy 2.0 ORM 查询指南](https://docs.sqlalchemy.org/en/20/orm/queryguide/index.html)：对应「取数：窄列投影与答案非空过滤」一节，用于确认列投影与过滤条件的写法。

## 总结

- 统计服务的复杂度来自口径而不是算法：一个编排方法加三个纯函数就足以支撑整张面板，算术全部集中在业务层，协议层只负责参数与身份。
- 时间窗口必须对齐到零点，环比才可比、趋势才成天；多取一个十四天前的时间点，是为了让当前周期与相邻等长周期共享同一个边界。
- 取数用 `with_entities` 显式投影七列，加答案非空过滤与左闭右开的时间条件，三者共同保证会话数不被翻倍、边界不被重复计入。
- 五个概览指标里两个涉及除法，两个都要判零；小数型结果显式转 float，规避科学计数法在 JSON 里变成字符串。
- 环比的上期为零与指标的分母为零是两处必须判零的位置，前者折叠成中性值，后者直接决定接口会不会 500。
- 缓存键把日期拼进去实现按天失效，读缓存的异常一律吞掉并降级为实时计算，缓存不可用不影响接口正确性。
- 讲解片段与完整实现在去重字段、公式分母、环比量级、窗口右端四处口径不同，实现必须以项目里生效的完整文件为准。

相关度：100%。是否需要继续：否。代码是否可运行：是。
