---
title: "AI Agent全面进阶: ChatModel使用函数调用的技巧与流程"
date: 2026-11-15 23:48:00
categories: [AI Agent全栈开发, 插件功能开发]
tags: [bind_tools, tool_calls, ToolMessage, tool_choice, ChatOpenAI, RunnablePassthrough, 工具调用循环, LangSmith]
---

# AI Agent全面进阶: ChatModel使用函数调用的技巧与流程

工具写好了，模型还不知道它们存在。这一篇解决的就是最后一公里：把工具挂到模型上，让模型自己决定调不调、调哪个、传什么。机制上它只有两个新东西，`bind_tools` 负责挂载，`tool_calls` 负责接收调用意图。剩下的活是把意图执行掉，再把结果拼回消息列表。一句话结论：`bind_tools` 是 `bind` 加一层格式转换的语法糖，工具调用的完整流程是模型给意图、代码执行、结果回传这三步的循环。

## 纲要

- 原生 OpenAI 请求里工具是怎么传的
- `bind` 绑定的到底是什么
- `bind_tools` 的源码：包装 `bind` 加转换
- `tool_choice` 四个取值的实际含义
- 挂载工具后模型返回什么
- 用 `tool_calls` 长度判断走哪条分支
- 拼装四条消息的顺序与理由
- `ToolMessage` 为什么必须带 `tool_call_id`
- 这套流程为什么已经是 Agent
- 它在可维护性与可观测性上的代价

## 原生请求里的工具参数

先看不用框架时怎么写。OpenAI 的对话补全接口接受四个参数：模型名、消息列表、工具列表、工具选择方案。

```python
completion = client.chat.completions.create(
    model="gpt-3.5-turbo-16k",
    messages=messages,
    tools=tools,
    tool_choice="auto"
)
```

这四个参数就是工具调用的全部输入。模型拿到工具列表后，会结合消息列表里的用户提问，决定是直接回答，还是返回一个「我要调这个工具，参数是这些」的结构化结果。

把这个请求体拆开看，会发现四样东西全是运行时参数：模型名、消息、工具、选择方案。运行时参数意味着它们不改变模型本身，只改变这一次调用的行为。LangChain 的 `Runnable` 体系里，绑定运行时参数的方法叫 `bind`。

所以 `bind` 不是某种特殊的工具机制，它就是「把这个参数固定住，返回一个带该参数的新对象」。前面课程里用它固定过温度，这里用它固定工具列表，本质完全一样。

## bind_tools 只是语法糖

如果每次都手写 `convert_to_openai_tool` 再 `bind(tools=...)`，代码会很难看。LangChain 为此在支持函数调用的 ChatModel 上加了一个方法 `bind_tools`。

它的源码不长，核心是两段：先把工具列表逐个转格式，再处理选择方案。

```python
def bind_tools(self, tools):
    # ... (省略部分代码)
    if tool_choice == "any":
        tool_choice = "required"
    elif isinstance(tool_choice, bool):
        tool_choice = "required"
    elif isinstance(tool_choice, dict):
        tool_names = [formatted_tool["function"]["name"]
        for formatted_tool in formatted_tools]
        if not any(tool_name == tool_choice["function"]["name"]
        for tool_name in tool_names):
            raise ValueError(
                f"tool choice {tool_choice} was specified, but the only "
                f"provided tools were {tool_names}."
            )
    else:
        raise ValueError(
            f"unrecognized tool_choice type. Expected str, bool or dict. "
            f"Received: {tool_choice}"
        )
    kwargs["tool_choice"] = tool_choice
    return super().bind(tools=formatted_tools, **kwargs)
```

这段是节选，省掉了格式转换与参数收集的部分，但关键逻辑都在。

第一段是 `tool_choice` 的归一化。`any` 会被翻译成 `required`，布尔值 `True` 也翻译成 `required`。这两个别名来自不同时期的 API 习惯，框架在这里做兼容。

第二段是字典形态的校验。当 `tool_choice` 传的是一个具体工具的指定对象时，代码会检查这个工具名是否真的在传入的工具列表里，不在就抛 `ValueError`。这个校验很有必要，因为指定一个不存在的工具时，API 那边的报错信息往往很含糊。

最后一句 `return super().bind(tools=formatted_tools, **kwargs)` 是收口。转换后的工具列表通过 `bind` 挂上去，其他参数原样透传。

所以 `bind_tools` 等于三步：转换格式、校验选择方案、调用 `bind`。理解了这一点，就不会把它当成黑盒。

### tool_choice 的四个取值

