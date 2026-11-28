---
disableNunjucks: true
title: "接入第一个大模型：HelloWorld 与低阶高阶 API"
date: 2026-11-24 09:22:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# 接入第一个大模型：HelloWorld 与低阶高阶 API

上一课打好了 Spring Boot 地基，这一课把 LangChain4j 接进来，发出第一条真实的模型对话。在贴代码之前，先弄清 LangChain4j 的两套 API（低阶与高阶）和它的模块化设计，这决定了你该引哪个依赖、以及未来扩功能时往哪里加坐标。文末的本机实测会告诉你一个课程里看不到的重要事实：课程使用的依赖版本号与演示端点，在今天的真实环境里是什么状态。

## 先建认知：低阶 API 与高阶 API

LangChain4j 把能力分成两层。**低阶 API**是原子能力：直接操作聊天模型、消息、向量模型、向量存储，适合需要精细控制的场景；**高阶 API**是封装好的模式：AI Services 把大模型封装成接口代理，RAG 把检索增强的整条流水线组件化。两者关系如图：

```mermaid
graph TD
    subgraph HighAPI["高阶 API（主模块 langchain4j）"]
        AIS["AI Services 智能代理"]
        RAG["RAG 检索增强"]
    end
    subgraph LowAPI["低阶 API（langchain4j-core）"]
        CM["Chat Model 聊天模型"]
        MSG["UserMessage / AiMessage 消息"]
        EM["Embedding 模型"]
        ES["Embedding Store 向量存储"]
    end
    AIS -- 调用 --> CM
    RAG -- 调用 --> EM
    RAG -- 调用 --> ES
```

选型逻辑很直接：只想跟模型对话，低阶 API（引 `langchain4j-open-ai`）就够了；要用 AI Services、RAG 这类高阶功能，就要引入**不带后缀的主依赖 `langchain4j`**：它把低阶、高阶的所有功能都包含在内。什么时候真的需要低阶？举两个例子：要做流式输出（token 一个个往外蹦的打字机效果），需要操作低阶的流式模型接口；要设置温度、maxTokens 这类请求参数做精细化实验，也是低阶 API 更顺手。业务功能开发则几乎总是从高阶的 AI Services 起步，需要时再下沉。

## 模块化设计：引哪个坐标一目了然

LangChain4j 采用模块化设计，按需引入：

| 坐标 | 内容 | 什么时候引入 |
|---|---|---|
| `langchain4j-core` | 低阶 API：Chat Model、消息、Embedding Store 等原子能力 | 通常由其他模块传递引入 |
| `langchain4j`（主模块） | 文档处理（Documents）、Chat Memory、AI Services、RAG | 需要高阶功能时 |
| `langchain4j-open-ai` | OpenAI 标准适配器 | 对接 OpenAI 及兼容端点（DeepSeek 等） |
| `langchain4j-bom` | 版本清单（BOM） | 在 dependencyManagement 里统一管版本 |

功能图谱上，Basics 一侧是 Language Models（语言模型）、Prompt Templates（提示词模板）、Output Parsers（输出解析）、Memory（记忆）；RAG 一侧是 Document Loaders（文档加载）、Document Splitters（文档分割）、Embedding Models（嵌入模型）、Embedding Stores（向量存储）。基础包覆盖前者，RAG 相关技术覆盖后者。

一个实用结论：**DeepSeek 等兼容 OpenAI 标准的模型，引了 `langchain4j-open-ai` 就已支持，无需额外依赖**：这正是「统一 API」设计的直接受益。另外，模型支持的厂商列表在官网可能有更新延迟，列表没列出不等于不支持。

## 引入依赖

在上一课的 Spring Boot 工程上，`dependencyManagement` 加入 LangChain4j 的 BOM，`dependencies` 加入 OpenAI 适配器：

```xml
<dependencyManagement>
    <dependencies>
        <!-- 原有 spring-boot-dependencies 保持不变，再并列引入 -->
        <dependency>
            <groupId>dev.langchain4j</groupId>
            <artifactId>langchain4j-bom</artifactId>
            <version>1.0.0-beta3</version>
            <type>pom</type>
            <scope>import</scope>
        </dependency>
    </dependencies>
</dependencyManagement>

<dependencies>
    <!-- OpenAI 标准适配器：对接 OpenAI、DeepSeek 等兼容端点 -->
    <dependency>
        <groupId>dev.langchain4j</groupId>
        <artifactId>langchain4j-open-ai</artifactId>
    </dependency>
</dependencies>
```

