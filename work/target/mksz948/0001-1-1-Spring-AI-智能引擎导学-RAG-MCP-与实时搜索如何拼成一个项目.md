---
disableNunjucks: true
title: "Spring AI 智能引擎导学：RAG、MCP 与实时搜索如何拼成一个项目"
date: 2026-11-23 09:00:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# Spring AI 智能引擎导学：RAG、MCP 与实时搜索如何拼成一个项目

对 Java 开发者来说，2025 年之后的问题已经不是「要不要用 AI」，而是「怎么把 AI 真正做进自己的项目里」。调一次大模型 API 很简单，难的是把知识库、联网搜索、工具调用这些能力组织成一个完整的产品。这门课程用 Spring AI 把 RAG 知识库、MCP 工具调用、实时联网搜索三块能力串成一个可落地的智能引擎项目。读完这篇导学，你会知道这门课最终做出什么东西、靠哪些技术撑起来、按什么路线一步步搭建，以及自己需要什么基础才能跟上。

## 课程核心：一个中心、三个支点

课程的核心结构可以用一张三角图概括：中心是「拥抱 AI」，三个顶点分别是 RAG、MCP 和联网搜索。这三个支点各自解决大模型的一个大短板。

```mermaid
flowchart TB
    AI(("拥抱AI"))
    RAG["RAG 知识库"]
    MCP["MCP 工具与服务"]
    WEB["实时联网搜索"]
    AI --> RAG
    AI --> MCP
    AI --> WEB
```

先把三个术语用大白话解释清楚：

- **RAG（Retrieval-Augmented Generation，检索增强生成）**：大模型只认识它训练时见过的内容，问它公司内部制度、产品手册，它要么不知道要么瞎编。RAG 的做法是把你的文档切块、转成向量存进「向量库」，用户提问时先检索出最相关的几段，塞进提示词里再让模型回答，相当于开考前给模型发了一份小抄。
- **MCP（Model Context Protocol，模型上下文协议）**：一套让大模型调用外部工具的标准协议。模型自己只会「说话」，不会查数据库、不会发邮件；通过 MCP，开发者把「查商品」「发邮件」这类操作包装成工具注册进去，大模型就能自主决定调用哪个工具。它和各家模型厂商自带的 Function Calling 不同：工具按统一协议注册，可以跨进程、跨语言复用，任何兼容协议的客户端都能发现并调用它们。这门课里 MCP 甚至直接对接数据库，聊天就能完成数据的增删改查。
- **实时联网搜索**：大模型的知识有截止日期，问它今天的新闻就露怯。课程用 SearXNG（一个开源的本地元搜索引擎，把多个搜索源聚合在一起，且不泄露用户隐私）给模型接上实时信息。

## 最终项目长什么样

整个项目是一个纯后端的 Spring Boot 服务，最终形态如下。

```mermaid
flowchart LR
    User["用户端"] -- "SSE 流式推送" --> ChatClient["ChatClient 会话器"]
    subgraph Engine["SpringAI 智能引擎（Spring Boot）"]
        ChatClient
        Memory["会话记忆"]
    end
    ChatClient --> LLM["大模型（OpenAI 兼容协议）"]
    ChatClient --> Redis["Redis 向量库（RAG 知识库）"]
    ChatClient --> SearXNG["SearXNG（实时联网搜索）"]
    ChatClient --> MCP["MCP 服务器（工具集）"]
    MCP --> MySQL["MySQL 数据库"]
```

几个关键部件值得单独说：

