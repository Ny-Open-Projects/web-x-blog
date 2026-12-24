---
disableNunjucks: true
title: "【整合Pinecone】工程接入Pinecone向量存储"
date: 2026-11-29 18:30:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# 【整合Pinecone】工程接入Pinecone向量存储

8-13 在 Pinecone 控制台把索引、记录、检索点了一遍，这一讲换成代码：引入整合坐标，写一个配置类把 Pinecone 装配成 Spring 容器里的 `EmbeddingStore` Bean，再用测试方法把「文本转向量、向量入库」跑通，最后回到控制台验证数据真的写进去了。路上还有一个依赖层面的坑要先排掉：缺了序列化坐标，运行期会抛 `NoSuchMethodError`。本讲代码未在真机编译运行，以课程讲解与 LangChain4j 1.0.0-beta3 公开文档口径为准。

## 两个坐标与一个坑

整合 Pinecone 要在 pom 里引入两个坐标。第一个是 LangChain4j 与 Pinecone 的整合模块 `langchain4j-pinecone`，版本继续走 BOM 统一管理：

```xml
<!-- 坐标一：LangChain4j 与 Pinecone 整合模块，版本由 BOM 统一管理 -->
<dependency>
    <groupId>dev.langchain4j</groupId>
    <artifactId>langchain4j-pinecone</artifactId>
</dependency>
<!-- 坐标二：Pinecone 客户端序列化相关坐标（artifactId 以课件 pom 原文为准） -->
```

第二个坐标是 Pinecone 客户端的序列化相关依赖，这一步是课程实测换来的提醒：只引第一个坐标（或序列化坐标版本不配套）时，运行期会报 `NoSuchMethodError`，原因是 Pinecone 的 Java 客户端底层走 gRPC 与 protobuf 序列化体系，相关坐标必须配套到位，报错才能消除。课件 pom 原文未在本机挂载，坐标二的 artifactId 以课件为准；Pinecone 官网 Java 快速入门给出的客户端坐标是 `io.pinecone:pinecone-client`（版本 5.1.8），方向与此一致。

为什么整合模块不把序列化坐标默认带上？LangChain4j 的整合层只负责自己的抽象与转换，底层客户端的传输依赖留给使用者按版本装配，好处是依赖冲突时可以自行仲裁版本，代价是初学者容易在这里栽跟头。判断信号也很明确：报错类名带 `NoSuchMethodError`，基本就是依赖版本不配套，先用依赖树工具排查 gRPC 与 protobuf 相关坐标，把版本对齐到一组即可。

## 配置类：把 Pinecone 装配成 EmbeddingStore Bean

整合的核心动作是写一个配置类，把 Pinecone 向量库实例化成 Spring 容器里的 Bean，之后业务与测试代码直接注入使用：

```java
@Configuration
public class EmbeddingStoreConfig {

    @Autowired
    private EmbeddingModel embeddingModel;

    @Bean
    public EmbeddingStore<TextSegment> embeddingStore() {
        return PineconeEmbeddingStore.builder()
                .apiKey("your_api_key")                    // Pinecone 控制台 API keys 页面获取
                .index("my-index")                         // 索引不存在时会自动创建
                .namespace("test-namespace")               // 命名空间不存在时会自动创建
                .createIndex(PineconeServerlessIndexConfig.builder()
                        .cloud("AWS")                      // 部署在 AWS 云服务
                        .region("us-east-1")               // AWS 区域 us-east-1
                        .dimension(embeddingModel.dimension()) // 向量维度与 embeddingModel 一致
                        .build())
                .build();
    }
}
```

逐个参数看过来。`apiKey` 是 8-13 在控制台 API keys 页面保存的那把 Key；`index` 指定索引名称，指定的索引不存在时框架会自动创建一个新的；`namespace` 指定命名空间，同样不存在即自动创建。`createIndex` 里挂的是 Serverless 索引的创建参数：`cloud` 指定部署在 AWS，`region` 指定 `us-east-1`，这两项与 8-13 控制台建的索引参数一一对应；`dimension` 是整段配置最关键的一处，它没有写死数字，而是调用 `embeddingModel.dimension()` 直接从向量模型身上取维度。装配链路画出来：

```mermaid
flowchart LR
    K["Pinecone apiKey"] --> B["PineconeEmbeddingStore.builder"]
    I["index 与 namespace"] --> B
    C["cloud 与 region"] --> D["PineconeServerlessIndexConfig"]
    M["EmbeddingModel.dimension 取维度"] --> D
    D --> B
    B --> S["EmbeddingStore Bean 注入 Spring 容器"]
```

