---
disableNunjucks: true
title: "PostgreSQL 慢查询日志配置"
date: 2026-11-29 22:24:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL 慢查询日志配置

优化慢查询的第一步，是把慢查询从几十万条 SQL 里找出来。PostgreSQL 没有一个叫「慢查询日志」的独立开关，它用一组日志参数协同完成采集：阈值参数负责筛，语句参数负责记，采样参数在高负载下减负，前缀参数决定日志长什么样。这一节把这套参数逐个跑通，所有行为在 PostgreSQL 16.4 本机实例实测。

## 一、日志参数全景：36 个以 log 开头的旋钮

PG 的日志体系有多细？一条查询就能数出来：

```sql
SELECT count(*) AS log_params FROM pg_settings WHERE name LIKE 'log%';
```

```text
 log_params
         36
```

36 个参数不必全背，先按用途分成几组，挑常用的认识一遍。实测本机实例的默认值如下：

| 参数 | 默认值 | 作用 |
|---|---|---|
| log_destination | stderr | 输出去处：stderr、csvlog、jsonlog、syslog 可组合 |
| log_directory | log | 日志文件目录（相对数据目录） |
| log_filename | postgresql-%Y-%m-%d_%H%M%S.log | 文件名模式，可按日期滚动 |
| log_rotation_age | 1440 min | 按时间轮转（默认 24 小时），可设七天循环覆盖旧日志 |
| log_rotation_size | 10240 kB | 按大小轮转（默认 10 MB），写满即切新文件 |
| log_connections / log_disconnections | off | 记录连接建立与结束，含来源 IP、端口、应用名 |
| log_duration | off | 记录每条语句的执行时长 |
| log_min_duration_statement | -1（关闭） | 超过阈值的语句连同文本一起记录 |
| log_statement | none | 记录哪一类语句 |
| log_line_prefix | %m [%p] | 每行日志的行首前缀格式 |
| log_temp_files | -1 | 记录临时文件使用（排序、哈希溢出磁盘时） |
| log_checkpoints | on | 记录每次检查点：耗时、刷了多少脏页 |
| log_autovacuum_min_duration | 600000 ms | autovacuum 超过 10 分钟才记录动作 |
| log_lock_waits | off | 记录长锁等待 |
| log_min_messages | warning | 服务端日志记录的最低级别 |
| client_min_messages | notice | 发往客户端的最低消息级别 |

几组值得单独点名。log_connections 打开之后，每次客户端接入都会在日志里留下源 IP、端口与应用名，碰到连接风暴或恶意请求，顺着日志就能追溯到源头业务。log_temp_files 与 work_mem 是一对：查询内存不够溢出磁盘时，日志会记下是哪条查询、用了多大临时文件，据此判断 work_mem 该不该调。log_checkpoints 与 log_autovacuum_min_duration 让后台动作留痕：检查点刷了几页脏页、花了多久，autovacuum 清理了多少元组，全有据可查。还有一族以 stats 结尾的参数（log_parser_stats、log_planner_stats、log_executor_stats、log_statement_stats），面向内核开发者：SQL 执行的五个阶段（解析、分析、重写、计划、执行）各自生成语法树、查询树，打开后日志里能看到这些中间产物，平时不必碰。

## 二、采集慢查询的两个参数

真正的主角是 log_min_duration_statement 与 log_duration。前者是生产里用得最多的一个：指定阈值，超过的语句连同文本一起写进日志。

```sql
SET log_min_duration_statement = '100ms';
SELECT pg_sleep(0.3);
SELECT 1;
```

```text
LOG:  duration: 300.598 ms  statement: SELECT pg_sleep(0.3);
```

睡 0.3 秒的查询超过 100 毫秒，完整文本与耗时一起落盘；SELECT 1 只花了不到 1 毫秒，日志里一个字都没有。应用如果走扩展协议（比如 Java 里用 PreparedStatement 绑定变量执行），解析、绑定、执行各阶段的耗时会分别记录，正好定位慢在哪一步。

log_duration 是另一个思路：只记时长，不记语句文本，而且不设阈值、来一条记一条。

```sql
SET log_duration = 'on';
SELECT pg_sleep(0.05);
```

```text
LOG:  duration: 50.207 ms
```

日志里满屏 duration，看不出 SQL 长什么样。它的适用场景是高负载环境：只想要整体时长分布、不想为打印完整查询文本付出额外开销，官方文档对它的定位正是「在没有额外完整查询文本开销的前提下收集统计」。它只有 on/off 两个取值，不能按阈值过滤，来什么记什么。

两个参数可以搭配：log_duration 开着，同时 log_min_duration_statement 配 100 毫秒，效果是「所有语句都记时长，但只有超过阈值的才记文本」：

