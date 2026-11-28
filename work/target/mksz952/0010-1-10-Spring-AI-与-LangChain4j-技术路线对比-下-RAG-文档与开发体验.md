---
disableNunjucks: true
title: "Spring AI 与 LangChain4j 技术路线对比（下）：RAG、文档与开发体验"
date: 2026-11-24 09:18:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# Spring AI 与 LangChain4j 技术路线对比（下）：RAG、文档与开发体验

上篇对比了版本、社区、运行环境与模型覆盖，这一篇把剩余的维度一次讲完，其中藏着两个框架**差距最大的地方**：RAG 能力与文档案例质量。最后给出选型方法论：四个真正该用来做决策的维度。数据同样基于 2025 年 4 月的两家官网。

## RAG：差距最大的维度

函数调用、请求预处理与拦截，两者都支持且都可扩展定制，没有悬念。真正的分水岭在 **RAG（检索增强生成）**：

- **LangChain4j**：提供 Easy RAG 与 Advanced RAG 两条路线，元数据过滤、查询路由、文档切割、多格式文档解析都是**默认支持**的能力，官网对 Advanced RAG 有逐项的详细讲解；
- **Spring AI**：只有 Naive RAG（朴素 RAG），且把所有特性揉在一份文档里，一大块内容难以理解，间接反映出它的 RAG 实现还不够成熟。

而 RAG 恰恰是未来 AI 应用中最重要的技术之一。结论很直接：**要落地 RAG，选 LangChain4j**，特性更丰富，开发工作量也更少。

## 文档与案例：学习成本的分水岭

Spring AI 的文档比较臃肿，部分内容条理不够清晰；LangChain4j 的文档则从第一行起就条理分明，**每篇文档下都配有对应的案例源码**：拿过来改一下参数就能跑起来，看到真实运行效果后再反推每一行代码的含义，理解成本比 Spring AI 低很多。对自学者来说，这个差异会直接决定上手速度。

## 存储与开发体验：两种哲学

**存储层面**，Spring AI 强调 Spring Data 的一致性封装，用统一抽象屏蔽底层差异，用得惯会觉得很好，用不惯则相当头疼；LangChain4j 简单粗暴：要接向量库，直接提供对应存储组件（如 `langchain4j-milvus`，创建 `MilvusEmbeddingStore`），再通过 `EmbeddingStore` API 接入、提取。

**开发体验**，Spring AI 延续 Spring 的集成风格，Spring 源码本身写得优秀，能学到很多设计思想，但评价是「优秀的设计、各种模式、蹩脚的使用」；LangChain4j 的评价则是「简单粗暴、功能含义明确」。粗暴的背后是底层下了功夫：**企业 AI 应用约 70% 的常见场景被封装成了 AiService**，用注解描述即可，甚至不需要走编程式开发，体验上就像调用本地方法一样完成与大模型的交互。课程工程里的真实源码正是这个样子（来源：`src/main/java/org/example/aiserivce/Assistant.java`）：

```java
package org.example.aiserivce;

import dev.langchain4j.service.UserMessage;
import dev.langchain4j.service.V;
import dev.langchain4j.service.spring.AiService;

import static dev.langchain4j.service.spring.AiServiceWiringMode.EXPLICIT;

@AiService(wiringMode = EXPLICIT, chatModel = "qwenChatModel", chatMemory = "chatMemory")
public interface Assistant {

    @UserMessage("你是我的好朋友，请用上海话来回答我的问题.{{userMessage}}")
    String chat(@V("userMessage") String userMessage);
}
```

短短几行覆盖了三个能力：`@AiService`（Spring Boot 环境下声明一个 AI 服务，`wiringMode = EXPLICIT` 显式指定装配哪个模型 Bean 与哪个聊天记忆 Bean）；`@UserMessage`（提示词模板，`{{userMessage}}` 是占位符）；`@V`（把方法参数填进占位符）。调用方 `assistant.chat("...")` 时，框架自动完成模板渲染、请求组装与响应解析。该接口需 Spring 容器与模型凭证才能真实运行，未在本机验证；其代理机制已在第 1-1 篇用纯 JDK 实测。

