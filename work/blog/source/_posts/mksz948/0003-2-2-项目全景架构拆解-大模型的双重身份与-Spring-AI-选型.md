---
disableNunjucks: true
title: "项目全景架构拆解：大模型的双重身份与 Spring AI 选型"
date: 2026-11-23 09:04:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# 项目全景架构拆解：大模型的双重身份与 Spring AI 选型

上一课看完了项目能做什么，这一课回答两个更根本的问题：整个系统是怎么搭起来的、为什么选 Spring AI。读完这篇，你会拿到一张全景架构图，理解架构里最容易被忽略的「角色相对性」：大模型在不同关系里一会儿是服务端、一会儿是客户端，还会看清课程工程真实的依赖清单，明白 Spring AI 1.0.0 正式版为什么是当下的合理起点。

## 全景架构：一条主链路，两大外围能力

整个系统分三块：用户端、核心服务（MCP Client）、工具服务（MCP Server）。

```mermaid
flowchart LR
    User["用户端<br/>H5 / APP / 小程序"] -- "SSE 流式请求" --> Core
    Core -- "SSE 事件推送" --> User
    subgraph Core["MCP Client 核心服务（Spring Boot）"]
        LLM["大模型集成<br/>OpenAI 兼容协议"]
        Mem["会话记忆"]
        RAG["RAG 知识库"]
        SX["SearXNG 联网搜索"]
    end
    RAG --> Redis["Redis 向量库"]
    LLM -- "MCP 协议调用工具" --> Server["MCP Server<br/>MCP 工具聚合"]
    Server --> DB["MySQL 数据库"]
```

- **用户端**：课程里是 H5 页面，但这层是可以替换的——APP、小程序都行，因为它们只依赖同一套 SSE 接口。SSE（Server-Sent Events，服务器推送事件）负责把大模型的回答一段段推给前端，这是流式体验的来源，课程会手把手构建一个 SSE 服务器。它是基于 HTTP 的单向流，比 WebSocket 的双向全双工更轻，对「只下行」的大模型输出刚好够用。
- **核心服务**：架构的中枢。它通过 OpenAI 兼容协议接入大模型，课程主力是 DeepSeek，通义千问、ChatGPT、ChatGLM 等一切符合 OpenAI 规范的模型都能无缝接入，换模型只改配置、不动代码。围绕大模型，核心服务还挂了三件装备：会话记忆（没有它，每次提问都是「失忆」状态，模型不知道上一句说了什么）、RAG 知识库、联网搜索。
- **MCP Server**：众多 MCP 工具的聚合体，对外提供服务。工具背后连着 MySQL，上一课演示的「自然语言查商品、建数据、删数据、按条件搜索」全部经由这里落地。

知识库和搜索引擎都刻意选了**本地部署**方案：文档上传后做语义切分、以向量形式存进本地 Redis；SearXNG 也是部署在本地的开源元搜索引擎，搜索记录留在本地，只把查询发往外部搜索源。对政府、医院、学校这类把数据隐私当红线的机构，「知识不出内网」往往不是加分项，而是准入门槛。SearXNG 还能配置搜索源——360、谷歌、百度等，检索范围不限于文字，视频、音频等媒体类型的综合搜索同样支持。

## 角色的相对性：大模型既是服务端，又是客户端

架构图看多了容易把「谁是服务端」当成绝对标签，但在这个系统里，角色取决于你和谁比较。

```mermaid
flowchart TB
    U["用户端"] -- "客户端 ←SSE 请求→ 服务端" --> M["大模型 / 核心服务"]
    M -- "客户端 ←MCP 协议→ 服务端" --> T["MCP Server"]
```

面对用户端，核心服务是服务端，接收请求、推送事件；面对 MCP Server，核心服务又变成了 MCP 客户端，因为大模型要**调用**工具，工具聚合层才是提供服务的一方。理解了这种相对性，「MCP Client」和「MCP Server」这两个名字才不会绕晕你：同一个 Spring Boot 进程，对左是服务，对右是客户。

## Spring AI：把企业数据接进生成式 AI 的官方框架

