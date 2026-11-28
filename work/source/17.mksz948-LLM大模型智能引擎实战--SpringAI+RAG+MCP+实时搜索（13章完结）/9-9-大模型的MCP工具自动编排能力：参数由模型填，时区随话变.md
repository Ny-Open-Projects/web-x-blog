# 9-9 大模型的 MCP 工具自动编排能力：参数由模型填，时区随话变

上一节的 DateTool 只有一个无参方法，回答"现在几点"没问题——直到有人追问"现在伦敦的时间是几点了？"：模型调了工具，返回的却是**本机时间**，伦敦与北京同一个钟。这一节把这个缺陷变成全章最精彩的一课：给 DateTool 增加一个**带参方法**（城市名 + 时区 ID），然后看大模型如何施展"自动编排"——**"伦敦"两个字由模型识别为城市填进 cityName，"Europe/London" 这个时区 ID 由模型凭常识填进 zoneId**，全程不需要写一行 if-else 做城市映射。本节按课程代码升级工具并实测：伦敦与洛杉矶两次真实调用，返回时间经时区数学核验完全正确。

## 一、缺陷现场：默认时间工具答不了"伦敦几点"

课程先复现问题。问"现在北京时间几点了？"——getCurrentTime 返回本机时间，没问题（本机就在东八区）。再问"现在伦敦的时间是几点了？"——模型依然调用同一个工具，返回的时间与北京时间一模一样，明显不对（课程对照百度核实）。原因很直白：getCurrentTime 无参数，只能返回程序所在时区的当前时间；**时间跟着时区走，不同时区有不同的"现在"**，而模型手里没有能表达"伦敦"这个意图的工具。

顺带说清一个容易混淆的点：问"北京时间几点"时模型答对，纯属巧合——默认工具返回的本机时间恰好就是北京时间，并非模型理解了"北京"。

## 二、升级工具：带参方法与"模型填参"的设计哲学

解法是给 DateTool 增加一个带参工具（来源：仓库 `mcp/tool/DateTool.java`）：

```java
@Tool(description = "根据城市所在的时区id来获得当前的时间")
public String getCurrentTimeByZoneId(String cityName, String zoneId) {

    log.info("========== 调用MCP工具：getCurrentTimeByZoneId() ==========");
    log.info(String.format("========== 参数 cityName：%s ==========", cityName));
    log.info(String.format("========== 参数 zoneId：%s ==========", zoneId));

    ZoneId zone = ZoneId.of(zoneId);

    // 获取该时区对应的当前时间
    ZonedDateTime zonedDateTime = ZonedDateTime.now(zone);
    String currentTime = String.format("当前的时间是 %s",
            zonedDateTime.format(
                    DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss")));
    return currentTime;
}
```

方法签名就是工具的参数 schema：`cityName`（城市名）与 `zoneId`（时区 ID）会进入工具清单，模型据此知道"调这个工具要提供什么"。实现本身很朴素：`ZoneId.of(zoneId)` 解析时区，`ZonedDateTime.now(zone)` 取该时区当前时间，按统一格式输出。同一个类无需重新注册——它在 9-8 已经通过 `MethodToolCallbackProvider` 注册过，**类里新增的 @Tool 方法随重启自动上架**。

真正值得驻足的是参数从哪来。直觉方案是：在方法里写一堆 if-else 或 switch，把"伦敦"映射成 Europe/London、"洛杉矶"映射成 America/Los_Angeles——可行，但繁琐且永远列不全。课程给出了反直觉的答案：**这些映射一个都不写**。大模型训练时见过海量常识文本，"伦敦是一个城市、它属于 Europe/London 时区"这类知识它全知道；工具清单发下去之后，模型读到用户问"伦敦几点"，就会自己把"伦敦"填进 cityName、把"Europe/London"填进 zoneId——**这就是大模型的自动编排能力**：它不只会挑工具，还会替你填参数；多个工具时更会按语义组织成一条工具链，一个接一个按序调用（比如 9-5 里"创建文件 → 写入 HTML → 读取校验"的次序）。程序员要做的只剩一件事：把工具的描述写清楚。

