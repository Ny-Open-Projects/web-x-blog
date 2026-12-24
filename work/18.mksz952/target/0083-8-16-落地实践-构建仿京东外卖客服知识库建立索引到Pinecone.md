---
disableNunjucks: true
title: "【落地实践】构建仿京东外卖客服知识库建立索引到Pinecone"
date: 2026-11-29 18:34:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# 【落地实践】构建仿京东外卖客服知识库建立索引到Pinecone

上一讲结束时，京东外卖知识库已经变成 31 条整齐的片段躺在内存里。这一讲接着走完索引链的最后两环：把 31 条片段批量交给百炼向量模型转向量，再连同原文一起灌进 Pinecone。看似只有两行调用，路上却真实踩了两个坑：索引名用了中文触发命名规范报错、免费额度的索引数量上限被占满，课程现场带着排掉的过程比成功本身更有参考价值。本讲代码未在真机编译运行，以课程讲解与 LangChain4j 1.0.0-beta3 公开文档口径为准。

## 批量向量化：embedAll 接住片段集合

单条文本用 `embed`，一整个集合就有专门的批量方法 `embedAll`，8-15 已经把 31 条片段装进 `List<TextSegment>`，正好成对。两者的分工由此定型：`embed` 服务即时查询，`embedAll` 服务建索引。测试方法在上一讲的分割之后继续往下写：

```java
@Test
public void loadJdResources() throws URISyntaxException {
    // 1) 定位 resources 下的知识库文件
    Path documentPath = Paths.get(JDRagTest.class.getClassLoader().getResource("JD.txt").toURI());

    // 2) 文档解析器：txt 走默认的 TextDocumentParser
    DocumentParser documentParser = new TextDocumentParser();

    // 3) 加载并解析成 Document
    Document document = FileSystemDocumentLoader.loadDocument(documentPath, documentParser);

    // 4) 自定义分割器切出片段
    DocumentSplitter documentSplitter = new MyDocumentSplitter();
    List<TextSegment> split = documentSplitter.split(document);

    // 5) 批量向量化：集合交给百炼向量模型
    Response<List<Embedding>> listResponse = embeddingModel.embedAll(split);

    // 6) 向量与原始片段一并存入向量数据库
    embeddingStore.addAll(listResponse.content(), split);
}
```

`embedAll(split)` 接收片段列表，返回 `Response<List<Embedding>>`：`content()` 里装着与输入顺序一一对应的向量集合，第几条片段对应第几个向量，顺序不能乱，后面入库全靠这个顺序把向量和原文配成对。批量接口顺带把网络往返从 31 次压缩成 1 次，建索引的耗时大头从循环调用变成了单次上传。至此索引链的前四环（加载、解析、分割、向量化）在真实业务数据上全部走通。

## 入库：addAll 把向量与原文成对写入

最后一步是 `embeddingStore.addAll(listResponse.content(), split)`：第一个参数传向量集合，第二个参数传原始片段列表，两个列表按位置一一配对写进 Pinecone。这与 8-14 单条写入时的 `add(embedding, textSegment)` 完全同构，只是从单发换成了批量，向量负责日后被检索比对，原文负责命中后交给大模型阅读，8-8 定下的存储形态在批量接口上原样兑现。`addAll` 还有一个携带 ID 列表的重载（ids、embeddings、segments 三个参数），需要按指定 ID 写入或幂等重跑时用它；课程用的是不带 ID 的版本，由向量库自动生成主键，适合一次性全量灌库。由于 `EmbeddingStoreConfig` 里的 Bean 已经指向 Pinecone，这行调用天然把数据灌入云端索引，业务代码对「数据进了哪家库」毫无感知。整条链收拢成一张图：

```mermaid
flowchart LR
    F["JD.txt"] --> L["加载与解析 Document"]
    L --> S["MyDocumentSplitter 31条片段"]
    S --> E["embedAll 百炼批量向量化"]
    E --> V["List Embedding 与片段顺序一一对应"]
    V --> A["addAll 向量与原文成对写入"]
    A --> P["Pinecone 索引"]
```

