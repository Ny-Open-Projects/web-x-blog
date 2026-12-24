---
title: "AI Agent全面进阶: Agent问答建议服务实现与Prompt编写"
date: 2026-11-16 09:30:00
categories: [AI Agent全栈开发, 响应模块开发与升级]
tags: [建议问题, 结构化输出, Prompt模板, 列表输出, 历史上下文, 兜底降级]
---

# AI Agent全面进阶: Agent问答建议服务实现与Prompt编写

回答完一段话，界面下方浮出三个问题：「大语言模型有哪些应用场景」「有哪些开源的大语言模型」「LLM 与 Agent 是什么关系」。点一下就能接着问，用户不必自己想下一句。

这一讲实现这个服务。输入是一段历史对话文本，输出是一个字符串列表，最多三条。做法与前两讲完全同构：模板、结构化输出、取字段、兜底。

一句话结论：这个服务的全部难点在「把历史压成一段能喂进去的文本」和「让模型只返回三个短问题」，链本身只有两段。

## 纲要

- 建议问题出现在哪两个页面
- 为什么单独发一次请求
- 方法签名与返回值
- 一行提示词够不够
- `SuggestedQuestions` 的约束怎么写
- 列表字段的结构化输出
- 人类消息为什么不能用 f-string
- 链里为什么没有 query
- 提取结果与截断到三条
- 两组实测输入
- 历史文本从哪来
- 这套服务的工程缺口

## 两个页面上的同一个功能

第一个入口在应用编排页，一个开关叫用户问题建议，可以开也可以关。开启之后，每次应用回复完成，页面下方会出现三条建议。

第二个入口在发布后的 Web 对话页。应用发布时如果开了这个功能，访客每轮对话结束都能看到三条建议。同一个服务，两个前端消费。

交互上有一点值得说明：建议问题不是跟着回答一起流式推下来的，而是在回复结束后，前端另外发一次请求去取。这个设计的好处是主链路不被拖慢，坏处是多一次往返。

| 入口 | 开关位置 | 触发时机 | 请求方 |
|---|---|---|---|
| 应用编排调试 | 编排页开关 | 每轮回复结束 | 调试页 |
| 发布后 Web 对话 | 发布配置继承 | 每轮回复结束 | 访客页 |
| 开放 API | 由调用方决定 | 由调用方决定 | 第三方服务 |

## 为什么单独一次请求

把建议问题塞进流式响应里也能做，多推一个事件就行。但那样有三个代价。

一是延迟。建议问题要等回答生成完才能算准，如果挂在同一条流上，用户会看到回答已经结束、连接还挂着等建议。单独请求可以让主链路干净收尾。

二是可关。开关关掉时，主链路一行代码都不用改，前端不请求就完事。挂在流里就要在服务端判断开关，多一个分支。

三是可缓存。同一个会话连续两次请求建议问题，结果可以复用。独立接口才好加缓存，混在流里没法做。

代价是用户点一下才能看到建议，中间有个几百毫秒的空窗。前端通常用骨架占位遮掉这段时间。

```mermaid
sequenceDiagram
    participant U as 用户
    participant F as 前端
    participant A as Agent 接口
    participant S as 建议问题服务
    U->>F: 发送提问
    F->>A: 流式请求
    A-->>F: 逐帧文本
    A-->>F: 结束帧
    F->>S: 请求建议问题, 带上历史
    S->>S: 拼历史文本, 调链
    S-->>F: 返回至多三条
    F-->>U: 渲染建议按钮
```

图里最后两步是串行的，所以前端要处理「回答已出、建议未到」这个中间态。做得好是骨架屏，做得差是突然冒出三条把布局顶开。

## 方法签名

方法挂在会话服务上，与摘要、会话名同属一个类。参数只有一个 `histories`，类型字符串；返回值是字符串列表。

为什么历史用一段字符串而不是消息对象列表？因为要送进模板的是一个文本块。让调用方先拼好，服务只负责生成，职责更清楚。如果传消息列表，服务里还要做格式化，等于把两件事混在一起。

外部怎么拼这段历史由调用方决定：可以取最近十轮，可以按 token 预算截，也可以只取最近三条。课程里明确说这两种策略都可以，服务不关心。

