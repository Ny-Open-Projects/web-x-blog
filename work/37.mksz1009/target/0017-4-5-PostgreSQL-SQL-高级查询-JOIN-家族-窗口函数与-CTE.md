---
disableNunjucks: true
title: "PostgreSQL SQL 高级查询：JOIN 家族、窗口函数与 CTE"
date: 2026-11-25 09:32:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL SQL 高级查询：JOIN 家族、窗口函数与 CTE

实际业务中大多数查询都不是单表完成的。这一节把高级查询的工具箱一次配齐：JOIN 的四种类型与三种执行算法、GROUP BY + HAVING 分组统计、窗口函数（排名、每班 Top N、累计平均）、LATERAL 横向子查询、CTE 公用表表达式、generate_series 序列发生器和 FILTER 条件聚合，每个特性都在 PostgreSQL 16 上用同一套「班级-学生」数据实测。

```mermaid
mindmap
  root((高级查询工具箱))
    多表连接
      inner 匹配行
      left 与 right 外连接
      full 全保留
      cross 笛卡尔集
    分组统计
      group by 聚合
      having 组后过滤
    窗口函数
      rank 与 dense_rank
      row_number 取TopN
      lag 与 lead
    效率与可读性
      lateral 横向子查询
      cte 分步拆解
      generate_series 造数据
      filter 条件聚合
```

这张图就是本节的行进地图：先打通跨表取数，再学会折叠统计与不折叠分析，最后补上三件效率工具。

## 一、JOIN 家族：四种类型与三种算法

以 INNER JOIN（返回两表匹配行）、LEFT JOIN（左表全部，右表缺失填 NULL）、RIGHT JOIN（相反）、FULL OUTER JOIN（两边全保留）、CROSS JOIN（笛卡尔集）为骨干，实测四种类型在同一份数据（4 个班级、14 个学生，其中 Kim 没有班级）上的行数：

```sql
SELECT 'inner' AS join_type, count(*) FROM student s JOIN class c ON s.class_id = c.id
UNION ALL SELECT 'left',  count(*) FROM class c LEFT JOIN student s ON s.class_id = c.id
UNION ALL SELECT 'right', count(*) FROM class c RIGHT JOIN student s ON s.class_id = c.id
UNION ALL SELECT 'full',  count(*) FROM class c FULL OUTER JOIN student s ON s.class_id = c.id
UNION ALL SELECT 'cross', count(*) FROM class c CROSS JOIN student s;
```

```text
 join_type | count
-----------+-------
 inner     |    13
 left      |    13
 right     |    14
 full      |    14
 cross     |    56
```

解读：INNER 与 LEFT 都是 13，从班级方向出发 13 个有班级的学生全部匹配；RIGHT 与 FULL 是 14，没有班级的 Kim 只在这两个连接里出现，这正是 LEFT/RIGHT JOIN「查缺失项」的价值；CROSS JOIN 是 4×14=56 的笛卡尔集，两两组合全生成，两张大表做 CROSS JOIN 数据量会爆炸，务必谨慎。

JOIN 在引擎内有三种执行算法，适用场景与限制汇总如下：

| 算法 | 执行方式 | 适用场景 | 限制与要点 |
|---|---|---|---|
| Nested Loop | 外表每返回一行，内表整个扫一遍 | 返回数据量小的场景 | 高度依赖优化器正确分配内外层，选错就是灾难 |
| Hash Join | 小表算哈希值存入 work_mem，大表逐行去撞 | 两张大表的大数据量等值关联 | 仅支持等值条件；小表太大内存装不下就麻烦 |
| Merge Join | 两边先排序，双指针从小到大推进 | 数据已有序或可借索引，此时效率优于 Hash | 仅支持等值条件；好处是内外层数据集地位等价 |

三种算法各有变体（如 PG 内核里 Nestloop 的多种形态），原理细节可参考讲者译作《PostgreSQL 14 Internals》的嵌套循环章节。这里先记住选型口诀：小结果集用 Nested Loop，大数据量用 Hash Join，数据有序用 Merge Join。

## 二、分组统计：GROUP BY + HAVING

```sql
SELECT c.name AS class_name, count(*) AS stu_cnt, avg(s.score) AS avg_score
FROM student s JOIN class c ON s.class_id = c.id
GROUP BY c.name HAVING avg(s.score) > 80;
```

```text
 class_name | stu_cnt |      avg_score
------------+---------+---------------------
 Class A    |       4 | 86.00
 Class D    |       3 | 86.67
 Class B    |       3 | 82.17
```

GROUP BY 先把同班学生折叠成组再算聚合，HAVING 在聚合结果上再过滤，平均分 72.17 的 Class C 被挡在门外。WHERE 过滤原始行，HAVING 过滤聚合后的组，两者分工不同。

## 三、窗口函数：不折叠也能做分析

窗口函数的精髓是「不聚合（不折叠行）的情况下，对一部分数据做排序、排名、累计」。语法核心是 `OVER (PARTITION BY 分组列 ORDER BY 排序列)`：

