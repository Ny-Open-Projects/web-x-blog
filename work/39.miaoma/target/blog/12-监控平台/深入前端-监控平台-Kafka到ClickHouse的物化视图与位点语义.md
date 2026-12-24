# 深入前端: 监控平台-Kafka到ClickHouse的物化视图与位点语义

> 一份上报数据进了 Kafka 之后，谁来搬进 ClickHouse，搬到哪张表，什么时候算搬成功。这三个问题各有答案，而答案之间互不兼容。这篇把仓库里的两份 SQL 与一个从未注册的消费者放在一起看，用真实的 ClickHouse 跑出两种物化视图的语义差。

## 纲要

本文只讲搬运这一段：Kafka 引擎表的参数语义、两种物化视图的落盘差别、位点提交与重复消费、以及应用侧消费者为什么是一条死路径。ClickHouse 的排序键选择、写入批次大小、表引擎调优不在这里展开。

- 两条链路并存：应用直写与引擎表搬运
- Kafka 引擎表的五个设置各管什么
- 两种物化视图：自带存储加回溯，与指向目标表不回溯
- AS 复制表结构的两个后果
- 位点以 block 为单位提交，at-least-once 从哪里来
- 重复行实测：同一份数据写两次得到两行
- 应用侧消费者的四处偏差与三条表名

## 两条链路并存

仓库里有两条把数据送进 ClickHouse 的路。

第一条是应用直写。上报接口收到请求，服务层拿 ClickHouse 客户端做一次 insert：

```ts
async tracking(params: { event_type: string; message: string }) {
    const res = await this.clickhouseClient.insert({
        table: 'base_monitor_storage',
        values: params,
        columns: ['event_type', 'message'],
        format: 'JSONEachRow',
    })
}
```

第二条是 Kafka 搬运。SQL 文件里建了三张表：一张 Kafka 引擎表接消息，一张 MergeTree 表存数据，一个物化视图把前者搬到后者。

这两条路的目标表不同。应用直写落到 `base_monitor_storage`，Kafka 搬运落到 `monitor_data`。查询侧读的是 `base_monitor_view`，它是 `base_monitor_storage` 上的物化视图。三个名字构成一张图：

| 表 | 引擎 | 由谁写入 | 被谁读取 |
|---|---|---|---|
| base_monitor_storage | MergeTree | 应用直写 | base_monitor_view 的来源 |
| base_monitor_view | MergeTree 加物化视图 | 由 storage 的插入触发 | 查询接口 |
| kafka_monitor | Kafka | Kafka 主题 | kafka_to_monitor_data 的来源 |
| monitor_data | MergeTree | kafka_to_monitor_data 写入 | 没有任何代码读 |
| kafka_to_monitor_data | 物化视图，指向 monitor_data | 由 kafka_monitor 的消费触发 | 只在 SQL 注释里被查 |

后三行是一个完整的搬运链路，但没有任何应用代码读 `monitor_data`。这条链路目前只存在于 SQL 文件里，属于可运行的样例，不承担生产流量。

## Kafka 引擎表的五个设置

引擎表的定义把消费行为全写进了 SETTINGS：

```sql
CREATE TABLE kafka_monitor (key String, value String)
ENGINE = Kafka
SETTINGS kafka_broker_list = 'localhost:9092',
         kafka_topic_list = 'monitor',
         kafka_group_name = 'monitor',
         kafka_format = 'JSONEachRow',
         kafka_num_consumers = 1;
```

五个设置各自决定一件事。

`kafka_broker_list` 决定连哪里，写的是单节点。多节点要写成逗号分隔的列表，且不包含协议前缀。

`kafka_topic_list` 决定订阅哪些主题，可以写多个，用逗号分隔。多个主题共用一套列定义，所以格式必须一致。

`kafka_group_name` 是消费组名，决定了位点存放在哪个组下。这个名字一改，等于换了一个全新的消费组，从配置的起始位置重新开始读。生产上误改这个名字会造成大面积重复消费或数据跳过。

`kafka_format` 决定反序列化方式。`JSONEachRow` 要求每条消息是一个完整 JSON 对象，字段名与表列名对应。字段多了会被忽略，字段少了按默认值填。