| 参数 | 类型 | 含义 | 约束 |
|---|---|---|---|
| `histories` | `str` | 已格式化的历史对话 | 建议控制在模型上下文预算内 |
| 返回 | `list[str]` | 建议问题列表 | 最多三条，失败返回空列表 |

## 一行提示词

系统消息的内容是一句话：请根据传递的历史信息预测人类最后可能会问的三个问题。

这句话短得让人怀疑够不够。够的原因在于约束不在提示词里，而在结构化模型里。提示词只交代任务与数量，字段结构、字符上限、输出格式都由 Pydantic 模型的描述承担。

这也是这三讲共同的写法：提示词越短，模型越不会自作主张加开场白；约束越靠结构，越不依赖模型的理解力。

反过来，如果只写提示词不绑结构，模型会返回「好的，根据对话历史，我预测用户可能会问：1. ... 2. ... 3. ...」，你还得写正则去剥前缀。结构化输出把这段剥前缀的活省掉了。

## 列表字段怎么约束

`SuggestedQuestions` 继承同一个 Pydantic 基类，只有一个字段 `questions`，类型是字符串列表，描述是建议问题列表。

约束写在类注释里，两句。第一句交代任务与长度：预测人类最可能会问的三个问题，每个问题保持在五十字符以内。第二句交代格式：生成的内容必须是指定模式的 JSON 格式数组，并给了一个形如三个问题字符串的示例。

为什么要专门写格式？因为这里是列表而不是标量。标量字段的类型在 schema 里一目了然，列表元素的形状则需要示例来说明。不给示例，模型可能返回对象数组，每个对象带 `question` 与 `reason` 两个键，代码里取出来就是一串字典。

五十字符这个上限不是随便定的。建议按钮在界面上是一行，超过五十字符会被 CSS 截断成省略号，用户看不到完整问题，点了也不知道会问什么。

这里可以对比前一讲：会话名的字段有三个，靠字段顺序实现思维链；建议问题只有一个列表字段，没有推理步骤。不是不需要推理，而是这个任务的推理空间太小，多一个字段只会多耗 token。

| 服务 | 字段数 | 输出形状 | 是否有推理字段 |
|---|---|---|---|
| 摘要 | 无固定字段 | 纯字符串 | 不需要 |
| 会话名 | 三 | 对象 | 有，语言类型与理由 |
| 建议问题 | 一 | 字符串列表 | 无 |

## 人类消息不能用 f-string

模板的第二条是 human 消息，内容写 `{histories}` 这个占位符。

这一处有一个极易犯的错：顺手写成 f-string。写成 f-string 之后，`histories` 在构造模板的瞬间就被替换成实际值，模板里不再有占位符。链在 `invoke` 时拿到的字典里那个 `histories` 键就无处可填，结果是把整段历史固化进了模板，同一个模板对象无法复用第二次。

症状很隐蔽：单次调用看起来完全正常，因为历史确实进去了；只有当你复用模板或者换一段历史时才暴露，输出还是上一段历史的问题。

判断方法很简单，看一眼模板字符串里还有没有那对花括号。有，就是占位符；没有，就是已经被填死了。

## 链里为什么没有 query

复制上一讲的代码过来之后，要删掉一处：`invoke` 的入参里没有 `query`。

原因是模板的占位符只有一个，叫 `histories`。多传一个键不报错，LangChain 会忽略多余的键，但它会让人误以为模板里还有别的槽位。少传才会报错。

链只有两段：模板与结构化模型。没有字符解析器，因为返回值是对象；也没有第二个模型，因为不需要二次加工。

温度设 0。建议问题要的是稳定，同一个会话刷新两次应该给同样的三条，否则用户会觉得界面在乱跳。

## 提取与截断

调用之后不能直接返回结果，要做两层防护。

第一层是 `try`。与前一讲同样的理由：模型可能不返回结构，中转接口可能根本不支持函数调用。捕获到异常只记日志，不抛出去。

第二层是属性判断。拿到对象后先判空，再判有没有 `questions` 属性，两个都满足才取值。取不到就保持空列表。

