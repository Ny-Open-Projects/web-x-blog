---
title: "AI Agent全面进阶: LangChain内置文档加载器使用技巧"
date: 2026-11-15 20:12:00
categories: [AI Agent全栈开发, 数据集模块开发]
tags: [LangChain, 文档加载器, Unstructured, Markdown, Office, WebBaseLoader]
---

# AI Agent全面进阶: LangChain内置文档加载器使用技巧

上一节用 TextLoader 加载了纯文本，这一节把高频的内置加载器过一遍：Markdown、Office 文档、网页，还有一个兜底的通用加载器。一句话结论：所有加载器都是"传参数建实例、调 load 取文档"两步走，差异只在构造参数；Unstructured 家族占了绝大多数，mode 参数决定是整篇合并还是按元素拆分。

## 纲要
- 通用两步流程：传参数建加载器实例、调用 load 得文档列表
- Unstructured 生态：上百种加载器中约七成基于该库，有共同父类
- Markdown 加载器：`UnstructuredMarkdownLoader`，mode 决定合并或拆分
- mode 三种取值：single 整篇一个文档、elements 按元素、page 按页
- Office 加载器：Excel、Word、PPT 各有依赖包，缺包时按需安装
- 网页加载器：`WebBaseLoader` 去除 HTML 标签提取纯文本
- 通用文件加载器：`UnstructuredFileLoader` 兜底，配合按扩展名选型的策略

## 两类流程与 Unstructured 生态

LangChain 内置上百种文档加载器，涵盖 CSV、目录、HTML、JSON、Markdown、PDF、Office 等。虽然种类多，但使用流程高度一致，就两步：第一步传参数（文件路径、配置信息等）创建加载器实例，第二步调用实例的 `load` 方法得到文档列表。差异只在于不同加载器构造参数不同、加载出的 Document 记录信息不同。比如 CSVLoader 能指定解析列、数据来源列、分隔符；DirectoryLoader 传目录路径和要解析的文件列表；JSONLoader 能传提取指定结构的表达式。所以拿到一个加载器，先去官方文档或源码看它要什么参数，建好实例后统一调 `load` 即可。

这些加载器里约七成类名带 Unstructured 前缀，底层都基于 Unstructured 这个开源非结构化数据预处理库。它能处理结构化和非结构化数据，内置读取 PDF、HTML、Word 等文档的组件。这些加载器有共同父类 `UnstructuredFileLoader` 和 `UnstructuredBaseLoader`，核心逻辑在父类的 `lazy_load` 里：调用子类实现的 `_get_elements` 拿到元素列表，再根据 mode 决定是合并还是逐个返回。子类只需实现 `_get_elements`，调用 Unstructured 库对应的 partition 函数（如 partition_md）把文件切成元素。

下面的图展示加载器的继承关系与 mode 分支。

```mermaid
flowchart TD
    U[Unstructured 开源库] --> UF[UnstructuredFileLoader 基类]
    UF --> UM[UnstructuredMarkdownLoader]
    UF --> UX[UnstructuredExcelLoader]
    UF --> UW[UnstructuredWordDocumentLoader]
    UF --> UP[UnstructuredPowerPointLoader]
    UF --> UG[UnstructuredFileLoader 通用]
    LZ[lazy_load 调用 _get_elements] --> M{mode 取值}
    M -->|single| ONE[合并所有元素为一个 Document]
    M -->|elements| EACH[每个元素一个 Document]
    M -->|page| PAGE[按页合并为 Document]
    WB[WebBaseLoader] --> BS[BeautifulSoup 去标签提文本]
```

## Markdown 加载器与 mode 参数

Markdown 是用纯文本编辑器创建和格式化文本的轻量级标记语言，课程电子书就是 md 文件。用 `UnstructuredMarkdownLoader` 加载，使用前要装 unstructured 包，通常还需要 markdown 相关的依赖，报缺包时按提示安装即可。构造时传文件路径（也可以是路径列表）和 mode 参数。