```sql
-- 班级内排名
SELECT name, class_id, score,
       rank() OVER (PARTITION BY class_id ORDER BY score DESC) AS rnk
FROM student WHERE class_id IS NOT NULL;

-- 每班前两名：row_number 编号后取 <= 2
SELECT name, class_id, score FROM (
    SELECT name, class_id, score,
           row_number() OVER (PARTITION BY class_id ORDER BY score DESC) AS rn
    FROM student WHERE class_id IS NOT NULL
) t WHERE rn <= 2;

-- 累计平均分（按录入顺序滚动计算）
SELECT name, score,
       round(avg(score) OVER (PARTITION BY class_id ORDER BY id), 2) AS running_avg
FROM student WHERE class_id = 1;
```

实测累计平均：Alice 95.50 → Bob 88.75 → Cathy 84.67 → David 86.00，每行旁边挂着「到本行为止的平均分」，GROUP BY 做不到这种不折叠的聚合。

并列名次时三个排名函数的行为差异是高频考点，实测 Class D 两个 90 分并列：

```text
 name  | score | rnk | dense_rnk | rn
-------+-------+-----+-----------+----
 Nina  | 90.00 |   1 |         1 |  1
 Oscar | 90.00 |   1 |         1 |  2
 Peter | 80.00 |   3 |         2 |  3
```

rank 并列后跳号（1、1、3）；dense_rank 不跳号（1、1、2）；row_number 强行编号（1、2、3）。此外 lag/lead 取组内前后行的值（实测 Frank 的 next_score 是 88、Grace 的 prev_score 是 88），适合环比同比类分析。

## 四、CTE、generate_series 与 FILTER

**CTE（公用表表达式）** 用 `WITH ... AS` 给中间结果起名字，后续像普通表一样引用，复杂查询分步拆解、中间结果多次复用，与派生表思路一致：

```sql
WITH class_avg AS (
    SELECT class_id, avg(score) AS avg_score FROM student
    WHERE class_id IS NOT NULL GROUP BY class_id
)
SELECT c.name AS class_name, round(ca.avg_score, 2) AS avg_score
FROM class_avg ca JOIN class c ON c.id = ca.class_id;
```

实测四个班级的平均分一次算清（86.00 / 82.17 / 72.17 / 86.67）。CTE 还能递归，处理树形结构。

**generate_series** 是序列发生器，快速生成连续数字与日期，补齐缺失时间段、构造基准行、造测试数据都靠它：

```sql
SELECT * FROM generate_series(1, 10, 2);          -- 1,3,5,7,9
SELECT g::date FROM generate_series('2026-01-01'::date,
    '2026-01-08'::date, '1 day'::interval) g;     -- 8 天的日期序列
```

**FILTER** 让同一条聚合语句同时算多个条件的统计，替代啰嗦的 CASE WHEN（实测）：

```sql
SELECT count(*) AS total,
       count(*) FILTER (WHERE score > 90) AS above_90,
       round(avg(score) FILTER (WHERE class_id = 1), 2) AS class_a_avg,
       round(avg(score) FILTER (WHERE class_id = 2), 2) AS class_b_avg
FROM student;
```

```text
 total | above_90 | class_a_avg | class_b_avg
-------+----------+-------------+-------------
    14 |        2 |       86.00 |       82.17
```

一条 SQL 同时给出总人数、90 分以上人数（2 人：Alice 与 Frank）、两个班的各自平均分，语义比嵌套 CASE WHEN 清晰得多。

## 五、LATERAL：普通 JOIN 做不到的动态关联

横向子查询在本系列 4-4 节已实测过每班 Top 2，这里补一个它在监控场景的典型用法，对每台主机取最新的一条 CPU 指标：

```sql
SELECT h.*, q.*
FROM hosts h
LEFT JOIN LATERAL (
    SELECT sampled, load_avg_5
    FROM metrics_cpu c
    WHERE c.host_id = h.id
    ORDER BY sampled DESC
    LIMIT 1
) q ON (true);
```

外层每考察一台主机，LATERAL 子查询就带着 h.id 去 CPU 指标表里按采样时间倒序取第一条。「每行取最新一条」这种需求普通 JOIN 在逻辑上做不到（两边平级，子查询引用不了外层的行），而 LATERAL 让右侧子查询对左侧每一行动态求值，配合 LIMIT 1、JSON 展开等逐行逻辑都游刃有余。

## 小结

- JOIN 四型实测行数：inner 13 / left 13 / right 14 / full 14 / cross 56，LEFT 与 RIGHT 的差集正是「没有班级的 Kim」，缺失项靠外连接找。
- 三种连接算法各有地盘：Nested Loop 适合小结果集，Hash Join 适合大数据量等值关联，Merge Join 要求数据有序（可借索引）；Hash 与 Merge 不支持非等值条件。
- HAVING 在聚合后过滤组，WHERE 在聚合前过滤行；实测平均分 > 80 剩三个班。
- 窗口函数不折叠行：rank 并列跳号（1、1、3）、dense_rank 不跳号（1、1、2）、row_number 强行编号（1、2、3）实测三者泾渭分明；row_number 加子查询是「分组 Top N」的标准解法；lag/lead 支持组内前后对比。
- CTE 用 WITH 拆步骤、可复用可递归；generate_series 秒造数字与日期序列；FILTER 一条聚合算多组条件统计，比 CASE WHEN 直观。
- 这些工具组合起来，就能写出分组统计、Top N、时序补齐等真实业务查询。
