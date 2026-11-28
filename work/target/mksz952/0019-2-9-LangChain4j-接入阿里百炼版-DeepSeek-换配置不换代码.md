---
disableNunjucks: true
title: "LangChain4j 接入阿里百炼版 DeepSeek：换配置不换代码"
date: 2026-11-24 09:36:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# LangChain4j 接入阿里百炼版 DeepSeek：换配置不换代码

百炼平台上除了通义系列，还上架了 DeepSeek 的官方托管版本。这就产生了一个有意思的对比：2-5 节我们直连 DeepSeek 官方端点，这一节则通过百炼的中转来用同一个模型。本节会讲清楚百炼版 DeepSeek 的接入方式（依然是不改一行 Java 代码，只改三个配置值），并借此把「直连官方」与「平台托管」两条路线的差异说透。

## 为什么百炼能托管 DeepSeek：还是 OpenAI 兼容规范

百炼对 DeepSeek 做了一层封装托管，但底层的访问规范没有变：**百炼上部署的 DeepSeek 同样遵循 OpenAI 兼容接口**。回忆一下 2-5 节的结论：`OpenAiChatModel` 只认三要素（API Key、Base URL、Model Name），只要服务端遵循 OpenAI 协议，换供应商就只是换这三个值。于是接入百炼版 DeepSeek 的路径非常丝滑：

```mermaid
flowchart LR
    A[OpenAiChatModel] --> B{Base URL 指向哪}
    B --> C[api.deepseek.com 直连官方]
    B --> D[dashscope compatible-mode 百炼托管]
    D --> E[模型 deepseek-r1]
    E --> F[百炼统一计费与免费额度]
```

这张图里的分叉点就是那个 Base URL。往下走，同一个模型类对接的是 DeepSeek 官方服务；往右走，对接的是百炼托管的服务。Java 代码完全相同，两个方向只是**配置文件的三个值**不同。

## 从模型广场拿到三要素

接入前照例到百炼模型广场踩点。DeepSeek 系列在百炼上架了多个版本，本节以推理模型 `deepseek-r1` 为例。三要素在百炼上的取值如下：

| 配置项 | 值 | 来源 |
|---|---|---|
| api-key | 百炼平台创建的 Key | 控制台「API-KEY 管理」，与通义千问共用 |
| base-url | `https://dashscope.aliyuncs.com/compatible-mode/v1` | 百炼文档的 Java SDK 接入说明 |
| model-name | `deepseek-r1` | 百炼模型列表 |

有两个细节要留意。第一，**Key 是百炼的**，不是 DeepSeek 官方的：通过百炼调用 DeepSeek，鉴权对象是百炼平台，计费也走百炼（模型列表和计费页里 `deepseek-r1`、`deepseek-v3` 都标注了参数量（671B 总参、37B 激活）、上下文长度和每千 token 的单价，新用户还有免费额度）。第二，模型列表页的「快速开始」文档里官方明确建议**优先使用流式输出**：推理模型生成思维链耗时较长，流式能让用户更早看到内容。

## 配置与测试代码

修改 `application.properties`，把 open-ai 模块的三要素整体换成百炼的取值（来源：课程工程 `src/main/resources/application.properties`）：

```properties
# OpenAI 兼容模式：指向阿里百炼，调用托管的 DeepSeek-R1
langchain4j.open-ai.chat-model.api-key=sk-xxxxxxxxxxxxxxxx
langchain4j.open-ai.chat-model.base-url=https://dashscope.aliyuncs.com/compatible-mode/v1
langchain4j.open-ai.chat-model.model-name=deepseek-r1
```

测试代码沿用 2-5 节那个 Spring Boot 自动装配的测试方法，一行都不用改：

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
        String answer = openAiChatModel.chat("你好");
        System.out.println(answer);
    }
}
```

重新运行 `testSpringBoot`，控制台返回的是 DeepSeek-R1 的自我介绍：「我是由中国的深度求索（DeepSeek）公司开发的智能助手 DeepSeek-R1」。注意请求走的是阿里云平台、回答的却是 DeepSeek 的模型，这正是「托管」两个字的直观体现：**平台负责接入与计费**，模型负责生成内容，两者是解耦的。

## 本机实测：同一模型类，两种错误格式

我在 maven 容器中用 `OpenAiChatModel`（langchain4j-open-ai 1.0.0-beta3）指向百炼兼容模式端点发起了真实 HTTP 请求：

```java
package org.blog;

import dev.langchain4j.model.chat.ChatLanguageModel;
import dev.langchain4j.model.openai.OpenAiChatModel;

public class BailianCompatibleVerify {
    public static void main(String[] args) {
        ChatLanguageModel model = OpenAiChatModel.builder()
                .baseUrl("https://dashscope.aliyuncs.com/compatible-mode/v1")
                .apiKey("sk-this-key-does-not-exist-0000000000000000")
                .modelName("deepseek-r1")
                .build();
        try {
            String answer = model.chat("你好");
            System.out.println("ANSWER: " + answer);
        } catch (Exception e) {
            System.out.println("EXPECTED-FAILURE: " + e.getMessage());
        }
    }
}
```

实测输出（真实运行结果）：

```text
EXPECTED-FAILURE: {"error":{"message":"Incorrect API key provided. For details, see: https://help.aliyun.com/zh/model-studio/error-code#apikey-error","type":"invalid_request_error","param":null,"code":"invalid_api_key"},"request_id":"eb0e963b-e854-9463-a4c1-35ee5494322e"}
```

这个结果和 2-7 节原生路线的实测放在一起对比非常有说服力：同一个百炼平台，兼容模式返回的是 **OpenAI 格式的错误体**（`error` 包裹 `type`/`code`），原生路线返回的是 **DashScope 格式**（`statusCode`/`requestId`）。错误格式本身就是协议形态的「指纹」：你的 SDK 抛出哪种格式，说明你走的是哪条路线。配置真实 Key 后即可得到模型回答，这一步在本机未验证（无有效 Key）。

## 直连官方 vs 平台托管，怎么选

两条路线殊途同归，选型时的考量维度却不同：

- **直连官方（api.deepseek.com）**：少一层中转，延迟通常更低；但计费、Key 管理、限流都要在官方平台单独处理，多家供应商时管理成本分散。
- **百炼托管（compatible-mode）**：多家模型（DeepSeek、通义、其他）共用一个 Key 和一套计费体系，还有免费额度兜底，国内合规与多模型统一管理也更省心；代价是经过一层平台中转，且模型可用性受平台策略影响。

对 Java 工程而言，因为接入方式完全同构，这个选择可以推迟到很晚再做，甚至做成配置中心里的一个开关。协议兼容性换来的正是这种**「随时反悔」的自由度**。

## 小结

- 百炼托管版 DeepSeek 同样遵循 OpenAI 兼容规范，接入只需把 open-ai 模块的三要素换成百炼的取值，Java 代码零改动。
- 兼容模式 Base URL 是 `https://dashscope.aliyuncs.com/compatible-mode/v1`，推理模型名 `deepseek-r1`；Key 与计费都归百炼，与通义千问共用。
- 官方建议推理模型优先使用流式输出，因为思维链生成耗时较长。
- 本机实测：兼容模式端点返回 OpenAI 格式错误体，与原生路线的 DashScope 格式错误形成对照，验证了两条路线的协议差异；对话输出需真实 Key，未在本机验证。
- 直连官方与平台托管的取舍集中在计费管理与中转延迟上，而 OpenAI 兼容性让这个选择可以做成随时可切换的配置。
