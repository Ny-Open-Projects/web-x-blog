---
disableNunjucks: true
title: "AiService 核心原理：只写接口，就能调大模型"
date: 2026-11-24 09:40:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# AiService 核心原理：只写接口，就能调大模型

LangChain4j 给 Java 工程师的最舒服的一个抽象，叫 **AiService（AI 服务）**。它允许你像声明一个普通接口那样声明「我需要大模型帮我做什么」，然后直接调用接口方法：底层怎么组装提示词、怎么发 HTTP 请求、怎么解析返回值，框架全部替你处理。这一讲回答四个问题：AiService 是什么、它的前身 Chain 解决了什么又留下了什么问题、它能替开发者做哪些事、它靠什么机制在运行时「凭空」生成实现。读完你就能解释一个看似魔法的现象：**LangChain4j 的 AiService 代码里没有一个实现类，方法调用却真实发生了**。

## 从 Chain 到 AiService：一条「链」的进化

AiService 不是凭空发明的。它的前身是 Python 版 LangChain 里的 **Chain（链）** 概念，LangChain4j 名字里的 「chain」 就是从那里继承来的。

Chain 的理念是：针对每一个常见用例，预设一条链。以聊天机器人为例，一个能用的机器人至少需要三样东西：**聊天记忆**（记住上文说过什么）、**函数调用**（让模型能查询外部数据）、**检索增强**（把企业私有知识喂给模型）。Chain 的做法就是把这些底层组件按顺序串起来，形成一条处理流水线。

```mermaid
flowchart TB
    subgraph chain[前身 Chain 链模式]
        direction LR
        C1[聊天记忆] --> C2[函数调用] --> C3[检索增强] --> C4[大模型]
    end
    subgraph ais[AiService 模式]
        direction LR
        I1[Assistant 接口] --> P[动态代理按需组装] --> M[大模型]
    end
    chain -- 组件组合写死，不够灵活 --> ais
```

链的价值在于：**将多个底层组件结合起来实现业务逻辑，并协调各组件之间的交互**。但它有一个致命缺点：**不够灵活**。链上有哪些组件、按什么顺序排，都是构建时写死的；业务场景一变，整条链就得重排。正因为它不够灵活，LangChain4j 没有在 Chain 这个概念上深挖，而是把它进化成了 AiService：方向正好反过来，开发者只声明「我要什么」（一个接口），组件怎么组装、何时组装，交给框架在运行时决定。

在一个复杂的应用程序里，AiService 就像一层封装：聊天记忆、工具调用、检索增强生成（RAG，Retrieval-Augmented Generation，把检索到的资料塞进提示词让模型「开卷考试」），全部通过同一个接口入口获得，业务代码不需要感知这些组件的存在。

## AiService 到底是什么：接口 + 动态代理

说白了，AiService **就是一个接口**。它的作用是让我们用**面向接口 + 动态代理**的方式编写程序，这是 Java 世界里非常成熟的「灵活」套路：接口定义行为契约，实现类由代理机制在运行时生成，应用程序因此获得了不用改代码就能替换实现的灵活性。

这里的关键词是**动态代理（Dynamic Proxy）**。用大白话解释：**代理是一个替身对象**，你调用替身的方法，真正干活的是替身背后的处理器；「动态」指的是这个替身类不是编译期写出来的，而是 JVM 在运行时现场生成的。JDK 自带这套机制（`java.lang.reflect.Proxy`），LangChain4j 的 `AiServices.create()` 本质上就是对它的一层封装。

下面这段纯 JDK 代码（不需要任何第三方依赖，JDK 21 直接可跑）还原了这件事的全过程：