- **SSE（Server-Sent Events，服务器推送事件）**：大模型生成一段回答需要几秒到几十秒，如果等全文生成完再返回，用户体验很差。SSE 让服务端像「打字机」一样把 token 一段段推给前端，这是所有 AI 聊天产品都有「正在输入」效果的技术基础。它是基于 HTTP 的单向流，只做服务端到客户端的推送，比 WebSocket 的双向全双工连接更轻，正好匹配大模型逐字生成的场景。
- **会话器（ChatClient）与会话记忆**：会话器是统一调度大模型、知识库、搜索和工具的入口；会话记忆则让模型记住本次对话的历史。有了记忆，你才能说出「请把刚才查到的数据发送到我的邮箱」，模型才知道「刚才查到的数据」是什么。
- **MCP 服务器与工具集**：课程最终交付 mcp-client（主服务）和 mcp-server（工具服务）两个模块，工具通过 MCP 协议暴露给大模型调用，背后操作的是 MySQL 里的真实数据。

一个完整的使用场景串起来就是：用户在界面提问 → 后端通过 SSE 流式返回大模型回答 → 遇到知识盲区时检索 Redis 向量库或调用 SearXNG 搜索 → 需要操作数据时调用 MCP 工具读写 MySQL → 凭借会话记忆，一句「把结果发到我邮箱」就能触发邮件工具。

## 课程覆盖的六大核心技术

| 技术 | 作用 |
|---|---|
| Spring AI | Java 领域的 AI 应用框架，统一封装大模型调用 |
| RAG 知识库 | 文档处理 + Redis 向量库，让模型掌握私有知识 |
| SearXNG | 本地部署的元搜索，为模型提供实时且保护隐私的联网能力 |
| MCP 服务与工具 | 标准化的工具协议，让模型自主调度数据库等外部能力 |
| SSE 服务器推送 | 前后端之间的流式交互，实时呈现模型输出 |
| 会话记忆 | 给大模型装上"大脑记忆"，支持多轮上下文 |

## 开发路线：从环境到上线

课程按下面的顺序推进，每一步都建立在前一步之上。

```mermaid
flowchart TD
    A["搭建开发环境<br/>OpenJDK 21 + Maven + IDEA"] --> B["集成大模型<br/>DeepSeek 与通义千问"]
    B --> C["开发 SSE 服务<br/>实现流式输出"]
    C --> D["构建 RAG 知识库<br/>Redis 向量库"]
    D --> E["集成 SearXNG<br/>实时联网搜索"]
    E --> F["开发 MCP 服务与工具<br/>聊天操作数据库"]
    F --> G["打包部署上线<br/>云服务器 + Nginx"]
```

这条路线的设计逻辑是：先让 Java 代码能「连上」大模型，再解决「怎么流畅地呈现」，然后依次补上「私有知识」「实时信息」「自主行动」三块能力，最后上生产环境。项目本身是「万金油」形态：既可以作为微服务组件嵌进现有系统，也能扩展成支撑多场景的 AI 能力中台。

## 动手热身：用 60 行 Java 模拟「聊天操作数据库」闭环

导学课没有绑定具体源码文件，这里用一段纯 JDK 代码提前把课程的核心闭环演出来：用户提问、模型决策调用工具、工具操作数据、结果借助会话记忆流转。真实项目里工具通过 MCP 协议注册、决策由真大模型完成（需要 LLM API key 环境），这段示例用接口和规则模拟了同样的骨架，Java 21 下可直接编译运行。

