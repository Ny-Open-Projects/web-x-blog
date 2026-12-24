# 函数调用入门：大模型只出指令，Java 负责执行

问大模型"123+321等于多少"，它有时能答对，问"计算 38.7 乘 17.3 再加 256 的平方根"，它就可能一本正经地算错——语言模型天生不擅长精确计算，更摸不到你的数据库、邮件服务和智能家居。函数调用（Function Calling，LangChain4j 里叫 Tools）就是补齐这块短板的机制：把 Java 方法登记成模型的"工具"，模型看懂问题后指名要调哪个函数、传什么参数，真正的执行由你的 Java 代码完成，算完把结果递回给模型组织成最终回答。理解这套机制要先记住一个关键事实：**大模型本身不执行函数，它只负责"出指令"——调谁、怎么调，全是开发者在代码里定义好的**。本讲把接入三步曲和一次调用背后的两轮请求逐帧拆开，全部流程在真实 LangChain4j 1.0.0-beta3 依赖下实测（模型侧由脚本化假模型回放，保证工具清单与执行链路真实可复现），真实大模型的最终话术未在本机验证。

## 两轮请求，一次闭环

函数调用的完整闭环不是"一问一答"，而是"一问、两答、中间夹一次本地执行"：

```mermaid
sequenceDiagram
    participant U as 用户
    participant A as AiService 框架
    participant L as 大模型
    participant T as 本地 Java 工具
    U->>A: 123+321等于多少
    A->>L: 问题 + 工具清单 sum
    L-->>A: 工具调用请求 name=sum a=123 b=321
    A->>T: 反射执行 sum(123, 321)
    T-->>A: 返回 444.0
    A->>L: 历史对话 + 工具结果 444.0
    L-->>U: 123+321等于444
```

模型第一次收到问题时，同时收到一份"工具清单"——每个工具的名字、用途、参数说明。它判断这个问题需要计算，于是不再直接回答，而是返回一条结构化的调用请求；框架解析这条请求，用反射调用真正的本地方法，拿到返回值后把它作为"工具结果消息"追加进对话历史，再发起第二次模型请求。模型这一次拿着 444.0 这个准确数字，才能说出正确的最终回答。**准确性来自你的代码，语言组织能力来自模型——分工就是这么切开的。**

## 三步接入：工具类、AiService、测试

第一步，定义工具类。课程源码在 `CalculatorTools` 上用一个 `@Tool` 注解把普通方法登记为模型可用的工具：

```java
@Component
public class CalculatorTools {

    @Tool(name = "sum", value = "加法计算")
    double sum(@ToolMemoryId int memoryId,
               @P(value = "加数1", required = true) double a,
               @P(value = "加数2", required = true) double b) {
        System.out.println(memoryId);
        System.out.println("加法调用");
        return a + b;
    }
}
```

（源码中参数名 `memoeryId` 为笔误，已规范为 `memoryId`。）三个注解各司其职：`@Tool(name, value)` 给方法起名并写明用途——这段描述是模型选工具的唯一依据，要像写广告词一样让它自解释；`@P` 描述每个参数的含义与是否必填，随参数规格一起发给模型；`@ToolMemoryId` 是个"旁路"参数，框架会把当前会话的 memoryId 填进来，模型看不到它，本地代码却可以用它做按会话隔离的逻辑。`@Tool` 既可以修饰实例方法也可以修饰静态方法；类上打 `@Component` 是为了让 Spring 管理它，供下一步按 Bean 名引用。

第二步，把工具挂到 AiService 上。课程源码 `AssistantTools` 用 Spring 集成的 `@AiService` 注解一次性接好三样东西：

```java
@AiService(wiringMode = EXPLICIT, chatModel = "qwenChatModel",
        chatMemoryProvider = "chatMemoryProvider",
        tools = "calculatorTools")
public interface AssistantTools {
    String chat(@MemoryId int memoryId, @UserMessage String userMessage);
}
```

`tools = "calculatorTools"` 指向的是 `CalculatorTools` 的 Bean 名（类名首字母小写）。`chatMemoryProvider` 按 memoryId 为每个会话造一块独立记忆窗口——这一配置在第 4 章已详述，这里它还有个附加作用：让 `@ToolMemoryId` 真正有值可传。方法签名里 `@MemoryId int memoryId` 标记会话隔离，`@UserMessage String userMessage` 声明用户输入。

第三步，测试：

```java
@Test
public void testSum() {
    String chat = assistant.chat(1, "123+321等于多少");
    System.out.println(chat);
}
```

课程实测运行时，控制台先打印出"加法调用"——本地方法确实被执行了——随后输出最终回答"123加321的结果是444"。

## 逐帧实测：两轮请求的完整原文

把上面这套接口搬到 beta3 容器里，用脚本化假模型回放模型侧行为（第一轮返回工具调用请求，第二轮返回最终话术），框架侧全部真实执行。一次 `chat(1, "123+321等于多少")` 的完整请求原文如下：

