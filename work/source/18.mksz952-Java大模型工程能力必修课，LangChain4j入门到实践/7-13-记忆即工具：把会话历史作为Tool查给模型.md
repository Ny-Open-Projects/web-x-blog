# 记忆即工具：把会话历史作为 Tool 查给模型

7-12 把对话存进了 `chat_history` 表，但模型的会话记忆还挂在内存里——重启即失的隐患没有除根。通往"持久化记忆"有两条路：一条是把 ChatMemoryStore 换成数据库-backed 的实现（第 4 章预演过）；课程选了更巧的另一条——**记忆即工具**：干脆撤掉 `chatMemoryProvider`，让模型每轮对话前自己调一个 `getChatHistory` 工具，从 `chat_history` 表把本会话的历史查出来看。这个方案还顺手化解了 7-8 的难题：没有共享内存，多套系统提示词的方法就能放心合并回同一个 AiService。本讲把工具、派生查询与 AiService 改造逐层实测：MySQL 8.0 容器验证派生查询的等价 SQL，beta3 容器跑通"查历史再回答"的完整闭环（模型侧脚本回放，工具与解析真实执行）。

## 历史查询工具：入参会话 ID，出参角色加内容

工具类与之前的探针、商品工具同构，只是查的是会话历史：

```java
@Component
public class ChatHistoryTools {

    @Autowired
    private ChatHistoryRepository chatHistoryRepository;

    @Tool(name = "getChatHistory", value = "获取用户聊天历史对话")
    List<ChatHistory> getChatHistory(@P(value = "会话ID") String sessionId) {
        List<ChatHistoryEntity> entities =
                chatHistoryRepository.findTop20BySessionIdOrderByIdDesc(sessionId);
        List<ChatHistory> result = new ArrayList<>();
        for (ChatHistoryEntity entity : entities) {
            ChatHistory history = new ChatHistory();
            history.setRole(entity.getRole());
            history.setContent(entity.getContent());
            result.add(history);
        }
        return result;
    }
}
```

入参只有会话 ID——它是会话的唯一标识，足以圈定全部历史；出参是一个精简 Bean，只带 `role` 与 `content` 两个字段，正好是"谁说了什么"。实体里的 id、时间戳不进工具出参——给模型看的信息以够用为限，多余字段只会消耗注意力。

## 派生查询：方法名就是 SQL

查询方法一行实现都没写，全靠方法名：

```java
public interface ChatHistoryRepository extends BaseRepository<ChatHistoryEntity, Long> {

    /**
     * 获取用户当前会话记录最新的二十条
     */
    List<ChatHistoryEntity> findTop20BySessionIdOrderByIdDesc(String sessionId);
}
```

这是 Spring Data 的派生查询（derived query）机制：`find` 起手、`Top20` 限条数、`BySessionId` 是等值条件、`OrderByIdDesc` 按主键倒序——方法名被框架解析成 SQL。用 MySQL 8.0 容器验证它的等价语句与结果（表里预置两个会话的数据）：

```text
SELECT id, session_id, role, content FROM chat_history
WHERE session_id = '111' ORDER BY id DESC LIMIT 20;
id  session_id  role  content
4   111         1     已为您登记丢失物品：钱包
3   111         0     我丢失了一个钱包
2   111         1     你好张三！我是失物招领助手
1   111         0     你好，我叫张三
```

两个行为与工具的需求严丝合缝：会话 222 的记录被条件排除（隔离靠 SQL 完成）；`ORDER BY id DESC` 让最新对话排在最前——最近发生的事离模型"视野入口"最近。Top20 的窗口则把单次工具调用的数据量封顶，与记忆窗口的设计初衷一致。派生查询的关键字可以按需组合：`findFirst`/`findTop10` 控制条数，`And`/`Or` 串接多个条件，`Between`、`Like`、`In` 表达范围与集合——方法名写对，SQL 自动到位；写错了则启动时报错而不是运行时踩坑，这也是它优于手写 SQL 字符串的地方。倒序返回有一个使用上的小提醒：模型读到的历史是"最新在前"，若业务希望它按时间正序理解对话，可以让工具在返回前做一次反转，或在提示词里说明顺序含义。

## AiService 改造：撤内存、并方法、加工具

工具就位后，AiService 做三步手术：

```java
@AiService(wiringMode = EXPLICIT,
        chatModel = "qwenChatModel",
        streamingChatModel = "qwenStreamingChatModel",
        tools = "chatHistoryTools")
public interface AIAssistant {

    @SystemMessage(fromResource = "intention.txt")
    IntentionOutput intention(@V("sessionId") String sessionId, @V("message") String message);

    @SystemMessage(fromResource = "registerLost.txt")
    LostRegisterOutput registerLost(@V("sessionId") String sessionId, @V("message") String message);
}
```

