---
disableNunjucks: true
title: "RAG 如何读取多样性文档：Loader、定制解析与视觉路线"
date: 2026-11-22 10:08:00
categories: [RAG全栈技术]
tags: [RAG全栈技术]
---

# RAG 如何读取多样性文档：Loader、定制解析与视觉路线

盘点了企业数据的复杂性、立好了 GIGO 质量红线，现在正面回答那个实操问题：**不同格式的文档，到底用什么方法读进来？**好消息是，LangChain 和 LlamaIndex 这类 AI 应用框架已经对常用文档解析做了整合封装；坏消息是，没有任何一种方法对所有文档都完美。下面以 LangChain 的 Document Loaders 为主线，讲清 HTML、PDF、Office 三类文档的解析方法与各自的坑，介绍 RAGFlow 的机器视觉路线 DeepDoc，并用一段标准库实测把「通用解析 vs 定制解析」的差别跑给你看。

## 一个好消息：框架已经把解析封装好了

LangChain 的 `document_loaders` 包覆盖了绝大多数常见格式，官方对照表里随手就能数出一串：

| Document Loader | 适用数据 |
|---|---|
| CSVLoader | CSV 文件 |
| DirectoryLoader | 目录下所有文件 |
| Unstructured | 所有文件类型（统一入口） |
| JSONLoader | JSON 文件 |
| UnstructuredMarkdownLoader | Markdown 文件 |
| BSHTMLLoader | HTML 文件 |
| UnstructuredXMLLoader | XML 文件 |

这些代码段来自课程演示（需 `langchain_community`、`beautifulsoup4` 等环境，本机 Python 3.7.4 且外网受限，未运行验证；其中 HTML 解析语义部分将在第二节用标准库实测复现）。

## HTML：标记语言的两层解析

HTML 是创建网页的标准标记语言，文本、图片、视频、音频都装在不同的标记里，由浏览器渲染。**HTML 解析的本质，就是识别这些标记符号、取出里面的内容。**

第一层是框架封装好的通用解析。`WebBaseLoader` 处理在线网页：先用 urllib 下载 HTML 文件，再用 BeautifulSoup 解析内容；本地 HTML 文件则用 `BSHTMLLoader`（背后同样是 BeautifulSoup）：

```python
from langchain_community.document_loaders import WebBaseLoader

loader = WebBaseLoader("https://www.espn.com/")
```

通用解析的行为要特别留意：**它把所有标记里的内容按顺序拼接在一起（用换行符分隔）**，并不考虑 HTML 中的特殊内容，比如代码块。这是「比较通用」的代价：产出能用，但语义结构丢了。

第二层是定制解析。要对文档结构有一定了解，比如知道某页面的代码块对应源码里某个 DIV 标记，之后就可以用 BeautifulSoup 按标签和 CSS 类名精确定位，例如用 `find_all` 提取所有 `highlight` 样式的内容：

```python
from bs4 import BeautifulSoup

soup = BeautifulSoup(response.text, 'lxml')
description_elements = soup.find_all('div', class_='highlight')
for element in description_elements:
    print(element.text)
```

这段代码提取的是 HTML 中所有高亮代码的部分，通用解析做不到的事。两种模式的差别，马上用标准库实测。

## PDF：开放标准，也是解析挑战的重心

PDF 由 Adobe 公司开发，如今是开放标准，只要遵循标准里的指令，任何程序都能读取 PDF 内容，所以市面上有众多 PDF 阅读器，LangChain 也集成了多种 PDF 解析器。但「容易读取展示」不等于「容易精准识别」：PDF 里可能混着表格、公式和各色版面（这正是 6-2 说的内容复杂性），自动识别依然有挑战。

推荐 **PyMuPDF**：它能识别版面，还能提取 PDF 中的表格和图片。LangChain 的 `PyMuPDFLoader` 可以解析 PDF 中的文本和图片，但**没有提供提取表格的方法**；要表格信息，就绕过 Loader 直接用 PyMuPDF 解析：通过 `fitz` 读取文档，`get_text` 取文本、`find_tables` 提取表格，而且表格可以方便地转成 pandas 的 DataFrame，后续处理非常顺手：

```python
from langchain_community.document_loaders import PyMuPDFLoader

loader = PyMuPDFLoader("./example_data/layout-parser-paper.pdf")
```

