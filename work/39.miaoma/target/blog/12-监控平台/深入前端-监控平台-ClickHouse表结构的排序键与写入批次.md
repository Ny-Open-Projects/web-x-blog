# 深入前端: 监控平台-ClickHouse表结构的排序键与写入批次

> 读 `sql/base_monitor.sql`、`sql/kafka-clickhouse-view.sql`、`fundamentals/clickhouse/clickhouse.module.ts` 与 `modules/version/version.service.ts`：`ORDER BY tuple()` 到底意味着什么、为什么每次插一行会在后台堆出成千上万个 part、物化视图的 `POPULATE` 有什么代价、Kafka 引擎表用 `JSONEachRow` 配 `key` 与 `value` 两列为什么会解析失败，以及写入批次应该在哪一层攒。

## 纲要

- 问题背景：列存数据库的写入方式决定查询性能
- 两条写入路径与两张表
- `base_monitor_storage` 的四个建模决策
  - 只有两列的表能存什么
  - `ORDER BY tuple()` 的实际后果
  - 缺失的分区与 TTL
  - `String` 与 `LowCardinality`
- 物化视图 `base_monitor_view`
  - `POPULATE` 的语义与风险
  - 视图里做字符串拼接的代价
- Kafka 引擎表的三处不匹配
  - `key` / `value` 与 `JSONEachRow`
  - `CREATE TABLE AS` 不继承引擎设置
  - 物化视图的方向
- 写入路径审计
  - 每次一行的代价
  - 用 `GET` 写数据
  - `insert` 的返回值与 summary
- 批量写入的三种做法
- 查询路径：为什么查视图
- 连接池与模块注册
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 验证与边界
- 参考文档
- 总结

## 问题背景：列存数据库的写入方式决定查询性能

ClickHouse 的写入模型与 MySQL 完全不同。一次 `INSERT` 会在磁盘上生成一个新的 part 目录，后台线程定期把多个 part 合并成更大的 part。查询时按主键索引跳过不相关的 granule（颗粒，默认 8192 行一块）。

这个模型推导出两条硬约束：

- 主键决定索引能不能用。主键为空时，所有查询都要扫全表。
- part 数量决定写入吞吐与查询稳定性。每次插一行就产生一个 part，插入频率一高，后台合并跟不上，就会触发「too many parts」拒绝写入。

监控数据的特征是「写多读少、按时间范围查、维度有限」。这三个特征决定了表结构应该怎么设计，而本项目的建表脚本恰好在这三点上都没对齐。

## 两条写入路径与两张表

```mermaid
flowchart LR
    subgraph 路径一 应用直写
        A1[GET /api/tracking] --> A2[VersionService.tracking]
        A2 -->|"insert 每次一行"| A3[base_monitor_storage]
        A3 --> A4[base_monitor_view]
    end
    subgraph 路径二 Kafka 管道
        B1[Kafka monitor 主题] --> B2[kafka_monitor Kafka 引擎表]
        B2 --> B3[kafka_to_monitor_data 物化视图]
        B3 --> B4[monitor_data MergeTree]
    end
    A4 --> C[VersionService.span 查询]
    B4 -.未使用.-> C
```

两条路径对应两套表，互不相通。应用侧走的是 `base_monitor_storage` 与它的物化视图，Kafka 侧走的是 `kafka_monitor` 与 `monitor_data`。

查询接口 `span` 读的是第一条路径的视图，第二条路径的表从来没有被读过。Kafka 侧的消费者实现也是空的（`writeToClickHouse` 只有一行日志），这条管道在本项目里是「建好待接」。

## `base_monitor_storage` 的四个建模决策

```sql
CREATE TABLE
    base_monitor_storage (
        event_type String,
        message String
    ) ENGINE = MergeTree ()
ORDER BY
    tuple ();
```

### 只有两列的表能存什么

两列：`event_type`（事件类型）与 `message`（消息内容，注释说是 JSON 格式）。

这个设计的意图是「先用最小结构把数据接进来，后续在视图里解析」。它的问题在于丢掉了所有可用于分区与排序的维度：没有时间列、没有应用标识、没有用户标识、没有页面路径。

监控数据的查询模式通常是「某个应用最近一小时的所有错误」。这张表既不能按时间范围裁剪 part（没有分区），也不能按应用过滤（没有列），唯一能做的就是全表扫描再在内存里解析 JSON。

`message` 存 JSON 而不用 `JSON` 类型，也是刻意的保守选择：ClickHouse 的 `JSON` 类型在早期版本是实验特性，用 `String` 加查询时解析更稳。代价是每次查询都要 `JSONExtractString` 之类的函数，无法建立二级索引。

### `ORDER BY tuple()` 的实际后果

