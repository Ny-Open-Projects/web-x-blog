---
disableNunjucks: true
title: "【丰富模型】阿里百炼embedding向量模型接入"
date: 2026-11-29 18:26:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# 【丰富模型】阿里百炼embedding向量模型接入

前几讲的 RAG 链路一直用 LangChain4j 内置的轻量向量模型做文本向量化，跑通链路没问题，但那份内置模型的能力上限摆在那里。这一讲把「向量化」这一环换成阿里百炼提供的 text-embedding 系列模型：先说清楚为什么要换，再读一遍官方的模型概览表学会选版本，然后只加两个配置就完成接入，最后用 `embed` 方法把「你好」变成 1024 维向量，看看真实向量模型吐出来的东西长什么样。本讲代码未在真机编译运行，以课程讲解与 LangChain4j 1.0.0-beta3 公开文档口径为准。

## 为什么要换平台的向量模型

内置向量模型的定位是「最短路径跑通链路」：不用申请 Key、不用联网，一行 `ingest` 就能把向量算出来。但它是轻量级的，功能丰富度远低于阿里百炼这样的平台服务，而向量质量直接决定检索质量，这一环值得用更强的模型。

接入靠谱厂商的模型服务，收益有三层。第一是丰富的多场景实现：平台模型经过海量语料训练，语义表达能力强，还能覆盖多语种；第二是稳定的服务：能上线的商业服务背后必然经过大量测试，稳定性与系统兼容性有保障；第三是平台附带的能力：扩展、服务容错这些外围工作，大模型平台都会替应用方承担一部分。用平台模型相当于把「向量化」这个专业环节外包给专业团队，应用代码只面对统一接口。

## 模型概览：四代 text-embedding 怎么选

百炼文档的「同步接口 API 详情」页给了一张模型概览表，text-embedding 系列四代模型的参数一目了然：

| 模型 | 数据类型 | 向量维度 | 单次最大行数 | 单行最大 token | 语种覆盖 |
|---|---|---|---|---|---|
| text-embedding-v4 | float(32) | 2048、1536、1024（默认）、768、512、256、128、64 | 10 | 8192 | 100+ 主流语种及多种编程语言 |
| text-embedding-v3 | float(32) | 1024（默认）、768、512、256、128、64 | 10 | 8192 | 50+ 主流语种 |
| text-embedding-v2 | float(32) | 1536 | 25 | 2048 | 9 种主流语种 |
| text-embedding-v1 | float(32) | 1536 | 25 | 2048 | 6 种主流语种 |

这张表至少有三个读法。一是容量：v1、v2 单行最大输入 2048 个 token，v3、v4 提到 8192，翻了两番，长文档片段不用担心被截断；二是语种：从 v1 的六种主流语种一路扩展到 v4 的 100 多种，外加编程语言；三是维度：v1、v2 固定 1536 维，v3 默认 1024 维并支持六档可调，v4 进一步支持最高 2048 维的八档可调，维度越高对事物特征的描述越精细，这与 8-2 讲过的「向量维度越多描述越清晰」一脉相承。维度可调还有成本层面的含义：维度越高，存储与检索的计算开销越大，业务量大时可以往低档位收敛，用少量精度损失换取资源占用下降。

计费与限流也随版本不同：每千 token 的价格各家模型不一样，每分钟调用次数（QPM）的配额也不同。选型时对照业务场景看三件事——语种覆盖够不够、单行 token 够不够、价格与配额能不能接受。课程选择 text-embedding-v3：语种覆盖广、默认 1024 维、8192 token 容量，综合够用。

## 两个配置完成接入

接入方式与 2-7 的聊天模型完全同构，还是 dashscope 社区模块的 Spring Boot starter 自动装配，只是把 `chat-model` 换成 `embedding-model`，配置文件加两项：

```properties
# embedding 向量模型的 apiKey
langchain4j.community.dashscope.embedding-model.api-key=${DASH_SCOPE_API_KEY}
# embedding 向量模型的模型名称
langchain4j.community.dashscope.embedding-model.model-name=text-embedding-v3
```

