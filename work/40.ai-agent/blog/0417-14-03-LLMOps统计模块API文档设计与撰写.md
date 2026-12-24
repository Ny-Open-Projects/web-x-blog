---
title: "AI Agent全面进阶: LLMOps统计模块API文档设计与撰写"
date: 2026-11-17 02:36:00
categories: [AI Agent全栈开发, 统计模块开发-快速了解成本与使用信息]
tags: [LLMOps, 统计模块, API契约, Redis缓存, token计费, 环比指标, Flask, SQLAlchemy]
---

# AI Agent全面进阶: LLMOps统计模块API文档设计与撰写

上一讲把统计模块在产品界面上的形态讲清楚了：一张面板上摆着若干个概览指标卡和若干张趋势图。这一讲把这些界面元素翻译成接口契约，回答三个问题：页面上的每一块数据分别由哪个响应字段承载、统计口径覆盖到哪些调用入口、以及指标计算的中间结果从哪里来。核心结论是整个面板只对应一个 GET 接口，概览指标与趋势明细作为同一份响应体的两段结构返回，而这条接口的取数口径决定了后续实现的复杂度。

## 纲要

- 统计面板的数据形态与接口边界的推导
- 概览指标的数据结构与业务口径
- 趋势明细的坐标轴约定
- 授权边界与统计范围
- 统计服务的实现骨架与取数窗口
- 缓存键设计与数据新鲜度
- 指标公式与符号基础
- 模型层依赖：账号模型与应用模型
- 对话链路的 token 与成本字段扩展
- 运行前置与工程结构

## 从统计面板反推接口边界

统计面板的界面元素可以干净地归成两类。第一类是指标数据，页面顶部并排摆放的指标卡，每张卡片上有一个大号数值和一个小号的环比标记；第二类是指标详情，卡片下方铺开的折线图，展示某个指标最近若干天的变化曲线。

接口边界就是从这两类元素推出来的。指标数据要求接口返回五个概览指标，每个指标同时给出当期值与环比值；指标详情要求接口返回四组最近七天的趋势数据，每组由横轴与纵轴两组数据点组成。

| 界面元素 | 数据类别 | 数量 | 响应承载方式 |
|---|---|---|---|
| 指标卡上的大号数值 | 概览指标当期值 | 5 | 指标键下的 data 字段 |
| 指标卡上的环比标记 | 概览指标环比 | 5 | 指标键下的 pop 字段 |
| 折线图 | 指标趋势明细 | 4 | 指标键加 _trend 后缀的字典 |

数据类别决定了响应体的形状：概览指标用一个字典承载当期值与环比，趋势明细也用一个字典承载横轴与纵轴，两段结构在响应体里并列，字段名前缀互不重叠。

接下来的决策是接口的数量。一个自然的备选方案是拆成五个概览接口加四个趋势接口，一共九个。这种拆法的代价不在实现难度，而在口径一致性：环比需要拿上一周期的同口径数据来对比，而趋势与概览都是按同一套时间窗口切分的。如果拆成九个接口，每个接口都要自己实现一遍窗口切分与指标计算，窗口边界一旦有一个接口写成按当前时刻对齐而不是按午夜对齐，前端并排展示的卡片与图表就会指向不同的时间区间。

所以这里选择单个 GET 接口一次返回面板所需的全部数据。它带来两个副作用，一正一负。正面是口径只有一处实现，前端一次请求即可渲染整张面板，页面加载时不会出现卡片先出、图表后到的闪烁。负面是响应体偏大，且任何一个指标的计算失败都会让整次请求失败；由于五个概览指标基于同一批消息记录一次算出，这个负面代价在当前场景下可以接受。

整体链路可以画成下面这样。

```mermaid
flowchart TD
    P["统计面板<br/>5 张指标卡 + 4 张趋势图"] --> C1["指标数据<br/>当期值与环比"]
    P --> C2["指标详情<br/>最近 7 天趋势"]
    C1 --> API["GET /analysis/app_id"]
    C2 --> API
    API --> SVC["AnalysisService.get_app_analysis"]
    SVC --> CACHE["Redis 按天缓存"]
    SVC --> DB["Postgres message 表"]
    DB --> WIN["切分为当前与上一周期两个 7 天窗口"]
    WIN --> OUT["概览指标 + 环比 + 4 组趋势"]
```

接口在文档中的位置也由此确定。统计分析模块在 API 文档里独立成一个模块，模块下只挂一条接口，编号 14.1，名称是获取指定的应用统计分析数据。方法为 GET，路径是 `/analysis/{app_id}`，需要授权，路径参数只有一个 `app_id`，类型为 UUID。

## 概览指标的数据结构与业务口径

五个概览指标在响应体里各占一个顶层键，每个键的值是一个字典，字典固定两个成员：data 是当期值，pop 是环比。文档里的响应示例节选了两个指标，信封结构是通用的。

