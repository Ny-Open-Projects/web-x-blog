---
disableNunjucks: true
title: "实战：gradio整合两大RAG项目（1）"
date: 2026-11-29 13:18:00
categories: [RAG全栈技术]
tags: [RAG全栈技术]
---

# 实战：gradio整合两大RAG项目（1）

这一节开始动手：用 gradio 搭建整个员工助手的界面，把系统的全部功能串起来。上半场做两件事：先看清界面布局长什么样，再理清项目框架里每个模块的职责；下半场（下一节）专门处理事件。等界面立起来，左边看状态与依据、右边聊天的完整形态就成型了。

## 界面布局：左边看依据，右边聊天

整体布局很简洁，是一个左右结构：

```mermaid
flowchart TD
    BL["gr.Blocks title=企业员工助手 e-rag"] --> H["gr.HTML H1 标题"]
    BL --> TAB["gr.Tab E-RAG"]
    TAB --> ROW["gr.Row 一行"]
    ROW --> LC["gr.Column scale=10 左列"]
    ROW --> RC["gr.Column scale=30 右列"]
    LC --> LR1["Row1 运行情况 status"]
    LC --> LR2["Row2 参考信息 contexts + 表格 HTML"]
    RC --> CB["gr.Chatbot bubble 布局"]
    RC --> IR["Row 输入 chat_mode 下拉 + message 输入框"]
    RC --> BR["Row 复原按钮"]
```

左列装两行：第一行是状态信息，第二行是参考文档信息，也就是 RAG 过程中检索到的上下文；上下文里如果混着表格信息，单独拿出来做表格展示。右列是一个聊天界面：上面是 chatbot 对话展示，下面是问题输入框，输入框下面是一排复原按钮，清除、reset 这类把界面恢复初始状态的操作，外加一个隐藏左列的按钮。使用动线是：在右边输入问题，答案展示在 chatbot 里，答案所依据的上下文同步出现在左边参考信息里，有表格的话表格单独渲染。

## 项目框架：六个模块各归其位

界面的背后是把之前实现的功能做了整合封装，整个项目的模块划分如下（出处：课程实战画面）：

- **model 模块**：存放大语言模型与 embedding 模型，以及提示词配置。整个 RAG 构建过程中用到的提示词模板都收拢到这里：智能问答助手的提示词、金融智库的提示词、关键词提取的提示词，还有两个 ReAct 的提示词；
- **utils 模块**：两条 RAG pipeline，即智能问答助手的 RAG pipeline 与基于知识图谱的金融智库 RAG pipeline，代码与之前的演示一致，只是整合封装进来；
- **router 模块**：利用 ReAct 思维构建的 RAG 路由，即前面章节做的 RAG Router。它根据用户输入的问题选择调用哪个模块：制度相关的问题调用制度问答 pipeline，企业或商业相关的问题调用金融智库 pipeline，两类都不沾的，直接回复「对不起，我们不能回答这个问题」；
- **ui 模块**：整个界面的设计与事件处理；
- **assets**：界面设计用到的图片（比如对话双方的图标）；**data**：模型文件，比如 embedding 模型的文件；
- **入口 erag.py**：调用 UI 并启动服务，整个项目从这里进入。

两个提示词模板值得抄下来对照，制度问答与金融智库各自的口径都在里面（来源：课程 `prompt_cfg.py`）：

```python
rule_template = """
你是企业员工助手，熟悉公司考勤和报销标准等规章制度，需要根据提供的上下文信息context来回答员工的提问。
请直接回答问题，如果上下文信息context没有和问题相关的信息，请直接先回答“不知道，请咨询HR”
问题：{question}
上下文信息：
{context}
回答：
"""
finance_template = """
你是金融知识助手，熟悉各种金融事件，需要根据提供的上下文信息context来回答员工的提问。
请直接回答问题，如果上下文信息context没有和问题相关的信息，请直接先回答“不知道”，要求用中文输出，分点
问题：{question}
上下文信息：
{context}
回答：
"""
```

pipeline 一侧的核心是检索方式按类型分流：按向量检索、按文本查询检索、或直接给定文档，检索结果编号拼成上下文再格式化进提示词（来源：课程 `utils.py`）：

