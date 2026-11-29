---
disableNunjucks: true
title: "PostgreSQL 子查询进阶：标量陷阱、LATERAL 与相关子查询优化"
date: 2026-11-25 09:30:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL 子查询进阶：标量陷阱、LATERAL 与相关子查询优化

上一节学会了子查询的写法，这一节解决「写对了但跑不快」的问题：SELECT 列表里的标量子查询为什么是性能陷阱、LEFT JOIN 改写套路、LATERAL 横向子查询的每行 Top N 神技，以及相关子查询与非相关子查询的本质区别。最后用一万行数据实测一次「IN 到 EXISTS 的改写」，差距达到五百倍。所有 SQL 与执行计划均在 PostgreSQL 16 容器实测。

## 一、标量子查询：像值一样好用，像循环一样危险

标量子查询写在 SELECT、WHERE 或 FROM 子句里，只能返回一行一列，最终表现得就像一个普通的值。最常见的需求是列出每个班级及其学生人数：

```sql
SELECT c.name AS class_name,
       (SELECT count(*) FROM student s WHERE s.class_id = c.id) AS student_count
FROM class c ORDER BY c.id;
```

```text
 class_name | student_count
------------+---------------
 Class A    |             4
 Class B    |             3
 Class C    |             3
 Class D    |             0
```

注意坑就在「相关」二字：子查询里引用了外层的 c.id，外层每返回一行，子查询就要执行一次。Class 表返回 4 行它执行 4 次；如果返回一万行就执行一万次，一亿行就是一亿次的循环，执行次数等于主表返回的行数，这是标量子查询的标准性能陷阱。

## 二、LEFT JOIN 改写：套路化的等价替换

标准改写套路是用 LEFT JOIN 重组这条 SQL：

```sql
SELECT c.name AS class_name, max(s.score) AS max_score
FROM class c LEFT JOIN student s ON s.class_id = c.id
GROUP BY c.id, c.name ORDER BY c.id;
```

```text
 class_name | max_score
------------+-----------
 Class A    |     95.50
 Class B    |     92.50
 Class C    |     84.00
 Class D    |
(4 rows)
```

它与标量子查询版本 `(SELECT max(s.score) ...)` 的输出完全一致，连语义细节都对得上：Class D 是个空班级，标量子查询返回 NULL，LEFT JOIN 无匹配行时同样用 NULL 填充。LEFT JOIN 一次扫描完成所有匹配，不再逐行循环；在 PG 17 之前的版本里，遇到这类有逻辑依赖的标量子查询，改写成 LEFT JOIN 是最有效的优化套路之一。各数据库都有类似问题，套路相通。

## 三、LATERAL：让子查询引用外层的每一行

普通 JOIN 在逻辑上是左右平级的，FROM 里的子查询不能引用外层的行。加上 LATERAL 关键字后，右侧子查询可以对左侧的每一行做动态引用。典型用途：**每个班级取分数最高的前两名**（每行取 Top N）：

```sql
SELECT c.name AS class_name, t.name AS student_name, t.score
FROM class c
JOIN LATERAL (SELECT s.name, s.score FROM student s
              WHERE s.class_id = c.id ORDER BY s.score DESC LIMIT 2) t ON true
ORDER BY c.id, t.score DESC;
```

```text
 class_name | student_name | score
------------+--------------+-------
 Class A    | Alice        | 95.50
 Class A    | David        | 90.00
 Class B    | Frank        | 92.50
 Class B    | Ella         | 88.00
 Class C    | Jack         | 84.00
 Class C    | Ian          | 73.50
```

每个班恰好两人，子查询带着外层的 c.id 逐班取 Top 2。如果去掉 LATERAL 关键字，同样的 SQL 直接报错（实测原文）：

```text
ERROR:  invalid reference to FROM-clause entry for table "c"
DETAIL:  There is an entry for table "c", but it cannot be referenced
from this part of the query.
HINT:  To reference that table, you must mark this subquery with LATERAL.
```

报错信息自己就把答案说了：「you must mark this subquery with LATERAL」。关联条件写在 ON 后面的规则不变，LATERAL 只是放开了「子查询引用外层行」这道门。

## 四、相关与非相关：InitPlan 与 SubPlan 的分水岭

按是否相关分类，子查询分为两种。**非相关子查询**完全独立：先执行一次，结果供外层反复使用；**相关子查询**引用了外层列，外层每处理一行，内层就重新执行一次。用 EXPLAIN（执行计划，后续章节详讲，这里只需认两个关键字）直观验证：

```sql
EXPLAIN (COSTS OFF) SELECT * FROM student s1
WHERE s1.score > (SELECT avg(score) FROM student);

EXPLAIN (COSTS OFF) SELECT * FROM student s1
WHERE s1.score > (SELECT avg(s2.score) FROM student s2 WHERE s2.class_id = s1.class_id);
```

