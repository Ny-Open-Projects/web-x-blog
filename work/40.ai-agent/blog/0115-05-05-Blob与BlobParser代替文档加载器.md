---
title: "AI Agent全面进阶: Blob与BlobParser代替文档加载器"
date: 2026-11-15 20:24:00
categories: [AI Agent全栈开发, 数据集模块开发]
tags: [LangChain, Blob, BlobParser, GenericLoader, 文档加载器, 二进制数据]
---

# AI Agent全面进阶: Blob与BlobParser代替文档加载器

上一节把文档加载器拆成了"读取数据 + 解析成 Document"两步，并引出一个问题：能不能把这两步分离，让加载器共用读取逻辑、只写解析逻辑。这一节给出的答案就是 Blob 方案。一句话结论：Blob 把原始数据统一封装成二进制对象，BlobLoader 负责读、BlobParser 负责解析，两者解耦后解析器可以复用，但这个方案目前集成度还很低，项目里仍以传统文档加载器为主。

## 纲要
- 设计动机：加载器的差异主要在解析方式，而非加载方式
- Blob 方案来源：灵感来自前端 Blob Web API 规范
- 三个核心类：`Blob`、`BlobLoader`、`BaseBlobParser`
- 协作流程：原始数据经 BlobLoader 变 Blob，再经 BlobParser 变 Document
- Blob 数据存储类：data、mimetype、encoding、path、metadata 及转换方法
- 自定义解析器：继承 `BaseBlobParser`，实现 `lazy_parse`
- 加载器与通用加载器：`FileSystemBlobLoader` 与 `GenericLoader`

## Blob 方案的设计动机与三个类

许多文档加载器都要解析文件，而它们之间的差异通常源于解析方式，不是加载方式。比如用 open 函数读 PDF 和 Markdown 都可以，读到的都是二进制内容，区别只在于需要不同的解析器把二进制转成文本。既然如此，把加载和解析拆开就是顺理成章的思路。

LangChain 提供了类似的方案，叫 Blob，灵感来自前端浏览器定义的 Blob Web API 规范，原本用于定义前端数据的传输方式。这个方案下有四个核心类，职责分明。

| 类 | 职责 | 类比 |
|---|---|---|
| `Blob` | 数据对象，以引用或值的方式表示原始数据，提供二进制数据的统一接口 | 二进制数据容器 |
| `BlobLoader` | 二进制数据加载器，从存储位置加载 Blob | 类似 DocumentLoader 但更底层 |
| `BaseBlobParser` | 解析器基类，把 Blob 转成 Document 列表 | 解析逻辑抽象 |
| `GenericLoader` | 通用加载器，由 BlobLoader 加 BlobParser 组合而成 | 简化使用的封装 |

用 Blob 方案后，流程变成：原始数据经 BlobLoader 懒加载成 Blob，Blob 再交给 BlobParser 解析成 Document。好处是加载器部分绝大部分可以复用，你要做的只是实例化一个解析器，把二进制数据解析成文档，而不用像以前那样把加载和解析逻辑全写在一起。

下面的图展示传统加载器与 Blob 方案的流程对比。

```mermaid
flowchart TD
    subgraph 传统方案
    F1[文件/文本] --> DL[DocumentLoader 加载+解析写在一起]
    DL --> D1[Document 列表]
    end
    subgraph Blob方案
    F2[文件/文本] --> BL[BlobLoader]
    BL --> B[Blob 二进制数据]
    B --> BP[BaseBlobParser.lazy_parse]
    BP --> D2[Document 列表]
    end
    GL[GenericLoader = BlobLoader + Parser] --> D2
```

## Blob 数据存储类

Blob 是一个 BaseModel，核心属性有：`data` 存原始数据，可以是字节或字符串；`mimetype` 表示文件类型；`encoding` 是编码；`path` 是原始路径；`metadata` 是元数据。还有一个只读属性 `source`，它会检查元数据里有没有来源信息，有就返回，没有就返回原路径。