## 集成与周边能力盘点

剩余维度差异相对零碎，一张表看全（数据截至 2025 年 4 月）：

| 维度 | LangChain4j | Spring AI |
|---|---|---|
| Spring Boot 集成度 | Starter 曾有 Bug（文档对象无法注入），新版已修复，但新功能与文档可能有出入 | 天然整合，与 Spring Cloud 无缝衔接 |
| Quarkus 支持 | 支持 | 无 |
| 日志支持 | 依赖具体实现（如 OpenAI 适配器的 logRequests/logResponses） | 依托 Spring Boot 日志模块，开箱即用 |
| 可观测性 | 实测仅 Chat Model 支持 | 更为详细丰富 |
| MCP 支持 | 服务端、客户端 | 服务端、客户端 |
| 结构化输出 | 支持 | 支持 |
| 提示词模板 | AiService 通过注解 `@UserMessage()` 引用 | 支持但不好用，需自己写较多代码 |
| Web Search Engine | 支持（Google Custom Search、SearchAPI 等） | 不支持 |
| 服务连接方式 | 未说明，需自行开发 | Docker Compose 集成 |

几个值得记住的点：日志方面 Spring AI 占优（默认即有），LangChain4j 要单独引组件；可观测性 Spring AI 明显更完善，LangChain4j 当时仅 Chat Model 实测可用，选它的话生产环境要自行补链路追踪（比如 OpenTelemetry 这类方案）；MCP 与结构化输出两者都支持，不构成选型差异；Quarkus 用户只有 LangChain4j 一个选择。

## 选型方法论：四个关键维度

把上下两篇的对比收敛成做决策时真正该问的四个问题：

```mermaid
graph TD
    Q1["问题1：框架要解决的业务场景是什么？"] --> C1["要落地 RAG 选 LangChain4j<br/>特性丰富、工作量小"]
    Q2["问题2：版本迭代与社区活跃度如何？"] --> C2["LangChain4j 增速更快<br/>社区答疑响应好"]
    Q3["问题3：现在与后续要用的聊天模型都支持吗？"] --> C3["对比官网 Integrations 列表<br/>注意列表可能有更新延迟"]
    Q4["问题4：聊天记忆、提示词等关键特性齐吗？"] --> C4["核心特性两者都有<br/>封装深度 AiServices 占优"]
```

**第一，业务场景匹配。** 框架必然有支持好与支持差的地方，选型就是取舍：做 RAG 落地就选 LangChain4j，它的特性足够撑起复杂业务场景。**第二，版本迭代与社区。** LangChain4j 增长速度与用户关注度更高，开发中遇到疑难杂症，社区开发者响应积极。**第三，聊天模型覆盖**，既要看当下要用的，也要看后续可能切换的。**第四，大模型关键特性**：聊天记忆、提示词模板这类高频能力，封装得好坏直接影响开发效率。

## 小结

- RAG 是两者差距最大的维度：LangChain4j 的 Easy/Advanced RAG 默认支持元数据过滤、查询路由、文档切割、多格式解析，Spring AI 仅有 Naive RAG；
- 文档案例：LangChain4j 每篇文档配可运行案例，学习成本低；Spring AI 文档臃肿、条理欠佳；
- 开发哲学：Spring AI 走 Spring Data 式高层封装与生态整合，LangChain4j 简单粗暴、把 70% 常见场景封装进 AiService 注解式开发；
- 周边能力互有胜负：Spring AI 赢在日志、可观测性、服务连接与 Spring Cloud 衔接，LangChain4j 赢在 Quarkus、Web Search 与提示词模板易用性；
- 选型四问：业务场景、版本与社区、模型覆盖、关键特性封装，按此取舍，结论自然浮出。