`ORDER BY tuple()` 是「空排序键」，等价于「不定义主键」。

MergeTree 的主键由 `ORDER BY` 决定，主键用于生成稀疏索引。排序键为空时，索引里只有一个条目，所有查询都只能全表扫描。

`ORDER BY tuple()` 是合法写法，官方文档里就把它作为「不需要排序」时的手段：它表示空排序键、没有主键。不合法的是省略 `ORDER BY`——MergeTree 必须写 `ORDER BY`（或只写 `PRIMARY KEY`）。所以这个写法不是语法妥协，而是一个明确的建模选择：问题不在能不能写，而在选了「不排序」之后查询只能全表扫描。

对本项目来说，表里没有时间列，也确实没有可排序的字段。但这不等于「只能不排序」，正确做法是先补列再排序：

```sql
CREATE TABLE base_monitor_storage
(
    event_type LowCardinality(String),
    message String,
    app_id String,
    created_at DateTime64(3) DEFAULT now64(3)
)
ENGINE = MergeTree
PARTITION BY toYYYYMM(created_at)
ORDER BY (app_id, event_type, created_at)
TTL toDateTime(created_at) + INTERVAL 90 DAY;
```

四处变化：`event_type` 改 `LowCardinality`（去重字典编码，适合取值有限的列）、补 `app_id` 与 `created_at`、分区按月、排序键按「应用 + 事件类型 + 时间」、加 90 天 TTL。

排序键的顺序很关键。`app_id` 放第一位因为查询几乎总是先限定应用；`created_at` 放最后因为它是范围条件，范围条件放最后才能让前面两列的前缀索引充分发挥作用。

### 缺失的分区与 TTL

没有 `PARTITION BY`，所有数据在同一个 part 集合里。后果有两个：

- 删历史数据只能 `ALTER TABLE ... DELETE`，这是重量级操作，会重写整个 part。
- 按时间范围查询无法做分区裁剪，必须扫所有 part。

监控数据的价值随时间快速衰减。90 天前的原始性能数据几乎没有查询价值，却占着磁盘并拖慢合并。TTL 是 ClickHouse 里成本最低的数据治理手段，建表时就应该加上。

### `String` 与 `LowCardinality`

`event_type` 的取值是有限的几个（`error`、`unhandledrejection`、`metric` 之类）。有限取值的字符串列用 `LowCardinality(String)` 会有显著的压缩收益，因为 ClickHouse 会维护一个字典，实际存储字典索引而不是完整字符串。

注意 `LowCardinality` 不适合取值无限的列（比如 `message`）。用在错误的地方反而会拖慢写入，因为字典需要维护。

## 物化视图 `base_monitor_view`

```sql
CREATE MATERIALIZED VIEW base_monitor_view ENGINE = MergeTree ()
ORDER BY
    tuple () -- 定义排序规则
    POPULATE -- 立即填充数据
    AS
SELECT
    event_type,
    message,
    concat ('前缀', event_type) AS processed_message
FROM
    base_monitor_storage;
```

### `POPULATE` 的语义与风险

`POPULATE` 让物化视图在创建时把基表的现有数据全部导入。

官方文档明确不建议使用，原因有两条。第一，`POPULATE` 期间写入基表的数据不会被视图捕获（视图在填充完成前不接收新数据）。第二，填充过程是同步的，基表大了会阻塞。

对监控场景，第二条更现实：基表一旦有几千万行，重新建视图会卡住整个迁移。

不使用 `POPULATE` 的做法是创建空视图，然后手动 `INSERT INTO view SELECT ... FROM base` 补历史数据。这样可控，也能在低峰期做。

### 视图里做字符串拼接的代价

`concat('前缀', event_type) AS processed_message` 这一列在语义上没有价值：把固定前缀拼到事件类型前面，既不增加信息量，也不能用于过滤（谁会用「前缀+类型」做查询条件）。

它带来的是实际成本：每个被插入的视图行都多存一份冗余字符串，视图的存储翻倍，查询时多一列传输。

这条 SQL 的另一个问题是前缀是品牌名，属于源码里需要清理的内容。写博客时这段 SQL 不能原样贴，只能改写。

视图的排序键同样是 `tuple()`，问题与基表一致。视图的查询模式通常也是「按类型 + 时间」，排序键应该照抄基表的改法。

## Kafka 引擎表的三处不匹配

```sql
CREATE TABLE kafka_monitor
(
    key   String,
    value String
) ENGINE = Kafka
      SETTINGS kafka_broker_list = 'localhost:9092',
          kafka_topic_list = 'monitor',
          kafka_group_name = 'monitor',
          kafka_format = 'JSONEachRow',
          kafka_num_consumers = 1;
```

