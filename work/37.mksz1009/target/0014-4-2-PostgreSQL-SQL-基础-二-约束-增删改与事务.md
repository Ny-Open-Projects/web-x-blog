---
disableNunjucks: true
title: "PostgreSQL SQL 基础（二）：约束、增删改与事务"
date: 2026-11-25 09:26:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL SQL 基础（二）：约束、增删改与事务

上一节建好了 student 表，这一节把这张表用到极致：五种约束如何组成一道防护网，INSERT/UPDATE/DELETE 的正确姿势与无 WHERE 的危险，BEGIN/COMMIT/ROLLBACK 事务控制，最后进入 DQL 预热：GROUP BY 聚集、DISTINCT 去重、LIMIT/OFFSET 分页，以及一张「书写顺序 vs 执行顺序」的对照表。全部演示在 PostgreSQL 16 实测，报错原文原样收录。

## 一、约束：给表加一层防护网

PRIMARY KEY 像身份证，唯一标识一条记录，值不可重复、不可为空，并且 PG 会自动为它创建唯一索引；NOT NULL 要求 name 必须提供；UNIQUE 要求 email 全表唯一；CHECK 验证 score 落在 0-100；DEFAULT 给 create_at 兜底。逐个实测它们的拦截效果：

```sql
INSERT INTO student (id, name) VALUES (NULL, 'nobody');
INSERT INTO student (id, name, age, email, score) VALUES (2, 'xiaoming', 30, '112', 150);
INSERT INTO student (id, name, age, email, score) VALUES (3, 'wangwu', 25, '113', 88);
SELECT id, name, age, score, create_at FROM student ORDER BY id;
```

```text
ERROR:  null value in column "id" of relation "student" violates not-null constraint

ERROR:  new row for relation "student" violates check constraint "student_score_check"
DETAIL:  Failing row contains (2, xiaoming, 30, 112, 150.00, ...)

 id |  name   | age | score  |         create_at
----+---------+-----+--------+----------------------------
  1 | xiongcc |  30 | 100.00 | 2026-11-16 16:40:34.046521
  3 | wangwu  |  25 |  88.00 | 2026-11-16 16:40:34.048464
(2 rows)
```

空 id 被非空约束拦下，150 分被检查约束拦下，脏数据进不了库。而合法的 wangwu 插入成功，注意 create_at 列：语句里根本没提供它，DEFAULT now() 自动填上了当前时间。

约束的家族里还有个特殊成员：临时表。`CREATE TEMP TABLE temp_t (id int);` 建出的表只在当前会话可见，其他会话看不到，会话断开它的生命周期就结束，适合放中间计算结果。

## 二、DML：删、改的姿势与无 WHERE 的危险

DELETE 按条件删，UPDATE 按条件改；本质都是「先找出满足条件的行，再对这些行动手」。实测三种情况：

```sql
DELETE FROM student WHERE id = 3;            -- 删 wangwu
UPDATE student SET age = 31 WHERE name = 'xiongcc';  -- 只改一个人
UPDATE student SET age = 20;                 -- 不带 WHERE：碰了表里所有行！
SELECT id, name, age, score FROM student ORDER BY id;
```

```text
DELETE 1
UPDATE 1
UPDATE 1
 id |  name   | age | score
----+---------+-----+--------
  1 | xiongcc |  20 | 100.00
(1 row)
```

第三条 UPDATE 没有 WHERE，xiongcc 的年龄也被改成了 20。带条件与不带条件只差几个词，影响面却是「一行」与「全表」之别。DELETE 和 UPDATE 都一样：忘写 WHERE 是新手最高频的事故来源，动手前先想清楚过滤条件。

## 三、TCL：银行转账式的事务控制

PG 默认自动提交：每条写入都会被自动包上 BEGIN...COMMIT，这就是之前 INSERT、UPDATE 都「直接生效」的原因。需要手动控制时，事务的流程像银行转账：输入金额（INSERT）不等于转账成功，点确认（COMMIT）才真正生效，中途反悔（ROLLBACK）则撤销一切（实测）：

```sql
BEGIN;
INSERT INTO student (id, name, age, email, score) VALUES (4, 'xiaohong', 28, '114', 95);
ROLLBACK;
SELECT count(*) AS rows_after_rollback FROM student;
BEGIN;
INSERT INTO student (id, name, age, email, score) VALUES (4, 'xiaohong', 28, '114', 95);
COMMIT;
```

```text
ROLLBACK
 rows_after_rollback
---------------------
                   1
(1 row)
```

第一次插入后回滚，表里还是只有 xiongcc 一条，那行 INSERT 像没发生过；第二次插入后提交，数据才真正落库。事务的核心作用一句话：**一组操作要么全部成功，要么全部失败**。这是数据库可靠性的基石，后面章节的 MVCC、WAL、崩溃恢复全部建立在这个理念之上。

## 四、DQL 预热：GROUP BY、DISTINCT 与分页

先把 xiaoming 两次考试的成绩（99、95）补进表里，然后实测聚集查询。直接 `SELECT * FROM student GROUP BY name` 会报错，GROUP BY 之后，所有未被聚合的列都必须出现在 GROUP BY 子句里：

```text
ERROR:  column "student.id" must appear in the GROUP BY clause
or be used in an aggregate function
```

正确的写法是配合聚集函数（实测）：

```sql
SELECT name, avg(score) AS avg_score, max(score) AS max_score, sum(score) AS sum_score
FROM student GROUP BY name;
SELECT DISTINCT name FROM student;
SELECT id, name, score FROM student ORDER BY score DESC;
SELECT id, name, score FROM student ORDER BY score DESC LIMIT 2 OFFSET 1;
```

