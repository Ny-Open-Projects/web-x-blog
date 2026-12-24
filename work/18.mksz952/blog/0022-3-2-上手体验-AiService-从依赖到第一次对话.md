---
disableNunjucks: true
title: "上手体验 AiService：从依赖到第一次对话"
date: 2026-11-24 09:42:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# 上手体验 AiService：从依赖到第一次对话

上一讲搞清了 AiService 的原理：接口加动态代理。这一讲动手：从引入 Maven 依赖开始，到定义交互接口、用 `AiServices.create()` 把接口和大模型绑定、跑通第一次对话，总共四步。每一步都会给出可直接照抄的完整配置和代码，并附本机容器实测结果。

## 第一步：引入依赖，用 BOM 管住版本

`AiServices` 属于 LangChain4j 的高级功能（基础功能只包含模型接入），所以除了模型 starter，还要引入高级功能的包。工程上有个细节值得学：课程工程没有给每个依赖单独写版本号，而是在 `dependencyManagement` 里引入了两份 BOM（Bill of Materials，依赖版本清单），由清单统一锁定版本：

```xml
<properties>
    <spring-boot.version>3.2.6</spring-boot.version>
    <langchain4j.version>1.0.0-beta3</langchain4j.version>
</properties>

<dependencyManagement>
    <dependencies>
        <!--引入SpringBoot依赖管理清单-->
        <dependency>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-dependencies</artifactId>
            <version>${spring-boot.version}</version>
            <type>pom</type>
            <scope>import</scope>
        </dependency>
        <!--引入langchain4j依赖管理清单-->
        <dependency>
            <groupId>dev.langchain4j</groupId>
            <artifactId>langchain4j-bom</artifactId>
            <version>${langchain4j.version}</version>
            <type>pom</type>
            <scope>import</scope>
        </dependency>
        <!--引入百炼(社区版)依赖管理清单-->
        <dependency>
            <groupId>dev.langchain4j</groupId>
            <artifactId>langchain4j-community-bom</artifactId>
            <version>${langchain4j.version}</version>
            <type>pom</type>
            <scope>import</scope>
        </dependency>
    </dependencies>
</dependencyManagement>
```

版本声明一处定义、处处生效。有了 BOM，下面三个依赖就不用再写版本号（片段来自课程工程 `pom.xml`）：

```xml
<!-- 基于open-ai的langchain4j接口:ChatGPT、deepseek都是open-ai标准下的大模型 -->
<dependency>
    <groupId>dev.langchain4j</groupId>
    <artifactId>langchain4j-open-ai-spring-boot-starter</artifactId>
</dependency>

<!-- 阿里云百炼/DashScope 社区版接入 -->
<dependency>
    <groupId>dev.langchain4j</groupId>
    <artifactId>langchain4j-community-dashscope-spring-boot-starter</artifactId>
</dependency>

<!-- langchain4j高级功能: AiServices 就在这里 -->
<dependency>
    <groupId>dev.langchain4j</groupId>
    <artifactId>langchain4j-spring-boot-starter</artifactId>
</dependency>
```

三个依赖各司其职：OpenAI 标准接入、DashScope（百炼）接入、高级功能包。用 BOM 而不是逐个写版本号，好处不只是少打几个字：langchain4j 主包、社区包、Spring 集成包三者的版本必须互相兼容，BOM 由官方统一「配好套」发布，能把版本错配这种隐蔽问题直接消掉。这和 Spring Boot 官方推荐的 `spring-boot-dependencies` 清单是同一个套路。一个说明：课程源码 pom 声明的 `1.0.0-beta4` 在 Maven Central 上不存在，实测能拉下来并正常工作的版本是 `1.0.0-beta3`，以下示例均按 beta3 实测。

## 第二步：定义交互规范接口

AiService 的第一步永远是写接口。这个接口的作用是**定义与大模型交互的规范**，方法签名就是契约：参数是要发给模型的用户输入，返回值是模型回答的类型。

```java
package org.example.aiservice;

public interface Assistant {
    // 定义大模型交互规范
    String chat(String prompt);
}
```

没有任何实现类，这就是 AiService 的风格。LangChain4j 会在运行时为它生成实现（上一讲的动态代理机制）。

值得停下来想一下：不绕这层接口行不行？行，直接持有 `QwenChatModel`，到处调 `model.chat("...")` 也能跑。但接口带来的收益很快就会显现。对比一下两种写法：

| 维度 | 直接调 ChatLanguageModel | 面向 AiService 接口 |
|---|---|---|
| 业务代码看到的 | 一个具体模型类，换模型要改调用处 | 一个自定义接口，换模型只换装配那一行 |
| 输入输出 | 都是字符串，业务代码自己拼提示词、自己解析结果 | 按方法签名强类型返回，模板渲染由代理代劳 |
| 叠加记忆/工具/RAG | 每个调用点手工串联组件 | 声明式挂到接口上，业务无感 |

数据库访问用 DAO 接口、远程调用用 Feign 接口，Java 工程师对这个模式再熟悉不过，AiService 把大模型调用纳入了同一套工程习惯：**面向接口编程，实现在别处，随时可替换**。

## 第三步：AiServices.create 把接口和模型绑定起来

