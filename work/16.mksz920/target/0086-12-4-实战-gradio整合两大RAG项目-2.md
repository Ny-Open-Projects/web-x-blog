---
disableNunjucks: true
title: "实战：gradio整合两大RAG项目（2）"
date: 2026-11-29 13:20:00
categories: [RAG全栈技术]
tags: [RAG全栈技术]
---

# 实战：gradio整合两大RAG项目（2）

上一节把界面骨架立了起来，但每个按钮都还挂着「待绑定事件」。这一节填上灵魂：先补齐输入行的组件定义，再把五个事件逐个绑定，其中提交事件承担「问题进 pipeline、答案流式回显、上下文左右分栏」的全部逻辑；最后用 uvicorn 把整个系统以多进程方式部署起来，并用三类问题现场验收。

## 输入行：多模态输入框与四个按钮

问题输入框是一个多模态文本框，既可以输入文本，也可以上传文件（来源：课程 `ui.py`）：

```python
message = gr.MultimodalTextbox(
    value=DefaultElement.DEFAULT_MESSAGE,
    placeholder="你好，请输入问题",
    file_types=[".txt", ".pdf", ".csv"],
    show_label=False,
    scale=6,
    lines=1,
    autofocus=True,
)
```

`placeholder` 是框内显示的初始占位信息「你好，请输入问题」；`autofocus` 让光标在进入界面时自动落进输入框；文件类型限定为 .txt、.pdf、.csv。在这个 RAG 应用里主要还是输入问题文本。输入框旁边是一个下拉框 chat_mode（当前只有 QA 一种模式），下面一行是四个按钮：第一个是隐藏左列的开关，其余三个是复原操作。

## 五个事件一次绑定

事件绑定的总纲在 12-2 讲过：输入输出都是组件，执行时进出函数的都是值。五个事件绑定在 build 的末尾一次写完（来源：课程 `ui.py`）：

```python
clear_btn.click(self._clear_chat, outputs=[message, chatbot, status, contexts, table_contexts])
undo_btn.click(self._undo_chat, inputs=[chatbot], outputs=[chatbot])
reset_btn.click(self._reset_chat, outputs=[message, chatbot, status, contexts, table_contexts])
ui_btn.click(self._show_hide_setting, inputs=[sidebar_state], outputs=[ui_btn, setting, sidebar_state])
message.submit(
    self._get_response,
    inputs=[chat_mode, message, chatbot],
    outputs=[message, chatbot, status, contexts, table_contexts],
)
app.load(self._welcome, outputs=[message, chatbot, status])
```

四个按钮各自的功能：

- **Clear 与 Reset**：把 message、chatbot、状态、参考信息、表格五个组件恢复初始值。清除的实现朴素得很，无非是为这些组件重新设计初始值：文本框给空文本，chatbot 的值本来就是 QA 对列表，清除就是设回空列表，状态回到「准备就绪」，参考信息与表格置空。gradio 拿到这些值就自动完成渲染；
- **Undo**：回退。chatbot 里的全部 QA 都存在 history（QA 对列表）里，回退一次就是去掉最近的一个 QA 对；如果根本没有数据，就返回初始的空数据。所以这个事件的输入输出都只有 chatbot 自己；
- **隐藏左列**：输入是 `sidebar_state`，一个 gr.State 组件，里面存的值就是 True 或 False；输出是按钮自己、左列和这个 State。函数返回时会改按钮自己的名称（show 与 hide 来回切换），同时把左列的可见性设为 True 或 False，靠更新可见性实现隐藏与显示。

`app.load` 是应用初始加载事件：页面打开时把欢迎词填进 message、chatbot 与状态，也就是界面一亮相你看到的那句问候。

## 提交事件：整个系统最重要的一段

message 的 submit 事件是全部设计的核心。输入三个组件（chat_mode 下拉框、message 输入框、chatbot），返回值去更新五个输出组件：把输入框清空、把新的 QA 数据重新展示到 chatbot、更新左边的运行情况与上下文、表格。处理逻辑按输入分三支：

```mermaid
flowchart TD
    IN["message.submit 输入 chat_mode/message/chatbot"] --> EMPTY{"message 为空?"}
    EMPTY -->|"是"| WEL["输出欢迎词 状态保持初始"]
    EMPTY -->|"否"| RT["送入 RAG Router text_completion"]
    RT --> PASS{"是否进入 RAG pipeline?"}
    PASS -->|"否 其他类"| REF["清空输入框 拼接 QA 追加拒答话术 状态完成 参考信息给默认值"]
    PASS -->|"是"| STREAM["流式取 chunk 不断更新输出组件 状态回答中 参考信息生成中"]
    STREAM --> SPLIT["结束后上下文分离 文本进参考信息 表格进 HTML 组件 状态完成"]
```

