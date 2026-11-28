---
disableNunjucks: true
title: "LangChain4j 架构解密：Java 生态的 AI 开发新范式"
date: 2026-11-24 09:12:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# LangChain4j 架构解密：Java 生态的 AI 开发新范式

前六篇都在讲「大模型的世界」，这一篇正式进入框架本身：LangChain4j 是什么、从哪里来、凭什么成为 Java 生态做 AI 应用的新范式。读完你会记住三件事：它的一句话定位、它的版本演进节奏、以及官网列出的三大核心能力（统一 API、专为 Java 打造、Agents/Tools/RAG 工具箱），并且能看懂本系列后续所有文章都要用的那个课程工程的依赖清单。

## 一句话定位

LangChain4j 的目标只有一句话：**简化将大语言模型（LLM，Large Language Model）集成到 Java 应用程序中的过程**。它在底层封装了对市面上主流大模型的对接细节，Java 程序员不需要关心这些细节，你只管实现应用程序本身，模型接入交给框架。官网首页的标语就是这句话的英文版：*Supercharge your Java application with the power of LLMs*，官方文档地址是 `https://docs.langchain4j.dev`。

## 它从哪里来：一条时间线

LangChain4j 的诞生紧跟大模型浪潮的节奏。Python 生态的 LangChain 在 2022 年 10 月发布，目标是降低大模型应用开发的成本与难度（它还有 JavaScript 版本，即 LangChain.js，面向前端场景）；一个月后的 2022 年 11 月 30 日，OpenAI 发布基于 GPT-3.5 的 ChatGPT，在全球引起轰动。而彼时市面上大部分部署和运行中的应用程序是 Java 写的，Java 这么大的市场占有率，天然需要大模型集成能力。于是 LangChain4j（LangChain for Java，简称中的「4j」就是 For Java）在 2023 年 11 月诞生了 0.1 版本：

```mermaid
graph LR
    A["2022-10<br/>LangChain<br/>Python版发布"] --> B["2022-11-30<br/>ChatGPT发布<br/>（基于GPT-3.5）"]
    B --> C["2023-11<br/>LangChain4j 0.1 诞生"]
    C --> D["2025-02<br/>1.0 beta1"]
    D --> E["2025-04<br/>beta3"]
    E --> F["本课程工程采用<br/>1.0.0-beta4"]
```

更新节奏非常快，基本每隔一两个月就发一个新版本，bug 修复与新特性跟进都很及时，社区活跃度可观。这也带来一个工程提醒：版本迭代快意味着行为可能有差异，升级前要看官网的版本更新说明。

## LangChain 家族与 Java 版的诞生逻辑

把时间线里反复出现的名字理一下：「LangChain」其实是一个家族：**Python 版**面向 Python 开发者，提供把大模型集成进应用程序的便捷方式；**JavaScript 版**（LangChain.js）面向前端开发者，把大模型能力集成到浏览器或插件场景；而 Java 生态此前长期缺一个对标工具，这就是 LangChain4j 的生存空间。

为什么 Java 版值得等、也必然会来？逻辑很朴素：当时市面上大部分部署和运行中的应用程序是 Java 写的，Java 的市场占有率决定了它必然需要大模型整合能力。所以 LangChain4j 的名字直接叫 LangChain **4j**：For Java，为 Java 而生，让 Java 程序员不必转语言、不必造轮子，就能把大模型集成进自己的应用。

## 三大核心能力

官网把 LangChain4j 的能力归纳为三块，它们也是本系列后续章节的骨架：

**一、与大模型和向量数据库的便捷交互。** 所有主流商业与开源大模型、主流向量数据库，都通过**统一 API** 访问，学一套接口，换任何厂商的模型或库都不用改调用方式。轻松创建聊天机器人、智能应用等。

**二、专为 Java 打造（Tailored for Java）。** 通过与 Spring Boot、Quarkus 的深度集成，把大模型平滑接进 Java 应用。而且是**双向集成**：Java 可以调用大模型，大模型也可以反过来调用你的 Java 代码（后者就是函数调用，Tools 机制），这是框架灵活性的关键一环：

```mermaid
graph LR
    APP["Java 应用<br/>Spring Boot / Quarkus"] -- "统一API调用大模型" --> LC["LangChain4j"]
    LC -- "组装请求并发送" --> LLM["主流商业/开源大模型"]
    LLM -- "函数调用决策" --> LC
    LC -- "回调Java方法(Tools)" --> APP
    LC -- "统一API" --> VDB["主流向量数据库"]
```