### `key` / `value` 与 `JSONEachRow`

`kafka_format = 'JSONEachRow'` 表示「消息体是每行一个 JSON 对象，键名对应列名」。

表里只有 `key` 与 `value` 两列，所以 ClickHouse 期待的消息是：

```json
{"key": "some-key", "value": "{\"event_type\":\"error\"}"}
```

而实际发到 Kafka 的消息是什么形状？取决于生产端。如果生产端直接发业务 JSON（`{"event_type":"error","message":"..."}`），ClickHouse 找不到名为 `key` 的列，解析失败，消息被跳过。

正确的组合有两种：

- 消息是结构化业务 JSON，列名与 JSON 键一致，用 `JSONEachRow`。
- 消息是原始字符串（可能不是合法 JSON），用 `JSONAsString`，表里只留一个 `String` 列。

`key` 与 `value` 这个列名组合来自 Kafka 的「键值对」心智模型，但 ClickHouse 的 Kafka 引擎不消费 Kafka 的 key，只消费 message 的 value。用 `key` 与 `value` 做列名是一种误导。

### `CREATE TABLE AS` 不继承引擎设置

```sql
CREATE TABLE monitor_data AS kafka_monitor ENGINE = MergeTree() ORDER BY tuple();
```

`CREATE TABLE ... AS other_table` 复制的是**列结构**，不复制引擎参数。所以 `monitor_data` 得到的是 `key String, value String` 两列，引擎是 `MergeTree`，`ORDER BY tuple()`。

这个写法本身是合法的，但有两点要注意。

第一，`monitor_data` 的列是 `key` 与 `value`，落库后想按业务字段查询，只能在 `value` 上做 JSON 解析。这与 `base_monitor_storage` 的 `message` 是同一类问题。

第二，`ORDER BY tuple()` 同样让索引失效。这条管道的表结构问题与第一条路径完全一样。

### 物化视图的方向

```sql
CREATE MATERIALIZED VIEW kafka_to_monitor_data TO monitor_data AS
SELECT * FROM kafka_monitor;
```

`TO monitor_data` 表示「写入目标表」，这是物化视图的另一种形式：视图本身不存数据，只做搬运。

这个方向是正确的（`TO` 形式比自带引擎的形式更清晰，也避免了视图自身的存储开销），但它与 `base_monitor_view` 的写法不一致。同一个项目里两种物化视图风格并存，增加了理解成本。

## 写入路径审计

```typescript
async tracking(params: { event_type: string; message: string }) {
    const res = await this.clickhouseClient.insert({
        table: 'base_monitor_storage',
        values: params,
        columns: ['event_type', 'message'],
        format: 'JSONEachRow',
    })

    Logger.log('Query result', JSON.stringify(res.summary))
}
```

### 每次一行的代价

`values: params` 是一个对象，也就是一行。每调用一次 `tracking` 就产生一次 `INSERT`，每次 `INSERT` 生成一个 part。

ClickHouse 有两个与 part 数相关的阈值：活跃 part 数超过 `parts_to_delay_insert` 开始人为降速，超过 `parts_to_throw_insert` 直接拒绝写入。这两个值随版本变化：旧版本默认是 150 与 300，新版本是 1000 与 3000，具体以 `system.merge_tree_settings` 为准。一行一插的场景下，每秒几十次写入就能在几分钟内堆到阈值。

日志里那句 `Query result` 打印的是 `res.summary`，包含写入行数、字节数、耗时。它可以用来观察单次写入的开销：一行数据的 `written_rows` 是 1，`elapsed_ns` 通常在毫秒级。也就是说，一行数据的写入代价与一千行差不多，吞吐完全被 part 生成开销吃掉。

### 用 `GET` 写数据

路由是：

```typescript
@Get('tracking')
tracking(@Query() params: { event_type: string; message: string }) {
    return this.versionService.tracking(params)
}
```

用 `GET` 做写入有三个问题。

第一，语义错位。`GET` 应该是幂等、无副作用的，代理与 CDN 可能会缓存或预取，导致重复写入或丢失写入。

第二，参数限制。数据放在 URL 查询串里，长度受浏览器与服务器限制（通常 2KB 到 8KB），而错误消息的堆栈很容易超长，超长会被截断或直接 414。

第三，日志泄露。查询串会出现在访问日志、网关日志、浏览器历史里。错误堆栈里可能包含用户数据或接口路径。

正确的做法是 `POST` 加 `@Body()`，配合上限校验。

### `insert` 的返回值与 summary

`@clickhouse/client` 的 `insert` 返回 `{ query_id, executed, response_headers, summary }`。`summary` 里有 `written_rows`、`written_bytes`、`elapsed_ns`。

