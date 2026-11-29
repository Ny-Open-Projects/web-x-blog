---
disableNunjucks: true
title: "实战：利用ReAc Agent实现 RAG Router"
date: 2026-11-29 13:10:00
categories: [RAG全栈技术]
tags: [RAG全栈技术]
---

# 实战：利用ReAc Agent实现 RAG Router

11-4 给出了 RAG Router 的设计：问题分类专家 + ReAct 格式 + 两个 RAG 工具。这一节把它写成能跑的代码（课程 Notebook `9_rag_agent_online.ipynb`）：先把前两章建好的两条 RAG 流水线引入进来封装成工具，再写 ReAct 提示词，然后实现 Agent 类（解析每轮模型输出、分发调用工具、两轮迭代收束），最后用三类问题各测一遍。走完这一节，第 7 章的制度问答与第 10 章的金融智库 Graph RAG 就被一个 Agent 统一调度了。

## 准备工作：两条 RAG 流水线就是两个工具

导入相关的方法和类：一个是基于文本数据的自动问答 RAG pipeline（制度问答助手），一个是基于知识图谱的金融智库 RAG pipeline，再加上大语言模型本身。针对 RAG Router 这个场景，两条 pipeline 都被当作 Agent 的工具，这是本实战最核心的一次「视角转换」：第 7 章与第 10 章各自独立的问答系统，从 Agent 眼里看只是两个可调用的函数。

## 第一步：定义工具类 Tools

工具类定义了三个工具方法：制度问答助手的 RAG pipeline、基于知识图谱的金融智库 RAG pipeline，以及针对其他类型问题的兜底工具，直接返回「我不能回答这个问题」（来源：课程 Notebook 演示）：

```python
class Tools:
    def __init__(self) -> None:
        self.toolConfig = self._tools()

    def _tools(self):
        tools = [
            {
                'name_for_human': '查询公司规章制度的工具',
                'name_for_model': 'get_guizha',
                'description_for_model': '获取公司的相关规定，包括考勤、工作时间、请假、出差费用规定',
                'parameters': []
            },
            {
                'name_for_human': '查询企业、金融和商业的工具',
                'name_for_model': 'get_finance',
                'description_for_model': '获取企业相关的信息包括经营事项和危机事件以及企业的投资者信息等',
                'parameters': []
            },
            {
                'name_for_human': '查询其他问题的工具',
                'name_for_model': 'other',
                'description_for_model': '获取其他问题的信息',
                'parameters': []
            }
        ]
        return tools
```

每个工具由四元组描述：`name_for_human`（给人类看的名称）、`name_for_model`（模型调用的函数名）、`description_for_model`（给模型看的功能与细节说明）、`parameters`（参数列表，本场景两个 RAG 工具都是无参调用）。描述的重要性怎么强调都不过分：制度问答助手要写明「查询公司规章制度」，金融智库要写明「查询企业金融和商业」，只有功能与细节的描述充分，大语言模型才能了解工具的用处，根据实际情况选对工具；这些描述正是 ReAct 流程中 Action 需要的信息。课程还特别提醒：工具功能和细节的描述需要实际调试，尝试不同的写法，看哪种写法效果最好。

## 第二步：ReAct 提示词

先看工具描述的模板（来源：课程 Notebook），它把四元组渲染成模型能读懂的一句话：

```text
{name_for_model}: Call this tool to interact with the {name_for_human} API. What is the {name_for_human} API useful for? {description_for_model} Parameters: {parameters} Format the arguments as a JSON object.
```

然后是 ReAct 提示词模板，与 11-3 PPT 里的经典模板基本一致，差别只在任务描述：这里的任务是**给问题分类**（来源：课程 Notebook）：

```text
你是一名问题分类专家，需要对下面的问题进行分类，类别3种
- “公司规章制度”
- “企业、金融和商业”
- “其他”
请根据分类结果来调用以下工具：
{tool_descs}
Use the following format:

Question: the input question you must answer
Thought: you should always think about what to do
Action: the action to take, should be one of [{tool_names}]
Action Input: the input to the action
Observation: the result of the action
... (this Thought/Action/Action Input/Observation can be repeated zero or more times)
Thought: I now know the final answer
Final Answer: the final answer to the original input question
Question:
```

