# 结构化输出：让方法返回 int、对象和枚举，而不是一段话

到目前为止，AiService 的所有方法返回的都是 `String`——但业务代码要的往往不是一段话，而是能直接参与运算的数字、能入库的对象、能走分支的布尔值。这一讲讲 LangChain4j 的**结构化输出（Structured Output）**：把接口方法的返回类型从 `String` 换成 `int`、自定义对象、`boolean`、枚举，框架自动"指挥"模型按格式回答，并替你解析成强类型。本讲用真实 beta3 依赖 + 受控假模型做了五种返回类型的全链路实测，连框架追加给提示词的格式指令原文都抓了出来。

## AiServices 支持哪些返回类型

课程给出的清单相当宽：`String` 字符串；`boolean`、`byte`、`short`、`int`、`long`、`float`、`double` 基本类型及对应包装类型；`Date`、`LocalDate`、`LocalTime`、`LocalDateTime` 时间类型；`List<String>`、`Set<String>` 集合类型；枚举；自定义 POJO；`Result<T>`（带 token 用量等元数据的封装）；以及模型原始回复 `AiMessage`。方法返回类型写什么，框架就负责把模型的回答解析成什么。

这些类型按用途可以归成四类：**算数型**（各种数字类型，从文本里抽数字直接参与计算）、**判断型**（`boolean` 与枚举，让回答直接驱动 if/else 与 switch 分支）、**载体型**（POJO 与集合，抽取结果直接映射成实体入库）、**诊断型**（`AiMessage` 与 `Result<T>`，需要拿到完整消息体或 token 消耗时才用）。本章实测覆盖了其中最有代表性的五种，其余类型的指令形态大同小异。

课程源码 `NumberPrompt.java` 定义了一组典型的抽取方法（本文实测取其五种）：

```java
public interface NumberPrompt {

    @UserMessage("extract a number from {{it}}")
    int extractInt(String text);

    @UserMessage("extract a long number from {{it}}")
    Long extractLong(String text);

    @UserMessage("extract information about a person from {{it}}")
    Person extractPerson(String text);

    @UserMessage("{{it}} 是否为好评？")
    boolean isPositiveReview(String review);

    @UserMessage("分析 {{it}} 的评价类型")
    ReviewType classifyReview(String review);

    enum ReviewType { POSITIVE, NEGATIVE, MIXED, NEUTRAL }
}
```

## 机制：框架自动追加格式指令

结构化输出不是魔法，它由两半组成：**请求侧追加格式指令，响应侧解析成类型**。整个闭环可以用一张图说清：

```mermaid
flowchart LR
    M[方法返回类型声明 int POJO boolean 枚举] --> I[框架追加格式指令到提示词]
    I --> LLM[大模型按指令格式回答]
    LLM --> P[框架解析回答]
    P --> R[强类型返回值]
```

用返回固定内容的受控假模型实测，框架实际发出的提示词原文是这样的（真实实测输出）：

```text
---- 第1次请求 ----
USER: extract a number from 我这个月赚了1800块钱
You must answer strictly in the following format: integer number
>> extractInt -> 1800
```

返回类型声明为 `int`，框架就在用户提示词后面追加了一句指令——"You must answer strictly in the following format: integer number"（必须严格按整数格式回答）。模型（这里是假模型）按约定返回 `1800`，框架再把它解析成 `int`。也就是说，**所谓"结构化输出"，本质是框架替你把格式要求写进提示词、再把回答解析回类型**——这两件事手工做都很琐碎，框架一行声明全包了。

一个工程上的提醒：这套机制依赖模型"听话"。假模型演示里我们让模型严格配合了格式要求；真实模型偶尔会跑偏（比如在 JSON 外面多包一句客气话），一旦回答不符合格式，解析环节就会失败。生产实践中通常配合较低的 temperature（让回答更守规矩）、明确的字段说明（下一节的 `@Description`）一起使用，把格式偏离的概率压到最低。

## @Description：把字段说明写进提示词

返回自定义对象时，框架会生成一段 JSON 格式指令，而这段指令的内容直接来自字段上的 `@Description` 注解。`Person` 类（beta3 实测有效的写法）：

```java
import dev.langchain4j.model.output.structured.Description;

public static class Person {

    @Description("用户的姓名")
    private String name;

    @Description("用户的年龄")
    private int age;
    // 构造器与 getter/setter 省略
}
```

`extractPerson` 的实际请求里，指令长这样（真实实测输出）：