```java
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import java.lang.reflect.Proxy;

/**
 * 用纯 JDK 代码还原 LangChain4j AiService 的实现机制：
 * 开发者只声明接口，框架在运行时用动态代理生成实现，
 * 把一次「方法调用」翻译成一次「大模型请求」。
 */
public class ProxyDemo {

    /** 模拟 @UserMessage：标记提示词模板（真实注解在 dev.langchain4j.service 包里） */
    @Retention(RetentionPolicy.RUNTIME)
    @Target(ElementType.METHOD)
    public @interface UserMessage {
        String value();
    }

    /** 1. 业务代码视角：只有一个接口，没有任何实现类 */
    interface Assistant {
        @UserMessage("用一句话向初学者解释 {{it}} 是什么")
        String chat(String topic);
    }

    /** 2. 框架视角：AiServices.create() 内部干的事，本质就是 Proxy.newProxyInstance */
    static <T> T create(Class<T> iface) {
        Object proxy = Proxy.newProxyInstance(
                iface.getClassLoader(),
                new Class<?>[] { iface },
                (p, method, args) -> {
                    if (method.getName().equals("toString")) {
                        return "Assistant(AiService 动态代理)";
                    }
                    UserMessage um = method.getAnnotation(UserMessage.class);
                    System.out.println("[代理拦截到调用] method = " + method.getName());
                    System.out.println("[第 1 步] 模板渲染，得到提示词: " + um.value().replace("{{it}}", String.valueOf(args[0])));
                    System.out.println("[第 2 步] 携带提示词调用大模型（此处用假返回替代 HTTP 请求）");
                    System.out.println("[第 3 步] 把模型返回的文本按方法签名解析为 " + method.getReturnType().getSimpleName());
                    return "(模拟大模型回答) " + args[0] + " 是让程序会思考的技术";
                });
        return iface.cast(proxy);
    }

    public static void main(String[] args) {
        Assistant assistant = create(Assistant.class);

        // 这个 assistant 没有我们写的任何实现类，它运行时的真实身份是：
        System.out.println("运行时类名: " + assistant.getClass().getName());
        System.out.println("实现的接口 : " + assistant.getClass().getInterfaces()[0].getSimpleName());
        System.out.println("-------------------------------------------------");

        String answer = assistant.chat("AiService");
        System.out.println("answer = " + answer);
    }
}
```

在 `eclipse-temurin:21` 容器里 `javac` 编译后实际运行，输出如下（真实实测）：

```text
运行时类名: $Proxy0
实现的接口 : Assistant
-------------------------------------------------
[代理拦截到调用] method = chat
[第 1 步] 模板渲染，得到提示词: 用一句话向初学者解释 AiService 是什么
[第 2 步] 携带提示词调用大模型（此处用假返回替代 HTTP 请求）
[第 3 步] 把模型返回的文本按方法签名解析为 String
answer = (模拟大模型回答) AiService 是让程序会思考的技术
```

关键结论藏在第一行：**`$Proxy0` 这个类不存在于任何源码文件里**，它是 JVM 在 `Proxy.newProxyInstance()` 被调用那一刻现场生成的。你调用 `assistant.chat(...)`，实际上调用的是这个代理类的方法，代理拦截后按「渲染模板 → 调模型 → 解析结果」三步处理。这就是 AiService 的全部秘密。

## AiService 能做什么：从「翻译官」到「总管家」

照着上面的机制看，AiService 的能力清单就很清晰了，可以分成两层：

**基础层：输入格式化与输出解析**。每次调用接口方法，代理都要干两件事：把方法参数按注解里的模板渲染成规范的提示词（为大模型格式化输入）；把模型返回的纯文本按方法签名解析成你要的类型，`String` 也好、自定义对象也好，业务代码拿到的直接是强类型结果。

**高级层：把大模型周边组件挂到接口上**。聊天记忆、工具（函数调用）、检索增强生成，这些在 Chain 时代需要手工串联的组件，在 AiService 里都可以声明式地「挂」到接口上，由代理在合适的时机自动触发。

一次完整调用的时序是这样的：

```mermaid
sequenceDiagram
    participant App as 应用代码
    participant Pxy as AiServices 生成的动态代理
    participant LLM as 大模型
    App->>Pxy: assistant.chat 你好请介绍一下自己
    Note over Pxy: 读取 @UserMessage 模板并渲染参数
    Pxy->>LLM: 发送组装后的提示词
    LLM-->>Pxy: 返回回答文本
    Note over Pxy: 按方法返回类型解析
    Pxy-->>App: 返回 String 结果
```

