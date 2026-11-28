---
disableNunjucks: true
title: "ChatMemory 合理选择存储介质：MySQL、Redis 还是 MongoDB"
date: 2026-11-24 09:56:00
categories: [LangChain4j实战]
tags: [LangChain4j实战]
---

# ChatMemory 合理选择存储介质：MySQL、Redis 还是 MongoDB

上一节的源码剖析给出了结论：默认情况下，聊天记忆全部存在内存里。生产环境这行不通：会话越多内存越紧张，最终把内存资源打满；机器宕机或重启，内存里的历史瞬间清零，用户明天回来发现机器人「失忆」了。好在仓库层的 `ChatMemoryStore` 接口就是为替换介质准备的：实现三个方法，消息就能落到你选的任何存储上。这里先不写实现，先回答更上游的问题：**介质怎么选**。课程给出了市面最常用的三个候选：MySQL、Redis、MongoDB，逐个拆解它们的特点与适用场景，并用真实 PostgreSQL 容器实测一套对话记忆的表设计与典型查询。

## 为什么内存不是终局

先把内存存储的两大风险说透。风险一：**容量上限**。每个会话的窗口虽然只有 10 条，但会话数会随用户量无限增长，`InMemoryChatMemoryStore` 里的 Map 只进不出（除非主动 clear），长期运行的服务堆内存会被慢慢吃光。风险二：**持久性为零**。内存里的数据随进程生、随进程死，重启、发版、宕机都是一次全量清空。

所以持久化要解决的是两件事：**放得下**（容量随磁盘扩展）、**丢不了**（数据落盘，重启可恢复）。而具体选哪个存储组件，说白了就是选一个数据库，判断依据是每个组件的特点、应用场景和性能要求。

## 三个候选：各自的长板

| 维度 | MySQL（关系型） | Redis（内存 KV） | MongoDB（文档型） |
|---|---|---|---|
| 数据形态 | 固定表结构，行列分明 | 字符串、哈希表、列表等结构 | JSON 文档，schema 灵活 |
| 核心强项 | 事务与一致性、复杂查询统计 | 极高读写速度、扛高并发 | 无需预定义表结构、可扩展 |
| 记忆场景 | 结构规整的会话记录 | 热点会话加速 | 多媒体、多变的消息格式 |

**MySQL：结构规整 + 要做统计分析时选它。** 关系型数据库擅长事务处理，能确保数据的一致性和完整性。聊天记忆的数据结构如果比较规整（每条消息都有对话 ID、用户 ID、时间戳、消息内容这些固定字段），MySQL 就很合适。尤其当业务需要**复杂查询或统计分析**时，比如「按用户统计对话次数」「按时间范围查出特定会话」，SQL 是最顺手的工具。

**Redis：性能优先 + 扛高并发时选它。** Redis 是基于内存的数据库，读写速度天然高，大促场景下扛高并发流量基本都靠它。它支持字符串、哈希表、列表等多种数据结构，方便对不同类型的聊天记忆做数据处理。如果聊天数据结构较复杂、同时对读写性能要求很高，Redis 是好选择；常见打法是拿它做热点会话的加速层，历史兜底再落库。

**MongoDB：格式多变 + 半结构化时选它。** 文档型数据库以 JSON 文档形式存储，不需要预定义表结构，灵活性和可扩展性都强。聊天记录里如果包含文本、图片、语音等多样化信息，或者消息格式会频繁变化（社交应用里用户什么都能发），MongoDB 的无 schema 特性就能很好地适应。中小公司里较少涉及的 Oracle 这类重型方案，大多数业务用上面三个组件已经足够覆盖。

选型思路一张图：

```mermaid
flowchart TB
    S[聊天记忆持久化选型] --> Q1{数据结构规整且需要统计分析}
    Q1 -- 是 --> MYSQL[MySQL 关系型]
    Q1 -- 否 --> Q2{读写性能优先 扛高并发}
    Q2 -- 是 --> REDIS[Redis 内存数据库]
    Q2 -- 否 --> Q3{消息格式多变 半结构化}
    Q3 -- 是 --> MONGO[MongoDB 文档型]
```

## 动手验证：一张表装下所有会话

选型的结论最终要落到表结构上。下面用一次性的 PostgreSQL 16 容器实测（MySQL 的建表与查询写法完全同构，仅个别函数名不同），看看「消息列表持久化 + 统计查询」到底长什么样：