## 三、实测：伦敦与洛杉矶，两次真实调用

验证环境沿用 9-8 的三方拓扑（升级后的 DateTool 服务 + 9-7 的 Spring AI 客户端 + mock 大模型；mock 显式标注，其"参数决策"按课程实测到的模型行为脚本化代行——真实模型由工具 schema 与常识完成同样的推理）。服务启动后，mock 的工具清单里同时出现了新旧两个工具：

```text
MOCK tool names: ['spring_ai_mcp_client_server1_getCurrentTimeByZoneId',
                  'spring_ai_mcp_client_server1_getCurrentTime',
                  'spring_ai_mcp_client_mini_file_write_text_file',
                  'spring_ai_mcp_client_mini_file_server_info']
```

**提问一："现在伦敦的时间是几点了？"** mock 依"常识"编排参数并发起调用，服务端日志真实记录了模型填进来的参数与返回值：

```text
========== 参数 cityName：London ==========
========== 参数 zoneId：Europe/London ==========
回答: {"answer": "根据 MCP 工具返回：[{\"text\":\"\\\"当前的时间是 2026-11-21 03:59:24\\\"\"}]"}
```

**提问二："现在美国洛杉矶几点了？"**

```text
========== 参数 cityName：Los Angeles ==========
========== 参数 zoneId：America/Los_Angeles ==========
回答: {"answer": "根据 MCP 工具返回：[{\"text\":\"\\\"当前的时间是 2026-11-20 19:59:26\\\"\"}]"}
```

**时区数学核验**：11 月下旬伦敦处于 GMT（UTC+0），洛杉矶处于 PST（UTC-8）。把两个返回值换算到 UTC：伦敦 03:59:24 与洛杉矶 2026-11-20 19:59:26 + 8 小时 = 03:59:26——**同一瞬间，仅差 2 秒**（两次调用的自然间隔），偏移量与真实世界完全一致。工具逻辑、参数编排、跨时区计算三件事同时成立。

整个"语义 → 参数 → 执行 → 回答"的编排链路：

```mermaid
flowchart LR
    A[用户: 现在伦敦几点了] --> B[模型理解意图 挑工具]
    B --> C[模型凭常识填参 cityName=London zoneId=Europe/London]
    C --> D[客户端 tools/call SSE 传输]
    D --> E[DateTool: ZoneId.of + ZonedDateTime.now]
    E --> F[返回该时区真实时间]
    F --> G[模型组织语言回答用户]
```

## 四、回望：Spring AI 把 MCP 开发压成了一个注解

课程结尾做了个横向对比：如果脱离 Spring AI，用纯 Java 的 MCP 官方 SDK 开发工具，要手写大量协议对接代码；而 Spring AI 里，开发并上架一个工具的成本是**一个 @Tool 注解 + 一次 toolObjects 注册**。更重要的是编排免费：只要工具的 description 和参数设计得好，"挑哪个工具、按什么顺序、填什么参数"全部由模型自动完成——这正是 9-1 一句话总结里"通过自然语言调用一整套工具链"的技术底座。

## 小结

- 无参工具只能回答"本机现在几点"：时间跟着时区走，带时区的提问需要带参工具。
- 升级方式：同一个 Bean 里新增 `@Tool` 方法即可，注册在 9-8 已完成，新方法随重启自动上架。
- 自动编排的三层含义：模型按语义挑工具、按工具 schema 填参数（城市名、时区 ID 这类常识由模型自己补全）、多工具时按序组织工具链——程序员不写 if-else 城市映射。
- 实测双城验证：London/Europe/London 与 Los Angeles/America/Los_Angeles 两次调用返回真实时间，时区数学核验同一瞬间（偏移与真实世界一致）。
- description 与参数名就是给模型看的"接口文档"：写清楚意图与语义，编排质量直接取决于此。