```text
LOG:  duration: 0.316 ms
LOG:  duration: 300.149 ms  statement: SELECT pg_sleep(0.3);
```

短语句一行 duration 收场，慢语句一行带上全文，且不会重复记录，内核里有判断，同一条语句不会同时被两个参数各记一遍。另外把 log_min_duration_statement 设为 0，就是全量记录所有语句，代价自己掂量。

## 三、log_statement 与记录时机

log_statement 回答另一个问题：什么类型的语句要记。常用取值有三个：none 什么都不记；ddl 只记结构变更（CREATE TABLE、ALTER、DROP 这类）；all 记录包括 DQL、DCL 在内的所有语句。

```sql
SET log_statement = 'ddl';
CREATE TABLE t_log_demo (id int);
```

```text
LOG:  statement: CREATE TABLE t_log_demo (id int);
```

生产中基本保持 ddl；排查疑难问题时可以临时切到 all，观察五分钟，日志里就是这五分钟内数据库执行过的全部 SQL。切 all 之前想清楚两件事：记录本身有开销，日志量也会陡增，用完记得改回来。

还有一个内核层面的细节：记录时机不同。log_min_duration_statement 必须等语句执行完才能记录，时长嘛，执行不完就没数；log_statement 则在语句解析成功后就记，语法没错、表存在、列有效，日志里就有了。实测一条睡 0.2 秒的查询，两行日志差了整整 200 毫秒：

```text
14:40:33.983 LOG:  statement: SELECT pg_sleep(0.2);
14:40:34.185 LOG:  duration: 201.389 ms
```

前一行是解析完成后立刻落下的，后一行是执行结束时补的。顺带解释了一个现象：log_statement=all 模式下，一条正在慢跑的查询，日志里已经能看到它长什么样，哪怕它还没跑完。取值上还有个介于 ddl 与 all 之间的 mod，记录所有数据修改语句，需要盯写操作时可以用。

## 四、高负载的减负方案：日志采样

阈值调低、全量记录，在高并发下等于给自己加了一个写日志的负载。PG 从 13 版起引入采样机制，两个参数：log_min_duration_sample 定采样门槛，log_statement_sample_rate 定采样比例。规则是 log_min_duration_statement 优先级最高：超过它的语句全部记录；落在 sample 阈值之上的语句按比例随机采样。

实测最直观。先让 log_min_duration_statement 退出（设成 5 秒，等于不拦），采样门槛 10 毫秒、采样率 0.5，连发十条各睡 20 毫秒的查询：

```sql
SET log_min_duration_statement = '5s';
SET log_min_duration_sample = '10ms';
SET log_statement_sample_rate = 0.5;
SELECT pg_sleep(0.02);  -- 连发 10 条
```

```text
LOG:  duration: 20.828 ms  statement: SELECT pg_sleep(0.02);
LOG:  duration: 20.644 ms  statement: SELECT pg_sleep(0.02);
LOG:  duration: 20.322 ms  statement: SELECT pg_sleep(0.02);
LOG:  duration: 20.123 ms  statement: SELECT pg_sleep(0.02);
LOG:  duration: 20.097 ms  statement: SELECT pg_sleep(0.02);
```

十条语句，恰好采到五条，命中率 50%。采样是随机的，每次运行数量会浮动，比例贴近 0.5。课程里那组经典搭配现在可以翻译清楚了：log_min_duration_statement=500ms、log_min_duration_sample=100ms、log_statement_sample_rate=0.1，含义是超过 500 毫秒的全部记录，100 到 500 毫秒之间的采样 10%，既盯住了最慢的头部，又用九成的开销换来了尾部画像。高负载下想要「慢的全要、一般的抽着看」，就是这么配的。

## 五、log_line_prefix 与日志的二次利用

日志要分析，先要带上足够的上下文。csvlog 格式行结构固定（时间戳、用户、库、进程号等 26 列），自定义空间在 stderr 等文本格式的 log_line_prefix 上。它支持一串转义符：%m 时间戳、%p 进程号、%u 用户、%d 数据库、%a 应用名、%x 事务号。这个参数是 postmaster 级，改完要重启：

```text
# postgresql.conf
log_line_prefix = '%m [%p] user=%u,db=%d,app=%a '
```

重启后每行日志自带身份信息：

```text
2026-11-29 14:43:45.809 CST [9504] user=postgres,db=postgres,app=psql LOG:  duration: 0.491 ms
```

哪个用户、哪个库、哪个应用，一眼定位。前缀格式按自己需要拼，后续做日志的二次加工就靠这些字段。

