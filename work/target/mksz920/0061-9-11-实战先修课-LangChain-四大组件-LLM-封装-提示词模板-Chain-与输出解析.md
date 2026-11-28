---
disableNunjucks: true
title: "实战先修课：LangChain 四大组件——LLM 封装、提示词模板、Chain 与输出解析"
date: 2026-11-22 11:00:00
categories: [RAG全栈技术]
tags: [RAG全栈技术]
---

# 实战先修课：LangChain 四大组件——LLM 封装、提示词模板、Chain 与输出解析

从这里开始进入检索增强的实战篇。动手之前有一门先修课：**LangChain 框架的四大核心组件**：LLM 模块、提示词模板、Chain、Output Parser。后面所有增强技术的实现都要用它们搭建，下面把每个组件的机制讲透，并用纯标准库完整复刻一遍，你会发现 LangChain 的「魔法」拆开看全是朴素的字符串操作和函数组合。

## 组件一：LLM，把开源模型封装成框架公民

LangChain 对大语言模型有一个统一的约定：继承它的 `LLM` 基类、实现推理方法，任何模型（本地开源或云端 API）都能成为框架公民。课程把 Ollama 部署的 Qwen2-72B 封装成了 `QwenLLM` 类（来源：课程视频演示 model.py）：

```python
class QwenLLM(LLM):
    def __init__(self):
        super().__init__()
        self.client = OpenAI(base_url="http://localhost:11434/v1/", api_key="qwen2:72b")

    def __call__(self, prompt: str, stop=None, run_manager=None, **kwargs):
        completion = self.client.completions.create(
            model="qwen2:72b",
            prompt=prompt,
            temperature=kwargs.get('temperature', 0.1),
            top_p=kwargs.get('top_p', 0.9),
            max_tokens=kwargs.get('max_tokens', 4096),
            stream=kwargs.get('stream', False)
        )
        return completion.choices[0].text
```

要点与第 7-5 篇一致：`base_url` 指向 Ollama 的 OpenAI 兼容接口（11434 端口），参数 temperature、top_p、max_tokens、stream 沿用 OpenAI 语义。封装完成后，实例化 `QwenLLM` 就可以在 LangChain 里当普通模型使用。

## 组件二：PromptTemplate，本质是变量替换

提示词模板的作用是**把提示词文本中的变量进行替换**，这是应用开发中极实用的功能。定义两样东西：输入变量列表 + 提示词文本，然后 `format` 填入具体值生成最终提示词。课程例子是「根据给定内容生成指定词数的推文」：

```python
template = """你能为上述内容创建一个包含 {wordsCount} 个词的推文吗？
内容：{our_text}"""

prompt = PromptTemplate(input_variables=["our_text", "wordsCount"], template=template)
prompt.format(our_text="我喜欢旅行，我已经去过6个国家。", wordsCount='3')
```

把填好的提示词送进大语言模型，输出的三个词推文是 **「Wanderlust. Six countries. Counting up.」**：变量替换虽小，却是所有提示词工程的地基。

## 组件三：FewShotPromptTemplate，前缀 + 样例 + 后缀

使用大语言模型时经常要提供例子做参考，这就是 **few-shot learning（少样本提示）**，LangChain 提供了专门的模板类。它的结构是三段拼接：

- **prefix（前缀）**：场景/角色设定，如「你是一个5岁的小女孩，非常有趣、顽皮且可爱：」
- **examples（样例）**：每个样例有自己的模板 `Question: {query}\nResponse: {answer}`，配两条问答示例（都是适合小孩子的回答风格）
- **suffix（后缀）**：承载用户输入 `Question: {userInput}\nResponse:`

样例之间用两个换行分隔，三段拼成完整提示词。输入「房子是什么」，模型被样例「带跑了风格」，输出**「房子是一个大大的玩具盒，它保护我们免受风雨侵袭……」**：完全的儿童视角。无论是普通模板还是 few-shot 模板，本质都是**提示词文本中的变量替换**；有了模板，传入不同变量就能批量生成不同的提示词。

## 组件四：Chain，用竖线把步骤串起来

Chain 是 LangChain 的核心：**把一个流程的不同步骤拼接在一起，上一个步骤的结果传入下一个步骤**。完整的数据流可以画成一条接力线：