| 取值 | 含义 | 典型场景 |
|---|---|---|
| `auto` | 模型自行决定调不调、调哪个 | 默认值，绝大多数对话场景 |
| `none` | 禁止调用任何工具 | 需要纯文本回答时强制约束 |
| `required` | 必须调用工具，至少一个 | 流程上要求先查数据再回答 |
| `any` | 旧版别名，等价于 `required` | 兼容历史代码 |

`required` 这个约束在工程上很有用。比如一个查询类应用，业务上不允许模型凭记忆瞎答，就必须先调工具拿数据。设成 `required` 后，模型没有直接作答的选项，只能给出调用意图。

不传这个参数时，`bind_tools` 会走默认的 `auto`。这也是最常用的配置，因为大多数场景要的正是「该调就调，不该调就别调」。

## 挂载之后模型返回什么

这是最容易困惑的一步。挂载工具后，模型可能返回两种东西，形态完全不同。

第一种是正常文本，`content` 有内容，`tool_calls` 是空列表。第二种是调用意图，`content` 为空，`tool_calls` 里装着一条或多条调用请求，每条包含三个字段：工具名、参数、调用 ID。

所以判断逻辑很直接：看 `tool_calls` 的长度。

```mermaid
sequenceDiagram
    participant U as 用户提问
    participant C as 链应用
    participant M as 绑定工具的模型
    participant T as 工具
    U->>C: 广州现在天气怎样，穿什么
    C->>M: 系统消息 + 人类消息
    M-->>C: AIMessage, content 空, tool_calls 一条
    C->>C: 取 name 查 tool_dict 得到工具
    C->>T: invoke(args)
    T-->>C: 天气 JSON 字符串
    C->>C: 组装 ToolMessage 带 tool_call_id
    C->>M: 四条消息再请求一次
    M-->>U: 最终回答，含穿搭建议
```

图里有个容易忽略的细节：第二次请求发给了同一个模型。因为消息列表里已经有工具结果，模型不会再发起调用，它只会组织语言。素材里提到第二次换成不带工具的模型也行，确实如此，因为这一步不需要工具能力。但用同一个对象更省事，也避免两套配置漂移。

`tool_calls` 是个列表，因为模型可以一次发起多个调用。这个设计对应真实需求：问「上海天气怎么样，顺便查一下奥运会中国代表团拿了几块金牌」，一次请求就能拿到两个调用意图，并行执行比串行快得多。

## 拼装四条消息

要把结果回传给模型，消息列表必须完整。这不是可选项，是协议要求。

第一条是系统消息，来自提示词模板里的 system 段。第二条是人类消息，即用户的原始提问。第三条是模型刚返回的那条 AI 消息，里面带着 `tool_calls`。第四条是工具消息，装着执行结果。

顺序不能乱，第三条必须原样保留。原因是模型需要看到自己刚才发起的调用，才能把工具结果与调用意图对应上。如果你自己拼一条只带工具结果的 AI 消息塞进去，模型会认为这是它凭空生成的内容，行为不可预期。

拼装代码有两种写法。素材里用的是先调 `prompt.invoke(query).to_messages()` 拿到前两条，再 `append` AI 消息，最后循环 `append` 工具消息。另一种是手动构造三条消息对象。前者更稳，因为系统提示词的内容由模板决定，不用手工抄。

第四条消息的类型是 `ToolMessage`，它必须带 `tool_call_id`。这个字段是唯一的关联凭证：模型看到两条工具调用、两条工具结果时，靠 ID 而不是顺序来匹配。少了这个字段，API 会直接报错，因为协议无法完成配对。

## 完整流程的代码

把工具定义、提示词、模型绑定、链应用、调用处理连起来，就是完整脚本。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
import json
import os
from typing import Type, Any

import dotenv
import requests
from langchain_community.tools import GoogleSerperRun
from langchain_community.utilities import GoogleSerperAPIWrapper
from langchain_core.messages import ToolMessage
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.pydantic_v1 import Field, BaseModel
from langchain_core.runnables import RunnablePassthrough
from langchain_core.tools import BaseTool
from langchain_openai import ChatOpenAI

dotenv.load_dotenv()


class GaodeWeatherArgsSchema(BaseModel):
    city: str = Field(description="需要查询天气预报的目标城市，例如：广州")


class GoogleSerperArgsSchema(BaseModel):
    query: str = Field(description="执行谷歌搜索的查询语句")