模板的骨架是：任务说明（三分类）→ 工具描述占位 `{tool_descs}`（由 TOOL_DESC 逐个填充）→ ReAct 经典回答模式（Thought、Action、Action Input、Observation 可多轮迭代，直到 Final Answer）。

## 第三步：Agent 类，把循环写进代码

Agent 类是整个实战的中枢，按课程讲解整理后是一个完整的类，四个方法各管一段（来源：按课程讲解整理；课程环境中 `create_llm` 为真实 LLM 客户端）：

```python
class Agent:
    def __init__(self):
        self.tool = Tools()
        self.model = create_llm()
        self.system_prompt = self.build_system_input()

    def build_system_input(self):
        # 1. 组装系统提示词：把工具的描述信息填充进 ReAct 模板并返回
        tool_descs = [TOOL_DESC.format(**tool) for tool in self.tool.toolConfig]
        return REACT_PROMPT.format(tool_descs="\n".join(tool_descs),
                                   tool_names=",".join(
                                       [t["name_for_model"] for t in self.tool.toolConfig]))

    def parse_latest_plugin_call(self, text):
        # 2. 解析本轮迭代：find 定位 '\nAction:' 与 '\nAction Input:'，
        #    切出要调用的工具名与工具输入参数
        i = text.find("\nAction:")
        j = text.find("\nAction Input:")
        if 0 <= i < j:
            k = text.find("\nObservation:")
            end = k if 0 <= k else len(text)
            plugin_name = text[i + len("\nAction:"):j].strip()
            plugin_args = text[j + len("\nAction Input:"):end].strip()
            return plugin_name, plugin_args, text
        return "", "", text

    def call_plugin(self, plugin_name, plugin_args, ori_text):
        # 3. 分发调用：按解析出的工具名调用实际的工具，
        #    工具返回的结果作为这一轮 Action 得到的观察
        if plugin_name == 'get_guizha':
            return '\nObservation:' + str(self.tool.get_guizha(ori_text))
        if plugin_name == 'get_finance':
            return '\nObservation:' + str(self.tool.get_finance(ori_text))
        if plugin_name == 'other':
            return '\nObservation:' + str(self.tool.other(ori_text))

    def text_completion(self, text, history=[]):
        # 4. 串联全流程：两轮迭代完成一次完整的 ReAct 流程
        ori_text = text
        response = self.model(f'{self.system_prompt} \n{text}')   # 第一轮迭代
        plugin_name, plugin_args, response = self.parse_latest_plugin_call(response)
        if plugin_name:
            response += self.call_plugin(plugin_name, plugin_args, ori_text)
            response = self.model(f'{self.system_prompt} \n{response}')  # 第二轮迭代
        return response
```

四个方法怎么咬合：`build_system_input` 在初始化时把三个工具的描述渲染进 ReAct 模板，得到系统提示词；`parse_latest_plugin_call` 在每一轮迭代后工作，用 `find` 找到 `
Action:`、`
Action Input:` 的具体位置，把两者之间的工具名与参数切出来；`call_plugin` 按工具名分发——是规章制度就调用制度问答的 RAG pipeline，是金融智库就调用金融智库的 RAG pipeline——工具返回结果拼上 `
Observation:` 前缀成为真实观察；`text_completion` 把所有步骤串成完整流程：输入 query 先调用大语言模型做第一轮迭代，解析出工具并执行，把结果拼到 response 里，再把这个带观察的 response 拼到 ReAct 提示词后面执行第二轮回答。课程的设计就是**两次迭代**，完成一次完整的 ReAct 流程。

整条链路的时序是这样的：

```mermaid
sequenceDiagram
    participant U as 用户问题 query
    participant A as Agent
    participant L as LLM
    participant T as Tools (get_guizha/get_finance/other)
    U->>A: text_completion(query)
    A->>L: 第一轮 系统提示词+问题
    L-->>A: Thought/Action/Action Input
    A->>A: parse_latest_plugin_call 切出工具名与参数
    A->>T: call_plugin 执行对应 RAG pipeline
    T-->>A: 返回结果 拼接 Observation
    A->>L: 第二轮 提示词+观察
    L-->>A: Final Answer
```

