---
disableNunjucks: true
title: "PostgreSQL 慢查询日志分析工具介绍"
date: 2026-11-29 22:26:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL 慢查询日志分析工具介绍

上一节把慢查询写进了日志，但日志本身只是一行行文本。读它有三条路：最原始的 vi 打开加 awk、sed 各种 shell 技巧；上一节用过的 file_fdw，把日志映射成表写 SQL 过滤；以及这一节的主角 pgBadger，一条命令把日志变成一份可视化的 HTML 报表。本节用 pgBadger 对一份真实的 pgbench 压测日志完整跑一遍解析到出报表的全流程，顺带踩清两个格式上的坑。实测环境为 PostgreSQL 16.4 配 dalibo/pgbadger 容器镜像（内含 pgBadger 10.1）。

## 一、pgBadger 是什么

pgBadger 是一个 Perl 单脚本工具，输入 PostgreSQL 的运行日志，输出一份自包含的 HTML 报表。日志里有的它都统计：SQL 查询与平均延迟、会话分布、每秒峰值、慢查询排行、临时文件、锁等待、Vacuum、检查点、事件分布。原始手段只能「找」日志，pgBadger 直接给出「读」完的结果。

安装是标准的 Perl 三步：拿到源码（git clone 或直接下载安装包，国内环境后者省心），进目录后

```bash
perl Makefile.PL
make
sudo make install
```

缺依赖就补 Perl 模块，Ubuntu 上一条 apt 搞定：

```bash
sudo apt-get install libjson-xs-perl
```

装完 `pgbadger --help` 能吐出帮助信息，工具就算就位。不想装 Perl 环境，也可以直接用社区维护的 dalibo/pgbadger 容器镜像，本次实测走的这条路线。

## 二、喂给它的日志

pgBadger 对日志格式有要求，推荐配置是 stderr 输出加一个信息量足够的行前缀，官方文档给的前缀可以原样照抄：

```text
# postgresql.conf
log_destination = 'stderr'
log_line_prefix = '%t [%p]: [%l-1] user=%u,db=%d,app=%a,client=%h '
log_connections = on
log_disconnections = on
log_checkpoints = on
log_temp_files = 0
log_lock_waits = on
log_min_duration_statement = '20ms'
```

改完重启，SHOW 逐项确认，再用 `SELECT pg_rotate_logfile();` 切出一个干净的日志文件。接着制造内容：pgbench 初始化加压测一轮，顺手跑 CHECKPOINT、故意造一次锁等待与几条报错，让报表的每个模块都有料可吃。压测用的临时文件查询（把 work_mem 压到 64kB 强制排序溢出磁盘）在日志里长这样：

```text
2026-11-29 14:48:38 CST [17591]: [5-1] user=postgres,db=benchtest,app=pgbench,client=[local] LOG:  temporary file: path "base/pgsql_tmp/pgsql_tmp17591.1.fileset/1.0", size 8192
```

哪个会话、哪个库、哪个应用，全在前缀里。日志备好，就剩解析。

## 三、第一次解析与报表长什么样

对着日志文件跑一条命令：

```bash
pgbadger /logs/postgresql-2026-11-29_144830.log -o report.html
```

终端实时回报解析进度：

```text
[>                        ] Parsed    0 bytes of 9790 (0.00%), queries: 0, events: 0
[========================>] Parsed 9790 bytes of 9790 (100.00%), queries: 7, events: 2
LOG: Ok, generating html report...
```

几秒钟解析 9790 字节，识别出 7 条查询、2 个事件，report.html 生成完毕（实测约 900KB，图表脚本全部内嵌，双击即开，不依赖外网）。

报表首页的 Overview 先给一组关键值：连接总数、查询总数与总耗时、峰值。往下逐个模块翻，实测这份小日志读出的内容：

- **Sessions**：pgbench 6 个会话合计 629 毫秒、平均 104 毫秒；psql 5 个会话合计 435 毫秒、平均 87 毫秒，按应用一目了然；
- **Slowest individual queries**：最慢一条是 227 毫秒的 `COPY pgbench_accounts FROM STDIN WITH (FREEZE ON)`，耗时直方图按 0-25ms、25-50ms 等区间把查询分布排开；
- **Events**：57 条日志按级别统计，LOG 47 条占 82.46%，STATEMENT 8 条占 14.04%，ERROR 2 条占 3.51%，Most Frequent Error 直接点名 division by zero；
- **Checkpoints**：2719 buffers、最高写入耗时 0.044 秒、同步 320 个文件，第五章讲过的检查点行为在这里可视化；
- **Temporary files**：产生临时文件最多的语句就是那条 work_mem 压到 64kB 的排序查询，连 min/max/avg 三个尺寸都列了出来。

