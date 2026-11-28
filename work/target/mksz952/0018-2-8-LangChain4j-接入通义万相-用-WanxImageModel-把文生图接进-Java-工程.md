---
disableNunjucks: true
title: "LangChain4j 接入通义万相：用 WanxImageModel 把文生图接进 Java 工程"
date: 2026-11-24 09:34:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# LangChain4j 接入通义万相：用 WanxImageModel 把文生图接进 Java 工程

前两节接的都是「会说话」的模型，这一节换个维度：「会画画」的模型。阿里百炼平台的模型版图远不止文本对话：推理、音频、视频理解、视频生成、图片生成、图片理解都在其列。本节以其中的**通义万相文生图**为例，演示 LangChain4j 如何把图像生成能力接进 Java 工程，并顺带说清楚它与前两节接入方式的一个关键差异。

## 百炼的模型版图：不止是聊天

接入通义千问时，我们用的是 `QwenChatModel`；这次换到图像生成，LangChain4j 为百炼的不同模态准备了不同的模型类。可以用一张图看清百炼平台的模态划分和对应的接入入口：

```mermaid
mindmap
  root((阿里百炼模型版图))
    文本对话
      deepseek-chat
      qwen-max
    推理模型
      deepseek-reasoner
    图片生成
      WanxImageModel
    图片理解
      视觉多模态模型
    音频
      语音识别与合成
    视频
      视频理解
      视频生成
```

这张图想说明的是：**一个平台、多种模态、多个模型类**。对 Java 工程师来说，好消息是这些模型类都收敛在同一个 `langchain4j-community-dashscope` 依赖里，不需要为每种模态单独引入新的 starter。

## 通义万相：提示词换图片的「经济学」

通义万相的文生图逻辑很直白：给它一段定制化的提示词，它返回一张根据提示词生成的图片。在百炼的模型文档里可以看到模型效果示意、API 参考，以及关键的商业信息：模型名和按张计费的价格。和上一节说的一样，首次使用前记得在模型页把万相的服务开通，否则 Key 正确也调不通。

这里有一个从视频画面容易看错、必须以实际代码为准的细节：文生图 V2 版的模型名是 **`wanx2.1-t2i-plus`**，其中 `t2i` 是 text-to-image（文生图）的缩写，文档里显示的计费单价约为 0.14 元/张，前端展示生成结果时还要留意防盗链与调用频次。选模型名时注意区分 `t2i`（文生图）和 `i2i`（图生图）系列，写错一个字母调用的就是完全不同的服务。

```mermaid
flowchart LR
    A[提示词 prompt] --> B[WanxImageModel.generate]
    B --> C[提交异步生成任务]
    C --> D[百炼服务端渲染]
    D --> E[返回图片 URL]
    E --> F[浏览器访问下载]
```

再看文生图的执行方式：图像生成通常不是一次同步调用就能完成的，而是「提交任务、后台渲染、轮询取结果」的异步流程。好在 `WanxImageModel.generate()` 已经把这整套流程封装成了一个方法调用，开发者拿到手的直接就是结果里的图片 URL。

## 接入姿势的差异：这次不是 Spring Boot 自动装配

前两节的接入走的是 Spring Boot 自动装配：写配置、容器启动、`@Autowired` 注入。而通义万相的演示代码**没有走自动装配路线**，而是直接用 builder 手动构建模型实例。官方文档里万相的接入示例给的就是这种方式，后续自己开发时要注意区分：对话模型可以靠 starter 配置化，图像模型目前以手动构建为主。

两种姿势的取舍可以从工程角度想清楚：自动装配适合「应用启动时就要用、全生命周期复用」的组件，模型客户端正是如此，所以对话模型走 starter；而万相的示例定位是「演示最小可用调用」，手动 builder 让依赖关系一目了然，也方便在同一个方法里按需切换模型名或 Key。如果你决定在业务代码里大量使用文生图，完全可以参照 starter 的做法，自己定义一个 `@Bean WanxImageModel`，享受同样的注入体验：框架没有限制，只是默认没替你做。

## 提示词决定出图质量

调用文生图时，Java 侧的代码只有一行 `generate(...)`，真正的「技术含量」转移到了提示词上。课程演示用了最简单的提示词「美女」，验证链路足够；但生产场景里，一段合格的文生图提示词通常包含四个要素：**主体（画什么）、场景（在哪里）、风格（什么画风）、画质（什么标准）**。举个例子，同样是画一个人物：

```text
简单提示词：美女
完整提示词：一位穿白色汉服的年轻女子，站在春日西湖断桥旁，中国水墨画风格，
高清细腻，柔和晨光，4K 画质
```

