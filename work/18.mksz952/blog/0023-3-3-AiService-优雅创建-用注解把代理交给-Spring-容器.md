---
disableNunjucks: true
title: "AiService 优雅创建：用注解把代理交给 Spring 容器"
date: 2026-11-24 09:44:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# AiService 优雅创建：用注解把代理交给 Spring 容器

上一讲用 `AiServices.create(Assistant.class, qwenChatModel)` 手工装配出了 AiService 实例。能用，但每次创建都要显式传入模型对象；调用点多起来以后，「拿模型、建代理」这套样板代码会在工程里到处重复。这一讲给出更优雅的姿势：把 `@AiService` 注解标在接口上，让 Spring 启动时自动生成代理并注册成 bean，业务代码直接 `@Autowired` 注入使用。本讲还复现了课程里一个经典报错（容器里有多个模型 bean 时启动失败）以及标准解法：`EXPLICIT` 显式装配。全部结论都在 Spring Boot 3.2.6 + LangChain4j 1.0.0-beta3 环境下实测验证。

## 手动创建麻烦在哪

回顾手动装配的代码：

```java
Assistant assistant = AiServices.create(Assistant.class, qwenChatModel);
```

问题不在这一行本身，而在这行的**归属**。模型实例从哪来？装配发生在哪个时机？谁负责生命周期？手动模式下这些都要业务代码自己操心：每个需要用 Assistant 的地方，要么重新 create 一次（代理对象重复构建），要么自己写个单例类把代理缓存起来。而工程里早已有标准答案：把对象交给 Spring 容器管理，用注解声明「我需要一个 Assistant」，其余交给框架。LangChain4j 的 Spring Boot starter 正是这么做的。

## @AiService：接口上贴一个注解就完事

改造后的接口（本讲第一阶段，未指定模型）：

```java
package org.example.aiservice;

import dev.langchain4j.service.spring.AiService;

@AiService
public interface Assistant {
    String chat(String userMessage);
}
```

就多了一个 `@AiService`。Spring Boot 应用启动时，starter 里的自动配置类会扫描所有标了该注解的接口，为每个接口生成动态代理并注册成 Spring bean。用图描述这条装配链：

```mermaid
flowchart TB
    S[Spring Boot 启动] --> R[自动配置扫描 AiService 注解接口]
    R --> W{wiringMode 装配模式}
    W -- AUTOMATIC 自动装配 --> A1[按类型在容器中找模型等组件]
    A1 -- 找到唯一匹配 --> OK[生成动态代理并注册 bean]
    A1 -- 找到多个同类型 --> E[启动失败 Conflict 报错]
    W -- EXPLICIT 显式装配 --> A2[按注解里写死的 bean 名装配]
    A2 --> OK
    OK --> I[业务代码 Autowired 直接注入]
```

默认装配模式是 `AUTOMATIC`（自动）：按类型去容器里找 `ChatLanguageModel` 等组件。不止是模型，聊天记忆、工具对象、检索器这些 AiService 支持的组件，自动模式下都会按类型尝试装配：容器里有一个 `ChatMemory` 就自动挂上，有一个 `ContentRetriever`（检索增强用的内容检索器）也自动接上。单模型、组件简单的项目用 `AUTOMATIC` 几乎零配置。只有一个模型 bean 时，一切自动完成；测试类里的代码随之简化成标准 Spring 用法（来自课程源码 `AiServiceTest.java` 的第二个测试方法）：

```java
@Autowired
private Assistant assistant;

@Test
public void testAssistant() {
    String answer = assistant.chat("hello");
    System.out.println(answer);
}
```

不再出现任何 `create` 调用。本机实测（Spring Boot 3.2.6，beta3 starter），注入成功且代理对象正常创建：

```text
assistant 实际类型 = jdk.proxy3.$Proxy61
```

与上一讲手工 `create` 时打印出的代理类型对比，结构完全一致（`jdk.proxy3` 前缀加 `$Proxy` 编号）：两种方式生成的是同一种 JDK 动态代理，差别只是触发时机：手工方式在业务代码执行到 `create` 那一行时生成，注解方式在 Spring 容器刷新阶段批量生成。

注意这个类型：它不是我们写的任何类，而是启动阶段由框架生成的动态代理，和上一讲手工 `create` 产出的是同一种东西，只是生成时机从「业务代码调用时」提前到了「Spring 启动时」。

## 多模型共存的冲突：一个必踩的报错

真实工程几乎不会只接一个模型：OpenAI 标准端点一个、阿里百炼一个，容器里会有两个 `ChatLanguageModel` bean。这时 `AUTOMATIC` 装配按类型查找就产生了歧义。本机用两个模型 bean 复现了课程里的这一幕，启动直接失败，真实报错如下（原样贴出，仅省略堆栈缩进）：

```text
dev.langchain4j.service.IllegalConfigurationException:
Conflict: multiple beans of type dev.langchain4j.model.chat.ChatLanguageModel
are found: [openAiChatModel, qwenChatModel].
Please specify which one you wish to wire in the @AiService annotation
like this: @AiService(wiringMode = EXPLICIT, chatModel = "<beanName>").
```