`kafka_num_consumers` 决定单个表启动几个消费者。它不能超过主题的分区数，超过的部分会闲置。写一意味着这个表最多用一个线程消费，是整个链路的吞吐上限之一。

列定义只有 `key` 与 `value` 两个字符串字段。这意味着消息体被原样存进 `value`，不解析字段。查询时要自己做 JSON 解析，或者在下游表里用 JSON 函数拆。

## 两种物化视图

仓库里的 `base_monitor_view` 是自带存储的形态：

```sql
CREATE MATERIALIZED VIEW base_monitor_view ENGINE = MergeTree()
ORDER BY tuple()
POPULATE
AS SELECT event_type, message, concat('acme', event_type) AS processed_message
FROM base_monitor_storage;
```

`kafka_to_monitor_data` 是指向目标表的形态：

```sql
CREATE MATERIALIZED VIEW kafka_to_monitor_data TO monitor_data
AS SELECT * FROM kafka_monitor;
```

两种形态的差别不只是写法。用 ClickHouse 24.8 的本地模式把两种都建出来跑了一遍，结果如下：

| 步骤 | 自带存储加回溯 | 指向目标表 |
|---|---|---|
| 建视图前源表已有三行 | 视图立即有三行 | 目标表零行 |
| 建视图后源表再插一行 | 视图变四行 | 目标表变一行 |
| 直接查询视图名 | 返回自己的数据 | 返回目标表的数据 |
| 能否同时声明 ENGINE 与 TO | 能 | 不能，报 Code 62 |

第一行是回溯行为。`POPULATE` 让视图在建表时把源表现有数据全量拉一遍，建完就有几行，取决于建表时源表里有几行：上表那一组源表预置了三行，视图建完立即三行；下面 Demo 只预置两行，建完就是两行。之后的插入照常触发视图，各自再加一行，变成四行与三行。指向目标表的形态没有 `POPULATE`，建视图之前的历史数据永远进不去。

第二行是增量行为。两种形态都能接住建表之后的插入，因为物化视图的本质是源表的插入触发器，与是否有回溯无关。

第三行容易被误解。指向目标表的物化视图本身不存数据，但可以直接按名字查，引擎会把查询转发给目标表。所以 SQL 文件末尾那句 `SELECT * FROM kafka_to_monitor_data` 是合法的，只是读到的是目标表的内容。

第四行是语法互斥。同时写 `ENGINE` 与 `TO` 会直接报错，原文是 `you can't declare both 'ENGINE' and 'TO [db].[table]'`，错误码 62。这条约束保证了存储位置只有一种可能：要么视图自己存，要么写进目标表。

两种形态的选择依据是目标表是否复用。如果目标表还要接别的写入方，用 TO；如果视图只服务自己，用自带存储加回溯更省事。

## AS 复制表结构的两个后果

`monitor_data` 的定义借用了源表的结构：

```sql
CREATE TABLE monitor_data AS kafka_monitor ENGINE = MergeTree() ORDER BY tuple();
```

`AS` 后面的表名会被用来复制列定义，`ENGINE` 覆盖引擎。实测确认了两件事。

第一件，列被完整复制。`DESCRIBE` 出来的结果是 `key String` 与 `value String`，与 Kafka 表一致。所以 `monitor_data` 存的是原始的键值对，不是拆开的业务字段。想在里头按事件类型聚合，得先用 JSON 函数取值。

第二件，数据不被复制。建表后目标表是零行，`AS` 只搬结构不搬内容。这一点在换引擎时很关键：如果 `AS` 连数据一起搬，把 Kafka 表当模板就会试图复制一个不存在的持久化数据集。

把这个写法与前面的 TO 物化视图连起来看，整条链路的列形状是这样的：Kafka 消息是一个 JSON 对象，被 `JSONEachRow` 解析后要求字段名匹配 `key` 与 `value`，所以消息体必须长成 `{"key":"1","value":"{...}"}` 这种双层结构。如果生产者发的是扁平的 `{"event_type":"click"}`，反序列化时找不到 `key` 列，会按默认值填空串，数据静默变形。