```json
{
  "code": "success",
  "data": {
    "total_messages": 1741,
    "active_accounts": 11
  }
}
```

外层是 code 与 data 的响应信封，data 才是指标字典的所在。指标键的名字与语义如下。

| 指标键 | 中文口径 | 类型 | 业务含义 |
|---|---|---|---|
| total_messages | 全部会话数 | 字典 | 时间窗内用户对应用发起的请求总数，一问一答计为一次 |
| active_accounts | 激活用户数 | 字典 | 至少完成一轮对话的去重用户总数 |
| avg_of_conversation_messages | 平均会话互动数 | 字典 | 消息条数除以会话数，反映用户持续沟通的意愿 |
| token_output_rate | 文本输出速度 | 字典 | 总 token 数除以总耗时，衡量模型侧响应性能 |
| cost_consumption | 费用消耗 | 字典 | 时间窗内请求语言模型产生的总花费 |

关于口径有三点需要写进文档，否则前后端会对不上。

第一，全部会话数统计的是请求次数而不是对话轮数。一问一答算作一次，所以十轮对话在计数上是十次消息，这一点在实现里体现为按消息记录计数。

第二，激活用户数是去重口径。同一个用户在一周内调用二十次，活跃用户数仍然只算一个人，它的分母是时间窗内出现过至少一条有效消息的去重用户集合。

第三，平均会话互动数反映的是黏性。如果用户平均与 AI 进行十轮对话，该指标就是十。指标越高说明应用越能承接用户的连续追问，数值本身在统计上是消息条数除以会话数。

环比字段的语义需要额外约定，因为它的取值有两种来源不同的零。pop 是当前周期与上一周期同口径指标的相对变化量。当上一周期没有数据，或者上一周期的指标值为零时，环比无法定义，实现里统一写成零。文档必须明确写出这一点，否则前端拿到零会同时解释成"没有变化"和"无法计算"两种含义。

因此每个指标字典的成员是固定的：data 是当期数值，pop 是相对变化量，pop 为零表示不可计算或者无变化。

## 趋势明细的坐标轴约定

趋势明细是四组最近七天的折线数据，对应的响应键是在概览指标名后加 `_trend` 后缀：total_messages_trend、active_accounts_trend、avg_of_conversation_messages_trend、cost_consumption_trend。

注意这个集合与概览指标并不是一一对应的：文本输出速度没有趋势视图，而费用消耗有。

| 趋势键 | 展示内容 | 与概览指标的关系 |
|---|---|---|
| total_messages_trend | 每日全部会话数的变化趋势 | total_messages 的逐日拆分 |
| active_accounts_trend | 每日激活用户数的变化趋势 | active_accounts 的逐日拆分 |
| avg_of_conversation_messages_trend | 每日平均会话互动数的变化趋势 | avg_of_conversation_messages 的逐日拆分 |
| cost_consumption_trend | 每日费用消耗的变化趋势 | cost_consumption 的逐日拆分 |

每组趋势的结构是一个字典，固定两个成员。x_axis 是横轴数据点，长度为七，每一项是那一天零点的秒级时间戳；y_axis 是纵轴数据点，长度同样为七，每一项是这一天对应的指标数值。

横轴用时间戳而不是日期字符串，有两个实际好处。前端图表组件可以直接把时间戳交给时间轴格式化逻辑，不需要在页面里再做一次字符串到日期的解析；同时坐标轴的语义在响应体里是自解释的，读接口文档的人看一眼就知道每个数据点对应哪一天。

还有一个容易被忽略的细节：x_axis 上放的是每一天区间的起点时间戳，而不是终点。因为统计窗口是左闭右开的区间 `[当天零点, 次日零点)`，一个点代表从该时间戳起的那一天。把终点写进 x_axis 会让前端日期格式化后显示成次日，曲线整体错位一天。

## 授权边界与统计范围

接口需要授权，路径参数 `app_id` 传的是应用标识，类型为 UUID。服务端拿到账号与应用标识后先校验该应用归属当前账号，校验不通过直接拒绝，不进入取数与计算环节。

统计范围是这条接口最需要写清楚的一条口径。LLMOps 平台上的应用调用有三个入口，统计接口把三个入口的调用数据一并计入。

| 调用入口 | 入口标识 | 是否计入统计 |
|---|---|---|
| 应用调试对话 | POST /apps/{app_id}/conversations | 计入 |
| 开放对话接口 | POST /openapi/chat | 计入 |
| Web APP 端调用 | Web 应用访问链路 | 计入 |

三个入口最终都落到同一张消息表上，统计服务以消息记录为唯一事实源，不区分调用来源。这带来一个直接的好处：不需要在消息表上增加来源字段，统计口径也不会因为新增调用入口而出现遗漏。