课程演示里还有锁等待等待时长最久的操作、Vacuum 分布等模块，日志里有什么它就统计什么。以前需要各种 shell 技巧翻半天的东西，报表里一屏读完。

## 四、进阶用法与两个真实的坑

pgBadger 的参数面板很宽：日志可以是单个文件、多个文件、gzip 压缩包，也支持通配符批量喂入；不关心的语句可以排除（比如 `--exclude-query 'COPY|COMMIT'`）；`--begin`、`--end` 限定时间范围；大日志解析慢，`-j 8` 开 8 个并行任务提速。实测多文件加并行的效果：

```bash
pgbadger -j 2 /logs/postgresql-2026-11-29_1448*.log -o report_all.html
```

```text
[===>                     ] Parsed  1468 bytes of 11258 (13.04%), queries: 0, events: 1
[========================>] Parsed 11258 bytes of 11258 (100.00%), queries: 7, events: 3
LOG: Ok, generating html report...
```

两个日志文件并行解析，进度条合流后汇总输出。跑的过程中踩到两个真实的坑，顺手记下。其一，通配符扫到空文件时它会提醒但不致命：

```text
WARNING: file /logs/postgresql-2026-11-29_144345.log is empty
```

其二更值得留神，当文件集合里混进了一份 csvlog 格式的旧文件，格式探测直接失败：

```text
FATAL: unable to detect log file format from /logs/postgresql-2026-11-29_144133.log, please use -f option.
```

csvlog 不是不能分析，需要用 `-f csv` 显式指定格式，而且别把两种格式混在同一批里。实践中最稳的做法是坚持一种日志格式（推荐 stderr 加上一节的行前缀），轮转归档交给 log_rotation_age 与 log_rotation_size，pgBadger 每天定时吃一轮最新日志。压测采集日志的建议也一样适用：把压测时间拉长一点，日志量足够，报表的分布图才有形状。

## 五、工具箱补遗

pgBadger 之外，日志生态里还有三件趁手的小工具，按用途记。pgloggingfilter 按日志等级与错误代码过滤打印，应用层报错刷屏时，用它把关心的级别和 SQLSTATE 摘出来。pg_backtrace 解决「日志只记了 SQL 报错、没记调用栈」的问题：标准 PG 日志里一条 ERROR 看不出它从应用哪个调用链来，社区爱好者基于内核的 backtrace_functions 做过改造，在错误出口（源码里 erfinish 收尾处）加一个 backtrace_errors 参数，为真时调用 set_backtrace 把调用栈打进日志，需要源码级深挖或排查框架型库的报错时非常有用。pgreplay 则反过来利用日志：把日志里采集到的 insert、update、delete 捞出来，在另一个环境里重演一遍，相当于纯日志、纯 SQL 版的 tcpcopy，上线前验证容量用它很合适。

## 小结

- 日志分析三条路：shell 技巧最原始，file_fdw 能写 SQL，pgBadger 一条命令出可视化报表；
- pgBadger 是 Perl 单脚本，perl Makefile.PL、make、make install 三步安装，缺依赖补 libjson-xs-perl，或直接用 dalibo/pgbadger 容器镜像；
- 喂日志前先按官方推荐配好 stderr 与行前缀，配合 log_connections、log_temp_files、log_checkpoints 等开关，报表的对应模块才有内容；
- 实测解析 9790 字节日志出 900KB HTML 报表：7 条查询、57 条日志按级别统计（LOG 82.46%、ERROR 3.51%）、最慢查询 227 毫秒的 COPY、检查点 2719 buffers，模块覆盖会话、慢查询、临时文件、锁、Vacuum、事件；
- 通配符、gzip、`--exclude-query`、时间范围、`-j` 并行都是常用参数；坚持单一日志格式，csvlog 需 `-f csv` 显式指定，混格式会 FATAL 拒绝解析；
- pgloggingfilter 按级别过滤、pg_backtrace 打印错误调用栈、pgreplay 用日志重演负载，三者补齐 pgBadger 覆盖不到的场景。

工具把慢查询找到了，下一节换个视角：不等查询变慢，按周期主动巡检数据库。
