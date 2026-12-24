---
disableNunjucks: true
title: "LangChain4j 支持哪些大模型接入：评测榜单与 API 演进"
date: 2026-11-24 09:26:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# LangChain4j 支持哪些大模型接入：评测榜单与 API 演进

接入模型之前要回答两个选型问题：市面上模型这么多，**选哪个**？以及 LangChain4j **能接哪些**？这一课给出两把尺子：前者用 SuperCLUE 中文评测基准（按业务场景挑专项分数），后者用官方接入清单（认识 LanguageModel 与 ChatModel 两代 API）。此外还用真实依赖做了一次反射实测，验证「API 演进」论断在课程所用版本里的真实状态，结论和文档说法有点不一样。

## 选型的第一手依据：SuperCLUE 中文评测基准

SuperCLUE（`superclueai.com`）是中文通用大模型综合性评测基准，2023 年 5 月推出。它对市面上的常见大模型做十余项基础能力评测（语义理解、逻辑推理、代码生成等），并覆盖数学、物理、成语、诗歌等专项；作为中文领域的权威评测社区，其结果被学界与产业界广泛引用。总排行榜上汇集了 OpenAI、深度求索、Anthropic、阿里巴巴、Google、腾讯、360、百度等各家机构的模型：o3-mini、DeepSeek-R1、DeepSeek-V3、Claude 3.7 Sonnet、GPT-4.5-Preview、QwQ-32B、Gemini-2.0-Pro-Exp、腾讯混元 hunyuan-turbos、ChatGPT-4o-latest 等（以课程引用的 2025 年 3 月榜单为准）。

**排行榜的正确用法**：先看总分建立整体印象，再按你的业务场景看专项维度。几个当时的读数示例：o3-mini(high) 在数学推理维度拿到约 94 分（同维度 DeepSeek-R1 为 85.96），代码生成维度也有 88.78 的读数；GPT-4.5-Preview 在代码生成维度 79.18、智能体 Agent 维度 71.88（同维度 Claude 3.7 Sonnet 为 56.62）；DeepSeek 在 Agent 场景的表现同样不错。做智能体就盯「智能体 Agent」列，做数学/代码场景就盯对应列：榜单的意义不是「谁最强」，而是「谁在你的场景最强」。

为什么中文场景要专门看中文榜单？因为通用国际榜单（如 MMLU 系列）以英文题为主，而中文有其独特难点：成语、诗歌、文言色彩的表达、中文语境下的逻辑推理，这些恰恰是 SuperCLUE 的专项评测覆盖的部分。你的应用是中文用户在用，那中文榜单的分数就比国际榜单更接近真实体验。分数之外还有几条现实约束要一起权衡：调用成本、网络延迟、合规要求（国内业务优先选已备案的国内模型）、能否私有化部署，以及上下文长度与单价的关系，长上下文场景不看这两项，账单很容易失控。整个选型工作流可以画成一条线：

```mermaid
graph LR
    A["明确业务场景<br/>如智能体/数学/代码"] --> B["打开 SuperCLUE 总排行榜"]
    B --> C["按专项维度横向对比分数"]
    C --> D["选定候选模型"]
    D --> E["套用接入公式<br/>baseUrl+apiKey+modelName 接入"]
    E --> F["小样本实测验证<br/>榜单分数只是参考"]
```

最后一步尤其重要：榜单分数是统计意义的，你的真实语料、真实提示词下的表现才是最终标准，上榜模型接进来先跑小样本，再决定是否转正。另外模型迭代很快，榜单读数会过时，动手选型前记得去官网看实时榜单。

## LangChain4j 的两代 API：LanguageModel 与 ChatModel

官方文档在「Chat and Language Models」页（low-level API 教程）给出了明确的 API 演进说明：

- **LanguageModel（旧）**：输入一个 `String`、输出一个 `String`，最朴素的文本进文本出，已被标记为不推荐继续使用的旧接口；
- **ChatModel（推荐）**：输入多条 `ChatMessage`、输出一个 `AiMessage`，多消息结构天然支撑多轮对话与多模态输入（图片、音频等），是当前推荐的接口。