最后一道是截断。提示词要求三个，模型可能给五个。多给的直接切掉前三条，不报错也不重试。为什么不重试？因为多给说明模型理解了任务，只是数量没守住，重试一次的收益小于延迟成本。

返回空列表是一个合法的结果。前端拿到空数组就不渲染建议区，比返回 `None` 让前端判空更省事。

## 两组实测

第一组拿一段关于大语言模型与 Agent 的对话当历史，返回三条：大语言模型的主要功能是什么、Agent 的作用是什么、如何与 Agent 协同工作。

第二组换成一句「Python 是一门很强大的编程语言」，返回三条：Python 的未来会如何发展、Python 可以解决哪些问题、为什么选择 Python 而不是其他语言。

两组都守住了三条与五十字符两个约束。第二组更有意思，输入只是一句陈述，没有提问，模型仍然推出了三个方向：发展方向、能力边界、选型理由。这三个方向恰好是技术选型时最常问的三类问题。

| 历史输入 | 返回条数 | 问题方向 |
|---|---|---|
| 大语言模型与 Agent 的对话 | 3 | 功能、作用、协同 |
| Python 是一门强大的语言 | 3 | 发展趋势、能力边界、选型对比 |

## 历史文本从哪来

这一讲服务只接收一段字符串，历史的组装留到后面的讲次。组装有两条路。

按条数取：最近十轮，一轮一对消息，拼成带角色标签的文本。简单，但同样十轮，短对话可能只有几百 token，长对话可能爆掉。

按 token 取：从最新往回累加，超过预算就停。复杂一点，但能保证不超上下文。多数产品用这条。

拼装格式建议与摘要服务保持一致，都用角色标签加分行的形式。同一个项目里两种历史格式会让模型在不同任务上表现不一致，排查时也很难判断问题出在格式还是内容。

还有一处细节：历史里要不要包含当前这一轮？建议问题是在回答之后生成的，所以当前这一轮应该包含，模型才知道用户刚问完什么。这也解释了为什么这个请求必须在流结束后发，早发就少了最后一条 AI 回答。

## 工程缺口

功能通了，产品化还差几处。

去重。同一段历史连续请求两次，模型可能给出措辞略有不同的三条。前端做一层按相似度的去重，或者后端加短时缓存。

缓存。以会话 ID 加最后一条消息 ID 为键缓存结果，命中就直接返回。这个功能调用频率高，缓存收益明显。

空历史。首轮提问之前没有历史，此时请求会得到三条凭空生成的问题。要么前端不请求，要么服务里判空直接返回空列表。

失败静默。异常只记日志不抛出是对的，但要有计数，否则线上一直返回空列表也没人发现。

与摘要的重复调用。同一轮对话结束，可能同时触发摘要、会话名、建议问题三次模型调用。合并成一次调用、让模型一次输出三种结果，是一个可行的优化方向，代价是 schema 变复杂、任何一段失败都会拖累全部。

| 缺口 | 当前 | 补法 |
|---|---|---|
| 重复建议 | 不处理 | 前端按相似度去重或后端缓存 |
| 缓存 | 无 | 会话 ID 加末条消息 ID 为键 |
| 空历史 | 仍会调用 | 判空返回空列表 |
| 失败监控 | 只有日志 | 加计数与告警 |
| 调用次数 | 每轮三次 | 合并为一次多字段输出 |

## 代码

本讲改两个文件：实体文件加模板与结构化模型，服务文件加生成方法。

```text
internal/
├── entity/
│   └── conversation_entity.py   本篇新增 建议问题模板与 SuggestedQuestions
├── service/
│   └── conversation_service.py  本篇新增 generate_suggested_questions
└── handler/
    └── app_handler.py           本篇修改 ping 改为测试建议问题
```

服务文件到这一讲已经三个方法齐全，贴整份。其中 `summary` 与 `generate_conversation_name` 分别在第 07、08 讲详细讲过，本篇只看最后一个方法。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
import logging
from dataclasses import dataclass

from injector import inject
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from langchain_openai import ChatOpenAI