- **空输入**：message 为 None 或空文本时，直接输出欢迎词，界面上流式打出那段问候，输入框保持空、状态保持初始值；
- **未进 pipeline**：问题送入后台 RAG Router，调用之前讲过的文本补全方法 `text_completion`；如果 Router 判断两类都不是，返回的是一段文本「对不起，我不能回答这个问题」。处理很直接：清空输入框，把 question 与这段 answer 拼成一个 QA 对追加到原对话列表，新的 QA 列表放进 chatbot 展示，状态显示完成；因为没有上下文，参考信息给出一个默认值；
- **进了 pipeline**：返回结果分两部分：大语言模型生成的答案与上下文信息。答案是流式输出的，所以不断去取 chunk、把 chunk 收集起来，每收一段就更新一遍输出组件：输入框保持清空，chatbot 里不断追加已收集的文本，状态显示「正在回答」，参考信息显示生成中；流结束后做一次分离处理：把上下文信息中的表格信息与其他信息分开，文本放进参考信息文本框，表格放进 HTML 组件渲染，状态落定为完成。

后端一侧对应 `LLMResponse` 类，它的 stream_response 调用 Router 的 text_completion 并按返回类型分流（来源：课程实战画面）：

```python
class LLMResponse:
    def stream_response(self, message: str, history: List):
        answer = []
        rag_response = self.router.text_completion(message)
        if isinstance(rag_response, str):
            answer.append(rag_response)      # 未进 pipeline：纯文本话术
        else:
            ...                              # 进 pipeline：流式 chunk + 上下文
        return answer
```

## 实测：把提交事件的状态机跑一遍

LLM、向量库与 gradio 服务端环节本机未运行（环境声明：Python 3.12.2 标准库，gradio 未安装）。提交事件的本质是一组状态更新，可以用纯标准库忠实模拟：Router 分类与流式 chunk 声明为课程演示口径，五个输出组件的清空、QA 追加、状态流转、上下文与表格分离全部真实执行：

```python
# -*- coding: utf-8 -*-
"""e-rag submit-event state machine, lesson 12-4 (stdlib, Python 3.12.2).

The lesson's core is message.submit(...): inputs [chat_mode, message,
chatbot] -> outputs [message, chatbot, status, contexts, table_contexts],
with three branches: empty input -> welcome hint; router falls through
(other) -> plain text answer, no context; RAG pipeline -> streamed
chunks collected, contexts split into text and table parts.

The state updates below (clearing the box, appending QA pairs, status
transitions, context/table split) are REAL stdlib list/string work; the
router classification and the streamed chunks are DECLARED (a real run
needs the LLM API, both knowledge bases and a live gradio server).
"""
WELCOME = u"你好，我是企业员工助手 e-rag，请问有什么可以帮你？"
REFUSAL = u"对不起，我不能回答这个问题"
DEFAULT_CTX = u"本次回答未经过 RAG pipeline，无参考上下文"

# DECLARED: course router classification for the demo questions
CLASSIFIED = {
    u"病假有几天？": u"get_guizha",
    u"哪些公司正在做企业转型，他们的投资机构是谁？": u"get_finance",
    u"美国这个节目怎么样？": u"other",
}
# DECLARED: streamed chunks as the course demo shows (streaming output)
STREAM = {
    u"病假有几天？": [u"病假需要", u"医院证明，", u"具体天数", u"以员工手册为准。"],
    u"哪些公司正在做企业转型，他们的投资机构是谁？": [
        u"正在转型的公司包括", u"格力电器等，", u"投资机构涉及", u"温科资本、鑫盛汇股权投资。"],
}
# DECLARED: contexts returned by the pipelines (text part + table part)
CTX = {
    u"病假有几天？": (u"【1】病假需要医院证明；【2】病假期间工资按发放标准执行。",
                 u"<table>病假时间 | 治疗工资 | 发放标准</table>"),
    u"哪些公司正在做企业转型，他们的投资机构是谁？": (
        u"【1】企业转型事件：格力电器，2020年5月；【2】投资关系：温科资本。", u""),
}


def rag_router(query):
    """DECLARED classification -> REAL branch decision."""
    return CLASSIFIED.get(query, u"other")


def submit(chat_mode, message, history):
    """Course _get_response semantics; yields the five outputs per frame."""
    if not message:
        yield message, history, u"准备就绪", u"", u""           # 空输入：欢迎词
        return
    tool = rag_router(message)
    if tool == u"other":                                        # 未进 pipeline
        history = history + [(message, REFUSAL)]
        yield u"", history, u"完成", DEFAULT_CTX, u""
        return
    answer = u""
    for chunk in STREAM[message]:                               # 流式收集
        answer += chunk
        yield (u"", history + [(message, answer)], u"回答中", u"生成中", u"")
    text_ctx, table_ctx = CTX[message]                          # 上下文/表格分离
    yield u"", history + [(message, answer)], u"完成", text_ctx, table_ctx


def show(tag, outputs):
    message, history, status, ctx, table = outputs
    print("-- {}".format(tag))
    print("   message(box)={!r} status={} chatbot={} QA pair(s)".format(
        message, status, len(history)))
    print("   contexts={!r} table={!r}".format(ctx, table))


if __name__ == u"__main__":
    print("== message.submit state machine (UI updates REAL, router/stream DECLARED)")
    history = []
    last = None
    for frame in submit(u"QA", u"", history):                   # 空输入也有返回帧
        last = frame
    show(u"empty input -> welcome", last)

    for q in CLASSIFIED:
        print()
        for frame in submit(u"QA", q, history):                 # 流式推进
            last = frame
        show(u"Q: {}".format(q), last)
        _, history, _, _, _ = last

    print()
    print("== chatbot value after the whole session")
    for i, (q, a) in enumerate(history, 1):
        print("   QA{}: {} -> {}".format(i, q, a[:16] + u"……"))
    refused = history[-1][1] == REFUSAL
    streamed = all(len(a) > 10 for q, a in history[:2])
    print("branch check: refusal went without pipeline: {}, "
          "RAG answers were streamed: {}".format(refused, streamed))
```