## 位点语义

Kafka 引擎表的消费是自动的，没有应用侧的 poll 循环。位点提交的粒度是一个插入 block：ClickHouse 从主题拉一批消息，攒成一个 block，写入目标表成功后提交这一批的位点。

这个模型决定了三件事。

第一，语义是至少一次。写入成功但提交失败，重启后会重新消费这一批，产生重复行。写入失败会整批重试，也会产生重复行。不提供恰好一次，因为提交与写入不在同一个事务里。

第二，重复的粒度是 block，不是消息。一批一千条里有一条坏数据，整批可能重试，重复的就是一千条。

第三，异常消息会让整条链路卡住。默认情况下反序列化失败会抛错，消费者停在原地重试同一条消息，后续消息全部堵住。要绕过就得显式配置错误处理模式，把坏消息旁路到一张错误表，或者设置跳过条数上限。

这三点在实际运维里的表现是：Kafka 侧看到位点不前进，ClickHouse 侧看不到新数据，日志里反复出现同一条解析错误。

重复行不会自动去重，因为目标表是普通 MergeTree。实测把同一行数据写两次，表里是两行，`SELECT DISTINCT` 之后才是一行。要真去重有两条路：换成带去重语义的引擎并按排序键合并，或者在查询侧用 `DISTINCT` 或 `GROUP BY` 兜住。两条路都要付代价，前者要求排序键能唯一标识一行，后者的聚合开销随数据量涨。

## 重复行的实测

用两张小表复现整条链路的行为，不依赖 Kafka：

```sql
CREATE TABLE src2 (key String, value String) ENGINE = MergeTree() ORDER BY tuple();
CREATE TABLE md (key String, value String) ENGINE = MergeTree() ORDER BY tuple();
CREATE MATERIALIZED VIEW mv2 TO md AS SELECT key, value FROM src2;

INSERT INTO src2 VALUES ('1', '{"event_type":"click"}');
INSERT INTO src2 VALUES ('1', '{"event_type":"click"}');
```

两次插入同样的内容，`md` 里是两行，`SELECT DISTINCT` 之后剩一行。这就是至少一次语义在存储侧的必然结果，与 Kafka 无关，是普通 MergeTree 没有主键去重的性质。

顺手还验证了两个边界。往 TO 物化视图直接插入是允许的，数据会写进目标表，而且绕过视图的 SELECT 变换：实测直插一行之后目标表从一行变两行。这在 `SELECT *` 的视图上无害，但如果视图里有字段拼接或过滤，直插会写入未经变换的数据，造成同一张表两种数据形状。另一个边界是列数不匹配，插入一条只有一个字段的记录，解析阶段直接报 Code 62，整条语句失败，不会部分写入。

## 应用侧消费者的四处偏差

仓库里还有一个 TypeScript 写的消费者，51 行，看起来是想在应用层做同样的事。它没有生效，原因有四个。

第一个是没被注册。`AppModule` 的 imports 里只有认证、版本、ClickHouse、应用四个模块，没有任何 Kafka 模块，这个服务类从未被实例化。

第二个是注册了也收不到消息。它用的是 `client.send('tracking', {})`，这是请求响应模式下的发送方法，返回一个可观察对象，订阅它等于订阅自己发出去的请求的响应，不是订阅主题。订阅主题应该用消息模式的处理函数，或者在需要单向投递时用 emit。

第三个是订阅了一个不存在的响应主题。初始化里调了两行：

```ts
this.kafkaClient.subscribeToResponseOf('tracking')
this.kafkaClient.bindTopics()
```

`subscribeToResponseOf` 的语义是声明我要接收某个主题的回复，用于请求响应模式。这里的主题是业务消息主题，没有对应的回复主题，声明它只会让客户端去订阅一个永远不会有人写的内部主题。

第四个是写入是空实现。`writeToClickHouse` 只打一行日志，方法体里注释写着这里将数据写入 ClickHouse，实际没有客户端调用。

四处叠加的结果是这个文件连编译产物都存在，但不产生任何行为。真正在跑的是第一条链路：HTTP 上报直接 insert。