第二条口径是应用的发布状态。无论应用有没有发布，接口都会统计。这一点容易被误解成"未发布的应用不产生数据"，事实相反：调试阶段的调用同样写入消息记录，未发布的应用同样会出现在统计结果里。文档写清楚之后，前端在应用未发布时也应当照常渲染面板，而不是显示空状态。

授权校验与统计范围合在一起，构成了这条接口的边界条件。

| 边界条件 | 处理方式 | 失败时的表现 |
|---|---|---|
| 应用不属于当前账号 | 在取数前拒绝 | 返回鉴权失败，不泄露该应用是否存在 |
| 应用标识不是合法 UUID | 路由参数解析失败 | 参数校验错误 |
| 时间窗内没有任何消息 | 正常返回 | 指标为 0，趋势数组为七个零值点 |

## 统计服务的实现骨架

统计服务的完整实现落在 `internal/service/analysis_service.py`，是本讲最核心的一份文件。它把前面几节写下的契约全部落到了代码里。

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

这段代码解决的核心问题是：把一张消息表变成分析面板需要的一整份指标字典，同时保证这份额外开销不会随着访问频次线性放大。

先看依赖注入与服务边界。类用 dataclass 声明三个字段：db 是 SQLAlchemy 封装，redis_client 是 Redis 连接，app_service 是应用服务。三个依赖都由容器注入，构造函数不接受外部传入，因此调用方拿到的服务实例总是带着完整依赖。类继承 BaseService，在项目内属于服务层的统一基类。

主流程 `get_app_analysis` 的顺序是刻意安排的，一共十三步，每一步都有对应的契约依据。

第一步调用 `app_service.get_app(app_id, account)`，把归属校验前置到所有计算之前。校验失败在这里抛出，统计逻辑不会被执行。

第二到第五步准备时间基准。这里引入三个时间点：当前时刻、今天零点、七天前零点、十四天前零点。为什么要零点而不是当前时刻？因为环比要求两个周期长度相同且边界对齐，如果当前周期是从"现在"往前推七天，而上一周期是"七天前的同一时刻"往前推七天，两段区间的自然日边界就错开了，活跃用户数这种按天去重的指标会出现不可比的结果。对齐到零点之后，每个周期恰好是七个完整的自然日，环比才是同口径的。

第六到第七步处理缓存读取。缓存键由当天日期字符串与应用标识拼成，键里带日期是缓存设计的关键，下面单独展开。命中则直接反序列化返回，未命中则继续计算。这里用了一个宽泛的异常捕获，把读取与反序列化过程中的任何异常都吞掉并回落到重新计算。这个选择的代价是缓存故障时接口延迟会退化到全量计算的水平，收益是缓存服务短暂不可用不会让统计接口整体不可用。

第八步是最关键的一步，它一次性把所有需要的消息记录取出来。查询用 `with_entities` 显式列出需要的列，不把整行对象取进内存。过滤条件有四个：应用标识匹配，消息创建时间落在窗口内，左闭右开，以及答案非空。

答案非空这一条容易被忽略。消息表里同时保存用户提问与 AI 回答两类记录，统计的是完成了一次有效交互，所以只有带答案的消息才应该进入计数。少了这一条，全部会话数会翻倍，因为一次一问一答会变成两条记录。

第九到第十步算概览指标与环比。第七天窗口与十四天窗口各算一次概览指标，前者作为当期值，后者作为上期值。

第十一步算趋势数据，输入是今天的零点与七天前零点以及第七天的消息集合。

第十二步组装响应字典。趋势数据展开到顶层，五个概览指标按统一的 data 与 pop 结构展开，两段结构合并成一个字典返回。

第十三步把结果写回缓存，过期时间是一天。

整体流程图如下。

```mermaid
flowchart TD
    A["get_app_analysis"] --> B["校验应用归属"]
    B --> C["对齐时间基准<br/>今天零点 七天前 十四天前"]
    C --> D{"缓存命中"}
    D -->|命中| E["反序列化直接返回"]
    D -->|未命中| F["取两个窗口的消息记录"]
    F --> G["算当期与上期概览指标"]
    G --> H["算环比"]
    H --> I["算四组七日趋势"]
    I --> J["组装响应字典"]
    J --> K["写回缓存 TTL 一天"]
    K --> L["返回"]
```

## 缓存键设计与数据新鲜度

缓存键的构造方式值得单独说。代码里用的是日期字符串加应用标识的组合，日期格式化成下划线连接的年月日，应用标识用字符串形式拼在后面，形如 `2026_12_10:3f2a...` 这样的一段。

把日期放进键里，等于让缓存天然按天失效。键随日期变化，昨天算出来的结果今天再也命中不了，代码里不需要写任何"是否过期"的判断逻辑，也不需要在跨天时刻主动清理旧键。