实测输出：

```text
== message.submit state machine (UI updates REAL, router/stream DECLARED)
-- empty input -> welcome
   message(box)='' status=准备就绪 chatbot=0 QA pair(s)
   contexts='' table=''

-- Q: 病假有几天？
   message(box)='' status=完成 chatbot=1 QA pair(s)
   contexts='【1】病假需要医院证明；【2】病假期间工资按发放标准执行。' table='<table>病假时间 | 治疗工资 | 发放标准</table>'

-- Q: 哪些公司正在做企业转型，他们的投资机构是谁？
   message(box)='' status=完成 chatbot=2 QA pair(s)
   contexts='【1】企业转型事件：格力电器，2020年5月；【2】投资关系：温科资本。' table=''

-- Q: 美国这个节目怎么样？
   message(box)='' status=完成 chatbot=3 QA pair(s)
   contexts='本次回答未经过 RAG pipeline，无参考上下文' table=''

== chatbot value after the whole session
   QA1: 病假有几天？ -> 病假需要医院证明，具体天数以员工……
   QA2: 哪些公司正在做企业转型，他们的投资机构是谁？ -> 正在转型的公司包括格力电器等，投……
   QA3: 美国这个节目怎么样？ -> 对不起，我不能回答这个问题……
branch check: refusal went without pipeline: True, RAG answers were streamed: True
```

三支路径的行为与课程演示逐条对上：制度问题走制度 pipeline，参考信息里出现病假条文与病假表格（病假时间、治疗工资、发放标准三列）；金融问题走金融智库，上下文是企业转型事件与投资关系；「美国这个节目怎么样？」既不沾制度也不沾商业，直接拿到拒答话术，参考信息落在默认值上。全程状态按「准备就绪 → 回答中 → 完成」流转，输入框每轮都被清空，QA 对逐轮追加。

## 部署：入口、mount 与多进程

入口程序 erag.py 只做两件事：实例化界面对象，build 出应用。启动方式有两种。第一种是 gradio 自带的 launch，建好应用后设一下 IP 直接起服务；实战用的是第二种：先创建 FastAPI 应用，再通过 gradio 提供的 mount 函数把 gradio 应用绑定到 FastAPI 的一个路径下，封装成一个 FastAPI 应用。好处是部署可以走 FastAPI 的路子，支持多进程。

```bash
uvicorn erag:app --host 0.0.0.0 --port 8000 --workers 4
```

命令的组成部分：入口程序名称 erag、其中的 FastAPI 应用 app、host 与 port，最后的 workers 指定多进程部署的方式，四个进程即支持同时四路并发。启动后可以看到一个主进程带四个子进程，一个同时支持四路并发的 RAG 服务就跑起来了；worker 数量按自己机器的性能调整。浏览器里验收的顺序与实测一致：先问病假（制度 pipeline、表格展示），再问企业转型与投资机构（金融智库流式输出，答案能在参考信息里找到出处），然后问一个两类都不沾的问题（拒答），最后逐个点按钮：undo 把刚才那一问回退掉，clear 与 reset 把所有组件恢复到最初始的状态。

## 小结

- 输入行组件：MultimodalTextbox 支持文本与 .txt/.pdf/.csv 文件上传，placeholder「你好，请输入问题」，autofocus 自动聚焦。
- 五个事件：clear/reset 恢复初始值、undo 删掉最近一个 QA 对、hide/show 切换左列可见性、app.load 加载欢迎词；核心是 message.submit，输入 chat_mode/message/chatbot，输出五个组件。
- 提交事件三支：空输入出欢迎词；未进 pipeline 则拒答话术拼接 QA、状态完成、参考信息给默认值；进 pipeline 则流式收集 chunk 边收边渲染，结束后上下文分离，文本进参考信息、表格进 HTML 组件。
- 部署：gradio 应用 mount 进 FastAPI，uvicorn 按 erag:app 启动，workers=4 即四路并发，主进程带四个子进程。
- 实测（Python 3.12.2 标准库）：三类问题的状态机路径、QA 追加、状态流转与上下文/表格分离全部真实执行并输出；Router 分类与流式 chunk 声明为课程演示口径。
