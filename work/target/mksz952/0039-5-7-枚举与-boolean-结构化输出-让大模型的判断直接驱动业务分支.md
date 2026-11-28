---
disableNunjucks: true
title: "枚举与 boolean 结构化输出：让大模型的判断直接驱动业务分支"
date: 2026-11-24 10:16:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# 枚举与 boolean 结构化输出：让大模型的判断直接驱动业务分支

情感分析是业务系统里最典型的「判断型」需求：一条用户评价进来，客服系统要判断这是好评还是差评，差评要自动触发预警；评论运营要给评价打上类型标签，再按标签分流。这些场景要的不是「一段话」，而是一个能直接写进 `if` 和 `switch` 的值。上一篇全景看过 AiServices 结构化输出支持的返回类型，这里聚焦其中的判断型双雄：`boolean` 与枚举，看框架如何用提示词约束模型、解析层有哪些容错能力、回答越界时如何兜底。全部指令原文与解析行为都来自真实 LangChain4j 1.0.0-beta3 依赖的容器实测，模型侧回答由受控假模型脚本化提供，真实大模型的对话输出未在本机验证。

## 场景：一条评价进来，业务要的是「类型」

课程源码在 `NumberPrompt` 接口里定义了两个判断型方法（源码中方法名为 `classifyReivew`，属笔误，此处已规范为 `classifyReview`）：

```java
@AiService(wiringMode = EXPLICIT, chatModel = "qwenChatModel", chatMemory = "chatMemory")
public interface NumberPrompt {

    //这款手机拍照效果很棒，电池续航也不错
    @UserMessage("{{it}}是否为好评？")
    boolean isPositiveReview(String review);

    //这款耳机音质一般，但是佩戴还不错
    @UserMessage("分析{{it}}的评价类型")
    ReviewType classifyReview(String review);

    enum ReviewType {
        POSITIVE, // 好评
        NEGATIVE, // 差评
        MIXED,    // 既有优点又有缺点
        NEUTRAL   // 无明确态度
    }
}
```

两个方法的形态完全一致：`@UserMessage` 描述任务，返回类型分别声明为 `boolean` 和自定义枚举 `ReviewType`。枚举的四个值对应评价的四种归宿：明确好评、明确差评、有褒有贬、态度不明。`ReviewType` 直接定义在接口内部，调用方以 `NumberPrompt.ReviewType` 这样的嵌套形式引用，类型与使用它的方法就近放在一起，语义一目了然。整个调用链路是这样的：

```mermaid
flowchart LR
    A[用户评价文本] --> B[classifyReview 方法调用]
    B --> C[框架拼装提示词并追加枚举格式指令]
    C --> D[大模型返回一个枚举常量名]
    D --> E[框架解析成 ReviewType]
    E --> F[业务代码 switch 分流]
```

关键差别在最后一环：`classifyReview` 返回的不是字符串而是 `ReviewType`，业务代码里 `switch (type)` 直接可用，不需要再做任何字符串比对或转换。

选型上有个朴素的规则：**二分类用 `boolean`，多分类用枚举**。「是不是好评」只有两个答案，`boolean` 最贴切；而评价类型天然有四种以上归宿，用枚举才不会丢信息。另一个常被问到的问题是分类以后会不会扩展（比如将来要加「疑似刷单」标签）。如果有可能扩展，一开始就用枚举：给枚举加一个常量，格式指令自动多一行候选，业务侧编译器还会提醒你把 `switch` 补上对应分支，提示词、解析、业务三处同步演进，这是 `String` 返回值永远做不到的。

## 框架实际发出的两条指令

还是那个问题：框架怎么让「自由发挥」的大模型只回一个词？答案写在请求里。用受控假模型捕获框架实际发出的提示词（beta3 实测输出）：

```text
===== CASE 1: enum 正常路径 =====
PROMPT>>>
分析这款耳机音质一般，但是佩戴还不错的评价类型
You must answer strictly with one of these enums:
POSITIVE
NEGATIVE
MIXED
NEUTRAL
<<<
>> classifyReview -> MIXED
```

```text
===== CASE 2: boolean 正常路径 =====
PROMPT>>>
这款手机拍照效果很棒，电池续航也不错是否为好评？
You must answer strictly in the following format: one of [true, false]
<<<
>> isPositiveReview -> true
```

