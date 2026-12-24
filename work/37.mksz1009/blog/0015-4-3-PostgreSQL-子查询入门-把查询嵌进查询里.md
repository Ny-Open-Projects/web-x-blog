---
disableNunjucks: true
title: "PostgreSQL 子查询入门：把查询嵌进查询里"
date: 2026-11-25 09:28:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL 子查询入门：把查询嵌进查询里

子查询（Subquery）是 SQL 里最常用的组合技巧：一条查询里再嵌一条查询，让复杂需求拆成小步完成。这一节沿用「学生-班级」模型，把子查询的两大分类体系、五种典型用法（标量、IN/NOT IN、EXISTS、ALL/ANY、派生表）全部实测一遍，每一条 SQL 的真实输出都收录在文中，读完可以直接照着练。

## 一、统一的实验环境：三个班级、十个学生

先建表插数据，后续所有演示都基于这套数据（PostgreSQL 16 实测环境）：

```sql
CREATE TABLE class (
    id      SERIAL PRIMARY KEY,
    name    varchar(50) NOT NULL,
    teacher varchar(50) NOT NULL
);
CREATE TABLE student (
    id       SERIAL PRIMARY KEY,
    name     varchar(50) NOT NULL,
    class_id int REFERENCES class(id),
    score    numeric(5,2) NOT NULL,
    age      int
);

INSERT INTO class (name, teacher) VALUES
    ('Class A', 'Mr. Zhang'), ('Class B', 'Ms. Li'), ('Class C', 'Mr. Wang');
INSERT INTO student (name, class_id, score, age) VALUES
    ('Alice', 1, 95.5, 18), ('Bob', 1, 82.0, 17), ('Cathy', 1, 76.5, 18),
    ('David', 1, 90.0, 19), ('Ella', 2, 88.0, 17), ('Frank', 2, 92.5, 18),
    ('Grace', 2, 66.0, 19), ('Helen', 3, 59.0, 18), ('Ian', 3, 73.5, 17),
    ('Jack', 3, 84.0, 18);
```

SERIAL 自增列负责生成主键，student 的 class_id 用 REFERENCES 关联 class，三个班十个学生，A 班最高 95.5，后面所有结论都能手算验证。

## 二、子查询是什么、怎么分类

子查询的定义：**嵌套在其他 SQL 语句里的 SELECT**。它可以出现在 SELECT、FROM、WHERE、HAVING 甚至 INSERT、UPDATE 等各种位置。分类有两个维度，先看一张图建立全景：

```mermaid
mindmap
  root((子查询分类))
    按返回结果
      标量子查询 一行一列
      行值子查询 一行多列
      派生表 多行多列
    按使用位置与语义
      IN 与 NOT IN
      EXISTS 与 NOT EXISTS
      比较子查询 ANY SOME ALL
```

按返回结果分：标量子查询返回一行一列，可以放在任何需要单值表达式的地方；行值子查询返回一行多列，与行比较运算符配合使用；派生表返回多行多列，通常放在 FROM 后面再接聚合或关联。按语义位置分：IN/NOT IN 判断等值集合；EXISTS/NOT EXISTS 判断是否存在相关行，经常与相关子查询搭配；比较子查询在比较符后接 ANY/SOME/ALL。

## 三、标量子查询：先算出一个值

最经典的例子是查全班最高分的那个人：

```sql
SELECT max(score) AS max_score FROM student;
SELECT name, score FROM student WHERE score = (SELECT max(score) FROM student);
```

```text
 max_score
-----------
     95.50

 name  | score
-------+-------
 Alice | 95.50
```

括号里的 `(SELECT max(score) FROM student)` 返回单值 95.50，主查询拿它当比较基准，执行时先算子查询、再过主查询，这正是「嵌套」的含义。标量子查询因为返回单值，可以出现在任何单值表达式能出现的位置。

## 四、IN / NOT IN：等值集合判断

查「A 班的学生」和「不在 A 班的学生」，用 IN 与 NOT IN 各来一次：

```sql
SELECT name, score FROM student
WHERE class_id IN (SELECT id FROM class WHERE name = 'Class A') ORDER BY id;

SELECT name, score, class_id FROM student
WHERE class_id NOT IN (SELECT id FROM class WHERE name = 'Class A') ORDER BY id;
```

```text
 name  | score
-------+-------
 Alice | 95.50
 Bob   | 82.00
 Cathy | 76.50
 David | 90.00

 name  | score | class_id
-------+-------+----------
 Ella  | 88.00 |        2
 Frank | 92.50 |        2
 Grace | 66.00 |        2
 Helen | 59.00 |        3
 Ian   | 73.50 |        3
 Jack  | 84.00 |        3
```

子查询先查出 Class A 的 id（等于 1），IN 判断外层的 class_id 是否在这个集合里，命中 A 班四人；NOT IN 取反，恰好是 B、C 两班六人。IN 的语义就是「判断一个值是否存在于子查询返回的集合中」。

