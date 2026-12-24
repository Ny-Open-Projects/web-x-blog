---
disableNunjucks: true
title: "PostgreSQL 行列级安全机制"
date: 2026-11-29 22:32:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL 行列级安全机制

表是行与列的组合，PG 的权限颗粒度也能切到这两个维度：列级权限控制「你能看哪几列」，行级安全（RLS，Row-Level Security）控制「你能看哪几行」。这一节把两者逐个跑通，顺带盘点脱敏工具家族，看清「静态清洗」与「动态屏蔽」两条路线。全部 SQL 在 PostgreSQL 16.4 实例实测。

## 一、列级权限：把 SELECT 切到列

先造一张员工表和一个只能看基础信息的角色：

```sql
CREATE ROLE hr_read LOGIN;

CREATE TABLE employees (
    employee_id INT PRIMARY KEY,
    full_name   TEXT NOT NULL,
    salary      NUMERIC(10,2),
    phone       TEXT
);
INSERT INTO employees VALUES (1,'张三',15000,'13800000001'),(2,'李四',18000,'13800000002');

-- 只授权两列的查询
GRANT SELECT (employee_id, full_name) ON employees TO hr_read;
GRANT USAGE ON SCHEMA public TO hr_read;
```

切换到 hr_read 试三种查法，行为截然不同：

```sql
SET ROLE hr_read;
SELECT employee_id, full_name FROM employees;   -- 正常返回两列
SELECT * FROM employees;                        -- 报错
SELECT salary FROM employees;                   -- 报错
```

```text
 employee_id | full_name
-------------+-----------
           1 | 张三
           2 | 李四

ERROR:  permission denied for table employees
ERROR:  permission denied for table employees
```

被授权的两列随便查，星号或未授权的列一律拒绝。INSERT、UPDATE 同样可以按列授权，只许改某一列；DELETE 与行而非列相关，所以不支持列级授权。用 `\z employees` 能看到这张表的授权全貌：

```text
  Column privileges
 employee_id: hr_read=r/postgres
 full_name:   hr_read=r/postgres
```

`r` 代表 SELECT，斜杠后面的 postgres 是授予者。列级权限最典型的战场是个人信息（PII）场景：身份证号、银行卡号、电话、住址这类字段，不该被开发、测试或其他无关人员看到，一张授权表就把敏感列挡在门外。不过列级权限有个天然的边界：它是全有全无的开关，看不到就报错。很多合规场景要的不是「看不到」，而是「能看到但被打码」，这层需求列级权限满足不了，得交给下面的脱敏工具与 RLS 策略。

## 二、从列级权限到脱敏：静态与动态两条路线

各国法规（欧盟 GDPR、美国 CCPA、中国的网络安全法）都要求妥善保护用户隐私，数据库里的敏感数据不能直接暴露，于是有了「脱敏」这门手艺。PG 生态里的工具按路线分两类：

```mermaid
flowchart LR
    subgraph S[静态脱敏：改数据本身]
        A1[原始数据] --> A2[按规则清洗] --> A3[脱敏结果落盘]
    end
    subgraph D[动态脱敏：按角色过滤]
        B1[用户查询] --> B2{角色策略}
        B2 -->|CFO| B3[看到完整数据]
        B2 -->|普通用户| B4[看到打码数据]
    end
```

静态侧有两个命令行工具。pganonymize 用 YAML 定义规则与 provider，一条命令执行：字符串按规则替换成星号、整型置零、布尔置假，银行卡号中间一串被直接打码、昵称被改成随机名字。pg-anonymizer 名字相近、思路是借道导出：像 pg_dump 那样把数据导出为「已脱敏的 SQL」再导回去，原始数据不动，天然非破坏性。两个工具都止步于静态：改过就是改过了，做不到「同一份数据，不同人看到不同内容」。

动态路线的代表作是 dalibo 实验室的 PostgreSQL Anonymizer。它的 dynamic masking 按角色决定可见性：CFO 能看全部银行卡号，Super VIP 能看 VIP 层级的数据，普通 VIP 只能看更少，原始数据一个字节都没变。它的实现还有段历史：1.0 以前靠视图，被标记的用户查的是脱敏视图，普通用户查原表；2.0 用 Rust 加 PGX 框架重构后不再依赖视图这个实现层。功能清单涵盖匿名导出（Anonymous Dumps）、静态脱敏（Static Masking）、动态脱敏（Dynamic Masking）、脱敏视图（Masking Views）与数据包装器（Masking Data Wrappers，外部数据源也能套规则），但有个使用边界要记牢：仅支持对一个 schema 做脱敏。列级权限、视图、RLS 加上这类工具，动态与静态互相补位，就是完整的脱敏组合拳。

## 三、行级安全 RLS：同一张表，各看各的行

行级权限的典型画面来自医疗场景：一张病人信息表，Mary 医生只能看到自己的病人 Bob 和 Peter，Tom 医生只能看到 Julia。不用 RLS 也能做，只是每条查询都得带上 `WHERE doctor = 'Mary'`；RLS 做的事是把这个 WHERE 从应用代码里抽出来，变成数据库层面的透明规则，谁连上来都绕不过去。

语法核心是 CREATE POLICY，完整骨架如下：

```sql
CREATE POLICY name ON table_name
AS { PERMISSIVE | RESTRICTIVE }
[ FOR { ALL | SELECT | INSERT | UPDATE | DELETE } ]
[ TO { role_name | PUBLIC | CURRENT_USER | SESSION_USER } ]
[ USING ( using_expression ) ]
[ WITH CHECK ( check_expression ) ]
```

