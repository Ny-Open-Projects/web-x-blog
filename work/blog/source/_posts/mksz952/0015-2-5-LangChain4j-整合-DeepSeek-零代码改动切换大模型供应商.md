---
disableNunjucks: true
title: "LangChain4j 整合 DeepSeek：零代码改动切换大模型供应商"
date: 2026-11-24 09:28:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# LangChain4j 整合 DeepSeek：零代码改动切换大模型供应商

上一节我们用 LangChain4j 的 `OpenAiChatModel` 跑通了第一次对话，当时用的是框架官方提供的演示端点。这一节我们要回答一个更实际的问题：如果把「大脑」换成 DeepSeek，**代码要动多少**？答案可能出乎意料：Java 代码一行都不用改，只需要改配置文件里的三个值。接下来走完从申请 API Key 到看到模型回复的完整流程，并解释为什么「零代码改动」是可能的。

## 接入一个新模型，到底要准备什么

不管接入哪家大模型供应商，本质上都是在回答三个问题：**我是谁（API Key）、我去哪找服务（Base URL）、我用哪个模型（Model Name）**。LangChain4j 把这三件事抽象成了模型客户端的三个必填配置，接入任何新供应商，准备的都是这三样东西。

```mermaid
flowchart LR
    A[注册并充值] --> B[申请 API Key]
    B --> C[查文档确认 Base URL]
    C --> D[确认模型名 Model Name]
    D --> E[写入配置文件]
    E --> F[运行测试代码]
```

这张图就是接入任何供应商的通用路径。下面我们按这五步，把 DeepSeek 完整走一遍。

## DeepSeek 开放平台：申请 Key、确认地址和模型名

进入 DeepSeek 官网，左上角有「API 开放平台」入口。和聊天用的网页版不同，API 调用是按 token 计费的，需要先注册、实名并充值（充几块钱就够测试用了）。这一点后面接入阿里系模型时会有区别：阿里百炼对新用户会赠送一批免费 token。

充值完成后，在平台的「API keys」页面点击「创建 API key」，弹窗里会显示完整的密钥，记得**复制保存**，因为关掉弹窗后就再也看不到完整明文了。

接下来到官方 API 文档的「首次调用 API」页面，可以确认两个关键信息：

| 配置项 | 值 | 说明 |
|---|---|---|
| Base URL | `https://api.deepseek.com` | 服务端点，配置到 Spring Boot 时通常写 `https://api.deepseek.com/v1` |
| Model Name | `deepseek-chat` | 聊天模型，对应 DeepSeek-V3 系列 |
| Model Name | `deepseek-reasoner` | 推理模型，对应 DeepSeek-R1 系列，回答前会先输出思维链 |

模型名这里有个容易踩的坑：`deepseek-chat` 和 `deepseek-reasoner` 是两个不同的模型，**调用推理模型会更慢但推理能力更强**，按需选择即可。如果业务换用 `deepseek-reasoner`，注意它回答前要先输出思维链，响应时间明显更长，前面挂了网关或负载均衡时要把超时调大，避免网关层先于模型超时报 504。我们下面以聊天模型 `deepseek-chat` 为例。

## 为什么一行 Java 代码都不用改：OpenAI 兼容协议

关键在于 DeepSeek 的 API 是 **OpenAI 兼容**的：它对外提供的接口路径、请求体格式、响应体格式，都和 OpenAI 的 `/chat/completions` 接口保持一致。这是国内很多模型供应商（DeepSeek、阿里百炼、月之暗面等）的共同选择：让已经会调 OpenAI 的开发者可以无缝迁移。

```mermaid
graph LR
    A[你的 Java 代码] --> B[OpenAiChatModel]
    B --> C[OpenAI 兼容协议]
    C --> D[OpenAI 官方]
    C --> E[DeepSeek]
    C --> F[阿里百炼]
    C --> G[其他兼容供应商]
```

对 LangChain4j 来说，这意味着同一个 `OpenAiChatModel` 类，配上不同的 Base URL、API Key 和模型名，就能对接完全不同的供应商。**供应商切换被压缩成了配置问题**，这正是「面向接口编程」思想在 AI 应用层的体现。后面讲工厂模式多模型管理时，还会把这套思路更进一步。

## 配置文件与测试代码

工程沿用前几节搭建的 Spring Boot 项目，依赖是 `langchain4j-open-ai-spring-boot-starter`（版本 1.0.0-beta3，注意声明 beta4 的写法在 Maven Central 上并不存在，真实可用的是 beta3）。在 `application.properties` 中把三个核心配置换成 DeepSeek 的值，并顺手打开请求/响应日志，方便观察框架与模型的真实交互。配置里的 `sk-xxxx` 是占位符，真实项目里 Key 应走环境变量或配置中心，不要明文提交进仓库，泄露后要第一时间在平台吊销：

