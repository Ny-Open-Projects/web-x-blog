---
disableNunjucks: true
title: "【核心开发】开发失物查询RAG整合大模型定义AiService"
date: 2026-11-29 18:48:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# 【核心开发】开发失物查询RAG整合大模型定义AiService

裸检索在 9-3 已经闭环，但接口返回的只是一段原始 JSON 文本，用户要的是一句人话。这一讲做两件事：先把检索门槛从 0.5 收紧到 0.8 并连测两条真实查询，再把向量数据库、Tools 工具与大模型整合起来：在 LostPropertyAssistant 接口上新增失物查询方法，并搭出查询工具的骨架。整合的思路与第 8 章的京东客服不同：这里不是「检索结果直接塞提示词」，而是把检索包成一个工具，让大模型自己决定什么时候调。本讲代码未在真机编译运行，以课程讲解与 LangChain4j 1.0.0-beta3 公开文档口径为准。

## 先调参：0.5 到 0.8 的门槛收紧

课程先处理一个上讲遗留的参数问题。9-3 的手工查询接口与 RagConfig 检索器都用 `minScore(0.5)` 当门槛，而 Vector 库里此刻已经灌进了大量真实登记数据，课堂演示用的失物登记记录远比之前那条「白色的伞」多。0.5 的宽门槛在数据变多后暴露出副作用：它会召回一批相似度不够高的记录，检索结果里混着无关内容。处置方式就是把分值调大，课程口径取 0.8：

```java
// RagConfig 检索器与 embeddingQuery 接口的检索条件同步收紧
EmbeddingSearchRequest searchRequest = EmbeddingSearchRequest.builder()
        .queryEmbedding(embeddingModel.embed(message).content())
        .maxResults(2)
        .minScore(0.8)   // 0.5 收紧到 0.8
        .build();
```

调参之后照例重启工程、重建索引。内存级向量库的代价在这里第二次显形：每次重启向量数据全部清零，必须先调 `/embeddingIndex` 重建索引，接口返回 success 后内存库里才有数据。9-3 已提过这层含义，生产环境换成持久化向量库后，这一步才会消失。

验证用两条真实查询连测。第一条输入「运动水杯」，向量库做相似度匹配后，返回的正是那条运动水杯的登记记录，结果符合预期；第二条输入「围巾」，围巾的登记数据同样精准命中。同样的条件放在 0.5 门槛下，返回列表里会多出几条不相关的记录。两条连测给出一经验结论：门槛的取值没有教科书答案，取决于数据量与业务对「漏报/误报」的容忍度，失物查询这类要求结果可信的场景，建议把分值调得尽量高一点，宁可少召回，不要召回噪声。

## 为什么要整合：裸检索够不到的三件事

门槛调完，向量检索这条腿已经能跑，但回到 9-2 的架构设计看，失物查询功能还差一口气。裸检索解决不了三件事：它不会维护会话记忆，用户上一轮说过的话下一轮就忘；它不会调工具，没法按手机号去 lost_register 表里查用户到底丢过什么；它更不会组织语言，检索出几条 JSON 原文直接甩给用户，体验谈不上「助手」。

这三件事恰好是大模型一侧的长项：ChatMemory 管记忆，Tools 管工具调用，模型本体管上下文解析与话术组织。所以 9-2 设计里的那句「向量检索的结果与用户问题一并交给大模型」，落到实现上就是把三样东西拧在一起：向量数据库提供语义检索能力，Tools 把这个能力包成大模型可调用的函数，AiService 把它们与记忆、提示词统一挂载。串起来画一张图：

```mermaid
flowchart LR
    U["用户消息"] --> A["AiService 提示词与记忆"]
    A -->|"意图为查询失物"| T["Tools 工具调用"]
    T --> P["queryLostRegisterByPhone 按手机号查丢失登记"]
    T --> R["queryLostProperty 向量库语义检索"]
    P --> F["丢失物品特征"]
    F --> R
    R --> L["大模型整合检索结果"]
    L --> ANS["组织语言回复用户"]
```

图的读法自左向右：大模型在对话中先拿到用户丢失物品的特征，再调向量检索工具去 found 失物登记里找相似记录，最后由模型把结果说成人话。与 8-18 京东客服的 RAG 用法对比，差异一目了然：京东客服把检索器直接挂上 AiService，检索自动发生；这里把检索封装成工具，检索时机由模型决策。后者更贴合失物查询的多轮形态：第一轮用户可能只说了「东西丢了」，模型要先要手机号、查登记表，第二轮才真正需要向量检索。检索作为工具而非自动增强，多轮编排才收得拢。

## 业务场景：两天后再来问「我的伞找到了没有」

工具链怎么串，取决于真实业务怎么走。课程的场景设定是这样的：用户此前已经在系统里做过丢失登记（lost_register 表里躺着他的记录，比如一把伞），过了一两天，他重新打开对话框问「我丢失的东西有没有找到」。

这条查询的完整处理逻辑分四步。第一步，助手主动向用户索取姓名和手机号，这是定位用户丢失记录的钥匙。第二步，拿到手机号后调用 7-15 就写好的工具 `queryLostRegisterByPhone`，去 lost_register 表查出该用户此前登记的丢失信息，物品名称与特征随之到手。第三步，拿着这些特征调用本次要新写的工具 `queryLostProperty`，向向量库发起语义检索，在「找到失物登记」（lost_property 表灌进索引的那批别人捡到东西的记录）里按相似度匹配。第四步，检索结果回到大模型手里，模型对比名称与特征、提取拾取人信息、组织成一段清晰的回复交给用户。