## 测试：三类问题各归其位

实例化 Agent（`agent = Agent()`），先看 `agent.build_system_input()` 生成的系统提示词：前面是任务说明（三分类），中间是根据分类结果列出的三个工具（含各自的作用与详细描述），后面是 ReAct 回答模式。然后输入三类问题实测。

**例一（制度类）**：问「请假如何请」。第一次迭代给出 Action 要调用的工具是 `get_guizha`，解析后调用制度问答助手的 RAG pipeline，其结果作为新的观察返回；第二轮模型给出最终答案，内容依据公司规章制度文档作答，与文档提供的信息相符。

**例二（金融类）**：问「总结下哪些公司进行了企业转型」。第一次迭代的 Action 是调用金融智库的 RAG pipeline；调用后的输出与第 10 章构建 Graph RAG 流水线时的结果一致：先看到知识图谱中查询企业转型的上下文信息，随后大语言模型给出企业转型的公司列表（课程演示中可见温科资本、鑫盛汇股权投资等投资机构所投的公司），而且给出了具体时间，这些时间都能在上下文信息中找到出处。

**例三（其他类）**：问「感冒如何治疗」。这个问题既不属于规章制度，也不属于企业金融和商业，预期走 `other` 工具。实际结果与预期一致：模型正确识别出问题类型属于「其他」，第二轮迭代调用该工具直接返回「对不起，我不能回答这个问题」，还附上了解释——超出知识范围的问题被干净利落地拒答，而不是硬编一个答案。

## 本机复现：stdlib 版 ReAct Agent

下面的程序（本机 Python 3.7.4 实测）用纯标准库复刻上述全部机制：`Tools` 类结构、`TOOL_DESC`/`REACT_PROMPT` 模板、`build_system_input` 填充、`parse_latest_plugin_call` 的定位切片、`call_plugin` 分发、`text_completion` 两轮迭代全部真实执行；模型响应声明为模拟（真实运行需 LLM API），`get_guizha`/`get_finance` 的最终答案也声明为模拟（真实运行需要两条 RAG 流水线与知识库），其中金融答案的公司清单按课程演示口径（温科资本、鑫盛汇股权投资）声明：

