# 7-7 结合大模型优化知识库输出：RAG 闭环完整实测

检索回来的 4 个分块带着噪声、排序也未必完美——RAG 的"最后裁决者"该登场了。这一节实现 `/rag/search` 接口与 `doChatRagSearch` 方法：把检索分块拼成上下文、填进 `ragPROMPT` 模板、交给大模型流式汇总，再经 SSE 的 add/finish 推回前端。至此第 7 章的 RAG 闭环完整落地。实测用一个"看着上下文答题"的模拟模型跑通三问：两问拿到有据可依的回答（后端日志捕获到真实组装的提示词），一问知识库里没有的天气问题得到了"不知道"——输出约束生效。

## 一、接口：/rag/search，RAG 问答的正式入口

前端页面上点"知识库搜索"，走的是与普通聊天同一个 `ChatEntity` 请求体、不同的 API：`ragSearch`，对应后端新增端点（来源：课程源码 `RagController.java`）：

```java
/**
 * 知识库搜索（RAG 问答入口）：检索 + 大模型汇总
 */
@PostMapping("/search")
public void search(@RequestBody ChatEntity chatEntity, HttpServletResponse response) {
    List<Document> list = documentService.doSearch(chatEntity.getMessage());
    response.setCharacterEncoding("UTF-8");
    chatService.doChatRagSearch(chatEntity, list);
}
```

与 6-7 普通聊天的唯一区别就在这里：进入业务层之前，先拿 `chatEntity.getMessage()` 去向量库做了一次 `doSearch`，把命中的文档列表一并传入。回答不再来自模型的"记忆"，而来自模型对"知识库上下文"的阅读。返回依然是 void——回答照旧走 SSE 通道，HTTP 请求只是触发器。

## 二、doChatRagSearch：三步组装

业务方法是本章的收官之作（来源：课程源码 `ChatServiceImpl.java` 的 `doChatRagSearch`，模板与 7-1 引用的 `ragPROMPT` 相同）：

```java
private static final String ragPROMPT = """
        基于上下文的知识库内容回答问题：
        【上下文】
        {context}

        【问题】
        {question}

        【输出】
        如果没有查到，请回复：不知道。
        如果查到，请回复具体的内容。不相关的近似内容不必提到。
        """;

@Override
public void doChatRagSearch(ChatEntity chatEntity, List<Document> ragContext) {

    String userId = chatEntity.getCurrentUserName();
    String question = chatEntity.getMessage();
    String botMsgId = chatEntity.getBotMsgId();

    // 构建提示词
    String context = null;
    if (ragContext != null && ragContext.size() > 0) {
        context = ragContext.stream()
                .map(Document::getText)
                .collect(Collectors.joining("\n"));
    }

    // 组装提示词
    Prompt prompt = new Prompt(ragPROMPT
            .replace("{context}", context)
            .replace("{question}", question));

    System.out.println(prompt.toString());

    Flux<String> stringFlux = chatClient.prompt(prompt).stream().content();

    List<String> list = stringFlux.toStream().map(chatResponse -> {
        String content = chatResponse.toString();
        SSEServer.sendMsg(userId, content, SSEMsgType.ADD);
        log.info("content: {}", content);
        return content;
    }).collect(Collectors.joining());

    ChatResponseEntity chatResponseEntity = new ChatResponseEntity(fullContent, botMsgId);

    SSEServer.sendMsg(userId, JSONUtil.toJsonStr(chatResponseEntity), SSEMsgType.FINISH);
}
```

三步看懂。**第一步，拆请求体**：userId、botMsgId 照旧；这次的 `message` 语义是"问题"，所以变量命名也从 prompt 改成了 question——提示词（prompt）这个词要留给组装后的完整模板。**第二步，构建上下文**：检索结果先判空，然后把每个 Document 的文本用 `Document::getText` 取出，以**换行符** `joining("\n")` 拼接——一条 Stream 流完成；换行拼接让各分块在提示词里各自成段，可读性更好，也更便于模型理解（不想用 Stream，普通 for 循环拼字符串效果一样）。**第三步，组装并调用**：`ragPROMPT.replace("{context}", context).replace("{question}", question)` 填掉两个占位符，包成 `Prompt` 对象交给 `chatClient` 流式调用；之后的分片转发（add 事件）与 finish 收尾和 6-7 完全相同。

```mermaid
sequenceDiagram
    participant F as 浏览器
    participant C as RagController
    participant S as ChatServiceImpl
    participant R as Redis 向量库
    participant M as 大模型

    F->>C: POST /rag/search (ChatEntity)
    C->>R: doSearch(message)
    R-->>S: Top-4 分块
    S->>S: ragPROMPT.replace 上下文/问题
    S->>M: 组装后的完整提示词
    loop 每个分片
        M-->>S: 汇总文本片段
        S-->>F: SSE add 事件
    end
    S-->>F: SSE finish（全文 + botMsgId）
```

