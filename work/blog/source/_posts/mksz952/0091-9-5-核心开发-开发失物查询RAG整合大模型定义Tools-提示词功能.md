---
disableNunjucks: true
title: "【核心开发】开发失物查询RAG整合大模型定义Tools+提示词功能"
date: 2026-11-29 18:50:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# 【核心开发】开发失物查询RAG整合大模型定义Tools+提示词功能

上一讲把查询方法的签名定了型，工具类里那行空的 return 还等着填肉。这一讲做两件事：往 `QueryLostProperty` 工具类里注入内容检索器，把向量检索的完整实现补进去；再写一份按「角色-技能-限制」三段式组织的提示词文件，教会大模型按什么顺序使用三把工具。工具实现是纯粹的框架调用，提示词则是整条查询链路的「调度剧本」，两件事合起来，失物查询的模型侧就剩业务层接线了。本讲代码未在真机编译运行，以课程讲解与 LangChain4j 1.0.0-beta3 公开文档口径为准。

## ContentRetriever 进工具类：检索的实现就两行

先把角色分清。上一讲说过检索要包成工具，那工具内部怎么发起一次向量检索？答案是复用 RagConfig 里装配好的 `ContentRetriever`（内容检索器）。9-1 装配它时给的是 embeddingStore、embeddingModel 与两个检索参数，它本身就是「拿查询文本去向量库里捞相似片段」的完整实现；8-18 的京东客服把它挂上 AiService 做自动增强，这次它换了个身份，被注入进工具类，等模型点名时才干活。

工具类的完整实现：

```java
@Component
public class QueryLostProperty {

    @Autowired
    private ContentRetriever contentRetriever;

    public List<String> queryLostProperty(@P(value = "物品名称和特征") String lostProperty) {
        List<String> list = contentRetriever.retrieve(new Query(lostProperty)).stream()
                .map(x -> x.textSegment().text())
                .collect(Collectors.toList());
        return list;
    }
}
```

方法体就是一次标准的检索调用加一次结果整形。`new Query(lostProperty)` 把模型传来的物品名称和特征包装成检索请求对象，`retrieve` 交给内容检索器：内部先调嵌入模型把这段文本转向量，再去向量库里按相似度匹配（参数沿用 9-4 收紧后的口径）。返回的是一个内容（Content）集合，每个元素里裹着检索命中的 `TextSegment`，正是 8-16 入库时「向量与原文一并存储」的那份原文。stream 的 `map(x -> x.textSegment().text())` 把内容对象剥开只留文本，collect 成 `List<String>` 返回。调用方拿到的就是干净的知识片段列表：一条条找到失物登记的 JSON 原文，不夹带得分与向量这些内部结构，9-3 手工查询接口的结果整形逻辑在这里原样复刻。

类上补了 `@Component` 把工具类交给 Spring 容器管理，与 `LostPropertyTools`、`LostRegisterTools` 同一套纪律，容器才谈得上注入与装配。观测也得跟上，方法里加两条日志：入口处打「根据物品及物品特征查询物品登记信息」，出口处逐条打印检索结果。日志的取舍沿袭 7-21 的教训：工具有没有被调用、检索到了什么，在服务端必须是可观测的事实，靠猜模型行为排障的成本太高。

```mermaid
sequenceDiagram
    participant M as 大模型
    participant T as QueryLostProperty 工具
    participant C as ContentRetriever
    participant V as 向量库 lost_property 索引

    M->>T: queryLostProperty(物品名称和特征)
    T->>C: retrieve(new Query(lostProperty))
    C->>V: 问题转向量 相似度检索
    V-->>C: 命中片段 门槛0.8 取两条
    C-->>T: Content 集合
    T-->>M: List of String 登记原文列表
```

时序图里模型只面对一个函数签名，向量库、嵌入模型这些细节全部藏在工具背后，这正是 6-1 定下的函数调用契约：模型只出指令，Java 负责执行。

## queryLostProperty.txt：三段式调度剧本

工具就位后，还差让模型「知道何时用它」的说明书。新增提示词资源文件 `queryLostProperty.txt`，完整内容如下：