代码只打印了 `summary`，没有检查是否成功。`insert` 在网络或权限问题时不会抛错而是返回 `executed: false`，此时如果只打印日志，数据就悄悄丢了。

## 批量写入的三种做法

```mermaid
flowchart TB
    subgraph 客户端攒批
        A1[业务调用 send] --> A2[内存队列]
        A2 --> A3{"达到 500 条或 5 秒"}
        A3 --> A4[一次 insert 多行]
    end
    subgraph async_insert
        B1[每次 insert 一行] --> B2[ClickHouse 服务端缓冲]
        B2 --> B3{"达到阈值"}
        B3 --> B4[落盘成 part]
    end
    subgraph Buffer 表
        C1[写入 Buffer 表] --> C2[内存缓冲]
        C2 --> C3[按条件刷到目标表]
    end
```

**客户端攒批**是最可控的方式：在服务端维护一个队列，达到条数或时间阈值时一次 `insert` 多行。代价是需要处理进程重启时的队列丢失，以及「最后一批」的刷新时机。

**`async_insert`** 是 ClickHouse 的服务端缓冲：客户端仍然一行一插，服务端把多次小插入合并成一次 part 落盘。开启方式是在连接参数或查询级别设置 `async_insert=1`、`wait_for_async_insert=1`。这个方案对应用代码零侵入，是最省事的选择。

**`Buffer` 表**是 ClickHouse 的引擎级缓冲：建一张 `Buffer` 引擎的表指向目标表，写入先落内存，按阈值刷到目标表。缺点是进程崩溃时缓冲数据丢失，且 `Buffer` 表在高并发下有已知的锁竞争问题。

对本项目来说，改造顺序应该是：先把 `tracking` 改成 `POST` 加批量，再开 `async_insert` 兜底。两者不冲突。

## 查询路径：为什么查视图

```typescript
const query = `
    SELECT * FROM base_monitor_view;
`
const res = await this.clickhouseClient.query({ query })
const queryResult = await res.json()
return queryResult.data
```

`span` 查的是物化视图，不是基表。这本身没错，视图里就是同一批数据加一个冗余列。

问题在于 `SELECT *` 没有 `LIMIT`、没有时间过滤、没有 `FORMAT` 声明。`res.json()` 会把整个结果集读进内存再解析，数据量一大直接 OOM。

`@clickhouse/client` 的 `query` 默认返回流式结果，`json()` 是全量读取。正确做法是加 `LIMIT`，或者用 `stream()` 逐块处理。

另外 `Logger.log('Query result', queryResult)` 把整个结果集打进日志。这一行在数据量小时无害，数据量大时会撑爆日志文件。

## 连接池与模块注册

```typescript
@Global()
@Module({})
export class ClickhouseModule {
    static forRoot(options: { url: string; username: string; password: string }): DynamicModule {
        return {
            module: ClickhouseModule,
            providers: [
                {
                    provide: 'CLICKHOUSE_CLIENT',
                    useFactory: () => {
                        return createClient(options)
                    },
                },
            ],
            exports: ['CLICKHOUSE_CLIENT'],
        }
    }
}
```

三个设计点。

第一，`@Global()` 加 `forRoot` 是标准的动态模块写法，`forRoot` 返回的 `DynamicModule` 里 `module` 指向自身，避免循环。

第二，`createClient(options)` 只创建一次，靠 Nest 的单例保证。注释里写「确保只初始化一次客户端」，实际上单例由 DI 容器保证，不需要额外逻辑。

第三，配置硬编码在 `app.module.ts` 里：

```typescript
ClickhouseModule.forRoot({
    url: process.env.CLICKHOUSE_URL ?? 'http://localhost:8123',
    username: process.env.CLICKHOUSE_USER ?? 'default',
    password: process.env.CLICKHOUSE_PASSWORD!,
})
```

凭据靠调用处手工从环境变量取，没有走 `ConfigModule` 的校验、默认值管理与集中注入。这类配置应该和数据库配置一样由 `ConfigModule` 统一提供。数据库配置（`config/database.ts`）已经这么做了，ClickHouse 却没有，属于不一致。

连接池参数也没配：`createClient` 支持 `max_open_connections`、`request_timeout` 等选项，默认值在低并发下够用，高并发时会出现请求排队。

## API 速览

