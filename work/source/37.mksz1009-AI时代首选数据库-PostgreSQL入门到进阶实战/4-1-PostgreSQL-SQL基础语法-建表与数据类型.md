# PostgreSQL SQL 基础（一）：从建表语句读懂数据类型

SQL 是操作关系型数据库的标准语言。PostgreSQL 对 SQL 标准的实现非常完整，还带 RETURNING、自增列、CTE 等实用扩展。这一节从地基开始：表的行列概念、SQL 的五个门类，然后亲手建一张带四种约束的表，把整数、数值、字符、时间四大类数据类型逐个实测——每种类型的边界行为都用真实报错和真实存储字节数说话。

## 一、SQL 的五个门类

表由行列组成：一行是一条记录，一列是一个字段；多个表之间靠主键、外键建立关联——这就是「关系」的由来。SQL 语句按用途分五类：

| 类别 | 全称 | 代表语句 | 作用 |
|---|---|---|---|
| DDL | Data Definition Language | CREATE / ALTER / DROP | 定义数据结构：建表、改表、删表 |
| DML | Data Manipulation Language | INSERT / UPDATE / DELETE | 对数据增删改 |
| DQL | Data Query Language | SELECT | 查询（日常最常用），配合 WHERE / GROUP BY / ORDER BY / 别名 / JOIN |
| DCL | Data Control Language | GRANT / REVOKE | 权限控制：GRANT 赠予权限，REVOKE 回收权限 |
| TCL | Transaction Control Language | COMMIT / ROLLBACK | 事务控制：提交或撤销一组操作 |

PostgreSQL 对这五类几乎全部标准语法都可直接使用。

## 二、第一张表：一条建表语句带出四种约束

用一条语句建出学生表，主键、非空、唯一、检查、默认值全用上：

```sql
CREATE TABLE student (
    id        int PRIMARY KEY,
    name      varchar(50) NOT NULL,
    age       int,
    email     text UNIQUE,
    score     numeric(5,2) CHECK (score >= 0 AND score <= 100),
    create_at timestamp DEFAULT now()
);
```

用 psql 的 `\d student` 查看结构（PostgreSQL 16 实测）：

```text
                          Table "public.student"
  Column   |            Type             | Nullable | Default
-----------+-----------------------------+----------+---------
 id        | integer                     | not null |
 name      | character varying(50)       | not null |
 age       | integer                     |          |
 email     | text                        |          |
 score     | numeric(5,2)                |          |
 create_at | timestamp without time zone |          | now()
Indexes:
    "student_pkey" PRIMARY KEY, btree (id)
    "student_email_key" UNIQUE CONSTRAINT, btree (email)
Check constraints:
    "student_score_check" CHECK (score >= 0::numeric AND score <= 100::numeric)
```

PRIMARY KEY 主键自动建了 btree 索引；UNIQUE 约束为 email 建了唯一索引；CHECK 约束把分数限制在 0 到 100。这些约束不是摆设——插入超范围或重复的数据会被当场拒绝（真实报错）：

```text
ERROR:  new row for relation "student" violates check constraint "student_score_check"
DETAIL:  Failing row contains (2, bob, 22, bob@x.com, 105.50, ...)

ERROR:  duplicate key value violates unique constraint "student_email_key"
DETAIL:  Key (email)=(alice@x.com) already exists.
```

约束即数据质量防线：分数 105.5 和重复邮箱都在数据库这一层被挡下，不依赖应用代码自觉。

## 三、DDL 不止建表：ALTER 与 RETURNING

表结构不是一次定死的，ALTER TABLE 负责后续变更；PG 特有的 RETURNING 子句则让 INSERT 直接返回插入后的结果行，省一次查询（均在 PostgreSQL 16 实测）：

```sql
ALTER TABLE student ADD COLUMN class_name varchar(30);
ALTER TABLE student RENAME COLUMN class_name TO cls;
INSERT INTO student (id, name) VALUES (1, 'alice') RETURNING id, name, create_at;
```

```text
 id | name  |         create_at
----+-------+----------------------------
  1 | alice | 2026-11-16 16:38:16.837223
INSERT 0 1
```

新增列、重命名列两条 ALTER 各自生效；RETURNING 把 id、name 和默认填好的 create_at（now() 自动生成）一次性返回——写应用时少了回查那一趟。常用的 DDL 变形还有 DROP COLUMN 删列、ALTER COLUMN TYPE 改类型、TRUNCATE 清空表，套路一致。

## 四、数据类型详解：边界行为实测