两条指令的形态不一样：枚举是「逐行列出候选值」（`one of these enums:`），布尔是「限定二选一」（`one of [true, false]`）。候选列表由框架反射枚举类自动生成，你加一个枚举值，指令就多一行，提示词与代码永远同步。

这里有一个容易被忽略的细节：**源码里的 `// 好评` 注释不会进入提示词**。上面捕获的指令里只有四个常量名，没有任何中文说明——注释是写给人看的，模型看不见。想让模型理解 `MIXED` 到底指什么，正确做法是在枚举常量上标注 `@Description`（beta3 位于 `dev.langchain4j.model.output.structured`）。实测效果：

```java
enum Sentiment {
    @Description("好评，用户表达满意或推荐")
    POSITIVE,
    @Description("差评，用户表达不满或投诉")
    NEGATIVE,
    @Description("既有优点又有缺点")
    MIXED
}
```

```text
PROMPT>>>
分析用了三天就坏了，客服也不理人的情感倾向
You must answer strictly with one of these enums:
POSITIVE - 好评，用户表达满意或推荐
NEGATIVE - 差评，用户表达不满或投诉
MIXED - 既有优点又有缺点
<<<
>> classify -> NEGATIVE
```

每个常量名后面挂上了说明文字，候选列表从「四个陌生单词」变成了「带释义的选项清单」，模型判断的依据立刻充分了。业务语义复杂的枚举，这一步值得做。

## 解析层比想象中宽容：七组边界实测

模型不总守规矩：回答里带大小写变化、多套一层括号，甚至干脆回一个列表外的值，都时有发生。beta3 的解析层对哪些情况兜得住、哪些情况兜不住，逐一实测（假模型按脚本返回指定文本，框架解析路径全部为真实执行）：

```text
===== CASE 3: boolean 返回大写 TRUE =====
>> isPositiveReview(TRUE) -> true

===== CASE 4: enum 返回列表外的 UNKNOWN =====
>> classifyReview(UNKNOWN) threw dev.langchain4j.service.output.OutputParsingException: Failed to parse "UNKNOWN" into org.example.EnumBoolDemo$ReviewAnalyzer$ReviewType

===== CASE 5: enum 返回小写 mixed =====
>> classifyReview(mixed) -> MIXED

===== CASE 6: enum 返回带方括号 [MIXED] =====
>> classifyReview([MIXED]) -> MIXED

===== CASE 7: enum 返回 JSON 字符串 "NEGATIVE" =====
>> classifyReview(quoted) threw dev.langchain4j.service.output.OutputParsingException: Failed to parse ""NEGATIVE"" into org.example.EnumBoolDemo$ReviewAnalyzer$ReviewType
```

汇总成表：

| 模型返回 | 解析结果 | 说明 |
|---|---|---|
| `true` / `TRUE` | `true` | 布尔解析先 trim 再忽略大小写比较 |
| `MIXED` / `mixed` | `MIXED` | 枚举解析遍历常量名，忽略大小写匹配 |
| `[MIXED]` | `MIXED` | 自动剥掉首尾方括号 |
| `"NEGATIVE"`（带引号） | 抛异常 | 引号不会自动剥离 |
| `UNKNOWN`（列表外） | 抛异常 | 唯一出路是 `OutputParsingException` |

反编译 beta3 的 `BooleanOutputParser` 与 `EnumOutputParser` 字节码可以确认这套行为的实现：布尔解析对 trim 后的文本做 `equalsIgnoreCase("true")` / `equalsIgnoreCase("false")` 判断，两个都不匹配才抛 `OutputParsingException`；枚举解析先剥括号，再遍历所有枚举常量做忽略大小写的名称匹配，全部不命中才抛异常。宽容归宽容，底线是明确的：回答必须在候选集合之内（忽略大小写与括号装饰后），否则直接抛 `OutputParsingException`，绝不会给你一个 `null` 或错误的值。

生产实践因此有三条务实建议。其一，枚举里永远留一个「兜底值」（如 `NEUTRAL`），让模型在拿不准时有一个合法选项可选，降低越界概率；其二，语义含糊的常量加 `@Description`，把判断标准写进提示词；其三，调用侧用 `try-catch` 接住 `OutputParsingException` 走人工兜底流程，把它当作业务异常而非程序崩溃处理。