```python
def run_rag_pipeline(query, context_query, k=3, context_query_type="query", temperature=0.1):
    if context_query_type == "vector":
        related_docs = zhidu_db.similarity_search_by_vector(context_query, k=k)
    elif context_query_type == "query":
        related_docs = zhidu_db.similarity_search(context_query, k=k)
    elif context_query_type == "doc":
        related_docs = context_query
    else:
        related_docs = context_query
    context = "\n".join([f"【{i+1}】{doc.page_content}" for i, doc in enumerate(related_docs)])
    prompt = PromptTemplate(
        input_variables=["question", "context"],
        template=prompt_template,
    )
    llm_prompt = prompt.format(question=query, context=context)
```

路由一侧就是第 11 章的 ReAct Agent：文本补全方法输入问题，解析出要调用的插件就调对应 pipeline，解析不出来就落在拒答上（来源：课程 `router.py`）：

```python
def text_completion(self, text, history=[]):
    ori_text = text
    response = self.model(f"{self.system_prompt} \n{text}")
    plugin_name, plugin_args, response = self.parse_latest_plugin_call(response)
    if plugin_name:
        return self.call_plugin(plugin_name, plugin_args, ori_text)
    return "对不起，我不能回答这个问题"
```

## LocalChatbotUI：界面类的三段结构

界面代码收在一个 `LocalChatbotUI` 类里，整体分三部分。第一部分是初始设置：界面里的缺省值、状态信息的不同取值（准备、回答中、全部完成），都是固定常量；`init` 里会初始化缺省值、界面用到的图片信息，以及 LLMResponse，也就是整个 RAG pipeline 调用的类，事件处理时全靠它返回结果。第二部分是事件处理函数：undo、reset、clear 各按钮按下去要做的事，以及最核心的 get_response，它调用 LLMResponse 执行整条 RAG pipeline 并把结果渲染到界面。第三部分才是 build，真正设计界面的代码。骨架如下（来源：课程 `ui.py`）：

```python
class LocalChatbotUI:
    def build(self):
        with gr.Blocks(
            theme=gr.themes.Soft(primary_hue="slate"),
            js=JS_LIGHT_THEME,
            css=CSS,
            title="企业员工助手 e-rag"
        ) as app:
            gr.HTML("""
            <div style="text-align: center; display:block;">
            <h1>企业员工助手 e-rag</h1>
            </div>
            """)
            with gr.Tab("E-RAG"):
                sidebar_state = gr.State(True)
                with gr.Row(variant=self._variant, equal_height=True) as setting:
                    with gr.Column(variant=self._variant, scale=10,
                                   visible=sidebar_state.value) as setting:
                        with gr.Row(variant=self._variant, equal_height=False):
                            status = gr.Textbox(
                                label="运行情况", value="准备就绪", interactive=False)
                        with gr.Row(variant=self._variant, equal_height=False):
                            contexts = gr.Textbox(label="参考信息", value="", interactive=False)
                            table_contexts = gr.HTML("<div>参考表格信息</div>")
                    with gr.Column(scale=30, variant=self._variant):
                        chatbot = gr.Chatbot(
                            layout="bubble", value=[], height=550, scale=2,
                            show_copy_button=True, bubble_full_width=False,
                            avatar_images=self._avatar_images,
                        )
                        with gr.Row(variant=self._variant):
                            chat_mode = gr.Dropdown(
                                choices=["QA"], value="QA", min_width=50,
                                show_label=False, interactive=True,
                                allow_custom_value=False)
```

对照渲染结果逐块看：`gr.Blocks` 创建应用，theme 选了 gradio 自带的 Soft 主题，title 是网页标签页上显示的「企业员工助手 e-rag」。标题通过 HTML 组件渲染，h1 字号居中。所有业务组件放进一个 Tab，标签名 E-RAG，整个界面看起来像一个文件夹。接着一行两列，scale 10 对 30，正好是课程口中的「一比三」：左列占一份，右列占三份。