| 名称 | 位置 | 签名 / 语句 | 作用 | 关键细节 |
|---|---|---|---|---|
| `base_monitor_storage` | `sql/base_monitor.sql` | `MergeTree ORDER BY tuple()` | 主存储表 | 无分区、无 TTL、索引失效 |
| `base_monitor_view` | `sql/base_monitor.sql` | 物化视图 + `POPULATE` | 加工视图 | 多一个拼接列 |
| `kafka_monitor` | `sql/kafka-clickhouse-view.sql` | `ENGINE = Kafka` | 消息入口 | `key`/`value` 与 `JSONEachRow` 冲突 |
| `monitor_data` | `sql/kafka-clickhouse-view.sql` | `MergeTree ORDER BY tuple()` | 落库表 | `AS` 只复制列结构 |
| `ClickhouseModule.forRoot` | `fundamentals/clickhouse/clickhouse.module.ts` | `(options) => DynamicModule` | 客户端注册 | 凭据硬编码在调用处 |
| `VersionService.tracking` | `modules/version/version.service.ts` | `(params) => Promise<void>` | 单行写入 | 未检查 `executed` |
| `VersionService.span` | 同上 | `() => Promise<any>` | 全表查询 | `SELECT *` 无 LIMIT |
| `@clickhouse/client` 的 `insert` | 依赖 | `({ table, values, columns, format })` | 写入 | 支持数组批量 |

## Demo 简单示例

下面的建表语句可以直接在 ClickHouse 里执行，对比「原结构」与「改造后」的查询计划差异。

```sql
-- 原结构：无排序键、无分区
CREATE TABLE demo_origin
(
    event_type String,
    message    String
)
ENGINE = MergeTree()
ORDER BY tuple();

-- 改造后：低基数列 + 时间列 + 分区 + 排序键 + TTL
CREATE TABLE demo_fixed
(
    event_type LowCardinality(String),
    message    String,
    app_id     String,
    created_at DateTime64(3) DEFAULT now64(3)
)
ENGINE = MergeTree
PARTITION BY toYYYYMM(created_at)
ORDER BY (app_id, event_type, created_at)
TTL toDateTime(created_at) + INTERVAL 90 DAY;

-- 各插 10 万行做对比
INSERT INTO demo_origin
SELECT 'error', concat('{"msg":"e', toString(number), '"}')
FROM numbers(100000);

INSERT INTO demo_fixed (event_type, message, app_id, created_at)
SELECT 'error',
       concat('{"msg":"e', toString(number), '"}'),
       concat('app-', toString(number % 10)),
       now64(3) - INTERVAL (number % 90) DAY
FROM numbers(100000);

-- 观察 part 数量
SELECT table, count() AS parts, sum(rows) AS rows
FROM system.parts
WHERE active AND table IN ('demo_origin', 'demo_fixed')
GROUP BY table;

-- 观察索引使用情况
EXPLAIN indexes = 1
SELECT count() FROM demo_fixed
WHERE app_id = 'app-1' AND created_at >= now() - INTERVAL 1 DAY;

EXPLAIN indexes = 1
SELECT count() FROM demo_origin WHERE event_type = 'error';
```

第一个 `EXPLAIN` 会显示 `Granules` 与 `Selected` 的比例明显小于 1：`app_id` 有 10 个取值，`created_at` 铺满最近 90 天，条件只命中其中很小一部分 granule，排序键的稀疏索引生效了。第二个查询没有排序键可用，`Selected` 与 `Granules` 相等，是全量扫描。

这里的前提是示例数据本身要有区分度。如果 10 万行的 `app_id` 全是 `'app-1'`、`created_at` 又都取默认值落在同一时刻，条件会命中全部行，所有 granule 都被选中，比值就是 1，看不出索引的任何作用。

## 项目难点与解决方案

**难点一：两列的表装不下监控数据的查询维度。**

`event_type` 与 `message` 两列能「存下」数据，但支撑不了「按应用、按时间、按页面查错误」。补列是必须的，而补列意味着改表结构与改写入代码，属于跨层变更。折中方案是在 `message` 里强制包含 `app_id` 与 `timestamp` 字段，然后用 `JSONExtract` 建投影列：

```sql
ALTER TABLE base_monitor_storage
ADD COLUMN app_id String MATERIALIZED JSONExtractString(message, 'app_id');
```

`MATERIALIZED` 列在写入时自动计算，不占写入方带宽，但它进不了已经建好的表的排序键。`ORDER BY` 在创建表时确定，后续新增的列要与排序键沾边，只能新建表再 `INSERT SELECT` 把数据迁过去，这属于停机级操作。所以真要靠投影列排序，就得在建表前把列定下来。

**难点二：每次一行的写入在数据量上来后必然触发限流。**

改造必须做，且要选对层次。客户端攒批最可控但要处理进程退出时的刷新；`async_insert` 零侵入但受服务端配置影响；`Buffer` 表最省代码但丢数据风险最高。监控场景建议客户端攒批加 `async_insert` 双保险。

**难点三：`POPULATE` 让视图迁移变成停机操作。**