class GaodeWeatherTool(BaseTool):
    """根据传入的城市名查询天气"""
    name = "gaode_weather"
    description = "当你想询问天气或与天气相关的问题时的工具。"
    args_schema: Type[BaseModel] = GaodeWeatherArgsSchema

    def _run(self, *args: Any, **kwargs: Any) -> str:
        """运行工具获取对应城市的天气预报"""
        try:
            # 1.获取高德API秘钥，如果没有则抛出错误
            gaode_api_key = os.getenv("GAODE_API_KEY")
            if not gaode_api_key:
                return f"高德开放平台API秘钥未配置"

            # 2.提取传递的城市名字并查询行政编码
            city = kwargs.get("city", "")
            session = requests.session()
            api_domain = "https://restapi.amap.com/v3"
            city_response = session.request(
                method="GET",
                url=f"{api_domain}/config/district?keywords={city}&subdistrict=0&extensions=all&key={gaode_api_key}",
                headers={"Content-Type": "application/json; charset=utf-8"},
            )
            city_response.raise_for_status()
            city_data = city_response.json()

            # 3.提取行政编码调用天气预报查询接口
            if city_data.get("info") == "OK":
                if len(city_data.get("districts")) > 0:
                    ad_code = city_data["districts"][0]["adcode"]

                    weather_response = session.request(
                        method="GET",
                        url=f"{api_domain}/weather/weatherInfo?city={ad_code}&extensions=all&key={gaode_api_key}&output=json",
                        headers={"Content-Type": "application/json; charset=utf-8"},
                    )
                    weather_response.raise_for_status()
                    weather_data = weather_response.json()
                    if weather_data.get("info") == "OK":
                        return json.dumps(weather_data)

            session.close()
            return f"获取{kwargs.get('city')}天气预报信息失败"
            # 4.整合天气预报信息并返回
        except Exception as e:
            return f"获取{kwargs.get('city')}天气预报信息失败"


# 1.定义工具列表
gaode_weather = GaodeWeatherTool()
google_serper = GoogleSerperRun(
    name="google_serper",
    description=(
        "一个低成本的谷歌搜索API。"
        "当你需要回答有关时事的问题时，可以调用该工具。"
        "该工具的输入是搜索查询语句。"
    ),
    args_schema=GoogleSerperArgsSchema,
    api_wrapper=GoogleSerperAPIWrapper(),
)
tool_dict = {
    gaode_weather.name: gaode_weather,
    google_serper.name: google_serper,
}
tools = [tool for tool in tool_dict.values()]

# 2.创建Prompt
prompt = ChatPromptTemplate.from_messages([
    (
        "system",
        "你是由OpenAI开发的聊天机器人，可以帮助用户回答问题，必要时刻请调用工具帮助用户解答，如果问题需要多个工具回答，请一次性调用所有工具，不要分步调用"
    ),
    ("human", "{query}"),
])

# 3.创建大语言模型并绑定工具
llm = ChatOpenAI(model="gpt-4o")
llm_with_tool = llm.bind_tools(tools=tools)

# 4.创建链应用
chain = {"query": RunnablePassthrough()} | prompt | llm_with_tool

# 5.调用链应用，并获取输出响应
query = "上海现在天气怎样，并且请用谷歌搜索工具查询一下2024年巴黎奥运会中国代表团共获得几枚金牌？"
resp = chain.invoke(query)
tool_calls = resp.tool_calls

# 6.判断是工具调用还是正常输出结果
if len(tool_calls) <= 0:
    print("生成内容: ", resp.content)
else:
    # 7.将历史的系统消息、人类消息、AI消息组合
    messages = prompt.invoke(query).to_messages()
    messages.append(resp)

    # 8.循环遍历所有工具调用信息
    for tool_call in tool_calls:
        tool = tool_dict.get(tool_call.get("name"))  # 获取需要执行的工具
        print("正在执行工具: ", tool.name)
        content = tool.invoke(tool_call.get("args"))  # 工具执行的内容/结果
        print("工具返回结果: ", content)
        tool_call_id = tool_call.get("id")
        messages.append(ToolMessage(
            content=content,
            tool_call_id=tool_call_id,
        ))
    print("输出内容: ", llm.invoke(messages).content)