**一个来自实测的重要修正**：课程工程把版本写成 `1.0.0-beta4`，但查证 Maven Central 的元数据，`langchain4j-open-ai` 的版本线是 `1.0.0-alpha1 → beta1 → beta2 → beta3 → rc1 → 1.0.0`，beta4 这个版本从未发布过，按 beta4 解析依赖会直接报 `Could not find artifact`。真实存在且与课程材料自洽的是 **beta3**（第 1-9 篇对比表写的正是 beta3），本课实测即采用 beta3。

## 第一个对话：HelloWorld

课程工程里的真实代码（来源：`src/test/java/org/example/LLMTest.java`）：

```java
import dev.langchain4j.model.openai.OpenAiChatModel;
import org.junit.jupiter.api.Test;

@SpringBootTest
public class LLMTest {

    @Test
    public void helloWorld() {
        OpenAiChatModel model = OpenAiChatModel.builder()
                .baseUrl("http://langchain4j.dev/demo/openai/v1")
                .modelName("gpt-4o-mini") //设置模型名称
                .build();
        String answer = model.chat("你是谁");
        System.out.println(answer);
    }
}
```

构建器三要素：`baseUrl` 指定模型服务地址（当时官方提供了免 Key 的演示端点）、`modelName` 指定模型、`build()` 产出模型实例；`model.chat("你是谁")` 发出对话并返回字符串，一条对话就此完成。

把这三要素抽象一下，就是 OpenAI 兼容生态的**接入公式**：`baseUrl + apiKey + modelName`。换厂商时只动这三个值，DeepSeek 把 `baseUrl` 换成它的兼容端点，阿里百炼同理，业务代码一行不改。这也是为什么前面反复强调「统一 API」：三要素之外的差异，全部被适配器消化掉了。

**本机端到端实测**（Docker 容器 `maven:3.9-eclipse-temurin-21`，依赖 `langchain4j-open-ai:1.0.0-beta3` 直连 Maven Central）：同样的构建器与 `chat("你是谁")` 调用写成一个 main 方法真实运行，编译与依赖解析全部通过，程序真实发出了 HTTP 请求并收到响应。但演示端点在当前时点返回 401——它的共享演示 Key 已失效：

```text
"error": {
  "message": "Incorrect API key provided: sk-EoXEh***. You can find your API key at https://platform.openai.com/account/api-keys.",
  "type": "invalid_request_error",
  "code": "invalid_api_key",
  "status": 401
}
```

这个 401 本身是有价值的实测结论：**从 Java 代码到模型服务的完整链路（构建器 → 请求组装 → HTTP 发送 → 响应解析）真实可用**，卡点只剩服务端的鉴权。在课程录制时点端点可用，同样代码的控制台输出是模型的自我介绍文本（「我是一个人工智能助手」一类）；今天要复现一次真实对话，需把 `baseUrl` 换成你自己的服务地址、并补 `.apiKey(...)`（官方现版文档为 1.23.0，推荐把 Key 放在环境变量中），该对话输出需有效 API Key 环境，未在本机验证。

## 排错小记

这一课的三个高频坑，实测与课程演示都遇到过：一是 **pom 格式错误**：从文档拷贝依赖时标签放错位置，IDEA 会标红，`dependencyManagement` 与 `dependencies` 别放错层；二是 **依赖解析失败**： beta4 这类不存在的版本号、镜像源未同步的构件都会报 `Could not find artifact`，先查 Maven Central 元数据再定版本；三是 **401 鉴权错误**：演示端点失效或 Key 无效时，报错体是标准的 OpenAI 错误 JSON，看 `code` 字段即可定位。

## 小结

- LangChain4j 的 API 分两层：低阶（Chat Model、消息、Embedding 系列）与高阶（AI Services、RAG），只想对话引 `langchain4j-open-ai`，要高阶功能加引主模块 `langchain4j`；
- 模块化设计按需取用：core 是原子能力，主模块是高阶封装，BOM 统一版本；OpenAI 标准兼容端点（DeepSeek 等）共用同一个适配器；
- 实测修正两点：课程所写 1.0.0-beta4 在 Maven Central 不存在，应使用 1.0.0-beta3；官方免 Key 演示端点已失效（实测 401），真实对话需自备 Key；
- 下一课把 LangChain4j 与 Spring Boot 正式整合，模型实例交给容器管理。