Web 层用 Spring Boot，AI 层用 Spring AI——后者是 Spring 官方的 AI 工程框架，定位一句话可以说清：把你已有的数据和企业 API 与生成式 AI 模型连接起来。它的能力面比「调个 API」宽得多：支持主流模型提供商（OpenAI、Anthropic、Amazon 等）、ChatClient 聊天交互、Embedding 嵌入模型、文生图、TTS 语音合成、工具调用（Function Calling）、可观测性、文档评估等。

一个需要划重点的版本事实：Spring AI 1.0.0 正式版（GA）发布前不久才落地，而更早的里程碑（M 版）预览版本与正式版之间**差异很大，大量依赖包名称都被改掉了**。网上存量教程多基于 M 版，照抄会踩坑；本课程全部代码以 1.0.0 正式版为准。

官方文档的 Getting Started 示例只有三步：配 API Key、拿到 ChatClient、发起一次提问。

```properties
spring.ai.openai.api-key=YOUR_OPENAI_KEY
```

```java
@Bean
public CommandLineRunner runner(ChatClient.Builder builder) {
    return args -> {
        ChatClient chatClient = builder.build();
        String response = chatClient.prompt("Tell me a joke").content();
        System.out.println(response);
    };
}
```

这段代码的作用是在应用启动时构建一个 ChatClient（Spring AI 统一的聊天入口），向大模型发出一句「讲个笑话」并把回复打印出来。它需要配置真实的大模型 API Key 才能运行，属于需 LLM API 环境的部分，未在本机验证输出。

## 看真实的工程：课程项目的依赖清单

架构图落到工程里是什么样？课程最终交付的是 mcp-client 与 mcp-server 两个 Maven 模块（Java 21）。mcp-client 的完整 pom.xml 如下，每一条依赖都对应架构图上的一个组件（来源：SpringAI-MCP-RAG-Dev/mcp-client/pom.xml）：

```xml
<?xml version="1.0" encoding="UTF-8"?>
<project xmlns="http://maven.apache.org/POM/4.0.0"
         xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
         xsi:schemaLocation="http://maven.apache.org/POM/4.0.0 http://maven.apache.org/xsd/maven-4.0.0.xsd">
    <modelVersion>4.0.0</modelVersion>

    <!-- 默认的打包方式 -->
    <packaging>jar</packaging>

    <parent>
        <groupId>com.itzixi</groupId>
        <artifactId>SpringAI-MCP-RAG-Dev</artifactId>
        <version>1.0-SNAPSHOT</version>
    </parent>

    <artifactId>mcp-client</artifactId>

    <properties>
        <maven.compiler.source>21</maven.compiler.source>
        <maven.compiler.target>21</maven.compiler.target>
        <project.build.sourceEncoding>UTF-8</project.build.sourceEncoding>
    </properties>

    <dependencyManagement>
        <dependencies>
            <dependency>
                <groupId>org.springframework.ai</groupId>
                <artifactId>spring-ai-bom</artifactId>
                <version>1.0.0</version>
                <type>pom</type>
                <scope>import</scope>
            </dependency>
        </dependencies>
    </dependencyManagement>

    <dependencies>

        <dependency>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-starter-web</artifactId>
        </dependency>

        <dependency>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-starter-test</artifactId>
            <scope>test</scope>
        </dependency>

        <dependency>
            <groupId>org.springframework.ai</groupId>
            <artifactId>spring-ai-starter-model-openai</artifactId>
        </dependency>

        <dependency>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-starter-aop</artifactId>
        </dependency>

        <dependency>
            <groupId>org.springframework.ai</groupId>
            <artifactId>spring-ai-advisors-vector-store</artifactId>
        </dependency>
        <dependency>
            <groupId>org.springframework.ai</groupId>
            <artifactId>spring-ai-starter-vector-store-redis</artifactId>
        </dependency>
        <dependency>
            <groupId>org.springframework.ai</groupId>
            <artifactId>spring-ai-starter-model-transformers</artifactId>
        </dependency>

        <dependency>
            <groupId>org.springframework.ai</groupId>
            <artifactId>spring-ai-starter-mcp-client</artifactId>
        </dependency>

        <dependency>
            <groupId>org.springframework.ai</groupId>
            <artifactId>spring-ai-mcp</artifactId>
        </dependency>

        <!--解析文档-->
        <dependency>
            <groupId>org.springframework.ai</groupId>
            <artifactId>spring-ai-tika-document-reader</artifactId>
        </dependency>

        <dependency>
            <groupId>org.projectlombok</groupId>
            <artifactId>lombok</artifactId>
            <optional>true</optional>
        </dependency>

        <dependency>
            <groupId>org.apache.commons</groupId>
            <artifactId>commons-lang3</artifactId>
            <version>3.17.0</version>
        </dependency>

        <dependency>
            <groupId>org.apache.groovy</groupId>
            <artifactId>groovy-json</artifactId>
            <version>4.0.27</version>
        </dependency>

        <dependency>
            <groupId>cn.hutool</groupId>
            <artifactId>hutool-all</artifactId>
            <version>5.8.30</version>
        </dependency>

        <dependency>
            <groupId>io.github.cdimascio</groupId>
            <artifactId>dotenv-java</artifactId>
            <version>3.2.0</version>
        </dependency>

        <dependency>
            <groupId>com.squareup.okhttp3</groupId>
            <artifactId>okhttp</artifactId>
            <version>4.12.0</version>
        </dependency>


    </dependencies>


</project>
```

