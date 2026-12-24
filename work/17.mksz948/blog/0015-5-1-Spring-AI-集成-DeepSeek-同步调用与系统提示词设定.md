---
disableNunjucks: true
title: "Spring AI 集成 DeepSeek：同步调用与系统提示词设定"
date: 2026-11-23 09:28:00
categories: [SpringAI与RAG实战]
tags: [SpringAI与RAG实战]
---

# Spring AI 集成 DeepSeek：同步调用与系统提示词设定

环境搭好、Web 跑通之后，项目要迎来真正的主角：让 Java 代码调用大模型。Spring 官方给出的答案叫 **Spring AI**：它把各家大模型的调用方式统一成一套 API，你换模型基本不用改代码。本节要做的事：引入 Spring AI 并把 DeepSeek 接进 `mcp-client` 项目，实现第一个「问答式」聊天接口，同时搞清两个关键概念：**同步调用**（发请求、等结果、一次性拿回完整回答）和**系统提示词**（System Prompt，即你替模型预设的「人设台词」）。跟着做一遍，就能独立完成从依赖配置到接口验证的全流程。

## 一个大前提：DeepSeek 兼容 OpenAI 协议

先说一个能让整件事大大简化的背景：DeepSeek 的 API 完全兼容 OpenAI 的接口规范。也就是说，DeepSeek 官方的接口地址、请求格式、响应格式，和 OpenAI 是同一套「方言」。所以 Spring AI 只需要提供**一个** OpenAI 模块，把 `base-url` 指向 DeepSeek、`model` 换成 DeepSeek 的模型名，就能直接对话，不需要 DeepSeek 专用的 starter。这也是行业现状：绝大多数大模型服务商都提供 OpenAI 兼容端点，学一次协议通吃各家。

整个调用链路如下，应用全程只和 Spring AI 的抽象层打交道：

```mermaid
sequenceDiagram
    participant B as 浏览器
    participant C as HelloController
    participant S as ChatServiceImpl
    participant CC as ChatClient
    participant D as DeepSeek API
    B->>C: GET /hello/chat?message=你是谁
    C->>S: chatTest(message)
    S->>CC: prompt().call()
    CC->>D: POST /v1/chat/completions<br/>messages 含 system + user
    D-->>CC: JSON 响应(assistant content)
    CC-->>S: .content() 提取文本
    S-->>C: 返回字符串
    C-->>B: 回答"我是拉狗狗..."
```

## 第一步：引入 Spring AI 依赖

Spring AI 采用和 Spring Boot 一样的「BOM（物料清单）+ starter」两段式引入。先在 `pom.xml` 里通过 `dependencyManagement` 声明 Spring AI 的版本清单，它本身不引入任何 jar，只是统一管理子依赖的版本号：

**pom.xml**（关键部分）

```xml
<parent>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-parent</artifactId>
    <version>3.5.0</version>
    <relativePath/>
</parent>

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
```

然后在 `dependencies` 里加入 OpenAI 模块的 starter：

```xml
<dependencies>
    <dependency>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-starter-web</artifactId>
    </dependency>
    <dependency>
        <groupId>org.springframework.ai</groupId>
        <artifactId>spring-ai-starter-model-openai</artifactId>
    </dependency>
</dependencies>
```

两个必须注意的点：

1. **starter 改过名**。Spring AI 1.0.0 正式版把坐标从早期的 `spring-ai-openai-spring-boot-starter` 改成了 `spring-ai-starter-model-openai`（命名规律统一为 `spring-ai-starter-model-{厂商}`）。照着旧博客抄坐标会直接拉不到包，一定用 1.0.0 的新名字。版本也锁 1.0.0 正式版，早期的 snapshot 预览版包结构差异很大，不要用。
2. starter 里不写 `<version>`，版本由上面的 BOM 统一给。

## 第二步：申请 DeepSeek 密钥并完成配置

去 DeepSeek 开放平台（`platform.deepseek.com`）注册、实名认证并充值（充十块钱能写很久的代码），在左侧 「API Keys」 菜单创建一个新 Key，复制保存。注意：**Key 只在创建时完整显示一次**，丢了只能重新生成。

拿到三样东西就能填配置了：API Key、网关地址（`base-url`）、模型名。模型名来自 DeepSeek 文档，常用的有三个：`deepseek-chat` 指向 V3 系列的对话模型，`deepseek-reasoner` 指向 R1 推理模型，还有一个面向编码的 `deepseek-coder`。做对话功能用 `deepseek-chat`。

**application.yml**（集成 DeepSeek 后）

```yaml
spring:
  application:
    name: spring-ai-mcp-client
  profiles:
    active: dev
  ai:
    openai:
      api-key: sk-xxxxxxxxxxxxxxxx
      base-url: https://api.deepseek.com
      chat:
        options:
          model: deepseek-chat

logging:
  level:
    root: info
```

三个配置项各司其职：`api-key` 是身份凭证（付费额度挂在它名下）；`base-url` 决定请求发往哪台服务器，Spring AI 会自动在其后拼接 OpenAI 规范路径 `/v1/chat/completions`；`chat.options.model` 是本次对话用的模型。上一节讲的多环境配置在这里立刻派上用场：这三个值完全可以挪进 `application-dev.yml`，生产环境换一套 Key 互不影响。

## 第三步：Service 层组装 ChatClient

Spring AI 里最常用的门面对象是 **ChatClient**：你可以把它理解成「和大模型对话的话筒」，所有问答都通过它发出。它不能 `new` 出来随便用，官方推荐的方式是注入 Spring Boot 自动装配好的 `ChatClient.Builder`，在构造器里完成定制和组装：