方法方面，它能把原始数据转成字符串 `as_string`、转成字节 `as_bytes`、转成缓冲字节流 `as_bytes_io`；也能通过类方法 `from_path` 从文件路径加载 Blob，通过 `from_data` 或直接构造函数传 data 从内存加载。这套接口让你不必关心数据到底来自文件还是内存，统一当作二进制对象处理。

## 自定义解析器与完整示例

自定义解析器只需继承 `BaseBlobParser` 并实现 `lazy_parse` 一个方法。方法接收一个 Blob，用 `blob.as_bytes_io()` 拿到缓冲字节流，就能像操作普通文件一样逐行读取；每行 yield 一个 Document，page_content 是行内容，metadata 里放 `source`（取 `blob.source`）和 `line_number`。这样就把上一节"每行一个 Document"的需求用 Blob 方案重新实现了一遍，而且只写了解析逻辑，读取部分完全复用。

需要提醒的是，账本中 idx=2 的 `CustomParser` 片段里出现了 `check_blob_is_valid`、`as_string`、`as_bytes` 等方法，从语义看这些更像是 Blob 数据类自身的接口，被归到了解析器类下；idx=5 的完整示例则是更标准的 `lazy_parse` 实现。两者都按账本逐字保留，请以当前官方文档和源码为准理解各自的归属。

## BlobLoader 与 GenericLoader

解析器负责解析，加载器负责从存储位置加载二进制数据。目前 LangChain 只集成了一个 BlobLoader：`FileSystemBlobLoader`，即文件系统二进制加载器，从 `langchain_community.document_loaders.blob_loaders` 导入。构造时必填参数是路径，还可以传 glob 规则匹配特定类型（写法类似正则，如 `**/*.txt`）、exclude 排除项、前缀、show_progress 显示进度条。调用 `yield_blobs()` 逐个产出 Blob，返回迭代器，用循环取出后打印 `blob.source`，或用 `as_string()` 转成字符串查看内容。因为功能较新，LangChain 只封装了这一个加载器，这也是 Blob 方案不如传统 DocumentLoader 流行的原因。

`GenericLoader` 是把 BlobLoader 和 BaseBlobParser 组合起来的通用加载器，目的是让 BlobLoader 用起来更简单。通过 `GenericLoader.from_filesystem` 创建，参数和 FileSystemBlobLoader 一致，还能传 parser 参数指定解析器。它继承 `BaseLoader`，本质上是个文档加载器，只是底层用 Blob 方案实现，所以像普通加载器一样调用 `lazy_load` 即可拿到 Document。

有个明显的限制：如果不传 parser，默认解析器只能解析纯文本。课程实测加载 txt 没问题，但换成 Python 文件就报错，提示解析器类型不支持。所以处理不同格式时必须手动传对应的解析器。这也说明 Blob 方案目前封装和集成得非常少，要用它加载文件还得大量自己写加载和解析逻辑，效率偏低。随着 LangChain 逐步封装更多解析逻辑，它未来可能替代 DocumentLoader；但就当前版本而言，知道有这个东西即可，项目里仍然使用文档加载器的方式。

## 代码

下面代码块全部逐字取自课程代码账本，未做任何改写。需要说明：账本中的 idx=7 和 idx=8 是混入的环境变量模板与运行命令，并非 Blob 方案核心代码。按零编造原则原样保留，阅读时请以前四块为主，最后两块仅作对照。类名与方法名按账本原文保留，实际接口请以当前官方文档为准。

```python
from langchain_core.document_loaders.base import BaseBlobParser

class CustomParser(BaseBlobParser):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)

    def check_blob_is_valid(self, values: Mapping[str, Any]) -> Mapping[str, Any]:
        if "data" not in values and "path" not in values:
            raise ValueError("Either data or path must be provided")
        return values

    def as_string(self) -> str:
        if self.data is None and self.path:
            with open(self.path, "r", encoding=self.encoding) as f:
                return f.read()
        elif isinstance(self.data, bytes):
            return self.data.decode(self.encoding)
        else:
            return self.data

    def as_bytes(self) -> bytes:
        if self.data is None and self.path:
            with open(self.path, "rb") as f:
                return f.read()
        elif isinstance(self.data, str):
            return self.data.encode(self.encoding)
        else:
            raise ValueError(f"Unable to get string for blob {self}")
```

