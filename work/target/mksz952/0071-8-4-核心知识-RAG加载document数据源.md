---
disableNunjucks: true
title: "【核心知识】RAG加载document数据源"
date: 2026-11-29 18:10:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# 【核心知识】RAG加载document数据源

RAG 索引流程从这一讲开始逐环落地，第一环是加载：把散落在文件系统、类路径、网页、云存储里的数据源装进系统。LangChain4j 把「从哪里拿文档」做成了一个加载器家族，成员覆盖从本地 txt 到亚马逊 S3 的各种来源。本讲过一遍家族成员、跑通第一个加载例子（`FileSystemDocumentLoader` 读本地 txt），再顺着源码摸到它背后的默认解析器，为下一讲的解析器专题埋下伏笔。本讲代码为讲解形态，未在真机编译运行，以课程讲解与 LangChain4j 1.0.0-beta3 公开文档口径为准。

## RAG 索引链的第一环：加载

上一讲画过索引流程：文档 → 分割 → 向量化 → 入库。往前再补一步，一切从「加载」开始——数据源得先进系统，才谈得上分割与向量化。加载器（Document Loader）的职责非常聚焦：不管数据来自哪里，都把它变成框架统一的 `Document` 对象，后续环节只认这个统一形态，不再关心原始来源。来源与加载器的对应关系画出来：

```mermaid
flowchart LR
    F1[本地文件系统] --> L1[FileSystemDocumentLoader]
    F2[类路径资源 resources] --> L2[ClassPathDocumentLoader]
    F3[网页 URL] --> L3[UrlDocumentLoader]
    F4[云存储与代码仓库等] --> L4[第三方加载器]
    L1 --> DOC[Document 统一对象]
    L2 --> DOC
    L3 --> DOC
    L4 --> DOC
```

统一 `Document` 对象是这条链路的第一次「标准化」：加载器负责把异构来源抹平，解析器负责把异构格式抹平，后面的分割器与嵌入模型就能写得干干净净。

## 加载器家族：按来源点名

LangChain4j 官网的 Document Loaders 页面列出了家族成员，按来源可分两类。第一类是框架自带的三个通用加载器：

| 加载器 | 数据来源 |
|---|---|
| `FileSystemDocumentLoader` | 本地文件系统，按文件路径加载 |
| `ClassPathDocumentLoader` | 类路径（resources 目录、打进 jar 包里的资源） |
| `UrlDocumentLoader` | 通过网页地址加载对应文档内容 |

第二类是各大云厂商与平台提供的专用加载器，覆盖企业知识库最常见的存放位置：亚马逊 S3（`AmazonS3DocumentLoader`）、Azure Blob 存储（`AzureBlobStorageDocumentLoader`）、GitHub 仓库（`GitHubDocumentLoader`）、谷歌云存储（`GoogleCloudStorageDocumentLoader`）、动态渲染网页的 Selenium（`SeleniumDocumentLoader`）、腾讯云 COS（`TencentCosDocumentLoader`）等。这些专用加载器不在核心包里，各自对应独立的 maven 依赖坐标，例如 S3 加载器的坐标是 `langchain4j-document-loader-amazon-s3`，用哪个引哪个，不给工程塞一堆用不上的云 SDK。

对接任何一家之前，最可靠的动作是先看官网对应条目：官网给每个加载器写了依赖坐标与使用示例，是最权威的手册，课程也是照着这条路径学的。

三个自带加载器各有最适合的场合。文件系统加载器适合开发期调试与服务器本地目录；类路径加载器把知识文档打进应用包里，跟着 jar 一起发布，适合小而稳定的内置知识，比如产品说明、常见问答；URL 加载器适合直接抓取一条公开网页的内容。专用加载器面向企业存量数据：知识文档放在对象存储或代码仓库里是很多团队的现状，与其先搬运到本地再入库，不如让加载器直接到数据所在处取货。专用家族里 Selenium 加载器值得单独一提，它驱动真实浏览器渲染页面，专治 JavaScript 动态生成的网页——纯 HTTP 请求拿不到渲染后的正文，Selenium 要等页面渲染完成再取内容。