```

几个值得单独说的点。

工具用字典管理，键是工具名。这不是炫技，是为了后面那句 `tool_dict.get(tool_call.get("name"))`。模型返回的调用意图里只有工具名，必须靠名字反查工具对象。也可以用列表加遍历匹配，但字典是 O(1)，代码也更干净。

```python
tool_dict = {
    'gaode_weather': gaode_weather,
    'google_serper': google_serper,
}
tools = [tool for tool in tool_dict.values()]
llm_with_tool = llm.bind_tools(tools=tools)
```

链应用的写法沿用前几章的范式。

```python
chain = {"query": RunnablePassthrough()} | prompt | llm_with_tool
```

`RunnablePassthrough` 把用户输入原样传下去，`{"query": ...}` 把它包装成模板需要的变量名，然后进提示词、进模型。整条链的输入是字符串，输出是 AI 消息。

模型这一行用的是 `gpt-4o`，素材口播里提过 `gpt-3.5-turbo-16k`，那是早期演示的模型，脚本已经换新。选哪个以账号可用为准，能力强的模型在工具选择上明显更准。

运行方式照旧。

```bash
pip install -r requirements.txt
python "study/57-ChatModel使用函数调用的技巧与流程/1.GPT模型绑定函数.py"
```

## 这套流程为什么算 Agent

到这一步，程序已经具备 Agent 的最小特征：它能根据用户输入自主决定是否使用外部能力，能执行动作，能基于执行结果继续推理。

区别在于自主性的上限。这里的循环只跑一次，模型发一次调用、代码执行一次、模型再总结一次，就结束。真正的 Agent 需要「思考、行动、观察、再思考」的多次循环，甚至要能自己判断任务是否完成。

所以这个例子的定位是：Agent 的单轮原型。它证明了「模型决策加代码执行」这条链路能跑通，也暴露了工程上的问题。

## 代价：可维护性与可观测性

素材里讲师自己点出了两个问题，都很实在。

第一个是可维护性。原本用 LCEL 拼链的代码很干净，一旦加入 `if` 判断、`for` 循环、消息拼装，链的优雅就消失了，代码退化成一坨过程式逻辑。这不是写法问题，是这套 API 的表达力边界：它只提供绑定与调用，不提供流程控制。

第二个是可观测性。在 LangSmith 里看一次运行，本该是一次完整调用，结果被拆成四条独立记录：提示词模板格式化、模型调用、工具执行、第二次模型调用。想追踪一次完整对话，得在四条记录里来回跳。这个问题的根源是循环写在 Python 里，框架看不见它。

这两个问题指向同一个方向：把流程控制交给框架。后面章节的 LangGraph 就是干这个的，用图来描述节点与边，循环变成图的一部分，可观测性也随之回来。

## 一个反直觉的现象

素材里有个值得单独拎出来的实验。问「马拉松世界纪录是多少」，模型没有调用搜索工具，直接答了两小时一分三十九秒。这个答案是错的，真实纪录是两小时零分三十五秒。

原因很典型：模型的训练语料里有旧纪录，它对这件事有「记忆」，于是不认为自己需要查。工具在那里，描述也写了「时事」，但模型判断「我知道，不用查」。

加了「帮我调用工具搜索一下」之后，它才去调，拿到了正确结果。

这个现象说明两件事。第一，工具调用的决策权在模型，不受开发者直接控制，`auto` 模式本质上是把选择权交出去了。第二，提示词对工具调用的影响非常大，同一个问题换个说法，行为可能完全不同。

工程上的应对有两手：需要强约束时把 `tool_choice` 设成 `required`；需要引导时在系统提示词里写清楚「涉及实时信息必须先查工具」。前者是硬约束，后者是软引导，按场景选。

## 目录结构

```text
study/
└── 57-ChatModel使用函数调用的技巧与流程/
    └── 1.GPT模型绑定函数.py
requirements.txt
.env
```

## 代码

原生 API 的工具传参形态。

```python
completion = client.chat.completions.create(
    model="gpt-3.5-turbo-16k",
    messages=messages,
    tools=tools,
    tool_choice="auto"
)
```

`bind_tools` 的源码节选。

```python
def bind_tools(self, tools):
    # ... (省略部分代码)
    if tool_choice == "any":
        tool_choice = "required"
    elif isinstance(tool_choice, bool):
        tool_choice = "required"
    elif isinstance(tool_choice, dict):
        tool_names = [formatted_tool["function"]["name"]
        for formatted_tool in formatted_tools]
        if not any(tool_name == tool_choice["function"]["name"]
        for tool_name in tool_names):
            raise ValueError(
                f"tool choice {tool_choice} was specified, but the only "
                f"provided tools were {tool_names}."
            )
    else:
        raise ValueError(
            f"unrecognized tool_choice type. Expected str, bool or dict. "
            f"Received: {tool_choice}"
        )
    kwargs["tool_choice"] = tool_choice
    return super().bind(tools=formatted_tools, **kwargs)