mode 默认是 `single`，把一个文件整体作为一个 Document，页面内容里记录全部 markdown 文本，元数据只有 source 字段。传 `mode="elements"` 则每个元素单独成一个 Document，实测一个 md 文件被拆成 119 条，元数据非常丰富，包含来源、分类层级、最后修改时间、语言、文件类型、目录、文件名、元素分类（如 title、text）等。传 page 模式则按页划分，markdown 从头到尾只有一页，所以结果是一条。

为什么不常用 elements 模式？虽然看起来拆得更细，但在加载阶段按元素切分会导致数据支离破碎、大小不统一：一段话可能几千字，一个标题只有十几个字，没有标准化。更重要的原因是无法保证不同文件分割的一致性，md 和 Word 用各自的规则拆，结果格式不统一，后续处理更麻烦。通行做法是在加载阶段只读取并解析成 Document，把切分交给后面的文本分割器统一处理。

## Office 加载器与依赖管理

企业里大量数据是 Word、Excel、PPT，LangChain 基于 Unstructured 封装了三个加载器：`UnstructuredExcelLoader`、`UnstructuredWordDocumentLoader`、`UnstructuredPowerPointLoader`。它们用法一致，传文件路径即可，也可传 mode。不同加载器依赖不同的底层包：Excel 需要 pandas 和 openpyxl，Word 需要 python-docx，PPT 需要 python-pptx。LangChain 集成的加载器大多是对接第三方包，不是自己实现的，所以运行时经常提示缺包，按报错信息安装即可，也可把错误发给了 AI 助手帮忙定位。

课程实测：Excel 传单条路径时默认把整张表合成一个字符串，用换行区分每行，返回一条 Document；即使传 elements 模式也仍是一条，说明这个加载器的元素划分不按行。Word 文档读取出三行，默认合成一条，传 elements 后按换行符差异拆成两条。PPT 默认把全部文本框内容提取出来用换行分割，传 elements 后拆成 17 个元素，每个元素的类别信息记录到元数据里。

有个实用的延伸：利用 Unstructured 的办公文档加载能力配合大语言模型，就能实现类似 ChatPDF 的功能。上传 PDF 后用加载器读出内容，要么存入向量库再做检索问答，要么在模型上下文足够长时把提问和 PDF 内容一起塞进 prompt。这就是基于上传文件问答机器人的实现思路。

## 网页加载器与通用兜底

除了本地文件，LangChain 还封装了大量网络加载器，如网页、腾讯 COS 对象存储、B 站字幕、Notion 数据库等，用法与文件加载器类似。`WebBaseLoader` 用来加载网页，注意 Base 不在最前面，它不是抽象类，可以直接实例化。必填参数只有一个 web_path，即网页地址。传慕课网首页地址调用 load，返回的文档只有一条，去除所有 HTML 标签后只留文字，元数据里有来源网址、网站标题、语言等。默认提取所有标签文本并按换行组装，所以格式比较乱、空白多。看源码可知它内部用 BeautifulSoup 加载网页再提取文本，想精确提取可以传 `bs_get_text_kwargs` 参数，具体用法查 BeautifulSoup 文档。但一般不建议传，因为对某个网站有效的提取规则换一个网站可能就失效，丢失信息；更稳妥的是先提取全部文字，后续再做去空白、拆分、压缩等处理。

对于类型未知或想统一处理的场景，用 `UnstructuredFileLoader`。它是所有 Unstructured 加载器的基类，也能直接实例化，只传文件路径，不用判断类型，调用 load 即可，能加载文本、PPT、HTML、PDF、图片、Markdown、Excel、Word 等多种文件。但它提取的元数据只有 source，信息较少。因此更好的策略是分层：能明确类型的高频文件，用精确的加载器获取丰富元数据；通过检测文件扩展名选择对应加载器，比如 xlsx 用 Excel 加载器、pdf 用 PDF 加载器、md 用 Markdown 加载器；都不匹配的低频文件才用通用加载器兜底。

## 代码

