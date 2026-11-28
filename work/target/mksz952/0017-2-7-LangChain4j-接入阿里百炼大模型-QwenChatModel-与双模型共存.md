---
disableNunjucks: true
title: "LangChain4j 接入阿里百炼大模型：QwenChatModel 与双模型共存"
date: 2026-11-24 09:32:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# LangChain4j 接入阿里百炼大模型：QwenChatModel 与双模型共存

上一节我们认识了阿里百炼平台，这一节正式动手接入。除了把通义千问跑通之外，这一节还有两份额外收获：一是弄明白百炼的 Base URL 为什么可以不配，二是通过一个真实的启动报错，看清 Spring Boot 自动装配在「多模型共存」场景下的工作机制。

## 依赖：BOM 统管版本，starter 负责装配

Spring Boot 方式接入百炼，`pom.xml` 需要引入两个东西：`langchain4j-community-bom`（版本管理清单）和 `langchain4j-community-dashscope-spring-boot-starter`（自动装配模块）。完整配置如下：

```xml
<properties>
    <langchain4j.version>1.0.0-beta3</langchain4j.version>
</properties>

<dependencyManagement>
    <dependencies>
        <!-- 百炼版本管理清单：统一管理所有 community 模块的版本 -->
        <dependency>
            <groupId>dev.langchain4j</groupId>
            <artifactId>langchain4j-community-bom</artifactId>
            <version>${langchain4j.version}</version>
            <type>pom</type>
            <scope>import</scope>
        </dependency>
    </dependencies>
</dependencyManagement>

<dependencies>
    <!-- 百炼 DashScope 的 Spring Boot 接入模块 -->
    <dependency>
        <groupId>dev.langchain4j</groupId>
        <artifactId>langchain4j-community-dashscope-spring-boot-starter</artifactId>
    </dependency>
</dependencies>
```

引入 BOM 之后，以后再添加任何百炼相关的坐标都不用重复写版本号，这正是「清单化管理」的意义：所有社区模块的版本由一处统一控制，避免混用版本导致的兼容问题。

## 配置：只需 api-key 和 model-name

百炼的 Base URL 在 LangChain4j 的 dashscope 模块里**有默认值**：模块内部已经写死了阿里云 DashScope 的服务端点，所以 `application.properties` 里只需要两个参数（来源：课程工程 `src/main/resources/application.properties`）：

```properties
langchain4j.community.dashscope.chat-model.api-key=sk-xxxxxxxxxxxxxxxx
langchain4j.community.dashscope.chat-model.model-name=qwen-max
```

和 OpenAI 模块对比一下差异：`langchain4j.open-ai.chat-model` 必须配全 `base-url`，而 `langchain4j.community.dashscope.chat-model` 不用。另外还有一个课程里实测确认的细节：dashscope 模块**没有 `log-requests` / `log-responses` 这两个配置项**，它不走 OpenAI 兼容协议，而是直接使用 DashScope 的原生 SDK，日志行为由 SDK 自己控制。如果照搬 OpenAI 模块的日志配置过来，不会生效也不报错，属于「静默失效」。

配置文件里原先的 DeepSeek（OpenAI 模块）配置**先不要删**，后面会解释为什么。

## 一个真实的报错：OpenAI Bean 实例化失败

课程演示时发生了这么一件事：把 `application.properties` 里 OpenAI 相关的配置注释掉，只保留 dashscope 配置，然后运行测试，启动直接失败，报错大意是**无法实例化 OpenAIChatModel**。这是为什么？

```mermaid
flowchart TD
    A[Spring Boot 启动] --> B[open-ai starter 自动装配生效]
    B --> C{读取 open-ai 配置}
    C -->|配置已被注释| D[缺少 api-key 等必填项]
    D --> E[OpenAiChatModel Bean 创建失败]
    E --> F[LLMTest 中 Autowired 注入报错]
```

问题不在 dashscope，而在 `LLMTest` 里那条 `@Autowired private OpenAiChatModel openAiChatModel;`。open-ai starter 的自动装配逻辑是：只要它在 classpath 上，就会尝试根据配置文件构建 `OpenAiChatModel` Bean；一旦配置被注释，必填项缺失，Bean 创建失败，整个 Spring 容器启动就挂了。

理解了原因，解法就有两种：要么把 OpenAI 配置还原回去，要么把测试类里不再使用的 `@Autowired` 字段删掉。课程选择了前者：**保留两组配置**，让 DeepSeek 和通义千问在同一个应用里共存。这正是 starter 模式的好处：每个供应商一个配置前缀，互不干扰，同一个 Spring 容器里可以同时装配多个模型客户端，按需注入使用。

## 测试代码：注入 QwenChatModel

在 `LLMTest` 中注入百炼的模型客户端并调用（来源：课程工程 `src/test/java/org/example/LLMTest.java`）：

```java
package org.example;

import dev.langchain4j.community.model.dashscope.QwenChatModel;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest
public class LLMTest {

    @Autowired
    private QwenChatModel qwenChatModel;

    @Test
    public void testDashScope() {
        String chat = qwenChatModel.chat("你是谁？");
        System.out.println(chat);
    }
}
```