```

工具字典与绑定的最小骨架。

```python
tool_dict = {
    'gaode_weather': gaode_weather,
    'google_serper': google_serper,
}
tools = [tool for tool in tool_dict.values()]
llm_with_tool = llm.bind_tools(tools=tools)
```

链应用的组装。

```python
chain = {"query": RunnablePassthrough()} | prompt | llm_with_tool
```

完整脚本。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
import json
import os
from typing import Type, Any

import dotenv
import requests
from langchain_community.tools import GoogleSerperRun
from langchain_community.utilities import GoogleSerperAPIWrapper
from langchain_core.messages import ToolMessage
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.pydantic_v1 import Field, BaseModel
from langchain_core.runnables import RunnablePassthrough
from langchain_core.tools import BaseTool
from langchain_openai import ChatOpenAI

dotenv.load_dotenv()


class GaodeWeatherArgsSchema(BaseModel):
    city: str = Field(description="需要查询天气预报的目标城市，例如：广州")


class GoogleSerperArgsSchema(BaseModel):
    query: str = Field(description="执行谷歌搜索的查询语句")


class GaodeWeatherTool(BaseTool):
    """根据传入的城市名查询天气"""
    name = "gaode_weather"
    description = "当你想询问天气或与天气相关的问题时的工具。"
    args_schema: Type[BaseModel] = GaodeWeatherArgsSchema

    def _run(self, *args: Any, **kwargs: Any) -> str:
        """运行工具获取对应城市的天气预报"""
        try:
            # 1.获取高德API秘钥，如果没有则抛出错误
            gaode_api_key = os.getenv("GAODE_API_KEY")
            if not gaode_api_key:
                return f"高德开放平台API秘钥未配置"

            # 2.提取传递的城市名字并查询行政编码
            city = kwargs.get("city", "")
            session = requests.session()
            api_domain = "https://restapi.amap.com/v3"
            city_response = session.request(
                method="GET",
                url=f"{api_domain}/config/district?keywords={city}&subdistrict=0&extensions=all&key={gaode_api_key}",
                headers={"Content-Type": "application/json; charset=utf-8"},
            )
            city_response.raise_for_status()
            city_data = city_response.json()

            # 3.提取行政编码调用天气预报查询接口
            if city_data.get("info") == "OK":
                if len(city_data.get("districts")) > 0:
                    ad_code = city_data["districts"][0]["adcode"]

                    weather_response = session.request(
                        method="GET",
                        url=f"{api_domain}/weather/weatherInfo?city={ad_code}&extensions=all&key={gaode_api_key}&output=json",
                        headers={"Content-Type": "application/json; charset=utf-8"},
                    )
                    weather_response.raise_for_status()
                    weather_data = weather_response.json()
                    if weather_data.get("info") == "OK":
                        return json.dumps(weather_data)

            session.close()
            return f"获取{kwargs.get('city')}天气预报信息失败"
            # 4.整合天气预报信息并返回
        except Exception as e:
            return f"获取{kwargs.get('city')}天气预报信息失败"


# 1.定义工具列表
gaode_weather = GaodeWeatherTool()
google_serper = GoogleSerperRun(
    name="google_serper",
    description=(
        "一个低成本的谷歌搜索API。"
        "当你需要回答有关时事的问题时，可以调用该工具。"
        "该工具的输入是搜索查询语句。"
    ),
    args_schema=GoogleSerperArgsSchema,
    api_wrapper=GoogleSerperAPIWrapper(),
)
tool_dict = {
    gaode_weather.name: gaode_weather,
    google_serper.name: google_serper,
}
tools = [tool for tool in tool_dict.values()]

# 2.创建Prompt
prompt = ChatPromptTemplate.from_messages([
    (
        "system",
        "你是由OpenAI开发的聊天机器人，可以帮助用户回答问题，必要时刻请调用工具帮助用户解答，如果问题需要多个工具回答，请一次性调用所有工具，不要分步调用"
    ),
    ("human", "{query}"),
])

# 3.创建大语言模型并绑定工具
llm = ChatOpenAI(model="gpt-4o")
llm_with_tool = llm.bind_tools(tools=tools)

# 4.创建链应用
chain = {"query": RunnablePassthrough()} | prompt | llm_with_tool

# 5.调用链应用，并获取输出响应
query = "上海现在天气怎样，并且请用谷歌搜索工具查询一下2024年巴黎奥运会中国代表团共获得几枚金牌？"
resp = chain.invoke(query)
tool_calls = resp.tool_calls

# 6.判断是工具调用还是正常输出结果
if len(tool_calls) <= 0:
    print("生成内容: ", resp.content)
else:
    # 7.将历史的系统消息、人类消息、AI消息组合
    messages = prompt.invoke(query).to_messages()
    messages.append(resp)

    # 8.循环遍历所有工具调用信息
    for tool_call in tool_calls:
        tool = tool_dict.get(tool_call.get("name"))  # 获取需要执行的工具
        print("正在执行工具: ", tool.name)
        content = tool.invoke(tool_call.get("args"))  # 工具执行的内容/结果
        print("工具返回结果: ", content)
        tool_call_id = tool_call.get("id")
        messages.append(ToolMessage(
            content=content,
            tool_call_id=tool_call_id,
        ))
    print("输出内容: ", llm.invoke(messages).content)
```