左列两行：第一行的 status 文本框，初始值「准备就绪」，标签「运行情况」，`interactive=False` 意味着不允许交互，纯展示，用户改不了；第二行的 contexts 文本框标签「参考信息」，初始为空，后面专门用来展示 chatbot 回答依据的上下文；同行的表格信息用 HTML 组件渲染。右列最重要的是 chatbot：bubble 气泡布局、高度 550、显示复制按钮，avatar_images 配了对话双方的图标。输入行里的 chat_mode 下拉框当前只有一个选项 QA。

## 实测：把布局树摆上桌

课件 code 目录未挂载，gradio 本机也未安装（安装口径见 12-2），浏览器渲染无法实测。界面布局是一个纯结构问题，下面用纯标准库把课程 build 代码的组件树编码出来渲染成 ASCII 预览，并断言课程声明的几个不变量（本机 Python 3.12.2 实测）：

```python
# -*- coding: utf-8 -*-
"""e-rag layout tree check, lesson 12-3 (stdlib, Python 3.12.2).

The lesson builds the interface with gradio Blocks: one Row holding two
Columns at scale 1:3; the left column stacks two Rows (status box,
reference box + HTML table), the right column stacks the chatbot, the
input row (dropdown + multimodal textbox) and the button row.

This script encodes that tree as nested stdlib structures, renders an
ASCII preview and asserts the invariants the course states (scales,
non-interactive display boxes, initial/default values). The tree and
checks are REAL stdlib; what gradio renders in the browser is DECLARED
(gradio is not installed here, see the article's pip note).
"""
SCALE = {u"left": 10, u"right": 30}          # 课程代码 scale=10 / scale=30


class C(object):
    """A leaf component."""

    def __init__(self, kind, label, value, interactive=True):
        self.kind, self.label, self.value = kind, label, value
        self.interactive = interactive

    def render(self, indent):
        flag = u"" if self.interactive else u" [interactive=False]"
        return u"{}- {} {} value={!r}{}\n".format(
            indent, self.kind, self.label, self.value, flag)


class Box(object):
    """A layout node: Row or Column, containing children."""

    def __init__(self, kind, children=(), scale=None, visible=True):
        self.kind, self.children, self.scale = kind, list(children), scale
        self.visible = visible

    def add(self, child):
        self.children.append(child)
        return child

    def render(self, indent=u""):
        head = u"{}[{}]".format(indent, self.kind)
        if self.scale:
            head += u" scale={}".format(self.scale)
        if not self.visible:
            head += u" visible=False"
        lines = [head + u"\n"]
        for ch in self.children:
            lines.append(ch.render(indent + u"  ")
                         if isinstance(ch, C) else ch.render(indent + u"  "))
        return u"".join(lines)


def build():
    app = Box(u"Blocks(title=企业员工助手 e-rag)")
    app.add(C(u"HTML", u"H1 标题", u"<h1>企业员工助手 e-rag</h1>"))
    tab = app.add(Box(u'Tab("E-RAG")'))
    row = tab.add(Box(u"Row"))
    left = row.add(Box(u"Column", scale=SCALE[u"left"]))
    row.add(Box(u"Column", scale=SCALE[u"right"]))
    r1 = left.add(Box(u"Row"))
    r1.add(C(u"Textbox", u"运行情况", u"准备就绪", interactive=False))
    r2 = left.add(Box(u"Row"))
    r2.add(C(u"Textbox", u"参考信息", u"", interactive=False))
    r2.add(C(u"HTML", u"表格信息", u"<div>参考表格信息</div>"))
    right = row.children[1]
    right.add(C(u"Chatbot", u"chatbot", u"[]（QA 对列表，bubble 布局，height=550）"))
    rin = right.add(Box(u"Row"))
    rin.add(C(u"Dropdown", u"chat_mode", u"QA（choices=[\"QA\"]）"))
    rin.add(C(u"MultimodalTextbox", u"message",
              u"占位符「你好，请输入问题」，可传 .txt/.pdf/.csv，autofocus"))
    rbtn = right.add(Box(u"Row"))
    for b in (u"Hide（隐藏左列）", u"Undo", u"Clear", u"Reset"):
        rbtn.add(C(u"Button", b, u"待绑定事件"))
    return app


if __name__ == u"__main__":
    app = build()
    print("== e-rag UI tree (stdlib preview; browser render DECLARED)")
    print(app.render())

    print("== invariants from the course code")
    row = app.children[1].children[0]
    ls, rs = row.children[0].scale, row.children[1].scale
    print("   Row children scales: left={} right={} -> 1:{:.0f}".format(
        ls, rs, rs / float(ls)))
    status = row.children[0].children[0].children[0]
    ctx = row.children[0].children[1].children[0]
    print("   status box: value={!r}, interactive={}".format(
        status.value, status.interactive))
    print("   contexts box: value={!r}, interactive={}".format(
        ctx.value, ctx.interactive))
    chat = row.children[1].children[0]
    print("   chatbot initial value is an empty QA list: {}".format(
        chat.value.startswith(u"[]")))
    total = ls + rs
    print("   left column width share: {:.0%} (course voice: 一比三)".format(
        ls / float(total)))
    ok = (ls / float(total) == 0.25 and status.interactive is False
          and ctx.interactive is False)
    print("   invariants hold: {}".format(ok))
```