这个报错本身非常友好：它列出了冲突的 bean 名，并把修复写法直接给出来了。按它的指引改接口，用 `EXPLICIT` 显式装配模式，通过 `chatModel` 属性指定 bean 名（课程源码 `Assistant.java` 同款写法，已实测编译运行）：

```java
package org.example.aiservice;

import dev.langchain4j.service.spring.AiService;

import static dev.langchain4j.service.spring.AiServiceWiringMode.EXPLICIT;

@AiService(wiringMode = EXPLICIT, chatModel = "qwenChatModel")
public interface Assistant {
    String chat(String userMessage);
}
```

`chatModel = "qwenChatModel"` 里的字符串就是容器里模型 bean 的名字，对应配置类里的 `@Bean` 方法名。改完重新启动，应用正常跑起来，注入与调用链路全部通畅。本机真实输出（无有效 API Key，请求在凭证校验处被拒，模型对话输出未在本机验证）：

```text
Started App in 4.102 seconds
assistant 实际类型 = jdk.proxy3.$Proxy61
dev.langchain4j.exception.AuthenticationException:
{"error":{"message":"Incorrect API key provided. For details, see:
https://help.aliyun.com/zh/model-studio/error-code#apikey-error",
"type":"invalid_request_error","param":null,"code":"invalid_api_key"},
"request_id":"9b0caa00-7833-94f2-9f46-e5f2593f42b1"}
```

解读一下这组输出的信息量：`Started App` 说明显式装配后容器健康启动；代理类型确认注入的就是 AiService 代理；`AuthenticationException` 携带的是 DashScope 端点返回的标准错误结构，请求确实打到了 `chatModel` 指定的那个模型上，报 401 恰好证明「装配指定的模型」被正确使用了。

## 课程最终形态：把记忆也一起显式绑定

课程工程在多模型冲突后进一步把聊天记忆也纳入显式装配。先在配置类里声明一个记忆 bean（来自课程源码 `MemoryChatConfig.java`）：

```java
package org.example.config;

import dev.langchain4j.memory.ChatMemory;
import dev.langchain4j.memory.chat.MessageWindowChatMemory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class MemoryChatConfig {

    @Bean
    ChatMemory chatMemory() {
        return MessageWindowChatMemory.withMaxMessages(10);
    }
}
```

`MessageWindowChatMemory.withMaxMessages(10)` 表示记忆窗口最多保留 10 条消息，超出的自动淘汰。然后在注解里追加 `chatMemory` 属性，把记忆 bean 也绑到这个接口上（课程源码 `Assistant.java` 最终版本）：

```java
@AiService(wiringMode = EXPLICIT, chatModel = "qwenChatModel", chatMemory = "chatMemory")
public interface Assistant {

    @UserMessage("你是我的好朋友，请用上海话来回答我的问题.{{userMessage}}")
    String chat(@V("userMessage") String userMessage);
}
```

一个注解里同时锁定了模型、记忆两个组件的来源，外加提示词模板。对比最初那行 `AiServices.create(Assistant.class, qwenChatModel)`，装配信息从散落在业务代码里，收敛成了接口声明上的一个注解。这正是「优雅创建」的含义：**组件选择声明式、装配时机交给启动、使用方式回归 @Autowired**。聊天记忆本身的工作机制是下一章的主题。

## 三种创建姿势，什么时候用哪个

到这里，创建 AiService 的路径已经完整了，放在一起对比：

| 创建方式 | 写法 | 适用场景 |
|---|---|---|
| 手工装配 | `AiServices.create(接口.class, 模型)` | 纯 Java 工程没有 Spring；或模型实例在运行期才动态确定 |
| 注解 + 自动装配 | `@AiService` | Spring 工程且每个类型只有一个组件 bean，零配置 |
| 注解 + 显式装配 | `@AiService(wiringMode = EXPLICIT, chatModel = "...")` | Spring 工程且同类型组件有多个，或想让装配关系一眼可见 |

三条路径最终产物完全相同，都是一个动态代理对象，区别只在「装配信息写在哪里、由谁执行」。实际项目里建议统一用 `EXPLICIT`：哪怕当前只有一种模型，显式写出的 bean 名也是自文档化的装配清单，等第二个模型进来时不必临时救火。这也符合依赖注入的一般经验：自动装配提升起步速度，显式声明提升**长期可维护性**。

## 小结

- `@AiService` 标在接口上，Spring 启动时自动生成动态代理并注册为 bean，业务代码直接 `@Autowired` 注入，实测代理运行时类型形如 `jdk.proxy3.$Proxy61`。
- 默认 `AUTOMATIC` 装配按类型找组件；容器里存在多个 `ChatLanguageModel` bean 时启动失败，报错会明确列出冲突 bean 名并给出修复示例。
- 解法是 `EXPLICIT` 显式装配：`@AiService(wiringMode = EXPLICIT, chatModel = "qwenChatModel")`，字符串值对应模型 bean 名。
- 模型、记忆等组件都可以在注解里按 bean 名显式绑定，装配信息收敛到接口声明处，实测显式绑定后应用正常启动、请求正确路由到指定模型。