运行命令。

```bash
pip install -r requirements.txt
python "study/57-ChatModel使用函数调用的技巧与流程/1.GPT模型绑定函数.py"
```

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| `langchain_openai` | `ChatOpenAI` | `model` 指定模型，可传 `temperature` | 模型实例 |
| `langchain_core.language_models` | `bind_tools` | 传工具列表，可传 `tool_choice` | 绑定了工具的新模型实例 |
| `langchain_core.runnables` | `bind` | 任意运行时参数，返回同类新实例 | 绑定后的 `Runnable` |
| `langchain_core.messages` | `AIMessage.tool_calls` | 只读属性，列表形态 | 调用意图列表，空表示未调用 |
| `langchain_core.messages` | `AIMessage.content` | 只读属性 | 文本内容，调用工具时为空串 |
| `langchain_core.messages` | `ToolMessage` | 必传 `content` 与 `tool_call_id` | 工具消息对象 |
| `langchain_core.prompts` | `ChatPromptTemplate.to_messages` | 需先 `invoke` 填充变量 | 消息列表 |
| `langchain_core.runnables` | `RunnablePassthrough` | 无参构造，原样透传输入 | `Runnable` |

## Demo 示例

完整可运行脚本路径 `study/57-ChatModel使用函数调用的技巧与流程/1.GPT模型绑定函数.py`。

运行前提：装好 `langchain-openai`、`langchain-community`、`python-dotenv`；`.env` 里配好 `OPENAI_API_KEY`、`GAODE_API_KEY`、`SERPER_API_KEY`；网络能访问 OpenAI 与高德、Serper 的服务。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
import json
import os
from typing import Type, Any

import dotenv
import requests
from langchain_community.tools import GoogleSerperRun
from langchain_community.utilities import GoogleSerperAPIWrapper
from langchain_core.messages import ToolMessage
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.pydantic_v1 import Field, BaseModel
from langchain_core.runnables import RunnablePassthrough
from langchain_core.tools import BaseTool
from langchain_openai import ChatOpenAI

dotenv.load_dotenv()


class GaodeWeatherArgsSchema(BaseModel):
    city: str = Field(description="需要查询天气预报的目标城市，例如：广州")


class GoogleSerperArgsSchema(BaseModel):
    query: str = Field(description="执行谷歌搜索的查询语句")


class GaodeWeatherTool(BaseTool):
    """根据传入的城市名查询天气"""
    name = "gaode_weather"
    description = "当你想询问天气或与天气相关的问题时的工具。"
    args_schema: Type[BaseModel] = GaodeWeatherArgsSchema

    def _run(self, *args: Any, **kwargs: Any) -> str:
        """运行工具获取对应城市的天气预报"""
        try:
            # 1.获取高德API秘钥，如果没有则抛出错误
            gaode_api_key = os.getenv("GAODE_API_KEY")
            if not gaode_api_key:
                return f"高德开放平台API秘钥未配置"

            # 2.提取传递的城市名字并查询行政编码
            city = kwargs.get("city", "")
            session = requests.session()
            api_domain = "https://restapi.amap.com/v3"
            city_response = session.request(
                method="GET",
                url=f"{api_domain}/config/district?keywords={city}&subdistrict=0&extensions=all&key={gaode_api_key}",
                headers={"Content-Type": "application/json; charset=utf-8"},
            )
            city_response.raise_for_status()
            city_data = city_response.json()

            # 3.提取行政编码调用天气预报查询接口
            if city_data.get("info") == "OK":
                if len(city_data.get("districts")) > 0:
                    ad_code = city_data["districts"][0]["adcode"]

                    weather_response = session.request(
                        method="GET",
                        url=f"{api_domain}/weather/weatherInfo?city={ad_code}&extensions=all&key={gaode_api_key}&output=json",
                        headers={"Content-Type": "application/json; charset=utf-8"},
                    )
                    weather_response.raise_for_status()
                    weather_data = weather_response.json()
                    if weather_data.get("info") == "OK":
                        return json.dumps(weather_data)

            session.close()
            return f"获取{kwargs.get('city')}天气预报信息失败"
            # 4.整合天气预报信息并返回
        except Exception as e:
            return f"获取{kwargs.get('city')}天气预报信息失败"