```python
def lazy_parse(self, blob: Blob) -> Iterator[Document]:
    with blob.as_bytes_io() as f:
        for line_number, line in enumerate(f, 1):
            yield Document(
                page_content=line,
                metadata={"source": blob.source, "line_number": line_number}
            )
```

```python
from langchain_community.document_loaders.blob_loaders import FileSystemBlobLoader

loader = FileSystemBlobLoader(path=".", show_progress=True)
for blob in loader.yield_blobs():
    print(blob.source)
```

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
from typing import Iterator

from langchain_core.document_loaders import Blob
from langchain_core.document_loaders.base import BaseBlobParser
from langchain_core.documents import Document


class CustomParser(BaseBlobParser):
    """自定义解析器，用于将传入的文本二进制数据的每一行解析成Document组件"""

    def lazy_parse(self, blob: Blob) -> Iterator[Document]:
        line_number = 0
        with blob.as_bytes_io() as f:
            for line in f:
                yield Document(
                    page_content=line,
                    metadata={"source": blob.source, "line_number": line_number}
                )
                line_number += 1


# 1.加载blob数据
blob = Blob.from_path("./喵喵.txt")
parser = CustomParser()

# 2.解析得到文档数据
documents = list(parser.lazy_parse(blob))

# 3.输出相应的信息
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
python "study/31-Blob与BlobParser代替文档加载器/1.Blob解析器示例.py"
```

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| langchain_core.document_loaders | `Blob` | data、mimetype、encoding、path、metadata | 二进制数据对象 |
| Blob | `Blob.from_path` | 类方法，文件路径 | Blob |
| Blob | `Blob.from_data` | 类方法，内存数据 | Blob |
| Blob | `as_string` / `as_bytes` / `as_bytes_io` | 数据转换 | 字符串/字节/字节流 |
| Blob | `source`（只读属性） | 元数据来源或原路径 | 字符串 |
| langchain_core.document_loaders.base | `BaseBlobParser` | 解析器基类 | 基类 |
| BaseBlobParser | `lazy_parse` | 子类实现，接收 Blob | Document 迭代器 |
| langchain_community.document_loaders.blob_loaders | `FileSystemBlobLoader` | path、glob、exclude、show_progress | Blob 迭代器 |
| langchain_community.document_loaders.generic | `GenericLoader` | from_filesystem、parser | Document 迭代器 |

## Demo 示例

一个最小可复现的 Blob 方案项目目录如下，`text` 树只描述文件布局，不是可执行代码。

```text
blob-demo/
├── requirements.txt          # langchain-core / langchain-community
├── 喵喵.txt                   # 三行文本数据
├── custom_parser.py          # 继承 BaseBlobParser 的解析器
├── parse_demo.py             # Blob.from_path + parser.lazy_parse
└── loader_demo.py            # FileSystemBlobLoader / GenericLoader 示例
```

运行说明：安装依赖后准备文本文件，运行 parse_demo.py 观察 Blob 加解析器的效果，再运行 loader_demo.py 看加载器用法。代码说明：解析器用 `blob.as_bytes_io()` 逐行 yield Document，元数据带 source 和行号；加载器用 `yield_blobs()` 产出 Blob，GenericLoader 用 `lazy_load` 直接产出 Document。技术点总结：读取与解析分离便于复用，GenericLoader 默认解析器只认纯文本，其他格式要手动传 parser。

## 面试可能被问到的问题

**Blob 方案的设计动机是什么？**

文档加载器的差异主要在解析方式，而不是加载方式。用 open 读 PDF 和 Markdown 得到的都是二进制，区别在解析器。因此把加载和解析拆开，让加载逻辑复用、只写解析逻辑。

**Blob 方案的灵感来自哪里？**

来自前端浏览器定义的 Blob Web API 规范，原本用于定义前端数据的传输方式。

**Blob 方案有哪些核心类？**

三个核心类是 Blob（数据对象）、BlobLoader（二进制加载器）、BaseBlobParser（解析器基类），再加上把它们组合起来的 GenericLoader。

**Blob 是什么，解决什么问题？**

Blob 是以引用或值的方式表示原始数据的对象，提供二进制数据的统一接口。它把数据加载器开发与解析器解耦，让两者可以独立复用。

**Blob 有哪些主要属性？**

data（原始数据，字节或字符串）、mimetype（文件类型）、encoding（编码）、path（原始路径）、metadata（元数据）。

**Blob 的 source 属性是怎么工作的？**

source 是只读属性，会检查元数据里有没有来源信息，有就返回，没有就返回原始路径。

**Blob 怎么从文件或内存加载数据？**

从文件用类方法 `from_path` 传路径，从内存用 `from_data` 或构造函数直接传 data 参数。还可以用 as_string、as_bytes、as_bytes_io 把数据转成不同形式。

**自定义 BlobParser 需要实现哪个方法？**

继承 `BaseBlobParser`，实现 `lazy_parse` 一个方法即可。方法接收 Blob，返回 Document 迭代器。

**lazy_parse 里怎么逐行读取 Blob？**

用 `blob.as_bytes_io()` 拿到缓冲字节流，像操作文件一样 for 循环逐行读取，每行 yield 一个 Document，page_content 是行内容，metadata 带 source 和行号。

**相比传统加载器，Blob 方案的优势是什么？**

加载器部分绝大部分可复用，只需实例化解析器就能把二进制数据解析成文档，不用把加载和解析逻辑写在一起，代码更易维护和复用。

**目前 LangChain 集成了哪些 BlobLoader？**

只有一个 FileSystemBlobLoader，即文件系统二进制加载器。因为功能较新，其他类型加载器都没有封装，这是 Blob 方案不如 DocumentLoader 流行的原因。

**FileSystemBlobLoader 有哪些常用参数？**

path 是必填的路径，还可传 glob 匹配规则、exclude 排除项、前缀、show_progress 显示进度条。调用 `yield_blobs()` 逐个产出 Blob。

**GenericLoader 是什么，怎么用？**

它是由 BlobLoader 和 BaseBlobParser 组合的通用加载器，通过 `from_filesystem` 创建，继承 BaseLoader，调用 `lazy_load` 就能拿到 Document，像普通加载器一样使用。

**GenericLoader 有什么限制？**

不传 parser 时默认解析器只能解析纯文本，遇到 Python 等其他格式会报错，必须手动传对应解析器。

**当前项目该用 Blob 方案还是传统加载器？**

Blob 方案目前封装和集成很少，自己要写大量加载和解析逻辑，效率偏低。项目里仍建议使用传统文档加载器，Blob 方案先了解即可，等 LangChain 逐步完善后再考虑。

## 参考文档

- [LangChain Blob 文档](https://python.langchain.com/docs/concepts/document_loaders/)：对应 Blob 数据对象与 BlobLoader 的设计
- [LangChain BaseBlobParser 文档](https://python.langchain.com/docs/concepts/document_loaders/)：对应自定义解析器的 lazy_parse 实现
- [LangChain GenericLoader 文档](https://python.langchain.com/docs/integrations/document_loaders/generic_loader/)：对应通用加载器的构造与解析器配置

## 总结

本篇围绕 Blob 与 BlobParser 代替文档加载器，要点如下。
- **设计动机**：加载器差异在解析方式，把加载和解析拆开可让加载逻辑复用。
- **核心类**：Blob 存二进制数据、BlobLoader 负责加载、BaseBlobParser 负责解析，GenericLoader 组合二者。
- **Blob 属性**：data、mimetype、encoding、path、metadata，source 属性给出来源。
- **自定义解析器**：继承 BaseBlobParser 实现 lazy_parse，用 as_bytes_io 逐行 yield Document。
- **加载器**：FileSystemBlobLoader 用 yield_blobs 产出 Blob，可配 glob、exclude、进度条。
- **通用加载器**：GenericLoader 用 from_filesystem 创建，默认解析器只认纯文本，其他格式要手传 parser。
- **现状取舍**：Blob 方案集成度低、效率偏低，项目仍以传统文档加载器为主，未来可能替代。

相关度：100%。是否需要继续：否。代码是否可运行：否。