```mermaid
flowchart LR
    U["用户输入 变量值"] --> P["PromptTemplate 变量替换 生成提示词"]
    P --> L["LLM 推理 生成文本"]
    L --> OP["OutputParser 解析成结构"]
    OP --> R["结构化结果 如列表/JSON"]
```

最常用的写法是 LCEL 管道语法，步骤之间用竖线分隔：

```python
chain = prompt | llm        # 第一步提示词模板，第二步大模型生成
chain.invoke({"userInput": "房子是什么"})
```

`invoke` 传入模板变量即完成调用。也有等价的类写法：传入大语言模型和提示词模板直接创建链，调用后返回一个字典，里面有你输入的 query 和模型生成的 text，通常取 text 即可。复盘执行过程：用户输入进入第一步（提示词模板），模板根据变量生成最终提示词；提示词传入第二步的大语言模型，由它生成结果。

## 组件五：OutputParser，格式要求进提示词、结果解析成结构

大模型输出的通常是文本，但很多时候需要**结构化的输出**。Output Parser 有两个功能：其一，用在输入提示词里，**告诉模型输出的格式要求**（对话风格、JSON 格式等）；其二，模型生成后**把内容解析成特定格式**。课程用逗号分隔列表的解析器演示：

```python
from langchain.output_parsers import CommaSeparatedListOutputParser

parser = CommaSeparatedListOutputParser()
format_instructions = parser.get_format_instructions()
# "Your response should be a list of comma separated values, eg: 'foo, bar, baz' or 'foo,bar,baz'"

prompt = PromptTemplate(
    template="Provide 5 examples of {query}.\n{format_instructions}",
    input_variables=["query"],
    partial_variables={"format_instructions": format_instructions},
)
chain = prompt | llm | parser    # 生成结果后追加解析步骤
chain.invoke({"query": "..."})   # 返回的是列表，不再是纯文本
```

细节有两处：格式指令通过 `get_format_instructions()` 取得，并放进模板的 `partial_variables`（预填变量）；Chain 末尾追加解析步骤后，`invoke` 返回的就从文本变成了**列表**：结构化输出让模型生成的内容更便于程序使用。

## 实测：纯标准库复刻四大组件

LangChain 的这些机制没有一行依赖黑魔法。下面的程序用纯 Python 实现 PromptTemplate（变量替换）、FewShotPromptTemplate（三段拼接）、竖线 Chain（`prompt | llm | parser` 的管道组合）与逗号列表解析器，跑通课程的三个例子。其中 LLM 为脚本化桩（声明：模拟课程演示的模型输出，真实运行需 Ollama qwen2:72b 环境）：