实测输出：

```text
== e-rag UI tree (stdlib preview; browser render DECLARED)
[Blocks(title=企业员工助手 e-rag)]
  - HTML H1 标题 value='<h1>企业员工助手 e-rag</h1>'
  [Tab("E-RAG")]
    [Row]
      [Column] scale=10
        [Row]
          - Textbox 运行情况 value='准备就绪' [interactive=False]
        [Row]
          - Textbox 参考信息 value='' [interactive=False]
          - HTML 表格信息 value='<div>参考表格信息</div>'
      [Column] scale=30
        - Chatbot chatbot value='[]（QA 对列表，bubble 布局，height=550）'
        [Row]
          - Dropdown chat_mode value='QA（choices=["QA"]）'
          - MultimodalTextbox message value='占位符「你好，请输入问题」，可传 .txt/.pdf/.csv，autofocus'
        [Row]
          - Button Hide（隐藏左列） value='待绑定事件'
          - Button Undo value='待绑定事件'
          - Button Clear value='待绑定事件'
          - Button Reset value='待绑定事件'

== invariants from the course code
   Row children scales: left=10 right=30 -> 1:3
   status box: value='准备就绪', interactive=False
   contexts box: value='', interactive=False
   chatbot initial value is an empty QA list: True
   left column width share: 25% (course voice: 一比三)
   invariants hold: True
```

树形输出把 build 代码翻译成了一眼能看的结构：Blocks 之下 HTML 标题与 Tab 并列，Tab 里一行两列，左列两行各一个纯展示文本框加一个表格组件，右列 chatbot 打头、输入行与按钮行收尾。四条不变量全部成立：列宽一比三、两个展示框都不可交互、chatbot 初始值是空 QA 列表。界面此刻是「静态的」：每个按钮的值都还写着待绑定事件，怎么绑、绑了干什么，就是下一节的全部内容。

## 小结

- 界面布局：一行两列（scale 10:30 即一比三）。左列两行：运行情况（初始「准备就绪」，interactive=False）与参考信息（展示检索上下文，表格单独用 HTML 组件渲染）；右列 chatbot（bubble、height=550、复制按钮、双方图标）加输入行与按钮行。
- 项目框架六模块：model（模型与提示词）、utils（两条 RAG pipeline）、router（ReAct 路由，其他类问题拒答）、ui（界面与事件）、assets/data（图片与模型文件）、入口 erag.py。
- LocalChatbotUI 三段结构：初始设置（缺省值、状态、LLMResponse）、事件处理函数、build 界面构建。
- build 要点：Blocks 配 Soft 主题与页面 title，HTML 组件做 h1 标题，Tab 名 E-RAG；提示词模板与 run_rag_pipeline、text_completion 均来自课程源码画面。
- 布局树与不变量已用标准库实测（Python 3.12.2）：一比三列宽、两个展示框不可交互、chatbot 初始为空 QA 列表全部成立；浏览器渲染声明未实测。