## 第一个坑：索引名不许用中文

为了让京东数据独立成库，课程把配置类里的索引名与命名空间重新起了名字，最初填的是中文「京东」。一跑测试直接报错，Spring 上下文都起不来：`Failed to load ApplicationContext`，底层异常是 `IllegalArgumentException: Name must consist of lower case alphanumeric characters or -_`。

这是 Pinecone 的命名规范在报错：索引名称只允许小写字母、数字、连字符与下划线，中文「京东」直接违反规则。修法简单，配置类里把索引名改成 `jd-index`：

```java
@Bean
public EmbeddingStore<TextSegment> embeddingStore() {
    return PineconeEmbeddingStore.builder()
            .apiKey("your_api_key")
            .index("jd-index")            // 索引名只允许小写字母数字与 -_
            .namespace("test-namespace")
            .createIndex(PineconeServerlessIndexConfig.builder()
                    .cloud("AWS")
                    .region("us-east-1")
                    .dimension(embeddingModel.dimension())
                    .build())
            .build();
}
```

这类错误不会在编码期出现：写「京东」两个字没有任何编译问题，只在 Bean 实例化、真正连接 Pinecone 时才炸。凡是对接外部云服务的标识符，命名规范都值得先查一遍文档再起名，省一轮运行期排障。排查思路也顺带沉淀：先看异常栈最底层的具体约束信息，再对照官方文档的命名规则清单修正，比凭感觉换名字快得多。

## 第二个坑：免费额度的五索引上限

索引名改对后再跑，又报错了，这次的报错指向数量：控制台里已经躺着五个索引（`my-index`、`my-index-test`、`my-index1`、`jd-index` 等前几轮测试攒下的），而 Pinecone 免费额度默认最多只允许五个索引，再建新的就超出上限。

解法是清理：把没用过的索引删掉，给 `jd-index` 腾出名额，再跑测试。动手删之前记得确认里面没有还要用的数据，云端删除没有本地回收站。这个坑纯粹是学习过程攒出来的，生产上没人会反复建索引进废数据，但学习期每讲一个索引，额度很快耗尽。它顺带暴露了一个工程习惯问题：测试资源要有回收意识，用完的索引、命名空间及时清理，别让配额变成排障对象。

## 验证：31 条全量入库

排完两个坑，测试方法跑通。回到 Pinecone 控制台，`jd-index` 已经建好，点进去看记录数量：31。与 8-15 分割出来的片段长度严丝合缝，31 条片段一条不少地完成向量转换并写入索引，每个记录里向量与原文并存。数据条数是最直观的对账指标：源文件片段数、请求里的向量数、控制台记录数，三个数字对上，链路才算闭环；以后换任何向量库，这套对账习惯都能直接搬过去。从 JD.txt 到 Pinecone 的完整写路径至此全部落地，下一讲换一个方向：拿用户的查询文本去这条链路上做相似度检索。

## 小结

- 批量向量化用 `embeddingModel.embedAll(split)`，返回 `Response<List<Embedding>>`，向量顺序与输入片段一一对应，单条场景才用 `embed`。
- 入库用 `embeddingStore.addAll(embeddings, segments)`：向量与原始片段按位置配对写入，是 8-14 单条 `add` 的批量版，存储形态仍是向量加原文。
- 坑一：Pinecone 索引名只允许小写字母、数字、`-` 与 `_`，中文索引名编译期无感、运行期报 `IllegalArgumentException` 并拖垮 Spring 上下文，改 `jd-index` 后通过。
- 坑二：免费额度默认最多五个索引，学习期测试索引攒满配额后再建即报错，清理无用索引后恢复；测试资源要有回收习惯。
- 控制台验证：`jd-index` 记录数 31，与分割片段数一致，京东外卖知识库索引建立完成。
- 本讲代码未在真机编译运行，以课程讲解与 LangChain4j 1.0.0-beta3 公开文档口径为准。