from internal.entity.conversation_entity import (
    SUMMARIZER_TEMPLATE,
    CONVERSATION_NAME_TEMPLATE,
    ConversationInfo,
    SUGGESTED_QUESTIONS_TEMPLATE,
    SuggestedQuestions,
)
from pkg.sqlalchemy import SQLAlchemy
from .base_service import BaseService


@inject
@dataclass
class ConversationService(BaseService):
    """会话服务"""
    db: SQLAlchemy

    @classmethod
    def summary(cls, human_message: str, ai_message: str, old_summary: str = "") -> str:
        """根据传递的人类消息、AI消息还有原始的摘要信息总结生成一段新的摘要"""
        # 1.创建prompt
        prompt = ChatPromptTemplate.from_template(SUMMARIZER_TEMPLATE)

        # 2.构建大语言模型实例，并且将大语言模型的温度调低，降低幻觉的概率
        llm = ChatOpenAI(model="gpt-4o-mini", temperature=0.5)

        # 3.构建链应用
        summary_chain = prompt | llm | StrOutputParser()

        # 4.调用链并获取新摘要信息
        new_summary = summary_chain.invoke({
            "summary": old_summary,
            "new_lines": f"Human: {human_message}\nAI: {ai_message}",
        })

        return new_summary

    @classmethod
    def generate_conversation_name(cls, query: str) -> str:
        """根据传递的query生成对应的会话名字，并且语言与用户的输入保持一致"""
        # 1.创建prompt
        prompt = ChatPromptTemplate.from_messages([
            ("system", CONVERSATION_NAME_TEMPLATE),
            ("human", "{query}")
        ])

        # 2.构建大语言模型实例，并且将大语言模型的温度调低，降低幻觉的概率
        llm = ChatOpenAI(model="gpt-4o-mini", temperature=0)
        structured_llm = llm.with_structured_output(ConversationInfo)

        # 3.构建链应用
        chain = prompt | structured_llm

        # 4.提取并整理query，截取长度过长的部分
        if len(query) > 2000:
            query = query[:300] + "...[TRUNCATED]..." + query[-300:]
        query = query.replace("\n", " ")

        # 5.调用链并获取会话信息
        conversation_info = chain.invoke({"query": query})

        # 6.提取会话名称
        name = "新的会话"
        try:
            if conversation_info and hasattr(conversation_info, "subject"):
                name = conversation_info.subject
        except Exception as e:
            logging.exception(f"提取会话名称出错, conversation_info: {conversation_info}, 错误信息: {str(e)}")
        if len(name) > 75:
            name = name[:75] + "..."

        return name

    @classmethod
    def generate_suggested_questions(cls, histories: str) -> list[str]:
        """根据传递的历史信息生成最多不超过3个的建议问题"""
        # 1.创建prompt
        prompt = ChatPromptTemplate.from_messages([
            ("system", SUGGESTED_QUESTIONS_TEMPLATE),
            ("human", "{histories}")
        ])

        # 2.构建大语言模型实例，并且将大语言模型的温度调低，降低幻觉的概率
        llm = ChatOpenAI(model="gpt-4o-mini", temperature=0)
        structured_llm = llm.with_structured_output(SuggestedQuestions)

        # 3.构建链应用
        chain = prompt | structured_llm

        # 4.调用链并获取建议问题列表
        suggested_questions = chain.invoke({"histories": histories})

        # 5.提取建议问题列表
        questions = []
        try:
            if suggested_questions and hasattr(suggested_questions, "questions"):
                questions = suggested_questions.questions
        except Exception as e:
            logging.exception(f"生成建议问题出错, suggested_questions: {suggested_questions}, 错误信息: {str(e)}")
        if len(questions) > 3:
            questions = questions[:3]

        return questions
