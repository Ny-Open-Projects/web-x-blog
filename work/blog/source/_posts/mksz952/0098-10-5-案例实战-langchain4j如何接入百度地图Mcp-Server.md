---
disableNunjucks: true
title: "【案例实战】langchain4j如何接入百度地图Mcp Server"
date: 2026-11-29 19:04:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# 【案例实战】langchain4j如何接入百度地图Mcp Server

前置准备在上一讲全部就绪：服务选了百度地图、AK 申请了、Node.js 环境确认了。这一讲把这些东西翻译成 Java 代码，让 LangChain4j 工程通过 MCP 协议把百度地图的工具集接入大模型，用「查北京天气」做端到端验证。整个对接在框架层面收敛为五步：构建协议、创建客户端、创建工具集、实例化 AiService、发起对话。最后一组对照实验（注释掉工具集再问一次）会直观证明：天气能力确实是 MCP Server 带来的。本讲代码未在真机编译运行（本机 Java 12 无法构建 beta3 工程），以课程实测演示与 LangChain4j 1.0.0-beta3 公开文档口径为准。

## 依赖与配置：三个坐标一份流式配置

对接之前 pom 引三个依赖。前两个服务流式输出链路：`langchain4j-reactor` 负责 AiService 返回 `Flux<String>` 的适配（7-19 用 javap 实测过内部靠 `TokenStreamToFluxAdapter` 完成，缺了它启动即报错）；百炼流式模型依赖工程里已经有（langchain4j-community 系列），只是点出来确认。第三个是 MCP 的本体依赖 `langchain4j-mcp`：

```xml
<dependency>
    <groupId>dev.langchain4j</groupId>
    <artifactId>langchain4j-reactor</artifactId>
    <version>1.0.0-beta3</version>
</dependency>
<dependency>
    <groupId>dev.langchain4j</groupId>
    <artifactId>langchain4j-mcp</artifactId>
    <version>1.0.0-beta3</version>
</dependency>
```

版本号与工程既有的 LangChain4j 统一在 beta3 口径，不要单独锁一个别的版本。配置文件里补上阿里百炼的流式模型（此前工程里用的是普通 chat-model，本次加流式一档）：

```properties
langchain4j.community.dashscope.streaming-chat-model.api-key=sk-xxxx
langchain4j.community.dashscope.streaming-chat-model.model-name=qwen-plus
```

模型名按课程口径取 qwen-plus。流式配置的意义在于：百度地图的工具是模型在对话中动态调用的，流式返回让回答逐段吐出，体验与第 7 章的登记助手一致。

## 五步接入：从协议构建到发起对话

接入的骨架是一个测试类 `McpTest`，五步依次展开：

```java
@SpringBootTest
public class McpTest {

    @Test
    public void testMcp() {
        // 1. 构建 MCP 协议（stdio 传输）
        McpTransport transport = new StdioMcpTransport.Builder()
                .command(List.of("npx", "-y", "@baidumap/mcp-server-baidu-map"))
                .environment(Map.of("BAIDU_MAP_API_KEY", "你的AK"))
                .build();

        // 2. 创建 MCP Client
        McpClient mcpClient = new DefaultMcpClient.Builder()
                .transport(transport)
                .build();

        // 3. 创建工具集
        ToolProvider toolProvider = McpToolProvider.builder()
                .mcpClients(List.of(mcpClient))
                .build();

        // 4. 实例化 AiService 并挂上工具集
        QwenStreamingChatModel qwenStreamingChatModel = QwenStreamingChatModel.builder()
                .apiKey("sk-xxxx")
                .modelName("qwen-plus")
                .build();
        McpAssistant assistant = AiServices.builder(McpAssistant.class)
                .streamingChatModel(qwenStreamingChatModel)
                .toolProvider(toolProvider)
                .build();

        // 5. 调用大模型对话
        StringBuffer sb = new StringBuffer();
        assistant.chat("北京的这几天的天气怎么样")
                .doOnNext(sb::append)
                .blockLast();
        System.out.println(sb);
    }
}
```

第 1 步构建协议，对应 10-4 拆过的那份 JSON 配置：`StdioMcpTransport.Builder()` 选定 stdio 模式，`command` 接一个命令集合（`List.of("npx", "-y", "@baidumap/mcp-server-baidu-map")`，与快速开始里给的命令一字不差），`environment` 接环境变量映射，把 AK 塞进 `BAIDU_MAP_API_KEY`。最后 `build()` 出一个传输对象，Java 应用与百度地图 Server 之间的 stdio 管道就此定义完毕。

第 2 步创建 MCP Client，`DefaultMcpClient.Builder()` 挂上第 1 步的 transport 再 build。架构图里「客户端与服务器一对一连接」的那根线，落成代码就是这两行。