# 1.定义工具列表
gaode_weather = GaodeWeatherTool()
google_serper = GoogleSerperRun(
    name="google_serper",
    description=(
        "一个低成本的谷歌搜索API。"
        "当你需要回答有关时事的问题时，可以调用该工具。"
        "该工具的输入是搜索查询语句。"
    ),
    args_schema=GoogleSerperArgsSchema,
    api_wrapper=GoogleSerperAPIWrapper(),
)
tool_dict = {
    gaode_weather.name: gaode_weather,
    google_serper.name: google_serper,
}
tools = [tool for tool in tool_dict.values()]

# 2.创建Prompt
prompt = ChatPromptTemplate.from_messages([
    (
        "system",
        "你是由OpenAI开发的聊天机器人，可以帮助用户回答问题，必要时刻请调用工具帮助用户解答，如果问题需要多个工具回答，请一次性调用所有工具，不要分步调用"
    ),
    ("human", "{query}"),
])

# 3.创建大语言模型并绑定工具
llm = ChatOpenAI(model="gpt-4o")
llm_with_tool = llm.bind_tools(tools=tools)

# 4.创建链应用
chain = {"query": RunnablePassthrough()} | prompt | llm_with_tool

# 5.调用链应用，并获取输出响应
query = "上海现在天气怎样，并且请用谷歌搜索工具查询一下2024年巴黎奥运会中国代表团共获得几枚金牌？"
resp = chain.invoke(query)
tool_calls = resp.tool_calls

# 6.判断是工具调用还是正常输出结果
if len(tool_calls) <= 0:
    print("生成内容: ", resp.content)
else:
    # 7.将历史的系统消息、人类消息、AI消息组合
    messages = prompt.invoke(query).to_messages()
    messages.append(resp)

    # 8.循环遍历所有工具调用信息
    for tool_call in tool_calls:
        tool = tool_dict.get(tool_call.get("name"))  # 获取需要执行的工具
        print("正在执行工具: ", tool.name)
        content = tool.invoke(tool_call.get("args"))  # 工具执行的内容/结果
        print("工具返回结果: ", content)
        tool_call_id = tool_call.get("id")
        messages.append(ToolMessage(
            content=content,
            tool_call_id=tool_call_id,
        ))
    print("输出内容: ", llm.invoke(messages).content)