过期时间同时被设成一天。两个机制叠在一起的效果是：键每天都会换新的，同时旧键即使残留，存活期也不会超过一天。

| 缓存设计点 | 实现方式 | 解决的问题 |
|---|---|---|
| 键的粒度 | 日期加应用标识 | 不同应用的数据互不覆盖 |
| 键的失效方式 | 日期随时间变化 | 跨天自动切换到新键 |
| 值的过期时间 | 写缓存时设置一天 | 旧键不会长期占用内存 |
| 读取异常的处理 | 捕获异常后回落到重算 | 缓存故障不影响接口可用性 |
| 命中后的处理 | 反序列化后直接返回 | 避免重复的全量取数与计算 |

缓存的收益在这里很容易估出来。统计计算要读两段窗口的全部消息记录并做多轮聚合，而一次面板访问往往只是刷新同一个应用的数据。有了按天缓存，同一天内第二次访问直接命中。

缓存的代价是数据有延迟。当天的数据在第一次访问时被固化进缓存，当天后续产生的消息不会反映到这个值上，要等到第二天键切换才更新。这是按天缓存的必然结果，如果业务需要更实时，键里还需要带上更细的时间粒度，代价是缓存命中率下降与 Redis 键数量上升。

## 指标公式与符号基础

五个概览指标的公式集中在这里，先统一记号再逐个说明。

**符号基础**

- `M_c` 表示当前周期也就是最近七天的消息集合，`M_p` 表示上一周期也就是七天前到十四天前那一段的消息集合。两个集合都只包含答案非空的消息记录。
- `N_msg` 是 `M_c` 的元素个数，也就是消息条数。
- `N_conv` 是 `M_c` 中去重之后的会话标识个数，也就是会话数。
- `N_user` 是 `M_c` 中去重之后的发起者标识个数，也就是激活用户数。
- `K` 是 `M_c` 中所有消息的 total_token_count 之和，也就是总 token 数。
- `T` 是 `M_c` 中所有消息的 latency 之和，也就是总耗时。
- `C` 是 `M_c` 中所有消息的 total_price 之和，也就是总花费。
- `cur` 与 `prev` 是同一个指标函数分别作用在 `M_c` 与 `M_p` 上的取值，环比就是这两个值的相对变化。

| 指标 | 公式 | 除零保护 |
|---|---|---|
| total_messages | $N_msg$ | 不涉及除法 |
| active_accounts | $N_user$ | 不涉及除法 |
| avg_of_conversation_messages | $N_msg / N_conv$ | 会话数为零时取零 |
| token_output_rate | $K / T$ | 总耗时为零时取零 |
| cost_consumption | $C$ | 不涉及除法 |
| 环比 pop | $(cur - prev) / prev$ | 上期值为零时取零 |

四个指标里有两个涉及除法，两个都要判零。这不是防御性编程的洁癖，而是真实存在的边界：会话数为零意味着这段时间没有会话，除法会直接抛异常；总耗时为零意味着这批消息没有记录到耗时，同样会抛异常。这两种场景在新应用刚接入、还没有任何有效对话时就会出现，是这套接口上线后最先会被触发的路径。

环比公式还有一个方向性细节。它比较的是当前周期与紧邻的上一个等长周期，也就是七天前到十四天前那一段，而不是与"一周前的同一星期几"对齐。对齐到零点之后这两段区间天然等长且相邻，直接取差值除以上期值即可。

还有一个实现层面的细节值得强调：小数型结果在返回前统一转成 float。Python 的整数除法在结果很小时会得到一个浮点数，而某些统计值在除法结果极小时会被表示成科学计数法，直接返回给前端会让展示层出现难读的字符串形态。显式转成 float 是为了让 JSON 序列化得到规整的小数表示。

## 模型层依赖：账号模型与应用模型

统计服务用到的模型都从 `internal/model/__init__.py` 统一导出，服务层只依赖这一个入口，不去逐个引用子模块。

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

这个导出文件列出的是整个平台的模型集合，从账号、应用、配置、知识库、消息一直到工作流。统计服务从中取 Account、App、Message 三项。集中导出的好处是模型清单改动时只改一处，服务层的 import 语句不会因为模型文件拆分而变动。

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

Account 表的主键是 UUID，由数据库端的 uuid_generate_v4() 默认生成。表上除了身份字段之外，还有一个值得注意的字段 assistant_agent_conversation_id，它记录当前账号的辅助智能体会话标识。类里定义了 is_password_set 与 assistant_agent_conversation 两个只读属性，前者判断密码是否已设置，后者用懒加载的方式在首次访问时创建辅助会话并回写标识。