```

`generate_suggested_questions` 一共五步：建模板、建模型并绑结构、串链、调用、提取。与第 08 讲的方法相比，少了输入截断与换行处理，因为历史文本是由调用方拼好的，长度控制在拼装那一步做。多了最后一段长度截断，因为列表长度不可控。

模板常量与结构化模型都在 `conversation_entity.py` 里。这份文件的整份内容已在第 07 讲贴过，本篇不重复搬运。对照那份文件可以看到 `SUGGESTED_QUESTIONS_TEMPLATE` 只有一行，`SuggestedQuestions` 的类注释里带一个三元素的 JSON 数组示例。

账本里还有几段本讲的零碎快照：单独一行的模型构造、单独一行的链构造、一段带 `except` 但没有 `try` 的残缺片段。这些是画面里的中间状态或投影片段，语法不完整，不搬运。`pkg/sqlalchemy` 下的两个文件是项目基础设施，与本文主题无关，也不搬运。

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| `langchain_core.prompts` | `ChatPromptTemplate.from_messages(list)` | 角色与模板的二元组列表 | `ChatPromptTemplate` |
| `langchain_openai` | `ChatOpenAI(model, temperature)` | 温度 0 保稳定 | `ChatOpenAI` |
| `ChatOpenAI` | `.with_structured_output(Model)` | 传列表字段的模型 | 绑定结构的模型 |
| LangChain | `prompt \| structured_llm` | 两段链，无解析器 | `RunnableSequence` |
| `RunnableSequence` | `.invoke({"histories": text})` | 键与占位符同名 | `SuggestedQuestions` 实例 |
| `langchain_core.pydantic_v1` | `Field(description=...)` | 列表字段同样需要描述 | 字段描述符 |
| Python | `list[str]` | 元素类型声明 | 类型注解 |
| Python | `questions[:3]` | 取前三个 | 新列表 |
| Python | `len(x)` | 长度判断 | `int` |
| Python | `logging.exception(msg)` | 记录异常与堆栈 | `None` |

列表字段在 schema 里对应 JSON 的数组类型，元素类型由注解决定。所以 `list[str]` 与 `list[int]` 生成的是两种不同的 schema，模型看到的要求也不同。写错元素类型不会在 Python 运行时报错，但会让模型返回数字，代码里再拿去拼界面就出问题。

## Demo 示例

没有可以独立运行的脚本，依赖项目容器与模型密钥。验证方式是改测试接口，换几段历史看输出形态。

```text
验证步骤
1. 把一段关于大语言模型的问答拼成历史文本，调接口，确认返回三条
2. 换成一句陈述句 Python 是一门强大的编程语言，确认仍返回三条且方向合理
3. 检查每条长度，确认不超过五十字符
4. 把历史换成超长文本，确认调用仍能返回，只是变慢
5. 传空字符串，确认不抛异常，返回空列表或三条泛泛的问题
6. 把模型名改成不存在的值，确认返回空列表且日志有记录
7. 连续调用两次同样的历史，确认结果高度一致，说明温度 0 生效
8. 把模板里的花括号改成 f-string 写法，重跑，观察结果是否被固定成上一次的历史
```

第 8 步复现的是本讲最容易犯的错。改完之后你会发现无论传什么历史，输出都围绕第一次那段内容，因为占位符已经在上一步被填死了。第 5 步验证空输入，这一条在真实接口上经常被漏掉，上线后表现为首轮对话就冒出三条凭空的问题。

## 面试可能被问到的问题

**建议问题为什么要单独发一次请求，不跟回答一起流下来？**

三个原因：主链路可以干净收尾，不用挂着等建议生成；开关关掉时前端不请求就行，服务端不加分支；独立接口才好加缓存。代价是回答与建议之间有个空窗，需要骨架屏遮掉。

**为什么传字符串而不是消息对象列表？**

因为模板需要的是一个文本块。让调用方先拼好，服务只负责生成，职责清楚。传消息列表的话，格式化逻辑就进了服务，取最近几轮与按 token 截这两件事会混在一起。

**提示词只有一句话，够吗？**

够，因为约束不在提示词里。数量与任务由这句话交代，字段结构、字符上限、JSON 形状由 Pydantic 模型的描述承担。提示词越短，模型越不容易加开场白。

**列表字段为什么必须给示例？**

标量的类型在 schema 里一目了然，列表元素的形状需要示例才能说清。不给示例，模型可能返回对象数组而不是字符串数组，代码里取出来是一串字典，直接渲染就出错。

**五十字符的上限是怎么来的？**

界面约束。建议按钮一行展示，超出会被样式截断成省略号，用户看不到完整问题，点了也不知道会问什么。上限写进类注释里，模型才会遵守。

**人类消息为什么不能用 f-string？**

f-string 在构造模板的瞬间就把变量替换成实际值，模板里不再有占位符。链调用时传的字典无处可填，模板被固定成某一次的历史。单次调用看不出问题，换历史或复用模板才暴露。

**怎么快速判断模板有没有被填死？**

看模板字符串里还有没有那对花括号。有就是占位符，调用时填；没有就是已经被替换成实际内容了。

**链里为什么没有 `query` 这个键？**

模板只有一个占位符 `histories`。多传键 LangChain 会忽略，不报错，但会误导后来的人以为模板里还有别的槽位。少传才会抛错，所以入参要和占位符严格对齐。

**温度为什么设 0？**

建议问题要稳定。同一段历史刷新两次给不同的三条，用户会觉得界面在乱跳。这个任务的答案空间小，不需要创造性，稳定比多样重要。

**模型给了五条怎么办？**

切掉前三条，不报错也不重试。多给说明模型理解了任务，只是数量没守住。重试一次的收益小于延迟成本，用户等的是三条可点的按钮。

**为什么异常只记日志不往外抛？**

这是附加功能，失败不该影响主流程。用户在等的是回答，建议问题拿不到就不渲染那一块。抛出异常会把整个接口变成 500，代价远大于收益。

**返回空列表还是 `None`？**

空列表。前端拿到空数组直接不渲染，少一次判空。返回 `None` 的话每个消费方都要写一层防御。

**历史里要不要包含当前这一轮？**

要。建议问题是在回答之后生成的，模型需要知道用户刚问完什么、助手答了什么。这也是这个请求必须等流结束才发的原因，早发就少了最后一条 AI 回答。

**历史按条数取还是按 token 取？**

按 token 更稳。同样十轮，短对话几百 token，长对话可能爆掉上下文。按 token 从最新往回累加，超预算就停，能保证不超限。

**同一轮对话触发三次模型调用，能优化吗？**

可以合并成一次调用，让模型一次输出摘要、标题、建议问题三个字段。收益是省两次往返，代价是 schema 变复杂，任何一段解析失败都会拖累全部。会话少的时候不值得，会话密集时值得。

**这个功能上线后最常见的线上问题是什么？**

建议问题与上下文对不上。原因多半是历史拼装错位，比如把上一条回答拼到了当前提问之前，或者只取了人类的问句没取 AI 的回答。模型只能根据给它的文本推测，给了错的文本，建议再合理也是错的。

## 参考文档

- [LangChain Structured Output](https://python.langchain.com/docs/concepts/structured_outputs/)：对应结构化输出一节，列表字段的 schema 生成规则
- [LangChain Prompt Templates](https://python.langchain.com/docs/concepts/prompt_templates/)：对应占位符一节，`from_messages` 与变量填充的时机
- [Pydantic 字段说明](https://docs.pydantic.dev/latest/concepts/fields/)：对应列表字段一节，`Field` 描述与元素类型注解

## 总结

本篇补上会话服务的第三个方法，要点如下。

- **独立请求换三个好处**：主链路干净收尾、开关可关、接口可缓存，代价是一段需要骨架屏遮挡的空窗。
- **提示词只管任务**：一句话交代做什么与做几个，结构与格式交给 Pydantic 模型，模型不容易加开场白。
- **列表必须给示例**：标量类型自明，列表元素形状要靠示例说清，否则容易返回对象数组。
- **字符上限来自界面**：五十字符对应按钮一行，写进类注释模型才会守。
- **占位符不能被 f-string 填死**：模板里保留花括号，`invoke` 才能填；填死的症状是换历史仍返回旧内容。
- **入参与占位符严格对齐**：多传键不报错但误导，少传才报错，链里不该出现 `query`。
- **三层防护缺一不可**：`try` 兜异常、`hasattr` 判属性、切片截到三条，失败返回空列表而非 `None`。
- **历史拼装决定质量**：按 token 取比按条数取稳，且必须包含当前这一轮，拼错位是线上最常见的问题。

相关度：100%。是否需要继续：否。代码是否可运行：否。