## 从返回值到业务分支

判断型返回值的归宿是业务分支。一个最小可运行的闭环示例（复用上面的接口，展示消费侧写法）：

```java
public static void route(String review) {
    ReviewAnalyzer analyzer = AiServices.builder(ReviewAnalyzer.class)
            .chatLanguageModel(model)
            .build();

    ReviewAnalyzer.ReviewType type = analyzer.classifyReview(review);
    switch (type) {
        case POSITIVE:
            System.out.println("好评：进入精选评价池");
            break;
        case NEGATIVE:
            System.out.println("差评：触发客服预警工单");
            break;
        case MIXED:
            System.out.println("中评：转产品改进归集");
            break;
        case NEUTRAL:
        default:
            System.out.println("无明确态度：仅存档");
    }
}
```

差评预警、评价打标、评论分发，这类「模型判断 + 规则路由」的组合是判断型输出最典型的落地形态。验证这些行为的完整工程代码（受控假模型 + 七组用例）如下，可直接复现：

```java
static class CannedModel implements ChatLanguageModel {
    String reply;
    String lastPrompt;

    @Override
    public ChatResponse chat(ChatRequest request) {
        StringBuilder sb = new StringBuilder();
        for (ChatMessage m : request.messages()) {
            if (m.type() == ChatMessageType.USER) {
                sb.append(((dev.langchain4j.data.message.UserMessage) m).singleText());
            }
        }
        lastPrompt = sb.toString();
        return ChatResponse.builder().aiMessage(AiMessage.from(reply)).build();
    }
}

public static void main(String[] args) {
    CannedModel model = new CannedModel();
    ReviewAnalyzer analyzer = AiServices.builder(ReviewAnalyzer.class)
            .chatLanguageModel(model)
            .build();

    model.reply = "MIXED";                                   // CASE 1 枚举正常路径
    System.out.println(analyzer.classifyReview("这款耳机音质一般，但是佩戴还不错"));
    model.reply = "true";                                    // CASE 2 布尔正常路径
    System.out.println(analyzer.isPositiveReview("这款手机拍照效果很棒，电池续航也不错"));
    model.reply = "TRUE";                                    // CASE 3 大写
    System.out.println(analyzer.isPositiveReview("这款手机拍照效果很棒"));
    model.reply = "UNKNOWN";                                 // CASE 4 列表外
    try { analyzer.classifyReview("随便说说"); }
    catch (Exception e) { System.out.println(e.getClass().getName() + ": " + e.getMessage()); }
    model.reply = "mixed";                                   // CASE 5 小写
    System.out.println(analyzer.classifyReview("这款耳机音质一般"));
    model.reply = "[MIXED]";                                 // CASE 6 带括号
    System.out.println(analyzer.classifyReview("这款耳机音质一般"));
    model.reply = "\"NEGATIVE\"";                            // CASE 7 带引号
    try { analyzer.classifyReview("用了三天就坏了"); }
    catch (Exception e) { System.out.println(e.getClass().getName() + ": " + e.getMessage()); }
}
```

`ReviewAnalyzer` 接口即第一节的两个方法，环境只需 JDK 17+ 与 `dev.langchain4j:langchain4j:1.0.0-beta3` 一个依赖；假模型把请求原文存进 `lastPrompt` 供比对，按脚本返回 `reply`。运行输出的七行结果与上文捕获完全一致。

## 小结

- 判断型结构化输出只有两种形态：`boolean`（二选一）与枚举（N 选一），框架对它们的格式指令分别是 `one of [true, false]` 与逐行列出的 `one of these enums:`，候选列表随枚举定义自动增减。
- 源码注释不会进入提示词；想给枚举常量补业务语义，用 `@Description` 注解，实测它以 `常量名 - 说明` 的形态写进指令。
- 解析层容错实测五容两拒：忽略大小写、剥括号、trim 都兜得住；列表外的值与带引号的值会抛 `OutputParsingException`，不会静默返回错误结果。
- 工程实践三件套：枚举留 `NEUTRAL` 兜底值、常量加 `@Description`、调用侧捕获解析异常走人工兜底。
- 判断型输出的价值在于「模型出判断，代码走分支」：`switch` 接住类型，预警、打标、分流全自动。