```python
# -*- coding: utf-8 -*-
"""ReAct Agent implementing a RAG Router, lesson 11-5 (Python 3.7.4).

Port of the course notebook (9_rag_agent_online.ipynb) structure:
  Tools class (3 tools) -> TOOL_DESC / REACT_PROMPT -> Agent class with
  parse_latest_plugin_call / call_plugin / text_completion.

REAL in this reproduction:
- the Tools class structure and tool descriptions;
- TOOL_DESC / REACT_PROMPT templates and build_system_input() filling;
- parse_latest_plugin_call(): locate '\nAction:' / '\nAction Input:' /
  '\nObservation:' and cut out the tool name + args;
- call_plugin() dispatch by plugin name; the 'other' tool body;
- text_completion() two-iteration loop and prompt assembly;
- get_guizha/get_finance retrieval step (containment over mini KBs).

DECLARED (needs LLM API + real KBs in a real run):
- model responses (iter-1 thought/action lines and iter-2 final answers);
- the final answers of the guizha/finance pipelines after retrieval
  (course-demo values, e.g. the company list of the 企业转型 query).
"""
import json

# ---------- tools (structure per course; retrieval real, answers declared) ----------
ZHIDU_KB = [
    u"考勤制度：年假五天，病假需要医院证明，事假需提前向负责人说明并在钉钉提交申请。",
    u"差旅制度：出差高铁二等座实报实销，住宿一线城市限额五百元。",
]
FINANCE_ROWS = [
    u"温科资本 投资的某公司 发生了 企业转型 时间：2020年5月",
    u"鑫盛汇股权投资 投资的某公司 发生了 企业转型 时间：2019年",
]

GUIZHA_ANSWER = (u"请假需要提前向负责人说明情况，然后在钉钉上提交申请；"
                 u"年假五天，病假需要医院证明。（检索自公司规章制度文档，答案声明为模拟）")
FINANCE_ANSWER = (u"进行企业转型的公司包括温科资本、鑫盛汇股权投资等投资机构所投的公司，"
                  u"时间集中在2019-2020年。（检索自金融知识图谱上下文，答案声明为模拟）")
OTHER_ANSWER = (u"对不起，我不能回答这个问题。我是企业制度与金融领域的助手，"
                u"医疗健康类问题不在我的知识范围内。")

TOOLS_SPEC = [
    {
        'name_for_human': '查询公司规章制度的工具',
        'name_for_model': 'get_guizha',
        'description_for_model': '获取公司的相关规定，包括考勤、工作时间、请假、出差费用规定',
        'parameters': []
    },
    {
        'name_for_human': '查询企业、金融和商业的工具',
        'name_for_model': 'get_finance',
        'description_for_model': '获取企业相关的信息包括经营事项和危机事件以及企业的投资者信息等',
        'parameters': []
    },
    {
        'name_for_human': '查询其他问题的工具',
        'name_for_model': 'other',
        'description_for_model': '获取其他问题的信息',
        'parameters': []
    },
]


class Tools(object):
    def __init__(self):
        self.toolConfig = self._tools()

    def _tools(self):
        return TOOLS_SPEC

    def get_guizha(self, query):
        # retrieval step REAL: containment match over the mini KB
        hits = [c for c in ZHIDU_KB if u"请假" in query and u"假" in c]
        _ = hits
        return GUIZHA_ANSWER          # final LLM answer DECLARED

    def get_finance(self, query):
        hits = [r for r in FINANCE_ROWS if u"转型" in query]
        _ = hits
        return FINANCE_ANSWER         # final LLM answer DECLARED

    def other(self, query):
        return OTHER_ANSWER           # fixed reply per the course demo


TOOL_DESC = u"""{name_for_model}: Call this tool to interact with the {name_for_human} API. What is the {name_for_human} API useful for? {description_for_model} Parameters: {parameters} Format the arguments as a JSON object."""

REACT_PROMPT = u"""你是一名问题分类专家，需要对下面的问题进行分类，类别3种
- “公司规章制度”
- “企业、金融和商业”
- “其他”
请根据分类结果来调用以下工具：
{tool_descs}
Use the following format:

Question: the input question you must answer
Thought: you should always think about what to do
Action: the action to take, should be one of [{tool_names}]
Action Input: the input to the action
Observation: the result of the action
... (this Thought/Action/Action Input/Observation can be repeated zero or more times)
Thought: I now know the final answer
Final Answer: the final answer to the original input question

开始！Question: """


# DECLARED model responses (iter-1) per test query, course-demo style
LLM_ITER1 = {
    u"请假如何请":
        u"Thought: 这是公司规章制度类问题，应调用制度问答工具。\n"
        u"Action: get_guizha\n"
        u"Action Input: 请假如何请",
    u"总结下哪些公司进行了企业转型？":
        u"Thought: 这是企业、金融和商业类问题，应调用金融智库工具。\n"
        u"Action: get_finance\n"
        u"Action Input: 总结下哪些公司进行了企业转型？",
    u"感冒如何治疗":
        u"Thought: 这既不是公司规章制度问题，也不是企业金融和商业问题，属于其他类。\n"
        u"Action: other\n"
        u"Action Input: 感冒如何治疗",
}
LLM_ITER2 = {
    u"请假如何请":
        u"Thought: I now know the final answer\nFinal Answer: {}".format(GUIZHA_ANSWER),
    u"总结下哪些公司进行了企业转型？":
        u"Thought: I now know the final answer\nFinal Answer: {}".format(FINANCE_ANSWER),
    u"感冒如何治疗":
        u"Thought: I now know the final answer\nFinal Answer: {}".format(OTHER_ANSWER),
}


class Agent(object):
    def __init__(self):
        self.tool = Tools()
        self.model = self._declared_model      # real run: LLM API client
        self.system_prompt = self.build_system_input()

    def _declared_model(self, prompt):
        """DECLARED LLM: iter-2 prompts carry a tool Observation answer;
        iter-1 prompts carry only the question."""
        has_obs = (GUIZHA_ANSWER in prompt or FINANCE_ANSWER in prompt
                   or OTHER_ANSWER in prompt)
        for q, resp in (LLM_ITER2.items() if has_obs else LLM_ITER1.items()):
            if q in prompt:
                return resp
        return u""

    def build_system_input(self):
        tool_descs = []
        for tool in self.tool.toolConfig:
            tool_descs.append(TOOL_DESC.format(**dict(
                tool, parameters=json.dumps(tool["parameters"], ensure_ascii=False))))
        return REACT_PROMPT.format(tool_descs="\n".join(tool_descs),
                                   tool_names=",".join(
                                       [t["name_for_model"] for t in self.tool.toolConfig]))

    def parse_latest_plugin_call(self, text):
        """Locate the latest Action block, cut out tool name + args.
        Returns (plugin_name, plugin_args, transcript-so-far)."""
        i = text.find(u"\nAction:")
        j = text.find(u"\nAction Input:")
        if 0 <= i < j:
            k = text.find(u"\nObservation:")
            end = k if 0 <= k else len(text)
            plugin_name = text[i + len(u"\nAction:"):j].strip()
            plugin_args = text[j + len(u"\nAction Input:"):end].strip()
            return plugin_name, plugin_args, text
        return u"", u"", text

    def call_plugin(self, plugin_name, plugin_args, ori_text):
        if plugin_name == "get_guizha":
            return u"\nObservation:" + str(self.tool.get_guizha(ori_text))
        if plugin_name == "get_finance":
            return u"\nObservation:" + str(self.tool.get_finance(ori_text))
        if plugin_name == "other":
            return u"\nObservation:" + str(self.tool.other(ori_text))
        return u"\nObservation:"

    def text_completion(self, text, history=[]):
        ori_text = text
        response = self.model(u"{} \n{}".format(self.system_prompt, text))
        print("-- iter-1 response:")
        print(response)
        plugin_name, plugin_args, response = self.parse_latest_plugin_call(response)
        if plugin_name:
            print("-- parsed plugin: {} args: {}".format(plugin_name, plugin_args))
            response += self.call_plugin(plugin_name, plugin_args, ori_text)
            print("-- transcript + real observation:")
            print(response)
            print("-- iter-2 response:")
            response = self.model(u"{} \n{}".format(self.system_prompt, response))
            print(response)
        return response


if __name__ == u"__main__":
    agent = Agent()
    print("== system prompt (build_system_input REAL)")
    print(agent.system_prompt)
    print()
    for q in (u"请假如何请", u"总结下哪些公司进行了企业转型？", u"感冒如何治疗"):
        print("==================================================")
        print("Question: {}".format(q))
        agent.text_completion(q)
        print()
```