更进一步的玩法是 file_fdw：把文件系统的日志挂成一张外表，用 SQL 查日志。建插件、建 server，再把 csvlog 文件映射成外表。csvlog 的 26 列顺序是固定的，外表定义要一一对应：

```sql
CREATE EXTENSION file_fdw;
CREATE SERVER logfile_server FOREIGN DATA WRAPPER file_fdw;

CREATE FOREIGN TABLE pg_log (
    log_time timestamp(3) with time zone,
    user_name text,
    database_name text,
    process_id integer,
    connection_from text,
    session_id text,
    session_line_num bigint,
    command_tag text,
    session_start_time timestamp with time zone,
    virtual_transaction_id text,
    transaction_id bigint,
    error_severity text,
    sql_state_code text,
    message text,
    detail text,
    hint text,
    internal_query text,
    internal_query_pos integer,
    context text,
    query text,
    query_pos integer,
    location text,
    application_name text,
    backend_type text,
    leader_pid integer,
    query_id bigint
) SERVER logfile_server
OPTIONS (filename '/pglog/postgresql-2026-11-29_144133.csv', format 'csv');
```

注意一点：log_min_duration_statement 产生的记录里，语句文本连同时长一起放在 message 列里。传统方式要 vi 打开文件再配合 sed、awk 一层层过滤，现在一条 SQL 完成：

```sql
SELECT log_time, process_id, error_severity, message
FROM pg_log
WHERE message LIKE '%pg_sleep%'
ORDER BY log_time;
```

```text
         log_time          | process_id | error_severity |                     message
---------------------------+------------+----------------+--------------------------------------------------
 2026-11-30 04:43:29.902+08 |       9009 | LOG            | duration: 203.053 ms  statement: SELECT pg_sleep(0.2);
 2026-11-30 04:43:30.204+08 |       9009 | LOG            | duration: 302.100 ms  statement: SELECT pg_sleep(0.3);
```

LIKE、不等于、聚合、排序随意组合，采集慢查询台账从此是写 SQL 的活。导出成 CSV 还能与 Excel 或其他数据系统交换，配合后两节的分析工具正好成套。

## 六、控制输出内容：两组消息级别

最后是两个「往哪儿输出什么」的级别参数。log_min_messages 控制服务端日志记到哪一级：debug 最详尽、量最大，warning 往上则只留问题；级别越低越详细，记录开销与日志量同步上涨，生产保持默认 warning 即可。client_min_messages 控制的是发往客户端（psql 屏幕上的标准输出）的消息级别。实测最清楚：

```sql
SHOW client_min_messages;                        -- notice
CREATE TABLE IF NOT EXISTS t_log_demo (id int);  -- NOTICE: relation "t_log_demo" already exists, skipping
SET client_min_messages = 'warning';
CREATE TABLE IF NOT EXISTS t_log_demo (id int);  -- 什么都不输出
```

默认 notice 级别下，重复建表的提示会打到客户端；调到 warning，NOTICE 被吞掉。想看一条 SQL 在数据库底层做了什么，或者确认某个插件（比如 pg_hint_plan 的 hint）有没有真的被用上，把 client_min_messages 调低就能在客户端看到底层消息，是理解内核行为的一个顺手的观察窗口。

## 小结

- 36 个 log 开头参数分几类：去处与轮转（destination、directory、filename、rotation_age/size）、连接溯源（connections/disconnections）、后台留痕（checkpoints、autovacuum、temp_files、lock_waits）、内核调试（parser/planner/executor/statement stats）；
- 采集慢查询双参数：log_min_duration_statement 按阈值记完整语句（扩展协议分阶段计时），log_duration 只记时长不设阈值；搭配使用时所有时长都记、仅超阈值记文本，且不会重复记录；
- log_statement 控制「记哪类语句」，生产用 ddl，排查临时切 all；记录时机上它在解析成功即记，log_min_duration_statement 执行完才记，实测相差整整一条查询的执行时长；
- 高负载用采样减负：log_min_duration_sample 定门槛、log_statement_sample_rate 定比例，实测 10 条 20 毫秒语句按 0.5 采样恰好记录 5 条；超过 log_min_duration_statement 的语句永远全记；
- log_line_prefix（postmaster 级，改后重启）给日志行拼上时间、进程、用户、库、应用；file_fdw 把 csvlog 挂成 26 列外表，慢查询采集从 sed/awk 变成一条 SQL；
- log_min_messages 管服务端日志，client_min_messages 管客户端输出，调低后者可观察底层行为与插件效果。

日志有了、格式定了，下一节上手分析工具：pgBadger 等一众解析器，把日志变成可读的性能报表。
