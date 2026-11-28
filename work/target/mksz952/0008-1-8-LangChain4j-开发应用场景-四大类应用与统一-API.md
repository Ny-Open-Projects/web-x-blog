---
disableNunjucks: true
title: "LangChain4j 开发应用场景：四大类应用与统一 API"
date: 2026-11-24 09:14:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# LangChain4j 开发应用场景：四大类应用与统一 API

上一篇讲了 LangChain4j 的定位与三大能力，这一篇回答更具体的问题：**用它到底能做什么应用？** 官方给出的答案可以归成四大类：自定义聊天机器人、处理非结构化数据、生成信息、转换信息。同时你会看到它的支持面有多广（15+ 大模型提供商、20+ 向量库），并亲手验证「统一 API」在代码层面长什么样。

## 支持面有多广

LangChain4j 整合了大量模型框架与生态组件。官方 Integrations 页面以卡片形式列出支持的提供商，目前支持 **15+ 个主流 LLM 提供商**（如 OpenAI、Anthropic、Azure OpenAI、Google、智谱 ChatGLM、DashScope（阿里百炼/通义千问）等）和 **20+ 个 embedding store（向量库）**（如 Pinecone、Milvus 等）。此外还有独立的 Embedding Models、Image Models 分区，以及 Document Loaders（文档加载器）、Document Parsers（文档解析器）等文档处理组件——这些正是构建 RAG 应用的原料库。

对开发者的意义很直接：厂商列表会一直变，但你学的 API 不变。官网还提供所有支持的语言模型的对比表（Comparison Table），选型时可以直接查。

## 四大类应用场景

四大类场景覆盖了企业里绝大部分大模型用例。它们的价值排序值得记住：聊天机器人是「交互入口」，非结构化数据处理是「原料车间」，生成与转换是「生产线」。绝大多数真实项目都是这四类能力的组合拳，而不是单打独斗：

```mermaid
mindmap
  root((LangChain4j<br/>四大应用场景))
    自定义聊天机器人
      问答交互与知识讲解
      处理和更改订单
      教育助手
      客服机器人
      企业知识库专业术语解释
    处理非结构化数据
      Word 与 Excel 文件
      网页内容
      提取结构化信息
    生成信息
      为客户定制电子邮件
      为应用或网站生成内容
    转换信息
      文案校对与改写
      年终总结与文稿润色
      语言翻译
```

**场景一：自定义聊天机器人。** 构建一个可以访问你的企业数据、并按你期望的方式运行的 AI 助手：与用户问答交互、讲解专业知识点；也可以让它替用户执行操作，比如处理、更改或取消订单。常见形态包括教育助手、客服机器人、企业专业知识库（帮用户解释专业术语），这是四大类中最常见的一类，本系列第 7 章的「AI 招领助手」就是一个完整实例。

**场景二：处理非结构化数据。** 企业数据大量以 Word、Excel、网页等形式存在。LangChain4j 提供相应的 API 把非结构化内容解析、抽取成结构化信息，进而纳入大模型的处理范围。这块能力在框架里由两类组件分工承担：Document Loaders 负责把数据源取回来（本地文件、网络地址等），Document Parsers 负责把 PDF、Word 这类二进制格式解析成纯文本，前一节流程里的「数据结构化」步骤，落地时用的就是它们。

**场景三：生成信息。** 让模型替你产出内容：为每个客户量身定制电子邮件、为应用程序或网站生成定制化的信息。

**场景四：转换信息。** 对已有文本做校对、改写，比如文案、年终总结、个人文稿的润色，以及语言翻译。

## 场景与框架组件的对应关系

四大类场景不是四个孤立产品，而是同一套组件的不同组合方式。把场景需求映射回框架能力，选型思路就清晰了：