撤掉 `chatMemoryProvider`（模型不再自带记忆）；7-8 拆开的两个方法合并回同一个接口（没有共享内存，就没有提示词漂移的土壤）；`tools` 挂上历史工具，并在两套系统提示词里各加一句约定——"每次回复前，必须先调用 getChatHistory 工具获取当前会话的历史对话"。记忆的供给方式就此换轨：从框架自动注入，变成模型按提示词自觉索取。新轨道的完整回路是：

```mermaid
flowchart TB
    U[用户消息 加 会话ID] --> M[模型阅读提示词]
    M --> T[调用 getChatHistory 会话ID]
    T --> D[(chat_history 表)]
    D --> J[JSON 数组形式的会话历史]
    J --> M
    M --> A[结合历史给出回答]
```

注意 `sessionId` 的流转路径：它由编排层放进 `@UserMessage` 的占位符，模型读到后再原样传给工具的 `sessionId` 参数——会话标识从用户请求出发，经提示词中转，最终落进查询条件。提示词里那句"必须先调用工具"由此不只是礼仪要求，而是这个回路的驱动齿轮。

## 实测：查历史再回答的完整闭环

beta3 容器按此配置实测（模型侧脚本回放，工具与解析真实执行），第一轮请求里没有任何历史消息——因为框架不再注入记忆：

```text
---- 第1次模型请求（共2条消息） ----
[SYSTEM] （系统提示词）
[USER] 当前会话ID：111。用户消息：我之前登记的钱包有消息了吗
[本地工具] getChatHistory 被调用: sessionId=111
---- 第2次模型请求（共4条消息） ----
[AI] AiMessage { toolExecutionRequests = [ToolExecutionRequest { name = "getChatHistory", arguments = "{"sessionId": "111"}" }] }
[TOOL_EXECUTION_RESULT] ToolExecutionResultMessage { toolName = "getChatHistory" text = "[ {
  "role" : "1",
  "content" : "已为您登记丢失物品：钱包"
}, {
  "role" : "0",
  "content" : "我丢失了一个钱包"
}, {
  "role" : "1",
  "content" : "你好张三！我是失物招领助手"
}, {
  "role" : "0",
  "content" : "你好，我叫张三"
} ]" }
>> 最终回答 -> 你好张三！根据历史记录，您之前登记过一个丢失的钱包，目前还没有招领消息，我会持续帮您留意。
```

三个关键现象全部落袋。**其一，工具真实查库**：模拟的 chat_history 里混着会话 222 的数据，返回结果只含会话 111 的四条——隔离由查询条件保证；**其二，序列化形态**：`List<ChatHistory>` 被框架序列化成 JSON 数组写进工具结果消息，role 与 content 一目了然，模型可读性良好；**其三，记忆闭环**：模型从历史里拿到"登记过钱包"的事实，最终回答据此生成——重启后这张表还在，记忆就不丢。

把"记忆即工具"与另一条路（实现数据库-backed 的 ChatMemoryStore，第 4 章预演过）摆在天平上：工具方案的优点是记忆获取对模型透明可见、落库与读取天然同源、且无共享内存的提示词漂移问题；缺点是每轮多一次模型往返、依赖模型自觉先查。Store 方案相反：框架自动注入历史、无额外往返、不依赖模型自觉，但需要自己实现消息与表行之间的双向转换，且多方法共享记忆的漂移问题仍要用拆分 AiService 来解决。课程选工具方案，看中的正是"简单"与"顺带修复 7-8"这两个收益；若对响应延迟敏感，Store 方案更合适——两条路都通向持久化记忆，按场景选即可。

## 小结

- 记忆即工具：撤掉 chatMemoryProvider，模型每轮先调 `getChatHistory` 从 chat_history 取历史——记忆从"框架自动注入"变为"模型自觉索取"。
- 工具出参只留 role 与 content 两个字段；入参仅会话 ID，隔离由 SQL 条件完成。
- 派生查询 `findTop20BySessionIdOrderByIdDesc` 的等价 SQL 经 MySQL 实测：本会话最新在前、他会话排除、条数封顶。
- 无共享内存后，7-8 拆开的方法可合并回同一 AiService——"记忆即工具"顺带拆掉了提示词漂移的引信。
- 实测闭环成立：首轮请求无历史 → 模型调工具 → JSON 数组形式的会话历史进工具结果 → 最终回答引用历史。代价是每轮多一次模型往返，且依赖提示词约束模型先查后答。
- sessionId 由编排层经提示词中转给工具参数，整条"记忆供给链"上没有任何一环依赖内存状态——重启后记忆即恢复。