这段代码的价值不在功能，在它暴露了一个常见的设计混乱：同一条数据既想走引擎表自动搬运，又想走应用层手动消费，两条路的语义完全不同，一条是至少一次加 block 提交，另一条要自己管位点、自己管重试、自己管背压。同时留两条，最后一定是一条废弃一条半死。

## 三条表名互不相通

把名字摊平看：

| 名字 | 谁写 | 谁读 | 状态 |
|---|---|---|---|
| base_monitor_storage | 应用 insert | 物化视图来源 | 活跃 |
| base_monitor_view | 由 storage 触发 | 查询接口 | 活跃 |
| kafka_monitor | Kafka 消费 | 物化视图来源 | 未启用 |
| monitor_data | kafka_to_monitor_data | 无 | 未启用 |
| kafka_to_monitor_data | 由 kafka_monitor 触发 | SQL 文件末尾的查询 | 未启用 |

前两行是生产路径，后三行是样例路径，两条路径在表名上没有任何交集。这意味着即使把 Kafka 链路启动起来，查询接口也读不到它的数据，因为查询读的是 `base_monitor_view`，而 Kafka 链路写的是 `monitor_data`。

要让两条链路合流，最小的改动是把 Kafka 链路的物化视图指向 `base_monitor_storage`。但列形状不匹配：storage 是 `event_type` 与 `message` 两个字段，Kafka 表是 `key` 与 `value`。要么在视图的 SELECT 里做字段映射，要么改 Kafka 表的列定义。这一步不做，两条链路永远平行。

## 口径

Kafka 没有起。位点提交粒度、至少一次语义、异常消息堵塞、消费者数量与分区数的关系，这四条来自引擎行为与官方文档，属于静态取证，没有实测数据。

ClickHouse 侧全部实跑，版本 24.8.14.39，本地模式，单机单线程，不开分布式表。实测覆盖回溯、增量、直查视图、ENGINE 与 TO 互斥、AS 的列复制与数据不复制、重复写入的行数、直插物化视图、列数不匹配八个场景。本地模式与集群模式的差别在分布式表与副本同步，本文结论不涉及这两块。

应用侧消费者的判定是静态读代码加模块注册表核对，没有启动 Nest 应用，因为没有可用的 Kafka 与 ClickHouse 连接。

```mermaid
flowchart LR
    P[生产者] --> T[Kafka 主题 monitor]
    T --> KE[Kafka 引擎表]
    KE --> MV1[物化视图 指向 monitor_data]
    MV1 --> MD[monitor_data 键值两列]
    MD -.-> Q1[无查询方]
    A[HTTP 上报] --> S[base_monitor_storage]
    S --> MV2[物化视图 自带存储 加 POPULATE]
    MV2 --> V[base_monitor_view]
    V --> Q2[查询接口]
    S -. 列形状不同 .-> MV1
```

## API 速览

| 语句或符号 | 作用 | 关键语义 |
|---|---|---|
| `ENGINE = Kafka` | 建消费表 | 消费行为全部由 SETTINGS 决定 |
| `kafka_group_name` | 消费组 | 改名字等于换位点，会造成重读或跳过 |
| `kafka_num_consumers` | 消费者数量 | 上限受分区数约束 |
| `CREATE MATERIALIZED VIEW ... ENGINE` | 自带存储的视图 | 可加 POPULATE 回溯，数据存在视图自己身上 |
| `CREATE MATERIALIZED VIEW ... TO` | 指向目标表 | 不回溯，可直接按视图名查，转发到目标表 |
| `POPULATE` | 建表时全量填充 | 只对自带存储的形态有效，与 TO 互斥 |
| `CREATE TABLE x AS y ENGINE` | 复制结构换引擎 | 只复制列定义，不复制数据 |
| `insert({ table, values, columns, format })` | 应用侧写入 | 列顺序必须与 columns 一致 |

两个易错点。`POPULATE` 与 `TO` 不能同时写，报错码 62。`AS` 只搬结构，换引擎建表之后表是空的，别指望它带数据。

## Demo 简单示例

一段可以直接在本地模式跑完的脚本，验证回溯与增量的差别：