```

代码说明如下。

- 两个工具来自前面两讲，一个走 HTTP 接口，一个是现成类的二次封装，正好覆盖两种来源。
- `tool_dict` 的键取自 `tool.name`，保证与模型返回的调用意图里的名字一致。
- 系统提示词里那句「如果问题需要多个工具回答，请一次性调用所有工具」，是为了触发并行调用，减少往返轮次。
- `if len(tool_calls) <= 0` 是分支点，走生成内容还是走工具执行，全看这一句。
- 工具消息用 `tool_call_id` 与调用意图绑定，顺序无关，ID 必须对。
- 最后一次 `llm.invoke(messages).content` 只有 `.content` 有意义，此时不会再有 `tool_calls`。

技术点总结：工具调用的骨架是「绑定、判空、执行、回填、重问」。这五步在任何支持函数调用的框架里都成立，只是写法不同。

## 面试可能被问到的问题

**`bind_tools` 和 `bind` 是什么关系？**

`bind_tools` 是 `bind` 的上层封装。它先把工具列表转成模型能接受的格式，再校验 `tool_choice`，最后调用 `super().bind(tools=...)`。两者返回的都是新的模型实例，原实例不变。

**`bind` 绑定的是模型还是参数？**

参数。`bind` 不改变模型权重，只是把某些运行时参数固定在这个对象上，调用时自动带上。前面章节用它绑温度，这里用它绑工具列表，机制完全一致。

**`tool_choice` 的 `any` 和 `required` 有区别吗？**

没有实质区别。`any` 是旧版别名，源码里会被翻译成 `required`，布尔值 `True` 同样翻译成 `required`。新代码直接用 `required` 更清楚。

**模型返回调用意图时 `content` 是什么？**

通常是空字符串。这时有效信息在 `tool_calls` 里，包含工具名、参数、调用 ID。用 `content` 判断是否调用工具会误判，应该看 `tool_calls` 的长度。

**`tool_calls` 为什么是列表而不是单个对象？**

因为模型可以一次发起多个调用。用户一句话里包含多个需求时，一次请求就能拿到全部调用意图，代码可以并行或串行执行，省掉多次往返。

**为什么要把 AI 消息原样放回消息列表？**

模型需要看到自己发起过调用，才能把后续的工具结果与调用意图对应上。如果省略或改写这条消息，模型会认为工具结果是自己生成的内容，行为不可预期，甚至报协议错误。

**`ToolMessage` 的 `tool_call_id` 起什么作用？**

它是结果与调用意图的关联凭证。当有多个调用和多个结果时，靠 ID 匹配而不是靠顺序。缺这个字段，API 无法完成配对，直接报错。

**四条消息的顺序能调换吗？**

不能。系统消息在前，人类消息其次，AI 消息带调用意图，工具消息在最后。协议规定了这种因果顺序，调换会导致上下文语义混乱。

**这套流程算 Agent 吗？**

算单轮原型。它具备决策、执行、基于结果推理三个要素。但循环只跑一次，没有多轮自主迭代，也没有任务完成判断。完整 Agent 需要「思考、行动、观察」的多次循环。

**为什么说这段代码不好维护？**

因为流程控制回到了 Python 层。`if`、`for`、消息拼装混在链式调用里，原本声明式的链退化成过程式脚本。工具一多、分支一复杂，改动成本迅速上升。

**LangSmith 里为什么一次运行被拆成多条记录？**

因为循环写在 Python 里，框架只能看到每次独立的模型调用与工具调用，看不到它们组成的整体。要恢复完整视图，得把流程交给框架编排，让循环成为框架可感知的结构。

**模型明明有搜索工具为什么不去调？**

因为它判断自己知道答案。训练语料里有旧信息时，模型倾向于直接作答，不会主动纠错。这不是工具描述写得不好的问题，是模型的置信度判断。约束手段是 `tool_choice=required` 或在提示词里显式要求查证。

**怎么提高模型主动调用工具的概率？**

三招。工具描述写清触发场景，用「时事」「最新」这类词给信号；系统提示词里明确要求涉及时效信息必须先查；必要时把 `tool_choice` 设成 `required` 强制调用。前两招是软引导，第三招是硬约束。

**第二次请求为什么可以换用不带工具的模型？**

因为此时消息列表里已经有工具结果，模型的任务只是组织语言。它不需要再发起调用，有没有工具能力都不影响。用同一个模型更省事，避免两套配置不一致。

**工具执行抛异常该怎么处理？**

不能让异常穿透到链路外。两种做法：在工具内部兜住，返回一句可读的错误提示；或者在执行处 `try` 捕获，把错误信息作为 `ToolMessage` 的内容回传。后者让模型知道失败原因，能向用户解释或换个方案。

**如果模型一次返回多个调用，执行顺序有要求吗？**

通常没有依赖，可以并行。但如果后一个调用依赖前一个的结果，就必须串行，并且要重新问一次模型而不是自己拼参数。判断依据是调用之间有没有数据依赖。

## 参考文档

- [OpenAI 函数调用指南](https://platform.openai.com/docs/guides/function-calling)：对应 `tools`、`tool_choice` 与响应中的调用结构
- [LangChain 工具调用指南](https://python.langchain.com/docs/how_to/tool_calling/)：对应 `bind_tools` 的用法与多轮调用流程
- [LangChain 消息类型](https://python.langchain.com/docs/concepts/messages/)：对应 `AIMessage`、`ToolMessage` 与 `tool_call_id` 的协议约束

## 总结

本篇围绕 ChatModel 的工具绑定与调用流程，要点如下。

- **四样运行时参数**：模型名、消息、工具、选择方案，都是每次调用可变的东西，`bind` 就是把它们固定住。
- **`bind_tools` 三步走**：转换格式、校验选择方案、调用 `bind`，不是黑盒，源码很短。
- **`tool_choice` 四取值**：`auto` 自主判断、`none` 禁止、`required` 强制、`any` 是旧别名，默认走 `auto`。
- **看结构不看文本**：调用意图表现为 `content` 为空加 `tool_calls` 非空，判断依据只能是后者。
- **四条消息缺一不可**：系统、人类、AI、工具，AI 消息必须原样保留，工具消息必须带 `tool_call_id`。
- **已是 Agent 原型**：决策、执行、基于结果推理三要素齐备，但循环只跑一次，属于单轮形态。
- **代价指向 LangGraph**：流程控制留在 Python 里导致代码难维护、链路难观测，下一章用图结构收编。

相关度：100%。是否需要继续：否。代码是否可运行：是。