```properties
server.port=8080

# DeepSeek 接入三要素
langchain4j.open-ai.chat-model.api-key=sk-xxxxxxxxxxxxxxxxxxxxxxxx
langchain4j.open-ai.chat-model.base-url=https://api.deepseek.com/v1
langchain4j.open-ai.chat-model.model-name=deepseek-chat

# 打开日志，观察 LangChain4j 与大模型的真实 HTTP 交互
langchain4j.open-ai.chat-model.log-requests=true
langchain4j.open-ai.chat-model.log-responses=true
logging.level.root=debug
```

测试代码保持不变，这就是「零代码改动」的直接体现。下面是 `LLMTest` 中通过 Spring Boot 自动装配注入模型实例的测试方法（来源：课程工程 `src/test/java/org/example/LLMTest.java`）：

```java
package org.example;

import dev.langchain4j.model.openai.OpenAiChatModel;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest
public class LLMTest {

    @Autowired
    private OpenAiChatModel openAiChatModel;

    @Test
    public void testSpringBoot() {
        String answer = openAiChatModel.chat("你是谁");
        System.out.println(answer);
    }
}
```

`@SpringBootTest` 启动 Spring 容器后，starter 会读取 `application.properties` 里 `langchain4j.open-ai.chat-model` 前缀的配置，自动构建一个 `OpenAiChatModel` Bean 注入进来。测试方法对模型说「你是谁」，把回答打印出来。直接运行 `testSpringBoot`，控制台会输出 DeepSeek 的自我介绍，类似「我是 DeepSeek Chat，由深度求索公司打造的智能 AI 助手」。看到这句话，接入就完成了。

## 打开日志，看清一次真实的模型调用

日志打开后再跑一遍测试，控制台里能看到这次调用的完整生命周期：LangChain4j 先组装一个 HTTP POST 请求发往 `https://api.deepseek.com/v1/chat/completions`，请求体是标准的 OpenAI 格式 JSON（`model` 字段为 `deepseek-chat`，`messages` 数组里是我们那句「你是谁」）；响应体里则是模型返回的角色和回答内容。

一次典型的请求体长这样：

```json
{
  "model": "deepseek-chat",
  "messages": [
    {
      "role": "user",
      "content": "你是谁"
    }
  ]
}
```

建议刚上手时把 `log-requests` 和 `log-responses` 打开，它会让你清楚地看到「框架到底替我做了什么」。等生产上线前再关掉，避免日志泄露对话内容和消耗性能。

## 本机实测：没有有效 Key，也能验证链路

我在本机用 maven 容器（`maven:3.9-eclipse-temurin-21`，从 Maven Central 拉取真实的 `langchain4j-open-ai` 1.0.0-beta3 依赖）编译并运行了下面这段验证代码，向 DeepSeek 官方端点发起**真实 HTTP 请求**。因为本机没有有效 API Key，预期行为是：请求成功抵达 DeepSeek 服务器，服务器返回鉴权失败：

```java
package org.blog;

import dev.langchain4j.model.chat.ChatLanguageModel;
import dev.langchain4j.model.openai.OpenAiChatModel;

public class DeepSeekVerify {
    public static void main(String[] args) {
        ChatLanguageModel model = OpenAiChatModel.builder()
                .baseUrl("https://api.deepseek.com/v1")
                .apiKey("sk-this-key-does-not-exist-0000000000000000")
                .modelName("deepseek-chat")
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
EXPECTED-FAILURE: {"error":{"message":"Authentication Fails, Your api key: ****0000 is invalid (request_id: ab880080-d294-4bdc-b663-091e006d5c2e)","type":"authentication_error","param":null,"code":"invalid_request_error"}}
```

这个结果恰好验证了两件事：其一，`langchain4j-open-ai` 1.0.0-beta3 能以 DeepSeek 的 Base URL 正常发起请求，网络链路和 SDK 都没有问题；其二，DeepSeek 返回的错误体是标准 OpenAI 格式的 JSON（`error` 包裹 `type`/`code`），印证了它的 OpenAI 兼容性。配置一个真实有效的 API Key 后，同样的代码即可得到模型的正式回答，这一步在本机未验证（无有效 Key），读者申请 Key 后可自行跑通。

## 小结

- 接入任何大模型供应商，准备的都是三要素：API Key、Base URL、Model Name；LangChain4j 把它们收敛为模型客户端的三个配置项。
- DeepSeek 的 Base URL 是 `https://api.deepseek.com`，模型名 `deepseek-chat`（V3 聊天模型）和 `deepseek-reasoner`（R1 推理模型）二选一。
- DeepSeek 兼容 OpenAI 协议，因此复用 `OpenAiChatModel`，**Java 代码零改动**，只改配置文件。
- `log-requests` / `log-responses` 是排查接入问题的利器，能看到框架发出的完整 HTTP 请求与模型的原始响应。
- 本机已实测：beta3 版 SDK 可正常向 DeepSeek 官方端点发起请求，无 Key 时服务器返回标准格式的 `authentication_error`，链路验证通过；对话输出需真实 Key，未在本机验证。