第一项是 API Key，直接复用之前在百炼申请过的那把 Key（这里用环境变量占位，避免把真实 Key 提交进代码库）；第二项是模型名称，填概览表里选定的 `text-embedding-v3`。starter 启动时读到这两项，会自动装配好一个 `EmbeddingModel` 类型的 Bean。聊天与向量两条通道的装配关系画出来：

```mermaid
flowchart LR
    P["application.properties"] -->|chat-model.api-key 与 model-name| C["QwenChatModel 聊天模型 Bean"]
    P -->|embedding-model.api-key 与 model-name| E["EmbeddingModel 向量模型 Bean"]
    C -->|生成回答| APP["业务代码"]
    E -->|生成向量| APP
```

同一个 starter、同一把 Key，聊天与向量两条通道各自独立装配，业务代码注入的是统一接口 `EmbeddingModel`，底层是哪家的模型并不感知。这套「配置换供应商」的模式在第 2 章已经演练过一次，现在只是多配了一行。

## embed 调用：你好变 1024 维向量

模型装配好之后，调用只有一行。课程在测试类里新增 `testEmbeddingModel` 方法：

```java
@Resource
private EmbeddingModel embeddingModel;

@Test
public void testEmbeddingModel() {
    // 调用 embed 方法：把输入文本交给百炼向量模型，返回包装了向量的 Response
    Response<Embedding> result = embeddingModel.embed("你好");

    // 取出 Embedding 对象：打印向量维度与向量内容
    Embedding embedding = result.content();
    System.out.println("向量维度：" + embedding.dimension());
    System.out.println("向量内容：" + Arrays.toString(embedding.vector()));
}
```

`embed(String)` 接收一段文本，返回 `Response<Embedding>`：`content()` 取出真正的 `Embedding` 对象，`dimension()` 报告向量的维度，`vector()` 返回装着每个维度数值的 float 数组。课程实测运行，控制台输出的向量维度是 1024——正是 text-embedding-v3 的默认维度，「你好」这两个字被百炼模型转换成了 1024 个 float 组成的向量，每个数值都是模型对这段文本某个语义特征的表达。维度的来源与概览表里的默认档对上了：不显式指定 `dimension` 参数，就走默认维度。

回看 8-8 的三个动作：分割、向量化、存储。内置向量模型换成百炼模型之后，分割与存储两个环节一字不改，只要把装配好的 `EmbeddingModel` 注入 `EmbeddingStoreIngestor` 的 `embeddingModel` 槽位，索引链路就从「玩具模型」升级成「平台模型」。这是统一接口的又一次兑现：`EmbeddingModel` 把「谁来算向量」抽象成可替换的实现，8-13 往后的 Pinecone 持久化整合，向量化这一环将一直用着这套百炼配置。

## 小结

- 换平台向量模型的三个理由：多场景的丰富实现、经过大量测试的稳定服务、平台附带的扩展与容错能力；内置轻量模型适合跑通链路，不适合生产检索。
- text-embedding 四代概览：v1/v2 固定 1536 维、单行 2048 token、语种 6 到 9 种；v3 默认 1024 维六档可调、单行 8192 token、50+ 语种；v4 维度最高 2048 可调、100+ 语种；每千 token 计费与每分钟 QPM 配额随模型不同。
- 接入成本两个配置：`langchain4j.community.dashscope.embedding-model.api-key` 与 `embedding-model.model-name`，与聊天模型的 `chat-model` 配置同构，starter 自动装配 `EmbeddingModel` Bean。
- 调用一行：`embeddingModel.embed("你好")` 返回 `Response<Embedding>`，`content().dimension()` 打印 1024（v3 默认维度），`vector()` 取出 1024 个 float 的向量内容。
- 统一接口的价值延续：把百炼 `EmbeddingModel` 注入 `EmbeddingStoreIngestor` 即可替换内置模型，分割与存储环节零改动。
- 本讲代码未在真机编译运行，以课程讲解与 LangChain4j 1.0.0-beta3 公开文档口径为准。