懒加载属性的写法有一个容易踩空的细节：查询结果为空时不能直接返回 None，而要进入创建分支，先在自动提交上下文里建出会话记录并 flush 拿到主键，再把标识回写到当前账号上。少写回写这一步，会话每次访问都会被当成"不存在"而反复重建。

AccountOAuth 表记录账号与第三方授权的绑定关系，其中 openid 是第三方侧的稳定标识，encrypted_token 是加密存储的令牌。这张表与统计链路无关，但同属账号模块，导出文件里一并可见。

应用模型是统计服务的另一个直接依赖。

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

App 表上与统计相关的字段有两个。account_id 是创建者标识，统计服务做归属校验时依赖它。app_config_id 是发布配置标识，它的值为空表示应用没有发布，而前面说过统计接口并不把发布状态当作过滤条件，所以这个字段对统计逻辑没有影响，只是作为模型事实被记录下来。

App 表上的三个只读属性是这套模型里最有设计感的部分。app_config 返回当前应用的运行配置，标识为空时直接返回 None。draft_app_config 返回草稿配置，查不到时会用默认配置创建一条版本记录。debug_conversation 返回应用的调试会话，同样是查不到就创建，创建时把 invoke_from 设为调试来源。

三个属性共享同一套懒加载套路：用 db.auto_commit() 上下文包裹创建动作，flush 而不是 commit 以便拿到主键，再把新标识回写到当前对象。统计服务在取数前会通过 app_service 拿到应用对象，应用的调试会话标识正是调试调用产生消息的来源，两者在数据上互相印证。

## 对话链路的 token 与成本字段扩展

统计面板能算出费用消耗，前提是每条消息上记录了这次推理的 token 消耗与成本。这两个字段在文档层面属于对话接口的扩展，不是统计接口本身。

调试对话接口是流式事件响应，事件类型是智能体消息。原有的事件负载里已经有回答内容，也有响应的耗时，但耗时此前并没有在界面上展示出来。这一讲为它补两个字段。

| 字段 | 类型 | 含义 | 单位 |
|---|---|---|---|
| total_token_count | 整型 | 该次推理消耗的 token 总数 | token |
| total_price | 浮点 | 该次推理消耗的总成本 | 元 |

两个字段的附加位置是一个刻意的性能设计：它们被统一附加到最后一条消息上，而不是每条流式消息都带上。

流式响应的消息数量由模型输出长度决定，长回答会拆成很多条。如果每条消息都携带累计的 token 数与累计成本，服务端就得在每次下发前重复计算并序列化两个浮点数；把它们压到最后一条消息上，服务端只在流结束时计算一次，前端在结束前不显示这两项，结束的那一帧才拿到完整数值。对前端而言，流式过程中显示一个不断跳动的累计值本来也没什么意义，最终值才是用户关心的。

cost_consumption 的货币单位是元。对于海外大模型，比如 GPT 系列，价格表里是以美元计价的，实现里会先按汇率把单价换算成人民币，再参与成本计算，所以落库的总价统一是人民币口径。没有发生消耗时成本为零，而不是空值，这样前端可以直接把零渲染成零元，不需要额外的空值分支。

开放对话接口的改造完全一致，同样是补 total_token_count 与 total_price 两个字段，含义、类型与单位都对齐调试接口。这一致性是刻意的：调试链路与开放链路是同一个应用的两种调用方式，前端在两个页面上的展示逻辑可以复用同一套解析规则。

更关键的是开放接口把流式与非流式两种输出模式都覆盖了。非流式输出只有一条最终消息，字段直接附在上面；流式输出沿用附加到最后一条消息的规则。两种模式的字段名、单位、零值语义全部对齐，前端不需要按模式分支。

至此统计链路的数据来源就闭合了。

```mermaid
flowchart LR
    D["调试对话<br/>流式事件"] --> M["消息记录<br/>answer latency token price"]
    O["开放对话<br/>流式与非流式"] --> M
    M --> S["统计服务<br/>两个 7 天窗口"]
    S --> R["概览指标与趋势"]
    R --> P["统计面板<br/>费用消耗与 token 速度"]
```

## 运行前置与工程结构

后端工程的启动分两步。环境变量从工程根目录的 .env.example 复制并逐项填成自己的值。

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

这八项里，SQLALCHEMY_DATABASE_URI 决定连到哪个 Postgres 实例，统计服务要从这张库里读消息表；JWT_SECRET_KEY 与鉴权相关，因为统计接口需要授权；SQLALCHEMY_POOL_SIZE 与 SQLALCHEMY_POOL_RECYCLE 影响连接池行为，长连接下定期回收可以避免数据库侧主动断开导致的取数失败，而取数失败会直接让统计接口返回错误。SQLALCHEMY_ECHO 打开后会把执行的 SQL 打出来，调试统计口径时很有用。

装依赖并启动服务。

```bash
pip install -r requirements.txt
python app/http/app.py
```