对着架构图读依赖，一一对得上：`spring-ai-bom:1.0.0` 统一管理 Spring AI 全家版本（印证「以正式版为准」）；`spring-ai-starter-model-openai` 接大模型；`spring-ai-starter-vector-store-redis` 加 `spring-ai-advisors-vector-store` 支撑 Redis 向量库与 RAG；`spring-ai-starter-model-transformers` 提供本地嵌入模型（把文档变向量的就是它，向量化在本地完成，私有文档不必发往云端 embedding 服务，省 token 也保隐私）；`spring-ai-starter-mcp-client` 让核心服务具备 MCP 客户端能力；`spring-ai-tika-document-reader` 负责解析用户上传的各类文档；`okhttp` 留给后续的 SearXNG 实时搜索调用；`dotenv-java` 则配合启动类加载 `.env` 密钥文件。

配套的启动类也很短（来源：mcp-client/src/main/java/com/itzixi/Application.java）：

```java
package com.itzixi;

import io.github.cdimascio.dotenv.Dotenv;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class Application {

    public static void main(String[] args) {

        // 加载.env文件
        Dotenv dotenv = Dotenv.configure().ignoreIfMissing().load();
        // 把.env文件中的变量设置到环境变量中
        dotenv.entries().forEach(entry -> System.setProperty(entry.getKey(), entry.getValue()));

        SpringApplication.run(Application.class, args);
    }

}
```

启动时先把 `.env` 文件里的 API Key 等敏感配置读出来塞进系统环境变量，再启动 Spring Boot，密钥不进代码库，这是后面「用隐藏文件配置大模型」一课的伏笔。需要说明：整个 Spring 工程依赖 Maven 环境与大模型 API Key 才能运行，本机仅验证了语法与结构，未做整体启动验证。

## 小结

- 全景架构三件套：用户端（H5/APP/小程序，经 SSE 流式交互）、MCP Client 核心服务（大模型 + 会话记忆 + RAG + 联网搜索）、MCP Server（工具聚合，对接 MySQL）。
- 角色是相对的：核心服务对用户端是服务端，对 MCP Server 是客户端。
- 知识库与 SearXNG 都选择本地部署，核心动机是数据隐私，这对政府、医院、学校等机构是刚需。
- Spring AI 1.0.0 GA 与早期 M 版依赖命名差异大，学习资料必须对齐版本；课程工程用 spring-ai-bom 1.0.0 锁定全家桶版本。
- 每个架构组件都有一条真实 Maven 依赖与之对应，架构图不是 PPT 装饰，而是依赖清单的另一种画法。