这次换代的实质是消息结构：裸字符串里只有一段文本，模型分不清哪句话是谁说的；`ChatMessage` 每条自带角色信息，多轮上下文、系统人设、图片音频都挂在这个结构上，后面章节的消息类型与聊天记忆也都是围绕它展开的。

这套论断在课程所用版本（langchain4j-open-ai 1.0.0-beta3）里的真实状态，我用反射实测验证了一下，检查相关类的存在性与 @Deprecated 标记（Docker 容器内以真实 Maven 依赖运行）：

```java
String[] names = {
        "dev.langchain4j.model.language.LanguageModel",
        "dev.langchain4j.model.chat.ChatLanguageModel",
        "dev.langchain4j.model.chat.ChatModel",
        "dev.langchain4j.model.openai.OpenAiChatModel"
};
for (String n : names) {
    try {
        Class<?> c = Class.forName(n);
        System.out.println(n + " -> exists, @Deprecated="
                + c.isAnnotationPresent(Deprecated.class));
    } catch (ClassNotFoundException e) {
        System.out.println(n + " -> NOT FOUND");
    }
}
```

真实输出：

```text
dev.langchain4j.model.language.LanguageModel -> 存在, @Deprecated=false
dev.langchain4j.model.chat.ChatLanguageModel -> 存在, @Deprecated=false
dev.langchain4j.model.chat.ChatModel -> 不存在
dev.langchain4j.model.openai.OpenAiChatModel -> 存在, @Deprecated=false
runtime jar: file:/root/.m2/repository/dev/langchain4j/langchain4j-open-ai/1.0.0-beta3/langchain4j-open-ai-1.0.0-beta3.jar
```

三点解读：其一，beta3 里 `ChatModel` 这个类名**尚不存在**：「ChatModel」作为正式接口名是 1.0.0 正式版才引入的（更名自 `ChatLanguageModel`），课程时代文档里说的「ChatModel」是概念层面的推荐方向，代码里对应的类是 `ChatLanguageModel`；其二，beta3 中 `LanguageModel` 与 `ChatLanguageModel` 都未打 `@Deprecated` 注解，废弃是文档口径先于代码标记；其三，这解释了课程代码里 `OpenAiChatModel.chat(String)` 的用法，beta3 的聊天模型接口保留了字符串便捷方法，与文档「推荐用消息结构」并不矛盾。跨版本写代码时，**先反射探一下类名**，比照抄文档更可靠。

## DeepSeek 为什么不在专列里

官方接入清单（Integrations 页）覆盖面很广：Ollama、OpenAI、阿里 DashScope、百度千帆、智谱、Google 等，「你能想得到的」基本都在。有同学会问：为什么没看到 DeepSeek？因为它**基于 OpenAI 标准**：只要集成了 OpenAI 适配器，DeepSeek 就已经能接进来了，接入方式与 OpenAI 完全一致。回到接入公式 `baseUrl + apiKey + modelName`：换成 DeepSeek 时只改这三个值，这正是第 1-8 篇「统一 API」与第 2-3 篇「starter 自动装配」叠加后的效果。这条「OpenAI 兼容」的路子后文还会反复出现：百炼上的 DeepSeek、各类兼容端点，走的都是同一个公式，差别只在三个值的取值。

## 小结

- 选模型的尺子是 SuperCLUE 这类评测基准：先总分、再按业务场景读专项列，榜单回答的是「谁在你的场景最强」；
- LangChain4j 的 API 在演进：LanguageModel（String 进 String 出，旧）→ ChatModel（多消息进出、支持多模态，推荐）；beta3 代码里对应类是 `ChatLanguageModel`，`ChatModel` 类名要到 1.0.0 正式版才出现（反射实测确认）；
- 接入清单很全（Ollama、OpenAI、DashScope、千帆、智谱、Google 等），DeepSeek 走 OpenAI 标准无需专列；
- 下一课实战：把 DeepSeek 真正接进工程。