基表有数据后重建视图只能靠 `POPULATE`，而它会阻塞。正确流程是：建空视图、手动补历史、切换读取方。这个流程要在数据量还小的时候演练一次，否则真到迁移时会手忙脚乱。

**难点四：Kafka 引擎表的列名与格式互相矛盾。**

`key`/`value` 两列配 `JSONEachRow` 只在「生产端发的就是 `{"key":...,"value":...}`」时成立。要先确认生产端的消息形状，再决定用 `JSONEachRow` 还是 `JSONAsString`。这不是能靠猜解决的事，必须抓一条真实消息看。

## 面试考点精讲

### 题目一：`ORDER BY tuple()` 意味着什么

**【标准答案】**
> 它意味着不定义主键。MergeTree 的主键由 `ORDER BY` 决定，排序键为空时稀疏索引里只有一个条目，所有查询都退化成全表扫描。

① **主键来源**：MergeTree 没有独立的主键声明，`ORDER BY` 就是主键，`PRIMARY KEY` 只能是它的前缀。写 `ORDER BY tuple()` 等于告诉引擎「这批数据不需要有序」，引擎也就不生成可用于定位的索引条目。

② **索引机制**：稀疏索引按 granule 记录主键值，默认 8192 行一个 granule，索引里存的是每个 granule 的首行键值。排序键为空时索引只有一条记录，查询无从跳过任何 granule，`Granules` 与 `Selected` 的比值恒为 1。

③ **实际后果**：查询耗时与表大小线性相关，分区裁剪与索引跳过同时失效。`base_monitor_storage` 里既没有时间列也没有维度列，所以它连「想排序也排不了」，但这不是只能不排序的理由，正确顺序是先补列再定义排序键。

④ **正确写法**：补 `app_id` 与 `created_at` 后写 `ORDER BY (app_id, event_type, created_at)`。`app_id` 放首位是因为查询几乎总先限定应用，`created_at` 放末位是因为它是范围条件，范围条件放最后才能让前面两列的前缀索引充分发挥作用。之所以不把时间放首位，是因为那样会牺牲掉按应用过滤的选择性。

**【机制串联】**
`ORDER BY (app_id, event_type, created_at)` → 写入时按主键排序落成 part → 后台合并保持全局有序 → 查询带前缀条件时用稀疏索引定位 granule → 只读 `Selected` 部分 → 其余 granule 直接跳过。

**【场景延伸】**
- 业务查询总是按 `event_type` 等值过滤。答：排序键改成 `(event_type, app_id, created_at)`，把等值条件放前、范围条件放后，不要照抄别人的列序。
- 已有表想改排序键。答：`ORDER BY` 不能直接 `ALTER`，要新建表再 `INSERT SELECT` 迁数据，属于停机级操作，得排窗口。

**【追问】**
- 空排序键能不能靠二级索引救。答：不能，跳数索引只加速过滤，不改变扫描 granule 的数量，效果远不如主键有序。
- `ORDER BY tuple()` 是不是语法错误的兜底。答：不是，它是合法写法，只是表达「无排序键」，项目里用它是因为没有可排序列，属于先跑通。

**【易错】** 把 `ORDER BY tuple()` 说成「默认排序」或「按插入顺序排」。它是不排序，索引条目只有一个。

### 题目二：为什么监控数据的表一定要分区

**【标准答案】**
> 分区把两类运维动作变便宜：删历史从重写整表变成 `DROP PARTITION`，按时间查从扫全部 part 变成分区裁剪。监控数据恰好这两个动作都高频。

① **删除成本**：没有 `PARTITION BY` 时清历史只能 `ALTER TABLE ... DELETE`，这是 mutation，要重写命中的整个 part，几千万行会跑很久且期间磁盘翻倍。有分区后 `DROP PARTITION` 只是删目录，秒级完成。

② **查询成本**：`PARTITION BY toYYYYMM(created_at)` 按月切分后，查询带 `created_at` 条件时引擎先用分区键排除无关月份，只读相关分区的 part。没有分区就只能把所有 part 全扫一遍。

③ **治理配套**：`TTL toDateTime(created_at) + INTERVAL 90 DAY` 让过期数据在合并时自动清理，成本最低。监控原始数据的价值随时间快速衰减，90 天前的性能明细几乎没人查，留着只占磁盘并拖慢合并。

④ **粒度取舍**：按月分区而不是按天，是因为监控数据量大但保留期长，按天分区会让分区数量膨胀到几百上千，元数据与合并压力上升。之所以不按小时，是因为单分区行数太少反而增加小 part 数量，与减少 part 的目标相悖。