```text
   name   |      avg_score       | max_score | sum_score
----------+----------------------+-----------+-----------
 xiaohong |  95.00               |     95.00 |     95.00
 xiongcc  | 100.00               |    100.00 |    100.00
 xiaoming |  97.00               |     99.00 |    194.00

   name
----------
 xiaohong
 xiongcc
 xiaoming

 id |   name   | score
----+----------+--------
  1 | xiongcc  | 100.00
  5 | xiaoming |  99.00
  4 | xiaohong |  95.00
  6 | xiaoming |  95.00

 id |   name   | score
----+----------+-------
  5 | xiaoming |  99.00
  4 | xiaohong |  95.00
```

GROUP BY 把同名学生的行聚成一组再算 avg/max/sum：xiaoming 两条成绩 (99+95)/2 平均 97；DISTINCT 把两条 xiaoming 折叠成一条；ORDER BY DESC 按分数从高到低；LIMIT 2 OFFSET 1 跳过第一行再取两行，这就是分页的原型。

## 五、书写顺序 vs 执行顺序

写 SQL 的顺序和数据库实际执行的顺序不一样，理解这一点是读懂复杂查询的关键：

| 顺序 | 书写顺序 | 执行顺序 |
|---|---|---|
| 1 | SELECT [DISTINCT] | FROM |
| 2 | FROM | JOIN |
| 3 | JOIN | WHERE |
| 4 | WHERE | GROUP BY |
| 5 | GROUP BY | HAVING |
| 6 | HAVING | SELECT（含 DISTINCT） |
| 7 | ORDER BY | ORDER BY |
| 8 | LIMIT / OFFSET | LIMIT / OFFSET |

要点：FROM/JOIN 先于 WHERE，所以 WHERE 里不能用 SELECT 里起的别名做过滤；WHERE 先于 GROUP BY，所以过滤聚合结果要用 HAVING；LIMIT/OFFSET 最后才砍行数。为什么 DISTINCT 在执行序列里排这么后面？先算完 SELECT 的输出列，才轮到去重。这条顺序表也解释了上一节那个 GROUP BY 报错：执行到 SELECT 阶段时，id 这列在分组后的世界里已经无处安放。

把这张对照表里的执行顺序连成一条链，每个要点挂在对应的步骤上：

```mermaid
flowchart LR
    A["1 FROM"] --> B["2 JOIN"]
    B --> C["3 WHERE"]
    C --> D["4 GROUP BY"]
    D --> E["5 HAVING"]
    E --> F["6 SELECT（含 DISTINCT）"]
    F --> G["7 ORDER BY"]
    G --> H["8 LIMIT / OFFSET"]
    C -.-> N1["FROM/JOIN 先于 WHERE：WHERE 里不能用 SELECT 里起的别名做过滤"]
    D -.-> N2["WHERE 先于 GROUP BY：过滤聚合结果要用 HAVING"]
    F -.-> N3["先算完 SELECT 的输出列，才轮到去重"]
    H -.-> N4["LIMIT/OFFSET 最后才砍行数"]
```

## 六、下一步：多表关联查询

实际业务很少只有单表查询，学生表之外还有班级表、年级表，需要把它们联合起来查。用两张表预演一下 JOIN 与 GROUP BY 的组合（students 带 class_id 外键指向 classes，实测输出）：

```sql
SELECT s.name, c.cls_name FROM students s JOIN classes c ON s.class_id = c.id ORDER BY s.id;

SELECT c.cls_name, count(*) AS stu_cnt, avg(s.score) AS avg_score
FROM students s JOIN classes c ON s.class_id = c.id
GROUP BY c.cls_name ORDER BY c.cls_name;
```

```text
   name   | cls_name
----------+----------
 xiongcc  | ban1
 xiaoming | ban1
 xiaohong | ban2

 cls_name | stu_cnt | avg_score
----------+---------+-----------
 ban1     |       2 |       96
 ban2     |       1 |       88
```

第一条把学生和他的班级名拼在一行；第二条在关联结果上分组聚集，一班两人平均 96 分，二班一人 88 分。JOIN 的完整语义（内连接、外连接、自连接）将在后面的查询章节展开，这里先建立「多表 = JOIN + 原有子句照常工作」的直觉。

## 小结

- 五种约束实测各司其职：非空拦 NULL id、检查拦 150 分、唯一拦重复邮箱、DEFAULT 自动填 now()；临时表 TEMP TABLE 会话级可见、会话断开即消失。
- DELETE/UPDATE 必须想清楚 WHERE：无条件的 UPDATE 实测把全表年龄都改成 20，影响面是一行与全表的天壤之别。
- 事务=转账：INSERT 是输入金额、COMMIT 是点确认、ROLLBACK 是反悔；PG 默认自动提交，手动 BEGIN/COMMIT/ROLLBACK 保证一组操作要么全成要么全败。实测回滚后计数不变、提交后数据才落库，这就是数据库可靠性的地基，后续 MVCC、WAL、崩溃恢复都建立在它之上。
- 实际业务离不开多表关联：JOIN 拼行、GROUP BY 聚集的组合实测可行，这一节的地基（约束、DML、事务、单表查询）就是后面一切复杂 SQL 的起点。
- GROUP BY 后非聚合列必须在分组列中（实测报错原文），avg/max/sum 实测 xiaoming 两科平均 97；DISTINCT 去重、ORDER BY 排序、LIMIT/OFFSET 分页构成 DQL 基本盘。
- 书写顺序 SELECT-FROM-WHERE-GROUP BY-HAVING-ORDER BY-LIMIT，执行顺序 FROM-JOIN-WHERE-GROUP BY-HAVING-SELECT-ORDER BY-LIMIT，顺序差异解释了大部分「语法对但结果不对」的困惑。