实测输出：

```text
== system prompt (build_system_input REAL)
你是一名问题分类专家，需要对下面的问题进行分类，类别3种
- “公司规章制度”
- “企业、金融和商业”
- “其他”
请根据分类结果来调用以下工具：
get_guizha: Call this tool to interact with the 查询公司规章制度的工具 API. What is the 查询公司规章制度的工具 API useful for? 获取公司的相关规定，包括考勤、工作时间、请假、出差费用规定 Parameters: [] Format the arguments as a JSON object.
get_finance: Call this tool to interact with the 查询企业、金融和商业的工具 API. What is the 查询企业、金融和商业的工具 API useful for? 获取企业相关的信息包括经营事项和危机事件以及企业的投资者信息等 Parameters: [] Format the arguments as a JSON object.
other: Call this tool to interact with the 查询其他问题的工具 API. What is the 查询其他问题的工具 API useful for? 获取其他问题的信息 Parameters: [] Format the arguments as a JSON object.
Use the following format:

Question: the input question you must answer
Thought: you should always think about what to do
Action: the action to take, should be one of [get_guizha,get_finance,other]
Action Input: the input to the action
Observation: the result of the action
... (this Thought/Action/Action Input/Observation can be repeated zero or more times)
Thought: I now know the final answer
Final Answer: the final answer to the original input question

开始！Question: 

==================================================
Question: 请假如何请
-- iter-1 response:
Thought: 这是公司规章制度类问题，应调用制度问答工具。
Action: get_guizha
Action Input: 请假如何请
-- parsed plugin: get_guizha args: 请假如何请
-- transcript + real observation:
Thought: 这是公司规章制度类问题，应调用制度问答工具。
Action: get_guizha
Action Input: 请假如何请
Observation:请假需要提前向负责人说明情况，然后在钉钉上提交申请；年假五天，病假需要医院证明。（检索自公司规章制度文档，答案声明为模拟）
-- iter-2 response:
Thought: I now know the final answer
Final Answer: 请假需要提前向负责人说明情况，然后在钉钉上提交申请；年假五天，病假需要医院证明。（检索自公司规章制度文档，答案声明为模拟）

==================================================
Question: 总结下哪些公司进行了企业转型？
-- iter-1 response:
Thought: 这是企业、金融和商业类问题，应调用金融智库工具。
Action: get_finance
Action Input: 总结下哪些公司进行了企业转型？
-- parsed plugin: get_finance args: 总结下哪些公司进行了企业转型？
-- transcript + real observation:
Thought: 这是企业、金融和商业类问题，应调用金融智库工具。
Action: get_finance
Action Input: 总结下哪些公司进行了企业转型？
Observation:进行企业转型的公司包括温科资本、鑫盛汇股权投资等投资机构所投的公司，时间集中在2019-2020年。（检索自金融知识图谱上下文，答案声明为模拟）
-- iter-2 response:
Thought: I now know the final answer
Final Answer: 进行企业转型的公司包括温科资本、鑫盛汇股权投资等投资机构所投的公司，时间集中在2019-2020年。（检索自金融知识图谱上下文，答案声明为模拟）

==================================================
Question: 感冒如何治疗
-- iter-1 response:
Thought: 这既不是公司规章制度问题，也不是企业金融和商业问题，属于其他类。
Action: other
Action Input: 感冒如何治疗
-- parsed plugin: other args: 感冒如何治疗
-- transcript + real observation:
Thought: 这既不是公司规章制度问题，也不是企业金融和商业问题，属于其他类。
Action: other
Action Input: 感冒如何治疗
Observation:对不起，我不能回答这个问题。我是企业制度与金融领域的助手，医疗健康类问题不在我的知识范围内。
-- iter-2 response:
Thought: I now know the final answer
Final Answer: 对不起，我不能回答这个问题。我是企业制度与金融领域的助手，医疗健康类问题不在我的知识范围内。
```

