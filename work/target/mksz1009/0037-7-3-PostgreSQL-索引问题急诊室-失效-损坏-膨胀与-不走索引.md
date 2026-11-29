---
disableNunjucks: true
title: "PostgreSQL 索引问题急诊室：失效、损坏、膨胀与「不走索引」"
date: 2026-11-25 10:12:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL 索引问题急诊室：失效、损坏、膨胀与「不走索引」

索引是性能的加速器，但索引自己也会生病：并发建索引失败留下 INVALID 状态、磁盘坏块让索引变成「地雷」、清理机制让索引悄悄膨胀到一半是空气、查询条件与索引八字不合导致永远走不到索引。这是一份索引急诊手册，四类问题各配一个在 PostgreSQL 16 容器中实测的处方，包括最凶险的场景：系统表索引损坏导致数据库连登录都失败，如何用一个隐藏参数起死回生。

四类问题各配一个实测的处方，串成一棵诊断决策树：

```mermaid
flowchart TD
    ROOT["索引自己也会生病"] --> A["失效：CIC 留下的遗产"]
    ROOT --> B["损坏：从坏块到「登录不了」"]
    ROOT --> C["膨胀：VACUUM 清不动的部分"]
    ROOT --> D["不走索引：用不了，或它觉得不值得"]
    A --> A1["成因：CREATE INDEX CONCURRENTLY 失败留下 INVALID 状态的索引"]
    A --> A2["处置：REINDEX 重建，有重复数据时需先清理数据"]
    A --> A3["两种形态：indisready=false 的不再维护、不设防；indisvalid=false 但 ready 的查询不认、唯一性仍在"]
    B --> B1["成因：磁盘故障、存储异常在索引文件里留下坏块"]
    B --> B2["检出：amcheck 的 bt_index_check 确定性揪出坏块"]
    B --> B3["处置：REINDEX 从堆表数据重建，根本不读旧的索引文件"]
    B --> B4["系统表索引损坏连登录都失败：处方是 ignore_system_indexes = on"]
    C --> C1["成因：删除一半数据后 VACUUM，索引叶子页几乎不收缩，实测 avg_leaf_density 45.16"]
    C --> C2["加剧因素：PG17 之前实际生效上限只有 1GB，放不下就分多轮反复扫描"]
    C --> C3["观测：pg_stat_progress_vacuum 的 index_vacuum_count"]
    C --> C4["处置：pgstattuple 定期体检 + REINDEX CONCURRENTLY 在线重建，日常缓解靠 HOT 更新"]
    D --> D1["用不了：条件与索引不匹配、类型不一致、排序规则与 LIKE"]
    D --> D2["不值得：表太小、相关度太低、返回结果集过大、不满足最左前缀"]
    D --> D3["统计信息过期：建完索引忘了 ANALYZE，先 ANALYZE 再谈优化"]
```

## 一、失效的索引：CIC 留下的遗产

6-3 节说过，生产建索引要用 CREATE INDEX CONCURRENTLY（CIC，4 级锁不阻塞写入），代价是流程更长且**失败会留下 INVALID 状态的索引**。实测构造：表里已有重复值，CIC 创建唯一索引：

```text
postgres=# CREATE UNIQUE INDEX CONCURRENTLY idx_ci_code ON ci (code);
ERROR:  could not create unique index "idx_ci_code"
DETAIL:  Key (code)=(a) is duplicated.

postgres=# \d ci
Indexes:
    "idx_ci_code" UNIQUE, btree (code) INVALID
```

巡检时要特别留意这种 INVALID 索引（`\d` 表结构或查 pg_index.indisvalid）。REINDEX 可以重建，但有重复数据时唯一索引的重建也会失败，需先清理数据。

这里要修正一个广为流传的说法：「失效的唯一索引仍会阻止重复插入」。实测恰好相反，**失效与否是两种形态**：CIC 失败留下的索引（indisvalid=false 且 indisready=false）既不被查询使用，也不再维护，重复插入畅通无阻（实测 INSERT 相同值成功）；而另一种形态（索引已建成后被「标记」失效，indisready 仍为 true）则是**查询不认、功能仍在**。实测第二种形态：打开隐藏参数 `allow_system_table_mods = on`（需写进 postgresql.conf 重启生效，它允许修改系统表），手工把索引置为失效：