**三、Agents、Tools、RAG 高阶组合。** 工具箱覆盖从低级到高级的完整谱系：提示词模板、聊天记忆管理（Chat Memory）、输入结构化解析、智能代理（AiServices）、检索增强生成（RAG）、Embedding 模型、图像模型等。官方文档的优势总结是三条：Unified APIs（统一 API）、Comprehensive Toolbox（综合工具箱）、Numerous Examples（丰富示例），文档章节涵盖 Language Models、Embedding Models、Image Models、Quarkus Integration、Spring Boot Integration 等。

## 课程工程的真实依赖清单

本系列课程工程就是一个 Spring Boot 3.2.6 应用，通过 `langchain4j-bom` 管理 1.0.0-beta4 版本，引入的组件覆盖了上面说的三大能力（来源：课程工程 `pom.xml`，节选自依赖声明区）：

```xml
<!-- 基于open-ai的langchain4j接口:ChatGPT、deepseek都是open-ai标准下的大模型 -->
<dependency>
    <groupId>dev.langchain4j</groupId>
    <artifactId>langchain4j-open-ai-spring-boot-starter</artifactId>
</dependency>
<dependency>
    <groupId>dev.langchain4j</groupId>
    <artifactId>langchain4j-community-dashscope-spring-boot-starter</artifactId>
</dependency>
<!--langchain4j高级功能-->
<dependency>
    <groupId>dev.langchain4j</groupId>
    <artifactId>langchain4j-spring-boot-starter</artifactId>
</dependency>
<dependency>
    <groupId>dev.langchain4j</groupId>
    <artifactId>langchain4j-document-parser-apache-pdfbox</artifactId>
</dependency>
<!--简单的rag实现-->
<dependency>
    <groupId>dev.langchain4j</groupId>
    <artifactId>langchain4j-easy-rag</artifactId>
</dependency>
<dependency>
    <groupId>dev.langchain4j</groupId>
    <artifactId>langchain4j-pinecone</artifactId>
</dependency>
<!--流式输出-->
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-webflux</artifactId>
</dependency>
<dependency>
    <groupId>dev.langchain4j</groupId>
    <artifactId>langchain4j-reactor</artifactId>
</dependency>
<dependency>
    <groupId>dev.langchain4j</groupId>
    <artifactId>langchain4j-mcp</artifactId>
</dependency>
```

这份清单本身就是一张能力地图：`open-ai-spring-boot-starter` 与 `community-dashscope-spring-boot-starter` 对应「统一 API 接入模型」（OpenAI 标准兼容 ChatGPT、DeepSeek，DashScope 对应阿里百炼）；`spring-boot-starter` 提供 AiServices 等高级功能，对应「专为 Java 打造」；`easy-rag`、`pinecone`、`document-parser-apache-pdfbox` 对应 RAG 工具箱；`mcp` 与 `reactor` 分别对应模型上下文协议与流式输出。由于依赖需要联网从 Maven 仓库解析并且运行需要模型服务，本机未执行完整构建验证；这份 XML 是从课程工程源码中提取的真实片段。

## 如何跟进官方文档

由于版本更新快，养成看官网的习惯很重要。`docs.langchain4j.dev` 的 Introduction 页列出了三大优势（统一 API、综合工具箱、丰富示例），目录按能力模块组织：Language Models（语言模型）、Embedding Models（嵌入模型）、Image Models（图像模型）、Quarkus Integration、Spring Boot Integration 等。本系列会重点展开其中与工程实践最相关的几块：ChatMemory 聊天记忆、AiServices 智能代理、Tools 工具、RAG 检索增强，以及常见大模型（含 embeddings、图片模型）的接入。英文文档读起来门槛不高，每一块都有对应示例代码，对照本系列文章即可快速定位。

## 小结

- LangChain4j 一句话定位：简化 LLM 集成到 Java 应用，底层封装主流大模型对接细节；
- 时间线：Python 版 LangChain（2022-10）先于 ChatGPT（2022-11-30）出现，Java 版 2023 年 11 月诞生，2025 年进入 1.0 beta 快速迭代期，课程工程采用 1.0.0-beta4；
- 三大核心能力：统一 API 访问大模型与向量库、为 Java 定制（Spring Boot/Quarkus 双向集成）、Agents/Tools/RAG 高阶工具箱；
- 下一篇会用一张图看懂 LangChain4j 的开发应用场景，把这份能力清单落到具体用例上。