- 聊天机器人 = **AiServices**（接口封装对话）+ **ChatMemory**（记住上下文，多轮对话不失忆）+ 按需叠加 **Tools**（替用户执行订单变更等动作）与 **RAG**（接入企业知识库答专业问题）；
- 处理非结构化数据 = **Document Loaders + Document Parsers**（取回并解析）+ Embedding 模型（转成向量供检索）；
- 生成信息与转换信息 = **提示词模板**（把「客户信息/原文」填进模板）+ 聊天模型，生成与转换的差异只在提示词与输入输出的不同。

学会一个组件，就同时打开了它参与的所有场景，这也是「综合工具箱（Comprehensive Toolbox）」这个官方定位的真实含义：组件是通用的，场景是组合出来的。

## 统一 API 的代码形态

四大类场景里调模型的入口都是同一个「统一 API」。它的代码本质是：**业务代码面向统一接口编程，具体厂商由适配器实现，换供应商不改业务代码**。用纯 JDK 代码演示这个机制（已在 Docker 容器 `eclipse-temurin:21` 中实测编译运行）：

```java
/** 演示「统一 API」的核心思想：业务代码面向统一接口，换模型供应商不改业务代码 */
public class UnifiedApiDemo {

    /** 统一 API：所有模型适配器都实现这一个接口 */
    interface ChatModel {
        String chat(String userMessage);
    }

    /** 适配器一：OpenAI 标准兼容端点（ChatGPT、DeepSeek 等都遵循此标准） */
    static class OpenAiCompatibleModel implements ChatModel {
        private final String baseUrl;
        private final String modelName;

        OpenAiCompatibleModel(String baseUrl, String modelName) {
            this.baseUrl = baseUrl;
            this.modelName = modelName;
        }

        public String chat(String userMessage) {
            // 真实实现：组装 OpenAI 格式 HTTP 请求 -> 调用 -> 解析响应
            return "[OpenAI标准] " + baseUrl + " / " + modelName + " 已受理: " + userMessage;
        }
    }

    /** 适配器二：DashScope（阿里百炼 / 通义千问） */
    static class DashScopeModel implements ChatModel {
        private final String modelName;

        DashScopeModel(String modelName) {
            this.modelName = modelName;
        }

        public String chat(String userMessage) {
            return "[DashScope] " + modelName + " 已受理: " + userMessage;
        }
    }

    /** 业务代码：只依赖统一接口，完全不感知具体供应商 */
    static String runCustomerService(ChatModel model, String question) {
        return model.chat(question);
    }

    public static void main(String[] args) {
        String question = "帮我总结这段合同条款";
        System.out.println(runCustomerService(
                new OpenAiCompatibleModel("https://api.openai.com/v1", "gpt-4o-mini"), question));
        System.out.println(runCustomerService(
                new DashScopeModel("qwen-max"), question));
    }
}
```

真实运行输出：

```text
[OpenAI标准] https://api.openai.com/v1 / gpt-4o-mini 已受理: 帮我总结这段合同条款
[DashScope] qwen-max 已受理: 帮我总结这段合同条款
```

注意 `runCustomerService` 这个业务方法：两次调用传入了不同厂商的模型，方法体一行未改。这就是「统一 API」带来的解耦。真实 LangChain4j 里，这个统一接口就是 `ChatLanguageModel`（及后来的 `ChatModel`），各厂商适配器由官方提供，业务代码与模型供应商彻底解耦。示例中的适配器只是机制示意，真实的 HTTP 调用需要模型服务与 API Key 环境，未在本机验证。

## 小结

- LangChain4j 支持 15+ 主流 LLM 提供商与 20+ 向量库，另有 Embedding/Image 模型与文档加载、解析组件，官网提供选型对比表；
- 四大类应用场景：自定义聊天机器人（含订单处理、客服、企业知识库）、处理非结构化数据（Word/Excel/网页）、生成信息（定制邮件与内容）、转换信息（校对、改写、翻译）；
- 统一 API 的代码本质是「业务面向接口 + 厂商适配器」，换模型供应商不改业务代码，机制已用纯 JDK 示例实测验证；
- 下一篇进入生态对比：Spring AI 与 LangChain4j 两条技术路线怎么选。