**【机制串联】**
写入时按 `toYYYYMM(created_at)` 计算分区 ID → 数据落到对应分区目录 → 查询带时间条件时分区裁剪只保留命中分区 → 分区内再用主键索引定位 granule → TTL 到期由合并线程整块清理。

**【场景延伸】**
- 数据只保留 7 天且写入量极大。答：改成按天分区，`TTL ... + INTERVAL 7 DAY`，分区少、删除快。
- 分区键基数过大。答：分区数会随基数线性膨胀，超过几千个分区后元数据加载变慢，应换更低基数的表达式。

**【追问】**
- 分区键能不能用高基数列。答：不能，分区键基数直接决定分区目录数量，用 `user_id` 这类列会把表炸成几十万个分区。
- `DROP PARTITION` 会影响正在跑的查询吗。答：查询持有的 part 引用不会被立刻释放，删除是延迟生效的，但持续写入的批次可能报错，仍要挑低峰。

**【易错】** 说「分区能加快所有查询」。分区只对带分区键条件的查询有效，不带时间条件的查询照样扫全部分区。

### 题目三：`CREATE TABLE ... AS other ENGINE = MergeTree` 复制了什么

**【标准答案】**
> 只复制列结构，不复制引擎参数与表设置。`monitor_data` 从 `kafka_monitor` 拿到的就是 `key` 与 `value` 两列，引擎被显式改成 `MergeTree`，Kafka 的连接配置一条都没带过来。

① **复制范围**：`AS other_table` 复制列名、类型与默认值表达式，不复制 `ENGINE`、`ORDER BY`、`SETTINGS`。所以 `kafka_broker_list`、`kafka_topic_list`、`kafka_format` 这些只属于 `kafka_monitor` 的设置不会出现在目标表上。

② **留下的问题**：列名还是 `key` 与 `value`，落库后想按业务字段查询，只能对 `value` 做 JSON 解析。这与 `base_monitor_storage` 把结构塞进 `message` 是同一类错误，查询期解析无法建索引。

③ **连带缺陷**：`ORDER BY tuple()` 被显式写在目标表上，索引同样失效。这条 Kafka 管道与直写路径在表结构上踩的是同一个坑，说明问题出在建模习惯而不是某一条 SQL 写错。

④ **正确做法**：显式写出目标表的列与引擎，业务字段直接建列，排序键按查询模式定。之所以不图省事继续用 `AS`，是因为隐式复制在跨引擎时最危险，它复制的往往是你最不想要的那部分。

**【机制串联】**
`CREATE TABLE monitor_data AS kafka_monitor` → 解析源表元数据只取列定义 → 应用显式 `ENGINE = MergeTree` 与 `ORDER BY` → 生成新表 → 物化视图 `kafka_to_monitor_data TO monitor_data` 负责把消息搬进去。

**【场景延伸】**
- 想连索引与 TTL 一起复制。答：用 `CREATE TABLE ... AS other ENGINE = ...` 拿不到，要 `CREATE TABLE ... AS other_table` 配合手写引擎，或者用 `CREATE TABLE LIKE` 连引擎一起复制。
- 源表是 Kafka 引擎而目标表要分区。答：目标表必须显式写 `PARTITION BY`，`AS` 不会带过来，漏写就退化成单分区。

**【追问】**
- `CREATE TABLE AS` 与 `CREATE TABLE LIKE` 的区别。答：`AS` 复制列并可跟 `SELECT` 灌数据，`LIKE` 复制完整表结构含引擎与索引，不灌数据。
- 用 `AS` 建表后加列会不会影响源表。答：不会，两张表建完就没有依赖关系了，改任一张都不影响另一张。

**【易错】** 以为 `AS` 会把引擎一起复制。它只复制列结构，引擎由你自己那句 `ENGINE =` 决定。

### 题目四：每次插入一行，为什么会在几分钟内写不进去

**【标准答案】**
> 每次 `INSERT` 在磁盘上生成一个新的 part，后台合并线程的速度跟不上生成速度，活跃 part 数越过 `parts_to_throw_insert` 阈值后引擎直接拒绝写入。

① **part 生成**：一次 `INSERT` 对应一个 part 目录，这是 MergeTree 的写入模型决定的，不是可调参数。`VersionService.tracking` 里 `values: params` 是单个对象，每次调用就一次 `insert`，`res.summary.written_rows` 恒为 1。

② **合并滞后**：后台合并把若干小 part 合成大 part，单次合并的吞吐受磁盘与 CPU 限制。每秒几十次单行写入，part 生成速率会稳定超过合并速率，几分钟就能从个位数堆到百级。