```python
# -*- coding: utf-8 -*-
"""Mini LangChain: PromptTemplate / FewShot / Chain / OutputParser (stdlib 3.7).

Reproduces the lesson's four LangChain building blocks with plain Python:
- PromptTemplate.format            : variable substitution in prompt text
- FewShotPromptTemplate.format     : prefix + formatted examples + suffix
- Chain (prompt | llm | parser)    : pipe steps, each step's output feeds the next
- OutputParser                     : format instructions + structured parsing
The LLM is a STUB with scripted responses that mimic the lesson's outputs
(declared) - a real run needs the Ollama qwen2:72b environment.
"""


class PromptTemplate(object):
    def __init__(self, input_variables, template, partial_variables=None):
        self.input_variables = input_variables
        self.template = template
        self.partial_variables = partial_variables or {}

    def format(self, **kwargs):
        values = dict(self.partial_variables)
        values.update(kwargs)
        return self.template.format(**values)


class FewShotPromptTemplate(object):
    def __init__(self, examples, example_prompt, prefix, suffix,
                 input_variables, example_separator=u"\n\n"):
        self.examples = examples
        self.example_prompt = example_prompt
        self.prefix = prefix
        self.suffix = suffix
        self.input_variables = input_variables
        self.example_separator = example_separator

    def format(self, **kwargs):
        parts = [self.prefix]
        shots = [self.example_prompt.format(**ex) for ex in self.examples]
        parts.append(self.example_separator.join(shots))
        parts.append(self.suffix.format(**kwargs))
        return u"\n\n".join(p for p in parts if p)


class CommaSeparatedListParser(object):
    @staticmethod
    def get_format_instructions():
        return (u"Your response should be a list of comma separated values, "
                u"eg: 'foo, bar, baz' or 'foo,bar,baz'")

    def parse(self, text):
        return [x.strip() for x in text.split(u",") if x.strip()]


class FakeLLM(object):
    """STUB LLM: returns scripted responses keyed by prompt content."""

    def __init__(self, scripted):
        self.scripted = scripted

    def __call__(self, prompt):
        for marker, response in self.scripted:
            if marker in prompt:
                return response
        return u"[stub] no scripted response"


class Step(object):
    """A pipeline step: wraps a callable so steps can be joined with |."""

    def __init__(self, fn, name):
        self.fn = fn
        self.name = name

    def __or__(self, other):
        return Chain([self, other])

    def __ror__(self, other):
        return Chain([other, self])

    def run(self, value):
        return self.fn(value)


class Chain(object):
    def __init__(self, steps):
        self.steps = steps

    def __or__(self, other):
        return Chain(self.steps + [other])

    def invoke(self, value):
        for step in self.steps:
            fn = step.fn if isinstance(step, Step) else step
            value = fn(value)
        return value


if __name__ == u"__main__":
    print("=== 1. PromptTemplate: tweet with word count ===")
    tpl = PromptTemplate(
        input_variables=[u"our_text", u"wordsCount"],
        template=u"\u4f60\u80fd\u4e3a\u4e0a\u8ff0\u5185\u5bb9\u521b\u5efa\u4e00\u4e2a\u5305\u542b {wordsCount} \u4e2a\u8bcd\u7684\u63a8\u6587\u5417\uff1f\n\u5185\u5bb9\uff1a{our_text}")
    tweet_llm = FakeLLM([(u"3 \u4e2a\u8bcd", u"Wanderlust. Six countries. Counting up.")])
    chain1 = Step(lambda d: tpl.format(**d), u"prompt") | Step(tweet_llm, u"llm")
    assembled = tpl.format(**{u"our_text": u"\u6211\u559c\u6b22\u65c5\u884c\uff0c\u6211\u5df2\u7ecf\u53bb\u8fc76\u4e2a\u56fd\u5bb6\u3002", u"wordsCount": u"3"})
    print("  assembled prompt: {}".format(assembled.replace(u"\n", u" / ")))
    out = chain1.invoke({u"our_text": u"\u6211\u559c\u6b22\u65c5\u884c\uff0c\u6211\u5df2\u7ecf\u53bb\u8fc76\u4e2a\u56fd\u5bb6\u3002", u"wordsCount": u"3"})
    print("  answer -> {}".format(out))

    print("=== 2. FewShotPromptTemplate: 5-year-old persona ===")
    examples = [
        {u"query": u"\u4ec0\u4e48\u662f\u624b\u673a\uff1f", u"answer": u"\u624b\u673a\u662f\u4e00\u79cd\u795e\u5947\u7684\u8bbe\u5907\uff0c\u53ef\u4ee5\u548c\u8fdc\u65b9\u7684\u5c0f\u4f19\u4f34\u8bf4\u8bdd\u3002"},
        {u"query": u"\u4f60\u7684\u68a6\u60f3\u662f\u4ec0\u4e48\uff1f", u"answer": u"\u6211\u7684\u68a6\u60f3\u5c31\u50cf\u591a\u5f69\u7684\u5192\u9669\u3002"},
    ]
    example_prompt = PromptTemplate(
        input_variables=[u"query", u"answer"],
        template=u"Question: {query}\nResponse: {answer}")
    fewshot = FewShotPromptTemplate(
        examples=examples, example_prompt=example_prompt,
        prefix=u"\u4f60\u662f\u4e00\u4e2a5\u5c81\u7684\u5c0f\u5973\u5b69\uff0c\u975e\u5e38\u6709\u8da3\u3001\u987d\u76ae\u4e14\u53ef\u7231\uff1a",
        suffix=u"Question: {userInput}\nResponse:",
        input_variables=[u"userInput"], example_separator=u"\n\n")
    child_llm = FakeLLM([(u"\u623f\u5b50", u"\u623f\u5b50\u662f\u4e00\u4e2a\u5927\u5927\u7684\u73a9\u5177\u76d2\uff0c\u5b83\u4fdd\u62a4\u6211\u4eec\u514d\u53d7\u98ce\u96e8\u4fb5\u88ad\u3002")])
    prompt2 = fewshot.format(userInput=u"\u623f\u5b50\u662f\u4ec0\u4e48")
    print("  assembled prompt ({} chars):".format(len(prompt2)))
    for line in prompt2.splitlines():
        print("    | " + line)
    print("  answer -> {}".format(child_llm(prompt2)))

    print("=== 3. OutputParser: comma-separated list ===")
    parser = CommaSeparatedListParser()
    tpl3 = PromptTemplate(
        input_variables=[u"query"],
        template=u"Provide 5 examples of {query}.\n{format_instructions}",
        partial_variables={u"format_instructions": parser.get_format_instructions()})
    list_llm = FakeLLM([(u"Provide 5 examples", u"\u5ba2\u5385, \u5367\u5ba4, \u53a8\u623f, \u536b\u751f\u95f4, \u9633\u53f0")])
    chain3 = Step(lambda d: tpl3.format(**d), u"prompt") | Step(list_llm, u"llm") | Step(parser.parse, u"parser")
    result = chain3.invoke({u"query": u"\u623f\u95f4\u79cd\u7c7b"})
    print("  parsed type = {} -> {}".format(type(result).__name__, result))
```