```sql
DROP TABLE IF EXISTS s;
CREATE TABLE s (event_type String, message String) ENGINE = MergeTree() ORDER BY tuple();
INSERT INTO s VALUES ('click', '{"a":1}'), ('scroll', '{"a":2}');

CREATE MATERIALIZED VIEW v_own ENGINE = MergeTree() ORDER BY tuple() POPULATE AS
SELECT event_type, message, concat('acme-', event_type) AS processed FROM s;

SELECT '建表后', count() FROM v_own;

INSERT INTO s VALUES ('keydown', '{"a":3}');
SELECT '插入后', count() FROM v_own;

CREATE TABLE t (event_type String, message String) ENGINE = MergeTree() ORDER BY tuple();
CREATE MATERIALIZED VIEW v_to TO t AS SELECT event_type, message FROM s;
SELECT 'TO 形态建完', count() FROM t;

INSERT INTO s VALUES ('pointerdown', '{"a":4}');
SELECT 'TO 形态插入后', count() FROM t;
```

输出依次是两行、三行、零行、一行。第三行与第四行的对比就是两种形态的核心差别：带 POPULATE 的视图建完就有历史数据，指向目标表的视图只接住建表之后的插入。

把最后一段的 `CREATE MATERIALIZED VIEW` 改成同时写 ENGINE 与 TO，会立刻收到错误码 62。这个错误可以作为是否符合语法的自检。

## 项目难点与解决方案

第一个难点是回溯与否取决于形态，而不是配置。要回溯只能选自带存储加 POPULATE，要复用目标表只能选 TO，两者不可兼得。解决方案是先问目标表还有没有别的写入方，有就选 TO 并在上线前手工补一次历史数据，没有就选带 POPULATE 的形态。

第二个难点是列形状在链路中间被固定。Kafka 表声明成键值两列，下游表用 AS 复制，于是整个链路的列形状被第一次建表决定，后续改字段要动三张表。解决方案是在 Kafka 表上就按业务字段声明，让 JSONEachRow 直接解析成业务列，而不是把整个消息体塞进一个字符串。

第三个难点是重复消费无法在存储侧自动消除。普通 MergeTree 没有主键去重，至少一次语义必然产生重复行。解决方案是在查询侧做聚合，或者换成按唯一键合并的引擎，前者成本随数据量涨，后者要求键能唯一标识一行。

第四个难点是两条链路并存时的语义冲突。引擎表自动搬运不需要应用代码，应用侧消费者要自己管位点与重试，两者同时存在必然有一条是死代码。解决方案是选一条，把另一条的入口删掉，避免后来者按错误的样例继续扩展。

## 面试考点精讲

### 题目1：带有 POPULATE 的物化视图与指向目标表的物化视图，差别在哪

【标准答案】

差别在存储位置与历史数据两件事上。① 带 ENGINE 的物化视图自己存数据，`POPULATE` 让它在建表时把源表现有数据全量拉一遍，所以建完就有历史；后续源表插入继续触发它，增量也会进来。② 带 TO 的物化视图自己不存数据，写入直接进目标表，建表之前的历史数据不会补，只接住建表之后的插入。③ 两者都可以直接按视图名查询，TO 形态的查询会被转发给目标表，所以看起来像有数据，实际数据在目标表里。

实测对照很直观：源表先有三行，建带 POPULATE 的视图后视图立即有三行；同样三行建 TO 形态的视图，目标表是零行，直到再插一行才变一行。

② 语法上两者互斥。同时声明 ENGINE 与 TO 会报错，错误码 62，原文说不能同时声明两者。这条约束保证了数据只有一处落点，不会出现既写自己又写目标表的歧义。

③ 选择依据是目标表是否被复用。目标表还要接别的写入方，选 TO；视图只服务自己，选自带存储，省掉手工补历史数据的步骤。

【场景延伸】

- 从 MySQL 同步到 ClickHouse 时常用 TO 形态，因为目标表还接批量导入，历史数据由导入任务补。
- 日志聚合场景常用自带存储加 POPULATE，因为视图就是最终表，没有别的写入方。
- 如果建视图时源表很大，POPULATE 会阻塞建表语句直到全量读完，生产上要评估这个时间窗口。