四步里最关键的一步在第二与第三步之间：模型的「输入」从用户嘴里的话变成了数据库里的结构化特征。用户口头说「我丢的那把伞」，落到向量检索里其实是「白色长柄伞，伞面有破损」这样的登记原文。先查表拿特征、再拿特征做检索，语义匹配的输入质量就有了保障。这也解释了为什么查询助手需要两把工具而不是一把：一把走结构化精确查询（按手机号定位人），一把走向量语义检索（按特征定位物），分工与 9-2 定下的双轨设计完全对齐。

## AiService 侧：新增 queryLostProperty 方法

设计落到代码，第一步是在既有的 `LostPropertyAssistant` 接口里新增一个查询失物的 AiService 方法。7-19 建这个接口时用的是 EXPLICIT 装配模式，流式模型点名 `QAQ_CHAT_BEAN`，方法级提示词用资源文件挂载；本次新增的方法照同一套纪律走：

```java
@AiService(wiringMode = AiServiceWiringMode.EXPLICIT,
        streamingChatModel = QAQ_CHAT_BEAN,
        tools = {"chatHistoryTools", "lostPropertyTools"})
public interface LostPropertyAssistant {

    // 拾得登记方法（7-19 已实现）
    @SystemMessage(fromResource = "registerLostProperty.txt")
    @UserMessage("当前sessionId:{sessionId}；当前用户消息：{message}")
    Flux<String> registerLostProperty(@V("sessionId") String id, @V("message") String message);

    // 失物查询方法（本讲新增）
    @SystemMessage(fromResource = "queryLostProperty.txt")
    @UserMessage("当前sessionId:{sessionId}；当前用户消息：{message}")
    Flux<String> queryLostProperty(@V("sessionId") String id, @V("message") String message);
}
```

新方法与老方法的形制完全一致：`@SystemMessage(fromResource=...)` 挂一份新的提示词文件 `queryLostProperty.txt`（内容下一讲展开）；`@UserMessage` 沿用「当前sessionId + 当前用户消息」的模板，把会话标识与消息一起喂给模型；返回类型 `Flux<String>` 保持流式输出，7-19 实测过它依赖 `langchain4j-reactor` 的 `TokenStreamToFluxAdapter` 适配，这里直接复用既有依赖。两个 `@V` 命名参数也与老方法对称，业务层调用时传同样的实参即可。

接口方法只是「声明」，真正让大模型具备查询能力的三样东西还要逐步补齐：提示词文件、查询工具类、以及工具 Bean 挂进 tools 数组。课程在这一讲先落了后两件的骨架：工具类先建出来，方法签名与返回结构定型。

## 工具骨架：queryLostProperty 的签名与返回

新工具类建在 tools 包下，命名 `QueryLostProperty`，先定方法签名：

```java
public class QueryLostProperty {

    // 根据物品及物品特征，到向量库里检索找到失物登记
    @Tool(name = "queryLostProperty", value = "根据物品及物品特征查询失物信息登记")
    public List<String> queryLostProperty(@P(value = "物品名称和特征") String lostProperty) {
        // 检索实现下一讲补齐
        return null;
    }
}
```

签名上有两个既定纪律的回收。其一，返回类型定成 `List<String>`：向量检索命中多条记录是常态（9-1 特意把 maxResults 设成 2），工具返回值保持列表形态，大模型拿到的是一批候选登记原文，由它在对话里做甄别与组织，6-4 的电商客服已经验证过 List 返回值可以被框架序列化进工具应答。其二，入参用 `@P(value = "物品名称和特征")` 写清参数说明：这个字符串由模型自己组装填入，说明写什么，模型就会传什么，6-3 的结论「@P 的 value 是给模型的参数说明书」在这里直接受用。

方法体此刻还是空的，因为往里填什么取决于检索组件的注入方式，这正是下一讲的主题：ContentRetriever 进工具类、检索结果转文本、日志观测，以及那份决定模型行为边界的 queryLostProperty.txt 提示词。

## 小结

- 检索门槛收紧：数据量上来后 0.5 会召回无关记录，课程把 minScore 调到 0.8 并连测「运动水杯」「围巾」两条查询，结果符合预期；内存向量库每次重启需重建索引。
- 整合的动机：裸检索没有记忆、不会调工具、不会组织语言；向量库提供语义检索、Tools 把检索包成模型可调用的函数、AiService 统一挂载，三者拧成一个智能体。
- 业务链路四步：助手索要手机号、`queryLostRegisterByPhone` 查丢失登记拿特征、`queryLostProperty` 用特征做向量检索、大模型整合检索结果组织回复；先查表再检索，语义匹配的输入质量有保障。
- AiService 侧在 `LostPropertyAssistant` 接口新增 `queryLostProperty` 方法：独立提示词文件 `queryLostProperty.txt`、沿用 sessionId 加 message 的 `@UserMessage` 模板、流式 `Flux<String>` 返回，形制与拾得登记方法对称。
- 工具骨架定型：`@Tool` 命名 queryLostProperty，入参 `@P(value="物品名称和特征")`，返回 `List<String>` 承载多条候选登记；检索实现与提示词在下一讲补齐。
- 本讲代码未在真机编译运行，以课程讲解与 LangChain4j 1.0.0-beta3 公开文档口径为准。