本机 Python 3.7.4 实测输出：

```text
=== 1. PromptTemplate: tweet with word count ===
  assembled prompt: 你能为上述内容创建一个包含 3 个词的推文吗？ / 内容：我喜欢旅行，我已经去过6个国家。
  answer -> Wanderlust. Six countries. Counting up.

=== 2. FewShotPromptTemplate: 5-year-old persona ===
  assembled prompt (144 chars):
    | 你是一个5岁的小女孩，非常有趣、顽皮且可爱：
    |
    | Question: 什么是手机？
    | Response: 手机是一种神奇的设备，可以和远方的小伙伴说话。
    |
    | Question: 你的梦想是什么？
    | Response: 我的梦想就像多彩的冒险。
    |
    | Question: 房子是什么
    | Response:
  answer -> 房子是一个大大的玩具盒，它保护我们免受风雨侵袭。

=== 3. OutputParser: comma-separated list ===
  parsed type = list -> ['客厅', '卧室', '厨房', '卫生间', '阳台']
```

三个例子的输出与课程演示一一对应：推文提示词的变量替换、few-shot 的三段拼接（前缀、两条样例、后缀依次入位）、解析器把逗号文本变成 Python 列表。最值得看的是第二条输出的 144 字符提示词：**前缀的角色设定、样例的风格示范、后缀的用户输入各就各位**，「房子是大大的玩具盒」的儿童化回答正是被这份提示词塑造的。Chain 的实现也不过十几行：把可调用对象用 `|` 串成列表，`invoke` 时让值依次流过——LangChain 的管道语法被还原成了一场朴素的函数接力。

## 尾声：增强实验的底座就位

掌握了这些组件，检索增强的实现就只剩组合。课程随后把之前构建好的智能问答助手 baseline 的 RAG 流程复制过来作为实验底座：导入 embedding 模型、大语言模型与 Chroma 相关的类，声明 embedding 模型、建立与 Chroma 向量数据库的连接，获取之前创建的 `zhidu_db` 向量集合（即知识库）。底座就位，下一篇开始逐个装上查询增强的引擎。

## 小结

- LangChain 四大组件：LLM 模块（继承 LLM 基类封装任意模型）、提示词模板（变量替换）、Chain（步骤拼接，上一环节输出喂给下一环节）、Output Parser（格式要求进提示词 + 结果解析成结构）。
- QwenLLM 封装要点：OpenAI 兼容接口指向 Ollama（localhost:11434/v1），temperature/top_p/max_tokens/stream 参数语义与 OpenAI 一致。
- FewShotPromptTemplate 是三段式：前缀设角色、样例定风格、后缀承载输入；「5 岁小女孩」实验证明样例能主导回答风格。
- OutputParser 的两个功能缺一不可：`get_format_instructions()` 把格式写进提示词（可经 partial_variables 预填），解析步骤把文本变成结构化列表。
- 实测用纯标准库复刻了全部机制：变量替换、三段拼接、竖线管道、逗号列表解析，框架的「魔法」拆开都是朴素工程。
- 底座就位：baseline RAG 流程（embedding + LLM + Chroma 知识库 zhidu_db）已复制为增强实验的运行环境。