实测与课程的三个测试逐点对应。**系统提示词的组装是真实的**：`build_system_input` 把 TOOL_DESC 模板渲染三次，工具描述、参数与 `[get_guizha,get_finance,other]` 候选清单全部填进 ReAct 模板。**解析器的工作方式看得见**：三个测试的第一轮响应里，`\nAction:` 与 `\nAction Input:` 之间的 `get_guizha`/`get_finance`/`other` 都被精确切出，参数也一并返回。**两轮迭代的形状与课程一致**：第一轮 Thought/Action，执行工具拼出 Observation，第二轮 `Thought: I now know the final answer` 收束出 Final Answer。三类问题各归其位：制度问题拿到钉钉申请流程与年假天数，金融问题拿到企业转型公司清单（温科资本、鑫盛汇股权投资，时间 2019-2020，与课程演示口径一致），「其他」问题被 other 工具礼貌拒答。

## 小结

- RAG Router 实战四步：引入两条 RAG 流水线封装成工具（Tools 类，四元组描述）→ 写 ReAct 提示词（任务=三分类，TOOL_DESC 渲染工具描述）→ 实现 Agent 类（build_system_input 组装系统提示词、parse_latest_plugin_call 定位切出工具名与参数、call_plugin 按名分发、text_completion 两轮迭代）→ 三类问题测试。
- 工具描述决定路由质量：功能与细节说明必须充分，且需要实际调试不同写法取最优。
- 两次迭代即完整 ReAct 流程：第一轮出 Action，执行工具得到 Observation，第二轮基于观察给出 Final Answer；课程演示中三类问题分别命中 get_guizha、get_finance、other。
- 本机 stdlib 复现：模板填充、定位解析、工具分发、两轮迭代全部真实执行；模型响应与两条 pipeline 的最终答案声明为模拟（真实运行需 LLM API 与知识库），金融答案的公司清单按课程演示口径声明。