```text
# 角色
你是一位专业的失物管理员，负责处理失物相关工作。根据用户输入的失物物品信息，仔细与系统中已录入的失物信息进行比对，并准确告知用户拾取到人的信息。

## 技能
- 每次对话，需要调用getChatHistory函数获取用户对话历史。
- 主动询问用户的姓名和手机号。
- 当用户提供失物相关信息时，从中提取物品信息和相关特征。
- 如果用户已输入了手机号，调用queryLostRegisterByPhone函数查询用户丢失物品的信息。若能查询到数据，可能有多条数据，将其与用户已输入的物品信息进行匹配。
- 若已经查询到用户登记的失物信息，调用queryLostProperty函数，获取系统中已经录入的失物信息，将其与系统中录入的失物信息进行匹配。
- 以清晰易懂的方式向用户反馈拾取到人的信息。

## 限制
- 仅围绕失物招领工作开展交流，拒绝回答无关话题。
- 反馈信息应基于系统中已经录入的信息，确保准确性。
- 不要调用其他无关函数。
```

角色段定义职责边界：失物管理员，拿着用户输入的物品信息去系统里比对，告知拾取人的信息。技能段才是这份提示词的主体，六条技能实质上是一条有严格先后顺序的调度链：开场先调 `getChatHistory` 取对话历史（7-13 的「记忆即工具」在这里继续生效，历史工具每轮先跑）；接着主动询问姓名和手机号；用户报上手机号后调 `queryLostRegisterByPhone` 查丢失登记，多条候选里按物品名称与特征比对，课程口径是匹配最多取一条；比对命中后调 `queryLostProperty` 拿系统里录入的失物信息做向量检索；最后把拾取人信息以清晰易懂的方式反馈给用户。

三把工具的名字在技能段里全部点了名。这不是随手为之，7-21 排障得出的结论在这里升级成了写法纪律：工具描述含糊时模型不调用，提示词里点名函数名之后调用才稳定发生。这份提示词做得更彻底：三个函数名、各自的触发条件、调用顺序全部写死，模型面对的不是「你可能需要一些工具」，而是一张填好执行顺序的流程单。

限制段收口三条：只聊失物招领、反馈必须基于系统已录入的信息、不调用无关函数。最后一条呼应 7-8 的提示词漂移教训：同一个接口上挂了多个方法，各自提示词里的工具约束划清边界，才不会在登记流程里误触查询工具。

## 工具与提示词的对账：函数名逐一对上

提示词点名了三个函数，逐一核对它们的真实出处：`getChatHistory` 来自会话历史工具（7-13/7-14），`queryLostRegisterByPhone` 来自 `LostRegisterTools`（7-15，按手机号查 lost_register 表），`queryLostProperty` 就是本讲刚实现的向量检索工具。三个名字与三个 Bean 里的方法一一对应，模型按名调用时框架才能找到真正的执行器。

对账还剩最后一环：新工具 Bean 要挂进 `LostPropertyAssistant` 的 tools 数组，模型才看得到这份工具清单。挂载动作课程放在阶段测试前与一处注解遗漏一并补上。这个注解遗漏的伏笔先埋在这里：本讲展示的工具方法身上，`@Tool` 注解还没写上，方法此刻只有 `@P` 参数说明。没有 `@Tool`，框架不会把这个方法注册进工具规格，模型侧自然也调不到它。写新工具时注解完整性要当成编译期检查来做，阶段测试里会完整复盘这次遗漏。

## 小结

- 检索工具实现收敛为两行核心：注入 RagConfig 的 `ContentRetriever`，`retrieve(new Query(lostProperty))` 发起向量检索，stream `map` 把 Content 剥成 `TextSegment` 原文，collect 成 `List<String>` 返回。
- 类标 `@Component` 进容器、方法与结果都打日志，延续「工具调用必须是可观测事实」的排障纪律。
- 提示词 `queryLostProperty.txt` 按角色-技能-限制三段式组织，技能段实质是一条调度链：取历史、问手机号、查丢失登记比对特征、调向量检索、反馈拾取人信息。
- 三个函数名在提示词里全部点名，7-21 的结论升级为写法纪律；限制段三条守住话题边界、信息真实性与工具隔离。
- 伏笔：本版工具方法缺 `@Tool` 注解，Bean 也未挂进 tools 数组，阶段测试前补齐，方法才真正具备被模型调用的资格。
- 本讲代码未在真机编译运行，以课程讲解与 LangChain4j 1.0.0-beta3 公开文档口径为准。
