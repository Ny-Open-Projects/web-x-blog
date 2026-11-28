---
disableNunjucks: true
title: "Spring AI 与 LangChain4j 技术路线对比（上）：选型维度与关键差异"
date: 2026-11-24 09:16:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# Spring AI 与 LangChain4j 技术路线对比（上）：选型维度与关键差异

Java 工程师做 AI 应用，绕不开一个选择题：Spring AI 还是 LangChain4j？两者都是 Java 生态的大模型应用框架，都在快速迭代，纠结很正常。这一篇用一套固定的对比维度，把两个框架放到同一张表里看（对比数据基于 2025 年 4 月的两家官网一手资料；两个框架都在持续更新，选型时记得查最新版本）。对比的上篇覆盖版本、社区、运行环境、模型覆盖与开发方式，RAG 能力与文档生态留在下篇。

## 对比的方法：官网一手、维度固定

对比框架，资料来源必须是**官网**：它是最权威的渠道，特性、功能、后续维护计划都以官网为准，而不是二手博客或笔记。选型对比建议固定几个维度逐项过：版本与社区热度、运行环境、模型覆盖、核心能力（聊天记忆、编程式与声明式开发、函数调用、RAG）、文档与案例质量。维度固定，结论才可比、可复查。

## 一张表看差异（上）

先上结论表，后文逐项展开（数据截至 2025 年 4 月官网）：

| 维度 | LangChain4j | Spring AI |
|---|---|---|
| 版本 | 1.0.0-beta3 | 1.0.0-M7 |
| GitHub Star | 7.2K（增速较快） | 4.8K |
| 运行环境 | JDK 17+ | JDK 17+ 且 Spring Boot 3.x |
| 聊天模型覆盖 | Amazon Bedrock、Anthropic、Azure OpenAI、OpenAI、ChatGLM、DashScope、Google Vertex AI、Gemini、Ollama、Qianfan、Cloudflare Workers AI、Xinference 等 | Amazon Bedrock、Anthropic、Azure OpenAI、OpenAI、DeepSeek、Qwen、GitHub Models、Google AI、MiniMax、Moonshot、NVIDIA、QianFan、ZhiPu、Watsonx.AI 等，另有 Spring AI Alibaba 子项目 |
| 向量/多模态/图形模型 | 向量、多模态、图形、分类、排序模型（无音频模型） | 向量、多模态、图形、音频生成模型 |
| Chat Memory | 支持 | 支持 |
| 编程式开发 | Basics API | Chat Client API |
| 声明式注解开发 | **AI Services** | 无 |
| 审核处理与拦截 | 支持 | 支持 |
| 请求预处理与拦截 | 支持 | 支持 |
| 函数调用 | 支持 | 支持 |

## 社区热度与运行环境

**社区热度**：LangChain4j 的 GitHub Star 达 7.2K 且增速较快，Spring AI 约 4.8K。单看数字差距不大，但增速反映的是社区被接受的速度，LangChain4j 的成长势头更猛，issue 与新特性的响应也更活跃。不过热度高不等于可以闭眼追：LangChain4j 还在 beta 阶段，生产使用要锁定版本，留意文档与 API 的出入。

**运行环境**：两者都要求 **JDK 17+**，这一点打平。差别在框架绑定：Spring AI 天然与 Spring 全家桶集成，硬性要求 **Spring Boot 3.x**：如果你在维护一个 Spring Boot 2.x 的存量系统，用 Spring AI 前得先升级；LangChain4j 没有这个前置绑定，普通 Maven/Gradle 工程即可使用，同时也提供 Spring Boot 与 Quarkus 集成供选择。一个实用的判断标准：技术栈已经在 Spring Boot 3.x 上，两者都能平滑落地；技术栈游离于 Spring 之外（或受版本所限），LangChain4j 的接入成本明显更低。技术路线的分野从这里就开始了：

