---
disableNunjucks: true
title: "工具注解三件套：@Tool、@P、@ToolMemoryId 分工实测"
date: 2026-11-24 10:24:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# 工具注解三件套：@Tool、@P、@ToolMemoryId 分工实测

把一个 Java 方法注册成大模型工具，靠的是三个注解的分工协作：`@Tool` 给方法做名片，`@P` 给参数写说明书，`@ToolMemoryId` 开一条模型看不见的旁路。三个注解看似只是「加个说明」，实际各有明确的服务对象：`@Tool` 与 `@P` 的内容会被打包进工具规格发给模型，决定模型能不能选对工具、传对参数；`@ToolMemoryId` 则纯属框架内部约定，模型全程无感。这一讲把三个注解逐个拆开：注解签名以 javap 反编译 beta3 为准，每一个缺省行为都有工具规格（ToolSpecification）级实测佐证。真实大模型的选型表现未在本机验证。

## 注解签名与两类读者

先看 beta3 中三个注解的真实定义（javap 反编译核对，属性与缺省值如下）：

```java
public @interface Tool {
    String name() default "";          // 工具名，缺省回退方法名
    String[] value() default {""};     // 工具描述，支持多行
}

public @interface P {
    String value();                    // 参数描述，无缺省值
    boolean required() default true;   // 是否必填，缺省必填
}

public @interface ToolMemoryId {
    // 标记注解，无属性
}
```

两个容易踩坑的签名细节：其一，`@Tool` 的 `value` 是 **String 数组**而非单字符串，描述可以按行拆开写，框架拼接时以换行连接；其二，`@P` 的 `value` 没有缺省值，不写编译不过，`required` 才是可省的那个。三个注解的产出物分属两类读者：

```mermaid
flowchart LR
    T[@Tool 名字与描述] --> S[工具规格 ToolSpecification 模型可见]
    P[@P 参数描述与必填] --> S
    M[@ToolMemoryId] --> X[执行期旁路 框架专用 模型不可见]
    S --> LLM[大模型按规格点菜]
    X --> EXEC[本地执行时框架填值]
```

理解了「谁看得到、谁看不到」，三个注解的行为差异就全部可以推演了，下面逐个实测验证。

## @Tool：名字是回退的，描述是选型的关键

课程源码 `CalculatorTools` 的写法是 `@Tool(name = "sum", value = "加法计算")`。两个属性都不提供会怎样？实测一个只打 `@Tool` 的静态方法 `add`（`@Tool` 同样支持静态方法，实测可正常执行）：

```text
TOOL-SPEC: name=add | description=null | parameters=JsonObjectSchema {description = null, properties = {a=JsonNumberSchema {description = "加数1" }, b=JsonNumberSchema {description = null }}, required = [a, b]}
```

`name` 缺省时自动回退为方法名 `add`，这意味着方法命名本身就是工具命名，起名 `add` 还是 `addTwoNumbers`，模型看到的名字随之改变。`description` 缺省时为 `null`，规格里只剩一个光秃秃的方法名。而 `value` 按数组写多行描述时，实测拼接为换行分隔的单条描述：

```java
@Tool(name = "multiply", value = {"乘法计算", "返回两数的乘积"})
double mul(@ToolMemoryId int memoryId,
           @P(value = "乘数1", required = false) double a,
           @P(value = "乘数2") double b) {
    System.out.println("[本地工具] multiply 调用: memoryId=" + memoryId + ", a=" + a + ", b=" + b);
    return a * b;
}
```

```text
TOOL-SPEC: name=multiply | description=乘法计算
返回两数的乘积 | parameters=JsonObjectSchema {properties = {a=JsonNumberSchema {description = "乘数1" }, b=JsonNumberSchema {description = "乘数2" }}, required = [b]}
```

名字与描述是模型选工具的全部依据：工具少时名字能猜个八九不离十，工具一多（查询订单、查库存、发短信、算运费……），描述就是模型的「菜单菜谱」。讲师反复强调的「命名很关键」落到工程上就是一句话：`@Tool` 的 value 别偷懒，把它当成给模型的接口文档来写。

## @P：参数说明书与必填清单