注意两点：第一，注入的类型是 `QwenChatModel` 而不是 `OpenAiChatModel`，百炼原生路线用的是 dashscope 模块自己的模型类；第二，API 用法和 OpenAI 模型完全一致，都是 `chat(String)` 方法，因为它们实现了同一个 `ChatLanguageModel` 接口。供应商换了，**调用姿势不变**，这就是 LangChain4j 统一抽象层的价值。运行 `testDashScope`，控制台返回通义千问的自我介绍（「我是通义千问，由阿里……开发的预训练模型」），接入即告成功。

## 一次调用背后发生了什么：两条路线的时序对比

把本节的原生路线和上一节 DeepSeek 的兼容路线放到同一张时序图里对比，差异会一目了然：

```mermaid
sequenceDiagram
    participant T as 测试代码
    participant M as QwenChatModel
    participant S as DashScope SDK
    participant C as 百炼服务端

    T->>M: chat 你是谁
    M->>S: 组装百炼原生请求
    S->>C: HTTPS 请求 原生协议
    C-->>S: DashScope 格式响应
    S-->>M: 解析为标准 Response
    M-->>T: 返回回答文本
```

对比 DeepSeek 那条链路，最大的区别在第二、三步：兼容路线发出的是 OpenAI 格式的 JSON，任何兼容服务都认；原生路线则由 DashScope SDK 按百炼自己的协议组装请求、解析响应，因此能携带联网搜索等百炼特有的能力参数，代价是换一家平台就要换一套模型类和 SDK。而无论走哪条路线，你的测试代码拿到的都是同一个 `chat(String)` 方法和一个统一的响应类型：框架把协议差异全部消化在了模型客户端这一层。课程工程里还引入了 `QwenStreamingChatModel`，它同样实现 LangChain4j 的流式接口，打字机式的逐字输出换的也只是实现类，业务代码结构完全不变。

## 本机实测：无 Key 也能验证链路

我在 maven 容器（`maven:3.9-eclipse-temurin-21`，依赖 `langchain4j-community-dashscope` 1.0.0-beta3，通过 `langchain4j-community-bom` 引入）中运行了下面这段验证代码，向百炼真实端点发起 HTTP 请求。本机没有有效 Key，预期收到鉴权失败：

```java
package org.blog;

import dev.langchain4j.community.model.dashscope.QwenChatModel;
import dev.langchain4j.model.chat.ChatLanguageModel;

public class DashScopeVerify {
    public static void main(String[] args) {
        ChatLanguageModel model = QwenChatModel.builder()
                .apiKey("sk-this-key-does-not-exist-0000000000000000")
                .modelName("qwen-max")
                .build();
        try {
            String answer = model.chat("你是谁");
            System.out.println("ANSWER: " + answer);
        } catch (Exception e) {
            System.out.println("EXPECTED-FAILURE: " + e.getMessage());
        }
    }
}
```

实测输出（真实运行结果）：

```text
EXPECTED-FAILURE: {"statusCode":401,"message":"Invalid API-key provided.","code":"InvalidApiKey","isJson":true,"requestId":"d26e251d-3e2e-9b04-93a2-db8cdc7ce890"}
```

这验证了两件事：其一，`QwenChatModel` 构建和调用链路正常，请求真实抵达了百炼服务端点；其二，注意错误格式是 DashScope 特有的（`statusCode`/`requestId` 字段），和上一节 DeepSeek 返回的 OpenAI 格式错误完全不同，这就是「原生路线」与「兼容路线」在协议层面的直观区别。配置真实 Key 后即可得到模型回答，这一步在本机未验证（无有效 Key）。

## QwenChatModel 还有哪些参数

除了 `apiKey` 和 `modelName`，百炼模块还支持一批可选参数，常用的有：

| 参数 | 作用 |
|---|---|
| `temperature` | 控制输出的随机性，越高越发散 |
| `maxTokens` | 限制单次回复的最大 token 数 |
| `stops` | 指定停止生成的文本条件 |
| `enableSearch` | 开启百炼内置的联网搜索增强 |

需要扩展配置时优先查 LangChain4j 官方文档的 DashScope 集成页，参数表对每个属性都有说明，不要凭印象臆造配置名。

## 小结

- Spring Boot 接入百炼需要两个依赖：`langchain4j-community-bom`（统一版本管理）和 `langchain4j-community-dashscope-spring-boot-starter`（自动装配）。
- dashscope 模块的 Base URL 有默认值，配置只需 `api-key` 和 `model-name`；它没有 `log-requests`/`log-responses` 配置项，日志由原生 SDK 控制。
- 注释掉 OpenAI 配置导致启动失败的根因是：open-ai starter 在 classpath 上就会尝试创建 Bean，配置缺失则容器启动失败；保留两组配置即可让多个模型共存。
- 百炼原生路线用 `QwenChatModel`，但与 `OpenAiChatModel` 实现同一接口，调用姿势不变。
- 本机实测：beta3 的 `QwenChatModel` 向百炼端点发出真实请求，无 Key 时返回 DashScope 格式的 401 `InvalidApiKey`，链路验证通过；对话输出需真实 Key，未在本机验证。