如果要求更高，还有利用机器视觉处理 PDF 的路线：开源的有百度飞桨的 PP-Structure、上海人工智能实验室的 MinerU，以及下面要详细讲的 RAGFlow；收费工具有 PDFPlix，以及 LlamaIndex 生态的 LlamaParse。需要深度版面理解时值得按需关注。

## Office 与其他格式：Unstructured 统一入口

Markdown、Excel、TXT、JSON 等格式，可以交给 **Unstructured 库统一解析**：它识别文件格式后调用对应的解析器。Office 三件套在 LangChain 里也有对应封装：Excel 用 `UnstructuredExcelLoader`（`mode="elements"` 可取元素结构）、PPT 用 PowerPointLoader，两者背后都是 Unstructured；Word 用 `Docx2txtLoader`，背后是 docx2txt 库：

```python
from langchain_community.document_loaders import UnstructuredExcelLoader

loader = UnstructuredExcelLoader("./example_data/stanley-cups.xlsx", mode="elements")
```

但注意：这些方法**只提取文本信息**。要提取表格或图片等定制化内容，得换专用库：Excel 用 openpyxl（能识别合并单元格这类细节）、PPT 用 python-pptx、Word 用 python-docx，三者都能提取文档中的图片和表格，为定制化开发提供灵活手段。

## 实测：用标准库复现「通用 vs 定制」两种解析

LangChain 的两个 HTML Loader 本机装不上，但它们的行为语义可以用 Python 标准库 `html.parser` 精确复现。下面的程序（本机 3.7.4 实测；HTML 样例为模拟数据）实现两个解析器：模式 A 对应通用解析，收集所有文本节点、按文档顺序换行拼接；模式 B 对应 BeautifulSoup 的 `find_all('div', class_='highlight')`，只保留高亮代码块的内容（对嵌套 DIV 也做了深度跟踪）：

```python
# -*- coding: utf-8 -*-
"""用标准库 html.parser 复现 HTML 两种解析语义。
模式 A 对应通用 Loader：全部文本按序拼接；
模式 B 对应 find_all('div', class_='highlight')：只取高亮代码块。
HTML 样例为模拟数据（声明），解析逻辑为真实标准库实现。
"""
from html.parser import HTMLParser

HTML = u"""<html><body>
<h1>员工手册</h1>
<p>入职满一年可享5天带薪年假。</p>
<div class="highlight"><code>def leave_days(years): return 5 if years >= 1 else 0</code></div>
<p>报销需发票与主管审批。</p>
</body></html>"""


class GenericTextExtractor(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []

    def handle_data(self, data):
        t = data.strip()
        if t:
            self.parts.append(t)


class HighlightExtractor(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_hl = False
        self.hl_depth = 0
        self.parts = []

    def handle_starttag(self, tag, attrs):
        if tag == "div":
            if self.in_hl:
                self.hl_depth += 1
            else:
                if dict(attrs).get("class") == "highlight":
                    self.in_hl = True
                    self.hl_depth = 1

    def handle_endtag(self, tag):
        if tag == "div" and self.in_hl:
            self.hl_depth -= 1
            if self.hl_depth == 0:
                self.in_hl = False

    def handle_data(self, data):
        t = data.strip()
        if t and self.in_hl:
            self.parts.append(t)


print("=== mode A: generic parsing (all text, document order) ===")
p = GenericTextExtractor()
p.feed(HTML)
print("\n".join(p.parts))

print()
print("=== mode B: custom parsing (div.highlight only) ===")
q = HighlightExtractor()
q.feed(HTML)
print("\n".join(q.parts) if q.parts else "(nothing matched)")
```

真实运行输出：

```text
=== mode A: generic parsing (all text, document order) ===
员工手册
入职满一年可享5天带薪年假。
def leave_days(years): return 5 if years >= 1 else 0
报销需发票与主管审批。

=== mode B: custom parsing (div.highlight only) ===
def leave_days(years): return 5 if years >= 1 else 0
```

模式 A 的输出里，年假制度、报销制度和一段 Python 函数代码混在一起，知识库若全吃进去，这段代码就成了检索时的干扰项；模式 B 则精确地把高亮代码块单独拎出来，可以按「代码示例」这一独立语义入库。这就是「通用解析保底、定制解析提纯」的意义，也再次呼应了 GIGO：解析方式的选择本身就是一种质量控制。