`@P` 的两个属性走向同一份规格的两个位置：`value` 进入对应参数的 `description` 字段，`required` 决定参数是否进入规格的 `required` 列表。上面两段实测已经给出全部缺省行为——`add` 的参数 `a` 加了 `@P(value = "加数1")`，规格里 `a` 带上了中文说明；参数 `b` 什么都不加，说明为 `null` 但**依然出现在参数列表里**，且因 `required` 缺省为 true 而被列入 `required = [a, b]`。`mul` 那边把 `a` 显式声明为 `required = false`，实测规格的必填列表立刻收窄为 `required = [b]`，但注意 `a` 仍在参数清单中，只是模型可以不传它。

这里有个设计上的分寸要拿捏：`required = false` 不等于「参数可有可无就别声明了」。可选参数依然占据模型的一份注意力，非必要不加参数；而加了参数就应配上 `@P` 说明，让模型知道「传什么、什么时候传」。实测中无说明的参数 `b` 在规格里是 `JsonNumberSchema {description = null}`，模型对它的理解只能靠参数名瞎猜，这正是不该省略 `@P` 的理由。写说明还有质量高低之分：`"加数1"`、`"加数2"` 这类位置型描述只告诉模型「第几个参数」，模型仍要靠猜判断该传什么；换成语义型描述如「订单总金额（元）」、「优惠折扣比例（0 到 1 的小数）」，模型不需要看业务代码就能正确取值。描述语言也建议与业务语言一致——面向中文用户的应用直接用中文写描述，模型在中文语境下对齐语义更自然。

## @ToolMemoryId：模型看不见的旁路

最特殊的是 `@ToolMemoryId`：一个没有任何属性的标记注解，打在工具方法的参数上。它的双重身份在两份输出里泾渭分明。**规格侧，它不存在**：`mul` 的参数列表里只有 `a`、`b`，`memoryId` 没有出现在任何 JSON schema 中，模型根本不知道这个参数的存在；**执行侧，它被填满**：调用 `assistant.chat(1, ...)` 发起请求，实测工具方法收到的 `memoryId` 正是接口方法上传入的会话标识 `1`（6-1 与 6-2 的实测输出 `[本地工具] 加法调用: memoryId=1` 均可佐证）。

这个旁路的用途完全在业务侧：同一个工具被多个会话共用时，本地逻辑常常需要知道「现在是谁在用」，按会话限流、按用户隔离数据源、把会话上下文注入工具查询条件，都靠这个不占模型注意力的参数。没有它，你就得把这些信息编码进工具参数让模型转述，既浪费 token 又不可靠。

## 三件套协作：一次注册的全貌

把三个注解的产出拼在一起，一次工具注册的完整链路是这样的：`@Tool` 提供名字与描述、`@P` 提供参数说明与必填标记，两者合成 `ToolSpecification` 随每轮请求发给模型（6-2 已实测每轮随行）；模型按规格点菜返回 `ToolExecutionRequest`；框架用 `DefaultToolExecutor` 把 JSON 参数按方法签名转换后反射执行，`@ToolMemoryId` 参数在此时由框架直接填入会话标识。验证上述全部行为的完整工程只需一个依赖 `dev.langchain4j:langchain4j:1.0.0-beta3`，编译开关建议加上 `maven.compiler.parameters=true`（否则参数名退化为 `arg1`/`arg2`，见 6-1 的实测）。

## 小结

- `@Tool`：`name` 缺省回退方法名；`value` 是 String 数组，多行描述实测以换行拼接进规格；描述是模型选工具的依据，不可省略。
- `@P`：`value` 无缺省值必填；`required` 缺省 true，显式 `false` 时实测规格 `required` 列表收窄但参数仍在清单中；无 `@P` 的参数说明为 `null`，模型只能靠名字猜。
- `@ToolMemoryId`：标记注解，规格里不存在（模型不可见），执行时由框架填入会话标识（实测 `memoryId=1` 准确抵达），是按会话注入业务逻辑的正规通道。
- `@Tool` 对静态方法同样有效，实测可注册可执行。
- 三个注解的本质分工：前两个面向模型（写进规格），第三个面向框架（留在执行期）——理解「谁看得到」就能推演出全部行为。