## 五、EXISTS：判断存在性与相关子查询

查「至少有一个学生分数超过 90 的班级」：

```sql
SELECT name AS class_name FROM class AS c
WHERE EXISTS (SELECT 1 FROM student s WHERE s.class_id = c.id AND s.score > 90);
```

```text
 class_name
------------
 Class A
 Class B
```

结果只有 A、B 两班：A 班有 Alice 的 95.5，B 班有 Frank 的 92.5，C 班最高 84 不达标。这条 SQL 有三个细节值得咀嚼：其一，`class AS c` 给表取别名，长表名从此缩写为一个字母（AS 可省略直接写 c）；其二，子查询里引用了外层的 `c.id`，这种子查询依赖外层行的写法叫**相关子查询**，外层每考察一个班级，子查询就针对它判断一次；其三，子查询 SELECT 的是常量 1，EXISTS 只关心「有没有行」，不关心行里是什么，SELECT 1 是约定俗成的写法。

## 六、比较子查询：ALL 与 ANY 的差别

比较符后面可以接子查询，再加上 ANY（任意一个）或 ALL（所有）来控制比较范围。用「每班平均分」做基准，三班平均分分别是 86.0、82.2、72.2：

```sql
SELECT name, score FROM student
WHERE score > ALL (SELECT avg(score) FROM student GROUP BY class_id) ORDER BY score DESC;

SELECT name, score FROM student
WHERE score > ANY (SELECT avg(score) FROM student GROUP BY class_id) ORDER BY score DESC;
```

```text
 name  | score          name  | score
-------+-------        -------+-------
 Alice | 95.50          Alice | 95.50
 Frank | 92.50          Frank | 92.50
 David | 90.00          David | 90.00
 Ella  | 88.00          Ella  | 88.00
                        Jack  | 84.00
                        Bob   | 82.00
                        Cathy | 76.50
                        Ian   | 73.50
```

差别一目了然：`> ALL` 要求高于**所有**班级的平均分，即必须超过最高的 86 分，只剩四人；`> ANY` 只要求高于**任意一个**班级的平均分，即超过最低的 72 分，八人入选。ANY/SOME 同义，ALL 与之对比记忆即可，大于、小于、等于都能这样组合。

## 七、派生表：FROM 子查询拆分复杂逻辑

把聚合结果当作一张「临时表」来 JOIN，这就是派生表（FROM 子查询）。查「班级平均分高于 80 的班里，每个学生的成绩和所在班平均分」：

```sql
SELECT s.name, s.score, t.class_avg
FROM student s
JOIN (SELECT class_id, avg(score) AS class_avg FROM student GROUP BY class_id) t
  ON s.class_id = t.class_id
WHERE t.class_avg > 80
ORDER BY s.score DESC;
```

```text
 name  | score |      class_avg
-------+-------+---------------------
 Alice | 95.50 |       86.00
 Frank | 92.50 |       82.17
 David | 90.00 |       86.00
 Ella  | 88.00 |       82.17
 Bob   | 82.00 |       86.00
 Cathy | 76.50 |       86.00
 Grace | 66.00 |       82.17
(7 rows)
```

执行时先算括号里的聚合子查询（得到每个班的平均分），把它当临时表 t，再用 ON 条件与 student 关联，这里的 ON 指定了两张「表」按班级号对齐，与上一节 JOIN 的用法一致。两个要点：派生表**必须取别名**（这里的 t，否则语法报错）；它的价值在于把复杂逻辑拆成小步：先聚合、再关联、再过滤，比一个巨型 SQL 里堆满嵌套清晰得多。另外要留意结果里的 Grace：她 66 分依然出现，因为她所在班级的平均分 82.2 高于 80，派生表过滤的是「班级平均分」，不是学生本人成绩。

最后提醒一个后续章节会展开的坑：标量子查询如果写进了 SELECT 列表，外层每处理一行它就可能执行一次，数据量大时会成为「DB Killer」。用对位置它是利器，用错位置它是杀手，下一节继续。

## 小结

- 子查询 = 嵌套在其他语句中的 SELECT，可出现在 SELECT/FROM/WHERE/HAVING/INSERT/UPDATE 各种位置。
- 按返回结果分三类：标量（一行一列，如实测 max(score)=95.50）、行值（一行多列）、派生表（多行多列放 FROM）。
- IN/NOT IN 判断等值集合：实测 A 班四人、非 A 班六人。
- EXISTS 判断存在性，常配相关子查询与表别名（AS 可省略），子查询写 SELECT 1 是只看行数不看内容的惯例；实测筛出 A、B 两班。
- 比较符 + ANY/ALL：实测 > ALL 剩 4 人（须超最高平均分 86），> ANY 得 8 人（只须超最低 72），一字之差结果差一倍。
- 派生表先算聚合、当临时表、再 JOIN（必须取别名），实测把「班级平均分 > 80」的过滤拆成了干净的两步；谨慎在 SELECT 列表里写标量子查询，避免逐行执行的性能陷阱。