【追问】

- 问：TO 形态漏掉的历史数据怎么补？答：用 INSERT INTO 目标表 SELECT 从源表补一次，补之前要确认没有并发写入，否则会重复。补完之后新数据由视图继续搬。
- 问：POPULATE 期间源表还在写入会怎样？答：ClickHouse 会先拿一个快照再读，快照之后的插入由触发器搬到视图，不会丢，但快照点的选择不可控，可能重复也可能按时间顺序错位。
- 问：能不能先建不带 POPULATE 的视图再手工补数据？答：可以，效果等价于手动版 POPULATE，还能控制补数据的批次大小，适合源表特别大的场景。

【易错】

常见错误是认为 TO 形态也会自动回溯。它不会，建表前的数据永远进不去。另一个错误是以为可以直接往 TO 形态的视图里插数据来补历史，实测这是允许的，但会绕过视图的 SELECT 变换，写入未经加工的数据。

### 题目2：Kafka 引擎表的位点是怎么提交的，为什么会重复消费

【标准答案】

位点以插入 block 为单位提交，语义是至少一次。① 引擎表在后台持续从主题拉消息，攒够一个 block 后写入目标表，写成功才提交这一批的位点。② 写入成功但提交失败时，重启后会从上一个已提交的位点重新拉，这一批数据被再写一遍。③ 写入失败会整批重试，重试成功前位点不动，重试成功后又可能因为前面的原因重复，所以重复的范围是整批而不是单条。

这个模型有三个直接后果。重复行不会自动去重，因为目标表是普通 MergeTree，没有主键合并语义，实测同一行写两次得到两行。重复的粒度是 block，一批一千条里有一条异常，重试的就是一千条。异常消息默认会让链路停住，消费者卡在同一条消息上反复重试，后续消息全部堵住，表现是位点不前进、日志反复报同一条解析错误。

② 要控制重复只有两条路。查询侧做聚合或去重，代价是每次查询都要付这个成本；或者换成按唯一键合并的引擎，代价是要求键能唯一标识一行，且合并有延迟。

③ 要把链路从堵塞中救出来，需要显式配置错误处理：把反序列化失败的消息旁路到一张错误表，或设置可跳过的坏消息条数上限。两个配置都不改语义，只改失败时的行为。

【场景延伸】

- 监控数据通常能容忍重复，因为聚合时用去重计数或按时间窗口归并，重复一条不影响趋势判断。
- 计费类数据不能容忍重复，必须在写入目标表之前生成幂等键，或者在目标表上用合并引擎按幂等键去重。
- 主题分区数决定消费并行度上限，`kafka_num_consumers` 超过分区数没有收益，只会多占连接。

【追问】

- 问：为什么不做恰好一次？答：恰好一次需要写入与位点提交在同一个事务里，Kafka 的位点存在 Kafka 侧，ClickHouse 的写入在本地，跨系统事务的成本远高于重复去重的成本。
- 问：重复消费会不会导致数据无限增长？答：不会无限，重复量取决于重启与重试次数，每次重复的量是一批。长期看需要定期按幂等键合并，否则误差会累积。
- 问：消费组名改了会怎样？答：等于换了一个全新的消费组，位点从配置的起始位置重新算，可能从头重读整个主题，也可能从最新位置开始，取决于配置，两种都会造成数据错乱。

【易错】

最容易错的是以为位点按消息提交。它是按 block 提交的，一批失败整批重来。另一个错误是把消费组名当成普通配置随手改，它直接决定位点的归属。

### 题目3：仓库里同时有应用侧消费者与引擎表搬运，该怎么收

【标准答案】

先判断哪条路径真的在承担流量，再把另一条删掉。① 应用侧消费者没有被模块注册，即使注册了也用错了方法：`send` 是请求响应模式的发送，不是订阅；`subscribeToResponseOf` 声明的是回复主题，而业务主题没有回复；写入方法是空实现。三处叠加说明它从未运行过。