```text
            QUERY PLAN
-----------------------------------
 Seq Scan on student s1
   Filter: (score > $0)
   InitPlan 1 (returns $0)      ← 非相关：只执行一次

                    QUERY PLAN
--------------------------------------------------
 Seq Scan on student s1
   Filter: (score > (SubPlan 1))
   SubPlan 1                    ← 相关：逐行执行
     ->  Aggregate
           ->  Seq Scan on student s2
                 Filter: (class_id = s1.class_id)
```

非相关版本（全班平均分 80.7 做基准）出现 InitPlan（初始化计划执行一次）；相关版本（与本班平均分比）出现 SubPlan（挂在 Filter 上逐行执行）。优化器还有一条内部规则值得记住：对 ANY 类型的子连接只能提升非相关子连接，对 EXISTS 类型的子连接则能提升相关子连接，这就是 EXISTS 改写常能提速的原理。

把两种子查询与 LATERAL 的执行层次画在一起，EXPLAIN 里两个关键字一眼定性：

```mermaid
flowchart TD
    NC["非相关子查询：完全独立"] --> N1["EXPLAIN 出现 InitPlan（returns $0）"]
    N1 --> N2["先执行一次，结果供外层反复使用"]
    CO["相关子查询：引用了外层列"] --> C1["EXPLAIN 出现 SubPlan：挂在 Filter 上"]
    C1 --> C2["外层每处理一行，内层就重新执行一次"]
    C2 --> C3["执行次数等于主表返回的行数：Class 表返回 4 行执行 4 次，一万行就一万次"]
    C3 --> C4["plan 里 loops=10000 就是铁证：子查询对 tbl2 全表扫了整整一万次"]
    LT["LATERAL：右侧子查询对左侧的每一行做动态引用"] --> L1["典型用途：每个班级取分数最高的前两名（每行取 Top N）"]
```

## 五、实测：IN 改 EXISTS，一千六百毫秒变三毫秒

构造两张一万行的表做真实对比。相关 IN 子查询（引用了外层的 tbl1.c1）在 PG 16 里的表现，以及等价 EXISTS 改写：

```sql
SELECT count(*) FROM tbl1
WHERE id IN (SELECT id FROM tbl2 WHERE c1 = tbl1.c1);

SELECT count(*) FROM tbl1
WHERE EXISTS (SELECT 1 FROM tbl2 WHERE c1 = tbl1.c1 AND id = tbl1.id);
```

真实计时结果（EXPLAIN ANALYZE 同步验证）：

```text
=== correlated IN ===
Time: 1648.869 ms (00:01.649)

=== EXISTS rewrite ===
Time: 3.291 ms

=== plan of correlated IN ===
   ->  Seq Scan on tbl1 (actual rows=10000 loops=1)
         Filter: (SubPlan 1)
         SubPlan 1
           ->  Seq Scan on tbl2 (actual rows=50 loops=10000)
```

同一份数据、同一个答案，1648.869 ms 对 3.291 ms，**约五百倍**的差距。计划里 `loops=10000` 就是铁证：子查询对 tbl2 全表扫了整整一万次。在 PG 17 之前，这类带关联条件的 IN 需要手动改成 EXISTS 才能摆脱逐行循环；PG 17 之后优化器已能自动完成这一优化（告别 SubPlan 循环，相关子查询性能直线上升）。给读者的实践规则：大多数场景下把相关子查询改写成 EXISTS 总能带来收益，原先跑一百秒的查询改完可能只要十秒，写法只差几个词。

## 小结

- 标量子查询返回一行一列、表现得像普通值，但相关引用导致执行次数等于主表行数，Class 表 4 行实测执行 4 次，数据量大即成 DB Killer。
- LEFT JOIN 改写是标量子查询的标准替代套路：实测输出与 NULL 填充行为完全一致（空班级 Class D 两版都返回 NULL）。
- LATERAL 放开子查询引用外层行的限制，实测每班取分数前二 Top N；去掉关键字报 `invalid reference to FROM-clause entry`，HINT 直接指路。
- 非相关子查询执行计划为 InitPlan（只执行一次），相关子查询为 SubPlan（逐行循环），EXPLAIN 里两个关键字一眼定性。
- 万行数据实测：相关 IN 1648.869 ms，EXISTS 改写 3.291 ms，约五百倍差距，plan 中 loops=10000 是逐行循环的铁证；PG 17 起优化器自动完成此优化。
- 实践规则：大多数场景把相关子查询改写成 EXISTS 总有收益，同一件事的执行方式决定了效率的天花板。