```sql
-- 一行 = 一条 ChatMessage
CREATE TABLE chat_memory_message (
    id          BIGSERIAL PRIMARY KEY,
    memory_id   VARCHAR(64)  NOT NULL,
    type        VARCHAR(32)  NOT NULL,   -- SYSTEM / USER / AI / TOOL_EXECUTION_RESULT
    content     TEXT         NOT NULL,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_chat_memory_mid ON chat_memory_message(memory_id);

INSERT INTO chat_memory_message (memory_id, type, content) VALUES
 ('user:1001:session:1', 'USER', '我是玄参'),
 ('user:1001:session:1', 'AI',   '你好，玄参！很高兴认识你。'),
 ('user:1001:session:1', 'USER', '你知道我是谁吗？'),
 ('user:1001:session:1', 'AI',   '你是玄参，38岁，网络安全工程师。'),
 ('user:1002:session:1', 'USER', '推荐一台5000元以内的笔记本'),
 ('user:1002:session:1', 'AI',   '好的，为您推荐以下三款...');
```

表设计的三个要点与源码层的认知一一对应：`memory_id` 就是上一节 Map 的 key（沿用 `user:1001:session:1` 格式，一人多会话直接支持）；`type` 对应四种 `ChatMessageType`；每行按插入顺序即对话顺序排列。容器中的真实运行结果：

```text
CREATE TABLE
CREATE INDEX
INSERT 0 6
```

读回一个会话的完整历史，这正是将来 `ChatMemoryStore.getMessages(memoryId)` 要执行的查询：

```sql
SELECT type, content, created_at
FROM chat_memory_message
WHERE memory_id = 'user:1001:session:1'
ORDER BY id;
```

```text
 type |             content              |         created_at
------+----------------------------------+----------------------------
 USER | 我是玄参                         | 2026-11-19 17:50:12.284267
 AI   | 你好，玄参！很高兴认识你。       | 2026-11-19 17:50:12.284267
 USER | 你知道我是谁吗？                 | 2026-11-19 17:50:12.284267
 AI   | 你是玄参，38岁，网络安全工程师。 | 2026-11-19 17:50:12.284267
(4 rows)
```

「问-答」交替的完整历史按顺序还原，接回内存窗口就能无缝续聊。再看两个让 MySQL 在选型中加分的统计查询——按用户统计消息条数：

```sql
SELECT split_part(memory_id, ':', 2) AS user_id, count(*) AS message_count
FROM chat_memory_message
GROUP BY split_part(memory_id, ':', 2)
ORDER BY user_id;
```

```text
 user_id | message_count
---------+---------------
 1001    |             4
 1002    |             2
(2 rows)
```

以及按时间范围找最近活跃的会话（例如客服后台要「最近 24 小时活跃对话」）：

```sql
SELECT memory_id, max(created_at) AS last_active, count(*) AS messages
FROM chat_memory_message
WHERE created_at >= CURRENT_TIMESTAMP - INTERVAL '24 hours'
GROUP BY memory_id
ORDER BY last_active DESC;
```

```text
      memory_id      |        last_active         | messages
---------------------+----------------------------+----------
 user:1001:session:1 | 2026-11-19 17:50:12.284267 |        4
 user:1002:session:1 | 2026-11-19 17:50:12.284267 |        2
(2 rows)
```

（以上全部为容器内真实输出。）这类「按维度聚合、按时间过滤」的查询是关系型数据库的主场——同样的需求在 Redis 上要靠额外的索引结构硬凑，这也再次印证了选型表里的判断。

## 从选型到落地：只剩一个接口的距离

表有了，落回代码层面就剩一件事：写一个自己的 `ChatMemoryStore`，把 `getMessages`/`updateMessages`/`deleteMessages` 三个方法翻译成对这张表的增删改查，然后在 `MessageWindowChatMemory.builder().chatMemoryStore(你的仓库)` 里替换掉默认的内存仓库。消息对象与数据库行之间需要一层序列化/反序列化（把 `ChatMessage` 对象转成 `content` 字段的文本或 JSON），具体的实现细节与完整代码是接下来两节的主题；有了这一节的表结构和真实查询打底，后面就是水到渠成的翻译工作。另外提醒两点：持久化 Store 最好在第一版就规划进去，别等内存事故了再回头改；消息一旦落库，手机号这类敏感字段要先脱敏再入库，隐私合规绕不开。

## 小结

- 默认内存存储的两大风险：会话数增长逐渐打满堆内存；宕机/重启导致历史全部丢失。
- 持久化介质选型三候选：MySQL（结构规整 + 事务 + 统计分析）、Redis（高并发 + 热点加速 + 多种数据结构）、MongoDB（无固定 schema + 多媒体消息），Oracle 类重型方案中小公司较少涉及。
- 实测了一张对话记忆表：`memory_id` + `type`（四种消息类型）+ `content` + `created_at`，按插入顺序即可还原完整对话历史。
- 关系型存储的长板在统计与按时间检索：按用户聚合消息数、按时间窗找活跃会话，均为容器内真实验证的查询。
- 落地路径：实现 `ChatMemoryStore` 三方法并替换默认仓库，序列化细节与完整代码见后续两节。