② 引擎表搬运链路完整，但落在 `monitor_data` 上，而查询接口读的是 `base_monitor_view`，两者没有交集。它是一条可运行的样例，不承担生产流量。

③ 真正承担流量的是第三条路：HTTP 上报直接 insert 到 `base_monitor_storage`，物化视图带 POPULATE 把数据搬到查询用的视图。这条路最短，没有中间件，延迟可控，缺点是应用要承担写入压力，且没有缓冲。

收的方式取决于目标。如果只想让仓库干净，删掉未注册的消费者类，把 Kafka 的 SQL 注释成样例。如果想让 Kafka 真正接管写入，要改三处：把应用侧 insert 换成投递到主题；把 Kafka 链路的物化视图指向 `base_monitor_storage` 并做列映射；给查询侧加一层去重，因为搬运动会带来重复行。

② 判断依据不是哪种架构更先进，是当前流量形态。上报量在每秒几百条的规模，直写完全撑得住，引入 Kafka 只是多一个要运维的组件。上报量到每秒几万条或者需要削峰，Kafka 的缓冲价值才出现。

③ 如果要合流，最需要注意的是列形状。Kafka 表声明成键值两列，下游用 AS 复制，改字段要动三张表。合流时应该先在 Kafka 表上按业务字段声明，再做映射，否则会把键值结构一路带到查询层。

【场景延伸】

- 只做演示与教学时，两套链路并存是可以接受的，但要在文档里标清楚哪条是生产路径。
- 需要回放历史数据时，Kafka 的保留期是天然的数据源，直写没有这个能力，这是引入中间件的真实理由之一。
- 需要在多个下游复用同一份上报数据时，Kafka 的价值高于缓冲，因为它把一份数据分发给多个消费者。

【追问】

- 问：为什么不直接把查询改成读 monitor_data？答：列形状不同。monitor_data 是键值两列，查询层需要按事件类型过滤与聚合，要么在 SQL 里解析 JSON，要么改表结构。改表结构又会破坏 AS 复制的前提。
- 问：删掉应用侧消费者会不会丢功能？答：不会，它没有功能。它的写入方法是空实现，删掉不改变任何行为。
- 问：合流之后重复行怎么处理？答：在查询侧按事件 id 去重，或者在目标表用合并引擎按幂等键合并。前者简单但有查询成本，后者需要保证键唯一。

【易错】

常见错误是看到两套实现就以为是一主一备。这里是一条死代码加一条样例，不是高可用设计。另一个错误是直接改 Kafka 视图指向 storage 却不做列映射，写进去的会是键值两列对不上字段的空值。

## 参考文档

| 主题 | 链接 |
|---|---|
| Kafka 表引擎的参数说明 | https://clickhouse.com/docs/en/engines/table-engines/integrations/kafka |
| 物化视图与 TO 子句 | https://clickhouse.com/docs/en/sql-reference/statements/create/view |
| POPULATE 的语义与限制 | https://clickhouse.com/docs/en/sql-reference/statements/create/view#materialized-view |
| MergeTree 的去重与合并 | https://clickhouse.com/docs/en/engines/table-engines/mergetree-family/mergetree |
| Kafka 消费组与位点 | https://kafka.apache.org/documentation/#consumerconfigs |
| ClickHouse 的 JSONEachRow 格式 | https://clickhouse.com/docs/en/interfaces/formats |
| 至少一次与恰好一次的取舍 | https://www.confluent.io/blog/exactly-once-semantics-are-possible-heres-how-apache-kafka-does-it/ |

## 总结

搬运这一段的三件事各有答案，且答案之间不兼容：物化视图决定历史数据能不能进来，引擎表的设置决定位点怎么提交，目标表的引擎决定重复行会不会被消掉。三者组合出来的是一个至少一次、按批重复、不做去重的链路。

仓库里的实际情况是三条路并存：一条直写承担流量，一条引擎搬运只有 SQL，一条应用消费者从未注册。真正要做的不是把三条合成一条，是先承认只有一条在跑，再决定留哪条。

留下的那条最好加两个东西：一个能区分历史与增量的补数脚本，一个能解释重复行来源的查询口径。这两样比换架构更能减少线上的困惑。