③ **阈值拒绝**：`parts_to_throw_insert` 的默认值旧版本是 300、新版本是 3000（配套的 `parts_to_delay_insert` 是 150 与 1000），越过 throw 阈值就抛 `Too many parts`，写入直接失败。多数人以为 ClickHouse 写得越快越好，实际上它的吞吐靠批量，单行写入的开销主要花在 part 元数据与合并上，与行数几乎无关。

④ **解法取舍**：客户端攒批最可控，攒到 500 条或 5 秒刷一次，代价是进程退出时要处理队列残留；`async_insert=1` 配 `wait_for_async_insert=1` 零侵入，由服务端合批；`Buffer` 表最省代码但崩溃会丢内存里的数据。之所以推荐攒批加 `async_insert` 双保险，是因为前者控批次大小，后者兜住漏网的零散写入。

**【机制串联】**
业务调 `tracking` → 单行 `insert` 落成一个 part → 合并线程排队消化 → 生成速率大于合并速率 → 活跃 part 数触顶 → 后续 `insert` 返回 `executed: false` 而非抛错 → 只打日志就静默丢数据。

**【场景延伸】**
- 客户端攒批时进程被 kill。答：队列里的数据全丢，要在退出钩子里同步 flush 一次，或者接受少量丢失并靠 `async_insert` 兜底。
- `async_insert` 打开后写入延迟变大。答：服务端在等攒批窗口，把 `wait_for_async_insert` 设为 1 时请求会阻塞到落盘，追实时性就得接受吞吐下降。

**【追问】**
- 怎么确认是 part 太多而不是网络问题。答：查 `SELECT table, count() FROM system.parts WHERE active GROUP BY table`，数值上百就是 part 堆积。
- `insert` 失败会不会抛异常。答：网络或权限问题下可能只返回 `executed: false`，必须显式判断返回值，不能只看有没有抛错。

**【易错】** 用 `Logger.log` 打印 `summary` 当作写入成功的证据。它只证明请求发出去了，`executed` 为 false 时数据其实没落库。

## 验证与边界

- part 数量可以直接查：`SELECT table, count() FROM system.parts WHERE active GROUP BY table`，写入前后对比能看到增长。
- 索引是否生效用 `EXPLAIN indexes = 1` 看 `Granules` 与 `Selected`，比率小于 1 说明用了主键。
- `LowCardinality` 的收益用 `system.columns` 里的 `data_compressed_bytes` 对比，同量数据下压缩率差异明显。
- 与文档的差异要标注：官方文档明确不建议 `POPULATE`，理由是新写入的数据在填充期间不会被捕获；`ORDER BY tuple()` 是「无排序键」的写法，不是「默认排序」。
- Kafka 引擎表的部分只讨论表结构与格式匹配，消息生产与消费链路不在本篇范围。
- 本篇引用的 SQL 位于仓库根 `sql/`，原文含品牌前缀与明文凭据，文中已改写，未改动 SQL 文件本身。

## 参考文档

**标准 API**

- ClickHouse MergeTree 引擎：https://clickhouse.com/docs/en/engines/table-engines/mergetree-family/mergetree
- 选择主键：https://clickhouse.com/docs/en/guides/best-practices/sparse-primary-indexes
- 物化视图：https://clickhouse.com/docs/en/sql-reference/statements/create/view
- Kafka 表引擎：https://clickhouse.com/docs/en/engines/table-engines/integrations/kafka
- TTL 与数据生命周期：https://clickhouse.com/docs/en/engines/table-engines/mergetree-family/mergetree#table_engine-mergetree-ttl

**第三方库**

- `@clickhouse/client` 的 Node 客户端：https://clickhouse.com/docs/en/integrations/javascript
- 异步插入：https://clickhouse.com/docs/en/optimize/asynchronous-inserts

**验证工具链**

- ClickHouse 的 `system.parts` 表：https://clickhouse.com/docs/en/operations/system-tables/parts
- `EXPLAIN` 语句：https://clickhouse.com/docs/en/sql-reference/statements/explain

## 总结

两条写入路径共用同一类建模错误：只有两列、排序键为空、没有分区、没有 TTL。这些选择在「先跑通」的阶段是合理的，但它们决定了后续所有查询的天花板。

物化视图的问题在 `POPULATE` 与无意义的拼接列，前者让迁移变成停机操作，后者让存储翻倍。Kafka 引擎表的问题在列名与格式的语义冲突，`key` 与 `value` 配 `JSONEachRow` 只在特定消息形状下成立。

写入侧最需要改的是批次：一行一插在 ClickHouse 上是反模式，`async_insert` 与客户端攒批都能解决，后者更可控。

判断一张 ClickHouse 表是否可运维，看四件事：有没有排序键、有没有分区、有没有 TTL、写入是不是批量。这四点都不满足时，表能建、能写、能查，只是随数据增长逐步失效。