还有一个课程特意强调的细节：`System.out.println(prompt)` 是开发期用来"看一眼组装结果"的调试打印，上了生产一定要注释掉——提示词里可能有敏感的私域资料。

## 三、实测：三问三答，约束生效

验证环境延续本章：Redis Stack 容器（14 个知识分块：手册 4 块 + iPhone 问答 10 块）、词频向量 mock、maven 打包 + temurin:21 运行。为让"模型是否真的读了上下文"可验证，mock 侧模拟的模型遵守 `ragPROMPT` 的约束——**只有当提示词的【上下文】里真有答案关键词时才回答，否则一律回复"不知道"**（真实模型同理，只是判断发生在语义层）。

SSE 读端守在 `/sse/connect?userId=userRag` 上，三问依次发出，全部通过：

```text
[T1] 调整屏幕亮度       -> blocked 0.7s | add=3 finish=1
     full answer: 进入设置-显示与亮度，拖动亮度滑条即可调整屏幕亮度。
[T2] 如何保证个人信息安全 -> blocked 0.3s | add=4 finish=1
     full answer: 使用强密码并开启双重验证，不要在公共wifi下登录敏感账号，定期检查登录设备。
[T3] 明天北京的天气怎么样 -> blocked 0.1s | add=1 finish=1
     full answer: 不知道。
```

T1、T2 的回答都精确来自知识库分块（"亮度滑条"、"强密码"这些表述只存在于检索命中的上下文里），T3 的天气问题知识库里没有，模型按输出约束回复"不知道"——没有编造。三条回答的 finish 帧都原样回传了各自的 botMsgId。更硬的证据是后端日志里捕获到的**真实组装提示词**（课程代码的 `println` 输出），T1 的完整原文：

```text
【上下文】
问：如何调整屏幕亮度？
答：进入设置-显示与亮度，拖动亮度滑条即可调整屏幕亮度。
问：如何拍出更好的照片？
答：打开相机，点击屏幕对焦后上滑调整曝光，夜间可开启夜间模式拍照。
问：如何调整音量？
答：按机身侧面的音量加键或减键调整音量，也可在控制中心拖动音量条。
员工入职手册

【问题】
调整屏幕亮度
```

上下文正是 7-6 那次检索的 Top-4 分块按换行拼接的结果——两个分块里都含"调整/屏幕/亮度"词汇，第三块次之，第四块无关。模型拿到这样的上下文，只需要"挑出相关的第一条、翻译成人话"，这正是 6-6 说的"召回归向量库、裁决归大模型"。而 T3 天气提问的提示词里，上下文全是 0.5 分的无关分块（手册标题、考勤、机房、iPhone 标题）——检索照常发生，但模型读完上下文找不到答案，"不知道"的约束把它兜住了。

## 四、课程里的排障故事：占位符与 replace 必须成对核对

课程第一次实测时也踩了一坑：页面回复了"不知道"，但知识库里明明有答案。断点逐步跟踪后发现，模板里的占位符是 `{context}`，而代码里 `replace` 的目标写成了另一个名字——上下文压根没被替换进去，模型面对一个空上下文只能守约说"不知道"。修正替换目标后回答立刻正常。这个故事的教训有两条：**占位符与 replace 目标必须成对核对**；以及"上线前打印一次组装后的提示词"是排查 RAG 问题的第一手段——因为一切模型行为异常，先看喂进去的到底是什么。

## 五、第 7 章收束

至此 RAG 两段流程全部落地：**入库段**（上传 → TextReader 读取 → 自定义切分 → 向量化 → Redis）与**问答段**（提问 → 相似检索 → 上下文组装 → 大模型流式汇总 → SSE 推送）。第 8 章的联网实时搜索将复用完全相同的模式，只是"资料来源"从 Redis 向量库换成 SearXNG 搜索引擎——RAG 学到的模板、组装与推送套路，下一章原样受用。

## 小结

- `/rag/search` 与普通聊天只差一步 `doSearch`：检索命中的 Document 列表连同 ChatEntity 一起进入业务层。
- `doChatRagSearch` 三步：拆请求体（question 命名语义更准）→ `Document::getText` 取文本换行拼接为上下文 → `ragPROMPT.replace` 填占位符后交 `chatClient` 流式汇总，add/finish 推送与 6-7 完全同构。
- 实测三问三答：两问的回答精确来自知识库上下文（提示词全文在后端日志中捕获，上下文即 7-6 的 Top-4），知识库没有的天气问题得到"不知道"——输出约束真实兜底。
- 占位符与 `replace` 目标必须成对核对，这是课程实测踩过的坑；"打印组装后的提示词"是 RAG 排障第一手段，生产环境记得关闭。
- 提示词是 RAG 的真正大头：模板结构（上下文/问题/输出约束）值得反复打磨，框架调用只是水到渠成。