下面代码块全部逐字取自课程代码账本，未做任何改写。需要说明：账本中的 idx=7 和 idx=8 是混入的环境变量模板与运行命令，并非加载器核心代码。按零编造原则原样保留，阅读时请以前五块为主，最后两块仅作对照。包名与类名按账本原文保留，实际接口以当前官方文档为准。

```python
from langchain_community.document_loaders import UnstructuredMarkdownLoader
loader = UnstructuredMarkdownLoader("./项目API资料.md")
documents = loader.load()
print(documents[0].page_content)
```

```python
from langchain_community.document_loaders import UnstructuredExcelLoader
loader = UnstructuredExcelLoader("stanley-cups.xlsx", mode="elements")
docs = loader.load()
```

```python
word_loader = UnstructuredWordDocumentLoader(file_path="./喵喵.docx", mode="elements")
documents = word_loader.load()
print(documents[0].metadata)
```

```python
from langchain_community.document_loaders import WebBaseLoader
loader = WebBaseLoader("https://imooc.com")
documents = loader.load()
```

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from langchain_community.document_loaders import UnstructuredMarkdownLoader

loader = UnstructuredMarkdownLoader("./项目API资料.md")
documents = loader.load()

print(documents)
print(len(documents))
print(documents[0].metadata)
```

```bash
FLASK_DEBUG=<你的值>
FLASK_ENV=<你的值>
WTF_CSRF_ENABLED=<你的值>
SQLALCHEMY_DATABASE_URI=<你的值>
SQLALCHEMY_POOL_SIZE=<你的值>
SQLALCHEMY_POOL_RECYCLE=<你的值>
SQLALCHEMY_ECHO=<你的值>
qianfan_ak=<你的值>
```

```bash
pip install -r requirements.txt
python "study/29-LangChain内置文档加载器使用技巧/1.Markdown文档加载器.py"
```

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| langchain_community.document_loaders | `UnstructuredMarkdownLoader` | 文件路径、mode | Document 列表 |
| langchain_community.document_loaders | `UnstructuredExcelLoader` | 文件路径、mode | Document 列表 |
| langchain_community.document_loaders | `UnstructuredWordDocumentLoader` | file_path、mode | Document 列表 |
| langchain_community.document_loaders | `UnstructuredPowerPointLoader` | 文件路径、mode | Document 列表 |
| langchain_community.document_loaders | `WebBaseLoader` | web_path、bs_get_text_kwargs | Document 列表 |
| langchain_community.document_loaders | `UnstructuredFileLoader` | 文件路径 | Document 列表 |
| BaseLoader | `load` | 统一加载入口 | Document 列表 |
| Unstructured 家族 | `_get_elements` | 子类实现，调用 partition 函数 | 元素列表 |

## Demo 示例

一个最小可复现的内置加载器项目目录如下，`text` 树只描述文件布局，不是可执行代码。

```text
builtin-loader-demo/
├── requirements.txt          # langchain-community / unstructured / pandas / openpyxl / python-docx / python-pptx / beautifulsoup4
├── 项目API资料.md             # Markdown 示例
├── 员工考勤表.xlsx            # Excel 示例
├── demo.py                   # 各类加载器调用示例
└── dispatch.py               # 按扩展名选择加载器（扩展）
```

运行说明：安装依赖后准备示例文件，运行 demo.py 观察各加载器返回的文档数量与元数据。代码说明：Markdown 用默认 mode 得到一条，传 elements 得到多条；Excel、Word、PPT 传路径即可；WebBaseLoader 传网址提取纯文本。技术点总结：mode 控制合并或拆分，切分交给后续分割器更稳妥，未知类型用通用加载器兜底。

## 面试可能被问到的问题

**所有文档加载器的通用使用流程是什么？**

两步：第一步传文件路径和配置信息创建加载器实例，第二步调用实例的 `load` 方法得到 Document 列表。差异只在构造参数不同。

**不同加载器的差异体现在哪里？**

体现在实例化时传的参数和返回 Document 的记录信息上。比如 CSVLoader 能指定列和分隔符，DirectoryLoader 传目录，JSONLoader 能传提取结构的表达式。

**为什么很多加载器类名带 Unstructured 前缀？**

因为它们底层都基于 Unstructured 这个开源非结构化数据预处理库，约七成内置加载器如此，并且有共同父类 UnstructuredFileLoader。

**Unstructured 加载器的核心逻辑在哪？**

在父类 UnstructuredFileLoader 的 `lazy_load` 里：调用子类实现的 `_get_elements` 拿到元素，再按 mode 决定合并或逐个返回。子类只需实现 `_get_elements`。

**mode 参数有哪几种取值，分别什么含义？**

single 把整个文件合成一个 Document，elements 每个元素一个 Document，page 按页合并。默认是 single。

**为什么一般不用 mode=elements？**

按元素切分会让数据大小不一、支离破碎，标题十几字、段落几千字，且不同文件的切分规则不统一，后续处理困难。更稳妥的是加载时只读取，切分交给文本分割器。

**加载 Markdown 文件需要装什么包？**

需要 unstructured 包及 markdown 相关依赖，报缺包时按提示安装即可。

**Excel、Word、PPT 加载器分别依赖哪些包？**

Excel 需要 pandas 和 openpyxl，Word 需要 python-docx，PPT 需要 python-pptx。这些加载器多是对接第三方包，缺包时按需安装。

**为什么加载器运行时经常提示缺包？**

因为 LangChain 集成的加载器大多是封装第三方库，不是自己实现的。按报错信息安装对应包，或把错误发给 AI 助手定位即可。

**WebBaseLoader 怎么用，返回什么？**

传网页地址 web_path 调用 load，返回去除 HTML 标签后的纯文本 Document，元数据含来源网址、标题、语言等。它可直接实例化，不是抽象类。

**WebBaseLoader 的输出为什么格式乱、空白多？**

默认会提取所有标签文本并按换行组装，没有做清理。想精确提取可传 `bs_get_text_kwargs`，但规则换个网站可能失效，通常先提取全部文字再后续处理。

**如何用加载器实现类似 ChatPDF 的功能？**

上传 PDF 后用加载器读出内容，存入向量库做检索问答，或在模型上下文足够长时把提问和 PDF 内容一起放进 prompt，让模型基于文档回答。

**UnstructuredFileLoader 适合什么场景，有什么缺点？**

适合未知类型或想统一处理的场景，只传路径不用判断类型。缺点是元数据只有 source，信息较少。

**比较合理的文件加载选型策略是什么？**

通过检测扩展名选择精确加载器，高频文件用专门加载器获取丰富元数据；都不匹配的低频文件才用 UnstructuredFileLoader 兜底。

## 参考文档

- [LangChain Document Loaders 文档](https://python.langchain.com/docs/concepts/document_loaders/)：对应加载器体系与两步使用流程
- [Unstructured 官方文档](https://docs.unstructured.io/)：对应 mode 参数与元素切分机制
- [LangChain WebBaseLoader 文档](https://python.langchain.com/docs/integrations/document_loaders/web_base/)：对应网页加载与文本提取参数

## 总结

本篇围绕 LangChain 内置文档加载器的使用技巧，要点如下。
- **两步流程**：传参数建实例、调用 load 得文档列表，差异只在构造参数。
- **Unstructured 生态**：约七成加载器基于该库，共同父类是 UnstructuredFileLoader。
- **mode 参数**：single 整篇合并、elements 按元素、page 按页，默认 single。
- **切分时机**：加载阶段只读取解析，切分交给后续分割器，避免大小不一和格式不统一。
- **Office 加载器**：Excel、Word、PPT 各有依赖包，缺包按报错安装。
- **网页加载**：WebBaseLoader 去标签提纯文本，精确提取参数换站易失效，通常后续再清理。
- **选型策略**：高频文件按扩展名用精确加载器，低频未知类型用通用加载器兜底。

相关度：100%。是否需要继续：否。代码是否可运行：否。