## 第一个例子：加载本地 txt

家族再大，入口可以从最小的一例进。课程在测试类里用文件系统加载器读了一个本地 txt：

```java
@SpringBootTest
public class RAGTest {

    @Test
    public void testReadDocument() {
        Document document = FileSystemDocumentLoader.loadDocument(
                "file:///Users/zhugz/Downloads/知识库文档/1.txt");
        System.out.println(document.text());
    }
}
```

两行核心代码就是加载器的全部门面：`loadDocument` 接一个文件路径（URL 形态的 `file://` 前缀），返回 `Document` 对象；`document.text()` 取出文档的纯文本内容。运行测试，控制台把 txt 里的内容原样打印出来，数据源到 `Document` 的转化一步完成。这就是 RAG 最简单的玩法：一个文件、一行加载、一次取文本。

`Document` 对象不止 `text()` 一个口子，它同时携带 metadata（元数据），文件名、来源路径这类信息挂在元数据上随文档一起流转。别小看这层设计：检索命中后，应用可以据此告诉用户「答案出自哪份文档」，溯源能力在企业知识库场景几乎是刚需，而元数据从加载这一环就开始积累了。

除了单文件加载，源码里还有按目录批量加载的入口 `loadDocuments`（传入目录路径，返回 `List<Document>`），知识库场景下目录整批入库是常态，单个加载更多用在调试与验证。

## 进源码看一眼：加载器背后站着解析器

`loadDocument` 内部长什么样？课程顺势点开了源码：

```java
public static Document loadDocument(String filePath, DocumentParser documentParser) {
    // 读文件字节流后交给 documentParser 解析，默认走 DEFAULT_DOCUMENT_PARSER
}

public static List<Document> loadDocuments(String directoryPath, NewLineOption newLineOption) {
    if (!Files.isDirectory(Paths.get(directoryPath))) {
        throw Exceptions.illegalArgument("'%s' is not a directory".formatted(directoryPath));
    }
    // 遍历目录内文件，逐个加载
}
```

关键信息藏在方法签名里：`loadDocument` 的第二个参数是 `DocumentParser`（文档解析器），不传时走默认值 `DEFAULT_DOCUMENT_PARSER`。也就是说，加载器只回答「从哪里拿」，拿到的字节流还要经过解析器这一站才能变成文本；而默认的解析器是 `TextDocumentParser`，它只擅长 txt、md 这类纯文本格式，内容本来就是文字，直接读出来即可。

这条默认链路有一个能力边界：遇到 pdf、word 这类格式复杂的文档，`TextDocumentParser` 就不适合了，硬读只会得到乱码或空内容。解决思路不是换加载器，而是换解析器：LangChain4j 为不同文档类型提供了对应的解析器实现，pdf 有 pdf 解析器、office 文档有对应解析器，加载器照旧负责来源，解析器按格式点名。这一层的分工正是下一讲的主题。

## 小结

- 加载是 RAG 索引链第一环，加载器把一切异构数据源抹平成统一的 `Document` 对象，后续分割、向量化只认这个形态。
- 加载器家族按来源分两类：自带的 `FileSystemDocumentLoader`、`ClassPathDocumentLoader`、`UrlDocumentLoader`；厂商专用的 S3、Azure Blob、GitHub、谷歌云、Selenium、腾讯云 COS 等加载器，各自独立 maven 坐标按需引入。
- 最小例子两行核心：`FileSystemDocumentLoader.loadDocument(路径)` 加载、`document.text()` 取文本；批量入库用 `loadDocuments` 按目录加载。
- 源码层面 `loadDocument` 内含 `DocumentParser` 参数，默认 `TextDocumentParser` 只擅长 txt、md 纯文本；pdf、word 等格式要按类型换解析器，这是下一讲展开的主线。
- 本讲代码未在真机编译运行（本机 Java 12，LangChain4j 工程按课程口径需更高版本），以课程讲解与 LangChain4j 1.0.0-beta3 公开文档口径为准。