```mermaid
graph TD
    subgraph SpringAILine["Spring AI 路线"]
        SB["Spring Boot 3.x（硬性要求）"] --> SAI["Spring AI 1.0.0-M7"]
        SAI --> M1["主流大模型<br/>含 Spring AI Alibaba 子项目"]
    end
    subgraph LC4JLine["LangChain4j 路线"]
        J17["JDK 17+（不绑定应用框架）"] --> LC4J["LangChain4j 1.0.0-beta3"]
        LC4J --> M2["主流大模型<br/>含 DashScope/通义千问适配"]
    end
```

## 模型覆盖：文本相近，类型有差

**聊天模型（文本类）**：两者覆盖度相近，国际主流平台基本都支持；国内方面，Spring AI 支持 QianFan、ZhiPu 等，LangChain4j 支持 ChatGLM、DashScope（通义千问）、Qianfan 等，还另有 Spring AI Alibaba 这个子项目给 Spring 技术栈加成。一个细节：LangChain4j 官网的列表里没列 DeepSeek，但实际是支持的，官网更新有延迟，列表不全等于不支持，验证方法就是看 Integrations 下的具体适配器。

**模型类型**：这是有实质差异的地方。Spring AI 支持音频生成模型，LangChain4j 则**不支持音频模型**，但多出**分类模型**（按预定义标签对信息做分类）与**排序模型**的支持，且分类能力有独立设计。按模态需求选型：要音频生成就倾向 Spring AI，要分类/排序流水线则 LangChain4j 的支持更完整。

## 关键差异：声明式开发，AiServices 领先

编程式开发上两者打平：Spring AI 提供 Chat Client API，LangChain4j 提供 Basics API，都是底层调用，用起来都不难。

真正拉开差距的是**声明式注解开发**。Spring AI 在这个维度是「无」；LangChain4j 提供了更高层的封装 **AI Services**：只需在接口上标注注解，运行时自动生成代理对象，与大模型交互的全部底层封装（组装请求、填参数、解析响应）都被代理接管。开发体验从「调 API」变成「写接口」：

```java
// 声明式开发：只定义接口与注解，AiServices 在运行时生成代理
// 依赖 dev.langchain4j:langchain4j（课程工程 1.0.0-beta4）
import dev.langchain4j.service.AiServices;
import dev.langchain4j.service.SystemMessage;

public interface Assistant {

    @SystemMessage("你是一个严谨的房产咨询助手")
    String chat(String question);
}

// 构建：传入任意统一 API 的模型实例，得到接口的代理实现
Assistant assistant = AiServices.create(Assistant.class, model);
String answer = assistant.chat("2025年6月北京90平米二手房均价是多少？");
```

`AiServices` 是 LangChain4j 的核心入口类（课程工程测试类中正是通过 `dev.langchain4j.service.AiServices` 使用它）；上面示例传入的 `model` 需要按上一节「统一 API」构建一个 `ChatLanguageModel` 实例，最终调用需要 Maven 依赖与模型服务凭证，未在本机验证运行输出；其机制（动态代理拦截接口方法）在第 1-1 篇已有纯 JDK 实测验证。在这一维度，LangChain4j 明显做得更完整，Spring AI 尚在里程碑阶段（M7），声明式能力还在演进，后续值得关注它的进展。

## 小结

- 选型方法：以官网一手资料为准，固定维度逐项对比，数据要标注时间基准（上篇数据为 2025 年 4 月）；
- 版本与社区：LangChain4j 1.0.0-beta3、7.2K Star 增速快；Spring AI 1.0.0-M7、4.8K Star；
- 环境：两者都要 JDK 17+；Spring AI 硬绑 Spring Boot 3.x，LangChain4j 无此绑定且可选 Spring Boot/Quarkus 集成；
- 模型：文本类聊天模型覆盖相近；类型上 Spring AI 多音频生成，LangChain4j 多分类与排序模型；
- 最大差异在声明式开发：LangChain4j 的 AI Services 已完整落地，Spring AI 暂无对应能力；
- 函数调用、审核拦截两者皆支持；RAG 能力与文档生态的深度对比，留待下篇。