```text
---- 第1次模型请求 ----
[USER] 123+321等于多少
TOOL-SPEC: name=sum, description=加法计算, parameters=JsonObjectSchema {properties = {a=JsonNumberSchema {description = "加数1" }, b=JsonNumberSchema {description = "加数2" }}, required = [a, b]}
[本地工具] 加法调用: memoryId=1, a=123.0, b=321.0
[本地工具] 返回结果 444.0
---- 第2次模型请求 ----
[USER] 123+321等于多少
[AI] AiMessage { text = null toolExecutionRequests = [ToolExecutionRequest { id = "call_1", name = "sum", arguments = "{"a": 123, "b": 321}" }] }
[TOOL_EXECUTION_RESULT] ToolExecutionResultMessage { id = "call_1" toolName = "sum" text = "444.0" }
TOOL-SPEC: name=sum, description=加法计算, parameters=JsonObjectSchema {properties = {a=JsonNumberSchema {description = "加数1" }, b=JsonNumberSchema {description = "加数2" }}, required = [a, b]}
>> 最终回答 -> 123 + 321 = 444。
```

逐段解读：第一轮请求里，工具清单以结构化规格随行——名字 `sum`、描述"加法计算"、参数 `a`/`b` 各带 `@P` 的中文说明且标记必填，模型拿到的就是这份"菜单"；脚本模型按菜单点菜返回 `ToolExecutionRequest`，框架随即真实执行了本地方法（`memoryId=1` 说明 `@ToolMemoryId` 的旁路传值生效）；第二轮请求里对话历史完整可追溯——用户的原始问题、模型上次"点菜"的 AI 消息、标着 `toolName=sum` 的工具结果消息，以及再次随行的工具清单。最终回答基于工具结果组装，数字 444.0 来自 Java 代码而非模型脑补。

驱动这次闭环的核心代码如下（`ScriptedModel` 即"模型侧"，真实项目中换成 OpenAI/Qwen 等模型实现即可，其余代码不变）：

```java
static class ScriptedModel implements ChatLanguageModel {
    int counter = 0;

    @Override
    public ChatResponse chat(ChatRequest request) {
        counter++;
        if (counter == 1) {
            ToolExecutionRequest req = ToolExecutionRequest.builder()
                    .id("call_1").name("sum")
                    .arguments("{\"a\": 123, \"b\": 321}")
                    .build();
            return ChatResponse.builder()
                    .aiMessage(AiMessage.builder().toolExecutionRequests(List.of(req)).build())
                    .build();
        }
        return ChatResponse.builder()
                .aiMessage(AiMessage.from("123 + 321 = 444。"))
                .build();
    }
}

AssistantTools assistant = AiServices.builder(AssistantTools.class)
        .chatLanguageModel(model)
        .chatMemoryProvider(memoryId -> MessageWindowChatMemory.builder()
                .id(memoryId)
                .chatMemoryStore(new InMemoryChatMemoryStore())
                .maxMessages(10)
                .build())
        .tools(new CalculatorTools())
        .build();
```

## 一个真实的坑：参数名变成 arg1、arg2

同一份代码，换一种编译方式，工具清单会变样。默认的 Maven 编译配置（课程工程 pom 即如此）下，实测工具参数的属性名不是 `a`/`b`：

```text
TOOL-SPEC: name=sum, description=加法计算, parameters=JsonObjectSchema {properties = {arg1=JsonNumberSchema {description = "加数1" }, arg2=JsonNumberSchema {description = "加数2" }}, required = [arg1, arg2]}
```

原因是 Java 编译器默认不保留方法形参名，框架反射拿不到 `a`、`b`，只能按位置命名为 `arg1`、`arg2`（`@P` 的描述仍在，模型靠描述还能理解参数含义）。加上编译参数 `-parameters`（pom 里设 `maven.compiler.parameters=true`）重新编译，实测属性名恢复为 `a`/`b`。这不仅是观感问题：模型回传的参数名必须与清单里的属性名严格对应——实测中脚本模型若按 `{"a": ...}` 传参而清单只有 `arg1`，解析出的值就是 null，转换 `double` 时直接抛 NullPointerException。所以给工具工程统一加上 `-parameters` 编译开关，是函数调用场景的必做配置。

## 小结

- 函数调用解决大模型的两类短板：精确计算与触达外部系统（邮件、智能家居、RPC 接口、本地数据库查询都能做成工具）。
- 核心分工：模型只返回"调谁、传什么"的结构化指令，`@Tool` 方法的执行、结果的产生全部发生在你的 Java 进程里。
- 一次调用 = 两轮模型请求 + 一次本地执行；第二轮请求携带完整历史（原始问题、工具调用请求、工具结果），工具清单每轮随行。
- 接入三步：`@Tool` 标注工具方法 → AiService 上 `tools` 指定 Bean 名 → `@MemoryId` 会话隔离、`@ToolMemoryId` 旁路传会话 ID（实测 `memoryId=1` 准确抵达工具方法）。
- 编译开关 `-parameters` 决定工具参数名是 `a/b` 还是 `arg1/arg2`，函数调用工程必须开启，否则模型传参与方法绑定可能对不上号。