接口有了，还需要一个具体的大模型。课程用的是阿里百炼的通义千问（`QwenChatModel`），模型实例由 Spring Boot 自动装配——在 `application.properties` 里写好配置即可：

```properties
langchain4j.community.dashscope.chat-model.api-key=sk-你的百炼ApiKey
langchain4j.community.dashscope.chat-model.model-name=qwen-max
```

配好属性后，starter 会自动创建 `QwenChatModel` 实例放进 Spring 容器，测试类里直接 `@Autowired` 注入。绑定接口与模型的完整测试代码如下（来自课程源码 `src/test/java/org/example/AiServiceTest.java`）：

```java
package org.example;

import dev.langchain4j.community.model.dashscope.QwenChatModel;
import dev.langchain4j.service.AiServices;
import org.example.aiservice.Assistant;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest
public class AiServiceTest {
    @Autowired
    private QwenChatModel qwenChatModel;

    @Test
    public void testChat() {
        // 传入 Assistant 接口和 qwenChatModel，得到接口的可用实例
        Assistant assistant = AiServices.create(Assistant.class, qwenChatModel);
        String answer = assistant.chat("hello 你好");
        System.out.println(answer);
    }
}
```

核心就是一行 `AiServices.create(Assistant.class, qwenChatModel)`。这是一个工厂方法：传入自定义接口和模型实例，返回一个动态代理对象。之后调用 `assistant.chat(...)` 时，代理会封装所有我们不关心的细节（渲染提示词、组装 HTTP 请求、解析响应），最终把回答作为 `String` 返回。用图把这条装配链画出来：

```mermaid
flowchart LR
    A[Assistant 接口] --> C[AiServices.create]
    B[QwenChatModel 模型实例] --> C
    C --> D[动态代理对象]
    D -- assistant.chat 发起调用 --> E[渲染提示词并请求大模型]
    E --> F[按方法签名返回回答]
```

玩过 Spring AOP 的话对这套机制并不陌生：代理对象封装细节，调用方面向接口编程。

## 第四步：真实运行验证

把同样的机制放进 Maven 工程（`langchain4j` + `langchain4j-open-ai`，1.0.0-beta3），在 maven 容器中实测。`AiServices.create()` 返回的对象，运行时类型就是动态代理：

```text
assistant 实际类型 = org.example.$Proxy26
```

随后发起真实请求。本机没有有效百炼 API Key，DashScope 的 OpenAI 兼容端点返回了标准错误结构（真实实测输出；换有效 Key 后 `chat` 即返回真实回答，对话输出未在本机验证）：

```json
{
  "error": {
    "message": "Incorrect API key provided. For details, see: https://help.aliyun.com/zh/model-studio/error-code#apikey-error",
    "type": "invalid_request_error",
    "param": null,
    "code": "invalid_api_key"
  },
  "request_id": "bfb51c23-2111-9b4c-b1ef-c3e63906d30a"
}
```

能收到服务端结构化错误，恰好说明代理已经把「方法调用」完整翻译成了「真实 HTTP 请求」，链路走通，只差一把有效 Key。

## 两个容易踩的坑

**坑一：忘了引高级功能包。** 只装模型 starter 时，`ChatLanguageModel` 相关类都在，但 `dev.langchain4j.service.AiServices` 会找不到，因为它在高级功能模块里。报 `ClassNotFoundException` 或 `NoClassDefFoundError` 时先检查 `langchain4j-spring-boot-starter`（纯 Maven 工程则是 `langchain4j` 主包）是否引入。

**坑二：接口方法用上了多参数或自定义类型，却没配注解。** 本讲为了最小化用例，接口只有一个 `String` 参数，LangChain4j 的默认约定是「单参数即用户消息」。一旦方法长成 `chat(String role, String question)` 或返回自定义对象，就需要 `@UserMessage`、`@V` 等注解来告诉代理怎么渲染输入、怎么解析输出，这是后面提示词与结构化输出章节的主题，这里先留个钩子。

另外注意 `@SpringBootTest` 的角色：它不是为了 AiService 而存在的，而是让测试跑在 Spring 容器里，这样 `QwenChatModel` 才能被自动装配出来供 `@Autowired` 注入。这个测试类本身也值得当作接入冒烟测试长期保留，升级依赖后跑一遍，就能确认代理注入与调用链路没有坏。纯 Maven 工程没有 Spring 时，自己 `new` 一个模型对象传给 `AiServices.create()` 即可，机制完全相同。

## 小结

- 依赖分两层：模型接入（open-ai / dashscope starter）+ 高级功能（`langchain4j-spring-boot-starter`，`AiServices` 在这里）；版本用 BOM 统一管理，实测可用版本 `1.0.0-beta3`。
- AiService 第一步永远是定义接口：方法签名就是与大模型交互的规范，不需要写实现类。
- `AiServices.create(接口.class, 模型实例)` 一行完成绑定，返回动态代理对象；实测运行时类型形如 `org.example.$Proxy26`。
- 模型实例可以交给 Spring Boot 管理：properties 配好百炼的 api-key 与 model-name，测试类直接 `@Autowired` 注入。
- 无有效 Key 时，真实请求返回 OpenAI 格式的 `invalid_api_key` 401 错误，这证明代理已正确完成「接口方法 → 模型请求」的翻译。