第 3 步创建工具集。`McpToolProvider.builder()` 把 mcpClients 挂进去，产出一个 `ToolProvider`，工具集的作用是告诉大模型「我这边额外有一批 MCP Server 提供的工具」。这里有个课程现场踩的引包坑：`ToolProvider` 是 LangChain4j 自己的接口，IDE 自动补全时很容易引到别的同名类，类型对不上，构建照样失败；引包认准 dev.langchain4j 包名。另一个细节在 `mcpClients` 这个复数形式的参数上：每个 MCP Server 对应一个 Client 端，对接多个服务时这里可以挂多个客户端，本次只接了一家，`List.of(mcpClient)` 单元素即可。

第 4 步实例化 AiService。先定义一个极简的交互接口：

```java
public interface McpAssistant {
    Flux<String> chat(String message);
}
```

只留一个 chat 方法，入参一句话，返回流式 `Flux<String>`；会话记忆、系统提示词这些都不额外指定，本次目的是验证 MCP 工具接入，配置刻意保持最简。装配用编程式的 `AiServices.builder(McpAssistant.class)`（与 3-1 讲的动态代理同源），`streamingChatModel` 给到百炼 qwen-plus 流式模型，`toolProvider` 把第 3 步的工具集交给 AiService。这一行是整条链路的枢纽：从这一刻起，大模型天然具备了百度地图 MCP Server 的全部能力，模型每轮请求都能看到那批来自地图服务的工具清单。

第 5 步发起对话。流式返回不能直接接收，老三样伺候：`StringBuffer` 攒片段、`doOnNext(sb::append)` 逐段追加、`blockLast()` 憋同步，7-20 的流积攒三件套原样复用。

```mermaid
sequenceDiagram
    participant T as McpTest
    participant C as DefaultMcpClient
    participant S as 百度地图MCPServer 子进程
    participant M as qwen-plus

    T->>S: 1 StdioMcpTransport npx拉起子进程
    T->>C: 2 transport装进client
    T->>T: 3 McpToolProvider聚合工具清单
    T->>M: 4 AiServices装配 chat问天气
    M->>C: 5 选中天气工具 发起工具调用
    C->>S: 6 MCP协议请求
    S-->>M: 7 天气数据 按协议返回
    M-->>T: 8 流式回答 doOnNext积攒
```

## 跑一遍：北京天气逐日到手

跑测试前确认 Node.js 环境在位（`node -v` 能出版本号），然后执行 testMcp。课程实测的输出：问「北京的这几天的天气怎么样」，大模型把每一天的天气都报了出来——温度、天气状况按日罗列，回答完整且实时。这些信息显然不在模型的训练语料里，它们来自百度地图 MCP Server：模型在对话中选中了天气工具，MCP 客户端把调用请求按协议发给本地子进程，子进程调百度地图的接口拿到数据，按协议回传，模型组织成中文回答逐段流入控制台。

## 对照实验：注释掉工具集会怎样

怎么证明能力确实是 MCP Server 给的？课程做了一组干净的控制变量：把第 4 步里的 `toolProvider(toolProvider)` 注释掉再 build，AiService 不再携带百度地图的工具清单，其余代码一字不动，重跑同一个问题。

这次的回答变了味：模型明确表示自己的训练时间只截止到 2024 年 6 月，没有能力提供实时的天气信息。同一个模型、同一个问题、同一份流式配置，唯一的变化是有没有挂 MCP 工具集，回答从「逐日天气」退回「坦率承认不知道」。这个对照把 MCP 的价值钉得死死的：大模型训练语料的时效局限是结构性的，而 MCP 提供了一条标准化的补课通道——一万五千多个 MCP Server 各自封装了一批模型不具备的实时能力，只要在 AiService 上挂一个 ToolProvider，这些能力就天然并入模型的功能面。代码还原后这一讲就完成了，五步对接的完整链路留到下一讲用一张图复盘。

## 小结

- 依赖三件套：`langchain4j-reactor`（Flux 适配，缺它启动报错）、`langchain4j-mcp`（MCP 本体）、百炼流式模型依赖（工程已有）；properties 配 qwen-plus 流式模型。
- 五步接入：`StdioMcpTransport` 构建 stdio 协议（command 加 environment）、`DefaultMcpClient` 挂传输、`McpToolProvider` 聚合工具集、`AiServices.builder` 装配 streamingChatModel 与 toolProvider、chat 对话用流积攒三件套收尾。
- 两个工程细节：`ToolProvider` 引包认准 dev.langchain4j；`mcpClients` 参数为复数集合，一个 Server 一个 Client，可挂多个。
- 课程实测：问「北京的这几天的天气怎么样」，模型按日报出实时天气；对照实验注释掉 toolProvider 后，模型如实回答训练截止 2024 年 6 月、无法提供实时天气，能力确实来自 MCP Server。
- 五步是通用模板：对接任何 MCP Server，变的只有第 1 步里的命令与环境变量，与 10-4 的 JSON 配置一一对应。
- 本讲代码未在真机编译运行，以课程实测演示与 LangChain4j 1.0.0-beta3 公开文档口径为准。