AS 决定策略是放行型还是限制型（多策略并存时按 PERMISSIVE 取并集、RESTRICTIVE 做交集），FOR 指定对哪种语句生效，USING 是「读」的过滤表达式，WITH CHECK 是「写」的校验表达式。FOR 不写默认 ALL，策略也可以按语句类型拆开定义，一条只管 SELECT、一条只管 UPDATE；每张表的策略数量没有硬上限，按业务边界拆细反而更好维护。

实测一遍。建一张 test 表，开启行级安全，策略只放行 user_name 等于当前用户的行：

```sql
CREATE TABLE test (user_name TEXT, age INT, salary NUMERIC);
INSERT INTO test VALUES ('u1',25,8000),('u2',40,20000),('u3',18,3000),('hr_read',35,15000);

ALTER TABLE test ENABLE ROW LEVEL SECURITY;
CREATE POLICY user_see_own ON test USING (user_name = current_user);
GRANT SELECT, INSERT, UPDATE, DELETE ON test TO hr_read;
```

```sql
SET ROLE hr_read;
SELECT * FROM test;
```

```text
 user_name | age | salary
-----------+-----+--------
 hr_read   |  35 |  15000
```

四行数据，hr_read 只看到自己那一行；同一时刻超级用户能数出全部 4 行。这背后有一套默认拒绝的规则：RLS 开启后，只要不是表 owner、也不是超级用户，任何没被策略放行的访问一律否定，查不到数据，其他 DML 同样无效。把策略删掉再查，更能看清这个语义：

```sql
DROP POLICY user_see_own ON test;
SET ROLE hr_read; SELECT * FROM test;
```

```text
 user_name | age | salary
-----------+-----+--------
(0 rows)
```

策略没了不等于权限放开，RLS 开着而没有任何策略时，结果就是零行。想完全绕过这套规则，给角色加 BYPASSRLS 属性，超级用户默认就带着它：

```sql
ALTER ROLE hr_read BYPASSRLS;    -- 打开
SET ROLE hr_read; SELECT count(*) FROM test;   -- 4
ALTER ROLE hr_read NOBYPASSRLS;  -- 关闭
SET ROLE hr_read; SELECT count(*) FROM test;   -- 1
```

再补上 WITH CHECK 这条腿。策略改成 `USING (user_name = current_user) WITH CHECK (user_name = current_user AND age > 30)`，让每个用户能看自己的行，但写入的新行必须满足条件：

```sql
SET ROLE hr_read;
INSERT INTO test VALUES ('hr_read', 18, 3000);
UPDATE test SET age = 20 WHERE user_name = 'hr_read';
UPDATE test SET salary = 9999 WHERE user_name = 'u2';
DELETE FROM test WHERE user_name = 'u3';
```

```text
ERROR:  new row violates row-level security policy for table "test"
ERROR:  new row violates row-level security policy for table "test"
UPDATE 0
DELETE 0
```

违反 WITH CHECK 的写入直接报错拦下；而 UPDATE、DELETE 目标行不满足策略时，不报错、只略过（影响 0 行），目标行就像不存在一样。WITH CHECK 与表上的 CHECK 约束形似，区别在作用对象：CHECK 约束面向表，对所有写入一视同仁；WITH CHECK 面向角色，只约束当前这个用户能写进什么。

## 四、把权限看清楚：\z 与权限字母

`\z test` 一次展示表级授权、列级授权与策略：

```text
    Access privileges      |                      Policies
 postgres=arwdDxt/postgres+| user_see_own:
 hr_read=arwd/postgres     |   (u): (user_name = CURRENT_USER)
                           |   (c): ((user_name = CURRENT_USER) AND (age > 30))
```

授权字母有一套固定缩写：a 是 INSERT，r 是 SELECT，w 是 UPDATE，d 是 DELETE，D 是 TRUNCATE，x 是 REFERENCES，t 是 TRIGGER。超级用户 postgres 带全量 `arwdDxt`，hr_read 只有 `arwd`。看懂这串字母，任何表的权限布局一眼读穿。

## 小结

- 列级权限：`GRANT SELECT (col1, col2)` 只放行指定列，星号查询与未授权列一律拒绝；INSERT、UPDATE 可按列授权，DELETE 与列无关不支持列级授权；
- 脱敏两条路线：pganonymize 与 pg-anonymizer 做静态清洗（一个按 YAML 规则直改、一个借道导出非破坏），PostgreSQL Anonymizer 做动态屏蔽（2.0 起用 Rust 重构脱离视图实现，仅支持一个 schema），按「是否允许改数据、是否需要按角色区分」选型；
- RLS 三件套：ENABLE ROW LEVEL SECURITY、CREATE POLICY 的 USING 过滤读、WITH CHECK 校验写；策略表达式里可用 current_user 等函数，实现「各看各的行」；
- 默认拒绝是 RLS 的底色：RLS 开启后非 owner 非超级用户没有策略放行就是零行；BYPASSRLS 属性可绕过，超级用户默认 bypass；
- WITH CHECK 面向角色、CHECK 约束面向表；违反 WITH CHECK 报错拦下，UPDATE/DELETE 目标不在策略内则静默略过；
- `\z` 加权限字母（arwdDxt）是读权限布局的通用钥匙。

行列级权限解决「能看什么」，下一节回到权限体系的骨架：角色与授权管理，把用户、组、继承这些地基打牢。