业务代码从头到尾只看见「调了一个接口方法」，代理与模型之间的两来两回对它完全透明。这种解耦带来一个实际好处：底层换模型（OpenAI 换通义千问）、加记忆、加工具，接口与业务代码一行不用改。

## 第一个 AiService：一行 create 的魔法

看一个真实可运行的例子。声明 AiService 接口（源自课程源码 `org/example/aiserivce/Assistant.java`，去掉 Spring 集成注解后的纯 LangChain4j 版本，已实测编译运行）：

```java
package org.example;

import dev.langchain4j.service.UserMessage;
import dev.langchain4j.service.V;

/**
 * AiService 接口：调用方只需要接口，不需要任何实现类。
 */
public interface Assistant {

    @UserMessage("你是我的好朋友，请用上海话来回答我的问题.{{userMessage}}")
    String chat(@V("userMessage") String userMessage);
}
```

`@UserMessage` 标注提示词模板，`{{userMessage}}` 是占位符；方法参数上的 `@V("userMessage")` 说明这个参数渲染进哪个占位符。调用侧只需要一行（与课程测试类 `AiServiceTest.testChat` 中 `AiServices.create(Assistant.class, qwenChatModel)` 的写法同构）：

```java
ChatLanguageModel model = OpenAiChatModel.builder()
        .baseUrl("https://api.openai.com/v1")   // 任何 OpenAI 兼容端点
        .apiKey(System.getenv("OPENAI_API_KEY")) // 从环境变量读 Key
        .modelName("gpt-4o-mini")
        .build();

Assistant assistant = AiServices.create(Assistant.class, model);
String answer = assistant.chat("hello 你好");
```

依赖配置（课程 pom 声明的 `1.0.0-beta4` 在 Maven Central 上并不存在，实测可用的真实版本是 `1.0.0-beta3`）。注意要两个依赖一起引：`AiServices` 相关的类都在 `langchain4j` 主模块里，只引 `langchain4j-open-ai` 是不够的：

```xml
<dependency>
    <groupId>dev.langchain4j</groupId>
    <artifactId>langchain4j</artifactId>
    <version>1.0.0-beta3</version>
</dependency>
<dependency>
    <groupId>dev.langchain4j</groupId>
    <artifactId>langchain4j-open-ai</artifactId>
    <version>1.0.0-beta3</version>
</dependency>
```

把上面三段代码放进 Maven 工程，在 `maven:3.9-eclipse-temurin-21` 容器中真实编译运行：接口被 `AiServices.create()` 成功变成了对象，它的运行时类型再次印证了代理机制：

```text
assistant 实际类型 = jdk.proxy3.$Proxy28
```

随后发起真实模型请求。本机没有有效 API Key，请求返回的是 OpenAI 格式的 401 错误（真实实测输出，模型对话输出未在本机验证）：

```json
{
  "error": {
    "message": "Incorrect API key provided: sk-****. You can find your API key at https://platform.openai.com/account/api-keys.",
    "type": "invalid_request_error",
    "code": "invalid_api_key",
    "param": null,
    "status": 401
  }
}
```

这个 401 恰好说明链路已经走通：代理正确渲染了模板、正确发起了对模型端点的 HTTP 请求，只是在「凭证校验」这一步被服务端拒绝。换上有效 Key，同一行代码就能拿到真实回答。

## 小结

- AiService 的前身是 Python LangChain 的 Chain：把记忆、工具、检索增强等组件串成一条链来协调交互，但组件组合写死、不够灵活。
- AiService 是一个接口：面向接口 + 动态代理，开发者声明「要什么」，框架运行时生成实现，组装交给框架。
- 动态代理不是魔法，`java.lang.reflect.Proxy` 现场生成 `$Proxy0` 这样的类，拦截方法调用后按「渲染提示词 → 调模型 → 解析结果」三步处理。
- AiService 两层能力：基础层做输入格式化与输出解析；高级层把聊天记忆、工具、RAG 挂到接口上。
- `AiServices.create(Assistant.class, model)` 一行完成装配；实测中返回对象的运行时类型是 `jdk.proxy3.$Proxy28`，无有效 Key 时真实请求返回 OpenAI 格式 401，链路走通。