```sql
UPDATE pg_index SET indisvalid = false
WHERE indexrelid = 'idx_u_code'::regclass;

EXPLAIN SELECT * FROM ci WHERE code = 'b';
-- Seq Scan on ci          ← 计划器无视这把完美的索引
INSERT INTO ci VALUES (9, 'a');   -- 表里已有 'a'
-- ERROR: duplicate key value violates unique constraint "idx_u_code"
--                        ← 唯一性照样执行！
```

这正是 Oracle 式「索引不可见」功能在 PG 里的等价物：排查问题时临时让优化器忽略某把索引，而业务约束不受影响。顺带说，普通 CREATE INDEX 需要 5 级锁、与增删改互斥（实测见 6-3 节），生产上坚持用 CIC 是第一原则。

## 二、索引损坏：从坏块到「登录不了」

磁盘故障、存储异常都可能在索引文件里留下坏块。实测复现：用 dd 往用户索引 `idx_cor`（文件 base/5/16402）的第 2 块写入垃圾数据，重启后观察：

```text
postgres=# SELECT bt_index_check('idx_cor'::regclass);
ERROR:  invalid page in block 2 of relation base/5/16402
```

有意思的是，普通查询未必立刻爆炸，`WHERE id = 99999` 与 `WHERE id = 50000` 都正常返回：它们沿 B-tree 的定位路径恰好没下沉到坏块。坏块像埋在索引里的地雷，踩到哪块看运气；而 **amcheck 扩展的 `bt_index_check` 会遍历整个索引结构，确定性揪出坏块**。修复出乎意料地简单可靠：

```text
postgres=# REINDEX INDEX idx_cor;
REINDEX
postgres=# SELECT bt_index_check('idx_cor'::regclass);
 bt_index_check
----------------
(1 row)                          ← 校验通过
```

REINDEX 能修复的原因值得记一笔：它是**从堆表数据重建索引**，根本不读旧的索引文件——只要表本身完好，索引坏多严重都能重建。

真正凶险的是**系统表索引损坏**。实测把 pg_class 的 OID 索引（文件 base/5/2662）的根块写坏并重启数据库：

```text
$ psql -c "SELECT 1"
psql: error: connection to server ... failed:
FATAL:  invalid page in block 0 of relation base/5/2662
```

**连登录都失败**，单用户模式也进不去：你要修复它就得先连上数据库，死循环。破局点是 PG 的一类「开发者隐藏参数」：它们不出现在 postgresql.conf 的默认配置里，需手动添加，官方文档的「Developer Options」章节有完整清单（allow_system_table_mods、ignore_checksum_failure、zero_damaged_pages、ignore_invalid_pages、trace_locks 等）。处方是 `ignore_system_indexes = on`，启动时无视全部系统表索引：

```text
1. postgresql.conf 追加 ignore_system_indexes = on，重启
2. psql 登录成功（系统索引被绕开，全部走顺序扫描）
3. SELECT bt_index_check('pg_class_oid_index'::regclass);
   ERROR: invalid page in block 0 of relation base/5/2662   ← 定位坏块
4. REINDEX INDEX pg_class_oid_index;                        ← 从堆表重建
5. SELECT bt_index_check(...)：校验通过
6. 删除 ignore_system_indexes 配置并重启，恢复正常
```

实测整条链路走通，数据零丢失。生产环境遇到「invalid page in block」加无法登录的组合，这就是标准处方。

## 三、索引膨胀：VACUUM 清不动的部分

表膨胀广为人知，索引膨胀更隐蔽。实测：50 万行的表建 B-tree 索引，删除一半数据后 VACUUM，表的空间回收了，但索引的叶子页几乎不会收缩：

```sql
SELECT avg_leaf_density FROM pgstatindex('idx_bloat');
--  avg_leaf_density：45.16   ← 一半的索引页是空气
REINDEX INDEX idx_bloat;
--  avg_leaf_density：89.96   ← 恢复紧密
```