```java
import java.util.HashMap;
import java.util.Map;

public class AiEngineDemo {

    // MCP 工具契约：每个工具自述“名字 + 能力描述 + 执行逻辑”，大模型据此挑选
    interface McpTool {
        String name();
        String description();
        String execute(String args);
    }

    // 用 HashMap 模拟一张极简商品表（真实项目里是 MySQL）
    static final Map<String, Double> PRODUCT_TABLE = new HashMap<>(Map.of(
            "机械键盘", 399.00,
            "无线鼠标", 129.00));

    static final McpTool QUERY_PRODUCT = new McpTool() {
        public String name() { return "queryProduct"; }
        public String description() { return "按商品名查询价格，参数是商品名称"; }
        public String execute(String product) {
            Double price = PRODUCT_TABLE.get(product);
            return price == null ? "商品[" + product + "]不存在"
                    : "商品[" + product + "]价格=" + price + "元";
        }
    };

    static final McpTool SEND_EMAIL = new McpTool() {
        public String name() { return "sendEmail"; }
        public String description() { return "把一段内容发送到指定邮箱，参数格式：邮箱|正文"; }
        public String execute(String args) {
            int cut = args.indexOf('|');
            return "已向 " + args.substring(0, cut) + " 发送邮件，正文 "
                    + args.substring(cut + 1).length() + " 字";
        }
    };

    // 模拟大模型的工具决策：真实场景由 LLM 阅读工具描述自行选择，这里用规则演示
    static String decideTool(String question) {
        if (question.contains("发送到") || question.contains("发邮件")) return "sendEmail";
        if (question.contains("多少钱") || question.contains("查询")) return "queryProduct";
        return null;
    }

    public static void main(String[] args) {
        StringBuilder memory = new StringBuilder(); // 会话记忆：累积对话与工具结果
        String[] questions = {"查一下机械键盘多少钱？", "把查询结果发送到 user@example.com"};

        for (String q : questions) {
            memory.append("用户：").append(q).append('\n');
            System.out.println("用户：" + q);

            String toolName = decideTool(q);
            if ("queryProduct".equals(toolName)) {
                String product = q.contains("机械键盘") ? "机械键盘" : "无线鼠标";
                String result = QUERY_PRODUCT.execute(product);
                System.out.println("  [调用工具] " + QUERY_PRODUCT.name() + " -> " + result);
                memory.append("工具结果：").append(result).append('\n'); // 写入记忆
            } else if ("sendEmail".equals(toolName)) {
                // 邮件正文取自会话记忆：模型因此“记得”上一步查到的数据
                String result = SEND_EMAIL.execute("user@example.com|" + memory);
                System.out.println("  [调用工具] " + SEND_EMAIL.name() + " -> " + result);
            } else {
                System.out.println("  [大模型直接回答]");
            }
        }
    }
}
```

在本机 Docker 的 eclipse-temurin:21 容器中编译运行，真实输出如下：

```text
用户：查一下机械键盘多少钱？
  [调用工具] queryProduct -> 商品[机械键盘]价格=399.0元
用户：把查询结果发送到 user@example.com
  [调用工具] sendEmail -> 已向 user@example.com 发送邮件，正文 67 字
```

注意第二轮对话：`sendEmail` 的正文来自 `memory` 里累积的上一轮工具结果，这正是课程反复强调的「会话记忆」的价值。把这里的规则决策换成真正的大模型、把 HashMap 换成 MySQL、把两个匿名类换成 MCP 工具，就是整个课程项目的雏形。

## 前置基础与小结

课程基于 OpenJDK 21 + Maven 构建，跟上前置基础需要：Java 基础，对 Spring、Spring Boot、MyBatis 有大致了解；知道 MySQL 的基本使用；会用简单的命令行脚本（部署环节会用到）。不熟悉也不会被卡住，课程对每个环节都从零演示。课程还提供完整源码，建议先跟着手敲一遍，再把源码当对照而不是替代。

关键结论：

- 这门课的主线是用 Spring AI 把 **RAG、MCP、实时联网搜索** 三大能力集成为一个智能引擎，纯后端开发，不依赖前端经验。
- 最终项目是一个双模块工程：主服务（mcp-client）负责会话与调度，工具服务（mcp-server）通过 MCP 协议让大模型直接操作 MySQL、发送邮件。
- SSE 解决流式输出，会话记忆解决多轮上下文，向量库解决私有知识，SearXNG 解决实时信息，四个痛点各有一件对应武器。
- 开发路线：环境搭建 → 集成大模型 → SSE 流式 → 知识库 → 联网搜索 → MCP 工具 → 打包上线，循序渐进，每一步都可验证。