表格提取同理。PyMuPDF 的 `find_tables()` 把表格还原成行列表（并可转 DataFrame），效果等价于下面这个模拟输出的形状（模拟表格数据）：

```text
制度 | 适用条件 | 标准
年假 | 入职满一年 | 5 天
报销 | 通用 | 需发票
```

行列关系一旦还原成结构化数据，「报销需要什么材料」这类问题的答案就不再依赖模型对乱序文本的猜谜。

## RAGFlow DeepDoc：机器视觉路线

最近颇受关注的 RAGFlow 框架里，负责文档解析的模块叫 **DeepDoc**，特点是用**机器视觉**处理文档。整个解析是一条三步接力的流水线：

```mermaid
flowchart LR
    A[PDF 转图片] --> B[OCR 识别文字]
    B --> C[布局识别模型 标题 段落 表格 图像]
    C --> D[TSR 表格结构识别 行列与合并单元格]
    D --> E[整合内容 完成文档解析]
```

先把 PDF 转成图片，用 **OCR** 识别图片中的文字；再用**布局识别模型**识别文档的布局结构（标题、段落、表格、图像等）；对识别出的表格，用 **TSR 表格结构识别模型**解析出行、列以及合并单元格；最后整合所有内容完成文档解析。除 PDF 外，DeepDoc 也支持 Excel、PPT、HTML、TXT、Markdown 等多种格式。

DeepDoc 提供了命令行工具，OCR、布局识别、表格识别各司其职（课程演示输出，需 ragflow 环境）：

```bash
# OCR：文本检测与识别
python deepdoc/vision/t_ocr.py --inputs <INPUTS> [--output_dir OUTPUT_DIR]

# 布局识别 / 表格结构识别
python deepdoc/vision/t_recognizer.py --inputs <INPUTS> [--output_dir OUTPUT_DIR] \
       [--threshold THRESHOLD] [--mode [layout,tsr]]
```

`--mode layout` 识别文本、公式、表格等布局元素；`--mode tsr` 对表格做行列与合并单元格的结构还原。就 PDF 解析而言，DeepDoc 是目前较好的开源方案之一：PyMuPDF 是偏规则的提取路线，而 OCR 加布局识别的视觉方案对复杂版式（合并单元格、错乱的表格）要鲁棒得多。

## 选型小结

上面所有方法都可能不完美，实际项目中要选择合适的解析方法，并针对文档特点做定制化开发。一张速查表收尾：

| 文档类型 | 通用方案（LangChain） | 定制化增强 |
|---|---|---|
| HTML | WebBaseLoader / BSHTMLLoader（全文本拼接） | BeautifulSoup 标签 + CSS 类定位（如高亮代码块） |
| PDF | PyMuPDFLoader（文本与图片） | 直接用 PyMuPDF：get_text / find_tables（表格转 DataFrame） |
| Office | UnstructuredExcelLoader / PowerPointLoader / Docx2txtLoader（仅文本） | openpyxl（合并单元格）、python-pptx、python-docx（图片与表格） |
| 多格式统一 | Unstructured / 各类专用 Loader | 机器视觉路线：PP-Structure、MinerU、RAGFlow DeepDoc；收费有 PDFPlix、LlamaParse |

## 小结

- HTML 解析两层走：通用 Loader 把所有标记内容按序拼接（不管代码块等特殊内容）；定制解析用 BeautifulSoup 的标签加 CSS 类定位，把高亮代码等特殊语义单独提取。
- PDF 是开放标准但精准识别有挑战；PyMuPDFLoader 能取文本图片但不取表格，表格要用 PyMuPDF 的 `find_tables` 并转 DataFrame；更高要求走机器视觉路线。
- Office 与其他格式可由 Unstructured 统一解析，但只产文本；表格图片需求换 openpyxl、python-pptx、python-docx 等专用库。
- RAGFlow 的 DeepDoc 是机器视觉路线代表：PDF 转图 → OCR → 布局识别 → TSR 表格结构还原（含行列与合并单元格），是目前较好的 PDF 开源解析方案。
- 实测复现了通用与定制两种 HTML 解析语义：通用模式把代码块与正文混拼，定制模式精准分离，解析方式的选择本身就是质量控制。
- 所有方法都可能不完美：按文档特点选方法，必要时定制开发。