```text
USER: extract information about a person from 这个人的姓名是张三，年龄为38
You must answer strictly in the following JSON format: {
"name": (用户的姓名; type: string),
"age": (用户的年龄; type: integer)
}
>> extractPerson -> Person{name='张三', age=38}  name=张三  age=38
```

看这段指令的两个细节：**其一**，每个字段都带着中文说明与类型标注——这正是 `@Description("用户的姓名")` 被注入提示词的效果，模型照着说明把"张三"填进 `name`、把 38 填进 `age`；**其二**，`age` 的类型标注是 `integer`，字段声明是 `int`，框架解析时自动完成转换。

值得想一下为什么需要字段说明：模型并不认识你的 `Person` 类，`name` 这个字段名对它来说只是一个英文单词——"是姓名还是昵称？年龄填虚岁还是周岁？"说明写得越清楚，抽取越精确。`@Description` 就是给字段"写说明书"的正规途径，说明随字段声明走，改字段时顺手改说明，提示词与代码永远不会脱节。

两个版本相关的坑必须提醒。课程源码里 `Person.java` 导入的是 `jdk.jfr.Description`——那是 JDK 自带的 JFR 注解，与 LangChain4j 无关，等于字段说明没生效；此外旧版本教程常写的 `dev.langchain4j.model.input.structured.Description` 在 beta3 中也已不存在（javap 反编译确认）。**beta3 的正确位置是 `dev.langchain4j.model.output.structured.Description`**（位于 langchain4j-core），import 写错包名，字段说明就会静默失效——提示词里不再出现你的字段说明，模型只能猜。

## 五种返回类型实测总览

同一套机制下五种返回类型的完整实测（假模型按约定返回文本/JSON，框架解析）：

```text
---- 第2次请求 ----
USER: extract a long number from 我这个月赚了1800块钱
You must answer strictly in the following format: integer number
>> extractLong -> 1800

---- 第4次请求 ----
USER: 这款手机拍照效果很棒，电池续航也不错 是否为好评？
You must answer strictly in the following format: one of [true, false]
>> isPositiveReview -> true

---- 第5次请求 ----
USER: 分析 这款耳机音质一般，但是佩戴还不错 的评价类型
You must answer strictly with one of these enums:
POSITIVE
NEGATIVE
MIXED
NEUTRAL
>> classifyReview -> POSITIVE
```

汇总成一张类型与指令的对照表（全部真实实测）：

| 返回类型 | 框架追加的格式指令 | 实测返回 |
|---|---|---|
| `int` / `Long` | `You must answer strictly in the following format: integer number` | `1800` |
| 自定义 POJO | JSON 格式指令（含 `@Description` 字段说明与类型标注） | `Person{name='张三', age=38}` |
| `boolean` | `one of [true, false]` | `true` |
| 枚举 | `one of these enums:` + 枚举值列表 | `POSITIVE` |

这套机制的适用场景立竿见影：情感分析返回 `boolean` 或枚举（直接走分支逻辑）、信息抽取返回 POJO（直接入库）、数字抽取返回数值类型（直接参与计算）。**业务代码从此不再出现"从回答字符串里抠数字"的脏代码**。对照第 3 章的那张时序图，唯一的升级发生在最后一环——代理不再把模型的回答直接当 String 返回，而是先按方法签名解析成声明类型，"调用接口方法"与"拿到业务数据"之间的最后一公里被打通了。

## 小结

- AiServices 支持宽泛的返回类型：基本类型与包装类、时间类型、集合、枚举、自定义 POJO、`Result<T>`、`AiMessage`。
- 结构化输出的机制 = 请求侧自动追加格式指令 + 响应侧解析成声明类型；实测指令原文 `You must answer strictly in the following format: ...` 会紧跟在用户提示词之后。
- `@Description`（beta3 位于 `dev.langchain4j.model.output.structured`）的字段说明会被写进 JSON 格式指令，实测指令中出现 `"(用户的姓名; type: string)"` 这样的字段标注；import 错包（如课程源码误导入的 `jdk.jfr.Description`）会让字段说明静默失效。
- 五种类型实测全部通过：`int`/`Long` 返回 `1800`，`Person` 对象字段精确填充，`boolean` 返回 `true`，枚举返回 `POSITIVE`。
- 结构化输出与本章的提示词模板是天然搭档：输入侧用 `@UserMessage`/`@V` 拼装，输出侧用返回类型声明约束——一进一出都收敛在接口签名里。