PG17 之前还有个硬限制加剧这个问题：VACUUM 清理索引时，待清死元组的 TID 先攒在内存里，受 `maintenance_work_mem` 约束，且**无论你设多大，实际生效上限只有 1GB**：放不下就分多轮反复扫描索引。观测点是 `pg_stat_progress_vacuum` 视图的 `index_vacuum_count`：每多扫一轮加一，值很高就说明索引膨胀严重、单轮内存装不下。处方是组合拳：pgstattuple（`pgstatindex` 的 avg_leaf_density / leaf_fragmentation）定期体检 + REINDEX CONCURRENTLY 在线重建，另用 pg_autoreindexer 插件自动化。日常缓解靠 HOT 更新（Heap-Only Tuples）：满足「未修改索引键列 + 新版本放得进同一块」的更新完全不产生新索引条目，从源头减少索引垃圾。

## 四、「为什么不走我的索引」

经典问题，答案可归成两大类：「它用不了」和「它觉得不值得」：

- **条件与索引不匹配**：列上套了函数/表达式（用表达式索引化解）、类型不一致（int 列与 text 值比较）；
- **排序规则与 LIKE**：默认的 locale 排序规则下 `LIKE 'abc%'` 无法使用普通索引，实测走了 Seq Scan；建 `text_pattern_ops` 操作符类的索引后，模式匹配被转写成范围条件、走 Index Only Scan：

```text
Index Only Scan using idx_lt_pattern on lt
  Index Cond: ((info ~>=~ 'abc'::text) AND (info ~<~ 'abd'::text))
  Filter: (info ~~ 'abc%'::text)
```

  另一条路是给列指定 COLLATE 「C」（按码位比较，不引入 locale 语义）；
- **它觉得不值得**：表太小（顺序扫描一次读完，随机 IO 反而贵）、相关度太低（7-2 节：correlation 从 1 掉到 0.015，成本估算涨 12 倍）、返回结果集过大、条件不满足复合索引的最左前缀；
- **统计信息过期**：建完索引忘了 ANALYZE，优化器「不知道」索引的存在价值。

## 五、三个得力插件

**HypoPG（虚拟索引）**：大表上想验证「建这个索引值不值」，又不想承担建索引的耗时与锁风险，它创建零成本虚拟索引，让 EXPLAIN 基于它出计划。实测：

```sql
CREATE EXTENSION hypopg;
SELECT hypopg_create_index('CREATE INDEX ON ht (id)');
--  (13625,<13625>btree_ht_id)
EXPLAIN SELECT * FROM ht WHERE id = 999;
--  Index Only Scan using "<13625>btree_ht_id" on ht   ← 虚拟索引参与规划
SELECT count(*) FROM pg_indexes WHERE tablename = 'ht';
--  0                                   ← 物理索引确实不存在
```

计划验证满意后再真建索引，一次到位。**Index Advisor**（分析工作负载并直接给出 CREATE INDEX 建议）与 **pg_autoreindexer**（自动检测膨胀并在线重建）是另两件趁手工具，均可用 `apt-get install postgresql-16-xxx` 获取。

## 小结

- CIC 失败留下 INVALID 索引；失效分两种形态：indisready=false 的（不再维护、不设防）与 indisvalid=false 但 ready 的（查询不认、唯一性仍在，实测验证）；
- allow_system_table_mods 打开后可手工 UPDATE pg_index 制造「不可见索引」，等价于 Oracle 的 invisible index；
- 索引坏块用 amcheck 的 bt_index_check 确定性检出；REINDEX 从堆表重建即可修复；系统表索引损坏导致 FATAL 无法登录时，ignore_system_indexes=on 是自救开关（实测全流程）；
- 索引膨胀用 pgstatindex 的 avg_leaf_density 衡量（实测 45.16 → REINDEX → 89.96），PG17 前 VACUUM 清索引受 1GB 内存硬限，盯 pg_stat_progress_vacuum 的 index_vacuum_count；
- 不走索引先查四件事：条件匹配性（表达式/collate/类型）、统计信息、相关度与小表效应、最左前缀；
- HypoPG 用零成本虚拟索引做计划验证，Index Advisor 给建索引建议，pg_autoreindexer 自动重建。

索引体系到此收官。掌握了数据怎么存、怎么找，下一节把镜头拉到全局：一条 SQL 的执行计划该怎么读。