**ChatService.java**

```java
package com.itzixi.service;

public interface ChatService {

    /**
     * 测试大模型交互聊天（同步调用）
     *
     * @param prompt 用户输入的提示词/问题
     * @return 大模型返回的文本内容
     */
    String chatTest(String prompt);
}
```

**ChatServiceImpl.java**

```java
package com.itzixi.service.impl;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.stereotype.Service;

import com.itzixi.service.ChatService;

@Service
public class ChatServiceImpl implements ChatService {

    private static final String SYSTEM_PROMPT =
            "你是一个非常聪明的人工智能助手，可以帮我解决很多问题。我为你取一个名字，你的名字叫'拉狗狗'。";

    private final ChatClient chatClient;

    /**
     * 构造器注入：Spring Boot 自动配置好 ChatClient.Builder，再在此组装 ChatClient
     */
    public ChatServiceImpl(ChatClient.Builder chatClientBuilder) {
        this.chatClient = chatClientBuilder
                .defaultSystem(SYSTEM_PROMPT)
                .build();
    }

    @Override
    public String chatTest(String prompt) {
        return chatClient
                .prompt(prompt)
                .call()
                .content();
    }
}
```

拆解这段代码里最重要的三件事：

- **构造器注入 Builder**。`ChatClient.Builder` 是 Spring AI 自动配置提供的 Bean，我们用它链式调用：`defaultSystem(...)` 设定系统提示词，`build()` 产出最终的 `ChatClient`。用 `final` 字段 + 构造器赋值比字段上打 `@Resource` 更安全（不可变、依赖在构造期就位）。
- **系统提示词（System Prompt）**。它和用户问题是两种不同的消息角色：系统提示词是「导演给演员的剧本」，用户消息才是「观众的提问」，模型返回的内容则是第三种角色 assistant，由模型自己写、我们控制不了。上面配置的名字「拉狗狗」就是通过 `defaultSystem` 塞进去的人设，模型每次回答前都会先读这段台词，于是它自称「拉狗狗」而不是「DeepSeek」。把提示词抽成常量而不是内联在链式调用里，是为了可读性和后续维护。
- **同步调用三连**：`prompt(prompt)` 塞入用户问题 → `call()` 阻塞式发请求（线程在这里等大模型把话说完）→ `content()` 从响应对象里取出纯文本。这就是「同步调用」：简单直观，代价是请求期间线程被占住。对接口返回完整文本的场景够用；后面课程会讲用 Flux 流式输出的异步版本来优化体验。

最后是把它暴露成 HTTP 接口的 Controller：

**HelloController.java**

```java
package com.itzixi.controller;

import jakarta.annotation.Resource;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.itzixi.service.ChatService;

@RestController
@RequestMapping("/hello")
public class HelloController {

    @Resource
    private ChatService chatService;

    @GetMapping("/chat")
    public String helloChat(String message) {
        return chatService.chatTest(message);
    }
}
```

## 验证：调用链真的通了吗

真实调用 DeepSeek 需要有效的 API Key 和外网环境；为了让验证不依赖 Key，下面用一台本地模拟的 **OpenAI 兼容服务**替代 DeepSeek：它的行为和 DeepSeek 一致（同样的 `/v1/chat/completions` 路径、同样的请求/响应格式），只是把「生成回答」换成返回固定文本。把应用启动后访问接口（OpenJDK 21 + Spring Boot 3.5.0 + Spring AI 1.0.0，Docker 实测）：

```text
GET http://127.0.0.1:27070/hello/chat?message=你是谁
HTTP 200
body: mock-ok | has_system=True | user=你是谁
```

模拟服务收到的原始请求体（这就是 Spring AI 真正发出去的内容）：

```json
{"messages":[{"content":"你是一个非常聪明的人工智能助手，可以帮我解决很多问题。我为你取一个名字，你的名字叫'拉狗狗'。","role":"system"},{"content":"你是谁","role":"user"}],"model":"deepseek-chat","stream":false,"temperature":0.7}
```

这个请求体把本节的所有机制一次性验证完了：`role: "system"` 的消息正是 `defaultSystem` 设定的人设台词；`role: "user"` 是接口传入的 `message` 参数；`model` 读自 yml 的 `chat.options.model`；`stream: false` 印证了 `call()` 是同步调用。换成真实的 `api.deepseek.com` 和有效 Key，DeepSeek 收到同样的请求后会返回它自己的回答：比如问「你是谁」，它会按剧本自称「拉狗狗」，而不是暴露 DeepSeek 的默认身份。如果把 `defaultSystem` 那行注释掉重启，`messages` 里就不会再有 system 消息，模型的回答会回归官方默认人设，这正是系统提示词「可加可不加」的含义。

## 小结

- DeepSeek 兼容 OpenAI 协议，所以 Spring AI 只需一个 `spring-ai-starter-model-openai`（注意 1.0.0 的新坐标名），通过 BOM 管版本。
- 三行配置完成接入：`api-key` 是凭证、`base-url` 是网关地址、`chat.options.model` 选模型（`deepseek-chat` 对话 / `deepseek-reasoner` 推理）。
- `ChatClient` 通过注入 `ChatClient.Builder` 组装，`defaultSystem()` 定义模型人设；同步调用用 `prompt().call().content()` 三连，一次拿回完整回答。
- 系统提示词的本质是在 `messages` 数组里注入一条 `role: system` 的消息，它决定「模型是谁」；去掉它，模型回归默认身份。
- 同步调用线程阻塞、等全部生成完才返回，适合简单接口；流式优化在后续课时展开。