```mermaid
mindmap
  root((常用数据类型))
    整数
      smallint 2字节
      integer 4字节
      bigint 8字节
    数值
      numeric 精确可变
      real 与 double 不精确
    字符
      varchar 变长上限n
      text 变长无上限
      char 定长空白填充
    时间
      timestamp 可带时区
      date 与 time
      interval 时间间隔
```

**整数三兄弟**的差别只在字节数：smallint 2 字节、integer 4 字节、bigint 8 字节，字节越大范围越大。smallint 的官方范围是 -32768 到 32767，插 35000 直接报错（实测：`ERROR: smallint out of range`）。实践中要么 int 要么 bigint；主键列推荐 bigint，省得未来数据量涨了迁移。

**numeric** 用于金额、分数这类需要精确的数，`numeric(5,2)` 表示精度（总位数）5、标度（小数点后位数）2——上面 student 表里 96.5 存进去显示 96.50。要特别注意的是 real 和 double precision：官方文档明确标注它们是 inexact（不精确）的浮点实现，金融等对精度零容忍的场景必须用 numeric。

**字符类型**是新手最容易踩坑的地方，实测对比最直观：

```sql
CREATE TABLE test1 (id int, info varchar(10));
INSERT INTO test1 VALUES (1, 'hello');
INSERT INTO test1 VALUES (2, 'hellohellohello');  -- 超长
SELECT length('hello') AS len;
SELECT pg_column_size(info) AS varchar_hello FROM test1 WHERE info = 'hello';

CREATE TABLE t2 (c char(10));
INSERT INTO t2 VALUES ('hello');
SELECT pg_column_size(c) AS char_hello FROM t2;
```

真实输出：

```text
ERROR:  value too long for type character varying(10)

 len
-----
   5

 varchar_hello
---------------
             6

 char_hello
------------
         11
```

三个结论：`hellohellohello` 15 个字符超过 varchar(10) 上限，报 value too long；varchar 是变长，'hello' 实际只占 6 字节（5 个字符 + 1 字节长度头），按实际长度存储；char(10) 是定长，'hello' 被空白填充到 10 个字符，pg_column_size 显示 11 字节——凭空多占 5 字节。char 相比 varchar 没有任何性能优势，只有空间浪费，建表基本不用它。另外 text 不指定长度上限，PostgreSQL 里字符类数据的最大值是 1GB——这是写死在代码里的硬限制，超了就报错。

还有一个有意思的行为：往 int 列插 1.1，PostgreSQL 不会报错，而是四舍五入转成 1 存进去（实测 test1 里 id=1.1 变成了 1）。类型转换很贴心，但也意味着静默失真，录入精确数值时别依赖它。

## 五、时间类型：now()、时区与精度转换

timestamp 存时间戳，可选 with/without time zone——国际化业务建议带时区；date 只存日期，time 只存时间，interval 表示时间间隔。now() 返回当前时间，微秒级精度；用 `::` 语法可以做类型转换（实测输出）：

```sql
SELECT now()               AS now_full,
       now()::date         AS as_date,
       now()::timestamp(1) AS ts_precision_1;
```

```text
         now_full         |  as_date   |   ts_precision_1
--------------------------+------------+---------------------
 2026-11-16 16:36:36.66+00 | 2026-11-16 | 2026-11-16 16:36:36.7
```

now() 完整返回六位微秒精度并带时区（+00 表示 UTC）；`::date` 只剩日期；`timestamp(1)` 把精度截到小数点后 1 位——timestamp 的精度参数 p 允许 0 到 6。官方文档标注 timestamp 的存储范围从公元前 4713 年到公元 294276 年，精度 1 微秒，日常业务完全够用。

## 小结

- SQL 五类：DDL 定义结构、DML 增删改、DQL 查询、DCL 权限（GRANT/REVOKE）、TCL 事务（COMMIT/ROLLBACK）。
- 一条 CREATE TABLE 可以同时声明主键、非空、唯一、检查、默认值五种约束；实测违规插入会被数据库层直接拒绝，约束就是数据质量的第一道防线。
- 整数选型口诀：smallint 2 字节、int 4 字节、bigint 8 字节，smallint 超范围实测报错，主键推荐 bigint。
- 金额分数用 numeric（精度、标度可调），real/double 是不精确实现，金融计算禁用。
- 字符类型实测：varchar 变长省空间、超长报 value too long；char(10) 存 'hello' 实测 11 字节——空白填充无性能优势，基本不用；text 无长度上限，字符类数据硬顶 1GB。
- 时间类型带可选时区与 0-6 位精度，now() 返回带时区微秒级时间，::date、::timestamp(n) 一行完成转换。
