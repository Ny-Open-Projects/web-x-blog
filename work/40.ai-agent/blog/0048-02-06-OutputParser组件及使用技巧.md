---
title: "AI Agent全面进阶: OutputParser组件及使用技巧"
date: 2026-11-15 13:42:00
categories: [AI Agent全栈开发, LangChain入门]
tags: [OutputParser, 结构化输出, JSON, 提示词约定, 解析]
---

# AI Agent全面进阶: OutputParser组件及使用技巧

模型返回的是文本，业务需要的是结构化数据。本篇解释为什么需要输出解析器，给出预设提示加解析功能的公式，并用三个案例说明如何通过提示词约定格式，再用代码把文本转成数字、列表与字典。

## 纲要

- 问题：模型输出常带多余内容，分隔符不稳定
- 案例一：问一加一却返回整句，只需数字
- 案例二：动物名单用顿号或逗号分隔，解析逻辑易失效
- 案例三：JSON 前带说明文字，无法直接 loads
- 解决思路：提示词约定输出格式，再按规则解析
- 公式：输出解析器等于预设提示加解析功能
- 替代思路：不一定用解析器，可自己解析

## 为什么需要解析器

模型的输出是字符串，且不完全可控。问一加一等于几，常得到一加一等于二这样的整句，而业务只要数字二。让模型列三个动物，本次用顿号分隔，下次可能换成逗号或多说一句，按分隔符拆分的逻辑就会失效。让它返回 JSON，多数时候正常，但也可能在前面加一句好的，为你生成如下数据，导致直接解析失败。

解决方案分两步：先在提示词中明确输出规则，例如除了答案其他内容均不要返回，或给出示例格式让模型照着输出；再对拿到的文本按约定规律解析。三个案例分别可以转成数字、按换行与点号拆分得到动物列表、用 json.loads 加载为字典。

```mermaid
flowchart LR
    Q[用户问题] --> P[附加输出格式约定的提示]
    P --> M[大模型]
    M --> T[符合约定的文本]
    T --> R[按规则解析]
    R --> D[数字/列表/JSON]
```

| 案例 | 约定 | 解析动作 |
|---|---|---|
| 一加一 | 只返回答案 | 字符串转数字 |
| 三个动物 | 换行加序号示例 | 按换行与点号拆分 |
| JSON 数据 | 只返回 JSON | json.loads 加载 |

## 输出解析器的本质

输出解析器包含两部分：预设提示词告诉模型输出结构应该是什么样，解析功能负责把模型返回的文本转成目标数据。LangChain 把这两部分封装成组件，调用时模型按约定输出，解析器负责结构化，链条末端因此得到可直接使用的类型。

课程也提示了扩展思路：不一定非要用框架解析器，关键是让模型理解期望格式并按规律解析。只要提示词约定足够清晰，自己写几行解析代码同样可行，选择取决于复杂度与维护成本。

## 代码

以下代码逐字取自账本，未做任何改写。

```python
from langchain_core.output_parsers import StrOutputParser
parser = StrOutputParser()
content = parser.parse("你好，你是？")
```

```python
from langchain_core.output_parsers import JsonOutputParser
from langchain_core.prompts import ChatPromptTemplate
from pydantic import BaseModel, Field

class Joke(BaseModel):
    joke: str = Field(description="回答用户的冷笑话")
    punchline: str = Field(description="这个冷笑话的笑点")

parser = JsonOutputParser(pydantic_object=Joke)
prompt = ChatPromptTemplate.from_template(
    "请根据用户的提问进行回答。\n{format_instructions}\n{query}"
)
format_instructions = parser.get_format_instructions()
```

```python
llm = ChatOpenAI(model="gpt-3.5-turbo-16k")
prompt = ChatPromptTemplate.from_template("{query}")
parser = StrOutputParser()
content = parser.invoke(llm.invoke(prompt.invoke("你好，你是？")))
print(content)
```

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
import dotenv
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from langchain_openai import ChatOpenAI

dotenv.load_dotenv()

# 1.编排提示模板
prompt = ChatPromptTemplate.from_template("{query}")

# 2.构建大语言模型
llm = ChatOpenAI(model="gpt-3.5-turbo-16k")

# 3.创建字符串输出解析器
parser = StrOutputParser()

# 4.调用大语言模型生成结果并解析
content = parser.invoke(llm.invoke(prompt.invoke({"query": "你好，你是?"})))

print(content)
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
python "study/3-OutputParser组件及使用技巧/1.StrOutputParser使用技巧.py"
```

## API 速览

| 所属库 | API | 要点 | 作用 |
|---|---|---|---|
| langchain_core.output_parsers | `StrOutputParser` | 链尾解析 | 输出字符串 |
| 输出解析器 | 预设提示 | 约定输出结构 | 引导模型 |
| 输出解析器 | 解析功能 | 文本转数据 | 结构化结果 |
| Python | `json.loads` | 字符串转字典 | 解析 JSON |

## Demo 示例

```text
examples/
├── parse_number.py
├── parse_list.py
└── parse_json.py
```

运行说明：先不加格式约定观察输出的多余内容，再加约定与解析代码，对比结果是否稳定可直接使用。

技术点总结：约定输出格式与解析文本是一对配套动作，缺一不可。

## 面试可能被问到的问题

**为什么需要输出解析器？**

因为模型返回的是文本且带多余内容，业务需要结构化数据。

**模型输出有哪些典型问题？**

带解释性文字、分隔符不固定、JSON 前后夹带说明。

**一加一的案例如何解析？**

在提示中要求只返回答案，再把返回字符串转成数字。

**动物名单案例如何稳定解析？**

给出换行加序号的示例，输出后按换行拆分，再按点号取最后一项。

**JSON 案例为什么不能直接解析？**

因为模型可能在 JSON 前后加说明文字，导致加载失败。

**输出解析器的公式是什么？**

预设提示加解析功能。

**预设提示负责什么？**

告诉模型期望的输出结构，例如只返回答案或按示例输出。

**解析功能负责什么？**

把模型返回的文本按约定规则转成目标数据类型。

**可以不用框架解析器吗？**

可以，只要提示约定清晰，自己写解析逻辑同样可行。

**为什么分隔符解析容易失效？**

因为模型可能换用不同分隔符或添加额外内容。

**LangChain 中常用的解析器是什么？**

StrOutputParser，把模型输出解析为字符串，位于链尾。

**解析器在链条的哪个位置？**

位于模型之后，作为链条最后一环。

**为什么提示和解析要配套？**

因为解析规则依赖输出格式，格式若不约定就无法稳定解析。

**结构化输出对业务有什么意义？**

让返回值可直接进入后续逻辑，避免再从文本里手工提取。

## 参考文档

- [LangChain Output Parsers 文档](https://python.langchain.com/docs/concepts/output_parsers/)：对应解析器概念与用法。
- [OpenAI Playground](https://platform.openai.com/playground)：对应提示调试与输出观察。

## 总结

本篇围绕输出解析，要点如下。

- **文本不可直接用**：模型输出常带多余内容。
- **提示先约定**：明确格式或给示例。
- **再按规则解析**：转数字、列表或 JSON。
- **公式要记牢**：预设提示加解析功能。
- **位置在链尾**：模型之后统一处理。
- **可自研替代**：关键是约定与解析配套。

相关度：100%。是否需要继续：否。代码是否可运行：是。