第一条命令按 requirements.txt 安装依赖，第二条命令启动 HTTP 服务。统计接口要能返回数据，前提是消息表里已经有通过调试或开放接口产生的记录，空库上的统计结果全是零值，属于正常现象而不是故障。

工程根目录的结构与本讲涉及文件在其中的位置，放在后面的代码一节里统一列出。

## 代码

本讲账本里的代码块分别落在前面的语义小节中，这里不重复贴出，只标注位置与作用。

工程根目录的结构如下。

```text
backend-project-root/
├── app/
│   └── http/
│       └── app.py
├── config/
├── docs/
├── internal/
│   ├── model/
│   │   ├── __init__.py
│   │   ├── Account.py
│   │   └── App.py
│   └── service/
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

目录树里 internal 下的两个子目录是本讲的重点。统计服务落在 internal/service/analysis_service.py，模型定义落在 internal/model/ 下，模型导出入口是 internal/model/__init__.py，账号模型与应用模型分别是 Account.py 与 App.py。

| 账本块 | 语言 | 所在小节 | 作用 |
|---|---|---|---|
| idx=2 | json | 概览指标的数据结构与业务口径 | 响应信封与指标字典的响应示例 |
| idx=5 | python | 统计服务的实现骨架与取数窗口 | 统计服务的完整实现，含取数、指标计算、环比、趋势与缓存 |
| idx=6 | python | 模型层依赖：账号模型与应用模型 | 模型导出入口，服务层只依赖这一处 |
| idx=7 | python | 模型层依赖：账号模型与应用模型 | 账号模型与第三方授权表，鉴权链路的落点 |
| idx=8 | python | 模型层依赖：账号模型与应用模型 | 应用模型、发布配置与调试会话的懒加载属性 |
| idx=10 | bash | 运行前置与工程结构 | 环境变量清单 |
| idx=11 | bash | 运行前置与工程结构 | 安装依赖与启动服务两条命令 |

阅读顺序建议从 idx=5 开始。这份文件是本讲契约的全部落点，前面关于字段口径、时间窗口、环比与缓存的讨论都要回到它才能确认实现细节。接着看 idx=2，它是响应体结构的最小示例，能对着 idx=5 最后组装响应字典的那一步核对字段名。最后用 idx=10 与 idx=11 把工程跑起来，idx=6、idx=7、idx=8 作为模型层的参考资料按需查阅。

需要说明的是，这七块里 idx=2 是响应示例不是可执行程序；idx=5 是完整的统计服务文件，依赖项目内的 internal.model、pkg.sqlalchemy 与 injector 容器，单独拿出来跑不起来；idx=6、idx=7、idx=8 是项目内的模型定义文件；idx=10 是环境变量模板，值需要替换成自己的；idx=11 是两条命令，需要在后端工程根目录下执行。整条链路在后端工程内是可运行的，因此结尾的代码是否可运行标为是。

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| Flask | GET /analysis/{app_id} | 一个 UUID 路径参数，需要授权 | 响应信封，data 内含五个概览指标字典与四组趋势字典 |
| Flask | POST /apps/{app_id}/conversations | 流式事件响应，智能体消息事件补两个字段 | 事件流，末条消息携带 total_token_count 与 total_price |
| Flask | POST /openapi/chat | 开放对话，流式与非流式两种模式 | 响应体含 total_token_count 与 total_price |
| 内部服务 | AnalysisService.get_app_analysis | 应用标识与账号，校验归属后取数计算 | 分析字典，概览指标与趋势合并 |
| 内部服务 | AnalysisService.get_messages_by_time_range | 应用与时间区间，返回指定列的消息元组列表 | 消息记录列表 |
| 内部服务 | AnalysisService.calculate_overview_indicators_by_messages | 消息列表，返回五个概览指标的原始值 | 指标字典 |
| 内部服务 | AnalysisService.calculate_pop_by_overview_indicators | 当期与上期两组指标值 | 环比字典，上期为零时取零 |
| 内部服务 | AnalysisService.calculate_trend_by_messages | 结束时间、回退天数与消息列表 | 四组横纵轴字典 |
| SQLAlchemy | db.session.query(Message).with_entities | 显式列投影加四个过滤条件 | 消息记录列表 |
| Redis | setex | 写缓存并设置一天过期时间 | 写入状态 |
| Redis | exists 与 get | 先判断存在再取值 | 缓存值字节串，反序列化为分析字典 |
| Python | json.loads 与 json.dumps | 缓存值的序列化与反序列化 | 字典与字符串互转 |

## Demo 示例

本讲的验证分三层：契约结构是否自洽、取数与计算口径是否正确、扩展字段是否对齐。

| 步骤 | 操作 | 期望 |
|---|---|---|
| 1 | 调 GET /analysis/{app_id} 并查看响应外层 | code 为 success，data 内是指标字典 |
| 2 | 核对 data 内的键 | 五个概览指标键与四组 _trend 键齐全，没有多余键 |
| 3 | 打开任一概览指标字典 | 成员固定为 data 与 pop 两个 |
| 4 | 核对一组趋势字典 | 成员固定为 x_axis 与 y_axis 两个 |
| 5 | 数 x_axis 与 y_axis 的长度 | 各为七，一一对应 |
| 6 | 把 x_axis 的时间戳转成日期 | 七个连续自然日，且与本地日期一致 |
| 7 | 核对 y_axis 某一项与概览指标的关系 | 该项等于对应日期当天的指标值 |
| 8 | 在空库的新应用上调接口 | 概览指标全为零，趋势为七个零值点，不报错 |
| 9 | 制造只有一条无答案消息的记录后调接口 | 该记录不计入会话数，口径与带答案记录一致 |
| 10 | 同一应用当天再调一次接口 | 响应内容与首次一致，命中缓存 |
| 11 | 换一个应用的标识调接口 | 返回该应用自己的数据，不串号 |
| 12 | 查 Redis 中该应用的键 | 键名由日期加应用标识组成，存活期不超过一天 |
| 13 | 调 POST /apps/{app_id}/conversations 并流式读取 | 最后一条消息带 total_token_count 与 total_price |
| 14 | 调 POST /openapi/chat 且选非流式模式 | 响应体含同名的两个字段，含义与调试链路一致 |
| 15 | 对比两条链路的字段类型 | total_token_count 为整型，total_price 为浮点，单位为元 |

第 7 步是口径一致性的判定点。同一天的纵轴值与概览指标不会相等，因为概览是七天窗口的聚合，纵轴是单日值，能对上的是"概览等于七天纵轴之和或按口径折算"这一层关系，不一致时先排查窗口切分。

第 15 步是两个链路对齐的判定点。字段名、类型、单位、零值语义四处必须一致，否则前端会写两套解析分支。

第 8 步验证的是零值路径。这是新应用最先触发的场景，也是两个除法指标判零逻辑的入口。

## 面试可能被问到的问题

**统计面板为什么用一个接口而不是拆成五个概览接口加四个趋势接口？**

因为环比需要拿上一周期的同口径数据对比，而概览与趋势都按同一套时间窗口切分。拆成九个接口意味着窗口切分要实现九遍，边界一旦有一处写成按当前时刻而非按零点对齐，并排展示的卡片与图表就会指向不同的时间区间。合成一个接口，口径只有一处实现，前端一次请求渲染整张面板，也避免了卡片先出、图表后到的闪烁。

**概览指标为什么用 data 与 pop 两个成员的字典，而不是把当期值与环比平铺成两个顶层键？**

用字典可以给五个指标复用同一套响应结构，前端解析时写一个循环就能拿到全部指标，平铺成十个顶层键则要针对每个指标写一遍取值逻辑。字典还让"新增一个指标"变成加一个键而不是加两个键，前端遍历逻辑不用改。

**pop 为零有哪几种来源，前端应该如何区分？**

两种来源：上一周期没有数据，以及上一周期的指标值本身为零。两种情况下环比都无法定义，实现统一写成零。文档里必须写明，否则前端拿到零会同时解释成没有变化与无法计算两种含义。

**x_axis 为什么用秒级时间戳而不是日期字符串？**

两个好处。前端图表组件可以直接把时间戳交给时间轴格式化逻辑，不需要在页面里再做一次字符串到日期的解析；同时坐标轴语义在响应体里是自解释的，读文档的人看一眼就知道每个点对应哪天。

**x_axis 上放的是一天区间的起点还是终点时间戳？**

起点。统计窗口是左闭右开的区间，每个点代表从该时间戳起的那一天。放终点会让前端格式化后显示成次日，曲线整体错位一天。

**缓存键为什么把日期拼进键里？**

为了让缓存天然按天失效。键随日期变化，昨天算出的结果今天再也命中不了，代码里不需要写任何是否过期的判断，也不需要在跨天时刻主动清理旧键。配合写缓存时设置的一天过期时间，旧键即使残留也不会长期占用内存。

**缓存读取时为什么选择吞掉异常并回落到重新计算，而不是直接报错？**

这是可用性与性能的取舍。缓存服务短暂不可用时，接口退化成全量计算仍然能返回正确结果，只是不再享受缓存带来的加速。反过来，若直接抛错，缓存故障就会让统计面板整体不可用，而这条接口的数据完全可以实时算出来。

**统计范围怎么覆盖调试、开放接口与 Web APP 三类调用？**

三个入口最终都落到同一张消息表上，统计服务以消息记录为唯一事实源，不区分调用来源。这样不需要在消息表上增加来源字段，新增调用入口时也不会出现统计遗漏。

**应用没有发布时为什么也能统计出数据？**

因为统计口径不以发布状态为过滤条件。调试阶段的调用同样写入消息记录，统计服务只按应用标识与时间窗口取数。文档写清之后，前端在未发布状态下也要照常渲染面板而不是显示空状态。

**平均会话互动数在会话数为零时怎么处理，为什么必须判零？**

取零。乘除法之前先判断分母是否为零，否则会直接抛异常。新应用刚接入还没有任何有效对话时就会出现会话数为零的情况，这是这条接口上线后最先会被触发的路径。同样的判零也适用于总耗时为零的场景。

**文本输出速度的分子与分母分别是什么，结果的单位是什么？**

分子是时间窗内所有消息的 total_token_count 之和，分母是所有消息的 latency 之和。结果是单位时间内的 token 产出量，用来衡量模型侧的响应性能。

**为什么小数型结果要显式转成 float？**

Python 的整数除法结果很小时会得到浮点数，而某些统计值在除法结果极小时会被表示成科学计数法，直接返回给前端会让展示层出现难读的字符串形态。显式转成 float 让 JSON 序列化得到规整的小数表示。

**查询消息表时为什么加上答案非空这一条过滤？**

消息表同时保存用户提问与 AI 回答两类记录，统计的是完成了一次有效交互。只有带答案的消息才应该进入计数，少了这条过滤，全部会话数会翻倍，因为一次一问一答会算成两条消息。

**时间窗口为什么按零点对齐而不是按当前时刻？**

因为环比要求两个周期等长且边界对齐。如果当前周期从现在往前推七天、上一周期从七天前的同一时刻往前推七天，两段区间的自然日边界就错开了，活跃用户数这种按天去重的指标会出现不可比的结果。对齐到零点之后每个周期恰好是七个完整自然日。

**调试接口新增的 token 与成本字段为什么放在最后一条消息上？**

流式响应的消息条数由模型输出长度决定，如果每条消息都携带累计值，服务端就得在每次下发前重复计算并序列化两个数值。压到最后一条消息上，服务端只在流结束时算一次，前端在结束前不显示这两项，结束时那一帧才拿到完整数值。

**海外模型的价格为什么要先换算成人民币再参与计算？**

因为落库的总价统一是人民币口径。如果直接把美元单价乘以 token 数再求和，同一张消息表里会混进两种币种，费用消耗指标无法直接相加，成本控制也就失去了依据。

**开放对话接口与调试接口的字段扩展为什么要保持完全一致？**

调试链路与开放链路是同一个应用的两种调用方式，字段名、单位、零值语义一旦有差异，前端就要按调用来源写两套解析规则。一致之后前端在两个页面上的展示逻辑可以完全复用，开放接口覆盖流式与非流式两种模式也是同一个道理。

## 参考文档

- [Flask 官方文档](https://flask.palletsprojects.com/zh-cn/stable/)：对应「授权边界与统计范围」与「运行前置与工程结构」两节，用于确认路由参数声明、JSON 响应构造与服务启动方式。
- [Redis 命令文档](https://redis.io/docs/latest/commands/setex/)：对应「缓存键设计与数据新鲜度」一节，用于确认带过期时间的写入命令与键过期机制。
- [SQLAlchemy 2.0 ORM 查询指南](https://docs.sqlalchemy.org/en/20/orm/queryguide/index.html)：对应「统计服务的实现骨架与取数窗口」一节，用于确认列投影与过滤条件的写法。

## 总结

- 接口边界由页面元素反推：指标卡对应五个概览指标的 data 与 pop，折线图对应四组 _trend 字典，整张面板最终收敛为一个 GET /analysis/{app_id} 接口。
- 概览指标与趋势明细在响应体里并列，字段名前缀互不重叠，趋势用 x_axis 与 y_axis 承载横纵轴，横轴取当天零点的时间戳。
- 取数口径写进文档才算落地：统计覆盖调试、开放接口与 Web APP 三类调用，应用是否发布不影响统计，时间窗口按零点对齐以保证环比同口径。
- 缓存键把日期拼进去，实现天然的按天失效，再配一天过期时间与异常回落策略，缓存故障不会让接口整体不可用。
- 指标计算有两条硬性边界：会话数与总耗时为零时必须判零，环比在上期值为零时取零，小数结果统一转 float 规避科学计数法。
- token 与成本两个字段是统计链路的数据来源，调试接口与开放接口保持字段名、类型、单位、零值语义四者一致，并统一附加在最后一条消息上。
- 模型层只依赖 internal.model 的统一导出入口，账号与应用模型上的懒加载属性遵循自动提交上下文、flush 取主键、回写标识三步套路。

相关度：100%。是否需要继续：否。代码是否可运行：是。