这里藏着一条硬性红线：创建索引时指定的向量维度，必须与 embedding 模型生成的向量维度一致，不一致会出现意想不到的问题。向量库的每一个存储槽位都是按维度建好的，写入 1024 维的向量进 1536 维的库，服务端直接拒绝。这条约束在框架文档里被反复强调，值得直接写进团队的开发规范。8-12 接入的百炼 text-embedding-v3 默认维度是 1024，`embeddingModel.dimension()` 动态取出来的正是这个值，模型与库从装配那一刻就锁死在同一把尺子上，这也顺带解释了为什么不写死：将来换模型，维度跟着模型走，配置类一行不改。

## 测试：文本转向量，向量入库

Bean 装配好之后，写入动作只要三行。课程在测试类里新增 `testEmbedded` 方法：

```java
@Resource
private EmbeddingStore<TextSegment> embeddingStore;

@Resource
private EmbeddingModel embeddingModel;

@Test
public void testEmbedded() {
    // 1) 准备要入库的文本片段
    String text = "我喜欢打乒乓球";
    TextSegment textSegment = TextSegment.from(text);

    // 2) 交给百炼 embedding 模型，转成向量
    Embedding embedding = embeddingModel.embed(textSegment);

    // 3) 向量与原文一并写入 Pinecone
    embeddingStore.add(embedding, textSegment);
}
```

三行代码正好对应索引链的三环。`TextSegment.from(text)` 把字符串包成带元信息的片段对象；`embeddingModel.embed(textSegment)` 把片段交给百炼向量模型算出 `Embedding`；`embeddingStore.add(embedding, textSegment)` 把向量与原文一并写入，注意 `add` 的两个参数，向量与原文缺一不可，这正是 8-8 反复强调的存储形态：向量负责日后被比对，原文负责命中后交给大模型阅读。测试运行，控制台显示测试通过，代码层面没有任何报错。

## 控制台验证：数据真的到了云端

本地测试通过只说明「没报错」，数据有没有真落到 Pinecone 还要回控制台看。课程回到 Pinecone 页面时先遇到一个小插曲：原来的 `my-index` 里还留着之前的手工测试数据，验证起来不够直观，索性把索引删掉重建，删的时候还发现删除动作有保护机制。于是把配置类里的索引名换成 `my-index-test`，再跑一遍测试。顺带一提，配置类里已经写了 `createIndex` 参数，索引本可以由框架自动创建，控制台手工重建只是为了演示时眼见为实，两条路径殊途同归。

刷新控制台，`my-index-test` 索引已经由代码自动创建出来，参数与配置类完全对应：Metric 为 `cosine`、维度 `1024`、区域 `us-east-1`、类型 `Dense Serverless`。索引里的记录有两条向量化的数据：一条「我喜欢打乒乓球」（刚由代码写入），一条「我喜欢打篮球」（之前手工 upsert 留下的）。按 ID 查询能取回「我喜欢打乒乓球」的完整记录，文本原文原样躺在记录里。到这里，工程接入 Pinecone 的写路径全部打通：Java 代码发出「文本」，百炼转成「向量」，Pinecone 落成「记录」，三步链路在云端对上了账。下一讲走读路径：用一段查询文本去这条链路上检索相似内容。

## 小结

- 依赖两坐标：`langchain4j-pinecone` 整合模块（BOM 管版本）加 Pinecone 客户端序列化相关坐标；只引主坐标运行期报 `NoSuchMethodError`，序列化体系（gRPC/protobuf）配套到位才能跑通。
- 配置类 `EmbeddingStoreConfig` 用 `PineconeEmbeddingStore.builder()` 装配 Bean：apiKey、index、namespace（索引与命名空间不存在自动创建）、cloud 为 AWS、region 为 us-east-1。
- 维度红线：索引维度必须与 embedding 模型维度一致；`dimension(embeddingModel.dimension())` 从模型动态取值，百炼 text-embedding-v3 取出 1024，模型换库不换配置。
- 写入三步：`TextSegment.from` 包片段、`embeddingModel.embed` 转向量、`embeddingStore.add(embedding, textSegment)` 向量与原文一并入库。
- 控制台验证闭环：代码自动创建 `my-index-test`（cosine、1024、us-east-1、Dense Serverless），两条记录「我喜欢打乒乓球」与「我喜欢打篮球」都在，按 ID 可取回原文。
- 本讲代码未在真机编译运行，以课程讲解与 LangChain4j 1.0.0-beta3 公开文档口径为准。