两者的差异在生成结果上会非常明显：前者全靠模型自由发挥，结果不可控；后者把关键维度都约束住了，出图稳定可复现。这也解释了为什么百炼模型文档里会花大篇幅展示「提示词效果示意」：对图像生成模型来说，提示词就是它的编程接口。把提示词写成常量或配置文件、随需求热更新，是 Java 工程里常见的落地做法，后面第 5 章讲提示词工程时还会系统展开。

## 完整测试代码

下面是课程工程中的文生图测试方法（来源：课程工程 `src/test/java/org/example/LLMTest.java`），依赖就是前两节已引入的 `langchain4j-community-dashscope`：

```java
package org.example;

import dev.langchain4j.community.model.dashscope.WanxImageModel;
import dev.langchain4j.data.image.Image;
import dev.langchain4j.model.output.Response;
import org.junit.jupiter.api.Test;

public class LLMTest {

    @Test
    public void testDashScopeWanx() {
        WanxImageModel wanxImageModel = WanxImageModel.builder()
                .modelName("wanx2.1-t2i-plus")
                .apiKey("sk-xxxxxxxxxxxxxxxxxxxxxxxx")
                .build();
        Response<Image> response = wanxImageModel.generate("美女");
        System.out.println(response.content().url());
    }
}
```

代码结构和对话模型几乎同构：builder 构建实例、传提示词、拿结果。区别有两处：`modelName` 换成了万相的 `wanx2.1-t2i-plus`；返回值不再是 `String`，而是 `Response<Image>`，需要通过 `response.content().url()` 取出图片地址。API Key 用的是百炼平台上创建的那个（和通义千问共用同一个 Key，因为它们都在百炼平台名下）。运行测试方法，控制台会打印一个图片 URL，浏览器打开就能看到万相根据提示词生成的图片。

对比一下三节的模型调用，会发现一个有趣的规律：对话返回 `String`，图像生成返回 `Response<Image>`，**LangChain4j 的返回类型**是跟着模态走的，但调用入口都统一在「builder 构建 + 一个方法调用」这个形状上。

## 本机实测：无 Key 也能验证链路

我在 maven 容器（`maven:3.9-eclipse-temurin-21`，依赖 `langchain4j-community-dashscope` 1.0.0-beta3）中编译并运行了下面这段验证代码，向百炼的文生图端点发起**真实 HTTP 请求**：

```java
package org.blog;

import dev.langchain4j.community.model.dashscope.WanxImageModel;
import dev.langchain4j.data.image.Image;
import dev.langchain4j.model.output.Response;

public class WanxVerify {
    public static void main(String[] args) {
        WanxImageModel wanxImageModel = WanxImageModel.builder()
                .modelName("wanx2.1-t2i-plus")
                .apiKey("sk-this-key-does-not-exist-0000000000000000")
                .build();
        try {
            Response<Image> response = wanxImageModel.generate("美女");
            System.out.println("IMAGE-URL: " + response.content().url());
        } catch (Exception e) {
            System.out.println("EXPECTED-FAILURE: " + e.getMessage());
        }
    }
}
```

实测输出（真实运行结果）：

```text
EXPECTED-FAILURE: {"statusCode":401,"message":"Invalid API-key provided.","code":"InvalidApiKey","isJson":true,"requestId":"177fbf5b-1efc-9277-bd16-d14d35539698"}
```

这验证了两件事：其一，beta3 依赖中 `WanxImageModel`、`Response<Image>`、`generate()` 这套 API 真实存在且签名正确，代码照抄就能编译通过；其二，请求真实抵达了百炼服务端，鉴权逻辑在图像生成接口上同样生效。配置真实 Key 后，同样的代码即可拿到生成的图片 URL，这一步涉及按张计费（约 0.14 元/张）且本机无有效 Key，未在本机验证。

## 小结

- 百炼平台覆盖多种模态（文本、推理、图片、音频、视频），LangChain4j 为每种模态提供对应的模型类，全部收敛在 `langchain4j-community-dashscope` 一个依赖里。
- 通义万相文生图 V2 的模型名是 `wanx2.1-t2i-plus`，计费约 0.14 元/张；模型名中的 `t2i`/`i2i` 决定文生图还是图生图，不能写错。
- 万相的接入示例走的是 builder 手动构建，不是 Spring Boot 自动装配，这一点与对话模型的 starter 路线不同。
- `WanxImageModel.generate(prompt)` 返回 `Response<Image>`，图片地址在 `response.content().url()` 里；图像生成的异步任务流程已被框架封装。
- 本机实测：beta3 下文生图 API 编译通过、请求真实抵达百炼端点，无 Key 返回 401；生成图片需真实 Key，未在本机验证。
